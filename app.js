(() => {
  "use strict";

  const DATA = window.SITE_DATA || { site: {}, genres: [], scenes: [], artists: [], releases: [] };
  const SITE_TITLE = String(DATA.site?.title || "gabrielknowsmusic").trim() || "gabrielknowsmusic";
  const DEFAULT_MISSION = "";
  const THEME_KEY = "gkm-theme";

  const genres = Array.isArray(DATA.genres)
    ? DATA.genres.filter((g) => g && typeof g.id === "string" && g.id.trim() && g.name)
    : [];
  const scenes = Array.isArray(DATA.scenes)
    ? DATA.scenes.filter((s) => s && typeof s.id === "string" && s.id.trim() && s.name)
    : [];
  const artists = Array.isArray(DATA.artists)
    ? DATA.artists.filter((a) => a && typeof a.id === "string" && a.id.trim() && a.name)
    : [];
  const releases = Array.isArray(DATA.releases)
    ? DATA.releases.filter((r) => r && typeof r.id === "string" && r.id.trim() && r.title)
    : [];

  const genreMap = new Map(genres.map((g) => [g.id, g]));
  const sceneMap = new Map(scenes.map((s) => [s.id, s]));
  const artistMap = new Map(artists.map((a) => [a.id, a]));
  const releaseMap = new Map(releases.map((r) => [r.id, r]));

  const mainEl = document.getElementById("main-content");
  const navGenresEl = document.getElementById("nav-genres");
  const navScenesEl = document.getElementById("nav-scenes");
  const navIndexEl = document.getElementById("nav-index");
  const searchFormEl = document.getElementById("search-form");
  const searchInputEl = document.getElementById("search-input");
  const dropdownEl = document.getElementById("search-dropdown");
  const themeToggleEl = document.getElementById("theme-toggle");
  const themeLabelEl = document.getElementById("theme-label");
  const footerBrandEl = document.getElementById("footer-brand");
  const scrollTopBtnEl = document.getElementById("scroll-top-btn");

  const lightboxEl = document.getElementById("lightbox");
  const lightboxImgEl = document.getElementById("lightbox-img");
  const lightboxStatusEl = document.getElementById("lightbox-status");
  const lightboxTitleEl = document.getElementById("lightbox-title");
  const lightboxDescEl = document.getElementById("lightbox-desc");
  const lightboxCloseEl = document.getElementById("lightbox-close");

  document.querySelector(".brand").textContent = SITE_TITLE;
  if (footerBrandEl) footerBrandEl.textContent = SITE_TITLE;

  const sortState = { key: "year", dir: "desc" };
  let lastNonSearchHash = "#/";

  let searchTab = "all";
  const searchSort = { mode: "relevance" };
  let dropdownActiveIndex = -1;
  const DROPDOWN_LIMIT = 8;
  const PAGE_SIZE = 25;
  let lastSearch = { query: "", terms: [], results: [], total: 0 };

  function syncThemeButton() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    themeLabelEl.textContent = isDark ? "Light" : "Dark";
    themeToggleEl.setAttribute("aria-pressed", String(isDark));
    themeToggleEl.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
  }

  themeToggleEl.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
    syncThemeButton();
  });

  syncThemeButton();

  scrollTopBtnEl?.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalize(value) {
    return String(value ?? "")
      .toLowerCase()
      .replace(/\u0142/g, "l")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/r\s*&\s*b/g, "rnb")
      .replace(/r\s+and\s+b/g, "rnb");
  }

  function toStringArray(value) {
    const list = Array.isArray(value) ? value : (value != null && value !== "" ? [value] : []);
    const seen = new Set();
    const out = [];
    for (const item of list) {
      const str = String(item ?? "").trim();
      if (str && !seen.has(str)) {
        seen.add(str);
        out.push(str);
      }
    }
    return out;
  }

  function splitQueryTerms(query) {
    return normalize(query)
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function entryTypeLabel(entry) {
    if (entry.kind !== undefined) return "Scene";
    if (entry.aka !== undefined && entry.parent !== undefined) return "Genre";
    if (entry.title !== undefined) return "Release";
    if (entry.bio !== undefined || (entry.origin !== undefined && entry.active !== undefined)) return "Artist";
    return "Entry";
  }

  function fieldTokens(value) {
    return normalize(String(value ?? ""))
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  }

  function identityFieldsFor(entry, type) {
    const fields = [];
    const add = (label, value) => {
      if (value == null || value === "") return;
      fields.push({ label, text: String(value) });
    };
    add("Name", entry.name || entry.title || "");
    add("AKA", toStringArray(entry.aka).join(" "));
    if (type === "Release") {
      add("Artist", getArtistNames(entry).join(" "));
    }
    return fields.filter((f) => f.text.trim().length > 0);
  }

  function fullTextFieldsFor(entry) {
    const fields = [];
    const add = (label, value, group) => {
      if (value == null || value === "") return;
      fields.push({ label, text: String(value), group });
    };
    add("Summary", entry.description || entry.summary || entry.bio || "", "description");
    add("Parent", entry.parent ? (genreMap.get(entry.parent)?.name || "") : "", "origin");
    add("Origin", entry.origin || "", "origin");
    add("Period", entry.period || entry.active || entry.years || "", "origin");
    add("History", entry.history || "", "history");
    add("Characteristics", entry.characteristics || "", "history");
    return fields.filter((f) => f.text.trim().length > 0);
  }

  function searchEntries(query, options = {}) {
    const { types, includeFullText = false } = options;
    const raw = String(query ?? "").trim();
    const nq = normalize(raw);
    const terms = splitQueryTerms(raw);

    const allEntries = [];
    for (const g of genres) {
      if (types && !types.includes("Genre")) continue;
      allEntries.push({ entry: g, type: "Genre" });
    }
    for (const s of scenes) {
      if (types && !types.includes("Scene")) continue;
      allEntries.push({ entry: s, type: "Scene" });
    }
    for (const a of artists) {
      if (types && !types.includes("Artist")) continue;
      allEntries.push({ entry: a, type: "Artist" });
    }
    for (const r of releases) {
      if (types && !types.includes("Release")) continue;
      allEntries.push({ entry: r, type: "Release" });
    }

    const identityResults = [];
    const fullTextResults = [];

    for (const { entry, type } of allEntries) {
      const name = entry.name || entry.title || "";
      const nameNorm = normalize(name);
      const nameTokens = fieldTokens(name);
      const akaList = toStringArray(entry.aka);
      const nameSegments = name.split(/[\s/]+/).filter(Boolean);
      const segmentNorms = nameSegments.map((s) => normalize(s));

      let score = 0;
      const matchedFields = new Set();
      let identityMatched = false;
      let fullTextMatched = false;

      // Exact full name/title match (whole name equals whole query)
      if (nq && nameNorm === nq) {
        score = Math.max(score, 1000);
        matchedFields.add("Name");
        identityMatched = true;
      }

      for (const term of terms) {
        const nterm = normalize(term);
        if (!nterm) continue;
        let termBest = 0;

        // 850: exact match on slash-separated segment or AKA
        const allNameBits = [...segmentNorms, ...akaList.map(normalize)];
        if (allNameBits.includes(nterm)) {
          termBest = Math.max(termBest, 850);
          matchedFields.add("AKA");
          identityMatched = true;
        }

        // 900: name starts with query as word prefix (first token) — must outrank
        // segment/AKA matches that occur later in the name so "Hip Hop" beats
        // "Conscious Hip Hop" for query "hip".
        if (nameTokens.length > 0 && nameTokens[0].startsWith(nterm)) {
          termBest = Math.max(termBest, 900);
          matchedFields.add("Name");
          identityMatched = true;
        }

        // 500: whole-word match inside name/title
        if (nameTokens.includes(nterm)) {
          termBest = Math.max(termBest, 500);
          matchedFields.add("Name");
          identityMatched = true;
        }

        // 300: whole-word match inside AKA
        if (akaList.some((a) => fieldTokens(a).includes(nterm))) {
          termBest = Math.max(termBest, 300);
          matchedFields.add("AKA");
          identityMatched = true;
        }

        // 150: prefix-of-word match inside name/title
        if (nameTokens.some((t) => t.startsWith(nterm))) {
          termBest = Math.max(termBest, 150);
          matchedFields.add("Name");
          identityMatched = true;
        }

        // 400: exact/whole-word match on release's artist name
        if (type === "Release") {
          const artistTokens = fieldTokens(getArtistNames(entry).join(" "));
          if (artistTokens.includes(nterm)) {
            termBest = Math.max(termBest, 400);
            matchedFields.add("Artist");
            identityMatched = true;
          }
        }

        if (termBest > 0) score = Math.max(score, termBest);
      }

      // Full-text matching (never outranks identity)
      if (includeFullText) {
        const fFields = fullTextFieldsFor(entry);
        for (const field of fFields) {
          const fTokens = fieldTokens(field.text);
          let fieldScore = 0;
          for (const term of terms) {
            const nterm = normalize(term);
            if (!nterm) continue;
            if (fTokens.includes(nterm)) {
              fullTextMatched = true;
              switch (field.group) {
                case "description": fieldScore = Math.max(fieldScore, 80); break;
                case "origin": fieldScore = Math.max(fieldScore, 60); break;
                case "history": fieldScore = Math.max(fieldScore, 30); break;
              }
              matchedFields.add(field.label);
            }
          }
        }
        if (fullTextMatched && !identityMatched) {
          score = Math.max(score, 1);
        }
      }

      if (score > 0) {
        const result = {
          entry,
          type,
          score,
          terms,
          matchedFields: Array.from(matchedFields),
          kind: identityMatched ? "identity" : "fulltext"
        };
        if (identityMatched) {
          identityResults.push(result);
        } else if (fullTextMatched && includeFullText) {
          fullTextResults.push(result);
        }
      }
    }

    const cmp = (a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return compareStrings(
        String(a.entry.name || a.entry.title || ""),
        String(b.entry.name || b.entry.title || "")
      );
    };

    identityResults.sort(cmp);
    fullTextResults.sort(cmp);

    const results = [...identityResults, ...fullTextResults];
    return {
      query: raw,
      normalized: nq,
      terms,
      results,
      total: results.length,
    };
  }

  function highlight(text, terms) {
    let escaped = escapeHtml(String(text ?? ""));
    if (!terms || !terms.length) return escaped;
    const sorted = [...terms]
      .map((t) => normalize(t))
      .filter(Boolean)
      .sort((a, b) => b.length - a.length);
    if (!sorted.length) return escaped;
    let out = escaped;
    for (const term of sorted) {
      // Match the term at a word start. Highlight the term whether it is a
      // whole word ("soul" in "Soul") or a word prefix ("h" in "Hip Hop").
      // The leading boundary prevents matching inside the middle of a word.
      const re = new RegExp(`(?:^|\\s|[^a-z0-9])(${escapeRegExp(term)})(?=[a-z0-9]|\\s|[^a-z0-9]|$)`, "gi");
      out = out.replace(re, (match, word) => {
        const prefix = match.slice(0, match.length - word.length);
        return `${prefix}<mark>${word}</mark>`;
      });
    }
    return out;
  }

  function buildExcerpt(rawText, queryTokens, maxChars = 160) {
    if (!rawText) return "";
    const text = String(rawText);
    const terms = (queryTokens || []).map((t) => normalize(t)).filter(Boolean);
    if (!terms.length) return "";

    let matchIndex = -1;
    let matchLen = 0;
    for (const term of terms) {
      const re = new RegExp(`(?:^|\\s|[^a-z0-9])(${escapeRegExp(term)})(?=\\s|[^a-z0-9]|$)`, "i");
      const m = text.match(re);
      if (m) {
        const idx = m.index + (m[0].length - m[1].length);
        if (matchIndex === -1 || idx < matchIndex) {
          matchIndex = idx;
          matchLen = m[1].length;
        }
      }
    }
    if (matchIndex === -1) return "";

    let start = Math.max(0, matchIndex - 60);
    let end = Math.min(text.length, matchIndex + matchLen + 100);

    // Reserve room for up to two ellipsis so total visible output <= maxChars
    const ellipsisAllowance = 6;
    let sliceMax = maxChars - ellipsisAllowance;
    if (sliceMax < 20) sliceMax = 20;

    if (end - start > sliceMax) {
      start = end - sliceMax;
      if (start < 0) {
        start = 0;
        end = Math.min(text.length, sliceMax);
      }
    }

    // Don't cut a word at the left edge: advance start to the next whole word
    if (start > 0 && start < matchIndex && !/\s/.test(text[start])) {
      const nextSpace = text.indexOf(" ", start);
      if (nextSpace !== -1 && nextSpace + 1 <= matchIndex) {
        start = nextSpace + 1;
      }
    }
    // Don't cut a word at the right edge: pull end back to the last whole word
    if (end < text.length && end > matchIndex + matchLen && !/\s/.test(text[end - 1])) {
      const prevSpace = text.lastIndexOf(" ", end - 2);
      if (prevSpace !== -1 && prevSpace + 1 >= matchIndex + matchLen) {
        end = prevSpace + 1;
      }
    }

    // Final hard cap on the raw slice
    if (end - start > sliceMax) end = start + sliceMax;

    const sliced = text.slice(start, end);
    let out = escapeHtml(sliced);
    for (const term of terms) {
      const re = new RegExp(`(?:^|\\s|[^a-z0-9])(${escapeRegExp(term)})(?=\\s|[^a-z0-9]|$)`, "gi");
      out = out.replace(re, (match, word) => {
        const prefix = match.slice(0, match.length - word.length);
        return `${prefix}<mark>${word}</mark>`;
      });
    }
    const prefix = start > 0 ? "..." : "";
    const suffix = end < text.length ? "..." : "";
    return `${prefix}${out}${suffix}`;
  }

  function formatNumber(n) {
    return (Number(n) || 0).toLocaleString("en-US");
  }

  function padIndex(i) {
    return String(i + 1).padStart(2, "0");
  }

  function padCount(n) {
    return String(Math.max(0, Number(n) || 0)).padStart(2, "0");
  }

  function plural(count, one, many) {
    const n = Number(count) || 0;
    return `${formatNumber(n)} ${n === 1 ? one : many}`;
  }

  function hasText(value) {
    if (Array.isArray(value)) {
      return value.some((v) => String(v ?? "").trim().length > 0);
    }
    return String(value ?? "").trim().length > 0;
  }

  function getLastUpdatedLabel() {
    const explicit = String(DATA.site?.updated ?? DATA.site?.lastUpdated ?? "").trim();
    if (explicit) return explicit.toUpperCase();
    const parsed = new Date(document.lastModified);
    if (!Number.isNaN(parsed.getTime()) && parsed.getFullYear() >= 2020) {
      return parsed.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase();
    }
    return "JAN 2027";
  }

  function getSceneKind(scene) {
    const raw = String(scene?.kind ?? scene?.type ?? "").trim().toLowerCase();
    if (raw === "scene") return "scene";
    if (raw === "movement") return "movement";
    return "";
  }

  function formatSceneKind(scene) {
    const kind = getSceneKind(scene);
    if (kind === "scene") return "Scene";
    if (kind === "movement") return "Movement";
    return "";
  }

  function getScenePeriod(scene) {
    return String(scene?.period ?? scene?.active ?? scene?.years ?? "").trim();
  }

  function getSceneLabel(items) {
    if (!items.length) return "Scenes & Movements";
    const kinds = new Set(items.map(getSceneKind));
    if (kinds.size === 1) {
      const only = getSceneKind(items[0]);
      if (only === "scene") return items.length === 1 ? "Scene" : "Scenes";
      if (only === "movement") return items.length === 1 ? "Movement" : "Movements";
    }
    return items.length === 1 ? "Scene or movement" : "Scenes & Movements";
  }

  function parseYearValue(year) {
    if (year == null || year === "") return null;
    const n = Number(year);
    if (Number.isFinite(n)) return n;
    const m = String(year).match(/\b(1[5-9]\d{2}|20\d{2}|21\d{2})\b/);
    return m ? Number(m[1]) : null;
  }

  function parseRatingValue(rating) {
    const str = String(rating ?? "").trim();
    if (!str) return null;
    const slash = str.match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
    if (slash) {
      const num = Number(slash[1]);
      const denom = Number(slash[2]);
      return Number.isFinite(num) && denom > 0 ? num / denom : null;
    }
    const plain = Number(str);
    if (!Number.isFinite(plain)) return null;
    return plain > 10 ? plain / 100 : plain / 10;
  }

  function compareNullableNumbers(a, b, dir) {
    const aNull = a === null || !Number.isFinite(a);
    const bNull = b === null || !Number.isFinite(b);
    if (aNull && bNull) return 0;
    if (aNull) return 1;
    if (bNull) return -1;
    return (a - b) * dir;
  }

  function compareStrings(a, b) {
    return String(a ?? "").localeCompare(String(b ?? ""), undefined, { sensitivity: "base" });
  }

  function sortByReleaseRank(list) {
    return [...list].sort((a, b) => {
      const byRating = compareNullableNumbers(parseRatingValue(a.rating), parseRatingValue(b.rating), -1);
      if (byRating !== 0) return byRating;
      const byYear = compareNullableNumbers(parseYearValue(a.year), parseYearValue(b.year), -1);
      if (byYear !== 0) return byYear;
      return compareStrings(a.title, b.title);
    });
  }

  function getExplicitDescription(entry) {
    return String(entry?.description ?? entry?.summary ?? "").trim();
  }

  function renderProse(text) {
    const clean = String(text ?? "").trim();
    if (!clean) return "";
    const paragraphs = clean
      .split(/\r?\n\s*\r?\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => `<p>${escapeHtml(p).replace(/\r?\n/g, "<br>")}</p>`)
      .join("");
    return `<div class="prose">${paragraphs}</div>`;
  }

  function renderCharacteristics(value) {
    if (Array.isArray(value)) {
      const items = value.map((v) => String(v ?? "").trim()).filter(Boolean);
      if (!items.length) return "";
      return `<ul class="bullet-list">${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
    }
    return renderProse(value);
  }

  function joinMetaSlash(parts) {
    return parts
      .filter(Boolean)
      .map((part, idx) => `${idx > 0 ? `<span aria-hidden="true">/</span>` : ""}<span>${escapeHtml(part)}</span>`)
      .join("");
  }

  function renderBreadcrumb(items) {
    const parts = [{ label: "Home", href: "#/" }, ...items];
    return `
      <nav class="breadcrumb" aria-label="Breadcrumb">
        ${parts
          .map((item, idx) => {
            const sep = idx > 0 ? `<span aria-hidden="true">/</span>` : "";
            if (idx === parts.length - 1 || !item.href) {
              return `${sep}<span class="breadcrumb__current">${escapeHtml(item.label)}</span>`;
            }
            return `${sep}<a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>`;
          })
          .join("")}
      </nav>
    `;
  }

  function renderPageHead({ title, metaParts = [], description = "", actionsHtml = "" }) {
    return `
      <section class="page-head">
        <h1 class="page-head__title">${escapeHtml(title)}</h1>
        ${metaParts.length ? `<div class="page-head__meta">${joinMetaSlash(metaParts)}</div>` : ""}
        ${description ? `<p class="page-head__desc">${escapeHtml(description)}</p>` : ""}
        ${actionsHtml ? `<div class="page-head__actions">${actionsHtml}</div>` : ""}
      </section>
    `;
  }

  function setPageTitle(label) {
    document.title = label ? `${label} — ${SITE_TITLE}` : SITE_TITLE;
  }

  function renderGenreLinksHtml(entries) {
    return entries
      .map((g) => `<a class="inline-link" href="#/genre/${encodeURIComponent(g.id)}">${escapeHtml(g.name)}</a>`)
      .join(", ");
  }

  function renderGenreTagsHtml(entries, limit = 0, moreHref = "") {
    if (!entries.length) return "";
    const visible = limit > 0 ? entries.slice(0, limit) : entries;
    const remaining = limit > 0 ? Math.max(0, entries.length - limit) : 0;
    const moreHtml = remaining > 0 && moreHref
      ? `<a class="tag tag--more" href="${escapeHtml(moreHref)}">+${formatNumber(remaining)} more</a>`
      : "";
    return `<div class="tag-list">${visible
      .map((g) => `<a class="tag" href="#/genre/${encodeURIComponent(g.id)}">${escapeHtml(g.name)}</a>`)
      .join("")}${moreHtml}</div>`;
  }

  function renderSceneLinksHtml(entries) {
    return entries
      .map((s) => `<a class="inline-link" href="#/scene/${encodeURIComponent(s.id)}">${escapeHtml(s.name)}</a>`)
      .join(", ");
  }

  function getArtistIds(release) {
    return toStringArray(release.artist ?? release.artists);
  }

  function getArtistNames(release) {
    return getArtistIds(release).map((id) => artistMap.get(id)?.name || id);
  }

  function getArtistLinksHtml(release) {
    const ids = getArtistIds(release);
    if (!ids.length) return "";
    return ids
      .map((id) => {
        const artist = artistMap.get(id);
        return artist
          ? `<a class="inline-link" href="#/artist/${encodeURIComponent(artist.id)}">${escapeHtml(artist.name)}</a>`
          : escapeHtml(id);
      })
      .join(", ");
  }

  function getReleaseGenreIds(release) {
    return toStringArray(release.genres);
  }

  function getReleaseSceneIds(release) {
    return toStringArray(release.scenes);
  }

  function getChildGenres(parentId) {
    return genres
      .filter((g) => (g.parent || null) === parentId)
      .sort((a, b) => compareStrings(a.name, b.name));
  }

  function getGenreAncestors(id) {
    const chain = [];
    const seen = new Set();
    let current = genreMap.get(id);
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      chain.unshift(current);
      current = current.parent ? genreMap.get(current.parent) : null;
    }
    return chain;
  }

  function getDescendantGenreIds(id) {
    const ids = new Set();
    const stack = [id];
    while (stack.length) {
      const current = stack.pop();
      if (!current || ids.has(current)) continue;
      ids.add(current);
      for (const g of genres) {
        if (g.parent === current && !ids.has(g.id)) {
          stack.push(g.id);
        }
      }
    }
    return ids;
  }

  function getReleasesInGenre(genreId) {
    const validIds = getDescendantGenreIds(genreId);
    return sortByReleaseRank(
      releases.filter((r) => getReleaseGenreIds(r).some((gid) => validIds.has(gid)))
    );
  }

  function getReleasesInScene(sceneId) {
    return sortByReleaseRank(
      releases.filter((r) => getReleaseSceneIds(r).includes(sceneId))
    );
  }

  function getSceneRelatedGenres(sceneReleases) {
    const seen = new Set();
    const list = [];
    for (const r of sceneReleases) {
      for (const gid of getReleaseGenreIds(r)) {
        if (!seen.has(gid) && genreMap.has(gid)) {
          seen.add(gid);
          list.push(genreMap.get(gid));
        }
      }
    }
    return list.sort((a, b) => compareStrings(a.name, b.name));
  }

  function getArtistsInGenre(genreId) {
    const validIds = getDescendantGenreIds(genreId);
    const matched = new Set();
    for (const a of artists) {
      if (toStringArray(a.genres).some((gid) => validIds.has(gid))) {
        matched.add(a.id);
      }
    }
    for (const r of releases) {
      if (getReleaseGenreIds(r).some((gid) => validIds.has(gid))) {
        for (const aid of getArtistIds(r)) {
          if (artistMap.has(aid)) matched.add(aid);
        }
      }
    }
    return Array.from(matched)
      .map((id) => artistMap.get(id))
      .filter(Boolean)
      .sort((a, b) => compareStrings(a.name, b.name));
  }

  function getArtistsInScene(sceneId) {
    const matched = new Set();
    for (const a of artists) {
      if (toStringArray(a.scenes).includes(sceneId)) {
        matched.add(a.id);
      }
    }
    for (const r of releases) {
      if (getReleaseSceneIds(r).includes(sceneId)) {
        for (const aid of getArtistIds(r)) {
          if (artistMap.has(aid)) matched.add(aid);
        }
      }
    }
    return Array.from(matched)
      .map((id) => artistMap.get(id))
      .filter(Boolean)
      .sort((a, b) => compareStrings(a.name, b.name));
  }

  function getReleasesByArtist(artistId) {
    return releases
      .filter((r) => getArtistIds(r).includes(artistId))
      .sort((a, b) => {
        const byYear = compareNullableNumbers(parseYearValue(a.year), parseYearValue(b.year), 1);
        if (byYear !== 0) return byYear;
        return compareStrings(a.title, b.title);
      });
  }

  function getArtistGenres(artist) {
    const ids = new Set(toStringArray(artist.genres));
    for (const r of getReleasesByArtist(artist.id)) {
      for (const gid of getReleaseGenreIds(r)) ids.add(gid);
    }
    return Array.from(ids)
      .map((id) => genreMap.get(id))
      .filter(Boolean)
      .sort((a, b) => compareStrings(a.name, b.name));
  }

  function getArtistScenes(artist) {
    const ids = new Set(toStringArray(artist.scenes));
    for (const r of getReleasesByArtist(artist.id)) {
      for (const sid of getReleaseSceneIds(r)) ids.add(sid);
    }
    return Array.from(ids)
      .map((id) => sceneMap.get(id))
      .filter(Boolean)
      .sort((a, b) => compareStrings(a.name, b.name));
  }

  function getPrimaryGenreId(release) {
    return getReleaseGenreIds(release).find((gid) => genreMap.has(gid)) || null;
  }

  function getPrimarySceneId(release) {
    return getReleaseSceneIds(release).find((sid) => sceneMap.has(sid)) || null;
  }

  function normalizeTracks(tracks) {
    if (!Array.isArray(tracks)) return [];
    return tracks
      .map((t) => {
        if (typeof t === "string") return { title: t.trim(), length: "" };
        if (t && typeof t === "object") {
          return {
            title: String(t.title ?? t.name ?? "").trim(),
            length: String(t.length ?? t.duration ?? "").trim()
          };
        }
        return { title: "", length: "" };
      })
      .filter((t) => t.title);
  }

  function populateFooter() {
    // Footer is now a minimal single-row bar; no stats, quick-jump, or colophon.
  }

  function renderCoverStrip(items) {
    const covers = items.filter((r) => r.cover).slice(0, 4);
    if (!covers.length) return "";
    return `<div class="cover-strip">${covers
      .map((r) => `<a href="#/release/${encodeURIComponent(r.id)}" title="${escapeHtml(r.title)}"><img src="${escapeHtml(r.cover)}" alt="${escapeHtml(r.title)}" loading="lazy"></a>`)
      .join("")}</div>`;
  }

  function renderCatalogHeader({ titleLabel, metaLabel, bodyLabel }) {
    return `
      <div class="catalog-cols" aria-hidden="true">
        <span class="catalog-cols__num">No.</span>
        <span class="catalog-cols__title">${escapeHtml(titleLabel)}</span>
        <span class="catalog-cols__meta">${escapeHtml(metaLabel)}</span>
        <span class="catalog-cols__body">${escapeHtml(bodyLabel)}</span>
        <span class="catalog-cols__action">Open</span>
      </div>
    `;
  }

  function renderGenreRow(g, index) {
    const childGenres = getChildGenres(g.id);
    const genreReleases = getReleasesInGenre(g.id);
    const parentGenre = g.parent ? genreMap.get(g.parent) : null;
    const akaList = toStringArray(g.aka);
    const desc = getExplicitDescription(g);
    const href = `#/genre/${encodeURIComponent(g.id)}`;

    const subMetaParts = [];
    if (childGenres.length > 0) subMetaParts.push(plural(childGenres.length, "subgenre", "subgenres"));
    if (genreReleases.length > 0) subMetaParts.push(plural(genreReleases.length, "release", "releases"));
    if (!subMetaParts.length) subMetaParts.push("Genre entry");

    const tagsHtml = renderGenreTagsHtml(childGenres, 12, href);

    return `
      <article class="catalog-row">
        <div class="catalog-row__num">${padIndex(index)}</div>

        <div class="catalog-row__title-col">
          <h3 class="catalog-row__title"><a href="${escapeHtml(href)}">${escapeHtml(g.name)}</a></h3>
          <div class="catalog-row__submeta">${escapeHtml(subMetaParts.join(" / "))}</div>
        </div>

        <div class="catalog-row__meta-col">
          <dl class="meta-grid">
            <dt>Origin</dt>
            <dd>${escapeHtml(g.origin ? String(g.origin).trim() : "—")}</dd>
            <dt>Parent</dt>
            <dd>${escapeHtml(parentGenre ? parentGenre.name : "Top-level")}</dd>
            <dt>AKA</dt>
            <dd>${escapeHtml(akaList.length ? akaList.join(", ") : "—")}</dd>
          </dl>
        </div>

        <div class="catalog-row__body-col">
          ${desc ? `<p class="catalog-row__desc">${escapeHtml(desc)}</p>` : ""}
          ${tagsHtml}
          ${renderCoverStrip(genreReleases)}
        </div>

        <div class="catalog-row__action-col">
          <a class="catalog-row__arrow" href="${escapeHtml(href)}" aria-label="Open ${escapeHtml(g.name)}">→</a>
        </div>
      </article>
    `;
  }

  function renderSceneRow(s, index) {
    const kindLabel = formatSceneKind(s) || "Scene / Movement";
    const period = getScenePeriod(s);
    const region = String(s.origin ?? "").trim();
    const akaList = toStringArray(s.aka);
    const sceneReleases = getReleasesInScene(s.id);
    const relatedGenres = getSceneRelatedGenres(sceneReleases);
    const desc = getExplicitDescription(s);
    const href = `#/scene/${encodeURIComponent(s.id)}`;

    const subMetaParts = [kindLabel];
    if (sceneReleases.length > 0) subMetaParts.push(plural(sceneReleases.length, "release", "releases"));

    return `
      <article class="catalog-row">
        <div class="catalog-row__num">${padIndex(index)}</div>

        <div class="catalog-row__title-col">
          <h3 class="catalog-row__title"><a href="${escapeHtml(href)}">${escapeHtml(s.name)}</a></h3>
          <div class="catalog-row__submeta">${escapeHtml(subMetaParts.join(" / "))}</div>
        </div>

        <div class="catalog-row__meta-col">
          <dl class="meta-grid">
            <dt>Era</dt>
            <dd>${escapeHtml(period || "—")}</dd>
            <dt>Region</dt>
            <dd>${escapeHtml(region || "—")}</dd>
            <dt>AKA</dt>
            <dd>${escapeHtml(akaList.length ? akaList.join(", ") : "—")}</dd>
          </dl>
        </div>

        <div class="catalog-row__body-col">
          ${desc ? `<p class="catalog-row__desc">${escapeHtml(desc)}</p>` : ""}
          ${relatedGenres.length ? renderGenreTagsHtml(relatedGenres, 8, href) : ""}
          ${renderCoverStrip(sceneReleases)}
        </div>

        <div class="catalog-row__action-col">
          <a class="catalog-row__arrow" href="${escapeHtml(href)}" aria-label="Open ${escapeHtml(s.name)}">→</a>
        </div>
      </article>
    `;
  }

  function renderReleaseCard(release, rank = null) {
    const artistNames = getArtistNames(release).join(", ");
    const subParts = [];
    if (artistNames) subParts.push(artistNames);
    if (release.year) subParts.push(String(release.year));

    const fallbackText = [release.type, release.year].filter(Boolean).join(" / ") || "No cover";
    const media = release.cover
      ? `<img src="${escapeHtml(release.cover)}" alt="${escapeHtml(release.title)}" loading="lazy" data-fallback="${escapeHtml(fallbackText)}">`
      : `<span class="cover-fallback">${escapeHtml(fallbackText)}</span>`;

    return `
      <a class="release-card" href="#/release/${encodeURIComponent(release.id)}">
        <div class="release-card__media">${media}</div>
        <div class="release-card__info">
          ${rank !== null ? `<span class="release-card__rank">${padIndex(rank - 1)}</span>` : ""}
          <div class="release-card__text">
            <div class="release-card__title" title="${escapeHtml(release.title)}">${escapeHtml(release.title)}</div>
            ${subParts.length ? `<div class="release-card__sub">${escapeHtml(subParts.join(" / "))}</div>` : ""}
          </div>
        </div>
      </a>
    `;
  }

  function renderShelfSection({ id, heading, totalCount, items, showRank, viewAllHref = null, viewAllLabel = "" }) {
    const countHtml = typeof totalCount === "number"
      ? `<span class="section__count">${padCount(totalCount)}</span>`
      : "";

    const actionHtml = viewAllHref
      ? `<a class="btn" href="${escapeHtml(viewAllHref)}">${escapeHtml(viewAllLabel)} →</a>`
      : `<button type="button" class="btn" data-toggle-grid="${escapeHtml(id)}" aria-expanded="false" hidden>Show all</button>`;

    return `
      <section class="section" id="section-${escapeHtml(id)}" data-shelf-section="${escapeHtml(id)}">
        <div class="section__head">
          <div class="section__head-left">
            <h2 class="section__title">${escapeHtml(heading)}${countHtml}</h2>
          </div>
          <div class="section__controls">
            <button type="button" class="btn btn--icon" data-shelf-prev="${escapeHtml(id)}" aria-label="Scroll left" hidden disabled>‹</button>
            <button type="button" class="btn btn--icon" data-shelf-next="${escapeHtml(id)}" aria-label="Scroll right" hidden disabled>›</button>
            ${actionHtml}
          </div>
        </div>
        <div class="section__rule">
          <div class="shelf" id="${escapeHtml(id)}">
            ${items.map((r, i) => renderReleaseCard(r, showRank ? i + 1 : null)).join("")}
          </div>
        </div>
      </section>
    `;
  }

  function updateShelfControls(section) {
    const shelf = section.querySelector(".shelf");
    const prev = section.querySelector("[data-shelf-prev]");
    const next = section.querySelector("[data-shelf-next]");
    const toggle = section.querySelector("[data-toggle-grid]");
    if (!shelf) return;

    const isGrid = shelf.classList.contains("is-grid");
    const maxScroll = shelf.scrollWidth - shelf.clientWidth;
    const canScroll = !isGrid && maxScroll > 2;

    if (prev && next) {
      prev.hidden = !canScroll;
      next.hidden = !canScroll;
      prev.disabled = !canScroll || shelf.scrollLeft <= 2;
      next.disabled = !canScroll || shelf.scrollLeft >= maxScroll - 2;
    }

    if (toggle) {
      toggle.hidden = !isGrid && !canScroll;
    }
  }

  function initShelves() {
    mainEl.querySelectorAll("[data-shelf-section]").forEach((section) => {
      const shelf = section.querySelector(".shelf");
      const prev = section.querySelector("[data-shelf-prev]");
      const next = section.querySelector("[data-shelf-next]");
      if (!shelf) return;

      const step = () => Math.max(200, shelf.clientWidth * 0.8);

      prev?.addEventListener("click", () => {
        shelf.scrollBy({ left: -step(), behavior: "smooth" });
      });
      next?.addEventListener("click", () => {
        shelf.scrollBy({ left: step(), behavior: "smooth" });
      });
      shelf.addEventListener("scroll", () => updateShelfControls(section), { passive: true });
      requestAnimationFrame(() => updateShelfControls(section));
    });
  }

  function renderSubgenreTree(parentId, visited) {
    const children = getChildGenres(parentId).filter((g) => !visited.has(g.id));
    if (!children.length) return "";

    return `<div class="tree-list">${children
      .map((sg) => {
        const nextVisited = new Set(visited);
        nextVisited.add(sg.id);
        const grandChildren = getChildGenres(sg.id).filter((c) => !nextVisited.has(c.id));
        const hasKids = grandChildren.length > 0;
        const relCount = getReleasesInGenre(sg.id).length;

        const metaParts = [];
        if (hasKids) metaParts.push(plural(grandChildren.length, "subgenre", "subgenres"));
        if (relCount > 0) metaParts.push(plural(relCount, "release", "releases"));

        const toggleHtml = hasKids
          ? `<button type="button" class="tree-toggle" data-tree-toggle aria-expanded="false" aria-label="Show subgenres of ${escapeHtml(sg.name)}">▾</button>`
          : `<span class="tree-spacer" aria-hidden="true">—</span>`;

        const kidsHtml = hasKids
          ? `<div class="tree-children" hidden>${renderSubgenreTree(sg.id, nextVisited)}</div>`
          : "";

        return `
          <div class="tree-node">
            <div class="tree-row">
              ${toggleHtml}
              <a class="tree-link" href="#/genre/${encodeURIComponent(sg.id)}">${escapeHtml(sg.name)}</a>
              ${metaParts.length ? `<span class="tree-meta">${escapeHtml(metaParts.join(" / "))}</span>` : ""}
            </div>
            ${kidsHtml}
          </div>
        `;
      })
      .join("")}</div>`;
  }

  function renderArtistRows(list, numbered = false) {
    return `
      <div class="row-list">
        ${list
          .map((a, i) => {
            const count = getReleasesByArtist(a.id).length;
            const rowMeta = [a.origin, count > 0 ? plural(count, "release", "releases") : ""].filter(Boolean).join(" / ");
            const numHtml = numbered ? `<span class="row-item__num">${padIndex(i)}</span>` : "";
            return `
              <a class="row-item" href="#/artist/${encodeURIComponent(a.id)}">
                <span class="row-item__main">${numHtml}${escapeHtml(a.name)}</span>
                ${rowMeta ? `<span class="row-item__meta">${escapeHtml(rowMeta)}</span>` : ""}
              </a>
            `;
          })
          .join("")}
      </div>
    `;
  }

  function renderHome() {
    setPageTitle("");
    const topGenres = getChildGenres(null);
    const sortedScenes = [...scenes].sort((a, b) => compareStrings(a.name, b.name));
    const missionText = String(DATA.site?.note || "").trim() || DEFAULT_MISSION;
    const recentReleases = [...releases]
      .sort((a, b) => {
        const byYear = compareNullableNumbers(parseYearValue(a.year), parseYearValue(b.year), -1);
        if (byYear !== 0) return byYear;
        return compareStrings(a.title, b.title);
      })
      .slice(0, 12);

    const lastUpdated = getLastUpdatedLabel();

    const genresBlock = topGenres.length
      ? `
        <section class="section">
          <div class="section__head">
            <div class="section__head-left">
              <h2 class="section__title">Genres<span class="section__count">${padCount(topGenres.length)}</span></h2>
            </div>
            <a class="btn" href="#/index/genres">All genres →</a>
          </div>
          <div class="catalog-table">
            ${renderCatalogHeader({
              titleLabel: "Genre",
              metaLabel: "Classification",
              bodyLabel: "Description / Subgenres"
            })}
            ${topGenres.map((g, i) => renderGenreRow(g, i)).join("")}
          </div>
        </section>
      `
      : "";

    const scenesBlock = sortedScenes.length
      ? `
        <section class="section">
          <div class="section__head">
            <div class="section__head-left">
              <h2 class="section__title">Scenes &amp; Movements<span class="section__count">${padCount(sortedScenes.length)}</span></h2>
            </div>
            <a class="btn" href="#/index/scenes">All scenes →</a>
          </div>
          <div class="catalog-table">
            ${renderCatalogHeader({
              titleLabel: "Scene / Movement",
              metaLabel: "Era / Region / AKA",
              bodyLabel: "Description / Related"
            })}
            ${sortedScenes.map((s, i) => renderSceneRow(s, i)).join("")}
          </div>
        </section>
      `
      : "";

    const releasesBlock = recentReleases.length
      ? renderShelfSection({
          id: "home-releases",
          heading: "Releases",
          totalCount: releases.length,
          items: recentReleases,
          showRank: false,
          viewAllHref: "#/index/releases",
          viewAllLabel: "Full index"
        })
      : "";

    if (!genresBlock && !scenesBlock && !releasesBlock) {
      releasesBlock = `<section class="section"><div class="section__rule"><p class="status-text">No entries yet.</p></div></section>`;
    }

    mainEl.innerHTML = `
      <section class="hero">
        <div class="hero__masthead">
          <h1 class="hero__title">${escapeHtml(SITE_TITLE)}</h1>
        </div>

        <div class="hero__sub">
          ${missionText ? `<div class="hero__mission"><p>${escapeHtml(missionText)}</p></div>` : ""}
          <div class="hero__stats" role="region" aria-label="Archive statistics">
            <div class="stat-cell">
              <span class="stat-cell__label">Last Updated</span>
              <span class="stat-cell__val">${escapeHtml(lastUpdated)}</span>
            </div>
            <div class="stat-cell">
              <span class="stat-cell__label">Genres</span>
              <span class="stat-cell__val">${padCount(genres.length)}</span>
            </div>
            <div class="stat-cell">
              <span class="stat-cell__label">Scenes</span>
              <span class="stat-cell__val">${padCount(scenes.length)}</span>
            </div>
            ${artists.length > 0 ? `
              <div class="stat-cell">
                <span class="stat-cell__label">Artists</span>
                <span class="stat-cell__val">${padCount(artists.length)}</span>
              </div>
            ` : ""}
            ${releases.length > 0 ? `
              <div class="stat-cell">
                <span class="stat-cell__label">Releases</span>
                <span class="stat-cell__val">${padCount(releases.length)}</span>
              </div>
            ` : ""}
          </div>
        </div>
      </section>

      ${genresBlock}
      ${scenesBlock}
      ${releasesBlock}
    `;

    initShelves();
  }

  function renderGenre(id) {
    const genre = genreMap.get(id);
    if (!genre) {
      renderNotFound(`Genre "${id}" was not found.`);
      return;
    }

    const ancestors = getGenreAncestors(id);
    setPageTitle(genre.name);

    const subgenres = getChildGenres(id);
    const totalSubgenres = Math.max(0, getDescendantGenreIds(id).size - 1);
    const genreReleases = getReleasesInGenre(id);
    const genreArtists = getArtistsInGenre(id);
    const parentGenre = genre.parent ? genreMap.get(genre.parent) : null;
    const akaList = toStringArray(genre.aka);
    const description = getExplicitDescription(genre);
    const hasHistory = hasText(genre.history);
    const hasCharacteristics = hasText(genre.characteristics);

    const metaParts = [];
    if (akaList.length) metaParts.push(`AKA: ${akaList.join(", ")}`);
    if (genreReleases.length > 0) metaParts.push(plural(genreReleases.length, "release", "releases"));
    if (subgenres.length > 0) metaParts.push(plural(subgenres.length, "subgenre", "subgenres"));
    if (genre.origin) metaParts.push(String(genre.origin).trim());

    const mainSections = [];
    const tocItems = [];

    if (genreReleases.length > 0) {
      tocItems.push({ id: "section-genre-shelf", label: "Releases", count: genreReleases.length });
    }

    if (hasHistory) {
      mainSections.push(`
        <section class="section" id="section-history">
          <div class="section__head"><h2 class="section__title">History</h2></div>
          <div class="section__rule">${renderProse(genre.history)}</div>
        </section>
      `);
      tocItems.push({ id: "section-history", label: "History" });
    }

    if (hasCharacteristics) {
      mainSections.push(`
        <section class="section" id="section-characteristics">
          <div class="section__head"><h2 class="section__title">Characteristics</h2></div>
          <div class="section__rule">${renderCharacteristics(genre.characteristics)}</div>
        </section>
      `);
      tocItems.push({ id: "section-characteristics", label: "Characteristics" });
    }

    if (subgenres.length > 0) {
      mainSections.push(`
        <section class="section" id="section-subgenres">
          <div class="section__head">
            <h2 class="section__title">Subgenres<span class="section__count">${padCount(subgenres.length)}</span></h2>
          </div>
          ${renderSubgenreTree(id, new Set([id]))}
        </section>
      `);
      tocItems.push({ id: "section-subgenres", label: "Subgenres", count: subgenres.length });
    }

    if (genreArtists.length > 0) {
      mainSections.push(`
        <section class="section" id="section-artists">
          <div class="section__head">
            <h2 class="section__title">Artists<span class="section__count">${padCount(genreArtists.length)}</span></h2>
          </div>
          ${renderArtistRows(genreArtists, true)}
        </section>
      `);
      tocItems.push({ id: "section-artists", label: "Artists", count: genreArtists.length });
    }

    const detailRows = [];
    if (parentGenre) {
      detailRows.push(`
        <div class="meta-row">
          <span class="meta-key">Parent</span>
          <span class="meta-val"><a class="inline-link" href="#/genre/${encodeURIComponent(parentGenre.id)}">${escapeHtml(parentGenre.name)}</a></span>
        </div>
      `);
    }
    if (genre.origin) {
      detailRows.push(`
        <div class="meta-row">
          <span class="meta-key">Origin</span>
          <span class="meta-val">${escapeHtml(genre.origin)}</span>
        </div>
      `);
    }
    if (akaList.length) {
      detailRows.push(`
        <div class="meta-row">
          <span class="meta-key">AKA</span>
          <span class="meta-val">${escapeHtml(akaList.join(", "))}</span>
        </div>
      `);
    }
    if (subgenres.length > 0) {
      const subText = totalSubgenres > subgenres.length
        ? `${formatNumber(subgenres.length)} (${formatNumber(totalSubgenres)} total)`
        : formatNumber(subgenres.length);
      detailRows.push(`
        <div class="meta-row">
          <span class="meta-key">${subgenres.length === 1 && totalSubgenres === 1 ? "Subgenre" : "Subgenres"}</span>
          <span class="meta-val">${escapeHtml(subText)}</span>
        </div>
      `);
    }
    if (genreReleases.length > 0) {
      detailRows.push(`
        <div class="meta-row">
          <span class="meta-key">${genreReleases.length === 1 ? "Release" : "Releases"}</span>
          <span class="meta-val">${formatNumber(genreReleases.length)}</span>
        </div>
      `);
    }
    if (genreArtists.length > 0) {
      detailRows.push(`
        <div class="meta-row">
          <span class="meta-key">${genreArtists.length === 1 ? "Artist" : "Artists"}</span>
          <span class="meta-val">${formatNumber(genreArtists.length)}</span>
        </div>
      `);
    }

    const railBlocks = [];
    if (detailRows.length > 0) {
      railBlocks.push(`
        <div class="panel">
          <div class="panel__title">Details</div>
          <div class="meta-list">${detailRows.join("")}</div>
        </div>
      `);
    }
    if (tocItems.length >= 2) {
      railBlocks.push(`
        <div class="panel">
          <div class="panel__title">Contents</div>
          <div class="toc-list">
            ${tocItems
              .map(
                (item) => `
                  <button type="button" class="toc-btn" data-scroll-to="${escapeHtml(item.id)}">
                    <span>${escapeHtml(item.label)}</span>
                    ${typeof item.count === "number" ? `<span class="toc-btn__count">${formatNumber(item.count)}</span>` : ""}
                  </button>
                `
              )
              .join("")}
          </div>
        </div>
      `);
    }

    const hasMain = mainSections.length > 0;
    const hasRail = railBlocks.length > 0;

    mainEl.innerHTML = `
      ${renderBreadcrumb(
        ancestors.map((g) => ({
          label: g.name,
          href: `#/genre/${encodeURIComponent(g.id)}`
        }))
      )}

      ${renderPageHead({
        title: genre.name,
        metaParts,
        description,
        actionsHtml: description && hasHistory
          ? `<button type="button" class="text-link" data-scroll-to="section-history">Read history ↓</button>`
          : ""
      })}

      ${
        genreReleases.length > 0
          ? renderShelfSection({
              id: "genre-shelf",
              heading: "Top-ranked releases",
              totalCount: genreReleases.length,
              items: genreReleases,
              showRank: true
            })
          : ""
      }

      ${
        hasMain || hasRail
          ? `
            <div class="editorial-grid${!hasRail ? " editorial-grid--single" : ""}">
              <div class="editorial-main">
                ${hasMain ? mainSections.join("") : `<p class="status-text">No entries yet.</p>`}
              </div>
              ${hasRail ? `<aside class="editorial-rail" aria-label="Details">${railBlocks.join("")}</aside>` : ""}
            </div>
          `
          : (genreReleases.length === 0 ? `<p class="status-text">No entries yet.</p>` : "")
      }
    `;

    initShelves();
  }

  function renderScene(id) {
    const scene = sceneMap.get(id);
    if (!scene) {
      renderNotFound(`Scene or movement "${id}" was not found.`);
      return;
    }

    setPageTitle(scene.name);
    const kindLabel = formatSceneKind(scene);
    const period = getScenePeriod(scene);
    const sceneReleases = getReleasesInScene(id);
    const sceneArtists = getArtistsInScene(id);
    const akaList = toStringArray(scene.aka);
    const description = getExplicitDescription(scene);
    const hasHistory = hasText(scene.history);
    const hasCharacteristics = hasText(scene.characteristics);

    const metaParts = [];
    if (kindLabel) metaParts.push(kindLabel);
    if (period) metaParts.push(period);
    if (scene.origin) metaParts.push(String(scene.origin).trim());
    if (akaList.length) metaParts.push(`AKA: ${akaList.join(", ")}`);
    if (sceneReleases.length > 0) metaParts.push(plural(sceneReleases.length, "release", "releases"));

    const mainSections = [];
    const tocItems = [];

    if (sceneReleases.length > 0) {
      tocItems.push({ id: "section-scene-shelf", label: "Releases", count: sceneReleases.length });
    }

    if (hasHistory) {
      mainSections.push(`
        <section class="section" id="section-history">
          <div class="section__head"><h2 class="section__title">History</h2></div>
          <div class="section__rule">${renderProse(scene.history)}</div>
        </section>
      `);
      tocItems.push({ id: "section-history", label: "History" });
    }

    if (hasCharacteristics) {
      mainSections.push(`
        <section class="section" id="section-characteristics">
          <div class="section__head"><h2 class="section__title">Characteristics</h2></div>
          <div class="section__rule">${renderCharacteristics(scene.characteristics)}</div>
        </section>
      `);
      tocItems.push({ id: "section-characteristics", label: "Characteristics" });
    }

    if (sceneArtists.length > 0) {
      mainSections.push(`
        <section class="section" id="section-artists">
          <div class="section__head">
            <h2 class="section__title">Artists<span class="section__count">${padCount(sceneArtists.length)}</span></h2>
          </div>
          ${renderArtistRows(sceneArtists, true)}
        </section>
      `);
      tocItems.push({ id: "section-artists", label: "Artists", count: sceneArtists.length });
    }

    const detailRows = [];
    if (kindLabel) {
      detailRows.push(`
        <div class="meta-row">
          <span class="meta-key">Type</span>
          <span class="meta-val">${escapeHtml(kindLabel)}</span>
        </div>
      `);
    }
    if (period) {
      detailRows.push(`
        <div class="meta-row">
          <span class="meta-key">Era</span>
          <span class="meta-val">${escapeHtml(period)}</span>
        </div>
      `);
    }
    if (scene.origin) {
      detailRows.push(`
        <div class="meta-row">
          <span class="meta-key">Region</span>
          <span class="meta-val">${escapeHtml(scene.origin)}</span>
        </div>
      `);
    }
    if (akaList.length) {
      detailRows.push(`
        <div class="meta-row">
          <span class="meta-key">AKA</span>
          <span class="meta-val">${escapeHtml(akaList.join(", "))}</span>
        </div>
      `);
    }
    if (sceneReleases.length > 0) {
      detailRows.push(`
        <div class="meta-row">
          <span class="meta-key">${sceneReleases.length === 1 ? "Release" : "Releases"}</span>
          <span class="meta-val">${formatNumber(sceneReleases.length)}</span>
        </div>
      `);
    }
    if (sceneArtists.length > 0) {
      detailRows.push(`
        <div class="meta-row">
          <span class="meta-key">${sceneArtists.length === 1 ? "Artist" : "Artists"}</span>
          <span class="meta-val">${formatNumber(sceneArtists.length)}</span>
        </div>
      `);
    }

    const railBlocks = [];
    if (detailRows.length > 0) {
      railBlocks.push(`
        <div class="panel">
          <div class="panel__title">Details</div>
          <div class="meta-list">${detailRows.join("")}</div>
        </div>
      `);
    }
    if (tocItems.length >= 2) {
      railBlocks.push(`
        <div class="panel">
          <div class="panel__title">Contents</div>
          <div class="toc-list">
            ${tocItems
              .map(
                (item) => `
                  <button type="button" class="toc-btn" data-scroll-to="${escapeHtml(item.id)}">
                    <span>${escapeHtml(item.label)}</span>
                    ${typeof item.count === "number" ? `<span class="toc-btn__count">${formatNumber(item.count)}</span>` : ""}
                  </button>
                `
              )
              .join("")}
          </div>
        </div>
      `);
    }

    const hasMain = mainSections.length > 0;
    const hasRail = railBlocks.length > 0;

    mainEl.innerHTML = `
      ${renderBreadcrumb([
        { label: "Scenes & Movements", href: "#/index/scenes" },
        { label: scene.name }
      ])}

      ${renderPageHead({
        title: scene.name,
        metaParts,
        description,
        actionsHtml: description && hasHistory
          ? `<button type="button" class="text-link" data-scroll-to="section-history">Read history ↓</button>`
          : ""
      })}

      ${
        sceneReleases.length > 0
          ? renderShelfSection({
              id: "scene-shelf",
              heading: "Top-ranked releases",
              totalCount: sceneReleases.length,
              items: sceneReleases,
              showRank: true
            })
          : ""
      }

      ${
        hasMain || hasRail
          ? `
            <div class="editorial-grid${!hasRail ? " editorial-grid--single" : ""}">
              <div class="editorial-main">
                ${hasMain ? mainSections.join("") : `<p class="status-text">No entries yet.</p>`}
              </div>
              ${hasRail ? `<aside class="editorial-rail" aria-label="Details">${railBlocks.join("")}</aside>` : ""}
            </div>
          `
          : (sceneReleases.length === 0 ? `<p class="status-text">No entries yet.</p>` : "")
      }
    `;

    initShelves();
  }

  function renderRelease(id) {
    const release = releaseMap.get(id);
    if (!release) {
      renderNotFound(`Release "${id}" was not found.`);
      return;
    }

    const artistLinks = getArtistLinksHtml(release);
    const artistNames = getArtistNames(release).join(", ");
    const primaryGenreId = getPrimaryGenreId(release);
    const primarySceneId = getPrimarySceneId(release);
    setPageTitle(release.title);

    const linkedGenres = getReleaseGenreIds(release)
      .map((gid) => genreMap.get(gid))
      .filter(Boolean);
    const linkedScenes = getReleaseSceneIds(release)
      .map((sid) => sceneMap.get(sid))
      .filter(Boolean);

    const breadcrumbItems = [];
    if (primaryGenreId) {
      for (const g of getGenreAncestors(primaryGenreId)) {
        breadcrumbItems.push({ label: g.name, href: `#/genre/${encodeURIComponent(g.id)}` });
      }
    } else if (primarySceneId) {
      const scene = sceneMap.get(primarySceneId);
      breadcrumbItems.push({ label: "Scenes & Movements", href: "#/index/scenes" });
      breadcrumbItems.push({ label: scene.name, href: `#/scene/${encodeURIComponent(scene.id)}` });
    }
    breadcrumbItems.push({ label: release.title });

    const fallbackText = [release.type, release.year].filter(Boolean).join(" / ") || "No cover";
    const coverHtml = release.cover
      ? `
        <button type="button" class="release-hero__cover-btn" id="open-cover-btn" aria-label="View full cover">
          <img src="${escapeHtml(release.cover)}" alt="${escapeHtml(release.title)}" data-fallback="${escapeHtml(fallbackText)}">
        </button>
      `
      : `<div class="release-hero__placeholder">${escapeHtml(fallbackText)}</div>`;

    const factRows = [];
    if (release.year) {
      factRows.push(`<dt>Year</dt><dd>${escapeHtml(release.year)}</dd>`);
    }
    if (release.type) {
      factRows.push(`<dt>Type</dt><dd>${escapeHtml(release.type)}</dd>`);
    }
    if (release.rating != null && String(release.rating).trim() !== "") {
      factRows.push(`<dt>Rating</dt><dd><span class="rating-badge">${escapeHtml(release.rating)}</span></dd>`);
    }
    if (linkedGenres.length > 0) {
      factRows.push(`<dt>${linkedGenres.length === 1 ? "Genre" : "Genres"}</dt><dd>${renderGenreTagsHtml(linkedGenres)}</dd>`);
    }
    if (linkedScenes.length > 0) {
      factRows.push(`<dt>${escapeHtml(getSceneLabel(linkedScenes))}</dt><dd>${renderSceneLinksHtml(linkedScenes)}</dd>`);
    }

    const tracks = normalizeTracks(release.tracks);
    const hasHistory = hasText(release.history);
    const hasReview = hasText(release.review);

    const mainSections = [];
    if (hasHistory) {
      mainSections.push(`
        <section class="section">
          <div class="section__head"><h2 class="section__title">History</h2></div>
          <div class="section__rule">${renderProse(release.history)}</div>
        </section>
      `);
    }
    if (hasReview) {
      mainSections.push(`
        <section class="section">
          <div class="section__head"><h2 class="section__title">Review</h2></div>
          <div class="section__rule">${renderProse(release.review)}</div>
        </section>
      `);
    }

    const hasTracks = tracks.length > 0;
    const tracklistHtml = hasTracks
      ? `
        <aside class="editorial-rail" aria-label="Tracklist">
          <div class="panel">
            <div class="panel__title">Tracklist (${plural(tracks.length, "track", "tracks")})</div>
            <div class="row-list row-list--panel">
              ${tracks
                .map(
                  (t, i) => `
                    <div class="row-item">
                      <span class="row-item__main"><span class="track-num">${padIndex(i)}</span>${escapeHtml(t.title)}</span>
                      ${t.length ? `<span class="row-item__meta">${escapeHtml(t.length)}</span>` : ""}
                    </div>
                  `
                )
                .join("")}
            </div>
          </div>
        </aside>
      `
      : "";

    mainEl.innerHTML = `
      ${renderBreadcrumb(breadcrumbItems)}

      <section class="release-hero">
        <div class="release-hero__media-col">${coverHtml}</div>
        <div class="release-hero__meta-col">
          <h1 class="page-head__title">${escapeHtml(release.title)}</h1>
          ${artistLinks ? `<div class="release-hero__artist">${artistLinks}</div>` : ""}
          ${factRows.length ? `<dl class="release-facts">${factRows.join("")}</dl>` : ""}
        </div>
      </section>

      ${
        mainSections.length || hasTracks
          ? `
            <div class="editorial-grid${!hasTracks ? " editorial-grid--single" : ""}">
              <div class="editorial-main">
                ${mainSections.length ? mainSections.join("") : `<p class="status-text">No notes yet.</p>`}
              </div>
              ${tracklistHtml}
            </div>
          `
          : ""
      }
    `;

    const openCoverBtn = document.getElementById("open-cover-btn");
    if (openCoverBtn) {
      openCoverBtn.addEventListener("click", () => {
        openLightbox(
          release.cover,
          release.title,
          [artistNames, release.year, release.type].filter(Boolean).join(" / ")
        );
      });
    }
  }

  function renderArtist(id) {
    const artist = artistMap.get(id);
    if (!artist) {
      renderNotFound(`Artist "${id}" was not found.`);
      return;
    }

    setPageTitle(artist.name);
    const artistReleases = getReleasesByArtist(artist.id);
    const artistGenres = getArtistGenres(artist);
    const artistScenes = getArtistScenes(artist);
    const hasBio = hasText(artist.bio);

    const metaParts = [];
    if (artist.origin) metaParts.push(String(artist.origin).trim());
    if (artist.active) metaParts.push(String(artist.active).trim());
    if (artistReleases.length > 0) metaParts.push(plural(artistReleases.length, "release", "releases"));

    const railBlocks = [];
    if (artistGenres.length > 0) {
      railBlocks.push(`
        <div class="panel">
          <div class="panel__title">${artistGenres.length === 1 ? "Genre" : "Genres"}</div>
          ${renderGenreTagsHtml(artistGenres)}
        </div>
      `);
    }
    if (artistScenes.length > 0) {
      railBlocks.push(`
        <div class="panel">
          <div class="panel__title">${escapeHtml(getSceneLabel(artistScenes))}</div>
          <div class="row-list row-list--panel">
            ${artistScenes
              .map((s) => `<a class="row-item" href="#/scene/${encodeURIComponent(s.id)}"><span class="row-item__main">${escapeHtml(s.name)}</span></a>`)
              .join("")}
          </div>
        </div>
      `);
    }

    const hasRail = railBlocks.length > 0;

    mainEl.innerHTML = `
      ${renderBreadcrumb([
        { label: "Artists", href: "#/index/artists" },
        { label: artist.name }
      ])}

      ${renderPageHead({ title: artist.name, metaParts })}

      ${
        artistReleases.length > 0
          ? renderShelfSection({
              id: "artist-shelf",
              heading: "Releases",
              totalCount: artistReleases.length,
              items: artistReleases,
              showRank: false
            })
          : ""
      }

      ${
        hasBio || hasRail
          ? `
            <div class="editorial-grid${!hasRail ? " editorial-grid--single" : ""}">
              <div class="editorial-main">
                ${
                  hasBio
                    ? `
                      <section class="section">
                        <div class="section__head"><h2 class="section__title">Biography</h2></div>
                        <div class="section__rule">${renderProse(artist.bio)}</div>
                      </section>
                    `
                    : ""
                }
              </div>
              ${hasRail ? `<aside class="editorial-rail" aria-label="Genres and scenes">${railBlocks.join("")}</aside>` : ""}
            </div>
          `
          : (artistReleases.length === 0 ? `<p class="status-text">No entries yet.</p>` : "")
      }
    `;

    initShelves();
  }

  function renderIndex(tabParam) {
    const validTabs = [
      { id: "all", label: "All", count: genres.length + scenes.length + releases.length + artists.length },
      { id: "genres", label: "Genres", count: genres.length },
      { id: "scenes", label: "Scenes & Movements", count: scenes.length },
      { id: "releases", label: "Releases", count: releases.length },
      { id: "artists", label: "Artists", count: artists.length }
    ];
    const tab = validTabs.some((t) => t.id === tabParam) ? tabParam : "all";
    const activeTabObj = validTabs.find((t) => t.id === tab);
    setPageTitle(tab === "all" ? "Index" : `Index — ${activeTabObj.label}`);

    const tabsHtml = validTabs
      .map(
        (t) =>
          `<a class="tab${t.id === tab ? " is-active" : ""}" href="#/index${t.id === "all" ? "" : `/${t.id}`}">${escapeHtml(t.label)}<span class="tab__count">${padCount(t.count)}</span></a>`
      )
      .join("");

    const sortedGenres = [...genres].sort((a, b) => compareStrings(a.name, b.name));
    const sortedScenes = [...scenes].sort((a, b) => compareStrings(a.name, b.name));
    const sortedArtists = [...artists].sort((a, b) => compareStrings(a.name, b.name));

    const dir = sortState.dir === "asc" ? 1 : -1;
    const sortedReleases = [...releases].sort((a, b) => {
      switch (sortState.key) {
        case "title":
          return compareStrings(a.title, b.title) * dir;
        case "artist": {
          const an = getArtistNames(a).join(", ");
          const bn = getArtistNames(b).join(", ");
          if (!an && !bn) return 0;
          if (!an) return 1;
          if (!bn) return -1;
          return compareStrings(an, bn) * dir;
        }
        case "type": {
          const at = String(a.type || "").trim();
          const bt = String(b.type || "").trim();
          if (!at && !bt) return 0;
          if (!at) return 1;
          if (!bt) return -1;
          return compareStrings(at, bt) * dir;
        }
        case "rating": {
          const byRating = compareNullableNumbers(parseRatingValue(a.rating), parseRatingValue(b.rating), dir);
          return byRating !== 0 ? byRating : compareStrings(a.title, b.title);
        }
        case "year":
        default: {
          const byYear = compareNullableNumbers(parseYearValue(a.year), parseYearValue(b.year), dir);
          return byYear !== 0 ? byYear : compareStrings(a.title, b.title);
        }
      }
    });

    const anyReleaseHasScene = sortedReleases.some((r) =>
      getReleaseSceneIds(r).some((sid) => sceneMap.has(sid))
    );

    function sortIndicator(key) {
      if (sortState.key !== key) return "";
      return `<span aria-hidden="true">${sortState.dir === "asc" ? "↑" : "↓"}</span>`;
    }

    function ariaSort(key) {
      if (sortState.key !== key) return "none";
      return sortState.dir === "asc" ? "ascending" : "descending";
    }

    const genresSection = sortedGenres.length
      ? `
        <section class="section">
          <div class="section__head">
            <h2 class="section__title">Genres<span class="section__count">${padCount(sortedGenres.length)}</span></h2>
          </div>
          <div class="catalog-table">
            ${renderCatalogHeader({
              titleLabel: "Genre",
              metaLabel: "Classification",
              bodyLabel: "Description / Subgenres"
            })}
            ${sortedGenres.map((g, i) => renderGenreRow(g, i)).join("")}
          </div>
        </section>
      `
      : "";

    const scenesSection = sortedScenes.length
      ? `
        <section class="section">
          <div class="section__head">
            <h2 class="section__title">Scenes &amp; Movements<span class="section__count">${padCount(sortedScenes.length)}</span></h2>
          </div>
          <div class="catalog-table">
            ${renderCatalogHeader({
              titleLabel: "Scene / Movement",
              metaLabel: "Era / Region / AKA",
              bodyLabel: "Description / Related"
            })}
            ${sortedScenes.map((s, i) => renderSceneRow(s, i)).join("")}
          </div>
        </section>
      `
      : "";

    const releasesSection = sortedReleases.length
      ? `
        <section class="section">
          <div class="section__head">
            <h2 class="section__title">Releases<span class="section__count">${padCount(sortedReleases.length)}</span></h2>
          </div>
          <div class="index-table-wrap">
            <table class="index-table">
              <thead>
                <tr>
                  <th aria-sort="${ariaSort("title")}"><button type="button" class="sort-btn" data-sort="title">Title ${sortIndicator("title")}</button></th>
                  <th aria-sort="${ariaSort("artist")}"><button type="button" class="sort-btn" data-sort="artist">Artist ${sortIndicator("artist")}</button></th>
                  <th aria-sort="${ariaSort("year")}"><button type="button" class="sort-btn" data-sort="year">Year ${sortIndicator("year")}</button></th>
                  <th aria-sort="${ariaSort("type")}"><button type="button" class="sort-btn" data-sort="type">Type ${sortIndicator("type")}</button></th>
                  <th>Genres</th>
                  ${anyReleaseHasScene ? `<th>Scenes &amp; Movements</th>` : ""}
                  <th aria-sort="${ariaSort("rating")}"><button type="button" class="sort-btn" data-sort="rating">Rating ${sortIndicator("rating")}</button></th>
                </tr>
              </thead>
              <tbody>
                ${sortedReleases
                  .map((r) => {
                    const gList = getReleaseGenreIds(r).map((gid) => genreMap.get(gid)).filter(Boolean);
                    const sList = getReleaseSceneIds(r).map((sid) => sceneMap.get(sid)).filter(Boolean);
                    return `
                      <tr>
                        <td><a class="inline-link" href="#/release/${encodeURIComponent(r.id)}">${escapeHtml(r.title)}</a></td>
                        <td>${getArtistLinksHtml(r) || "—"}</td>
                        <td>${escapeHtml(r.year || "—")}</td>
                        <td>${escapeHtml(r.type || "—")}</td>
                        <td>${gList.length ? renderGenreLinksHtml(gList) : "—"}</td>
                        ${anyReleaseHasScene ? `<td>${sList.length ? renderSceneLinksHtml(sList) : "—"}</td>` : ""}
                        <td>${escapeHtml(r.rating != null && String(r.rating).trim() !== "" ? r.rating : "—")}</td>
                      </tr>
                    `;
                  })
                  .join("")}
              </tbody>
            </table>
          </div>
        </section>
      `
      : "";

    const artistsSection = sortedArtists.length
      ? `
        <section class="section">
          <div class="section__head">
            <h2 class="section__title">Artists<span class="section__count">${padCount(sortedArtists.length)}</span></h2>
          </div>
          ${renderArtistRows(sortedArtists, true)}
        </section>
      `
      : "";

    let body = "";
    if (tab === "all") body = `${releasesSection}${artistsSection}${genresSection}${scenesSection}` || `<p class="status-text">No entries yet.</p>`;
    if (tab === "genres") body = genresSection || `<p class="status-text">No genres yet.</p>`;
    if (tab === "scenes") body = scenesSection || `<p class="status-text">No scenes or movements yet.</p>`;
    if (tab === "releases") body = releasesSection || `<p class="status-text">No releases yet.</p>`;
    if (tab === "artists") body = artistsSection || `<p class="status-text">No artists yet.</p>`;

    mainEl.innerHTML = `
      ${renderBreadcrumb([
        { label: "Index", href: "#/index" },
        ...(tab !== "all" ? [{ label: activeTabObj.label }] : [])
      ])}

      ${renderPageHead({
        title: tab === "all" ? "Index" : activeTabObj.label,
        metaParts: [plural(activeTabObj.count, "entry", "entries")]
      })}

      <div class="tabs">${tabsHtml}</div>
      ${body}
    `;

    mainEl.querySelectorAll(".sort-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-sort");
        if (sortState.key === key) {
          sortState.dir = sortState.dir === "asc" ? "desc" : "asc";
        } else {
          sortState.key = key;
          sortState.dir = key === "year" || key === "rating" ? "desc" : "asc";
        }
        renderIndex(tab);
      });
    });
  }

  function renderSearchRow(result, index, options = {}) {
    const { entry, type, score, kind, matchedFields } = result;
    const isGenre = type === "Genre";
    const isScene = type === "Scene";
    const isArtist = type === "Artist";
    const isRelease = type === "Release";
    const name = entry.name || entry.title || "";
    const href = (() => {
      if (isGenre) return `#/genre/${encodeURIComponent(entry.id)}`;
      if (isScene) return `#/scene/${encodeURIComponent(entry.id)}`;
      if (isArtist) return `#/artist/${encodeURIComponent(entry.id)}`;
      if (isRelease) return `#/release/${encodeURIComponent(entry.id)}`;
      return "#";
    })();

    const titleHtml = `<a href="${escapeHtml(href)}" class="search-row__title">${highlight(name, result.terms || [])}</a>`;

    let metaHtml = "";
    if (isGenre) {
      const parentGenre = entry.parent ? genreMap.get(entry.parent) : null;
      const parts = [];
      if (parentGenre) parts.push(`Parent: ${escapeHtml(parentGenre.name)}`);
      if (entry.origin) parts.push(`Origin: ${escapeHtml(entry.origin)}`);
      if (parts.length) metaHtml = `<div class="search-row__meta">${parts.join(" / ")}</div>`;
    } else if (isScene) {
      const parts = [];
      if (entry.kind) parts.push(entry.kind);
      if (entry.origin) parts.push(entry.origin);
      if (parts.length) metaHtml = `<div class="search-row__meta">${parts.join(" / ")}</div>`;
    } else if (isRelease) {
      const artistNames = getArtistNames(entry).join(", ");
      const parts = [];
      if (artistNames) parts.push(artistNames);
      if (entry.year) parts.push(String(entry.year));
      if (parts.length) metaHtml = `<div class="search-row__meta">${escapeHtml(parts.join(" / "))}</div>`;
    }

    const snippet = options.includeFullText
      ? buildExcerpt(getExplicitDescription(entry), result.terms || [], 160)
      : "";

    const snippetHtml = snippet
      ? `<div class="search-row__snippet">${snippet}</div>`
      : "";

    const typeTag = `<span class="search-row__type">${escapeHtml(type)}</span>`;
    const matchedLabel = matchedFields.length
      ? `<span class="search-row__matched">${matchedFields.join(", ")}</span>`
      : "";

    return `
      <article class="search-row">
        <div class="search-row__num">${padIndex(index)}</div>
        <div class="search-row__entry-col">
          <div class="search-row__head">${titleHtml}</div>
          ${metaHtml}
        </div>
        <div class="search-row__type-col">
          ${typeTag}${matchedLabel ? `<span class="search-row__matched">${matchedLabel}</span>` : ""}
        </div>
        <div class="search-row__desc-col">${snippetHtml}</div>
        <div class="search-row__action-col">
          <a class="search-row__arrow" href="${escapeHtml(href)}" aria-label="Open ${escapeHtml(name)}">→</a>
        </div>
      </article>
    `;
  }

  function buildSearchRows(search, includeFullText) {
    let filtered = search.results;
    if (searchTab !== "all") {
      filtered = search.results.filter((r) => r.type === searchTab);
    }
    if (searchSort.mode === "alpha") {
      filtered = [...filtered].sort((a, b) =>
        compareStrings(String(a.entry.name || a.entry.title || ""), String(b.entry.name || b.entry.title || ""))
      );
    }

    let shown = filtered.slice(0, PAGE_SIZE);
    const hasMore = filtered.length > PAGE_SIZE;

    let rowsHtml = shown.map((r, i) => renderSearchRow(r, i, { includeFullText })).join("");

    if (includeFullText) {
      const identityRows = shown.filter((r) => r.kind === "identity");
      const fulltextRows = shown.filter((r) => r.kind === "fulltext");
      if (identityRows.length && fulltextRows.length) {
        const divider = `<div class="search-divider" style="margin:12px 0 4px;padding:4px 0;border-top:1px solid var(--line);font-size:10px;text-transform:uppercase;letter-spacing:0.05em;color:var(--ink-muted);">Mentioned in text</div>`;
        rowsHtml = identityRows.map((r, i) => renderSearchRow(r, i, { includeFullText })).join("");
        rowsHtml += divider + fulltextRows.map((r, i) => renderSearchRow(r, identityRows.length + i, { includeFullText })).join("");
      }
    }

    return { filtered, shown, hasMore, rowsHtml };
  }

  function renderSearch(rawQuery) {
    const query = rawQuery.trim();
    setPageTitle(query ? `Search: ${query}` : "Search");

    const params = new URLSearchParams(window.location.hash.split("?")[1] || "");
    const includeFullText = params.get("full") === "1";
    const search = searchEntries(query, { includeFullText });
    lastSearch = search;

    const breadcrumbItems = [
      { label: "Search" }
    ];

    const fullTextToggle = `
      <label class="search-page__fulltext" style="display:inline-flex;align-items:center;gap:6px;margin-left:16px;cursor:pointer;">
        <input type="checkbox" id="search-fulltext"${includeFullText ? " checked" : ""}>
        <span style="font-size:10px;text-transform:uppercase;letter-spacing:0.05em;color:var(--ink-muted);">Search full text (descriptions, history, characteristics)</span>
      </label>
    `;

    const inputHtml = `
      <div class="search-page__input">
        <label class="search-page__label" for="search-page-input">Search</label>
        <input id="search-page-input" class="search-page__input-field" type="search" value="${escapeHtml(query)}" placeholder="Search archive…" autocomplete="off" aria-label="Search archive">
        ${query ? `<button type="button" class="btn btn--compact search-page__clear" aria-label="Clear search">Clear</button>` : ""}
        ${fullTextToggle}
      </div>
    `;

    const tabs = [
      { id: "all", label: "All", count: search.total },
      { id: "Genre", label: "Genres", count: search.results.filter((r) => r.type === "Genre").length },
      { id: "Scene", label: "Scenes", count: search.results.filter((r) => r.type === "Scene").length },
      { id: "Artist", label: "Artists", count: search.results.filter((r) => r.type === "Artist").length },
      { id: "Release", label: "Releases", count: search.results.filter((r) => r.type === "Release").length }
    ];

    const tabsHtml = tabs
      .map((t) => {
        const active = searchTab === t.id;
        const empty = t.count === 0 && t.id !== "all";
        return `
          <a class="search-tab${active ? " is-active" : ""}${empty ? " is-empty" : ""}"
             href="#/search?q=${encodeURIComponent(query)}&tab=${escapeHtml(t.id)}&sort=${searchSort.mode}${includeFullText ? "&full=1" : ""}"
             data-tab="${escapeHtml(t.id)}">
            ${escapeHtml(t.label)}<span class="search-tab__count">${padCount(t.count)}</span>
          </a>
        `;
      })
      .join("");

    const sortHtml = `
      <div class="search-sort">
        <label class="search-sort__label">Sort</label>
        <button type="button" class="search-sort__btn${searchSort.mode === "relevance" ? " is-active" : ""}" data-sort="relevance">Relevance</button>
        <button type="button" class="search-sort__btn${searchSort.mode === "alpha" ? " is-active" : ""}" data-sort="alpha">A–Z</button>
      </div>
    `;

    const headerActions = tabsHtml + sortHtml;

    const { filtered, shown, hasMore, rowsHtml } = buildSearchRows(search, includeFullText);

    let resultsHtml = "";
    if (search.total === 0) {
      resultsHtml = `<p class="status-text">No results for “${escapeHtml(query)}”.</p>`;
    } else {
      const moreBtn = hasMore
        ? `<button type="button" class="btn btn--compact search-show-more" style="margin-top:10px;">Show more</button>`
        : "";

      resultsHtml = `
        <section class="section">
          <div class="section__head">
            <h2 class="section__title">Results<span class="section__count">${padCount(filtered.length)}</span></h2>
          </div>
          <div class="catalog-table" id="search-results-list">
            ${renderCatalogHeader({
              titleLabel: "Entry",
              metaLabel: "Type / Match",
              bodyLabel: "Description"
            })}
            ${rowsHtml}
          </div>
          ${moreBtn}
        </section>
      `;
    }

    mainEl.innerHTML = `
      ${renderBreadcrumb(breadcrumbItems)}
      ${renderPageHead({
        title: `Search: ${query}`,
        metaParts: [plural(search.total, "result", "results")],
        actionsHtml: inputHtml + headerActions
      })}

      ${resultsHtml}
    `;

    bindSearchHandlers(query, search, includeFullText, filtered, hasMore);
  }

  function bindSearchHandlers(query, search, includeFullText, filtered, hasMore) {
    mainEl.querySelectorAll(".search-tab").forEach((tab) => {
      tab.addEventListener("click", (e) => {
        e.preventDefault();
        const tabId = tab.getAttribute("data-tab");
        if (tabId) {
          searchTab = tabId;
          const q = encodeURIComponent(query);
          history.replaceState(null, "", `#/search?q=${q}&tab=${tabId}&sort=${searchSort.mode}${includeFullText ? "&full=1" : ""}`);
          updateSearchInPlace(query);
        }
      });
    });

    mainEl.querySelectorAll(".search-sort__btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.getAttribute("data-sort");
        searchSort.mode = mode;
        const q = encodeURIComponent(query);
        history.replaceState(null, "", `#/search?q=${q}&tab=${searchTab}&sort=${mode}${includeFullText ? "&full=1" : ""}`);
        updateSearchInPlace(query);
      });
    });

    const fulltextCb = mainEl.querySelector("#search-fulltext");
    if (fulltextCb) {
      fulltextCb.addEventListener("change", () => {
        const q = encodeURIComponent(query);
        history.replaceState(null, "", `#/search?q=${q}&tab=${searchTab}&sort=${searchSort.mode}&full=${fulltextCb.checked ? 1 : 0}`);
        updateSearchInPlace(query);
      });
    }

    const clearBtn = mainEl.querySelector(".search-page__clear");
    const pageInput = mainEl.querySelector("#search-page-input");
    if (clearBtn) {
      clearBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        searchTab = "all";
        searchSort.mode = "relevance";
        pageInput.value = "";
        searchInputEl.value = "";
        history.replaceState(null, "", lastNonSearchHash);
        updateSearchInPlace("");
      });
    }
    if (pageInput) {
      pageInput.addEventListener("input", () => {
        const raw = pageInput.value;
        const next = raw.trim();
        if (pageInput !== document.activeElement) {
          searchInputEl.value = raw;
        }
        if (!next) {
          searchTab = "all";
          searchSort.mode = "relevance";
          history.replaceState(null, "", lastNonSearchHash);
          updateSearchInPlace("");
        } else {
          history.replaceState(null, "", `#/search?q=${encodeURIComponent(next)}`);
          updateSearchInPlace(raw);
        }
      });
    }

    const moreBtn = mainEl.querySelector(".search-show-more");
    if (moreBtn) {
      moreBtn.addEventListener("click", () => {
        const list = document.getElementById("search-results-list");
        if (!list) return;
        const current = list.querySelectorAll(".search-row").length;
        const next = filtered.slice(current, current + PAGE_SIZE);
        let addHtml = "";
        if (includeFullText) {
          const identityRows = next.filter((r) => r.kind === "identity");
          const fulltextRows = next.filter((r) => r.kind === "fulltext");
          addHtml = identityRows.map((r, i) => renderSearchRow(r, current + i, { includeFullText })).join("");
          if (identityRows.length && fulltextRows.length) {
            addHtml += `<div class="search-divider" style="margin:12px 0 4px;padding:4px 0;border-top:1px solid var(--line);font-size:10px;text-transform:uppercase;letter-spacing:0.05em;color:var(--ink-muted);">Mentioned in text</div>`;
          }
          addHtml += fulltextRows.map((r, i) => renderSearchRow(r, current + identityRows.length + i, { includeFullText })).join("");
        } else {
          addHtml = next.map((r, i) => renderSearchRow(r, current + i, { includeFullText })).join("");
        }
        list.insertAdjacentHTML("beforeend", addHtml);
        const remaining = filtered.length - current - next.length;
        if (remaining <= 0) moreBtn.remove();
      });
    }
  }

  function updateSearchInPlace(nextQuery) {
    // Called when the user types / filters / sorts on the #search page.
    // Updates only the dynamic regions; leaves the focused input and checkbox DOM nodes
    // untouched so focus and caret position are preserved. Callers manage the URL hash via
    // history.replaceState so no hashchange fires and the whole view is not re-rendered.
    const params = new URLSearchParams(window.location.hash.split("?")[1] || "");
    const includeFullText = params.get("full") === "1";
    const query = nextQuery.trim();
    const search = searchEntries(query, { includeFullText });
    lastSearch = search;

    const { filtered, shown, hasMore, rowsHtml } = buildSearchRows(search, includeFullText);

    // One source of truth: NEVER overwrite the focused input's raw value (preserves
    // trailing/multiple spaces and caret position while typing). Sync only the unfocused
    // input using the raw (untrimmed) value so spaces survive.
    const focusedInput = document.activeElement;
    const pageInput = document.getElementById("search-page-input");
    if (pageInput && focusedInput !== pageInput) {
      pageInput.value = nextQuery;
    }
    if (searchInputEl && focusedInput !== searchInputEl) {
      searchInputEl.value = nextQuery;
    }

    // Update page title and the "Search: <query>" heading text
    setPageTitle(query ? `Search: ${query}` : "Search");
    const headTitle = document.querySelector(".page-head__title");
    if (headTitle) headTitle.textContent = query ? `Search: ${query}` : "Search";

    // Update result count in page head meta
    const headMeta = document.querySelector(".page-head__meta");
    if (headMeta) headMeta.textContent = plural(search.total, "result", "results");

    // Locate the results container: either the catalog-table list, or fall back to the
    // section holding a "no results" paragraph when there is no list yet.
    const list = document.getElementById("search-results-list");
    let section = list ? list.closest("section") : null;
    if (!section) {
      const status = document.querySelector("section p.status-text");
      section = status ? status.closest("section") : null;
    }
    // Fall back to any section on the page (e.g. after a 0-results state removed the list).
    if (!section) {
      section = document.querySelector("section");
    }

    // Always rebuild the section consistently: Results heading + catalog-table list,
    // or a single "no results" paragraph. Never early-return on 0 results.
    if (search.total === 0) {
      section.innerHTML = `
        <div class="section__head">
          <h2 class="section__title">Results<span class="section__count">${padCount(0)}</span></h2>
        </div>
        <p class="status-text">No results for “${escapeHtml(query)}”.</p>
      `;
    } else {
      section.innerHTML = `
        <div class="section__head">
          <h2 class="section__title">Results<span class="section__count">${padCount(filtered.length)}</span></h2>
        </div>
        <div class="catalog-table" id="search-results-list">
          ${renderCatalogHeader({
            titleLabel: "Entry",
            metaLabel: "Type / Match",
            bodyLabel: "Description"
          })}
          ${rowsHtml}
        </div>
        ${hasMore ? `<button type="button" class="btn btn--compact search-show-more" style="margin-top:10px;">Show more</button>` : ""}
      `;
    }

    // Re-bind show more button after re-render
    const moreBtn = section.querySelector(".search-show-more");
    if (moreBtn) {
      moreBtn.onclick = (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        const list = document.getElementById("search-results-list");
        if (!list) return;
        const current = list.querySelectorAll(".search-row").length;
        const next = filtered.slice(current, current + PAGE_SIZE);
        let addHtml = "";
        if (includeFullText) {
          const identityRows = next.filter((r) => r.kind === "identity");
          const fulltextRows = next.filter((r) => r.kind === "fulltext");
          addHtml = identityRows.map((r, i) => renderSearchRow(r, current + i, { includeFullText })).join("");
          if (identityRows.length && fulltextRows.length) {
            addHtml += `<div class="search-divider" style="margin:12px 0 4px;padding:4px 0;border-top:1px solid var(--line);font-size:10px;text-transform:uppercase;letter-spacing:0.05em;color:var(--ink-muted);">Mentioned in text</div>`;
          }
          addHtml += fulltextRows.map((r, i) => renderSearchRow(r, current + identityRows.length + i, { includeFullText })).join("");
        } else {
          addHtml = next.map((r, i) => renderSearchRow(r, current + i, { includeFullText })).join("");
        }
        list.insertAdjacentHTML("beforeend", addHtml);
        const remaining = filtered.length - current - next.length;
        if (remaining <= 0) moreBtn.remove();
      };
    }

    // Update tab counts
    const totalsByType = {
      all: search.total,
      Genre: search.results.filter((r) => r.type === "Genre").length,
      Scene: search.results.filter((r) => r.type === "Scene").length,
      Artist: search.results.filter((r) => r.type === "Artist").length,
      Release: search.results.filter((r) => r.type === "Release").length
    };
    mainEl.querySelectorAll(".search-tab").forEach((tab) => {
      const tabId = tab.getAttribute("data-tab");
      if (tabId && totalsByType[tabId] !== undefined) {
        const countEl = tab.querySelector(".search-tab__count");
        if (countEl) countEl.textContent = padCount(totalsByType[tabId]);
        tab.classList.toggle("is-active", searchTab === tabId);
        tab.classList.toggle("is-empty", totalsByType[tabId] === 0 && tabId !== "all");
      }
    });

    // Update sort active state
    mainEl.querySelectorAll(".search-sort__btn").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-sort") === searchSort.mode);
    });

    // Clear button visibility
    const clearBtn = document.querySelector(".search-page__clear");
    if (query) {
      if (!clearBtn && pageInput) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn btn--compact search-page__clear";
        btn.setAttribute("aria-label", "Clear search");
        btn.textContent = "Clear";
        pageInput.parentNode.appendChild(btn);
      }
    } else if (clearBtn) {
      clearBtn.remove();
    }

    // Re-bind clear button
    const newClearBtn = document.querySelector(".search-page__clear");
    if (newClearBtn) {
      newClearBtn.onclick = (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        const pageInput = document.getElementById("search-page-input");
        searchTab = "all";
        searchSort.mode = "relevance";
        pageInput.value = "";
        searchInputEl.value = "";
        history.replaceState(null, "", lastNonSearchHash);
        updateSearchInPlace("");
      };
    }
  }

  function renderNotFound(message) {
    setPageTitle("Not found");
    mainEl.innerHTML = `
      ${renderBreadcrumb([{ label: "Not found" }])}
      ${renderPageHead({
        title: "Not found",
        description: message,
        actionsHtml: `<a class="btn" href="#/">Back home →</a>`
      })}
    `;
  }

  function openLightbox(src, title, desc) {
    lightboxImgEl.setAttribute("data-ready", "false");
    lightboxStatusEl.textContent = "Loading…";
    lightboxStatusEl.hidden = false;
    lightboxTitleEl.textContent = title || "";
    lightboxDescEl.textContent = desc || "";
    lightboxEl.setAttribute("data-open", "true");
    lightboxEl.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    lightboxImgEl.onload = () => {
      lightboxStatusEl.hidden = true;
      lightboxImgEl.setAttribute("data-ready", "true");
    };
    lightboxImgEl.onerror = () => {
      lightboxStatusEl.textContent = "Image could not be loaded.";
      lightboxStatusEl.hidden = false;
    };
    lightboxImgEl.src = src;
    lightboxImgEl.alt = title || "";
  }

  function closeLightbox() {
    lightboxImgEl.onload = null;
    lightboxImgEl.onerror = null;
    lightboxEl.setAttribute("data-open", "false");
    lightboxEl.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    lightboxImgEl.removeAttribute("src");
  }

  function parseHash() {
    const raw = window.location.hash.replace(/^#/, "") || "/";
    const [pathPart, queryPart = ""] = raw.split("?");
    const segments = pathPart.split("/").filter(Boolean).map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    });
    const params = new URLSearchParams(queryPart);
    return { segments, params };
  }

  function route(options = {}) {
    const { skipScroll = false } = options;
    const { segments, params } = parseHash();
    const first = segments[0] || "";

    if (first !== "search") {
      lastNonSearchHash = window.location.hash || "#/";
    }

    const isScenesTab = first === "scene" || (first === "index" && segments[1] === "scenes");
    navGenresEl.classList.toggle("is-active", first === "" || first === "genre");
    navScenesEl?.classList.toggle("is-active", isScenesTab);
    navIndexEl.classList.toggle("is-active", first === "index" && !isScenesTab);

    if (first !== "search" && document.activeElement !== searchInputEl) {
      searchInputEl.value = "";
    }

    if (segments.length === 0) {
      renderHome();
    } else if (first === "genre" && segments[1]) {
      renderGenre(segments[1]);
    } else if (first === "scene" && segments[1]) {
      renderScene(segments[1]);
    } else if (first === "release" && segments[1]) {
      renderRelease(segments[1]);
    } else if (first === "artist" && segments[1]) {
      renderArtist(segments[1]);
    } else if (first === "index") {
      renderIndex(segments[1] || "all");
    } else if (first === "search") {
      const q = params.get("q") || "";
      searchTab = params.get("tab") || "all";
      searchSort.mode = params.get("sort") || "relevance";
      if (document.activeElement !== searchInputEl) {
        searchInputEl.value = q;
      }
      renderSearch(q);
    } else {
      renderNotFound(`Unknown route "#/${segments.join("/")}".`);
    }

    if (!skipScroll) {
      window.scrollTo(0, 0);
    }
  }

  mainEl.addEventListener("error", (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;
    if (img.dataset.fallbackHandled === "true") return;
    img.dataset.fallbackHandled = "true";

    const parent = img.parentElement;
    if (parent?.classList.contains("release-card__media")) {
      const span = document.createElement("span");
      span.className = "cover-fallback";
      span.textContent = img.dataset.fallback || "No cover";
      img.replaceWith(span);
    } else if (parent?.classList.contains("release-hero__cover-btn")) {
      const div = document.createElement("div");
      div.className = "release-hero__placeholder";
      div.textContent = img.dataset.fallback || "No cover";
      parent.replaceWith(div);
    } else if (parent?.closest(".cover-strip")) {
      const wrap = parent.closest(".cover-strip");
      if (parent.tagName === "A") parent.remove();
      else img.remove();
      if (!wrap.children.length) wrap.remove();
    }
  }, true);

  mainEl.addEventListener("click", (e) => {
    const treeBtn = e.target.closest("[data-tree-toggle]");
    if (treeBtn) {
      const node = treeBtn.closest(".tree-node");
      const children = node ? node.querySelector(":scope > .tree-children") : null;
      if (!children) return;
      const expanded = treeBtn.getAttribute("aria-expanded") === "true";
      treeBtn.setAttribute("aria-expanded", String(!expanded));
      children.hidden = expanded;
      return;
    }

    const toggleGridBtn = e.target.closest("[data-toggle-grid]");
    if (toggleGridBtn) {
      const shelfId = toggleGridBtn.getAttribute("data-toggle-grid");
      const shelf = document.getElementById(shelfId);
      const section = shelf?.closest("[data-shelf-section]");
      if (!shelf || !section) return;
      const isGrid = shelf.classList.toggle("is-grid");
      toggleGridBtn.setAttribute("aria-expanded", String(isGrid));
      toggleGridBtn.textContent = isGrid ? "Show shelf" : "Show all";
      updateShelfControls(section);
      return;
    }

    const scrollBtn = e.target.closest("[data-scroll-to]");
    if (scrollBtn) {
      const targetId = scrollBtn.getAttribute("data-scroll-to");
      const target = document.getElementById(targetId);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  });

  function renderSearchDropdown() {
    const dropdown = document.getElementById("search-dropdown");
    if (!dropdown) return;
    const query = searchInputEl.value.trim();
    dropdownActiveIndex = -1;

    if (!query) {
      dropdown.hidden = true;
      dropdown.innerHTML = "";
      searchInputEl.setAttribute("aria-expanded", "false");
      return;
    }

    const search = searchEntries(query);
    const top = search.results.slice(0, DROPDOWN_LIMIT);

    if (!top.length) {
      dropdown.hidden = true;
      dropdown.innerHTML = "";
      searchInputEl.setAttribute("aria-expanded", "false");
      return;
    }

    const itemsHtml = top
      .map((result, idx) => {
        const { entry, type, score } = result;
        const name = entry.name || entry.title || "";
        const href = (() => {
          if (type === "Genre") return `#/genre/${encodeURIComponent(entry.id)}`;
          if (type === "Scene") return `#/scene/${encodeURIComponent(entry.id)}`;
          if (type === "Artist") return `#/artist/${encodeURIComponent(entry.id)}`;
          if (type === "Release") return `#/release/${encodeURIComponent(entry.id)}`;
          return "#";
        })();
        const active = idx === dropdownActiveIndex ? ' aria-current="true" class="is-active"' : "";
        return `
          <a href="${escapeHtml(href)}" class="search-dropdown__item" data-index="${idx}"${active}>
            <span class="search-dropdown__title">${highlight(name, search.terms)}</span>
            <span class="search-dropdown__type">${escapeHtml(type)}</span>
          </a>
        `;
      })
      .join("");

    const viewAll = search.total > DROPDOWN_LIMIT
      ? `<a href="#/search?q=${encodeURIComponent(query)}" class="search-dropdown__viewall">View all ${formatNumber(search.total)} results →</a>`
      : "";

    dropdown.innerHTML = `
      <div class="search-dropdown__header">${escapeHtml(query)}</div>
      <div class="search-dropdown__list">${itemsHtml}</div>
      ${viewAll}
    `;
    dropdown.hidden = false;
    searchInputEl.setAttribute("aria-expanded", "true");
  }

  function openDropdownItem(index) {
    const dropdown = document.getElementById("search-dropdown");
    if (!dropdown) return;
    const link = dropdown.querySelector(`.search-dropdown__item[data-index="${index}"]`);
    if (link) {
      window.location.href = link.getAttribute("href");
    } else if (index >= 0) {
      window.location.hash = `#/search?q=${encodeURIComponent(searchInputEl.value.trim())}`;
    }
  }

  function closeDropdown() {
    const dropdown = document.getElementById("search-dropdown");
    if (dropdown) {
      dropdown.hidden = true;
      dropdown.innerHTML = "";
    }
    searchInputEl.setAttribute("aria-expanded", "false");
    dropdownActiveIndex = -1;
  }

  searchFormEl.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = searchInputEl.value.trim();
    closeDropdown();
    if (q) {
      window.location.hash = `#/search?q=${encodeURIComponent(q)}`;
    } else {
      window.location.hash = lastNonSearchHash;
    }
  });

  searchInputEl.addEventListener("input", () => {
    renderSearchDropdown();
  });

  searchInputEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const q = searchInputEl.value.trim();
      closeDropdown();
      if (q) {
        window.location.hash = `#/search?q=${encodeURIComponent(q)}`;
      } else {
        window.location.hash = lastNonSearchHash;
      }
      return;
    }
  });

  searchInputEl.addEventListener("focus", renderSearchDropdown);
  searchInputEl.addEventListener("blur", () => {
    setTimeout(closeDropdown, 150);
  });

  document.addEventListener("click", (e) => {
    if (e.target.closest("#search-dropdown, #search-form")) return;
    closeDropdown();
  });

  lightboxCloseEl.addEventListener("click", closeLightbox);
  lightboxEl.addEventListener("click", (e) => {
    if (e.target === lightboxEl || e.target.classList.contains("lightbox__body")) {
      closeLightbox();
    }
  });

  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      searchInputEl.focus();
      searchInputEl.select();
      return;
    }

    if (e.key === "Escape") {
      if (lightboxEl.getAttribute("data-open") === "true") {
        closeLightbox();
        return;
      }
      closeDropdown();
      return;
    }

    const dropdown = document.getElementById("search-dropdown");
    const isDropdownOpen = dropdown && !dropdown.hidden && dropdown.children.length;
    if (e.key === "ArrowDown" && document.activeElement === searchInputEl && isDropdownOpen) {
      e.preventDefault();
      dropdownActiveIndex = Math.min(dropdownActiveIndex + 1, dropdown.querySelectorAll(".search-dropdown__item").length - 1);
      renderSearchDropdown();
      return;
    }

    if (e.key === "ArrowUp" && document.activeElement === searchInputEl && isDropdownOpen) {
      e.preventDefault();
      dropdownActiveIndex = Math.max(dropdownActiveIndex - 1, -1);
      renderSearchDropdown();
      return;
    }

    if (e.key === "Enter" && document.activeElement === searchInputEl && dropdownActiveIndex >= 0 && isDropdownOpen) {
      e.preventDefault();
      openDropdownItem(dropdownActiveIndex);
      return;
    }

    if (
      e.key === "/" &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName || "")
    ) {
      e.preventDefault();
      searchInputEl.focus();
      searchInputEl.select();
    }
  });

  window.addEventListener("resize", () => {
    mainEl.querySelectorAll("[data-shelf-section]").forEach(updateShelfControls);
  });

  populateFooter();
  window.addEventListener("hashchange", () => route());
  route();
})();
(() => {
  "use strict";

  const DATA = window.SITE_DATA || { site: {}, genres: [], scenes: [], artists: [], releases: [] };
  const SITE_TITLE = String(DATA.site?.title || "gabrielknowsmusic").trim() || "gabrielknowsmusic";
  const DEFAULT_MISSION = "An independent editorial catalog indexing genres, subgenres, regional scenes, and foundational records. Entries pair historical context and structural characteristics with cross-referenced discographies and notes.";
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
  const themeToggleEl = document.getElementById("theme-toggle");
  const themeIconEl = document.getElementById("theme-icon");
  const themeLabelEl = document.getElementById("theme-label");
  const footerBrandEl = document.getElementById("footer-brand");
  const footerMetaEl = document.getElementById("footer-meta");
  const footerQuickJumpEl = document.getElementById("footer-quick-jump");
  const footerUpdatedEl = document.getElementById("footer-updated");
  const scrollTopBtnEl = document.getElementById("scroll-top-btn");

  const lightboxEl = document.getElementById("lightbox");
  const lightboxImgEl = document.getElementById("lightbox-img");
  const lightboxStatusEl = document.getElementById("lightbox-status");
  const lightboxTitleEl = document.getElementById("lightbox-title");
  const lightboxDescEl = document.getElementById("lightbox-desc");
  const lightboxCloseEl = document.getElementById("lightbox-close");

  document.querySelector(".brand").textContent = SITE_TITLE;
  if (footerBrandEl) footerBrandEl.textContent = SITE_TITLE;

  const SUN_SVG = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"></path></svg>`;
  const MOON_SVG = `<svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"></path></svg>`;
  const CHEVRON_SVG = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5l4.5 4.5L6 12.5"></path></svg>`;

  const sortState = { key: "year", dir: "desc" };
  let lastNonSearchHash = "#/";

  function syncThemeButton() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    themeLabelEl.textContent = isDark ? "Light" : "Dark";
    themeIconEl.innerHTML = isDark ? SUN_SVG : MOON_SVG;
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
      .replace(/[\u0300-\u036f]/g, "");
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

  function getArchiveEditionYear() {
    const label = getLastUpdatedLabel();
    const match = label.match(/\b(20\d{2})\b/);
    return match ? match[1] : "2027";
  }

  function countCuratorNotes() {
    let total = 0;
    for (const g of genres) {
      if (hasText(g.history) || hasText(g.description) || hasText(g.summary) || hasText(g.characteristics)) total++;
    }
    for (const s of scenes) {
      if (hasText(s.history) || hasText(s.description) || hasText(s.summary) || hasText(s.characteristics)) total++;
    }
    for (const r of releases) {
      if (hasText(r.review) || hasText(r.history)) total++;
    }
    for (const a of artists) {
      if (hasText(a.bio)) total++;
    }
    return total;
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

  function stringifyField(value) {
    if (Array.isArray(value)) return value.map((v) => String(v ?? "")).join(" ");
    return String(value ?? "");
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
    if (footerMetaEl) {
      const stats = [
        `${padCount(genres.length)} genres`,
        `${padCount(scenes.length)} scenes`,
        `${padCount(releases.length)} releases`
      ];
      footerMetaEl.textContent = stats.join(" · ");
    }

    if (footerUpdatedEl) {
      footerUpdatedEl.textContent = `Updated ${getLastUpdatedLabel()}`;
    }

    if (footerQuickJumpEl) {
      const topGenres = getChildGenres(null).slice(0, 6);
      const sortedScenes = [...scenes].sort((a, b) => compareStrings(a.name, b.name)).slice(0, 4);
      const items = [
        ...topGenres.map((g, i) => ({
          num: padIndex(i),
          label: g.name,
          type: "Genre",
          href: `#/genre/${encodeURIComponent(g.id)}`
        })),
        ...sortedScenes.map((s, i) => ({
          num: padIndex(topGenres.length + i),
          label: s.name,
          type: formatSceneKind(s) || "Scene",
          href: `#/scene/${encodeURIComponent(s.id)}`
        }))
      ];

      if (!items.length) {
        footerQuickJumpEl.innerHTML = `<li class="footer__link">No entries yet.</li>`;
      } else {
        footerQuickJumpEl.innerHTML = items
          .map(
            (item) => `
              <li>
                <a class="footer__link" href="${escapeHtml(item.href)}">
                  <span class="footer__jump-num">${escapeHtml(item.num)}</span>
                  <span>${escapeHtml(item.label)}</span>
                  <span class="footer__jump-type">${escapeHtml(item.type)}</span>
                </a>
              </li>
            `
          )
          .join("");
      }
    }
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

  function renderShelfSection({ id, heading, totalCount, items, showRank, sectionNum = "", viewAllHref = null, viewAllLabel = "" }) {
    const countHtml = typeof totalCount === "number"
      ? `<span class="section__count">${padCount(totalCount)}</span>`
      : "";
    const numHtml = sectionNum ? `<span class="section__num">${escapeHtml(sectionNum)} /</span>` : "";

    const actionHtml = viewAllHref
      ? `<a class="btn" href="${escapeHtml(viewAllHref)}">${escapeHtml(viewAllLabel)} →</a>`
      : `<button type="button" class="btn" data-toggle-grid="${escapeHtml(id)}" aria-expanded="false" hidden>Show all</button>`;

    return `
      <section class="section" id="section-${escapeHtml(id)}" data-shelf-section="${escapeHtml(id)}">
        <div class="section__head">
          <div class="section__head-left">
            ${numHtml}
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
          ? `<button type="button" class="tree-toggle" data-tree-toggle aria-expanded="false" aria-label="Show subgenres of ${escapeHtml(sg.name)}">${CHEVRON_SVG}</button>`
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

    const totalEntries = genres.length + scenes.length + releases.length + artists.length;
    const lastUpdated = getLastUpdatedLabel();
    const curatorNotes = countCuratorNotes();
    const sectionOrder = [];
    let secIdx = 1;

    const genresBlock = topGenres.length
      ? `
        <section class="section">
          <div class="section__head">
            <div class="section__head-left">
              <span class="section__num">${padCount(secIdx++)} /</span>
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
              <span class="section__num">${padCount(secIdx++)} /</span>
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
          sectionNum: padCount(secIdx++),
          heading: "Releases",
          totalCount: releases.length,
          items: recentReleases,
          showRank: false,
          viewAllHref: "#/index/releases",
          viewAllLabel: "Full index"
        })
      : "";

    if (!genresBlock && !scenesBlock && !releasesBlock) {
      sectionOrder.push(`<section class="section"><div class="section__rule"><p class="status-text">No entries yet.</p></div></section>`);
    }

    mainEl.innerHTML = `
      <section class="hero">
        <div class="hero__masthead">
          <h1 class="hero__title">${escapeHtml(SITE_TITLE)}</h1>
          <span class="hero__kicker">Archival Catalog / Ed. ${escapeHtml(getArchiveEditionYear())}</span>
        </div>

        <div class="hero__sub">
          <div class="hero__mission">
            <p>${escapeHtml(missionText)}</p>
          </div>
          <div class="hero__stats" role="region" aria-label="Archive statistics">
            <div class="stat-cell">
              <span class="stat-cell__label">Total Entries</span>
              <span class="stat-cell__val">${padCount(totalEntries)}</span>
            </div>
            <div class="stat-cell">
              <span class="stat-cell__label">Last Updated</span>
              <span class="stat-cell__val">${escapeHtml(lastUpdated)}</span>
            </div>
            <div class="stat-cell">
              <span class="stat-cell__label">Genres / Scenes</span>
              <span class="stat-cell__val">${padCount(genres.length)} / ${padCount(scenes.length)}</span>
            </div>
            <div class="stat-cell">
              <span class="stat-cell__label">Curator Notes</span>
              <span class="stat-cell__val">${padCount(curatorNotes)} Logged</span>
            </div>
          </div>
        </div>
      </section>

      ${genresBlock}
      ${scenesBlock}
      ${releasesBlock}
      ${sectionOrder.join("")}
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

  function renderSearch(rawQuery) {
    const query = rawQuery.trim();
    const nq = normalize(query);
    setPageTitle(query ? `Search: ${query}` : "Search");

    if (!nq) {
      mainEl.innerHTML = `
        ${renderBreadcrumb([{ label: "Search" }])}
        ${renderPageHead({ title: "Search" })}
        <p class="status-text">Enter a search term above.</p>
      `;
      return;
    }

    const matchedGenres = genres
      .filter((g) => {
        const haystack = `${g.name} ${g.id} ${toStringArray(g.aka).join(" ")} ${g.origin || ""} ${getExplicitDescription(g)} ${g.history || ""} ${stringifyField(g.characteristics)}`;
        return normalize(haystack).includes(nq);
      })
      .sort((a, b) => compareStrings(a.name, b.name));

    const matchedScenes = scenes
      .filter((s) => {
        const haystack = `${s.name} ${s.id} ${formatSceneKind(s)} ${getScenePeriod(s)} ${toStringArray(s.aka).join(" ")} ${s.origin || ""} ${getExplicitDescription(s)} ${s.history || ""} ${stringifyField(s.characteristics)}`;
        return normalize(haystack).includes(nq);
      })
      .sort((a, b) => compareStrings(a.name, b.name));

    const matchedArtists = artists
      .filter((a) => normalize(`${a.name} ${a.id} ${a.origin || ""} ${a.bio || ""}`).includes(nq))
      .sort((a, b) => compareStrings(a.name, b.name));

    const matchedReleases = releases
      .filter((r) => {
        const artistNames = getArtistNames(r).join(" ");
        const genreNames = getReleaseGenreIds(r).map((gid) => genreMap.get(gid)?.name || "").join(" ");
        const sceneNames = getReleaseSceneIds(r).map((sid) => sceneMap.get(sid)?.name || "").join(" ");
        const trackText = normalizeTracks(r.tracks).map((t) => t.title).join(" ");
        const haystack = `${r.title} ${r.id} ${artistNames} ${r.year || ""} ${r.type || ""} ${genreNames} ${sceneNames} ${r.history || ""} ${r.review || ""} ${trackText}`;
        return normalize(haystack).includes(nq);
      })
      .sort((a, b) => {
        const byYear = compareNullableNumbers(parseYearValue(a.year), parseYearValue(b.year), -1);
        return byYear !== 0 ? byYear : compareStrings(a.title, b.title);
      });

    const total = matchedGenres.length + matchedScenes.length + matchedArtists.length + matchedReleases.length;

    mainEl.innerHTML = `
      ${renderBreadcrumb([{ label: "Search" }])}
      ${renderPageHead({
        title: `Search: ${query}`,
        metaParts: [plural(total, "result", "results")]
      })}

      ${total === 0 ? `<p class="status-text">No results for “${escapeHtml(query)}”.</p>` : ""}

      ${
        matchedReleases.length
          ? `
            <section class="section">
              <div class="section__head">
                <h2 class="section__title">Releases<span class="section__count">${padCount(matchedReleases.length)}</span></h2>
              </div>
              <div class="section__rule">
                <div class="shelf is-grid">${matchedReleases.map((r) => renderReleaseCard(r, null)).join("")}</div>
              </div>
            </section>
          `
          : ""
      }

      ${
        matchedArtists.length
          ? `
            <section class="section">
              <div class="section__head">
                <h2 class="section__title">Artists<span class="section__count">${padCount(matchedArtists.length)}</span></h2>
              </div>
              ${renderArtistRows(matchedArtists, true)}
            </section>
          `
          : ""
      }

      ${
        matchedGenres.length
          ? `
            <section class="section">
              <div class="section__head">
                <h2 class="section__title">Genres<span class="section__count">${padCount(matchedGenres.length)}</span></h2>
              </div>
              <div class="catalog-table">
                ${renderCatalogHeader({
                  titleLabel: "Genre",
                  metaLabel: "Classification",
                  bodyLabel: "Description / Subgenres"
                })}
                ${matchedGenres.map((g, i) => renderGenreRow(g, i)).join("")}
              </div>
            </section>
          `
          : ""
      }

      ${
        matchedScenes.length
          ? `
            <section class="section">
              <div class="section__head">
                <h2 class="section__title">Scenes &amp; Movements<span class="section__count">${padCount(matchedScenes.length)}</span></h2>
              </div>
              <div class="catalog-table">
                ${renderCatalogHeader({
                  titleLabel: "Scene / Movement",
                  metaLabel: "Era / Region / AKA",
                  bodyLabel: "Description / Related"
                })}
                ${matchedScenes.map((s, i) => renderSceneRow(s, i)).join("")}
              </div>
            </section>
          `
          : ""
      }
    `;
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

  searchFormEl.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = searchInputEl.value.trim();
    window.location.hash = q ? `#/search?q=${encodeURIComponent(q)}` : lastNonSearchHash;
  });

  searchInputEl.addEventListener("input", () => {
    const q = searchInputEl.value.trim();
    const targetHash = q ? `#/search?q=${encodeURIComponent(q)}` : lastNonSearchHash;
    history.replaceState(null, "", targetHash);
    route({ skipScroll: true });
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
      if (document.activeElement === searchInputEl) {
        searchInputEl.value = "";
        searchInputEl.blur();
        if (parseHash().segments[0] === "search") {
          window.location.hash = lastNonSearchHash;
        }
      }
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
(() => {
  "use strict";

  const DATA = window.SITE_DATA || { site: {}, genres: [], artists: [], releases: [] };
  const SITE_TITLE = String(DATA.site?.title || "gabrielknowsmusic").trim() || "gabrielknowsmusic";
  const THEME_KEY = "gkm-theme";

  const genres = Array.isArray(DATA.genres)
    ? DATA.genres.filter((g) => g && typeof g.id === "string" && g.id.trim() && g.name)
    : [];
  const artists = Array.isArray(DATA.artists)
    ? DATA.artists.filter((a) => a && typeof a.id === "string" && a.id.trim() && a.name)
    : [];
  const releases = Array.isArray(DATA.releases)
    ? DATA.releases.filter((r) => r && typeof r.id === "string" && r.id.trim() && r.title)
    : [];

  const genreMap = new Map(genres.map((g) => [g.id, g]));
  const artistMap = new Map(artists.map((a) => [a.id, a]));
  const releaseMap = new Map(releases.map((r) => [r.id, r]));

  const mainEl = document.getElementById("main-content");
  const navGenresEl = document.getElementById("nav-genres");
  const navIndexEl = document.getElementById("nav-index");
  const searchFormEl = document.getElementById("search-form");
  const searchInputEl = document.getElementById("search-input");
  const themeToggleEl = document.getElementById("theme-toggle");
  const themeIconEl = document.getElementById("theme-icon");
  const themeLabelEl = document.getElementById("theme-label");
  const footerBrandEl = document.getElementById("footer-brand");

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

  const sortState = {
    key: "year",
    dir: "desc"
  };

  let lastNonSearchHash = "#/";

  /* ---------- Theme ---------- */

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
    } catch {
      /* ignore storage errors */
    }
    syncThemeButton();
  });

  syncThemeButton();

  /* ---------- Helpers ---------- */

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

  function plural(count, one, many) {
    const n = Number(count) || 0;
    return `${formatNumber(n)} ${n === 1 ? one : many}`;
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

  function getExplicitDescription(genre) {
    const desc = String(genre.description ?? genre.summary ?? "").trim();
    return desc;
  }

  function stringifyField(value) {
    if (Array.isArray(value)) return value.map((v) => String(v ?? "")).join(" ");
    return String(value ?? "");
  }

  function hasText(value) {
    if (Array.isArray(value)) {
      return value.some((v) => String(v ?? "").trim().length > 0);
    }
    return String(value ?? "").trim().length > 0;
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

  function renderBreadcrumb(items) {
    const parts = [{ label: "All genres", href: "#/" }, ...items];
    return `
      <nav class="breadcrumb" aria-label="Breadcrumb">
        ${parts
          .map((item, idx) => {
            const sep = idx > 0 ? `<span class="breadcrumb__sep" aria-hidden="true">›</span>` : "";
            if (idx === parts.length - 1 || !item.href) {
              return `${sep}<span class="breadcrumb__current">${escapeHtml(item.label)}</span>`;
            }
            return `${sep}<a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>`;
          })
          .join("")}
      </nav>
    `;
  }

  function setPageTitle(label) {
    document.title = label ? `${label} — ${SITE_TITLE}` : SITE_TITLE;
  }

  function joinInlineDots(parts) {
    return parts
      .filter(Boolean)
      .map((part, idx) => `${idx > 0 ? `<span class="hero__dot" aria-hidden="true">·</span>` : ""}<span>${escapeHtml(part)}</span>`)
      .join("");
  }

  /* ---------- Graph Queries ---------- */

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
    return releases
      .filter((r) => getReleaseGenreIds(r).some((gid) => validIds.has(gid)))
      .sort((a, b) => {
        const byRating = compareNullableNumbers(parseRatingValue(a.rating), parseRatingValue(b.rating), -1);
        if (byRating !== 0) return byRating;
        const byYear = compareNullableNumbers(parseYearValue(a.year), parseYearValue(b.year), -1);
        if (byYear !== 0) return byYear;
        return compareStrings(a.title, b.title);
      });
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

  function getPrimaryGenreId(release) {
    return getReleaseGenreIds(release).find((gid) => genreMap.has(gid)) || null;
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

  /* ---------- Reusable Components ---------- */

  function renderReleaseCard(release, rank = null) {
    const artistNames = getArtistNames(release).join(", ");
    const subParts = [];
    if (artistNames) subParts.push(artistNames);
    if (release.year) subParts.push(String(release.year));

    const fallbackText = [release.type, release.year].filter(Boolean).join(" · ") || "No cover";
    const media = release.cover
      ? `<img src="${escapeHtml(release.cover)}" alt="${escapeHtml(release.title)}" loading="lazy" data-fallback="${escapeHtml(fallbackText)}">`
      : `<span class="cover-fallback">${escapeHtml(fallbackText)}</span>`;

    return `
      <a class="release-card" href="#/release/${encodeURIComponent(release.id)}">
        <div class="release-card__media">${media}</div>
        <div class="release-card__info">
          ${rank !== null ? `<span class="release-card__rank">#${formatNumber(rank)}</span>` : ""}
          <div class="release-card__text">
            <div class="release-card__title" title="${escapeHtml(release.title)}">${escapeHtml(release.title)}</div>
            ${subParts.length ? `<div class="release-card__sub">${escapeHtml(subParts.join(" · "))}</div>` : ""}
          </div>
        </div>
      </a>
    `;
  }

  function renderShelfSection({ id, heading, totalCount, items, showRank, viewAllHref = null, viewAllLabel = "" }) {
    const countHtml = typeof totalCount === "number"
      ? `<span class="section__count">${formatNumber(totalCount)}</span>`
      : "";

    const actionHtml = viewAllHref
      ? `<a class="btn btn--primary" href="${escapeHtml(viewAllHref)}">${escapeHtml(viewAllLabel)}</a>`
      : `<button type="button" class="btn btn--primary" data-toggle-grid="${escapeHtml(id)}" aria-expanded="false" hidden>Show all</button>`;

    return `
      <section class="section" id="section-${escapeHtml(id)}" data-shelf-section="${escapeHtml(id)}">
        <div class="section__head">
          <h2 class="section__title">${escapeHtml(heading)}${countHtml}</h2>
          <div class="section__controls">
            <button type="button" class="btn btn--icon" data-shelf-prev="${escapeHtml(id)}" aria-label="Scroll left" hidden disabled>‹</button>
            <button type="button" class="btn btn--icon" data-shelf-next="${escapeHtml(id)}" aria-label="Scroll right" hidden disabled>›</button>
            ${actionHtml}
          </div>
        </div>
        <div class="shelf" id="${escapeHtml(id)}">
          ${items.map((r, i) => renderReleaseCard(r, showRank ? i + 1 : null)).join("")}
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

      const step = () => Math.max(220, shelf.clientWidth * 0.8);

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
          : `<span class="tree-spacer" aria-hidden="true">·</span>`;

        const kidsHtml = hasKids
          ? `<div class="tree-children" hidden>${renderSubgenreTree(sg.id, nextVisited)}</div>`
          : "";

        return `
          <div class="tree-node">
            <div class="tree-row">
              ${toggleHtml}
              <a class="tree-link" href="#/genre/${encodeURIComponent(sg.id)}">${escapeHtml(sg.name)}</a>
              ${metaParts.length ? `<span class="tree-meta">${escapeHtml(metaParts.join(" · "))}</span>` : ""}
            </div>
            ${kidsHtml}
          </div>
        `;
      })
      .join("")}</div>`;
  }

  function renderGenreCard(g) {
    const subCount = getChildGenres(g.id).length;
    const genreReleases = getReleasesInGenre(g.id);
    const akaList = toStringArray(g.aka);
    const desc = getExplicitDescription(g);
    const covers = genreReleases.filter((r) => r.cover).slice(0, 4);

    const footParts = [];
    if (subCount > 0) footParts.push(plural(subCount, "subgenre", "subgenres"));
    if (genreReleases.length > 0) footParts.push(plural(genreReleases.length, "release", "releases"));

    return `
      <a class="genre-card" href="#/genre/${encodeURIComponent(g.id)}">
        <div>
          <div class="genre-card__name">${escapeHtml(g.name)}</div>
          ${akaList.length ? `<div class="genre-card__aka">AKA: ${escapeHtml(akaList.join(", "))}</div>` : ""}
          ${desc ? `<p class="genre-card__desc">${escapeHtml(desc)}</p>` : ""}
          ${
            covers.length
              ? `<div class="genre-card__covers">${covers
                  .map((r) => `<img src="${escapeHtml(r.cover)}" alt="" loading="lazy">`)
                  .join("")}</div>`
              : ""
          }
        </div>
        ${footParts.length ? `<div class="genre-card__foot">${footParts.map((p) => `<span>${escapeHtml(p)}</span>`).join("")}</div>` : ""}
      </a>
    `;
  }

  /* ---------- Views ---------- */

  function renderHome() {
    setPageTitle("");
    const topGenres = getChildGenres(null);
    const siteNote = String(DATA.site?.note || "").trim();
    const recentReleases = [...releases]
      .sort((a, b) => {
        const byYear = compareNullableNumbers(parseYearValue(a.year), parseYearValue(b.year), -1);
        if (byYear !== 0) return byYear;
        return compareStrings(a.title, b.title);
      })
      .slice(0, 12);

    const metaParts = [];
    if (genres.length > 0) metaParts.push(plural(genres.length, "genre", "genres"));
    if (releases.length > 0) metaParts.push(plural(releases.length, "release", "releases"));
    if (artists.length > 0) metaParts.push(plural(artists.length, "artist", "artists"));

    mainEl.innerHTML = `
      <section class="hero">
        <h1 class="hero__title">${escapeHtml(SITE_TITLE)}</h1>
        ${metaParts.length ? `<div class="hero__meta">${joinInlineDots(metaParts)}</div>` : ""}
        ${siteNote ? `<p class="hero__desc">${escapeHtml(siteNote)}</p>` : ""}
      </section>

      ${
        topGenres.length
          ? `
            <section class="section">
              <div class="section__head">
                <h2 class="section__title">Genres<span class="section__count">${formatNumber(topGenres.length)}</span></h2>
                <a class="btn" href="#/index/genres">All genres</a>
              </div>
              <div class="genre-grid">${topGenres.map((g) => renderGenreCard(g)).join("")}</div>
            </section>
          `
          : `<p class="status-text">No genres yet.</p>`
      }

      ${
        recentReleases.length
          ? renderShelfSection({
              id: "home-releases",
              heading: "Releases",
              totalCount: releases.length,
              items: recentReleases,
              showRank: false,
              viewAllHref: "#/index/releases",
              viewAllLabel: "Full index"
            })
          : ""
      }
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
          ${renderProse(genre.history)}
        </section>
      `);
      tocItems.push({ id: "section-history", label: "History" });
    }

    if (hasCharacteristics) {
      mainSections.push(`
        <section class="section" id="section-characteristics">
          <div class="section__head"><h2 class="section__title">Characteristics</h2></div>
          ${renderCharacteristics(genre.characteristics)}
        </section>
      `);
      tocItems.push({ id: "section-characteristics", label: "Characteristics" });
    }

    if (subgenres.length > 0) {
      mainSections.push(`
        <section class="section" id="section-subgenres">
          <div class="section__head">
            <h2 class="section__title">Subgenres<span class="section__count">${formatNumber(subgenres.length)}</span></h2>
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
            <h2 class="section__title">Artists<span class="section__count">${formatNumber(genreArtists.length)}</span></h2>
          </div>
          <div class="row-list">
            ${genreArtists
              .map((a) => {
                const count = getReleasesByArtist(a.id).length;
                const rowMeta = [a.origin, count > 0 ? plural(count, "release", "releases") : ""].filter(Boolean).join(" · ");
                return `
                  <a class="row-item" href="#/artist/${encodeURIComponent(a.id)}">
                    <span class="row-item__main">${escapeHtml(a.name)}</span>
                    ${rowMeta ? `<span class="row-item__meta">${escapeHtml(rowMeta)}</span>` : ""}
                  </a>
                `;
              })
              .join("")}
          </div>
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

      <section class="hero">
        <h1 class="hero__title">${escapeHtml(genre.name)}</h1>
        ${metaParts.length ? `<div class="hero__meta">${joinInlineDots(metaParts)}</div>` : ""}
        ${description ? `<p class="hero__desc">${escapeHtml(description)}</p>` : ""}
        ${
          description && hasHistory
            ? `<div class="hero__actions"><button type="button" class="text-link" data-scroll-to="section-history">Read more</button></div>`
            : ""
        }
      </section>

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
              ${hasRail ? `<aside class="editorial-rail" aria-label="Genre details">${railBlocks.join("")}</aside>` : ""}
            </div>
          `
          : (genreReleases.length === 0 ? `<p class="status-text">No entries yet.</p>` : "")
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
    const ancestors = primaryGenreId ? getGenreAncestors(primaryGenreId) : [];
    setPageTitle(release.title);

    const linkedGenres = getReleaseGenreIds(release)
      .map((gid) => genreMap.get(gid))
      .filter(Boolean);

    const genreLinks = linkedGenres
      .map((g) => `<a class="inline-link" href="#/genre/${encodeURIComponent(g.id)}">${escapeHtml(g.name)}</a>`)
      .join(", ");

    const fallbackText = [release.type, release.year].filter(Boolean).join(" · ") || "No cover";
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
      factRows.push(`<dt>${linkedGenres.length === 1 ? "Genre" : "Genres"}</dt><dd>${genreLinks}</dd>`);
    }

    const tracks = normalizeTracks(release.tracks);
    const hasHistory = hasText(release.history);
    const hasReview = hasText(release.review);

    const mainSections = [];
    if (hasHistory) {
      mainSections.push(`
        <section class="section">
          <div class="section__head"><h2 class="section__title">History</h2></div>
          ${renderProse(release.history)}
        </section>
      `);
    }
    if (hasReview) {
      mainSections.push(`
        <section class="section">
          <div class="section__head"><h2 class="section__title">Review</h2></div>
          ${renderProse(release.review)}
        </section>
      `);
    }

    const hasTracks = tracks.length > 0;
    const tracklistHtml = hasTracks
      ? `
        <aside class="editorial-rail" aria-label="Tracklist">
          <div class="panel">
            <div class="panel__title">Tracklist · ${plural(tracks.length, "track", "tracks")}</div>
            <div class="row-list row-list--panel">
              ${tracks
                .map(
                  (t, i) => `
                    <div class="row-item">
                      <span class="row-item__main"><span class="track-num">${i + 1}.</span>${escapeHtml(t.title)}</span>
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
      ${renderBreadcrumb([
        ...ancestors.map((g) => ({
          label: g.name,
          href: `#/genre/${encodeURIComponent(g.id)}`
        })),
        { label: release.title }
      ])}

      <section class="release-hero">
        <div>${coverHtml}</div>
        <div>
          <h1 class="hero__title">${escapeHtml(release.title)}</h1>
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
          [artistNames, release.year, release.type].filter(Boolean).join(" · ")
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
    const hasBio = hasText(artist.bio);

    const metaParts = [];
    if (artist.origin) metaParts.push(String(artist.origin).trim());
    if (artist.active) metaParts.push(String(artist.active).trim());
    if (artistReleases.length > 0) metaParts.push(plural(artistReleases.length, "release", "releases"));

    const hasRail = artistGenres.length > 0;

    mainEl.innerHTML = `
      ${renderBreadcrumb([
        { label: "Artists", href: "#/index/artists" },
        { label: artist.name }
      ])}

      <section class="hero">
        <h1 class="hero__title">${escapeHtml(artist.name)}</h1>
        ${metaParts.length ? `<div class="hero__meta">${joinInlineDots(metaParts)}</div>` : ""}
      </section>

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
                        ${renderProse(artist.bio)}
                      </section>
                    `
                    : ""
                }
              </div>
              ${
                hasRail
                  ? `
                    <aside class="editorial-rail" aria-label="Artist genres">
                      <div class="panel">
                        <div class="panel__title">${artistGenres.length === 1 ? "Genre" : "Genres"}</div>
                        <div class="row-list row-list--panel">
                          ${artistGenres
                            .map((g) => `<a class="row-item" href="#/genre/${encodeURIComponent(g.id)}"><span class="row-item__main">${escapeHtml(g.name)}</span></a>`)
                            .join("")}
                        </div>
                      </div>
                    </aside>
                  `
                  : ""
              }
            </div>
          `
          : (artistReleases.length === 0 ? `<p class="status-text">No entries yet.</p>` : "")
      }
    `;

    initShelves();
  }

  function renderIndex(tabParam) {
    const validTabs = [
      { id: "all", label: "All", count: genres.length + releases.length + artists.length },
      { id: "genres", label: "Genres", count: genres.length },
      { id: "releases", label: "Releases", count: releases.length },
      { id: "artists", label: "Artists", count: artists.length }
    ];
    const tab = validTabs.some((t) => t.id === tabParam) ? tabParam : "all";
    const activeTabObj = validTabs.find((t) => t.id === tab);
    setPageTitle(tab === "all" ? "Index" : `Index — ${activeTabObj.label}`);

    const tabsHtml = validTabs
      .map(
        (t) =>
          `<a class="tab${t.id === tab ? " is-active" : ""}" href="#/index${t.id === "all" ? "" : `/${t.id}`}">${escapeHtml(t.label)}<span class="tab__count">${formatNumber(t.count)}</span></a>`
      )
      .join("");

    const sortedGenres = [...genres].sort((a, b) => compareStrings(a.name, b.name));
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

    function sortIndicator(key) {
      if (sortState.key !== key) return "";
      return `<span aria-hidden="true">${sortState.dir === "asc" ? "▲" : "▼"}</span>`;
    }

    function ariaSort(key) {
      if (sortState.key !== key) return "none";
      return sortState.dir === "asc" ? "ascending" : "descending";
    }

    const genresSection = sortedGenres.length
      ? `
        <section class="section">
          <div class="section__head">
            <h2 class="section__title">Genres<span class="section__count">${formatNumber(sortedGenres.length)}</span></h2>
          </div>
          <div class="row-list">
            ${sortedGenres
              .map((g) => {
                const parentName = g.parent ? genreMap.get(g.parent)?.name : "";
                const subCount = getChildGenres(g.id).length;
                const relCount = getReleasesInGenre(g.id).length;
                const metaParts = [];
                metaParts.push(parentName ? `Subgenre of ${parentName}` : "Top-level");
                if (subCount > 0) metaParts.push(plural(subCount, "subgenre", "subgenres"));
                if (relCount > 0) metaParts.push(plural(relCount, "release", "releases"));
                return `
                  <a class="row-item" href="#/genre/${encodeURIComponent(g.id)}">
                    <span class="row-item__main">${escapeHtml(g.name)}</span>
                    <span class="row-item__meta">${escapeHtml(metaParts.join(" · "))}</span>
                  </a>
                `;
              })
              .join("")}
          </div>
        </section>
      `
      : "";

    const releasesSection = sortedReleases.length
      ? `
        <section class="section">
          <div class="section__head">
            <h2 class="section__title">Releases<span class="section__count">${formatNumber(sortedReleases.length)}</span></h2>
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
                  <th aria-sort="${ariaSort("rating")}"><button type="button" class="sort-btn" data-sort="rating">Rating ${sortIndicator("rating")}</button></th>
                </tr>
              </thead>
              <tbody>
                ${sortedReleases
                  .map((r) => {
                    const genreHtml = getReleaseGenreIds(r)
                      .map((gid) => genreMap.get(gid))
                      .filter(Boolean)
                      .map((g) => `<a class="inline-link" href="#/genre/${encodeURIComponent(g.id)}">${escapeHtml(g.name)}</a>`)
                      .join(", ");
                    return `
                      <tr>
                        <td><a class="inline-link" href="#/release/${encodeURIComponent(r.id)}">${escapeHtml(r.title)}</a></td>
                        <td>${getArtistLinksHtml(r) || "—"}</td>
                        <td>${escapeHtml(r.year || "—")}</td>
                        <td>${escapeHtml(r.type || "—")}</td>
                        <td>${genreHtml || "—"}</td>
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
            <h2 class="section__title">Artists<span class="section__count">${formatNumber(sortedArtists.length)}</span></h2>
          </div>
          <div class="row-list">
            ${sortedArtists
              .map((a) => {
                const count = getReleasesByArtist(a.id).length;
                const rowMeta = [a.origin, count > 0 ? plural(count, "release", "releases") : ""].filter(Boolean).join(" · ");
                return `
                  <a class="row-item" href="#/artist/${encodeURIComponent(a.id)}">
                    <span class="row-item__main">${escapeHtml(a.name)}</span>
                    ${rowMeta ? `<span class="row-item__meta">${escapeHtml(rowMeta)}</span>` : ""}
                  </a>
                `;
              })
              .join("")}
          </div>
        </section>
      `
      : "";

    let body = "";
    if (tab === "all") body = `${releasesSection}${artistsSection}${genresSection}` || `<p class="status-text">No entries yet.</p>`;
    if (tab === "genres") body = genresSection || `<p class="status-text">No genres yet.</p>`;
    if (tab === "releases") body = releasesSection || `<p class="status-text">No releases yet.</p>`;
    if (tab === "artists") body = artistsSection || `<p class="status-text">No artists yet.</p>`;

    mainEl.innerHTML = `
      ${renderBreadcrumb([
        { label: "Index", href: "#/index" },
        ...(tab !== "all" ? [{ label: activeTabObj.label }] : [])
      ])}

      <section class="hero">
        <h1 class="hero__title">Index</h1>
      </section>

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
        <section class="hero">
          <h1 class="hero__title">Search</h1>
        </section>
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

    const matchedArtists = artists
      .filter((a) => normalize(`${a.name} ${a.id} ${a.origin || ""} ${a.bio || ""}`).includes(nq))
      .sort((a, b) => compareStrings(a.name, b.name));

    const matchedReleases = releases
      .filter((r) => {
        const artistNames = getArtistNames(r).join(" ");
        const genreNames = getReleaseGenreIds(r).map((gid) => genreMap.get(gid)?.name || "").join(" ");
        const trackText = normalizeTracks(r.tracks).map((t) => t.title).join(" ");
        const haystack = `${r.title} ${r.id} ${artistNames} ${r.year || ""} ${r.type || ""} ${genreNames} ${r.history || ""} ${r.review || ""} ${trackText}`;
        return normalize(haystack).includes(nq);
      })
      .sort((a, b) => {
        const byYear = compareNullableNumbers(parseYearValue(a.year), parseYearValue(b.year), -1);
        return byYear !== 0 ? byYear : compareStrings(a.title, b.title);
      });

    const total = matchedGenres.length + matchedArtists.length + matchedReleases.length;

    mainEl.innerHTML = `
      ${renderBreadcrumb([{ label: "Search" }])}
      <section class="hero">
        <h1 class="hero__title">${escapeHtml(query)}</h1>
        <div class="hero__meta"><span>${escapeHtml(plural(total, "result", "results"))}</span></div>
      </section>

      ${total === 0 ? `<p class="status-text">No results for “${escapeHtml(query)}”.</p>` : ""}

      ${
        matchedReleases.length
          ? `
            <section class="section">
              <div class="section__head">
                <h2 class="section__title">Releases<span class="section__count">${formatNumber(matchedReleases.length)}</span></h2>
              </div>
              <div class="shelf is-grid">${matchedReleases.map((r) => renderReleaseCard(r, null)).join("")}</div>
            </section>
          `
          : ""
      }

      ${
        matchedArtists.length
          ? `
            <section class="section">
              <div class="section__head">
                <h2 class="section__title">Artists<span class="section__count">${formatNumber(matchedArtists.length)}</span></h2>
              </div>
              <div class="row-list">
                ${matchedArtists
                  .map((a) => {
                    const count = getReleasesByArtist(a.id).length;
                    const rowMeta = [a.origin, count > 0 ? plural(count, "release", "releases") : ""].filter(Boolean).join(" · ");
                    return `
                      <a class="row-item" href="#/artist/${encodeURIComponent(a.id)}">
                        <span class="row-item__main">${escapeHtml(a.name)}</span>
                        ${rowMeta ? `<span class="row-item__meta">${escapeHtml(rowMeta)}</span>` : ""}
                      </a>
                    `;
                  })
                  .join("")}
              </div>
            </section>
          `
          : ""
      }

      ${
        matchedGenres.length
          ? `
            <section class="section">
              <div class="section__head">
                <h2 class="section__title">Genres<span class="section__count">${formatNumber(matchedGenres.length)}</span></h2>
              </div>
              <div class="genre-grid">${matchedGenres.map((g) => renderGenreCard(g)).join("")}</div>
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
      <section class="hero">
        <h1 class="hero__title">Not found</h1>
        <p class="hero__desc">${escapeHtml(message)}</p>
        <div class="hero__actions">
          <a class="btn" href="#/">Back to genres</a>
        </div>
      </section>
    `;
  }

  /* ---------- Lightbox ---------- */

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

  /* ---------- Router & Events ---------- */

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

    navGenresEl.classList.toggle("is-active", first === "" || first === "genre");
    navIndexEl.classList.toggle("is-active", first === "index");

    if (first !== "search" && document.activeElement !== searchInputEl) {
      searchInputEl.value = "";
    }

    if (segments.length === 0) {
      renderHome();
    } else if (first === "genre" && segments[1]) {
      renderGenre(segments[1]);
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
    } else if (parent?.classList.contains("genre-card__covers")) {
      img.remove();
      if (!parent.children.length) parent.remove();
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

  window.addEventListener("hashchange", () => route());
  route();
})();
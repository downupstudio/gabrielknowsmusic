(() => {
  "use strict";

  const DATA = window.SITE_DATA || { site: {}, genres: [], artists: [], releases: [] };
  const SITE_TITLE = DATA.site?.title || "gabrielknowsmusic";
  const THEME_KEY = "gkm-theme";

  const genres = Array.isArray(DATA.genres) ? DATA.genres : [];
  const artists = Array.isArray(DATA.artists) ? DATA.artists : [];
  const releases = Array.isArray(DATA.releases) ? DATA.releases : [];

  const genreMap = new Map(genres.map((g) => [g.id, g]));
  const artistMap = new Map(artists.map((a) => [a.id, a]));
  const releaseMap = new Map(releases.map((r) => [r.id, r]));

  const mainEl = document.getElementById("main-content");
  const navGenresEl = document.getElementById("nav-genres");
  const navIndexEl = document.getElementById("nav-index");
  const searchFormEl = document.getElementById("search-form");
  const searchInputEl = document.getElementById("search-input");
  const themeToggleEl = document.getElementById("theme-toggle");
  const themeLabelEl = document.getElementById("theme-label");
  const footerBrandEl = document.getElementById("footer-brand");

  const lightboxEl = document.getElementById("lightbox");
  const lightboxImgEl = document.getElementById("lightbox-img");
  const lightboxLoaderEl = document.getElementById("lightbox-loader");
  const lightboxTitleEl = document.getElementById("lightbox-title");
  const lightboxDescEl = document.getElementById("lightbox-desc");
  const lightboxCloseEl = document.getElementById("lightbox-close");

  document.querySelector(".brand").textContent = SITE_TITLE;
  if (footerBrandEl) footerBrandEl.textContent = SITE_TITLE;

  const sortState = {
    key: "year",
    dir: "desc"
  };

  /* ---------- Theme ---------- */

  function syncThemeButton() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    themeLabelEl.textContent = isDark ? "LIGHT" : "DARK";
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

  function stringifyField(value) {
    return Array.isArray(value) ? value.filter(Boolean).join(" ") : String(value ?? "");
  }

  function formatAka(aka) {
    if (Array.isArray(aka)) {
      return aka.map((v) => String(v ?? "").trim()).filter(Boolean).join(", ");
    }
    return String(aka ?? "").trim();
  }

  function plural(count, one, many) {
    return `${count} ${count === 1 ? one : many}`;
  }

  function parseRatingValue(rating) {
    const str = String(rating ?? "").trim();
    if (!str) return null;
    const slash = str.match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
    if (slash) {
      const denom = Number(slash[2]);
      return denom > 0 ? Number(slash[1]) / denom : null;
    }
    const plain = Number(str);
    return Number.isFinite(plain) ? plain : null;
  }

  function getSummaryExcerpt(genre) {
    const explicit = String(genre.summary ?? "").trim();
    if (explicit) return explicit;

    const clean = String(genre.history ?? "").trim().replace(/\s+/g, " ");
    if (!clean) return "";

    const sentenceRe = /[.!?](?=\s|$)/g;
    let match;
    while ((match = sentenceRe.exec(clean)) !== null) {
      const idx = match.index;
      if (idx < 35) continue;
      const before = clean.slice(Math.max(0, idx - 6), idx + 1).toLowerCase();
      if (/\b(dr|mr|ms|st|jr|sr|no|vs)\.$/.test(before) || /\b[a-z]\.$/.test(before)) {
        continue;
      }
      return clean.slice(0, idx + 1);
    }

    if (clean.length <= 200) return clean;
    const cut = clean.slice(0, 200);
    const lastSpace = cut.lastIndexOf(" ");
    return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trim()}…`;
  }

  function renderProse(text, emptyMessage) {
    const clean = String(text ?? "").trim();
    if (!clean) {
      return `<p class="empty-note">${escapeHtml(emptyMessage)}</p>`;
    }
    const paragraphs = clean
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
      .join("");
    return `<div class="prose">${paragraphs}</div>`;
  }

  function renderCharacteristics(value, emptyMessage) {
    if (Array.isArray(value)) {
      const items = value.map((v) => String(v ?? "").trim()).filter(Boolean);
      if (!items.length) {
        return `<p class="empty-note">${escapeHtml(emptyMessage)}</p>`;
      }
      return `<ul class="char-list">${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
    }
    return renderProse(value, emptyMessage);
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

  /* ---------- Graph Queries ---------- */

  function getChildGenres(parentId) {
    return genres
      .filter((g) => (g.parent || null) === parentId)
      .sort((a, b) => a.name.localeCompare(b.name));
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
      .filter((r) => Array.isArray(r.genres) && r.genres.some((gid) => validIds.has(gid)))
      .sort((a, b) => {
        const ra = parseRatingValue(a.rating);
        const rb = parseRatingValue(b.rating);
        if (ra !== null && rb !== null && ra !== rb) return rb - ra;
        if (ra !== null && rb === null) return -1;
        if (ra === null && rb !== null) return 1;
        return (b.year || 0) - (a.year || 0) || a.title.localeCompare(b.title);
      });
  }

  function getArtistsInGenre(genreId) {
    const validIds = getDescendantGenreIds(genreId);
    const matched = new Set();
    for (const a of artists) {
      if (Array.isArray(a.genres) && a.genres.some((gid) => validIds.has(gid))) {
        matched.add(a.id);
      }
    }
    for (const r of releases) {
      if (Array.isArray(r.genres) && r.genres.some((gid) => validIds.has(gid)) && artistMap.has(r.artist)) {
        matched.add(r.artist);
      }
    }
    return Array.from(matched)
      .map((id) => artistMap.get(id))
      .filter(Boolean)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  function getReleasesByArtist(artistId) {
    return releases
      .filter((r) => r.artist === artistId)
      .sort((a, b) => (a.year || 0) - (b.year || 0) || a.title.localeCompare(b.title));
  }

  function getArtistGenres(artist) {
    const ids = new Set(Array.isArray(artist.genres) ? artist.genres : []);
    for (const r of getReleasesByArtist(artist.id)) {
      if (Array.isArray(r.genres)) {
        for (const gid of r.genres) ids.add(gid);
      }
    }
    return Array.from(ids)
      .map((id) => genreMap.get(id))
      .filter(Boolean)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  function getPrimaryGenreId(release) {
    if (!Array.isArray(release.genres)) return null;
    return release.genres.find((gid) => genreMap.has(gid)) || null;
  }

  /* ---------- Reusable Cards ---------- */

  function renderReleaseCard(release, rank = null) {
    const artist = artistMap.get(release.artist);
    const subParts = [];
    if (artist) subParts.push(artist.name);
    else if (release.artist) subParts.push(release.artist);
    if (release.year) subParts.push(String(release.year));

    const media = release.cover
      ? `<img src="${escapeHtml(release.cover)}" alt="${escapeHtml(release.title)}" loading="lazy">`
      : `<span class="release-card__placeholder">${escapeHtml([release.type || "RELEASE", release.year || ""].filter(Boolean).join(" · "))}</span>`;

    return `
      <a class="release-card" href="#/release/${encodeURIComponent(release.id)}">
        <div class="release-card__media">${media}</div>
        <div class="release-card__info">
          ${rank !== null ? `<span class="release-card__rank">#${rank}</span>` : ""}
          <div class="release-card__text">
            <div class="release-card__title" title="${escapeHtml(release.title)}">${escapeHtml(release.title)}</div>
            <div class="release-card__sub">${escapeHtml(subParts.join(" · "))}</div>
          </div>
        </div>
      </a>
    `;
  }

  function renderShelf(releaseList, shelfId, showRank = true) {
    if (!releaseList.length) {
      return `
        <div class="empty-band">
          <span class="empty-band__title">No releases indexed yet</span>
          <span class="empty-band__hint">Add releases in data.js with this genre id (or any subgenre id) to populate this shelf.</span>
        </div>
      `;
    }

    return `
      <div class="shelf-wrap" data-shelf-wrap="${escapeHtml(shelfId)}">
        <button type="button" class="shelf-arrow shelf-arrow--prev" data-shelf-prev="${escapeHtml(shelfId)}" aria-label="Scroll left" disabled>‹</button>
        <div class="shelf" id="${escapeHtml(shelfId)}">
          ${releaseList.map((r, i) => renderReleaseCard(r, showRank ? i + 1 : null)).join("")}
        </div>
        <button type="button" class="shelf-arrow shelf-arrow--next" data-shelf-next="${escapeHtml(shelfId)}" aria-label="Scroll right" disabled>›</button>
      </div>
    `;
  }

  function updateShelfArrows(wrap) {
    const shelf = wrap.querySelector(".shelf");
    const prev = wrap.querySelector("[data-shelf-prev]");
    const next = wrap.querySelector("[data-shelf-next]");
    if (!shelf || !prev || !next) return;

    if (shelf.classList.contains("is-grid")) {
      prev.disabled = true;
      next.disabled = true;
      return;
    }

    const maxScroll = shelf.scrollWidth - shelf.clientWidth;
    prev.disabled = shelf.scrollLeft <= 2;
    next.disabled = maxScroll <= 2 || shelf.scrollLeft >= maxScroll - 2;
  }

  function initShelves() {
    mainEl.querySelectorAll("[data-shelf-wrap]").forEach((wrap) => {
      const shelf = wrap.querySelector(".shelf");
      const prev = wrap.querySelector("[data-shelf-prev]");
      const next = wrap.querySelector("[data-shelf-next]");
      if (!shelf) return;

      const step = () => Math.max(240, shelf.clientWidth * 0.78);

      prev?.addEventListener("click", () => {
        shelf.scrollBy({ left: -step(), behavior: "smooth" });
      });
      next?.addEventListener("click", () => {
        shelf.scrollBy({ left: step(), behavior: "smooth" });
      });
      shelf.addEventListener("scroll", () => updateShelfArrows(wrap), { passive: true });
      requestAnimationFrame(() => updateShelfArrows(wrap));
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
        if (hasKids) metaParts.push(plural(grandChildren.length, "sub", "subs"));
        metaParts.push(plural(relCount, "release", "releases"));

        const toggleHtml = hasKids
          ? `<button type="button" class="tree-toggle" data-tree-toggle aria-expanded="false" aria-label="Expand subgenres of ${escapeHtml(sg.name)}">[+]</button>`
          : `<span class="tree-toggle tree-toggle--spacer" aria-hidden="true">·</span>`;

        const kidsHtml = hasKids
          ? `<div class="tree-children" hidden>${renderSubgenreTree(sg.id, nextVisited)}</div>`
          : "";

        return `
          <div class="tree-node">
            <div class="tree-row">
              ${toggleHtml}
              <a class="tree-link" href="#/genre/${encodeURIComponent(sg.id)}">${escapeHtml(sg.name)}</a>
              <span class="tree-meta">${escapeHtml(metaParts.join(" · "))}</span>
            </div>
            ${kidsHtml}
          </div>
        `;
      })
      .join("")}</div>`;
  }

  function renderGenreCard(g, index) {
    const subCount = getChildGenres(g.id).length;
    const genreReleases = getReleasesInGenre(g.id);
    const akaText = formatAka(g.aka);
    const covers = genreReleases.filter((r) => r.cover).slice(0, 4);

    return `
      <a class="genre-card" href="#/genre/${encodeURIComponent(g.id)}">
        <div>
          <div class="genre-card__top">
            <span>${String(index + 1).padStart(2, "0")}</span>
            <span>→</span>
          </div>
          <div class="genre-card__name">${escapeHtml(g.name)}</div>
          ${akaText ? `<div class="genre-card__aka">AKA: ${escapeHtml(akaText)}</div>` : ""}
          ${
            covers.length
              ? `<div class="genre-card__covers">${covers
                  .map((r) => `<img src="${escapeHtml(r.cover)}" alt="" loading="lazy">`)
                  .join("")}</div>`
              : ""
          }
        </div>
        <div class="genre-card__foot">
          <span>${plural(subCount, "subgenre", "subgenres")}</span>
          <span>${plural(genreReleases.length, "release", "releases")}</span>
        </div>
      </a>
    `;
  }

  /* ---------- Views ---------- */

  function renderHome() {
    setPageTitle("");
    const topGenres = getChildGenres(null);
    const siteNote = String(DATA.site?.note || "").trim();
    const recentReleases = [...releases]
      .sort((a, b) => (b.year || 0) - (a.year || 0) || a.title.localeCompare(b.title))
      .slice(0, 12);

    mainEl.innerHTML = `
      <section class="hero hero--simple">
        <div>
          <h1 class="hero__title">${escapeHtml(SITE_TITLE)}</h1>
          <p class="hero__summary">${escapeHtml(siteNote || "Personal music archive, genre guide, and album reviews.")}</p>
        </div>
        <div class="stat-strip">
          <div class="stat-box">
            <span class="stat-box__num">${genres.length}</span>
            <span class="stat-box__label">Genres</span>
          </div>
          <div class="stat-box">
            <span class="stat-box__num">${releases.length}</span>
            <span class="stat-box__label">Releases</span>
          </div>
          <div class="stat-box">
            <span class="stat-box__num">${artists.length}</span>
            <span class="stat-box__label">Artists</span>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="section__head">
          <h2 class="section__heading">Genres <span class="section__count">${topGenres.length}</span></h2>
          <a class="btn" href="#/index/genres">VIEW INDEX</a>
        </div>
        ${
          topGenres.length
            ? `<div class="genre-grid">${topGenres.map((g, i) => renderGenreCard(g, i)).join("")}</div>`
            : `<p class="empty">No genres configured in data.js.</p>`
        }
      </section>

      ${
        recentReleases.length
          ? `
            <section class="section">
              <div class="section__head">
                <h2 class="section__heading">Releases <span class="section__count">${releases.length}</span></h2>
                <a class="btn btn--solid" href="#/index/releases">SEE FULL INDEX</a>
              </div>
              ${renderShelf(recentReleases, "home-releases", false)}
            </section>
          `
          : ""
      }
    `;

    initShelves();
  }

  function renderGenre(id) {
    const genre = genreMap.get(id);
    if (!genre) {
      renderNotFound(`Genre "${id}" not found.`);
      return;
    }

    const ancestors = getGenreAncestors(id);
    setPageTitle(genre.name);

    const subgenres = getChildGenres(id);
    const totalSubgenres = getDescendantGenreIds(id).size - 1;
    const genreReleases = getReleasesInGenre(id);
    const genreArtists = getArtistsInGenre(id);
    const parentGenre = genre.parent ? genreMap.get(genre.parent) : null;
    const akaText = formatAka(genre.aka);
    const summary = getSummaryExcerpt(genre);

    const metaParts = [];
    if (akaText) metaParts.push(`AKA: ${akaText}`);
    metaParts.push(plural(genreReleases.length, "release", "releases"));
    if (genre.origin) metaParts.push(genre.origin);

    const metaHtml = metaParts
      .map((part, idx) => `${idx > 0 ? `<span class="hero__dot">·</span>` : ""}<span>${escapeHtml(part)}</span>`)
      .join("");

    const artistsHtml = genreArtists.length
      ? `<div class="row-list">${genreArtists
          .map((a) => {
            const count = getReleasesByArtist(a.id).length;
            return `
              <a class="row-item" href="#/artist/${encodeURIComponent(a.id)}">
                <span class="row-item__main">${escapeHtml(a.name)}</span>
                <span class="row-item__meta">${escapeHtml([a.origin, plural(count, "release", "releases")].filter(Boolean).join(" · "))}</span>
              </a>
            `;
          })
          .join("")}</div>`
      : `<p class="empty-note">No artists listed yet.</p>`;

    const subgenresHtml = subgenres.length
      ? renderSubgenreTree(id, new Set([id]))
      : `<p class="empty-note">No subgenres listed yet.</p>`;

    const subMetaValue = totalSubgenres > subgenres.length
      ? `${subgenres.length} (${totalSubgenres} total)`
      : String(subgenres.length);

    mainEl.innerHTML = `
      ${renderBreadcrumb(
        ancestors.map((g) => ({
          label: g.name,
          href: `#/genre/${encodeURIComponent(g.id)}`
        }))
      )}

      <section class="hero">
        <div>
          <h1 class="hero__title">${escapeHtml(genre.name)}</h1>
          <div class="hero__meta">${metaHtml}</div>
          ${summary ? `<p class="hero__summary">${escapeHtml(summary)}</p>` : ""}
          <div class="hero__actions">
            ${genre.history ? `<button type="button" class="hero__more" data-scroll-to="section-history">Read more</button>` : ""}
            ${genre.characteristics ? `<button type="button" class="hero__more" data-scroll-to="section-characteristics">Characteristics</button>` : ""}
          </div>
        </div>

        <div class="stat-strip">
          <div class="stat-box">
            <span class="stat-box__num">${genreReleases.length}</span>
            <span class="stat-box__label">Releases</span>
          </div>
          <div class="stat-box">
            <span class="stat-box__num">${subgenres.length}</span>
            <span class="stat-box__label">Subgenres</span>
          </div>
          <div class="stat-box">
            <span class="stat-box__num">${genreArtists.length}</span>
            <span class="stat-box__label">Artists</span>
          </div>
        </div>
      </section>

      <section class="section" id="section-releases">
        <div class="section__head">
          <h2 class="section__heading">Top-ranked releases <span class="section__count">${genreReleases.length}</span></h2>
          ${
            genreReleases.length
              ? `<button type="button" class="btn btn--solid" data-toggle-grid="genre-shelf" aria-expanded="false">VIEW ALL (${genreReleases.length})</button>`
              : ""
          }
        </div>
        ${renderShelf(genreReleases, "genre-shelf", true)}
      </section>

      <div class="editorial-grid">
        <div class="editorial-main">
          <section class="section" id="section-history">
            <div class="section__label">History</div>
            ${renderProse(genre.history, "No genre history written yet.")}
          </section>

          <section class="section" id="section-characteristics">
            <div class="section__label">Characteristics</div>
            ${renderCharacteristics(genre.characteristics, "No characteristics written yet.")}
          </section>

          <details class="collapse" id="section-subgenres"${subgenres.length ? " open" : ""}>
            <summary class="collapse__summary">
              <span class="collapse__title-wrap">
                <span class="collapse__title">Subgenres</span>
                <span class="collapse__count">${subgenres.length}</span>
              </span>
              <span class="collapse__indicator" aria-hidden="true"></span>
            </summary>
            <div class="collapse__body">${subgenresHtml}</div>
          </details>

          <details class="collapse" id="section-artists"${genreArtists.length ? " open" : ""}>
            <summary class="collapse__summary">
              <span class="collapse__title-wrap">
                <span class="collapse__title">Artists</span>
                <span class="collapse__count">${genreArtists.length}</span>
              </span>
              <span class="collapse__indicator" aria-hidden="true"></span>
            </summary>
            <div class="collapse__body">${artistsHtml}</div>
          </details>
        </div>

        <aside class="editorial-rail" aria-label="Genre details">
          <div class="rail-card">
            <div class="rail-card__title">Details</div>
            <div class="meta-list">
              ${
                parentGenre
                  ? `
                    <div class="meta-row">
                      <span class="meta-key">Parent</span>
                      <span class="meta-val"><a class="inline-link" href="#/genre/${encodeURIComponent(parentGenre.id)}">${escapeHtml(parentGenre.name)}</a></span>
                    </div>
                  `
                  : ""
              }
              <div class="meta-row">
                <span class="meta-key">Origin</span>
                <span class="meta-val">${escapeHtml(genre.origin || "—")}</span>
              </div>
              ${
                akaText
                  ? `
                    <div class="meta-row">
                      <span class="meta-key">AKA</span>
                      <span class="meta-val">${escapeHtml(akaText)}</span>
                    </div>
                  `
                  : ""
              }
              <div class="meta-row">
                <span class="meta-key">Subgenres</span>
                <span class="meta-val">${escapeHtml(subMetaValue)}</span>
              </div>
              <div class="meta-row">
                <span class="meta-key">Releases</span>
                <span class="meta-val">${genreReleases.length}</span>
              </div>
              <div class="meta-row">
                <span class="meta-key">Artists</span>
                <span class="meta-val">${genreArtists.length}</span>
              </div>
            </div>
          </div>

          <div class="rail-card">
            <div class="rail-card__title">On this page</div>
            <div class="toc-list">
              <button type="button" class="toc-btn" data-scroll-to="section-releases"><span>Releases</span><span>${genreReleases.length}</span></button>
              <button type="button" class="toc-btn" data-scroll-to="section-history"><span>History</span><span>→</span></button>
              <button type="button" class="toc-btn" data-scroll-to="section-characteristics"><span>Characteristics</span><span>→</span></button>
              <button type="button" class="toc-btn" data-scroll-to="section-subgenres"><span>Subgenres</span><span>${subgenres.length}</span></button>
              <button type="button" class="toc-btn" data-scroll-to="section-artists"><span>Artists</span><span>${genreArtists.length}</span></button>
            </div>
          </div>
        </aside>
      </div>
    `;

    initShelves();
  }

  function renderRelease(id) {
    const release = releaseMap.get(id);
    if (!release) {
      renderNotFound(`Release "${id}" not found.`);
      return;
    }

    const artist = artistMap.get(release.artist);
    const primaryGenreId = getPrimaryGenreId(release);
    const ancestors = primaryGenreId ? getGenreAncestors(primaryGenreId) : [];
    setPageTitle(release.title);

    const genreLinks = (Array.isArray(release.genres) ? release.genres : [])
      .map((gid) => genreMap.get(gid))
      .filter(Boolean)
      .map((g) => `<a class="inline-link" href="#/genre/${encodeURIComponent(g.id)}">${escapeHtml(g.name)}</a>`)
      .join(", ");

    const coverHtml = release.cover
      ? `
        <button type="button" class="release-hero__cover-btn" id="open-cover-btn" aria-label="View full cover art">
          <img src="${escapeHtml(release.cover)}" alt="${escapeHtml(release.title)}">
        </button>
      `
      : `
        <div class="release-hero__placeholder">${escapeHtml([release.type || "RELEASE", release.year || ""].filter(Boolean).join(" · "))}</div>
      `;

    const tracks = Array.isArray(release.tracks) ? release.tracks : [];
    const tracksHtml = tracks.length
      ? `
        <div class="row-list">
          ${tracks
            .map(
              (t, i) => `
                <div class="row-item">
                  <span class="row-item__main"><span class="row-num">${String(i + 1).padStart(2, "0")}</span>${escapeHtml(t)}</span>
                </div>
              `
            )
            .join("")}
        </div>
      `
      : `<p class="empty-note">No tracklist added yet.</p>`;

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
          <div class="release-hero__artist">${
            artist
              ? `<a class="inline-link" href="#/artist/${encodeURIComponent(artist.id)}">${escapeHtml(artist.name)}</a>`
              : escapeHtml(release.artist || "Unknown artist")
          }</div>
          <div class="release-hero__meta">
            <div>
              <span class="release-fact__key">Year</span>
              <span class="release-fact__val">${escapeHtml(release.year || "—")}</span>
            </div>
            <div>
              <span class="release-fact__key">Type</span>
              <span class="release-fact__val">${escapeHtml(release.type || "—")}</span>
            </div>
            <div>
              <span class="release-fact__key">Rating</span>
              <span class="release-fact__val">${
                release.rating
                  ? `<span class="rating-badge">${escapeHtml(release.rating)}</span>`
                  : "UNRATED"
              }</span>
            </div>
            <div>
              <span class="release-fact__key">Genres</span>
              <span class="release-fact__val">${genreLinks || "—"}</span>
            </div>
          </div>
        </div>
      </section>

      <div class="editorial-grid">
        <div class="editorial-main">
          <section class="section">
            <div class="section__label">History</div>
            ${renderProse(release.history, "No history written yet.")}
          </section>

          <section class="section">
            <div class="section__label">My review</div>
            ${renderProse(release.review, "No review written yet.")}
          </section>
        </div>

        <aside class="editorial-rail" aria-label="Tracklist">
          <div class="rail-card">
            <div class="rail-card__title">Tracklist (${tracks.length})</div>
            ${tracksHtml}
          </div>
        </aside>
      </div>
    `;

    const openCoverBtn = document.getElementById("open-cover-btn");
    if (openCoverBtn) {
      openCoverBtn.addEventListener("click", () => {
        openLightbox(
          release.cover,
          release.title,
          [artist ? artist.name : release.artist || "", release.year || "", release.type || ""].filter(Boolean).join(" · ")
        );
      });
    }
  }

  function renderArtist(id) {
    const artist = artistMap.get(id);
    if (!artist) {
      renderNotFound(`Artist "${id}" not found.`);
      return;
    }

    setPageTitle(artist.name);
    const artistReleases = getReleasesByArtist(artist.id);
    const artistGenres = getArtistGenres(artist);

    const metaParts = [];
    if (artist.origin) metaParts.push(artist.origin);
    if (artist.active) metaParts.push(artist.active);
    metaParts.push(plural(artistReleases.length, "release", "releases"));

    mainEl.innerHTML = `
      ${renderBreadcrumb([
        { label: "Artists", href: "#/index/artists" },
        { label: artist.name }
      ])}

      <section class="hero">
        <div>
          <h1 class="hero__title">${escapeHtml(artist.name)}</h1>
          <div class="hero__meta">${metaParts.map((p, i) => `${i > 0 ? `<span class="hero__dot">·</span>` : ""}<span>${escapeHtml(p)}</span>`).join("")}</div>
        </div>
        <div class="stat-strip">
          <div class="stat-box">
            <span class="stat-box__num">${artistReleases.length}</span>
            <span class="stat-box__label">Releases</span>
          </div>
          <div class="stat-box">
            <span class="stat-box__num">${artistGenres.length}</span>
            <span class="stat-box__label">Genres</span>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="section__head">
          <h2 class="section__heading">Releases <span class="section__count">${artistReleases.length}</span></h2>
        </div>
        ${renderShelf(artistReleases, "artist-shelf", false)}
      </section>

      <div class="editorial-grid">
        <div class="editorial-main">
          <section class="section">
            <div class="section__label">Bio</div>
            ${renderProse(artist.bio, "Artist page backbone — bio pending.")}
          </section>
        </div>

        <aside class="editorial-rail" aria-label="Artist genres">
          <div class="rail-card">
            <div class="rail-card__title">Genres (${artistGenres.length})</div>
            ${
              artistGenres.length
                ? `<div class="row-list">${artistGenres
                    .map((g) => `<a class="row-item" href="#/genre/${encodeURIComponent(g.id)}"><span class="row-item__main">${escapeHtml(g.name)}</span></a>`)
                    .join("")}</div>`
                : `<p class="empty-note">No genres linked yet.</p>`
            }
          </div>
        </aside>
      </div>
    `;

    initShelves();
  }

  function renderIndex(tabParam) {
    const validTabs = ["all", "genres", "releases", "artists"];
    const tab = validTabs.includes(tabParam) ? tabParam : "all";
    setPageTitle(tab === "all" ? "Index" : `Index — ${tab}`);

    const tabsHtml = validTabs
      .map(
        (t) =>
          `<a class="tab${t === tab ? " is-active" : ""}" href="#/index${t === "all" ? "" : `/${t}`}">${t.toUpperCase()}</a>`
      )
      .join("");

    const sortedGenres = [...genres].sort((a, b) => a.name.localeCompare(b.name));
    const sortedArtists = [...artists].sort((a, b) => a.name.localeCompare(b.name));

    const sortedReleases = [...releases].sort((a, b) => {
      const dir = sortState.dir === "asc" ? 1 : -1;
      switch (sortState.key) {
        case "title":
          return a.title.localeCompare(b.title) * dir;
        case "artist": {
          const an = artistMap.get(a.artist)?.name || a.artist || "";
          const bn = artistMap.get(b.artist)?.name || b.artist || "";
          return an.localeCompare(bn) * dir;
        }
        case "type":
          return String(a.type || "").localeCompare(String(b.type || "")) * dir;
        case "rating":
          return ((parseRatingValue(a.rating) ?? -1) - (parseRatingValue(b.rating) ?? -1)) * dir;
        case "year":
        default:
          return ((a.year || 0) - (b.year || 0)) * dir || a.title.localeCompare(b.title);
      }
    });

    function sortArrow(key) {
      if (sortState.key !== key) return "";
      return sortState.dir === "asc" ? " ↑" : " ↓";
    }

    const genresSection = `
      <section class="section">
        <div class="section__label">Genres (${sortedGenres.length})</div>
        ${
          sortedGenres.length
            ? `<div class="row-list">${sortedGenres
                .map((g) => {
                  const parent = g.parent ? genreMap.get(g.parent)?.name : "MAIN";
                  const relCount = getReleasesInGenre(g.id).length;
                  return `
                    <a class="row-item" href="#/genre/${encodeURIComponent(g.id)}">
                      <span class="row-item__main">${escapeHtml(g.name)}</span>
                      <span class="row-item__meta">${escapeHtml([parent, plural(relCount, "release", "releases")].join(" · "))}</span>
                    </a>
                  `;
                })
                .join("")}</div>`
            : `<p class="empty">No genres indexed yet.</p>`
        }
      </section>
    `;

    const releasesSection = `
      <section class="section">
        <div class="section__label">Releases (${sortedReleases.length})</div>
        ${
          sortedReleases.length
            ? `
              <div class="index-table-wrap">
                <table class="index-table">
                  <thead>
                    <tr>
                      <th><button type="button" class="sort-btn" data-sort="title">Title${sortArrow("title")}</button></th>
                      <th><button type="button" class="sort-btn" data-sort="artist">Artist${sortArrow("artist")}</button></th>
                      <th><button type="button" class="sort-btn" data-sort="year">Year${sortArrow("year")}</button></th>
                      <th><button type="button" class="sort-btn" data-sort="type">Type${sortArrow("type")}</button></th>
                      <th>Genre</th>
                      <th><button type="button" class="sort-btn" data-sort="rating">Rating${sortArrow("rating")}</button></th>
                    </tr>
                  </thead>
                  <tbody>
                    ${sortedReleases
                      .map((r) => {
                        const artist = artistMap.get(r.artist);
                        const primaryId = getPrimaryGenreId(r);
                        const primaryGenre = primaryId ? genreMap.get(primaryId) : null;
                        return `
                          <tr>
                            <td><a class="inline-link" href="#/release/${encodeURIComponent(r.id)}">${escapeHtml(r.title)}</a></td>
                            <td>${
                              artist
                                ? `<a class="inline-link" href="#/artist/${encodeURIComponent(artist.id)}">${escapeHtml(artist.name)}</a>`
                                : escapeHtml(r.artist || "—")
                            }</td>
                            <td>${escapeHtml(r.year || "—")}</td>
                            <td>${escapeHtml(r.type || "—")}</td>
                            <td>${
                              primaryGenre
                                ? `<a class="inline-link" href="#/genre/${encodeURIComponent(primaryGenre.id)}">${escapeHtml(primaryGenre.name)}</a>`
                                : "—"
                            }</td>
                            <td>${escapeHtml(r.rating || "—")}</td>
                          </tr>
                        `;
                      })
                      .join("")}
                  </tbody>
                </table>
              </div>
            `
            : `<p class="empty">No releases indexed yet.</p>`
        }
      </section>
    `;

    const artistsSection = `
      <section class="section">
        <div class="section__label">Artists (${sortedArtists.length})</div>
        ${
          sortedArtists.length
            ? `<div class="row-list">${sortedArtists
                .map((a) => {
                  const count = getReleasesByArtist(a.id).length;
                  return `
                    <a class="row-item" href="#/artist/${encodeURIComponent(a.id)}">
                      <span class="row-item__main">${escapeHtml(a.name)}</span>
                      <span class="row-item__meta">${escapeHtml([a.origin, plural(count, "release", "releases")].filter(Boolean).join(" · "))}</span>
                    </a>
                  `;
                })
                .join("")}</div>`
            : `<p class="empty">No artists indexed yet.</p>`
        }
      </section>
    `;

    let body = "";
    if (tab === "all") body = `${releasesSection}${artistsSection}${genresSection}`;
    if (tab === "genres") body = genresSection;
    if (tab === "releases") body = releasesSection;
    if (tab === "artists") body = artistsSection;

    mainEl.innerHTML = `
      ${renderBreadcrumb([
        { label: "Index", href: "#/index" },
        ...(tab !== "all" ? [{ label: tab }] : [])
      ])}

      <section class="hero hero--simple">
        <div>
          <h1 class="hero__title">Index</h1>
          <p class="hero__summary">Flat directory across every genre, release, and artist in the archive.</p>
        </div>
        <div class="stat-strip">
          <div class="stat-box">
            <span class="stat-box__num">${genres.length}</span>
            <span class="stat-box__label">Genres</span>
          </div>
          <div class="stat-box">
            <span class="stat-box__num">${releases.length}</span>
            <span class="stat-box__label">Releases</span>
          </div>
          <div class="stat-box">
            <span class="stat-box__num">${artists.length}</span>
            <span class="stat-box__label">Artists</span>
          </div>
        </div>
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
        <section class="hero hero--simple">
          <div>
            <h1 class="hero__title">Search</h1>
            <p class="hero__summary">Type a genre, artist, release title, year, review keyword, or track name in the top bar.</p>
          </div>
        </section>
      `;
      return;
    }

    const matchedGenres = genres
      .filter((g) => {
        const haystack = `${g.name} ${g.id} ${formatAka(g.aka)} ${g.origin || ""} ${g.history || ""} ${stringifyField(g.characteristics)}`;
        return normalize(haystack).includes(nq);
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    const matchedArtists = artists
      .filter((a) => normalize(`${a.name} ${a.id} ${a.origin || ""} ${a.bio || ""}`).includes(nq))
      .sort((a, b) => a.name.localeCompare(b.name));

    const matchedReleases = releases
      .filter((r) => {
        const artistName = artistMap.get(r.artist)?.name || r.artist || "";
        const genreNames = (Array.isArray(r.genres) ? r.genres : [])
          .map((gid) => genreMap.get(gid)?.name || "")
          .join(" ");
        const trackText = Array.isArray(r.tracks) ? r.tracks.join(" ") : "";
        const haystack = `${r.title} ${r.id} ${artistName} ${r.year || ""} ${r.type || ""} ${genreNames} ${r.history || ""} ${r.review || ""} ${trackText}`;
        return normalize(haystack).includes(nq);
      })
      .sort((a, b) => (b.year || 0) - (a.year || 0) || a.title.localeCompare(b.title));

    const total = matchedGenres.length + matchedArtists.length + matchedReleases.length;

    mainEl.innerHTML = `
      ${renderBreadcrumb([{ label: "Search" }])}
      <section class="hero hero--simple">
        <div>
          <h1 class="hero__title">${escapeHtml(query)}</h1>
          <div class="hero__meta"><span>${plural(total, "match", "matches")}</span></div>
        </div>
        <div class="stat-strip">
          <div class="stat-box">
            <span class="stat-box__num">${matchedReleases.length}</span>
            <span class="stat-box__label">Releases</span>
          </div>
          <div class="stat-box">
            <span class="stat-box__num">${matchedArtists.length}</span>
            <span class="stat-box__label">Artists</span>
          </div>
          <div class="stat-box">
            <span class="stat-box__num">${matchedGenres.length}</span>
            <span class="stat-box__label">Genres</span>
          </div>
        </div>
      </section>

      ${total === 0 ? `<p class="empty">No matches for "${escapeHtml(query)}".</p>` : ""}

      ${
        matchedReleases.length
          ? `
            <section class="section">
              <div class="section__head">
                <h2 class="section__heading">Releases <span class="section__count">${matchedReleases.length}</span></h2>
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
              <div class="section__label">Artists (${matchedArtists.length})</div>
              <div class="row-list">${matchedArtists
                .map((a) => {
                  const count = getReleasesByArtist(a.id).length;
                  return `
                    <a class="row-item" href="#/artist/${encodeURIComponent(a.id)}">
                      <span class="row-item__main">${escapeHtml(a.name)}</span>
                      <span class="row-item__meta">${escapeHtml([a.origin, plural(count, "release", "releases")].filter(Boolean).join(" · "))}</span>
                    </a>
                  `;
                })
                .join("")}</div>
            </section>
          `
          : ""
      }

      ${
        matchedGenres.length
          ? `
            <section class="section">
              <div class="section__label">Genres (${matchedGenres.length})</div>
              <div class="genre-grid">${matchedGenres.map((g, i) => renderGenreCard(g, i)).join("")}</div>
            </section>
          `
          : ""
      }
    `;
  }

  function renderNotFound(message) {
    setPageTitle("Not found");
    mainEl.innerHTML = `
      ${renderBreadcrumb([{ label: "404" }])}
      <section class="hero hero--simple">
        <div>
          <h1 class="hero__title">Not found</h1>
          <p class="hero__summary">${escapeHtml(message)}</p>
          <div class="hero__actions">
            <a class="btn" href="#/">Return to genres</a>
          </div>
        </div>
      </section>
    `;
  }

  /* ---------- Lightbox ---------- */

  function openLightbox(src, title, desc) {
    lightboxImgEl.setAttribute("data-ready", "false");
    lightboxLoaderEl.setAttribute("data-visible", "true");
    lightboxTitleEl.textContent = title || "";
    lightboxDescEl.textContent = desc || "";
    lightboxEl.setAttribute("data-open", "true");
    lightboxEl.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    lightboxImgEl.onload = () => {
      lightboxLoaderEl.setAttribute("data-visible", "false");
      lightboxImgEl.setAttribute("data-ready", "true");
    };
    lightboxImgEl.onerror = () => {
      lightboxLoaderEl.setAttribute("data-visible", "false");
    };
    lightboxImgEl.src = src;
    lightboxImgEl.alt = title || "";
  }

  function closeLightbox() {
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

  mainEl.addEventListener("click", (e) => {
    const treeBtn = e.target.closest("[data-tree-toggle]");
    if (treeBtn) {
      const node = treeBtn.closest(".tree-node");
      const children = node ? node.querySelector(":scope > .tree-children") : null;
      if (!children) return;
      const expanded = treeBtn.getAttribute("aria-expanded") === "true";
      treeBtn.setAttribute("aria-expanded", String(!expanded));
      treeBtn.textContent = expanded ? "[+]" : "[−]";
      children.hidden = expanded;
      return;
    }

    const toggleGridBtn = e.target.closest("[data-toggle-grid]");
    if (toggleGridBtn) {
      const shelfId = toggleGridBtn.getAttribute("data-toggle-grid");
      const shelf = document.getElementById(shelfId);
      const wrap = shelf?.closest("[data-shelf-wrap]");
      if (!shelf || !wrap) return;
      const isGrid = shelf.classList.toggle("is-grid");
      toggleGridBtn.setAttribute("aria-expanded", String(isGrid));
      toggleGridBtn.textContent = isGrid ? "COMPACT SHELF" : `VIEW ALL (${shelf.children.length})`;
      updateShelfArrows(wrap);
      return;
    }

    const scrollBtn = e.target.closest("[data-scroll-to]");
    if (scrollBtn) {
      const targetId = scrollBtn.getAttribute("data-scroll-to");
      const target = document.getElementById(targetId);
      if (target) {
        if (target.tagName === "DETAILS") target.open = true;
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  });

  searchFormEl.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = searchInputEl.value.trim();
    window.location.hash = q ? `#/search?q=${encodeURIComponent(q)}` : "#/search";
  });

  searchInputEl.addEventListener("input", () => {
    const q = searchInputEl.value;
    const targetHash = q.trim() ? `#/search?q=${encodeURIComponent(q.trim())}` : "#/search";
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
          window.location.hash = "#/";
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
    mainEl.querySelectorAll("[data-shelf-wrap]").forEach(updateShelfArrows);
  });

  window.addEventListener("hashchange", () => route());
  route();
})();
(() => {
  "use strict";

  const DATA = window.SITE_DATA || { site: {}, genres: [], artists: [], releases: [] };
  const SITE_TITLE = DATA.site?.title || "gabrielknowsmusic";
  const RELEASES_PREVIEW = 12;

  const genres = Array.isArray(DATA.genres) ? DATA.genres : [];
  const artists = Array.isArray(DATA.artists) ? DATA.artists : [];
  const releases = Array.isArray(DATA.releases) ? DATA.releases : [];

  const genreMap = new Map(genres.map((g) => [g.id, g]));
  const artistMap = new Map(artists.map((a) => [a.id, a]));
  const releaseMap = new Map(releases.map((r) => [r.id, r]));

  const breadcrumbEl = document.getElementById("breadcrumb");
  const mainEl = document.getElementById("main-content");
  const descEl = document.getElementById("desc-panel");
  const navIndexEl = document.getElementById("nav-index");
  const searchFormEl = document.getElementById("search-form");
  const searchInputEl = document.getElementById("search-input");

  const lightboxEl = document.getElementById("lightbox");
  const lightboxImgEl = document.getElementById("lightbox-img");
  const lightboxLoaderEl = document.getElementById("lightbox-loader");
  const lightboxTitleEl = document.getElementById("lightbox-title");
  const lightboxDescEl = document.getElementById("lightbox-desc");
  const lightboxCloseEl = document.getElementById("lightbox-close");

  const sortState = {
    key: "year",
    dir: "desc"
  };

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

  function plural(count, one, many) {
    return `${count} ${count === 1 ? one : many}`;
  }

  function renderProse(text, emptyMessage) {
    const clean = String(text ?? "").trim();
    if (!clean) {
      return `<p class="desc-empty">${escapeHtml(emptyMessage)}</p>`;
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
        return `<p class="desc-empty">${escapeHtml(emptyMessage)}</p>`;
      }
      return `<ul class="char-list">${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
    }
    return renderProse(value, emptyMessage);
  }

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
      .sort((a, b) => (b.year || 0) - (a.year || 0) || a.title.localeCompare(b.title));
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

  function setBreadcrumb(items) {
    const parts = [{ label: SITE_TITLE, href: "#/" }, ...items];
    breadcrumbEl.innerHTML = parts
      .map((item, idx) => {
        const sep = idx > 0 ? `<span class="crumb-sep">/</span>` : "";
        if (idx === parts.length - 1 || !item.href) {
          return `${sep}<span class="crumb">${escapeHtml(item.label)}</span>`;
        }
        return `${sep}<a class="crumb" href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>`;
      })
      .join("");
    document.title = parts.length === 1
      ? SITE_TITLE
      : `${parts[parts.length - 1].label} — ${SITE_TITLE}`;
  }

  function renderFolderCard(name, meta, href) {
    return `
      <a class="folder-card" href="${escapeHtml(href)}">
        <span class="folder-card__name">${escapeHtml(name)}</span>
        <span class="folder-card__count">${escapeHtml(meta)}</span>
      </a>
    `;
  }

  function renderReleaseCard(release, extra = false) {
    const artist = artistMap.get(release.artist);
    const metaParts = [];
    if (artist) metaParts.push(artist.name);
    if (release.year) metaParts.push(String(release.year));
    if (release.type) metaParts.push(release.type);

    const media = release.cover
      ? `<img src="${escapeHtml(release.cover)}" alt="${escapeHtml(release.title)}" loading="lazy">`
      : `<span class="photo-card__placeholder">${escapeHtml([release.type || "RELEASE", release.year || ""].filter(Boolean).join(" · "))}</span>`;

    const extraAttrs = extra ? " data-release-extra hidden" : "";

    return `
      <a class="photo-card" href="#/release/${encodeURIComponent(release.id)}"${extraAttrs}>
        <div class="photo-card__media">${media}</div>
        <span class="photo-card__label" title="${escapeHtml(release.title)}">${escapeHtml(release.title)}</span>
        <span class="photo-card__sub">${escapeHtml(metaParts.join(" · "))}</span>
      </a>
    `;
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

  function renderHome() {
    setBreadcrumb([]);
    const topGenres = getChildGenres(null);
    const siteNote = String(DATA.site?.note || "").trim();

    const genreCards = topGenres.length
      ? topGenres
          .map((g) => {
            const subCount = getChildGenres(g.id).length;
            const relCount = getReleasesInGenre(g.id).length;
            const meta = [
              subCount ? plural(subCount, "sub", "subs") : "",
              relCount ? plural(relCount, "release", "releases") : ""
            ]
              .filter(Boolean)
              .join(" · ") || "EMPTY";
            return renderFolderCard(g.name, meta, `#/genre/${encodeURIComponent(g.id)}`);
          })
          .join("")
      : `<p class="empty">No genres configured in data.js.</p>`;

    mainEl.innerHTML = `
      <section class="section">
        <h2 class="section__title">GENRES (${topGenres.length})</h2>
        <div class="folder-grid">${genreCards}</div>
      </section>
    `;

    descEl.innerHTML = `
      <h1 class="desc__title">${escapeHtml(SITE_TITLE)}</h1>
      <div class="desc__path">/</div>
      ${siteNote ? `<div class="desc__text">${escapeHtml(siteNote)}</div>` : ""}
      <div class="desc__section">
        <div class="meta-list">
          <div class="meta-row">
            <span class="meta-key">GENRES</span>
            <span class="meta-val">${genres.length} (${topGenres.length} main)</span>
          </div>
          <div class="meta-row">
            <span class="meta-key">RELEASES</span>
            <span class="meta-val">${releases.length}</span>
          </div>
          <div class="meta-row">
            <span class="meta-key">ARTISTS</span>
            <span class="meta-val">${artists.length}</span>
          </div>
        </div>
      </div>
      <div class="desc__section">
        <a class="inline-link" style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;" href="#/index">Open full index</a>
      </div>
    `;
  }

  function renderGenre(id) {
    const genre = genreMap.get(id);
    if (!genre) {
      renderNotFound(`Genre "${id}" not found.`);
      return;
    }

    const ancestors = getGenreAncestors(id);
    setBreadcrumb(
      ancestors.map((g) => ({
        label: g.name,
        href: `#/genre/${encodeURIComponent(g.id)}`
      }))
    );

    const subgenres = getChildGenres(id);
    const totalSubgenres = getDescendantGenreIds(id).size - 1;
    const genreReleases = getReleasesInGenre(id);
    const genreArtists = getArtistsInGenre(id);
    const parentGenre = genre.parent ? genreMap.get(genre.parent) : null;
    const pathString = `/${ancestors.map((g) => g.name).join("/")}`;
    const akaText = Array.isArray(genre.aka)
      ? genre.aka.map((v) => String(v ?? "").trim()).filter(Boolean).join(", ")
      : String(genre.aka ?? "").trim();

    const headerMetaHtml = genre.origin
      ? `<div class="page-meta">${escapeHtml(genre.origin)}</div>`
      : "";

    const hasExtraReleases = genreReleases.length > RELEASES_PREVIEW;
    const releasesHtml = genreReleases.length
      ? `
        <div class="photo-grid">${genreReleases
          .map((r, i) => renderReleaseCard(r, i >= RELEASES_PREVIEW))
          .join("")}</div>
        ${
          hasExtraReleases
            ? `<button type="button" class="expand-btn" data-expand-releases="${genreReleases.length}" aria-expanded="false">SHOW ALL (${genreReleases.length})</button>`
            : ""
        }
      `
      : `<p class="desc-empty">No releases added yet.</p>`;

    const subgenresHtml = subgenres.length
      ? renderSubgenreTree(id, new Set([id]))
      : `<p class="desc-empty">No subgenres listed yet.</p>`;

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
      : `<p class="desc-empty">No artists listed yet.</p>`;

    mainEl.innerHTML = `
      <h1 class="page-title">${escapeHtml(genre.name)}</h1>
      ${headerMetaHtml}

      <section class="section">
        <h2 class="section__title">HISTORY</h2>
        ${renderProse(genre.history, "No genre history written yet.")}
      </section>

      <section class="section">
        <h2 class="section__title">CHARACTERISTICS</h2>
        ${renderCharacteristics(genre.characteristics, "No characteristics written yet.")}
      </section>

      <details class="collapse section" open>
        <summary class="collapse__summary">RELEASES (${genreReleases.length})</summary>
        <div class="collapse__body">${releasesHtml}</div>
      </details>

      <details class="collapse section" open>
        <summary class="collapse__summary">SUBGENRES (${subgenres.length})</summary>
        <div class="collapse__body">${subgenresHtml}</div>
      </details>

      <details class="collapse section"${genreArtists.length ? " open" : ""}>
        <summary class="collapse__summary">ARTISTS (${genreArtists.length})</summary>
        <div class="collapse__body">${artistsHtml}</div>
      </details>
    `;

    const subMetaValue = totalSubgenres > subgenres.length
      ? `${subgenres.length} (${totalSubgenres} total)`
      : String(subgenres.length);

    descEl.innerHTML = `
      <div class="desc__title">${escapeHtml(genre.name)}</div>
      <div class="desc__path">${escapeHtml(pathString)}</div>
      <div class="meta-list">
        ${parentGenre ? `
          <div class="meta-row">
            <span class="meta-key">PARENT</span>
            <span class="meta-val"><a class="inline-link" href="#/genre/${encodeURIComponent(parentGenre.id)}">${escapeHtml(parentGenre.name)}</a></span>
          </div>
        ` : ""}
        <div class="meta-row">
          <span class="meta-key">ORIGIN</span>
          <span class="meta-val">${escapeHtml(genre.origin || "—")}</span>
        </div>
        ${akaText ? `
          <div class="meta-row">
            <span class="meta-key">AKA</span>
            <span class="meta-val">${escapeHtml(akaText)}</span>
          </div>
        ` : ""}
        <div class="meta-row">
          <span class="meta-key">SUBGENRES</span>
          <span class="meta-val">${escapeHtml(subMetaValue)}</span>
        </div>
        <div class="meta-row">
          <span class="meta-key">RELEASES</span>
          <span class="meta-val">${genreReleases.length}</span>
        </div>
        <div class="meta-row">
          <span class="meta-key">ARTISTS</span>
          <span class="meta-val">${genreArtists.length}</span>
        </div>
      </div>
    `;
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

    setBreadcrumb([
      ...ancestors.map((g) => ({
        label: g.name,
        href: `#/genre/${encodeURIComponent(g.id)}`
      })),
      { label: release.title }
    ]);

    const tracks = Array.isArray(release.tracks) ? release.tracks : [];
    const tracksHtml = tracks.length
      ? `
        <section class="section">
          <h2 class="section__title">TRACKLIST (${tracks.length})</h2>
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
        </section>
      `
      : "";

    mainEl.innerHTML = `
      <h1 class="page-title">${escapeHtml(release.title)}</h1>

      <section class="section">
        <h2 class="section__title">HISTORY</h2>
        ${renderProse(release.history, "No history written yet.")}
      </section>

      <section class="section">
        <h2 class="section__title">MY REVIEW</h2>
        ${renderProse(release.review, "No review written yet.")}
      </section>

      ${tracksHtml}
    `;

    const genreLinks = (Array.isArray(release.genres) ? release.genres : [])
      .map((gid) => genreMap.get(gid))
      .filter(Boolean)
      .map((g) => `<a class="inline-link" href="#/genre/${encodeURIComponent(g.id)}">${escapeHtml(g.name)}</a>`)
      .join(", ");

    const coverHtml = release.cover
      ? `
        <div class="desc__cover">
          <button type="button" class="desc__cover-btn" id="open-cover-btn" aria-label="View full cover art">
            <img src="${escapeHtml(release.cover)}" alt="${escapeHtml(release.title)}">
          </button>
        </div>
      `
      : `
        <div class="desc__cover">
          <div class="desc__cover-placeholder">${escapeHtml([release.type || "RELEASE", release.year || ""].filter(Boolean).join(" · "))}</div>
        </div>
      `;

    const pathLabel = `/releases/${release.id}`;

    descEl.innerHTML = `
      ${coverHtml}
      <div class="desc__title">${escapeHtml(release.title)}</div>
      <div class="desc__path">${escapeHtml(pathLabel)}</div>
      <div class="meta-list">
        <div class="meta-row">
          <span class="meta-key">ARTIST</span>
          <span class="meta-val">${
            artist
              ? `<a class="inline-link" href="#/artist/${encodeURIComponent(artist.id)}">${escapeHtml(artist.name)}</a>`
              : escapeHtml(release.artist || "—")
          }</span>
        </div>
        <div class="meta-row">
          <span class="meta-key">TYPE</span>
          <span class="meta-val">${escapeHtml(release.type || "—")}</span>
        </div>
        <div class="meta-row">
          <span class="meta-key">YEAR</span>
          <span class="meta-val">${escapeHtml(release.year || "—")}</span>
        </div>
        <div class="meta-row">
          <span class="meta-key">GENRES</span>
          <span class="meta-val">${genreLinks || "—"}</span>
        </div>
        <div class="meta-row">
          <span class="meta-key">RATING</span>
          <span class="meta-val">${escapeHtml(release.rating || "UNRATED")}</span>
        </div>
      </div>
    `;

    const openCoverBtn = document.getElementById("open-cover-btn");
    if (openCoverBtn) {
      openCoverBtn.addEventListener("click", () => {
        openLightbox(
          release.cover,
          release.title,
          [artist ? artist.name : "", release.year || "", release.type || ""].filter(Boolean).join(" · ")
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

    setBreadcrumb([
      { label: "ARTISTS", href: "#/index/artists" },
      { label: artist.name }
    ]);

    const artistReleases = getReleasesByArtist(artist.id);
    const artistGenres = getArtistGenres(artist);

    const releasesHtml = artistReleases.length
      ? `<div class="photo-grid">${artistReleases.map((r) => renderReleaseCard(r)).join("")}</div>`
      : `<p class="desc-empty">No releases added yet.</p>`;

    const genresHtml = artistGenres.length
      ? `<div class="folder-grid">${artistGenres
          .map((g) => renderFolderCard(g.name, `${getReleasesInGenre(g.id).length} total`, `#/genre/${encodeURIComponent(g.id)}`))
          .join("")}</div>`
      : `<p class="desc-empty">No genres linked yet.</p>`;

    mainEl.innerHTML = `
      <h1 class="page-title">${escapeHtml(artist.name)}</h1>

      <section class="section">
        <h2 class="section__title">BIO</h2>
        ${renderProse(artist.bio, "Artist page backbone — bio and layout pending.")}
      </section>

      <section class="section">
        <h2 class="section__title">RELEASES (${artistReleases.length})</h2>
        ${releasesHtml}
      </section>

      <section class="section">
        <h2 class="section__title">GENRES (${artistGenres.length})</h2>
        ${genresHtml}
      </section>
    `;

    descEl.innerHTML = `
      <div class="desc__title">${escapeHtml(artist.name)}</div>
      <div class="desc__path">/artists/${escapeHtml(artist.id)}</div>
      <div class="meta-list">
        <div class="meta-row">
          <span class="meta-key">ORIGIN</span>
          <span class="meta-val">${escapeHtml(artist.origin || "—")}</span>
        </div>
        <div class="meta-row">
          <span class="meta-key">ACTIVE</span>
          <span class="meta-val">${escapeHtml(artist.active || "—")}</span>
        </div>
        <div class="meta-row">
          <span class="meta-key">RELEASES</span>
          <span class="meta-val">${artistReleases.length}</span>
        </div>
      </div>
      <div class="desc__section">
        <p class="desc-empty">Backbone view — artist layout to be expanded later.</p>
      </div>
    `;
  }

  function renderIndex(tabParam) {
    const validTabs = ["all", "genres", "releases", "artists"];
    const tab = validTabs.includes(tabParam) ? tabParam : "all";

    setBreadcrumb([
      { label: "INDEX", href: "#/index" },
      ...(tab !== "all" ? [{ label: tab.toUpperCase() }] : [])
    ]);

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
          const an = artistMap.get(a.artist)?.name || "";
          const bn = artistMap.get(b.artist)?.name || "";
          return an.localeCompare(bn) * dir;
        }
        case "type":
          return String(a.type || "").localeCompare(String(b.type || "")) * dir;
        case "rating":
          return String(a.rating || "").localeCompare(String(b.rating || "")) * dir;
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
        <h2 class="section__title">GENRES (${sortedGenres.length})</h2>
        ${
          sortedGenres.length
            ? `<div class="row-list">
                ${sortedGenres
                  .map((g) => {
                    const parent = g.parent ? genreMap.get(g.parent)?.name : "MAIN";
                    const relCount = getReleasesInGenre(g.id).length;
                    return `
                      <a class="row-item" href="#/genre/${encodeURIComponent(g.id)}">
                        <span class="row-item__main">${escapeHtml(g.name)}</span>
                        <span class="row-item__meta">${escapeHtml([parent, plural(relCount, "release", "releases")].filter(Boolean).join(" · "))}</span>
                      </a>
                    `;
                  })
                  .join("")}
              </div>`
            : `<p class="empty">No genres indexed yet.</p>`
        }
      </section>
    `;

    const releasesSection = `
      <section class="section">
        <h2 class="section__title">RELEASES (${sortedReleases.length})</h2>
        ${
          sortedReleases.length
            ? `
              <div class="index-table-wrap">
                <table class="index-table">
                  <thead>
                    <tr>
                      <th><button type="button" class="sort-btn" data-sort="title">TITLE${sortArrow("title")}</button></th>
                      <th><button type="button" class="sort-btn" data-sort="artist">ARTIST${sortArrow("artist")}</button></th>
                      <th><button type="button" class="sort-btn" data-sort="year">YEAR${sortArrow("year")}</button></th>
                      <th><button type="button" class="sort-btn" data-sort="type">TYPE${sortArrow("type")}</button></th>
                      <th>GENRE</th>
                      <th><button type="button" class="sort-btn" data-sort="rating">RATING${sortArrow("rating")}</button></th>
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
                                : "—"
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
        <h2 class="section__title">ARTISTS (${sortedArtists.length})</h2>
        ${
          sortedArtists.length
            ? `
              <div class="row-list">
                ${sortedArtists
                  .map((a) => {
                    const count = getReleasesByArtist(a.id).length;
                    return `
                      <a class="row-item" href="#/artist/${encodeURIComponent(a.id)}">
                        <span class="row-item__main">${escapeHtml(a.name)}</span>
                        <span class="row-item__meta">${escapeHtml([a.origin, plural(count, "release", "releases")].filter(Boolean).join(" · "))}</span>
                      </a>
                    `;
                  })
                  .join("")}
              </div>
            `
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
      <h1 class="page-title">INDEX</h1>
      <div class="tabs">${tabsHtml}</div>
      ${body}
    `;

    descEl.innerHTML = `
      <div class="desc__title">INDEX</div>
      <div class="desc__path">/index${tab === "all" ? "" : `/${tab}`}</div>
      <div class="desc__text">Flat directory across every genre, release, and artist in the archive.</div>
      <div class="desc__section">
        <div class="meta-list">
          <div class="meta-row"><span class="meta-key">GENRES</span><span class="meta-val">${genres.length}</span></div>
          <div class="meta-row"><span class="meta-key">RELEASES</span><span class="meta-val">${releases.length}</span></div>
          <div class="meta-row"><span class="meta-key">ARTISTS</span><span class="meta-val">${artists.length}</span></div>
        </div>
      </div>
    `;

    mainEl.querySelectorAll(".sort-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-sort");
        if (sortState.key === key) {
          sortState.dir = sortState.dir === "asc" ? "desc" : "asc";
        } else {
          sortState.key = key;
          sortState.dir = key === "year" ? "desc" : "asc";
        }
        renderIndex(tab);
      });
    });
  }

  function renderSearch(rawQuery) {
    const query = rawQuery.trim();
    const nq = normalize(query);

    setBreadcrumb([{ label: "SEARCH" }]);

    if (!nq) {
      mainEl.innerHTML = `
        <h1 class="page-title">SEARCH</h1>
        <p class="empty">Type a genre, artist, release title, or year in the top bar.</p>
      `;
      descEl.innerHTML = `
        <div class="desc__title">SEARCH</div>
        <div class="desc__path">/search</div>
        <div class="desc__text">Matches genre names, histories, characteristics, artists, release titles, years, reviews, and tracklists. Diacritics are ignored.</div>
      `;
      return;
    }

    const matchedGenres = genres
      .filter((g) => {
        const haystack = `${g.name} ${g.id} ${stringifyField(g.aka)} ${g.origin || ""} ${g.history || ""} ${stringifyField(g.characteristics)}`;
        return normalize(haystack).includes(nq);
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    const matchedArtists = artists
      .filter((a) => normalize(`${a.name} ${a.id} ${a.origin || ""} ${a.bio || ""}`).includes(nq))
      .sort((a, b) => a.name.localeCompare(b.name));

    const matchedReleases = releases
      .filter((r) => {
        const artistName = artistMap.get(r.artist)?.name || "";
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
      <h1 class="page-title">SEARCH: ${escapeHtml(query)}</h1>

      ${total === 0 ? `<p class="empty">No matches for "${escapeHtml(query)}".</p>` : ""}

      ${
        matchedReleases.length
          ? `
            <section class="section">
              <h2 class="section__title">RELEASES (${matchedReleases.length})</h2>
              <div class="photo-grid">${matchedReleases.map((r) => renderReleaseCard(r)).join("")}</div>
            </section>
          `
          : ""
      }

      ${
        matchedArtists.length
          ? `
            <section class="section">
              <h2 class="section__title">ARTISTS (${matchedArtists.length})</h2>
              <div class="row-list">
                ${matchedArtists
                  .map((a) => {
                    const count = getReleasesByArtist(a.id).length;
                    return `
                      <a class="row-item" href="#/artist/${encodeURIComponent(a.id)}">
                        <span class="row-item__main">${escapeHtml(a.name)}</span>
                        <span class="row-item__meta">${escapeHtml([a.origin, plural(count, "release", "releases")].filter(Boolean).join(" · "))}</span>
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
              <h2 class="section__title">GENRES (${matchedGenres.length})</h2>
              <div class="folder-grid">
                ${matchedGenres
                  .map((g) => {
                    const parent = g.parent ? genreMap.get(g.parent)?.name : "MAIN";
                    return renderFolderCard(g.name, parent || "MAIN", `#/genre/${encodeURIComponent(g.id)}`);
                  })
                  .join("")}
              </div>
            </section>
          `
          : ""
      }
    `;

    descEl.innerHTML = `
      <div class="desc__title">RESULTS</div>
      <div class="desc__path">/search?q=${escapeHtml(query)}</div>
      <div class="meta-list">
        <div class="meta-row"><span class="meta-key">TOTAL</span><span class="meta-val">${total}</span></div>
        <div class="meta-row"><span class="meta-key">RELEASES</span><span class="meta-val">${matchedReleases.length}</span></div>
        <div class="meta-row"><span class="meta-key">ARTISTS</span><span class="meta-val">${matchedArtists.length}</span></div>
        <div class="meta-row"><span class="meta-key">GENRES</span><span class="meta-val">${matchedGenres.length}</span></div>
      </div>
    `;
  }

  function renderNotFound(message) {
    setBreadcrumb([{ label: "404" }]);
    mainEl.innerHTML = `
      <h1 class="page-title">NOT FOUND</h1>
      <p class="empty">${escapeHtml(message)}</p>
      <p><a class="inline-link" style="font-size:0.76rem;text-transform:uppercase;letter-spacing:0.06em;" href="#/">Return to genres</a></p>
    `;
    descEl.innerHTML = `
      <div class="desc__title">404</div>
      <div class="desc__path">/not-found</div>
      <div class="desc-empty">Missing entry or invalid route.</div>
    `;
  }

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

    const expandBtn = e.target.closest("[data-expand-releases]");
    if (expandBtn) {
      const total = expandBtn.getAttribute("data-expand-releases");
      const expanded = expandBtn.getAttribute("aria-expanded") === "true";
      const section = expandBtn.closest(".collapse__body") || expandBtn.parentElement;
      if (!section) return;
      section.querySelectorAll("[data-release-extra]").forEach((card) => {
        card.hidden = expanded;
      });
      expandBtn.setAttribute("aria-expanded", String(!expanded));
      expandBtn.textContent = expanded ? `SHOW ALL (${total})` : "SHOW LESS";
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

  window.addEventListener("hashchange", () => route());
  route();
})();
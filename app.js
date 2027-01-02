:root {
  --bg: #FFFFFF;
  --surface: #F6F6F6;
  --surface-2: #EFEFEF;
  --ink: #111111;
  --ink-2: #383838;
  --ink-3: #636363;
  --line: #111111;
  --line-soft: #DCDCDC;
  --accent: #1A46C7;
  --accent-ink: #FFFFFF;
  --font-serif: "IBM Plex Serif", Georgia, serif;
  --font-sans: "IBM Plex Sans", "Helvetica Neue", Arial, sans-serif;
  --font-mono: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  --max-w: 1180px;
  --pad-x: 24px;
}

html[data-theme="dark"] {
  --bg: #0E0E0E;
  --surface: #161616;
  --surface-2: #1F1F1F;
  --ink: #EBEBEB;
  --ink-2: #C2C2C2;
  --ink-3: #8F8F8F;
  --line: #DCDCDC;
  --line-soft: #2C2C2C;
  --accent: #6E95FF;
  --accent-ink: #0E0E0E;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

html,
body {
  max-width: 100%;
  overflow-x: clip;
}

html {
  background: var(--bg);
  color: var(--ink);
  -webkit-font-smoothing: antialiased;
}

body {
  margin: 0;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--bg);
  color: var(--ink);
  font-family: var(--font-sans);
  font-size: 14px;
  line-height: 1.55;
}

a {
  color: inherit;
  text-decoration: none;
}

button,
input {
  font: inherit;
  color: inherit;
}

button {
  background: none;
  border: 0;
  cursor: pointer;
}

img {
  display: block;
  max-width: 100%;
}

:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.container {
  width: 100%;
  max-width: var(--max-w);
  margin: 0 auto;
  padding-inline: var(--pad-x);
}

.main {
  flex: 1;
  min-width: 0;
  padding-top: 28px;
  padding-bottom: 64px;
}

.site-header {
  position: sticky;
  top: 0;
  z-index: 40;
  background: var(--bg);
  border-bottom: 1px solid var(--line);
}

.header-inner {
  width: 100%;
  max-width: var(--max-w);
  margin: 0 auto;
  padding-inline: var(--pad-x);
  display: flex;
  align-items: center;
  gap: 24px;
  min-height: 52px;
}

.brand {
  font-family: var(--font-serif);
  font-size: 1.1rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  white-space: nowrap;
  flex-shrink: 0;
}

.brand:hover {
  color: var(--accent);
}

.site-nav {
  display: flex;
  align-items: center;
  gap: 18px;
}

.nav__link {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-height: 52px;
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--ink-3);
  white-space: nowrap;
}

.nav__link:hover {
  color: var(--ink);
}

.nav__link.is-active {
  color: var(--ink);
  font-weight: 600;
}

.nav__link.is-active::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  background: var(--accent);
}

.header-tools {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.search {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 9px;
  border: 1px solid var(--line-soft);
  background: var(--surface);
  width: 220px;
  min-width: 0;
}

.search:focus-within {
  border-color: var(--line);
  background: var(--bg);
}

.search__icon {
  width: 13px;
  height: 13px;
  flex-shrink: 0;
  fill: none;
  stroke: var(--ink-3);
  stroke-width: 1.6;
}

.search__input {
  width: 100%;
  min-width: 0;
  border: 0;
  background: transparent;
  padding: 0;
  font-size: 0.82rem;
  outline: none;
}

.search__input::placeholder {
  color: var(--ink-3);
}

.search__kbd {
  flex-shrink: 0;
  padding: 0 4px;
  border: 1px solid var(--line-soft);
  font-family: var(--font-mono);
  font-size: 0.65rem;
  color: var(--ink-3);
}

.theme-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 32px;
  padding: 0 10px;
  border: 1px solid var(--line-soft);
  font-size: 0.78rem;
  font-weight: 500;
  color: var(--ink-2);
  white-space: nowrap;
  flex-shrink: 0;
}

.theme-toggle:hover {
  border-color: var(--line);
  color: var(--ink);
}

.theme-toggle__icon {
  display: inline-flex;
  width: 14px;
  height: 14px;
}

.theme-toggle__icon svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
}

.breadcrumb {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-bottom: 16px;
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: var(--ink-3);
}

.breadcrumb a {
  color: var(--accent);
}

.breadcrumb a:hover {
  text-decoration: underline;
}

.breadcrumb__current {
  color: var(--ink-2);
  overflow-wrap: anywhere;
}

.page-head {
  padding-bottom: 20px;
  margin-bottom: 28px;
  border-bottom: 1px solid var(--line-soft);
}

.page-head__title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: clamp(1.65rem, 3.2vw, 2.35rem);
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.025em;
  overflow-wrap: anywhere;
}

.page-head__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin-top: 8px;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.page-head__desc {
  margin: 12px 0 0;
  max-width: 68ch;
  font-size: 0.94rem;
  line-height: 1.6;
  color: var(--ink-2);
}

.page-head__actions {
  margin-top: 12px;
}

.section {
  min-width: 0;
  margin-bottom: 40px;
}

.section__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 8px;
  margin-bottom: 16px;
  border-bottom: 1px solid var(--line);
}

.section__title {
  margin: 0;
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  font-family: var(--font-sans);
  font-size: 0.98rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.section__count {
  font-family: var(--font-mono);
  font-size: 0.76rem;
  font-weight: 400;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.section__controls {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 30px;
  padding: 0 11px;
  border: 1px solid var(--line-soft);
  background: var(--bg);
  color: var(--ink);
  font-size: 0.78rem;
  font-weight: 500;
  white-space: nowrap;
}

.btn:hover:not(:disabled) {
  border-color: var(--line);
  background: var(--surface);
}

.btn--primary {
  border-color: var(--accent);
  color: var(--accent);
}

.btn--primary:hover:not(:disabled) {
  background: var(--accent);
  color: var(--accent-ink);
  border-color: var(--accent);
}

.btn--icon {
  width: 30px;
  padding: 0;
  font-size: 1rem;
  line-height: 1;
}

.btn:disabled {
  opacity: 0.35;
  cursor: default;
}

.btn[hidden] {
  display: none;
}

.text-link {
  padding: 0;
  color: var(--accent);
  font-size: 0.84rem;
  font-weight: 500;
}

.text-link:hover {
  text-decoration: underline;
}

.inline-link {
  color: var(--accent);
}

.inline-link:hover {
  text-decoration: underline;
}

.dir-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.dir-grid:has(.dir-card:only-child) {
  grid-template-columns: minmax(0, 1fr);
}

.dir-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 16px;
  border: 1px solid var(--line-soft);
  background: var(--bg);
}

.dir-card:hover {
  border-color: var(--ink-3);
}

.dir-card__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 12px;
  min-width: 0;
}

.dir-card__name {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 1.2rem;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.015em;
  overflow-wrap: anywhere;
}

.dir-card__name a:hover {
  color: var(--accent);
  text-decoration: underline;
}

.dir-card__stat,
.dir-card__meta,
.dir-card__aka {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.dir-card__desc {
  margin: 0;
  font-size: 0.86rem;
  line-height: 1.5;
  color: var(--ink-2);
}

.dir-card__subs {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
  padding-top: 2px;
  font-size: 0.8rem;
}

.dir-card__sublink {
  color: var(--accent);
}

.dir-card__sublink:hover {
  text-decoration: underline;
}

.dir-card__sublink--more {
  color: var(--ink-3);
  font-family: var(--font-mono);
  font-size: 0.74rem;
}

.dir-card__covers {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  margin-top: auto;
  padding-top: 8px;
}

.dir-card__covers a {
  display: block;
  border: 1px solid var(--line-soft);
  background: var(--surface);
  overflow: hidden;
}

.dir-card__covers a:hover {
  border-color: var(--line);
}

.dir-card__covers img {
  width: 100%;
  aspect-ratio: 1 / 1;
  object-fit: cover;
}

.shelf {
  display: flex;
  gap: 14px;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  padding-bottom: 10px;
  scroll-snap-type: x proximity;
  scrollbar-width: thin;
  scrollbar-color: var(--line-soft) transparent;
}

.shelf.is-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
  gap: 22px 14px;
  overflow-x: visible;
  padding-bottom: 0;
}

.release-card {
  flex: 0 0 176px;
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
  scroll-snap-align: start;
}

.shelf.is-grid .release-card {
  flex: none;
}

.release-card__media {
  aspect-ratio: 1 / 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--surface);
  border: 1px solid var(--line-soft);
  overflow: hidden;
}

.release-card:hover .release-card__media {
  border-color: var(--line);
}

.release-card__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-fallback {
  padding: 12px;
  text-align: center;
  font-family: var(--font-mono);
  font-size: 0.68rem;
  color: var(--ink-3);
}

.release-card__info {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  min-width: 0;
}

.release-card__rank {
  flex-shrink: 0;
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 500;
  color: var(--ink-3);
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}

.release-card__text {
  min-width: 0;
}

.release-card__title {
  font-size: 0.88rem;
  font-weight: 600;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.release-card:hover .release-card__title {
  color: var(--accent);
  text-decoration: underline;
}

.release-card__sub {
  margin-top: 2px;
  font-size: 0.76rem;
  color: var(--ink-3);
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.release-hero {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  gap: 28px;
  padding-bottom: 28px;
  margin-bottom: 32px;
  border-bottom: 1px solid var(--line-soft);
  align-items: start;
}

.release-hero__media-col {
  min-width: 0;
}

.release-hero__meta-col {
  min-width: 0;
}

.release-hero__cover-btn {
  display: block;
  width: 100%;
  padding: 0;
  border: 1px solid var(--line-soft);
  background: var(--surface);
}

.release-hero__cover-btn:hover {
  border-color: var(--line);
}

.release-hero__cover-btn img {
  width: 100%;
  aspect-ratio: 1 / 1;
  object-fit: cover;
}

.release-hero__placeholder {
  aspect-ratio: 1 / 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  border: 1px solid var(--line-soft);
  background: var(--surface);
  font-family: var(--font-mono);
  font-size: 0.74rem;
  color: var(--ink-3);
  text-align: center;
}

.release-hero__artist {
  margin-top: 6px;
  font-size: 1.05rem;
  font-weight: 500;
  overflow-wrap: anywhere;
}

.release-facts {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  margin: 20px 0 0;
  border-top: 1px solid var(--line-soft);
}

.release-facts dt,
.release-facts dd {
  margin: 0;
  padding: 7px 0;
  border-bottom: 1px solid var(--line-soft);
  font-size: 0.86rem;
}

.release-facts dt {
  padding-right: 20px;
  font-family: var(--font-mono);
  font-size: 0.74rem;
  color: var(--ink-3);
}

.release-facts dd {
  min-width: 0;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}

.rating-badge {
  display: inline-block;
  padding: 1px 6px;
  border: 1px solid var(--line);
  font-family: var(--font-mono);
  font-size: 0.8rem;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.editorial-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 280px;
  gap: 32px;
  align-items: start;
}

.editorial-grid--single {
  grid-template-columns: minmax(0, 1fr);
}

.editorial-main,
.editorial-rail {
  min-width: 0;
}

.editorial-grid--single .editorial-main {
  max-width: 72ch;
}

.editorial-rail {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.panel {
  border: 1px solid var(--line-soft);
  background: var(--surface);
  padding: 14px;
}

.panel__title {
  padding-bottom: 7px;
  margin-bottom: 8px;
  border-bottom: 1px solid var(--line-soft);
  font-size: 0.78rem;
  font-weight: 700;
}

.meta-list {
  display: flex;
  flex-direction: column;
}

.meta-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 5px 0;
  border-bottom: 1px solid var(--line-soft);
  font-size: 0.83rem;
}

.meta-row:last-child {
  border-bottom: 0;
}

.meta-key {
  flex-shrink: 0;
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: var(--ink-3);
}

.meta-val {
  min-width: 0;
  text-align: right;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}

.toc-list {
  display: flex;
  flex-direction: column;
}

.toc-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  padding: 5px 0;
  text-align: left;
  font-size: 0.84rem;
  color: var(--accent);
}

.toc-btn:hover {
  text-decoration: underline;
}

.toc-btn__count {
  font-family: var(--font-mono);
  font-size: 0.74rem;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.prose {
  max-width: 68ch;
  color: var(--ink-2);
  font-size: 0.94rem;
  line-height: 1.65;
}

.prose p {
  margin: 0 0 14px;
}

.prose p:last-child {
  margin-bottom: 0;
}

.bullet-list {
  margin: 0;
  padding-left: 18px;
  max-width: 66ch;
  color: var(--ink-2);
  font-size: 0.92rem;
  line-height: 1.6;
}

.bullet-list li {
  margin-bottom: 6px;
}

.tree-list {
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--line-soft);
}

.tree-children .tree-list {
  border-top: 0;
  margin-left: 18px;
  border-left: 1px solid var(--line-soft);
}

.tree-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  padding: 8px 6px;
  border-bottom: 1px solid var(--line-soft);
}

.tree-row:hover {
  background: var(--surface);
}

.tree-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  border: 1px solid var(--line-soft);
  color: var(--ink-2);
}

.tree-toggle svg {
  width: 11px;
  height: 11px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  transition: transform 0.14s ease;
}

.tree-toggle[aria-expanded="true"] svg {
  transform: rotate(90deg);
}

.tree-spacer {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  flex-shrink: 0;
  color: var(--ink-3);
}

.tree-link {
  font-weight: 600;
  color: var(--accent);
  overflow-wrap: anywhere;
}

.tree-link:hover {
  text-decoration: underline;
}

.tree-meta {
  margin-left: auto;
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.row-list {
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--line-soft);
}

.row-list--panel {
  border-top: 0;
}

.row-item {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 2px 16px;
  padding: 8px 4px;
  border-bottom: 1px solid var(--line-soft);
}

a.row-item:hover {
  background: var(--surface);
}

.row-item__main {
  min-width: 0;
  font-size: 0.88rem;
  overflow-wrap: break-word;
}

a.row-item .row-item__main {
  color: var(--accent);
  font-weight: 500;
}

a.row-item:hover .row-item__main {
  text-decoration: underline;
}

.row-item__meta {
  min-width: 0;
  max-width: 100%;
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
  overflow-wrap: break-word;
}

.row-list--panel .row-item {
  flex-wrap: nowrap;
  gap: 12px;
}

.row-list--panel .row-item__meta {
  flex-shrink: 0;
}

.track-num {
  display: inline-block;
  width: 24px;
  font-family: var(--font-mono);
  font-size: 0.74rem;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.tabs {
  display: flex;
  flex-wrap: nowrap;
  gap: 0;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
  margin-bottom: 28px;
  border-bottom: 1px solid var(--line-soft);
}

.tabs::-webkit-scrollbar {
  display: none;
}

.tab {
  position: relative;
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  padding: 9px 16px;
  font-size: 0.84rem;
  font-weight: 500;
  color: var(--ink-3);
  white-space: nowrap;
  flex-shrink: 0;
}

.tab:hover {
  color: var(--ink);
}

.tab.is-active {
  color: var(--ink);
  font-weight: 600;
}

.tab.is-active::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  background: var(--accent);
}

.tab__count {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 400;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.index-table-wrap {
  width: 100%;
  max-width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  border: 1px solid var(--line-soft);
}

.index-table {
  width: 100%;
  min-width: 660px;
  border-collapse: collapse;
  text-align: left;
}

.index-table th {
  padding: 9px 12px;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
  border-right: 1px solid var(--line-soft);
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 500;
  color: var(--ink-2);
  white-space: nowrap;
}

.index-table th:last-child,
.index-table td:last-child {
  border-right: 0;
}

.index-table td {
  padding: 9px 12px;
  border-bottom: 1px solid var(--line-soft);
  border-right: 1px solid var(--line-soft);
  font-size: 0.85rem;
  vertical-align: top;
  font-variant-numeric: tabular-nums;
}

.index-table tbody tr:last-child td {
  border-bottom: 0;
}

.index-table tbody tr:hover td {
  background: var(--surface);
}

.sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0;
  font: inherit;
  color: inherit;
}

.sort-btn:hover {
  color: var(--accent);
}

.status-text {
  padding: 16px 0;
  font-size: 0.88rem;
  color: var(--ink-3);
}

.site-footer {
  margin-top: auto;
  border-top: 1px solid var(--line-soft);
  background: var(--bg);
}

.footer-inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 20px;
  padding-top: 18px;
  padding-bottom: 22px;
}

.footer__brand {
  font-family: var(--font-serif);
  font-size: 0.96rem;
  font-weight: 700;
}

.footer-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}

.footer__link {
  padding: 0;
  font-size: 0.8rem;
  color: var(--ink-3);
}

.footer__link:hover {
  color: var(--accent);
  text-decoration: underline;
}

.lightbox {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: none;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(14, 14, 14, 0.94);
  color: #EBEBEB;
}

.lightbox[data-open="true"] {
  display: flex;
}

.lightbox__close {
  position: fixed;
  top: 14px;
  right: 14px;
  width: 42px;
  height: 42px;
  border: 1px solid rgba(235, 235, 235, 0.35);
  background: rgba(14, 14, 14, 0.7);
  color: #EBEBEB;
  font-size: 1.4rem;
  line-height: 1;
}

.lightbox__close:hover {
  border-color: #EBEBEB;
}

.lightbox__body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  max-width: 100%;
  max-height: 100%;
}

.lightbox__frame {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(235, 235, 235, 0.25);
  background: #161616;
  min-width: 160px;
  min-height: 160px;
}

.lightbox__img {
  max-width: min(92vw, 720px);
  max-height: 70dvh;
  object-fit: contain;
  display: none;
}

.lightbox__img[data-ready="true"] {
  display: block;
}

.lightbox__status {
  padding: 20px;
  font-family: var(--font-mono);
  font-size: 0.78rem;
  color: #A0A0A0;
}

.lightbox__caption {
  text-align: center;
}

.lightbox__title {
  font-family: var(--font-serif);
  font-size: 1.15rem;
  font-weight: 600;
}

.lightbox__desc {
  margin-top: 2px;
  font-family: var(--font-mono);
  font-size: 0.74rem;
  color: #A0A0A0;
}

@media (max-width: 900px) {
  .editorial-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 28px;
  }

  .release-hero {
    grid-template-columns: 210px minmax(0, 1fr);
    gap: 20px;
  }
}

@media (max-width: 768px) {
  :root {
    --pad-x: 16px;
  }

  .site-header {
    position: static;
  }

  .header-inner {
    flex-wrap: wrap;
    gap: 0;
    padding-inline: 0;
    min-height: 0;
  }

  .brand {
    order: 1;
    flex: 1 1 auto;
    min-width: 0;
    padding: 12px 16px;
    font-size: 1rem;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .header-tools {
    display: contents;
  }

  .theme-toggle {
    order: 2;
    min-height: 44px;
    padding: 0 16px;
    border: 0;
    border-left: 1px solid var(--line-soft);
  }

  .theme-toggle__label {
    display: none;
  }

  .site-nav {
    order: 3;
    width: 100%;
    gap: 0;
    border-top: 1px solid var(--line-soft);
  }

  .nav__link {
    flex: 1 1 0;
    min-height: 40px;
    justify-content: center;
    padding: 0 8px;
    border-right: 1px solid var(--line-soft);
  }

  .nav__link:last-child {
    border-right: 0;
  }

  .search {
    order: 4;
    width: 100%;
    border: 0;
    border-top: 1px solid var(--line-soft);
    padding: 10px 16px;
  }

  .search:focus-within {
    border-color: var(--line-soft);
  }

  .search__input {
    font-size: 16px;
  }

  .search__kbd {
    display: none;
  }

  .main {
    padding-top: 20px;
    padding-bottom: 48px;
  }

  .dir-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .release-hero {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
  }

  .release-hero__media-col {
    max-width: 280px;
    width: 100%;
  }

  .release-card {
    flex: 0 0 152px;
  }

  .shelf.is-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px 12px;
  }

  .tree-meta {
    margin-left: 28px;
    width: 100%;
  }

  .row-list:not(.row-list--panel) .row-item {
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
  }

  .tab {
    padding: 9px 12px;
  }
}

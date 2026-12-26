/**
 * Component renderers and the full component/section stylesheet.
 *
 * Rules enforced here:
 * - Burgundy (`var(--colors-accent)`) is the sole accent.
 * - No border or divider lines anywhere except the secondary button
 *   outline, the account pill outline, and focus outlines; sections are
 *   separated by flat low-saturation background bands only.
 * - One radius/shadow vocabulary, one section-padding token.
 * - Headings, card titles and brand text are sans (static homepage).
 *   Serif is reserved for article-body and popover contexts only.
 * - No colour literals in this file: only `var(--...)` references.
 */

import { rootCss } from "./tokens";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function escapeAttr(value: string): string {
  return escapeHtml(value);
}

export interface NavItem {
  label: string;
  href: string;
}

/** All seven destinations, absolute URLs. */
export const NAV_ITEMS: readonly NavItem[] = [
  { label: "Maps", href: "https://essexfr.org/maps" },
  { label: "Wills", href: "https://essexfr.org/wills" },
  { label: "Learning", href: "https://essexfr.org/learning/" },
  { label: "Mysteries", href: "https://essexfr.org/mysteries/" },
  { label: "Blog", href: "https://essexfr.org/blog" },
  { label: "Search", href: "https://essexfr.org/search" },
  { label: "Account", href: "https://essexfr.org/account" },
];

const SITE_NAME = "Essex Family Research";
const HOME_URL = "https://essexfr.org/";
const LOGO_SRC = "/logo-wood.svg";

/** Destinations shown in the desktop nav (Search/Account get their own slots). */
function navBarItems(): readonly NavItem[] {
  return NAV_ITEMS.filter((item) => item.label !== "Search" && item.label !== "Account");
}

function currentAttr(current: string | undefined, label: string): string {
  return current === label ? ' aria-current="page"' : "";
}

function linkList(items: readonly NavItem[], className: string, current?: string): string {
  const links = items
    .map(
      (item) =>
        `<li><a href="${escapeAttr(item.href)}"${currentAttr(current, item.label)}>${escapeHtml(
          item.label,
        )}</a></li>`,
    )
    .join("");
  return `<ul class="${escapeAttr(className)}">${links}</ul>`;
}

export interface MenubarOptions {
  /** Nav label to mark with aria-current (e.g. "Blog"). */
  current?: string;
}

/**
 * Site menubar: brand + centred nav + Search icon link + Account pill.
 * Below 768px the nav/Search/Account give way to a burger button
 * controlling the opaque `#mobile-menu` panel (all seven destinations).
 */
export function renderMenubar(options: MenubarOptions = {}): string {
  const current = options.current;
  const mobileRows = linkList(NAV_ITEMS, "mobile-menu-list", current);

  return `<header class="menubar">
  <div class="menubar-inner">
    <a class="menubar-brand" href="${escapeAttr(HOME_URL)}">
      <img class="menubar-logo" src="${escapeAttr(LOGO_SRC)}" width="34" height="34" alt="">
      <span class="menubar-brand-text">${escapeHtml(SITE_NAME)}</span>
    </a>
    <nav class="menubar-nav" aria-label="Primary">
      ${linkList(navBarItems(), "menubar-nav-list", current)}
    </nav>
    <div class="menubar-actions">
      <a class="menubar-search" href="${escapeAttr(
        "https://essexfr.org/search",
      )}" aria-label="Search">
        <svg class="menubar-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"></circle><line x1="16.5" y1="16.5" x2="21" y2="21"></line></svg>
      </a>
      <a class="menubar-account" href="${escapeAttr("https://essexfr.org/account")}">Account</a>
      <button class="menubar-burger" type="button" data-menu-button aria-expanded="false" aria-controls="mobile-menu" aria-label="Open menu">
        <svg class="menubar-icon burger-icon-open" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><line x1="4" y1="7" x2="20" y2="7"></line><line x1="4" y1="12" x2="20" y2="12"></line><line x1="4" y1="17" x2="20" y2="17"></line></svg>
        <svg class="menubar-icon burger-icon-close" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><line x1="6" y1="6" x2="18" y2="18"></line><line x1="18" y1="6" x2="6" y2="18"></line></svg>
      </button>
    </div>
  </div>
  <nav class="mobile-menu" id="mobile-menu" aria-label="Menu">
    ${mobileRows}
  </nav>
</header>`;
}

/** Footer link set and copy — byte-exact with the static essexfr.org footer. */
export const FOOTER_EXPLORE_LINKS: readonly NavItem[] = [
  { label: "Parish maps", href: "https://essexfr.org/maps" },
  { label: "Historic wills", href: "https://essexfr.org/wills" },
  { label: "Learning guides", href: "https://essexfr.org/learning/" },
  { label: "Unsolved mysteries", href: "https://essexfr.org/mysteries/" },
];

export const FOOTER_ABOUT_LINKS: readonly NavItem[] = [
  { label: "Our family story", href: "https://essexfr.org/about" },
  { label: "Blog", href: "https://essexfr.org/blog" },
  { label: "Contact us", href: "https://essexfr.org/contact" },
  { label: "Create free account", href: "https://essexfr.org/account" },
];

export const FOOTER_SOURCES_TEXT =
  "Parish registers, wills and land records for Essex families before 1852, researched family to family.";

export const FOOTER_NOTE =
  "© Essex Family Research · Wood Surname of Essex. Parish maps, wills and stories from centuries of Essex life.";

export function renderFooter(): string {
  const column = (heading: string, items: readonly NavItem[]): string => `<div class="footer-col">
      <h2 class="footer-heading">${escapeHtml(heading)}</h2>
      ${linkList(items, "footer-list")}
    </div>`;

  return `<footer class="site-footer">
  <div class="wrap footer-grid">
    <div class="footer-brand">
      <a class="footer-brand-link" href="${escapeAttr(HOME_URL)}">
        <img class="menubar-logo" src="${escapeAttr(LOGO_SRC)}" width="34" height="34" alt="">
        <span>${escapeHtml(SITE_NAME)}</span>
      </a>
    </div>
    ${column("Explore", FOOTER_EXPLORE_LINKS)}
    ${column("About", FOOTER_ABOUT_LINKS)}
    <div class="footer-col">
      <h2 class="footer-heading">Sources</h2>
      <p class="footer-sources">${escapeHtml(FOOTER_SOURCES_TEXT)}</p>
    </div>
  </div>
  <div class="wrap">
    <p class="footer-note">${escapeHtml(FOOTER_NOTE)}</p>
  </div>
</footer>`;
}

export interface ButtonOptions {
  label: string;
  href: string;
  variant: "primary" | "secondary";
  disabled?: boolean;
}

export function renderButton(options: ButtonOptions): string {
  const classes = ["btn", `btn--${options.variant}`];
  const attrs: string[] = [];
  if (options.disabled) {
    classes.push("is-disabled");
    attrs.push('aria-disabled="true"', 'tabindex="-1"');
  }
  return `<a class="${escapeAttr(classes.join(" "))}" href="${escapeAttr(options.href)}"${
    attrs.length > 0 ? ` ${attrs.join(" ")}` : ""
  }>${escapeHtml(options.label)}</a>`;
}

export interface CategoryChipOptions {
  label: string;
  href: string;
}

export function renderCategoryChip(options: CategoryChipOptions): string {
  return `<a class="chip" href="${escapeAttr(options.href)}">${escapeHtml(options.label)}</a>`;
}

export interface ArticleCardOptions {
  category: string;
  categoryHref: string;
  title: string;
  href: string;
  excerpt: string;
  metaLabel: string;
}

export function renderArticleCard(options: ArticleCardOptions): string {
  return `<article class="card">
  ${renderCategoryChip({ label: options.category, href: options.categoryHref })}
  <h3 class="card-title"><a href="${escapeAttr(options.href)}">${escapeHtml(options.title)}</a></h3>
  <p class="card-excerpt">${escapeHtml(options.excerpt)}</p>
  <p class="card-meta">${escapeHtml(options.metaLabel)}</p>
</article>`;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function renderBreadcrumb(items: BreadcrumbItem[]): string {
  const parts = items.map((item, index) => {
    const isLast = index === items.length - 1;
    const body =
      item.href !== undefined && !isLast
        ? `<a href="${escapeAttr(item.href)}">${escapeHtml(item.label)}</a>`
        : isLast
          ? `<span aria-current="page">${escapeHtml(item.label)}</span>`
          : `<span>${escapeHtml(item.label)}</span>`;
    const sep =
      index < items.length - 1
        ? '<li class="breadcrumb-sep" aria-hidden="true"><span>&rsaquo;</span></li>'
        : "";
    return `<li class="breadcrumb-item">${body}</li>${sep}`;
  });

  return `<nav class="breadcrumb-nav" aria-label="Breadcrumb">
  <ol class="breadcrumb">${parts.join("")}</ol>
</nav>`;
}

const COMPONENT_CSS = `*, *::before, *::after { box-sizing: border-box; }

html { -webkit-text-size-adjust: 100%; }

body {
  margin: 0;
  background: var(--colors-bg);
  color: var(--colors-ink);
  font-family: var(--fonts-sans);
  font-size: var(--type-sub);
  line-height: 1.65;
  overflow-wrap: break-word;
}

img { display: block; max-width: 100%; height: auto; }

a { color: var(--colors-accent); }

h1, h2, h3 {
  font-family: var(--fonts-sans);
  color: var(--colors-title);
  line-height: 1.15;
  font-weight: 700;
  margin: 0 0 0.45em;
}

h1 {
  font-size: var(--type-h1);
  line-height: var(--type-line-height-h1);
  letter-spacing: var(--type-letter-spacing-h1);
}
h2 {
  font-size: var(--type-h2);
  line-height: var(--type-line-height-h2);
}
h3 { font-size: var(--type-h3); }

@media (max-width: 767px) {
  h1 { font-size: var(--type-mobile-h1); }
  h2 { font-size: var(--type-mobile-h2); }
}

p { margin: 0 0 1em; }

:focus-visible {
  outline: 2px solid var(--colors-accent);
  outline-offset: 3px;
}

/* Dual focus indicator on burgundy fills (design D8): the global
   :focus-visible outline above stays as the outer accent outline, and the
   fill adds an inner white ring via inset box-shadow — both visible at
   once, never one replacing the other. The account pill is an outline
   control by default, so it keeps the global burgundy outline alone. */
.skip-link:focus-visible,
.btn--primary:focus-visible {
  box-shadow: inset 0 0 0 2px var(--colors-on-accent);
}

.skip-link {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 60;
  transform: translateY(-250%);
  background: var(--colors-accent);
  color: var(--colors-on-accent);
  padding: 12px 22px;
  border-radius: var(--radius-pill);
  font-weight: 600;
  text-decoration: none;
  transition: transform var(--motion-durations-fast) var(--motion-easing-standard);
}

.skip-link:focus { transform: none; }

.wrap {
  max-width: var(--spacing-wrap);
  margin: 0 auto;
}

/* ---- Sections: equal padding, flat band backgrounds only ---- */

.page-section {
  padding: var(--spacing-section-pad) var(--spacing-gutter);
  scroll-margin-top: 24px;
}

.section--bg { background: var(--colors-bg); }
.section--tile { background: var(--colors-tile); }
.section--cream { background: var(--colors-cream); }
.section--surface { background: var(--colors-surface); }

@media (max-width: 767px) {
  .page-section,
  .site-footer {
    padding-top: 48px;
    padding-bottom: 48px;
  }
}

.section-head {
  max-width: 60ch;
  margin-bottom: 40px;
}

.section-intro {
  color: var(--colors-gray);
  margin-bottom: 0;
}

.kicker {
  font-family: var(--fonts-sans);
  font-size: var(--type-kicker);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--colors-accent);
  margin: 0 0 14px;
}

.hero-inner { max-width: 46rem; }

.hero-sub {
  color: var(--colors-gray);
  max-width: 54ch;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 28px;
}

/* ---- Menubar ---- */

.menubar {
  position: relative;
  z-index: 40;
  min-height: 60px;
  background: var(--colors-surface);
}

.menubar-inner {
  max-width: var(--spacing-wrap);
  margin: 0 auto;
  padding: 12px var(--spacing-gutter);
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: var(--spacing-gutter);
}

.menubar-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  justify-self: start;
  color: var(--colors-title);
  font-weight: 700;
  text-decoration: none;
}

.menubar-brand-text {
  font-size: 1.02rem;
  white-space: nowrap;
}

.menubar-nav { justify-self: center; }

.menubar-nav-list,
.mobile-menu-list,
.footer-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  gap: 4px;
}

.menubar-nav-list a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 8px 12px;
  border-radius: var(--radius-control);
  color: var(--colors-ink);
  font-size: 0.98rem;
  text-decoration: none;
  transition: color var(--motion-durations-fast) var(--motion-easing-standard);
}

.menubar-nav-list a:hover { color: var(--colors-accent); }

.menubar-nav-list a[aria-current="page"] {
  color: var(--colors-ink);
  text-decoration-line: underline;
  text-decoration-color: var(--colors-accent);
  text-decoration-thickness: 2px;
  text-underline-offset: 5px;
}

.menubar-actions {
  justify-self: end;
  display: flex;
  align-items: center;
  gap: 10px;
}

.menubar-search {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: var(--radius-pill);
  color: var(--colors-ink);
  text-decoration: none;
  transition: color var(--motion-durations-fast) var(--motion-easing-standard);
}

.menubar-search:hover { color: var(--colors-accent); }

.menubar-account {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 8px 20px;
  border-radius: var(--radius-pill);
  background: transparent;
  border: 1px solid color-mix(in srgb, var(--colors-accent) 45%, transparent);
  color: var(--colors-accent);
  font-size: 0.95rem;
  font-weight: 600;
  text-decoration: none;
  transition:
    background-color var(--motion-durations-fast) var(--motion-easing-standard),
    color var(--motion-durations-fast) var(--motion-easing-standard),
    border-color var(--motion-durations-fast) var(--motion-easing-standard);
}

.menubar-account:hover {
  background: var(--colors-accent);
  border-color: var(--colors-accent);
  color: var(--colors-on-accent);
}

.menubar-burger {
  display: none;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  appearance: none;
  border-radius: var(--radius-control);
  background: none;
  color: var(--colors-ink);
  cursor: pointer;
}

.menubar-burger:hover { color: var(--colors-accent); }

.menubar-burger[aria-expanded="true"] .burger-icon-open { display: none; }
.menubar-burger[aria-expanded="false"] .burger-icon-close { display: none; }

/* Opaque mobile panel: visibility keeps it out of the tab order when closed. */
.mobile-menu {
  display: none;
  position: absolute;
  left: 0;
  right: 0;
  top: 100%;
  background: var(--colors-menu-bg);
  box-shadow: var(--shadows-raised);
  visibility: hidden;
}

.mobile-menu-list {
  flex-direction: column;
  gap: 0;
  padding: 8px 0 16px;
}

.mobile-menu-list a {
  display: flex;
  align-items: center;
  min-height: 56px;
  padding: 0 var(--spacing-gutter);
  color: var(--colors-ink);
  font-size: 1.05rem;
  text-decoration: none;
  transition: background-color var(--motion-durations-fast) var(--motion-easing-standard);
}

.mobile-menu-list a:hover { background: var(--colors-tile); }

/* Current item stays burgundy semibold in the panel only. */
.mobile-menu-list a[aria-current="page"] {
  color: var(--colors-accent);
  font-weight: 600;
}

@media (max-width: 767px) {
  /* Brand + burger must fit 320px without the brand text wrapping. */
  .menubar-inner {
    grid-template-columns: 1fr auto;
    gap: 12px;
    padding-top: 8px;
    padding-bottom: 8px;
  }

  .menubar-nav,
  .menubar-search,
  .menubar-account {
    display: none;
  }

  .menubar-burger { display: inline-flex; }

  .menubar-brand-text {
    font-size: 15px;
    white-space: nowrap;
  }

  .menubar-brand .menubar-logo {
    width: 30px;
    height: 30px;
  }

  .mobile-menu { display: block; }

  .mobile-menu.mobile-menu--open {
    visibility: visible;
  }
}

/* ---- Footer (flat band, no rules or dividers) ---- */

.site-footer {
  background: var(--colors-footer-bg);
  color: var(--colors-footer-text);
  padding: var(--spacing-section-pad) var(--spacing-gutter);
}

.footer-grid {
  display: grid;
  grid-template-columns: 1.4fr 1fr 1fr 1fr;
  gap: 40px var(--spacing-gutter);
  padding-bottom: 36px;
}

.footer-brand-link {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--colors-footer-text);
  font-family: var(--fonts-sans);
  font-weight: 700;
  text-decoration: none;
}

.footer-heading {
  font-family: var(--fonts-sans);
  font-size: var(--type-kicker);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--colors-footer-muted);
  margin: 0 0 14px;
}

.footer-list {
  flex-direction: column;
  gap: 0;
}

.footer-list a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--colors-footer-text);
  font-size: var(--type-small);
  text-decoration: none;
  transition: color var(--motion-durations-fast) var(--motion-easing-standard);
}

.footer-list a:hover { color: var(--colors-accent); }

.footer-sources {
  color: var(--colors-footer-text);
  font-size: var(--type-small);
  margin: 0;
}

.footer-note {
  color: var(--colors-footer-muted);
  font-size: var(--type-small);
  margin: 0;
}

@media (max-width: 767px) {
  .footer-grid { grid-template-columns: 1fr 1fr; }
}

/* ---- Buttons ---- */

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: 12px 28px;
  border-radius: var(--radius-pill);
  font-family: var(--fonts-sans);
  font-size: 1rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color var(--motion-durations-fast) var(--motion-easing-standard),
    color var(--motion-durations-fast) var(--motion-easing-standard);
}

.btn--primary {
  background: var(--colors-accent);
  color: var(--colors-on-accent);
}

.btn--primary:hover {
  background: color-mix(in srgb, var(--colors-accent) 88%, black);
}

.btn--primary:active {
  background: color-mix(in srgb, var(--colors-accent) 76%, black);
}

.btn--secondary {
  background: none;
  color: var(--colors-accent);
  border: 2px solid var(--colors-accent);
}

.btn--secondary:hover {
  background: var(--colors-cream);
}

.btn--secondary:active {
  background: color-mix(in srgb, var(--colors-cream) 88%, black);
}

.btn.is-disabled {
  opacity: 0.55;
  cursor: not-allowed;
  pointer-events: none;
}

/* ---- Category chip (pill link, 44px target, burgundy on cream) ---- */

.chip {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 8px 18px;
  border-radius: var(--radius-pill);
  background: var(--colors-cream);
  color: var(--colors-accent);
  font-size: var(--type-small);
  font-weight: 600;
  text-decoration: none;
  transition: background-color var(--motion-durations-fast) var(--motion-easing-standard);
}

.chip:hover {
  background: color-mix(in srgb, var(--colors-cream) 92%, black);
}

/* ---- Breadcrumb (quiet gray, chevron separators, no eyebrow) ---- */

.breadcrumb-nav { margin-bottom: 8px; }

.breadcrumb {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: var(--type-small);
}

.breadcrumb a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--colors-gray);
  text-decoration: none;
}

.breadcrumb a:hover { color: var(--colors-accent); }

.breadcrumb-item span,
.breadcrumb-sep span { color: var(--colors-gray); }

/* Quiet current crumb: never bold black. */
.breadcrumb-item [aria-current="page"] {
  color: var(--colors-gray);
  font-weight: 600;
}

/* ---- Article card ---- */

.card-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--spacing-gutter);
}

@media (max-width: 960px) {
  .card-grid { grid-template-columns: 1fr; }
}

.card {
  position: relative;
  background: var(--colors-surface);
  border-radius: var(--radius-card);
  box-shadow: var(--shadows-card);
  padding: 28px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
}

.card .chip {
  position: relative;
  z-index: 1;
}

.card-title {
  margin: 0;
  font-family: var(--fonts-sans);
  font-size: 20px;
  line-height: 1.25;
  letter-spacing: -0.01em;
}

.card-title a {
  color: var(--colors-title);
  text-decoration: none;
}

.card-title a::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: var(--radius-card);
}

/* Card title links cover the whole card via the ::after hit area, so the
   anchor's own outline would only ring the inline text. It is replaced,
   not removed: the same outer accent outline (global focus style) is drawn
   on the card-sized ::after surface — that surface outline is the focus
   indicator for this control. */
.card-title a:focus-visible {
  outline: none;
}

.card-title a:focus-visible::after {
  outline: 2px solid var(--colors-accent);
  outline-offset: 3px;
}

.card-excerpt {
  color: var(--colors-gray);
  font-size: 14px;
  line-height: 1.55;
  margin: 0;
}

.card-meta {
  color: var(--colors-gray);
  font-size: 13px;
  margin: 0;
}

.sample-notes {
  display: grid;
  gap: 10px;
  margin-top: 32px;
}

.sample-note {
  color: var(--colors-gray);
  font-size: var(--type-small);
  margin: 0;
  scroll-margin-top: 24px;
}

/* ---- Control state demos ---- */

.state-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  margin-bottom: 32px;
}

.state-label {
  font-size: var(--type-kicker);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--colors-gray);
  font-weight: 700;
  margin: 0 0 10px;
}

/* ---- Token swatches ---- */

.token-group { margin-bottom: 36px; }

.token-group-title {
  font-family: var(--fonts-sans);
  font-size: var(--type-kicker);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--colors-gray);
  font-weight: 700;
  margin: 0 0 16px;
}

.swatch-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 20px;
}

.swatch {
  min-width: 0;
}

.swatch-chip {
  display: block;
  width: 100%;
  height: 56px;
  border-radius: var(--radius-fig);
  margin-bottom: 8px;
}

.swatch-name {
  font-size: var(--type-small);
  font-weight: 600;
  color: var(--colors-ink);
  margin: 0 0 2px;
  overflow-wrap: anywhere;
}

.swatch-value {
  font-size: var(--type-small);
  color: var(--colors-gray);
  margin: 0;
  overflow-wrap: anywhere;
}

/* ---- Typography samples ---- */

.type-row { margin-bottom: 32px; }

.type-label {
  font-family: var(--fonts-sans);
  font-size: var(--type-kicker);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--colors-gray);
  font-weight: 700;
  margin: 0 0 6px;
}

.type-value {
  font-family: var(--fonts-sans);
  font-size: var(--type-small);
  color: var(--colors-gray);
  margin: 6px 0 0;
  overflow-wrap: anywhere;
}

.type-sample--h1 {
  font-family: var(--fonts-sans);
  font-size: var(--type-h1);
  color: var(--colors-title);
  margin: 0;
  line-height: var(--type-line-height-h1);
  letter-spacing: var(--type-letter-spacing-h1);
}
.type-sample--h2 {
  font-family: var(--fonts-sans);
  font-size: var(--type-h2);
  color: var(--colors-title);
  margin: 0;
  line-height: var(--type-line-height-h2);
}
.type-sample--h3 { font-family: var(--fonts-sans); font-size: var(--type-h3); color: var(--colors-title); margin: 0; line-height: 1.2; }
.type-sample--sub { font-family: var(--fonts-sans); font-size: var(--type-sub); color: var(--colors-ink); margin: 0; }
.type-sample--small { font-family: var(--fonts-sans); font-size: var(--type-small); color: var(--colors-gray); margin: 0; }
.type-sample--kicker {
  font-family: var(--fonts-sans);
  font-size: var(--type-kicker);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--colors-accent);
  font-weight: 700;
  margin: 0;
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}`;

/** Root variables plus every component/section rule, ready to inline. */
export function designCss(): string {
  return `${rootCss()}\n\n${COMPONENT_CSS}`;
}

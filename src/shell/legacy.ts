/**
 * FROZEN Phase 1 shell (essexfr-platform main 313f043) — rollback path ONLY.
 *
 * Reachable only when V50_SHELL is off/false/0 (see shellEnabled in shell.ts).
 * Nothing in the v50 shell imports this module; page modules call
 * renderLegacyDocument on the flag-off branch so that "/", "/design-system",
 * "/blog*" and "/wall*" reproduce the Phase 1 bytes exactly (proved by
 * tests/fixtures/phase1-golden.json in src/shell/rollback.test.ts).
 *
 * Do not edit the frozen strings/functions here to change the live site: the
 * v50 shell lives in nav.ts / shell-css.ts / shell-script.ts / shell.ts.
 */

export const LEGACY_CSP_HASH = "LuVRGmJs5/sUJqUt/rgc0ypG8BOORAkgtJ1VCzMgi28=";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function escapeAttr(value: string): string {
  return escapeHtml(value);
}

export interface LegacyNavItem {
  label: string;
  href: string;
}

/** Phase 1 seven destinations, absolute URLs. */
export const LEGACY_NAV_ITEMS: readonly LegacyNavItem[] = [
  { label: "Maps", href: "https://essexfr.org/maps" },
  { label: "Wills", href: "https://essexfr.org/wills" },
  { label: "Learning", href: "https://essexfr.org/learning/" },
  { label: "Mysteries", href: "https://essexfr.org/mysteries/" },
  { label: "Blog", href: "https://essexfr.org/blog" },
  { label: "Search", href: "https://essexfr.org/search" },
  { label: "Account", href: "https://essexfr.org/account" },
];

const LEGACY_SITE_NAME = "Essex Family Research";
const LEGACY_HOME_URL = "https://essexfr.org/";
const LEGACY_LOGO_SRC = "/logo-wood.svg";

function legacyNavBarItems(): readonly LegacyNavItem[] {
  return LEGACY_NAV_ITEMS.filter((item) => item.label !== "Search" && item.label !== "Account");
}

function legacyCurrentAttr(current: string | undefined, label: string): string {
  return current === label ? ' aria-current="page"' : "";
}

function legacyLinkList(items: readonly LegacyNavItem[], className: string, current?: string): string {
  const links = items
    .map(
      (item) =>
        `<li><a href="${escapeAttr(item.href)}"${legacyCurrentAttr(current, item.label)}>${escapeHtml(
          item.label,
        )}</a></li>`,
    )
    .join("");
  return `<ul class="${escapeAttr(className)}">${links}</ul>`;
}

/** Phase 1 menubar (brand + centred nav + Search + Account pill + burger). */
export function renderLegacyMenubar(options: { current?: string } = {}): string {
  const current = options.current;
  const mobileRows = legacyLinkList(LEGACY_NAV_ITEMS, "mobile-menu-list", current);

  return `<header class="menubar">
  <div class="menubar-inner">
    <a class="menubar-brand" href="${escapeAttr(LEGACY_HOME_URL)}">
      <img class="menubar-logo" src="${escapeAttr(LEGACY_LOGO_SRC)}" width="34" height="34" alt="">
      <span class="menubar-brand-text">${escapeHtml(LEGACY_SITE_NAME)}</span>
    </a>
    <nav class="menubar-nav" aria-label="Primary">
      ${legacyLinkList(legacyNavBarItems(), "menubar-nav-list", current)}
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

export const LEGACY_FOOTER_EXPLORE_LINKS: readonly LegacyNavItem[] = [
  { label: "Parish maps", href: "https://essexfr.org/maps" },
  { label: "Historic wills", href: "https://essexfr.org/wills" },
  { label: "Learning guides", href: "https://essexfr.org/learning/" },
  { label: "Unsolved mysteries", href: "https://essexfr.org/mysteries/" },
];

export const LEGACY_FOOTER_ABOUT_LINKS: readonly LegacyNavItem[] = [
  { label: "Our family story", href: "https://essexfr.org/about" },
  { label: "Blog", href: "https://essexfr.org/blog" },
  { label: "Contact us", href: "https://essexfr.org/contact" },
  { label: "Create free account", href: "https://essexfr.org/account" },
];

export const LEGACY_FOOTER_SOURCES_TEXT =
  "Parish registers, wills and land records for Essex families before 1852, researched family to family.";

export const LEGACY_FOOTER_NOTE =
  "© Essex Family Research · Wood Surname of Essex. Parish maps, wills and stories from centuries of Essex life.";

/** Phase 1 footer (flat band, no rules or dividers). */
export function renderLegacyFooter(): string {
  const column = (heading: string, items: readonly LegacyNavItem[]): string => `<div class="footer-col">
      <h2 class="footer-heading">${escapeHtml(heading)}</h2>
      ${legacyLinkList(items, "footer-list")}
    </div>`;

  return `<footer class="site-footer">
  <div class="wrap footer-grid">
    <div class="footer-brand">
      <a class="footer-brand-link" href="${escapeAttr(LEGACY_HOME_URL)}">
        <img class="menubar-logo" src="${escapeAttr(LEGACY_LOGO_SRC)}" width="34" height="34" alt="">
        <span>${escapeHtml(LEGACY_SITE_NAME)}</span>
      </a>
    </div>
    ${column("Explore", LEGACY_FOOTER_EXPLORE_LINKS)}
    ${column("About", LEGACY_FOOTER_ABOUT_LINKS)}
    <div class="footer-col">
      <h2 class="footer-heading">Sources</h2>
      <p class="footer-sources">${escapeHtml(LEGACY_FOOTER_SOURCES_TEXT)}</p>
    </div>
  </div>
  <div class="wrap">
    <p class="footer-note">${escapeHtml(LEGACY_FOOTER_NOTE)}</p>
  </div>
</footer>`;
}

/** Frozen Phase 1 root variables (rootCss() output at 313f043). */
export const LEGACY_ROOT_CSS = ":root {\n  --colors-accent: #8b071c;\n  --colors-ink: #1d1d1f;\n  --colors-title: #000000;\n  --colors-gray: #5f5f64;\n  --colors-bg: #fbfbfd;\n  --colors-tile: #f5f5f7;\n  --colors-cream: #fdf6f2;\n  --colors-surface: #ffffff;\n  --colors-footer-bg: #eceef1;\n  --colors-footer-text: #3f3f44;\n  --colors-footer-muted: #5f5f64;\n  --colors-on-accent: #ffffff;\n  --colors-menu-bg: #fffdfa;\n  --fonts-sans: -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, Helvetica, Arial, sans-serif;\n  --fonts-serif: ui-serif, Georgia, Cambria, \"Times New Roman\", Times, serif;\n  --type-h1: clamp(34px, 7vw, 76px);\n  --type-h2: clamp(27px, 5vw, 56px);\n  --type-h3: clamp(21px, 2.4vw, 28px);\n  --type-sub: clamp(15.5px, 2.4vw, 23px);\n  --type-small: clamp(13.5px, 1.2vw, 15.5px);\n  --type-kicker: clamp(13px, 1.6vw, 15px);\n  --type-mobile-h1: clamp(30px, 8.6vw, 38px);\n  --type-mobile-h2: clamp(25px, 7vw, 32px);\n  --type-line-height-h1: 1.04;\n  --type-line-height-h2: 1.08;\n  --type-letter-spacing-h1: -0.018em;\n  --spacing-section-pad: clamp(64px, 9vw, 110px);\n  --spacing-wrap: 1120px;\n  --spacing-gutter: 24px;\n  --radius-card: 18px;\n  --radius-fig: 10px;\n  --radius-control: 12px;\n  --radius-pill: 999px;\n  --shadows-card: 0 2px 8px rgba(29, 29, 31, 0.05), 0 14px 34px rgba(29, 29, 31, 0.07);\n  --shadows-raised: 0 4px 12px rgba(29, 29, 31, 0.08), 0 18px 44px rgba(29, 29, 31, 0.1);\n  --motion-durations-fast: 150ms;\n  --motion-durations-base: 240ms;\n  --motion-easing-standard: cubic-bezier(0.4, 0, 0.2, 1);\n  --motion-easing-emphasized: cubic-bezier(0.22, 1, 0.36, 1);\n  --breakpoints-mobile: 768px;\n  --breakpoints-tablet: 960px;\n  --breakpoints-desktop: 1120px;\n}";

/** Frozen Phase 1 COMPONENT_CSS bytes (menubar, footer and primitives). */
export const LEGACY_COMPONENT_CSS = "*, *::before, *::after { box-sizing: border-box; }\n\nhtml { -webkit-text-size-adjust: 100%; }\n\nbody {\n  margin: 0;\n  background: var(--colors-bg);\n  color: var(--colors-ink);\n  font-family: var(--fonts-sans);\n  font-size: var(--type-sub);\n  line-height: 1.65;\n  overflow-wrap: break-word;\n}\n\nimg { display: block; max-width: 100%; height: auto; }\n\na { color: var(--colors-accent); }\n\nh1, h2, h3 {\n  font-family: var(--fonts-sans);\n  color: var(--colors-title);\n  line-height: 1.15;\n  font-weight: 700;\n  margin: 0 0 0.45em;\n}\n\nh1 {\n  font-size: var(--type-h1);\n  line-height: var(--type-line-height-h1);\n  letter-spacing: var(--type-letter-spacing-h1);\n}\nh2 {\n  font-size: var(--type-h2);\n  line-height: var(--type-line-height-h2);\n}\nh3 { font-size: var(--type-h3); }\n\n@media (max-width: 767px) {\n  h1 { font-size: var(--type-mobile-h1); }\n  h2 { font-size: var(--type-mobile-h2); }\n}\n\np { margin: 0 0 1em; }\n\n:focus-visible {\n  outline: 2px solid var(--colors-accent);\n  outline-offset: 3px;\n}\n\n/* Dual focus indicator on burgundy fills (design D8): the global\n   :focus-visible outline above stays as the outer accent outline, and the\n   fill adds an inner white ring via inset box-shadow — both visible at\n   once, never one replacing the other. The account pill is an outline\n   control by default, so it keeps the global burgundy outline alone. */\n.skip-link:focus-visible,\n.btn--primary:focus-visible {\n  box-shadow: inset 0 0 0 2px var(--colors-on-accent);\n}\n\n.skip-link {\n  position: absolute;\n  top: 12px;\n  left: 12px;\n  z-index: 60;\n  transform: translateY(-250%);\n  background: var(--colors-accent);\n  color: var(--colors-on-accent);\n  padding: 12px 22px;\n  border-radius: var(--radius-pill);\n  font-weight: 600;\n  text-decoration: none;\n  transition: transform var(--motion-durations-fast) var(--motion-easing-standard);\n}\n\n.skip-link:focus { transform: none; }\n\n.wrap {\n  max-width: var(--spacing-wrap);\n  margin: 0 auto;\n}\n\n/* ---- Sections: equal padding, flat band backgrounds only ---- */\n\n.page-section {\n  padding: var(--spacing-section-pad) var(--spacing-gutter);\n  scroll-margin-top: 24px;\n}\n\n.section--bg { background: var(--colors-bg); }\n.section--tile { background: var(--colors-tile); }\n.section--cream { background: var(--colors-cream); }\n.section--surface { background: var(--colors-surface); }\n\n@media (max-width: 767px) {\n  .page-section,\n  .site-footer {\n    padding-top: 48px;\n    padding-bottom: 48px;\n  }\n}\n\n.section-head {\n  max-width: 60ch;\n  margin-bottom: 40px;\n}\n\n.section-intro {\n  color: var(--colors-gray);\n  margin-bottom: 0;\n}\n\n.kicker {\n  font-family: var(--fonts-sans);\n  font-size: var(--type-kicker);\n  font-weight: 700;\n  letter-spacing: 0.12em;\n  text-transform: uppercase;\n  color: var(--colors-accent);\n  margin: 0 0 14px;\n}\n\n.hero-inner { max-width: 46rem; }\n\n.hero-sub {\n  color: var(--colors-gray);\n  max-width: 54ch;\n}\n\n.hero-actions {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 16px;\n  margin-top: 28px;\n}\n\n/* ---- Menubar ---- */\n\n.menubar {\n  position: relative;\n  z-index: 40;\n  min-height: 60px;\n  background: var(--colors-surface);\n}\n\n.menubar-inner {\n  max-width: var(--spacing-wrap);\n  margin: 0 auto;\n  padding: 12px var(--spacing-gutter);\n  display: grid;\n  grid-template-columns: 1fr auto 1fr;\n  align-items: center;\n  gap: var(--spacing-gutter);\n}\n\n.menubar-brand {\n  display: inline-flex;\n  align-items: center;\n  gap: 10px;\n  justify-self: start;\n  color: var(--colors-title);\n  font-weight: 700;\n  text-decoration: none;\n}\n\n.menubar-brand-text {\n  font-size: 1.02rem;\n  white-space: nowrap;\n}\n\n.menubar-nav { justify-self: center; }\n\n.menubar-nav-list,\n.mobile-menu-list,\n.footer-list {\n  list-style: none;\n  margin: 0;\n  padding: 0;\n  display: flex;\n  gap: 4px;\n}\n\n.menubar-nav-list a {\n  display: inline-flex;\n  align-items: center;\n  min-height: 44px;\n  padding: 8px 12px;\n  border-radius: var(--radius-control);\n  color: var(--colors-ink);\n  font-size: 0.98rem;\n  text-decoration: none;\n  transition: color var(--motion-durations-fast) var(--motion-easing-standard);\n}\n\n.menubar-nav-list a:hover { color: var(--colors-accent); }\n\n.menubar-nav-list a[aria-current=\"page\"] {\n  color: var(--colors-ink);\n  text-decoration-line: underline;\n  text-decoration-color: var(--colors-accent);\n  text-decoration-thickness: 2px;\n  text-underline-offset: 5px;\n}\n\n.menubar-actions {\n  justify-self: end;\n  display: flex;\n  align-items: center;\n  gap: 10px;\n}\n\n.menubar-search {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 44px;\n  height: 44px;\n  border-radius: var(--radius-pill);\n  color: var(--colors-ink);\n  text-decoration: none;\n  transition: color var(--motion-durations-fast) var(--motion-easing-standard);\n}\n\n.menubar-search:hover { color: var(--colors-accent); }\n\n.menubar-account {\n  display: inline-flex;\n  align-items: center;\n  min-height: 44px;\n  padding: 8px 20px;\n  border-radius: var(--radius-pill);\n  background: transparent;\n  border: 1px solid color-mix(in srgb, var(--colors-accent) 45%, transparent);\n  color: var(--colors-accent);\n  font-size: 0.95rem;\n  font-weight: 600;\n  text-decoration: none;\n  transition:\n    background-color var(--motion-durations-fast) var(--motion-easing-standard),\n    color var(--motion-durations-fast) var(--motion-easing-standard),\n    border-color var(--motion-durations-fast) var(--motion-easing-standard);\n}\n\n.menubar-account:hover {\n  background: var(--colors-accent);\n  border-color: var(--colors-accent);\n  color: var(--colors-on-accent);\n}\n\n.menubar-burger {\n  display: none;\n  align-items: center;\n  justify-content: center;\n  width: 44px;\n  height: 44px;\n  padding: 0;\n  appearance: none;\n  border-radius: var(--radius-control);\n  background: none;\n  color: var(--colors-ink);\n  cursor: pointer;\n}\n\n.menubar-burger:hover { color: var(--colors-accent); }\n\n.menubar-burger[aria-expanded=\"true\"] .burger-icon-open { display: none; }\n.menubar-burger[aria-expanded=\"false\"] .burger-icon-close { display: none; }\n\n/* Opaque mobile panel: visibility keeps it out of the tab order when closed. */\n.mobile-menu {\n  display: none;\n  position: absolute;\n  left: 0;\n  right: 0;\n  top: 100%;\n  background: var(--colors-menu-bg);\n  box-shadow: var(--shadows-raised);\n  visibility: hidden;\n}\n\n.mobile-menu-list {\n  flex-direction: column;\n  gap: 0;\n  padding: 8px 0 16px;\n}\n\n.mobile-menu-list a {\n  display: flex;\n  align-items: center;\n  min-height: 56px;\n  padding: 0 var(--spacing-gutter);\n  color: var(--colors-ink);\n  font-size: 1.05rem;\n  text-decoration: none;\n  transition: background-color var(--motion-durations-fast) var(--motion-easing-standard);\n}\n\n.mobile-menu-list a:hover { background: var(--colors-tile); }\n\n/* Current item stays burgundy semibold in the panel only. */\n.mobile-menu-list a[aria-current=\"page\"] {\n  color: var(--colors-accent);\n  font-weight: 600;\n}\n\n@media (max-width: 767px) {\n  /* Brand + burger must fit 320px without the brand text wrapping. */\n  .menubar-inner {\n    grid-template-columns: 1fr auto;\n    gap: 12px;\n    padding-top: 8px;\n    padding-bottom: 8px;\n  }\n\n  .menubar-nav,\n  .menubar-search,\n  .menubar-account {\n    display: none;\n  }\n\n  .menubar-burger { display: inline-flex; }\n\n  .menubar-brand-text {\n    font-size: 15px;\n    white-space: nowrap;\n  }\n\n  .menubar-brand .menubar-logo {\n    width: 30px;\n    height: 30px;\n  }\n\n  .mobile-menu { display: block; }\n\n  .mobile-menu.mobile-menu--open {\n    visibility: visible;\n  }\n}\n\n/* ---- Footer (flat band, no rules or dividers) ---- */\n\n.site-footer {\n  background: var(--colors-footer-bg);\n  color: var(--colors-footer-text);\n  padding: var(--spacing-section-pad) var(--spacing-gutter);\n}\n\n.footer-grid {\n  display: grid;\n  grid-template-columns: 1.4fr 1fr 1fr 1fr;\n  gap: 40px var(--spacing-gutter);\n  padding-bottom: 36px;\n}\n\n.footer-brand-link {\n  display: inline-flex;\n  align-items: center;\n  gap: 10px;\n  color: var(--colors-footer-text);\n  font-family: var(--fonts-sans);\n  font-weight: 700;\n  text-decoration: none;\n}\n\n.footer-heading {\n  font-family: var(--fonts-sans);\n  font-size: var(--type-kicker);\n  font-weight: 700;\n  letter-spacing: 0.12em;\n  text-transform: uppercase;\n  color: var(--colors-footer-muted);\n  margin: 0 0 14px;\n}\n\n.footer-list {\n  flex-direction: column;\n  gap: 0;\n}\n\n.footer-list a {\n  display: inline-flex;\n  align-items: center;\n  min-height: 44px;\n  color: var(--colors-footer-text);\n  font-size: var(--type-small);\n  text-decoration: none;\n  transition: color var(--motion-durations-fast) var(--motion-easing-standard);\n}\n\n.footer-list a:hover { color: var(--colors-accent); }\n\n.footer-sources {\n  color: var(--colors-footer-text);\n  font-size: var(--type-small);\n  margin: 0;\n}\n\n.footer-note {\n  color: var(--colors-footer-muted);\n  font-size: var(--type-small);\n  margin: 0;\n}\n\n@media (max-width: 767px) {\n  .footer-grid { grid-template-columns: 1fr 1fr; }\n}\n\n/* ---- Buttons ---- */\n\n.btn {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  min-height: 48px;\n  padding: 12px 28px;\n  border-radius: var(--radius-pill);\n  font-family: var(--fonts-sans);\n  font-size: 1rem;\n  font-weight: 600;\n  text-decoration: none;\n  cursor: pointer;\n  transition:\n    background-color var(--motion-durations-fast) var(--motion-easing-standard),\n    color var(--motion-durations-fast) var(--motion-easing-standard);\n}\n\n.btn--primary {\n  background: var(--colors-accent);\n  color: var(--colors-on-accent);\n}\n\n.btn--primary:hover {\n  background: color-mix(in srgb, var(--colors-accent) 88%, black);\n}\n\n.btn--primary:active {\n  background: color-mix(in srgb, var(--colors-accent) 76%, black);\n}\n\n.btn--secondary {\n  background: none;\n  color: var(--colors-accent);\n  border: 2px solid var(--colors-accent);\n}\n\n.btn--secondary:hover {\n  background: var(--colors-cream);\n}\n\n.btn--secondary:active {\n  background: color-mix(in srgb, var(--colors-cream) 88%, black);\n}\n\n.btn.is-disabled {\n  opacity: 0.55;\n  cursor: not-allowed;\n  pointer-events: none;\n}\n\n/* ---- Category chip (pill link, 44px target, burgundy on cream) ---- */\n\n.chip {\n  display: inline-flex;\n  align-items: center;\n  min-height: 44px;\n  padding: 8px 18px;\n  border-radius: var(--radius-pill);\n  background: var(--colors-cream);\n  color: var(--colors-accent);\n  font-size: var(--type-small);\n  font-weight: 600;\n  text-decoration: none;\n  transition: background-color var(--motion-durations-fast) var(--motion-easing-standard);\n}\n\n.chip:hover {\n  background: color-mix(in srgb, var(--colors-cream) 92%, black);\n}\n\n/* ---- Breadcrumb (quiet gray, chevron separators, no eyebrow) ---- */\n\n.breadcrumb-nav { margin-bottom: 8px; }\n\n.breadcrumb {\n  list-style: none;\n  margin: 0;\n  padding: 0;\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n  font-size: var(--type-small);\n}\n\n.breadcrumb a {\n  display: inline-flex;\n  align-items: center;\n  min-height: 44px;\n  color: var(--colors-gray);\n  text-decoration: none;\n}\n\n.breadcrumb a:hover { color: var(--colors-accent); }\n\n.breadcrumb-item span,\n.breadcrumb-sep span { color: var(--colors-gray); }\n\n/* Quiet current crumb: never bold black. */\n.breadcrumb-item [aria-current=\"page\"] {\n  color: var(--colors-gray);\n  font-weight: 600;\n}\n\n/* ---- Article card ---- */\n\n.card-grid {\n  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n  gap: var(--spacing-gutter);\n}\n\n@media (max-width: 960px) {\n  .card-grid { grid-template-columns: 1fr; }\n}\n\n.card {\n  position: relative;\n  background: var(--colors-surface);\n  border-radius: var(--radius-card);\n  box-shadow: var(--shadows-card);\n  padding: 28px;\n  display: flex;\n  flex-direction: column;\n  align-items: flex-start;\n  gap: 14px;\n}\n\n.card .chip {\n  position: relative;\n  z-index: 1;\n}\n\n.card-title {\n  margin: 0;\n  font-family: var(--fonts-sans);\n  font-size: 20px;\n  line-height: 1.25;\n  letter-spacing: -0.01em;\n}\n\n.card-title a {\n  color: var(--colors-title);\n  text-decoration: none;\n}\n\n.card-title a::after {\n  content: \"\";\n  position: absolute;\n  inset: 0;\n  border-radius: var(--radius-card);\n}\n\n/* Card title links cover the whole card via the ::after hit area, so the\n   anchor's own outline would only ring the inline text. It is replaced,\n   not removed: the same outer accent outline (global focus style) is drawn\n   on the card-sized ::after surface — that surface outline is the focus\n   indicator for this control. */\n.card-title a:focus-visible {\n  outline: none;\n}\n\n.card-title a:focus-visible::after {\n  outline: 2px solid var(--colors-accent);\n  outline-offset: 3px;\n}\n\n.card-excerpt {\n  color: var(--colors-gray);\n  font-size: 14px;\n  line-height: 1.55;\n  margin: 0;\n}\n\n.card-meta {\n  color: var(--colors-gray);\n  font-size: 13px;\n  margin: 0;\n}\n\n.sample-notes {\n  display: grid;\n  gap: 10px;\n  margin-top: 32px;\n}\n\n.sample-note {\n  color: var(--colors-gray);\n  font-size: var(--type-small);\n  margin: 0;\n  scroll-margin-top: 24px;\n}\n\n/* ---- Control state demos ---- */\n\n.state-row {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 16px;\n  margin-bottom: 32px;\n}\n\n.state-label {\n  font-size: var(--type-kicker);\n  letter-spacing: 0.12em;\n  text-transform: uppercase;\n  color: var(--colors-gray);\n  font-weight: 700;\n  margin: 0 0 10px;\n}\n\n/* ---- Token swatches ---- */\n\n.token-group { margin-bottom: 36px; }\n\n.token-group-title {\n  font-family: var(--fonts-sans);\n  font-size: var(--type-kicker);\n  letter-spacing: 0.12em;\n  text-transform: uppercase;\n  color: var(--colors-gray);\n  font-weight: 700;\n  margin: 0 0 16px;\n}\n\n.swatch-grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));\n  gap: 20px;\n}\n\n.swatch {\n  min-width: 0;\n}\n\n.swatch-chip {\n  display: block;\n  width: 100%;\n  height: 56px;\n  border-radius: var(--radius-fig);\n  margin-bottom: 8px;\n}\n\n.swatch-name {\n  font-size: var(--type-small);\n  font-weight: 600;\n  color: var(--colors-ink);\n  margin: 0 0 2px;\n  overflow-wrap: anywhere;\n}\n\n.swatch-value {\n  font-size: var(--type-small);\n  color: var(--colors-gray);\n  margin: 0;\n  overflow-wrap: anywhere;\n}\n\n/* ---- Typography samples ---- */\n\n.type-row { margin-bottom: 32px; }\n\n.type-label {\n  font-family: var(--fonts-sans);\n  font-size: var(--type-kicker);\n  letter-spacing: 0.12em;\n  text-transform: uppercase;\n  color: var(--colors-gray);\n  font-weight: 700;\n  margin: 0 0 6px;\n}\n\n.type-value {\n  font-family: var(--fonts-sans);\n  font-size: var(--type-small);\n  color: var(--colors-gray);\n  margin: 6px 0 0;\n  overflow-wrap: anywhere;\n}\n\n.type-sample--h1 {\n  font-family: var(--fonts-sans);\n  font-size: var(--type-h1);\n  color: var(--colors-title);\n  margin: 0;\n  line-height: var(--type-line-height-h1);\n  letter-spacing: var(--type-letter-spacing-h1);\n}\n.type-sample--h2 {\n  font-family: var(--fonts-sans);\n  font-size: var(--type-h2);\n  color: var(--colors-title);\n  margin: 0;\n  line-height: var(--type-line-height-h2);\n}\n.type-sample--h3 { font-family: var(--fonts-sans); font-size: var(--type-h3); color: var(--colors-title); margin: 0; line-height: 1.2; }\n.type-sample--sub { font-family: var(--fonts-sans); font-size: var(--type-sub); color: var(--colors-ink); margin: 0; }\n.type-sample--small { font-family: var(--fonts-sans); font-size: var(--type-small); color: var(--colors-gray); margin: 0; }\n.type-sample--kicker {\n  font-family: var(--fonts-sans);\n  font-size: var(--type-kicker);\n  letter-spacing: 0.12em;\n  text-transform: uppercase;\n  color: var(--colors-accent);\n  font-weight: 700;\n  margin: 0;\n}\n\n@media (prefers-reduced-motion: reduce) {\n  *,\n  *::before,\n  *::after {\n    animation-duration: 0.01ms !important;\n    animation-iteration-count: 1 !important;\n    transition-duration: 0.01ms !important;\n    scroll-behavior: auto !important;\n  }\n}";

/** Exact Phase 1 designCss() output: root variables + component stylesheet. */
export function legacyDesignCss(): string {
  return `${LEGACY_ROOT_CSS}\n\n${LEGACY_COMPONENT_CSS}`;
}

/** Frozen Phase 1 mobile-menu inline script. */
export const LEGACY_MENU_SCRIPT = "(function () {\n  var button = document.querySelector(\"[data-menu-button]\");\n  var panel = document.getElementById(\"mobile-menu\");\n  if (!button || !panel) return;\n\n  var OPEN_CLASS = \"mobile-menu--open\";\n  var DESKTOP_MIN_WIDTH = 768;\n\n  function next(open, event) {\n    if (event === \"toggle\") return !open;\n    return false;\n  }\n\n  function label(open) {\n    return open ? \"Close menu\" : \"Open menu\";\n  }\n\n  var open = false;\n\n  function apply(event, refocusButton) {\n    open = next(open, event);\n    button.setAttribute(\"aria-expanded\", open ? \"true\" : \"false\");\n    button.setAttribute(\"aria-label\", label(open));\n    if (open) {\n      panel.classList.add(OPEN_CLASS);\n    } else {\n      panel.classList.remove(OPEN_CLASS);\n    }\n    if (refocusButton) button.focus();\n  }\n\n  button.addEventListener(\"click\", function () {\n    apply(\"toggle\", false);\n  });\n\n  document.addEventListener(\"keydown\", function (event) {\n    if (!open) return;\n    if (event.key === \"Escape\" || event.key === \"Esc\") {\n      apply(\"escape\", true);\n    }\n  });\n\n  document.addEventListener(\"click\", function (event) {\n    if (!open) return;\n    var target = event.target;\n    if (button.contains(target) || panel.contains(target)) return;\n    apply(\"outside\", false);\n  });\n\n  panel.addEventListener(\"click\", function (event) {\n    if (!open) return;\n    var node = event.target;\n    while (node && node !== panel) {\n      if (node.tagName === \"A\") {\n        apply(\"link\", false);\n        return;\n      }\n      node = node.parentNode;\n    }\n  });\n\n  window.addEventListener(\"resize\", function () {\n    if (!open) return;\n    if (window.innerWidth >= DESKTOP_MIN_WIDTH) {\n      apply(\"resize-desktop\", false);\n    }\n  });\n})();";

export interface LegacyDocumentOptions {
  /** Exact head lines after the viewport meta (title/meta/OG/canonical). */
  headHtml: string;
  /** Exact stylesheet text placed inside <style>. */
  css: string;
  /** Phase 1 menubar current label ("Blog" on showcase/blog; undefined on wall). */
  menubarCurrent?: string;
  main: string;
}

/** Byte-exact Phase 1 outer document template (see proposal §Rollback). */
export function renderLegacyDocument(options: LegacyDocumentOptions): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${options.headHtml}
<style>
${options.css}
</style>
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
${renderLegacyMenubar(options.menubarCurrent !== undefined ? { current: options.menubarCurrent } : {})}
<main id="main">
${options.main}
</main>
${renderLegacyFooter()}
<script>${LEGACY_MENU_SCRIPT}</script>
</body>
</html>`;
}

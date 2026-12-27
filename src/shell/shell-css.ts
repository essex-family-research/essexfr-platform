/**
 * V50 shell stylesheet (inline in `<style>` alongside designCss()).
 *
 * Hard rules, enforced by shell-css.test.ts:
 * - Colour only via `var(--...)` tokens from src/design/tokens.ts; `transparent`,
 *   `currentColor`, `inherit` and `color-mix(in srgb, var(...) N%, transparent)`
 *   are the only non-token colour forms. No hex, rgb/hsl(), or named colours.
 * - No divider declarations: separation is background colour only. Focus
 *   outlines come from the global `:focus-visible` rule in designCss(); the
 *   active burgundy pill uses an inset box-shadow ring instead.
 * - Motion is transition-only (designCss() disables both under
 *   prefers-reduced-motion); no keyframe animations, no external assets.
 * - Breakpoints: 768px (mobile: pill hidden, burger + brand shown, sidebar
 *   hidden, mega hidden, mobile menu visible only with .mobile-menu--open) and
 *   1119px (sidebar column 220px instead of 250px).
 * - No overflow: every grid track that must shrink is minmax(0, 1fr) and the
 *   main column carries min-width: 0.
 */

export const SHELL_CSS = `[hidden] { display: none !important; }

/* ---- App frame: sidebar column (app context) + main column ---- */

.app {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-height: 100vh;
}

.app-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.app-main > main {
  flex: 1 0 auto;
  min-width: 0;
}

/* ---- Sidebar (app context only; hidden below 768px — its links move to the mobile menu) ---- */

.sidebar {
  display: none;
  position: sticky;
  top: 0;
  height: 100vh;
  flex-direction: column;
  gap: 4px;
  padding: 22px 18px;
  background: var(--colors-tile);
  overflow-y: auto;
}

.sidebar-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 28px;
  color: var(--colors-title);
  font-family: var(--fonts-sans);
  font-weight: 700;
  text-decoration: none;
}

.sidebar-brand img {
  width: 40px;
  height: 40px;
  object-fit: contain;
}

.sidebar-link {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 10px 12px;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--colors-ink);
  font-family: var(--fonts-sans);
  font-size: 0.98rem;
  text-decoration: none;
  transition:
    background-color var(--motion-durations-fast) var(--motion-easing-standard),
    color var(--motion-durations-fast) var(--motion-easing-standard);
}

.sidebar-link:hover {
  background: var(--colors-bg);
  color: var(--colors-accent);
}

.sidebar-link.is-active {
  background: color-mix(in srgb, var(--colors-accent) 12%, transparent);
  color: var(--colors-accent);
  font-weight: 700;
}

.sidebar-section-label {
  margin: 24px 12px 8px;
  font-family: var(--fonts-sans);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--colors-gray);
}

.sidebar-profile {
  margin-top: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  padding-top: 16px;
}

/* Signed-in profile chip -> Profile & settings (the avatar menu entry). */
a.sidebar-profile--link {
  text-decoration: none;
  color: inherit;
  border-radius: var(--radius-control);
  padding: 8px;
  margin: 0 -8px;
  transition: background-color var(--motion-durations-fast) var(--motion-easing-standard), transform var(--motion-durations-fast) var(--motion-easing-standard);
}

a.sidebar-profile--link:hover {
  background: var(--colors-tile);
  transform: translateY(-1px);
}

.profile-monogram--photo {
  object-fit: cover;
  background: var(--colors-tile);
}

.profile-monogram {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--radius-pill);
  background: var(--colors-accent);
  color: var(--colors-on-accent);
  font-family: var(--fonts-sans);
  font-size: 0.88rem;
  font-weight: 700;
}

.profile-name {
  min-width: 0;
  font-family: var(--fonts-sans);
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--colors-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sidebar-signin {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 8px 20px;
  border-radius: var(--radius-pill);
  background: var(--colors-accent);
  color: var(--colors-on-accent);
  font-family: var(--fonts-sans);
  font-size: 0.95rem;
  font-weight: 600;
  text-decoration: none;
  transition: background-color var(--motion-durations-fast) var(--motion-easing-standard);
}

.sidebar-signin:hover {
  background: var(--colors-ink);
  color: var(--colors-on-accent);
}

/* ---- Sticky frosted site header: brand (col 1), pill (col 2), burger (col 3) ---- */

.site-header {
  position: sticky;
  top: 0;
  z-index: 80;
  background: color-mix(in srgb, var(--colors-surface) 92%, transparent);
  backdrop-filter: blur(16px) saturate(1.4);
  -webkit-backdrop-filter: blur(16px) saturate(1.4);
}

.site-header-inner {
  min-width: 0;
  max-width: var(--spacing-wrap);
  margin: 0 auto;
  padding: 10px var(--spacing-gutter);
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 12px;
}

.site-header-brand {
  grid-column: 1;
  justify-self: start;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  color: var(--colors-title);
  font-family: var(--fonts-sans);
  font-weight: 700;
  text-decoration: none;
}

.site-header-brand img {
  width: 30px;
  height: 30px;
  object-fit: contain;
}

.site-header-brand span {
  font-size: 0.95rem;
  white-space: nowrap;
}

/* ---- Pill menubar ---- */

.pill-nav {
  grid-column: 2;
  display: none;
  justify-self: center;
  min-width: 0;
}

.pill-list {
  list-style: none;
  margin: 0;
  padding: 5px;
  display: flex;
  align-items: center;
  gap: 4px;
  border-radius: var(--radius-pill);
  background: color-mix(in srgb, var(--colors-surface) 92%, transparent);
  backdrop-filter: blur(18px) saturate(1.4);
  -webkit-backdrop-filter: blur(18px) saturate(1.4);
  box-shadow: var(--shadows-card);
}

.pill-item {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 44px;
  padding: 8px 20px;
  appearance: none;
  border: 0;
  background: transparent;
  border-radius: var(--radius-pill);
  color: var(--colors-ink);
  font-family: var(--fonts-sans);
  font-size: 0.98rem;
  font-weight: 600;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color var(--motion-durations-fast) var(--motion-easing-standard),
    color var(--motion-durations-fast) var(--motion-easing-standard);
}

.pill-item:hover {
  background: var(--colors-cream);
  color: var(--colors-accent);
}

.pill-item.is-active,
.pill-item.is-active:hover {
  background: var(--colors-accent);
  color: var(--colors-on-accent);
  font-weight: 700;
}

/* Inner on-accent ring on burgundy fills only while keyboard-focused (design D8). */
.pill-item.is-active:focus-visible {
  box-shadow: inset 0 0 0 2px var(--colors-on-accent);
}

.pill-toggle[aria-expanded="true"] {
  background: var(--colors-cream);
  color: var(--colors-accent);
}

.pill-toggle[aria-expanded="true"].is-active,
.pill-toggle[aria-expanded="true"].is-active:hover {
  background: var(--colors-accent);
  color: var(--colors-on-accent);
}

.pill-chev {
  flex: none;
  transition: transform var(--motion-durations-fast) var(--motion-easing-standard);
}

.pill-toggle[aria-expanded="true"] .pill-chev {
  transform: rotate(180deg);
}

/* Sample <button> elements using the shared .btn styles: reset the UA button
   border (a reset, not a divider); the secondary variant keeps the existing
   design-system outline. */
button.btn { border: 0; }
button.btn--secondary { border: 2px solid var(--colors-accent); }

/* ---- Frosted mega panels (desktop only; JS also closes them below 768px) ---- */

.mega-blur {
  display: none;
  position: fixed;
  inset: 0;
  z-index: 60;
  background: color-mix(in srgb, var(--colors-tile) 38%, transparent);
  backdrop-filter: blur(16px) saturate(1.3);
  -webkit-backdrop-filter: blur(16px) saturate(1.3);
}

.mega-panel {
  display: none;
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 70;
  background: color-mix(in srgb, var(--colors-bg) 94%, transparent);
  backdrop-filter: blur(20px) saturate(1.4);
  -webkit-backdrop-filter: blur(20px) saturate(1.4);
  box-shadow: var(--shadows-raised);
}

.mega-inner {
  display: flex;
  flex-wrap: wrap;
  gap: 32px 40px;
  max-width: var(--spacing-wrap);
  margin: 0 auto;
  padding: 96px 40px 40px;
}


.mega-col {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  min-width: 190px;
}

.mega-col--lead {
  min-width: 280px;
}

.mega-label {
  margin: 0 0 8px;
  font-family: var(--fonts-sans);
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--colors-gray);
}

.mega-link {
  color: var(--colors-ink);
  font-family: var(--fonts-sans);
  font-size: 1.75rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.25;
  text-decoration: none;
  transition: color var(--motion-durations-fast) var(--motion-easing-standard);
}

.mega-link:hover {
  color: var(--colors-accent);
}

.mega-sub {
  color: var(--colors-ink);
  font-family: var(--fonts-sans);
  font-size: 0.95rem;
  font-weight: 600;
  line-height: 1.45;
  text-decoration: none;
  transition: color var(--motion-durations-fast) var(--motion-easing-standard);
}

.mega-sub:hover {
  color: var(--colors-accent);
  text-decoration-line: underline;
}

/* ---- Burger (mobile, base layout) ---- */

.burger {
  grid-column: 3;
  justify-self: end;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  appearance: none;
  border: 0;
  background: transparent;
  border-radius: var(--radius-control);
  color: var(--colors-ink);
  cursor: pointer;
  transition: color var(--motion-durations-fast) var(--motion-easing-standard);
}

.burger:hover {
  color: var(--colors-accent);
}

.burger[aria-expanded="true"] .burger-open {
  display: none;
}

.burger[aria-expanded="false"] .burger-close {
  display: none;
}

/* ---- Mobile menu panel: out of the tab order when closed via visibility ---- */

.mobile-menu {
  display: block;
  position: absolute;
  left: 0;
  right: 0;
  top: 100%;
  max-height: calc(100vh - 72px);
  overflow-y: auto;
  background: var(--colors-menu-bg);
  box-shadow: var(--shadows-raised);
  visibility: hidden;
}

.mobile-menu.mobile-menu--open {
  visibility: visible;
}

.mobile-menu-label {
  margin: 16px var(--spacing-gutter) 6px;
  font-family: var(--fonts-sans);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--colors-gray);
}

.mobile-menu-list {
  list-style: none;
  margin: 0;
  padding: 0 0 8px;
  display: flex;
  flex-direction: column;
}

.mobile-menu-list a {
  display: flex;
  align-items: center;
  min-height: 48px;
  padding: 0 var(--spacing-gutter);
  color: var(--colors-ink);
  font-family: var(--fonts-sans);
  font-size: 1.02rem;
  text-decoration: none;
  transition: background-color var(--motion-durations-fast) var(--motion-easing-standard);
}

.mobile-menu-list a:hover {
  background: var(--colors-tile);
}

.mobile-menu-list a[aria-current="page"] {
  color: var(--colors-accent);
  font-weight: 600;
}

/* ---- Toast region: fixed, never intercepts pointer events itself ---- */

.toast-region {
  position: fixed;
  left: 16px;
  right: 16px;
  bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  z-index: 90;
  display: flex;
  flex-direction: column;
  gap: 12px;
  pointer-events: none;
}

.toast-region > * {
  pointer-events: auto;
}

.toast {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 14px 16px;
  border-radius: var(--radius-card);
  background: var(--colors-ink);
  color: var(--colors-on-accent);
  box-shadow: var(--shadows-raised);
  pointer-events: auto;
}

.toast-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: var(--radius-pill);
  background: color-mix(in srgb, var(--colors-on-accent) 18%, transparent);
  color: var(--colors-on-accent);
}

.toast--success .toast-icon,
.toast--error .toast-icon {
  background: var(--colors-accent);
  color: var(--colors-on-accent);
}

.toast-text {
  min-width: 0;
}

.toast-title {
  margin: 0;
  font-family: var(--fonts-sans);
  font-size: 0.95rem;
  font-weight: 700;
}

.toast-body {
  margin: 2px 0 0;
  font-family: var(--fonts-sans);
  font-size: 0.88rem;
  line-height: 1.4;
  color: color-mix(in srgb, var(--colors-on-accent) 82%, transparent);
}

.toast-dismiss {
  flex: none;
  margin-left: auto;
  padding: 4px 6px;
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--colors-on-accent);
  border-radius: var(--radius-control);
  cursor: pointer;
  transition: background-color var(--motion-durations-fast) var(--motion-easing-standard);
}

.toast-dismiss:hover {
  background: color-mix(in srgb, var(--colors-on-accent) 16%, transparent);
}

/* ---- Generic dropdown menu ---- */

.menu-wrap {
  position: relative;
  display: inline-block;
}

.menu-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 10px 20px;
  appearance: none;
  border: 0;
  background: var(--colors-cream);
  border-radius: var(--radius-pill);
  color: var(--colors-accent);
  font-family: var(--fonts-sans);
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color var(--motion-durations-fast) var(--motion-easing-standard),
    color var(--motion-durations-fast) var(--motion-easing-standard);
}

.menu-toggle:hover {
  background: var(--colors-accent);
  color: var(--colors-on-accent);
}

.menu-chev {
  flex: none;
  transition: transform var(--motion-durations-fast) var(--motion-easing-standard);
}

.menu-toggle[aria-expanded="true"] .menu-chev {
  transform: rotate(180deg);
}

.dropdown-menu {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  z-index: 85;
  min-width: 220px;
  margin: 0;
  padding: 8px;
  list-style: none;
  background: var(--colors-surface);
  border-radius: var(--radius-card);
  box-shadow: var(--shadows-raised);
}

.dropdown-menu li {
  margin: 0;
  padding: 0;
}

.dropdown-menu a {
  display: flex;
  align-items: center;
  min-height: 44px;
  padding: 8px 14px;
  white-space: nowrap;
  border-radius: var(--radius-control);
  color: var(--colors-ink);
  font-family: var(--fonts-sans);
  font-size: 0.95rem;
  text-decoration: none;
  transition:
    background-color var(--motion-durations-fast) var(--motion-easing-standard),
    color var(--motion-durations-fast) var(--motion-easing-standard);
}

.dropdown-menu a:hover,
.dropdown-menu a:focus {
  background: var(--colors-cream);
  color: var(--colors-accent);
}

/* ---- Footer (flat band, v50 copy of the Phase 1 editorial footer) ---- */

.site-footer {
  background: var(--colors-footer-bg);
  color: var(--colors-footer-text);
  padding: var(--spacing-section-pad) var(--spacing-gutter);
}

.footer-grid {
  display: grid;
  grid-template-columns: 1.4fr 1fr 1fr 1fr;
  gap: 40px var(--spacing-gutter);
  max-width: var(--spacing-wrap);
  margin: 0 auto;
  padding-bottom: 36px;
}

.footer-brand {
  min-width: 0;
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
  margin: 0 0 14px;
  font-family: var(--fonts-sans);
  font-size: var(--type-kicker);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--colors-footer-muted);
}

.footer-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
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

.footer-list a:hover {
  color: var(--colors-accent);
}

.footer-sources {
  margin: 0;
  color: var(--colors-footer-text);
  font-size: var(--type-small);
}

.footer-note {
  max-width: var(--spacing-wrap);
  margin: 0 auto;
  color: var(--colors-footer-muted);
  font-size: var(--type-small);
}

@media (max-width: 767px) {
  .footer-grid {
    grid-template-columns: 1fr 1fr;
  }
}

/* ---- Desktop: at 768px and up show pill + sidebar + mega, hide burger + mobile panel ---- */

@media (min-width: 768px) {
  .site--app .app {
    grid-template-columns: 250px minmax(0, 1fr);
  }

  .sidebar {
    display: flex;
  }

  .site-header-inner {
    grid-template-columns: 1fr auto 1fr;
    gap: var(--spacing-gutter);
    padding-top: 12px;
    padding-bottom: 12px;
  }

  .site--app .site-header-brand {
    display: none;
  }

  .pill-nav {
    display: block;
  }

  .burger {
    display: none;
  }

  .mobile-menu {
    display: none;
  }

  .mega-blur {
    display: block;
  }

  .mega-panel {
    display: block;
  }

  .toast-region {
    left: auto;
    right: 24px;
    bottom: 24px;
    max-width: min(420px, calc(100vw - 48px));
  }
}

/* ---- Narrow desktop: sidebar column narrows to 220px through 1119px ---- */

@media (min-width: 768px) and (max-width: 1119px) {
  .site--app .app {
    grid-template-columns: 220px minmax(0, 1fr);
  }

  /* Compact pill so the 5 items fit beside the 220px sidebar from 768px up. */
  .pill-list { gap: 2px; padding: 4px; }
  .pill-item { gap: 4px; padding: 8px 10px; font-size: 0.86rem; }
  .pill-chev { width: 14px; height: 14px; }

  /* Public header: the wordmark cannot collide with the centred pill between
     768px and 959px, so only the logo shows there (the link keeps aria-label). */
  .site--public .site-header-brand span { display: none; }
  .site--public .site-header-brand { gap: 8px; }

  .mega-inner { padding-left: calc(220px + 32px); }
}

@media (min-width: 960px) and (max-width: 1119px) {
  .site--public .site-header-brand span { display: block; }
}

@media (min-width: 1120px) {
  .mega-inner { padding-left: calc(250px + 40px); padding-right: 48px; gap: 40px 48px; }
}
`;

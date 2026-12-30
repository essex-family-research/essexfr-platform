/**
 * V50 shell stylesheet (inline in `<style>` alongside designCss()).
 *
 * Menubar v11: the header/pill/mega/mobile-menu rules moved to the shared
 * MENUBAR_CSS (src/shell/menubar-css.ts) — this sheet keeps the app frame,
 * sidebar, toast, generic dropdown and footer.
 *
 * Hard rules, enforced by shell-css.test.ts:
 * - Colour only via `var(--...)` tokens from src/design/tokens.ts; `transparent`,
 *   `currentColor`, `inherit` and `color-mix(in srgb, var(...) N%, transparent)`
 *   are the only non-token colour forms. No hex, rgb/hsl(), or named colours.
 * - No divider declarations: separation is background colour only. Focus
 *   outlines come from the global `:focus-visible` rule in designCss().
 * - Motion is transition-only (designCss() disables both under
 *   prefers-reduced-motion); no keyframe animations, no external assets.
 * - Breakpoint: 1119px (sidebar column 220px instead of 250px); 768px keeps
 *   the desktop sidebar + toast anchoring flips (the menubar owns its own
 *   980/760/480 breakpoints).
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

/* Sample <button> elements using the shared .btn styles: reset the UA button
   border (a reset, not a divider); the secondary variant keeps the existing
   design-system outline. */
button.btn { border: 0; }
button.btn--secondary { border: 2px solid var(--colors-accent); }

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

/* ---- Footer (flat band, v50 copy of the Phase 1 editorial footer) ----
   Horizontal inset lives on .wrap (1280/22 container standard); the band
   itself is full-bleed. */

.site-footer {
  background: var(--colors-footer-bg);
  color: var(--colors-footer-text);
  padding: var(--spacing-section-pad) 0;
}

.footer-grid {
  display: grid;
  grid-template-columns: 1.4fr 1fr 1fr 1fr;
  gap: 40px var(--spacing-gutter);
  /* .wrap (1280/22 container standard) supplies max-width + side padding. */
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
  color: var(--colors-footer-muted);
  font-size: var(--type-small);
}

@media (max-width: 767px) {
  .footer-grid {
    grid-template-columns: 1fr 1fr;
  }
}

/* ---- Desktop: at 768px and up show the app sidebar + anchor the toast ---- */

@media (min-width: 768px) {
  .site--app .app {
    grid-template-columns: 250px minmax(0, 1fr);
  }

  .sidebar {
    display: flex;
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
}
`;

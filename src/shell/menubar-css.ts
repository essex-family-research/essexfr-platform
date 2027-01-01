/**
 * Shared Design System chrome stylesheets + the thin platform layout adapter.
 *
 * The canonical Menubar CSS, Footer CSS and design tokens are pinned generated
 * artifacts (`src/generated/design-system/`); they are never edited here.
 * `MENUBAR_CSS` = canonical `menubar.css` followed by the platform-only
 * layout integration rules (fixed-bar offsets for the app sidebar/dashboard
 * sheets, page padding standard, page-behind blur hook for `menu-open`, the
 * dashboard burger breakpoint, the real POST sign-out button and the mobile
 * panel research/admin groups). `FOOTER_CSS` is the canonical Footer sheet.
 * `TOKENS_CSS` emits the canonical `tokens.json` custom properties as `:root`
 * so every `var(--efr-*)` the shared sheets reference resolves on platform.
 */

import tokensArtifact from "../generated/design-system/tokens.json";
import {
  footerCss,
  menubarCss,
} from "../generated/design-system/adapters/worker.mjs";

interface TokenRecord {
  cssVar: string;
  value: string;
}

const TOKEN_GROUPS = (tokensArtifact as unknown as {
  tokens: Record<string, Record<string, TokenRecord>>;
}).tokens;

function buildTokensCss(): string {
  const vars = new Map<string, string>();
  for (const group of Object.values(TOKEN_GROUPS)) {
    for (const token of Object.values(group)) {
      vars.set(token.cssVar, token.value);
    }
  }
  const declarations = [...vars.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([name, value]) => `  ${name}: ${value};`)
    .join("\n");
  return `/* Shared Design System tokens (generated from the pinned tokens.json) */\n:root {\n${declarations}\n}\n`;
}

export const TOKENS_CSS = buildTokensCss();

/** Canonical shared Footer styles (pinned footer.css). */
export const FOOTER_CSS = footerCss;

/**
 * Platform-only integration rules injected AFTER the canonical menubar.css so
 * the platform app frame, sidebar, dashboard and discover layouts keep working
 * under the canonical fixed 52px `.site-header`.
 */
export const PLATFORM_MENUBAR_CSS = `[hidden] { display: none !important; }

/* ---- fixed canonical bar: offset the platform app frame ---- */

body {
  padding-top: calc(var(--efr-menubar-height) + env(safe-area-inset-top, 0px));
}

main {
  transition: filter 0.35s ease, transform 0.35s ease;
  transform-origin: 50% 0;
}

/* Canonical behaviour adds body.menu-open while any menu is open. */
body.menu-open main {
  filter: blur(16px) saturate(1.35);
  transform: scale(1.04);
}

html:has(body.menu-open),
body.menu-open {
  overflow-x: clip;
}

.app {
  min-height: calc(100vh - var(--efr-menubar-height) - env(safe-area-inset-top, 0px));
}

body.auth-shell .app,
body.auth-shell .app-main {
  min-height: calc(100dvh - var(--efr-menubar-height) - env(safe-area-inset-top, 0px));
}

.sidebar {
  top: calc(var(--efr-menubar-height) + env(safe-area-inset-top, 0px));
  height: calc(100vh - var(--efr-menubar-height) - env(safe-area-inset-top, 0px));
}

.dash-frame {
  min-height: calc(100vh - var(--efr-menubar-height) - env(safe-area-inset-top, 0px));
  min-height: calc(100dvh - var(--efr-menubar-height) - env(safe-area-inset-top, 0px));
}

.dash-side {
  top: calc(var(--efr-menubar-height) + var(--safe-top, 0px));
  height: calc(100vh - var(--efr-menubar-height) - var(--safe-top, 0px));
  height: calc(100dvh - var(--efr-menubar-height) - var(--safe-top, 0px));
}

.dash-mobilebar {
  top: calc(var(--efr-menubar-height) + var(--safe-top, 0px));
}

.dash-drawer {
  top: calc(var(--efr-menubar-height) + var(--safe-top, 0px));
}

/* Skip link lands below the fixed bar when focused (bar z-index 100). */
body .skip-link:focus {
  top: calc(var(--efr-menubar-height) + env(safe-area-inset-top, 0px) + 8px);
}

/* ---- page padding standard (22px desktop / 16px <=760 below the bar) ---- */

main:not(.dash-content) > :first-child {
  padding-top: 22px;
}

main:not(.dash-content) > :last-child {
  padding-bottom: 22px;
}

.dash-content {
  padding-top: 22px;
  padding-bottom: 22px;
}

.dash-content:not(.dash-content--wide) {
  padding-left: 22px;
  padding-right: 22px;
}

.dash-content:not(.dash-content--wide) .dash-wrap {
  margin: 0;
}

main.dash-content > .dash-wrap > :first-child {
  padding-top: 0;
}

@media (max-width: 760px) {
  main:not(.dash-content) > :first-child { padding-top: 16px; }
  main:not(.dash-content) > :last-child { padding-bottom: 16px; }
  .dash-content { padding-top: 16px; padding-bottom: 16px; }
  .dash-content:not(.dash-content--wide) { padding-left: 16px; padding-right: 16px; }
}

/* ---- dashboard chrome: burger below 1024px replaces the retired mobile bar ---- */

@media (max-width: 1023px) {
  .site-header--dash .burger { display: flex; }
}

/* ---- canonical mobile panel: platform scroll + auth visibility fix ----
   The canonical sheet hides every .signin/.cta inside an authenticated
   header; scope the mobile panel auth links back on so signed-in users keep
   Profile + Sign Out on phones/tablets. */

#mega-mobile {
  max-height: calc(100vh - var(--efr-menubar-height));
  overflow-y: auto;
}

.site-header[data-session-state='authenticated'] .mega .mm-auth .signin,
.site-header[data-session-state='authenticated'] .mega .mm-auth .cta,
body.logged .site-header .mega .mm-auth .signin,
body.logged .site-header .mega .mm-auth .cta {
  display: inline-block;
}

/* ---- platform real POST sign-out inside the canonical account mega ---- */

.site-header .site-signout {
  margin: 0;
}

.site-header .site-signout-btn {
  display: block;
  width: 100%;
  font-family: inherit;
  font-size: 15px;
  font-weight: 500;
  padding: 5px 0;
  color: inherit;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}

.site-header .site-signout-btn:hover {
  color: var(--efr-color-accent-hover);
}

.site-header .site-signout--cta {
  margin: 0;
  flex: none;
}

.site-header button.cta {
  border: 0;
  font-family: inherit;
  cursor: pointer;
}

/* ---- current section/link emphasis inside the canonical panels ---- */

.site-header .mega .small a[aria-current],
.site-header .mega .mm-auth a[aria-current] {
  font-weight: 600;
}

@media (prefers-reduced-motion: reduce) {
  main { transition: none; }
}
`;

/** Canonical menubar.css + platform-only layout integration rules. */
export const MENUBAR_CSS = `${menubarCss}\n\n${PLATFORM_MENUBAR_CSS}`;

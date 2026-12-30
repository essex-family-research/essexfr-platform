/**
 * MENUBAR_CSS — the menubar v11 mockup (`menubar-v11.html`) translated rule
 * for rule, plus the shared page-padding standard. Literal mockup values are
 * the single source here (like GUEST_CSS): this sheet is NOT part of
 * SHELL_CSS, so the shell-css.ts token-only colour rule is untouched.
 *
 * Accent: red #9d1628 (from the logo) replaces the old burgundy IN MENUBAR
 * SCOPE ONLY — every selector below lives under .mb-* / body.mb-open, or is a
 * documented page-standard rule (body offset, first/last-child padding,
 * sidebar/drawer top offsets) needed to integrate a fixed 52px bar without
 * breaking the existing layouts.
 *
 * Injected LAST in every menubar page's single <style> block so the standard
 * rules win over page sheets at equal specificity (rollback/legacy pages
 * never include it — Phase 1 output stays byte-identical).
 */
export const MENUBAR_CSS = `[hidden] { display: none !important; }

/* ---- fixed 52px frosted bar (mockup .top/.bar/.barInner) ---- */

.mb-top {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
}

.mb-bar {
  background: rgba(251, 251, 253, 0.92);
  -webkit-backdrop-filter: saturate(180%) blur(20px);
  backdrop-filter: saturate(180%) blur(20px);
}

.mb-bar-inner {
  max-width: 1280px;
  margin: 0 auto;
  height: 52px;
  padding: 0 22px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: clamp(28px, 5vw, 72px);
}

.mb-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
  font-weight: 600;
  font-size: 16px;
  white-space: nowrap;
  color: #1d1d1f;
  text-decoration: none;
}

.mb-logo {
  width: 36px;
  height: 36px;
  display: block;
}

/* ---- centre nav ---- */

.mb-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: 1 1 auto;
  max-width: 560px;
  min-width: 0;
  margin: 0 auto;
}

.mb-nav a,
.mb-nav button {
  font-family: inherit;
  font-size: 14px;
  line-height: 1;
  padding: 8px 4px;
  white-space: nowrap;
  color: #1d1d1f;
  background: none;
  border: 0;
  cursor: pointer;
  text-decoration: none;
  transition: color 0.15s ease;
}

.mb-nav a:hover,
.mb-nav button:hover {
  color: #9d1628;
}

.mb-nav .current {
  font-weight: 600;
}

/* ---- right: guest actions or logged-in avatar ---- */

.mb-account {
  flex: none;
  display: flex;
  align-items: center;
  gap: 16px;
}

.mb-signin {
  font-size: 14px;
  white-space: nowrap;
  color: #1d1d1f;
  text-decoration: none;
}

.mb-signin:hover {
  color: #9d1628;
}

.mb-cta {
  display: inline-block;
  background: #9d1628;
  color: #fff;
  font-weight: 600;
  font-size: clamp(12px, 3.4vw, 14px);
  line-height: 1;
  white-space: nowrap;
  padding: 9px clamp(12px, 3vw, 18px);
  border-radius: 999px;
  text-decoration: none;
}

.mb-avatarbtn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 2px;
  background: none;
  border: 0;
  cursor: pointer;
}

.mb-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: #000;
  color: #fff;
  display: grid;
  place-items: center;
  flex: none;
}

.mb-tri {
  width: 0;
  height: 0;
  border-left: 5px solid transparent;
  border-right: 5px solid transparent;
  border-top: 6px solid #000;
  flex: none;
}

.mb-burger {
  display: none;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  background: none;
  border: 0;
  border-radius: 12px;
  color: #1d1d1f;
  cursor: pointer;
}

.mb-burger[aria-expanded="true"] .mb-burger-open { display: none; }
.mb-burger[aria-expanded="false"] .mb-burger-close { display: none; }

/* Menubar focus ring: one visible #9d1628 ring on every bar control. */
.mb-top :focus-visible {
  outline: 2px solid #9d1628;
  outline-offset: 2px;
}

/* ---- full-width frosted mega (Collections / Mysteries / Account) ---- */

.mb-mega {
  position: absolute;
  left: 0;
  right: 0;
  top: 52px;
  background: rgba(251, 251, 253, 0.96);
  -webkit-backdrop-filter: saturate(180%) blur(24px);
  backdrop-filter: saturate(180%) blur(24px);
  opacity: 0;
  visibility: hidden;
  transform: translateY(-10px);
  transition: opacity 0.3s ease, transform 0.3s ease, visibility 0.3s;
}

.mb-mega.open {
  opacity: 1;
  visibility: visible;
  transform: none;
}

.mb-mega-inner {
  max-width: 1280px;
  margin: 0 auto;
  padding: 36px 22px 52px;
  display: grid;
  grid-template-columns: 1.15fr 0.85fr 1fr;
  gap: clamp(28px, 5vw, 56px);
}

.mb-kicker {
  color: #6e6e73;
  font-size: 13px;
  margin: 0 0 14px;
}

.mb-big {
  display: block;
  font-size: 27px;
  font-weight: 600;
  line-height: 1.3;
  padding: 4px 0;
  letter-spacing: -0.01em;
  color: #1d1d1f;
  text-decoration: none;
}

.mb-big:hover,
.mb-small:hover {
  color: #9d1628;
}

.mb-small {
  display: block;
  font-size: 15px;
  font-weight: 500;
  padding: 5px 0;
  color: #1d1d1f;
  text-decoration: none;
  background: none;
  border: 0;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}

.mb-handle {
  color: #6e6e73;
  font-size: 15px;
  margin-top: 4px;
}

.mb-signout {
  margin: 0;
}

/* ---- full-width mobile burger panel ---- */

.mb-mobile {
  position: absolute;
  left: 0;
  right: 0;
  top: 52px;
  background: rgba(251, 251, 253, 0.96);
  -webkit-backdrop-filter: saturate(180%) blur(24px);
  backdrop-filter: saturate(180%) blur(24px);
  opacity: 0;
  visibility: hidden;
  transform: translateY(-10px);
  transition: opacity 0.3s ease, transform 0.3s ease, visibility 0.3s;
  max-height: calc(100vh - 52px);
  overflow-y: auto;
}

.mb-mobile.open {
  opacity: 1;
  visibility: visible;
  transform: none;
}

.mb-mobile-inner {
  max-width: 1280px;
  margin: 0 auto;
  padding: 24px 22px 36px;
}

.mb-panel-label {
  margin: 18px 0 4px;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: #6e6e73;
}

.mb-mobile-inner > .mb-panel-label:first-child {
  margin-top: 0;
}

.mb-panel-link {
  display: flex;
  align-items: center;
  min-height: 44px;
  padding: 4px 0;
  font-size: 17px;
  color: #1d1d1f;
  text-decoration: none;
}

.mb-panel-link:hover {
  color: #9d1628;
}

.mb-panel-link--sub {
  padding-left: 16px;
  font-size: 15.5px;
}

.mb-panel-link.current {
  font-weight: 600;
}

/* ---- page behind: blur + scale while any dropdown or the panel is open
       (mockup body.menu-open main; scoped to body.mb-open) ---- */

body {
  padding-top: calc(52px + env(safe-area-inset-top, 0px));
}

main {
  transition: filter 0.35s ease, transform 0.35s ease;
  transform-origin: 50% 0;
}

body.mb-open main {
  filter: blur(16px) saturate(1.35);
  transform: scale(1.04);
}

/* The 1.04 scale overflows the viewport horizontally while open — clip at
   BOTH roots (body propagates to the viewport; html clips its own scrollable
   overflow) so overflow-x stays 0 in either measurement. */
body.mb-open,
html.mb-open {
  overflow-x: clip;
}

/* ---- layout offsets: the fixed bar replaces the in-flow header ---- */

.app {
  min-height: calc(100vh - 52px - env(safe-area-inset-top, 0px));
}

body.auth-shell .app,
body.auth-shell .app-main {
  min-height: calc(100dvh - 52px - env(safe-area-inset-top, 0px));
}

.sidebar {
  top: calc(52px + env(safe-area-inset-top, 0px));
  height: calc(100vh - 52px - env(safe-area-inset-top, 0px));
}

.dash-frame {
  min-height: calc(100vh - 52px - env(safe-area-inset-top, 0px));
  min-height: calc(100dvh - 52px - env(safe-area-inset-top, 0px));
}

.dash-side {
  top: calc(52px + var(--safe-top, 0px));
  height: calc(100vh - 52px - var(--safe-top, 0px));
  height: calc(100dvh - 52px - var(--safe-top, 0px));
}

.dash-mobilebar {
  top: calc(52px + var(--safe-top, 0px));
}

.dash-drawer {
  top: calc(52px + var(--safe-top, 0px));
}

/* Skip link lands below the fixed bar when focused (bar z-index 100). */
body .skip-link:focus {
  top: calc(52px + env(safe-area-inset-top, 0px) + 8px);
}

/* ---- page padding standard (Michael supplement 2026-12-30):
   container = 1280px max + 22px side padding (16px <=760) comes from
   .wrap / .mb-bar-inner; page-shell top/bottom = 22px desktop / 16px mobile
   measured below the 52px bar. Hero/card internal spacing untouched: only
   the FIRST and LAST children of the main landmark carry the page-shell
   padding, and the dashboard content column repeats it (its .dash-wrap is
   the only child of main, so its own first section must not add the top pad
   twice). ---- */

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

/* Narrow dashboard pages (Profile & settings): the 840px column keeps its
   width but its LEFT edge aligns with the container edge (supplement: "if a
   prose column is narrower, its left edge still aligns with the container
   left edge; report prose width separately"). */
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

/* ---- responsive (mockup breakpoints 980 / 760 / 480) ---- */

@media (max-width: 980px) {
  .mb-brand span { display: none; }
}

/* Mockup keeps the megas openable <=760 (it only hides nav) and collapses
   .megaInner to ONE column — the account avatar tap must open a real,
   visible full-width account menu on phones, never blur a hidden panel. */
@media (max-width: 760px) {
  .mb-nav { display: none; }
  .mb-burger { display: inline-flex; }
  .mb-bar-inner { gap: 12px; padding: 0 16px; }
  .mb-mega-inner { grid-template-columns: 1fr; gap: 26px; padding: 28px 22px 40px; }
}

/* Dashboard pages (mb-top--dash) replace the retired .dash-mobilebar: its
   burger opened the research drawer below 1024px, so the ONE menubar burger
   (whose panel now carries Discover / My research / Write / Settings plus
   the nav + mega lead links) also shows below 1024px there — the width the
   dashboard sidebar is hidden. Shell/guest pages keep the mockup 760 flip. */
@media (max-width: 1023px) {
  .mb-top--dash .mb-burger { display: inline-flex; }
}

@media (max-width: 480px) {
  .mb-brand { font-size: 15px; gap: 8px; }
  .mb-logo { width: 32px; height: 32px; }
  .mb-account { gap: 10px; }
  .mb-signin { font-size: 13px; }
  .mb-cta { padding: 8px 12px; }
}

@media (prefers-reduced-motion: reduce) {
  main { transition: none; }
  .mb-mega, .mb-mobile { transition: none; }
}
`;

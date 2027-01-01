/**
 * Dashboard shell stylesheet (contract part A, mockup `mockup/index.css` +
 * `mockup/App.tsx` translated to plain CSS — sizes/colours/spacing copied 1:1).
 *
 * Structure emitted by renderDashboardPage:
 * - .dash-frame: desktop sidebar column (.dash-side, sticky, 260px, collapses
 *   to 84px via .is-collapsed) + .dash-main column (min-width 0, no h-overflow).
 * - .dash-mobilebar: sticky frosted bar, <1024px only (burger + avatar, no logo).
 * - .dash-drawer/.dash-overlay: 280px left drawer + scrim, <1024px only.
 * - .dash-menu: 280px / radius 16 account menu (View Profile, Notifications
 *   with a genuinely empty panel, Sign Out). No badges anywhere.
 *
 * Brand-free by default (V50-04 M3): no .dash-logo anywhere — the sidebar,
 * drawer and mobile bar carry no logo/brand name, Discover sits on the top
 * row level with the wrap button, the collapsed 84px rail is icons-only with
 * the wrap button visually hidden, and the profile is ONE button
 * (avatar + name + handle) pinned to the sidebar foot.
 *
 * The mockup is Tailwind-based, so this file also carries the preflight-style
 * base (box-sizing, zeroed heading/paragraph margins, link/button resets) that
 * the B/C/D panel stylesheets build on — they assume the mockup's base.
 * Colours are the exact mockup tokens (hex literals are required by the
 * contract here, unlike src/shell/shell-css.ts which is token-only).
 */

export const DASHBOARD_CSS = `[hidden] { display: none !important; }

/* Visually hidden context line for the desktop profile button: the button
   derives its accessible name from its OWN content (WCAG 2.5.3 / axe
   label-content-name-mismatch cannot be satisfied by an aria-label whose
   whitespace normalisation differs from the content's). */
.dash-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }

:root {
  --paper: #f5f5f7;
  --surface: #ffffff;
  --ink: #1d1d1f;
  --muted: #6e6e73;
  --line: #e4e4e9;
  --wine: #7f1028;
  --wine-deep: #5c0a1d;
  --wine-soft: #f7e8ec;
  --field: #f5f5f7;
  --green: #34c759;
  --safe-top: env(safe-area-inset-top, 0px);
  --dash-font: -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Segoe UI", "Helvetica Neue", sans-serif;
}

*, *::before, *::after { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body {
  margin: 0;
  padding-top: var(--safe-top);
  background: var(--paper);
  color: var(--ink);
  font-family: var(--dash-font);
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
  overflow-x: clip;
}
::selection { background: var(--wine); color: #fff; }
h1, h2, h3, h4, p, figure { margin: 0; }
a { color: inherit; text-decoration: none; }
/* Signed-in CONTENT pages (src/dashboard/content.ts) inject a document-wide
   "a { text-decoration: underline }" AFTER this stylesheet so inline links in
   prose keep the underline axe's link-in-text-block expects. The shell chrome
   is not prose: these class selectors outrank that bare element rule
   regardless of injection order, so nav/menu/brand links stay clean. */
.dash-nav-link,
.dash-menu-item,
.dash-profile-btn,
.dash-avatar-btn,
.dash-iconbtn,
.skip-link { text-decoration: none; }
img, svg { display: block; }
button {
  background: none;
  border: 0;
  padding: 0;
  color: inherit;
  font: inherit;
  cursor: pointer;
  text-align: inherit;
}
input, textarea, select { font: inherit; color: inherit; }
:focus-visible { outline: 2px solid var(--wine); outline-offset: 2px; }
/* ROOT CAUSE of the sidebar looking different on Discover / My research /
   Write / Editor than on Profile & settings: signed-in CONTENT pages
   (src/dashboard/content.ts) append the public design system AFTER this
   stylesheet, and its bare element rules (body font-family/size/line-height,
   p margins, img, :focus-visible) are meant for the content column but also
   cascade into the shell chrome — different font stack, 1.65 line-height,
   1em paragraph gaps and a lowered avatar on those pages only. The chrome
   re-asserts its own base with class specificity, which outranks those later
   bare element selectors regardless of injection order, so the SAME sidebar /
   drawer / mobile bar / account menu renders identically on every dashboard
   page and matches Profile & settings pixel-for-pixel. */
.dash-side,
.dash-side-inner,
.dash-drawer,
.dash-mobilebar,
.dash-menu {
  font-family: var(--dash-font);
  font-size: 16px;
  line-height: normal;
  color: var(--ink);
  overflow-wrap: normal;
  -webkit-text-size-adjust: auto;
  text-size-adjust: auto;
}
.dash-side-inner p,
.dash-drawer p,
.dash-mobilebar p,
.dash-menu p { margin: 0; }
.dash-side-inner img,
.dash-drawer img,
.dash-mobilebar img,
.dash-menu img { max-width: none; height: auto; }
.dash-side-inner :focus-visible,
.dash-drawer :focus-visible,
.dash-mobilebar :focus-visible,
.dash-menu :focus-visible { outline: 2px solid var(--wine); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition-duration: 0.01ms !important; }
}

/* ---- skip link ---- */

.skip-link {
  position: absolute;
  left: -9999px;
  top: 0;
  z-index: 100;
}
.skip-link:focus {
  left: 8px;
  top: calc(var(--safe-top) + 8px);
  background: var(--surface);
  color: var(--ink);
  padding: 8px 14px;
  border-radius: 10px;
  box-shadow: 0 12px 32px -8px rgba(0, 0, 0, 0.25);
}

/* ---- frame ---- */

.dash-frame {
  display: flex;
  min-height: 100vh;
  min-height: 100dvh;
  /* ROOT CAUSE of the gray strip below the sidebar: the sidebar column is
     viewport-tall + sticky, so on any page taller than the viewport the frame
     showed through beneath it as the body grey. Painting the frame the
     sidebar's own white keeps that strip the sidebar surface — no gray gap
     below the sidebar on any page height, scroll position or full-page capture.
     .dash-main re-paints the paper grey so the content column looks identical. */
  background: var(--paper);
}

.dash-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: var(--paper);
}

.dash-content {
  flex: 1 0 auto;
  min-width: 0;
  padding: 20px 16px 64px;
}

.dash-wrap {
  margin: 0 auto;
  width: 100%;
  max-width: 840px;
}

@media (min-width: 640px) {
  .dash-content { padding-left: 32px; padding-right: 32px; }
}

@media (min-width: 1024px) {
  /* mockup lg:px-12 lg:pt-8 */
  .dash-content { padding: 32px 48px 64px; }
}

/* Wide content pages (Discover / My research / Write / blog article): drop the
   840px column and the content padding so the page's own full-bleed
   .page-section + .wrap (1120px) layout renders edge-to-edge exactly as it did
   in the public shell — only the dashboard sidebar is added. Declared AFTER the
   padding media queries so it wins at equal specificity. */
.dash-content--wide { padding: 0; }
.dash-wrap--wide { max-width: none; }

/* ---- desktop sidebar (>=1024px) ---- */

.dash-side {
  display: none;
}

@media (min-width: 1024px) {
  .dash-side {
    display: block;
    position: sticky;
    top: var(--safe-top);
    z-index: 30;
    align-self: flex-start;
    width: 264px;
    flex: 0 0 264px;
    /* ROOT CAUSE of the gray gap below the sidebar: this box was a lone
       calc(100dvh - safe-top), so any environment where dvh is unsupported
       treats the whole declaration as invalid, drops the height to auto and
       collapses the sidebar to its content — avatar unpinned, gray showing
       below. The 100vh pass first guarantees a viewport-tall sidebar
       everywhere; 100dvh refines it to the dynamic viewport where available.
       The column is viewport-tall + sticky (top-anchored, avatar at its foot),
       which is exactly the box the contract measures against innerHeight. */
    height: calc(100vh - var(--safe-top));
    height: calc(100dvh - var(--safe-top));
    /* Admin v26 (mockup v23, sidebar motion): slow, smooth expand/collapse —
       0.5s cubic-bezier(.22,1,.36,1) on the width transition. The global
       prefers-reduced-motion override (transition-duration 0.01ms) still wins. */
    transition: width 0.5s cubic-bezier(0.22, 1, 0.36, 1),
      flex-basis 0.5s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .dash-side.is-collapsed {
    width: 84px;
    flex: 0 0 84px;
  }
}

.dash-side-inner {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 18px 14px 14px;
  background: var(--paper);
  border-right: 0;
}

/* wrap/close row — brand-free: the row carries ONLY the wrap (collapse) or
   drawer close control. The first nav item (Discover) is the top line of the
   sidebar, level with this control, on every signed-in page (V50-04 M3). */

.dash-brand {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4px;
}

.dash-collapse-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #fff;
  color: var(--ink);
  box-shadow: var(--shadow-nav, 0 1px 2px rgba(0, 0, 0, 0.04), 0 8px 28px rgba(0, 0, 0, 0.05));
  transition: background 0.15s ease, color 0.15s ease;
}
.dash-collapse-btn:hover { background: #fff; color: #8b071c; }

.dash-side.is-collapsed .dash-brand {
  flex-direction: column;
  justify-content: flex-start;
  gap: 12px;
}
/* Mockup parity (.side.mini .collapse { display: none }): the wrap/collapse
   button is VISIBLE only while the sidebar is expanded. While collapsed it is
   kept in the DOM but visually hidden (1px clip), so keyboard users still Tab
   to the labelled "Expand sidebar" control and press Enter/Space to expand —
   the mouse path is clicking the empty rail (or any nav link), both wired in
   shell-script.ts wireCollapse. On focus it snaps back into the 36px slot so
   the control is visible exactly while it is keyboard-operated. */
.dash-side.is-collapsed .dash-collapse-btn {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
/* :focus-visible only: a mouse click on the wrap button blurs it and must
   never leave the hidden control snapped back into the collapsed rail. */
.dash-side.is-collapsed .dash-collapse-btn:focus-visible {
  position: static;
  width: 36px;
  height: 36px;
  margin: 0;
  overflow: visible;
  clip: auto;
}

/* Brand-free DEFAULT (V50-04 M3): every sidebar and drawer renders
   .dash-side-inner--nologo — no logo, no brand name anywhere in the chrome —
   so the nav takes over the top row: Discover is the FIRST line of the
   sidebar while the collapse/close button stays pinned to the top-right of
   that same line — their CENTRES match exactly (nav link = 10px pad + 36px
   icon + 10px = 56px tall, so it starts 20px down and its centre is at 48px;
   the 36px button is pinned at 20 + (56-36)/2 = 30px, centre 48px). The
   drawer repeats the calculation because its content starts below the
   safe-area inset. */
.dash-side-inner--nologo {
  position: relative;
}
.dash-side-inner--nologo .dash-brand {
  position: absolute;
  top: 28px;
  right: 14px;
  padding: 0;
  /* Above the first nav link (position:relative for its tooltip), so the
     wrap button stays clickable where it overlaps the Discover row. */
  z-index: 3;
}
.dash-drawer .dash-side-inner--nologo .dash-brand {
  top: calc(28px + var(--safe-top));
}
.dash-side-inner--nologo .dash-nav {
  margin-top: 0;
}

/* nav */

.dash-nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 32px;
}

/* Mockup v26 side-top row: Discover leaves room for the wrap button on its
   right (nav 192px + 8px gap + 36px control in the 236px inner width) and the
   second nav starts 6px below it. */
.dash-side-inner--nologo .dash-nav:not(.dash-admin-nav) > .dash-nav-link:first-child {
  margin-right: 44px;
  margin-bottom: 4px;
}

.dash-nav-link {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 12px;
  border-radius: 14px;
  font-size: 15.5px;
  font-weight: 500;
  color: var(--ink);
  overflow: hidden;
  transition: padding 0.5s cubic-bezier(0.22, 1, 0.36, 1), background 0.15s ease;
}
.dash-nav-link:hover { background: #fff; }

.dash-nav-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: #fff;
  color: var(--muted);
  transition: background 0.15s ease, color 0.15s ease;
}

.dash-nav-label { white-space: nowrap; }

.dash-nav-link.is-active {
  background: #fff;
  color: var(--ink);
  font-weight: 500;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 8px 28px rgba(0, 0, 0, 0.05);
}
.dash-nav-link.is-active .dash-nav-icon {
  background: var(--paper);
  color: #8b071c;
}

/* Admin section group (mockup .side-label + #adminNav): label + six links
   live in the SAME shared sidebar/drawer column, never as page tabs. */
.dash-side-label {
  font-size: 11.5px;
  line-height: 1.45;
  font-weight: 700;
  letter-spacing: .14em;
  color: var(--muted);
  padding: 20px 12px 7px;
  text-transform: uppercase;
  overflow: hidden;
  white-space: nowrap;
}

.dash-admin-nav { gap: 2px; }

.dash-nav-count {
  margin-left: auto;
  background: #8b071c;
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  min-width: 22px;
  height: 22px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  padding: 0 6px;
  flex: none;
}

.dash-side.is-collapsed .dash-nav-link {
  justify-content: center;
  padding-left: 0;
  padding-right: 0;
}
.dash-side.is-collapsed .dash-side-inner--nologo .dash-nav:not(.dash-admin-nav) > .dash-nav-link:first-child {
  margin-right: 0;
  margin-bottom: 0;
}
.dash-side.is-collapsed .dash-nav-label { display: none; }
.dash-side.is-collapsed .dash-side-label { display: none; }
.dash-side.is-collapsed .dash-nav-count { display: none; }
.dash-side.is-collapsed .dash-admin-nav { margin-top: 4px; }

/* sidebar footer (avatar + name) */

.dash-user { margin-top: auto; }

.dash-user-rule {
  display: none;
}

.dash-user-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.dash-menu-anchor { position: relative; }
.dash-user-row .dash-menu-anchor {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 auto;
  min-width: 0;
}

.dash-avatar-btn {
  display: block;
  border-radius: 50%;
  transition: opacity 0.15s ease;
}
.dash-avatar-btn:hover { opacity: 0.85; }

/* ONE profile button (mockup .side .profile): avatar + name + @handle all
   inside a single control pinned to the sidebar foot; it opens the ONE
   account menu (View Profile / Notifications / Sign Out). Explicit
   font/colour declarations keep it identical on pages that inject the
   public design system after this stylesheet. */
.dash-profile-btn {
  display: flex;
  align-items: center;
  gap: 11px;
  width: 100%;
  min-width: 0;
  padding: 10px 12px;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 8px 28px rgba(0, 0, 0, 0.05);
  text-align: left;
  font-family: var(--dash-font);
  font-size: 16px;
  color: var(--ink);
  transition: background 0.15s ease;
}
.dash-profile-btn:hover { background: #fff; }
.dash-profile-btn span.dash-avatar {
  background: #8b071c !important;
  color: #fff !important;
  box-shadow: none !important;
  font-weight: 700;
}

.dash-profile-meta {
  display: block;
  flex: 1 1 auto;
  min-width: 0;
}
/* Collapsed rail: icons only — avatar centred, text lines + chevron hidden. */
.dash-side.is-collapsed .dash-profile-btn {
  justify-content: center;
  padding: 10px 6px;
}
.dash-side.is-collapsed .dash-profile-meta { display: none; }
.dash-side.is-collapsed .dash-profile-chev { display: none; }

.dash-user-name {
  display: block;
  font-size: 15px;
  font-weight: 700;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow-wrap: anywhere;
}

.dash-user-role {
  display: block;
  font-size: 13px;
  line-height: 1.45;
  color: var(--muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow-wrap: anywhere;
}

.dash-profile-chev {
  display: flex;
  flex: none;
  margin-left: auto;
  color: #86868b;
}

/* avatar (initials or photo) */

.dash-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 50%;
  font-weight: 600;
  overflow: hidden;
  box-sizing: border-box;
}
img.dash-avatar { object-fit: cover; }

/* ---- account menu ---- */

.dash-menu {
  position: absolute;
  z-index: 50;
  width: 280px;
  max-width: calc(100vw - 2rem);
  padding: 6px;
  background: var(--surface);
  border-radius: 16px;
  box-shadow: 0 20px 45px -12px rgba(0, 0, 0, 0.28), 0 0 0 1px rgba(0, 0, 0, 0.05);
}

.dash-menu--up {
  bottom: 100%;
  left: 0;
  margin-bottom: 8px;
}
.dash-side.is-collapsed .dash-menu--up {
  top: auto;
  bottom: 0;
  left: 100%;
  margin: 0 0 0 12px;
}
.dash-menu--down {
  top: 100%;
  right: 0;
  margin-top: 8px;
}
.dash-drawer .dash-menu { width: 248px; }

.dash-menu-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
}

.dash-menu-meta { min-width: 0; }

.dash-menu-name {
  font-size: 14px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow-wrap: anywhere;
}

.dash-menu-handle {
  font-size: 12px;
  color: var(--muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow-wrap: anywhere;
}

.dash-menu-rule {
  border: 0;
  border-top: 1px solid var(--line);
  margin: 0 8px;
}
.dash-menu-rule--spaced { margin-top: 6px; }

.dash-menu-items {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 6px;
}

.dash-menu-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 12px;
  border-radius: 12px;
  font-size: 15px;
  color: var(--ink);
  transition: background 0.15s ease;
}
.dash-menu-item:hover { background: var(--field); }

.dash-menu-ico {
  display: flex;
  flex-shrink: 0;
  color: var(--muted);
}

.dash-menu-item-label { flex: 1 1 auto; min-width: 0; }

.dash-menu-chev {
  display: flex;
  flex-shrink: 0;
  color: #b0b0b8;
}

.dash-signout-form { margin-top: 6px; }
.dash-menu-item.dash-signout {
  font-weight: 500;
  color: var(--wine);
}
.dash-menu-item.dash-signout:hover { background: var(--wine-soft); }
.dash-menu-item.dash-signout .dash-menu-ico { color: var(--wine); }

/* notifications: genuinely empty panel — no counts, no sample rows */

.dash-notif {
  margin-top: 6px;
  overflow: hidden;
  background: var(--surface);
  border-radius: 16px;
  box-shadow: 0 20px 45px -12px rgba(0, 0, 0, 0.28), 0 0 0 1px rgba(0, 0, 0, 0.05);
}

@media (min-width: 1024px) {
  .dash-menu .dash-notif {
    position: absolute;
    left: calc(100% + 12px);
    top: 6px;
    width: 300px;
    margin-top: 0;
  }
}

.dash-notif-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line);
}

.dash-notif-title {
  font-size: 14px;
  font-weight: 600;
}

.dash-notif-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px 16px;
  text-align: center;
  color: var(--muted);
}

.dash-notif-empty-title {
  margin-top: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
}

.dash-notif-empty-text {
  margin-top: 4px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--muted);
}

/* ---- mobile top bar (<1024px) ---- */

.dash-mobilebar {
  display: flex;
  align-items: center;
  gap: 8px;
  position: sticky;
  top: var(--safe-top);
  z-index: 30;
  padding: 12px 16px;
  background: rgba(245, 245, 247, 0.85);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--line);
}

.dash-iconbtn {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  color: var(--ink);
  transition: background 0.15s ease;
}
.dash-iconbtn:hover { background: rgba(0, 0, 0, 0.05); }

.dash-spacer { flex: 1 1 auto; }

.dash-mobilebar-title {
  font-size: 18px;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}

@media (min-width: 1024px) {
  .dash-mobilebar { display: none; }
}

/* ---- mobile drawer + overlay (<1024px) ---- */

.dash-overlay {
  position: fixed;
  inset: 0;
  z-index: 40;
  background: rgba(0, 0, 0, 0.3);
}

.dash-drawer {
  position: fixed;
  top: 0;
  bottom: 0;
  left: 0;
  z-index: 50;
  /* Mockup v26 mobile drawer: at most 300px wide and never wider than 85vw. */
  width: min(300px, 85vw);
  max-width: 85vw;
  overflow-y: auto;
  background: var(--paper);
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  transform: translateX(-100%);
  visibility: hidden;
  /* visibility flips INSTANTLY on open (delay 0 / duration 0): the shell
     script focuses the close button synchronously in the same tick it adds
     .is-open, and a visibility: hidden element cannot take focus — with a
     visibility transition that focus() landed at progress 0 (= hidden) and
     silently failed, leaving keyboard focus on the burger behind the scrim.
     On close the flip is DELAYED by the transform duration so the slide-out
     still renders. Admin v26: drawer transform shares the sidebar's slow
     0.5s cubic-bezier(.22,1,.36,1) motion (mockup v23 parity); the global
     prefers-reduced-motion override still collapses it to ~0ms. */
  transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1), visibility 0s 0.5s;
  /* No horizontal scroll inside the drawer at any width (360/390/700). */
  overflow-x: hidden;
}
.dash-drawer.is-open {
  transform: translateX(0);
  visibility: visible;
  transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1), visibility 0s 0s;
}
.dash-drawer .dash-side-inner {
  height: auto;
  min-height: 100%;
  border-right: 0;
  padding-top: calc(18px + var(--safe-top));
}

@media (min-width: 1024px) {
  .dash-overlay, .dash-drawer { display: none; }
}

/* ---- Admin v26 tooltips (mockup [data-tip] as data-tooltip) ----
   CSS-only: show on :hover and :focus-visible (keyboard parity), never a
   native title. Applied everywhere the shell owns chrome EXCEPT the wrap/
   collapse button, which keeps aria-label + title only (task 2.1).
   The global reduced-motion override collapses the 0.16s fade. */

[data-tooltip] { position: relative; }

[data-tooltip]::after {
  content: attr(data-tooltip);
  position: absolute;
  left: 50%;
  top: 0;
  transform: translate(-50%, calc(-100% - 8px));
  z-index: 60;
  background: var(--ink);
  color: #fff;
  font-family: var(--dash-font);
  font-size: 12.5px;
  font-weight: 550;
  line-height: 1.35;
  text-align: center;
  padding: 7px 11px;
  border-radius: 9px;
  width: max-content;
  /* Viewport-capped so no tooltip can create horizontal overflow at
     1440 / 700 / 390 / 360 (body also carries overflow-x: clip). */
  max-width: min(230px, calc(100vw - 32px));
  white-space: normal;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.16s ease;
}

[data-tooltip]:hover::after,
[data-tooltip]:focus-visible::after { opacity: 1; }

/* Desktop sidebar (expanded AND the collapsed 84px rail): nav links and the
   profile button fly out to the right, mockup .sidebar placement. The sidebar
   never clips (no overflow set), so the bubble clears the rail into the
   content column. */
.dash-side .dash-nav-link::after,
.dash-side .dash-profile-btn::after {
  left: calc(100% + 12px);
  top: 50%;
  transform: translateY(-50%);
  text-align: left;
}

/* Account-menu items and the drawer's top-row nav links open BELOW their
   row: menus sit above the sidebar foot / below the mobile top bar, and the
   drawer is a 280px scroll container where above/left/right would clip. */
.dash-menu-item::after,
.dash-drawer .dash-nav-link::after {
  top: 100%;
  transform: translate(-50%, 6px);
}

/* Top-bar controls (mobile burger, drawer close) open below the bar —
   never past the top of the viewport. */
.dash-mobilebar [data-tooltip]::after,
.dash-brand [data-tooltip]::after {
  top: 100%;
  transform: translate(-50%, 8px);
}

/* ---- Compact controls (mobile, mockup v20 parity where shell owns them) ---- */

@media (max-width: 1023px) {
  .dash-iconbtn { width: 34px; height: 34px; }
  .dash-brand .dash-collapse-btn { width: 34px; height: 34px; }
}

/* ---- No horizontal overflow at 1440 / 700 / 390 / 360 ----
   body already carries overflow-x: clip (line above the frame); this second
   guard keeps anything inside the content column from widening the page.
   overflow-x: clip creates no scroll container, so the sticky sidebar and
   mobile bar are unaffected. */
.dash-main { overflow-x: clip; }
`;

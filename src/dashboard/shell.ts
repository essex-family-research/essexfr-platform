/**
 * The ONE dashboard shell renderer (contract part A, `shell.ts`).
 *
 * `renderDashboardPage` emits the complete HTML document for signed-in
 * dashboard pages: head (caller `headHtml` verbatim, else noindex + title),
 * one inline <style> with DASHBOARD_CSS (+ caller extraCss), the .dash-frame
 * (sticky desktop sidebar 260px/84px + main column with the frosted mobile
 * bar), the mobile drawer + overlay, and the ONE inline DASHBOARD_SCRIPT
 * (+ caller extraScript). It is strictly signed-in: guests keep using
 * src/shell/shell.ts renderShellPage — there is no anonymous branch here.
 *
 * Sidebar spec (Michael, V50-04 M3 — mockup/write-editor-mockup-v3.html):
 * BRAND-FREE on every signed-in page by default — no logo, no brand name in
 * the sidebar, the mobile bar or the drawer, so Discover (the first nav item)
 * sits on the top row level with the wrap/collapse button. Collapsed rail is
 * 84px icons-only with the wrap button visually hidden (expand = empty-rail
 * click or the labelled Enter/Space control). The profile is ONE button pinned
 * to the sidebar foot wrapping avatar + name + @handle, opening the single
 * account menu (View Profile / Notifications / Sign Out). The mobile drawer
 * uses the same nav/profile and its open/close behaviour is unchanged.
 *
 * Visual source of truth is Michael's mockup (mockup/App.tsx + index.css):
 * sidebar/nav/menu/drawer sizes, colours and spacing are translated 1:1 by
 * shell-css.ts. Every piece of user data goes through escapeHtml/escapeAttr;
 * icons are Lucide-style 24x24 aria-hidden stroke SVGs (ICON_PATHS pattern
 * from src/shell/shell.ts). Notifications are genuinely empty — no badge, no
 * sample rows.
 */

import { escapeAttr, escapeHtml } from "../design/components";
import {
  COMMUNITY_HREF,
  EDITOR_HREF,
  PROFILE_HREF,
  WALL_HREF,
} from "../shell/nav";
import { MENUBAR_CSS } from "../shell/menubar-css";
import { MENUBAR_SCRIPT } from "../shell/menubar-script";
import { renderMenubar, shellResearchLinks } from "../shell/menubar";
import { AVATAR_THEMES, initialsOf, type AvatarTheme, type DashboardNav, type DashboardUser } from "./types";
import { DASHBOARD_CSS } from "./shell-css";
import { DASHBOARD_SCRIPT, DASHBOARD_SCRIPT_HASH } from "./shell-script";

export { DASHBOARD_CSS, DASHBOARD_SCRIPT, DASHBOARD_SCRIPT_HASH };

export interface DashboardPageOptions {
  /** Used verbatim in <title> when headHtml is absent. */
  title: string;
  /** Complete head lines (title/meta/canonical/OG) inserted verbatim. */
  headHtml?: string;
  user: DashboardUser;
  /** Which sidebar item is current; "profile" or null highlights nothing. */
  activeNav: DashboardNav | null;
  main: string;
  extraCss?: string;
  /** Second inline <script> after the shell script, only when non-empty. */
  extraScript?: string;
  /** Extra class on <body>, only when non-empty. */
  bodyClass?: string;
  /**
   * Extra markup inserted in <head> after the inline <style> (e.g. the blog
   * article's <script> for popovers). Omitted/empty → head unchanged.
   */
  headExtra?: string;
  /**
   * @deprecated The dashboard shell is BRAND-FREE on every page since V50-04
   * M3 (no logo / no brand name in the sidebar, mobile bar or drawer by
   * default — see mockup/write-editor-mockup-v3.html). Accepted only so
   * existing callers (src/dashboard/content.ts) keep typechecking; the value
   * is ignored and every render is identical.
   */
  hideBrandLogo?: boolean;
  /**
   * Wide content pages (Discover, My research, Write, blog article) carry their
   * own full-bleed `.page-section` + `.wrap` (1120px) layout. `wide` drops the
   * profile page's 840px centred column and the content-area padding so that
   * layout renders edge-to-edge exactly as before, with only the dashboard
   * sidebar added. Default (false) keeps the mockup's 840px column.
   */
  wide?: boolean;
  /**
   * Menubar v11: every signed-in page renders the ONE shared menubar above
   * the sidebar frame EXCEPT the /editor page (it never rendered a menubar —
   * the brief gates integration to pages that already have one — so the
   * editor opts out and its CSP stays byte-identical). Default: true.
   */
  menubar?: boolean;
  /**
   * Current path for the menubar's aria-current="page" comparison (the
   * Community link is active on Discover + signed-in articles; "/community"
   * vs "/community/:slug" decides page vs true). Default "/".
   */
  currentPath?: string;
}

/* ---- icons (Lucide-style stroke SVG; never glyph characters) ---- */

type DashIconName =
  | "compass"
  | "book-open"
  | "pen-line"
  | "bell"
  | "user-round"
  | "log-out"
  | "panel-left-close"
  | "menu"
  | "close"
  | "chevron-right";

const ICON_PATHS: Record<DashIconName, string> = {
  compass:
    '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
  "book-open":
    '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  "pen-line": '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
  "user-round": '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  "log-out":
    '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  "panel-left-close":
    '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m16 15-3-3 3-3"/>',
  menu: '<line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/>',
  close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  "chevron-right": '<path d="m9 18 6-6-6-6"/>',
};

function icon(name: DashIconName, size: number, strokeWidth: number): string {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICON_PATHS[name]}</svg>`;
}

/* ---- sidebar nav (mockup sideItems) ---- */

interface DashNavItem {
  id: Exclude<DashboardNav, "profile">;
  label: string;
  href: string;
  icon: DashIconName;
}

const NAV_ITEMS: DashNavItem[] = [
  { id: "discover", label: "Discover", href: COMMUNITY_HREF, icon: "compass" },
  { id: "research", label: "My research", href: WALL_HREF, icon: "book-open" },
  { id: "write", label: "Write / Editor", href: EDITOR_HREF, icon: "pen-line" },
];

function renderNav(activeNav: DashboardNav | null): string {
  const links = NAV_ITEMS.map((item) => {
    const active = activeNav === item.id;
    return `<a class="dash-nav-link${active ? " is-active" : ""}" href="${escapeAttr(
      item.href,
    )}" data-nav-link data-nav-title="${escapeAttr(item.label)}"${
      active ? ' aria-current="page"' : ""
    }><span class="dash-nav-icon">${icon(item.icon, 20, 2)}</span><span class="dash-nav-label">${escapeHtml(
      item.label,
    )}</span></a>`;
  }).join("");
  return `<nav class="dash-nav" aria-label="Main navigation">${links}</nav>`;
}

/* ---- avatar ---- */

function px(value: number, fallback: number): number {
  const rounded = Math.round(Number(value));
  if (!Number.isFinite(rounded)) return fallback;
  return Math.min(512, Math.max(8, rounded));
}

/** Initials (theme colours + mockup ring) or the member's photo, at any size. */
export function renderAvatar(user: DashboardUser, sizePx: number, fontPx: number): string {
  const size = px(sizePx, 40);
  const font = px(fontPx, 14);
  if (typeof user.avatarUrl === "string" && user.avatarUrl !== "") {
    return `<img class="dash-avatar" src="${escapeAttr(user.avatarUrl)}" alt="" width="${size}" height="${size}" style="width:${size}px;height:${size}px">`;
  }
  const theme: { bg: string; fg: string; ring: string } =
    AVATAR_THEMES[user.avatarTheme as AvatarTheme] ?? AVATAR_THEMES.wine;
  return `<span class="dash-avatar" aria-hidden="true" style="width:${size}px;height:${size}px;font-size:${font}px;background:${escapeAttr(
    theme.bg,
  )};color:${escapeAttr(theme.fg)};box-shadow:0 0 0 2px var(--surface), 0 0 0 4px ${escapeAttr(
    theme.ring,
  )}">${escapeHtml(initialsOf(user.displayName))}</span>`;
}

/* ---- shared text helpers ---- */

function displayNameOf(user: DashboardUser): string {
  const trimmed = user.displayName.trim();
  return trimmed !== "" ? user.displayName : "Your name";
}

function handleHtml(user: DashboardUser, className: string, tag: "p" | "span" = "p"): string {
  const username = user.username;
  if (typeof username !== "string" || username.trim() === "") return "";
  return `<${tag} class="${className}">@${escapeHtml(username)}</${tag}>`;
}

function accountMenuLabel(user: DashboardUser): string {
  const trimmed = user.displayName.trim();
  const name = trimmed !== "" ? trimmed : "your profile";
  const username = typeof user.username === "string" ? user.username.trim() : "";
  // WCAG 2.5.3 (label in name): every VISIBLE token of the profile button —
  // the initials (or nothing, a photo avatar has alt=""), the name line and
  // the @handle line — must appear in its accessible name, and the visible
  // runs must stay CONTIGUOUS inside it (axe's label-content-name-mismatch
  // failed when the initials split name and @handle). Visual order first:
  // initials, name, handle.
  const parts = ["Account menu for", initialsOf(user.displayName), name];
  if (username !== "") parts.push(`@${username}`);
  return parts.join(" ");
}

/* ---- account menu (280px, radius 16; empty notifications, no badge) ---- */

function renderAccountMenu(placement: "up" | "down", user: DashboardUser): string {
  return `<div class="dash-menu dash-menu--${placement}" role="menu" hidden>
<div class="dash-menu-head">
${renderAvatar(user, 36, 12)}
<div class="dash-menu-meta">
<p class="dash-menu-name">${escapeHtml(displayNameOf(user))}</p>
${handleHtml(user, "dash-menu-handle")}
</div>
</div>
<hr class="dash-menu-rule">
<div class="dash-menu-items">
<a class="dash-menu-item" role="menuitem" href="${escapeAttr(
    PROFILE_HREF,
  )}"><span class="dash-menu-ico">${icon("user-round", 19, 1.8)}</span><span class="dash-menu-item-label">View Profile</span></a>
<button type="button" class="dash-menu-item" role="menuitem" data-notif-toggle aria-expanded="false"><span class="dash-menu-ico">${icon(
    "bell",
    19,
    1.8,
  )}</span><span class="dash-menu-item-label">Notifications</span><span class="dash-menu-chev">${icon(
    "chevron-right",
    15,
    2,
  )}</span></button>
<div class="dash-notif" data-notif-panel hidden>
<div class="dash-notif-head"><p class="dash-notif-title">Notifications</p></div>
<div class="dash-notif-empty">${icon(
    "bell",
    24,
    1.8,
  )}<p class="dash-notif-empty-title">No notifications yet</p><p class="dash-notif-empty-text">When records match a family line you follow, they will appear here.</p></div>
</div>
</div>
<hr class="dash-menu-rule dash-menu-rule--spaced">
<form class="dash-signout-form" method="post" action="/wall/logout">
<button type="submit" class="dash-menu-item dash-signout" role="menuitem"><span class="dash-menu-ico">${icon(
    "log-out",
    19,
    1.8,
  )}</span><span class="dash-menu-item-label">Sign Out</span></button>
</form>
</div>`;
}

/* ---- sidebar inner (shared by the desktop sidebar and the mobile drawer) ---- */

function renderSideInner(
  user: DashboardUser,
  activeNav: DashboardNav | null,
  variant: "side" | "drawer",
): string {
  // Brand-free by default (V50-04 M3): the brand row carries ONLY the
  // wrap/close control, so the FIRST nav item (Discover) is the top line of
  // the sidebar level with that control on every signed-in page. The
  // --nologo modifier class stays in the markup (it carries the absolute
  // top-row layout in shell-css.ts) and is now emitted unconditionally.
  const brandButton =
    variant === "side"
      ? `<button type="button" class="dash-collapse-btn" data-collapse aria-label="Collapse sidebar" title="Collapse sidebar">${icon(
          "panel-left-close",
          16,
          2,
        )}</button>`
      : `<button type="button" class="dash-collapse-btn" data-drawer-close aria-label="Close menu">${icon(
          "close",
          19,
          2,
        )}</button>`;
  // ONE profile button (mockup .side .profile): avatar + name + @handle are
  // all inside the single [data-menu-toggle], pinned to the sidebar foot; it
  // opens the ONE account menu (View Profile / Notifications / Sign Out).
  // Collapsed rail: CSS hides the text and centres the avatar (icons only).
  return `<div class="dash-side-inner dash-side-inner--nologo">
<div class="dash-brand">
${brandButton}
</div>
${renderNav(activeNav)}
<div class="dash-user">
<hr class="dash-user-rule">
<div class="dash-user-row">
<div class="dash-menu-anchor" data-menu-root>
<button type="button" class="dash-profile-btn" data-menu-toggle aria-haspopup="menu" aria-expanded="false"><span class="dash-sr">Account menu for</span>${renderAvatar(
    user,
    40,
    14,
  )}<span class="dash-profile-meta"><span class="dash-user-name">${escapeHtml(
    displayNameOf(user),
  )}</span>${handleHtml(user, "dash-user-handle", "span")}</span></button>
${renderAccountMenu("up", user)}
</div>
</div>
</div>
</div>`;
}

function renderDesktopSidebar(user: DashboardUser, activeNav: DashboardNav | null): string {
  return `<aside class="dash-side" data-dash-side>
${renderSideInner(user, activeNav, "side")}
</aside>`;
}

/* ---- mobile top bar (<1024px: burger + spacer + avatar menu, brand-free).
   Rendered ONLY when the page has no menubar (the /editor opt-out): menubar
   pages drop it so a single 52px bar remains — its burger/avatar jobs move
   to the menubar (avatar mega + burger panel with the research links). ---- */

function renderMobileBar(user: DashboardUser): string {
  return `<header class="dash-mobilebar">
<button type="button" class="dash-iconbtn" data-drawer-open aria-expanded="false" aria-controls="dash-drawer" aria-label="Open menu">${icon(
    "menu",
    20,
    2,
  )}</button>
<span class="dash-spacer"></span>
<div class="dash-menu-anchor" data-menu-root>
<button type="button" class="dash-avatar-btn" data-menu-toggle aria-haspopup="menu" aria-expanded="false" aria-label="${escapeAttr(
    accountMenuLabel(user),
  )}">${renderAvatar(user, 36, 12)}</button>
${renderAccountMenu("down", user)}
</div>
</header>`;
}

/* ---- document ---- */

export function renderDashboardPage(opts: DashboardPageOptions): string {
  const headMeta =
    opts.headHtml !== undefined
      ? opts.headHtml
      : `<meta name="robots" content="noindex, nofollow">\n<title>${escapeHtml(
          opts.title,
        )} — Essex Family Research</title>`;
  // Menubar v11 on by default; the editor page passes `menubar: false`.
  const withMenubar = opts.menubar !== false;
  const extraCss = opts.extraCss !== undefined && opts.extraCss !== "" ? `\n\n${opts.extraCss}` : "";
  // The shared menubar sheet injects LAST so its page-standard rules (fixed
  // 52px bar offsets, 22/16 padding, blur) win over page sheets at equal
  // specificity. The editor (menubar: false) receives NO menubar markup/CSS/
  // script and its editorCsp() is unchanged — but its document is not
  // byte-identical to the pre-v11 base: the shared design/shell sheets it
  // already inlines shrank in v11 (CSP identical, no menubar; CSS shrank).
  const menubarCss = withMenubar ? `\n\n${MENUBAR_CSS}` : "";
  const extraScript =
    opts.extraScript !== undefined && opts.extraScript !== ""
      ? `\n<script>${opts.extraScript}</script>`
      : "";
  const bodyClass =
    opts.bodyClass !== undefined && opts.bodyClass !== ""
      ? ` class="${escapeAttr(opts.bodyClass)}"`
      : "";
  const headExtra =
    opts.headExtra !== undefined && opts.headExtra !== "" ? `\n${opts.headExtra}` : "";
  const wide = opts.wide === true;
  const contentClass = wide ? "dash-content dash-content--wide" : "dash-content";
  const wrapClass = wide ? "dash-wrap dash-wrap--wide" : "dash-wrap";
  // Signed-in bar: avatar + triangle + burger, Community current on Discover.
  // The panel carries the retired .dash-mobilebar drawer's research
  // destinations (Discover / My research / Write / Settings) alongside the
  // nav + mega lead links, so the drawer's jobs survive the single-bar fix.
  const menubar = withMenubar
    ? renderMenubar({
        account: {
          displayName: opts.user.displayName,
          username: opts.user.username,
        },
        active: opts.activeNav === "discover" ? "community" : null,
        currentPath: opts.currentPath ?? "/",
        researchLinks: shellResearchLinks(),
        panelAuth: "none",
        dash: true,
      })
    : "";
  const menubarScript = withMenubar ? `\n<script>${MENUBAR_SCRIPT}</script>` : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${headMeta}
<style>
${DASHBOARD_CSS}${extraCss}${menubarCss}
</style>${headExtra}
</head>
<body${bodyClass}>
<a class="skip-link" href="#main">Skip to content</a>
${menubar}
<div class="dash-frame">
${renderDesktopSidebar(opts.user, opts.activeNav)}
<div class="dash-main">
${withMenubar ? "" : renderMobileBar(opts.user)}
<main id="main" class="${contentClass}"><div class="${wrapClass}">${opts.main}</div></main>
</div>
</div>
<div class="dash-overlay" data-drawer-overlay hidden></div>
<aside class="dash-drawer" id="dash-drawer" data-drawer aria-label="Menu">
${renderSideInner(opts.user, opts.activeNav, "drawer")}
</aside>
<script>${DASHBOARD_SCRIPT}</script>${menubarScript}${extraScript}
</body>
</html>`;
}

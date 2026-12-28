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
 * Visual source of truth is Michael's mockup (mockup/App.tsx + index.css):
 * sidebar/nav/menu/drawer sizes, colours and spacing are translated 1:1 by
 * shell-css.ts. Every piece of user data goes through escapeHtml/escapeAttr;
 * icons are Lucide-style 24x24 aria-hidden stroke SVGs (ICON_PATHS pattern
 * from src/shell/shell.ts); the brand asset is /logo-wood.svg linked to
 * /community. Notifications are genuinely empty — no badge, no sample rows.
 */

import { escapeAttr, escapeHtml } from "../design/components";
import {
  COMMUNITY_HREF,
  EDITOR_HREF,
  LOGO_SRC,
  PROFILE_HREF,
  WALL_HREF,
} from "../shell/nav";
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
   * Signed-in /community (Discover) hides the brand logo everywhere in the
   * chrome — desktop sidebar row, mobile top bar and the mobile drawer — so the
   * nav moves up into the logo row and the FIRST nav item (Discover) sits on the
   * same line as the collapse/close button. Every other dashboard page keeps the
   * mockup's 44px logo. Guests never reach this renderer.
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
  // WCAG 2.5.3 (label in name): the avatar button's VISIBLE initials must appear
  // in its accessible name as their own token, or axe's
  // label-content-name-mismatch fires. A space keeps them a clean word (parens
  // would glue to the token). With a photo there is no visible text (alt="").
  return `Account menu for ${name} ${initialsOf(user.displayName)}`;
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
  hideBrandLogo: boolean,
): string {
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
  const brandLogo = hideBrandLogo
    ? ""
    : `<a class="dash-logo" href="${escapeAttr(
        COMMUNITY_HREF,
      )}" aria-label="Essex Family Research home" title="Essex Family Research home"><img src="${escapeAttr(
        LOGO_SRC,
      )}" width="44" height="44" alt=""></a>`;
  return `<div class="dash-side-inner${hideBrandLogo ? " dash-side-inner--nologo" : ""}">
<div class="dash-brand">
${brandLogo}
${brandButton}
</div>
${renderNav(activeNav)}
<div class="dash-user">
<hr class="dash-user-rule">
<div class="dash-user-row">
<div class="dash-menu-anchor" data-menu-root>
<button type="button" class="dash-avatar-btn" data-menu-toggle aria-haspopup="menu" aria-expanded="false" aria-label="${escapeAttr(
    accountMenuLabel(user),
  )}">${renderAvatar(user, 40, 14)}</button>
<button type="button" class="dash-user-meta" data-menu-toggle aria-haspopup="menu" aria-expanded="false"><span class="dash-user-name">${escapeHtml(displayNameOf(user))}</span>${handleHtml(user, "dash-user-handle", "span")}</button>
${renderAccountMenu("up", user)}
</div>
</div>
</div>
</div>`;
}

function renderDesktopSidebar(user: DashboardUser, activeNav: DashboardNav | null, hideBrandLogo: boolean): string {
  return `<aside class="dash-side" data-dash-side>
${renderSideInner(user, activeNav, "side", hideBrandLogo)}
</aside>`;
}

/* ---- mobile top bar (<1024px: burger + logo + avatar menu) ---- */

function renderMobileBar(user: DashboardUser, hideBrandLogo: boolean): string {
  const logo = hideBrandLogo
    ? ""
    : `<a class="dash-logo dash-logo--sm" href="${escapeAttr(
        COMMUNITY_HREF,
      )}" aria-label="Essex Family Research home"><img src="${escapeAttr(
        LOGO_SRC,
      )}" width="40" height="40" alt=""></a>`;
  return `<header class="dash-mobilebar">
<button type="button" class="dash-iconbtn" data-drawer-open aria-expanded="false" aria-controls="dash-drawer" aria-label="Open menu">${icon(
    "menu",
    20,
    2,
  )}</button>
${logo}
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
  const extraCss = opts.extraCss !== undefined && opts.extraCss !== "" ? `\n\n${opts.extraCss}` : "";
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
  const hideBrandLogo = opts.hideBrandLogo === true;
  const contentClass = wide ? "dash-content dash-content--wide" : "dash-content";
  const wrapClass = wide ? "dash-wrap dash-wrap--wide" : "dash-wrap";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${headMeta}
<style>
${DASHBOARD_CSS}${extraCss}
</style>${headExtra}
</head>
<body${bodyClass}>
<a class="skip-link" href="#main">Skip to content</a>
<div class="dash-frame">
${renderDesktopSidebar(opts.user, opts.activeNav, hideBrandLogo)}
<div class="dash-main">
${renderMobileBar(opts.user, hideBrandLogo)}
<main id="main" class="${contentClass}"><div class="${wrapClass}">${opts.main}</div></main>
</div>
</div>
<div class="dash-overlay" data-drawer-overlay hidden></div>
<aside class="dash-drawer" id="dash-drawer" data-drawer aria-label="Menu">
${renderSideInner(opts.user, opts.activeNav, "drawer", hideBrandLogo)}
</aside>
<script>${DASHBOARD_SCRIPT}</script>${extraScript}
</body>
</html>`;
}

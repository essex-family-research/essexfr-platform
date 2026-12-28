/**
 * The ONE v50 shell renderer (contract `shell.ts`, design §2/§4).
 *
 * `renderShellPage` emits the complete HTML document: head (title/meta or
 * caller `headHtml` verbatim + one inline <style>), skip link, the .app grid
 * (sidebar in app context + header/main/footer column), the frosted mega
 * panels and scrim AFTER .app, the single toast live region and the ONE
 * inline script. `shellEnabled` reads the V50_SHELL flag (false only for
 * off/false/0, trimmed, case-insensitive; unset = on).
 *
 * Rules enforced here: every dynamic text escaped; hidden sidebar slots emit
 * nothing; no bell/badge/notification markup; all icons are viewBox 24
 * aria-hidden stroke SVGs; brand asset is /logo-wood.svg; aria-current="page"
 * only when the active href equals the (trailing-slash-normalised) current
 * path, otherwise aria-current="true".
 */

import type { Env } from "../env";
import { designCss, escapeAttr, escapeHtml } from "../design/components";
import {
  COMMUNITY_HREF,
  FOOTER_ABOUT_LINKS,
  FOOTER_EXPLORE_LINKS,
  FOOTER_NOTE,
  FOOTER_SOURCES_TEXT,
  LOGIN_HREF,
  LOGO_SRC,
  PROFILE_HREF,
  SIGNUP_HREF,
  MENUBAR_ITEMS,
  MEGA_PANELS,
  SITE_NAME,
  SIDEBAR_SLOTS,
  SIDEBAR_SPACE_LABEL,
  monogram,
  type IconName,
  type NavLink,
  type SidebarSlot,
  type SidebarSlotId,
} from "./nav";
import { renderToastRegion } from "./overlays";
import { SHELL_CSS } from "./shell-css";
import { SHELL_SCRIPT } from "./shell-script";

export type ShellMode = "v50" | "legacy";

/** False only for trimmed/lowercased "off" | "false" | "0"; unset = on. */
export function shellEnabled(env: Env | undefined): boolean {
  if (env == null) return true;
  // V50_SHELL lands on Env in the integration change; read defensively so
  // this compiles before and after that field exists.
  const raw: unknown = (env as unknown as { V50_SHELL?: unknown }).V50_SHELL;
  if (typeof raw !== "string") return true;
  const flag = raw.trim().toLowerCase();
  return flag !== "off" && flag !== "false" && flag !== "0";
}

export interface ShellOwner {
  displayName: string;
  /**
   * Same-origin avatar URL (`/wall/avatar/<authorId>`) when a photo exists;
   * null/absent keeps the monogram fallback. The sidebar profile chip links
   * to /wall/profile — the signed-in "avatar menu" entry point.
   */
  avatarUrl?: string | null;
}

export interface ShellPageOptions {
  /** Used when headHtml is absent. */
  title: string;
  description?: string;
  /** Complete head lines (title/meta/canonical/OG) inserted verbatim. */
  headHtml?: string;
  context: "public" | "app";
  active: "home" | "community";
  currentPath: string;
  /** App context only; real session data. */
  owner?: ShellOwner | null;
  main: string;
  extraCss?: string;
  /**
   * Optional extra markup inserted in <head> after the inline style (e.g. the
   * sign-up page's <noscript><style> fallback). Omitted or empty -> head is
   * byte-identical to the existing output.
   */
  headExtra?: string;
  /**
   * Optional extra class on <body> (e.g. "auth-shell" for the viewport-fit
   * auth pages). Omitted or empty -> body markup is byte-identical.
   */
  bodyClass?: string;
  /**
   * V50-02: a second inline <script> emitted AFTER the shell script, only
   * when it is a non-empty string (e.g. the /community Discover client).
   * Pages without it are byte-identical to the V50-01 output.
   */
  extraScript?: string;
}

/** Strip trailing slashes except root: "/wall/" -> "/wall", "/" stays "/". */
function normalizePath(path: string): string {
  if (path.length > 1 && path.charAt(path.length - 1) === "/") {
    const trimmed = path.replace(/\/+$/, "");
    return trimmed === "" ? "/" : trimmed;
  }
  return path;
}

/* ---- icons (Lucide-style stroke SVG; never glyph characters) ---- */

const ICON_PATHS: Record<IconName, string> = {
  compass:
    '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
  "book-open":
    '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  "pen-line": '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  users:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  columns:
    '<line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/>',
  bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
  "file-text":
    '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  activity: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
  gear:
    '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  "chevron-down": '<path d="m6 9 6 6 6-6"/>',
  menu: '<line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/>',
  close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  alert:
    '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
  "arrow-right": '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
};

function renderIcon(name: IconName): string {
  return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${
    ICON_PATHS[name]
  }</svg>`;
}

const CHEVRON_SVG =
  '<svg class="pill-chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg>';

const BURGER_OPEN_SVG =
  '<svg class="burger-open" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>';

const BURGER_CLOSE_SVG =
  '<svg class="burger-close" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

/* ---- pill menubar ---- */

function pillAriaCurrent(isActive: boolean, href: string, path: string): string {
  if (!isActive) return "";
  return normalizePath(href) === path ? ' aria-current="page"' : ' aria-current="true"';
}

function renderPillList(active: ShellPageOptions["active"], path: string): string {
  const items = MENUBAR_ITEMS.map((item) => {
    if (item.kind === "link") {
      const isActive = item.id === active;
      const classes = isActive ? "pill-item is-active" : "pill-item";
      const current = pillAriaCurrent(isActive, item.href, path);
      return `<li><a class="${classes}" href="${escapeAttr(item.href)}"${current}>${escapeHtml(
        item.label,
      )}</a></li>`;
    }
    return `<li><button type="button" class="pill-item pill-toggle" data-mega-button="${escapeAttr(
      item.id,
    )}" aria-expanded="false" aria-controls="mega-${escapeAttr(
      item.id,
    )}" aria-haspopup="true">${escapeHtml(item.label)}${CHEVRON_SVG}</button></li>`;
  }).join("");
  return `<ul class="pill-list">${items}</ul>`;
}

/* ---- sidebar (app context only) ---- */

/** One active slot only: community -> Discover, editor path -> editor, wall* -> research. */
function activeSidebarId(path: string): SidebarSlotId | null {
  if (path === "/community" || path.startsWith("/community/")) return "discover";
  // V50-04: the Write / Editor slot lives at /editor (and /editor/:id).
  if (path === "/editor" || path.startsWith("/editor/")) return "editor";
  if (path === "/wall/profile") return "settings";
  if (path === "/wall" || path.startsWith("/wall/")) return "my-research";
  return null;
}

function sidebarLink(
  slot: SidebarSlot,
  activeId: SidebarSlotId | null,
  path: string,
): string {
  if (!slot.available || slot.href === null) return "";
  const isActive = slot.id === activeId;
  const current = isActive
    ? normalizePath(slot.href) === path
      ? ' aria-current="page"'
      : ' aria-current="true"'
    : "";
  const classes = isActive ? "sidebar-link is-active" : "sidebar-link";
  return `<a class="${classes}" href="${escapeAttr(slot.href)}"${current}>${renderIcon(
    slot.icon,
  )} ${escapeHtml(slot.label)}</a>`;
}

function sidebarGroupLinks(
  group: "nav" | "space" | "profile",
  activeId: SidebarSlotId | null,
  path: string,
): string {
  return SIDEBAR_SLOTS.filter((slot) => slot.group === group)
    .map((slot) => sidebarLink(slot, activeId, path))
    .join("");
}

function renderSidebar(options: ShellPageOptions, path: string): string {
  const activeId = activeSidebarId(path);
  const brand = `<a class="sidebar-brand" href="${escapeAttr(COMMUNITY_HREF)}"><img class="site-logo" src="${escapeAttr(
    LOGO_SRC,
  )}" width="40" height="40" alt=""><span>${escapeHtml(SITE_NAME)}</span></a>`;
  const navLinks = sidebarGroupLinks("nav", activeId, path);
  const spaceLinks = sidebarGroupLinks("space", activeId, path);
  const spaceSection =
    spaceLinks === ""
      ? ""
      : `<p class="sidebar-section-label">${escapeHtml(
          SIDEBAR_SPACE_LABEL,
        )}</p><nav class="sidebar-nav" aria-label="${escapeAttr(
          SIDEBAR_SPACE_LABEL,
        )}">${spaceLinks}</nav>`;
  const owner = options.owner ?? null;
  const avatar =
    owner !== null && typeof owner.avatarUrl === "string" && owner.avatarUrl !== ""
      ? `<img class="profile-monogram profile-monogram--photo" src="${escapeAttr(
          owner.avatarUrl,
        )}" alt="" width="40" height="40">`
      : owner !== null
        ? `<span class="profile-monogram" aria-hidden="true">${escapeHtml(monogram(owner.displayName))}</span>`
        : "";
  const profile =
    owner !== null
      ? `<a class="sidebar-profile sidebar-profile--link" href="${escapeAttr(
          PROFILE_HREF,
        )}" title="Profile &amp; settings">${avatar}<span class="profile-name">${escapeHtml(
          owner.displayName,
        )}</span></a>`
      : `<div class="sidebar-profile"><a class="sidebar-signin" href="${escapeAttr(
          LOGIN_HREF,
        )}">Sign in</a></div>`;
  const profileLinks = sidebarGroupLinks("profile", activeId, path);
  const profileNav =
    profileLinks === ""
      ? ""
      : `<nav class="sidebar-nav" aria-label="Profile">${profileLinks}</nav>`;

  return `<aside class="sidebar" aria-label="Community">
  ${brand}
  <nav class="sidebar-nav" aria-label="Community sections">${navLinks}</nav>
  ${spaceSection}
  ${profile}
  ${profileNav}
</aside>`;
}

/* ---- mobile menu (every live destination, grouped) ---- */

function mobileGroup(label: string, links: readonly NavLink[]): string {
  if (links.length === 0) return "";
  const items = links
    .map(
      (link) =>
        `<li><a href="${escapeAttr(link.href)}">${escapeHtml(link.label)}</a></li>`,
    )
    .join("");
  return `<p class="mobile-menu-label">${escapeHtml(label)}</p><ul class="mobile-menu-list">${items}</ul>`;
}

function megaPanelLinks(id: "collections" | "mysteries"): NavLink[] {
  const panel = MEGA_PANELS.find((candidate) => candidate.id === id);
  if (!panel) return [];
  const links: NavLink[] = [];
  for (const column of panel.columns) {
    for (const link of column.links) {
      links.push(link);
    }
  }
  return links;
}

function renderMobileMenu(options: ShellPageOptions): string {
  const explore: NavLink[] = [];
  for (const item of MENUBAR_ITEMS) {
    if (item.kind === "link") explore.push({ label: item.label, href: item.href });
  }
  // Every live destination (nav + profile group), matching
  // mobileMenuDestinations() exactly — Settings (/wall/profile) is a live
  // slot now, so it appears for everyone; anonymous visitors are sent to the
  // sign-in page by the route itself, same as My research.
  const research: NavLink[] = [];
  for (const slot of SIDEBAR_SLOTS) {
    if (slot.available && slot.href !== null) {
      research.push({ label: slot.label, href: slot.href });
    }
  }
  const owner = options.context === "app" ? options.owner ?? null : null;
  if (owner === null) {
    research.push({ label: "Sign in", href: LOGIN_HREF });
  }
  return `<nav class="mobile-menu" id="mobile-menu" aria-label="Menu">${mobileGroup(
    "Explore",
    explore,
  )}${mobileGroup("Collections", megaPanelLinks("collections"))}${mobileGroup(
    "Mysteries",
    megaPanelLinks("mysteries"),
  )}${mobileGroup("Your research", research)}</nav>`;
}

function renderHeader(options: ShellPageOptions, path: string): string {
  const brand = `<a class="site-header-brand" href="${escapeAttr(COMMUNITY_HREF)}" aria-label="${escapeAttr(
    `${SITE_NAME} community home`,
  )}"><img class="site-logo" src="${escapeAttr(LOGO_SRC)}" width="34" height="34" alt=""><span>${escapeHtml(
    SITE_NAME,
  )}</span></a>`;
  return `<header class="site-header">
  <div class="site-header-inner">
    ${brand}
    <nav class="pill-nav" aria-label="Primary">${renderPillList(options.active, path)}</nav>
    <button class="burger" type="button" data-menu-button aria-expanded="false" aria-controls="mobile-menu" aria-label="Open menu">${BURGER_OPEN_SVG}${BURGER_CLOSE_SVG}</button>
  </div>
  ${renderMobileMenu(options)}
</header>`;
}

/* ---- footer (Phase 1 content, v50 shell) ---- */

function renderFooterElement(options: ShellPageOptions): string {
  // The "Create account" link is omitted for signed-in app pages: a member
  // who is already signed in does not need the sign-up page. Public/signed-out pages
  // keep the full About column (SHELL-R1).
  const signedIn = options.context === "app" && (options.owner ?? null) !== null;
  const aboutLinks = signedIn
    ? FOOTER_ABOUT_LINKS.filter((link) => link.href !== SIGNUP_HREF)
    : FOOTER_ABOUT_LINKS;
  const column = (heading: string, items: readonly NavLink[]): string => {
    const list = items
      .map(
        (item) => `<li><a href="${escapeAttr(item.href)}">${escapeHtml(item.label)}</a></li>`,
      )
      .join("");
    return `<div class="footer-col">
      <h2 class="footer-heading">${escapeHtml(heading)}</h2>
      <ul class="footer-list">${list}</ul>
    </div>`;
  };
  return `<footer class="site-footer">
  <div class="wrap footer-grid">
    <div class="footer-brand">
      <a class="footer-brand-link" href="${escapeAttr(COMMUNITY_HREF)}"><img class="site-logo" src="${escapeAttr(
        LOGO_SRC,
      )}" width="34" height="34" alt=""><span>${escapeHtml(SITE_NAME)}</span></a>
    </div>
    ${column("Explore", FOOTER_EXPLORE_LINKS)}
    ${column("About", aboutLinks)}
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

/* ---- mega scrim + panels (rendered after .app, outside the header) ---- */

function renderMegaPanels(): string {
  const inners = MEGA_PANELS.map((panel) => {
    const columns = panel.columns
      .map((column) => {
        const hasLead = column.links.some((link) => link.lead === true);
        const links = column.links
          .map(
            (link) =>
              `<a class="${link.lead === true ? "mega-link" : "mega-sub"}" href="${escapeAttr(
                link.href,
              )}">${escapeHtml(link.label)}</a>`,
          )
          .join("");
        return `<div class="mega-col${hasLead ? " mega-col--lead" : ""}"><p class="mega-label">${escapeHtml(
          column.label,
        )}</p>${links}</div>`;
      })
      .join("");
    return `<div class="mega-inner" id="mega-${escapeAttr(
      panel.id,
    )}" data-mega-panel="${escapeAttr(panel.id)}" hidden>${columns}</div>`;
  }).join("");
  return `<div class="mega-blur" data-mega-blur hidden aria-hidden="true"></div>
<div class="mega-panel" id="mega-panel" hidden>${inners}</div>`;
}

/* ---- document ---- */

export function renderShellPage(options: ShellPageOptions): string {
  const path = normalizePath(options.currentPath);

  let headMeta: string;
  if (options.headHtml !== undefined) {
    headMeta = options.headHtml;
  } else {
    const description =
      options.description !== undefined && options.description !== ""
        ? `<meta name="description" content="${escapeAttr(options.description)}">\n`
        : "";
    headMeta = `<meta name="robots" content="noindex, nofollow">
${description}<title>${escapeHtml(options.title)} — Essex Family Research</title>`;
  }
  const extraCss = options.extraCss !== undefined && options.extraCss !== "" ? `\n\n${options.extraCss}` : "";
  const headExtra =
    options.headExtra !== undefined && options.headExtra !== "" ? `\n${options.headExtra}` : "";
  const extraScript =
    options.extraScript !== undefined && options.extraScript !== ""
      ? `\n<script>${options.extraScript}</script>`
      : "";
  const extraBodyClass =
    options.bodyClass !== undefined && options.bodyClass !== ""
      ? ` ${escapeAttr(options.bodyClass)}`
      : "";

  const sidebar = options.context === "app" ? renderSidebar(options, path) : "";
  const appMain = `<div class="app-main">${renderHeader(
    options,
    path,
  )}<main id="main">${options.main}</main>${renderFooterElement(options)}</div>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${headMeta}
<style>
${designCss()}

${SHELL_CSS}${extraCss}
</style>${headExtra}
</head>
<body class="site site--${escapeAttr(options.context)}${extraBodyClass}">
<a class="skip-link" href="#main">Skip to content</a>
<div class="app">
${sidebar}${appMain}
</div>
${renderMegaPanels()}
${renderToastRegion()}
<script>${SHELL_SCRIPT}</script>${extraScript}
</body>
</html>`;
}

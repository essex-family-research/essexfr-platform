/**
 * THE ONE menubar v11 component (approved mockup `menubar-v11.html`,
 * Michael 2026-12-30) — rendered by every surface that shows a menubar:
 * the public/app v50 shell (renderShellPage), the guest Discover document
 * (renderGuestCommunityPage) and the signed-in dashboard shell
 * (renderDashboardPage, except the editor page which has no menubar).
 *
 * Markup is identical guest vs logged-in except the account actions:
 *  - guest:    "Sign in" link + "Create account" red pill (#9d1628, one line
 *              at every width — white-space: nowrap, never wraps);
 *  - logged-in: black 34px person circle + black triangle opening the
 *              Account mega (name big + @handle, Notifications ›, Profile,
 *              Sign Out as a REAL POST form to /wall/logout).
 *
 * Structure (mockup order): fixed .mb-top > .mb-bar (frosted 52px) with
 * brand / nav (Home, Collections ▾, Learning, Mysteries ▾, Community) /
 * account + burger; then the full-width frosted mega sections
 * (Collections / Mysteries / Account) and the full-width mobile panel,
 * all absolutely positioned at top:52px inside the fixed header — so the
 * header is never inside the page-behind blur wrapper.
 *
 * Every href is an existing real destination from src/shell/nav.ts (never
 * "#"); all text is escaped; aria-expanded / aria-haspopup / aria-controls
 * wire the JS in menubar-script.ts (MENUBAR_SCRIPT, its own CSP hash).
 */

import { escapeAttr, escapeHtml } from "../design/components";
import {
  ACCOUNT_LINKS,
  ACCOUNT_SECTION_LABEL,
  COMMUNITY_HREF,
  HOME_HREF,
  LEARNING_HREF,
  LOGIN_HREF,
  LOGO_SRC,
  MEGA_PANELS,
  MENUBAR_ITEMS,
  SIGNOUT_ACTION,
  SIGNUP_HREF,
  SITE_NAME,
  SIDEBAR_SLOTS,
  type MegaColumn,
  type NavLink,
} from "./nav";

export interface MenubarAccount {
  displayName: string;
  /** Real @handle from the session; null/empty renders no handle line. */
  username?: string | null;
}

export interface MenubarOptions {
  /** null/absent = guest (Sign in + Create account); set = logged-in avatar. */
  account?: MenubarAccount | null;
  /**
   * Which nav link is current: "home" | "community" | null. Marks the link
   * .current + aria-current (page when the href equals the path, else true).
   */
  active?: "home" | "community" | null;
  /** Current normalised path for the aria-current="page" comparison. */
  currentPath?: string;
  /**
   * Extra "Your research" group for the burger panel (shell pages keep the
   * sidebar destinations reachable on mobile: Discover / My research /
   * Write / Settings). Dashboard pages pass the same destinations so the
   * single menubar burger panel replaces the retired mobile drawer; guest
   * Discover passes none (its panel carries the auth actions instead).
   */
  researchLinks?: readonly NavLink[];
  /**
   * Grant-gated Admin destinations for the burger panel (same links as the
   * dashboard sidebar/drawer): `[Admin → /admin]` on other pages, or the six
   * Admin section links while on `/admin` (mobile/tablet has no visible
   * sidebar, so this is the only reachable Admin navigation there).
   */
  adminLinks?: readonly NavLink[];
  /** Href of the current Admin section (marks aria-current="page"). */
  adminCurrentHref?: string;
  /**
   * Logged-out panel actions: "both" (Sign in + Create account — guest and
   * shell pages alike), "none" (logged-in panels carry no auth actions).
   */
  panelAuth?: "both" | "none";
  /**
   * Dashboard chrome: adds `mb-top--dash` to the header so CSS shows the
   * burger below 1024px (the dashboard sidebar's breakpoint) — the ONE
   * menubar burger replaces the retired .dash-mobilebar drawer trigger.
   * Shell/guest pages leave this off and keep the mockup 760px flip.
   */
  dash?: boolean;
}

/* ---- icons (24x24 viewBox, aria-hidden stroke SVGs — never glyphs) ---- */

const PERSON_SVG =
  '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.6-3.8 4.6-5.5 7.5-5.5s5.9 1.7 7.5 5.5"/></svg>';

const BURGER_OPEN_SVG =
  '<svg class="mb-burger-open" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>';

const BURGER_CLOSE_SVG =
  '<svg class="mb-burger-close" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

/* ---- helpers ---- */

/** Strip trailing slashes except root: "/wall/" -> "/wall", "/" stays "/". */
function normalizePath(path: string): string {
  if (path.length > 1 && path.charAt(path.length - 1) === "/") {
    const trimmed = path.replace(/\/+$/, "");
    return trimmed === "" ? "/" : trimmed;
  }
  return path;
}

function currentAttr(isActive: boolean, href: string, path: string): string {
  if (!isActive) return "";
  return normalizePath(href) === path ? ' aria-current="page"' : ' aria-current="true"';
}

/* ---- nav (centre) ---- */

function navLink(
  item: Extract<(typeof MENUBAR_ITEMS)[number], { kind: "link" }>,
  active: MenubarOptions["active"],
  path: string,
): string {
  const isActive = item.id === active;
  const classes = isActive ? "mb-link current" : "mb-link";
  const current = currentAttr(isActive, item.href, path);
  return `<a class="${classes}" href="${escapeAttr(item.href)}"${current}>${escapeHtml(item.label)}</a>`;
}

function navToggle(
  item: Extract<(typeof MENUBAR_ITEMS)[number], { kind: "menu" }>,
): string {
  return `<button type="button" class="mb-link mb-toggle" data-mb-menu="${escapeAttr(
    item.id,
  )}" aria-expanded="false" aria-haspopup="true" aria-controls="mb-mega-${escapeAttr(
    item.id,
  )}">${escapeHtml(item.label)}</button>`;
}

function navHtml(active: MenubarOptions["active"], path: string): string {
  const items = MENUBAR_ITEMS.map((item) =>
    item.kind === "link" ? navLink(item, active, path) : navToggle(item),
  ).join("");
  return `<nav class="mb-nav" aria-label="Primary">${items}</nav>`;
}

/* ---- account (right) ---- */

function guestActionsHtml(): string {
  return `<a class="mb-signin" href="${escapeAttr(LOGIN_HREF)}">Sign in</a><a class="mb-cta" href="${escapeAttr(
    SIGNUP_HREF,
  )}">Create account</a>`;
}

function avatarButtonHtml(account: MenubarAccount): string {
  const name = account.displayName.trim() !== "" ? account.displayName : "your profile";
  const username = typeof account.username === "string" ? account.username.trim() : "";
  const label =
    username !== ""
      ? `Account menu for ${name} @${username}`
      : `Account menu for ${name}`;
  return `<button type="button" class="mb-avatarbtn" data-mb-menu="account" aria-expanded="false" aria-haspopup="true" aria-controls="mb-mega-account" aria-label="${escapeAttr(
    label,
  )}"><span class="mb-avatar" aria-hidden="true">${PERSON_SVG}</span><span class="mb-tri" aria-hidden="true"></span></button>`;
}

function burgerHtml(): string {
  return `<button type="button" class="mb-burger" data-mb-burger aria-expanded="false" aria-controls="mb-panel" aria-label="Menu">${BURGER_OPEN_SVG}${BURGER_CLOSE_SVG}</button>`;
}

/* ---- mega sections ---- */

function megaColumn(column: MegaColumn): string {
  const links = column.links
    .map((link) =>
      link.lead === true
        ? `<a class="mb-big" href="${escapeAttr(link.href)}">${escapeHtml(link.label)}</a>`
        : `<a class="mb-small" href="${escapeAttr(link.href)}">${escapeHtml(link.label)}</a>`,
    )
    .join("");
  return `<div class="mb-mega-col"><p class="mb-kicker">${escapeHtml(
    column.label,
  )}</p>${links}</div>`;
}

function collectionsMegaHtml(): string {
  const panel = MEGA_PANELS.find((candidate) => candidate.id === "collections");
  if (!panel) return "";
  return `<section class="mb-mega" id="mb-mega-collections" data-mb-panel="collections" aria-label="Collections menu"><div class="mb-mega-inner">${panel.columns
    .map(megaColumn)
    .join("")}</div></section>`;
}

function mysteriesMegaHtml(): string {
  const panel = MEGA_PANELS.find((candidate) => candidate.id === "mysteries");
  if (!panel) return "";
  return `<section class="mb-mega" id="mb-mega-mysteries" data-mb-panel="mysteries" aria-label="Mysteries menu"><div class="mb-mega-inner">${panel.columns
    .map(megaColumn)
    .join("")}</div></section>`;
}

function accountMegaHtml(account: MenubarAccount): string {
  const name = account.displayName.trim() !== "" ? account.displayName : "Your profile";
  const username = typeof account.username === "string" ? account.username.trim() : "";
  const handle =
    username !== "" ? `<p class="mb-handle">@${escapeHtml(username)}</p>` : "";
  const links = ACCOUNT_LINKS.map(
    (link) =>
      `<a class="mb-small" href="${escapeAttr(link.href)}">${escapeHtml(link.label)}</a>`,
  ).join("");
  return `<section class="mb-mega" id="mb-mega-account" data-mb-panel="account" aria-label="Account menu"><div class="mb-mega-inner">
<div class="mb-mega-col"><p class="mb-kicker">Account</p><span class="mb-big">${escapeHtml(
    name,
  )}</span>${handle}</div>
<div class="mb-mega-col"><p class="mb-kicker">${escapeHtml(
    ACCOUNT_SECTION_LABEL,
  )}</p>${links}</div>
<div class="mb-mega-col"><p class="mb-kicker">Session</p><form class="mb-signout" method="post" action="${escapeAttr(
    SIGNOUT_ACTION,
  )}"><button type="submit" class="mb-small">Sign Out</button></form></div>
</div></section>`;
}

/* ---- mobile burger panel ---- */

function mobileLink(
  link: NavLink,
  currentPath: string,
  sub: boolean,
  currentHref?: string,
): string {
  const isCommunity = link.label === "Community" && link.href === COMMUNITY_HREF;
  const isCurrent = currentHref !== undefined ? link.href === currentHref : isCommunity;
  const classes = sub
    ? "mb-panel-link mb-panel-link--sub"
    : isCurrent
      ? "mb-panel-link current"
      : "mb-panel-link";
  const current = isCurrent
    ? currentHref !== undefined
      ? ' aria-current="page"'
      : currentAttr(true, link.href, currentPath)
    : "";
  return `<a class="${classes}" href="${escapeAttr(link.href)}"${current}>${escapeHtml(
    link.label,
  )}</a>`;
}

function mobileGroup(
  label: string,
  links: readonly NavLink[],
  currentPath: string,
  sub: boolean,
  currentHref?: string,
): string {
  if (links.length === 0) return "";
  const items = links.map((link) => mobileLink(link, currentPath, sub, currentHref)).join("");
  return `<p class="mb-panel-label">${escapeHtml(label)}</p>${items}`;
}

/**
 * The v11 burger panel, in nav order: Home / Collections (Maps, Wills) /
 * Learning / Mysteries (Core Parishes, Ring Project, All Mysteries) /
 * Community — then the shell's "Your research" destinations (when given)
 * and the logged-out auth actions (Sign in + Create account).
 */
function mobilePanelHtml(options: MenubarOptions, path: string): string {
  const nav = MENUBAR_ITEMS.map((item) => {
    if (item.kind === "link") return mobileLink({ label: item.label, href: item.href }, path, false);
    const panel = MEGA_PANELS.find((candidate) => candidate.id === item.id);
    const leads = (panel?.columns[0]?.links ?? []).filter((link) => link.lead === true);
    return mobileGroup(item.label, leads, path, true);
  }).join("");
  const research = options.researchLinks ?? [];
  const researchHtml = mobileGroup("Your research", research, path, false);
  const adminLinks = options.adminLinks ?? [];
  const adminHtml = mobileGroup("Admin", adminLinks, path, false, options.adminCurrentHref ?? "");
  // Auth panel actions only ever appear for logged-OUT readers; a signed-in
  // account never renders Sign in / Create account anywhere (panelAuth can
  // further opt a guest surface out, but never opt a session in).
  const showAuth =
    (options.panelAuth ?? (options.account ? "none" : "both")) === "both" &&
    (options.account ?? null) === null;
  const auth = showAuth
    ? `<a class="mb-panel-link" href="${escapeAttr(
        LOGIN_HREF,
      )}">Sign in</a><a class="mb-panel-link" href="${escapeAttr(SIGNUP_HREF)}">Create account</a>`
    : "";
  return `<nav class="mb-mobile" id="mb-panel" aria-label="Menu"><div class="mb-mobile-inner">${nav}${researchHtml}${adminHtml}${auth}</div></nav>`;
}

/* ---- the component ---- */

export function renderMenubar(options: MenubarOptions = {}): string {
  const account = options.account ?? null;
  const active = options.active ?? null;
  const path = normalizePath(options.currentPath ?? "");
  const headerClass = options.dash === true ? "mb-top mb-top--dash" : "mb-top";
  const brand = `<a class="mb-brand" href="${escapeAttr(
    COMMUNITY_HREF,
  )}" aria-label="${escapeAttr(SITE_NAME)}"><img class="mb-logo" src="${escapeAttr(
    LOGO_SRC,
  )}" width="36" height="36" alt=""><span>${escapeHtml(SITE_NAME)}</span></a>`;
  const right =
    account !== null
      ? `${avatarButtonHtml(account)}${burgerHtml()}`
      : `${guestActionsHtml()}${burgerHtml()}`;
  const megas =
    account !== null
      ? `${collectionsMegaHtml()}${mysteriesMegaHtml()}${accountMegaHtml(account)}`
      : `${collectionsMegaHtml()}${mysteriesMegaHtml()}`;
  return `<header class="${headerClass}" id="mb-top">
  <div class="mb-bar"><div class="mb-bar-inner">
    ${brand}
    ${navHtml(active, path)}
    <div class="mb-account">${right}</div>
  </div></div>
  ${megas}
  ${mobilePanelHtml(options, path)}
</header>`;
}

/** The sidebar destinations the shell keeps reachable in the burger panel. */
export function shellResearchLinks(): readonly NavLink[] {
  return SIDEBAR_SLOTS.filter((slot) => slot.available && slot.href !== null).map(
    (slot) => ({ label: slot.label, href: slot.href as string }),
  );
}

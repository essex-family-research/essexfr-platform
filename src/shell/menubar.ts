/**
 * Platform chrome adapter over the pinned Shared Design System v1.0.0
 * Menubar / Footer artifacts (`src/generated/design-system/`).
 *
 * The canonical generated artifacts own the Menubar markup, navigation data,
 * CSS and behaviour, the Footer markup/CSS and the navigation config. This
 * module is deliberately thin: it only supplies what is platform-specific:
 *  - real session state (guest vs authenticated member/owner, real name and
 *    @handle, never a fake login);
 *  - environment-aware URLs (platform-owned routes stay same-origin; public
 *    content links resolve to the main site `https://essexfr.org`);
 *  - platform current/aria state (page vs section, matching the platform
 *    shell's active option);
 *  - the platform account destinations (real Notifications email settings,
 *    real Profile, and Sign Out as a same-origin POST form to /wall/logout);
 *  - sidebar compatibility: the mobile panel keeps the dashboard's
 *    Discover / My research / Write / Settings and Admin destinations;
 *  - the signed-in dashboard burger breakpoint hook (`site-header--dash`).
 *
 * No generated file is edited. The canonical renderer is called first; the
 * few post-render adapter steps are exact, tested string replacements for the
 * capabilities the canonical model does not express (POST sign-out, the
 * platform Notifications destination, platform mobile groups/current state).
 */

import { escapeAttr, escapeHtml } from "../design/components";
import {
  FOOTER_CONFIG,
  renderFooterFromConfig,
  type ChromeFooterConfig,
  type ChromeFooterLink,
} from "../generated/design-system/footer.mjs";
import { renderIcon } from "../generated/design-system/icons.mjs";
import {
  NAVIGATION,
  renderMenubarFromConfig,
  type ChromeAuth,
  type ChromeMega,
  type ChromeModel,
  type ChromeNavLink,
  type ChromeNavigationConfig,
  type ChromePrimaryItem,
  type ChromeSession,
} from "../generated/design-system/menubar.mjs";
import {
  COMMUNITY_HREF,
  LOGIN_HREF,
  NOTIFICATIONS_HREF,
  PROFILE_HREF,
  SIGNOUT_ACTION,
  SIGNUP_HREF,
  SIDEBAR_SLOTS,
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
   * Which platform section is current: "home" | "community" | null. The
   * adapter maps it onto the canonical navigation config's active state.
   */
  active?: "home" | "community" | null;
  /** Current normalised path for the aria-current="page" comparison. */
  currentPath?: string;
  /**
   * Platform-only "Your research" group for the canonical mobile panel
   * (shell pages keep the sidebar destinations reachable on mobile:
   * Discover / My research / Write / Settings).
   */
  researchLinks?: readonly NavLink[];
  /**
   * Grant-gated Admin destinations for the canonical mobile panel (same
   * links as the dashboard sidebar/drawer): `[Admin → /admin]` on other
   * pages, or the six Admin section links while on `/admin`.
   */
  adminLinks?: readonly NavLink[];
  /** Href of the current Admin section (marks aria-current="page"). */
  adminCurrentHref?: string;
  /**
   * Logged-out panel actions: "both" (guest surfaces keep the auth panel
   * actions) or "none". Canonical mobile auth actions are only emitted for a
   * guest session; a signed-in session never receives Sign in / Create
   * account in the mobile panel.
   */
  panelAuth?: "both" | "none";
  /**
   * Dashboard chrome: adds the `site-header--dash` platform class so the
   * shared burger opens the canonical mobile panel below 1024px (the
   * dashboard sidebar's breakpoint) instead of only the canonical 760px.
   */
  dash?: boolean;
}

export interface FooterOptions {
  /**
   * Signed-in app pages omit the "Create account" link from the About
   * column: a signed-in member does not need the sign-up page (SHELL-R1).
   */
  signedIn?: boolean;
}

/** The main site origin that owns the public Essex content links. */
export const MAIN_SITE_ORIGIN = "https://essexfr.org";

/* ---- environment-aware URL wiring ---- */

const PLATFORM_ROUTE_PREFIXES = ["/community", "/wall", "/editor", "/admin"];

/**
 * Resolve a canonical navigation/footer href for the platform environment.
 * Platform-owned routes stay same-origin; every other relative public path
 * (`/`, `/maps/`, `/wills/`, `/learning/…`, `/mysteries/…`) resolves to the
 * main site so no link is ever dead on the platform preview origin.
 */
export function resolvePlatformChromeHref(href: string): string {
  if (href === "") return href; // placeholder filled by auth.communityUrl
  if (href.startsWith("#")) return href;
  if (!href.startsWith("/")) return href;
  for (const prefix of PLATFORM_ROUTE_PREFIXES) {
    if (href === prefix || href.startsWith(`${prefix}/`) || href.startsWith(`${prefix}?`)) {
      return href;
    }
  }
  return `${MAIN_SITE_ORIGIN}${href}`;
}

function mapNavLink(link: ChromeNavLink): ChromeNavLink {
  return {
    ...link,
    href: link.hrefPlaceholder === "community" ? link.href : resolvePlatformChromeHref(link.href),
  };
}

function mapMega(mega: ChromeMega): ChromeMega {
  return {
    ...mega,
    sections: mega.sections.map((section) => ({
      ...section,
      links: section.links.map(mapNavLink),
    })),
  };
}

function mapPrimary(item: ChromePrimaryItem): ChromePrimaryItem {
  if (item.type === "link") {
    return {
      ...item,
      ...mapNavLink(item),
      // Platform shell pages highlight the Community section; add the
      // canonical activeFor hook so the shared renderer marks it current.
      ...(item.id === "community" ? { activeFor: "community" } : {}),
    };
  }
  return item;
}

/** Canonical navigation config with platform-only URL/active wiring. */
export const PLATFORM_NAVIGATION: ChromeNavigationConfig = {
  ...NAVIGATION,
  brand: { ...NAVIGATION.brand, homeHref: resolvePlatformChromeHref(NAVIGATION.brand.homeHref) },
  megas: Object.fromEntries(
    Object.entries(NAVIGATION.megas).map(([id, mega]) => [id, mapMega(mega)]),
  ) as Record<string, ChromeMega>,
  primary: NAVIGATION.primary.map(mapPrimary),
};

const FOOTER_ACCOUNT_HREF = "https://essexfr.org/account";

function mapFooterLink(link: ChromeFooterLink, signedIn: boolean): ChromeFooterLink | null {
  if (link.href === FOOTER_ACCOUNT_HREF) {
    // Platform account creation is the Worker sign-up route, not the main
    // site account page; signed-in pages omit the link entirely (SHELL-R1).
    return signedIn ? null : { href: SIGNUP_HREF, label: "Create account" };
  }
  return { ...link, href: resolvePlatformChromeHref(link.href) };
}

/** Canonical footer config with platform-only URL/sign-in wiring. */
export function platformFooterConfig(options: FooterOptions = {}): ChromeFooterConfig {
  const signedIn = options.signedIn === true;
  return {
    ...FOOTER_CONFIG,
    brandHref: resolvePlatformChromeHref(FOOTER_CONFIG.brandHref),
    columns: FOOTER_CONFIG.columns.map((column) => {
      if (!column.links) return { ...column };
      const links = column.links
        .map((link) => mapFooterLink(link, signedIn))
        .filter((link): link is ChromeFooterLink => link !== null);
      return { ...column, links };
    }),
  };
}

/** Render the canonical shared Footer with platform URL/session wiring. */
export function renderFooter(options: FooterOptions = {}): string {
  return renderFooterFromConfig(platformFooterConfig(options));
}

/* ---- menubar adapter helpers ---- */

function normalizePath(path: string): string {
  const withoutQuery = (path.split(/[?#]/)[0] ?? "/") || "/";
  if (withoutQuery.length > 1 && withoutQuery.endsWith("/")) {
    const trimmed = withoutQuery.replace(/\/+$/, "");
    return trimmed === "" ? "/" : trimmed;
  }
  return withoutQuery;
}

/**
 * Platform pathname of an anchor href, or null when it leaves the platform
 * (external main-site/public links are never the current platform page).
 */
function platformHrefPath(href: string): string | null {
  if (!href.startsWith("/") || href.startsWith("//")) return null;
  return normalizePath(href);
}

function sessionFor(account: MenubarAccount | null): ChromeSession {
  if (account === null) return { state: "guest" };
  const name = account.displayName.trim();
  const handle = (account.username ?? "").trim();
  // The canonical model requires a real name or handle for an authenticated
  // session; fall back to the canonical account heading only when the session
  // genuinely carries neither (never fabricate a person).
  return { state: "authenticated", name: name || handle || "Your account", handle };
}

/**
 * Canonical renderer only emits aria-current="page". Keep the platform's
 * accurate page-vs-section semantics: an anchor is "page" only when its
 * platform pathname equals the current page; otherwise it is "true".
 */
function downgradeNonExactCurrent(html: string, actualPath: string): string {
  return html.replace(/<a\s([^>]*?)aria-current="page"([^>]*)>/g, (match, before: string, after: string) => {
    const href = /href="([^"]*)"/.exec(`${before} ${after}`)?.[1] ?? "";
    const path = platformHrefPath(href);
    if (path !== null && path === actualPath) return match;
    return match.replace('aria-current="page"', 'aria-current="true"');
  });
}

function mobileGroupHtml(
  kicker: string,
  links: readonly NavLink[],
  adminCurrentHref?: string,
): string {
  if (links.length === 0) return "";
  const items = links
    .map((link) => {
      const current =
        adminCurrentHref !== undefined && adminCurrentHref !== "" && link.href === adminCurrentHref
          ? ' aria-current="page"'
          : "";
      return `<a href="${escapeAttr(link.href)}"${current}>${escapeHtml(link.label)}</a>`;
    })
    .join("\n            ");
  return `<div>
        <p class="kicker">${escapeHtml(kicker)}</p>
        <div class="small">
            ${items}
        </div>
      </div>
      `;
}

/** Mark the canonical mobile Community link current like the platform did. */
function markMobileCommunityCurrent(html: string, active: MenubarOptions["active"], actualPath: string): string {
  const isCommunity = active === "community" || actualPath === "/community" || actualPath.startsWith("/community/");
  if (!isCommunity) return html;
  const value = actualPath === "/community" ? "page" : "true";
  return html.replace(
    `<a class="big" href="${COMMUNITY_HREF}">Community</a>`,
    `<a class="big" href="${COMMUNITY_HREF}" aria-current="${value}">Community</a>`,
  );
}

function replaceSignOutWithPostForm(html: string): string {
  const form = (cls: string, buttonCls: string): string =>
    `<form class="${cls}" method="post" action="${SIGNOUT_ACTION}"><button type="submit" class="${buttonCls}">Sign Out</button></form>`;
  return html
    .replace(
      `<a class="cta" href="${SIGNOUT_ACTION}">Sign Out</a>`,
      form("site-signout site-signout--cta", "cta"),
    )
    .replace(
      `<a href="${SIGNOUT_ACTION}">Sign Out</a>`,
      form("site-signout", "site-signout-btn"),
    );
}

/**
 * The canonical renderer emits the guest bar auth links unconditionally and
 * hides them with CSS for an authenticated header. The platform removes them
 * from signed-in markup so no hidden Sign in / Create account controls exist
 * for a signed-in session.
 */
function removeGuestBarAuth(html: string): string {
  return html.replace(
    `<a class="signin" href="${LOGIN_HREF}">Sign in</a>\n        <a class="cta" href="${SIGNUP_HREF}">Create account</a>\n        `,
    "",
  );
}

/* ---- the platform Menubar ---- */

export function renderMenubar(options: MenubarOptions = {}): string {
  const account = options.account ?? null;
  const active = options.active ?? null;
  const actualPath = normalizePath(options.currentPath ?? "/");

  const session = sessionFor(account);
  const auth: ChromeAuth = {
    signInUrl: LOGIN_HREF,
    signUpUrl: SIGNUP_HREF,
    profileUrl: PROFILE_HREF,
    communityUrl: COMMUNITY_HREF,
    ...(account !== null ? { signOutUrl: SIGNOUT_ACTION } : {}),
  };

  // The platform passes an explicit active section; the canonical renderer
  // derives current state from model.pathname + config.activeFor.
  const activePath =
    active === "community" ? COMMUNITY_HREF : active === "home" ? "/" : actualPath;
  const model: ChromeModel = { pathname: activePath, session, auth };

  let html = renderMenubarFromConfig(PLATFORM_NAVIGATION, model, renderIcon);

  html = markMobileCommunityCurrent(html, active, actualPath);

  // Canonical account mega maps Notifications to auth.communityUrl; the
  // platform's real notifications destination is the Profile email settings.
  html = html.replace(
    `<a href="${COMMUNITY_HREF}">Notifications `,
    `<a href="${NOTIFICATIONS_HREF}">Notifications `,
  );

  // Real sign-out: same-origin POST form, never a GET link. Signed-in pages
  // carry no guest Sign in / Create account controls.
  if (account !== null) {
    html = replaceSignOutWithPostForm(html);
    html = removeGuestBarAuth(html);
  }

  html = downgradeNonExactCurrent(html, actualPath);

  // Sidebar compatibility: keep the dashboard destinations in the canonical
  // mobile panel (before the canonical auth block). Injected after the
  // aria-current downgrade so the exact adminCurrentHref match stays "page".
  const groups = [
    mobileGroupHtml("Your research", options.researchLinks ?? []),
    mobileGroupHtml("Admin", options.adminLinks ?? [], options.adminCurrentHref),
  ].join("");
  if (groups !== "") {
    html = html.replace('<div class="mm-auth">', `${groups}<div class="mm-auth">`);
  }

  if (options.dash === true) {
    html = html.replace(
      '<header id="top" class="site-header" data-menubar',
      '<header id="top" class="site-header site-header--dash" data-menubar',
    );
  }
  return html;
}

/** The sidebar destinations the shell keeps reachable in the burger panel. */
export function shellResearchLinks(): readonly NavLink[] {
  return SIDEBAR_SLOTS.filter((slot) => slot.available && slot.href !== null).map(
    (slot) => ({ label: slot.label, href: slot.href as string }),
  );
}

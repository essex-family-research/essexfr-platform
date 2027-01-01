/**
 * Platform navigation model — the single source of truth for the links the
 * platform itself owns (app sidebar slots, platform Worker routes and
 * `/community` routes).
 *
 * The shared Menubar / Footer link data (primary navigation, mega panels,
 * account destinations, footer columns) is no longer duplicated here: it is
 * owned by the pinned Shared Design System `navigation.json` /
 * `footer.mjs` artifacts and consumed through the thin adapter in
 * `src/shell/menubar.ts`.
 *
 * Rules (contract `nav.ts`):
 * - Hidden sidebar slots are data only: `href: null`, `available: false`,
 *   `shipsIn` set; renderers emit nothing for them.
 * - Platform-owned internal destinations stay on the platform origin; public
 *   content links are resolved to the main site by the chrome adapter.
 */

/** A navigation link. Used for platform-only mobile panel groups. */
export interface NavLink {
  label: string;
  href: string;
  lead?: boolean;
}

export type IconName =
  | "compass"
  | "book-open"
  | "pen-line"
  | "users"
  | "columns"
  | "bookmark"
  | "file-text"
  | "activity"
  | "gear"
  | "search"
  | "chevron-down"
  | "menu"
  | "close"
  | "check"
  | "alert"
  | "arrow-right";

export const SITE_NAME = "Essex Family Research";
export const LOGO_SRC = "/logo-wood.svg";

/** Main site home — used by structured data/breadcrumbs. */
export const HOME_HREF = "https://essexfr.org/";

/* ---- Live Worker routes used by platform shell links. ---- */
export const COMMUNITY_HREF = "/community";
export const WALL_HREF = "/wall";
// V50-04: the sidebar "Write / Editor" row points at the real editor page
// (gate V50_EDITOR; rollback = flag off → /editor answers 404 and the legacy
// owner /wall/articles/new flow stays reachable from My research).
export const EDITOR_HREF = "/editor";
export const LOGIN_HREF = "/wall/login";
export const SIGNUP_HREF = "/wall/signup";
export const IMPORT_HREF = "/wall/import";
export const PROFILE_HREF = "/wall/profile";
// Menubar v11: the account mega's "Notifications" link. There is no dedicated
// /notifications route — the real notification settings live in the Email &
// notifications section of Profile & settings (the research-notifications
// toggle posts to /wall/profile/notifications and PRGs back to ?section=email),
// so the link goes straight to that real destination (never a dead "#").
export const NOTIFICATIONS_HREF = "/wall/profile?section=email";
/** Sign Out is a real same-origin POST to /wall/logout (never a GET link). */
export const SIGNOUT_ACTION = "/wall/logout";

/* ---- Sidebar slots (app context) ---- */
export type SidebarSlotId =
  | "discover"
  | "partners"
  | "my-research"
  | "rooms"
  | "editor"
  | "bookmarks"
  | "notes"
  | "activity"
  | "settings";
export interface SidebarSlot {
  id: SidebarSlotId;
  label: string;
  href: string | null;
  icon: IconName;
  available: boolean;
  shipsIn: string | null;
  group: "nav" | "space" | "profile";
}
export const SIDEBAR_SLOTS: readonly SidebarSlot[] = [
  { id: "discover", label: "Discover", href: COMMUNITY_HREF, icon: "compass", available: true, shipsIn: null, group: "nav" },
  { id: "partners", label: "Find partners", href: null, icon: "users", available: false, shipsIn: "V50-06", group: "nav" },
  { id: "my-research", label: "My research", href: WALL_HREF, icon: "book-open", available: true, shipsIn: null, group: "nav" },
  { id: "rooms", label: "Research rooms", href: null, icon: "columns", available: false, shipsIn: "V50-12", group: "nav" },
  { id: "editor", label: "Write / Editor", href: EDITOR_HREF, icon: "pen-line", available: true, shipsIn: null, group: "nav" },
  { id: "bookmarks", label: "Bookmarks", href: null, icon: "bookmark", available: false, shipsIn: "V50-08/11", group: "space" },
  { id: "notes", label: "Notes", href: null, icon: "file-text", available: false, shipsIn: "V50-11", group: "space" },
  { id: "activity", label: "Activity", href: null, icon: "activity", available: false, shipsIn: "V50-11", group: "space" },
  { id: "settings", label: "Settings", href: PROFILE_HREF, icon: "gear", available: true, shipsIn: null, group: "profile" },
];
export const SIDEBAR_SPACE_LABEL = "My space";

/* ---- /community routing foundation ---- */
export interface CommunityRoute {
  segment: string;
  id: string;
  label: string;
  available: boolean;
  shipsIn: string | null;
}
export const COMMUNITY_ROUTES: readonly CommunityRoute[] = [
  { segment: "", id: "discover", label: "Discover", available: true, shipsIn: null },
  { segment: "partners", id: "partners", label: "Find partners", available: false, shipsIn: "V50-06" },
  { segment: "rooms", id: "rooms", label: "Research rooms", available: false, shipsIn: "V50-12" },
  { segment: "bookmarks", id: "bookmarks", label: "Bookmarks", available: false, shipsIn: "V50-08/11" },
  { segment: "notes", id: "notes", label: "Notes", available: false, shipsIn: "V50-11" },
  { segment: "activity", id: "activity", label: "Activity", available: false, shipsIn: "V50-11" },
  { segment: "settings", id: "settings", label: "Settings", available: false, shipsIn: "V50-03" },
];

/**
 * segments = path segments after /community ([] for /community). Returns the
 * declared route (available or not) or null when unknown/multi-segment.
 */
export function resolveCommunityRoute(segments: readonly string[]): CommunityRoute | null {
  if (segments.length === 0) {
    return COMMUNITY_ROUTES.find((route) => route.segment === "") ?? null;
  }
  if (segments.length !== 1) {
    return null;
  }
  return COMMUNITY_ROUTES.find((route) => route.segment === segments[0]) ?? null;
}

/** Live platform-owned internal routes used by shell links. */
export const INTERNAL_ALLOWLIST: readonly string[] = [
  "/",
  COMMUNITY_HREF,
  WALL_HREF,
  EDITOR_HREF,
  LOGIN_HREF,
  SIGNUP_HREF,
  IMPORT_HREF,
  PROFILE_HREF,
  NOTIFICATIONS_HREF,
  SIGNOUT_ACTION,
];

/**
 * Same as wall initials(): first + last word that STARTS WITH A LETTER
 * (digits never become initials — "Synthetic Shot Member 40bff56f" → "SM",
 * never "S4"), uppercase, max 2, fallback "O".
 */
export function monogram(displayName: string): string {
  const words = displayName.trim().split(/\s+/).filter((word) => /^\p{L}/u.test(word));
  const first = words[0]?.[0] ?? "O";
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return `${first}${last}`.toUpperCase().slice(0, 2);
}

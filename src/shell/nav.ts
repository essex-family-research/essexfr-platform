/**
 * V50 shell navigation model — the single source of truth for every link the
 * shell renders (header pill, mega panels, sidebar slots, mobile menu, footer).
 *
 * Rules (contract `nav.ts`):
 * - Hidden sidebar slots are data only: `href: null`, `available: false`,
 *   `shipsIn` set; renderers emit nothing for them.
 * - External destinations are limited to the 12 verified essexfr.org URLs in
 *   `EXTERNAL_ALLOWLIST`; internal destinations to `INTERNAL_ALLOWLIST`.
 * - No `#`-only hrefs, no placeholder or legacy control strings.
 */

/** A navigation link. `lead` marks the large entries in a mega column. */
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

/* ---- Verified external destinations (live static site, main 9095a6f). ---- */
export const HOME_HREF = "https://essexfr.org/";
export const LEARNING_HREF = "https://essexfr.org/learning/";
export const MYSTERIES_HREF = "https://essexfr.org/mysteries/";
export const MYSTERIES_CORE_HREF = "https://essexfr.org/mysteries/#districts";
export const MYSTERIES_RING_HREF = "https://essexfr.org/mysteries/#parish-tools";
export const MAPS_HREF = "https://essexfr.org/maps";
export const WILLS_HREF = "https://essexfr.org/wills";
export const BLOG_HREF = "https://essexfr.org/blog";
export const SEARCH_HREF = "https://essexfr.org/search";
export const ACCOUNT_HREF = "https://essexfr.org/account";
export const ABOUT_HREF = "https://essexfr.org/about";
export const CONTACT_HREF = "https://essexfr.org/contact";

/* ---- Live Worker routes used by shell links. ---- */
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

/* ---- Header pill ---- */
export type PillItem =
  | { kind: "link"; id: "home" | "learning" | "community"; label: string; href: string }
  | { kind: "menu"; id: "collections" | "mysteries"; label: string };

export const MENUBAR_ITEMS: readonly PillItem[] = [
  { kind: "link", id: "home", label: "Home", href: HOME_HREF },
  { kind: "menu", id: "collections", label: "Collections" },
  { kind: "link", id: "learning", label: "Learning", href: LEARNING_HREF },
  { kind: "menu", id: "mysteries", label: "Mysteries" },
  { kind: "link", id: "community", label: "Community", href: COMMUNITY_HREF },
];

/* ---- Mega panels (menubar v11 mockup columns; every href verified) ----
 *
 * Column kickers follow mockup v11 exactly ("Explore …" / "Browse" / "More
 * from …"). `lead` links are the mockup's 27px big links; the rest are the
 * 15px small links. Mockup secondary labels with NO real destination are
 * omitted (never faked), reported in progress-mimo.md:
 *   Collections: "Parishes", "Archives", "How to read a will", "Map guides".
 *   Mysteries:   "New evidence", "Research methods", "Contribute a clue".
 * Replacements drawn from existing verified routes: "Search all records" →
 * the live search page, "Request help" → the live contact page, "Unsolved
 * cases" → the mysteries hub (same destination the footer's "Unsolved
 * mysteries" link already uses), plus the pre-v11 verified pairs that keep
 * every existing destination reachable from the panel.
 */
export interface MegaColumn {
  label: string;
  links: readonly NavLink[];
}
export interface MegaPanel {
  id: "collections" | "mysteries";
  label: string;
  columns: readonly MegaColumn[];
}

export const MEGA_PANELS: readonly MegaPanel[] = [
  {
    id: "collections",
    label: "Collections",
    columns: [
      {
        label: "Explore Collections",
        links: [
          { label: "Maps", href: MAPS_HREF, lead: true },
          { label: "Wills", href: WILLS_HREF, lead: true },
        ],
      },
      {
        label: "Browse",
        links: [
          { label: "Search all records", href: SEARCH_HREF },
          { label: "Parish maps & boundaries", href: MAPS_HREF },
          { label: "Probate records & wills", href: WILLS_HREF },
        ],
      },
      {
        label: "More from Collections",
        links: [
          { label: "Learning guides", href: LEARNING_HREF },
          { label: "Request help", href: CONTACT_HREF },
        ],
      },
    ],
  },
  {
    id: "mysteries",
    label: "Mysteries",
    columns: [
      {
        label: "Explore Mysteries",
        links: [
          { label: "Core Parishes", href: MYSTERIES_CORE_HREF, lead: true },
          { label: "Ring Project", href: MYSTERIES_RING_HREF, lead: true },
          { label: "All Mysteries", href: MYSTERIES_HREF, lead: true },
        ],
      },
      {
        label: "Browse",
        links: [
          { label: "Unsolved cases", href: MYSTERIES_HREF },
          { label: "The four core districts", href: MYSTERIES_CORE_HREF },
        ],
      },
      {
        label: "More from Mysteries",
        links: [
          { label: "Thorndon Hall ring research", href: MYSTERIES_RING_HREF },
          { label: "Maps", href: MAPS_HREF },
          { label: "Wills", href: WILLS_HREF },
        ],
      },
    ],
  },
];

/* ---- Account mega (menubar v11, signed-in only): real destinations ---- */
export interface AccountLink {
  label: string;
  href: string;
}
export const ACCOUNT_SECTION_LABEL = "Your account";
export const ACCOUNT_LINKS: readonly AccountLink[] = [
  // "Notifications ›" — no /notifications route exists; the closest REAL
  // dashboard destination is the Profile & settings email/notifications
  // section (see NOTIFICATIONS_HREF above).
  { label: "Notifications ›", href: NOTIFICATIONS_HREF },
  { label: "Profile", href: PROFILE_HREF },
];
/** Sign Out is a real POST to /wall/logout (rendered as a form, not a link). */
export const SIGNOUT_ACTION = "/wall/logout";

/* ---- Footer (Phase 1 editorial link set, v50 copy) ---- */
export const FOOTER_EXPLORE_LINKS: readonly NavLink[] = [
  { label: "Parish maps", href: MAPS_HREF },
  { label: "Historic wills", href: WILLS_HREF },
  { label: "Learning guides", href: LEARNING_HREF },
  { label: "Unsolved mysteries", href: MYSTERIES_HREF },
];
export const FOOTER_ABOUT_LINKS: readonly NavLink[] = [
  { label: "Our family story", href: ABOUT_HREF },
  { label: "Blog", href: BLOG_HREF },
  { label: "Contact us", href: CONTACT_HREF },
  { label: "Create account", href: SIGNUP_HREF },
];
export const FOOTER_SOURCES_TEXT =
  "Parish registers, wills and land records for Essex families before 1852, researched family to family.";
export const FOOTER_NOTE =
  "© Essex Family Research · Wood Surname of Essex. Parish maps, wills and stories from centuries of Essex life.";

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

/** All external hrefs the shell may render (exact strings, incl. the two /mysteries/ anchors). */
export const EXTERNAL_ALLOWLIST: readonly string[] = [
  HOME_HREF,
  LEARNING_HREF,
  MYSTERIES_HREF,
  MYSTERIES_CORE_HREF,
  MYSTERIES_RING_HREF,
  MAPS_HREF,
  WILLS_HREF,
  BLOG_HREF,
  SEARCH_HREF,
  ACCOUNT_HREF,
  ABOUT_HREF,
  CONTACT_HREF,
];

/** Live internal routes used by shell links. */
export const INTERNAL_ALLOWLIST: readonly string[] = [
  COMMUNITY_HREF,
  WALL_HREF,
  EDITOR_HREF,
  LOGIN_HREF,
  SIGNUP_HREF,
  IMPORT_HREF,
  PROFILE_HREF,
  NOTIFICATIONS_HREF,
  SIGNOUT_ACTION,
  "/",
];

/** The lead (big) links of a panel's FIRST column — the mobile panel's nested items. */
export function megaLeadLinks(id: "collections" | "mysteries"): readonly NavLink[] {
  const panel = MEGA_PANELS.find((candidate) => candidate.id === id);
  const first = panel?.columns[0];
  return first ? first.links.filter((link) => link.lead === true) : [];
}

/**
 * Every live destination href for the mobile menu (menubar v11, unique, in
 * order): MENUBAR links + the mega panels' LEAD links (the burger panel shows
 * exactly Home / Collections(Maps, Wills) / Learning / Mysteries(Core
 * Parishes, Ring Project, All Mysteries) / Community per the v11 brief) +
 * available sidebar hrefs + Sign in + Create account.
 * Dedupe by href; first occurrence's label wins.
 */
export function mobileMenuDestinations(): readonly NavLink[] {
  const out: NavLink[] = [];
  const seen = new Set<string>();
  const push = (label: string, href: string): void => {
    if (seen.has(href)) return;
    seen.add(href);
    out.push({ label, href });
  };

  for (const item of MENUBAR_ITEMS) {
    if (item.kind === "link") {
      push(item.label, item.href);
    } else {
      // Menu labels have no destination of their own; their nested lead
      // links (Maps/Wills, Core Parishes/…) follow in panel order.
      for (const link of megaLeadLinks(item.id)) {
        push(link.label, link.href);
      }
    }
  }
  for (const slot of SIDEBAR_SLOTS) {
    if (slot.available && slot.href !== null) {
      push(slot.label, slot.href);
    }
  }
  push("Sign in", LOGIN_HREF);
  push("Create account", SIGNUP_HREF);
  return out;
}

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

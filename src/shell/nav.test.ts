import { describe, expect, it } from "vitest";

import {
  ACCOUNT_LINKS,
  COMMUNITY_ROUTES,
  EDITOR_HREF,
  EXTERNAL_ALLOWLIST,
  FOOTER_ABOUT_LINKS,
  FOOTER_EXPLORE_LINKS,
  FOOTER_NOTE,
  FOOTER_SOURCES_TEXT,
  INTERNAL_ALLOWLIST,
  LOGIN_HREF,
  SIGNUP_HREF,
  MEGA_PANELS,
  MENUBAR_ITEMS,
  SIDEBAR_SLOTS,
  megaLeadLinks,
  monogram,
  mobileMenuDestinations,
  resolveCommunityRoute,
} from "./nav";
import type { NavLink, PillItem } from "./nav";

const isLinkPill = (item: PillItem): item is Extract<PillItem, { kind: "link" }> =>
  item.kind === "link";

const MENUBAR_LINKS = MENUBAR_ITEMS.filter(isLinkPill);
const MEGA_LINKS: readonly NavLink[] = MEGA_PANELS.flatMap((panel) =>
  panel.columns.flatMap((column) => column.links),
);
const FOOTER_LINKS: readonly NavLink[] = [...FOOTER_EXPLORE_LINKS, ...FOOTER_ABOUT_LINKS];
const SIDEBAR_HREFS = SIDEBAR_SLOTS.map((slot) => slot.href).filter(
  (href): href is string => href !== null,
);
const DESTINATIONS = mobileMenuDestinations();

/** Every href the nav model can hand to a renderer. */
const ALL_NAV_HREFS: readonly string[] = [
  ...MENUBAR_LINKS.map((link) => link.href),
  ...MEGA_LINKS.map((link) => link.href),
  ...ACCOUNT_LINKS.map((link) => link.href),
  ...FOOTER_LINKS.map((link) => link.href),
  ...SIDEBAR_HREFS,
  ...DESTINATIONS.map((link) => link.href),
];

describe("menubar pill items", () => {
  it("has the exact ids, labels and hrefs in order", () => {
    expect(MENUBAR_ITEMS).toEqual([
      { kind: "link", id: "home", label: "Home", href: "https://essexfr.org/" },
      { kind: "menu", id: "collections", label: "Collections" },
      { kind: "link", id: "learning", label: "Learning", href: "https://essexfr.org/learning/" },
      { kind: "menu", id: "mysteries", label: "Mysteries" },
      { kind: "link", id: "community", label: "Community", href: "/community" },
    ]);
  });

  it("has exactly two menu pills and three links", () => {
    expect(MENUBAR_ITEMS.filter((item) => item.kind === "menu").map((item) => item.id)).toEqual([
      "collections",
      "mysteries",
    ]);
    expect(MENUBAR_LINKS.map((link) => link.href)).toEqual([
      "https://essexfr.org/",
      "https://essexfr.org/learning/",
      "/community",
    ]);
  });
});

describe("mega panels", () => {
  it("collections has the exact three columns with exact label to href pairs", () => {
    const collections = MEGA_PANELS.find((panel) => panel.id === "collections");
    expect(collections?.label).toBe("Collections");
    expect(
      collections?.columns.map((column) => ({
        label: column.label,
        links: column.links.map((link) => ({
          label: link.label,
          href: link.href,
          lead: link.lead === true,
        })),
      })),
    ).toEqual([
      {
        label: "Explore Collections",
        links: [
          { label: "Maps", href: "https://essexfr.org/maps", lead: true },
          { label: "Wills", href: "https://essexfr.org/wills", lead: true },
        ],
      },
      {
        label: "Browse",
        links: [
          { label: "Search all records", href: "https://essexfr.org/search", lead: false },
          { label: "Parish maps & boundaries", href: "https://essexfr.org/maps", lead: false },
          { label: "Probate records & wills", href: "https://essexfr.org/wills", lead: false },
        ],
      },
      {
        label: "More from Collections",
        links: [
          { label: "Learning guides", href: "https://essexfr.org/learning/", lead: false },
          { label: "Request help", href: "https://essexfr.org/contact", lead: false },
        ],
      },
    ]);
  });

  it("mysteries has the exact three columns with exact label to href pairs", () => {
    const mysteries = MEGA_PANELS.find((panel) => panel.id === "mysteries");
    expect(mysteries?.label).toBe("Mysteries");
    expect(
      mysteries?.columns.map((column) => ({
        label: column.label,
        links: column.links.map((link) => ({
          label: link.label,
          href: link.href,
          lead: link.lead === true,
        })),
      })),
    ).toEqual([
      {
        label: "Explore Mysteries",
        links: [
          { label: "Core Parishes", href: "https://essexfr.org/mysteries/#districts", lead: true },
          {
            label: "Ring Project",
            href: "https://essexfr.org/mysteries/#parish-tools",
            lead: true,
          },
          { label: "All Mysteries", href: "https://essexfr.org/mysteries/", lead: true },
        ],
      },
      {
        label: "Browse",
        links: [
          { label: "Unsolved cases", href: "https://essexfr.org/mysteries/", lead: false },
          {
            label: "The four core districts",
            href: "https://essexfr.org/mysteries/#districts",
            lead: false,
          },
        ],
      },
      {
        label: "More from Mysteries",
        links: [
          {
            label: "Thorndon Hall ring research",
            href: "https://essexfr.org/mysteries/#parish-tools",
            lead: false,
          },
          { label: "Maps", href: "https://essexfr.org/maps", lead: false },
          { label: "Wills", href: "https://essexfr.org/wills", lead: false },
        ],
      },
    ]);
  });

  it("declares exactly the collections and mysteries panels in order", () => {
    expect(MEGA_PANELS.map((panel) => panel.id)).toEqual(["collections", "mysteries"]);
  });
});

describe("allowlists", () => {
  it("SHELL-R1: footer About ends with 'Create account' -> /wall/signup (no 'Create free account', no invitation wording)", () => {
    expect(SIGNUP_HREF).toBe("/wall/signup");
    expect(FOOTER_ABOUT_LINKS).toEqual([
      { label: "Our family story", href: "https://essexfr.org/about" },
      { label: "Blog", href: "https://essexfr.org/blog" },
      { label: "Contact us", href: "https://essexfr.org/contact" },
      { label: "Create account", href: "/wall/signup" },
    ]);
    expect(FOOTER_ABOUT_LINKS.some((link) => link.label === "Create free account")).toBe(false);
    expect(FOOTER_ABOUT_LINKS.some((link) => /invit/i.test(link.label))).toBe(false);
    expect(FOOTER_ABOUT_LINKS.some((link) => link.href === "https://essexfr.org/account")).toBe(false);
    expect(INTERNAL_ALLOWLIST).toContain("/wall/signup");
  });

  it("EXTERNAL_ALLOWLIST is exactly the 12 verified hrefs", () => {
    expect(EXTERNAL_ALLOWLIST).toEqual([
      "https://essexfr.org/",
      "https://essexfr.org/learning/",
      "https://essexfr.org/mysteries/",
      "https://essexfr.org/mysteries/#districts",
      "https://essexfr.org/mysteries/#parish-tools",
      "https://essexfr.org/maps",
      "https://essexfr.org/wills",
      "https://essexfr.org/blog",
      "https://essexfr.org/search",
      "https://essexfr.org/account",
      "https://essexfr.org/about",
      "https://essexfr.org/contact",
    ]);
    expect(EXTERNAL_ALLOWLIST).toHaveLength(12);
  });

  it("every allowlisted URL starts with https://essexfr.org/", () => {
    for (const href of EXTERNAL_ALLOWLIST) {
      expect(href.startsWith("https://essexfr.org/")).toBe(true);
    }
  });

  it("every external href in nav data is in EXTERNAL_ALLOWLIST", () => {
    for (const href of ALL_NAV_HREFS) {
      if (href.startsWith("https://") || href.startsWith("http://")) {
        expect(EXTERNAL_ALLOWLIST).toContain(href);
      }
    }
  });

  it("INTERNAL_ALLOWLIST is exactly the live internal routes", () => {
    expect(INTERNAL_ALLOWLIST).toEqual([
      "/community",
      "/wall",
      "/editor",
      "/wall/login",
      "/wall/signup",
      "/wall/import",
      "/wall/profile",
      "/wall/profile?section=email",
      "/wall/logout",
      "/",
    ]);
    expect(INTERNAL_ALLOWLIST).toHaveLength(10);
  });

  it("every internal href in nav data is in INTERNAL_ALLOWLIST", () => {
    for (const href of ALL_NAV_HREFS) {
      if (href.startsWith("/")) {
        expect(INTERNAL_ALLOWLIST).toContain(href);
      }
    }
  });
});

describe("sidebar slots", () => {
  it("available slots are exactly discover, my-research and editor with their hrefs", () => {
    const available = SIDEBAR_SLOTS.filter((slot) => slot.available);
    expect(available.map((slot) => [slot.id, slot.href])).toEqual([
      ["discover", "/community"],
      ["my-research", "/wall"],
      ["editor", "/editor"],
      ["settings", "/wall/profile"],
    ]);
  });

  it("hidden slots are unavailable, hrefless, with the recorded shipsIn values", () => {
    const expected: Record<string, string> = {
      partners: "V50-06",
      rooms: "V50-12",
      bookmarks: "V50-08/11",
      notes: "V50-11",
      activity: "V50-11",
    };
    const hidden = SIDEBAR_SLOTS.filter((slot) => !slot.available);
    expect(hidden.map((slot) => slot.id).sort()).toEqual(Object.keys(expected).sort());
    for (const slot of hidden) {
      expect(slot.available).toBe(false);
      expect(slot.href).toBeNull();
      expect(slot.shipsIn).toBe(expected[slot.id]);
    }
  });

  it("keeps the mockup slot order", () => {
    expect(SIDEBAR_SLOTS.map((slot) => slot.id)).toEqual([
      "discover",
      "partners",
      "my-research",
      "rooms",
      "editor",
      "bookmarks",
      "notes",
      "activity",
      "settings",
    ]);
  });

  it("every available slot href is in INTERNAL_ALLOWLIST", () => {
    for (const slot of SIDEBAR_SLOTS.filter((item) => item.available)) {
      expect(slot.href).not.toBeNull();
      expect(INTERNAL_ALLOWLIST).toContain(slot.href);
    }
  });
});

describe("mobileMenuDestinations", () => {
  it("returns unique hrefs", () => {
    const hrefs = DESTINATIONS.map((link) => link.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("lists menubar links and mega LEAD links first, in menu order, then sidebar, sign-in and sign-up", () => {
    // Menubar v11 order: each menu pill's LEAD links follow its position in
    // MENUBAR_ITEMS (Home, Maps, Wills, Learning, the three mysteries leads,
    // Community), then available sidebar hrefs, then auth entries.
    expect(DESTINATIONS.map((link) => [link.label, link.href])).toEqual([
      ["Home", "https://essexfr.org/"],
      ["Maps", "https://essexfr.org/maps"],
      ["Wills", "https://essexfr.org/wills"],
      ["Learning", "https://essexfr.org/learning/"],
      ["Core Parishes", "https://essexfr.org/mysteries/#districts"],
      ["Ring Project", "https://essexfr.org/mysteries/#parish-tools"],
      ["All Mysteries", "https://essexfr.org/mysteries/"],
      ["Community", "/community"],
      ["My research", "/wall"],
      ["Write / Editor", "/editor"],
      ["Settings", "/wall/profile"],
      ["Sign in", "/wall/login"],
      ["Create account", "/wall/signup"],
    ]);
    // The menubar link hrefs still appear, in their MENUBAR_ITEMS order.
    const hrefs = DESTINATIONS.map((link) => link.href);
    const menubarOrder = MENUBAR_LINKS.map((link) => hrefs.indexOf(link.href));
    expect(menubarOrder.every((index) => index >= 0)).toBe(true);
    expect([...menubarOrder].sort((a, b) => a - b)).toEqual(menubarOrder);
  });

  it("includes every mega LEAD link href (secondary-column links stay out of the mobile menu)", () => {
    const hrefs = DESTINATIONS.map((link) => link.href);
    const leads = [...megaLeadLinks("collections"), ...megaLeadLinks("mysteries")];
    expect(leads).toHaveLength(5);
    for (const link of leads) {
      expect(link.lead).toBe(true);
      expect(hrefs).toContain(link.href);
    }
    // Secondary-column-only destinations are intentionally absent on mobile:
    // "Search all records" and "Request help" have no other mobile source.
    expect(hrefs).not.toContain("https://essexfr.org/search");
    expect(hrefs).not.toContain("https://essexfr.org/contact");
    // Every mobile href still comes from the nav model's allowlists.
    for (const href of hrefs) {
      expect(
        href.startsWith("https://") ? EXTERNAL_ALLOWLIST : INTERNAL_ALLOWLIST,
      ).toContain(href);
    }
  });

  it("includes every available sidebar href and /wall/login", () => {
    const hrefs = DESTINATIONS.map((link) => link.href);
    for (const href of SIDEBAR_HREFS) {
      expect(hrefs).toContain(href);
    }
    expect(hrefs).toContain("/wall/login");
    expect(hrefs).toContain(LOGIN_HREF);
    expect(hrefs).toContain(EDITOR_HREF);
    expect(DESTINATIONS.find((link) => link.href === LOGIN_HREF)?.label).toBe("Sign in");
  });

  it("keeps the first label for a repeated href", () => {
    expect(DESTINATIONS.find((link) => link.href === "/community")?.label).toBe("Community");
    expect(DESTINATIONS.find((link) => link.href === "https://essexfr.org/maps")?.label).toBe(
      "Maps",
    );
  });
});

describe("resolveCommunityRoute", () => {
  it("[] resolves to the discover route", () => {
    expect(resolveCommunityRoute([])).toEqual({
      segment: "",
      id: "discover",
      label: "Discover",
      available: true,
      shipsIn: null,
    });
  });

  it("one matching segment resolves even when unavailable", () => {
    expect(resolveCommunityRoute(["partners"])).toMatchObject({
      id: "partners",
      available: false,
      shipsIn: "V50-06",
    });
    expect(resolveCommunityRoute(["rooms"])?.shipsIn).toBe("V50-12");
    expect(resolveCommunityRoute(["bookmarks"])?.shipsIn).toBe("V50-08/11");
    expect(resolveCommunityRoute(["notes"])?.shipsIn).toBe("V50-11");
    expect(resolveCommunityRoute(["activity"])?.shipsIn).toBe("V50-11");
    expect(resolveCommunityRoute(["settings"])?.shipsIn).toBe("V50-03");
  });

  it("unknown single segment returns null", () => {
    expect(resolveCommunityRoute(["xyz"])).toBeNull();
    expect(resolveCommunityRoute(["discover"])).toBeNull();
  });

  it("more than one segment returns null", () => {
    expect(resolveCommunityRoute(["partners", "extra"])).toBeNull();
    expect(resolveCommunityRoute(["a", "b", "c"])).toBeNull();
  });

  it("every declared segment resolves to itself", () => {
    for (const route of COMMUNITY_ROUTES) {
      const segments = route.segment === "" ? [] : [route.segment];
      expect(resolveCommunityRoute(segments)).toEqual(route);
    }
  });
});

describe("monogram", () => {
  it("uses first and last word initials", () => {
    expect(monogram("Michael Sample")).toBe("MS");
    expect(monogram("mary jane Watson")).toBe("MW");
    expect(monogram("  Ada   Lovelace  ")).toBe("AL");
  });

  it("single word uses only the first letter", () => {
    expect(monogram("Michael")).toBe("M");
    expect(monogram("ada")).toBe("A");
  });

  it("empty or blank falls back to O", () => {
    expect(monogram("")).toBe("O");
    expect(monogram("   ")).toBe("O");
  });

  it("letters only: digit words never become initials (polish round)", () => {
    expect(monogram("Michael Bui")).toBe("MB");
    expect(monogram("Synthetic Shot Member 40bff56f")).toBe("SM");
    expect(monogram("Ada 42")).toBe("A");
    expect(monogram("40bff56f")).toBe("O");
  });
});

describe("nav data hygiene", () => {
  it("never uses a hash-only href", () => {
    for (const href of ALL_NAV_HREFS) {
      expect(href).not.toBe("");
      expect(href).not.toBe("#");
      expect(href.startsWith("#")).toBe(false);
    }
  });

  it("contains no legacy control strings", () => {
    const serialized = JSON.stringify({
      MENUBAR_ITEMS,
      MEGA_PANELS,
      ACCOUNT_LINKS,
      FOOTER_EXPLORE_LINKS,
      FOOTER_ABOUT_LINKS,
      FOOTER_SOURCES_TEXT,
      FOOTER_NOTE,
      SIDEBAR_SLOTS,
      COMMUNITY_ROUTES,
      EXTERNAL_ALLOWLIST,
      INTERNAL_ALLOWLIST,
      DESTINATIONS,
    });
    expect(serialized).not.toContain("collectionsMenu");
    expect(serialized).not.toMatch(/sitepage/i);
    expect(serialized).not.toMatch(/backCommunity/i);
  });
});

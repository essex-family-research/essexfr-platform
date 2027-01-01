import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  COMMUNITY_HREF,
  COMMUNITY_ROUTES,
  EDITOR_HREF,
  HOME_HREF,
  INTERNAL_ALLOWLIST,
  LOGIN_HREF,
  LOGO_SRC,
  NOTIFICATIONS_HREF,
  PROFILE_HREF,
  SIDEBAR_SLOTS,
  SIDEBAR_SPACE_LABEL,
  SIGNOUT_ACTION,
  SIGNUP_HREF,
  SITE_NAME,
  WALL_HREF,
  monogram,
  resolveCommunityRoute,
} from "./nav";

const SIDEBAR_HREFS = SIDEBAR_SLOTS.map((slot) => slot.href).filter(
  (href): href is string => href !== null,
);

describe("platform navigation model", () => {
  it("keeps the platform-owned route constants and brand basics", () => {
    expect(SITE_NAME).toBe("Essex Family Research");
    expect(LOGO_SRC).toBe("/logo-wood.svg");
    expect(HOME_HREF).toBe("https://essexfr.org/");
    expect(COMMUNITY_HREF).toBe("/community");
    expect(WALL_HREF).toBe("/wall");
    expect(EDITOR_HREF).toBe("/editor");
    expect(LOGIN_HREF).toBe("/wall/login");
    expect(SIGNUP_HREF).toBe("/wall/signup");
    expect(PROFILE_HREF).toBe("/wall/profile");
    expect(NOTIFICATIONS_HREF).toBe("/wall/profile?section=email");
    expect(SIGNOUT_ACTION).toBe("/wall/logout");
  });

  it("SHELL-R1: /wall/signup is the platform account-creation route on the allowlist", () => {
    expect(SIGNUP_HREF).toBe("/wall/signup");
    expect(INTERNAL_ALLOWLIST).toContain("/wall/signup");
  });

  it("no longer duplicates the canonical Menubar/Footer navigation data", () => {
    // Menubar primary nav, mega panels and footer columns are owned by the
    // pinned generated design-system artifacts (navigation.json/footer.mjs);
    // the platform nav module only keeps platform-owned routes/sidebar.
    const source = readFileSync("src/shell/nav.ts", "utf8");
    for (const retired of [
      "MENUBAR_ITEMS",
      "MEGA_PANELS",
      "ACCOUNT_LINKS",
      "FOOTER_EXPLORE_LINKS",
      "FOOTER_ABOUT_LINKS",
      "mobileMenuDestinations",
      "Explore Collections",
      "Parish maps",
    ]) {
      expect(source, retired).not.toContain(retired);
    }
  });

  it("INTERNAL_ALLOWLIST is exactly the live platform routes", () => {
    expect(INTERNAL_ALLOWLIST).toEqual([
      "/",
      "/community",
      "/wall",
      "/editor",
      "/wall/login",
      "/wall/signup",
      "/wall/import",
      "/wall/profile",
      "/wall/profile?section=email",
      "/wall/logout",
    ]);
  });

  it("every platform internal href used by the sidebar is on the allowlist", () => {
    for (const href of SIDEBAR_HREFS) {
      expect(INTERNAL_ALLOWLIST).toContain(href);
    }
    expect(INTERNAL_ALLOWLIST).toContain(LOGIN_HREF);
  });
});

describe("sidebar slots", () => {
  it("available slots are exactly discover, my-research, editor and settings with their hrefs", () => {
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

  it("keeps the My space group label", () => {
    expect(SIDEBAR_SPACE_LABEL).toBe("My space");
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
    for (const href of [...SIDEBAR_HREFS, ...INTERNAL_ALLOWLIST]) {
      expect(href).not.toBe("");
      expect(href).not.toBe("#");
      expect(href.startsWith("#")).toBe(false);
    }
  });

  it("contains no legacy control strings", () => {
    const serialized = JSON.stringify({
      SIDEBAR_SLOTS,
      COMMUNITY_ROUTES,
      INTERNAL_ALLOWLIST,
    });
    expect(serialized).not.toContain("collectionsMenu");
    expect(serialized).not.toMatch(/sitepage/i);
    expect(serialized).not.toMatch(/backCommunity/i);
  });
});

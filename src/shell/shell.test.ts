/**
 * `shellEnabled` + `renderShellPage` invariants: document structure (one
 * header/footer/main/toast, two inline scripts — shell + canonical menubar
 * behaviour — no legacy menubar, sidebar app-only), escaping of owner
 * displayName, hidden-slot silence, canonical chrome adoption (shared
 * Menubar/Footer with platform URL/session wiring), aria-current
 * normalisation, mobile-panel destinations, link allowlist inventory,
 * icon/brand hygiene, CSP hashes of the inline scripts and the single live
 * region.
 */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { escapeHtml } from "../design/components";
import type { Env } from "../env";
import { MENUBAR_SCRIPT_HASH } from "./menubar-script";
import { SHELL_SCRIPT_HASH } from "./script-hash";
import { PLATFORM_NAVIGATION, platformFooterConfig, resolvePlatformChromeHref } from "./menubar";
import {
  INTERNAL_ALLOWLIST,
  SIDEBAR_SLOTS,
} from "./nav";
import { renderShellPage, shellEnabled, type ShellPageOptions } from "./shell";

function sha256Base64(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("base64");
}

/** Env wrapper so V50_SHELL cases type-check before Env grows the field. */
function env(flag: unknown): Env {
  return { V50_SHELL: flag } as unknown as Env;
}

function page(overrides: Partial<ShellPageOptions> = {}): string {
  return renderShellPage({
    title: "Test page",
    description: "A test page.",
    context: "public",
    active: "home",
    currentPath: "/",
    main: "",
    ...overrides,
  });
}

/** Slice html between (and including) the start/end markers. */
function region(html: string, start: string, end: string): string {
  const from = html.indexOf(start);
  expect(from, `missing region start ${start}`).toBeGreaterThanOrEqual(0);
  const to = html.indexOf(end, from);
  expect(to, `missing region end ${end} after ${start}`).toBeGreaterThan(from);
  return html.slice(from, to + end.length);
}

function hrefsOf(markup: string): string[] {
  return [...markup.matchAll(/href="([^"]*)"/g)].map((match) => match[1]);
}

/** Body markup only (after </style>), so CSS selectors never count as elements. */
function bodyOf(html: string): string {
  const marker = html.indexOf("</style>");
  expect(marker).toBeGreaterThanOrEqual(0);
  return html.slice(marker);
}

/** aria-current pairs on anchors inside a markup fragment. */
function currentAnchors(
  markup: string,
): Array<{ href: string; value: string }> {
  return [...markup.matchAll(/<a [^>]*href="([^"]*)"[^>]*aria-current="(page|true)"/g)].map(
    (match) => ({ href: match[1], value: match[2] }),
  );
}

/** Bodies of every inline <script>…</script>, in document order. */
function inlineScriptBodies(html: string): string[] {
  return [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
}

const ALLOWED_EXTERNAL = ["https://www.essexarchivesonline.co.uk/"];

function isAllowedHref(href: string): boolean {
  return (
    INTERNAL_ALLOWLIST.includes(href) ||
    href.startsWith("https://essexfr.org/") ||
    ALLOWED_EXTERNAL.includes(href)
  );
}

/** Canonical mega link pairs mapped for the platform environment. */
const CANONICAL_MEGA_PAIRS = ["collections", "mysteries"].flatMap((id) => {
  const mega = PLATFORM_NAVIGATION.megas[id];
  return (mega?.sections ?? []).flatMap((section) =>
    section.links.map((link) => ({
      href:
        link.hrefPlaceholder === "community" ? "/community" : resolvePlatformChromeHref(link.href),
      label: escapeHtml(link.label),
    })),
  );
});

/** Canonical footer link pairs for signed-out pages. */
const CANONICAL_FOOTER_PAIRS = platformFooterConfig().columns.flatMap((column) =>
  (column.links ?? []).map((link) => ({ href: link.href, label: escapeHtml(link.label) })),
);

/* ------------------------------------------------------------------ */

describe("shellEnabled", () => {
  it("is on when the flag is missing or a non-off value", () => {
    expect(shellEnabled(undefined)).toBe(true);
    expect(shellEnabled({})).toBe(true);
    for (const flag of ["", "on", "true", " ON "]) {
      expect(shellEnabled(env(flag)), `flag ${JSON.stringify(flag)}`).toBe(true);
    }
  });

  it("is off only for off / false / 0 (trimmed, case-insensitive)", () => {
    for (const flag of ["off", "OFF", " false ", "0"]) {
      expect(shellEnabled(env(flag)), `flag ${JSON.stringify(flag)}`).toBe(false);
    }
  });
});

describe("public page structure", () => {
  const html = page();

  it("emits exactly one header, footer, main, toast region and two inline scripts", () => {
    expect(html.match(/<header/g) ?? []).toHaveLength(1);
    expect(html.match(/<footer/g) ?? []).toHaveLength(1);
    expect(html.match(/<main id="main"/g) ?? []).toHaveLength(1);
    expect(html.match(/<div class="toast-region"/g) ?? []).toHaveLength(1);
    expect(html.match(/<script>/g) ?? []).toHaveLength(2);
    expect(html.match(/<\/script>/g) ?? []).toHaveLength(2);
    // shell behaviour first, then the canonical shared menubar behaviour.
    const scripts = inlineScriptBodies(html);
    expect(sha256Base64(scripts[0])).toBe(SHELL_SCRIPT_HASH);
    expect(sha256Base64(scripts[1])).toBe(MENUBAR_SCRIPT_HASH);
  });

  it("renders the canonical shared Menubar and Footer (no local menubar or sidebar in public context)", () => {
    const body = bodyOf(html);
    expect(body).toContain('<header id="top" class="site-header"');
    expect(body).toContain('data-session-state="guest"');
    expect(body).toContain('<footer class="efr-footer">');
    expect(body).not.toContain('class="menubar"');
    expect(body).not.toContain("mb-top");
    expect(body).not.toContain("site-footer");
    expect(body).not.toContain("<aside");
    // canonical stylesheets are inlined
    expect(html).toContain(".site-header {");
    expect(html).toContain(".efr-footer {");
    expect(html).toContain("--efr-menubar-height: 52px;");
  });

  it("lists every canonical nav label in the primary menubar nav", () => {
    const nav = region(html, '<nav aria-label="Main">', "</nav>");
    for (const label of ["Home", "Collections", "Learning", "Mysteries", "Community"]) {
      expect(nav, `nav label ${label}`).toContain(`>${label}<`);
    }
  });

  it("renders the canonical mega sections inside the header, with no legacy mega markup", () => {
    const header = region(html, "<header", "</header>");
    expect(header).toContain('<section class="mega" id="mega-collections" inert>');
    expect(header).toContain('<section class="mega" id="mega-mysteries" inert>');
    expect(header).toContain('<section class="mega" id="mega-account" inert>');
    expect(header).toContain('<section class="mega" id="mega-mobile" aria-label="Menu" inert>');
    // The v50 post-footer mega panel / blur wrapper never survives.
    const markup = html.replace(/<script>[\s\S]*?<\/script>/g, "");
    expect(markup).not.toContain("data-mega-panel");
    expect(markup).not.toContain("data-mega-blur");
    expect(markup).not.toContain("mega-blur");
    expect(markup).not.toContain("mb-mega");
  });
});

describe("app page with an owner", () => {
  const nasty = "<script>alert(1)</script>";
  const html = page({
    context: "app",
    active: "community",
    currentPath: "/community",
    owner: { displayName: nasty },
  });

  it("renders the sidebar with an escaped displayName and monogram", () => {
    expect(html).toContain("<aside");
    expect(html).not.toContain(nasty);
    expect(html).toContain(
      `<span class="profile-name">${escapeHtml(nasty)}</span>`,
    );
    expect(html).toMatch(
      /<span class="profile-monogram" aria-hidden="true">[^<]*<\/span>/,
    );
  });

  it("renders the canonical signed-in menubar with escaped session name", () => {
    const header = region(html, "<header", "</header>");
    expect(header).toContain('data-session-state="authenticated"');
    expect(header).not.toContain(nasty);
    expect(header).toContain(escapeHtml(nasty));
    // real POST sign-out form in the account mega
    expect(header).toContain('method="post" action="/wall/logout"');
  });

  it("emits nothing for hidden sidebar slots or mock content", () => {
    for (const label of [
      "Find partners",
      "Research rooms",
      "Bookmarks",
      "Notes",
      "Activity",
      "My space",
    ]) {
      expect(html, `hidden label ${label}`).not.toContain(label);
    }
    for (const token of [
      "Patricia",
      "New match",
      "Strong match",
      "researchers found",
      "notifications",
    ]) {
      expect(html, `mock token ${token}`).not.toContain(token);
    }
    // No fabricated bell/badge/notification chrome: the ONLY notification
    // text is the canonical account mega's real Notifications link to the
    // Profile email settings.
    expect(html).not.toMatch(/bell|badge/i);
    expect(html.match(/notif/gi) ?? []).toHaveLength(1);
    expect(html).toContain(
      '<a href="/wall/profile?section=email">Notifications <span aria-hidden="true">&rsaquo;</span></a>',
    );
  });
});

describe("app page, anonymous", () => {
  const html = page({
    context: "app",
    active: "home",
    currentPath: "/wall",
    owner: null,
  });

  it("offers Sign in at /wall/login with no profile name", () => {
    expect(html).toContain('<a class="sidebar-signin" href="/wall/login">Sign in</a>');
    const body = bodyOf(html);
    expect(body).not.toContain("profile-name");
    expect(body).not.toContain("profile-monogram");
    expect(body).toContain('<a class="signin" href="/wall/login">Sign in</a>');
  });
});

describe("aria-current rules", () => {
  it(" '/' marks the active Home link aria-current=true (external href never equals the platform path)", () => {
    const html = page({ currentPath: "/", active: "home" });
    const nav = region(html, '<nav aria-label="Main">', "</nav>");
    expect(currentAnchors(nav)).toEqual([
      { href: "https://essexfr.org/", value: "true" },
    ]);
    // No aria-current=page anywhere: the canonical current markers on the
    // external Home links are downgraded to "true" (not the current page).
    expect(currentAnchors(bodyOf(html)).every((entry) => entry.value === "true")).toBe(true);
  });

  it(" /community marks the Community link aria-current=page", () => {
    const html = page({ currentPath: "/community", active: "community" });
    const nav = region(html, '<nav aria-label="Main">', "</nav>");
    expect(currentAnchors(nav)).toEqual([{ href: "/community", value: "page" }]);
    const mobile = region(html, '<section class="mega" id="mega-mobile"', "</section>");
    expect(currentAnchors(mobile)).toEqual([{ href: "/community", value: "page" }]);
  });

  it(" /wall marks only the sidebar My research link as page", () => {
    const html = page({
      context: "app",
      currentPath: "/wall",
      active: "home",
      owner: null,
    });
    const sidebar = region(html, "<aside", "</aside>");
    expect(currentAnchors(sidebar)).toEqual([{ href: "/wall", value: "page" }]);
    const nav = region(html, '<nav aria-label="Main">', "</nav>");
    expect(currentAnchors(nav)).toEqual([
      { href: "https://essexfr.org/", value: "true" },
    ]);
  });

  it(" /blog yields no aria-current=page (no platform href matches)", () => {
    const html = page({ currentPath: "/blog", active: "home" });
    const body = bodyOf(html);
    expect(body).not.toContain('aria-current="page"');
    const nav = region(html, '<nav aria-label="Main">', "</nav>");
    expect(currentAnchors(nav)).toEqual([
      { href: "https://essexfr.org/", value: "true" },
    ]);
  });

  it(" /editor marks the editor link page and My research inactive", () => {
    const html = page({
      context: "app",
      currentPath: "/editor",
      active: "community",
      owner: null,
    });
    const sidebar = region(html, "<aside", "</aside>");
    expect(currentAnchors(sidebar)).toEqual([
      { href: "/editor", value: "page" },
    ]);
    expect(sidebar).toContain('class="sidebar-link" href="/wall"');
    expect(sidebar).not.toMatch(/href="\/wall"[^>]*aria-current/);
    const nav = region(html, '<nav aria-label="Main">', "</nav>");
    expect(currentAnchors(nav)).toEqual([{ href: "/community", value: "true" }]);
  });
});

describe("mobile menu (canonical panel)", () => {
  function mobileMenu(html: string): string {
    return region(html, '<section class="mega" id="mega-mobile"', "</section>");
  }

  it("contains every canonical mapped primary/mega destination on public pages", () => {
    const menu = mobileMenu(page());
    const menuHrefs = new Set(hrefsOf(menu));
    for (const href of [
      "https://essexfr.org/",
      "https://essexfr.org/maps/",
      "https://essexfr.org/wills/",
      "https://essexfr.org/learning/",
      "https://essexfr.org/mysteries/",
      "/community",
    ]) {
      expect(menuHrefs, `destination ${href}`).toContain(href);
    }
    // canonical labels for the mobile groups
    expect(menu).toContain('<p class="kicker">Collections</p>');
    expect(menu).toContain('<p class="kicker">Mysteries</p>');
    expect(menu).toMatch(/<a class="big" href="https:\/\/essexfr\.org\/" aria-current="true">Home<\/a>/);
    expect(menu).toMatch(/<a class="big" href="https:\/\/essexfr\.org\/learning\/"[^>]*>Learning<\/a>/);
  });

  it("keeps every available sidebar destination and the guest auth actions on public pages", () => {
    const menu = mobileMenu(page());
    const menuHrefs = new Set(hrefsOf(menu));
    for (const slot of SIDEBAR_SLOTS.filter((item) => item.available)) {
      expect(menuHrefs, `sidebar ${slot.href}`).toContain(slot.href);
    }
    expect(menu).toContain('<p class="kicker">Your research</p>');
    expect(menuHrefs).toContain("/wall/login");
    expect(menuHrefs).toContain("/wall/signup");
  });

  it("contains every destination for an anonymous app page too", () => {
    const menu = mobileMenu(
      page({ context: "app", active: "home", currentPath: "/wall", owner: null }),
    );
    const menuHrefs = new Set(hrefsOf(menu));
    for (const href of [
      "https://essexfr.org/maps/",
      "https://essexfr.org/wills/",
      "https://essexfr.org/learning/",
      "https://essexfr.org/mysteries/",
      "/community",
      "/wall",
      "/editor",
      "/wall/profile",
      "/wall/login",
      "/wall/signup",
    ]) {
      expect(menuHrefs, `destination ${href}`).toContain(href);
    }
  });
});

describe("link inventory", () => {
  const html = page({
    context: "app",
    active: "community",
    currentPath: "/community",
    owner: null,
  });
  const mega = html.slice(
    html.indexOf('<section class="mega" id="mega-collections"'),
    html.indexOf('<section class="mega" id="mega-account"'),
  );
  const regions = {
    header: region(html, "<header", "</header>"),
    sidebar: region(html, "<aside", "</aside>"),
    footer: region(html, "<footer", "</footer>"),
    mega,
  };

  it("keeps every header/sidebar/mega/footer href on the platform allowlist", () => {
    for (const [name, markup] of Object.entries(regions)) {
      for (const href of hrefsOf(markup)) {
        expect(isAllowedHref(href), `${name} href ${href}`).toBe(true);
      }
    }
  });

  it("mega section links equal the canonical navigation config mapped for platform", () => {
    const pairs = [
      ...regions.mega.matchAll(/<a(?: class="big")? href="([^"]*)">([^<]*)<\/a>/g),
    ].map((match) => ({ href: match[1], label: match[2] }));
    expect(pairs).toEqual(CANONICAL_MEGA_PAIRS);
  });

  it("footer links equal the canonical Footer config mapped for platform", () => {
    const pairs = [...regions.footer.matchAll(/<a href="([^"]*)">([^<]*)<\/a>/g)].map(
      (match) => ({ href: match[1], label: match[2] }),
    );
    expect(pairs).toEqual(CANONICAL_FOOTER_PAIRS);
  });

  it("SHELL-R1: public footer shows 'Create account' -> /wall/signup and no main-site account link", () => {
    const html = page({ context: "public", active: "community", currentPath: "/community" });
    const footer = region(html, "<footer", "</footer>");
    expect(footer).toContain('<a href="/wall/signup">Create account</a>');
    expect(footer).not.toMatch(/invitation/i);
    expect(footer).not.toContain("Create free account");
    expect(footer).not.toContain("https://essexfr.org/account");
  });

  it("SHELL-R1: signed-in app pages omit 'Create account' (signed-out app pages keep it)", () => {
    const signedIn = page({
      context: "app",
      active: "home",
      currentPath: "/wall",
      owner: { displayName: "Michael Sample" },
    });
    const signedInFooter = region(signedIn, "<footer", "</footer>");
    expect(signedInFooter).not.toContain("Create account");
    expect(signedInFooter).not.toContain('href="/wall/signup"');
    expect(signedInFooter).toContain('<a href="https://essexfr.org/contact">Contact us</a>');

    const signedOut = page({ context: "app", active: "home", currentPath: "/wall", owner: null });
    expect(region(signedOut, "<footer", "</footer>")).toContain(
      '<a href="/wall/signup">Create account</a>',
    );
  });
});

describe("shell bodyClass option", () => {
  it("omitted -> body markup is byte-identical to the default", () => {
    const plain = page({});
    expect(plain).toContain('<body class="site site--public">');
    expect(page({ bodyClass: "" })).toBe(plain);
    expect(page({ bodyClass: undefined })).toBe(plain);
  });

  it("appends an escaped extra class when provided (auth-shell)", () => {
    const html = page({ bodyClass: "auth-shell" });
    expect(html).toContain('<body class="site site--public auth-shell">');
    const app = page({ context: "app", bodyClass: "auth-shell" });
    expect(app).toContain('<body class="site site--app auth-shell">');
  });

  it("headExtra is emitted verbatim in <head> only when non-empty", () => {
    const plain = page({});
    expect(page({ headExtra: "" })).toBe(plain);
    expect(page({ headExtra: undefined })).toBe(plain);
    const extra = page({ headExtra: "<noscript><style>.x { display: block; }</style></noscript>" });
    expect(extra).toContain("</style>\n<noscript><style>.x { display: block; }</style></noscript>\n</head>");
    expect(plain).not.toContain("<noscript>");
  });
});

describe("markup hygiene", () => {
  const html = page({
    context: "app",
    active: "home",
    currentPath: "/wall",
    owner: { displayName: "Michael Sample" },
  });

  it("every svg is a 24x24 aria-hidden icon", () => {
    const svgs = html.match(/<svg[^>]*>/g) ?? [];
    expect(svgs.length).toBeGreaterThan(0);
    for (const svg of svgs) {
      expect(svg, svg).toContain('viewBox="0 0 24 24"');
      expect(svg, svg).toContain('aria-hidden="true"');
    }
  });

  it("uses the canonical menubar logo and the sidebar wood logo", () => {
    const header = region(html, "<header", "</header>");
    expect(header).toContain('src="/wood-logo-288.webp"');
    expect(header).toContain('srcset="/wood-logo-144.webp 144w, /wood-logo-288.webp 288w"');
    expect(html).toContain('<img class="site-logo" src="/logo-wood.svg"');
  });

  it("has no hash-only hrefs, legacy control strings or bell/badge markup", () => {
    expect(html).not.toMatch(/href="#"/);
    expect(html).not.toMatch(/sitepage/i);
    expect(html).not.toMatch(/backCommunity/i);
    expect(html).not.toContain("collectionsMenu");
    // No fabricated bell/badge/notification chrome: the ONLY notification
    // text is the canonical account mega's real Notifications link to the
    // Profile email settings.
    expect(html).not.toMatch(/bell|badge/i);
    expect(html.match(/notif/gi) ?? []).toHaveLength(1);
    expect(html).toContain(
      '<a href="/wall/profile?section=email">Notifications <span aria-hidden="true">&rsaquo;</span></a>',
    );
  });

  it("uses no glyph characters as icons", () => {
    expect(html).not.toMatch(/[♡◯▱✕✓→]/);
  });
});

describe("inline script and live region", () => {
  const html = page({ main: "" });

  it("the two inline script bodies hash to SHELL_SCRIPT_HASH then MENUBAR_SCRIPT_HASH", () => {
    const scripts = inlineScriptBodies(html);
    expect(scripts).toHaveLength(2);
    expect(sha256Base64(scripts[0])).toBe(SHELL_SCRIPT_HASH);
    expect(sha256Base64(scripts[1])).toBe(MENUBAR_SCRIPT_HASH);
  });

  it("the toast region is the only status/live element when main is empty", () => {
    const body = bodyOf(html);
    expect(body.match(/role="status"/g) ?? []).toHaveLength(1);
    expect(body.match(/aria-live=/g) ?? []).toHaveLength(1);
    expect(body).toContain('class="toast-region" role="status" aria-live="polite"');
  });
});

/**
 * `shellEnabled` + `renderShellPage` invariants (w1b-brief §Tests, contract
 * `shell.ts`): document structure (one header/footer/main/script/toast, no
 * menubar, sidebar app-only), escaping of owner displayName, hidden-slot
 * silence, aria-current normalisation, mobile-menu completeness, link
 * allowlist inventory, icon/brand hygiene, CSP hash of the inline script and
 * the single live region.
 *
 * Imports nav/overlays/shell-css (W1a) — runs after the integration merge.
 */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { escapeHtml } from "../design/components";
import type { Env } from "../env";
import { SHELL_SCRIPT_HASH } from "./script-hash";
import {
  EXTERNAL_ALLOWLIST,
  FOOTER_ABOUT_LINKS,
  FOOTER_EXPLORE_LINKS,
  INTERNAL_ALLOWLIST,
  MEGA_PANELS,
  mobileMenuDestinations,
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

const ALLOWLIST = new Set<string>([...EXTERNAL_ALLOWLIST, ...INTERNAL_ALLOWLIST]);

const MEGA_LINK_PAIRS = MEGA_PANELS.flatMap((panel) =>
  panel.columns.flatMap((column) => column.links),
).map((link) => ({ href: link.href, label: escapeHtml(link.label) }));

const FOOTER_LINK_PAIRS = [...FOOTER_EXPLORE_LINKS, ...FOOTER_ABOUT_LINKS].map(
  (link) => ({ href: link.href, label: escapeHtml(link.label) }),
);

function liLinkPairs(markup: string): Array<{ href: string; label: string }> {
  return [...markup.matchAll(/<li><a href="([^"]*)">([^<]*)<\/a><\/li>/g)].map(
    (match) => ({ href: match[1], label: match[2] }),
  );
}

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

  it("emits exactly one header, footer, main, toast region and script", () => {
    expect(html.match(/<header/g) ?? []).toHaveLength(1);
    expect(html.match(/<footer/g) ?? []).toHaveLength(1);
    expect(html.match(/<main id="main"/g) ?? []).toHaveLength(1);
    expect(html.match(/<div class="toast-region"/g) ?? []).toHaveLength(1);
    expect(html.match(/<script>/g) ?? []).toHaveLength(1);
    expect(html.match(/<\/script>/g) ?? []).toHaveLength(1);
  });

  it("renders no menubar, menubar-account or sidebar in public context", () => {
    // Scope to body markup (the shared style block is not shell markup).
    const body = bodyOf(html);
    expect(body).not.toContain('class="menubar"');
    expect(body).not.toContain("menubar-account");
    expect(body).not.toContain("<aside");
  });

  it("lists every pill label in the primary nav", () => {
    const pill = region(html, '<nav class="pill-nav"', "</nav>");
    for (const label of ["Home", "Collections", "Learning", "Mysteries", "Community"]) {
      expect(pill, `pill label ${label}`).toContain(`>${label}<`);
    }
  });

  it("keeps mega markup out of the header and renders it after the footer", () => {
    const header = region(html, "<header", "</header>");
    expect(header).not.toContain('data-mega-panel');
    expect(header).not.toContain("data-mega-blur");
    expect(header).not.toContain('<div class="mega');
    expect(html.indexOf('<div class="mega-blur"')).toBeGreaterThan(
      html.indexOf("</footer>"),
    );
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

  it("emits nothing for hidden sidebar slots or mock content", () => {
    for (const label of [
      "Find partners",
      "Research rooms",
      "Bookmarks",
      "Notes",
      "Activity",
      "Settings",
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
    expect(html).not.toMatch(/bell|badge|notif/i);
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
  });
});

describe("aria-current rules", () => {
  it(" '/' marks the active Home pill aria-current=true (external href never equals the path)", () => {
    const html = page({ currentPath: "/", active: "home" });
    const pill = region(html, '<nav class="pill-nav"', "</nav>");
    expect(currentAnchors(pill)).toEqual([
      { href: "https://essexfr.org/", value: "true" },
    ]);
    expect(currentAnchors(bodyOf(html))).toHaveLength(1);
  });

  it(" /community marks the Community pill aria-current=page", () => {
    const html = page({ currentPath: "/community", active: "community" });
    const pill = region(html, '<nav class="pill-nav"', "</nav>");
    expect(currentAnchors(pill)).toEqual([{ href: "/community", value: "page" }]);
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
    const pill = region(html, '<nav class="pill-nav"', "</nav>");
    expect(currentAnchors(pill)).toEqual([
      { href: "https://essexfr.org/", value: "true" },
    ]);
  });

  it(" /blog yields no aria-current=page (no shell href matches)", () => {
    const html = page({ currentPath: "/blog", active: "home" });
    const body = bodyOf(html);
    expect(currentAnchors(body)).toEqual([
      { href: "https://essexfr.org/", value: "true" },
    ]);
    // Not even in the inline script (which has no aria-current at all).
    expect(body).not.toContain('aria-current="page"');
  });

  it(" /wall/articles/new marks the editor link page and My research inactive", () => {
    const html = page({
      context: "app",
      currentPath: "/wall/articles/new",
      active: "community",
      owner: null,
    });
    const sidebar = region(html, "<aside", "</aside>");
    expect(currentAnchors(sidebar)).toEqual([
      { href: "/wall/articles/new", value: "page" },
    ]);
    expect(sidebar).toContain('class="sidebar-link" href="/wall"');
    expect(sidebar).not.toMatch(/href="\/wall"[^>]*aria-current/);
  });
});

describe("mobile menu", () => {
  function mobileMenu(html: string): string {
    return region(html, '<nav class="mobile-menu"', "</nav>");
  }

  it("contains every href from mobileMenuDestinations() on public pages", () => {
    const menu = mobileMenu(page());
    const menuHrefs = new Set(hrefsOf(menu));
    for (const link of mobileMenuDestinations()) {
      expect(menuHrefs, `destination ${link.href}`).toContain(link.href);
    }
  });

  it("contains every href from mobileMenuDestinations() when anonymous in app", () => {
    const menu = mobileMenu(
      page({ context: "app", active: "home", currentPath: "/wall", owner: null }),
    );
    const menuHrefs = new Set(hrefsOf(menu));
    for (const link of mobileMenuDestinations()) {
      expect(menuHrefs, `destination ${link.href}`).toContain(link.href);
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
  const megaStart = html.indexOf('<div class="mega-blur"');
  const toastStart = html.indexOf('<div class="toast-region"');
  const regions = {
    header: region(html, "<header", "</header>"),
    sidebar: region(html, "<aside", "</aside>"),
    footer: region(html, "<footer", "</footer>"),
    mega: html.slice(megaStart, toastStart),
  };

  it("keeps every header/sidebar/mega/footer href on an allowlist", () => {
    for (const [name, markup] of Object.entries(regions)) {
      for (const href of hrefsOf(markup)) {
        expect(ALLOWLIST, `${name} href ${href}`).toContain(href);
      }
    }
  });

  it("mega panel links equal MEGA_PANELS in order", () => {
    const pairs = [
      ...regions.mega.matchAll(
        /<a class="mega-(?:link|sub)" href="([^"]*)">([^<]*)<\/a>/g,
      ),
    ].map((match) => ({ href: match[1], label: match[2] }));
    expect(pairs).toEqual(MEGA_LINK_PAIRS);
  });

  it("footer list links equal FOOTER_EXPLORE_LINKS + FOOTER_ABOUT_LINKS", () => {
    expect(liLinkPairs(regions.footer)).toEqual(FOOTER_LINK_PAIRS);
  });

  it("SHELL-R1: public footer shows 'Create account' -> /wall/signup and no account CTA", () => {
    const html = page({ context: "public", active: "community", currentPath: "/community" });
    const footer = region(html, "<footer", "</footer>");
    expect(footer).toContain('<li><a href="/wall/signup">Create account</a></li>');
    expect(footer).not.toMatch(/invitation/i);
    expect(footer).not.toContain("Create free account");
    expect(footer).not.toContain("https://essexfr.org/account");
    expect(liLinkPairs(footer)).toEqual(FOOTER_LINK_PAIRS);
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
    expect(liLinkPairs(signedInFooter)).toEqual(
      FOOTER_LINK_PAIRS.filter((pair) => pair.href !== "/wall/signup"),
    );

    const signedOut = page({ context: "app", active: "home", currentPath: "/wall", owner: null });
    expect(region(signedOut, "<footer", "</footer>")).toContain(
      '<li><a href="/wall/signup">Create account</a></li>',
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

  it("uses the brand wood logo", () => {
    expect(html).toContain('<img class="site-logo" src="/logo-wood.svg"');
  });

  it("has no hash-only hrefs, legacy control strings or bell/badge markup", () => {
    expect(html).not.toMatch(/href="#"/);
    expect(html).not.toMatch(/sitepage/i);
    expect(html).not.toMatch(/backCommunity/i);
    expect(html).not.toContain("collectionsMenu");
    expect(html).not.toMatch(/bell|badge|notif/i);
  });

  it("uses no glyph characters as icons", () => {
    expect(html).not.toMatch(/[♡◯▱✕✓→]/);
  });
});

describe("inline script and live region", () => {
  const html = page({ main: "" });

  it("the single inline script body hashes to SHELL_SCRIPT_HASH", () => {
    const match = /<script>([\s\S]*?)<\/script>/.exec(html);
    expect(match).not.toBeNull();
    const body = match?.[1] ?? "";
    expect(sha256Base64(body)).toBe(SHELL_SCRIPT_HASH);
  });

  it("the toast region is the only status/live element when main is empty", () => {
    const body = bodyOf(html);
    expect(body.match(/role="status"/g) ?? []).toHaveLength(1);
    expect(body.match(/aria-live=/g) ?? []).toHaveLength(1);
    expect(body).toContain('class="toast-region" role="status" aria-live="polite"');
  });
});

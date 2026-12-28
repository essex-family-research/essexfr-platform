/**
 * Dashboard shell invariants (contract part A, brief §Tests): document
 * structure, sidebar nav/active/collapsed markup, account menu with a
 * genuinely empty notifications panel, mobile drawer, escaping of every
 * user-supplied string, renderAvatar branches, CSP hash recompute of
 * DASHBOARD_SCRIPT and the signed-in-only rule (guests use src/shell).
 */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { escapeHtml } from "../design/components";
import { DASHBOARD_CSS } from "./shell-css";
import { DASHBOARD_SCRIPT, DASHBOARD_SCRIPT_HASH } from "./shell-script";
import { renderAvatar, renderDashboardPage, type DashboardPageOptions } from "./shell";
import { AVATAR_THEMES, initialsOf, type AvatarTheme, type DashboardNav, type DashboardUser } from "./types";

function sha256Base64(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("base64");
}

const USER: DashboardUser = {
  displayName: "Michael Bui",
  username: "michael123",
  email: "michael@example.com",
  avatarUrl: null,
  avatarTheme: "wine",
  role: "OWNER",
};

function page(overrides: Partial<DashboardPageOptions> = {}): string {
  return renderDashboardPage({
    title: "Profile & settings",
    user: USER,
    activeNav: null,
    main: "",
    ...overrides,
  });
}

/** Body markup only (after </style>), so CSS selectors never count as elements. */
function bodyOf(html: string): string {
  const marker = html.indexOf("</style>");
  expect(marker).toBeGreaterThanOrEqual(0);
  return html.slice(marker);
}

/** Slice html between (and including) the start/end markers. */
function region(html: string, start: string, end: string): string {
  const from = html.indexOf(start);
  expect(from, `missing region start ${start}`).toBeGreaterThanOrEqual(0);
  const to = html.indexOf(end, from);
  expect(to, `missing region end ${end} after ${start}`).toBeGreaterThan(from);
  return html.slice(from, to + end.length);
}

/* ------------------------------------------------------------------ */

describe("CSP hash", () => {
  it("pins DASHBOARD_SCRIPT_HASH to the base64 SHA-256 of the exact script", () => {
    expect(sha256Base64(DASHBOARD_SCRIPT)).toBe(DASHBOARD_SCRIPT_HASH);
  });

  it("the single inline script in a rendered page hashes to DASHBOARD_SCRIPT_HASH", () => {
    const html = page();
    const matches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    expect(matches).toHaveLength(1);
    expect(sha256Base64(matches[0]?.[1] ?? "")).toBe(DASHBOARD_SCRIPT_HASH);
  });

  it("extraScript is emitted as a second inline script after the shell script", () => {
    const html = page({ extraScript: "var extra = 1;" });
    const matches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    expect(matches).toHaveLength(2);
    expect(matches[0]?.[1]).toBe(DASHBOARD_SCRIPT);
    expect(matches[1]?.[1]).toBe("var extra = 1;");
    expect(page({ extraScript: "" })).toBe(page());
    expect(page({ extraScript: undefined })).toBe(page());
  });
});

describe("script hygiene", () => {
  const forbidden: RegExp[] = [
    /setInterval/,
    /setTimeout/,
    /(^|[^A-Za-z0-9_$])eval([^A-Za-z0-9_$]|$)/,
    /innerHTML/,
    /outerHTML/,
    /insertAdjacentHTML/,
    /document\.write/,
    /fetch\s*\(/,
    /XMLHttpRequest/,
    /location\.hash/,
    /hashchange/,
    /requestAnimationFrame/,
    /console\./,
    /<\/script>/,
  ];

  it("contains no forbidden tokens", () => {
    for (const pattern of forbidden) {
      expect(DASHBOARD_SCRIPT, `forbidden pattern ${pattern}`).not.toMatch(pattern);
    }
  });

  it("is ES5-only (var/function, no arrows, const, let or backticks)", () => {
    expect(DASHBOARD_SCRIPT).not.toMatch(/=>/);
    expect(DASHBOARD_SCRIPT).not.toMatch(/\bconst\s/);
    expect(DASHBOARD_SCRIPT).not.toMatch(/\blet\s/);
    expect(DASHBOARD_SCRIPT).not.toMatch(/`/);
  });

  it("mentions every behaviour marker the contract requires", () => {
    const markers = [
      "localStorage",
      "essexfr.dashboard.collapsed",
      "data-dash-side",
      "data-collapse",
      "data-nav-title",
      "data-nav-link",
      "data-drawer",
      "data-drawer-open",
      "data-drawer-close",
      "data-drawer-overlay",
      "data-menu-root",
      "data-menu-toggle",
      "data-notif-toggle",
      "data-notif-panel",
      '[role="menu"]',
      '[role="menuitem"]',
      "aria-expanded",
      "Escape",
      "ArrowDown",
      "ArrowUp",
      "Home",
      "End",
      "DESKTOP_MIN_WIDTH = 1024",
      "wireCollapse()",
      "wireMenus()",
      "wireDrawer()",
      "is-collapsed",
      ".focus()",
    ];
    for (const marker of markers) {
      expect(DASHBOARD_SCRIPT, `marker ${marker}`).toContain(marker);
    }
  });

  it("carries no badge, unread-count or mock notification content", () => {
    for (const token of [
      "New record found",
      "census",
      "Oak Bridge",
      "Mark all read",
      "unread",
      "badge",
      "ff3b30",
    ]) {
      expect(DASHBOARD_SCRIPT, `token ${token}`).not.toContain(token);
    }
  });
});

describe("document structure", () => {
  const html = page({ main: "<p>hello</p>" });

  it("emits exactly one main, one style block and the skip link", () => {
    expect(html.match(/<main id="main"/g) ?? []).toHaveLength(1);
    expect(html.match(/<style>/g) ?? []).toHaveLength(1);
    expect(html).toContain('<a class="skip-link" href="#main">Skip to content</a>');
    expect(html).toContain('<div class="dash-wrap"><p>hello</p></div>');
  });

  it("inlines DASHBOARD_CSS plus optional extraCss", () => {
    expect(html).toContain(DASHBOARD_CSS);
    const plain = page();
    expect(page({ extraCss: ".x { color: red; }" })).toContain(`${DASHBOARD_CSS}\n\n.x { color: red; }`);
    expect(page({ extraCss: "" })).toBe(plain);
    expect(page({ extraCss: undefined })).toBe(plain);
  });

  it("defaults the head to noindex + escaped title, headHtml overrides verbatim", () => {
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(html).toContain("<title>Profile &amp; settings — Essex Family Research</title>");
    const custom = page({ headHtml: '<title>Custom</title>\n<meta name="x" content="y">' });
    expect(custom).toContain('<title>Custom</title>\n<meta name="x" content="y">');
    expect(custom).not.toContain("noindex");
    const nasty = page({ title: "<bad>title" });
    expect(nasty).toContain("<title>&lt;bad&gt;title — Essex Family Research</title>");
    expect(nasty).not.toContain("<bad>title");
  });

  it("bodyClass is appended only when non-empty", () => {
    expect(page()).toContain("<body>");
    expect(page({ bodyClass: "" })).toBe(page());
    expect(page({ bodyClass: undefined })).toBe(page());
    expect(page({ bodyClass: "auth-shell" })).toContain('<body class="auth-shell">');
  });

  it("every svg is a 24x24 aria-hidden icon and the wood logo is used", () => {
    const svgs = html.match(/<svg[^>]*>/g) ?? [];
    expect(svgs.length).toBeGreaterThan(0);
    for (const svg of svgs) {
      expect(svg, svg).toContain('viewBox="0 0 24 24"');
      expect(svg, svg).toContain('aria-hidden="true"');
    }
    expect(html).toContain('src="/logo-wood.svg"');
    expect(html).not.toMatch(/[♡◯▱✕✓→]/);
    expect(html).not.toMatch(/href="#"/);
  });
});

describe("sidebar nav", () => {
  it("renders all three items with their hrefs", () => {
    const html = page();
    for (const [label, href] of [
      ["Discover", "/community"],
      ["My research", "/wall"],
      ["Write / Editor", "/wall/articles/new"],
    ] as const) {
      expect(html, `label ${label}`).toContain(`data-nav-title="${label}"`);
      expect(html, `href ${href}`).toContain(`href="${href}"`);
      expect(html).toContain(`>${label}</span></a>`);
    }
    expect(html).toContain('aria-label="Main navigation"');
    expect(html).toContain('data-nav-link');
  });

  it("activeNav marks exactly one item aria-current=page per column; profile/null marks none", () => {
    for (const active of ["discover", "research", "write"] as const) {
      const html = page({ activeNav: active });
      const expected: Record<string, string> = {
        discover: "/community",
        research: "/wall",
        write: "/wall/articles/new",
      };
      // The nav renders twice — desktop sidebar + mobile drawer — and each
      // column marks its one active link.
      const body = bodyOf(html);
      const currents = [...body.matchAll(/<a [^>]*href="([^"]*)"[^>]*aria-current="page"/g)].map(
        (m) => m[1],
      );
      expect(currents, `activeNav ${active}`).toEqual([expected[active], expected[active]]);
      for (const start of ['<aside class="dash-side"', '<aside class="dash-drawer"']) {
        const column = region(html, start, "</aside>");
        const columnCurrents = [
          ...column.matchAll(/<a [^>]*href="([^"]*)"[^>]*aria-current="page"/g),
        ].map((m) => m[1]);
        expect(columnCurrents, `${start} activeNav ${active}`).toEqual([expected[active]]);
      }
      expect(body).toContain('class="dash-nav-link is-active"');
    }
    for (const active of ["profile", null] as Array<DashboardNav | null>) {
      const body = bodyOf(page({ activeNav: active }));
      expect(body, `activeNav ${String(active)}`).not.toContain('aria-current="page"');
      expect(body).not.toContain("dash-nav-link is-active");
      expect(body).toContain('class="dash-nav-link"');
    }
  });

  it("renders the collapsed-state markup: data-dash-side, collapse button, CSS + script hooks", () => {
    const html = page();
    expect(html).toContain('<aside class="dash-side" data-dash-side>');
    expect(html).toContain('data-collapse aria-label="Collapse sidebar" title="Collapse sidebar"');
    // the PanelLeftClose glyph: rect + the short vertical rail path
    expect(html).toContain('<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>');
    // CSS: 260px sidebar collapses to 84px with .is-collapsed (>=1024px).
    expect(DASHBOARD_CSS).toContain("width: 260px");
    expect(DASHBOARD_CSS).toContain("width: 84px");
    expect(DASHBOARD_CSS).toContain(".dash-side.is-collapsed {");
    expect(DASHBOARD_CSS).toContain("@media (min-width: 1024px)");
    expect(html).toContain("essexfr.dashboard.collapsed");
    // Mockup parity (ported from a-shell): while collapsed the collapse
    // button is hidden — no more 180deg-rotated glyph. Expanding stays
    // reachable: a nav click expands first (shell-script wireCollapse).
    expect(DASHBOARD_CSS).toContain(
      ".dash-side.is-collapsed .dash-collapse-btn { display: none; }",
    );
    expect(DASHBOARD_CSS).not.toContain(
      ".dash-side.is-collapsed .dash-collapse-btn svg { transform: rotate(180deg); }",
    );
    // Collapse glyph renders at 16px (was 18), mockup parity.
    expect(html).toContain(
      'title="Collapse sidebar"><svg viewBox="0 0 24 24" width="16" height="16"',
    );
  });
});

describe("sidebar full height (regression)", () => {
  /** The balanced {...} block whose selector text starts at index `from`. */
  function blockFrom(css: string, from: number): string {
    const open = css.indexOf("{", from);
    expect(open, "missing { after selector").toBeGreaterThan(from);
    let depth = 0;
    for (let j = open; j < css.length; j++) {
      if (css[j] === "{") depth++;
      else if (css[j] === "}") {
        depth--;
        if (depth === 0) return css.slice(from, j + 1);
      }
    }
    throw new Error("unbalanced CSS block");
  }

  it("the frame is at least a full dynamic viewport tall", () => {
    expect(DASHBOARD_CSS).toMatch(/\.dash-frame\s*\{[^}]*min-height:\s*100vh/);
    expect(DASHBOARD_CSS).toMatch(/\.dash-frame\s*\{[^}]*min-height:\s*100dvh/);
  });

  it("the frame below the sticky sidebar is the sidebar's white, never body gray", () => {
    // The strip beneath the viewport-tall sticky sidebar must be white so no
    // gray gap appears on any page height / scroll / full-page capture.
    expect(DASHBOARD_CSS).toMatch(/\.dash-frame\s*\{[^}]*background:\s*var\(--surface\)/);
    // ...and the content column re-paints the paper grey so it looks identical.
    expect(DASHBOARD_CSS).toMatch(/\.dash-main\s*\{[^}]*background:\s*var\(--paper\)/);
  });

  it("the desktop sidebar is a viewport-tall sticky box anchored at the top", () => {
    // The >=1024 rule (distinguished from the base display:none rule).
    const start = DASHBOARD_CSS.indexOf(".dash-side {\n    display: block;");
    expect(start, "desktop .dash-side rule missing").toBeGreaterThanOrEqual(0);
    const block = blockFrom(DASHBOARD_CSS, start);
    expect(block).toContain("position: sticky");
    expect(block).toContain("top: var(--safe-top)");
    expect(block).toContain("align-self: flex-start");
    // Viewport-tall: a 100vh fallback first so dvh-unsupported environments do
    // not drop the whole declaration and collapse the sidebar to content height.
    expect(block).toContain("height: calc(100vh - var(--safe-top))");
    expect(block).toContain("height: calc(100dvh - var(--safe-top))");
    // Still collapses to 84px alongside the 260px expanded width.
    expect(DASHBOARD_CSS).toContain("width: 260px");
    expect(DASHBOARD_CSS).toContain(".dash-side.is-collapsed {");
  });

  it("the avatar footer is pinned to the foot of the sidebar", () => {
    expect(DASHBOARD_CSS).toMatch(/\.dash-user\s*\{\s*margin-top:\s*auto;\s*\}/);
  });

  it("the shared inner keeps its white surface for both sidebar and drawer", () => {
    expect(DASHBOARD_CSS).toMatch(/\.dash-side-inner\s*\{[^}]*background:\s*var\(--surface\)/);
    expect(DASHBOARD_CSS).toContain(".dash-drawer .dash-side-inner");
  });
});

describe("account menu + empty notifications", () => {
  const html = page();
  const sidebarMenu = region(html, '<aside class="dash-side"', "</aside>");

  it("renders a hidden role=menu with View Profile and the Sign Out POST form", () => {
    expect(sidebarMenu).toContain('aria-haspopup="menu"');
    expect(sidebarMenu).toContain('aria-expanded="false"');
    expect(sidebarMenu).toContain('role="menu" hidden');
    expect(sidebarMenu).toContain('<a class="dash-menu-item" role="menuitem" href="/wall/profile">');
    expect(sidebarMenu).toContain("View Profile");
    expect(sidebarMenu).toContain(
      '<form class="dash-signout-form" method="post" action="/wall/logout">',
    );
    expect(sidebarMenu).toContain('role="menuitem"><span class="dash-menu-ico">');
    expect(sidebarMenu).toContain("Sign Out");
    expect(sidebarMenu).toContain("aria-label=\"Account menu for Michael Bui MB\"");
    expect(sidebarMenu).toContain(">Michael Bui</p>");
    expect(sidebarMenu).toContain(">@michael123</p>");
  });

  it("notifications are genuinely empty: panel + explanation, no badge, no sample rows", () => {
    expect(sidebarMenu).toContain("data-notif-toggle");
    expect(sidebarMenu).toContain('data-notif-panel hidden');
    expect(sidebarMenu).toContain("No notifications yet");
    expect(sidebarMenu).toContain("Notifications");
    for (const token of [
      "New record found",
      "census",
      "Oak Bridge",
      "Mark all read",
      "2h ago",
      "unread",
      "badge",
      "ring-2",
    ]) {
      expect(html, `mock token ${token}`).not.toContain(token);
    }
    expect(html).not.toMatch(/ff3b30/);
    // exactly one notification panel per menu root (sidebar, drawer, mobile bar)
    expect(html.match(/data-notif-panel hidden/g) ?? []).toHaveLength(3);
    expect(html.match(/<div class="dash-menu-anchor" data-menu-root>/g) ?? []).toHaveLength(3);
  });
});

describe("mobile drawer + top bar", () => {
  const html = page();

  it("renders the frosted top bar with burger wiring and the avatar menu", () => {
    expect(html).toContain('<header class="dash-mobilebar">');
    expect(html).toContain(
      'data-drawer-open aria-expanded="false" aria-controls="dash-drawer" aria-label="Open menu"',
    );
    expect(html).toContain('class="dash-logo dash-logo--sm"');
    expect(html).toContain('class="dash-menu dash-menu--down"');
  });

  it("renders the 280px drawer + hidden overlay with a close button", () => {
    expect(html).toContain('<div class="dash-overlay" data-drawer-overlay hidden></div>');
    expect(html).toContain('<aside class="dash-drawer" id="dash-drawer" data-drawer aria-label="Menu">');
    expect(html).toContain('data-drawer-close aria-label="Close menu"');
    expect(DASHBOARD_CSS).toContain("width: 280px");
    expect(DASHBOARD_CSS).toContain("transform: translateX(-100%)");
    expect(DASHBOARD_CSS).toContain(".dash-drawer.is-open");
    const drawer = region(html, '<aside class="dash-drawer"', "</aside>");
    expect(drawer).toContain('data-drawer-close');
    expect(drawer).toContain("Main navigation");
    // the drawer copy never renders the desktop collapse button
    expect(drawer).not.toContain("data-collapse");
  });
});

describe("community brand chrome (hideBrandLogo)", () => {
  const html = page({ hideBrandLogo: true, activeNav: "discover" });

  it("drops the logo from the sidebar row, the drawer and the mobile top bar", () => {
    const body = bodyOf(html);
    expect(body).not.toContain('class="dash-logo');
    expect(body).not.toContain("/logo-wood.svg");
    expect(body).not.toContain('aria-label="Essex Family Research home"');
    expect(body.match(/class="dash-brand"/g) ?? []).toHaveLength(2);
    expect(
      body.match(/class="dash-side-inner dash-side-inner--nologo"/g) ?? [],
    ).toHaveLength(2);
  });

  it("keeps the collapse/close buttons and all three nav items in both columns", () => {
    const body = bodyOf(html);
    for (const button of ["data-collapse", "data-drawer-close"]) {
      expect(body, button).toContain(button);
    }
    for (const title of ["Discover", "My research", "Write / Editor"]) {
      expect(body, title).toContain(`data-nav-title="${title}"`);
    }
    expect(body).toContain('<header class="dash-mobilebar">');
  });

  it("pins the nav onto the logo line so Discover sits level with the button", () => {
    // Nav loses its 32px top margin; the brand row is pinned at
    // inner-top 20 + (56px nav row - 36px button) / 2 = 30px, centre 48px = the
    // centre of the first nav row (20 + 56/2).
    expect(DASHBOARD_CSS).toContain(".dash-side-inner--nologo .dash-brand");
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-side-inner--nologo \.dash-brand \{[\s\S]*?top: 30px;/,
    );
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-drawer \.dash-side-inner--nologo \.dash-brand \{[\s\S]*?30px \+ var\(--safe-top\)/,
    );
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-side-inner--nologo \.dash-nav \{\s*margin-top: 0;/,
    );
  });

  it("other dashboard pages keep the mockup's 44px logo in all three places", () => {
    const body = bodyOf(page());
    expect(body.match(/class="dash-logo/g) ?? []).toHaveLength(3);
    expect(body).not.toContain("dash-side-inner--nologo");
    expect(body).toContain('width="44" height="44"');
    expect(body).toContain('class="dash-logo dash-logo--sm"');
  });
});

describe("escaping", () => {
  const nastyName = '<script>alert("x")</script> "Bo" & Co';
  const nastyUser = '"><img src=x onerror=alert(1)>';
  const nastyUrl = '/a" onerror="alert(1)';
  const html = page({
    user: {
      ...USER,
      displayName: nastyName,
      username: nastyUser,
      avatarUrl: nastyUrl,
    },
    main: "",
  });

  it("escapes displayName and username everywhere they appear", () => {
    expect(html).not.toContain(nastyName);
    expect(html).not.toContain(nastyUser);
    expect(html).not.toMatch(/<script>alert/);
    expect(html).not.toMatch(/<img src=x/);
    expect(html).toContain(escapeHtml(nastyName));
    expect(html).toContain(escapeHtml(nastyUser));
    // menu aria-label carries the escaped name + visible initials (WCAG 2.5.3)
    expect(html).toContain(
      `aria-label="Account menu for ${escapeHtml(nastyName)} ${escapeHtml(initialsOf(nastyName))}"`,
    );
  });

  it("escapes the avatar URL attribute (no attribute breakout)", () => {
    expect(html).not.toContain(nastyUrl);
    expect(html).not.toContain('onerror="alert');
    expect(html).toContain("onerror=&quot;alert(1)");
  });
});

describe("signed-in only (guests use src/shell renderShellPage)", () => {
  it("every render carries the account menu and sign-out form, never a sign-in CTA", () => {
    for (const activeNav of ["discover", "research", "write", "profile", null] as Array<
      DashboardNav | null
    >) {
      const html = page({ activeNav });
      expect(html, `activeNav ${String(activeNav)}`).toContain('action="/wall/logout"');
      expect(html).toContain('aria-haspopup="menu"');
      expect(html, `activeNav ${String(activeNav)}`).not.toContain('href="/wall/login"');
      expect(html).not.toContain("Sign in</a>");
    }
  });
});

describe("renderAvatar", () => {
  it("renders theme initials with the mockup ring at the requested size", () => {
    const html = renderAvatar(USER, 96, 36);
    const theme = AVATAR_THEMES.wine;
    expect(html).toContain('class="dash-avatar"');
    expect(html).toContain("aria-hidden=\"true\"");
    expect(html).toContain("width:96px;height:96px;font-size:36px");
    expect(html).toContain(`background:${theme.bg}`);
    expect(html).toContain(`color:${theme.fg}`);
    expect(html).toContain(`0 0 0 4px ${theme.ring}`);
    expect(html).toContain(`>${initialsOf("Michael Bui")}</span>`);
    expect(html).toContain(">MB</span>");
    expect(html).not.toContain("<img");
  });

  it("renders each AvatarTheme's exact colours", () => {
    for (const theme of ["wine", "forest", "bronze", "plum"] as const) {
      const html = renderAvatar({ ...USER, avatarTheme: theme }, 40, 14);
      expect(html, theme).toContain(`background:${AVATAR_THEMES[theme].bg}`);
      expect(html, theme).toContain(`color:${AVATAR_THEMES[theme].fg}`);
      expect(html, theme).toContain(AVATAR_THEMES[theme].ring);
    }
  });

  it("falls back to wine for an unknown theme value", () => {
    const html = renderAvatar(
      { ...USER, avatarTheme: "nope" as AvatarTheme },
      40,
      14,
    );
    expect(html).toContain(`background:${AVATAR_THEMES.wine.bg}`);
  });

  it("uses the photo branch when avatarUrl is set, escaping the attribute", () => {
    const html = renderAvatar({ ...USER, avatarUrl: "/wall/avatar/a1" }, 40, 14);
    expect(html).toContain('<img class="dash-avatar" src="/wall/avatar/a1" alt="" width="40" height="40"');
    expect(html).not.toContain("initials");
    const breakout = renderAvatar({ ...USER, avatarUrl: '/x" onerror="alert(1)' }, 40, 14);
    expect(breakout).not.toContain('onerror="alert');
  });

  it("clamps and sanitises the size/font numbers", () => {
    const html = renderAvatar(USER, Number.NaN, -5);
    expect(html).toContain("width:40px;height:40px;font-size:8px");
    const big = renderAvatar(USER, 9999, 9999);
    expect(big).toContain("width:512px;height:512px;font-size:512px");
  });

  it("shows a ? monogram for an empty display name", () => {
    expect(renderAvatar({ ...USER, displayName: "   " }, 40, 14)).toContain(">?</span>");
  });
});

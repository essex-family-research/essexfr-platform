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
import { MENUBAR_SCRIPT, MENUBAR_SCRIPT_HASH } from "../shell/menubar-script";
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

  it("the two inline scripts in a rendered page hash to DASHBOARD_SCRIPT_HASH then MENUBAR_SCRIPT_HASH", () => {
    const html = page();
    const matches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    expect(matches).toHaveLength(2);
    expect(sha256Base64(matches[0]?.[1] ?? "")).toBe(DASHBOARD_SCRIPT_HASH);
    expect(sha256Base64(matches[1]?.[1] ?? "")).toBe(MENUBAR_SCRIPT_HASH);
  });

  it("extraScript is emitted as a third inline script after the dashboard and menubar scripts", () => {
    const html = page({ extraScript: "var extra = 1;" });
    const matches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    expect(matches).toHaveLength(3);
    expect(matches[0]?.[1]).toBe(DASHBOARD_SCRIPT);
    expect(matches[1]?.[1]).toBe(MENUBAR_SCRIPT);
    expect(matches[2]?.[1]).toBe("var extra = 1;");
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
      // V50-04 M3: labelled expand control + empty-rail click expand.
      "Expand sidebar",
      "node === side && isCollapsed()",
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

  it("every svg is a 24x24 aria-hidden icon and the brand renders ONLY in the v11 menubar", () => {
    const svgs = html.match(/<svg[^>]*>/g) ?? [];
    expect(svgs.length).toBeGreaterThan(0);
    for (const svg of svgs) {
      expect(svg, svg).toContain('viewBox="0 0 24 24"');
      expect(svg, svg).toContain('aria-hidden="true"');
    }
    // V50-04 M3, scoped for menubar v11: the sidebar and the drawer stay
    // brand-free — the ONE brand lockup (logo + name) lives inside the
    // shared <header class="mb-top"> above the frame. Menubar pages render
    // NO .dash-mobilebar at all (single-bar fix); the editor opt-out still
    // renders it, brand-free.
    for (const [name, start, end] of [
      ["sidebar", '<aside class="dash-side"', "</aside>"],
      ["drawer", '<aside class="dash-drawer"', "</aside>"],
    ] as const) {
      const slice = region(html, start, end);
      expect(slice, name).not.toContain("/logo-wood.svg");
      expect(slice, name).not.toContain("Essex Family Research");
    }
    expect(html).not.toContain('<header class="dash-mobilebar">');
    const editor = page({ menubar: false });
    const editorBar = region(editor, '<header class="dash-mobilebar">', "</header>");
    expect(editorBar).not.toContain("/logo-wood.svg");
    expect(editorBar).not.toContain("Essex Family Research");
    // exactly one logo asset on the page, inside the menubar
    expect(html.match(/\/logo-wood\.svg/g) ?? []).toHaveLength(1);
    const menubar = region(html, '<header class="mb-top', "</header>");
    expect(menubar).toContain("/logo-wood.svg");
    expect(menubar).toContain(">Essex Family Research</span>");
    // no legacy brand chrome anywhere on the page
    expect(html).not.toContain('aria-label="Essex Family Research home"');
    expect(html).not.toContain("dash-logo");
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
      ["Write / Editor", "/editor"],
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
        write: "/editor",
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
    // V50-04 M3: while collapsed the wrap button is VISIBLE nowhere (mockup
    // .side.mini .collapse{display:none}) but stays keyboard-reachable — a
    // 1px-clipped, labelled "Expand sidebar" control that snaps back to its
    // 36px slot on focus, so Enter/Space expands the rail. No rotated glyph.
    const hidden =
      DASHBOARD_CSS.match(
        /\.dash-side\.is-collapsed \.dash-collapse-btn \{[^}]*\}/,
      )?.[0] ?? "";
    expect(hidden).toContain("clip: rect(0 0 0 0)");
    expect(hidden).toContain("position: absolute");
    expect(hidden).not.toContain("display: none");
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-side\.is-collapsed \.dash-collapse-btn:focus \{[^}]*width: 36px[^}]*\}/,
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

describe("brand-free default on every signed-in page (V50-04 M3)", () => {
  it("renders no logo and no brand name in the sidebar, drawer or mobile bar (the v11 menubar carries the brand)", () => {
    const html = page();
    // The brand lives ONLY in the shared menubar header above the frame…
    expect(html.match(/\/logo-wood\.svg/g) ?? []).toHaveLength(1);
    const menubar = region(html, '<header class="mb-top', "</header>");
    expect(menubar).toContain("/logo-wood.svg");
    expect(menubar).toContain(">Essex Family Research</span>");
    // …and never inside the sidebar or the drawer (menubar pages carry no
    // .dash-mobilebar at all; the editor opt-out's bar is brand-free too).
    for (const [name, start, end] of [
      ["sidebar", '<aside class="dash-side"', "</aside>"],
      ["drawer", '<aside class="dash-drawer"', "</aside>"],
    ] as const) {
      const slice = region(html, start, end);
      expect(slice, name).not.toContain("/logo-wood.svg");
      expect(slice, name).not.toContain("Essex Family Research");
    }
    expect(html).not.toContain('<header class="dash-mobilebar">');
    expect(html).not.toContain('aria-label="Essex Family Research home"');
    expect(html).not.toContain('class="dash-logo"');
    expect(html).not.toContain('class="dash-logo dash-logo--sm"');
    // Both columns (desktop sidebar + drawer) carry the bare top-row layout.
    expect(
      html.match(/class="dash-side-inner dash-side-inner--nologo"/g) ?? [],
    ).toHaveLength(2);
    expect(html).toContain("data-collapse");
    expect(html).toContain("data-drawer-close");
  });

  it("hideBrandLogo is a deprecated no-op: every flag value renders the same bytes", () => {
    const base = page();
    expect(page({ hideBrandLogo: false })).toBe(base);
    expect(page({ hideBrandLogo: true })).toBe(base);
    expect(page({ hideBrandLogo: undefined })).toBe(base);
  });

  it("aligns Discover (first nav row) level with the wrap/close button", () => {
    // Discover is the FIRST nav item and the nav has no top margin, so it
    // occupies the sidebar's top row.
    const side = region(page(), '<aside class="dash-side"', "</aside>");
    expect(side.match(/data-nav-title="([^"]+)"/)?.[1]).toBe("Discover");
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-side-inner--nologo \.dash-nav\s*\{\s*margin-top:\s*0;\s*\}/,
    );
    // The 36px wrap/close control is pinned top-right of that same row, its
    // centre at 30 + 18 = 48px = the 56px nav link's centre (20 + 28).
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-side-inner--nologo \.dash-brand\s*\{[^}]*position:\s*absolute;[^}]*top:\s*30px;[^}]*right:\s*16px;/,
    );
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-drawer \.dash-side-inner--nologo \.dash-brand\s*\{\s*top:\s*calc\(30px \+ var\(--safe-top\)\);\s*\}/,
    );
  });
});

describe("ONE profile button pinned to the sidebar foot (V50-04 M3)", () => {
  const html = page();
  const side = region(html, '<aside class="dash-side"', "</aside>");
  const drawer = region(html, '<aside class="dash-drawer"', "</aside>");

  it("wraps avatar + name + @handle in a single data-menu-toggle button", () => {
    for (const [name, column] of [
      ["sidebar", side],
      ["drawer", drawer],
    ] as const) {
      expect(column.match(/data-menu-toggle/g) ?? [], name).toHaveLength(1);
      expect(column, name).not.toContain("dash-user-meta");
      // avatar, name line and handle line are all INSIDE the one button
      expect(column, name).toMatch(
        /<button type="button" class="dash-profile-btn" data-menu-toggle[^>]*>[\s\S]*?dash-avatar[\s\S]*?class="dash-user-name">Michael Bui<\/span><span class="dash-user-handle">@michael123<\/span><\/span><\/button>/,
      );
      // …and that button's accessible name is derived from its own content:
      // in-button sr-only context + every visible token (WCAG 2.5.3).
      expect(column, name).toContain('<span class="dash-sr">Account menu for</span>');
      expect(column, name).not.toMatch(/dash-profile-btn"[^>]*aria-label=/);
    }
  });

  it("opens the ONE account menu (View Profile / Notifications / Sign Out) from that button", () => {
    expect(side.match(/data-menu-root/g) ?? []).toHaveLength(1);
    expect(side).toContain("View Profile");
    expect(side).toContain("Notifications");
    expect(side).toContain("Sign Out");
    expect(side).toMatch(
      /dash-profile-btn" data-menu-toggle[\s\S]*?<\/button>\n<div class="dash-menu /,
    );
  });

  it("pins the profile to the foot (margin-top:auto) and hides the text lines when collapsed", () => {
    expect(DASHBOARD_CSS).toMatch(/\.dash-user\s*\{\s*margin-top:\s*auto;\s*\}/);
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-profile-btn\s*\{[^}]*display:\s*flex;[^}]*width:\s*100%;/,
    );
    // collapsed 84px rail: icons only — avatar centred, name/handle hidden
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-side\.is-collapsed \.dash-profile-meta\s*\{\s*display:\s*none;\s*\}/,
    );
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-side\.is-collapsed \.dash-profile-btn\s*\{[^}]*justify-content:\s*center;/,
    );
  });
});

describe("collapsed rail expands by mouse and keyboard (V50-04 M3)", () => {
  it("hides the wrap button visually while collapsed but keeps the labelled control focusable", () => {
    // visually hidden = clipped, NOT display:none (display:none would remove
    // it from the tab order and break Enter/Space expand).
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-side\.is-collapsed \.dash-collapse-btn \{[^}]*clip: rect\(0 0 0 0\)[^}]*\}/,
    );
    expect(DASHBOARD_CSS).not.toMatch(
      /\.dash-side\.is-collapsed \.dash-collapse-btn\s*\{[^}]*display:\s*none/,
    );
    // The script relabels it "Expand sidebar" while collapsed…
    expect(DASHBOARD_SCRIPT).toContain('"Expand sidebar"');
    // …and the empty-rail click path expands: the click walk reaches the
    // sidebar itself only when no link/button/menu zone was hit.
    expect(DASHBOARD_SCRIPT).toContain("node === side && isCollapsed()");
    // interactive chrome never expands as a side effect
    expect(DASHBOARD_SCRIPT).toContain('node.tagName === "A" || node.tagName === "BUTTON"');
    expect(DASHBOARD_SCRIPT).toContain('getAttribute("data-menu-root")');
    // a nav click still expands first, then navigates
    expect(DASHBOARD_SCRIPT).toMatch(
      /getAttribute\("data-nav-link"\)[\s\S]{0,120}applyCollapsed\(false, true\)/,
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
    expect(sidebarMenu).toContain('<span class="dash-sr">Account menu for</span>');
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
    // exactly one notification panel per menu root (sidebar + drawer; the
    // menubar page has no mobile bar and the menubar mega carries links)
    expect(html.match(/data-notif-panel hidden/g) ?? []).toHaveLength(2);
    // two menu roots remain: sidebar + drawer (no mobile bar on menubar pages)
    expect(html.match(/<div class="dash-menu-anchor" data-menu-root>/g) ?? []).toHaveLength(2);
  });
});

describe("single 52px chrome on menubar pages (D2 fix: no duplicate bar)", () => {
  const html = page();

  it("renders NO .dash-mobilebar — the ONE menubar carries burger + avatar", () => {
    expect(html).not.toContain('<header class="dash-mobilebar">');
    expect(html).not.toContain("data-drawer-open aria-expanded");
    expect(html).not.toContain('class="dash-spacer"');
    expect(html).not.toContain('class="dash-menu dash-menu--down"');
    // exactly one <header> on the page: the menubar
    expect((html.match(/<header /g) ?? []).length).toBe(1);
    expect(html).toContain('<header class="mb-top mb-top--dash" id="mb-top">');
    expect(html).toContain('data-mb-burger');
    expect(html).toContain('class="mb-avatarbtn"');
    expect(html).not.toContain('class="dash-logo dash-logo--sm"');
  });

  it("the menubar burger panel carries the drawer's research destinations + nav/mega leads", () => {
    const panel = region(html, '<nav class="mb-mobile" id="mb-panel"', "</nav>");
    for (const [label, href] of [
      ["Discover", "/community"],
      ["My research", "/wall"],
      ["Write / Editor", "/editor"],
      ["Settings", "/wall/profile"],
    ] as const) {
      expect(panel, label).toContain(`href="${href}"`);
      expect(panel, label).toContain(`>${label}</a>`);
    }
    expect(panel).toContain('<p class="mb-panel-label">Your research</p>');
    // nav links + mega lead links
    expect(panel).toContain(">Home</a>");
    expect(panel).toContain(">Learning</a>");
    expect(panel).toContain('<p class="mb-panel-label">Collections</p>');
    expect(panel).toContain('<p class="mb-panel-label">Mysteries</p>');
    // signed-in panel never carries auth actions
    expect(panel).not.toContain('href="/wall/login"');
    expect(panel).not.toContain("Sign in</a>");
    // account mega keeps the real notifications/profile/sign-out destinations
    const mega = region(html, '<section class="mb-mega" id="mb-mega-account"', "</section>");
    expect(mega).toContain('href="/wall/profile?section=email"');
    expect(mega).toContain('href="/wall/profile"');
    expect(mega).toContain('action="/wall/logout"');
  });

  it("the editor opt-out (menubar: false) keeps the mobile bar + drawer trigger", () => {
    const editor = page({ menubar: false });
    expect(editor).toContain('<header class="dash-mobilebar">');
    expect(editor).toContain(
      'data-drawer-open aria-expanded="false" aria-controls="dash-drawer" aria-label="Open menu"',
    );
    expect(editor).toContain('<span class="dash-spacer"></span>');
    expect(editor).toContain('class="dash-menu dash-menu--down"');
    expect(editor).not.toContain("mb-top");
    // drawer component behaviour markup kept on both variants below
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
    // menubar avatar aria-label carries the escaped name + @handle
    // (WCAG 2.5.3)
    expect(html).toContain(
      `aria-label="Account menu for ${escapeHtml(nastyName)} @${escapeHtml(
        nastyUser,
      )}"`,
    );
    // the sidebar profile button keeps the WCAG label-in-name tokens in-button
    // (sr-only context + visible name/handle, no aria-label)
    expect(html).toContain('<span class="dash-sr">Account menu for</span>');
    expect(html).not.toMatch(/dash-profile-btn"[^>]*aria-label=/);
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

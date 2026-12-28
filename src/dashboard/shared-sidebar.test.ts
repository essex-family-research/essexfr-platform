// Regression — Discover (/community), My research (/wall), Write / Editor
// (/wall/articles/new) and Profile & settings (/wall/profile) must share the
// SAME dashboard sidebar chrome. The content pages append the public design
// system AFTER DASHBOARD_CSS; without the chrome isolation guard its bare
// element rules restyle the sidebar (fallback font stack, 1.65 line-height,
// 1em paragraph gaps, lowered avatar). These tests render the real page
// documents and pin the shared sidebar markup + the isolation CSS.

import { describe, expect, it } from "vitest";
import { renderCommunityPage } from "../community/pages";
import type { WallOwnerSummary } from "../wall/backend";
import { renderNewDraftPage, renderWallDashboardPage } from "../wall/pages";
import { renderDashboardProfilePage } from "./profile-page";
import { DASHBOARD_CSS } from "./shell-css";
import { DASHBOARD_SCRIPT } from "./shell-script";
import type { DashboardUser, ProfileSnapshot } from "./types";

const USER: DashboardUser = {
  displayName: "Michael Bui",
  username: "michael123",
  email: "michael@example.invalid",
  avatarUrl: null,
  avatarTheme: "wine",
  role: "OWNER",
};

const SNAPSHOT: ProfileSnapshot = {
  ...USER,
  phone: null,
  address: null,
  biography: null,
  discoverable: false,
  researchNotifications: false,
  deletionRequestedAt: null,
  deletionDueAt: null,
};

const OWNER: WallOwnerSummary = {
  authorId: "11111111-1111-1111-1111-111111111111",
  displayName: "Michael Bui",
  role: "OWNER",
  biography: null,
  hasAvatar: false,
  username: "michael123",
  avatarTheme: "wine",
};

function renderProfile(): string {
  return renderDashboardProfilePage(SNAPSHOT, { section: "profile" });
}

function renderDiscover(): string {
  return renderCommunityPage({
    view: {
      q: null,
      kind: null,
      facet: null,
      cursor: null,
      items: [],
      nextCursor: null,
      themeFacets: [],
      error: null,
    },
    dashboard: USER,
  });
}

function renderResearch(): string {
  return renderWallDashboardPage(
    OWNER,
    {
      tab: "all",
      view: "recent",
      summary: {
        all: 0,
        published: 0,
        private: 0,
        drafts: 0,
        pending: 0,
        integrityErrors: 0,
      },
      items: [],
      nextCursor: null,
    },
    "v50",
    USER,
  );
}

function renderWrite(): string {
  return renderNewDraftPage(
    {},
    {
      mode: "v50",
      owner: { displayName: OWNER.displayName, avatarUrl: null },
      dashboard: USER,
    },
  );
}

const PAGES: Record<string, () => string> = {
  "Profile & settings": renderProfile,
  Discover: renderDiscover,
  "My research": renderResearch,
  "Write / Editor": renderWrite,
};

function sidebarOf(html: string): string {
  const start = html.indexOf('<aside class="dash-side"');
  expect(start, "dashboard sidebar markup missing").toBeGreaterThanOrEqual(0);
  const end = html.indexOf("</aside>", start);
  expect(end).toBeGreaterThan(start);
  return html.slice(start, end + "</aside>".length);
}

/**
 * Only the active-nav highlight differs between pages — plus ONE intentional
 * exception: signed-in /community hides the brand logo so the nav sits on the
 * logo row (DashboardPageOptions.hideBrandLogo, "Hide Logo Community Page
 * Tabs Alignment"). Normalise both away so this test still pins that every
 * other byte of the chrome is identical across pages.
 */
function withoutActiveNav(markup: string): string {
  return markup
    .replace(/ is-active/g, "")
    .replace(/ aria-current="page"/g, "")
    .replace(/ dash-side-inner--nologo/g, "")
    .replace(/<a class="dash-logo"[^>]*>[\s\S]*?<\/a>/g, "")
    .replace(/<a class="dash-logo dash-logo--sm"[^>]*>[\s\S]*?<\/a>/g, "");
}

function styleOf(html: string): string {
  const match = html.match(/<style>([\s\S]*?)<\/style>/);
  expect(match, "inline <style> block missing").not.toBeNull();
  return match?.[1] ?? "";
}

describe("shared dashboard sidebar across Discover / My research / Write / Profile", () => {
  it("renders the same sidebar markup on every page (only active nav + Discover's logo-hide differ)", () => {
    const baseline = withoutActiveNav(sidebarOf(renderProfile()));
    for (const [name, render] of Object.entries(PAGES)) {
      expect(withoutActiveNav(sidebarOf(render())), name).toBe(baseline);
    }
  });

  it("marks the right nav item active on each content page", () => {
    const expected: Record<string, string> = {
      Discover: "/community",
      "My research": "/wall",
      "Write / Editor": "/wall/articles/new",
    };
    for (const [name, href] of Object.entries(expected)) {
      const side = sidebarOf(PAGES[name]());
      expect(side, name).toContain(
        `class="dash-nav-link is-active" href="${href}"`,
      );
    }
  });

  it("ships the chrome isolation guard on every page, ahead of the content design system", () => {
    for (const [name, render] of Object.entries(PAGES)) {
      const style = styleOf(render());
      expect(style, name).toContain("--dash-font:");
      expect(style, name).toMatch(
        /\.dash-side,\s*\n\.dash-side-inner,\s*\n\.dash-drawer,\s*\n\.dash-mobilebar,\s*\n\.dash-menu\s*\{[^}]*font-family:\s*var\(--dash-font\)/,
      );
      expect(style, name).toMatch(/\.dash-menu p\s*\{\s*margin:\s*0;\s*\}/);
      expect(style, name).toMatch(
        /\.dash-menu :focus-visible\s*\{[^}]*outline:\s*2px solid var\(--wine\)/,
      );
    }
    // Content pages inject the public design system AFTER DASHBOARD_CSS — the
    // exact situation the guard exists for.
    for (const name of ["Discover", "My research", "Write / Editor"]) {
      const style = styleOf(PAGES[name]());
      const designSystemBody = style.indexOf(
        "body {\n  margin: 0;\n  background: var(--colors-bg);",
      );
      expect(designSystemBody, name).toBeGreaterThan(
        style.indexOf("--dash-font:"),
      );
    }
    // Profile & settings never injects the design system (the baseline look).
    expect(styleOf(renderProfile())).not.toContain(
      "background: var(--colors-bg);",
    );
  });
});

describe("DASHBOARD_CSS chrome isolation guard (regression)", () => {
  // Signed-in CONTENT pages (Discover, My research, Write / Editor, blog
  // article) append the public design system AFTER DASHBOARD_CSS. Its bare
  // element rules (body font/size/line-height, p margin, img, :focus-visible)
  // must not restyle the shell chrome, or the same sidebar looks different
  // from Profile & settings (fallback font, 1.65 line-height, paragraph gaps,
  // avatar not pinned identically). The guard lives in DASHBOARD_CSS with
  // class specificity so it wins regardless of injection order.
  const chromeGuard = DASHBOARD_CSS.match(
    /\.dash-side,\s*\n\.dash-side-inner,\s*\n\.dash-drawer,\s*\n\.dash-mobilebar,\s*\n\.dash-menu\s*\{[^}]*\}/,
  );

  it("defines one shell font and uses it for body and the chrome containers", () => {
    expect(DASHBOARD_CSS).toMatch(/--dash-font:\s*-apple-system[^;]+;/);
    expect(DASHBOARD_CSS).toMatch(
      /body\s*\{[^}]*font-family:\s*var\(--dash-font\)/,
    );
    expect(chromeGuard, "chrome typography guard missing").not.toBeNull();
  });

  it("re-asserts base typography on sidebar, drawer, mobile bar and account menu", () => {
    const block = chromeGuard?.[0] ?? "";
    expect(block).toContain("font-family: var(--dash-font)");
    expect(block).toContain("font-size: 16px");
    expect(block).toContain("line-height: normal");
    expect(block).toContain("color: var(--ink)");
    expect(block).toContain("overflow-wrap: normal");
    expect(block).toContain("text-size-adjust: auto");
  });

  it("resets paragraph margins, image sizing and focus rings inside the chrome", () => {
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-side-inner p,[\s\S]*?\.dash-menu p\s*\{\s*margin:\s*0;\s*\}/,
    );
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-side-inner img,[\s\S]*?\.dash-menu img\s*\{\s*max-width:\s*none;\s*height:\s*auto;\s*\}/,
    );
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-side-inner :focus-visible,[\s\S]*?\.dash-menu :focus-visible\s*\{\s*outline:\s*2px solid var\(--wine\);\s*outline-offset:\s*2px;\s*\}/,
    );
  });

  it("keeps the brand link ink-coloured against the design system's accent link rule", () => {
    expect(DASHBOARD_CSS).toMatch(/\.dash-logo\s*\{[^}]*color:\s*var\(--ink\)/);
  });
});

describe("account menu opens from the avatar button OR the name/handle lines", () => {
  const html = renderProfile();
  const side = sidebarOf(html);
  const drawerStart = html.indexOf('<aside class="dash-drawer"');
  const drawerEnd = html.indexOf("</aside>", drawerStart);
  const drawer = html.slice(drawerStart, drawerEnd + "</aside>".length);

  it("renders the two lines as a second toggle inside the same menu root", () => {
    const metaButton =
      '<button type="button" class="dash-user-meta" data-menu-toggle aria-haspopup="menu" aria-expanded="false"><span class="dash-user-name">Michael Bui</span><span class="dash-user-handle">@michael123</span></button>';
    expect(side).toContain(metaButton);
    expect(drawer).toContain(metaButton);
    // Both toggles live in the SAME [data-menu-root] so the menu it controls
    // sits beside the avatar and is opened by either click target.
    expect(side).toMatch(
      /<div class="dash-menu-anchor" data-menu-root>\n<button type="button" class="dash-avatar-btn" data-menu-toggle[^>]*>[\s\S]*?<\/button>\n<button type="button" class="dash-user-meta" data-menu-toggle[^>]*>[\s\S]*?<\/button>\n<div class="dash-menu /,
    );
    expect(side.match(/data-menu-toggle/g) ?? []).toHaveLength(2);
    expect(drawer.match(/data-menu-toggle/g) ?? []).toHaveLength(2);
  });

  it("keeps the mobile bar's avatar as its single toggle (no name lines there)", () => {
    const barStart = html.indexOf('<header class="dash-mobilebar">');
    const barEnd = html.indexOf("</header>", barStart);
    const bar = html.slice(barStart, barEnd);
    expect(bar.match(/data-menu-toggle/g) ?? []).toHaveLength(1);
    expect(bar).not.toContain("dash-user-meta");
  });

  it("renders the two lines as block spans with no paragraph margin gap", () => {
    // Spans (not <p>) so the content pages' design-system p{ margin:0 0 1em }
    // cannot open a gap between Full name and @username; block display keeps
    // them on two lines like Profile & settings.
    expect(side).toContain(
      '<span class="dash-user-name">Michael Bui</span><span class="dash-user-handle">@michael123</span>',
    );
    expect(side).not.toMatch(/<p class="dash-user-(name|handle)"/);
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-user-name\s*\{[^}]*display:\s*block;/,
    );
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-user-handle\s*\{[^}]*display:\s*block;/,
    );
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-user-row \.dash-menu-anchor\s*\{[^}]*display:\s*flex;[^}]*gap:\s*8px;/,
    );
  });

  it("wires every [data-menu-toggle] in a root and keeps aria-expanded in sync", () => {
    expect(DASHBOARD_SCRIPT).toContain(
      'querySelectorAll("[data-menu-toggle]")',
    );
    expect(DASHBOARD_SCRIPT).toContain("setMenuExpanded");
    expect(DASHBOARD_SCRIPT).toContain("wireMenuToggle");
    expect(DASHBOARD_SCRIPT).not.toMatch(
      /root\.querySelector\("\[data-menu-toggle\]"\)/,
    );
  });
});

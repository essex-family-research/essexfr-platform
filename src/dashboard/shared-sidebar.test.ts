// Regression — Discover (/community), My research (/wall), Write / Editor
// (/editor) and Profile & settings (/wall/profile) must share the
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
 * Only the active-nav highlight differs between pages. Since V50-04 M3 the
 * shell is BRAND-FREE on every signed-in page (no logo anywhere, one profile
 * button, bare --nologo top row), so after stripping aria-current/is-active
 * the sidebar markup must be byte-identical across Discover / My research /
 * Write / Profile.
 */
function withoutActiveNav(markup: string): string {
  return markup.replace(/ is-active/g, "").replace(/ aria-current="page"/g, "");
}

function styleOf(html: string): string {
  const match = html.match(/<style>([\s\S]*?)<\/style>/);
  expect(match, "inline <style> block missing").not.toBeNull();
  return match?.[1] ?? "";
}

describe("shared dashboard sidebar across Discover / My research / Write / Profile", () => {
  it("renders the same brand-free sidebar markup on every page (only the active nav differs)", () => {
    const baseline = withoutActiveNav(sidebarOf(renderProfile()));
    expect(baseline).toContain('class="dash-side-inner dash-side-inner--nologo"');
    expect(baseline).not.toContain("dash-logo");
    for (const [name, render] of Object.entries(PAGES)) {
      expect(withoutActiveNav(sidebarOf(render())), name).toBe(baseline);
    }
  });

  it("marks the right nav item active on each content page", () => {
    const expected: Record<string, string> = {
      Discover: "/community",
      "My research": "/wall",
      "Write / Editor": "/editor",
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

  it("keeps chrome links clean (no underline) and carries no logo selector at all", () => {
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-nav-link,[\s\S]*?\.dash-profile-btn,[\s\S]*?\.skip-link\s*\{\s*text-decoration:\s*none;\s*\}/,
    );
    // V50-04 M3 brand-free: no logo markup is ever rendered, so no logo CSS.
    expect(DASHBOARD_CSS).not.toContain("dash-logo");
  });
});

describe("ONE profile button (avatar + name + handle) opens the account menu", () => {
  const html = renderProfile();
  const side = sidebarOf(html);
  const drawerStart = html.indexOf('<aside class="dash-drawer"');
  const drawerEnd = html.indexOf("</aside>", drawerStart);
  const drawer = html.slice(drawerStart, drawerEnd + "</aside>".length);

  it("wraps avatar, name, role and chevron in ONE button — a single toggle per menu root", () => {
    // V50-04 M3: the old avatar-button + name-button pair is gone; everything
    // lives inside one .dash-profile-btn so there is exactly ONE click target
    // and one accessible name carrying every visible token (WCAG 2.5.3).
    for (const [name, column] of [
      ["sidebar", side],
      ["drawer", drawer],
    ] as const) {
      expect(column.match(/data-menu-toggle/g) ?? [], name).toHaveLength(1);
      expect(column, name).not.toContain("dash-user-meta");
      expect(column, name).toMatch(
        /<div class="dash-menu-anchor" data-menu-root>\n<button type="button" class="dash-profile-btn" data-menu-toggle[^>]*>[\s\S]*?class="dash-avatar"[\s\S]*?class="dash-user-name">Michael Bui<\/span><span class="dash-user-role">Admin<\/span><\/span><span class="dash-profile-chev">[\s\S]*?<\/span><\/button>\n<div class="dash-menu /,
      );
      // Name comes from the button's own content (context line is in-button
      // sr-only text, not an aria-label — axe normalisation).
      expect(column, name).toContain('<span class="dash-sr">Account menu for</span>');
      expect(column, name).not.toMatch(/dash-profile-btn"[^>]*aria-label=/);
    }
  });

  it("has NO duplicate mobile bar — the account avatar lives in the menubar", () => {
    // D2 single-bar fix: menubar pages never render .dash-mobilebar, so the
    // profile toggles are exactly the sidebar + drawer copies and the
    // canonical menubar avatar (avatarBtn) is the mobile account entry.
    expect(html).not.toContain('<header class="dash-mobilebar">');
    // exactly two profile toggles: desktop sidebar + drawer (the third
    // selector hit is DASHBOARD_SCRIPT's querySelectorAll("[data-menu-toggle]"))
    expect(
      html.match(/<button type="button" class="dash-profile-btn" data-menu-toggle/g) ?? [],
    ).toHaveLength(2);
    expect(html).toContain('class="avatarBtn"');
  });

  it("renders the two lines as block spans with no paragraph margin gap", () => {
    // Spans (not <p>) so the content pages' design-system p{ margin:0 0 1em }
    // cannot open a gap between Full name and @username; block display keeps
    // them on two lines like Profile & settings.
    expect(side).toContain(
      '<span class="dash-user-name">Michael Bui</span><span class="dash-user-role">Admin</span>',
    );
    expect(side).not.toMatch(/<p class="dash-user-(name|role)"/);
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-user-name\s*\{[^}]*display:\s*block;/,
    );
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-user-role\s*\{[^}]*display:\s*block;/,
    );
    expect(DASHBOARD_CSS).toMatch(
      /\.dash-profile-btn\s*\{[^}]*display:\s*flex;[^}]*gap:\s*11px;/,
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

// /community render contract (pages-contract § W4 + brief discover-sync
// 2026-12-28): the V50-01 content assertions pin `renderCommunityRollbackPage`
// (the V50_DISCOVERY=off view, kept byte-for-byte) and the shared 404; the
// ONE Discover feed renderer gets its smoke checks below and its full
// contract in discover.test.ts (route) + guest.test.ts (markup). Not
// weakened — split by the contracts.

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { COMMUNITY_CSS, renderCommunityNotFoundPage, renderCommunityPage, renderCommunityRollbackPage } from "./pages";
import { SHELL_SCRIPT_HASH } from "../shell/script-hash";
import { MENUBAR_SCRIPT_HASH } from "../shell/menubar-script";
import type { DashboardUser } from "../dashboard/types";

const rollbackAnonymous = renderCommunityRollbackPage();
const rollbackOwner = renderCommunityRollbackPage({ owner: { displayName: "Owner Example" } });
/** No session → the guest standalone document (the honest render). */
const feed = renderCommunityPage();
const DASHBOARD_USER: DashboardUser = {
  displayName: "Owner Example",
  username: "ownerexample",
  email: "owner@synthetic.invalid",
  avatarUrl: null,
  avatarTheme: "wine",
  role: "OWNER",
};
/** Signed in → the SAME feed fragment inside the dashboard shell. */
const feedMember = renderCommunityPage({ dashboard: DASHBOARD_USER });
const notFound = renderCommunityNotFoundPage();

/** UI strings for destinations that must not exist yet (hidden slots/routes). */
// Settings is a LIVE slot now (/wall/profile, profile-settings-complete) and
// is no longer part of the hidden-label boundary.
const HIDDEN_SLOT_LABELS = [
  "Find partners",
  "Research rooms",
  "Bookmarks",
  "Notes",
  "Activity",
];

/** Mockup-only words that must never appear on the V50-01 rollback surface. */
const FORBIDDEN_WORDS = [
  "Find partners",
  "Watch",
  "Sort",
  "Strong match",
];

/**
 * Markup after the inline <style> (SHELL_CSS defines .profile-* /
 * .sidebar-signin selectors on every page, so element assertions must not
 * match stylesheet text).
 */
function bodyOf(html: string): string {
  const marker = html.indexOf("</style>");
  expect(marker).toBeGreaterThanOrEqual(0);
  return html.slice(marker);
}

/**
 * The page's <main> content. The forbidden mockup tokens are a content
 * boundary for /community itself — the shared shell chrome legitimately
 * carries e.g. the mandated "Core Parishes" mega link (V501-R2), which is
 * why these assertions scope to the main landmark.
 */
function mainOf(html: string): string {
  const start = html.indexOf('<main id="main"');
  const end = html.indexOf("</main>");
  expect(start).toBeGreaterThanOrEqual(0);
  expect(end).toBeGreaterThan(start);
  return html.slice(start, end + "</main>".length);
}

/* ------------------------------------------------------------------ */
/* V50-01 rollback view (V502-R11: byte-compatible with V50-01)        */
/* ------------------------------------------------------------------ */

describe("community rollback page (anonymous)", () => {
  it("renders the app-context shell with sidebar, menubar and hero", () => {
    expect(rollbackAnonymous).toContain('class="site site--app"');
    expect(rollbackAnonymous).toContain('<aside class="sidebar"');
    expect(rollbackAnonymous).toContain('<header id="top" class="site-header"');
    expect(rollbackAnonymous).toContain('<nav aria-label="Main">');
    expect(rollbackAnonymous).toContain('<footer class="efr-footer">');
    expect(rollbackAnonymous).toContain("<h1>Find research that helps yours.</h1>");
    expect(rollbackAnonymous).toContain('<p class="kicker">Community</p>');
    expect(rollbackAnonymous).toContain(
      "Browse public research by surname, parish, record type and historical theme.",
    );
    expect(rollbackAnonymous).toContain("<title>Community — Essex Family Research</title>");
  });

  it("links the Explore research CTA to the live /community feed (DSC-01)", () => {
    expect(rollbackAnonymous).toContain('<a class="btn btn--primary" href="/community">Explore research ');
    expect(rollbackAnonymous).toContain('viewBox="0 0 24 24" width="18" height="18"');
    expect(rollbackAnonymous).toContain('aria-hidden="true" focusable="false"');
  });

  it("shows the four live cards for anonymous visitors", () => {
    expect(rollbackAnonymous).toContain("What you can do now");
    expect(rollbackAnonymous).toContain('<a href="/community">Published research</a>');
    expect(rollbackAnonymous).toContain("Read research notes approved and published by the owner.");
    expect(rollbackAnonymous).toContain('<a href="/wall">My research</a>');
    expect(rollbackAnonymous).toContain('<a href="/wall/articles/new">Write / Editor</a>');
    expect(rollbackAnonymous).toContain('<a href="/wall/login">Sign in</a>');
    expect(rollbackAnonymous).toContain("Owner sign in. There is no public registration.");
  });

  it("shows the anonymous Sign in link in the sidebar profile", () => {
    const body = bodyOf(rollbackAnonymous);
    expect(body).toContain('<a class="sidebar-signin" href="/wall/login">Sign in</a>');
    expect(body).not.toContain("profile-name");
    expect(body).not.toContain("profile-monogram");
  });
});

describe("community rollback page (signed-in owner)", () => {
  it("shows the real session name and monogram in the sidebar profile", () => {
    const body = bodyOf(rollbackOwner);
    expect(body).toContain('<span class="profile-name">Owner Example</span>');
    expect(body).toContain('<span class="profile-monogram" aria-hidden="true">OE</span>');
    expect(body).not.toContain("sidebar-signin");
    expect(body).not.toContain('href="/wall/login"');
  });

  it("omits the Sign in card for owners", () => {
    const body = bodyOf(rollbackOwner);
    expect(body).not.toContain('<a href="/wall/login">Sign in</a>');
    expect(body).not.toContain('href="/wall/login"');
    expect(body).toContain('<a href="/community">Published research</a>');
    expect(body).toContain('<a href="/wall">My research</a>');
    expect(body).toContain('<a href="/wall/articles/new">Write / Editor</a>');
  });
});

describe("community rollback content boundary", () => {
  it("contains no mockup-only words or hidden destination labels", () => {
    for (const html of [rollbackAnonymous, rollbackOwner]) {
      const main = mainOf(html);
      for (const word of FORBIDDEN_WORDS) {
        expect(main, `forbidden word ${word}`).not.toContain(word);
      }
      expect(main).not.toContain("<input");
      expect(main).not.toContain('type="search"');
      expect(main).not.toContain('<article class="card dcard"');
      expect(main).not.toMatch(/\d+\s+(?:researchers|members|results)\b/i);
      // Hidden slots must emit nothing anywhere — chrome included.
      for (const label of HIDDEN_SLOT_LABELS) {
        expect(html, `hidden slot label ${label}`).not.toContain(label);
      }
      expect(html).not.toContain("Find partners");
      expect(html).not.toContain("Strong match");
      expect(html).not.toContain("<input");
    }
  });

  it("renders exactly one live region (the toast region) and the shell + menubar scripts", () => {
    for (const html of [rollbackAnonymous, rollbackOwner]) {
      expect(html.match(/<div class="toast-region"/g) ?? []).toHaveLength(1);
      expect(html.match(/role="status"/g) ?? []).toHaveLength(1);
      expect(html.match(/aria-live=/g) ?? []).toHaveLength(1);
      expect(html).toContain(
        '<div class="toast-region" role="status" aria-live="polite" aria-atomic="true" data-toast-region></div>',
      );
      // TWO inline scripts in document order: SHELL then MENUBAR.
      expect(html.match(/<script>/g) ?? []).toHaveLength(2);
      expect(html.match(/<\/script>/g) ?? []).toHaveLength(2);
      const bodies = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1] ?? "");
      const digests = bodies.map((body) => createHash("sha256").update(body, "utf8").digest("base64"));
      expect(digests).toEqual([SHELL_SCRIPT_HASH, MENUBAR_SCRIPT_HASH]);
    }
  });
});

/* ------------------------------------------------------------------ */
/* The ONE Discover feed renderer (guest doc + dashboard shell)        */
/* ------------------------------------------------------------------ */

describe("community feed page (discover-sync)", () => {
  it("renders the shared guest hero (no eyebrow, no old burgundy hero)", () => {
    // Same main fragment on both sides — only the shell differs.
    for (const html of [feed, feedMember]) {
      expect(html).toContain("<h1>Discover</h1>");
      expect(html).toContain(
        "Public research from Essex researchers — browse by surname, parish, record type and historical theme.",
      );
      const main = mainOf(html);
      expect(main).not.toContain('class="kicker"');
      expect(main).not.toContain("Find research that helps yours.");
    }
    // No session → the standalone guest document with the guest-state menubar.
    expect(feed).toContain('<header id="top" class="site-header"');
    expect(feed).toContain('class="signin" href="/wall/login"');
    expect(feed).not.toContain('<aside class="dash-side"');
    // Signed in → the dashboard shell with the logged-in (avatar) menubar.
    expect(feedMember).toContain('<aside class="dash-side"');
    expect(feedMember).toContain('class="avatarBtn"');
    expect(feedMember).not.toContain('href="/wall/login"');
    expect(feedMember).not.toContain('href="/wall/signup"');
    expect(feedMember).toContain('aria-current="page"');
  });

  it("carries the shared search form, chips and results region with the right script counts", () => {
    for (const html of [feed, feedMember]) {
      expect(html).toContain('role="search" data-discover-form');
      expect(html).toContain('<input id="discover-search" name="q" type="search"');
      expect(html).toContain('data-discover-results');
      expect(html).toContain('class="chips"');
    }
    // Guest: TWO inline scripts (GUEST in <head> + MENUBAR before </body>).
    expect(feed.match(/<script>/g) ?? []).toHaveLength(2);
    // Signed-in: dashboard shell + menubar + shared Discover script.
    expect(feedMember.match(/<script>/g) ?? []).toHaveLength(3);
    expect(feedMember.match(/<\/script>/g) ?? []).toHaveLength(3);
  });

  it("drops every guest auth CTA inside the dashboard shell (no Sign in / Create account)", () => {
    // Brief discover-sync: signed-in only ADDS the sidebar; it never shows
    // Sign in / Create account anywhere in the page.
    expect(feedMember).not.toContain(">Create account<");
    expect(feedMember).not.toContain(">Sign in<");
    expect(feedMember).not.toContain('href="/wall/signup"');
    // The guest document keeps them (visible link text).
    expect(feed).toContain(">Create account<");
    expect(feed).toContain(">Sign in<");
  });

  it("renders the brand-free shared sidebar: no logo, Discover first, ONE profile button", () => {
    // V50-04 M3: the signed-in Discover shell is brand-free by default — the
    // dashboard chrome (sidebar, drawer, mobile bar) carries no logo/brand
    // name. The ONE logo on the page is the shared menubar's 36×36 mark.
    expect(feedMember.match(/\/logo-wood\.svg/g) ?? []).toHaveLength(0);
    expect(feedMember.match(/src="\/wood-logo-288\.webp"/g) ?? []).toHaveLength(1);
    expect(feedMember).toContain('class="logoImg"');
    expect(feedMember).toContain('srcset="/wood-logo-144.webp 144w, /wood-logo-288.webp 288w"');
    expect(feedMember).not.toContain('aria-label="Essex Family Research home"');
    expect(feedMember).not.toContain("dash-logo");
    expect(
      feedMember.match(/class="dash-side-inner dash-side-inner--nologo"/g) ?? [],
    ).toHaveLength(2);
    // …Discover is the top row of the sidebar (level with the wrap button)…
    const start = feedMember.indexOf('<aside class="dash-side"');
    expect(start).toBeGreaterThanOrEqual(0);
    const end = feedMember.indexOf("</aside>", start);
    const side = feedMember.slice(start, end);
    expect(side.match(/data-nav-title="([^"]+)"/)?.[1]).toBe("Discover");
    // …and the foot carries ONE profile button (avatar + name + handle).
    expect(side.match(/data-menu-toggle/g) ?? []).toHaveLength(1);
    expect(side).toContain('class="dash-profile-btn"');
    expect(side).not.toContain("dash-user-meta");
    expect(side).toContain("View Profile");
    expect(side).toContain("Sign Out");
  });

  it("keeps hidden destination labels and mock words out of the feed", () => {
    for (const html of [feed, feedMember]) {
      for (const label of HIDDEN_SLOT_LABELS) {
        expect(html, `hidden slot label ${label}`).not.toContain(label);
      }
      for (const word of ["Find partners", "Strong match", "Watch", "Patricia Reynolds"]) {
        expect(html, `forbidden word ${word}`).not.toContain(word);
      }
      expect(mainOf(html)).not.toMatch(/\d+\s+(?:researchers|members|results)\b/i);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Shared: CSS hygiene + 404                                           */
/* ------------------------------------------------------------------ */

describe("COMMUNITY_CSS hygiene", () => {
  it("has no colour literals (tokens only)", () => {
    expect(COMMUNITY_CSS).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(COMMUNITY_CSS).not.toMatch(/\b(?:rgb|rgba|hsl|hsla)\s*\(/i);
    expect(COMMUNITY_CSS).toContain("var(--colors-surface)");
    expect(COMMUNITY_CSS).toContain("var(--radius-card)");
    expect(COMMUNITY_CSS).toContain("var(--shadows-card)");
  });

  it("draws no border or divider line at all (radius only)", () => {
    const decls = [...COMMUNITY_CSS.matchAll(/(^|[;\s{])border(?:-(?:top|right|bottom|left|width|style|color))?\s*:\s*([^;}]+)/g)].map((m) => m[2].trim());
    // The rollback/404 stylesheet needs no border declarations whatsoever
    // (the old feed's `border: 0` button reset left with the burgundy feed).
    expect(decls).toEqual([]);
    expect(COMMUNITY_CSS).not.toMatch(/border-(?:top|right|bottom|left|width|style|color)\s*:/);
    expect(COMMUNITY_CSS).toContain("border-radius: var(--radius-card)");
  });

  it("never uses the rejected cream token", () => {
    expect(COMMUNITY_CSS).not.toMatch(/cream/i);
  });

  it("keeps the live list a responsive grid (2 columns from 768px)", () => {
    expect(COMMUNITY_CSS).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(COMMUNITY_CSS).toMatch(
      /@media \(min-width: 768px\)\s*\{\s*\.community-live-list\s*\{\s*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/,
    );
  });

});

describe("community not-found page", () => {
  it("renders the shared 404 content with working destinations only", () => {
    expect(notFound).toContain("<title>Page not found — Essex Family Research</title>");
    expect(notFound).toContain("<h1>Page not found</h1>");
    expect(notFound).toContain(
      '<p class="section-intro" role="status">That community page is not available.</p>',
    );
    expect(notFound).toContain('<a class="btn btn--primary" href="/community">Back to Community</a>');
    expect(notFound).toContain('<a class="btn btn--secondary" href="/community">Read published research</a>');
    expect(notFound).toContain('content="noindex, nofollow"');
  });

  it("marks the Community nav link aria-current=page only when the requested path really is /community", () => {
    const onIndex = notFound.match(/<a href="\/community" class="current"[^>]*>/)?.[0] ?? "";
    expect(onIndex).toContain('aria-current="page"');
    const deeper = renderCommunityNotFoundPage("/community/not-a-real-page");
    const deepLink = deeper.match(/<a href="\/community" class="current"[^>]*>/)?.[0] ?? "";
    expect(deepLink).toContain('aria-current="true"');
    expect(deepLink).not.toContain('aria-current="page"');
  });

  it("keeps the toast region, the two shell scripts and no hidden destination names", () => {
    expect(notFound).toContain('<div class="toast-region"');
    expect(notFound.match(/<script>/g) ?? []).toHaveLength(2);
    const bodies = [...notFound.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1] ?? "");
    const digests = bodies.map((body) => createHash("sha256").update(body, "utf8").digest("base64"));
    expect(digests).toEqual([SHELL_SCRIPT_HASH, MENUBAR_SCRIPT_HASH]);
    for (const label of HIDDEN_SLOT_LABELS) {
      expect(notFound, `hidden slot label ${label}`).not.toContain(label);
    }
    expect(notFound).not.toContain("<input");
    expect(notFound).not.toContain('href="/community/');
    expect(notFound).not.toContain('class="site site--app"');
  });
});

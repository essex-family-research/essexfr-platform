// /community render contract (pages-contract § W4 + V50-02 design §4.2):
// the V50-01 content assertions now pin `renderCommunityRollbackPage` (the
// V50_DISCOVERY=off view, kept byte-for-byte) and the shared 404; the V50-02
// Discover feed gets its full coverage in discover.test.ts, with the smoke
// checks below. Not weakened — split by the two contracts.

import { describe, expect, it } from "vitest";
import { COMMUNITY_CSS, renderCommunityNotFoundPage, renderCommunityPage, renderCommunityRollbackPage } from "./pages";

const rollbackAnonymous = renderCommunityRollbackPage();
const rollbackOwner = renderCommunityRollbackPage({ owner: { displayName: "Owner Example" } });
const feed = renderCommunityPage();
const feedOwner = renderCommunityPage({ owner: { displayName: "Owner Example" } });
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
  const start = html.indexOf('<main id="main">');
  const end = html.indexOf("</main>");
  expect(start).toBeGreaterThanOrEqual(0);
  expect(end).toBeGreaterThan(start);
  return html.slice(start, end + "</main>".length);
}

/* ------------------------------------------------------------------ */
/* V50-01 rollback view (V502-R11: byte-compatible with V50-01)        */
/* ------------------------------------------------------------------ */

describe("community rollback page (anonymous)", () => {
  it("renders the app-context shell with sidebar, pill nav and hero", () => {
    expect(rollbackAnonymous).toContain('class="site site--app"');
    expect(rollbackAnonymous).toContain('<aside class="sidebar"');
    expect(rollbackAnonymous).toContain('class="pill-nav"');
    expect(rollbackAnonymous).toContain('class="site-footer"');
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

  it("renders exactly one live region (the toast region) and one script", () => {
    for (const html of [rollbackAnonymous, rollbackOwner]) {
      expect(html.match(/<div class="toast-region"/g) ?? []).toHaveLength(1);
      expect(html.match(/role="status"/g) ?? []).toHaveLength(1);
      expect(html.match(/aria-live=/g) ?? []).toHaveLength(1);
      expect(html).toContain(
        '<div class="toast-region" role="status" aria-live="polite" aria-atomic="true" data-toast-region></div>',
      );
      expect(html.match(/<script>/g) ?? []).toHaveLength(1);
      expect(html.match(/<\/script>/g) ?? []).toHaveLength(1);
    }
  });
});

/* ------------------------------------------------------------------ */
/* V50-02 Discover feed (smoke; full contract in discover.test.ts)    */
/* ------------------------------------------------------------------ */

describe("community feed page (V50-02)", () => {
  it("renders the app-context shell with the eyebrow-free hero", () => {
    for (const html of [feed, feedOwner]) {
      expect(html).toContain('class="site site--app"');
      expect(html).toContain('<aside class="sidebar"');
      expect(html).toContain("<h1>Find research that helps yours.</h1>");
      const main = mainOf(html);
      expect(main).not.toContain('class="kicker"');
      expect(main).toContain(
        "Browse public research by surname, parish, record type and historical theme.",
      );
    }
  });

  it("carries the search form, the filter chips and the two inline scripts", () => {
    expect(feed).toContain('role="search" data-discover-form');
    expect(feed).toContain('<input id="discover-search" name="q" type="search"');
    expect(feed).toContain('<button class="btn btn--primary discover-search-btn" type="submit">');
    expect(feed).toContain('<label for="discover-search">Search public research</label>');
    expect(feed).toContain('data-discover-results');
    expect(feed.match(/<script>/g) ?? []).toHaveLength(2);
    expect(feed.match(/<\/script>/g) ?? []).toHaveLength(2);
    expect(feedOwner.match(/<script>/g) ?? []).toHaveLength(2);
  });

  it("renders exactly one live region (the toast region) and one role=status", () => {
    for (const html of [feed, feedOwner]) {
      expect(html.match(/<div class="toast-region"/g) ?? []).toHaveLength(1);
      expect(html.match(/role="status"/g) ?? []).toHaveLength(1);
      expect(html.match(/aria-live=/g) ?? []).toHaveLength(1);
      expect(html).toContain(
        '<div class="toast-region" role="status" aria-live="polite" aria-atomic="true" data-toast-region></div>',
      );
      // The discover status line is plain text (aria-hidden), never a live region.
      expect(html).toContain('<p class="discover-status" data-discover-status aria-hidden="true">');
    }
  });

  it("keeps hidden destination labels and mock words out of the feed", () => {
    for (const html of [feed, feedOwner]) {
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

  it("draws no border or divider line: only border: 0 resets of the UA button/input frame (border-radius is allowed)", () => {
    const decls = [...COMMUNITY_CSS.matchAll(/(^|[;\s{])border(?:-(?:top|right|bottom|left|width|style|color))?\s*:\s*([^;}]+)/g)].map((m) => m[2].trim());
    // Only the `border: 0` reset that REMOVES the browser's default <button>/<input> frame is allowed.
    expect(decls.every((v) => v === "0" || v === "none")).toBe(true);
    expect(decls.length).toBeGreaterThan(0);
    expect(COMMUNITY_CSS).not.toMatch(/border\s*:\s*[1-9]/);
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

  it("keeps the discover grid 1/2/3 columns and the list view rules", () => {
    expect(COMMUNITY_CSS).toMatch(
      /@media \(min-width: 768px\)\s*\{\s*\.discover-grid\s*\{\s*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/,
    );
    expect(COMMUNITY_CSS).toMatch(
      /@media \(min-width: 1120px\)\s*\{\s*\.discover-grid\s*\{\s*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/,
    );
    expect(COMMUNITY_CSS).toContain(".discover-view-list .discover-grid { grid-template-columns: 1fr; }");
    expect(COMMUNITY_CSS).toContain(
      ".discover-view-list .discover-card {\n  display: grid;\n  grid-template-columns: minmax(140px, 220px) minmax(0, 1fr);",
    );
    expect(COMMUNITY_CSS).toContain("aspect-ratio: 16 / 10");
    expect(COMMUNITY_CSS).toContain(".discover-more-wrap[hidden] { display: none; }");
  });

  it("uses larger readable type and 44px+ controls", () => {
    expect(COMMUNITY_CSS).toContain(".discover-card-title { margin: 0; font-size: 1.5rem;");
    expect(COMMUNITY_CSS).toMatch(/\.discover-card-excerpt[\s\S]*?font-size: 1\.0625rem/);
    expect(COMMUNITY_CSS).toMatch(/\.discover-chip \{[\s\S]*?min-height: 44px/);
    expect(COMMUNITY_CSS).toMatch(/\.discover-search-btn \{[^}]*min-height: 48px;[^}]*\}/);
    expect(COMMUNITY_CSS).toMatch(/\.discover-more \{ min-height: 48px; \}/);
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

  it("marks the Community pill aria-current=page only when the requested path really is /community", () => {
    const onIndex = notFound.match(/<a class="pill-item is-active" href="\/community"[^>]*>/)?.[0] ?? "";
    expect(onIndex).toContain('aria-current="page"');
    const deeper = renderCommunityNotFoundPage("/community/not-a-real-page");
    const deepPill = deeper.match(/<a class="pill-item is-active" href="\/community"[^>]*>/)?.[0] ?? "";
    expect(deepPill).toContain('aria-current="true"');
    expect(deepPill).not.toContain('aria-current="page"');
  });

  it("keeps the toast region, one script and no hidden destination names", () => {
    expect(notFound).toContain('<div class="toast-region"');
    expect(notFound.match(/<script>/g) ?? []).toHaveLength(1);
    for (const label of HIDDEN_SLOT_LABELS) {
      expect(notFound, `hidden slot label ${label}`).not.toContain(label);
    }
    expect(notFound).not.toContain("<input");
    expect(notFound).not.toContain('href="/community/');
    expect(notFound).not.toContain('class="site site--app"');
  });
});

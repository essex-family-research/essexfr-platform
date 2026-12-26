import { describe, expect, it } from "vitest";
import { COMMUNITY_CSS, renderCommunityNotFoundPage, renderCommunityPage } from "./pages";

const anonymous = renderCommunityPage();
const owner = renderCommunityPage({ owner: { displayName: "Owner Example" } });
const notFound = renderCommunityNotFoundPage();

/** UI strings for destinations that must not exist yet (hidden slots/routes). */
const HIDDEN_SLOT_LABELS = [
  "Find partners",
  "Research rooms",
  "Bookmarks",
  "Notes",
  "Activity",
  "Settings",
];

/** Mockup-only words that must never appear on the live community surface. */
const FORBIDDEN_WORDS = [
  "Find partners",
  "Watch",
  "Sort",
  "Latest",
  "Surnames",
  "Parishes",
  "Documents",
  "Themes",
  "Search",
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

describe("community page (anonymous)", () => {
  it("renders the app-context shell with sidebar, pill nav and hero", () => {
    expect(anonymous).toContain('class="site site--app"');
    expect(anonymous).toContain("<aside class=\"sidebar\"");
    expect(anonymous).toContain('class="pill-nav"');
    expect(anonymous).toContain('class="site-footer"');
    expect(anonymous).toContain("<h1>Find research that helps yours.</h1>");
    expect(anonymous).toContain('<p class="kicker">Community</p>');
    expect(anonymous).toContain(
      "Browse public research by surname, parish, record type and historical theme.",
    );
    expect(anonymous).toContain("<title>Community — Essex Family Research</title>");
  });

  it("links the Explore research CTA to the live /blog listing (DSC-01)", () => {
    expect(anonymous).toContain('<a class="btn btn--primary" href="/blog">Explore research ');
    expect(anonymous).toContain('viewBox="0 0 24 24" width="18" height="18"');
    expect(anonymous).toContain('aria-hidden="true" focusable="false"');
  });

  it("shows the four live cards for anonymous visitors", () => {
    expect(anonymous).toContain("What you can do now");
    expect(anonymous).toContain('<a href="/blog">Published research</a>');
    expect(anonymous).toContain("Read research notes approved and published by the owner.");
    expect(anonymous).toContain('<a href="/wall">My research</a>');
    expect(anonymous).toContain('<a href="/wall/articles/new">Write / Editor</a>');
    expect(anonymous).toContain('<a href="/wall/login">Sign in</a>');
    expect(anonymous).toContain("Owner sign in. There is no public registration.");
  });

  it("shows the anonymous Sign in link in the sidebar profile", () => {
    const body = bodyOf(anonymous);
    expect(body).toContain('<a class="sidebar-signin" href="/wall/login">Sign in</a>');
    expect(body).not.toContain("profile-name");
    expect(body).not.toContain("profile-monogram");
  });
});

describe("community page (signed-in owner)", () => {
  it("shows the real session name and monogram in the sidebar profile", () => {
    const body = bodyOf(owner);
    expect(body).toContain('<span class="profile-name">Owner Example</span>');
    expect(body).toContain('<span class="profile-monogram" aria-hidden="true">OE</span>');
    expect(body).not.toContain("sidebar-signin");
    expect(body).not.toContain('href="/wall/login"');
  });

  it("omits the Sign in card for owners", () => {
    const body = bodyOf(owner);
    expect(body).not.toContain('<a href="/wall/login">Sign in</a>');
    expect(body).not.toContain('href="/wall/login"');
    expect(body).toContain('<a href="/blog">Published research</a>');
    expect(body).toContain('<a href="/wall">My research</a>');
    expect(body).toContain('<a href="/wall/articles/new">Write / Editor</a>');
  });
});

describe("community page content boundary", () => {
  it("contains no mockup-only words or hidden destination labels", () => {
    for (const html of [anonymous, owner]) {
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
    for (const html of [anonymous, owner]) {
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

describe("COMMUNITY_CSS hygiene", () => {
  it("has no colour literals (tokens only)", () => {
    expect(COMMUNITY_CSS).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(COMMUNITY_CSS).not.toMatch(/\b(?:rgb|rgba|hsl|hsla)\s*\(/i);
    expect(COMMUNITY_CSS).toContain("var(--colors-surface)");
    expect(COMMUNITY_CSS).toContain("var(--radius-card)");
    expect(COMMUNITY_CSS).toContain("var(--shadows-card)");
  });

  it("declares no border (border-radius is allowed)", () => {
    expect(COMMUNITY_CSS).not.toMatch(
      /(^|[;\s{])border(?:-(?:top|right|bottom|left|width|style|color))?\s*:/,
    );
    expect(COMMUNITY_CSS).toContain("border-radius: var(--radius-card)");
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
    expect(notFound).toContain('<a class="btn btn--secondary" href="/blog">Read published research</a>');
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

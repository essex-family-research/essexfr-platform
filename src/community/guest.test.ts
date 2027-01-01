// Guest Discover page contract (/community, signed out) — approved mockup
// mockup-community.html (2026-12-26): standalone document (no app sidebar),
// thin frosted menubar + burger, hero on the white-washed Thorndon image,
// rounded search bar + facet chips, "Latest public research" band with
// image-led cards (Featured first card, slideshow + dots when 2+ images),
// CTA, footer; real data only; honest empty/error states; one hashed inline
// script; signed-in members keep the V50-02 feed (covered elsewhere).

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import worker from "../index";
import type { Env } from "../env";
import type { DiscoverItem } from "../discovery/api";
import { cspHeaderHashes, SHELL_SCRIPT_HASH } from "../shell/script-hash";
import { MENUBAR_CSS } from "../shell/menubar-css";
import { MENUBAR_SCRIPT, MENUBAR_SCRIPT_HASH } from "../shell/menubar-script";
import { DASHBOARD_SCRIPT_HASH } from "../dashboard/shell";
import { GUEST_CSS } from "./guest-css";
import { GUEST_SCRIPT, GUEST_SCRIPT_HASH } from "./guest-script";
import {
  guestCardImages,
  guestCardTag,
  guestReadingMinutes,
  renderGuestCommunityPage,
} from "./guest";
import type { DiscoverView } from "./pages";

const ORIGIN = "https://preview.example";
const SECRET = "platform-test-internal-secret-0123456789";
const COVER_ID = "22222222-2222-4222-8222-222222222222";
const SECOND_ID = "33333333-3333-4333-8333-333333333333";
const THIRD_ID = "44444444-4444-4444-8444-444444444444";

function item(overrides: Partial<DiscoverItem> = {}): DiscoverItem {
  return {
    articleId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    slug: "synthetic-guest-card",
    title: "Synthetic guest card",
    excerpt: "A synthetic excerpt for the guest feed.",
    coverMediaId: COVER_ID,
    mediaIds: [COVER_ID],
    readingMinutes: 6,
    author: { displayName: "Synthetic Owner", initials: "SO" },
    facets: [{ kind: "RECORD_TYPE", slug: "synthetic-wills", label: "Synthetic Wills" }],
    publishedAt: "2026-12-26T09:30:00.000Z",
    updatedAt: "2026-12-26T09:30:00.000Z",
    ...overrides,
  };
}

const THEME_FACETS = [
  { kind: "THEME", slug: "synthetic-theme-one", label: "Synthetic Theme One", count: 3 },
  { kind: "THEME", slug: "synthetic-theme-two", label: "Synthetic Theme Two", count: 1 },
];

function view(overrides: Partial<DiscoverView> = {}): DiscoverView {
  return {
    q: null,
    kind: null,
    facet: null,
    cursor: null,
    items: [],
    nextCursor: null,
    themeFacets: [],
    error: null,
    ...overrides,
  };
}

function bodyOf(html: string): string {
  const start = html.indexOf("<body>");
  expect(start).toBeGreaterThanOrEqual(0);
  return html.slice(start);
}

function cardOf(html: string, index = 0): string {
  const starts = [...html.matchAll(/<article class="card[^"]*"[^>]*>/g)].map((match) => match.index ?? -1);
  expect(starts.length).toBeGreaterThan(index);
  const start = starts[index] ?? 0;
  const end = html.indexOf("</article>", start) + "</article>".length;
  return html.slice(start, end);
}

/* ------------------------------------------------------------------ */
/* Document, menubar, hero, CTA, footer                                */
/* ------------------------------------------------------------------ */

describe("guest Discover render — document, menubar and footer", () => {
  const html = renderGuestCommunityPage({ view: view({ items: [item()], themeFacets: THEME_FACETS }) });
  const body = bodyOf(html);

  it("is a standalone Discover document: no app sidebar, no pill shell, no welcome page", () => {
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<meta name="viewport" content="width=device-width, initial-scale=1">');
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(html).toContain("<title>Discover — Essex Family Research</title>");
    expect(html).toContain('<meta name="description" content="Public research from Essex researchers — browse by surname, parish, record type and historical theme.">');
    expect(html).not.toContain("<aside");
    expect(html).not.toContain('class="pill-nav"');
    expect(html).toContain('<header id="top" class="site-header" data-menubar');
    expect(html).toContain('<footer class="efr-footer">');
    expect(html).not.toContain("Find research that helps yours.");
    const main = html.slice(html.indexOf('<main id="main">'), html.indexOf("</main>"));
    expect(main).not.toContain('class="kicker"');
    expect(body.indexOf("<h1>Discover</h1>")).toBeGreaterThan(0);
    expect(body.indexOf("<h1>Discover</h1>")).toBeLessThan(body.indexOf("Latest public research"));
  });

  it("renders exactly two inline scripts (guest in <head>, menubar before </body>) with hashes matching the CSP", () => {
    const scripts = html.match(/<script>[\s\S]*?<\/script>/g) ?? [];
    expect(scripts).toHaveLength(2);
    const bodies = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1] ?? "");
    const digests = bodies.map((body) => createHash("sha256").update(body, "utf8").digest("base64"));
    // GUEST_SCRIPT stays in <head> (before <style>, so `js` is set before
    // first paint); MENUBAR_SCRIPT ships at the end of <body>.
    expect(bodies[0]).toBe(GUEST_SCRIPT);
    expect(digests[0]).toBe(GUEST_SCRIPT_HASH);
    expect(bodies[1]).toBe(MENUBAR_SCRIPT);
    expect(digests[1]).toBe(MENUBAR_SCRIPT_HASH);
    expect(html.indexOf("<script>")).toBeLessThan(html.indexOf("<style>"));
    expect(html.indexOf("<style>")).toBeLessThan(html.indexOf("</head>"));
    expect(html.indexOf("</script>")).toBeLessThan(html.indexOf("</head>"));
    // Exactly one script in <body> (the menubar one), after the main content.
    expect(body.match(/<script>/g) ?? []).toHaveLength(1);
    expect(body.indexOf("<script>")).toBeGreaterThan(body.indexOf("</main>"));
    expect(html.indexOf("</body>")).toBeGreaterThan(html.lastIndexOf("</script>"));
  });

  it("renders the canonical shared menubar with platform URLs and the active Community link", () => {
    expect(html).toContain(
      '<header id="top" class="site-header" data-menubar data-menubar-session="guest" data-session-state="guest">',
    );
    expect(html).toContain('<div class="bar">');
    expect(html).toContain('<div class="barInner">');
    expect(html).toContain(
      '<a class="brand" href="https://essexfr.org/" aria-label="Essex Family Research — home">',
    );
    expect(html).toContain('src="/wood-logo-288.webp"');
    expect(html).toContain('srcset="/wood-logo-144.webp 144w, /wood-logo-288.webp 288w"');
    expect(html).toContain('<nav aria-label="Main">');
    expect(html).toContain('<a href="https://essexfr.org/">Home</a>');
    expect(html).toContain('<a href="https://essexfr.org/learning/">Learning</a>');
    expect(html).toContain('<a href="/community" class="current" aria-current="page">Community</a>');
    // Collections / Mysteries mega toggles: canonical aria wiring for MENUBAR_SCRIPT.
    expect(html).toContain(
      '<button type="button" data-menu="collections" aria-haspopup="true" aria-expanded="false" aria-controls="mega-collections">Collections</button>',
    );
    expect(html).toContain(
      '<button type="button" data-menu="mysteries" aria-haspopup="true" aria-expanded="false" aria-controls="mega-mysteries">Mysteries</button>',
    );
    // Canonical mega sections carry the mapped real destinations.
    expect(html).toContain('<section class="mega" id="mega-collections" inert>');
    expect(html).toContain('<section class="mega" id="mega-mysteries" inert>');
    expect(html).toContain('<p class="kicker">Explore Collections</p>');
    expect(html).toContain('<a class="big" href="https://essexfr.org/maps/">Maps</a>');
    expect(html).toContain('<a class="big" href="https://essexfr.org/wills/">Wills</a>');
    expect(html).toContain('<p class="kicker">Explore Mysteries</p>');
    expect(html).toContain(
      '<a class="big" href="https://essexfr.org/mysteries/#core-parishes">Core Parishes</a>',
    );
    expect(html).toContain(
      '<a class="big" href="https://essexfr.org/mysteries/#ring-project">Ring Project</a>',
    );
    expect(html).toContain('<a class="big" href="https://essexfr.org/mysteries/">All Mysteries</a>');
    expect(html).toContain('<div class="account">');
    expect(html).toContain('<a class="signin" href="/wall/login">Sign in</a>');
    expect(html).toContain('<a class="cta" href="/wall/signup">Create account</a>');
    // canonical account mega exists inert with the real Notifications/Profile links
    expect(html).toContain('<section class="mega" id="mega-account" inert>');
    expect(html).toContain('<a href="/wall/profile?section=email">Notifications ');
    expect(html).toContain('<a href="/wall/profile">Profile</a>');
    // The old hand-rolled header is gone, byte for byte.
    expect(html).not.toContain('<header class="bar">');
    expect(html).not.toContain('class="g-nav"');
    expect(html).not.toContain('<details class="g-drop"');
    expect(html).not.toContain("mb-top");
    // No dead "#" hrefs anywhere.
    expect(html).not.toContain('href="#"');
  });

  it("renders the canonical burger button and mobile panel (never a CTA-only replacement)", () => {
    expect(html).toContain(
      '<button class="burger" type="button" data-menu="mobile" aria-haspopup="true" aria-expanded="false" aria-controls="mega-mobile" aria-label="Menu">',
    );
    const burger = html.match(/<button class="burger"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    expect(burger).toContain('aria-expanded="false"');
    expect(burger).toContain('aria-controls="mega-mobile"');
    expect(burger).toContain('aria-label="Menu"');
    // the canonical single menu icon SVG (never a glyph or CTA-only swap)
    expect(burger.match(/<svg /g) ?? []).toHaveLength(1);
    expect(html).not.toContain('<details class="burger">');
    // The canonical mobile panel lists every destination in menu order.
    const panelStart = html.indexOf('<section class="mega" id="mega-mobile" aria-label="Menu" inert>');
    expect(panelStart).toBeGreaterThan(0);
    const panelEnd = html.indexOf("</section>", panelStart);
    const panel = html.slice(panelStart, panelEnd);
    const order = [
      "Home",
      "Collections",
      "Maps",
      "Wills",
      "Learning",
      "Mysteries",
      "Core Parishes",
      "Ring Project",
      "All Mysteries",
      "Community",
      "Sign in",
      "Create account",
    ];
    let cursor = -1;
    for (const label of order) {
      const at = panel.indexOf(`>${label}<`, cursor);
      expect(at, `burger item ${label}`).toBeGreaterThan(cursor);
      cursor = at;
    }
    expect(panel).toContain('<p class="kicker">Collections</p>');
    expect(panel).toContain('<p class="kicker">Mysteries</p>');
    expect(panel).toContain('<a class="big" href="/community" aria-current="page">Community</a>');
    expect(panel).toContain('<a class="signin" href="/wall/login">Sign in</a>');
    expect(panel).toContain('<a class="cta" href="/wall/signup">Create account</a>');
    // The guest panel carries the auth actions — never the shell's research group.
    expect(panel).not.toContain("Your research");
  });

  it("renders the CTA and the canonical shared Footer with platform wiring", () => {
    expect(body).toContain('<section class="wrap cta rv">');
    expect(body).toContain("<h2>Your research belongs here too.</h2>");
    expect(body).toContain(
      "<p>Keep a private research home, find people working near your families, and publish when you are ready.</p>",
    );
    expect(body).toContain('<a class="btn" href="/wall/signup">Create account</a>');
    expect(body).toContain('<footer class="efr-footer">');
    expect(body).toContain('<div class="foot-brand">');
    expect(body).toContain('src="/logo-wood.svg"');
    expect(body).toContain("<h3>Explore</h3>");
    expect(body).toContain('<a href="https://essexfr.org/maps/">Parish maps</a>');
    expect(body).toContain('<a href="https://essexfr.org/wills/">Historic wills</a>');
    expect(body).toContain('<a href="https://essexfr.org/learning/">Learning guides</a>');
    expect(body).toContain('<a href="https://essexfr.org/mysteries/">Unsolved mysteries</a>');
    expect(body).toContain("<h3>About</h3>");
    expect(body).toContain('<a href="https://essexfr.org/about">Our family story</a>');
    expect(body).toContain('<a href="/wall/signup">Create account</a>');
    expect(body).toContain(
      "Parish registers, wills and land records for Essex families before 1852, researched family to family.",
    );
    expect(body).toContain(
      "© Essex Family Research · Wood Surname of Essex. Parish maps, wills and stories from centuries of Essex life.",
    );
    expect(body).not.toContain('<div class="f-in">');
    expect(body).not.toContain('class="site-footer"');
    expect(body).toContain('<a class="skip-link" href="#main">Skip to content</a>');
    expect(body).toContain('<main id="main">');
  });
});

describe("guest Discover render — hero, search bar and chips", () => {
  it("renders the compact hero with the serif italic parish line", () => {
    const html = renderGuestCommunityPage({ view: view() });
    const body = bodyOf(html);
    expect(body).toContain('<section class="wrap hero">');
    expect(body).toContain("<h1>Discover</h1>");
    expect(body).toContain(
      '<p class="sub">Public research from Essex researchers — browse by surname, parish, record type and historical theme.</p>',
    );
    expect(body).toContain(
      '<p class="parishes">Thorndon · Ingrave · Hutton · Mountnessing · Shenfield · Buttsbury</p>',
    );
  });

  it("renders the real GET search form with the static placeholder and Search button", () => {
    const html = renderGuestCommunityPage({ view: view({ q: "wood", kind: "PARISH", facet: "synthetic-parish" }) });
    expect(html).toContain('<form class="search" method="get" action="/community" role="search" data-discover-form>');
    expect(html).toContain(
      '<input id="discover-search" name="q" type="search" maxlength="100" placeholder="Surname or parish" autocomplete="off" aria-label="Search public research" value="wood">',
    );
    expect(html).toContain('<button type="submit">Search</button>');
    expect(html).toContain('<input type="hidden" name="parish" value="synthetic-parish">');
    expect(html).not.toContain('name="facet"');
    expect(html).toContain('stroke-width="2.4" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>');
  });

  it("renders Latest active by default and the three kind chips with real hrefs", () => {
    const body = bodyOf(renderGuestCommunityPage({ view: view({ themeFacets: THEME_FACETS }) }));
    expect(body).toContain('<nav class="chips" aria-label="Filter by facet">');
    expect(body).toContain('<a class="chip on" href="/community" aria-current="true">Latest</a>');
    expect(body).toContain('<a class="chip" href="/community?kind=SURNAME">Surnames</a>');
    expect(body).toContain('<a class="chip" href="/community?kind=PARISH">Parishes</a>');
    expect(body).toContain('<a class="chip" href="/community?kind=RECORD_TYPE">Documents</a>');
    expect(body).toContain('<details class="g-themes"><summary class="chip">Themes ');
    expect(body).toContain('<div class="g-themes-menu"><a href="/community?kind=THEME">All themes</a>');
    expect(body).toContain('<a href="/community?kind=THEME&amp;facet=synthetic-theme-one">Synthetic Theme One</a>');
    expect(body).toContain('<a href="/community?kind=THEME&amp;facet=synthetic-theme-two">Synthetic Theme Two</a>');
  });

  it("marks the selected chip active, preserves q across chips, and marks Themes active for kind=THEME", () => {
    const body = bodyOf(
      renderGuestCommunityPage({
        view: view({ q: "wood", kind: "THEME", facet: "synthetic-theme-one", themeFacets: THEME_FACETS }),
      }),
    );
    expect(body).toContain('<a class="chip" href="/community?q=wood">Latest</a>');
    expect(body).toContain('<a class="chip" href="/community?q=wood&amp;kind=SURNAME">Surnames</a>');
    expect(body).toContain('<details class="g-themes"><summary class="chip on">Themes ');
    expect(body).toContain('<a href="/community?q=wood&amp;kind=THEME&amp;facet=synthetic-theme-one">Synthetic Theme One</a>');
  });

  it("renders a plainly disabled Themes chip (no dead control, no invented themes) when no THEME facets exist", () => {
    const body = bodyOf(renderGuestCommunityPage({ view: view({ themeFacets: [] }) }));
    expect(body).toContain('<span class="chip chip--off" aria-disabled="true">Themes</span>');
    expect(body).not.toContain("g-themes");
    expect(body).not.toMatch(/Parish life|Settlement|Migration/);
  });
});

/* ------------------------------------------------------------------ */
/* Cards, slideshow, states                                            */
/* ------------------------------------------------------------------ */

describe("guest Discover render — cards (mockup card anatomy)", () => {
  const html = renderGuestCommunityPage({
    view: view({ items: [item({ featured: true }), item({ slug: "second-card", title: "Second synthetic card", facets: [], featured: false })], themeFacets: THEME_FACETS }),
  });
  const first = cardOf(html, 0);
  const second = cardOf(html, 1);

  it("renders the first card Featured spanning two columns, with the real cover image and tag", () => {
    expect(first).toContain('<article class="card feat rv" data-article-slug="synthetic-guest-card" data-featured="true" tabindex="-1">');
    expect(first).toContain(`<img src="/media/${COVER_ID}" alt="" decoding="async">`);
    expect(first).toContain('<div class="scrim"></div>');
    expect(first).toContain('<span class="tag">Synthetic Wills · Featured</span>');
    expect(first).toContain('<h3><a href="/community/synthetic-guest-card" data-discover-card-link>Synthetic guest card</a></h3>');
    expect(first).toContain("<p>A synthetic excerpt for the guest feed.</p>");
    expect(first).toContain('<div class="meta"><span class="av" aria-hidden="true">SO</span><b>Synthetic Owner</b><span>· 6 min read</span><time datetime="2026-12-26T09:30:00.000Z">26 Dec 2026</time></div>');
  });

  it("keeps the author non-clickable and the title link real", () => {
    const meta = first.slice(first.indexOf('<div class="meta">'));
    expect(meta).not.toContain("<a");
    expect(first).toContain('<a href="/community/synthetic-guest-card" data-discover-card-link>');
  });

  it("renders later cards without the Featured class; a facetless non-featured card has no tag", () => {
    expect(second).toContain('<article class="card rv" data-article-slug="second-card" data-featured="false" tabindex="-1">');
    expect(second).toContain("Second synthetic card");
    expect(second).not.toContain('class="tag"');
    // A featured card with no facet label keeps only the Featured marker.
    const noFacets = cardOf(renderGuestCommunityPage({ view: view({ items: [item({ facets: [], featured: true })] }) }), 0);
    expect(noFacets).toContain('<span class="tag">Featured</span>');
  });

  it("never renders sample labels, counts, hearts, comments or bookmarks (D9)", () => {
    for (const markup of [html, first, second]) {
      expect(markup).not.toContain(">sample<");
      expect(markup).not.toMatch(/[♡◯▱]/);
      expect(markup).not.toMatch(/\bhearts?\b|\bcomments?\b|\bbookmarks?\b|\bappreciat/i);
      expect(markup).not.toMatch(/\d+\s+(?:researchers|members|results|likes)\b/i);
    }
    expect(html).not.toContain("Most appreciated");
  });

  it("runs a crossfade slideshow with dot indicators when the article has 2+ real images", () => {
    const slides = renderGuestCommunityPage({
      view: view({ items: [item({ mediaIds: [COVER_ID, SECOND_ID], featured: true }), item({ mediaIds: [SECOND_ID] })] }),
    });
    const slideCard = cardOf(slides, 0);
    expect(slideCard).toContain('<article class="card feat slide rv" data-article-slug="synthetic-guest-card" data-featured="true" tabindex="-1">');
    expect(slideCard).toContain(`<img class="on" src="/media/${COVER_ID}" alt="" decoding="async"><img src="/media/${SECOND_ID}" alt="" loading="eager" decoding="async">`);
    expect(slideCard).toContain('<span class="dots" aria-hidden="true"><i class="on"></i><i></i></span>');
    // Single-image card: no slide class, no dots, no "on" class.
    const single = cardOf(slides, 1);
    expect(single).toContain('<article class="card rv" data-article-slug="synthetic-guest-card" data-featured="false" tabindex="-1">');
    expect(single).toContain(`<img src="/media/${SECOND_ID}" alt="" decoding="async">`);
    expect(single).not.toContain('class="dots"');
  });

  it("falls back to the cover id, then to no image (dark card) — never a stock or data-URL image", () => {
    const noGallery = cardOf(
      renderGuestCommunityPage({ view: view({ items: [item({ mediaIds: undefined })] }) }),
      0,
    );
    expect(noGallery).toContain(`<img src="/media/${COVER_ID}" alt="" decoding="async">`);

    for (const cover of [null, "not-a-uuid"]) {
      const bare = cardOf(
        renderGuestCommunityPage({ view: view({ items: [item({ coverMediaId: cover, mediaIds: [] })] }) }),
        0,
      );
      expect(bare, String(cover)).not.toContain("<img");
      expect(bare, String(cover)).not.toMatch(/data:image\//);
      expect(bare, String(cover)).not.toMatch(/https?:\/\//);
      expect(bare, String(cover)).toContain('<div class="scrim"></div>');
    }
  });

  it("shows a reading time only when the API provides one (never estimated on the page)", () => {
    const without = cardOf(renderGuestCommunityPage({ view: view({ items: [item({ readingMinutes: undefined })] }) }), 0);
    expect(without).not.toContain("min read");
    expect(without).toContain('<b>Synthetic Owner</b>');
    const zero = cardOf(renderGuestCommunityPage({ view: view({ items: [item({ readingMinutes: 0 })] }) }), 0);
    expect(zero).not.toContain("min read");
  });

  it("escapes hostile titles, excerpts, authors and facet labels", () => {
    const nasty = '<script>alert("x")</script> & \'quotes\'';
    const escaped = renderGuestCommunityPage({
      view: view({
        items: [
          item({
            title: nasty,
            excerpt: nasty,
            author: { displayName: nasty, initials: "<>" },
            facets: [{ kind: "THEME", slug: "synthetic-theme", label: nasty }],
            featured: true,
          }),
        ],
      }),
    });
    expect(escaped).not.toContain("<script>alert");
    expect(escaped).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(escaped).toContain('<span class="av" aria-hidden="true">&lt;&gt;</span>');
    expect(escaped).toContain("<span class=\"tag\">&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &apos;quotes&apos; · Featured</span>");
    // The only two <script> blocks on the page are the guest script (head)
    // and the menubar script (body) — none from hostile content.
    expect(escaped.match(/<script>/g) ?? []).toHaveLength(2);
  });

  it("helpers: guestCardImages / guestCardTag / guestReadingMinutes", () => {
    const cover = COVER_ID;
    const second = SECOND_ID;
    expect(guestCardImages(item({ mediaIds: [cover, second] }))).toEqual([cover, second]);
    expect(guestCardImages(item({ mediaIds: [cover, "not-a-uuid", cover, second] }))).toEqual([cover, second]);
    expect(guestCardImages(item({ mediaIds: [cover, second, THIRD_ID, COVER_ID, "55555555-5555-4555-8555-555555555555"] }))).toHaveLength(4);
    expect(guestCardImages(item({ mediaIds: undefined, coverMediaId: cover }))).toEqual([cover]);
    expect(guestCardImages(item({ mediaIds: [], coverMediaId: null }))).toEqual([]);
    expect(guestCardTag(item(), true)).toBe("Synthetic Wills · Featured");
    expect(guestCardTag(item(), false)).toBe("Synthetic Wills");
    expect(guestCardTag(item({ facets: [] }), true)).toBe("Featured");
    expect(guestCardTag(item({ facets: [] }), false)).toBe("");
    expect(guestReadingMinutes(item({ readingMinutes: 12 }))).toBe(12);
    expect(guestReadingMinutes(item({ readingMinutes: 1 }))).toBe(1);
    expect(guestReadingMinutes(item({ readingMinutes: undefined }))).toBeNull();
    expect(guestReadingMinutes(item({ readingMinutes: 0.5 }))).toBeNull();
    expect(guestReadingMinutes(item({ readingMinutes: Number.NaN }))).toBeNull();
  });
});

describe("guest Discover render — honest empty, error and load-more states", () => {
  it("shows a designed site-level empty state when no public research exists (no sample cards)", () => {
    const body = bodyOf(renderGuestCommunityPage({ view: view() }));
    expect(body).toContain('<div class="g-empty"><h3>Public research is just getting started.</h3>');
    expect(body).toContain("No research notes have been published publicly yet. When Essex researchers share their work, it will appear here.");
    expect(body).toContain('<a class="btn" href="/wall/signup">Create account</a>');
    expect(body).not.toContain('<article class="card');
    expect(body).not.toContain("g-error");
    expect(body).toContain('<div class="grid" data-discover-items></div>');
    // The hero, CTA and footer still render — the page stays complete.
    expect(body).toContain("Latest public research");
    expect(body).toContain("Your research belongs here too.");
  });

  it("shows the filtered empty state when q or a chip is active and nothing matches", () => {
    for (const v of [view({ q: "wood" }), view({ kind: "SURNAME" })]) {
      const body = bodyOf(renderGuestCommunityPage({ view: v }));
      expect(body).toContain('<div class="g-empty"><h3>No published research matches these filters.</h3>');
      expect(body).toContain("Try a different word or choose Latest to see all published research.");
      expect(body).toContain('<a class="btn btn--dark" href="/community">Show Latest</a>');
      expect(body).not.toContain("Public research is just getting started.");
    }
  });

  it("renders the cursor, input and unavailable error states with role=alert and Show Latest", () => {
    const cases: ReadonlyArray<[DiscoverView["error"], string, string]> = [
      [{ kind: "cursor" }, "This page link has expired.", "Start again from Latest to see current research."],
      [{ kind: "input" }, "That search could not be run.", "Check the filters and try again."],
      [
        { kind: "unavailable" },
        "Search is temporarily unavailable.",
        "Published research could not be loaded just now. Please try again.",
      ],
    ];
    for (const [error, title, bodyText] of cases) {
      const body = bodyOf(renderGuestCommunityPage({ view: view({ error }) }));
      expect(body, title).toContain('<div class="g-error" role="alert">');
      expect(body, title).toContain(`<h3>${title}</h3>`);
      expect(body, title).toContain(`<p>${bodyText}</p>`);
      expect(body, title).toContain('<a class="btn btn--dark" href="/community">Show Latest</a>');
      expect(body, title).not.toContain('<article class="card');
      expect(body, title).not.toContain("g-empty");
      expect(body, title).not.toContain("g-more");
    }
  });

  it("renders Load more with the cursor and keeps q/kind/facet", () => {
    const body = bodyOf(
      renderGuestCommunityPage({
        view: view({ q: "wood", kind: "SURNAME", facet: "synthetic-surname", items: [item()], nextCursor: "abc+def/==" }),
      }),
    );
    expect(body).toContain('<p class="g-more"><a class="btn btn--dark" data-discover-more href="/community?q=wood&amp;kind=SURNAME&amp;facet=synthetic-surname&amp;cursor=abc%2Bdef%2F%3D%3D">Load more research</a></p>');
    expect(bodyOf(renderGuestCommunityPage({ view: view({ items: [item()], nextCursor: null }) }))).not.toContain("g-more");
  });
});

/* ------------------------------------------------------------------ */
/* CSS contract (mockup fidelity + burgundy rule)                     */
/* ------------------------------------------------------------------ */

describe("GUEST_CSS — mockup fidelity and colour rules", () => {
  it("uses burgundy #8b071c ONLY on the Create account button style", () => {
    const burgundy = [...GUEST_CSS.matchAll(/#8b071c/gi)];
    expect(burgundy).toHaveLength(1);
    const ruleStart = GUEST_CSS.lastIndexOf("\n", burgundy[0].index ?? 0) + 1;
    const ruleEnd = GUEST_CSS.indexOf("}", burgundy[0].index ?? 0);
    expect(GUEST_CSS.slice(ruleStart, ruleEnd + 1)).toBe(
      ".btn{display:inline-block;background:#8b071c;color:#fff;border-radius:980px;padding:8px 17px;font-weight:600;font-size:14.5px;cursor:pointer}",
    );
    // Search button and active chip stay neutral black in the page sheet…
    expect(GUEST_CSS).toContain(".search button{border:0;background:#1d1d1f;color:#fff;");
    expect(GUEST_CSS).toContain(".chip.on{background:#1d1d1f;color:#fff;font-weight:600}");
    expect(GUEST_CSS).toContain(".btn--dark{background:#1d1d1f;color:#fff}");
    // …and the active Community link in the canonical shared menubar is
    // neutral too: the canonical nav .current rule only sets font-weight
    // (colour comes from the bar's neutral `color: inherit` base — the
    // menubar accent red never marks the current item, and GUEST_CSS itself
    // styles no nav at all any more).
    const currentRule =
      MENUBAR_CSS.split("}")
        .map((rule) => rule + "}")
        .find((rule) => rule.includes(".site-header .barInner nav .current")) ?? "";
    expect(currentRule.trim()).toBe(
      ".site-header .barInner nav .current {\n  font-weight: 600;\n}",
    );
    expect(MENUBAR_CSS).toMatch(
      /\.site-header \.barInner nav a,\s*\.site-header \.barInner nav button \{[\s\S]*?color: inherit;/,
    );
    expect(GUEST_CSS).not.toMatch(/\.mb-nav|\.site-header|nav a\.on/);
    // No red eyebrows: the only red-ish hex literal in the whole stylesheet is that one burgundy.
    const reds = [...GUEST_CSS.matchAll(/#(?:c00|d00|b00|a00|9b0|8b0)[0-9a-f]{0,3}\b/gi)].map((match) =>
      match[0].toLowerCase(),
    );
    expect(reds).toEqual(["#8b071c"]);
  });

  // brief gridlist 2026-12-28 (Michael 01:02): the restored grid/list
  // toggle is BLACK in every state — no burgundy/wine on the control or its
  // icons (which follow currentColor).
  it("styles the restored grid/list toggle black: active black/white, inactive white/grey, hover grey, black focus ring", () => {
    const rules = GUEST_CSS.split("}")
      .filter((rule) => rule.includes("discover-viewbtn") || rule.includes("discover-viewtoggle"))
      .map((rule) => rule + "}");
    expect(rules.length).toBeGreaterThanOrEqual(4); // container + base + hover + focus + active
    for (const rule of rules) {
      expect(rule).not.toMatch(/#8b071c/i);
      expect(rule).not.toMatch(/#(?:c00|d00|b00|a00|9b0|8b0)[0-9a-f]{0,3}\b/i);
      expect(rule).not.toMatch(/--colors-accent|burgundy|wine/i);
    }
    const control = rules.join("");
    expect(control).toContain(".discover-viewbtn{"); // 48×48 touch target pill
    expect(control).toContain("min-width:48px;min-height:48px");
    expect(control).toContain("background:#fff;color:#3f3f44"); // inactive: white pill, dark-grey glyph
    expect(control).toContain("background:#e7e7ea;color:#1d1d1f"); // hover: light grey
    expect(control).toContain("outline:2px solid #1d1d1f;outline-offset:2px"); // focus ring, black
    expect(control).toContain('aria-pressed="true"]{background:#000;color:#fff'); // active: black, white glyph
    // Icons are stroke=currentColor — the control owns every colour.
    expect(GUEST_CSS).not.toMatch(/discover-viewbtn[^}]*\bsvg\b/i);
  });

  it("defines LIST mode as pure CSS on the results container (single column of horizontal row cards)", () => {
    expect(GUEST_CSS).toContain(".g-view-list .grid{grid-template-columns:1fr}");
    expect(GUEST_CSS).toContain(
      ".g-view-list .card,.g-view-list .card.feat{grid-column:auto;aspect-ratio:auto;min-height:200px;display:grid;grid-template-columns:220px minmax(0,1fr);background:#fff;border-radius:20px;",
    );
    // The media layer (slideshow images + scrim + dots) fills the card in
    // grid mode and becomes the relative left column in list mode.
    expect(GUEST_CSS).toContain(".card .media{position:absolute;inset:0}");
    expect(GUEST_CSS).toContain(".g-view-list .media{position:relative;align-self:stretch;min-height:0;background:#1d1d1f}");
    expect(GUEST_CSS).toContain(".g-view-list .card .bd{position:static;background:none;color:#1d1d1f;");
    // Dark-card text flips to dark-on-white in list mode.
    expect(GUEST_CSS).toContain(".g-view-list .card h3 a{color:#1d1d1f}");
    expect(GUEST_CSS).toContain(".g-view-list .card p{color:#5f5f64;");
    expect(GUEST_CSS).toContain(".g-view-list .meta b{color:#1d1d1f}");
    // Shared/facet chip stays legible: solid black in list mode.
    expect(GUEST_CSS).toContain(".g-view-list .tag{background:#1d1d1f;color:#fff;");
    // Phones stack the row card: 16:10 image band above the text, and the
    // section head wraps so the toggle never overflows a 390px viewport.
    expect(GUEST_CSS).toContain("@media(max-width:767px){");
    expect(GUEST_CSS).toContain(".g-view-list .media{aspect-ratio:16/10}");
    expect(GUEST_CSS).toContain("@media(max-width:760px){.sec-head{flex-wrap:wrap;gap:10px}.sec-tools{width:100%;justify-content:space-between}}");
  });

  it("keeps the mockup's search bar, focus ring and card anatomy numbers", () => {
    expect(GUEST_CSS).toContain("border:1.5px solid #c9c9cf;border-radius:980px");
    expect(GUEST_CSS).toContain(".search:focus-within{border-color:#86868b;box-shadow:0 0 0 4px rgba(29,29,31,.06)}");
    expect(GUEST_CSS).toContain("border-radius:28px;overflow:hidden;aspect-ratio:4/3.55;background:#1d1d1f");
    expect(GUEST_CSS).toContain(".card.feat{grid-column:span 2;aspect-ratio:auto;min-height:340px}");
    expect(GUEST_CSS).toContain(".card:hover{transform:translateY(-6px);box-shadow:0 24px 48px rgba(0,0,0,.22)}");
    expect(GUEST_CSS).toContain(".card:hover img{transform:scale(1.06)}");
    expect(GUEST_CSS).toContain("rgba(10,6,7,.97))}"); // deeper scrim: white titles over bright photos
    expect(GUEST_CSS).toContain(".card .bd{position:absolute;left:0;right:0;bottom:0;padding:26px 22px 22px;background:linear-gradient(180deg,transparent,rgba(10,6,7,.66) 24%,rgba(10,6,7,.88));color:#fff;display:flex;flex-direction:column;gap:8px}");
    expect(GUEST_CSS).toContain('.card h3{font-family:Georgia,"Times New Roman",serif;font-size:23px;');
    expect(GUEST_CSS).toContain(".band{background:#f5f5f7;margin-top:26px;padding:36px 0 52px}");
    expect(GUEST_CSS).toContain("h1{font-size:42px;line-height:1.07;font-weight:700;letter-spacing:-.022em}");
    expect(GUEST_CSS).toContain(".cta h2{font-size:34px;line-height:1.12;letter-spacing:-.02em;text-wrap:balance}");
    expect(GUEST_CSS).toContain('url("/hero-thorndon.webp") center 32%/cover');
    expect(GUEST_CSS).toContain(".parishes{margin-top:18px;font-family:Georgia,serif;font-style:italic;font-size:14.5px;color:#a1a1a6;letter-spacing:.02em}");
  });

  it("hides reveal content ONLY under .js and honours prefers-reduced-motion", () => {
    expect(GUEST_CSS).toContain(".js .rv{opacity:0;transform:translateY(28px);");
    expect(GUEST_CSS).toContain(".js .rv.in{opacity:1;transform:none}");
    expect(GUEST_CSS).not.toMatch(/(^|[}\n])\.rv\{opacity:0/);
    expect(GUEST_CSS).toContain("@media(prefers-reduced-motion:reduce){.js .rv{opacity:1;transform:none;transition:none}");
    expect(GUEST_CSS).toContain("@media(prefers-reduced-motion:reduce){.card,.card img{transition:none}.card:hover{transform:none}.card:hover img{transform:none}}");
    // Above-fold hero content rises on load (rise keyframes with delays).
    expect(GUEST_CSS).toContain("@keyframes rise{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}");
    expect(GUEST_CSS).toContain(".hero .sub{animation-delay:.08s}.hero .search{animation-delay:.16s}.hero .chips{animation-delay:.24s}.hero .parishes{animation-delay:.32s}");
  });

  it("QA round 2: mobile dots smaller/dimmer top-right; featured title clamps to 3 lines, excerpt 2", () => {
    expect(GUEST_CSS).toContain(".dots{top:12px;right:12px;gap:5px}");
    expect(GUEST_CSS).toContain(".dots i{width:6px;height:6px;background:rgba(255,255,255,.42);");
    expect(GUEST_CSS).toContain(".dots i.on{background:rgba(255,255,255,.82);transform:scale(1.15);");
    expect(GUEST_CSS).toContain(
      ".card.feat h3{font-size:21px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}",
    );
    expect(GUEST_CSS).toContain(".card.feat p{-webkit-line-clamp:2}");
  });

  it("keeps the mobile rules: burger + menu, horizontal chips with right-edge fade, no overflow", () => {
    expect(GUEST_CSS).toContain("@media(max-width:760px){");
    // The canonical shared menubar sheet owns the responsive bar/nav/burger
    // flip at the approved breakpoints: wordmark text drops at 980px, the
    // nav hides and the burger shows at 760px — the page sheet styles no bar.
    expect(MENUBAR_CSS).toContain(
      "@media (max-width: 980px) {\n  .site-header .brand span {\n    display: none;\n  }\n}",
    );
    expect(MENUBAR_CSS).toContain(
      "@media (max-width: 760px) {\n  .site-header .barInner nav {\n    display: none;\n  }",
    );
    expect(MENUBAR_CSS).toContain(".site-header .burger {\n    display: flex;\n  }");
    expect(GUEST_CSS).not.toMatch(/\.g-nav|nav,\.actions|details\.burger|\.burger\{/);
    // Very narrow phones keep the longest typing hint inside the input.
    expect(GUEST_CSS).toContain("@media(max-width:400px){.search input{font-size:15px}}");
    expect(GUEST_CSS).toContain(".chips{justify-content:flex-start;flex-wrap:nowrap;overflow-x:auto;padding:2px 28px 6px 2px;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 88%,transparent);mask-image:linear-gradient(90deg,#000 88%,transparent)}");
    expect(GUEST_CSS).toContain(".sort{white-space:nowrap;flex:none;font-size:13.5px}");
    expect(GUEST_CSS).toContain("body{overflow-x:hidden;");
    expect(GUEST_CSS).toContain(".search input{flex:1;border:0;background:none;font:inherit;font-size:16.5px;outline:none;min-width:0;color:#1d1d1f}");
    expect(GUEST_CSS).toContain(".cta{padding:64px 24px;text-align:center;overflow-wrap:break-word}");
    expect(GUEST_CSS).toContain(".cta p{color:#6e6e73;margin:12px auto 24px;max-width:min(520px,100%);font-size:18px;padding:0 4px}");
  });

  it("draws no divider lines outside the search field border", () => {
    const tops = GUEST_CSS.match(/border-top:/g) ?? [];
    expect(tops).toHaveLength(0); // the old .mnav hr separator left with the burger panel
    expect(GUEST_CSS).not.toContain("border-bottom:");
    expect(GUEST_CSS).not.toContain("border-left:");
    expect(GUEST_CSS).not.toContain("border-right:");
    // The ONE horizontal line in the page sheet is the search bar's visible
    // light-grey border (required); everything else is a UA frame reset.
    const borders = [...GUEST_CSS.matchAll(/(?:^|[;{\s])border\s*:\s*([^;}]+)/g)].map((match) => match[1].trim());
    expect(borders.filter((value) => value !== "0")).toEqual(["1.5px solid #c9c9cf"]); // the only visible border
    expect(borders.filter((value) => value === "0").length).toBe(2); // search input + Search button resets
  });
});

/* ------------------------------------------------------------------ */
/* Route contract through worker.fetch                                */
/* ------------------------------------------------------------------ */

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

function makeEnv(handler: (call: RecordedCall) => Response | Promise<Response>): { env: Env; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetcher = {
    async fetch(input: RequestInfo | URL): Promise<Response> {
      const request = input as Request;
      const call: RecordedCall = { url: request.url, method: request.method, headers: new Headers(request.headers) };
      calls.push(call);
      return handler(call);
    },
  };
  return { env: { EDITORIAL_STUDIO: fetcher as unknown as Fetcher, INTERNAL_BINDING_SECRET: SECRET }, calls };
}

// Guest /community CSP: BOTH inline script hashes (MENUBAR first — the route's
// exact order), plus connect-src 'self' for the same-origin discovery fetch.
const GUEST_CSP = cspHeaderHashes([MENUBAR_SCRIPT_HASH, GUEST_SCRIPT_HASH], { connectSelf: true });

describe("GET /community as a guest", () => {
  it("serves the guest Discover page with real cards, the guest-only CSP and private headers", async () => {
    const { env, calls } = makeEnv((call) => {
      if (call.url.includes("/api/public/discover")) {
        return Response.json(
          { items: [item({ mediaIds: [COVER_ID, SECOND_ID], readingMinutes: 9, featured: true })], nextCursor: "next-cursor" },
          { status: 200 },
        );
      }
      if (call.url.includes("/api/public/facets")) {
        return Response.json({ data: { facets: THEME_FACETS } }, { status: 200 });
      }
      return new Response("nope", { status: 404 });
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/community`), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("pragma")).toBe("no-cache");
    expect(res.headers.get("vary")).toContain("Cookie");
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toBe(GUEST_CSP);
    expect(csp).toBe(
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-" +
        MENUBAR_SCRIPT_HASH +
        "' 'sha256-" +
        GUEST_SCRIPT_HASH +
        "'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; connect-src 'self'",
    );
    expect(csp).not.toContain(SHELL_SCRIPT_HASH);
    const scriptSrc = csp.split(";").map((part) => part.trim()).find((part) => part.startsWith("script-src")) ?? "";
    expect(scriptSrc).not.toContain("unsafe-inline");
    // No cookie: the owner session endpoint is never touched.
    expect(calls.some((call) => call.url.includes("/api/wall/me"))).toBe(false);
    const discover = calls.find((call) => call.url.includes("/api/public/discover"));
    expect(discover?.headers.get("x-internal-secret")).toBe(SECRET);
    expect(discover?.headers.get("cookie")).toBeNull();
    expect(new URL(discover?.url ?? "").searchParams.get("limit")).toBe("12");

    const html = await res.text();
    expect(html).toContain("<h1>Discover</h1>");
    expect(html).toContain('<article class="card feat slide rv" data-article-slug="synthetic-guest-card" data-featured="true" tabindex="-1">');
    expect(html).toContain(`<img class="on" src="/media/${COVER_ID}" alt="" decoding="async"><img src="/media/${SECOND_ID}" alt="" loading="eager" decoding="async">`);
    expect(html).toContain("· 9 min read");
    expect(html).toContain("Synthetic Theme One");
    expect(html).toContain('data-discover-more href="/community?cursor=next-cursor"');
    expect(bodyOf(html)).not.toContain('class="g-empty"');
    // Facet counts from the backend are never rendered (D9).
    expect(html).not.toMatch(/>3<\//);
  });

  it("forwards canonical q/facet/cursor and keeps the guest page for /community/ and HEAD", async () => {
    const { env, calls } = makeEnv((call) => {
      if (call.url.includes("/api/public/discover")) {
        return Response.json({ items: [item()], nextCursor: null }, { status: 200 });
      }
      if (call.url.includes("/api/public/facets")) {
        return Response.json({ data: { facets: [] } }, { status: 200 });
      }
      return new Response("nope", { status: 404 });
    });
    const res = await worker.fetch(
      new Request(`${ORIGIN}/community?q=wood&surname=wood&cursor=opaque-cursor&junk=1`),
      env,
    );
    expect(res.status).toBe(200);
    const url = new URL(calls.find((call) => call.url.includes("/api/public/discover"))?.url ?? "");
    expect(url.searchParams.get("q")).toBe("wood");
    expect(url.searchParams.getAll("facet")).toEqual(["SURNAME:wood"]);
    expect(url.searchParams.get("kind")).toBeNull();
    expect(url.searchParams.get("cursor")).toBe("opaque-cursor");
    expect(url.searchParams.get("sort")).toBe("newest");
    expect(url.searchParams.get("limit")).toBe("12");
    expect(url.searchParams.get("junk")).toBeNull();
    const html = await res.text();
    expect(html).toContain('data-discover-active-filter');
    expect(html).toContain('data-filter-key="surname"');
    expect(html).toContain('Surname: wood');
    expect(html).toContain('value="wood"');

    const trailing = await worker.fetch(new Request(`${ORIGIN}/community/`), env);
    expect(trailing.status).toBe(200);
    expect(await trailing.text()).toContain("<h1>Discover</h1>");
    const get = await worker.fetch(new Request(`${ORIGIN}/community`), env);
    const head = await worker.fetch(new Request(`${ORIGIN}/community`, { method: "HEAD" }), env);
    expect(head.status).toBe(200);
    expect(head.headers.get("content-type")).toContain("text/html");
    // Phase 1 HEAD semantics: the body is the same as GET.
    expect(await head.text()).toBe(await get.text());
  });

  it("answers 503 with the guest error state (no cards) when discovery fails", async () => {
    const { env } = makeEnv((call) => {
      if (call.url.includes("/api/public/discover")) return new Response("boom", { status: 500 });
      if (call.url.includes("/api/public/facets")) return Response.json({ data: { facets: [] } }, { status: 200 });
      return new Response("nope", { status: 404 });
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/community`), env);
    expect(res.status).toBe(503);
    expect(res.headers.get("content-security-policy")).toBe(GUEST_CSP);
    const html = await res.text();
    expect(html).toContain('<div class="g-error" role="alert" data-discover-error><h3>Search is temporarily unavailable.</h3>');
    expect(html).not.toContain('<article class="card');
  });

  it("answers 400 on an invalid cursor and 422 on invalid local params (zero discovery calls)", async () => {
    const cursorEnv = makeEnv((call) => {
      if (call.url.includes("/api/public/discover")) {
        return Response.json({ error: { code: "invalid_cursor", message: "Invalid cursor." } }, { status: 400 });
      }
      return Response.json({ data: { facets: [] } }, { status: 200 });
    });
    const cursor = await worker.fetch(new Request(`${ORIGIN}/community?cursor=stale`), cursorEnv.env);
    expect(cursor.status).toBe(400);
    const cursorHtml = await cursor.text();
    expect(cursorHtml).toContain('<div class="g-error" role="alert" data-discover-error><h3>This page link has expired.</h3>');
    expect(cursorHtml).toContain("Start again from Latest to see current research.");
    expect(cursorHtml).not.toContain('<article class="card');

    for (const query of [`?q=${"a".repeat(101)}`, "?kind=BANANA", "?facet=wood", "?kind=SURNAME&facet=NOT_A_SLUG", "?q=wood%E2%80%AEevil"]) {
      const { env, calls } = makeEnv(() => Response.json({ items: [item()], nextCursor: null }, { status: 200 }));
      const res = await worker.fetch(new Request(`${ORIGIN}/community${query}`), env);
      expect(res.status, query).toBe(422);
      expect(res.headers.get("content-security-policy"), query).toBe(GUEST_CSP);
      const html = await res.text();
      expect(html, query).toContain('<div class="g-error" role="alert" data-discover-error><h3>That search could not be run.</h3>');
      expect(html, query).toContain("Check the filters and try again.");
      expect(html, query).not.toContain('<article class="card');
      expect(calls, query).toHaveLength(0);
    }
  });

  it("wraps the SAME guest Discover page in the dashboard shell for a valid session (discover-sync)", async () => {
    const { env, calls } = makeEnv((call) => {
      if (call.url.includes("/api/wall/session")) {
        return Response.json(
          { role: "OWNER", displayName: "Owner Example", authorId: "11111111-1111-4111-8111-111111111111", username: "ownerexample", hasAvatar: false, avatarTheme: "wine" },
          { status: 200 },
        );
      }
      // Signed-in reads the SESSION-scoped feed (public + shared-with-me).
      if (call.url.includes("/api/discover")) return Response.json({ items: [], nextCursor: null }, { status: 200 });
      if (call.url.includes("/api/public/facets")) return Response.json({ data: { facets: [] } }, { status: 200 });
      return new Response("nope", { status: 404 });
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/community`, { headers: { cookie: "essexfr.session_token=s" } }), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    // SAME hero + empty state as the guest document…
    expect(html).toContain("<h1>Discover</h1>");
    expect(html).toContain('<div class="g-empty" data-discover-empty>');
    expect(html).toContain('role="search" data-discover-form');
    // …plus the dashboard shell, minus the guest auth CTAs: the shared
    // menubar renders its logged-in (avatar) state instead.
    expect(html).toContain('<aside class="dash-side"');
    // dashboard chrome: the canonical header carries the site-header--dash hook
    expect(html).toContain(
      '<header id="top" class="site-header site-header--dash" data-menubar',
    );
    expect(html).toContain('class="avatarBtn"');
    expect(html).not.toContain('href="/wall/login"');
    expect(html).not.toContain('href="/wall/signup"');
    expect(html).not.toContain(">Create account<");
    expect(html).not.toContain(">Sign in<");
    expect(html).not.toContain("Find research that helps yours.");
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain(DASHBOARD_SCRIPT_HASH);
    expect(csp).toContain(MENUBAR_SCRIPT_HASH); // the shared menubar script
    expect(csp).toContain(GUEST_SCRIPT_HASH); // the ONE shared Discover script
    // The feed came from the member endpoint, never the cookie-free public one.
    expect(calls.some((call) => call.url.includes("/api/discover"))).toBe(true);
    expect(calls.some((call) => call.url.includes("/api/public/discover"))).toBe(false);
  });
});

describe("guest Discover social share meta (brief §6)", () => {
  it("emits its own OG/Twitter card with the real hero image dimensions", () => {
    const html = renderGuestCommunityPage({ origin: "https://preview.example" });
    expect(html).toContain('property="og:type" content="website"');
    expect(html).toContain('property="og:title" content="Discover — Essex Family Research"');
    expect(html).toContain('property="og:url" content="https://preview.example/community"');
    expect(html).toContain('property="og:image" content="https://preview.example/hero-thorndon.webp"');
    expect(html).toContain('property="og:image:width" content="960"');
    expect(html).toContain('property="og:image:height" content="720"');
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    expect(html).toContain('name="twitter:image" content="https://preview.example/hero-thorndon.webp"');
    // Preview guardrail stays: noindex + description + canonical.
    expect(html).toContain('name="robots" content="noindex, nofollow"');
    expect(html).toContain('rel="canonical" href="https://preview.example/community"');
    expect(html).toContain('name="description" content=');
  });

  it("falls back to the canonical origin when no request origin is given", () => {
    const html = renderGuestCommunityPage();
    expect(html).toContain('property="og:url" content="https://www.essexfamilyresearch.org/community"');
    expect(html).toContain('property="og:image" content="https://www.essexfamilyresearch.org/hero-thorndon.webp"');
  });

  it("emits the canonical criteria URL for rel=canonical and og:url without any cursor", () => {
    const html = renderGuestCommunityPage({
      origin: "https://preview.example",
      view: view({
        q: "wood",
        facets: { SURNAME: "wood", PARISH: "thorndon" },
        kinds: {},
        sort: "oldest",
        cursor: "p12",
      }),
    });
    const expected =
      "https://preview.example/community?q=wood&amp;surname=wood&amp;parish=thorndon&amp;sort=oldest";
    expect(html).toContain(`rel="canonical" href="${expected}"`);
    expect(html).toContain(`property="og:url" content="${expected}"`);
    expect(html).not.toContain("cursor=p12");
  });
});

/* ------------------------------------------------------------------ */
/* Themes picker overlay (task 1.4)                                    */
/* ------------------------------------------------------------------ */

describe("Themes picker overlay — panels outside .chips, mobile bottom sheet", () => {
  const html = renderGuestCommunityPage({ view: view({ themeFacets: THEME_FACETS }) });
  const chipsStart = html.indexOf('<nav class="chips" aria-label="Filter by facet">');
  const chipsEnd = html.indexOf("</nav>", chipsStart);
  const chips = html.slice(chipsStart, chipsEnd);

  it("keeps the Themes trigger inside .chips but renders overlay panels OUTSIDE the scroller", () => {
    expect(chipsStart).toBeGreaterThan(0);
    expect(chipsEnd).toBeGreaterThan(chipsStart);
    // Trigger is a real link (All themes with JS off) upgraded by the controller.
    expect(chips).toContain('data-discover-picker="themes"');
    expect(chips).toContain('aria-controls="discover-panel-themes"');
    expect(chips).toContain('aria-expanded="false"');
    expect(chips).toContain('href="/community?kind=THEME"');
    // The old in-place <details> dropdown and its menu are gone from .chips.
    expect(chips).not.toContain("<details");
    expect(chips).not.toContain("g-themes-menu");
    expect(chips).not.toContain("data-discover-panel");
    // Overlay container + panel render after the .chips scroller.
    const overlaysAt = html.indexOf('<div class="g-overlays" id="discover-overlays" data-discover-overlays>');
    expect(overlaysAt).toBeGreaterThan(chipsEnd);
    const panelStart = html.indexOf('id="discover-panel-themes"');
    expect(panelStart).toBeGreaterThan(overlaysAt);
    const panelEnd = html.indexOf("</div>", panelStart);
    const panel = html.slice(panelStart, panelEnd);
    expect(panel).toContain('data-discover-panel="themes"');
    expect(panel).toContain('popover="auto"');
    expect(panel).toContain('<a data-discover-option href="/community?kind=THEME">All themes</a>');
    expect(panel).toContain(
      '<a data-discover-option href="/community?kind=THEME&amp;facet=synthetic-theme-one">Synthetic Theme One</a>',
    );
    expect(panel).toContain(
      '<a data-discover-option href="/community?kind=THEME&amp;facet=synthetic-theme-two">Synthetic Theme Two</a>',
    );
  });

  it("keeps a no-JS <details> fallback with every Themes link outside the scroller", () => {
    const fallbackAt = html.indexOf('<div class="g-themes-fallback">');
    expect(fallbackAt).toBeGreaterThan(chipsEnd);
    const fallback = html.slice(fallbackAt, html.indexOf("</details>", fallbackAt));
    expect(fallback).toContain('<details class="g-themes"><summary class="chip">Themes ');
    expect(fallback).toContain('<a href="/community?kind=THEME">All themes</a>');
    expect(fallback).toContain('href="/community?kind=THEME&amp;facet=synthetic-theme-one"');
    // Preserves q in overlay/fallback links too.
    const withQ = renderGuestCommunityPage({ view: view({ q: "wood", themeFacets: THEME_FACETS }) });
    expect(withQ).toContain('<a data-discover-option href="/community?q=wood&amp;kind=THEME">All themes</a>');
    expect(withQ).toContain('<a href="/community?q=wood&amp;kind=THEME&amp;facet=synthetic-theme-one">Synthetic Theme One</a>');
    expect(withQ).not.toContain('href="#"');
  });

  it("ships the overlay controller hooks and the mobile bottom-sheet CSS", () => {
    // Native Popover API + JS-positioned fixed fallback + test hook.
    expect(GUEST_SCRIPT).toContain("window.__discoverForceOverlayFallback");
    expect(GUEST_SCRIPT).toContain("showPopover");
    expect(GUEST_SCRIPT).toContain("hidePopover");
    expect(GUEST_SCRIPT).toContain('panel.setAttribute("popover", "auto")');
    expect(GUEST_SCRIPT).toContain("getBoundingClientRect");
    expect(GUEST_SCRIPT).toContain('matchMedia("(max-width: 760px)")');
    expect(GUEST_SCRIPT).toContain("aria-expanded");
    expect(GUEST_SCRIPT).toContain("aria-controls");
    expect(GUEST_SCRIPT).toContain("Escape");
    expect(GUEST_SCRIPT).toContain("ArrowDown");
    expect(GUEST_SCRIPT).toContain("ArrowUp");
    expect(GUEST_SCRIPT).toContain('"Home"');
    expect(GUEST_SCRIPT).toContain('"End"');
    // Overlay container is display:contents (panels are fixed/top-layer), the
    // panel rule is fixed and the <=760px rule is the bottom sheet.
    expect(GUEST_CSS).toContain(".g-overlays{display:contents}");
    expect(GUEST_CSS).toContain(".g-overlay-panel{display:none;position:fixed;");
    expect(GUEST_CSS).toContain(
      ".g-overlay-panel{position:fixed;inset:auto 12px 12px 12px;width:auto;min-width:0;max-width:none;max-height:70dvh;overflow:auto;border-radius:var(--disc-radius-panel)}",
    );
    expect(GUEST_CSS).toContain(".js .g-themes-fallback{display:none}");
  });

  it("renders no Themes overlay/panel and no g-themes markup when there are no THEME facets", () => {
    const empty = bodyOf(renderGuestCommunityPage({ view: view({ themeFacets: [] }) }));
    expect(empty).toContain('<span class="chip chip--off" aria-disabled="true">Themes</span>');
    expect(empty).not.toContain("data-discover-picker");
    expect(empty).not.toContain("data-discover-panel");
    expect(empty).not.toContain("g-themes");
  });
});

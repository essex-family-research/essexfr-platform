// Server card rendering — tasks 4.1–4.6 (design D6/D7, specs DX-10..DX-14):
// stretched-link card, truthful `featured`, real metadata in canonical facet
// order, en-GB <time>, slideshow pause/play control, grid/list density and
// transform-only reveal styles.

import { describe, expect, it } from "vitest";
import {
  GUEST_FACET_KIND_LABELS,
  guestCard,
  guestCardFacets,
  guestCardFeatured,
  guestCardImages,
  guestCardTag,
  guestPublishedDate,
  guestReadingMinutes,
} from "./cards";
import { GUEST_CSS } from "./guest-css";
import type { DiscoverItem } from "../discovery/api";

const COVER_ID = "22222222-2222-4222-8222-222222222222";
const SECOND_ID = "33333333-3333-4333-8333-333333333333";
const THIRD_ID = "44444444-4444-4444-8444-444444444444";

function item(overrides: Partial<DiscoverItem> = {}): DiscoverItem {
  return {
    articleId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    slug: "synthetic-card",
    title: "Synthetic card title",
    excerpt: "A synthetic excerpt for the card.",
    coverMediaId: COVER_ID,
    mediaIds: [COVER_ID],
    readingMinutes: 6,
    author: { displayName: "Synthetic Owner", initials: "SO" },
    facets: [{ kind: "RECORD_TYPE", slug: "synthetic-wills", label: "Synthetic Wills" }],
    publishedAt: "2026-12-30T09:00:00.000Z",
    updatedAt: "2026-12-30T09:00:00.000Z",
    ...overrides,
  };
}

function facetsOfAllKinds(): DiscoverItem["facets"] {
  // Deliberately scrambled: canonical order is SURNAME, PARISH, RECORD_TYPE,
  // PERIOD, THEME.
  return [
    { kind: "THEME", slug: "land-tax", label: "Land tax" },
    { kind: "PERIOD", slug: "1700s", label: "1700s" },
    { kind: "RECORD_TYPE", slug: "wills", label: "Wills" },
    { kind: "PARISH", slug: "thorndon", label: "Thorndon" },
    { kind: "SURNAME", slug: "wood", label: "Wood" },
  ];
}

function anchorInner(card: string): string {
  const start = card.indexOf("<a ");
  expect(start).toBeGreaterThanOrEqual(0);
  const close = card.indexOf("</a>", start);
  expect(close).toBeGreaterThan(start);
  return card.slice(start, close);
}

/* ------------------------------------------------------------------ */
/* 4.2 Truthful featured flag                                          */
/* ------------------------------------------------------------------ */

describe("card featured flag — item.featured === true only (DX-10)", () => {
  it("never promotes index 0: a missing featured field is false", () => {
    const card = guestCard(item(), 0);
    expect(card).toContain('data-featured="false"');
    expect(card).toMatch(/<article class="card rv"/);
    expect(card).not.toMatch(/class="[^"]*\bfeat\b/);
    expect(card).not.toContain("Featured");
  });

  it("treats featured:false as false and featured:true as true at any index", () => {
    const explicitFalse = guestCard(item({ featured: false }), 0);
    expect(explicitFalse).toContain('data-featured="false"');
    expect(explicitFalse).not.toContain("Featured");

    const explicitTrue = guestCard(item({ featured: true }), 5);
    expect(explicitTrue).toContain('data-featured="true"');
    expect(explicitTrue).toMatch(/<article class="card feat rv"/);
    expect(explicitTrue).toContain('<span class="tag">Synthetic Wills · Featured</span>');

    const noFacets = guestCard(item({ featured: true, facets: [] }), 0);
    expect(noFacets).toContain('<span class="tag">Featured</span>');
  });

  it("only a literal true counts (non-boolean values stay false)", () => {
    const truthyString = guestCard(item({ featured: "true" as unknown as boolean }), 0);
    expect(truthyString).toContain('data-featured="false"');
    expect(truthyString).not.toContain("Featured");
    expect(guestCardFeatured(item({ featured: true }))).toBe(true);
    expect(guestCardFeatured(item())).toBe(false);
    expect(guestCardFeatured(item({ featured: false }))).toBe(false);
  });

  it("uniform grid when no item is featured; span 2 only for .card.feat", () => {
    const cards = [item(), item({ slug: "second" }), item({ slug: "third" })].map((it, i) =>
      guestCard(it, i),
    );
    for (const card of cards) {
      expect(card).not.toMatch(/class="[^"]*\bfeat\b/);
    }
    expect(GUEST_CSS).toContain(".grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}");
    expect(GUEST_CSS).toContain(".card.feat{grid-column:span 2;aspect-ratio:auto;min-height:340px}");
  });

  it("guestCardTag keeps its explicit featured parameter semantics", () => {
    expect(guestCardTag(item(), true)).toBe("Synthetic Wills · Featured");
    expect(guestCardTag(item(), false)).toBe("Synthetic Wills");
    expect(guestCardTag(item({ facets: [] }), true)).toBe("Featured");
    expect(guestCardTag(item({ facets: [] }), false)).toBe("");
  });
});

/* ------------------------------------------------------------------ */
/* 4.1 Stretched-link card                                             */
/* ------------------------------------------------------------------ */

describe("stretched-link card — one title anchor covers the whole card (DX-10)", () => {
  const card = guestCard(item(), 0);

  it("renders exactly one anchor inside <h3>, carrying the title as accessible name", () => {
    expect(card.match(/<a /g) ?? []).toHaveLength(1);
    expect(card).toContain(
      '<h3><a href="/community/synthetic-card" data-discover-card-link>Synthetic card title</a></h3>',
    );
    const anchor = anchorInner(card);
    expect(anchor).not.toContain("<button");
    // Inner content of the anchor is plain title text only.
    expect(anchor.slice(anchor.indexOf(">") + 1)).not.toContain("<");
    // Author stays plain text, never a link.
    const meta = card.slice(card.indexOf('<div class="meta">'));
    expect(meta).not.toContain("<a");
  });

  it("keeps data hooks and classes used by CSS/E2E", () => {
    expect(card).toContain('data-article-slug="synthetic-card"');
    expect(card).toContain('data-featured="false"');
    expect(card).toContain('tabindex="-1"');
    expect(card).toMatch(/<article class="card rv" data-article-slug=/);
    expect(card).toContain('<div class="media">');
    expect(card).toContain('<div class="scrim"></div>');
    expect(card).toContain('<div class="bd">');
    expect(card).toContain('<div class="meta">');
    expect(card).toContain('<span class="av" aria-hidden="true">SO</span>');
  });

  it("stretches the anchor pseudo-element over the positioned card via CSS", () => {
    expect(GUEST_CSS).toContain(".card{position:relative;");
    expect(GUEST_CSS).toContain('.card h3 a::after{content:"";position:absolute;inset:0;z-index:1}');
    // Control layer sits above the stretched link pseudo-element.
    expect(GUEST_CSS).toMatch(/\.card-slide-toggle\{[^}]*z-index:2/);
  });

  it("uses the same markup for grid and list (mode is pure CSS)", () => {
    const same = guestCard(item(), 0);
    expect(same).toBe(card);
    expect(GUEST_CSS).toContain(".g-view-list .grid{grid-template-columns:1fr}");
    expect(GUEST_CSS).toContain(
      ".g-view-list .card,.g-view-list .card.feat{grid-column:auto;aspect-ratio:auto;min-height:200px;display:grid;grid-template-columns:220px minmax(0,1fr);background:#fff;border-radius:20px;",
    );
    expect(GUEST_CSS).toContain(".g-view-list .card h3 a{color:#1d1d1f}");
  });

  it("moves focus to the card visibly for programmatic Load-more focus hooks", () => {
    expect(GUEST_CSS).toContain(".card:focus{outline:2px solid var(--disc-color-ink);outline-offset:2px}");
    expect(GUEST_CSS).toContain(".card h3 a:focus-visible::after{outline:2px solid var(--disc-color-on-ink);");
  });
});

/* ------------------------------------------------------------------ */
/* 4.3 Real metadata                                                   */
/* ------------------------------------------------------------------ */

describe("card metadata — real API fields only, canonical facet order (DX-11)", () => {
  it("renders all five facets in canonical kind order with data hooks and labels", () => {
    const card = guestCard(item({ facets: facetsOfAllKinds() }), 0);
    const kinds = [...card.matchAll(/<li data-facet-kind="([A-Z_]+)" data-facet-slug="([a-z0-9-]+)">/g)].map(
      (m) => `${m[1]}:${m[2]}`,
    );
    expect(kinds).toEqual([
      "SURNAME:wood",
      "PARISH:thorndon",
      "RECORD_TYPE:wills",
      "PERIOD:1700s",
      "THEME:land-tax",
    ]);
    expect(card).toContain(
      '<li data-facet-kind="SURNAME" data-facet-slug="wood"><span class="facet-kind-sr">Surname:</span> Wood</li>',
    );
    expect(card).toContain(
      '<li data-facet-kind="PARISH" data-facet-slug="thorndon"><span class="facet-kind-sr">Parish:</span> Thorndon</li>',
    );
    expect(card).toContain(
      '<li data-facet-kind="RECORD_TYPE" data-facet-slug="wills"><span class="facet-kind-sr">Record type:</span> Wills</li>',
    );
    expect(card).toContain(
      '<li data-facet-kind="PERIOD" data-facet-slug="1700s"><span class="facet-kind-sr">Period:</span> 1700s</li>',
    );
    expect(card).toContain(
      '<li data-facet-kind="THEME" data-facet-slug="land-tax"><span class="facet-kind-sr">Theme:</span> Land tax</li>',
    );
    expect(GUEST_FACET_KIND_LABELS.SURNAME).toBe("Surname");
    expect(card).toContain('<ul class="card-facets">');
  });

  it("omits absent, empty, whitespace-only and unknown-kind facets — no placeholders", () => {
    expect(guestCardFacets(item({ facets: [] }))).toEqual([]);
    expect(
      guestCardFacets(
        item({
          facets: [
            { kind: "PARISH", slug: "thorndon", label: "   " },
            { kind: "PARISH", slug: "empty", label: "" },
            { kind: "BANANA", slug: "x", label: "Not a facet kind" },
            { kind: "THEME", slug: "wills", label: "Wills" },
          ],
        }),
      ),
    ).toEqual([{ kind: "THEME", slug: "wills", label: "Wills" }]);
    const bare = guestCard(item({ facets: [] }), 0);
    expect(bare).not.toContain("card-facets");
    expect(bare).not.toContain("facet-kind-sr");
  });

  it("formats the published date in UTC so SSR and runtime cards agree", () => {
    const early = guestPublishedDate(item({ publishedAt: "2026-10-01T02:00:00.000Z" }));
    expect(early).toEqual({ iso: "2026-10-01T02:00:00.000Z", label: "1 Oct 2026" });
  });

  it("formats published date as en-GB inside <time datetime> and omits null/missing/invalid", () => {
    const card = guestCard(item({ publishedAt: "2026-12-30T09:00:00.000Z" }), 0);
    expect(card).toContain('<time datetime="2026-12-30T09:00:00.000Z">30 Dec 2026</time>');
    for (const publishedAt of [null, "", "not-a-date", undefined]) {
      const without = guestCard(item({ publishedAt: publishedAt as unknown as string }), 0);
      expect(without, String(publishedAt)).not.toContain("<time");
      expect(without, String(publishedAt)).not.toContain("Dec 2026");
    }
    expect(guestPublishedDate(item({ publishedAt: "2026-12-30T09:00:00.000Z" }))).toEqual({
      iso: "2026-12-30T09:00:00.000Z",
      label: "30 Dec 2026",
    });
    expect(guestPublishedDate(item({ publishedAt: null as unknown as string }))).toBeNull();
  });

  it("shows author as plain text + aria-hidden initials, reading time only when present", () => {
    const card = guestCard(item({ readingMinutes: 6 }), 0);
    expect(card).toContain('<span class="av" aria-hidden="true">SO</span><b>Synthetic Owner</b><span>· 6 min read</span>');
    const noReading = guestCard(item({ readingMinutes: undefined }), 0);
    expect(noReading).not.toContain("min read");
    expect(noReading).toContain('<b>Synthetic Owner</b>');
    expect(guestReadingMinutes(item({ readingMinutes: 0 }))).toBeNull();
    expect(GUEST_CSS).toContain(".g-empty");
  });

  it("keeps the Shared with you label for shared items only", () => {
    const shared = guestCard(
      item({ sharedBy: { displayName: "Synthetic Sharer", initials: "SS" } }),
      0,
    );
    expect(shared).toContain("<span class=\"tag\">Shared with you · Synthetic Sharer · Synthetic Wills</span>");
    const sharedFeatured = guestCard(
      item({ featured: true, sharedBy: { displayName: "Synthetic Sharer", initials: "SS" } }),
      0,
    );
    expect(sharedFeatured).toContain(
      "<span class=\"tag\">Shared with you · Synthetic Sharer · Synthetic Wills · Featured</span>",
    );
    const publicCard = guestCard(item(), 0);
    expect(publicCard).not.toContain("Shared with you");
  });

  it("omits missing excerpt/cover with the text-only treatment", () => {
    const bare = guestCard(
      item({ excerpt: null, facets: [], coverMediaId: null, mediaIds: [], readingMinutes: undefined, publishedAt: null as unknown as string }),
      0,
    );
    expect(bare).not.toContain("<p>");
    expect(bare).not.toContain("<img");
    expect(bare).not.toContain("min read");
    expect(bare).not.toContain("<time");
    expect(bare).toContain('<div class="scrim"></div>');
    expect(bare).not.toContain("card-facets");
  });

  it("escapes hostile titles, excerpts, authors, facet labels and slugs", () => {
    const nasty = '<script>alert("x")</script> & \'quotes\'';
    const card = guestCard(
      item({
        title: nasty,
        excerpt: nasty,
        author: { displayName: nasty, initials: "<>" },
        facets: [{ kind: "THEME", slug: 'evil"><img', label: nasty }],
      }),
      0,
    );
    expect(card).not.toContain("<script>alert");
    expect(card).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(card).toContain('<span class="av" aria-hidden="true">&lt;&gt;</span>');
    expect(card).toContain('data-facet-slug="evil&quot;&gt;&lt;img"');
    expect(card.match(/<script>/g) ?? []).toHaveLength(0);
  });
});

/* ------------------------------------------------------------------ */
/* 4.5 Slideshow pause/play control                                    */
/* ------------------------------------------------------------------ */

describe("slideshow pause/play control — 2+ images only (DX-14)", () => {
  it("renders an accessible toggle button for multi-image cards", () => {
    const card = guestCard(item({ mediaIds: [COVER_ID, SECOND_ID] }), 0);
    expect(card).toMatch(/<article class="card slide rv"/);
    expect(card).toContain(
      '<button type="button" class="card-slide-toggle" data-discover-slideshow-toggle aria-label="Pause slideshow" aria-pressed="false"><span class="slide-toggle-icon" aria-hidden="true"></span></button>',
    );
    expect(card).toContain('<span class="dots" aria-hidden="true"><i class="on"></i><i></i></span>');
    // The button is a sibling of the link, never nested inside the anchor.
    const anchor = anchorInner(card);
    expect(anchor).not.toContain("card-slide-toggle");
    expect(card.indexOf("</a>")).toBeLessThan(card.indexOf("card-slide-toggle"));
    expect(card.match(/data-discover-slideshow-toggle/g) ?? []).toHaveLength(1);
  });

  it("omits the toggle and dots for single-image and cover-less cards", () => {
    for (const it of [
      item({ mediaIds: [COVER_ID] }),
      item({ mediaIds: undefined, coverMediaId: COVER_ID }),
      item({ mediaIds: [], coverMediaId: null }),
    ]) {
      const card = guestCard(it, 0);
      expect(card).not.toContain("card-slide-toggle");
      expect(card).not.toContain("data-discover-slideshow-toggle");
      expect(card).not.toContain('class="dots"');
      expect(card).not.toMatch(/\bslide\b/);
    }
  });

  it("supports 2–4 images with matching dot indicators", () => {
    const two = guestCard(item({ mediaIds: [COVER_ID, SECOND_ID] }), 0);
    expect(two.match(/<i[ >]/g) ?? []).toHaveLength(2);
    const three = guestCard(item({ mediaIds: [COVER_ID, SECOND_ID, THIRD_ID] }), 0);
    expect(three.match(/<i[ >]/g) ?? []).toHaveLength(3);
    expect(guestCardImages(item({ mediaIds: [COVER_ID, SECOND_ID, THIRD_ID] }))).toHaveLength(3);
  });

  it("CSS keeps the toggle above the stretched link with a 44px mobile target and focus ring", () => {
    expect(GUEST_CSS).toContain('.card h3 a::after{content:"";position:absolute;inset:0;z-index:1}');
    expect(GUEST_CSS).toMatch(/\.card-slide-toggle\{[^}]*position:absolute;[^}]*z-index:2/);
    expect(GUEST_CSS).toMatch(/\.card-slide-toggle\{[^}]*background:var\(--disc-color-surface\)/);
    expect(GUEST_CSS).toContain(
      ".card-slide-toggle{width:44px;height:44px;min-width:44px;min-height:44px;top:10px;right:10px}",
    );
    expect(GUEST_CSS).toContain(".card-slide-toggle:focus-visible{outline:2px solid var(--disc-color-ink);outline-offset:2px;");
    // CSS-drawn icon (no glyph/emoji) and decorative dots pass clicks through.
    expect(GUEST_CSS).toContain("clip-path:polygon(0 0,100% 50%,0 100%)");
    expect(GUEST_CSS).toContain(".card .dots{pointer-events:none}");
  });
});

/* ------------------------------------------------------------------ */
/* 4.4 Grid/list metadata density + 4.6 reveal CSS                     */
/* ------------------------------------------------------------------ */

describe("grid/list metadata density and transform-only reveal CSS", () => {
  it("grid keeps a compact facet set; list shows every facet with visible kind labels", () => {
    expect(GUEST_CSS).toContain(".card-facets li:nth-child(n+3){display:none}");
    expect(GUEST_CSS).toContain(".g-view-list .card-facets{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}");
    expect(GUEST_CSS).toContain(".g-view-list .card-facets li:nth-child(n+3){display:inline-flex}");
    expect(GUEST_CSS).toContain(".g-view-list .facet-kind-sr{position:static;width:auto;height:auto;overflow:visible;");
    expect(GUEST_CSS).toContain(".g-view-list .card .meta{flex-wrap:wrap;white-space:normal}");
    // Mobile list still stacks image band above text (existing rule kept).
    expect(GUEST_CSS).toContain(".g-view-list .media{aspect-ratio:16/10}");
  });

  it("reveal is transform-only after the pinned legacy rule and stays disabled for reduced motion", () => {
    const hidden = GUEST_CSS.indexOf(".js .rv{opacity:0;transform:translateY(28px);");
    const transformOnly = GUEST_CSS.indexOf(
      ".js .rv{opacity:1;transform:translateY(28px);transition:transform .9s cubic-bezier(.2,.7,.2,1)",
    );
    const reduced = GUEST_CSS.indexOf(
      "@media(prefers-reduced-motion:reduce){.js .rv{opacity:1;transform:none;transition:none}",
    );
    expect(hidden).toBeGreaterThanOrEqual(0);
    expect(transformOnly).toBeGreaterThan(hidden);
    expect(reduced).toBeGreaterThan(transformOnly);
    expect(GUEST_CSS).toContain(".js .rv.in{opacity:1;transform:none}");
  });
});

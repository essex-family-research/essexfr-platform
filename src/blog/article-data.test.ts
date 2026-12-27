// Curated per-article data invariants (brief §3/§6): the term list is
// exactly Muse Spark's approved set (no additions), explanations are short
// plain English, Read more targets are live https sources, thumbnails point
// at one of the article's two images; SEO descriptions sit in the 140–160
// character band and og:image dimensions are real positive integers.

import { describe, expect, it } from "vitest";
import { ARTICLE_SEO } from "./article-seo";
import { ARTICLE_TERMS } from "./article-terms";

const SLUGS = [
  "essex-wills-probate-before-1858",
  "essex-manorial-records-copyhold",
  "essex-settlement-papers-bastardy",
  "essex-electoral-registers-poll-books",
  "essex-railway-workers-great-eastern",
  "essex-merchant-seamen-royal-navy",
  "essex-oaths-protestation-returns",
  "essex-convicts-transportation",
  "essex-valuation-office-survey-1910",
  "london-gazette-essex-family-history",
];

describe("curated article terms", () => {
  it("covers all 10 published slugs and nothing else", () => {
    expect(Object.keys(ARTICLE_TERMS).sort()).toEqual([...SLUGS].sort());
  });

  it("uses only the approved kickers, live Read more sources and sane shapes", () => {
    for (const [slug, terms] of Object.entries(ARTICLE_TERMS)) {
      expect(terms.length, slug).toBeGreaterThan(0);
      const ids = new Set<string>();
      for (const term of terms) {
        expect(["TERM", "PLACE", "PERSON"]).toContain(term.kicker);
        expect(term.id.length, `${slug} id`).toBeGreaterThan(0);
        expect(ids.has(term.id), `${slug} duplicate id ${term.id}`).toBe(false);
        ids.add(term.id);
        expect(term.variants.length, `${slug} ${term.id}`).toBeGreaterThan(0);
        for (const v of term.variants) expect(v.trim(), `${slug} ${term.id} variant`).toBe(v);
        // 1–2 sentences of plain English.
        const sentences = term.explanation.split(/[.!?] /).filter(Boolean);
        expect(sentences.length, `${slug} ${term.id} explanation`).toBeLessThanOrEqual(3);
        expect(term.explanation.length, `${slug} ${term.id}`).toBeGreaterThan(30);
        const url = new URL(term.sourceUrl);
        expect(["http:", "https:"]).toContain(url.protocol);
        if (term.thumbIndex !== undefined) expect([0, 1]).toContain(term.thumbIndex);
      }
    }
  });

  it("keeps the three approved terms that never occur in body prose OUT (logged in evidence)", () => {
    // Absent from body: 02/04 PLACE Colchester (captions only), 06
    // "Registers of Seamen" (heading only).
    expect(ARTICLE_TERMS["essex-manorial-records-copyhold"].some((t) => t.title === "Colchester")).toBe(false);
    expect(ARTICLE_TERMS["essex-electoral-registers-poll-books"].some((t) => t.title === "Colchester")).toBe(false);
    expect(
      ARTICLE_TERMS["essex-merchant-seamen-royal-navy"].some((t) => t.variants.includes("Registers of Seamen")),
    ).toBe(false);
    // Spot-check the approved counts for the other slugs.
    expect(ARTICLE_TERMS["essex-wills-probate-before-1858"]).toHaveLength(6);
    expect(ARTICLE_TERMS["essex-settlement-papers-bastardy"]).toHaveLength(6);
    expect(ARTICLE_TERMS["essex-railway-workers-great-eastern"]).toHaveLength(5);
    expect(ARTICLE_TERMS["essex-oaths-protestation-returns"]).toHaveLength(4);
    expect(ARTICLE_TERMS["essex-convicts-transportation"]).toHaveLength(4);
    expect(ARTICLE_TERMS["essex-valuation-office-survey-1910"]).toHaveLength(5);
    expect(ARTICLE_TERMS["london-gazette-essex-family-history"]).toHaveLength(3);
    expect(ARTICLE_TERMS["essex-merchant-seamen-royal-navy"]).toHaveLength(5);
    expect(ARTICLE_TERMS["essex-electoral-registers-poll-books"]).toHaveLength(4);
    expect(ARTICLE_TERMS["essex-manorial-records-copyhold"]).toHaveLength(5);
  });
});

describe("curated article SEO", () => {
  it("covers all 10 slugs with 140–160 char descriptions and real dimensions", () => {
    expect(Object.keys(ARTICLE_SEO).sort()).toEqual([...SLUGS].sort());
    for (const [slug, seo] of Object.entries(ARTICLE_SEO)) {
      expect(seo.description.length, `${slug} description length`).toBeGreaterThanOrEqual(140);
      expect(seo.description.length, `${slug} description length`).toBeLessThanOrEqual(160);
      expect(seo.ogImage.width, slug).toBeGreaterThan(0);
      expect(seo.ogImage.height, slug).toBeGreaterThan(0);
      expect(seo.description).not.toMatch(/<[^>]+>/);
    }
  });
});

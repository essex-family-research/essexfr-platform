// Related Articles component (src/blog/related-articles.ts) invariants:
// one reusable section (eyebrow + heading + prev/next + track), responsive
// stylesheet (desktop image cards, mobile stacked rows) and a self-contained
// crawl script with the same hygiene envelope as BLOG_SCRIPT.

import { describe, expect, it } from "vitest";
import {
  RELATED_CSS,
  RELATED_SCRIPT,
  renderRelatedArticles,
} from "./related-articles";

const ITEMS = [
  {
    slug: "first",
    title: "First & foremost",
    excerpt: "A short summary of the first note.",
    coverMediaId: "11111111-1111-4111-8111-111111111111",
  },
  { slug: "second", title: "Second note", excerpt: null, coverMediaId: null },
];

describe("Related Articles component", () => {
  const html = renderRelatedArticles(ITEMS);

  it("renders the shared section: eyebrow, heading, prev/next buttons, track", () => {
    expect(html).toContain(
      '<section class="rel" data-related aria-labelledby="related-heading">',
    );
    expect(html).toContain('id="related-heading"');
    expect(html).toContain(">Continue exploring<");
    expect(html).toContain("data-rel-prev");
    expect(html).toContain("data-rel-next");
    expect(html).toContain('class="rel-track" data-rel-track');
    expect((html.match(/data-related-item>/g) ?? []).length).toBe(2);
  });

  it("renders each card with cover, escaped title and summary", () => {
    expect(html).toContain(
      'class="rel-img" src="/media/11111111-1111-4111-8111-111111111111"',
    );
    expect(html).toContain("First &amp; foremost");
    expect(html).toContain("A short summary of the first note.");
    expect(html).toContain('href="/community/second"'); // #22 canonical article URLs
    // No cover → no empty img; no summary → title-only card (never a blank desc).
    expect((html.match(/class="rel-img"/g) ?? []).length).toBe(1);
    expect((html.match(/class="rel-desc"/g) ?? []).length).toBe(1);
    expect(html).not.toContain('src="/media/"');
  });

  it("never hides items server-side (the marquee clones on the client)", () => {
    expect(html).not.toContain(" hidden");
  });

  it("renders nothing without related articles", () => {
    expect(renderRelatedArticles([])).toBe("");
  });

  it("ships ONE responsive stylesheet: card grid areas + mobile stacked rows", () => {
    expect(RELATED_CSS).toContain(
      'grid-template-areas: "title title" ". ." "desc cta";',
    );
    expect(RELATED_CSS).toContain(
      'grid-template-areas: "img title cta" "img desc cta";',
    );
    expect(RELATED_CSS).toContain("@media (max-width: 767px)");
    expect(RELATED_CSS).toContain(
      ".rel-track { flex-direction: column; overflow-x: hidden; overflow-y: auto;",
    );
    expect(RELATED_CSS).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("ships a self-contained crawl script inside the BLOG_SCRIPT hygiene envelope", () => {
    expect(RELATED_SCRIPT).toContain('querySelector("[data-rel-track]")');
    expect(RELATED_SCRIPT).toContain("requestAnimationFrame");
    expect(RELATED_SCRIPT).toContain('addEventListener("mouseenter"');
    expect(RELATED_SCRIPT).toContain('"touchstart"');
    expect(RELATED_SCRIPT).toContain("visibilitychange");
    expect(RELATED_SCRIPT).toContain("var TOUCH_SETTLE_MS = 4000;");
    // Plain-string template: no backslashes, backticks or interpolations.
    expect(RELATED_SCRIPT).not.toContain("\\");
    expect(RELATED_SCRIPT).not.toContain("`");
    expect(RELATED_SCRIPT).not.toContain("${");
    // No injection sinks.
    expect(RELATED_SCRIPT).not.toMatch(
      /innerHTML|outerHTML|document\.write|eval|fetch|console|localStorage/,
    );
    // The component script composes into the shipped BLOG_SCRIPT.
    expect(RELATED_SCRIPT).not.toContain("initFigures");
  });
});

// Phase 5 — Platform Article Reader uses the Editorial Layout Contract v1
// (ELC-1/ELC-2/ELC-5) in v50 mode: reading measure 800 / 752 / 358 across
// desktop/tablet/mobile, container 1280/22/16 via the shared .wrap, table
// blocks in a designed scroll region, and theme/accent/figure layout from the
// document markers. Legacy mode (V50_SHELL=off) keeps its frozen 760px CSS.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { designCss } from "../design/components";
import { EDITOR_CSS } from "../editor/editor-css";
import { EDITOR_ACCENT_HEX } from "../editor/editorial";
import type { BlogArticleDetail } from "./api";
import { BLOG_CSS, renderBlogArticlePage } from "./pages";

const MEDIA = "66666666-6666-4666-8666-666666666666";

function articleData(bodyMarkdown: string): BlogArticleDetail {
  return {
    article: {
      articleId: "a1",
      slug: "layout-check",
      title: "Layout check",
      excerpt: "A short summary.",
      bodyMarkdown,
      authorDisplayName: "Author",
      revisionId: "r1",
      publishedAt: "2026-12-20T10:00:00.000Z",
      updatedAt: "2026-12-21T10:00:00.000Z",
      version: 1,
    },
    citations: [],
    categories: [],
    tags: [],
  };
}

describe("Phase 5 Platform Article Reader editorial layout contract", () => {
  const generated = readFileSync("src/generated/design-system/editorial.css", "utf8");

  it("mirrors the canonical ELC-1 reading/wide/full tokens at desktop, tablet and mobile", () => {
    for (const value of ["800px", "1000px", "1236px", "752px", "776px", "358px", "1280px", "22px", "16px"]) {
      expect(generated, `canonical editorial.css ${value}`).toContain(value);
      expect(BLOG_CSS, `reader mirrors ${value}`).toContain(value);
    }
    expect(BLOG_CSS).toContain(
      ".blog-article { --efr-article-reading: 800px; --efr-article-wide: 1000px; --efr-article-full: 1236px; width: min(var(--efr-article-reading), 100%); max-width: none; margin-inline: auto; }",
    );
    expect(BLOG_CSS).toContain("@media (min-width: 761px) and (max-width: 999px)");
    expect(BLOG_CSS).toContain(".blog-article { --efr-article-reading: 752px; --efr-article-wide: 776px; --efr-article-full: 776px; }");
    expect(BLOG_CSS).toContain("@media (max-width: 760px)");
    expect(BLOG_CSS).toContain(".blog-article { --efr-article-reading: 358px; --efr-article-wide: 358px; --efr-article-full: 358px; }");
    // The shared page container keeps 1280 / 22 / 16 from designCss().
    const shared = designCss();
    expect(shared).toContain("max-width: 1280px;");
    expect(shared).toContain("padding-left: 22px;");
    expect(shared).toContain("padding-left: 16px;");
  });

  it("ships table scroll-region styles, theme/accent tokens and explicit figure layout styles", () => {
    expect(BLOG_CSS).toContain(".blog-body .efr-table-scroll { width: 100%; margin: 24px 0; overflow-x: auto;");
    expect(BLOG_CSS).toContain('.blog-body .efr-table-scroll[data-efr-align="center"]');
    expect(BLOG_CSS).toContain(".blog-body .efr-table { width: 100%; border-collapse: collapse;");
    expect(BLOG_CSS).toContain(".blog-body .efr-table caption");
    expect(BLOG_CSS).toContain('.efr-doc[data-efr-accent="ink"] { --efr-doc-accent: #1d1d1f; }');
    expect(BLOG_CSS).toContain('.efr-doc[data-efr-accent="ochre"] { --efr-doc-accent: #8a5a19; }');
    expect(BLOG_CSS).toContain('.blog-body .efr-doc[data-efr-theme="modern"] p');
    expect(BLOG_CSS).toContain('.blog-body .efr-doc[data-efr-theme="archive"] p');
    expect(BLOG_CSS).toContain('.blog-body .fig[data-efr-wrap="off"]');
    expect(BLOG_CSS).toContain('.blog-body .fig[data-efr-size="small"]');
    expect(BLOG_CSS).toContain(".blog-body .fig--full { clear: both; float: none; width: 100%; margin: 24px 0; }");
    // Phones stack every explicit variant without horizontal overflow.
    expect(BLOG_CSS).toContain(
      '.blog-body .fig--full, .blog-body .fig[data-efr-align], .blog-body .fig[data-efr-wrap="off"], .blog-body .fig[data-efr-size] { float: none; width: 100%; margin: 18px 0; }',
    );
  });

  it("renders theme, table and picture markers from a saved article in the reader", () => {
    const body =
      "{{efr:doc|t=modern;a=ink}}\n\n" +
      "Intro paragraph with **bold** text.\n\n" +
      "{{efr:table|a=full;cap=Parish%20register|Name~Born#Alice~1801}}\n\n" +
      "{{efr:fig|a=left;s=small;w=off}}\n" +
      `![Church](/media/${MEDIA})\n` +
      "*St Mary — The nave. Photo: J Smith, CC_BY_4_0, via Wikimedia Commons (https://commons.wikimedia.org/wiki/File:st_mary.jpg)*";
    const html = renderBlogArticlePage(articleData(body), { mode: "v50" });
    expect(html).toContain('<div class="efr-doc" data-efr-theme="modern" data-efr-accent="ink">');
    expect(html).toContain('<div class="efr-table-scroll" data-efr-align="full"><table class="efr-table">');
    expect(html).toContain("<caption>Parish register</caption>");
    expect(html).toContain('<th scope="col">Name</th>');
    expect(html).toContain("<td>Alice</td>");
    expect(html).toContain('<figure class="fig fig--left" data-efr-align="left" data-efr-wrap="off" data-efr-size="small">');
    expect(html).toContain(`src="/media/${MEDIA}"`);
    expect(html).not.toMatch(/<script>alert/i);
  });

  it("sanitises crafted markers through the full reader route (escaping, no raw HTML)", () => {
    const body =
      "{{efr:doc|t=evil;a=javascript}}\n\n" +
      "{{efr:table||<script>alert(1)</script>~ok}}\n\n" +
      "{{efr:fig|a=center}}\n" +
      `![x](/media/${MEDIA})\n` +
      "*T — d. Photo: A, CC0, via Wikimedia Commons (https://example.org/x)*";
    const html = renderBlogArticlePage(articleData(body), { mode: "v50" });
    expect(html).not.toContain('<div class="efr-doc"');
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("data-efr-theme=\"evil\"");
    expect(html).not.toContain("data-efr-accent=\"javascript\"");
  });

  it("keeps the frozen legacy reader CSS (760px) byte-compatible for V50_SHELL=off", () => {
    const legacy = renderBlogArticlePage(articleData("Paragraph."), { mode: "legacy" });
    expect(legacy).toContain(".blog-article { max-width: 760px; }");
    expect(legacy).not.toContain("--efr-article-reading");
    expect(legacy).not.toContain(".efr-table-scroll");
    // v50 carries the new rules
    const v50 = renderBlogArticlePage(articleData("Paragraph."), { mode: "v50" });
    expect(v50).toContain("--efr-article-reading: 800px");
    expect(v50).not.toContain(".blog-article { max-width: 760px; }");
  });
});

describe("Phase 5 QA F3 — reader default accent parity with the editor", () => {
  it("uses the editor's default burgundy (#7a1f2b) for the reader's default article accent", () => {
    expect(EDITOR_ACCENT_HEX.burgundy).toBe("#7a1f2b");
    expect(EDITOR_CSS).toContain("--burgundy: #7a1f2b;");
    expect(BLOG_CSS).toContain(".blog-body { --colors-accent: #7a1f2b; }");
    expect(BLOG_CSS).toContain(
      ".efr-doc { --efr-doc-accent: #7a1f2b; --colors-accent: var(--efr-doc-accent); }",
    );
    for (const [token, hex] of Object.entries(EDITOR_ACCENT_HEX)) {
      expect(BLOG_CSS, token).toContain(`.efr-doc[data-efr-accent="${token}"] { --efr-doc-accent: ${hex}; }`);
      if (token !== "burgundy") {
        expect(EDITOR_CSS, token).toContain(`--burgundy: ${hex};`);
      }
    }
    const html = renderBlogArticlePage(articleData("Paragraph."), { mode: "v50" });
    expect(html).toContain(".blog-body { --colors-accent: #7a1f2b; }");
    expect(html).toContain(".efr-doc { --efr-doc-accent: #7a1f2b; --colors-accent: var(--efr-doc-accent); }");
  });
});

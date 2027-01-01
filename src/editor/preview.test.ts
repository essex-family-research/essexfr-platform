// Phase 8 — Full Article Preview renders through the real reader pipeline
// (renderMarkdown + renderCitations) and the share-preview model never
// claims more visibility than the article actually has.

import { describe, expect, it } from "vitest";
import { renderMarkdown } from "../research/markdown";
import { BLOG_CSS, renderCitations } from "../blog/pages";
import { encodeDirectivePayload } from "./references";
import {
  buildPreviewResponse,
  buildSharePreviewModel,
  readerCitations,
  readerMarkdownOptions,
  renderPreviewBodyHtml,
  renderPreviewFragment,
  type PreviewPayload,
} from "./preview";
import type { EditorImage, SeoCheckReport } from "./types";

function uuid(n: number): string {
  return `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;
}

const IMG = uuid(1);
const COVER = uuid(5);

const IMAGE: EditorImage = {
  mediaId: IMG,
  alt: "Church porch",
  title: "St Mary",
  creator: "J Smith",
  credit: "Parish archive",
  licence: "CC_BY_4_0",
  sourceUrl: "https://commons.wikimedia.org/wiki/File:st_mary.jpg",
  width: 640,
  height: 480,
};

const SEO: SeoCheckReport = {
  checkedAt: "2027-01-01T00:00:00.000Z",
  version: 7,
  summary: { pass: 14, warning: 0, fail: 0 },
  items: [{ id: "title", label: "Title", status: "pass", blocking: false, detail: "ok" }],
};

const BODY_MARKDOWN = `## The survey

The **survey** lists the east wing and a cited claim[1] with a link to https://example.org/survey.

![Church porch](/media/${IMG})
*St Mary — The church porch. Photo: J Smith, CC_BY_4_0, via Wikimedia Commons (https://commons.wikimedia.org/wiki/File:st_mary.jpg)*

### The tenants

A second paragraph long enough that the adaptive figure layout keeps this image beside the prose when there is real reading text around it, as an editor would expect from the published reader page in production.`;

function payload(over: Partial<PreviewPayload> = {}): PreviewPayload {
  return {
    articleId: "0b8f2a4e-1c3d-4f6a-9b21-7f0a2c5d9e11",
    version: 7,
    slug: "thornandon-and-the-manor-1a2b3c4d",
    status: "DRAFT",
    visibility: "PRIVATE",
    requestedVisibility: "PRIVATE",
    title: "Thornandon and the manor records",
    summary: "A summary that comfortably clears the forty character minimum for cards.",
    seoDescription: "A search description that sits comfortably between fifty and one hundred sixty characters.",
    authorName: "Member One",
    minutesRead: 2,
    wordCount: 320,
    bodyMarkdown: BODY_MARKDOWN,
    citations: [
      {
        citationId: uuid(2),
        marker: 1,
        sourceTitle: "1851 Census, TNA HO107",
        sourceUrl: "https://example.org/census",
        locator: "fol. 12",
      },
    ],
    bibliography: [
      {
        id: uuid(2),
        label: "Census",
        citationText: "1851 Census, TNA HO107",
        url: "https://example.org/census",
        archiveRef: "fol. 12",
      },
    ],
    images: [IMAGE],
    terms: [],
    coverMediaId: IMG,
    facetIds: [uuid(4)],
    categoryIds: [],
    tags: ["essex"],
    seo: SEO,
    ...over,
  };
}

describe("preview reader pipeline reuse", () => {
  it("renders the body with the SAME options the reader uses (member article parity)", () => {
    const p = payload();
    const body = renderPreviewBodyHtml(p);
    // Member articles in the reader: curated-only extras are omitted; the
    // only swap is the private media gateway URL.
    const expected = renderMarkdown(p.bodyMarkdown, {
      figures: true,
      adaptiveFigureLayout: true,
      autolink: true,
      normalizeHeadings: true,
      endMatterStyle: true,
      imageSrcMap: { [IMG]: `/api/editor/media/${IMG}` },
    });
    expect(body).toBe(expected);
    expect(body).toContain(`src="/api/editor/media/${IMG}"`);
    expect(body).toContain('<sup class="refn">[1]</sup>');
    expect(body).toContain('<a href="https://example.org/survey" rel="noopener noreferrer">');
    // No unresolved public /media/<id> src for draft media.
    expect(body).not.toContain(`src="/media/${IMG}"`);
  });

  it("renders Phase 5 markers (theme/accent, table, picture layout) through the reader renderer", () => {
    const md = [
      "{{efr:doc|t=modern;a=ink}}",
      "",
      "## The survey",
      "",
      "{{efr:table|a=center;cap=Manor%20court%20extracts|Year~Event#1540~Court roll#1620~Survey}}",
      "",
      "{{efr:fig|a=left;s=small;w=off}}",
      "",
      `![Church porch](/media/${IMG})`,
      "",
      "*St Mary — The church porch. Photo: J Smith, CC_BY_4_0, via Wikimedia Commons (https://commons.wikimedia.org/wiki/File:st_mary.jpg)*",
      "",
      "Prose after the figure with enough words that a float would have a useful column beside it in the reader.",
    ].join("\n");
    const body = renderPreviewBodyHtml(payload({ bodyMarkdown: md }));
    // Same options object as the public reader for a member article.
    expect(body).toContain('class="efr-doc" data-efr-theme="modern" data-efr-accent="ink"');
    expect(body).toContain('class="efr-table-scroll" data-efr-align="center"');
    expect(body).toContain("<table class=\"efr-table\"><caption>Manor court extracts</caption>");
    expect(body).toContain('<th scope="col">Year</th>');
    expect(body).toContain("<td>Court roll</td>");
    expect(body).toContain('data-efr-align="left" data-efr-wrap="off" data-efr-size="small"');
    expect(body).toContain(`src="/api/editor/media/${IMG}"`);
    // The fragment keeps the same wrapper + table + picture markup.
    const html = renderPreviewFragment(payload({ bodyMarkdown: md }));
    expect(html).toContain('<div class="efr-doc" data-efr-theme="modern" data-efr-accent="ink">');
    expect(html).toContain('class="efr-table-scroll"');
  });

  it("renders an image + caption pair as the reader figure component", () => {
    const caption =
      "*St Mary — The church porch. Photo: J Smith, CC_BY_4_0, via Wikimedia Commons (https://commons.wikimedia.org/wiki/File:st_mary.jpg)*";
    const body = renderPreviewBodyHtml(
      payload({
        bodyMarkdown: `![Church porch](/media/${IMG})\n\n${caption}\n\nProse after the figure.`,
      }),
    );
    expect(body).toContain('<figure class="fig fig--');
    expect(body).toContain('<span class="fig-title" aria-hidden="true">St Mary</span>');
    expect(body).toContain(`src="/api/editor/media/${IMG}"`);
    expect(body).toContain("IMAGE DETAILS");
  });

  it("maps images to the author media gateway through imageSrcMap only", () => {
    const opts = readerMarkdownOptions([IMAGE]);
    expect(opts.imageSrcMap).toEqual({ [IMG]: `/api/editor/media/${IMG}` });
    expect(opts.figures).toBe(true);
    expect(opts.normalizeHeadings).toBe(true);
    expect(opts.endMatterStyle).toBe(true);
    // Curated-only reader options stay omitted for member content.
    expect(opts.terms).toBeUndefined();
    expect(opts.figureDimensions).toBeUndefined();
  });

  it("renders the reader article fragment (title, byline, standfirst, body, citations)", () => {
    const p = payload();
    const html = renderPreviewFragment(p);
    expect(html).toContain("<h1>Thornandon and the manor records</h1>");
    expect(html).toContain('<p class="blog-article-meta"><span>Member One</span><span>2 min read</span></p>');
    expect(html).toContain('<p class="standfirst">A summary that comfortably clears the forty character minimum for cards.</p>');
    expect(html).toContain('<div class="blog-body">');
    expect(html).toContain("The survey");
    // The bibliography is the reader's own renderCitations markup.
    expect(html).toContain(renderCitations(readerCitations(p)));
    expect(html).toContain('<section class="blog-section-card" aria-labelledby="sources-heading">');
    expect(html).toContain("1851 Census, TNA HO107");
    expect(html).toContain('href="https://example.org/census"');
    expect(html).toContain("fol. 12");
  });

  it("falls back to the SEO description as standfirst and omits an empty standfirst", () => {
    const noSummary = payload({ summary: "" });
    expect(renderPreviewFragment(noSummary)).toContain('<p class="standfirst">A search description');
    const neither = payload({ summary: "", seoDescription: "" });
    expect(renderPreviewFragment(neither)).not.toContain('class="standfirst"');
  });

  it("escapes every metadata string and degrades unsafe citation URLs to text", () => {
    const html = renderPreviewFragment(
      payload({
        title: '<script>alert("t")</script>',
        summary: 'Summary & <img src=x onerror=alert(1)>',
        authorName: "<b>Author</b>",
        citations: [
          {
            citationId: uuid(2),
            marker: 1,
            sourceTitle: "<em>Source</em>",
            sourceUrl: "javascript:alert(1)",
            locator: "<i>loc</i>",
          },
        ],
      }),
    );
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<b>Author</b>");
    expect(html).not.toContain("<em>Source</em>");
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain("<a href=\"javascript");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;b&gt;Author&lt;/b&gt;");
    expect(html).toContain("&lt;em&gt;Source&lt;/em&gt;");
  });

  it("keeps raw HTML in the markdown body inert (rendered as text)", () => {
    const body = renderPreviewBodyHtml(payload({ bodyMarkdown: "Hello <script>alert(1)</script> world" }));
    expect(body).not.toContain("<script>");
    expect(body).toContain("&lt;script&gt;");
  });

  it("mirrors Phase 6 citation style, endnotes, research blocks and evidence table templates", () => {
    const notes = encodeDirectivePayload(["A first endnote about the manor survey."]);
    const timeline = encodeDirectivePayload({
      title: "Manor timeline",
      events: [{ date: "1540", text: "Court roll recorded" }],
    });
    const md = [
      "{{efr:doc|t=editorial;a=burgundy}}",
      "{{efr:style|essexfr-compact}}",
      "",
      "## The survey",
      "",
      "{{efr:table|tpl=evidence-matrix|Source~Claim#Roll~The manor was held in 1540}}",
      "",
      "A claim with a note{{efr:note|1}} and a reference[1].",
      "",
      `{{efr:rb|timeline|${timeline}}}`,
      "",
      `{{efr:notes|${notes}}}`,
    ].join("\n");
    const body = renderPreviewBodyHtml(payload({ bodyMarkdown: md }));
    expect(body).toContain('<sup class="refn refn--compact">1</sup>');
    expect(body).toContain('<sup class="note-ref"><a href="#research-note-1">1</a></sup>');
    expect(body).toContain('class="research-notes"');
    expect(body).toContain("A first endnote about the manor survey.");
    expect(body).toContain('class="research-block research-timeline"');
    expect(body).toContain('<time class="rb-date">1540</time>');
    expect(body).toContain('class="efr-table efr-table--evidence-matrix"');
    expect(body).toContain('data-efr-template="evidence-matrix"');
    // The reader picks the compact bibliography style from the body directive.
    const html = renderPreviewFragment(payload({ bodyMarkdown: md }));
    expect(html).toContain(">References</h2>");
    expect(html).toContain("blog-citations--compact");
    expect(html).not.toContain("{{efr:");
  });

  it("builds the flat preview response the editor client consumes", () => {
    const response = buildPreviewResponse(payload());
    expect(response).toMatchObject({
      articleId: "0b8f2a4e-1c3d-4f6a-9b21-7f0a2c5d9e11",
      version: 7,
      slug: "thornandon-and-the-manor-1a2b3c4d",
      status: "DRAFT",
      visibility: "PRIVATE",
      title: "Thornandon and the manor records",
      authorName: "Member One",
      minutesRead: 2,
    });
    expect(response.html).toContain("<h1>Thornandon and the manor records</h1>");
    expect(response.seo).toEqual(SEO);
    expect(response.citations).toHaveLength(1);
  });
});

describe("buildSharePreviewModel", () => {
  const base = {
    visibility: "PRIVATE",
    requestedVisibility: "PRIVATE",
    status: "DRAFT",
    slug: "thornandon-1a2b3c4d",
    title: "Thornandon",
    summary: "Summary text",
    seoDescription: "SEO text",
    authorName: "Member One",
    minutesRead: 2,
    coverMediaId: IMG,
    images: [IMAGE],
    tags: ["essex"],
    topics: ["War"],
    recipients: [],
    checklist: {
      items: [
        { id: "title", passed: true, blocking: true },
        { id: "summary", passed: false, blocking: true },
        { id: "secondImage", passed: false, blocking: false },
      ],
    },
    hasPendingRevision: false,
  };

  it("keeps a PRIVATE article honestly private (not live public)", () => {
    const model = buildSharePreviewModel(base);
    expect(model.visibility).toBe("PRIVATE");
    expect(model.livePublic).toBe(false);
    expect(model.audience).toContain("Private — only you can see this article");
    expect(model.coverAlt).toBe("Church porch");
    expect(model.path).toBe("/community/thornandon-1a2b3c4d");
    expect(model.blocking).toEqual([{ id: "summary", label: "summary" }]);
  });

  it("reports PUBLIC as live only when the article is actually PUBLISHED", () => {
    const pending = buildSharePreviewModel({ ...base, visibility: "PUBLIC", status: "DRAFT" });
    expect(pending.livePublic).toBe(false);
    expect(pending.audience).toContain("after review and publish");
    const live = buildSharePreviewModel({ ...base, visibility: "PUBLIC", status: "PUBLISHED" });
    expect(live.livePublic).toBe(true);
    expect(live.audience).toContain("Public — visible to everyone");
  });

  it("describes SHARED recipients and warns when none are pinned", () => {
    const none = buildSharePreviewModel({ ...base, visibility: "SHARED" });
    expect(none.audience).toContain("no recipients are pinned yet");
    const shared = buildSharePreviewModel({
      ...base,
      visibility: "SHARED",
      recipients: [{ recipientId: uuid(9), revisionId: uuid(8), createdAt: "2027-01-01T00:00:00.000Z" }],
    });
    expect(shared.audience).toContain("1 invited reader sees the pinned revision");
    expect(shared.recipients).toHaveLength(1);
  });

  it("does not invent a cover alt when no cover is set", () => {
    const model = buildSharePreviewModel({ ...base, coverMediaId: null });
    expect(model.coverMediaId).toBeNull();
    expect(model.coverAlt).toBe("");
  });
});

describe("Phase 5 reader geometry parity", () => {
  it("uses the same Editorial Layout Contract v1 tokens as the Phase 5 Platform Article Reader", () => {
    expect(BLOG_CSS).toContain("--efr-article-reading: 800px; --efr-article-wide: 1000px; --efr-article-full: 1236px;");
    expect(BLOG_CSS).toContain("--efr-article-reading: 752px; --efr-article-wide: 776px; --efr-article-full: 776px;");
    expect(BLOG_CSS).toContain("--efr-article-reading: 358px; --efr-article-wide: 358px; --efr-article-full: 358px;");
    // The reader's Phase 5 table / picture / theme styles exist for the same
    // markup the preview and export render.
    expect(BLOG_CSS).toContain(".blog-body .efr-table-scroll");
    expect(BLOG_CSS).toContain('.efr-doc[data-efr-accent="ink"]');
    expect(BLOG_CSS).toContain('.blog-body .fig[data-efr-wrap="off"]');
  });
});

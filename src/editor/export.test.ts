// Phase 8 — real export output: Markdown, standalone HTML and print-ready
// HTML must match the reader rendering, escape every author string, carry no
// scripts and label capabilities honestly.

import { describe, expect, it } from "vitest";
import {
  EXPORT_CSS,
  buildExportFilename,
  buildExportHtml,
  buildExportMarkdown,
  buildExportResult,
  isExportFormat,
} from "./export";
import { renderPreviewFragment, type PreviewPayload } from "./preview";
import { encodeDirectivePayload } from "./references";

const IMG = "00000001-0000-4000-8000-000000000000";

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
    bodyMarkdown: `## The survey\n\nA cited claim[1] with a link to https://example.org/survey.\n\n![Church porch](/media/${IMG})\n*St Mary — The church porch. Photo: J Smith, CC_BY_4_0, via Wikimedia Commons (https://commons.wikimedia.org/wiki/File:st_mary.jpg)*`,
    citations: [
      {
        citationId: "00000002-0000-4000-8000-000000000000",
        marker: 1,
        sourceTitle: "1851 Census, TNA HO107",
        sourceUrl: "https://example.org/census",
        locator: "fol. 12",
      },
    ],
    bibliography: [
      {
        id: "00000002-0000-4000-8000-000000000000",
        label: "Census",
        citationText: "1851 Census, TNA HO107",
        url: "https://example.org/census",
        archiveRef: "fol. 12",
      },
    ],
    images: [],
    terms: [],
    coverMediaId: null,
    facetIds: [],
    categoryIds: [],
    tags: [],
    seo: {
      checkedAt: "2027-01-01T00:00:00.000Z",
      version: 7,
      summary: { pass: 14, warning: 0, fail: 0 },
      items: [],
    },
    ...over,
  };
}

describe("export formats", () => {
  it("accepts only html, markdown and print", () => {
    expect(isExportFormat("html")).toBe(true);
    expect(isExportFormat("markdown")).toBe(true);
    expect(isExportFormat("print")).toBe(true);
    expect(isExportFormat("pdf")).toBe(false);
    expect(isExportFormat(undefined)).toBe(false);
  });

  it("builds safe slug-based filenames for each format", () => {
    const p = payload();
    expect(buildExportFilename(p, "html")).toBe("thornandon-and-the-manor-1a2b3c4d.html");
    expect(buildExportFilename(p, "markdown")).toBe("thornandon-and-the-manor-1a2b3c4d.md");
    expect(buildExportFilename(p, "print")).toBe("thornandon-and-the-manor-1a2b3c4d.print.html");
    expect(buildExportFilename(payload({ slug: "../../etc/passwd" }), "html")).toBe("etc-passwd.html");
    expect(buildExportFilename(payload({ slug: "" }), "markdown")).toBe("article.md");
  });
});

describe("Markdown export", () => {
  it("includes title, summary, byline, canonical body markdown and first-use sources", () => {
    const md = buildExportMarkdown(payload());
    expect(md.startsWith("# Thornandon and the manor records\n")).toBe(true);
    expect(md).toContain("A summary that comfortably clears the forty character minimum for cards.");
    expect(md).toContain("*Member One · 2 min read*");
    expect(md).toContain("## The survey");
    expect(md).toContain("A cited claim[1] with a link to https://example.org/survey.");
    expect(md).toContain("## Sources");
    expect(md).toContain("1. 1851 Census, TNA HO107 — fol. 12 <https://example.org/census>");
    expect(md.endsWith("\n")).toBe(true);
  });

  it("omits the Sources section when nothing is cited", () => {
    const md = buildExportMarkdown(payload({ citations: [], bodyMarkdown: "Just body text." }));
    expect(md).not.toContain("## Sources");
    expect(md).toContain("Just body text.");
  });
});

describe("standalone HTML export", () => {
  it("renders the SAME reader fragment as the preview", () => {
    const p = payload();
    const html = buildExportHtml(p, "html");
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain('<html lang="en">');
    expect(html).toContain("<title>Thornandon and the manor records</title>");
    expect(html).toContain(
      '<meta name="description" content="A search description that sits comfortably between fifty and one hundred sixty characters.">',
    );
    expect(html).toContain(renderPreviewFragment(p));
    expect(html).toContain('<article class="blog-article efr-article" data-efr-width="reading">');
    expect(html).toContain('<section class="blog-section-card" aria-labelledby="sources-heading">');
    expect(html).toContain("<style>");
    expect(html).toContain(EXPORT_CSS);
    expect(html).toMatch(/<\/html>\s*$/);
  });

  it("is script-free and carries no active content", () => {
    const html = buildExportHtml(payload());
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/\son[a-z]+\s*=/i);
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("data:text/html");
  });

  it("escapes every metadata string and keeps body HTML inert", () => {
    const html = buildExportHtml(
      payload({
        title: '<script>alert("t")</script> & "quotes"',
        summary: "<img src=x onerror=alert(1)>",
        seoDescription: '"><script>alert(2)</script>',
        bodyMarkdown: '<img src=x onerror=alert(3)> body',
      }),
    );
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;script&gt;alert(&quot;t&quot;)&lt;/script&gt; &amp; &quot;quotes&quot;");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).toContain("&lt;img src=x onerror=alert(3)&gt; body");
  });

  it("carries Phase 5 theme, table and picture layout markup plus their reader styles", () => {
    const md = [
      "{{efr:doc|t=archive;a=green}}",
      "",
      "## The survey",
      "",
      "{{efr:table|a=full;cap=Extracts|Year~Event#1540~Court roll}}",
      "",
      "{{efr:fig|a=full;s=large;w=off}}",
      "",
      `![Church porch](/media/${IMG})`,
      "",
      "*St Mary — The church porch. Photo: J Smith, CC_BY_4_0, via Wikimedia Commons (https://commons.wikimedia.org/wiki/File:st_mary.jpg)*",
      "",
      "Closing prose.",
    ].join("\n");
    const html = buildExportHtml(payload({ bodyMarkdown: md }), "html");
    expect(html).toContain('class="efr-doc" data-efr-theme="archive" data-efr-accent="green"');
    expect(html).toContain('class="efr-table-scroll" data-efr-align="full"');
    expect(html).toContain('<table class="efr-table"><caption>Extracts</caption>');
    expect(html).toContain('data-efr-align="full" data-efr-wrap="off" data-efr-size="large"');
    expect(html).toContain(".blog-body .efr-table {");
    expect(html).toContain('.blog-body .efr-doc[data-efr-accent="green"]');
    expect(html).toContain('.blog-body .efr-doc[data-efr-theme="archive"] p');
    expect(html).toContain('.blog-body .fig[data-efr-wrap="off"]');
    // Export follows the Editorial Layout Contract at tablet/mobile widths too.
    expect(html).toContain("--efr-export-reading: 752px");
    expect(html).toContain("--efr-export-reading: 358px");
  });

  it("keeps Phase 6 compact references, endnotes and research blocks in HTML and Markdown", () => {
    const notes = encodeDirectivePayload(["A first endnote about the manor survey."]);
    const profile = encodeDirectivePayload({
      name: "Alice Thornandon",
      relation: "Widow",
      born: "1540",
    });
    const md = [
      "{{efr:style|essexfr-compact}}",
      "",
      "## The survey",
      "",
      "{{efr:table|tpl=evidence-comparison|Source~Claim#Roll~Held 1540}}",
      "",
      "A claim with a note{{efr:note|1}} and a reference[1].",
      "",
      `{{efr:rb|personProfile|${profile}}}`,
      "",
      `{{efr:notes|${notes}}}`,
    ].join("\n");
    const p = payload({ bodyMarkdown: md });
    const html = buildExportHtml(p, "html");
    expect(html).toContain(">References</h2>");
    expect(html).toContain("blog-citations--compact");
    expect(html).toContain('<sup class="note-ref"><a href="#research-note-1">1</a></sup>');
    expect(html).toContain('class="research-notes"');
    expect(html).toContain('class="research-block research-personProfile"');
    expect(html).toContain("<dt>Relation</dt><dd>Widow</dd>");
    expect(html).toContain('class="efr-table efr-table--evidence-comparison"');
    expect(html).toContain(".blog-citations--compact");
    expect(html).toContain(".research-block .rb-date");
    expect(html).toContain(".efr-table--evidence-matrix th");
    expect(html).not.toContain("{{efr:");
    const mdOut = buildExportMarkdown(p);
    expect(mdOut).toContain("## References");
    expect(mdOut).not.toContain("## Sources");
  });

  it("aligns export typography with the Article Reader (h1, body 70ch, section cards)", () => {
    expect(EXPORT_CSS).toContain("font-size: clamp(34px, 4.2vw, 52px); line-height: 1.08; letter-spacing: -0.015em; max-width: 24ch;");
    expect(EXPORT_CSS).toContain("font-size: clamp(18px, 1.6vw, 19px); line-height: 1.68; max-width: 70ch;");
    expect(EXPORT_CSS).toContain("font-size: clamp(24px, 4vw, 38px);");
    expect(EXPORT_CSS).toContain(".blog-section-card { background: #fff; border: 1px solid #ececf0; border-radius: 18px; padding: 24px;");
    expect(EXPORT_CSS).toContain("font-size: clamp(21px, 2.4vw, 28px); letter-spacing: 0; text-transform: none;");
    // ELC responsive widths stay 800/752/358.
    expect(EXPORT_CSS).toContain("--efr-export-reading, 800px");
    expect(EXPORT_CSS).toContain("--efr-export-reading: 752px");
    expect(EXPORT_CSS).toContain("--efr-export-reading: 358px");
  });

  it("print-ready HTML carries print rules and the print class", () => {
    const html = buildExportHtml(payload(), "print");
    expect(html).toContain('<body class="export--print">');
    expect(html).toContain("@media print");
    expect(html).toContain("@page { margin: 18mm 16mm; }");
    expect(html).toContain(renderPreviewFragment(payload()));
  });

  it("reports content type, filename and UTF-8 bytes honestly", () => {
    const p = payload();
    const md = buildExportResult(p, "markdown");
    expect(md.format).toBe("markdown");
    expect(md.contentType).toBe("text/markdown; charset=utf-8");
    expect(md.filename).toBe("thornandon-and-the-manor-1a2b3c4d.md");
    expect(md.bytes).toBe(new TextEncoder().encode(md.content).byteLength);
    const html = buildExportResult(p, "html");
    expect(html.contentType).toBe("text/html; charset=utf-8");
    expect(html.content).toContain(renderPreviewFragment(p));
    // UTF-8 multi-byte title counts bytes, not UTF-16 code units.
    const accented = buildExportResult(payload({ title: "Église — Thornandon" }), "html");
    expect(accented.bytes).toBeGreaterThan(accented.content.length);
  });
});

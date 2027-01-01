/**
 * Phase 8 — Export (platform side).
 *
 * Real, honest exports of the current working-copy snapshot:
 *   • Markdown (.md) — title, summary, byline, the canonical body markdown
 *     (exactly what publish stores) and the first-use bibliography.
 *   • HTML (.html) — one self-contained, script-free document whose article
 *     fragment is rendered by the SAME reader pipeline as Article Preview
 *     (`renderPreviewFragment`), with print CSS for paper.
 *   • Print-ready HTML — the same document tuned for print; there is no
 *     server PDF generator and none is faked. The editor's Print layout view
 *     uses the browser's own print dialog ("Save as PDF") instead.
 *
 * Everything user-authored is escaped by the shared renderers or by
 * escapeHtml/escapeAttr below; no raw HTML from the working copy reaches the
 * export output.
 */

import { escapeAttr, escapeHtml } from "../design/components";
import {
  previewCitationStyle,
  readerCitations,
  renderPreviewBodyHtml,
  renderPreviewFragment,
  type PreviewPayload,
} from "./preview";

export type ExportFormat = "html" | "markdown" | "print";

export const EXPORT_FORMATS: readonly ExportFormat[] = ["html", "markdown", "print"] as const;

export function isExportFormat(value: unknown): value is ExportFormat {
  return typeof value === "string" && (EXPORT_FORMATS as readonly string[]).includes(value);
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function safeSlug(payload: PreviewPayload): string {
  const cleaned = str(payload.slug)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return cleaned.length > 0 ? cleaned : "article";
}

export function buildExportFilename(payload: PreviewPayload, format: ExportFormat): string {
  const base = safeSlug(payload);
  if (format === "markdown") return `${base}.md`;
  if (format === "print") return `${base}.print.html`;
  return `${base}.html`;
}

/**
 * Markdown export: the canonical body markdown byte-for-byte plus the
 * metadata a reader sees (title, summary, byline, bibliography).
 */
export function buildExportMarkdown(payload: PreviewPayload): string {
  const title = str(payload.title).trim() || "Untitled article";
  const summary = str(payload.summary).trim() || str(payload.seoDescription).trim();
  const author = str(payload.authorName).trim();
  const minutes = Math.max(1, Math.trunc(Number(payload.minutesRead)) || 1);
  const lines: string[] = [`# ${title}`, ""];
  if (summary !== "") lines.push(summary, "");
  const byline = [author !== "" ? author : null, `${minutes} min read`].filter((part) => part !== null).join(" · ");
  lines.push(`*${byline}*`, "");
  const body = str(payload.bodyMarkdown).trim();
  if (body !== "") lines.push(body, "");
  const citations = readerCitations(payload);
  if (citations.length > 0) {
    // Phase 6 parity: EssexFR compact names the bibliography "References".
    lines.push(previewCitationStyle(payload) === "essexfr-compact" ? "## References" : "## Sources", "");
    for (const citation of citations) {
      const parts: string[] = [`${citation.ordinal}.`, str(citation.sourceTitle).trim() || "Source"];
      if (citation.locator) parts.push(`— ${citation.locator}`);
      if (citation.sourceUrl) parts.push(`<${citation.sourceUrl}>`);
      lines.push(parts.join(" "));
    }
    lines.push("");
  }
  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd()}\n`;
}

/**
 * Stylesheet for the standalone exported document. Mirrors the reader's
 * article presentation (Editorial Layout Contract v1 reading measure, serif
 * body, burgundy references) and adds print rules. No external requests.
 */
export const EXPORT_CSS = `
:root { --accent: #7a1f2b; --ink: #1d1d1f; --body: #242426; --muted: #515154; --rule: #e3e3e8; --tile: #f5f5f7; }
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: #e9eaee; color: var(--ink); font-family: -apple-system, "Segoe UI", Inter, Roboto, sans-serif; }
.export-page { max-width: 1280px; margin: 0 auto; padding: 40px 22px 64px; background: #fff; }
.efr-article { width: min(var(--efr-export-reading, 800px), 100%); margin: 0 auto; }
.efr-article h1 { font-family: Georgia, "Times New Roman", serif; font-size: clamp(34px, 4.2vw, 52px); line-height: 1.08; letter-spacing: -0.015em; max-width: 24ch; margin: 0 0 14px; font-weight: 600; color: var(--ink); }
.blog-article-meta { display: flex; flex-wrap: wrap; gap: 8px 18px; color: var(--muted); font-size: 14px; margin: 0 0 14px; }
.standfirst { margin: 0 0 22px; max-width: 62ch; font-size: clamp(18px, 2vw, 20px); line-height: 1.5; color: #3f3f44; }
.blog-body { font-family: Georgia, "Times New Roman", serif; font-size: clamp(18px, 1.6vw, 19px); line-height: 1.68; max-width: 70ch; color: var(--body); overflow-wrap: anywhere; }
.blog-body h1, .blog-body h2 { font-family: Georgia, "Times New Roman", serif; font-size: clamp(24px, 4vw, 38px); line-height: 1.2; margin: 32px 0 12px; color: var(--ink); clear: both; }
.blog-body h3 { font-size: clamp(20px, 2.6vw, 28px); margin: 28px 0 10px; clear: both; }
.blog-body h4 { font-size: 1.15rem; margin: 22px 0 8px; }
.blog-body p { margin: 0 0 1.2em; }
.blog-body a { color: #1d4e89; overflow-wrap: anywhere; }
.blog-body blockquote { margin: 18px 0; padding: 12px 20px; background: var(--tile); border-left: 3px solid var(--accent); font-style: italic; }
.blog-body pre { background: var(--tile); padding: 14px 16px; border-radius: 8px; overflow-x: auto; }
.blog-body code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.92em; }
.blog-body img { max-width: 100%; height: auto; border-radius: 10px; }
.blog-body sup.refn { color: var(--accent); font-size: 0.72em; font-weight: 700; }
.blog-body::after { content: ""; display: table; clear: both; }
.blog-body .fig { position: relative; margin: 20px 0; }
.blog-body .fig--left { float: left; width: min(43%, 330px); margin: 8px 26px 16px 0; }
.blog-body .fig--right { float: right; width: min(43%, 330px); margin: 8px 0 16px 26px; }
.blog-body .fig--wide { clear: both; width: min(78%, 590px); margin: 24px auto; }
.blog-body .fig--full { clear: both; float: none; width: 100%; margin: 24px 0; }
.blog-body .fig[data-efr-align="left"] { float: left; }
.blog-body .fig[data-efr-align="right"] { float: right; }
.blog-body .fig[data-efr-align="full"] { float: none; clear: both; width: 100%; margin: 24px 0; }
.blog-body .fig[data-efr-size="small"] { width: min(33%, 260px); }
.blog-body .fig[data-efr-size="large"] { width: min(62%, 480px); }
.blog-body .fig[data-efr-align="full"][data-efr-size] { width: 100%; }
.blog-body .fig[data-efr-wrap="off"] { float: none; margin-left: auto; margin-right: auto; width: min(72%, 560px); }
.blog-body .fig[data-efr-wrap="off"][data-efr-align="left"] { margin-left: 0; margin-right: auto; }
.blog-body .fig[data-efr-wrap="off"][data-efr-align="right"] { margin-right: 0; margin-left: auto; }
.blog-body .fig[data-efr-wrap="off"][data-efr-align="full"] { width: 100%; margin-left: 0; margin-right: 0; }
.blog-body .efr-table-scroll { width: 100%; margin: 24px 0; overflow-x: auto; -webkit-overflow-scrolling: touch; }
.blog-body .efr-table-scroll[data-efr-align="center"] { width: fit-content; max-width: 100%; margin-left: auto; margin-right: auto; }
.blog-body .efr-table-scroll[data-efr-align="full"] { width: 100%; }
.blog-body .efr-table { width: 100%; border-collapse: collapse; font-family: -apple-system, "Segoe UI", Inter, Roboto, sans-serif; font-size: 15px; line-height: 1.45; }
.blog-body .efr-table caption { caption-side: top; text-align: left; padding: 0 0 8px; font-family: -apple-system, "Segoe UI", Inter, Roboto, sans-serif; font-size: 13px; color: var(--muted); }
.blog-body .efr-table th, .blog-body .efr-table td { padding: 10px 12px; border-bottom: 1px solid var(--tile); text-align: left; vertical-align: top; overflow-wrap: anywhere; }
.blog-body .efr-table th { color: var(--ink); font-weight: 600; background: var(--tile); }
.blog-body .efr-doc { --efr-doc-accent: var(--accent); }
.blog-body .efr-doc[data-efr-accent="burgundy"] { --efr-doc-accent: #7a1f2b; }
.blog-body .efr-doc[data-efr-accent="ink"] { --efr-doc-accent: #1d1d1f; }
.blog-body .efr-doc[data-efr-accent="green"] { --efr-doc-accent: #31572c; }
.blog-body .efr-doc[data-efr-accent="blue"] { --efr-doc-accent: #1d4e89; }
.blog-body .efr-doc[data-efr-accent="ochre"] { --efr-doc-accent: #8a5a19; }
.blog-body .efr-doc sup.refn, .blog-body .efr-doc .fig-kicker, .blog-body .efr-doc .fig-src a { color: var(--efr-doc-accent); }
.blog-body .efr-doc blockquote { border-left: 3px solid var(--efr-doc-accent); }
.blog-body .efr-doc[data-efr-theme="modern"] p, .blog-body .efr-doc[data-efr-theme="modern"] li { font-family: -apple-system, "Segoe UI", Inter, Roboto, sans-serif; line-height: 1.62; }
.blog-body .efr-doc[data-efr-theme="modern"] h2, .blog-body .efr-doc[data-efr-theme="modern"] h3 { font-family: -apple-system, "Segoe UI", Inter, Roboto, sans-serif; letter-spacing: -0.015em; }
.blog-body .efr-doc[data-efr-theme="modern"] blockquote { font-style: normal; background: var(--tile); border-left: 0; border-radius: 8px; }
.blog-body .efr-doc[data-efr-theme="archive"] p, .blog-body .efr-doc[data-efr-theme="archive"] li { font-family: Georgia, "Times New Roman", serif; line-height: 1.66; }
.blog-body .efr-doc[data-efr-theme="archive"] blockquote { background: none; border-left: 2px double var(--efr-doc-accent); border-radius: 0; font-style: italic; }
.blog-body .efr-doc[data-efr-theme="archive"] .efr-table th, .blog-body .efr-doc[data-efr-theme="archive"] .efr-table td { border: 1px solid #b8b0a2; }
.blog-body .fig-btn { display: block; width: 100%; padding: 0; border: 0; background: none; font: inherit; color: inherit; }
.blog-body .fig-title { display: block; margin-top: 8px; font-family: -apple-system, "Segoe UI", Inter, sans-serif; font-size: 13px; color: var(--muted); }
.blog-body .fig-pop { display: block; margin-top: 8px; font-family: -apple-system, "Segoe UI", Inter, sans-serif; font-size: 13px; line-height: 1.45; color: var(--muted); }
.blog-body .fig-kicker, .blog-body .fig-h { display: block; }
.blog-body .fig-d, .blog-body .fig-src { display: block; margin-top: 4px; }
.blog-body .fig-src a { color: var(--accent); }
@media (min-width: 761px) and (max-width: 999px) {
  .efr-article { --efr-export-reading: 752px; }
}
@media (max-width: 760px) {
  .efr-article { --efr-export-reading: 358px; }
  .blog-body .research-block .rb-facts { grid-template-columns: 1fr; }
  .blog-body .research-block .rb-events li { grid-template-columns: 1fr; gap: 2px; }
  .export-page { padding: 28px 16px 48px; }
  .blog-body .fig--left, .blog-body .fig--right, .blog-body .fig--wide, .blog-body .fig--full,
  .blog-body .fig[data-efr-align], .blog-body .fig[data-efr-wrap="off"], .blog-body .fig[data-efr-size] { float: none; width: 100%; margin: 18px 0; }
}
.blog-section-card { background: #fff; border: 1px solid #ececf0; border-radius: 18px; padding: 24px; box-shadow: 0 2px 8px rgba(29, 29, 31, .05), 0 14px 34px rgba(29, 29, 31, .07); margin-top: 32px; }
.blog-section-card h2 { font-family: Georgia, "Times New Roman", serif; font-size: clamp(21px, 2.4vw, 28px); letter-spacing: 0; text-transform: none; margin: 0 0 12px; color: var(--ink); }
.blog-citations { padding-left: 1.4em; margin: 0; }
.blog-citations li { margin-bottom: 10px; font-size: 14px; color: var(--muted); overflow-wrap: anywhere; }
.blog-citations a { color: var(--accent); }
.blog-citations--compact { padding-left: 1.2em; font-size: 0.92em; }
.blog-citations--compact li { margin-bottom: 6px; }
.blog-body sup.refn--compact { letter-spacing: 0; }
.blog-body .note-ref a { color: var(--accent); text-decoration: none; font-weight: 700; }
.blog-body .research-notes { margin-top: 28px; }
.blog-body .research-notes h2 { font-family: Georgia, "Times New Roman", serif; font-size: 24px; margin: 0 0 8px; }
.blog-body .research-notes-list { padding-left: 1.4em; margin: 0; }
.blog-body .research-notes-list li { margin-bottom: 8px; overflow-wrap: anywhere; }
.blog-body .research-block { clear: both; background: #fff; border: 1px solid #ececf0; border-radius: 14px; padding: 16px 18px; margin: 22px 0; }
.blog-body .research-block .rb-kicker { font-family: -apple-system, "Segoe UI", Inter, sans-serif; font-size: 11.5px; font-weight: 700; letter-spacing: 0.09em; text-transform: uppercase; color: var(--accent); }
.blog-body .research-block .rb-title { font-family: Georgia, "Times New Roman", serif; font-size: 22px; margin: 2px 0 10px; color: var(--ink); }
.blog-body .research-block .rb-people, .blog-body .research-block .rb-events { margin: 0; padding-left: 1.2em; }
.blog-body .research-block .rb-people li, .blog-body .research-block .rb-events li { margin-bottom: 8px; overflow-wrap: anywhere; }
.blog-body .research-block .rb-name { display: block; }
.blog-body .research-block .rb-meta, .blog-body .research-block .rb-source, .blog-body .research-block .rb-note { display: block; font-family: -apple-system, "Segoe UI", Inter, sans-serif; font-size: 0.9em; color: var(--muted); margin-top: 2px; }
.blog-body .research-block .rb-facts { margin: 0 0 8px; display: grid; grid-template-columns: max-content 1fr; gap: 4px 14px; }
.blog-body .research-block .rb-fact { display: contents; }
.blog-body .research-block .rb-fact dt { font-weight: 600; color: var(--ink); }
.blog-body .research-block .rb-fact dd { margin: 0; }
.blog-body .research-block .rb-events { list-style: none; padding-left: 0; }
.blog-body .research-block .rb-events li { display: grid; grid-template-columns: minmax(64px, auto) 1fr; gap: 10px; }
.blog-body .research-block .rb-date { font-weight: 650; color: var(--accent); }
.blog-body .efr-table--evidence-matrix th { background: var(--tile); }
.blog-body .efr-table--evidence-matrix td:first-child { font-weight: 600; color: var(--ink); }
.blog-body .efr-table--evidence-comparison th { background: var(--tile); }
.blog-body .efr-table--evidence-comparison td:nth-child(2), .blog-body .efr-table--evidence-comparison td:nth-child(3) { min-width: 120px; }
.blog-body .efr-table-scroll--evidence-comparison { border-left: 3px solid var(--accent); padding-left: 2px; }
.export--print .export-page { max-width: none; }
@media print {
  @page { margin: 18mm 16mm; }
  body { background: #fff; }
  .export-page { max-width: none; padding: 0; }
  .efr-article { width: 100%; }
  .blog-body { font-size: 11.5pt; line-height: 1.55; max-width: none; }
  .blog-body .fig { break-inside: avoid; }
  .blog-body h1, .blog-body h2, .blog-body h3 { break-after: avoid; }
  .blog-section-card { break-inside: avoid-page; }
  .blog-body .research-block { break-inside: avoid; }
  .blog-body a { color: inherit; }
}
`;

function documentTitle(payload: PreviewPayload): string {
  const title = str(payload.title).trim();
  return title === "" ? "Untitled article" : title;
}

/**
 * Standalone, script-free HTML export. The article fragment is the reader
 * pipeline output (title, byline, standfirst, body, citations/bibliography),
 * escaped by the shared renderers; metadata in <head> is escaped here.
 */
export function buildExportHtml(payload: PreviewPayload, format: "html" | "print" = "html"): string {
  const title = documentTitle(payload);
  const description = (str(payload.seoDescription).trim() || str(payload.summary).trim()).slice(0, 300);
  const bodyClass = format === "print" ? ' class="export--print"' : "";
  const fragment = renderPreviewFragment(payload);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="generator" content="Essex Family Research — editorial studio export">
<title>${escapeHtml(title)}</title>
${description !== "" ? `<meta name="description" content="${escapeAttr(description)}">\n` : ""}<style>${EXPORT_CSS}</style>
</head>
<body${bodyClass}>
<main class="export-page">
<article class="blog-article efr-article" data-efr-width="reading">
${fragment}
</article>
</main>
</body>
</html>
`;
}

export interface ExportResult {
  format: ExportFormat;
  filename: string;
  contentType: string;
  content: string;
  bytes: number;
}

/** Build the download payload for one format (UTF-8 byte length included). */
export function buildExportResult(payload: PreviewPayload, format: ExportFormat): ExportResult {
  let content: string;
  let contentType: string;
  if (format === "markdown") {
    content = buildExportMarkdown(payload);
    contentType = "text/markdown; charset=utf-8";
  } else if (format === "print") {
    content = buildExportHtml(payload, "print");
    contentType = "text/html; charset=utf-8";
  } else {
    content = buildExportHtml(payload, "html");
    contentType = "text/html; charset=utf-8";
  }
  return {
    format,
    filename: buildExportFilename(payload, format),
    contentType,
    content,
    bytes: new TextEncoder().encode(content).length,
  };
}

/** Re-exported so the shared renderer is the only body path used by tests. */
export { renderPreviewBodyHtml };

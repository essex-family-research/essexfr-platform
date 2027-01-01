// Server-rendered Public Research Blog pages (listing, category/tag views,
// article reader, sitemap). Preview-only: every page is noindex until cutover;
// canonical and Open Graph URLs point at the production canonical origin.
// Composes <main> content plus SEO head lines and BLOG_CSS, then renders
// through the shared shell: the v50 shell by default, the frozen Phase 1
// document (renderLegacyDocument) when mode is "legacy".

import { escapeAttr, escapeHtml, renderBreadcrumb } from "../design/components";
import { legacyDesignCss, renderLegacyDocument } from "../shell/legacy";
import { HOME_HREF } from "../shell/nav";
import { renderShellPage, type ShellMode } from "../shell/shell";
import { renderDashboardContent } from "../dashboard/content";
import type { DashboardUser } from "../dashboard/types";
import { renderMarkdown } from "../research/markdown";
import { citationStyleFromMarkdown, DEFAULT_CITATION_STYLE, type CitationStyle } from "../editor/references";
import { BLOG_SCRIPT } from "./article-script";
import {
  RELATED_CSS,
  renderRelatedArticles,
  type RelatedArticle,
} from "./related-articles";
import { seoForSlug } from "./article-seo";
import { FIGURE_DIMS_BY_MEDIA_ID, MEDIA_SRC_BY_ID, ogWebpUrl } from "../media/community-webp";
import { termsForSlug } from "./article-terms";
import type {
  BlogArticleDetail,
  BlogArticleSummary,
  BlogCategory,
  BlogCitation,
  BlogListResult,
  BlogTaxonomy,
} from "./api";

export type { RelatedArticle } from "./related-articles";

/** Canonical production origin (Master Directive §8.3). Preview only noindex. */
export const CANONICAL_ORIGIN = "https://www.essexfamilyresearch.org";

export const BLOG_CSS = `
.blog-hero { padding-top: clamp(40px, 6vw, 72px); }
.blog-hero h1 { max-width: 18ch; }
.blog-search { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; margin: 28px 0 0; max-width: 620px; }
.blog-search .wall-field { flex: 1 1 260px; }
.blog-search input { min-height: 48px; width: 100%; padding: 12px 14px; border: 0; border-radius: var(--radius-control); background: var(--colors-tile); color: var(--colors-ink); font: inherit; }
.blog-search input:focus-visible { outline: 2px solid var(--colors-accent); outline-offset: 2px; background: var(--colors-surface); }
.blog-search label { display: block; font-weight: 600; color: var(--colors-title); margin-bottom: 6px; }
.blog-chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 24px 0 0; padding: 0; list-style: none; }
.blog-chip { display: inline-flex; align-items: center; min-height: 44px; padding: 8px 16px; border-radius: var(--radius-pill); background: var(--colors-tile); color: var(--colors-ink); text-decoration: none; font-weight: 600; font-size: var(--type-small); }
.blog-chip:hover { background: var(--colors-cream); color: var(--colors-accent); }
.blog-chip[aria-current="page"] { background: var(--colors-accent); color: var(--colors-on-accent); }
.blog-chip[aria-current="page"]:focus-visible { box-shadow: inset 0 0 0 2px var(--colors-on-accent); }
.blog-count { font-weight: 500; margin-left: 6px; }
.blog-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; }
@media (max-width: 767px) { .blog-grid { grid-template-columns: 1fr; } }
.blog-card { background: var(--colors-surface); border-radius: var(--radius-card); padding: 24px; box-shadow: var(--shadows-card); display: flex; flex-direction: column; gap: 10px; }
.blog-card-featured { background: var(--colors-cream); }
.blog-card-title { margin: 0; font-size: clamp(20px, 2.4vw, 28px); line-height: 1.2; }
.blog-card-title a { color: var(--colors-title); text-decoration: none; }
.blog-card-title a:hover { color: var(--colors-accent); }
.blog-card-excerpt { margin: 0; color: var(--colors-ink); }
.blog-card-meta { margin: 0; color: var(--colors-gray); font-size: var(--type-small); }
.blog-featured-hero { margin-bottom: 40px; }
.blog-featured-hero .blog-card { padding: 28px; }
.blog-featured-hero .blog-card-title { font-size: clamp(24px, 3.4vw, 40px); }
.blog-pagination { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; margin-top: 32px; }
.blog-pagination-links { display: flex; gap: 10px; flex-wrap: wrap; }
.blog-empty { background: var(--colors-tile); border-radius: var(--radius-card); padding: 28px; }
/* ELC-1/ELC-2 (Phase 5): the Platform Article Reader uses the same Editorial
   Layout Contract v1 reading measure as Writing/Editor and Article Preview
   (desktop Reading 800, tablet 752, mobile 358 — responsive limits, never
   fixed). The .wrap container stays 1280px with 22px / 16px side padding. */
.blog-article { --efr-article-reading: 800px; --efr-article-wide: 1000px; --efr-article-full: 1236px; width: min(var(--efr-article-reading), 100%); max-width: none; margin-inline: auto; }
@media (min-width: 761px) and (max-width: 999px) {
  .blog-article { --efr-article-reading: 752px; --efr-article-wide: 776px; --efr-article-full: 776px; }
}
@media (max-width: 760px) {
  .blog-article { --efr-article-reading: 358px; --efr-article-wide: 358px; --efr-article-full: 358px; }
}
/* QA round 2: H1 clamped (max ~52px desktop, ~34px mobile), tight leading. */
.blog-article h1 { font-size: clamp(34px, 4.2vw, 52px); line-height: 1.08; letter-spacing: -0.015em; max-width: 24ch; }
.blog-article-meta { display: flex; flex-wrap: wrap; gap: 8px 18px; color: var(--colors-gray); font-size: var(--type-small); margin: 0 0 14px; }
/* Standfirst: the article's own summary under the meta, ~5-second orienting read. */
.standfirst { margin: 0 0 22px; max-width: 62ch; font-size: clamp(18px, 2vw, 20px); line-height: 1.5; color: #3f3f44; }
/* QA round 2: breadcrumb on phones — article title truncates to one line. */
@media (max-width: 767px) {
  .breadcrumb { flex-wrap: nowrap; min-width: 0; }
  .breadcrumb-item, .breadcrumb-sep { flex: none; }
  .breadcrumb-item:last-child { flex: 0 1 auto; min-width: 0; }
  .breadcrumb-item:last-child [aria-current="page"] { display: block; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 500; }
}
.blog-tags { display: flex; flex-wrap: wrap; gap: 8px; margin: 16px 0 0; padding: 0; list-style: none; }
/* Body measure + readable type for older readers (brief §4): ~70ch, ≥18px
   desktop, line-height ≥1.65, no horizontal overflow (anywhere-wrapping). */
.blog-body { font-size: clamp(18px, 1.6vw, 19px); line-height: 1.68; max-width: 70ch; }
/* QA round 2: headings clear the alternating figure float — full-width H2,
   the figure then floats beside the paragraphs that follow the heading. */
.blog-body h2 { font-size: clamp(24px, 4vw, 38px); margin: 32px 0 12px; clear: both; }
.blog-body h3 { font-size: clamp(20px, 2.6vw, 28px); margin: 28px 0 10px; }
.blog-body h4 { font-size: 1.15rem; margin: 22px 0 8px; }
.blog-body blockquote { margin: 18px 0; padding: 12px 20px; background: var(--colors-tile); border-radius: var(--radius-control); }
.blog-body pre { background: var(--colors-tile); padding: 14px 16px; border-radius: var(--radius-control); overflow-x: auto; }
.blog-body code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.92em; }
.blog-body img { border-radius: var(--radius-fig); max-width: 100%; height: auto; }
.blog-body a { overflow-wrap: anywhere; }
.blog-body li { overflow-wrap: anywhere; }
/* Reference markers [n] in burgundy — the page's only accent colour. */
.blog-body sup.refn { color: var(--colors-accent); font-size: 0.72em; font-weight: 700; letter-spacing: 0.02em; }
.blog-body ol li::marker { color: var(--colors-accent); font-weight: 600; }
/* End matter stays left-aligned and compact (no divider lines by design). */
.blog-body h2:last-of-type + ol, .blog-body h2 + ol { margin-top: 4px; }
/* Clear floats before the sections that follow the article body. */
.blog-body::after { content: ""; display: table; clear: both; }

/* --- Figure component: figures float alongside a substantive following
   paragraph; short text runs instead use a wide editorial image above the
   prose, avoiding an awkward empty column. Popover opens BELOW the image
   (12px gap). --- */
.blog-body .fig { position: relative; margin: 18px 0 20px; }
/* QA round 2: figure ≈ 40–44% of the text measure so prose keeps a comfortable
   column beside it (43% of the 760px article measure ≈ 327px). */
.blog-body .fig--left { float: left; width: min(43%, 330px); margin: 8px 26px 16px 0; }
.blog-body .fig--right { float: right; width: min(43%, 330px); margin: 8px 0 16px 26px; }
.blog-body .fig--wide { clear: both; width: min(78%, 590px); margin: 24px auto; }
.blog-body .fig-btn { display: block; position: relative; width: 100%; padding: 0; border: 0; margin: 0; background: none; cursor: pointer; border-radius: var(--radius-fig); font: inherit; color: inherit; overflow: hidden; }
.blog-body .fig-btn img { display: block; width: 100%; height: auto; border-radius: var(--radius-fig); }
.blog-body .fig-btn:focus-visible { outline: 2px solid var(--colors-accent); outline-offset: 3px; }
.blog-body .fig-title { position: absolute; left: 0; right: 0; bottom: 0; padding: 22px 12px 10px; text-align: center; font-family: var(--fonts-serif); font-size: 14px; line-height: 1.35; color: #fff; background: linear-gradient(180deg, transparent, rgba(10, 6, 7, 0.52)); text-shadow: 0 1px 4px rgba(0, 0, 0, 0.45); }
.blog-body .fig-pop { display: block; margin-top: 12px; background: var(--colors-surface); border: 1px solid #ececf0; border-radius: 16px; padding: 15px 17px; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.12); }
.blog-body .fig-pop[hidden] { display: none; }
/* JS present → the open popover is an OVERLAY: absolutely positioned 12px
   below the image with a raised z-index, so it floats ABOVE the prose and
   never pushes the paragraph below it (or shifts surrounding floats). */
html.js .blog-body .fig-pop { position: absolute; left: 0; right: 0; top: calc(100% + 12px); margin-top: 0; z-index: 30; }
/* No client script → the credit block stays visible (attribution never lost). */
html:not(.js) .blog-body .fig-pop[hidden] { display: block; }
.blog-body .fig-kicker { display: block; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; color: var(--colors-accent); }
.blog-body .fig-h { display: block; font-family: var(--fonts-serif); font-size: 18px; font-weight: 600; margin-top: 4px; color: var(--colors-title); }
.blog-body .fig-d { display: block; margin-top: 6px; font-size: 15.5px; line-height: 1.5; color: var(--colors-ink); }
.blog-body .fig-src { display: block; margin-top: 9px; font-size: 13.5px; color: var(--colors-gray); }
.blog-body .fig-src a { color: var(--colors-accent); text-decoration: underline; text-underline-offset: 2px; }

/* --- Term popovers: dotted burgundy trigger on first body occurrence. --- */
.tm { position: relative; display: inline-block; }
.tm-btn { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; cursor: help; text-decoration: underline; text-decoration-style: dotted; text-decoration-color: var(--colors-accent); text-decoration-thickness: 1.5px; text-underline-offset: 3px; }
.tm-btn:hover { color: var(--colors-accent); }
.tm-btn:focus-visible { outline: 2px solid var(--colors-accent); outline-offset: 2px; border-radius: 4px; }
/* QA round 2: popover max-width 340px, soft modern shadow; the thumbnail is a
   small image on the RIGHT of the explanation (grid), not a full-width block. */
.tm-pop { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 14px; position: absolute; left: 0; top: calc(100% + 8px); z-index: 25; width: min(340px, calc(100vw - 48px)); background: var(--colors-surface); border: 1px solid #ececf0; border-radius: 18px; padding: 15px 17px; box-shadow: 0 16px 40px rgba(0, 0, 0, 0.10), 0 2px 6px rgba(0, 0, 0, 0.05); text-align: left; font-family: var(--fonts-sans); }
.tm-pop[hidden] { display: none; }
.tm-kicker { grid-column: 1 / -1; display: block; font-size: 11.5px; font-weight: 700; letter-spacing: 0.08em; color: var(--colors-accent); }
.tm-h { grid-column: 1 / -1; display: block; font-family: var(--fonts-serif); font-size: 17px; font-weight: 600; margin-top: 3px; color: var(--colors-title); }
.tm-d { grid-column: 1; display: block; font-size: 14.5px; line-height: 1.5; margin-top: 6px; color: var(--colors-ink); }
.tm-thumb { grid-column: 2; grid-row: 3; display: block; width: 104px; margin-top: 6px; }
.tm-thumb img { display: block; width: 104px; height: 78px; object-fit: cover; border-radius: 12px; background: var(--colors-tile); }
.tm-credit { display: block; font-size: 11px; line-height: 1.35; margin-top: 4px; color: var(--colors-gray); }
.tm-more { grid-column: 1 / -1; }
.tm-more { display: inline-block; margin-top: 10px; font-style: italic; font-weight: 600; color: var(--colors-accent); text-decoration: none; }
.tm-more:hover { text-decoration: underline; }

.blog-citations { padding-left: 1.4em; }
.blog-citations li { margin-bottom: 10px; overflow-wrap: anywhere; }
/* Phase 6 — EssexFR compact bibliography + in-text superscript markers. */
.blog-citations--compact { padding-left: 1.2em; font-size: 0.92em; }
.blog-citations--compact li { margin-bottom: 6px; }
.blog-body sup.refn--compact { letter-spacing: 0; }
/* Phase 6 — endnotes and simple research blocks (identical data in Editor,
   Preview and Reader; mobile-safe, no horizontal overflow). */
.blog-body .note-ref a { color: var(--colors-accent); text-decoration: none; font-weight: 700; }
.blog-body .note-ref a:hover, .blog-body .note-ref a:focus-visible { text-decoration: underline; }
.research-notes { margin-top: 28px; }
.research-notes h2 { font-size: clamp(20px, 2.4vw, 24px); margin: 0 0 8px; }
.research-notes-list { padding-left: 1.4em; }
.research-notes-list li { margin-bottom: 8px; overflow-wrap: anywhere; }
.research-block { clear: both; background: var(--colors-surface); border: 1px solid #ececf0; border-radius: 14px; padding: 16px 18px; margin: 22px 0; }
.research-block .rb-kicker { font-size: 11.5px; font-weight: 700; letter-spacing: 0.09em; text-transform: uppercase; color: var(--colors-accent); }
.research-block .rb-title { font-family: var(--fonts-serif); font-size: clamp(19px, 2.2vw, 23px); margin: 2px 0 10px; color: var(--colors-title); }
.research-block .rb-people, .research-block .rb-events { margin: 0; padding-left: 1.2em; }
.research-block .rb-people li, .research-block .rb-events li { margin-bottom: 8px; overflow-wrap: anywhere; }
.research-block .rb-name { display: block; }
.research-block .rb-meta, .research-block .rb-source, .research-block .rb-note { display: block; font-size: 0.9em; color: var(--colors-gray); margin-top: 2px; }
.research-block .rb-facts { margin: 0 0 8px; display: grid; grid-template-columns: max-content 1fr; gap: 4px 14px; }
.research-block .rb-fact { display: contents; }
.research-block .rb-fact dt { font-weight: 600; color: var(--colors-title); }
.research-block .rb-fact dd { margin: 0; }
.research-block .rb-events { list-style: none; padding-left: 0; }
.research-block .rb-events li { display: grid; grid-template-columns: minmax(64px, auto) 1fr; gap: 10px; }
.research-block .rb-date { font-weight: 650; color: var(--colors-accent); }
@media (max-width: 640px) {
  .research-block .rb-facts { grid-template-columns: 1fr; }
  .research-block .rb-events li { grid-template-columns: 1fr; gap: 2px; }
}
/* QA round 2 — references end matter: compact serif heading with a burgundy
   letterspaced kicker above it, tight spacing; long URLs wrap cleanly in
   burgundy with no resting underline (underline appears on hover/focus). */
.blog-body .ref-kicker { display: block; clear: both; margin: 30px 0 2px; font-size: 12px; font-weight: 700; letter-spacing: 0.11em; text-transform: uppercase; color: var(--colors-accent); }
.blog-body .ref-h { font-family: var(--fonts-serif); font-size: clamp(20px, 2.2vw, 22px); font-weight: 600; line-height: 1.25; letter-spacing: 0; margin: 0 0 6px; }
.blog-body .ref-h + ol { margin-top: 2px; }
.blog-body .ref-h + ol a { color: var(--colors-accent); text-decoration: none; overflow-wrap: anywhere; }
.blog-body .ref-h + ol a:hover, .blog-body .ref-h + ol a:focus-visible { text-decoration: underline; text-underline-offset: 2px; }
.blog-section-card { background: var(--colors-surface); border-radius: var(--radius-card); padding: 24px; box-shadow: var(--shadows-card); margin-top: 32px; }
.blog-section-card h2 { font-size: var(--type-h3); margin-bottom: 12px; }
.blog-back { display: inline-flex; min-height: 44px; align-items: center; }

/* --- Related Articles: ONE reusable component — markup, styles and crawl
   behaviour live in ./related-articles.ts (image-card marquee that crawls
   on desktop, stacked thumbnail rows on mobile). --- */
${RELATED_CSS}

/* --- Phase 5: editorial table blocks (designed horizontal scroll region on
   narrow viewports so a wide table never overflows the page). --- */
.blog-body .efr-table-scroll { width: 100%; margin: 24px 0; overflow-x: auto; -webkit-overflow-scrolling: touch; }
.blog-body .efr-table-scroll[data-efr-align="center"] { width: fit-content; max-width: 100%; margin-left: auto; margin-right: auto; }
.blog-body .efr-table-scroll[data-efr-align="full"] { width: 100%; }
.blog-body .efr-table { width: 100%; border-collapse: collapse; font-family: var(--fonts-sans); font-size: 15px; line-height: 1.45; }
.blog-body .efr-table caption { caption-side: top; text-align: left; padding: 0 0 8px; font-family: var(--fonts-sans); font-size: 13px; color: var(--colors-gray); }
.blog-body .efr-table th, .blog-body .efr-table td { padding: 10px 12px; border-bottom: 1px solid var(--colors-tile); text-align: left; vertical-align: top; overflow-wrap: anywhere; }
.blog-body .efr-table th { color: var(--colors-title); font-weight: 600; background: var(--colors-tile); }
/* Phase 6 table templates: Evidence Matrix and Evidence Comparison reuse the
   same table block/marker and add readable template styling (mobile scrolls
   inside .efr-table-scroll, never the page). */
.blog-body .efr-table--evidence-matrix th { background: var(--colors-cream); }
.blog-body .efr-table--evidence-matrix td:first-child { font-weight: 600; color: var(--colors-title); }
.blog-body .efr-table--evidence-comparison th { background: var(--colors-cream); }
.blog-body .efr-table--evidence-comparison td:nth-child(2), .blog-body .efr-table--evidence-comparison td:nth-child(3) { min-width: 120px; }
.blog-body .efr-table-scroll--evidence-comparison { border-left: 3px solid var(--colors-accent); padding-left: 2px; }

/* --- Phase 5: explicit picture layout (alignment / wrap / size) from the
   figure marker; legacy figures without data attributes keep alternating CSS. --- */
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

/* --- Phase 5: article theme + accent (closed tokens from the document).
   QA F3: the reader's default article accent is the editor's default burgundy
   (#7a1f2b), not the global #8b071c accent token, so a default document is
   identical in Editor and Reader. Explicit document accents override it. --- */
.blog-body { --colors-accent: #7a1f2b; }
.efr-doc { --efr-doc-accent: #7a1f2b; --colors-accent: var(--efr-doc-accent); }
.efr-doc[data-efr-accent="burgundy"] { --efr-doc-accent: #7a1f2b; }
.efr-doc[data-efr-accent="ink"] { --efr-doc-accent: #1d1d1f; }
.efr-doc[data-efr-accent="green"] { --efr-doc-accent: #31572c; }
.efr-doc[data-efr-accent="blue"] { --efr-doc-accent: #1d4e89; }
.efr-doc[data-efr-accent="ochre"] { --efr-doc-accent: #8a5a19; }
.blog-body .efr-doc sup.refn, .blog-body .efr-doc .fig-kicker, .blog-body .efr-doc .fig-src a, .blog-body .efr-doc .tm-more { color: var(--efr-doc-accent); }
.blog-body .efr-doc blockquote { border-left: 3px solid var(--efr-doc-accent); }
.blog-body .efr-doc[data-efr-theme="modern"] p, .blog-body .efr-doc[data-efr-theme="modern"] li { font-family: var(--fonts-sans); line-height: 1.62; }
.blog-body .efr-doc[data-efr-theme="modern"] h2, .blog-body .efr-doc[data-efr-theme="modern"] h3 { font-family: var(--fonts-sans); letter-spacing: -0.015em; }
.blog-body .efr-doc[data-efr-theme="modern"] blockquote { font-style: normal; background: var(--colors-tile); border-left: 0; border-radius: var(--radius-control); }
.blog-body .efr-doc[data-efr-theme="archive"] p, .blog-body .efr-doc[data-efr-theme="archive"] li { font-family: var(--fonts-serif); line-height: 1.66; }
.blog-body .efr-doc[data-efr-theme="archive"] blockquote { background: none; border-left: 2px double var(--efr-doc-accent); border-radius: 0; font-style: italic; }
.blog-body .efr-doc[data-efr-theme="archive"] .efr-table th, .blog-body .efr-doc[data-efr-theme="archive"] .efr-table td { border: 1px solid #b8b0a2; }
@media (max-width: 640px) {
  .blog-body .efr-doc[data-efr-theme="modern"] blockquote { padding: 10px 14px; }
}

/* --- Figures stack full-width on phones (no dead whitespace, no overflow). --- */
@media (max-width: 640px) {
  .blog-body .fig--left, .blog-body .fig--right, .blog-body .fig--wide { float: none; width: 100%; margin: 18px 0; }
  .blog-body .fig--full, .blog-body .fig[data-efr-align], .blog-body .fig[data-efr-wrap="off"], .blog-body .fig[data-efr-size] { float: none; width: 100%; margin: 18px 0; }
}
`;

/**
 * FROZEN Phase 1 stylesheet for V50_SHELL=off (spec V501-R8: legacy routes
 * must render byte-exactly as main 313f043 — pinned by rollback.test.ts).
 * The v50 shell uses BLOG_CSS above; never edit this string.
 */
const LEGACY_BLOG_CSS = `
.blog-hero { padding-top: clamp(40px, 6vw, 72px); }
.blog-hero h1 { max-width: 18ch; }
.blog-search { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; margin: 28px 0 0; max-width: 620px; }
.blog-search .wall-field { flex: 1 1 260px; }
.blog-search input { min-height: 48px; width: 100%; padding: 12px 14px; border: 0; border-radius: var(--radius-control); background: var(--colors-tile); color: var(--colors-ink); font: inherit; }
.blog-search input:focus-visible { outline: 2px solid var(--colors-accent); outline-offset: 2px; background: var(--colors-surface); }
.blog-search label { display: block; font-weight: 600; color: var(--colors-title); margin-bottom: 6px; }
.blog-chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 24px 0 0; padding: 0; list-style: none; }
.blog-chip { display: inline-flex; align-items: center; min-height: 44px; padding: 8px 16px; border-radius: var(--radius-pill); background: var(--colors-tile); color: var(--colors-ink); text-decoration: none; font-weight: 600; font-size: var(--type-small); }
.blog-chip:hover { background: var(--colors-cream); color: var(--colors-accent); }
.blog-chip[aria-current="page"] { background: var(--colors-accent); color: var(--colors-on-accent); }
.blog-chip[aria-current="page"]:focus-visible { box-shadow: inset 0 0 0 2px var(--colors-on-accent); }
.blog-count { font-weight: 500; margin-left: 6px; }
.blog-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; }
@media (max-width: 767px) { .blog-grid { grid-template-columns: 1fr; } }
.blog-card { background: var(--colors-surface); border-radius: var(--radius-card); padding: 24px; box-shadow: var(--shadows-card); display: flex; flex-direction: column; gap: 10px; }
.blog-card-featured { background: var(--colors-cream); }
.blog-card-title { margin: 0; font-size: clamp(20px, 2.4vw, 28px); line-height: 1.2; }
.blog-card-title a { color: var(--colors-title); text-decoration: none; }
.blog-card-title a:hover { color: var(--colors-accent); }
.blog-card-excerpt { margin: 0; color: var(--colors-ink); }
.blog-card-meta { margin: 0; color: var(--colors-gray); font-size: var(--type-small); }
.blog-featured-hero { margin-bottom: 40px; }
.blog-featured-hero .blog-card { padding: 28px; }
.blog-featured-hero .blog-card-title { font-size: clamp(24px, 3.4vw, 40px); }
.blog-pagination { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; margin-top: 32px; }
.blog-pagination-links { display: flex; gap: 10px; flex-wrap: wrap; }
.blog-empty { background: var(--colors-tile); border-radius: var(--radius-card); padding: 28px; }
.blog-article { max-width: 760px; }
.blog-article-meta { display: flex; flex-wrap: wrap; gap: 8px 18px; color: var(--colors-gray); font-size: var(--type-small); margin: 0 0 16px; }
.blog-tags { display: flex; flex-wrap: wrap; gap: 8px; margin: 16px 0 0; padding: 0; list-style: none; }
.blog-body { font-size: clamp(16.5px, 1.6vw, 19px); line-height: 1.7; }
.blog-body h2 { font-size: clamp(24px, 4vw, 38px); margin: 32px 0 12px; }
.blog-body h3 { font-size: clamp(20px, 2.6vw, 28px); margin: 28px 0 10px; }
.blog-body h4 { font-size: 1.15rem; margin: 22px 0 8px; }
.blog-body blockquote { margin: 18px 0; padding: 12px 20px; background: var(--colors-tile); border-radius: var(--radius-control); }
.blog-body pre { background: var(--colors-tile); padding: 14px 16px; border-radius: var(--radius-control); overflow-x: auto; }
.blog-body code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.92em; }
.blog-body img { border-radius: var(--radius-fig); max-width: 100%; height: auto; }
.blog-citations { padding-left: 1.4em; }
.blog-citations li { margin-bottom: 10px; overflow-wrap: anywhere; }
.blog-section-card { background: var(--colors-surface); border-radius: var(--radius-card); padding: 24px; box-shadow: var(--shadows-card); margin-top: 32px; }
.blog-section-card h2 { font-size: var(--type-h3); margin-bottom: 12px; }
.blog-back { display: inline-flex; min-height: 44px; align-items: center; }
`;

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

/** Estimated reading time from markdown (≈200 words/min, minimum 1 minute). */
export function readingTime(markdown: string): number {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\{\{efr:(?:style|note|notes|rb)\|[^{}]*\}\}/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~\-|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = text.length === 0 ? 0 : text.split(" ").filter((w) => /[A-Za-z0-9]/.test(w)).length;
  return Math.max(1, Math.ceil(words / 200));
}

/** Social card image: absolute, publicly fetchable URL + real dimensions. */
export interface SeoImage {
  url: string;
  width?: number;
  height?: number;
  alt?: string;
}

function seoHead(options: {
  title: string;
  description: string;
  path: string;
  type?: "website" | "article";
  publishedAt?: string | null;
  updatedAt?: string | null;
  image?: SeoImage | null;
  tags?: readonly string[];
  jsonLd?: readonly object[];
}): string {
  const canonical = `${CANONICAL_ORIGIN}${options.path}`;
  const type = options.type ?? "website";
  const articleMeta =
    type === "article"
      ? `<meta property="article:published_time" content="${escapeAttr(options.publishedAt ?? "")}">
${options.updatedAt ? `<meta property="article:modified_time" content="${escapeAttr(options.updatedAt)}">\n` : ""}${
          (options.tags ?? [])
            .map((tag) => `<meta property="article:tag" content="${escapeAttr(tag)}">\n`)
            .join("")
        }`
      : "";
  const image = options.image ?? null;
  const ogImage = image
    ? `<meta property="og:image" content="${escapeAttr(image.url)}">
${image.width ? `<meta property="og:image:width" content="${escapeAttr(String(image.width))}">\n` : ""}${
      image.height ? `<meta property="og:image:height" content="${escapeAttr(String(image.height))}">\n` : ""
    }${image.alt ? `<meta property="og:image:alt" content="${escapeAttr(image.alt)}">\n` : ""}`
    : "";
  const twitterCard = image ? "summary_large_image" : "summary";
  const twitterImage = image
    ? `<meta name="twitter:image" content="${escapeAttr(image.url)}">
${image.alt ? `<meta name="twitter:image:alt" content="${escapeAttr(image.alt)}">\n` : ""}`
    : "";
  const jsonLd = (options.jsonLd ?? [])
    .map(
      (block) =>
        `<script type="application/ld+json">${JSON.stringify(block).replace(/</g, "\\u003c")}</script>`,
    )
    .join("\n");
  return `<title>${escapeHtml(options.title)} — Essex Family Research</title>
<meta name="description" content="${escapeAttr(options.description)}">
<meta name="robots" content="noindex, nofollow">
<link rel="canonical" href="${escapeAttr(canonical)}">
<meta property="og:site_name" content="Essex Family Research">
<meta property="og:title" content="${escapeAttr(options.title)}">
<meta property="og:description" content="${escapeAttr(options.description)}">
<meta property="og:type" content="${escapeAttr(type)}">
<meta property="og:url" content="${escapeAttr(canonical)}">
${ogImage}<meta name="twitter:card" content="${twitterCard}">
<meta name="twitter:title" content="${escapeAttr(options.title)}">
<meta name="twitter:description" content="${escapeAttr(options.description)}">
${twitterImage}${articleMeta}${jsonLd ? `${jsonLd}\n` : ""}`;
}

function renderBlogShell(
  options: {
    title: string;
    description: string;
    path: string;
    type?: "website" | "article";
    publishedAt?: string | null;
    updatedAt?: string | null;
    image?: SeoImage | null;
    tags?: readonly string[];
    jsonLd?: readonly object[];
    main: string;
    /** Signed-in dashboard user → wrap in the dashboard shell (§Integrator). */
    dashboard?: DashboardUser | null;
  },
  mode: ShellMode = "v50",
): string {
  const headHtml = seoHead(options);
  if (mode === "legacy") {
    // Legacy keeps the frozen Phase 1 CSP (single script hash), so the
    // article script cannot run there: figure credits fall back to their
    // static visible form via html:not(.js) — no hidden attribution.
    return renderLegacyDocument({
      headHtml,
      css: `${legacyDesignCss()}\n${LEGACY_BLOG_CSS}`,
      menubarCurrent: "Blog",
      main: options.main,
    });
  }
  const articleScript = options.type === "article" ? `<script>${BLOG_SCRIPT}</script>` : "";
  if (options.dashboard) {
    // Signed-in reader: the dashboard shell wraps the SAME article (SEO head,
    // JSON-LD and the article script are unchanged). currentPath drives the
    // menubar's Community aria-current ("true" for /community/:slug, not
    // "page").
    return renderDashboardContent({
      title: options.title,
      headHtml,
      user: options.dashboard,
      activeNav: "discover",
      currentPath: options.path,
      main: options.main,
      contentCss: BLOG_CSS,
      headExtra: articleScript,
    });
  }
  return renderShellPage({
    title: options.title,
    headHtml,
    context: "public",
    active: "community",
    currentPath: options.path,
    main: options.main,
    extraCss: BLOG_CSS,
    // Popovers / related crawl script — allowed by v50Csp([BLOG_SCRIPT_HASH])
    // on the article route only (app.ts blogHtml).
    headExtra: articleScript,
  });
}

function renderCategoryLinks(
  categories: BlogCategory[],
  activeSlug: string | null,
  buildHref: (slug: string | null) => string,
  mode: ShellMode = "legacy",
): string {
  // v50 has no /blog/category routes: chips render as plain text (same
  // treatment as renderTaxonomyLinks on the article page). Legacy keeps the
  // Phase 1 links byte-exactly.
  const items =
    mode === "legacy"
      ? [
          `<li><a class="blog-chip" href="${escapeAttr(buildHref(null))}"${activeSlug === null ? ' aria-current="page"' : ""}>All research</a></li>`,
          ...categories.map(
            (c) =>
              `<li><a class="blog-chip" href="${escapeAttr(buildHref(c.slug))}"${activeSlug === c.slug ? ' aria-current="page"' : ""}>${escapeHtml(c.name)}<span class="blog-count">${escapeHtml(String(c.articleCount ?? 0))}</span></a></li>`,
          ),
        ]
      : [
          `<li><span class="blog-chip"${activeSlug === null ? ' aria-current="page"' : ""}>All research</span></li>`,
          ...categories.map(
            (c) =>
              `<li><span class="blog-chip"${activeSlug === c.slug ? ' aria-current="page"' : ""}>${escapeHtml(c.name)}<span class="blog-count">${escapeHtml(String(c.articleCount ?? 0))}</span></span></li>`,
          ),
        ];
  return `<ul class="blog-chips" aria-label="Research categories">${items.join("")}</ul>`;
}

function renderCard(article: BlogArticleSummary, featured = false, mode: ShellMode = "legacy"): string {
  const primaryCategory = article.categories[0];
  // v50 cards link articles at /community/:slug; the category chip has no v50
  // route (plain text). Legacy keeps the Phase 1 links byte-exactly.
  const chip = primaryCategory
    ? mode === "legacy"
      ? `<a class="chip" href="/blog/category/${escapeAttr(primaryCategory.slug)}">${escapeHtml(primaryCategory.name)}</a>`
      : `<span class="chip">${escapeHtml(primaryCategory.name)}</span>`
    : "";
  const excerpt = article.excerpt ? `<p class="blog-card-excerpt">${escapeHtml(article.excerpt)}</p>` : "";
  const meta = `${article.authorDisplayName} · ${formatDate(article.publishedAt)}`;
  return `<article class="blog-card${featured ? " blog-card-featured" : ""}">
  ${chip}
  <h3 class="blog-card-title"><a href="${mode === "legacy" ? "/blog" : "/community"}/${escapeAttr(article.slug)}">${escapeHtml(article.title)}</a></h3>
  ${excerpt}
  <p class="blog-card-meta">${escapeHtml(meta)}</p>
</article>`;
}

export interface BlogListPageProps {
  data: BlogListResult;
  categories: BlogCategory[];
  activeCategory?: string | null;
  activeTag?: string | null;
  tagName?: string | null;
  heading?: string;
}

export function renderBlogListPage(props: BlogListPageProps, mode: ShellMode = "v50"): string {
  const { data, categories } = props;
  // Routing note: after the URL move this page only renders under legacy
  // (V50_SHELL=off) via handleBlogList; the v50 default keeps its links on
  // the moved /community destinations so no v50 render emits an /blog href.
  const base = mode === "legacy" ? "/blog" : "/community";
  const filters = data.filters;
  const activeCategory = props.activeCategory ?? filters.category ?? null;
  const activeTag = props.activeTag ?? filters.tag ?? null;
  const q = filters.q ?? "";
  const page = data.pagination.page;
  const heading = props.heading ?? "Research notes from the Essex archive";
  const description =
    "Public research notes, source-led studies and learning guides published by Essex Family Research.";
  const showFeatured = page === 1 && !activeCategory && !activeTag && !q && data.articles.length > 0;
  const featured = showFeatured ? data.articles[0] : null;
  const rest = showFeatured ? data.articles.slice(1) : data.articles;

  const hiddenFilters =
    (activeCategory ? `<input type="hidden" name="category" value="${escapeAttr(activeCategory)}">` : "") +
    (activeTag ? `<input type="hidden" name="tag" value="${escapeAttr(activeTag)}">` : "");
  const searchForm = `<form class="blog-search" method="get" action="${base}" role="search">
      ${hiddenFilters}
      <div class="wall-field">
        <label for="blog-q">Search research titles and summaries</label>
        <input id="blog-q" name="q" type="search" maxlength="100" value="${escapeAttr(q)}" placeholder="e.g. wills, parish maps">
      </div>
      <button class="btn btn--primary" type="submit">Search</button>
    </form>`;

  const categoryHref = (slug: string | null) =>
    slug
      ? mode === "legacy"
        ? `/blog/category/${encodeURIComponent(slug)}`
        : base
      : base;
  const chips = renderCategoryLinks(categories, activeCategory, categoryHref, mode);

  const activeFilterNotes: string[] = [];
  if (activeTag) activeFilterNotes.push(`tag “${escapeHtml(props.tagName ?? activeTag)}”`);
  if (q) activeFilterNotes.push(`search “${escapeHtml(q)}”`);

  const featuredSection = featured
    ? `<section class="page-section section--cream" aria-labelledby="featured-heading">
  <div class="wrap">
    <div class="section-head"><h2 id="featured-heading">Featured research</h2></div>
    <div class="blog-featured-hero">${renderCard(featured, true, mode)}</div>
  </div>
</section>`
    : "";

  const latestTitle = activeFilterNotes.length > 0 ? `Results for ${activeFilterNotes.join(" and ")}` : "Latest research";
  const listHtml =
    rest.length > 0
      ? `<div class="blog-grid">${rest.map((a) => renderCard(a, false, mode)).join("")}</div>`
      : featured
        ? `<p class="blog-empty">More published research will appear here as it is released.</p>`
        : `<div class="blog-empty"><p>No published research matches this view yet.</p><p><a href="${base}">Clear filters and view all research</a></p></div>`;

  const paginationLinks: string[] = [];
  const baseParams = (p: number) => {
    const params = new URLSearchParams();
    if (p > 1) params.set("page", String(p));
    if (activeCategory) params.set("category", activeCategory);
    if (activeTag) params.set("tag", activeTag);
    if (q) params.set("q", q);
    const qs = params.toString();
    return `${base}${qs ? `?${qs}` : ""}`;
  };
  if (data.pagination.hasPrev) {
    paginationLinks.push(`<a class="btn btn--secondary" rel="prev" href="${escapeAttr(baseParams(page - 1))}">Newer</a>`);
  }
  if (data.pagination.hasNext) {
    paginationLinks.push(`<a class="btn btn--secondary" rel="next" href="${escapeAttr(baseParams(page + 1))}">Older</a>`);
  }
  const pagination =
    data.pagination.totalPages > 1
      ? `<nav class="blog-pagination" aria-label="Pagination">
      <span class="blog-card-meta">Page ${escapeHtml(String(page))} of ${escapeHtml(String(data.pagination.totalPages))} · ${escapeHtml(String(data.pagination.total))} published</span>
      <span class="blog-pagination-links">${paginationLinks.join("")}</span>
    </nav>`
      : "";

  return renderBlogShell(
    {
      title: activeTag ? `Tag: ${props.tagName ?? activeTag}` : activeCategory ? categories.find((c) => c.slug === activeCategory)?.name ?? "Category" : "Research blog",
      description,
      path:
        !q && page === 1 && mode === "legacy"
          ? activeCategory
            ? `/blog/category/${activeCategory}`
            : activeTag
              ? `/blog/tag/${activeTag}`
              : base
          : base,
      main: `<section class="page-section section--bg blog-hero">
  <div class="wrap">
    <p class="kicker">Public research blog</p>
    <h1>${escapeHtml(heading)}</h1>
    <p class="section-intro">${escapeHtml(description)} Every article here is approved by the owner and published as public.</p>
    ${searchForm}
    ${chips}
  </div>
</section>
${featuredSection}
<section class="page-section section--tile" aria-labelledby="latest-heading">
  <div class="wrap">
    <div class="section-head"><h2 id="latest-heading">${latestTitle}</h2></div>
    ${listHtml}
    ${pagination}
  </div>
</section>`,
    },
    mode,
  );
}

/** Defense-in-depth URL check for citation links (DB CHECK + write validation also apply). */
function safeCitationUrl(raw: string | null): string | null {
  if (!raw || raw.length > 2048 || /[\u0000-\u001F\u007F-\u009F\s]/.test(raw)) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Exported (additive, Phase 8) so Article Preview / Export reuse the exact
 * reader bibliography markup instead of drawing a second version. */
export function renderCitations(citations: BlogCitation[], style: CitationStyle = DEFAULT_CITATION_STYLE): string {
  if (citations.length === 0) return "";
  const items = citations
    .map((c) => {
      const safeUrl = safeCitationUrl(c.sourceUrl);
      const link = safeUrl
        ? ` <a href="${escapeAttr(safeUrl)}" rel="noopener noreferrer">${escapeHtml(safeUrl)}</a>`
        : c.sourceUrl
          ? ` <span>${escapeHtml(c.sourceUrl)}</span>`
          : "";
      const locator = c.locator ? `<span> — ${escapeHtml(c.locator)}</span>` : "";
      return `<li><span>${escapeHtml(c.sourceTitle)}</span>${locator}${link}</li>`;
    })
    .join("");
  // Phase 6: EssexFR compact renders the condensed bibliography list;
  // numbered keeps the Phase 4 markup byte-identically.
  const compact = style === "essexfr-compact";
  return `<section class="blog-section-card" aria-labelledby="sources-heading">
    <h2 id="sources-heading">${compact ? "References" : "Sources"}</h2>
    <ol class="blog-citations${compact ? " blog-citations--compact" : ""}">${items}</ol>
  </section>`;
}

function renderTaxonomyLinks(
  items: BlogTaxonomy[],
  kind: "category" | "tag",
  mode: ShellMode = "v50",
): string {
  if (items.length === 0) return "";
  const base = kind === "category" ? "/blog/category/" : "/blog/tag/";
  return `<ul class="blog-tags" aria-label="${kind === "category" ? "Categories" : "Tags"}">${items
    .map((t) =>
      mode === "legacy"
        ? `<li><a class="blog-chip" href="${base}${escapeAttr(t.slug)}">${escapeHtml(t.name)}</a></li>`
        : `<li><span class="blog-chip">${escapeHtml(t.name)}</span></li>`,
    )
    .join("")}</ul>`;
}

/** Cover dimensions decoded at upload; only a positive integer is usable. */
function positiveDimension(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.trunc(value) : null;
}

/** First /media/<uuid> image in the body: the article's social card image. */
function firstBodyImage(bodyMarkdown: string): { src: string; alt: string } | null {
  const match = /!\[([^\]]*)\]\((\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\)/.exec(
    bodyMarkdown,
  );
  if (!match) return null;
  return { src: match[2], alt: match[1] };
}

export interface BlogArticlePageOptions {
  mode?: ShellMode;
  /**
   * Absolute origin for og:image URLs — the REQUEST origin, so crawlers can
   * fetch the image right now (preview origin pre-cutover, canonical after).
   */
  origin?: string;
  /** Other published articles (any order) for the Related Articles block. */
  related?: readonly RelatedArticle[];
  /** Signed-in dashboard user → dashboard shell (contract §Integrator). */
  dashboard?: DashboardUser | null;
}

function articleJsonLd(options: {
  canonical: string;
  title: string;
  description: string;
  image: SeoImage | null;
  /** null = a non-public (shared) post: datePublished is omitted, never faked. */
  publishedAt: string | null;
  updatedAt: string;
  authorName: string;
  categoryNames: readonly string[];
  categoryName: string | null;
  categorySlug: string | null;
  path: string;
}): object[] {
  // v50-only (legacy renders no JSON-LD): breadcrumb items follow the moved
  // URLs — Home › Discover › (category, no dedicated v50 route) › article.
  const crumbs: Array<{ "@type": string; position: number; name: string; item?: string }> = [
    { "@type": "ListItem", position: 1, name: "Home", item: HOME_HREF },
    { "@type": "ListItem", position: 2, name: "Discover", item: `${CANONICAL_ORIGIN}/community` },
  ];
  if (options.categoryName !== null && options.categorySlug !== null) {
    crumbs.push({
      "@type": "ListItem",
      position: 3,
      name: options.categoryName,
    });
  }
  crumbs.push({
    "@type": "ListItem",
    position: crumbs.length + 1,
    name: options.title,
    item: options.canonical,
  });
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs,
  };
  const post: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": options.canonical,
    mainEntityOfPage: { "@type": "WebPage", "@id": options.canonical },
    headline: options.title,
    description: options.description,
    inLanguage: "en-GB",
    dateModified: options.updatedAt,
    author: { "@type": "Person", name: options.authorName },
    publisher: {
      "@type": "Organization",
      name: "Essex Family Research",
      logo: { "@type": "ImageObject", url: `${CANONICAL_ORIGIN}/logo-wood.svg` },
    },
  };
  // Published posts carry datePublished; a non-public (shared) post has no
  // public date and never gets a fabricated one (brief discover-sync).
  if (options.publishedAt) post.datePublished = options.publishedAt;
  if (options.image) post.image = [options.image.url];
  if (options.categoryNames.length > 0) post.articleSection = [...options.categoryNames];
  return [post, breadcrumb];
}

export function renderBlogArticlePage(
  data: BlogArticleDetail,
  options: BlogArticlePageOptions | ShellMode = {},
): string {
  const opts: BlogArticlePageOptions = typeof options === "string" ? { mode: options } : options;
  const mode = opts.mode ?? "v50";
  // V501-R8: legacy (V50_SHELL=off) must stay byte-identical to main
  // 313f043 (rollback.test.ts golden) — all polish applies to v50 only.
  const legacy = mode === "legacy";
  const origin = opts.origin ?? CANONICAL_ORIGIN;
  const { article, citations, categories, tags } = data;
  const minutes = readingTime(article.bodyMarkdown);
  const fallbackDescription = `Research note by ${article.authorDisplayName} on Essex Family Research.`;
  // Design: "public renderer meta description reads revision SEO/excerpt for
  // member slugs, with curated override for curated slugs" — the revision's
  // seo_description (surfaced by the studio reads) wins over the excerpt;
  // an approved curated card still overrides everything.
  const revisionSeo =
    typeof article.seoDescription === "string" && article.seoDescription.trim() !== ""
      ? article.seoDescription.trim()
      : null;
  const description = legacy
    ? article.excerpt ?? fallbackDescription
    : seoForSlug(article.slug)?.description ?? revisionSeo ?? article.excerpt ?? fallbackDescription;
  const published = formatDate(article.publishedAt);
  const updated = formatDate(article.updatedAt);
  // v50 blog mode: image+caption pairs → figure components; curated first-
  // occurrence term popovers; live reference links; normalised headings
  // (brief §2/§3/§4/§6). Legacy renders the plain Phase 1 body.
  const bodyHtml = legacy
    ? renderMarkdown(article.bodyMarkdown)
    : renderMarkdown(article.bodyMarkdown, {
        figures: true,
        adaptiveFigureLayout: true,
        terms: termsForSlug(article.slug),
        autolink: true,
        normalizeHeadings: true,
        endMatterStyle: true,
        // Community WebP cutover: figures (and term-popover thumbs) serve the
        // approved 1600-class WebP over the same-origin /media/community/
        // allowlisted route; dims are the MEASURED WebP dims. CSP unchanged.
        figureDimensions: FIGURE_DIMS_BY_MEDIA_ID,
        imageSrcMap: MEDIA_SRC_BY_ID,
      });

  const firstImage = legacy ? null : firstBodyImage(article.bodyMarkdown);
  const seoDimensions = seoForSlug(article.slug)?.ogImage;
  // Social card priority (V50-04 fix round 2, D4):
  //   1. the approved `<slug>-og-1200x630.webp` on public-media for a curated
  //      slug — ABSOLUTE URL (crawlers fetch off-origin; page CSP governs only
  //      in-page images) with its real 1200x630 dims;
  //   2. the article's APPROVED COVER (`public_read.article.cover_media_id`,
  //      surfaced by the studio reads as `coverMediaId`) with the dimensions
  //      decoded at upload — a member's card used to fall back to the first
  //      inline body image, which is the wrong picture whenever the author set
  //      a cover, and emitted NO og:image at all for a cover-only article;
  //   3. the first body image (no cover set).
  // og:image:alt follows the chosen image. Legacy (V50_SHELL=off) keeps its
  // byte-identical Phase 1 behaviour: no social image at all.
  const ogUrl = legacy ? null : ogWebpUrl(article.slug);
  const coverId =
    !legacy && typeof article.coverMediaId === "string" && article.coverMediaId.length > 0
      ? article.coverMediaId
      : null;
  const coverWidth = positiveDimension(article.coverWidth);
  const coverHeight = positiveDimension(article.coverHeight);
  const coverAlt =
    typeof article.coverAlt === "string" && article.coverAlt.trim() !== ""
      ? article.coverAlt.trim()
      : null;
  const image: SeoImage | null =
    ogUrl !== null && seoDimensions !== undefined && seoDimensions !== null
      ? {
          url: ogUrl,
          width: seoDimensions.width,
          height: seoDimensions.height,
          alt: coverAlt ?? (firstImage?.alt || undefined),
        }
      : coverId !== null
        ? {
            url: `${origin}/media/${coverId}`,
            ...(coverWidth !== null ? { width: coverWidth } : {}),
            ...(coverHeight !== null ? { height: coverHeight } : {}),
            alt: coverAlt ?? (firstImage?.alt || undefined),
          }
        : firstImage !== null
          ? {
              url: `${origin}${firstImage.src}`,
              width: seoDimensions?.width,
              height: seoDimensions?.height,
              alt: firstImage.alt || undefined,
            }
          : null;

  // Article URLs moved to /community/:slug in v50 (canonical/og:url follow
  // `path`); legacy (V50_SHELL=off) keeps /blog/:slug byte-identically.
  const base = legacy ? "/blog" : "/community";
  const path = `${base}/${article.slug}`;
  const canonical = `${CANONICAL_ORIGIN}${path}`;

  // Breadcrumb (v50): Home › Discover › (category) › title — chevron, gray,
  // no eyebrow repeat. Legacy keeps the Phase 1 crumb list byte-exactly.
  const crumbs: Array<{ label: string; href?: string }> = legacy
    ? [{ label: "Blog", href: "/blog" }]
    : [
        { label: "Home", href: HOME_HREF },
        { label: "Discover", href: "/community" },
      ];
  if (categories[0]) {
    crumbs.push(
      legacy
        ? { label: categories[0].name, href: `/blog/category/${categories[0].slug}` }
        // v50 has no /blog/category routes: plain text crumb, no dead link.
        : { label: categories[0].name },
    );
  }
  crumbs.push({ label: article.title });

  const relatedHtml = legacy ? "" : renderRelatedArticles(opts.related ?? []);
  const jsonLd = legacy
    ? undefined
    : articleJsonLd({
        canonical,
        title: article.title,
        description,
        image,
        publishedAt: article.publishedAt,
        updatedAt: article.updatedAt,
        authorName: article.authorDisplayName,
        categoryNames: categories.map((c) => c.name),
        categoryName: categories[0]?.name ?? null,
        categorySlug: categories[0]?.slug ?? null,
        path,
      });

  return renderBlogShell(
    {
      title: article.title,
      description,
      path,
      type: "article",
      publishedAt: article.publishedAt,
      updatedAt: article.updatedAt,
      image,
      tags: legacy ? undefined : [...categories, ...tags].map((t) => t.name),
      jsonLd,
      dashboard: opts.dashboard ?? null,
      main: `<article class="page-section section--bg blog-hero">
  <div class="wrap">
    <div class="blog-article">
      ${renderBreadcrumb(crumbs)}
      ${legacy ? `<p class="kicker">Research note</p>\n      ` : ""}<h1>${escapeHtml(article.title)}</h1>
      <p class="blog-article-meta">
        <span>${escapeHtml(article.authorDisplayName)}</span>
        ${published ? `<span>Published <time datetime="${escapeAttr(article.publishedAt ?? "")}">${escapeHtml(published)}</time></span>` : ""}
        ${updated && updated !== published ? `<span>Updated <time datetime="${escapeAttr(article.updatedAt)}">${escapeHtml(updated)}</time></span>` : ""}
        <span>${escapeHtml(String(minutes))} min read</span>
      </p>
      ${legacy ? "" : `<p class="standfirst">${escapeHtml(description)}</p>\n      `}${renderTaxonomyLinks([...categories, ...tags], "category", mode)}
      <div class="blog-body">${bodyHtml}</div>
      ${renderCitations(citations, legacy ? DEFAULT_CITATION_STYLE : citationStyleFromMarkdown(article.bodyMarkdown))}${
        relatedHtml === "" ? "" : `
      ${relatedHtml}`}
      <p style="margin-top: 28px;"><a class="blog-back" href="${base}">← Back to all research</a></p>
    </div>
  </div>
</article>`,
    },
    mode,
  );
}

export function renderBlogErrorPage(kind: "not_found" | "unavailable", mode: ShellMode = "v50"): string {
  const title = kind === "not_found" ? "Article not found" : "Blog temporarily unavailable";
  const message =
    kind === "not_found"
      ? "That research note does not exist or is not public."
      : "The public research blog cannot be reached right now. Nothing private is shown.";
  const base = mode === "legacy" ? "/blog" : "/community";
  return renderBlogShell(
    {
      title,
      description: message,
      path: base,
      main: `<section class="page-section section--bg blog-hero">
  <div class="wrap">
    <p class="kicker">Public research blog</p>
    <h1>${escapeHtml(title)}</h1>
    <p class="section-intro" role="status">${escapeHtml(message)}</p>
    <p style="margin-top: 24px;"><a class="btn btn--secondary" href="${base}">Back to the blog</a></p>
  </div>
</section>`,
    },
    mode,
  );
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Sitemap with canonical production URLs only (public pages/articles). */
export function renderSitemapXml(articles: BlogArticleSummary[]): string {
  const urls: Array<{ loc: string; lastmod?: string }> = [{ loc: `${CANONICAL_ORIGIN}/community` }];
  for (const a of articles) urls.push({ loc: `${CANONICAL_ORIGIN}/community/${a.slug}`, lastmod: a.updatedAt });
  const entries = urls
    .map((u) => {
      const lastmod = u.lastmod ? `<lastmod>${xmlEscape(u.lastmod)}</lastmod>` : "";
      return `  <url><loc>${xmlEscape(u.loc)}</loc>${lastmod}</url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
}

export const PREVIEW_ROBOTS_TXT = "User-agent: *\nDisallow: /\n";

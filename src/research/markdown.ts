// Safe, dependency-free markdown renderer for research notes.
//
// Security contract (OpenSpec establish-research-publishing-pipeline, PP-03):
//   * Author-supplied raw HTML is NEVER echoed: every text segment is HTML-
//     escaped, so literal tags render as text. The backend additionally rejects
//     raw HTML at write time (empty HTML allowlist).
//   * Only a fixed allowlist of tags is emitted: h2–h6, p, br, ul, ol, li,
//     blockquote, pre, code, strong, em, a, img, sup plus (blog mode only)
//     figure / button / popover spans — all built from escaped text.
//   * Link targets must be absolute http(s) URLs; image targets must be
//     same-origin /media/<uuid> paths (no external image hosts). Anything
//     else (javascript:, data:, relative paths, credentials) degrades to text.
//   * External links carry rel="noopener noreferrer"; images use
//     referrerpolicy="no-referrer" and loading="lazy".
// This module is the canonical renderer for the Wall preview and the public
// blog (change 3 must reuse it; behaviour is pinned by XSS corpus tests).
//
// Blog polish (2026-12-27), all OPT-IN via MarkdownOptions so the Wall output
// stays byte-identical unless asked:
//   * figures: an image paragraph immediately followed by its italic caption
//     paragraph (`Title — description. Photo: Author, licence, via Wikimedia
//     Commons (url)`) becomes a <figure> that alternates left/right: image
//     with a title-only overlay by default; a white IMAGE DETAILS popover
//     opens below the image on hover/focus/touch (JS lives in blog script).
//     Caption data (including the article-01 `from_the_eat` source-URL typo,
//     corrected here to `from_the_east`) moves into the popover, so no
//     italic caption renders under the image any more.
//   * terms: the FIRST occurrence of each curated term in body prose gets a
//     dotted burgundy trigger + popover (kicker/serif title/plain-English
//     explanation/optional article thumbnail/“Read more →”). Headings,
//     captions, code and the end matter (Editorial verification notes /
//     Independent supporting sources) are never tagged, and terms absent
//     from the body are simply not rendered.
// Always-on additions: bare http(s) URLs autolink (references become live
// links), `[n]` reference markers render as a burgundy <sup>, and heading
// levels normalise so a document whose lowest heading is `##` starts at h2
// (no h1→h3 hierarchy skips for axe heading-order).

import {
  EDITOR_ALIGNS,
  EDITOR_FONT_SIZES,
  EDITOR_FONT_STACKS,
  EDITOR_HIGHLIGHT_HEX,
  EDITOR_INDENT_PX,
  EDITOR_LINE_HEIGHTS,
  EDITOR_TEXT_COLOR_HEX,
} from "../editor/format";
import {
  citationStyleFromMarkdown,
  decodeNotesPayload,
  DEFAULT_CITATION_STYLE,
  NOTES_DIRECTIVE_RE,
  NOTE_REF_RE,
  type CitationStyle,
} from "../editor/references";
import {
  noteRefHtml,
  parseResearchBlockPayload,
  renderNotesSectionHtml,
  renderResearchBlockHtml,
  RESEARCH_BLOCK_LINE_RE,
} from "../editor/research-blocks";
import {
  parseDocMarker,
  parseFigureMarker,
  parseTableMarker,
  restoreLiteralMarkers,
  type ParsedTableBlock,
} from "../editor/editorial";

export interface ArticleTerm {
  /** Stable id (used for popover DOM ids). */
  id: string;
  /** Exact variants to find, case-insensitive, word-boundary checked. */
  variants: readonly string[];
  kicker: "TERM" | "PLACE" | "PERSON";
  /** Serif popover title (canonical wording approved by Muse Spark). */
  title: string;
  /** 1–2 plain-English sentences (meaning unchanged from the article). */
  explanation: string;
  /** “Read more →” target — the article's recorded source. */
  sourceUrl: string;
  /** Which of the article's two figures to show as thumbnail (0 | 1). */
  thumbIndex?: 0 | 1;
}

export interface MarkdownOptions {
  /** Blog article bodies: image + caption pairs become <figure> components. */
  figures?: boolean;
  /**
   * Choose a wide, centred figure when the prose following an image is too
   * short to make a useful wrapped column. Blog articles opt in; the Wall and
   * existing plain figure callers retain their fixed alternating layout.
   */
  adaptiveFigureLayout?: boolean;
  /** Curated first-occurrence term popovers for this article. */
  terms?: readonly ArticleTerm[];
  /** Bare http(s) URLs become links; `[n]` renders as a burgundy <sup>. */
  autolink?: boolean;
  /** Real pixel dimensions keyed by /media/<uuid> → width/height attrs. */
  figureDimensions?: Readonly<Record<string, { width: number; height: number }>>;
  /**
   * `/media/<uuid>` id → same-origin src, used for the 20 approved community
   * WebP images (`/media/community/<file>.webp`, allowlisted proxy route —
   * CSP `img-src 'self'` stays untouched). Ids NOT in the map keep their
   * original `/media/<uuid>` src byte-for-byte, so unmapped articles,
   * legacy mode and every existing fixture render unchanged.
   */
  imageSrcMap?: Readonly<Record<string, string>>;
  /** Normalise heading levels so the document's lowest heading renders h2. */
  normalizeHeadings?: boolean;
  /**
   * QA polish round 2: style the end-matter (references) headings — a
   * letterspaced burgundy kicker above a compact serif `.ref-h` heading.
   * Opt-in so legacy/Wall output stays byte-identical.
   */
  endMatterStyle?: boolean;
}

export interface ParsedFigure {
  src: string;
  alt: string;
  title: string;
  description: string;
  author: string;
  licence: string;
  url: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHttpUrl(raw: string): string | null {
  const value = raw.trim();
  if (value.length === 0 || value.length > 2048) return null;
  if (/[\u0000-\u001F\u007F-\u009F\s]/.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Images are same-origin private media only (no external image hosts). */
function safeImageUrl(raw: string): string | null {
  const value = raw.trim();
  if (/^\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) return value;
  return null;
}

/* -------------------------------------------------------------------------
 * Caption grammar: `Title — description. Photo: Author, licence, via
 * Wikimedia Commons (url)` (description optional). Returns null when the
 * line does not fit — the caller then falls back to the old paragraph pair.
 * ---------------------------------------------------------------------- */

const CAPTION_TYPOS: ReadonlyArray<readonly [RegExp, string]> = [
  // Article 01: `from_the_eat` → `from_the_east` (percent-encoded + raw).
  [/the%5Feat/gi, "the%5Feast"],
  [/from_the_eat/g, "from_the_east"],
  // Three captions store the filename's `_(` as a bare `%28` (the underscore
  // was dropped in transcription) — Commons 404s both forms; the verified
  // file pages use `Castle_(…)` / `Street_(…)`. Decode to literal parens,
  // restoring the dropped underscore.
  [/(?<![%_])%28/g, "_("],
  [/%28/g, "("],
  [/%29/g, ")"],
];

function fixCaptionUrl(url: string): string {
  let out = url;
  for (const [pattern, replacement] of CAPTION_TYPOS) out = out.replace(pattern, replacement);
  return out;
}

export function parseImageCaption(caption: string): ParsedFigure | null {
  const marker = ". Photo: ";
  const splitAt = caption.indexOf(marker);
  if (splitAt < 0) return null;
  const subject = caption.slice(0, splitAt).trim();
  const credit = caption.slice(splitAt + marker.length).trim();
  const via = /^(.*), via Wikimedia Commons \((https?:\/\/[^())\s]+)\)$/.exec(credit);
  if (!via || subject.length === 0) return null;
  const authorAndLicence = via[1];
  const lastComma = authorAndLicence.lastIndexOf(",");
  if (lastComma < 0) return null;
  const author = authorAndLicence.slice(0, lastComma).trim();
  const licence = authorAndLicence.slice(lastComma + 1).trim();
  if (author.length === 0 || licence.length === 0) return null;
  const dash = subject.indexOf(" — ");
  const title = (dash >= 0 ? subject.slice(0, dash) : subject).replace(/\.$/, "").trim();
  let description = dash >= 0 ? subject.slice(dash + 3).trim() : "";
  // The `. Photo:` split ate the description's sentence period — restore it.
  if (description.length > 0 && !/[.!?]$/.test(description)) description += ".";
  if (title.length === 0) return null;
  return {
    src: "",
    alt: "",
    title,
    description,
    author,
    licence,
    url: fixCaptionUrl(via[2]),
  };
}

/* -------------------------------------------------------------------------
 * Render state shared across blocks of one document
 * ---------------------------------------------------------------------- */

interface RenderState {
  options: MarkdownOptions;
  autolink: boolean;
  /** Phase 6 citation style declared by a {{efr:style|...}} directive. */
  citationStyle: CitationStyle;
  /** Phase 6 QA F2: count of decoded notes in the first notes directive. */
  notesCount: number;
  /** First notes directive already considered (duplicates are dropped). */
  notesEmitted: boolean;
  /** Parsed figures in document order (pre-scan; term thumbnails use it). */
  figures: ParsedFigure[];
  /** line index of each figure's image paragraph start → figures index. */
  figureAtLine: Map<number, number>;
  figureEmitted: number;
  usedTerms: Set<string>;
  /** False once end matter (verification notes / sources) starts. */
  termsEnabled: boolean;
  popoverSeq: number;
}

const END_MATTER_RE = /editorial verification notes|independent supporting sources/i;

const IMAGE_LINE_RE = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;
const CAPTION_LINE_RE = /^\*([^*\n]+)\*$/;

/** Pre-scan image+caption pairs so term popovers can thumbnail them early. */
function prescanFigures(source: string): { figures: ParsedFigure[]; figureAtLine: Map<number, number> } {
  const figures: ParsedFigure[] = [];
  const figureAtLine = new Map<number, number>();
  const lines = source.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    const image = IMAGE_LINE_RE.exec(lines[i]);
    if (!image) continue;
    const src = safeImageUrl(image[2]);
    if (!src) continue;
    let j = i + 1;
    while (j < lines.length && lines[j].trim() === "") j += 1;
    if (j >= lines.length) continue;
    const caption = CAPTION_LINE_RE.exec(lines[j].trim());
    if (!caption) continue;
    const parsed = parseImageCaption(caption[1]);
    if (!parsed) continue;
    parsed.src = src;
    parsed.alt = image[1];
    figureAtLine.set(i, figures.length);
    figures.push(parsed);
    i = j;
  }
  return { figures, figureAtLine };
}

/* -------------------------------------------------------------------------
 * Figure + term markup
 * ---------------------------------------------------------------------- */

/** The `/media/<uuid>` id behind a body image path, or "". */
function mediaIdOf(src: string): string {
  return src.startsWith("/media/") ? src.slice("/media/".length) : "";
}

/** Apply `imageSrcMap` (community WebP route) to an internal image src. */
function mappedImageSrc(src: string, state: RenderState): string {
  const mapped = state.options.imageSrcMap?.[mediaIdOf(src)];
  return mapped ?? src;
}

interface FigureVariant {
  alignment?: "left" | "right" | "full";
  wrap?: boolean;
  size?: "small" | "medium" | "large";
}

function figureHtml(
  figure: ParsedFigure,
  layout: "left" | "right" | "wide" | "full",
  state: RenderState,
  variant?: FigureVariant,
): string {
  state.popoverSeq += 1;
  const popId = `fig-pop-${state.popoverSeq}`;
  const description = figure.description
    ? `\n<span class="fig-d">${escapeHtml(restoreLiteralMarkers(figure.description))}</span>`
    : "";
  // Real dimensions reserve the correct box before the bytes arrive
  // (no zero-height collapse / layout jump on mobile).
  const dims = state.options.figureDimensions?.[mediaIdOf(figure.src)];
  const dimAttrs = dims ? ` width="${dims.width}" height="${dims.height}"` : "";
  // Phase 5: explicit layout tokens from the studio figure marker; absent for
  // legacy/alternating figures so their output stays byte-identical.
  const variantAttrs = variant
    ? `${variant.alignment ? ` data-efr-align="${variant.alignment}"` : ""}${
        variant.wrap === false ? ' data-efr-wrap="off"' : ""
      }${variant.size && variant.size !== "medium" ? ` data-efr-size="${variant.size}"` : ""}`
    : "";
  // QA F2: restore studio sentinel-escaped literal `{{efr` text before escaping.
  const altText = escapeHtml(restoreLiteralMarkers(figure.alt));
  const titleText = escapeHtml(restoreLiteralMarkers(figure.title));
  return `<figure class="fig fig--${layout}"${variantAttrs}>
<button type="button" class="fig-btn" aria-expanded="false" aria-controls="${popId}" aria-haspopup="dialog"><img src="${escapeHtml(
    mappedImageSrc(figure.src, state),
  )}" alt="${altText}"${dimAttrs} loading="lazy" referrerpolicy="no-referrer"><span class="fig-title" aria-hidden="true">${titleText}</span></button>
<span class="fig-pop" id="${popId}" role="dialog" aria-label="Image details" hidden>
<span class="fig-kicker">IMAGE DETAILS</span>
<span class="fig-h">${titleText}</span>${description}
<span class="fig-src">Source: <a href="${escapeHtml(
    figure.url,
  )}" rel="noopener noreferrer">${escapeHtml(restoreLiteralMarkers(`${figure.author}, ${figure.licence}, via Wikimedia Commons`))}</a></span>
</span>
</figure>`;
}

/**
 * A float needs enough following prose to make a second reading column. If
 * the next content is a heading, another figure, or a short paragraph, show
 * the image as a generous full-width editorial figure instead. This avoids
 * the stranded, empty column visible when every image is forced to float.
 */
function figureLayoutAfter(lines: readonly string[], start: number): "float" | "wide" {
  let i = start;
  const prose: string[] = [];
  // Count adjacent paragraphs, not just the first one: text naturally wraps
  // around a float across paragraph breaks.
  while (i < lines.length) {
    if (lines[i].trim() === "") {
      i += 1;
      continue;
    }
    if (
      /^(#{1,6})\s+/.test(lines[i]) ||
      IMAGE_LINE_RE.test(lines[i].trim()) ||
      /^```/.test(lines[i].trim()) ||
      /^>\s?/.test(lines[i]) ||
      /^\s*[-*+]\s+/.test(lines[i]) ||
      /^\s*\d+[.)]\s+/.test(lines[i])
    ) {
      break;
    }
    prose.push(lines[i].trim());
    i += 1;
  }
  return prose.join(" ").split(/\s+/).filter(Boolean).length < 55 ? "wide" : "float";
}

/**
 * Phase 5: escaped editorial table from the ASCII-only studio marker. Cells
 * are plain text (never markdown/inline HTML), and the wrapper is the
 * designed horizontal scroll region so wide tables never overflow the page.
 */
function tableHtml(table: ParsedTableBlock): string {
  const align = table.align !== "left" ? ` data-efr-align="${table.align}"` : "";
  // Phase 6 table templates (evidence-matrix / evidence-comparison) come from
  // the closed allowlist in editorial.ts; they only add styling hooks.
  const template = table.template;
  const templateAttr = template ? ` data-efr-template="${template}"` : "";
  const scrollClass = template ? `efr-table-scroll efr-table-scroll--${template}` : "efr-table-scroll";
  const tableClass = template ? `efr-table efr-table--${template}` : "efr-table";
  const caption = table.caption ? `<caption>${escapeHtml(table.caption)}</caption>` : "";
  const head = table.headerRow
    ? `<thead><tr>${table.rows[0]
        .map((cell) => `<th scope="col">${escapeHtml(cell)}</th>`)
        .join("")}</tr></thead>`
    : "";
  const bodyRows = table.headerRow ? table.rows.slice(1) : table.rows;
  const body = bodyRows.length
    ? `<tbody>${bodyRows
        .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`)
        .join("")}</tbody>`
    : "";
  return `<div class="${scrollClass}"${align}${templateAttr}><table class="${tableClass}"${templateAttr}>${caption}${head}${body}</table></div>`;
}

function termHtml(term: ArticleTerm, matched: string, state: RenderState): string {
  const popId = `tm-pop-${term.id}`;
  const thumb =
    term.thumbIndex !== undefined && state.figures[term.thumbIndex] !== undefined
      ? (() => {
          const fig = state.figures[term.thumbIndex];
          return `\n<span class="tm-thumb"><img src="${escapeHtml(mappedImageSrc(fig.src, state))}" alt="" loading="lazy" referrerpolicy="no-referrer"><span class="tm-credit">Photo: ${escapeHtml(
            `${fig.author}, ${fig.licence}`,
          )}</span></span>`;
        })()
      : "";
  return `<span class="tm"><button type="button" class="tm-btn" aria-expanded="false" aria-controls="${popId}" aria-haspopup="dialog">${escapeHtml(
    matched,
  )}</button><span class="tm-pop" id="${popId}" role="dialog" aria-label="${escapeHtml(
    term.title,
  )}" hidden>
<span class="tm-kicker">${escapeHtml(term.kicker)}</span>
<span class="tm-h">${escapeHtml(term.title)}</span>
<span class="tm-d">${escapeHtml(term.explanation)}</span>${thumb}
<a class="tm-more" href="${escapeHtml(term.sourceUrl)}" rel="noopener noreferrer">Read more →</a>
</span></span>`;
}

/* -------------------------------------------------------------------------
 * Inline pipeline: escape → images/links/strong/em → protected post-pass
 * (bare-URL autolink, `[n]` ref markers, first-occurrence term triggers).
 * The post-pass walks tag-vs-text segments so nothing ever matches inside a
 * tag, an href, an anchor or a code span.
 * ---------------------------------------------------------------------- */

/* -------------------------------------------------------------------------
 * Phase 4 safe formatting extensions
 *
 * Studio conversion emits two ASCII-only markers (never raw HTML):
 *   inline: {{efr|m=u,s;ff=georgia;fs=20;c=burgundy;hl=yellow|escaped text}}
 *   block:  {{efr:b|a=center;i=1;lh=1.5}} at the start of a block
 * Values are validated against the same closed token allowlists as the
 * editor and studio. Unknown keys/values are ignored; text stays escaped.
 * ---------------------------------------------------------------------- */

const INLINE_FORMAT_RE = /\{\{efr\|([^|{}]*)\|((?:\\[\s\S]|[^{}\\])*)\}\}/g;
const BLOCK_FORMAT_RE = /^\{\{efr:b\|([^|{}]*)\}\}/;
const ITEM_FORMAT_RE = /^\{\{efr:li\|([^|{}]*)\}\}/;
const INLINE_MARK_TAGS: Record<string, string> = { u: "u", s: "s", sub: "sub", sup: "sup" };
const INLINE_MARK_ORDER = ["u", "s", "sub", "sup"] as const;

function unescapeFormatBody(body: string): string {
  return body.replace(/\\([\\{}])/g, "$1");
}

function hasOwn(record: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

function parseInlineFormat(attrs: string): { marks: string[]; style: string } {
  const marks = new Set<string>();
  const styles: string[] = [];
  for (const part of attrs.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 1) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (key === "m") {
      for (const mark of value.split(",")) {
        if (mark in INLINE_MARK_TAGS) marks.add(mark);
      }
    } else if (key === "ff" && hasOwn(EDITOR_FONT_STACKS, value)) {
      styles.push(`font-family:${EDITOR_FONT_STACKS[value as keyof typeof EDITOR_FONT_STACKS]}`);
    } else if (key === "fs" && (EDITOR_FONT_SIZES as readonly string[]).includes(value)) {
      styles.push(`font-size:${value}px`);
    } else if (key === "c" && hasOwn(EDITOR_TEXT_COLOR_HEX, value)) {
      styles.push(`color:${EDITOR_TEXT_COLOR_HEX[value as keyof typeof EDITOR_TEXT_COLOR_HEX]}`);
    } else if (key === "hl" && hasOwn(EDITOR_HIGHLIGHT_HEX, value)) {
      styles.push(`background-color:${EDITOR_HIGHLIGHT_HEX[value as keyof typeof EDITOR_HIGHLIGHT_HEX]}`);
    }
  }
  return { marks: INLINE_MARK_ORDER.filter((mark) => marks.has(mark)), style: styles.join(";") };
}

function wrapInlineFormat(innerHtml: string, attrs: string): string {
  const parsed = parseInlineFormat(attrs);
  let out = innerHtml;
  for (let i = parsed.marks.length - 1; i >= 0; i -= 1) {
    const mark = parsed.marks[i];
    const tag = INLINE_MARK_TAGS[mark];
    out = `<${tag}>${out}</${tag}>`;
  }
  if (parsed.style.length > 0) {
    out = `<span style="${escapeHtml(parsed.style)}">${out}</span>`;
  }
  return out;
}

function parseBlockFormat(attrs: string): string {
  const styles: string[] = [];
  for (const part of attrs.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 1) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (key === "a" && (EDITOR_ALIGNS as readonly string[]).includes(value) && value !== "left") {
      styles.push(`text-align:${value}`);
    } else if (key === "i" && (value === "1" || value === "2" || value === "3")) {
      styles.push(`margin-left:${Number(value) * EDITOR_INDENT_PX}px`);
    } else if (key === "lh" && (EDITOR_LINE_HEIGHTS as readonly string[]).includes(value)) {
      styles.push(`line-height:${value}`);
    }
  }
  return styles.length > 0 ? ` style="${escapeHtml(styles.join(";"))}"` : "";
}

function extractBlockFormat(text: string): { style: string; rest: string } {
  const match = BLOCK_FORMAT_RE.exec(text);
  if (!match) return { style: "", rest: text };
  return { style: parseBlockFormat(match[1]), rest: text.slice(match[0].length) };
}

/** Per-list-item formatting marker (mixed line spacing, alignment, indent). */
function extractItemFormat(text: string): { style: string; rest: string } {
  const match = ITEM_FORMAT_RE.exec(text);
  if (!match) return { style: "", rest: text };
  return { style: parseBlockFormat(match[1]), rest: text.slice(match[0].length) };
}

interface ProtectedFormat {
  html: string;
  text: string;
  raw: string;
}

const FORMAT_PLACEHOLDER_RE = /\uE000([0-9]+)\uE001/g;
const AUTHOR_FORMAT_PLACEHOLDER_RE = /\uE000([0-9]+)\uE001/g;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Pick one private-use code point absent from the author input (skipping
 * U+E000/U+E001 used by internal placeholders and the studio literal-marker
 * sentinel). Pathological input containing every candidate gets a run longer
 * than the input, which cannot occur inside it.
 */
function pickFormatEscapeChar(input: string): string {
  for (let code = 0xe100; code <= 0xf8ff; code += 1) {
    const ch = String.fromCharCode(code);
    if (!input.includes(ch)) return ch;
  }
  for (let code = 0xf0000; code <= 0xffffd; code += 1) {
    const ch = String.fromCodePoint(code);
    if (!input.includes(ch)) return ch;
  }
  return "\uE100".repeat(input.length + 1);
}

/**
 * QA: author literal text that looks like an internal format placeholder
 * (`U+E000 <digits> U+E001`) must stay literal rather than being substituted
 * or stripped by restoreFormatHtml/restoreFormatText. Swap both delimiters
 * for an absent private-use escape char before markers are parsed, then
 * restore the exact literal sequence after all generated placeholders have
 * been resolved. The studio literal-marker sentinel `{{<U+E000>efr` is not
 * digits+U+E001, so it is untouched and still restored by restoreLiteralMarkers.
 */
function escapeAuthorFormatPlaceholders(input: string): {
  text: string;
  restore: (output: string) => string;
} {
  if (!/\uE000[0-9]+\uE001/.test(input)) {
    return { text: input, restore: (output) => output };
  }
  const marker = pickFormatEscapeChar(input);
  const text = input.replace(
    AUTHOR_FORMAT_PLACEHOLDER_RE,
    (_m, digits: string) => marker + digits + marker,
  );
  const re = new RegExp(
    escapeRegex(marker) + "([0-9]+)" + escapeRegex(marker),
    "g",
  );
  return { text, restore: (output) => output.replace(re, "\uE000$1\uE001") };
}

function restoreFormatText(input: string, formats: readonly ProtectedFormat[]): string {
  return input.replace(FORMAT_PLACEHOLDER_RE, (_m, i: string) => formats[Number(i)]?.text ?? "");
}

function restoreFormatHtml(input: string, formats: readonly ProtectedFormat[]): string {
  return input.replace(FORMAT_PLACEHOLDER_RE, (_m, i: string) => formats[Number(i)]?.html ?? "");
}

function renderInline(input: string, state: RenderState, allowTerms: boolean): string {
  // Protect Phase 4 formatting markers BEFORE code-span tokenisation: a
  // formatted run may itself contain backticks, and the marker body is not
  // markdown to be interpreted. The placeholder survives escaping/strong/em.
  // Author text that merely looks like a placeholder is escaped first.
  const authorLiteral = escapeAuthorFormatPlaceholders(input);
  const formats: ProtectedFormat[] = [];
  const protectedInput = authorLiteral.text
    .replace(INLINE_FORMAT_RE, (match, attrs: string, body: string) => {
      const text = escapeHtml(restoreLiteralMarkers(unescapeFormatBody(body)));
      const idx = formats.push({ html: wrapInlineFormat(text, attrs), text, raw: match }) - 1;
      return "\uE000" + idx + "\uE001";
    })
    // Phase 6 endnote marker `{{efr:note|N}}` → superscript anchor to the
    // notes block. QA F2: a dangling/out-of-range index (no matching note in
    // the document's first notes block) stays literal escaped text — never a
    // link to a missing anchor.
    .replace(NOTE_REF_RE, (match, n: string) => {
      const noteIndex = Number(n);
      if (noteIndex < 1 || noteIndex > state.notesCount) return match;
      const idx = formats.push({ html: noteRefHtml(noteIndex), text: match, raw: match }) - 1;
      return "\uE000" + idx + "\uE001";
    });
  // Tokenise code spans next so their content is never interpreted.
  const parts = protectedInput.split(/(`[^`\n]+`)/g);
  const out = parts
    .map((part) => {
      if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
        const inner = part
          .slice(1, -1)
          .replace(FORMAT_PLACEHOLDER_RE, (_m, i: string) => escapeHtml(formats[Number(i)]?.raw ?? ""));
        return `<code>${escapeHtml(restoreLiteralMarkers(inner))}</code>`;
      }
      return renderInlineNoCode(part, state, allowTerms, formats);
    })
    .join("");
  return authorLiteral.restore(out);
}

function renderInlineNoCode(
  input: string,
  state: RenderState,
  allowTerms: boolean,
  formats: readonly ProtectedFormat[],
): string {
  // Escape everything first, then apply a fixed set of inline patterns over
  // the escaped text. Because markup characters are already entities, no
  // author-controlled tag can survive.
  let out = escapeHtml(input);
  // Images: ![alt](url)
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (match, alt: string, url: string) => {
    const safe = safeImageUrl(url.replace(/&amp;/g, "&"));
    const safeAlt = restoreLiteralMarkers(restoreFormatText(alt, formats)); // never HTML inside alt=""
    if (!safe) return safeAlt; // external or unsafe image → plain alt text
    return `<img src="${escapeHtml(mappedImageSrc(safe, state))}" alt="${safeAlt}" loading="lazy" referrerpolicy="no-referrer">`;
  });
  // Links: [text](url)
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, text: string, url: string) => {
    const safe = safeHttpUrl(url.replace(/&amp;/g, "&").replace(FORMAT_PLACEHOLDER_RE, ""));
    if (!safe) return text;
    return `<a href="${escapeHtml(safe)}" rel="noopener noreferrer">${text}</a>`;
  });
  // Strong then emphasis.
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/__([^_]+)__/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  out = out.replace(/(^|[^_])_([^_\n]+)_/g, "$1<em>$2</em>");
  out = restoreFormatHtml(out, formats);
  // QA F2: literal author `{{efr` was sentinel-escaped at projection time and
  // is restored as visible escaped text only after every marker was parsed.
  out = restoreLiteralMarkers(out);
  // Protected post-pass over text-between-tags only (skipped entirely when
  // neither autolinking nor term tagging is on — byte-identical legacy output).
  if (!state.autolink && state.options.terms === undefined) return out;
  return postInline(out, state, allowTerms);
}

const TAG_SPLIT_RE = /(<[^>]+>)/g;
const URL_RE = /https?:\/\/[^\s<>"']+/g;
const REF_RE = /\[[0-9]{1,2}\]/;
const ALNUM_RE = /[A-Za-z0-9]/;

function autolinkHtml(rawUrl: string): { html: string; consumed: string } | null {
  let url = rawUrl;
  // Strip trailing HTML entities first (escaped `<https://x>` → `…&gt;`),
  // then trailing sentence punctuation.
  for (let guard = 0; guard < 3; guard += 1) {
    const stripped = url.replace(/&(?:[a-z]+|#\d+);$/i, "").replace(/[.,;:!?)\]]$/, "");
    if (stripped === url) break;
    url = stripped;
  }
  if (url.length === 0) return null;
  const safe = safeHttpUrl(url.replace(/&amp;/g, "&"));
  if (!safe) return null;
  return { html: `<a href="${escapeHtml(safe)}" rel="noopener noreferrer">${url}</a>`, consumed: url };
}

function findTermMatch(
  text: string,
  from: number,
  state: RenderState,
): { start: number; end: number; term: ArticleTerm } | null {
  if (!state.termsEnabled || state.options.terms === undefined) return null;
  let best: { start: number; end: number; term: ArticleTerm } | null = null;
  for (const term of state.options.terms) {
    if (state.usedTerms.has(term.id)) continue;
    for (const variant of term.variants) {
      if (variant.length === 0) continue;
      const lowerText = text.toLowerCase();
      const lowerVariant = variant.toLowerCase();
      let idx = lowerText.indexOf(lowerVariant, from);
      while (idx >= 0) {
        const before = idx > 0 ? text[idx - 1] : "";
        const after = idx + variant.length < text.length ? text[idx + variant.length] : "";
        const boundaryOk =
          (before === "" || !ALNUM_RE.test(before)) && (after === "" || !ALNUM_RE.test(after));
        if (boundaryOk) break;
        idx = lowerText.indexOf(lowerVariant, idx + 1);
      }
      if (idx < 0) continue;
      if (best === null || idx < best.start) best = { start: idx, end: idx + variant.length, term };
    }
  }
  return best;
}

function tokenizeText(text: string, state: RenderState, interactive: boolean): string {
  let out = "";
  let pos = 0;
  for (;;) {
    if (pos >= text.length) break;
    let candidate: { start: number; end: number; render: (slice: string) => string } | null = null;

    // Bare URL (interactive text only; never inside anchors/code).
    if (interactive && state.autolink) {
      URL_RE.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = URL_RE.exec(text)) !== null) {
        if (m.index < pos) continue;
        const built = autolinkHtml(m[0]);
        if (built === null) continue;
        candidate = {
          start: m.index,
          end: m.index + built.consumed.length,
          render: () => built.html,
        };
        break;
      }
    }

    // `[n]` reference marker.
    if (interactive && state.autolink) {
      REF_RE.lastIndex = 0;
      const m = REF_RE.exec(text.slice(pos));
      if (m && (candidate === null || pos + m.index < candidate.start)) {
        const start = pos + m.index;
        const end = start + m[0].length;
        const after = end < text.length ? text[end] : "";
        if (after !== "(") {
          const compact = state.citationStyle === "essexfr-compact";
          candidate = {
            start,
            end,
            render: (slice) =>
              `<sup class="refn${compact ? " refn--compact" : ""}">${compact ? slice.slice(1, -1) : slice}</sup>`,
          };
        }
      }
    }

    // First occurrence of a curated term (body prose only).
    if (interactive && allowTermsFor(state)) {
      const termMatch = findTermMatch(text, pos, state);
      if (termMatch && (candidate === null || termMatch.start < candidate.start)) {
        const { start, end, term } = termMatch;
        candidate = {
          start,
          end,
          render: (slice) => {
            state.usedTerms.add(term.id);
            return termHtml(term, slice, state);
          },
        };
      }
    }

    if (candidate === null) {
      out += text.slice(pos);
      break;
    }
    out += text.slice(pos, candidate.start);
    const slice = text.slice(candidate.start, candidate.end);
    out += candidate.render(slice);
    pos = candidate.end;
  }
  return out;
}

function allowTermsFor(state: RenderState): boolean {
  return state.termsEnabled && state.options.terms !== undefined;
}

function postInline(html: string, state: RenderState, allowTerms: boolean): string {
  const parts = html.split(TAG_SPLIT_RE);
  let out = "";
  let anchorDepth = 0;
  let codeDepth = 0;
  let text = "";
  const flush = () => {
    if (text.length > 0) {
      out += tokenizeText(text, state, allowTerms && anchorDepth === 0 && codeDepth === 0);
      text = "";
    }
  };
  for (const part of parts) {
    if (part.length === 0) continue;
    if (part.charCodeAt(0) === 60 /* < */ && part.endsWith(">")) {
      flush();
      out += part;
      if (/^<a[\s>]/.test(part)) anchorDepth += 1;
      else if (part === "</a>") anchorDepth = Math.max(0, anchorDepth - 1);
      else if (/^<code[\s>]/.test(part)) codeDepth += 1;
      else if (part === "</code>") codeDepth = Math.max(0, codeDepth - 1);
    } else {
      text += part;
    }
  }
  flush();
  return out;
}

/* -------------------------------------------------------------------------
 * Block renderer
 * ---------------------------------------------------------------------- */

/**
 * QA F2: notes count from the FIRST notes directive outside fenced code
 * blocks. Only this block renders (duplicates are ignored), so `note|N`
 * references can be bounds-checked against the anchors that really exist.
 */
function preScanNotes(lines: readonly string[]): string[] {
  let inFence = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (/^```/.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = NOTES_DIRECTIVE_RE.exec(trimmed);
    if (match) return decodeNotesPayload(match[1]);
  }
  return [];
}

export function renderMarkdown(markdown: string, options: MarkdownOptions = {}): string {
  const source = markdown.replace(/\r\n?/g, "\n").replace(/\u0000/g, "");
  const lines = source.split("\n");

  const scannedNotes = preScanNotes(lines);
  const state: RenderState = {
    options,
    autolink: options.autolink === true,
    citationStyle: citationStyleFromMarkdown(source) ?? DEFAULT_CITATION_STYLE,
    notesCount: scannedNotes.length,
    notesEmitted: false,
    figures: [],
    figureAtLine: new Map(),
    figureEmitted: 0,
    usedTerms: new Set(),
    termsEnabled: true,
    popoverSeq: 0,
  };
  if (options.figures === true) {
    const scanned = prescanFigures(source);
    state.figures = scanned.figures;
    state.figureAtLine = scanned.figureAtLine;
  }

  // Phase 5: a leading document theme/accent marker wraps the body in one
  // `.efr-doc` container. Documents without a marker render byte-identically.
  let docWrapAttrs = "";
  let startLine = 0;
  {
    let first = 0;
    while (first < lines.length && lines[first].trim() === "") first += 1;
    if (first < lines.length) {
      const marker = parseDocMarker(lines[first]);
      if (marker !== null) {
        if (marker.theme) docWrapAttrs += ` data-efr-theme="${marker.theme}"`;
        if (marker.accent) docWrapAttrs += ` data-efr-accent="${marker.accent}"`;
        startLine = first + 1;
      }
    }
  }

  // Heading levels: normalise so the document's lowest heading renders as h2
  // (articles use `##` throughout — mapping them to h3 skipped h2 entirely).
  let minHash = 7;
  for (const line of lines) {
    const m = /^(#{1,6})\s+/.exec(line);
    if (m && m[1].length < minHash) minHash = m[1].length;
  }
  const headingOffset =
    options.normalizeHeadings === true && minHash > 1 && minHash < 7 ? minHash - 1 : 0;

  const out: string[] = [];
  let i = startLine;

  while (i < lines.length) {
    const line = lines[i];

    // Phase 5: figure layout marker line immediately before its image caption pair.
    if (/^\{\{efr:fig\|/.test(line.trim())) {
      const figMarker = parseFigureMarker(line.trim());
      if (figMarker !== null) {
        let j = i + 1;
        while (j < lines.length && lines[j].trim() === "") j += 1;
        const image = j < lines.length ? IMAGE_LINE_RE.exec(lines[j].trim()) : null;
        let k = j + 1;
        while (k < lines.length && lines[k].trim() === "") k += 1;
        const captionMatch = k < lines.length ? CAPTION_LINE_RE.exec(lines[k].trim()) : null;
        const src = image ? safeImageUrl(image[2]) : null;
        const parsed = src && captionMatch ? parseImageCaption(captionMatch[1]) : null;
        if (image && src && parsed) {
          parsed.src = src;
          parsed.alt = image[1];
          const alignment = figMarker.alignment ?? "right";
          out.push(
            figureHtml(parsed, alignment, state, {
              alignment,
              wrap: figMarker.wrap,
              size: figMarker.size,
            }),
          );
          i = k + 1;
          continue;
        }
        // Valid marker without a following image+caption pair: drop the
        // marker line only; the following content renders normally.
        i += 1;
        continue;
      }
    }

    // Phase 5: editorial table block marker (escaped cells, designed scroll region).
    if (/^\{\{efr:table\|/.test(line.trim())) {
      const table = parseTableMarker(line.trim());
      if (table !== null) {
        out.push(tableHtml(table));
        i += 1;
        continue;
      }
    }

    // Fenced code block
    if (/^```/.test(line.trim())) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i].trim())) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      out.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
      continue;
    }

    // Blank line
    if (line.trim() === "") {
      i += 1;
      continue;
    }

    // Phase 6 directives: citation style, endnotes block, research blocks.
    // Directive lines never render as body text; malformed payloads are
    // dropped silently (the renderer never echoes the encoded payload).
    const trimmed = line.trim();
    if (
      trimmed.startsWith("{{efr:style|") ||
      trimmed.startsWith("{{efr:notes|") ||
      trimmed.startsWith("{{efr:rb|")
    ) {
      const rbMatch = RESEARCH_BLOCK_LINE_RE.exec(trimmed);
      if (rbMatch) {
        const block = parseResearchBlockPayload(rbMatch[1], rbMatch[2]);
        if (block) out.push(renderResearchBlockHtml(block));
        i += 1;
        continue;
      }
      const notesMatch = NOTES_DIRECTIVE_RE.exec(trimmed);
      if (notesMatch) {
        // QA F2: duplicate notes directives are ignored; only the first one
        // (already counted by preScanNotes) can render its anchors.
        if (!state.notesEmitted) {
          state.notesEmitted = true;
          const notes = decodeNotesPayload(notesMatch[1]);
          if (notes.length > 0) out.push(renderNotesSectionHtml(notes));
        }
        i += 1;
        continue;
      }
      if (trimmed === "{{efr:style|essexfr-compact}}" || trimmed === "{{efr:style|numbered}}") {
        i += 1;
        continue;
      }
      // Any other well-formed Phase 6 directive line (malformed payload,
      // unknown style) is dropped rather than echoed as body text.
      if (/^\{\{efr:(?:style|notes|rb)\|[^{}]*\}\}$/.test(trimmed)) {
        i += 1;
        continue;
      }
    }

    // Heading (normalised: lowest heading level in the document → h2, so the
    // page keeps a single h1 title and never skips a level)
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const rawLevel = heading[1].length;
      const level = Math.min(6, Math.max(2, rawLevel + 1 - headingOffset));
      const headingFormat = extractBlockFormat(heading[2].trim());
      const text = headingFormat.rest;
      const endMatter = END_MATTER_RE.test(text);
      if (endMatter) state.termsEnabled = false;
      // References headings (opt-in): burgundy letterspaced kicker above a
      // compact serif heading — CSS in BLOG_CSS (.ref-kicker / .ref-h).
      const kicker =
        endMatter && options.endMatterStyle === true
          ? `<span class="ref-kicker" aria-hidden="true">References</span>\n`
          : "";
      const cls = endMatter && options.endMatterStyle === true ? ` class="ref-h"` : "";
      out.push(`${kicker}<h${level}${cls}${headingFormat.style}>${renderInline(text, state, false)}</h${level}>`);
      i += 1;
      continue;
    }

    // Horizontal rule: skipped (design system forbids divider lines)
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      i += 1;
      continue;
    }

    // Blockquote
    if (/^>\s?/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quote.push(lines[i].replace(/^>\s?/, ""));
        i += 1;
      }
      const quoteFormat = extractBlockFormat(quote.join(" "));
      out.push(`<blockquote${quoteFormat.style}><p>${renderInline(quoteFormat.rest, state, true)}</p></blockquote>`);
      continue;
    }

    // Unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      let listStyle = "";
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        let itemText = lines[i].replace(/^\s*[-*+]\s+/, "");
        if (items.length === 0) {
          const listFormat = extractBlockFormat(itemText);
          listStyle = listFormat.style;
          itemText = listFormat.rest;
        }
        const itemFormat = extractItemFormat(itemText);
        itemText = itemFormat.rest;
        items.push(`<li${itemFormat.style}>${renderInline(itemText, state, true)}</li>`);
        i += 1;
      }
      out.push(`<ul${listStyle}>${items.join("")}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      let listStyle = "";
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        let itemText = lines[i].replace(/^\s*\d+[.)]\s+/, "");
        if (items.length === 0) {
          const listFormat = extractBlockFormat(itemText);
          listStyle = listFormat.style;
          itemText = listFormat.rest;
        }
        const itemFormat = extractItemFormat(itemText);
        itemText = itemFormat.rest;
        items.push(`<li${itemFormat.style}>${renderInline(itemText, state, true)}</li>`);
        i += 1;
      }
      out.push(`<ol${listStyle}>${items.join("")}</ol>`);
      continue;
    }

    // Paragraph: gather until blank line or another block starter.
    const para: string[] = [];
    const paraStart = i;
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^```/.test(lines[i].trim()) &&
      !/^(#{1,6})\s+/.test(lines[i]) &&
      !/^>\s?/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i])
    ) {
      para.push(lines[i].trim());
      i += 1;
    }

    // Figure: a lone image paragraph immediately followed (after blanks) by
    // its lone italic caption paragraph.
    const figureIndex = state.figureAtLine.get(paraStart);
    if (figureIndex !== undefined && para.length === 1) {
      let j = i;
      while (j < lines.length && lines[j].trim() === "") j += 1;
      const captionMatch = j < lines.length ? CAPTION_LINE_RE.exec(lines[j].trim()) : null;
      const fits =
        captionMatch !== null &&
        IMAGE_LINE_RE.test(para[0]) &&
        parseImageCaption(captionMatch[1]) !== null;
      if (fits) {
        i = j + 1;
        const side = state.figureEmitted % 2 === 0 ? "left" : "right";
        state.figureEmitted += 1;
        const layout = options.adaptiveFigureLayout === true && figureLayoutAfter(lines, i) === "wide" ? "wide" : side;
        out.push(figureHtml(state.figures[figureIndex], layout, state));
        continue;
      }
    }

    const joined = para.join(" ");
    const paraFormat = extractBlockFormat(joined);
    // A lone all-italic paragraph is a caption (fallback when not consumed by
    // a figure): still rendered, but never tagged with terms.
    const isCaption = para.length === 1 && CAPTION_LINE_RE.test(para[0]);
    out.push(`<p${paraFormat.style}>${renderInline(paraFormat.rest, state, !isCaption)}</p>`);
  }

  const html = out.join("\n");
  if (docWrapAttrs) return `<div class="efr-doc"${docWrapAttrs}>${html}</div>`;
  return html;
}

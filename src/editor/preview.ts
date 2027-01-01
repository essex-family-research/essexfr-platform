/**
 * Phase 8 — Full Article Preview (platform side).
 *
 * The preview is NOT a second HTML renderer: studio builds the working-copy
 * markdown with the SAME `buildMarkdown` used at submit, and this module
 * renders it through the platform reader pipeline (`renderMarkdown` with the
 * same options the public reader uses for member articles, plus the reader's
 * own `renderCitations` markup). What the author sees in Article Preview is
 * the reader output — title, byline, standfirst, body, figures, references
 * and bibliography — for the current UNSAVED working-copy snapshot.
 *
 * The only intentional difference from the public reader is the image
 * gateway: draft media is private, so `/media/<id>` points at the author's
 * `/api/editor/media/<id>` route instead of the public media route. It is
 * mapped through the renderer's own `imageSrcMap` option, never by string
 * patching rendered HTML.
 */

import { renderCitations } from "../blog/pages";
import type { BlogCitation } from "../blog/api";
import { escapeHtml } from "../design/components";
import { citationStyleFromMarkdown, type CitationStyle } from "./references";
import { renderMarkdown, type MarkdownOptions } from "../research/markdown";
import type {
  EditorImage,
  EditorSource,
  EditorTerm,
  SeoCheckReport,
} from "./types";

export interface PreviewCitation {
  citationId: string;
  marker: number;
  sourceTitle: string;
  sourceUrl: string | null;
  locator: string | null;
}

/** Studio `PreviewPayload` (editor/publishing.ts) as seen over the wire. */
export interface PreviewPayload {
  articleId: string;
  version: number;
  slug: string;
  status: string;
  visibility: string;
  requestedVisibility: string;
  title: string;
  summary: string;
  seoDescription: string;
  authorName: string;
  minutesRead: number;
  wordCount: number;
  bodyMarkdown: string;
  citations: PreviewCitation[];
  bibliography: EditorSource[];
  images: EditorImage[];
  terms: EditorTerm[];
  coverMediaId: string | null;
  facetIds: string[];
  categoryIds: string[];
  tags: string[];
  seo: SeoCheckReport;
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function arr<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/**
 * Renderer options identical to `renderBlogArticlePage` for a member article
 * (figures, adaptive layout, autolink `[n]` markers, normalised headings,
 * styled end matter). Curated-only reader extras (curated terms, community
 * WebP map + measured dims) do not apply to member slugs and stay omitted, so
 * the preview output matches the reader byte-for-byte except for the private
 * media gateway URLs.
 */
export function readerMarkdownOptions(images: readonly EditorImage[]): MarkdownOptions {
  const imageSrcMap: Record<string, string> = {};
  for (const image of images) {
    if (image && typeof image.mediaId === "string" && image.mediaId.length > 0) {
      imageSrcMap[image.mediaId] = `/api/editor/media/${encodeURIComponent(image.mediaId)}`;
    }
  }
  return {
    figures: true,
    adaptiveFigureLayout: true,
    autolink: true,
    normalizeHeadings: true,
    endMatterStyle: true,
    imageSrcMap,
  };
}

/** Payload citations → the reader's BlogCitation shape (same markup). */
export function readerCitations(payload: PreviewPayload): BlogCitation[] {
  return arr<PreviewCitation>(payload.citations).map((citation, index) => ({
    citationId: str(citation.citationId),
    sourceTitle: str(citation.sourceTitle),
    sourceUrl: typeof citation.sourceUrl === "string" ? citation.sourceUrl : null,
    locator: typeof citation.locator === "string" ? citation.locator : null,
    ordinal: typeof citation.marker === "number" ? citation.marker : index + 1,
  }));
}

/** Citation style the reader derives from the body markdown (Phase 6). */
export function previewCitationStyle(payload: PreviewPayload): CitationStyle {
  return citationStyleFromMarkdown(str(payload.bodyMarkdown));
}

/** Reader body HTML (figures / terms-free member output). */
export function renderPreviewBodyHtml(payload: PreviewPayload): string {
  return renderMarkdown(str(payload.bodyMarkdown), readerMarkdownOptions(arr<EditorImage>(payload.images)));
}

/**
 * Inner HTML of the preview article — the same children the reader renders
 * inside `.blog-article`: h1, meta line, standfirst, body, bibliography.
 * Every metadata string is escaped; body + citations come from the shared
 * safe renderers.
 */
export function renderPreviewFragment(payload: PreviewPayload): string {
  const title = str(payload.title);
  const authorName = str(payload.authorName);
  const summary = str(payload.summary);
  const seoDescription = str(payload.seoDescription);
  const standfirst = summary.trim() !== "" ? summary : seoDescription;
  const minutes = Math.max(1, Math.trunc(Number(payload.minutesRead)) || 1);
  const bodyHtml = renderPreviewBodyHtml(payload);
  // Phase 6 parity: the reader picks the bibliography style from the body's
  // citation-style directive (numbered default, EssexFR compact on request).
  const citationsHtml = renderCitations(readerCitations(payload), previewCitationStyle(payload));
  const metaParts = [
    `<span>${escapeHtml(authorName)}</span>`,
    `<span>${escapeHtml(String(minutes))} min read</span>`,
  ].join("");
  return `<h1>${escapeHtml(title.trim() === "" ? "Untitled article" : title)}</h1>
<p class="blog-article-meta">${metaParts}</p>
${standfirst.trim() !== "" ? `<p class="standfirst">${escapeHtml(standfirst)}</p>\n` : ""}<div class="blog-body">${bodyHtml}</div>
${citationsHtml}`;
}

/** Flat JSON body returned to the editor client by the platform preview route. */
export interface PreviewResponse {
  articleId: string;
  version: number;
  slug: string;
  status: string;
  visibility: string;
  requestedVisibility: string;
  title: string;
  summary: string;
  seoDescription: string;
  authorName: string;
  minutesRead: number;
  wordCount: number;
  html: string;
  citations: PreviewCitation[];
  seo: SeoCheckReport;
}

export function buildPreviewResponse(payload: PreviewPayload): PreviewResponse {
  return {
    articleId: str(payload.articleId),
    version: Number(payload.version) || 0,
    slug: str(payload.slug),
    status: str(payload.status),
    visibility: str(payload.visibility),
    requestedVisibility: str(payload.requestedVisibility),
    title: str(payload.title),
    summary: str(payload.summary),
    seoDescription: str(payload.seoDescription),
    authorName: str(payload.authorName),
    minutesRead: Math.max(1, Math.trunc(Number(payload.minutesRead)) || 1),
    wordCount: Math.max(0, Math.trunc(Number(payload.wordCount)) || 0),
    html: renderPreviewFragment(payload),
    citations: arr<PreviewCitation>(payload.citations),
    seo: payload.seo,
  };
}

/* -------------------------------------------------------------------------
 * Share preview / publishing readiness helpers (pure, used by tests + UI)
 * ---------------------------------------------------------------------- */

export interface SharePreviewRecipient {
  recipientId: string;
  revisionId: string;
  createdAt: string;
}

export interface SharePreviewModel {
  /** Effective visibility for recipients right now. */
  visibility: "PRIVATE" | "SHARED" | "PUBLIC";
  requestedVisibility: "PRIVATE" | "SHARED" | "PUBLIC";
  status: string;
  slug: string;
  title: string;
  summary: string;
  seoDescription: string;
  authorName: string;
  minutesRead: number;
  coverMediaId: string | null;
  coverAlt: string;
  tags: string[];
  topics: string[];
  /** Public reader path once published. */
  path: string;
  /** True only when the article is actually PUBLIC and PUBLISHED. */
  livePublic: boolean;
  /** Human sentence describing who can see the article right now. */
  audience: string;
  recipients: SharePreviewRecipient[];
  /** Blocking checklist items still failing (publish readiness). */
  blocking: Array<{ id: string; label: string }>;
  /** Whether the current working copy still has a pending revision. */
  hasPendingRevision: boolean;
}

/** Build the share/visibility preview model from the editor's own state. */
export function buildSharePreviewModel(input: {
  visibility: string;
  requestedVisibility: string;
  status: string;
  slug: string;
  title: string;
  summary: string;
  seoDescription: string;
  authorName: string;
  minutesRead: number;
  coverMediaId: string | null;
  images: readonly EditorImage[];
  tags: readonly string[];
  topics: readonly string[];
  recipients: readonly SharePreviewRecipient[];
  checklist: { items: Array<{ id: string; passed: boolean; blocking: boolean }> };
  hasPendingRevision: boolean;
}): SharePreviewModel {
  const visibility = (
    input.visibility === "PUBLIC" || input.visibility === "SHARED" ? input.visibility : "PRIVATE"
  ) as SharePreviewModel["visibility"];
  const requestedVisibility = (
    input.requestedVisibility === "PUBLIC" || input.requestedVisibility === "SHARED"
      ? input.requestedVisibility
      : "PRIVATE"
  ) as SharePreviewModel["requestedVisibility"];
  const slug = str(input.slug).trim();
  const cover = input.coverMediaId
    ? input.images.find((image) => image.mediaId === input.coverMediaId) ?? null
    : null;
  const livePublic = visibility === "PUBLIC" && input.status === "PUBLISHED";
  const recipients = input.recipients.map((r) => ({
    recipientId: str(r.recipientId),
    revisionId: str(r.revisionId),
    createdAt: str(r.createdAt),
  }));
  let audience: string;
  if (visibility === "PUBLIC") {
    audience = livePublic
      ? "Public — visible to everyone on Community Discover and at the public article URL."
      : "Public will apply after review and publish — until then only you can see the working copy.";
  } else if (visibility === "SHARED") {
    audience =
      recipients.length > 0
        ? `Shared — ${recipients.length} invited ${recipients.length === 1 ? "reader sees" : "readers see"} the pinned revision.`
        : "Shared — but no recipients are pinned yet; add at least one reader.";
  } else {
    audience = "Private — only you can see this article. Nothing is shown to other people.";
  }
  const blocking = input.checklist.items
    .filter((item) => item.blocking && !item.passed)
    .map((item) => ({ id: item.id, label: item.id }));
  return {
    visibility,
    requestedVisibility,
    status: str(input.status),
    slug,
    title: str(input.title),
    summary: str(input.summary),
    seoDescription: str(input.seoDescription),
    authorName: str(input.authorName),
    minutesRead: Math.max(1, Math.trunc(Number(input.minutesRead)) || 1),
    coverMediaId: input.coverMediaId ? str(input.coverMediaId) : null,
    coverAlt: cover ? str(cover.alt) : "",
    tags: input.tags.map(str).filter((tag) => tag.length > 0),
    topics: input.topics.map(str).filter((tag) => tag.length > 0),
    path: slug.length > 0 ? `/community/${slug}` : "/community",
    livePublic,
    audience,
    recipients,
    blocking,
    hasPendingRevision: input.hasPendingRevision === true,
  };
}

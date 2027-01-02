/**
 * V50-04 M4 — editor UI model (design §HTTP + evidence/contract-handoff.md).
 *
 * `EditorModel` equals the frozen GET `/api/editor/articles/:id` DTO
 * field-for-field, plus the three UI-only extras the task plan assigns to M4
 * (`saveState`, `shareRecipients`, `facetOptions`, `discoverCardHtml`). No
 * other field may be added here without an integrator contract change — the
 * studio API and the platform proxy read the same DTO.
 */

/* ---- canonical document (design §Data, handoff §document) ---- */

import type {
  EditorAlign,
  EditorFontFamily,
  EditorFontSize,
  EditorHighlight,
  EditorIndent,
  EditorLineHeight,
  EditorMark,
  EditorTextColor,
} from "./format";

export type {
  EditorAlign,
  EditorFontFamily,
  EditorFontSize,
  EditorHighlight,
  EditorIndent,
  EditorLineHeight,
  EditorMark,
  EditorTextColor,
};

import type { CitationStyle, EditorNote } from "./references";
import type { ResearchBlock } from "./research-blocks";
export type {
  CitationStyle,
  EditorNote,
} from "./references";
export type {
  FamilyTreeBlock,
  FamilyTreePerson,
  PersonProfileBlock,
  ResearchBlock,
  ResearchBlockType,
  TimelineBlock,
  TimelineEvent,
} from "./research-blocks";

export interface EditorRun {
  text: string;
  marks?: EditorMark[];
  /** https URL only. */
  link?: string;
  citationId?: string;
  /** Phase 6 — references document.notes[] by id (endnote / footnote marker). */
  noteId?: string;
  termId?: string;
  /** Phase 4 formatting tokens (closed allowlists in format.ts). */
  fontFamily?: EditorFontFamily;
  fontSize?: EditorFontSize;
  color?: EditorTextColor;
  highlight?: EditorHighlight;
}

import type { EditorBlockFormat } from "./format";
export type { EditorBlockFormat };

import type {
  EditorAccent,
  EditorFigureSize,
  EditorTableAlign,
  EditorTableTemplate,
  EditorTheme,
} from "./editorial";
export type {
  EditorAccent,
  EditorFigureSize,
  EditorTableAlign,
  EditorTableTemplate,
  EditorTheme,
} from "./editorial";

/**
 * V50-04 fix round 2 (D1) — the canonical list shape is `{type, items: Run[][]}`
 * everywhere (design §Data; `studio/src/editor/document.ts` is the authority
 * and rejects any other key). Lists used to be modelled as a text block with a
 * flat `runs` array, so SSR reload crashed with
 * `TypeError: block.runs is not iterable` on any article that had saved a
 * bulleted/numbered list, and the client's conflict reload drew them empty.
 */
export type EditorTextBlockType = "paragraph" | "heading1" | "heading2" | "quote";

export interface EditorTextBlock extends EditorBlockFormat {
  type: EditorTextBlockType;
  /** ≥1 run. */
  runs: EditorRun[];
}

export type EditorListBlockType = "bulletList" | "numberList";

/** Lists are arrays of run arrays — 1..50 items (design: "1–50 run arrays"). */
export interface EditorListBlock extends EditorBlockFormat {
  type: EditorListBlockType;
  /** 1..50 list items, each a non-empty run array. */
  items: EditorRun[][];
  /** Optional per-item formatting (same length as items); null inherits the list block format. */
  itemFormats?: Array<EditorBlockFormat | null>;
}

export type EditorFigureAlignment = "left" | "right" | "full";

export interface EditorFigureBlock {
  type: "figure";
  mediaId: string;
  caption: string;
  alignment: EditorFigureAlignment;
  /** Phase 5: false = block picture without text wrap (omitted when true). */
  wrap?: boolean;
  /** Phase 5: picture size token (omitted when "medium"). */
  size?: EditorFigureSize;
}

/** Phase 5: editorial table block (plain-text cells, escaped rendering). */
export interface EditorTableBlock {
  type: "table";
  rows: string[][];
  /** Default true; omitted when true, explicit false for a body-only table. */
  headerRow?: boolean;
  caption?: string;
  /** Omitted when "left". */
  align?: EditorTableAlign;
  /** Phase 6: optional table template; omitted when "standard". */
  template?: EditorTableTemplate;
}

export type EditorBlock =
  | EditorTextBlock
  | EditorListBlock
  | EditorFigureBlock
  | EditorTableBlock
  | ResearchBlock;

/* ---- Phase 8 publishing metadata (optional, additive) ------------------- */

export type SeoCheckStatus = "pass" | "warning" | "fail";

export interface SeoCheckItem {
  id: string;
  label: string;
  status: SeoCheckStatus;
  blocking: boolean;
  detail: string;
}

export interface SeoCheckSummary {
  pass: number;
  warning: number;
  fail: number;
}

export interface SeoCheckReport {
  checkedAt: string;
  version: number;
  summary: SeoCheckSummary;
  items: SeoCheckItem[];
}

export interface EditorPublishingMeta {
  seo?: SeoCheckReport;
}

export interface EditorDocument {
  schemaVersion: 1;
  /** Phase 5 article theme; omitted when the default "editorial". */
  theme?: EditorTheme;
  /** Phase 5 accent colour; omitted when the default "burgundy". */
  accent?: EditorAccent;
  blocks: EditorBlock[];
  /** Phase 6 additive citation style; omitted = "numbered" (Phase 4 behaviour). */
  citationStyle?: CitationStyle;
  /** Phase 6 additive endnotes referenced by EditorRun.noteId. */
  notes?: EditorNote[];
  /** Phase 8: last persisted SEO report (absent on older copies). */
  publishing?: EditorPublishingMeta;
}

/* ---- sidecar shapes (design §Data, handoff §sidecars) ---- */

export type EditorLicence =
  | "OWN_WORK"
  | "PUBLIC_DOMAIN"
  | "CC0"
  | "CC_BY_4_0"
  | "CC_BY_SA_4_0"
  | "CC_BY_NC_4_0";

export const EDITOR_LICENCES: readonly EditorLicence[] = [
  "OWN_WORK",
  "PUBLIC_DOMAIN",
  "CC0",
  "CC_BY_4_0",
  "CC_BY_SA_4_0",
  "CC_BY_NC_4_0",
] as const;

export interface EditorSource {
  id: string;
  label: string;
  citationText: string;
  url?: string;
  archiveRef?: string;
}

export interface EditorImage {
  mediaId: string;
  alt: string;
  title: string;
  creator: string;
  credit: string;
  licence: EditorLicence;
  sourceUrl?: string;
  width?: number;
  height?: number;
}

export interface EditorTerm {
  id: string;
  label: string;
  definition: string;
  sourceUrl?: string;
}

/* ---- DTO scalars ---- */

export type EditorVisibility = "PRIVATE" | "SHARED" | "PUBLIC";

/** [frozen by Gate 0] — M1 confirms against migration 0022. */
export type EditorStatus = "DRAFT" | "PENDING_REVIEW" | "PUBLISHED" | "ARCHIVED";

export interface EditorChecklistItem {
  id: string;
  passed: boolean;
  blocking: boolean;
  detail: string;
}

export interface EditorChecklist {
  items: EditorChecklistItem[];
  passed: number;
  total: number;
}

export interface EditorByline {
  authorName: string;
  /** max(1, ceil(words/200)) — recomputed live in the status bar. */
  minutesRead: number;
}

/** GET …/shares — frozen handoff shape (editor_share_snapshot columns). */
export interface EditorShareRecipient {
  recipientId: string;
  revisionId: string;
  createdAt: string;
}

/** GET /api/editor/facets — frozen handoff shape (published taxonomy only). */
export interface EditorFacetOption {
  id: string;
  label: string;
}

/** Follower/member account selectable in the visibility audience popover. */
export interface EditorAudienceAccount {
  id: string;
  displayName: string;
  initials?: string;
  username?: string;
}

/**
 * UI-only save indicator (M4-owned, not sent to the API): `saved` is set by
 * server acknowledgement alone, `dirty` on local edit, `conflict` after 409
 * pauses autosave, `rate-limited` while a 429 Retry-After window is open.
 */
export type EditorSaveState =
  | "saved"
  | "saving"
  | "dirty"
  | "conflict"
  | "rate-limited"
  | "error";

export interface EditorModel {
  articleId: string;
  /** Immutable article slug (Phase 8: share preview + SEO analysis). */
  slug?: string;
  version: number;
  savedAt: string;
  title: string;
  summary: string;
  seoDescription: string;
  document: EditorDocument;
  sources: EditorSource[];
  images: EditorImage[];
  terms: EditorTerm[];
  facetIds: string[];
  categoryIds: string[];
  tags: string[];
  coverMediaId: string | null;
  requestedVisibility: EditorVisibility;
  visibility: EditorVisibility;
  status: EditorStatus;
  checklist: EditorChecklist;
  byline: EditorByline;
  /**
   * V50-04 fix round 2 (D3): the newest `editorial.article_revision` is not
   * the approved one — a revision is waiting for OWNER approval. On a
   * PUBLISHED article a member's resubmit keeps `status = PUBLISHED`, so this
   * (and not `status`) is what tells the review strip there is work to do.
   */
  hasPendingRevision: boolean;

  /* M4 extras (task-plan row M4) */
  saveState: EditorSaveState;
  shareRecipients: EditorShareRecipient[];
  /** "Don't show to..." exclusion ids (PUBLIC visibility minus these accounts). */
  hiddenRecipientIds?: string[];
  /** Follower accounts offered by the visibility audience popover. */
  audienceAccounts?: EditorAudienceAccount[];
  facetOptions: EditorFacetOption[];
  /** Trusted SSR fragment of the real Discover card renderer (integrator). */
  discoverCardHtml: string;
  /**
   * UI-only (V50-04 fix round 1): the role of the session that opened the
   * page, read from `fetchSession` — never from the frozen DTO, which has no
   * role field. Only `OWNER` ever receives the in-editor Approve/Publish
   * review strip (design §lifecycle: approve + publish are OWNER-only,
   * enforced again server-side by `editor_owner_approve`/`_publish`).
   */
  viewerRole: "OWNER" | "MEMBER";
}

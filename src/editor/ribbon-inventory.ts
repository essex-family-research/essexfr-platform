/**
 * V50-04 fix round 1 — the single declaration of the mockup v3 ribbon
 * inventory (Michael 13:19 MST: "keep every button exactly as the mockup,
 * finish the incomplete parts later").
 *
 * One row per control, in the mockup's own tab → group order, copied from the
 * `R` table in `mockup/write-editor-mockup-v3.html`. `render.ts` renders all
 * of them; `render.test.ts` proves the fragment carries every row and marks
 * the not-yet-built ones; `evidence/button-inventory.md` is written from this
 * table so the honest list can never drift from the markup.
 *
 *   soon = false → a real control: `data-act` has a working handler in
 *          EDITOR_SCRIPT (Jodit exec, dialog, panel, zoom, lifecycle).
 *   soon = true  → the behaviour is not built yet: still rendered, still
 *          focusable, and clicking it shows SOON_TEXT instead of doing
 *          nothing or pretending to work.
 *
 * `act` must stay within `[a-z0-9-]` — it is parsed out of the markup by the
 * tests and routed by the one delegated click handler.
 */

export interface RibbonButton {
  readonly tab: string;
  readonly group: string;
  /** Visible label, or the accessible name for icon-only controls. */
  readonly label: string;
  readonly act: string;
  readonly soon: boolean;
}

const b = (tab: string, group: string, label: string, act: string, soon: boolean): RibbonButton => ({
  tab,
  group,
  label,
  act,
  soon,
});

export const RIBBON_INVENTORY: readonly RibbonButton[] = [
  /* ---- File (the mockup's File tab draws no ribbon; platform keeps its two) */
  b("file", "File", "Save now", "save-now", false),
  b("file", "File", "Back to My research", "back-to-research", false),

  /* ---- Home ---- */
  b("home", "Clipboard", "Paste", "paste", true),
  b("home", "Clipboard", "Cut", "cut", true),
  b("home", "Clipboard", "Copy", "copy", true),
  b("home", "Font", "Georgia", "font-family", true),
  b("home", "Font", "17.5", "font-size", true),
  b("home", "Font", "Bold", "bold", false),
  b("home", "Font", "Italic", "italic", false),
  b("home", "Font", "Underline", "underline", false),
  b("home", "Font", "Strikethrough", "strike", false),
  b("home", "Font", "Subscript x2", "subscript", true),
  b("home", "Font", "Superscript x2", "superscript", true),
  b("home", "Font", "Text colour (A)", "font-color", true),
  b("home", "Font", "Highlight (A)", "highlight", true),
  b("home", "Paragraph", "Align left (☰)", "align-left", true),
  b("home", "Paragraph", "Align centre (☰)", "align-center", true),
  b("home", "Paragraph", "Align right (☰)", "align-right", true),
  b("home", "Paragraph", "Justify (☰)", "align-justify", true),
  b("home", "Paragraph", "Bulleted list", "list-bullet", false),
  b("home", "Paragraph", "Numbered list", "list-number", false),
  b("home", "Paragraph", "Decrease indent (⇤)", "outdent", true),
  b("home", "Paragraph", "Increase indent (⇥)", "indent", true),
  b("home", "Paragraph", "Line spacing (↕)", "line-spacing", true),
  b("home", "Paragraph", "Quote", "block-quote", false),
  b("home", "Styles", "Normal", "block-normal", false),
  b("home", "Styles", "Heading 1", "block-h1", false),
  b("home", "Styles", "Heading 2", "block-h2", false),
  b("home", "Styles", "Quote", "block-quote", false),
  b("home", "Editing", "Find", "find", false),
  b("home", "Editing", "Check", "check", false),

  /* ---- Insert ---- */
  b("insert", "Media", "Pictures", "pictures", false),
  b("insert", "Media", "Documents", "documents", true),
  b("insert", "Media", "Map", "map", true),
  b("insert", "Research blocks", "Family tree", "family-tree", true),
  b("insert", "Research blocks", "Timeline", "timeline", true),
  b("insert", "Research blocks", "Place", "place", true),
  b("insert", "Research blocks", "Table", "table", true),
  b("insert", "Text", "Quote", "insert-quote", false),
  b("insert", "Text", "Link", "insert-link", false),
  b("insert", "Text", "Footnote", "footnote", true),
  b("insert", "Smart", "AI assist", "ai-assist", true),
  b("insert", "Smart", "Dictate", "dictate", true),

  /* ---- Design ---- */
  b("design", "Article theme", "Editorial", "theme-editorial", false),
  b("design", "Article theme", "Modern", "theme-modern", true),
  b("design", "Article theme", "Archive", "theme-archive", true),
  b("design", "Cover", "Cover image", "cover-image", false),
  b("design", "Cover", "Card preview", "card-preview", false),
  b("design", "Colours", "Accent colour Burgundy", "colour-burgundy", true),
  b("design", "Colours", "Accent colour Ink", "colour-ink", true),
  b("design", "Colours", "Accent colour Green", "colour-green", true),
  b("design", "Colours", "Accent colour Blue", "colour-blue", true),
  b("design", "Colours", "Accent colour Ochre", "colour-ochre", true),

  /* ---- Layout ---- */
  b("layout", "Page", "Margins", "margins", true),
  b("layout", "Page", "Columns", "columns", true),
  b("layout", "Page", "Page size", "page-size", true),
  b("layout", "Images", "Wrap text", "wrap-text", true),
  b("layout", "Images", "Left / right", "figure-left", false),
  b("layout", "Images", "Full width", "figure-full", false),
  b("layout", "Reading", "Reader view", "reader-view", false),
  b("layout", "Reading", "Accessibility", "accessibility", false),

  /* ---- References ---- */
  b("refs", "Citations", "Insert citation", "insert-citation", false),
  b("refs", "Citations", "Find source", "find-source", false),
  b("refs", "Citations", "Bibliography", "bibliography", false),
  b("refs", "Style", "EssexFR compact", "citation-style", true),
  b("refs", "Style", "Numbered [1] [2] [3]", "citation-numbering", true),
  b("refs", "Evidence", "Record image", "record-image", true),
  b("refs", "Evidence", "Archive ref", "archive-ref", true),
  b("refs", "Evidence", "Verify links", "verify-links", true),

  /* ---- Review ---- */
  b("review", "Proofing", "Spelling", "spelling", false),
  b("review", "Proofing", "Readability", "readability", true),
  b("review", "Proofing", "AI review", "ai-review", true),
  b("review", "Collaboration", "Comments", "comments", true),
  b("review", "Collaboration", "Suggesting", "suggesting", true),
  b("review", "Collaboration", "Accept changes", "accept-changes", true),
  b("review", "History", "Versions", "versions", true),
  b("review", "History", "Compare", "compare", true),

  /* ---- View ---- */
  b("view", "Width", "Reading width", "width-reading", false),
  b("view", "Width", "Wide width", "width-wide", false),
  b("view", "Width", "Full width", "width-full", false),
  b("view", "Preview", "Desktop preview", "preview-desktop", false),
  b("view", "Preview", "Tablet preview", "preview-tablet", false),
  b("view", "Preview", "Mobile preview", "preview-mobile", false),
  b("view", "Workspace", "Focus mode", "focus-mode", false),
  b("view", "Workspace", "Actual size", "actual-size", false),
  b("view", "Workspace", "Fit width", "fit-width", false),
  b("view", "Workspace", "Side panel", "panel-toggle", false),
  b("view", "Views", "Reading", "reading", false),
  b("view", "Views", "Print layout", "print-layout", true),
  b("view", "Views", "Web layout", "web-layout", true),
  b("view", "Panels", "Outline", "outline", false),
  b("view", "Panels", "Sources", "sources-panel", false),
  b("view", "Panels", "Checklist", "checklist", false),
  b("view", "Zoom", "100%", "zoom-100", false),
  b("view", "Zoom", "Fit page", "fit-page", true),

  /* ---- Research ---- */
  b("research", "Genealogy tools", "Person", "person", true),
  b("research", "Genealogy tools", "Parish", "parish", true),
  b("research", "Genealogy tools", "Date check", "date-check", true),
  b("research", "Genealogy tools", "Historic map", "historic-map", true),
  b("research", "Explain", "Define term", "define-term", false),
  b("research", "Explain", "Transcribe", "transcribe", true),
  b("research", "Explain", "Summarise", "summarise", true),
  b("research", "Trust", "Fact check", "fact-check", true),
  b("research", "Trust", "Duplicate check", "duplicate-check", true),
  b("research", "Trust", "Image licence", "image-licence", false),
  b("research", "Publish", "Discover card", "discover-card", false),
  b("research", "Publish", "Share preview", "share-preview", true),
  b("research", "Publish", "SEO check", "seo-check", false),
];

/** Not-yet-built ribbon controls, unique, in inventory order. */
export const SOON_RIBBON_ACTS: readonly string[] = [
  ...new Set(RIBBON_INVENTORY.filter((entry) => entry.soon).map((entry) => entry.act)),
];

/** Ribbon controls that already do real work, unique, in inventory order. */
export const REAL_RIBBON_ACTS: readonly string[] = [
  ...new Set(RIBBON_INVENTORY.filter((entry) => !entry.soon).map((entry) => entry.act)),
];

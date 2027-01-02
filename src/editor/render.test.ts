// renderEditorMain invariants (V50-04 M4 + fix round 1): the fragment must
// follow the approved mockup skeleton (title bar / 9 tabs / ribbon / canvas /
// right panel / status bar), render the complete approved control inventory
// in the mockup's own tabs and groups minus the eliminated Phase 9 AI controls
// — the not-yet-built ones visibly marked data-soon="true" rather than dropped
// (Michael 13:19 MST), keep Version history visibly disabled, give an OWNER
// the real Approve/Publish strip only on an article in review, escape all
// model strings, number citations by first use and ship the hidden state JSON
// + mobile disclosure the client script wires up.

import { describe, expect, it } from "vitest";
import {
  CHECK_LABELS,
  SOON_TEXT,
  autosaveText,
  citationOrder,
  humanChecklistDetail,
  renderEditorMain,
  savedText,
  seoReportHtml,
  statusLabel,
} from "./render";
import { RIBBON_INVENTORY, SOON_RIBBON_ACTS } from "./ribbon-inventory";
import type { EditorBlock, EditorChecklistItem, EditorModel } from "./types";

function checklistItem(
  id: string,
  passed: boolean,
  blocking: boolean,
  detail: string,
): EditorChecklistItem {
  return { id, passed, blocking, detail };
}

/* Raw details exactly as editorial._editor_checklist (migration 0023) emits
   them — the assertions below prove renderEditorMain turns each one into a
   sentence a reader can follow instead of "length=0 / words=0 headings=0". */
const CHECKLIST_ITEMS: EditorChecklistItem[] = [
  checklistItem("title", true, true, "length=43"),
  checklistItem("summary", false, true, "length=18"),
  checklistItem("body", true, true, "words=642 headings=2"),
  checklistItem("source", true, true, "sources=2 cited=2"),
  checklistItem("cover", false, true, "missing"),
  checklistItem("imageMetadata", true, true, "images=1"),
  checklistItem("seo", true, true, "length=84"),
  checklistItem("topics", true, true, "facets=3 missing=0"),
  checklistItem("secondImage", false, false, "images=1"),
  checklistItem("subheading", false, false, "heading2=0"),
  checklistItem("termCoverage", true, false, "terms=2"),
];

/** (id, raw SQL detail) → the sentence the reader must see. */
const HUMAN_DETAILS: ReadonlyArray<[string, string, string]> = [
  ["title", "length=0", "No title yet — 1 to 120 characters allowed."],
  ["title", "length=43", "43 of 120 characters."],
  ["summary", "length=18", "18 of 300 characters — 40 or more needed."],
  ["body", "words=0 headings=0", "0 words, 0 headings — 100 words and 1 heading needed."],
  ["body", "words=642 headings=2", "642 words, 2 headings — 100 words and 1 heading needed."],
  ["source", "sources=0 cited=0", "0 sources saved, 0 cited in the text."],
  ["source", "sources=1 cited=1", "1 source saved, 1 cited in the text."],
  ["cover", "missing", "No cover image attached yet."],
  ["cover", "present", "Your cover image is set."],
  ["imageMetadata", "images=0", "0 images checked for alt, licence and credit."],
  ["seo", "length=0", "0 of 160 characters — 50 or more needed."],
  ["topics", "facets=0 missing=0", "No topics chosen yet — pick 1 to 10."],
  ["topics", "facets=3 missing=0", "3 topics chosen."],
  ["topics", "facets=3 missing=2", "3 topics chosen (2 no longer published)."],
  ["secondImage", "images=1", "1 image attached — a second one with alt text is suggested."],
  ["subheading", "heading2=0", "No Heading 2 subheading yet."],
  ["subheading", "heading2=2", "2 Heading 2 subheadings."],
  ["termCoverage", "terms=0", "No glossary terms explained yet."],
  ["termCoverage", "terms=2", "2 terms explained."],
  // an unrecognised detail must fall through untouched, never render blank
  ["body", "something new from SQL", "something new from SQL"],
];

const BLOCKS: EditorBlock[] = [
  { type: "heading1", runs: [{ text: "Thornandon hall" }] },
  {
    type: "paragraph",
    runs: [
      { text: "The survey ", marks: ["bold"], citationId: "11111111-1111-4111-8111-111111111111" },
      {
        text: "lists the east wing",
        link: "https://example.org/a",
        citationId: "22222222-2222-4222-8222-222222222222",
      },
      { text: "again", citationId: "11111111-1111-4111-8111-111111111111" },
      { text: "manor", termId: "33333333-3333-4333-8333-333333333333" },
    ],
  },
  // V50-04 fix round 2 (D1): the canonical list shape is `items: Run[][]`
  // (studio/src/editor/document.ts rejects anything else). The old fixture
  // used a flat `runs` array, which is exactly why the suite never caught the
  // SSR `TypeError: block.runs is not iterable`.
  { type: "bulletList", items: [[{ text: "one" }], [{ text: "two" }]] },
  { type: "quote", runs: [{ text: "parish note" }] },
  {
    type: "figure",
    mediaId: "6f5f0000-0000-4000-8000-000000000000",
    caption: "east wing, 1891",
    alignment: "full",
  },
];

function makeModel(overrides: Partial<EditorModel> = {}): EditorModel {
  return {
    articleId: "0b8f2a4e-1c3d-4f6a-9b21-7f0a2c5d9e11",
    slug: "thornandon-the-manor-records-0b8f2a4e",
    version: 7,
    savedAt: "2026-12-28T11:40:00.000Z",
    title: "Thornandon the manor records",
    summary: "Where the manor court met, who sat on it, and how to find the surviving records.",
    seoDescription: "A practical guide to Thornandon manor records for family researchers in Essex.",
    document: { schemaVersion: 1, blocks: BLOCKS },
    sources: [
      {
        id: "11111111-1111-4111-8111-111111111111",
        label: "The National Archives",
        citationText: "Manor court records guide",
        url: "https://example.org/guide",
      },
      {
        id: "22222222-2222-4222-8222-222222222222",
        label: "Essex Record Office",
        citationText: "Thornandon court rolls",
        archiveRef: "D/DRe T1",
      },
      {
        id: "44444444-4444-4444-8444-444444444444",
        label: "Uncited source",
        citationText: "Never cited",
        url: "https://example.org/uncited",
      },
    ],
    images: [
      {
        mediaId: "6f5f0000-0000-4000-8000-000000000000",
        alt: "East wing of Thornandon hall",
        title: "East wing",
        creator: "Michael J",
        credit: "Essex FR",
        licence: "OWN_WORK",
        width: 1600,
        height: 1067,
      },
    ],
    terms: [
      {
        id: "33333333-3333-4333-8333-333333333333",
        label: "manor",
        definition: "A local court held by the lord of the manor.",
      },
    ],
    facetIds: ["9c1f0c52-0000-4000-8000-000000000001"],
    categoryIds: [],
    tags: ["manor", "Thornandon"],
    coverMediaId: "6f5f0000-0000-4000-8000-000000000000",
    requestedVisibility: "PRIVATE",
    visibility: "PRIVATE",
    status: "DRAFT",
    checklist: { items: CHECKLIST_ITEMS, passed: 8, total: 11 },
    byline: { authorName: "Michael J", minutesRead: 4 },
    saveState: "saved",
    shareRecipients: [
      {
        recipientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        revisionId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        createdAt: "2026-12-28T11:00:00.000Z",
      },
    ],
    facetOptions: [{ id: "9c1f0c52-0000-4000-8000-000000000001", label: "Essex" }],
    discoverCardHtml: "",
    hasPendingRevision: false,
    viewerRole: "MEMBER",
    ...overrides,
  };
}

/** `data-act` controls that live outside the ribbon (title/status/panel/dialogs). */
const CHROME_ACTS = [
  "undo",
  "redo",
  "versions",
  "share",
  "publish",
  "overflow",
  "add-source",
  "edit-source",
  "remove-source",
  "add-topic",
  "zoom-in",
  "zoom-out",
  "conflict-reload",
  "conflict-copy",
  "find-next",
  "link-apply",
  "link-remove",
  "cite-insert",
  "cover-set",
  "term-save",
  "image-save",
  "source-save",
  "topics-save",
  "share-add",
  "share-remove",
  "dlg-close",
  "comment-add",
  "comment-reply-cancel",
  "comment-reply-submit",
  "suggest-replace",
  "suggest-delete",
  "suggest-insert",
  "version-save",
  "compare-run",
] as const;

/** The whole opening tag of the first element carrying `data-act`. */
function actTag(doc: string, act: string): string {
  const at = doc.indexOf(`data-act="${act}"`);
  if (at < 0) return "";
  const start = doc.lastIndexOf("<", at);
  const end = doc.indexOf(">", at);
  return start < 0 || end < 0 ? "" : doc.slice(start, end + 1);
}

/** The whole element (opening tag + children) of the first `data-act` match. */
function actElement(doc: string, act: string): string {
  const at = doc.indexOf(`data-act="${act}"`);
  if (at < 0) return "";
  const start = doc.lastIndexOf("<", at);
  const openEnd = doc.indexOf(">", at);
  if (start < 0 || openEnd < 0) return "";
  const open = doc.slice(start, openEnd + 1);
  const tag = /^<([a-z]+)/.exec(open)?.[1] ?? "button";
  const close = doc.indexOf(`</${tag}>`, openEnd);
  return close < 0 ? open : doc.slice(start, close + tag.length + 3);
}

/** Text an assistive technology would read for that control. */
function actName(doc: string, act: string): string {
  const element = actElement(doc, act);
  const labelled = /aria-label="([^"]*)"/.exec(element);
  if (labelled) return labelled[1];
  return element
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

/** The markup of one ribbon tab panel (tabs are emitted in RIBBON_TABS order). */
function ribbonPanel(doc: string, tab: string): string {
  const start = doc.indexOf(`id="ed-ribbon-${tab}"`);
  if (start < 0) return "";
  const next = doc.indexOf('id="ed-ribbon-', start + 1);
  return doc.slice(start, next < 0 ? doc.length : next);
}

describe("renderEditorMain skeleton", () => {
  const html = renderEditorMain(makeModel());

  it("wraps everything in the editor root with article/version/visibility state", () => {
    expect(html).toContain('<div class="ed-root" data-ed-root');
    expect(html).toContain('data-article-id="0b8f2a4e-1c3d-4f6a-9b21-7f0a2c5d9e11"');
    expect(html).toContain('data-version="7"');
    expect(html).toContain('data-status="DRAFT"');
    expect(html).toContain('data-requested-visibility="PRIVATE"');
    expect(html).toContain('data-visibility="PRIVATE"');
  });

  it("renders the title bar: name input, Saved state, Undo/Redo, Share, Publish, overflow", () => {
    expect(html).toContain('<header class="titlebar">');
    expect(html).toContain('id="ed-title"');
    expect(html).toContain('maxlength="120"');
    expect(html).toContain('id="ed-saved" data-state="saved"');
    expect(html).toContain('data-act="undo"');
    expect(html).toContain('data-act="redo"');
    expect(html).toContain('data-act="share"');
    expect(html).toContain('data-act="publish"');
    expect(html).toContain('data-act="overflow"');
    expect(html).toContain('aria-controls="ed-overflow-menu"');
    expect(html).toContain('<div class="ed-menu" id="ed-overflow-menu" role="menu"');
    expect(html).toMatch(/ed-overflow-menu[^>]*hidden/);
  });

  it("makes Version history real (QAT opens the versions dialog, no longer disabled)", () => {
    const at = html.indexOf('class="qat-btn" data-act="versions"');
    expect(at).toBeGreaterThan(-1);
    const line = html.slice(at - 60, at + 220);
    expect(line).toContain('aria-label="Version history"');
    expect(line).toContain('title="Version history"');
    expect(line).not.toContain("aria-disabled");
    expect(line).not.toContain("is-disabled");
    expect(html).not.toContain("version-history");
  });

  it("renders exactly nine ribbon tabs with the Home tab active and Research styled", () => {
    expect(html.match(/role="tab"/g)).toHaveLength(9);
    expect(html.match(/role="tabpanel"/g)).toHaveLength(9);
    for (const id of ["file", "home", "insert", "design", "layout", "refs", "review", "view", "research"]) {
      expect(html).toContain(`data-tab="${id}"`);
      expect(html).toContain(`id="ed-ribbon-${id}"`);
    }
    expect(html).toMatch(/data-tab="home"[^>]*aria-selected="true"/);
    expect(html).toMatch(/data-tab="home"[^>]*tabindex="0"/);
    expect(html).toMatch(/data-tab="research"[^>]*class="research"/);
    // eight hidden panels: only Home's is visible on load
    expect(html.match(/tabindex="0" hidden>/g)).toHaveLength(8);
    expect(html).toContain('id="ed-tabs" role="tablist"');
  });

  it("renders the complete approved ribbon inventory, in the mockup's tab and group", () => {
    // 102 rows: mockup v3 inventory minus the six eliminated Phase 9 AI controls.
    expect(RIBBON_INVENTORY.length).toBe(102);
    for (const entry of RIBBON_INVENTORY) {
      const where = `${entry.tab} / ${entry.group} / ${entry.label} (${entry.act})`;
      const panel = ribbonPanel(html, entry.tab);
      expect(panel, `no panel for tab ${entry.tab}`).not.toBe("");
      expect(panel, `missing group label ${where}`).toContain(`<div class="glabel">${entry.group}</div>`);
      expect(panel, `missing control ${where}`).toContain(`data-act="${entry.act}"`);
      expect(html, `missing label ${where}`).toContain(entry.label);
      const tag = actTag(html, entry.act);
      expect(tag.includes('data-soon="true"'), `wrong soon flag on ${where}`).toBe(entry.soon);
      // never a dead control: every entry is a real <button>/<a> with a name
      expect(tag, `not a control ${where}`).toMatch(/^<(button|a|select)\b/);
      expect(actName(html, entry.act), `no accessible name ${where}`).not.toBe("");
    }
  });

  it("renders the Phase 3 workspace controls with initial mode state", () => {
    expect(actTag(html, "width-reading")).toContain('aria-pressed="true"');
    expect(actTag(html, "width-wide")).toContain('aria-pressed="false"');
    expect(actTag(html, "width-full")).toContain('aria-pressed="false"');
    for (const act of ["preview-desktop", "preview-tablet", "preview-mobile", "focus-mode"]) {
      expect(actTag(html, act)).toContain('aria-pressed="false"');
    }
    for (const act of ["actual-size", "fit-width"]) {
      expect(actTag(html, act)).toContain("data-act");
      expect(actTag(html, act)).not.toContain('data-soon="true"');
    }
    expect(actTag(html, "panel-toggle")).toContain('aria-pressed="true"');
    expect(html).toContain('data-width="reading"');
    expect(html).toContain('class="ed-focus-exit" data-act="focus-mode" aria-pressed="false"');
    expect(html).toContain('id="ed-workspace-label">Reading width<');
  });

  it("marks exactly the not-yet-built ribbon controls data-soon and nothing else", () => {
    const soonActs = [...html.matchAll(/data-act="([a-z0-9-]+)"[^>]*data-soon="true"/g)].map((m) => m[1]);
    expect(new Set(soonActs)).toEqual(new Set(SOON_RIBBON_ACTS));
    expect(soonActs).toHaveLength(SOON_RIBBON_ACTS.length);
    for (const act of CHROME_ACTS) expect(actTag(html, act)).not.toContain('data-soon="true"');
  });

  it("renders every non-ribbon data-act control too", () => {
    for (const act of CHROME_ACTS) {
      expect(html, `missing chrome act ${act}`).toContain(`data-act="${act}"`);
    }
  });

  it("keeps the two status-bar strings the model cannot honestly render out", () => {
    // No pagination and no language selection exist in the editor model, so
    // these mockup status labels stay absent (they are text, not buttons).
    expect(html).not.toContain("Page 1 of 1");
    expect(html).not.toContain("English (UK)");
  });

  it("has no W logo, sidebar or title-bar avatar (brand-free shared shell owns them)", () => {
    expect(html).not.toContain('class="logo"');
    expect(html).not.toContain('class="side"'); // mockup sidebar lives in M3's shell
    expect(html).not.toMatch(/titlebar[^>]*avatar/);
    expect(html).toContain('<aside class="panel"'); // the right panel is legitimately an aside
  });
});

describe("renderEditorMain content and panel", () => {
  const html = renderEditorMain(makeModel());

  it("renders a clean canvas with kicker and contenteditable body (no title/dek/byline block)", () => {
    // D5: the canvas is NOT a second <main> — the dashboard shell owns the
    // page's single top-level landmark (axe landmark-no-duplicate-main).
    expect(html).toContain('<div class="canvas" id="ed-canvas">');
    expect(html).not.toContain("<main");
    expect(html).not.toContain('id="ed-h1"');
    expect(html).not.toContain('id="ed-dek"');
    expect(html).not.toContain('id="ed-minutes"');
    expect(html).not.toContain('id="ed-state-label"');
    expect(html).not.toContain('class="byline"');
    expect(html).toContain('id="ed-doc" contenteditable="true"');
    expect(html).toContain('aria-label="Article body"');
    expect(html).toContain('<div class="kicker">manor · Thornandon</div>');
  });

  it("renders per-list-item formatting from itemFormats", () => {
    const html = renderEditorMain(
      makeModel({
        document: {
          schemaVersion: 1,
          blocks: [
            {
              type: "bulletList",
              items: [[{ text: "one" }], [{ text: "two" }], [{ text: "three" }]],
              itemFormats: [{ lineHeight: "1.5" }, null, { align: "center", indent: 1, lineHeight: "2" }],
            },
          ],
        },
      }),
    );
    expect(html).toContain('<li style="line-height:1.5">one</li>');
    expect(html).toContain("<li>two</li>");
    expect(html).toContain('<li style="text-align:center;margin-left:24px;line-height:2">three</li>');
  });

  it("renders canonical blocks: heading, marks, link, list, quote, figure", () => {
    expect(html).toContain("<h1>Thornandon hall</h1>");
    expect(html).toContain("<strong>The survey </strong>");
    expect(html).toContain('<a href="https://example.org/a" rel="noopener noreferrer">lists the east wing</a>');
    expect(html).toContain("<ul><li>one</li><li>two</li></ul>");
    expect(html).toContain("<blockquote>parish note</blockquote>");
    expect(html).toContain('data-ed-media="6f5f0000-0000-4000-8000-000000000000"');
    expect(html).toContain('data-ed-align="full"');
    expect(html).toContain('src="/api/editor/media/6f5f0000-0000-4000-8000-000000000000"');
    expect(html).toContain("<figcaption>east wing, 1891</figcaption>");
    expect(html).toContain('<span class="term" data-ed-term="33333333-3333-4333-8333-333333333333">manor</span>');
  });

  // V50-04 fix round 2 (D1): the canonical list shape is `{type, items: Run[][]}`.
  // Before this, renderEditorMain read `block.runs` and threw
  // `TypeError: block.runs is not iterable`, so /editor/:id died on SSR for any
  // article that had ever saved a Bulleted/Numbered list.
  it("renders list blocks from the canonical `items` shape and numbers their citations", () => {
    const cited = "44444444-4444-4444-8444-444444444444";
    const html = renderEditorMain(
      makeModel({
        document: {
          schemaVersion: 1,
          blocks: [
            { type: "heading1", runs: [{ text: "Lists" }] },
            {
              type: "bulletList",
              items: [
                [
                  {
                    text: "first",
                    marks: ["bold"],
                    citationId: cited,
                    link: "https://example.org/l",
                    termId: "33333333-3333-4333-8333-333333333333",
                  },
                ],
                [{ text: "second", marks: ["italic"] }],
              ],
            },
            { type: "numberList", items: [[{ text: "alpha" }], [{ text: "beta" }]] },
          ],
        },
        sources: [
          {
            id: cited,
            label: "List source",
            citationText: "A source cited only inside a list",
            url: "https://example.org/list",
          },
        ],
      }),
    );
    expect(html).toContain("<ul><li>");
    expect(html).toContain("<ol><li>alpha</li><li>beta</li></ol>");
    expect(html).toContain('<strong>first');
    expect(html).toContain('<a href="https://example.org/l" rel="noopener noreferrer">');
    expect(html).toContain('<span class="term" data-ed-term="33333333-3333-4333-8333-333333333333">');
    // citationOrder walks items too — a citation used ONLY in a list still
    // gets a number and a generated bibliography entry.
    expect(html).toContain('data-ed-cite="44444444-4444-4444-8444-444444444444" contenteditable="false">[1]<');
    expect(html).toContain('data-ed-bib="44444444-4444-4444-8444-444444444444"');
    const order = citationOrder([
      { type: "heading1", runs: [{ text: "Lists" }] },
      { type: "bulletList", items: [[{ text: "first", citationId: cited }], [{ text: "second" }]] },
    ]);
    expect([...order.values()]).toEqual([1]);
    expect(html).not.toContain("undefined");
  });

  it("numbers citations by first use and generates the bibliography from cited sources only", () => {
    const sups = html.match(/data-ed-cite="[^"]+" contenteditable="false">\[\d+\]<\/sup>/g) ?? [];
    expect(sups).toHaveLength(3);
    expect(sups[0]).toContain("[1]");
    expect(sups[1]).toContain("[2]");
    expect(sups[2]).toContain("[1]"); // repeated source reuses its number
    expect(html).toContain('id="ed-bibliography"');
    expect(html).toContain("Manor court records guide");
    expect(html).toContain("Thornandon court rolls");
    // uncited source stays out of the generated list
    expect(html).not.toContain('data-ed-bib="44444444-4444-4444-8444-444444444444"');
  });

  it("renders the right panel cards: Visibility, Article quality, Sources, Discover", () => {
    expect(html).toContain('id="ed-card-visibility"');
    expect(html).toContain('id="ed-card-quality"');
    expect(html).toContain('id="ed-card-sources"');
    expect(html).toContain('id="ed-card-discover"');
    expect(html).toContain('id="ed-check-score">8 / 11<');
    expect(html).toContain("Only you can see this article.");
    expect(html).toContain('id="ed-visibility-select"');
    for (const [value, label] of [
      ["PUBLIC", "Public"],
      ["PRIVATE", "Private"],
      ["HIDE_FROM", "Don&apos;t show to..."],
      ["ONLY", "Only show to..."],
    ]) {
      expect(html, value).toContain(`<option value="${value}"${value === "PRIVATE" ? " selected" : ""}>${label}</option>`);
    }
    expect(html).toContain('id="ed-vis-popover"');
    expect(html).toContain('data-act="audience-save"');
    expect(html).not.toContain('data-vis="PRIVATE"');
    expect(html).toContain('data-act="add-source"');
    expect(html).toContain('data-act="add-topic"');
    expect(html).toContain('<span class="tag" data-facet-id="9c1f0c52-0000-4000-8000-000000000001">Essex</span>');
    expect(html).toContain('data-source-id="22222222-2222-4222-8222-222222222222"');
    expect(html).toContain("cited [2]");
    expect(html).toContain("not cited yet");
  });

  it("renders all eleven server checklist items with labels, details and blocking flags", () => {
    for (const [id, label] of Object.entries(CHECK_LABELS)) {
      expect(html, `checklist row ${id}`).toContain(`data-check="${id}"`);
      expect(html, `checklist label ${id}`).toContain(label);
    }
    expect(html).toContain('data-blocking="true"');
    expect(html.match(/data-blocking="true"/g)).toHaveLength(8); // 8 blocking rows in the fixture
    // the raw SQL detail never reaches the reader — a sentence does
    expect(html).toContain('class="check-detail">18 of 300 characters — 40 or more needed.<');
    expect(html).toContain('class="check-detail">642 words, 2 headings — 100 words and 1 heading needed.<');
    expect(html).toContain('class="check-detail">No cover image attached yet.<');
    expect(html).toContain("Failed: </span>");
    expect(html).toContain("Passed: </span>");
    expect(html.match(/class="check( warn)?"/g)).toHaveLength(11);
    // and no machine detail leaks through
    expect(html).not.toMatch(/check-detail">length=/);
    expect(html).not.toMatch(/check-detail">words=/);
    expect(html).not.toMatch(/check-detail">facets=/);
    expect(html).not.toMatch(/check-detail">images=/);
    expect(html).not.toMatch(/check-detail">heading2=/);
    expect(html).not.toMatch(/check-detail">terms=/);
    expect(html).not.toMatch(/check-detail">sources=/);
  });

  it("turns every SQL checklist detail into a reader sentence (and never blanks one)", () => {
    for (const [id, raw, sentence] of HUMAN_DETAILS) {
      expect(humanChecklistDetail(id, raw), `${id}: ${raw}`).toBe(sentence);
    }
    expect(humanChecklistDetail("title", "")).toBe("");
    expect(humanChecklistDetail("title", undefined)).toBe("");
    expect(SOON_TEXT).toBe("Not available yet — planned for a later phase.");
  });

  it("renders visibility dropdown modes, popover follower accounts and persisted checks", () => {
    const hidden = renderEditorMain(
      makeModel({
        requestedVisibility: "PUBLIC",
        visibility: "PUBLIC",
        status: "PUBLISHED",
        hiddenRecipientIds: ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"],
        audienceAccounts: [
          { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", displayName: "Alice Follower", initials: "AF" },
          { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", displayName: "Bob Follower", initials: "BF" },
        ],
      }),
    );
    expect(hidden).toContain('<option value="HIDE_FROM" selected>Don&apos;t show to...</option>');
    expect(hidden).toContain('value="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" checked');
    expect(hidden).not.toContain('value="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" checked');
    expect(hidden).toContain("Public — hidden from 1 selected account.");

    const only = renderEditorMain(
      makeModel({
        requestedVisibility: "SHARED",
        visibility: "PRIVATE",
        audienceAccounts: [
          { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", displayName: "Alice Follower", initials: "AF" },
        ],
      }),
    );
    expect(only).toContain('<option value="ONLY" selected>Only show to...</option>');
    expect(only).toContain('value="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" checked');
    expect(only).toContain("Only shown to 1 selected account.");
  });

  it("renders the Discover card preview with cover, title and summary", () => {
    expect(html).toContain('id="ed-discover-card"');
    expect(html).toContain('<img src="/api/editor/media/6f5f0000-0000-4000-8000-000000000000" alt="">');
    expect(html).toContain("essexfr.org");
  });

  it("inserts the integrator's trusted Discover card fragment verbatim", () => {
    const trusted = renderEditorMain(
      makeModel({ discoverCardHtml: '<div class="og-trusted">server card</div>' }),
    );
    expect(trusted).toContain('<div class="og-trusted">server card</div>');
    expect(trusted).not.toContain('id="ed-discover-card"><img');
  });

  it("renders summary/SEO fields with their limits and the mobile disclosure", () => {
    expect(html).toContain('id="ed-discover-title"');
    expect(html).toContain('maxlength="120"');
    expect(html).toContain('id="ed-summary"');
    expect(html).toContain('maxlength="300"');
    expect(html).toContain('id="ed-seo"');
    expect(html).toContain('maxlength="160"');
    expect(html).toContain('id="ed-check-toggle" aria-expanded="false" aria-controls="ed-panel"');
    expect(html).toContain('<h2 class="panel-title" id="ed-panel-heading" tabindex="-1">');
  });
});

describe("renderEditorMain status bar, dialogs and state", () => {
  const html = renderEditorMain(makeModel());

  it("renders the status bar: words, autosave, reading view and zoom 75–150", () => {
    expect(html).toContain('<footer class="status">');
    expect(html).toContain('id="ed-words"');
    expect(html).toContain('id="ed-autosave" data-state="saved"');
    expect(html).toContain("Autosaved to your research library");
    expect(html).toContain('data-act="reader-view" aria-pressed="false"');
    expect(html).toMatch(/id="ed-zoom" min="75" max="150" step="5" value="100"/);
    expect(html).toContain('id="ed-zoom-value">100%<');
    expect(html).toContain('data-act="zoom-in"');
    expect(html).toContain('data-act="zoom-out"');
    expect(html).not.toContain("English (UK)");
  });

  it("renders the conflict banner and every dialog the script drives", () => {
    expect(html).toContain('id="ed-conflict" role="alert" hidden');
    expect(html).toContain('data-act="conflict-reload"');
    expect(html).toContain('data-act="conflict-copy"');
    for (const id of [
      "ed-dlg-link",
      "ed-dlg-find",
      "ed-dlg-source",
      "ed-dlg-term",
      "ed-dlg-image",
      "ed-dlg-cite",
      "ed-dlg-cover",
      "ed-dlg-topics",
      "ed-dlg-share",
      "ed-dlg-card",
      "ed-dlg-outline",
    ]) {
      expect(html, `dialog ${id}`).toContain(`class="ed-dlg" id="${id}"`);
      expect(html, `dialog error slot ${id}`).toContain(`id="${id}-error" role="alert" hidden`);
    }
    expect(html).toContain('id="ed-image-licence"');
    for (const licence of ["OWN_WORK", "PUBLIC_DOMAIN", "CC0", "CC_BY_4_0", "CC_BY_SA_4_0", "CC_BY_NC_4_0"]) {
      expect(html).toContain(`<option value="${licence}"`);
    }
    expect(html).toContain('id="ed-share-list"');
    expect(html).toContain('data-recipient-id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"');
  });

  it("renders the find dialog with a live status line and a clear-search button", () => {
    expect(html).toContain('id="ed-find-status" aria-live="polite"');
    expect(html).toContain('data-act="find-clear" aria-label="Clear search"');
    expect(html).toMatch(/data-act="find-clear"[^>]*hidden/);
  });

  it("gives every control a non-empty hover tooltip, with descriptive copy for key buttons", () => {
    const controls = [
      ...(html.match(/<button\b[^>]*>/g) ?? []),
      ...(html.match(/<select\b[^>]*>/g) ?? []),
      ...(html.match(/<a\b[^>]*data-act=[^>]*>/g) ?? []),
    ];
    expect(controls.length).toBeGreaterThan(200);
    for (const tag of controls) {
      const title = tag.match(/\btitle="([^"]*)"/);
      expect(title, `missing title on ${tag.slice(0, 120)}`).toBeTruthy();
      expect(title![1].trim().length, `empty title on ${tag.slice(0, 120)}`).toBeGreaterThan(0);
    }
    expect(html).toContain('title="Save the article now (Ctrl/Cmd+S)"');
    expect(html).toContain('title="Find and replace text in the article"');
    expect(html).toContain('title="Heading 1 — section heading"');
    expect(html).toContain('title="Clear the search"');
    expect(html).toContain('title="Choose who can see this article"');
    expect(html).toContain('title="Open comments"');
  });

  it("renders the image picker with the exact accepted types and the hidden state JSON", () => {
    expect(html).toContain('id="ed-file"');
    expect(html).toContain('accept="image/jpeg,image/png,image/webp"');
    expect(html).toContain('id="ed-state" hidden');
    const match = html.match(/id="ed-state" hidden>([^<]*)</);
    expect(match).toBeTruthy();
    const json = (match as RegExpMatchArray)[1]
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");
    const state = JSON.parse(json) as Record<string, unknown>;
    expect(Object.keys(state).sort()).toEqual(
      [
        "accent",
        "articleId",
        "byline",
        "categoryIds",
        "citationStyle",
        "coverMediaId",
        "facetIds",
        "audienceAccounts",
        "facetOptions",
        "hasPendingRevision",
        "hiddenRecipientIds",
        "images",
        "notes",
        "requestedVisibility",
        "saveState",
        "savedAt",
        "seoDescription",
        "slug",
        "shareRecipients",
        "sources",
        "status",
        "summary",
        "tags",
        "terms",
        "theme",
        "title",
        "version",
        "viewerRole",
        "visibility",
      ].sort(),
    );
    expect(state.articleId).toBe("0b8f2a4e-1c3d-4f6a-9b21-7f0a2c5d9e11");
    expect(state.saveState).toBe("saved");
    expect(state.facetOptions).toEqual([{ id: "9c1f0c52-0000-4000-8000-000000000001", label: "Essex" }]);
    expect(html).toContain('class="ed-live ed-visually-hidden" id="ed-live" role="status" aria-live="polite"');
  });

  it("renders the File tab Back control as a real /wall link", () => {
    expect(html).toContain('href="/wall"');
    expect(html).toContain('data-href="/wall"');
  });
});

describe("renderEditorMain escaping and sidecar helpers", () => {
  it("escapes every model string that reaches markup", () => {
    const html = renderEditorMain(
      makeModel({
        title: '<script>alert("x")</script>',
        summary: 'Summary with "quotes" & <angles>',
        seoDescription: "SEO & <tags>",
        byline: { authorName: '<img src=x onerror=alert(1)>', minutesRead: 1 },
        tags: ["<b>tag</b>"],
        sources: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            label: '<script src="https://evil.example"></script>',
            citationText: 'Cited "text" & more',
            url: "https://example.org/x",
          },
        ],
        facetOptions: [{ id: "9c1f0c52-0000-4000-8000-000000000001", label: "<i>Essex</i>" }],
        document: { schemaVersion: 1, blocks: [{ type: "paragraph", runs: [{ text: "<svg onload=alert(1)>" }] }] },
      }),
    );
    expect(html).not.toContain("<script>alert");
    expect(html).not.toContain('value="<script');
    expect(html).toContain('id="ed-discover-title"');
    expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(html).not.toContain("<img src=x onerror");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&quot;quotes&quot;");
    expect(html).not.toContain('label="<i>');
    expect(html).toContain("&lt;i&gt;Essex&lt;/i&gt;");
    expect(html).toContain("&lt;svg onload=alert(1)&gt;");
    // links only render when https
    expect(html).not.toContain('href="javascript:');
  });

  it("drops non-https links from runs instead of emitting them", () => {
    const html = renderEditorMain(
      makeModel({
        document: {
          schemaVersion: 1,
          blocks: [{ type: "paragraph", runs: [{ text: "bad", link: "javascript:alert(1)" }] }],
        },
      }),
    );
    expect(html).not.toContain("javascript:");
    expect(html).toContain("bad");
  });

  it("citationOrder numbers by first appearance and the status helpers mirror the server states", () => {
    const order = citationOrder(BLOCKS);
    expect(order.get("11111111-1111-4111-8111-111111111111")).toBe(1);
    expect(order.get("22222222-2222-4222-8222-222222222222")).toBe(2);

    expect(savedText("conflict", "2026-12-28T11:40:00.000Z")).toBe("Conflict — autosave paused");
    expect(savedText("rate-limited", "2026-12-28T11:40:00.000Z")).toBe("Rate limited — retrying shortly");
    expect(savedText("saved", "not-a-date")).toBe("Saved");
    expect(autosaveText("saving")).toBe("Saving to your research library…");
    expect(autosaveText("dirty")).toBe("Unsaved changes — autosave pending");
    expect(statusLabel("DRAFT")).toBe("Draft");
    expect(statusLabel("PENDING_REVIEW")).toBe("In review");
    expect(statusLabel("PUBLISHED")).toBe("Published");
    expect(statusLabel("ARCHIVED")).toBe("Archived");
  });

  it("renders the empty article body and empty sidecars safely", () => {
    const html = renderEditorMain(
      makeModel({
        title: "",
        summary: "",
        seoDescription: "",
        tags: [],
        document: { schemaVersion: 1, blocks: [] },
        sources: [],
        facetIds: [],
        checklist: { items: [], passed: 0, total: 11 },
        shareRecipients: [],
        coverMediaId: null,
      }),
    );
    expect(html).toContain("<p><br></p>");
    expect(html).toContain("Untitled article");
    expect(html).toContain('id="ed-discover-title"');
    expect(html).toContain('id="ed-summary"');
    expect(html).toContain('id="ed-source-empty"');
    expect(html).toContain("Checks appear after the first save.");
    expect(html).toContain('id="ed-share-empty"');
    expect(html).not.toContain(">Draft</span>");
    expect(html).not.toContain("undefined");
    expect(html).not.toContain('src="/api/editor/media/null"');
  });
});

describe("renderEditorMain OWNER review strip and honest notice", () => {
  it("never shows Approve/Publish to a MEMBER session", () => {
    const member = renderEditorMain(makeModel({ viewerRole: "MEMBER", status: "PENDING_REVIEW" }));
    expect(member).not.toContain('id="ed-owner-actions"');
    expect(member).not.toContain('data-act="owner-approve"');
    expect(member).not.toContain('data-act="owner-publish"');
    expect(member).toContain('data-viewer-role="MEMBER"');
  });

  it("shows the real Approve + Publish buttons to an OWNER while the article is in review", () => {
    const owner = renderEditorMain(makeModel({ viewerRole: "OWNER", status: "PENDING_REVIEW" }));
    const at = owner.indexOf('id="ed-owner-actions"');
    expect(at).toBeGreaterThan(0);
    expect(owner.slice(owner.lastIndexOf("<", at), owner.indexOf(">", at))).not.toContain("hidden");
    expect(owner).toContain('data-act="owner-approve"');
    expect(owner).toContain('data-act="owner-publish"');
    expect(owner).toContain(">Approve</button>");
    expect(owner).toContain(">Publish</button>");
    expect(owner).toContain('data-viewer-role="OWNER"');
    expect(owner).toContain('aria-label="Owner review"');
    // both are marked real (no data-soon) — they call the live routes
    for (const act of ["owner-approve", "owner-publish"]) {
      expect(actTag(owner, act)).not.toContain('data-soon="true"');
    }
  });

  it("keeps the OWNER strip in the markup but hidden once the status moves on", () => {
    for (const status of ["DRAFT", "PUBLISHED", "ARCHIVED"] as const) {
      const html = renderEditorMain(makeModel({ viewerRole: "OWNER", status }));
      const at = html.indexOf('id="ed-owner-actions"');
      expect(at, status).toBeGreaterThan(0);
      expect(html.slice(html.lastIndexOf("<", at), html.indexOf(">", at)), status).toContain("hidden");
    }
  });

  // V50-04 fix round 2 (D3): a resubmit on an already-PUBLISHED article keeps
  // status = PUBLISHED, so the strip has to key off hasPendingRevision too —
  // otherwise the OWNER had no in-editor way to approve the new revision.
  it("opens the OWNER strip on a PUBLISHED article that has a pending revision", () => {
    const html = renderEditorMain(
      makeModel({ viewerRole: "OWNER", status: "PUBLISHED", hasPendingRevision: true }),
    );
    const at = html.indexOf('id="ed-owner-actions"');
    expect(at).toBeGreaterThan(0);
    expect(html.slice(html.lastIndexOf("<", at), html.indexOf(">", at))).not.toContain("hidden");
    expect(html).toContain("a new revision is waiting for approval");
    expect(html).toContain('data-act="owner-approve"');
    expect(html).toContain('data-act="owner-publish"');
  });

  it("keeps the strip hidden on a PUBLISHED article with no pending revision, and on ARCHIVED", () => {
    const published = renderEditorMain(
      makeModel({ viewerRole: "OWNER", status: "PUBLISHED", hasPendingRevision: false }),
    );
    const at = published.indexOf('id="ed-owner-actions"');
    expect(published.slice(published.lastIndexOf("<", at), published.indexOf(">", at))).toContain("hidden");

    const archived = renderEditorMain(
      makeModel({ viewerRole: "OWNER", status: "ARCHIVED", hasPendingRevision: true }),
    );
    const archAt = archived.indexOf('id="ed-owner-actions"');
    expect(
      archived.slice(archived.lastIndexOf("<", archAt), archived.indexOf(">", archAt)),
    ).toContain("hidden");
  });

  it("never opens the strip for a MEMBER even with a pending revision", () => {
    const member = renderEditorMain(
      makeModel({ viewerRole: "MEMBER", status: "PUBLISHED", hasPendingRevision: true }),
    );
    expect(member).not.toContain('id="ed-owner-actions"');
  });

  it("ships hasPendingRevision in the hidden state JSON the client script reads", () => {
    const html = renderEditorMain(
      makeModel({ viewerRole: "OWNER", status: "PUBLISHED", hasPendingRevision: true }),
    );
    expect(html).toContain('&quot;hasPendingRevision&quot;:true');
  });

  it("ships viewerRole in the hidden state JSON the client script reads", () => {
    const owner = renderEditorMain(makeModel({ viewerRole: "OWNER", status: "PENDING_REVIEW" }));
    expect(owner).toContain('&quot;viewerRole&quot;:&quot;OWNER&quot;');
    expect(owner).toContain('&quot;status&quot;:&quot;PENDING_REVIEW&quot;');
    const member = renderEditorMain(makeModel({ viewerRole: "MEMBER" }));
    expect(member).toContain('&quot;viewerRole&quot;:&quot;MEMBER&quot;');
  });

  it("renders the visible polite notice used by the not-yet-built controls", () => {
    const html = renderEditorMain(makeModel());
    expect(html).toContain('class="ed-toast" id="ed-toast" role="status" aria-live="polite" hidden');
    // Unsupported controls carry the reason on disabled buttons, never as a
    // baked-in enabled placeholder; every data-soon tag is disabled + titled.
    const soonTags = html.match(/<[^>]+data-soon="true"[^>]*>/g) ?? [];
    expect(soonTags.length).toBeGreaterThan(0);
    for (const act of ["margins", "columns", "page-size"]) {
      expect(html).toMatch(new RegExp(`data-act="${act}"[^>]*data-soon="true"`));
    }
    for (const tag of soonTags) {
      expect(tag).toContain("disabled");
      expect(tag).toContain('aria-disabled="true"');
      if (/data-act="(margins|columns|page-size)"/.test(tag)) {
        // Phase 5: paper-layout controls stay disabled with their own honest reason.
        expect(tag).toMatch(/Margins — The continuous Editorial Layout canvas|Columns — Articles use one reading column|Page size — There is no fixed A4 page sheet/);
      } else {
        expect(tag).toContain(SOON_TEXT);
      }
    }
  });
});


describe("renderEditorMain Phase 8 publishing controls and markup", () => {
  const SEO_REPORT = {
    checkedAt: "2027-01-01T10:00:00.000Z",
    version: 7,
    summary: { pass: 12, warning: 1, fail: 1 },
    items: [
      { id: "title", label: "Title length", status: "pass" as const, blocking: false, detail: "41 characters." },
      { id: "links", label: "Links", status: "warning" as const, blocking: false, detail: "No links in the body." },
      { id: "cover", label: "Cover image", status: "fail" as const, blocking: true, detail: "No cover image set." },
    ],
  };

  it("promotes share-preview, print-layout and web-layout to real controls", () => {
    const html = renderEditorMain(makeModel());
    for (const act of ["share-preview", "print-layout", "web-layout"]) {
      expect(SOON_RIBBON_ACTS, act).not.toContain(act);
      expect(actTag(html, act), act).not.toContain('data-soon="true"');
      expect(actTag(html, act), act).not.toContain("disabled");
    }
  });

  it("renders an Export control in the title bar and the overflow menu", () => {
    const html = renderEditorMain(makeModel());
    expect(html).toMatch(/<button type="button" class="share" data-act="export"[^>]*>Export<\/button>/);
    expect(html).toMatch(/<button type="button" role="menuitem" data-act="export"[^>]*>Export<\/button>/);
  });

  it("renders the full Article Preview overlay with viewport + width controls", () => {
    const html = renderEditorMain(makeModel());
    expect(html).toContain('<section class="ed-preview" id="ed-preview" aria-labelledby="ed-preview-title" hidden>');
    for (const act of [
      "pv-desktop",
      "pv-tablet",
      "pv-mobile",
      "pv-width-reading",
      "pv-width-wide",
      "pv-width-full",
      "pv-print",
      "pv-export",
      "pv-refresh",
      "pv-close",
      "pv-do-print",
    ]) {
      expect(html, act).toContain(`data-act="${act}"`);
    }
    expect(actTag(html, "pv-desktop")).toContain('aria-pressed="true"');
    expect(actTag(html, "pv-width-reading")).toContain('aria-pressed="true"');
    expect(html).toContain('id="ed-preview-frame" data-pv-device="desktop"');
    expect(html).toContain('id="ed-preview-article" data-efr-width="reading"');
    expect(html).toContain('id="ed-print-actions" hidden');
    // Honest capability label for PDF: browser print dialog, no server PDF.
    expect(html).toContain("Print / Save as PDF");
    expect(html).toContain("Uses your browser's print dialog");
  });

  it("renders the share preview, SEO check and export dialogs with error slots", () => {
    const html = renderEditorMain(makeModel());
    for (const id of ["ed-dlg-share-preview", "ed-dlg-seo", "ed-dlg-export"]) {
      expect(html, id).toContain(`class="ed-dlg" id="${id}"`);
      expect(html, id).toContain(`id="${id}-error" role="alert" hidden`);
    }
    expect(html).toContain('data-act="share-settings"');
    expect(html).toContain('data-act="seo-run"');
    expect(html).toContain('data-act="export-html"');
    expect(html).toContain('data-act="export-md"');
    expect(html).toContain('data-act="export-print-view"');
    expect(html).toContain("Print layout / Save as PDF");
  });

  it("renders the persisted SEO report when the document carries one, and an honest empty state otherwise", () => {
    expect(renderEditorMain(makeModel())).toContain("No SEO check saved yet");
    const withReport = renderEditorMain(
      makeModel({
        document: { schemaVersion: 1, blocks: [], publishing: { seo: SEO_REPORT } },
      }),
    );
    expect(withReport).toContain("12 passed · 1 warnings · 1 failed");
    expect(withReport).toContain("based on version 7");
    expect(withReport).toContain('data-seo-id="title" data-seo-status="pass"');
    expect(withReport).toContain('data-seo-id="links" data-seo-status="warning"');
    expect(withReport).toContain('data-seo-id="cover" data-seo-status="fail" data-blocking="true"');
    expect(withReport).toContain("No cover image set.");
    // The client bootstrap reads the saved report from its own hidden JSON.
    expect(withReport).toContain('<div id="ed-seo-data" hidden>');
    expect(withReport).toContain("&quot;checkedAt&quot;:&quot;2027-01-01T10:00:00.000Z&quot;");
    expect(renderEditorMain(makeModel())).toContain('<div id="ed-seo-data" hidden>null</div>');
  });

  it("escapes persisted SEO report fields and never trusts stored markup", () => {
    const html = seoReportHtml({
      ...SEO_REPORT,
      items: [
        {
          id: "title",
          label: "<b>Label</b>",
          status: "pass",
          blocking: false,
          detail: "<img src=x onerror=alert(1)>",
        },
      ],
      summary: { pass: 1, warning: 0, fail: 0 },
    });
    expect(html).not.toContain("<b>Label</b>");
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;b&gt;Label&lt;/b&gt;");
  });

  it("ships the immutable slug in the hidden client state for share preview and SEO", () => {
    const html = renderEditorMain(makeModel());
    expect(html).toContain('&quot;slug&quot;:&quot;thornandon-the-manor-records-0b8f2a4e&quot;');
  });
});

describe("Phase 5 professional editorial layout", () => {
  it("applies the persisted theme and accent to the root and marks the chosen controls", () => {
    const plain = renderEditorMain(makeModel());
    expect(plain).toContain('data-ed-theme="editorial"');
    expect(plain).toContain('data-ed-accent="burgundy"');
    const themed = renderEditorMain(
      makeModel({ document: { schemaVersion: 1, theme: "modern", accent: "ink", blocks: BLOCKS } }),
    );
    expect(themed).toContain('data-ed-theme="modern"');
    expect(themed).toContain('data-ed-accent="ink"');
    expect(actTag(themed, "theme-modern")).toContain('aria-pressed="true"');
    expect(actTag(themed, "theme-editorial")).toContain('aria-pressed="false"');
    expect(actTag(themed, "theme-archive")).toContain('aria-pressed="false"');
    expect(actTag(themed, "colour-ink")).toContain('aria-pressed="true"');
    expect(actTag(themed, "colour-burgundy")).toContain('aria-pressed="false"');
    expect(themed).toContain('&quot;theme&quot;:&quot;modern&quot;');
    expect(themed).toContain('&quot;accent&quot;:&quot;ink&quot;');
  });

  it("renders promoted Phase 5 controls enabled and keeps paper-layout controls honestly disabled", () => {
    const html = renderEditorMain(makeModel());
    for (const act of [
      "table",
      "wrap-text",
      "theme-modern",
      "theme-archive",
      "colour-burgundy",
      "colour-ink",
      "colour-green",
      "colour-blue",
      "colour-ochre",
    ]) {
      const tag = actTag(html, act);
      expect(tag, act).not.toBe("");
      expect(tag, act).not.toContain('data-soon="true"');
      expect(tag, act).not.toContain("disabled");
      expect(actName(html, act), act).not.toBe("");
    }
    for (const act of ["margins", "columns", "page-size"]) {
      const tag = actTag(html, act);
      expect(tag, act).toContain('data-soon="true"');
      expect(tag, act).toContain("disabled");
      expect(tag, act).toContain('aria-disabled="true"');
    }
    expect(html).toContain("Page size — There is no fixed A4 page sheet");
    expect(html).toContain("Columns — Articles use one reading column");
    expect(html).toContain("Margins — The continuous Editorial Layout canvas");
  });

  it("renders escaped editorial tables with header row, caption, alignment and editable cells", () => {
    const html = renderEditorMain(
      makeModel({
        document: {
          schemaVersion: 1,
          blocks: [
            {
              type: "table",
              rows: [
                ["Name", "Born"],
                ["Alice <b>bold</b>", "1801 & after"],
                ["Bob", "1799"],
              ],
              caption: "Parish register <script>alert(1)</script>",
              align: "full",
            },
            { type: "table", rows: [["Only", "body"]], headerRow: false, align: "center" },
          ],
        },
      }),
    );
    expect(html).toContain('class="ed-table-block" data-ed-table data-ed-align="full"');
    expect(html).toContain('<table class="ed-table" data-ed-align="full">');
    expect(html).toContain(
      '<caption contenteditable="true" data-ed-table-caption>Parish register &lt;script&gt;alert(1)&lt;/script&gt;</caption>',
    );
    expect(html).toContain(
      '<thead><tr><th contenteditable="true">Name</th><th contenteditable="true">Born</th></tr></thead>',
    );
    expect(html).toContain('<td contenteditable="true">Alice &lt;b&gt;bold&lt;/b&gt;</td>');
    expect(html).toContain('<td contenteditable="true">1801 &amp; after</td>');
    expect(html).not.toContain("Alice <b>bold</b>");
    expect(html).toContain('data-ed-header="off"');
    expect(html).toContain('data-ed-align="center"');
    expect(html.match(/<thead>/g)).toHaveLength(1);
  });

  it("renders picture wrap/size attributes and keeps defaults omitted", () => {
    const media = "6f5f0000-0000-4000-8000-000000000000";
    const html = renderEditorMain(
      makeModel({
        document: {
          schemaVersion: 1,
          blocks: [
            {
              type: "figure",
              mediaId: media,
              caption: "Wrapped off, small",
              alignment: "left",
              wrap: false,
              size: "small",
            },
            { type: "figure", mediaId: media, caption: "Default", alignment: "right" },
          ],
        },
      }),
    );
    expect(html).toContain('data-ed-align="left" data-ed-wrap="off" data-ed-size="small" contenteditable="false"');
    expect(html).toContain(
      `<figure class="ed-figure" data-ed-media="${media}" data-ed-align="right" contenteditable="false">`,
    );
  });

  it("renders hidden contextual picture/table toolbars outside the editable body and the caption dialog", () => {
    const html = renderEditorMain(makeModel());
    expect(html).toContain('id="ed-ctx-figure" role="toolbar" aria-label="Picture layout" hidden');
    expect(html).toContain('id="ed-ctx-table" role="toolbar" aria-label="Table tools" hidden');
    for (const act of [
      "ctx-figure-left",
      "ctx-figure-right",
      "ctx-figure-full",
      "ctx-figure-wrap",
      "ctx-figure-small",
      "ctx-figure-medium",
      "ctx-figure-large",
      "ctx-figure-caption",
      "ctx-table-row-add",
      "ctx-table-row-delete",
      "ctx-table-col-add",
      "ctx-table-col-delete",
      "ctx-table-header",
      "ctx-table-caption",
      "ctx-table-align-left",
      "ctx-table-align-center",
      "ctx-table-align-full",
      "ctx-table-delete",
    ]) {
      expect(html, act).toContain(`data-act="${act}"`);
      expect(actTag(html, act), act).not.toContain('data-soon="true"');
      expect(actName(html, act), act).not.toBe("");
    }
    expect(html).toContain('id="ed-dlg-caption"');
    expect(html).toContain('data-act="caption-save"');
    expect(html.indexOf('id="ed-ctx-figure"')).toBeLessThan(html.indexOf('id="ed-doc"'));
  });
});

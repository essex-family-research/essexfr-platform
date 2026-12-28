// renderEditorMain invariants (V50-04 M4): the fragment must follow the
// approved mockup skeleton (title bar / 9 tabs / ribbon / canvas / right
// panel / status bar), render every K control the design inventory marks
// working, never render a C control, keep Version history visibly disabled,
// escape all model strings, number citations by first use and ship the
// hidden state JSON + mobile disclosure the client script wires up.

import { describe, expect, it } from "vitest";
import {
  CHECK_LABELS,
  autosaveText,
  citationOrder,
  renderEditorMain,
  savedText,
  statusLabel,
} from "./render";
import type { EditorBlock, EditorChecklistItem, EditorModel } from "./types";

function checklistItem(
  id: string,
  passed: boolean,
  blocking: boolean,
  detail: string,
): EditorChecklistItem {
  return { id, passed, blocking, detail };
}

const CHECKLIST_ITEMS: EditorChecklistItem[] = [
  checklistItem("title", true, true, "12/120"),
  checklistItem("summary", false, true, "18/40"),
  checklistItem("body", true, true, "642 words, 2 headings"),
  checklistItem("source", true, true, "2 cited"),
  checklistItem("cover", false, true, "missing"),
  checklistItem("imageMetadata", true, true, "1/1"),
  checklistItem("seo", true, true, "84/160"),
  checklistItem("topics", true, true, "3/10"),
  checklistItem("secondImage", false, false, "1/2"),
  checklistItem("subheading", false, false, "no heading2"),
  checklistItem("termCoverage", true, false, "2 used"),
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
  { type: "bulletList", runs: [{ text: "one" }, { text: "two" }] },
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
    ...overrides,
  };
}

const K_ACTS = [
  "save-now",
  "back-to-research",
  "undo",
  "redo",
  "bold",
  "italic",
  "underline",
  "strike",
  "list-bullet",
  "list-number",
  "block-quote",
  "block-normal",
  "block-h1",
  "block-h2",
  "find",
  "check",
  "pictures",
  "insert-quote",
  "insert-link",
  "theme-editorial",
  "cover-image",
  "card-preview",
  "figure-left",
  "figure-full",
  "reader-view",
  "accessibility",
  "insert-citation",
  "find-source",
  "bibliography",
  "spelling",
  "reading",
  "outline",
  "sources-panel",
  "checklist",
  "zoom-100",
  "define-term",
  "image-licence",
  "discover-card",
  "seo-check",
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
] as const;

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

  it("keeps Version history visible but disabled with a reason tooltip (D)", () => {
    const line = html.slice(html.indexOf("version-history") - 120, html.indexOf("version-history") + 220);
    expect(line).toContain('aria-disabled="true"');
    expect(line).toContain("not available yet");
    expect(line).toContain("is-disabled");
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

  it("renders every K control from the design inventory with a data-act", () => {
    for (const act of K_ACTS) {
      expect(html, `missing K act ${act}`).toContain(`data-act="${act}"`);
    }
  });

  it("never renders C (cut) controls from the mockup", () => {
    for (const cut of [
      ">Paste<",
      ">Cut<",
      "Clipboard",
      "Footnote",
      "AI assist",
      "Dictate",
      ">Documents<",
      "Family tree",
      "Timeline",
      ">Place<",
      ">Table<",
      "Modern",
      ">Archive<",
      "Margins",
      "Columns",
      "Page size",
      "Wrap text",
      "Record image",
      ">Archive ref<",
      "Verify links",
      "Readability",
      "AI review",
      "Comments",
      "Suggesting",
      "Accept changes",
      ">Versions<",
      ">Compare<",
      "Print layout",
      "Web layout",
      "Fit page",
      ">Person<",
      ">Parish<",
      "Date check",
      "Historic map",
      "Transcribe",
      "Summarise",
      "Fact check",
      "Duplicate check",
      "Share preview",
      "EssexFR compact",
      "English (UK)",
      "Page 1 of 1",
    ]) {
      expect(html, `C control leaked: ${cut}`).not.toContain(cut);
    }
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

  it("renders the canvas article with kicker, title, dek, byline and contenteditable body", () => {
    expect(html).toContain('<main class="canvas" id="ed-canvas">');
    expect(html).toContain('id="ed-h1"');
    expect(html).toContain("Thornandon the manor records");
    expect(html).toContain('id="ed-doc" contenteditable="true"');
    expect(html).toContain('aria-label="Article body"');
    expect(html).toContain('id="ed-minutes"');
    expect(html).toContain(">4</span> min read");
    expect(html).toContain(">Draft</span>");
    expect(html).toContain('<div class="kicker">manor · Thornandon</div>');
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
    expect(html).toMatch(/data-vis="PRIVATE"[^>]*aria-pressed="true"/);
    expect(html).toMatch(/data-vis="SHARED"[^>]*aria-pressed="false"/);
    expect(html).toMatch(/data-vis="PUBLIC"[^>]*aria-pressed="false"/);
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
    expect(html.match(/data-blocking="true"/g)).toHaveLength(8); // cover/seo/topics block Public only among blockers? no — 8 blocking rows in fixture
    expect(html).toContain('class="check-detail">18/40<');
    expect(html).toContain("Failed: </span>");
    expect(html).toContain("Passed: </span>");
    expect(html.match(/class="check( warn)?"/g)).toHaveLength(11);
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
        "articleId",
        "byline",
        "categoryIds",
        "coverMediaId",
        "facetIds",
        "facetOptions",
        "images",
        "requestedVisibility",
        "saveState",
        "savedAt",
        "seoDescription",
        "shareRecipients",
        "sources",
        "status",
        "summary",
        "tags",
        "terms",
        "title",
        "version",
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
    expect(html).toContain("Add a 40–300 character summary in Discover &amp; sharing.");
    expect(html).toContain('id="ed-source-empty"');
    expect(html).toContain("Checks appear after the first save.");
    expect(html).toContain('id="ed-share-empty"');
    expect(html).toContain(">Draft</span>");
    expect(html).not.toContain("undefined");
    expect(html).not.toContain('src="/api/editor/media/null"');
  });
});

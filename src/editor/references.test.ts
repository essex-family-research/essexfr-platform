// Phase 6 — references, research blocks and published-markdown directives.
// Covers the platform modules, the reader markdown grammar, editor SSR and
// the editor-script ↔ platform parity of the deterministic local link check.

import { describe, expect, it } from "vitest";
import { EDITOR_SCRIPT } from "./editor-script";
import {
  checkSourcesLocal,
  citationMarkerText,
  citationStyleDirective,
  citationStyleFromMarkdown,
  decodeNotesPayload,
  encodeDirectivePayload,
  type ReferenceSourceLike,
} from "./references";
import { renderEditorMain } from "./render";
import {
  noteRefHtml,
  parseResearchBlockPayload,
  renderEditorNotesHtml,
  renderNotesSectionHtml,
  renderResearchBlockHtml,
  researchBlockPayload,
  type FamilyTreeBlock,
  type PersonProfileBlock,
  type TimelineBlock,
} from "./research-blocks";
import { renderMarkdown } from "../research/markdown";
import { restoreLiteralMarkers } from "./editorial";
import { renderBlogArticlePage } from "../blog/pages";
import type { EditorModel } from "./types";

const SOURCE_A = "22222222-0000-4000-8000-000000000000";
const SOURCE_B = "33333333-0000-4000-8000-000000000000";
const NOTE_1 = "44444444-0000-4000-8000-000000000000";

const FAMILY: FamilyTreeBlock = {
  type: "familyTree",
  title: "The Smiths | of Thornandon",
  people: [
    { name: "John Smith", relation: "father", born: "1610", died: "1670" },
    { name: "Mary Smith", relation: "daughter" },
  ],
};
const PERSON: PersonProfileBlock = {
  type: "personProfile",
  name: "John Smith",
  relation: "Yeoman",
  born: "1610",
  died: "1670",
  residence: "Thornandon",
  note: "Named in the 1642 rental.",
  sourceId: SOURCE_A,
};
const TIMELINE: TimelineBlock = {
  type: "timeline",
  title: "Life events",
  events: [
    { date: "1642", text: "Rental enrolled" },
    { date: "1650", text: "Married at St Mary" },
  ],
};

describe("Phase 6 citation style helpers", () => {
  it("reads the style directive, defaulting to numbered", () => {
    expect(citationStyleFromMarkdown("Plain body [1]")).toBe("numbered");
    expect(citationStyleFromMarkdown("{{efr:style|essexfr-compact}}\n\nBody")).toBe("essexfr-compact");
    expect(citationStyleFromMarkdown("{{efr:style|numbered}}\n\nBody")).toBe("numbered");
    expect(citationStyleFromMarkdown("Text\n{{efr:style|essexfr-compact}}")).toBe("essexfr-compact");
  });

  it("renders numbered [n] or compact n markers and emits the directive only for compact", () => {
    expect(citationMarkerText("numbered", 3)).toBe("[3]");
    expect(citationMarkerText("essexfr-compact", 3)).toBe("3");
    expect(citationStyleDirective("numbered")).toBe("");
    expect(citationStyleDirective("essexfr-compact")).toBe("{{efr:style|essexfr-compact}}");
  });

  it("encodes payloads without directive delimiters and decodes them losslessly", () => {
    const value = { title: "A | B {C} \"D\"", people: [{ name: "x" }] };
    const encoded = encodeDirectivePayload(value);
    expect(encoded).not.toMatch(/[|{}]/);
    expect(JSON.parse(decodeURIComponent(encoded))).toEqual(value);
  });

  it("decodes notes payloads defensively", () => {
    const encoded = encodeDirectivePayload(["First note", "Second note"]);
    expect(decodeNotesPayload(encoded)).toEqual(["First note", "Second note"]);
    expect(decodeNotesPayload("not-json")).toEqual([]);
    expect(decodeNotesPayload(encodeDirectivePayload(["ok", 3, "", "x".repeat(501), "line\nbreak"]))).toEqual([
      "ok",
    ]);
  });
});

describe("Phase 6 local source checks (Verify links)", () => {
  const valid: ReferenceSourceLike = {
    label: "Census",
    citationText: "1851 Census, TNA HO107",
    url: "https://example.org/census",
  };

  it("passes valid HTTPS and archive-reference sources", () => {
    const results = checkSourcesLocal([
      valid,
      { label: "Register", citationText: "Burials 1840", archiveRef: "D/P 123" },
    ]);
    expect(results.every((r) => r.ok)).toBe(true);
  });

  it("reports URL, archive and duplicate issues without any network access", () => {
    const results = checkSourcesLocal([
      { label: "Plain", citationText: "No locator" },
      { label: "Http", citationText: "Old link", url: "http://example.org/x" },
      { label: "Creds", citationText: "Bad link", url: "https://user:pass@example.org/x" },
      { label: "Space", citationText: "Spaced link", url: "https://example.org/a b" },
      { label: "Archive", citationText: "Bad ref", archiveRef: "---" },
      { label: "<b>Html</b>", citationText: "Markup", url: "https://example.org/census" },
      { ...valid },
    ]);
    expect(results[0].issues).toContain("Add an HTTPS URL or an archive reference.");
    expect(results[1].issues).toContain("The URL must start with https://.");
    expect(results[2].issues).toContain("The URL contains credentials.");
    expect(results[3].issues).toContain("The URL contains spaces or control characters.");
    expect(results[4].issues).toContain("The archive reference needs at least one letter or digit.");
    expect(results[5].issues).toContain("Text fields must not contain raw HTML.");
    expect(results[6].issues.join(" ")).toContain("Looks like a duplicate of");
    expect(results[6].issues.join(" ")).toContain("<b>Html</b>");
  });

  it("matches the editor-script copy byte-for-byte over the fixture corpus", () => {
    const start = EDITOR_SCRIPT.indexOf("/* source-check:start */");
    const end = EDITOR_SCRIPT.indexOf("/* source-check:end */");
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    const code = EDITOR_SCRIPT.slice(start, end);
    const WS =
      "\t\n\u000b\u000c\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000";
    const factory = new Function(
      "WS",
      "hasNewline",
      `${code}\nreturn sourceCheckLocal;`,
    ) as (ws: string, hasNewline: (t: string) => boolean) => typeof checkSourcesLocal;
    const scriptCheck = factory(WS, (text) => text.includes("\n") || text.includes("\r"));
    const fixture: ReferenceSourceLike[] = [
      valid,
      { label: "Register", citationText: "Burials 1840", archiveRef: "D/P 123" },
      { label: "Plain", citationText: "No locator" },
      { label: "Http", citationText: "Old link", url: "http://example.org/x" },
      { label: "Creds", citationText: "Bad link", url: "https://user:pass@example.org/x" },
      { label: "Archive", citationText: "Bad ref", archiveRef: "---" },
      { label: "<b>Html</b>", citationText: "Markup", url: "https://example.org/census" },
      { ...valid },
    ];
    expect(scriptCheck(fixture)).toEqual(checkSourcesLocal(fixture));
  });
});

describe("Phase 6 research block decode + render", () => {
  it("round-trips all three block types through the directive payload", () => {
    for (const block of [FAMILY, PERSON, TIMELINE]) {
      const encoded = encodeDirectivePayload(researchBlockPayload(block));
      expect(parseResearchBlockPayload(block.type, encoded)).toEqual(block);
    }
  });

  it("drops malformed or unsafe payloads", () => {
    expect(parseResearchBlockPayload("familyTree", "bad")).toBeNull();
    expect(parseResearchBlockPayload("unknown", "e30")).toBeNull();
    expect(parseResearchBlockPayload("timeline", encodeDirectivePayload({ title: "T", events: [] }))).toBeNull();
    expect(
      parseResearchBlockPayload("familyTree", encodeDirectivePayload({ title: "T", people: [{ name: "<b>x</b>" }] })),
    ).toBeNull();
    expect(
      parseResearchBlockPayload("personProfile", encodeDirectivePayload({ name: "N", sourceId: "nope" })),
    ).toBeNull();
    expect(
      parseResearchBlockPayload(
        "familyTree",
        encodeDirectivePayload({
          title: "T",
          people: Array.from({ length: 21 }, () => ({ name: "N" })),
        }),
      ),
    ).toBeNull();
  });

  it("renders reader markup with every field escaped and no editor controls", () => {
    const html = renderResearchBlockHtml(FAMILY);
    expect(html).toContain('class="research-block research-familyTree"');
    expect(html).toContain("The Smiths | of Thornandon");
    expect(html).toContain("b. 1610 · d. 1670");
    expect(html).not.toContain("data-act=");
    const unsafe = {
      type: "timeline",
      title: "<script>alert(1)</script>",
      events: [{ date: "1642", text: "<img src=x onerror=alert(1)>" }],
    } as TimelineBlock;
    const escaped = renderResearchBlockHtml(unsafe);
    expect(escaped).not.toContain("<script>");
    expect(escaped).not.toContain("<img");
    expect(escaped).toContain("&lt;script&gt;");
  });

  it("renders editor markup with payload, block id and edit/remove buttons", () => {
    const html = renderResearchBlockHtml(PERSON, { editor: true, blockId: "rb-2", sourceLabel: "Census" });
    expect(html).toContain('data-ed-research="personProfile"');
    expect(html).toContain('data-ed-rb-id="rb-2"');
    expect(html).toContain("contenteditable=\"false\"");
    expect(html).toContain('data-act="edit-research"');
    expect(html).toContain('data-act="remove-research"');
    expect(html).toContain("Linked source: Census");
    expect(html).toContain("data-ed-payload=");
  });

  it("renders notes sections with escaped text", () => {
    expect(noteRefHtml(2)).toBe('<sup class="note-ref"><a href="#research-note-2">2</a></sup>');
    const notes = renderNotesSectionHtml(["First", "<b>Second</b>"]);
    expect(notes).toContain('id="research-note-1"');
    expect(notes).toContain("&lt;b&gt;Second&lt;/b&gt;");
    expect(renderNotesSectionHtml([])).toBe("");
    const editor = renderEditorNotesHtml([
      { id: NOTE_1, text: "A note" },
    ]);
    expect(editor).toContain('id="ed-notes"');
    expect(editor).toContain(`data-ed-note-item="${NOTE_1}"`);
  });
});

describe("Phase 6 published markdown rendering (reader parity)", () => {
  it("strips the style directive and renders compact markers + compact ref class input", () => {
    const compact = renderMarkdown(
      "{{efr:style|essexfr-compact}}\n\nFirst sentence[1] and again[1] and [2].",
      { autolink: true },
    );
    expect(compact).not.toContain("efr:style");
    expect(compact).toContain('<sup class="refn refn--compact">1</sup>');
    expect(compact).toContain('<sup class="refn refn--compact">2</sup>');
    expect(compact).not.toContain("[1]");
    const numbered = renderMarkdown("First sentence[1].", { autolink: true });
    expect(numbered).toContain('<sup class="refn">[1]</sup>');
    const legacy = renderMarkdown("First sentence[1].");
    expect(legacy).toContain("First sentence[1].");
  });

  it("renders inline note references and the endnotes section", () => {
    const encoded = encodeDirectivePayload(["First note, see TNA PROB 11/123.", "<script>x</script>"]);
    const md = `Body text{{efr:note|1}} and more{{efr:note|2}}.\n\n{{efr:notes|${encoded}}}`;
    const html = renderMarkdown(md);
    expect(html).not.toContain("efr:note");
    expect(html).not.toContain("efr:notes");
    expect(html).toContain('<sup class="note-ref"><a href="#research-note-1">1</a></sup>');
    expect(html).toContain('id="research-note-1"');
    expect(html).toContain("First note, see TNA PROB 11/123.");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;x&lt;/script&gt;");
  });

  it("renders research blocks from directives and drops malformed ones", () => {
    const enc = (block: unknown): string => encodeDirectivePayload(researchBlockPayload(block as FamilyTreeBlock));
    const md = [
      "{{efr:rb|familyTree|" + enc(FAMILY) + "}}",
      "{{efr:rb|personProfile|" + enc(PERSON) + "}}",
      "{{efr:rb|timeline|" + enc(TIMELINE) + "}}",
      "{{efr:rb|familyTree|not-json}}",
      "{{efr:rb|timeline|" + encodeDirectivePayload({ title: "T", events: [{ date: "1", text: "<svg onload=alert(1)>" }] }) + "}}",
    ].join("\n\n");
    const html = renderMarkdown(md);
    expect(html).toContain('class="research-block research-familyTree"');
    expect(html).toContain('class="research-block research-personProfile"');
    expect(html).toContain('class="research-block research-timeline"');
    expect(html).not.toContain("efr:rb");
    expect(html).not.toContain("<svg");
    expect(html).not.toContain("not-json");
    expect(html).not.toContain("onload");
  });

  it("keeps ordinary Phase 4 inline/block format markers working beside directives", () => {
    const html = renderMarkdown(
      "{{efr|m=u|underlined}} and {{efr:note|1}}\n\n{{efr:notes|" + encodeDirectivePayload(["One note."]) + "}}",
    );
    expect(html).toContain("<u>underlined</u>");
    expect(html).toContain('<sup class="note-ref"><a href="#research-note-1">1</a></sup>');
    expect(html).toContain("One note.");
  });
});

describe("Phase 6 editor SSR", () => {
  const model: EditorModel = {
    articleId: "0b8f2a4e-1c3d-4f6a-9b21-7f0a2c5d9e11",
    version: 3,
    savedAt: "2026-12-28T11:40:00.000Z",
    title: "References",
    summary: "",
    seoDescription: "",
    document: {
      schemaVersion: 1,
      citationStyle: "essexfr-compact",
      notes: [{ id: NOTE_1, text: "A footnote from the membrane." }],
      blocks: [
        { type: "paragraph", runs: [{ text: "Cited", citationId: SOURCE_A, noteId: NOTE_1 }] },
        FAMILY,
        PERSON,
        TIMELINE,
      ],
    },
    sources: [
      { id: SOURCE_A, label: "Census", citationText: "1851 Census, TNA HO107", url: "https://example.org/census" },
      { id: SOURCE_B, label: "Register", citationText: "Burials 1840", archiveRef: "D/P 123" },
    ],
    images: [],
    terms: [],
    facetIds: [],
    categoryIds: [],
    tags: [],
    coverMediaId: null,
    requestedVisibility: "PRIVATE",
    visibility: "PRIVATE",
    status: "DRAFT",
    checklist: { items: [], passed: 0, total: 11 },
    byline: { authorName: "Michael J", minutesRead: 1 },
    saveState: "saved",
    shareRecipients: [],
    facetOptions: [],
    discoverCardHtml: "",
    hasPendingRevision: false,
    viewerRole: "MEMBER",
  };

  it("renders compact citation markers, bibliography style and notes", () => {
    const html = renderEditorMain(model);
    expect(html).toContain('data-ed-cite="' + SOURCE_A + '" contenteditable="false">1</sup>');
    expect(html).toContain('data-ed-note="' + NOTE_1 + '" contenteditable="false">1</sup>');
    expect(html).toContain('data-bib-style="compact"');
    expect(html).toContain('class="refs-compact"');
    expect(html).toContain('id="ed-notes"');
    expect(html).toContain("A footnote from the membrane.");
    expect(html).toContain("1851 Census, TNA HO107");
    expect(html).not.toContain("Burials 1840</li>"); // uncited source stays out
  });

  it("renders research blocks with editor controls and source labels", () => {
    const html = renderEditorMain(model);
    expect(html).toContain('data-ed-research="familyTree"');
    expect(html).toContain('data-ed-research="personProfile"');
    expect(html).toContain('data-ed-research="timeline"');
    expect(html).toContain('data-act="edit-research"');
    expect(html).toContain('data-act="remove-research"');
    expect(html).toContain("Linked source: Census");
    expect(html).toContain("The Smiths | of Thornandon");
    expect(html).toContain("1642");
  });

  it("renders the Source library search, per-source Cite button and Notes card", () => {
    const html = renderEditorMain(model);
    expect(html).toContain('id="ed-source-search"');
    expect(html).toContain('id="ed-source-count"');
    expect(html).toContain('data-act="cite-source"');
    expect(html).toContain('id="ed-card-notes"');
    expect(html).toContain('data-act="add-note"');
    expect(html).toContain("Archive: D/P 123");
  });

  it("marks the active citation style chip pressed and promotes the real controls", () => {
    const html = renderEditorMain(model);
    const compactTag = html.match(/<button[^>]+data-act="citation-style"[^>]*>/)?.[0] ?? "";
    const numberTag = html.match(/<button[^>]+data-act="citation-numbering"[^>]*>/)?.[0] ?? "";
    expect(compactTag).toContain('aria-pressed="true"');
    expect(compactTag).not.toContain('data-soon="true"');
    expect(numberTag).toContain('aria-pressed="false"');
    expect(numberTag).not.toContain('data-soon="true"');
    for (const act of ["archive-ref", "verify-links", "footnote", "family-tree", "timeline", "person"]) {
      const tag = html.match(new RegExp(`<button[^>]+data-act="${act}"[^>]*>`))?.[0] ?? "";
      expect(tag, act).not.toBe("");
      expect(tag, act).not.toContain('data-soon="true"');
      expect(tag, act).not.toContain("disabled");
    }
    // record-image stays honestly disabled with its reason
    const record = html.match(/<button[^>]+data-act="record-image"[^>]*>/)?.[0] ?? "";
    expect(record).toContain('data-soon="true"');
    expect(record).toContain("disabled");
  });

  it("renders numbered markers by default when no style is set", () => {
    const numbered = renderEditorMain({
      ...model,
      document: {
        schemaVersion: 1,
        blocks: [{ type: "paragraph", runs: [{ text: "Cited", citationId: SOURCE_A }] }],
      },
    });
    expect(numbered).toContain('data-ed-cite="' + SOURCE_A + '" contenteditable="false">[1]</sup>');
    expect(numbered).toContain('data-bib-style="numbered"');
    expect(numbered).not.toContain("refs-compact");
  });

  it("escapes research block and note text in the SSR output", () => {
    const html = renderEditorMain({
      ...model,
      document: {
        schemaVersion: 1,
        notes: [{ id: NOTE_1, text: "<script>alert(1)</script>" }],
        blocks: [
          { type: "timeline", title: "<b>Bad</b>", events: [{ date: "1", text: "<img src=x onerror=1>" }] },
        ],
      },
    });
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("&lt;b&gt;Bad&lt;/b&gt;");
  });
});

describe("Phase 6 article reader parity (Editor → Preview → Reader)", () => {
  const baseArticle = {
    articleId: "a1",
    slug: "phase6-reader-parity",
    title: "Phase 6 reader parity",
    excerpt: "A summary of the phase 6 reader test.",
    authorDisplayName: "Author",
    revisionId: "r1",
    publishedAt: "2026-12-20T10:00:00.000Z",
    updatedAt: "2026-12-21T10:00:00.000Z",
    version: 1,
  };
  const citations = [
    {
      citationId: "cit1",
      sourceTitle: "1851 Census, TNA HO107",
      sourceUrl: "https://example.org/census",
      locator: null,
      ordinal: 1,
    },
  ];

  it("renders compact markers, compact bibliography, notes and research blocks identically to the editor", () => {
    const bodyMarkdown = [
      "{{efr:style|essexfr-compact}}",
      "",
      "A cited claim[1] with a footnote{{efr:note|1}}.",
      "",
      "{{efr:rb|timeline|" +
        encodeDirectivePayload({ title: "Events", events: [{ date: "1642", text: "Rental enrolled" }] }) +
        "}}",
      "",
      "{{efr:notes|" + encodeDirectivePayload(["A note from the membrane."]) + "}}",
    ].join("\n");
    const html = renderBlogArticlePage({
      article: { ...baseArticle, bodyMarkdown },
      citations,
      categories: [],
      tags: [],
    });
    expect(html).toContain('<sup class="refn refn--compact">1</sup>');
    expect(html).not.toContain('<sup class="refn">[1]</sup>');
    expect(html).toContain('class="blog-citations blog-citations--compact"');
    expect(html).toContain(">References</h2>");
    expect(html).toContain('id="research-note-1"');
    expect(html).toContain("A note from the membrane.");
    expect(html).toContain('class="research-block research-timeline"');
    expect(html).toContain("Rental enrolled");
    expect(html).not.toContain("efr:");
  });

  it("keeps numbered style markup byte-compatible with Phase 4", () => {
    const html = renderBlogArticlePage({
      article: { ...baseArticle, bodyMarkdown: "A numbered claim[1]." },
      citations,
      categories: [],
      tags: [],
    });
    expect(html).toContain('<sup class="refn">[1]</sup>');
    expect(html).toContain('<ol class="blog-citations">');
    expect(html).toContain(">Sources</h2>");
    expect(html).toContain('<ol class="blog-citations">');
    expect(html).not.toContain('class="blog-citations blog-citations--compact"');
    expect(html).not.toContain('class="refn refn--compact"');
  });
});

describe("Phase 6 table templates (Evidence Matrix / Evidence Comparison reuse Table Template)", () => {
  const matrixTable = {
    type: "table" as const,
    template: "evidence-matrix" as const,
    caption: "Evidence matrix",
    headerRow: true,
    rows: [
      ["Claim", "Source", "Evidence", "Assessment"],
      ["John Smith held the east wing", "1851 Census", "HO107/123", "Supported"],
    ],
  };

  it("renders the template marker in the public reader with escaped cells and mobile scroll wrapper", () => {
    const encoded = encodeDirectivePayload("Evidence matrix");
    const markdown = `{{efr:table|a=full;cap=${encoded};tpl=evidence-matrix|Claim~Source~Evidence~Assessment#Claim <b>~Census~HO107~Supported}}`;
    const html = renderMarkdown(markdown);
    expect(html).toContain('data-efr-template="evidence-matrix"');
    expect(html).toContain('class="efr-table-scroll efr-table-scroll--evidence-matrix"');
    expect(html).toContain('class="efr-table efr-table--evidence-matrix"');
    expect(html).toContain("<th scope=\"col\">Claim</th>");
    expect(html).toContain("Claim &lt;b&gt;");
    expect(html).not.toContain("<b>");
    expect(html).not.toContain("tpl=");
  });

  it("rejects an unknown template value in the marker parser (escaped fallback, never markup)", () => {
    const html = renderMarkdown("{{efr:table|tpl=grid|A~B#C~D}}");
    expect(html).not.toContain("data-efr-template");
    expect(html).not.toContain("<table");
    expect(html).toContain("{{efr:table|tpl=grid|A~B#C~D}}");
  });

  it("renders the editor template attribute, toolbar template controls and serialises template canonically", () => {
    const html = renderEditorMain({
      ...minimalModelForTemplate(),
      document: { schemaVersion: 1, blocks: [matrixTable] },
    });
    expect(html).toContain('data-ed-table');
    expect(html).toContain('data-ed-template="evidence-matrix"');
    expect(html).toContain('data-act="ctx-table-template-standard"');
    expect(html).toContain('data-act="ctx-table-template-matrix"');
    expect(html).toContain('data-act="ctx-table-template-comparison"');
    expect(html).toContain('aria-label="Table template Evidence matrix"');
    // script reads + writes the template attribute through serializeTable/buildTable
    expect(EDITOR_SCRIPT).toContain('var TABLE_TEMPLATE_PRESETS = {');
    expect(EDITOR_SCRIPT).toContain('"evidence-matrix": {');
    expect(EDITOR_SCRIPT).toContain('["Claim", "Source", "Evidence", "Assessment"]');
    expect(EDITOR_SCRIPT).toContain('["Item", "Record A", "Record B", "Assessment"]');
    expect(EDITOR_SCRIPT).toContain('if (tpl === "evidence-matrix" || tpl === "evidence-comparison") block.template = tpl;');
    expect(EDITOR_SCRIPT).toContain('table.setAttribute("data-ed-template", template);');
    expect(EDITOR_SCRIPT).toContain('wrap.setAttribute("data-ed-template", template);');
    expect(EDITOR_SCRIPT).toContain("function rebuildTablePreset(table, template)");
  });

  function minimalModelForTemplate(): EditorModel {
    return {
      articleId: "0b8f2a4e-1c3d-4f6a-9b21-7f0a2c5d9e11",
      version: 1,
      savedAt: "2026-12-28T11:40:00.000Z",
      title: "Templates",
      summary: "",
      seoDescription: "",
      document: { schemaVersion: 1, blocks: [] },
      sources: [],
      images: [],
      terms: [],
      facetIds: [],
      categoryIds: [],
      tags: [],
      coverMediaId: null,
      requestedVisibility: "PRIVATE",
      visibility: "PRIVATE",
      status: "DRAFT",
      checklist: { items: [], passed: 0, total: 11 },
      byline: { authorName: "Michael J", minutesRead: 1 },
      saveState: "saved",
      shareRecipients: [],
      facetOptions: [],
      discoverCardHtml: "",
      hasPendingRevision: false,
      viewerRole: "MEMBER",
    };
  }
});

describe("Phase 6 Collections reuse and Parish wiring", () => {
  const model: EditorModel = {
    articleId: "0b8f2a4e-1c3d-4f6a-9b21-7f0a2c5d9e11",
    version: 2,
    savedAt: "2026-12-28T11:40:00.000Z",
    title: "Thornandon parish",
    summary: "A summary of the parish study.",
    seoDescription: "",
    document: { schemaVersion: 1, blocks: [] },
    sources: [],
    images: [],
    terms: [],
    facetIds: ["99999999-0000-4000-8000-000000000000"],
    categoryIds: [],
    tags: ["Thornandon", "Essex"],
    coverMediaId: null,
    requestedVisibility: "PRIVATE",
    visibility: "PRIVATE",
    status: "DRAFT",
    checklist: { items: [], passed: 0, total: 11 },
    byline: { authorName: "Michael J", minutesRead: 1 },
    saveState: "saved",
    shareRecipients: [],
    facetOptions: [{ id: "99999999-0000-4000-8000-000000000000", label: "Parish records" }],
    discoverCardHtml: "",
    hasPendingRevision: false,
    viewerRole: "MEMBER",
  };

  it("renders Collections links as real anchors to the existing Maps/Wills apps (no duplicate apps)", () => {
    const html = renderEditorMain(model);
    const documents = html.match(/<a[^>]+data-act="documents"[^>]*>/)?.[0] ?? "";
    const map = html.match(/<a[^>]+data-act="map"[^>]*>/)?.[0] ?? "";
    const historic = html.match(/<a[^>]+data-act="historic-map"[^>]*>/)?.[0] ?? "";
    expect(documents).toContain('href="https://essexfr.org/wills"');
    expect(documents).toContain('target="_blank"');
    expect(documents).toContain('rel="noopener noreferrer"');
    expect(map).toContain('href="https://essexfr.org/maps"');
    expect(historic).toContain('href="https://essexfr.org/maps"');
    for (const tag of [documents, map, historic]) {
      expect(tag).not.toContain("data-soon");
      expect(tag).not.toContain("disabled");
    }
    expect(EDITOR_SCRIPT).toContain('"documents": actOpenCollections');
    expect(EDITOR_SCRIPT).toContain('"map": actOpenCollections');
    expect(EDITOR_SCRIPT).toContain('"historic-map": actOpenCollections');
    expect(EDITOR_SCRIPT).toContain('window.open(href, "_blank", "noopener,noreferrer")');
  });

  it("promotes Parish to a real metadata + Discover-filters helper dialog (no fake parish database)", () => {
    const html = renderEditorMain(model);
    const parish = html.match(/<button[^>]+data-act="parish"[^>]*>/)?.[0] ?? "";
    expect(parish).not.toBe("");
    expect(parish).not.toContain("data-soon");
    expect(parish).not.toContain("disabled");
    expect(html).toContain('id="ed-dlg-parish"');
    expect(html).toContain('id="ed-parish-meta"');
    expect(html).toContain('id="ed-parish-links"');
    expect(html).toContain("no separate parish database is built");
    expect(EDITOR_SCRIPT).toContain('"parish": actParish');
    expect(EDITOR_SCRIPT).toContain('parishLink(links, "Open Discover research", "/community")');
    expect(EDITOR_SCRIPT).toContain('"/community?q=" + encodeURIComponent(queries[k])');
    expect(EDITOR_SCRIPT).toContain('parishLink(links, "Open Collections Maps", COLLECTIONS_MAPS_URL)');
    expect(EDITOR_SCRIPT).toContain('parishRow(meta, "Topics"');
  });

  it("keeps still-deferred research controls honestly disabled (record image, place, date check)", () => {
    const html = renderEditorMain(model);
    for (const act of ["record-image", "place", "date-check"]) {
      const tag = html.match(new RegExp(`<button[^>]+data-act="${act}"[^>]*>`))?.[0] ?? "";
      expect(tag, act).toContain('data-soon="true"');
      expect(tag, act).toContain("disabled");
    }
  });
});

describe("Phase 6 compatibility with Phase 5 literal-marker escaping (QA F2)", () => {
  it("restores sentinel-escaped literal notes/markers as visible text while rendering generated Phase 6 markers", () => {
    const notes = encodeDirectivePayload(["Real note."]);
    const md = `Literal {{\uE000efr:note|1}} and real{{efr:note|1}}\n\n{{efr:notes|${notes}}}`;
    const html = renderMarkdown(md);
    expect(html).toContain("Literal {{efr:note|1}} and real");
    expect(html).toContain('<sup class="note-ref"><a href="#research-note-1">1</a></sup>');
    expect(html).toContain("Real note.");
    // the restored literal is never re-parsed as a second note reference
    expect((html.match(/class="note-ref"/g) ?? []).length).toBe(1);
  });

  it("restores sentinel-escaped literal research-block text inside a directive payload without double parsing", () => {
    const payload = encodeDirectivePayload({ title: "Literal {{\uE000efr:rb|timeline|x}}", events: [{ date: "1", text: "ok" }] });
    const html = renderMarkdown(`{{efr:rb|timeline|${payload}}}`);
    expect(html).toContain('class="research-block research-timeline"');
    expect(html).toContain("Literal {{\uE000efr:rb|timeline|x}}");
    expect((html.match(/class="research-block/g) ?? []).length).toBe(1);
  });
});

describe("Phase 6 QA F1/F2 — cross-run literal markers and note bounds/dedupe guards", () => {
  const S = "{{\uE000";

  it("restores the QA F1 run sentinel for any literal {{ sequence, and F2 sentinels still restore", () => {
    expect(restoreLiteralMarkers(`${S}not-a-marker and {x}`)).toBe("{{not-a-marker and {x}");
    expect(restoreLiteralMarkers(`${S}efr:note|1}}`)).toBe("{{efr:note|1}}");
    expect(restoreLiteralMarkers("plain text")).toBe("plain text");
  });

  it("renders F1 split-run sentinel probes as visible text, never as real directives", () => {
    const notesPayload = encodeDirectivePayload(["Injected note."]);
    const blockPayload = encodeDirectivePayload({ title: "Injected", events: [{ date: "1", text: "x" }] });
    // style probe: stays numbered, first line is visible literal text
    const style = renderMarkdown(`${S}efr:style|essexfr-compact}}\n\nClaim[1]`, { autolink: true });
    expect(style).toContain("<p>{{efr:style|essexfr-compact}}</p>");
    expect(style).toContain('<sup class="refn">[1]</sup>');
    expect(style).not.toContain("refn--compact");
    // notes probe: never rendered as a notes section
    const notes = renderMarkdown(`${S}efr:notes|${notesPayload}}`);
    expect(notes).toContain("{{efr:notes|");
    expect(notes).not.toContain('class="research-notes"');
    expect(notes).not.toContain('id="research-note-1"');
    // research block probe: never rendered as a research block
    const rb = renderMarkdown(`${S}efr:rb|timeline|${blockPayload}}`);
    expect(rb).toContain("{{efr:rb|timeline|");
    expect(rb).not.toContain("research-block");
    expect(rb).not.toContain("data-rb=");
    // inline formatting probe: no <u>, visible literal marker
    const inline = renderMarkdown(`Use ${S}efr|m=u|forged}} here`);
    expect(inline).toBe("<p>Use {{efr|m=u|forged}} here</p>");
    expect(inline).not.toContain("<u>");
    // note ref probe alone (no notes block) is dangling → literal text
    const dangling = renderMarkdown(`Text${S}efr:note|1}}`);
    expect(dangling).toContain("{{efr:note|1}}");
    expect(dangling).not.toContain("note-ref");
  });

  it("does not render a note ref when the notes block is missing or the index is out of range", () => {
    const withoutNotes = renderMarkdown("Text{{efr:note|1}}.");
    expect(withoutNotes).not.toContain("note-ref");
    expect(withoutNotes).not.toContain('href="#research-note-1"');
    expect(withoutNotes).toContain("{{efr:note|1}}");
    const notesPayload = encodeDirectivePayload(["Only one note."]);
    const bounded = renderMarkdown(
      `One{{efr:note|1}} two{{efr:note|2}} zero{{efr:note|0}} big{{efr:note|999}}\n\n{{efr:notes|${notesPayload}}}`,
    );
    expect((bounded.match(/class="note-ref"/g) ?? []).length).toBe(1);
    expect(bounded).toContain('href="#research-note-1"');
    expect(bounded).not.toContain('href="#research-note-2"');
    expect(bounded).not.toContain('href="#research-note-0"');
    expect(bounded).toContain("{{efr:note|2}}");
    expect(bounded).toContain("{{efr:note|0}}");
    expect(bounded).toContain("{{efr:note|999}}");
  });

  it("deduplicates repeated notes directives so note ids stay unique", () => {
    const first = encodeDirectivePayload(["First note."]);
    const second = encodeDirectivePayload(["Second note."]);
    const html = renderMarkdown(`A{{efr:note|1}}\n\n{{efr:notes|${first}}}\n\n{{efr:notes|${second}}}`);
    expect((html.match(/id="research-note-1"/g) ?? []).length).toBe(1);
    expect((html.match(/class="research-notes"/g) ?? []).length).toBe(1);
    expect(html).toContain("First note.");
    expect(html).not.toContain("Second note.");
  });

  it("ignores notes directives inside fenced code blocks (refs stay dangling literal text)", () => {
    const payload = encodeDirectivePayload(["Hidden note."]);
    const html = renderMarkdown("Text{{efr:note|1}}\n\n```\n{{efr:notes|" + payload + "}}\n```");
    expect(html).not.toContain('class="note-ref"');
    expect(html).not.toContain('class="research-notes"');
    expect(html).toContain("Text{{efr:note|1}}");
  });
});

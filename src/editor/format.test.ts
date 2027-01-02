import { describe, expect, it } from "vitest";
import {
  EDITOR_FONT_FAMILIES,
  EDITOR_FONT_SIZES,
  EDITOR_HIGHLIGHTS,
  EDITOR_MARKS,
  EDITOR_TEXT_COLORS,
  canonicalMarks,
  colorTokenFromCss,
  fontFamilyToken,
  fontSizeToken,
  highlightTokenFromCss,
} from "./format";
import { EDITOR_ICON_D, EDITOR_ICON_REGISTRY, editorIconRegistryErrors, editorIconSvg } from "./icons";
import { renderEditorMain } from "./render";
import { RIBBON_INVENTORY, REAL_RIBBON_ACTS, SOON_RIBBON_ACTS } from "./ribbon-inventory";
import type { EditorModel } from "./types";

const MODEL: EditorModel = {
  articleId: "0b8f2a4e-1c3d-4f6a-9b21-7f0a2c5d9e11",
  version: 1,
  savedAt: "2026-12-31T00:00:00.000Z",
  title: "Formatting",
  summary: "",
  seoDescription: "",
  document: {
    schemaVersion: 1,
    blocks: [
      {
        type: "paragraph",
        align: "center",
        indent: 2,
        lineHeight: "1.5",
        runs: [
          {
            text: "styled",
            marks: ["bold", "italic", "underline", "strike", "subscript", "superscript"],
            fontFamily: "georgia",
            fontSize: "20",
            color: "burgundy",
            highlight: "yellow",
          },
        ],
      },
      { type: "heading1", align: "right", runs: [{ text: "Heading" }] },
      { type: "bulletList", indent: 1, items: [[{ text: "item" }]] },
    ],
  },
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
  byline: { authorName: "Member", minutesRead: 1 },
  hasPendingRevision: false,
  saveState: "saved",
  shareRecipients: [],
  facetOptions: [],
  discoverCardHtml: "",
  viewerRole: "MEMBER",
};

describe("Phase 4 editor icon registry", () => {
  it("is valid under the shared design-system SVG validator", () => {
    expect(editorIconRegistryErrors()).toEqual([]);
    expect(Object.keys(EDITOR_ICON_REGISTRY).length).toBeGreaterThanOrEqual(39);
    for (const id of Object.keys(EDITOR_ICON_REGISTRY)) {
      const svg = editorIconSvg(id);
      expect(svg, id).toContain('viewBox="0 0 24 24"');
      expect(svg, id).toContain('stroke-width="1.7"');
      expect(svg, id).toContain('aria-hidden="true"');
      expect(svg.replace(/<svg[^>]*>/, "").replace("</svg>", "").length, id).toBeGreaterThan(10);
    }
  });

  it("keeps script-painted icon paths identical to the registry", () => {
    expect(EDITOR_ICON_REGISTRY.edit.paths).toBe(`<path d="${EDITOR_ICON_D.edit}"/>`);
    expect(EDITOR_ICON_REGISTRY.trash.paths).toBe(`<path d="${EDITOR_ICON_D.trash}"/>`);
    expect(EDITOR_ICON_REGISTRY.plus.paths).toBe(`<path d="${EDITOR_ICON_D.plus}"/>`);
  });

  it("uses Lucide geometry for subscript, superscript, text colour and highlight", () => {
    expect(EDITOR_ICON_REGISTRY.subscript.paths).toContain('d="m4 5 8 8"');
    expect(EDITOR_ICON_REGISTRY.superscript.paths).toContain('d="m4 19 8-8"');
    expect(EDITOR_ICON_REGISTRY["text-color"].paths).toBe(
      '<path d="M4 20h16"/><path d="m6 16 6-12 6 12"/><path d="M8 12h8"/>',
    );
    expect(EDITOR_ICON_REGISTRY.highlight.paths).toContain('d="m9 11-6 6v3h9l3-3"');
    for (const id of ["subscript", "superscript", "text-color", "highlight"]) {
      expect(EDITOR_ICON_REGISTRY[id].licence, id).toContain("ISC");
      expect(EDITOR_ICON_REGISTRY[id].source, id).toContain("Lucide");
    }
    const html = renderEditorMain(MODEL);
    for (const act of ["subscript", "superscript", "font-color", "highlight"]) {
      const tag = html.match(new RegExp(`<button[^>]+data-act="${act}"[^>]*>[\\s\\S]*?</button>`))?.[0] ?? "";
      expect(tag, act).toContain("<svg");
      expect(tag, act).not.toContain("x<sub>");
      expect(tag, act).not.toContain("x<sup>");
    }
  });

  it("renders only registered icons in the complete editor fragment", () => {
    const html = renderEditorMain(MODEL);
    const svgs = html.match(/<svg\b[^>]*>[\s\S]*?<\/svg>/g) ?? [];
    expect(svgs.length).toBeGreaterThan(30);
    for (const svg of svgs) {
      expect(svg).toMatch(/<(path|circle|rect|line|polyline|polygon|ellipse)\b/);
      expect(svg).not.toContain("undefined");
    }
  });
});

describe("Phase 4 formatting renderer + closed vocabularies", () => {
  it("renders marks, style tokens and block formatting from canonical JSON", () => {
    const html = renderEditorMain(MODEL);
    expect(html).toContain(
      "font-family:Georgia, &apos;Times New Roman&apos;, serif;font-size:20px;color:#7a1f2b;background-color:#fff3a3",
    );
    expect(html).toContain("<sup><sub><s><u><em><strong>styled</strong></em></u></s></sub></sup>");
    expect(html).toContain('style="text-align:center;margin-left:48px;line-height:1.5"');
    expect(html).toContain('<h1 style="text-align:right">Heading</h1>');
    expect(html).toContain('<ul style="margin-left:24px">');
  });

  it("maps CSS values back to closed tokens and canonical mark order", () => {
    expect(canonicalMarks(["superscript", "bold", "subscript", "italic"])).toEqual([
      "bold",
      "italic",
      "subscript",
      "superscript",
    ]);
    expect(fontFamilyToken("Georgia, 'Times New Roman', serif")).toBe("georgia");
    expect(fontFamilyToken("Comic Sans")).toBeNull();
    expect(fontSizeToken("24px")).toBe("24");
    expect(fontSizeToken("25px")).toBeNull();
    expect(colorTokenFromCss("rgb(122, 31, 43)")).toBe("burgundy");
    expect(colorTokenFromCss("#1d4e89")).toBe("blue");
    expect(colorTokenFromCss("rgb(1, 2, 3)")).toBeNull();
    expect(highlightTokenFromCss("rgb(255, 243, 163)")).toBe("yellow");
    expect(highlightTokenFromCss("url(javascript:alert(1))")).toBeNull();
    expect(EDITOR_MARKS).toHaveLength(6);
    expect(EDITOR_FONT_FAMILIES).toContain("georgia");
    expect(EDITOR_FONT_SIZES).toContain("24");
    expect(EDITOR_TEXT_COLORS).toContain("burgundy");
    expect(EDITOR_HIGHLIGHTS).toContain("yellow");
  });

  it("promotes Phase 4 + 5 + 6 + 7 + 8 controls and disables the remaining unavailable controls with a reason", () => {
    expect(RIBBON_INVENTORY).toHaveLength(102);
    expect(REAL_RIBBON_ACTS).toHaveLength(92);
    expect(SOON_RIBBON_ACTS).toHaveLength(9);
    const promoted = [
      "paste",
      "cut",
      "copy",
      "font-family",
      "font-size",
      "subscript",
      "superscript",
      "font-color",
      "highlight",
      "align-left",
      "align-center",
      "align-right",
      "align-justify",
      "outdent",
      "indent",
      "line-spacing",
    ];
    const phase6 = [
      "citation-style",
      "citation-numbering",
      "archive-ref",
      "verify-links",
      "footnote",
      "family-tree",
      "timeline",
      "person",
      "documents",
      "map",
      "historic-map",
      "parish",
    ];
    for (const act of [...promoted, ...phase6]) {
      expect(REAL_RIBBON_ACTS, act).toContain(act);
      expect(SOON_RIBBON_ACTS, act).not.toContain(act);
    }
    const phase5 = [
      "table",
      "wrap-text",
      "theme-modern",
      "theme-archive",
      "colour-burgundy",
      "colour-ink",
      "colour-green",
      "colour-blue",
      "colour-ochre",
    ];
    for (const act of phase5) {
      expect(REAL_RIBBON_ACTS, act).toContain(act);
      expect(SOON_RIBBON_ACTS, act).not.toContain(act);
    }
    // Out-of-scope paper-layout controls stay honestly disabled.
    for (const act of ["margins", "columns", "page-size"]) {
      expect(SOON_RIBBON_ACTS, act).toContain(act);
    }
    const html = renderEditorMain(MODEL);
    for (const act of [...promoted, ...phase5]) {
      const tag = html.match(new RegExp(`<[^>]+data-act="${act}"[^>]*>`))?.[0] ?? "";
      expect(tag, act).not.toBe("");
      expect(tag, act).not.toContain('data-soon="true"');
    }
  });

  it("removes every Phase 9 AI control from the ribbon inventory and markup", () => {
    const removed = ["ai-assist", "dictate", "ai-review", "transcribe", "summarise", "fact-check"];
    const labels = ["AI assist", "Dictate", "AI review", "Transcribe", "Summarise", "Fact check"];
    const html = renderEditorMain(MODEL);
    for (const act of removed) {
      expect(RIBBON_INVENTORY.some((entry) => entry.act === act), act).toBe(false);
      expect(REAL_RIBBON_ACTS, act).not.toContain(act);
      expect(SOON_RIBBON_ACTS, act).not.toContain(act);
      expect(html, act).not.toContain(`data-act="${act}"`);
    }
    for (const label of labels) {
      expect(html, label).not.toContain(`>${label}<`);
      expect(html, label).not.toContain(`${label} —`);
    }
    // the Insert "Smart" group held only AI assist + Dictate, so it is gone too
    expect(html).not.toContain('<div class="glabel">Smart</div>');
  });
});

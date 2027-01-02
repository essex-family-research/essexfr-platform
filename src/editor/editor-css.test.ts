// EDITOR_CSS invariants (V50-04 M4): every selector is scoped under .ed-root
// so the editor fragment never leaks into the dashboard shell; the breakpoints
// the design mandates (1100 panel -> disclosure, 1000 overflow menu, 900 +
// coarse pointers -> 44px touch targets) exist; tabs and ribbon scroll
// horizontally without page overflow; and the mobile checklist disclosure,
// reader view and figure selection styles are all present.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EDITOR_CSS } from "./editor-css";

describe("EDITOR_CSS scoping", () => {
  it("starts with the hidden-attribute reset", () => {
    expect(EDITOR_CSS.startsWith("[hidden] { display: none !important; }")).toBe(true);
  });

  it("scopes every class selector under .ed-root (no shell leakage)", () => {
    const offenders: string[] = [];
    for (const raw of EDITOR_CSS.split("\n")) {
      const line = raw.trim();
      const brace = line.indexOf("{");
      if (brace === -1) continue;
      const selector = line.slice(0, brace).trim();
      if (!selector || selector.startsWith("@")) continue;
      if (selector.includes(".") && !selector.startsWith(".ed-root")) offenders.push(selector);
    }
    expect(offenders).toEqual([]);
  });

  it("uses the burgundy brand token from the approved palette", () => {
    expect(EDITOR_CSS).toContain("--burgundy: #7a1f2b");
    expect(EDITOR_CSS).toContain("var(--burgundy)");
  });
});

describe("EDITOR_CSS responsive contract (1440 / 834 / 390)", () => {
  it("ships the three design breakpoints plus the overflow-menu breakpoint", () => {
    expect(EDITOR_CSS).toContain("@media (max-width: 1100px)");
    expect(EDITOR_CSS).toContain("@media (max-width: 1000px)");
    expect(EDITOR_CSS).toContain("@media (max-width: 900px)");
    expect(EDITOR_CSS).toContain("(pointer: coarse)");
  });

  it("turns the right panel into the checklist disclosure below 1100px", () => {
    expect(EDITOR_CSS).toContain(".ed-root .ed-check-toggle { display: flex; order: 2; }");
    expect(EDITOR_CSS).toContain(".ed-root .panel.is-open { display: block; }");
    expect(EDITOR_CSS).toContain(".ed-root .work { flex-direction: column; }");
    expect(EDITOR_CSS).toContain('.ed-check-toggle[aria-expanded="true"] .ed-check-toggle-mark');
  });

  it("moves Share/Publish into the labelled overflow menu at 1000px", () => {
    const start = EDITOR_CSS.indexOf("@media (max-width: 1000px) {");
    expect(start).toBeGreaterThan(0);
    const block = EDITOR_CSS.slice(start, EDITOR_CSS.indexOf("\n}", start));
    expect(block).toContain(".ed-root .share, .ed-root .publish { display: none; }");
    expect(block).toContain(".ed-root .ed-overflow { display: grid; }");
    // the overflow menu itself keeps a labelled, expanded state style
    expect(EDITOR_CSS).toContain('.ed-root .ed-overflow[aria-expanded="true"] { background: #eeeef2; }');
  });

  it("keeps tabs and ribbon horizontally scrollable inside the viewport", () => {
    expect(EDITOR_CSS).toContain("overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch;");
    expect((EDITOR_CSS.match(/overflow-x: auto/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(EDITOR_CSS).toContain(".ed-root .tabs::-webkit-scrollbar { display: none; }");
    expect(EDITOR_CSS).toContain(".ed-root .ed-doc { outline: none; }"); // no layout shift while typing
  });

  it("enforces >=44px touch targets on phones and coarse pointers", () => {
    const ruleStart = EDITOR_CSS.indexOf("@media (max-width: 900px), (pointer: coarse)");
    expect(ruleStart).toBeGreaterThan(0);
    const touchRule = EDITOR_CSS.slice(ruleStart, EDITOR_CSS.indexOf("}", EDITOR_CSS.indexOf(".ed-root .titlebar { gap: 8px; }", ruleStart)));
    expect(touchRule).toContain(".ed-root .qat-btn { width: 44px; height: 44px; }");
    expect(touchRule).toContain(".ed-root .tabs [role=\"tab\"] { min-height: 44px;");
    expect(touchRule).toContain(".ed-root .sm { min-width: 44px; height: 44px; }");
    expect(touchRule).toContain(".ed-root .seg-btn { min-height: 44px; }");
    expect(touchRule).toContain(".ed-root .src-btn { width: 44px; height: 44px; }");
    expect(touchRule).toContain(".ed-root .zoom-btn { width: 44px; height: 44px; }");
    expect((EDITOR_CSS.match(/44px/g) ?? []).length).toBeGreaterThanOrEqual(12);
    // the title bar collapses to a one-line ellipsis title on phones
    expect(EDITOR_CSS).toContain(".ed-root .docname { max-width: 46vw; text-overflow: ellipsis; }");
    expect(EDITOR_CSS).toContain(".ed-root .saved { display: none; }");
  });

  it("collapses the layout for a 390px phone without page overflow", () => {
    expect(EDITOR_CSS).toContain(".ed-root .canvas { padding: 20px var(--efr-editorial-padding) 40px; }");
    expect(EDITOR_CSS).toContain(".ed-root .docname { width: auto; flex: 1 1 auto; min-width: 0; }");
    // figures drop their float so nothing forces horizontal scroll
    expect(EDITOR_CSS).toMatch(/@media \(max-width: 1100px\) \{[\s\S]*?\.ed-root \.ed-doc figure\[data-ed-align="left"\] \{ float: none; width: 100%/);
    expect(EDITOR_CSS).toContain("min-width: 0"); // flex children may shrink
  });
});

describe("EDITOR_CSS feature styles", () => {
  it("styles reader view, figure selection and the generated bibliography", () => {
    expect(EDITOR_CSS).toContain('.ed-root[data-reader="on"] .tabs');
    expect(EDITOR_CSS).toContain('.ed-root[data-reader="on"] .panel');
    expect(EDITOR_CSS).toContain(".ed-root .ed-doc figure.is-sel { outline: 2px solid var(--burgundy);");
    expect(EDITOR_CSS).toContain(".ed-root .refs-h");
    expect(EDITOR_CSS).toContain("sup.ed-cite");
    expect(EDITOR_CSS).toContain(".ed-root .term { border-bottom: 2px dotted var(--burgundy);");
  });

  it("styles the conflict banner, dialogs, counters and the /wall Back anchor", () => {
    expect(EDITOR_CSS).toContain(".ed-root .ed-conflict");
    expect(EDITOR_CSS).toContain(".ed-root .ed-dlg::backdrop");
    expect(EDITOR_CSS).toContain(".ed-root .counter.is-bad { color: #b25e09; }");
    expect(EDITOR_CSS).toContain(".ed-root a.big { color: inherit; text-decoration: none; }");
    expect(EDITOR_CSS).toContain(".ed-root .ed-conflict-actions button");
  });

  it("styles find highlights, the clear-search button and the Not found status", () => {
    expect(EDITOR_CSS).toContain(".ed-root .ed-find-clear");
    expect(EDITOR_CSS).toContain(".ed-root .ed-find-status.is-miss");
    expect(EDITOR_CSS).toContain(".ed-root ::highlight(ed-find-match)");
    expect(EDITOR_CSS).toContain(".ed-root ::highlight(ed-find-current)");
  });

  it("keeps focus rings visible for keyboard users", () => {
    expect((EDITOR_CSS.match(/:focus-visible/g) ?? []).length).toBeGreaterThanOrEqual(10);
    expect(EDITOR_CSS).toContain(".ed-root .tabs [role=\"tab\"]:focus-visible");
    expect(EDITOR_CSS).toContain(".ed-root .ed-check-toggle:focus-visible");
    expect(EDITOR_CSS).toContain(".ed-root .panel-title:focus-visible");
  });
});

describe("EDITOR_CSS V50-04 fix round 1 (visual QA)", () => {
  it("lets the Styles tile size to its label so nothing truncates or overlaps", () => {
    expect(EDITOR_CSS).toContain(".ed-root .styles { display: flex; gap: 6px; flex-wrap: wrap; }");
    expect(EDITOR_CSS).toMatch(/\.ed-root \.style \{[^}]*width: auto;/);
    expect(EDITOR_CSS).toMatch(/\.ed-root \.style \{[^}]*height: auto;/);
    expect(EDITOR_CSS).toMatch(/\.ed-root \.style \{[^}]*min-height: 56px;/);
    // no fixed 98px box that ellipsised "Heading 1" to "Headi…"
    const styleRule = /\.ed-root \.style \{([^}]*)\}/.exec(EDITOR_CSS)?.[1] ?? "";
    expect(styleRule).toContain("width: auto;");
    expect(styleRule).not.toMatch(/(^|[^-])width: 98px;/);
    expect(styleRule).not.toContain("white-space: nowrap;");
    expect(EDITOR_CSS).toContain(".ed-root .style b {");
    expect(EDITOR_CSS).toMatch(/\.ed-root \.style b \{[^}]*line-height: 1\.25;/);
    expect(EDITOR_CSS).toMatch(/\.ed-root \.style span \{[^}]*line-height: 1\.3;/);
    expect(EDITOR_CSS).toMatch(/\.ed-root \.style span \{[^}]*display: block;/);
  });

  it("removes Jodit's boxed chrome so an empty article is not a grey rectangle", () => {
    expect(EDITOR_CSS).toContain(".ed-root .jodit-container,");
    expect(EDITOR_CSS).toMatch(/\.ed-root \.jodit-container:not\(\.jodit_inline\) \{[^}]*border: 0 !important;/);
    expect(EDITOR_CSS).toMatch(/\.ed-root \.jodit-container \.jodit-workplace \{[^}]*border: 0 !important;/);
    expect(EDITOR_CSS).toMatch(/\.ed-root \.jodit-wysiwyg \{ padding: 0 !important;/);
    expect(EDITOR_CSS).toContain("background: transparent !important");
  });

  it("styles the OWNER review strip, the swatches, the select chips and the notice", () => {
    expect(EDITOR_CSS).toContain(".ed-root .ed-review {");
    expect(EDITOR_CSS).toContain(".ed-root .ed-review-btn");
    expect(EDITOR_CSS).toContain(".ed-root .ed-review-btn--go");
    expect(EDITOR_CSS).toContain(".ed-root .ed-toast {");
    expect(EDITOR_CSS).toContain(".ed-root .swatches {");
    expect(EDITOR_CSS).toContain(".ed-root .swatch {");
    expect(EDITOR_CSS).toContain(".ed-root .select {");
    expect(EDITOR_CSS).toContain(".ed-root .sm .sm-a--ink");
  });

  it("gives the restored controls 44px touch targets on coarse pointers", () => {
    const block = EDITOR_CSS.slice(EDITOR_CSS.indexOf("(pointer: coarse)"));
    expect(block).toMatch(/\.ed-root \.select \{ min-height: 44px;/);
    expect(block).toMatch(/\.ed-root \.swatch \{ width: 44px; height: 44px;/);
    expect(block).toMatch(/\.ed-root \.ed-review-btn \{ min-height: 44px;/);
    expect(block).toMatch(/\.ed-root \.style \{ min-height: 56px;/);
  });
});


describe("Phase 3 workspace foundation (Editorial Layout Contract v1)", () => {
  const generated = readFileSync("src/generated/design-system/editorial.css", "utf8");
  const pageRule = /\.ed-root \.page \{([^}]*)\}/.exec(EDITOR_CSS)?.[1] ?? "";

  it("uses the canonical contract tokens and responsive limits from the generated pin", () => {
    for (const token of [
      "--efr-editorial-container: 1280px",
      "--efr-editorial-padding: 22px",
      "--efr-article-reading: 800px",
      "--efr-article-wide: 1000px",
      "--efr-article-full: 1236px",
      "--efr-editorial-padding: 16px",
      "--efr-article-reading: 358px",
      "--efr-article-wide: 358px",
      "--efr-article-full: 358px",
    ]) {
      expect(EDITOR_CSS, `editor token ${token}`).toContain(token);
    }
    for (const value of ["800px", "1000px", "1236px", "752px", "776px", "358px"]) {
      expect(generated, `canonical editorial.css ${value}`).toContain(value);
      expect(EDITOR_CSS, `editor mirrors ${value}`).toContain(value);
    }
    expect(EDITOR_CSS).toContain("width: min(var(--efr-workspace-width), var(--efr-preview-limit), 100%)");
    expect(EDITOR_CSS).toContain('@media (min-width: 761px) and (max-width: 999px)');
    expect(EDITOR_CSS).toContain("@media (max-width: 760px)");
  });

  it("removes the simulated A4 sheet: continuous canvas, no paper shadow or page min-height", () => {
    expect(pageRule).toContain("width: min(var(--efr-workspace-width), var(--efr-preview-limit), 100%)");
    expect(pageRule).toContain("max-width: none");
    expect(pageRule).toContain("background: transparent");
    expect(pageRule).toContain("border-radius: 0");
    expect(pageRule).toContain("box-shadow: none");
    expect(pageRule).toContain("min-height: 0");
    expect(pageRule).not.toContain("820px");
    expect(pageRule).not.toContain("box-shadow: 0 2px 18px");
    expect(EDITOR_CSS).not.toContain(".ed-root .page { padding: 34px 22px 50px; }");
    expect(EDITOR_CSS).toContain(".ed-root .canvas {\n  flex: 1 1 auto; overflow: auto; padding: 30px var(--efr-editorial-padding) 60px;");
  });

  it("styles width, preview, focus mode and collapsible side panel states", () => {
    expect(EDITOR_CSS).toContain('.ed-root[data-width="wide"]');
    expect(EDITOR_CSS).toContain('.ed-root[data-width="full"]');
    expect(EDITOR_CSS).toContain('.ed-root[data-preview="desktop"]');
    expect(EDITOR_CSS).toContain('.ed-root[data-preview="tablet"]');
    expect(EDITOR_CSS).toContain('.ed-root[data-preview="mobile"]');
    expect(EDITOR_CSS).toContain('.ed-root[data-focus="on"] .tabs');
    expect(EDITOR_CSS).toContain('.ed-root[data-focus="on"] .panel');
    expect(EDITOR_CSS).toContain('.ed-root[data-focus="on"] .ed-focus-exit');
    expect(EDITOR_CSS).toContain('.ed-root[data-panel="collapsed"] .panel');
    expect(EDITOR_CSS).toContain(".ed-root .ed-focus-exit {");
    // Preview modes reproduce the contract measures without inner frame padding.
    expect(EDITOR_CSS).toContain('--efr-preview-limit: 1236px');
    expect(EDITOR_CSS).toContain('--efr-preview-limit: 776px');
    expect(EDITOR_CSS).toContain('--efr-preview-limit: 358px');
    expect(EDITOR_CSS).toContain("outline: 1px solid #e3e3e8; outline-offset: 12px; background: transparent;");
    expect(EDITOR_CSS).not.toContain("border: 1px solid #e3e3e8; padding: 22px var(--efr-editorial-padding);");
  });
});


describe("EDITOR_CSS Phase 8 publishing presentation", () => {
  it("styles the full Article Preview overlay and hides editor chrome while open", () => {
    expect(EDITOR_CSS).toContain(".ed-root[data-preview-open=\"on\"] .titlebar");
    expect(EDITOR_CSS).toContain(".ed-root .ed-preview {");
    expect(EDITOR_CSS).toContain("position: fixed; inset: 0; z-index: 60;");
    expect(EDITOR_CSS).toContain(".ed-root .ed-preview-article .blog-body");
    expect(EDITOR_CSS).toContain(".ed-root .ed-preview-article .blog-section-card");
  });

  it("maps Desktop/Tablet/Mobile frames and Reading/Wide/Full widths to Editorial Layout Contract v1", () => {
    expect(EDITOR_CSS).toContain('max-width: 820px; --efr-preview-pad: 22px;');
    expect(EDITOR_CSS).toContain("--efr-pv-reading: 752px; --efr-pv-wide: 776px; --efr-pv-full: 776px;");
    expect(EDITOR_CSS).toContain("max-width: 390px; --efr-preview-pad: 16px;");
    expect(EDITOR_CSS).toContain("--efr-pv-reading: 358px; --efr-pv-wide: 358px; --efr-pv-full: 358px;");
    expect(EDITOR_CSS).toContain('.ed-root .ed-preview-article[data-efr-width="wide"]');
    expect(EDITOR_CSS).toContain('.ed-root .ed-preview-article[data-efr-width="full"]');
    // Simulated mobile frames stack figures, matching the reader's mobile rule.
    expect(EDITOR_CSS).toContain('.ed-root .ed-preview-frame[data-pv-device="mobile"] .blog-body .fig--left');
  });

  it("styles print layout mode, print actions, SEO items, share preview and export list", () => {
    expect(EDITOR_CSS).toContain('.ed-root[data-pv-mode="print"] .ed-preview-frame');
    // ELC-3: no simulated A4 sheet in print layout preview.
    expect(EDITOR_CSS).not.toContain("max-width: 794px");
    expect(EDITOR_CSS).not.toContain("padding: 56px 64px");
    expect(EDITOR_CSS).toContain("box-shadow: none;");
    expect(EDITOR_CSS).toContain(".ed-root .ed-print-actions {");
    expect(EDITOR_CSS).toContain('.ed-root .ed-seo-item[data-seo-status="warning"] i');
    expect(EDITOR_CSS).toContain('.ed-root .ed-seo-item[data-seo-status="fail"] i');
    expect(EDITOR_CSS).toContain(".ed-root .ed-sp-card");
    expect(EDITOR_CSS).toContain(".ed-root .ed-sp-audience");
    expect(EDITOR_CSS).toContain(".ed-root .ed-export-list .panel-action");
  });

  it("mirrors Phase 5 reader styles in the preview (tables, picture tokens, theme/accent)", () => {
    expect(EDITOR_CSS).toContain(".ed-root .ed-preview-article .blog-body .efr-table-scroll");
    expect(EDITOR_CSS).toContain(".ed-root .ed-preview-article .blog-body .efr-table th");
    expect(EDITOR_CSS).toContain('.ed-root .ed-preview-article .blog-body .efr-doc[data-efr-theme="modern"] p');
    expect(EDITOR_CSS).toContain('.ed-root .ed-preview-article .blog-body .efr-doc[data-efr-accent="ink"]');
    expect(EDITOR_CSS).toContain('.ed-root .ed-preview-article .blog-body .fig[data-efr-wrap="off"]');
    expect(EDITOR_CSS).toContain('.ed-root .ed-preview-article .blog-body .fig[data-efr-size="small"]');
    // Same-viewport consistency: the stage adds no horizontal padding, and
    // narrow viewports clamp simulated desktop/tablet frames to the contract.
    expect(EDITOR_CSS).toContain("padding: 24px 0 48px;");
    expect(EDITOR_CSS).toContain('.ed-root .ed-preview-frame[data-pv-device="desktop"] { --efr-pv-reading: 752px; --efr-pv-wide: 776px; --efr-pv-full: 776px; }');
  });

  it("mirrors Phase 6 reader styles in the preview (compact citations, notes, research blocks, templates)", () => {
    expect(EDITOR_CSS).toContain(".ed-root .ed-preview-article .blog-citations--compact");
    expect(EDITOR_CSS).toContain(".ed-root .ed-preview-article .blog-body .note-ref a");
    expect(EDITOR_CSS).toContain(".ed-root .ed-preview-article .blog-body .research-notes");
    expect(EDITOR_CSS).toContain(".ed-root .ed-preview-article .blog-body .research-block .rb-facts");
    expect(EDITOR_CSS).toContain(".ed-root .ed-preview-article .blog-body .research-block .rb-events li");
    expect(EDITOR_CSS).toContain(".ed-root .ed-preview-article .blog-body .efr-table--evidence-matrix td:first-child");
    expect(EDITOR_CSS).toContain(".ed-root .ed-preview-article .blog-body .efr-table--evidence-comparison th");
  });

  it("aligns Preview typography with the Article Reader (h1, body 70ch, section cards)", () => {
    expect(EDITOR_CSS).toContain("font-size: clamp(34px, 4.2vw, 52px); line-height: 1.08;");
    expect(EDITOR_CSS).toContain("font-size: clamp(18px, 1.6vw, 19px); line-height: 1.68; max-width: 70ch;");
    expect(EDITOR_CSS).toContain("font-size: clamp(24px, 4vw, 38px); line-height: 1.22;");
    expect(EDITOR_CSS).toContain(".ed-root .ed-preview-article .blog-section-card { background: #fff; border: 1px solid #ececf0; border-radius: 18px; padding: 24px;");
    expect(EDITOR_CSS).toContain("font-size: clamp(21px, 2.4vw, 28px); letter-spacing: 0; text-transform: none;");
    // ELC widths stay untouched.
    expect(EDITOR_CSS).toContain("--efr-article-reading: 800px;");
    expect(EDITOR_CSS).toContain("--efr-pv-reading: 752px; --efr-pv-wide: 776px; --efr-pv-full: 776px;");
    expect(EDITOR_CSS).toContain("--efr-pv-reading: 358px; --efr-pv-wide: 358px; --efr-pv-full: 358px;");
  });
});

describe("Phase 5 professional editorial layout styles", () => {
  it("styles persisted themes and accents with closed token selectors", () => {
    expect(EDITOR_CSS).toContain('.ed-root[data-ed-accent="ink"] { --burgundy: #1d1d1f;');
    expect(EDITOR_CSS).toContain('.ed-root[data-ed-accent="green"] { --burgundy: #31572c;');
    expect(EDITOR_CSS).toContain('.ed-root[data-ed-accent="blue"] { --burgundy: #1d4e89;');
    expect(EDITOR_CSS).toContain('.ed-root[data-ed-accent="ochre"] { --burgundy: #8a5a19;');
    expect(EDITOR_CSS).toContain('.ed-root[data-ed-theme="modern"] .page p');
    expect(EDITOR_CSS).toContain('.ed-root[data-ed-theme="archive"] .ed-doc p');
    expect(EDITOR_CSS).not.toMatch(/data-ed-theme="[^"]+"\s*\{[^}]*url\(/);
  });

  it("styles picture wrap/size/full layout, table blocks and contextual toolbars", () => {
    expect(EDITOR_CSS).toContain('.ed-root .ed-doc figure[data-ed-size="small"] { width: 33%; }');
    expect(EDITOR_CSS).toContain('.ed-root .ed-doc figure[data-ed-size="large"] { width: 62%; }');
    expect(EDITOR_CSS).toContain('.ed-root .ed-doc figure[data-ed-wrap="off"] { float: none;');
    expect(EDITOR_CSS).toContain('.ed-root .ed-doc figure[data-ed-align="full"], .ed-root .ed-doc figure[data-ed-align="full"][data-ed-size]');
    expect(EDITOR_CSS).toContain(".ed-root .ed-table-block { margin: 0 0 20px; max-width: 100%; overflow-x: auto; }");
    expect(EDITOR_CSS).toContain(".ed-root .ed-table-block[data-ed-align=\"center\"]");
    expect(EDITOR_CSS).toContain(".ed-root .ed-table th, .ed-root .ed-table td");
    expect(EDITOR_CSS).toContain(".ed-root .ed-table caption");
    expect(EDITOR_CSS).toContain(".ed-root .ed-ctx {");
    expect(EDITOR_CSS).toContain(".ed-root .ed-ctx button { min-height: 44px; }");
    expect(EDITOR_CSS).toContain('.ed-root .ed-ctx button[aria-pressed="true"]');
    expect(EDITOR_CSS).toContain(".ed-root .ed-table-block.is-sel { outline: 2px solid var(--burgundy);");
  });
});

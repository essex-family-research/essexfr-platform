// EDITOR_CSS invariants (V50-04 M4): every selector is scoped under .ed-root
// so the editor fragment never leaks into the dashboard shell; the breakpoints
// the design mandates (1100 panel -> disclosure, 1000 overflow menu, 900 +
// coarse pointers -> 44px touch targets) exist; tabs and ribbon scroll
// horizontally without page overflow; and the mobile checklist disclosure,
// reader view and figure selection styles are all present.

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
    expect(EDITOR_CSS).toContain(".ed-root .page { padding: 34px 22px 50px; }");
    expect(EDITOR_CSS).toContain(".ed-root .canvas { padding: 20px 14px 40px; }");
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

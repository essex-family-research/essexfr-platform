// Phase 8 — print layout stylesheet invariants: print only, hides the shared
// shell chrome, shows the reader-rendered preview article across pages.

import { describe, expect, it } from "vitest";
import { EDITOR_PRINT_CSS } from "./print-css";
import { EDITOR_CSS } from "./editor-css";

describe("EDITOR_PRINT_CSS", () => {
  it("is print-only and gates on the editor's own body class", () => {
    expect(EDITOR_PRINT_CSS).toContain("@media print");
    expect(EDITOR_PRINT_CSS).toContain("body.ed-printing");
    expect(EDITOR_PRINT_CSS).not.toMatch(/@media screen/);
  });

  it("hides the dashboard shell and editor chrome, keeping only the article", () => {
    expect(EDITOR_PRINT_CSS).toContain("body.ed-printing > *:not(.dash-frame) { display: none !important; }");
    expect(EDITOR_PRINT_CSS).toContain("body.ed-printing .ed-root > *:not(.ed-preview) { display: none !important; }");
    expect(EDITOR_PRINT_CSS).toContain("body.ed-printing .ed-preview-bar,");
    expect(EDITOR_PRINT_CSS).toContain("body.ed-printing .ed-print-actions { display: none !important; }");
    expect(EDITOR_PRINT_CSS).toContain("body.ed-printing .ed-preview { display: block !important; position: static !important;");
  });

  it("keeps the article full-width with sane page-break rules", () => {
    expect(EDITOR_PRINT_CSS).toContain("body.ed-printing .ed-preview-article { width: 100% !important; max-width: none !important; }");
    expect(EDITOR_PRINT_CSS).toContain("break-inside: avoid;");
    expect(EDITOR_PRINT_CSS).toContain("break-after: avoid;");
  });

  it("is appended beside EDITOR_CSS without altering it and adds no scripts or URLs", () => {
    expect(EDITOR_CSS.startsWith("[hidden] { display: none !important; }")).toBe(true);
    expect(EDITOR_PRINT_CSS).not.toContain("<script");
    expect(EDITOR_PRINT_CSS).not.toMatch(/url\(/);
    expect(EDITOR_PRINT_CSS).not.toMatch(/https?:\/\//);
  });
});

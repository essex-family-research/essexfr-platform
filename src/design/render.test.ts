import { describe, expect, it } from "vitest";
import { FOOTER_NOTE } from "./components";
import { renderShowcasePage } from "./render";

const page = renderShowcasePage();

describe("showcase page", () => {
  it("is noindex with no Open Graph or canonical tags", () => {
    expect(page).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(page).not.toContain("og:");
    expect(page).not.toContain('rel="canonical"');
  });

  it("delivers styles and behaviour inline, with no external stylesheet", () => {
    expect(page).toContain("<style>");
    expect(page).toContain("<script>");
    expect(page).not.toContain('rel="stylesheet"');
    expect(page).not.toMatch(/<link[^>]+\.css/);
  });

  it("references the verbatim logo by URL only", () => {
    expect(page).toContain('<img class="menubar-logo" src="/logo-wood.svg"');
    expect(page).not.toContain("<svg class=\"menubar-logo\"");
  });

  it("labels every demo as sample content", () => {
    expect(page).toContain("Sample placeholder");
    expect(page).toContain("Sample placeholder — not a real article");
    expect(page).toContain("Sample placeholder overview of the design tokens");
    expect(page).toContain(FOOTER_NOTE);
    // No unlabelled invented articles or dates.
    expect(page).toContain("no real articles, records, people or dates");
  });

  it("gives every in-page anchor a matching id", () => {
    const ids = new Set(Array.from(page.matchAll(/id="([^"]+)"/g), (m) => m[1]));
    const anchors = Array.from(page.matchAll(/href="#([^"]+)"/g), (m) => m[1]);
    expect(anchors.length).toBeGreaterThan(0);
    for (const anchor of anchors) {
      expect(ids.has(anchor)).toBe(true);
    }
  });

  it("renders the full component inventory", () => {
    for (const marker of [
      'class="menubar"',
      'class="mobile-menu"',
      'class="btn btn--primary"',
      'class="btn btn--secondary"',
      'class="chip"',
      'class="card"',
      'class="breadcrumb"',
      'class="site-footer"',
      'class="skip-link"',
    ]) {
      expect(page).toContain(marker);
    }
  });
});

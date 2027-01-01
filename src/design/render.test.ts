import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FOOTER_CONFIG } from "../generated/design-system/footer.mjs";
import { renderShowcasePage } from "./render";

const FOOTER_NOTE = FOOTER_CONFIG.note;

const page = renderShowcasePage();

const golden: {
  routes: Record<string, { sha256: string; bytes: number; html?: string }>;
} = JSON.parse(readFileSync("tests/fixtures/phase1-golden.json", "utf8"));

describe("showcase page (v50)", () => {
  it("is noindex with no Open Graph or canonical tags", () => {
    expect(page).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(page).toContain(
      "<title>Design system preview — Essex Family Research</title>",
    );
    expect(page).not.toContain("og:");
    expect(page).not.toContain('rel="canonical"');
  });

  it("delivers styles and behaviour inline, with no external stylesheet", () => {
    expect(page).toContain("<style>");
    expect(page).toContain("<script>");
    expect(page).not.toContain('rel="stylesheet"');
    expect(page).not.toMatch(/<link[^>]+\.css/);
  });

  it("renders through the v50 shell with the canonical shared Menubar/Footer and toast region", () => {
    expect(page).toContain('<nav aria-label="Main">');
    expect(page).toContain('data-menu="collections"');
    expect(page).toContain('data-menu="mysteries"');
    expect(page).toContain('id="mega-mobile"');
    expect(page).toContain('<header id="top" class="site-header"');
    expect(page).toContain('<footer class="efr-footer">');
    expect(page).not.toContain('class="menubar"');
    expect(page).not.toContain("menubar-account");
    expect(page).not.toContain("mb-top");
    expect(page).toContain('<div class="toast-region"');
    expect(page.match(/<script>/g) ?? []).toHaveLength(2);
    expect(page.match(/<\/script>/g) ?? []).toHaveLength(2);
    expect(page.match(/<div class="toast-region"/g) ?? []).toHaveLength(1);
    expect(page).not.toContain("<aside");
  });

  it("references the verbatim logos by URL only (canonical menubar + footer brand)", () => {
    expect(page).toContain('class="logoImg"');
    expect(page).toContain('src="/wood-logo-288.webp"');
    expect(page).toContain('class="brand-logo"');
    expect(page).toContain('src="/logo-wood.svg"');
    expect(page).not.toContain('<svg class="site-logo"');
  });

  it("labels every demo as sample content", () => {
    expect(page).toContain("Sample placeholder");
    expect(page).toContain("Sample placeholder — not a real article");
    expect(page).toContain("Sample placeholder overview of the design tokens");
    expect(page).toContain(FOOTER_NOTE);
    // No unlabelled invented articles or dates.
    expect(page).toContain("no real articles, records, people or dates");
  });

  it("renders the overlay sample section (toast triggers + dropdown menu)", () => {
    expect(page).toContain('<section class="page-section section--surface" id="overlays">');
    expect(page).toContain("<h2>Sample toast and menu</h2>");
    expect(page).toContain(
      '<button type="button" class="btn btn--primary" data-toast-demo="success" data-toast-title="Sample toast shown" data-toast-body="Sample placeholder message. No real alert or account event.">Show sample toast</button>',
    );
    expect(page).toContain(
      '<button type="button" class="btn btn--secondary" data-toast-demo="error" data-toast-title="Sample error toast" data-toast-body="Sample placeholder error message. Nothing failed.">Show sample error toast</button>',
    );
    expect(page).toContain('id="menu-toggle-sample"');
    expect(page).toContain('role="menu"');
    expect(page).toContain(">Sample section: components</a>");
    expect(page).toContain(">Sample section: states</a>");
    expect(page).toContain(">Sample section: tokens</a>");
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
      'id="mega-mobile"',
      'class="btn btn--primary"',
      'class="btn btn--secondary"',
      'class="chip"',
      'class="card"',
      'class="breadcrumb"',
      'class="efr-footer"',
      'class="skip-link"',
    ]) {
      expect(page).toContain(marker);
    }
  });
});

describe("showcase page (legacy)", () => {
  const legacy = renderShowcasePage("legacy");

  it("is byte-exact Phase 1 (sha256 + length vs the golden fixture)", () => {
    const sha256 = createHash("sha256").update(legacy, "utf8").digest("hex");
    expect(sha256).toBe(golden.routes.showcase.sha256);
    // The fixture's "bytes" field is the JS string length (UTF-16 code
    // units); the sha256 above is the UTF-8 byte-level proof.
    expect(legacy.length).toBe(golden.routes.showcase.bytes);
    expect(legacy).toBe(golden.routes.showcase.html);
  });

  it("renders the Phase 1 menubar chrome and no v50 pill nav", () => {
    expect(legacy).toContain('class="menubar"');
    expect(legacy).toContain('class="menubar-account"');
    expect(legacy).toContain('class="site-footer"');
    expect(legacy).not.toContain('class="pill-nav"');
    expect(legacy).not.toContain('data-mega-button');
    expect(legacy).not.toContain("data-toast-demo");
    expect(legacy).not.toContain('role="status"');
  });

  it("keeps the sample sections and Phase 1 head exactly", () => {
    expect(legacy).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(legacy).toContain(
      "<title>Design system preview — Essex Family Research</title>",
    );
    expect(legacy).toContain('id="components"');
    expect(legacy).toContain('id="states"');
    expect(legacy).toContain('id="tokens"');
    expect(legacy).not.toContain('id="overlays"');
  });
});

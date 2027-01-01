#!/usr/bin/env node
/**
 * Phase 3 Jodit Workspace Foundation — focused browser check.
 *
 * Renders the real `renderEditorMain` fragment with the shipped
 * EDITOR_CSS/EDITOR_SCRIPT in Chromium and verifies the Editorial Layout
 * Contract v1 workspace modes: Reading/Wide/Full widths, Desktop/Tablet/Mobile
 * preview, Actual Size / Fit Width, Focus Mode, collapsible side panel, no A4
 * sheet, no horizontal overflow, and content/selection preserved across mode
 * switches. No server, database or network dependency.
 *
 * Run: node tools/e2e-editor-workspace.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { build } from "../node_modules/.pnpm/node_modules/esbuild/lib/main.js";

// Bundle the TS editor modules for this Node script (the app build emits
// extensionless ESM imports meant for the Worker bundler).
const bundled = await build({
  stdin: {
    contents: `export { renderEditorMain } from "./src/editor/render.ts";
export { EDITOR_CSS } from "./src/editor/editor-css.ts";
export { EDITOR_SCRIPT } from "./src/editor/editor-script.ts";`,
    resolveDir: process.cwd(),
    loader: "ts",
  },
  bundle: true,
  format: "esm",
  platform: "node",
  write: false,
  logLevel: "silent",
});
const built = await import(
  "data:text/javascript;base64," + Buffer.from(bundled.outputFiles[0].text).toString("base64")
);
const { renderEditorMain, EDITOR_CSS, EDITOR_SCRIPT } = built;

const model = {
  articleId: "0b8f2a4e-1c3d-4f6a-9b21-7f0a2c5d9e11",
  version: 7,
  savedAt: "2026-12-28T11:40:00.000Z",
  title: "Thornandon the manor records",
  summary: "A summary long enough to satisfy the forty character minimum check.",
  seoDescription: "An SEO description long enough to satisfy the fifty character minimum check.",
  document: {
    schemaVersion: 1,
    blocks: [
      { type: "heading1", runs: [{ text: "Thornandon hall" }] },
      { type: "paragraph", runs: [{ text: "The survey lists the east wing of the manor." }] },
      { type: "paragraph", runs: [{ text: "A second paragraph confirms the reading measure." }] },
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
  byline: { authorName: "Member One", minutesRead: 1 },
  hasPendingRevision: false,
  saveState: "saved",
  shareRecipients: [],
  facetOptions: [],
  discoverCardHtml: "",
  viewerRole: "MEMBER",
};

const axeSource = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Editor workspace</title><meta name="viewport" content="width=device-width, initial-scale=1">
<style>${EDITOR_CSS}</style></head><body><main id="main">${renderEditorMain(model)}</main>
<script>${EDITOR_SCRIPT}</script></body></html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  await page.route("**/editor/vendor/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/css", body: "" }),
  );
  await page.setContent(html, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-ed-root]");

  const root = page.locator("[data-ed-root]");
  const pageBox = page.locator("#ed-page");
  const width = async () => Math.round((await pageBox.boundingBox()).width);

  // Initial: Reading, no A4 sheet, no horizontal overflow.
  assert.equal(await root.getAttribute("data-width"), "reading");
  const initialWidth = await width();
  assert.ok(Math.abs(initialWidth - 800) <= 2, `reading width ${initialWidth}`);
  const pageStyle = await pageBox.evaluate((el) => {
    const s = getComputedStyle(el);
    return { shadow: s.boxShadow, radius: s.borderRadius, minHeight: s.minHeight };
  });
  assert.equal(pageStyle.shadow, "none");
  assert.equal(pageStyle.radius, "0px");
  assert.equal(pageStyle.minHeight, "0px");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  assert.ok(overflow <= 1, `horizontal overflow ${overflow}`);

  // Make a real selection inside the body; mode switches must preserve it.
  await page.evaluate(() => {
    const doc = document.getElementById("ed-doc");
    const range = document.createRange();
    range.setStart(doc.querySelector("p").firstChild, 4);
    range.setEnd(doc.querySelector("p").firstChild, 14);
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  });
  const beforeHtml = await page.locator("#ed-doc").innerHTML();
  const beforeSelection = await page.evaluate(() => String(getSelection()));

  await page.locator('[data-tab="view"]').click();
  await page.locator('[data-act="width-wide"]').click();
  assert.equal(await root.getAttribute("data-width"), "wide");
  assert.equal(await page.locator('[data-act="width-wide"]').getAttribute("aria-pressed"), "true");
  const wideWidth = await width();
  assert.ok(wideWidth > initialWidth && Math.abs(wideWidth - 1000) <= 2, `wide width ${wideWidth}`);

  await page.locator('[data-act="width-full"]').click();
  const fullWidth = await width();
  assert.ok(fullWidth > wideWidth, `full width ${fullWidth}`);

  await page.locator('[data-act="preview-mobile"]').click();
  assert.equal(await root.getAttribute("data-preview"), "mobile");
  const mobileWidth = await width();
  assert.ok(mobileWidth <= 390 + 2, `mobile preview width ${mobileWidth}`);
  await page.locator('[data-act="preview-tablet"]').click();
  const tabletWidth = await width();
  assert.ok(tabletWidth <= 820 + 2 && tabletWidth > mobileWidth, `tablet preview width ${tabletWidth}`);
  await page.locator('[data-act="preview-desktop"]').click();
  assert.equal(await root.getAttribute("data-preview"), "desktop");

  assert.equal(await page.locator("#ed-doc").innerHTML(), beforeHtml);
  assert.equal(await page.evaluate(() => String(getSelection())), beforeSelection);

  // Fit width / actual size (Reading is narrower than the canvas, so Fit
  // Width scales up; Actual Size returns to 100%).
  await page.locator('[data-act="width-reading"]').click();
  await page.locator('[data-act="fit-width"]').click();
  const fitZoom = await page.locator("#ed-zoom-value").textContent();
  assert.notEqual(fitZoom, "100%");
  await page.locator('[data-act="actual-size"]').click();
  assert.equal(await page.locator("#ed-zoom-value").textContent(), "100%");

  // Focus mode: hides chrome, shows exit control, Escape restores.
  await page.locator('[data-act="focus-mode"]').first().click();
  assert.equal(await root.getAttribute("data-focus"), "on");
  assert.equal(await page.locator(".tabs").isVisible(), false);
  assert.equal(await page.locator(".ed-focus-exit").isVisible(), true);
  assert.equal(await page.locator("#ed-doc").innerHTML(), beforeHtml);
  await page.keyboard.press("Escape");
  assert.equal(await root.getAttribute("data-focus"), null);
  assert.equal(await page.locator(".tabs").isVisible(), true);

  // Collapsible side panel.
  await page.locator('[data-tab="view"]').click();
  await page.locator('[data-act="panel-toggle"]').click();
  assert.equal(await root.getAttribute("data-panel"), "collapsed");
  assert.equal(await page.locator("#ed-panel").isVisible(), false);
  await page.locator('[data-act="panel-toggle"]').click();
  assert.equal(await root.getAttribute("data-panel"), null);
  assert.equal(await page.locator("#ed-panel").isVisible(), true);

  // Responsive contract limits at 820 (tablet 752/776/776) and 390 (all 358).
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.locator('[data-tab="view"]').click();
  await page.locator('[data-act="width-reading"]').click();
  const tabletReading = await width();
  assert.ok(Math.abs(tabletReading - 752) <= 2, `tablet reading width ${tabletReading}`);
  await page.locator('[data-act="width-full"]').click();
  const tabletFull = await width();
  // Widths are responsive limits; the canvas scrollbar can shave a few px.
  assert.ok(tabletFull <= 776 + 2 && tabletFull >= tabletReading, `tablet full width ${tabletFull}`);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('[data-act="width-reading"]').click();
  const mobileReading = await width();
  assert.ok(mobileReading <= 358 + 2 && mobileReading >= 338, `mobile reading width ${mobileReading}`);
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  assert.ok(mobileOverflow <= 1, `mobile horizontal overflow ${mobileOverflow}`);

  // Axe on the workspace (default state): no serious/critical violations.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('[data-tab="view"]').click();
  await page.locator('[data-act="width-reading"]').click();
  await page.addScriptTag({ content: axeSource });
  const axe = await page.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] } });
    return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id);
  });
  assert.deepEqual(axe, []);
  assert.deepEqual(errors, []);
  console.log("phase3 workspace E2E PASS:", { initialWidth, wideWidth, fullWidth, mobileWidth, tabletWidth, fitZoom });
} finally {
  await browser.close();
}

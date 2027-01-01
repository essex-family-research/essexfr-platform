#!/usr/bin/env node
/**
 * Phase 8 Publishing, Preview & Export — focused browser check.
 *
 * Offline Chromium E2E with the REAL shipped pieces:
 *   - renderEditorMain + EDITOR_CSS + EDITOR_SCRIPT + EDITOR_PRINT_CSS
 *   - studio validateEditable + buildPreviewPayload + analyzeSeo (bundled from
 *     the studio worktree — same code the Worker runs)
 *   - platform renderPreviewFragment / buildPreviewResponse / buildExportResult
 *     (the same reader markdown pipeline as the public reader)
 *
 * The HTTP transport is intercepted with page.route (same-origin only): every
 * /preview, /seo-check and /export request receives the real server projection
 * of the snapshot body the client actually sent. No database, no network.
 *
 * Checks: unsaved edits in preview, reader output, ELC desktop/tablet/mobile +
 * Reading/Wide/Full widths, selection preserved across the overlay, Escape
 * close, share preview (private / shared / public), SEO check pass/warning/fail
 * + persistence in document.publishing.seo + reload, Markdown/HTML downloads
 * (images inlined), print layout (browser print path + @media print + PDF
 * bytes), axe serious/critical = 0 and no horizontal overflow at 390/820/1440.
 *
 * Run: node tools/e2e-phase8-publishing.mjs
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { build } from "../node_modules/.pnpm/node_modules/esbuild/lib/main.js";

// Locate the studio worktree that owns document.ts/publishing.ts. Override
// with STUDIO_DIR=<path> when the studio checkout lives elsewhere; otherwise
// try common sibling layouts relative to this platform worktree.
const HERE = dirname(fileURLToPath(import.meta.url));
const PLATFORM_ROOT = resolve(HERE, "..");
function resolveStudioDir() {
  const candidates = [
    process.env.STUDIO_DIR,
    process.env.STUDIO_REPO,
    resolve(PLATFORM_ROOT, "../phase8-publishing-export-studio-20270101"),
    resolve(PLATFORM_ROOT, "../phase7-collab-history-studio-20270101"),
    resolve(PLATFORM_ROOT, "../editorial-studio"),
    resolve(PLATFORM_ROOT, "../studio"),
    resolve(PLATFORM_ROOT, "../studio-r2"),
    resolve(process.cwd(), "../phase8-publishing-export-studio-20270101"),
    resolve(process.cwd(), "../phase7-collab-history-studio-20270101"),
    resolve(process.cwd(), "../editorial-studio"),
  ].filter((value) => typeof value === "string" && value.trim() !== "");
  for (const candidate of candidates) {
    const dir = resolve(candidate);
    if (existsSync(resolve(dir, "src/editor/document.ts")) && existsSync(resolve(dir, "src/editor/publishing.ts"))) {
      return dir;
    }
  }
  throw new Error(
    "e2e-phase8-publishing: cannot find the studio worktree (src/editor/document.ts + publishing.ts). " +
      "Set STUDIO_DIR=/absolute/path/to/editorial-studio and rerun.",
  );
}
const STUDIO = resolveStudioDir();

const bundled = await build({
  stdin: {
    contents: `export { renderEditorMain } from "./src/editor/render.ts";
export { EDITOR_CSS } from "./src/editor/editor-css.ts";
export { EDITOR_SCRIPT } from "./src/editor/editor-script.ts";
export { EDITOR_PRINT_CSS } from "./src/editor/print-css.ts";
export { buildPreviewResponse, renderPreviewFragment } from "./src/editor/preview.ts";
export { buildExportResult } from "./src/editor/export.ts";
export { validateEditable } from "${STUDIO}/src/editor/document.ts";
export { buildPreviewPayload, analyzeSeo } from "${STUDIO}/src/editor/publishing.ts";`,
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
const {
  renderEditorMain,
  EDITOR_CSS,
  EDITOR_SCRIPT,
  EDITOR_PRINT_CSS,
  buildPreviewResponse,
  buildExportResult,
  validateEditable,
  buildPreviewPayload,
} = built;

const ORIGIN = "https://editor.test";
const AID = "0b8f2a4e-1c3d-4f6a-9b21-7f0a2c5d9e11";
const SLUG = "thornandon-the-manor-1a2b3c4d";
const IMG = "6f5f0000-0000-4000-8000-000000000000";
const SRC = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const FACET = "9c1f0c52-0000-4000-8000-000000000001";
const TERM = "33333333-3333-4333-8333-333333333333";
const RECIPIENT = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const REV = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

function words(n, prefix = "word") {
  return Array.from({ length: n }, (_, i) => `${prefix}${i}`).join(" ");
}

const CHECKLIST = {
  items: [
    { id: "title", passed: true, blocking: true, detail: "length=41" },
    { id: "summary", passed: true, blocking: true, detail: "length=69" },
    { id: "body", passed: true, blocking: true, detail: "words=300 headings=2" },
    { id: "source", passed: true, blocking: true, detail: "sources=1 cited=1" },
    { id: "cover", passed: true, blocking: true, detail: "present" },
    { id: "imageMetadata", passed: true, blocking: true, detail: "images=1" },
    { id: "seo", passed: true, blocking: true, detail: "length=86" },
    { id: "topics", passed: true, blocking: true, detail: "facets=1 missing=0" },
    { id: "secondImage", passed: false, blocking: false, detail: "images=1" },
    { id: "subheading", passed: true, blocking: false, detail: "heading2=2" },
    { id: "termCoverage", passed: true, blocking: false, detail: "terms=1" },
  ],
  passed: 10,
  total: 11,
};

function baseModel(over = {}) {
  return {
    articleId: AID,
    slug: SLUG,
    version: 7,
    savedAt: "2026-12-28T11:40:00.000Z",
    title: "Thornandon and the manor records",
    summary: "A survey of the manor court rolls and their tenants in Essex.",
    seoDescription: "A search description that sits comfortably between fifty and one hundred sixty characters.",
    document: {
      schemaVersion: 1,
      theme: "modern",
      accent: "ink",
      blocks: [
        { type: "heading2", runs: [{ text: "The survey" }] },
        {
          type: "paragraph",
          runs: [
            { text: words(140) + " " },
            { text: "the manor survey", link: "https://example.org/survey" },
            { text: " records a cited claim", citationId: SRC },
            { text: " and explains a dower term", termId: TERM },
            { text: " " + words(120, "more") },
          ],
        },
        { type: "heading2", runs: [{ text: "The tenants" }] },
        { type: "paragraph", runs: [{ text: words(60, "tenant") }] },
        {
          type: "table",
          rows: [
            ["Year", "Event"],
            ["1540", "Manor court roll"],
            ["1620", "Survey"],
          ],
          caption: "Manor court extracts",
          align: "center",
        },
        {
          type: "figure",
          mediaId: IMG,
          caption: "The east wing of the manor hall, photographed in 1891",
          alignment: "left",
          wrap: false,
          size: "small",
        },
      ],
    },
    sources: [
      {
        id: SRC,
        label: "Manor court rolls",
        citationText: "Manor court rolls, 1540–1620, ERO D/DC 12",
        url: "https://example.org/court-rolls",
        archiveRef: "ERO D/DC 12",
      },
    ],
    images: [
      {
        mediaId: IMG,
        alt: "East wing of Thornandon hall",
        title: "East wing",
        creator: "J Smith",
        credit: "Essex Record Office",
        licence: "CC_BY_4_0",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Thornandon_hall.jpg",
        width: 1600,
        height: 1067,
      },
    ],
    terms: [{ id: TERM, label: "dower", definition: "A widow's lifetime interest in her husband's estate." }],
    facetIds: [FACET],
    categoryIds: [],
    tags: ["manor", "Thornandon"],
    coverMediaId: IMG,
    requestedVisibility: "PRIVATE",
    visibility: "PRIVATE",
    status: "DRAFT",
    checklist: CHECKLIST,
    byline: { authorName: "Member One", minutesRead: 2 },
    hasPendingRevision: false,
    saveState: "saved",
    shareRecipients: [],
    facetOptions: [{ id: FACET, label: "Essex" }],
    discoverCardHtml: "",
    viewerRole: "MEMBER",
    ...over,
  };
}

const RECORD = {
  articleId: AID,
  slug: SLUG,
  status: "DRAFT",
  visibility: "PRIVATE",
  authorDisplayName: "Member One",
  working: { version: 7, requestedVisibility: "PRIVATE" },
};

function projectSnapshot(body, record = RECORD) {
  const state = validateEditable(body);
  return buildPreviewPayload(record, state, "2027-01-01T10:00:00.000Z");
}

function pageHtml(model) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Editor Phase 8 E2E</title><base href="${ORIGIN}/"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>html, body { margin: 0; }${EDITOR_CSS}\n${EDITOR_PRINT_CSS}</style></head><body>
<a class="skip-link" href="#main">Skip to content</a>
<div class="dash-frame">
<div class="dash-side" aria-hidden="true">Side</div>
<div class="dash-main">
<main id="main" class="dash-content dash-content--wide"><div class="dash-wrap dash-wrap--wide">${renderEditorMain(model)}</div></main>
</div>
</div>
<script>${EDITOR_SCRIPT}</script></body></html>`;
}

const axeSource = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const vendorDir = "public/editor/vendor";

async function setupPage(browser, model, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const errors = [];
  const consoleErrors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  const saved = [];
  const previewRequests = [];
  await page.route(`${ORIGIN}/editor/vendor/**`, (route) => {
    const name = new URL(route.request().url()).pathname.split("/").pop() || "";
    const file = join(vendorDir, name);
    if (!existsSync(file)) return route.fulfill({ status: 404, body: "" });
    const type = name.endsWith(".js")
      ? "application/javascript"
      : name.endsWith(".css")
        ? "text/css"
        : name.endsWith(".svg")
          ? "image/svg+xml"
          : "application/octet-stream";
    return route.fulfill({ status: 200, contentType: type, body: readFileSync(file) });
  });
  await page.route(`${ORIGIN}/api/editor/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    if (req.method() === "GET" && path.startsWith("/api/editor/media/")) {
      return route.fulfill({ status: 200, contentType: "image/png", body: PNG });
    }
    if (req.method() === "POST" && path.endsWith("/preview")) {
      const body = req.postDataJSON();
      previewRequests.push(body);
      const payload = projectSnapshot(body, options.record ?? RECORD);
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(buildPreviewResponse(payload)),
      });
    }
    if (req.method() === "POST" && path.endsWith("/seo-check")) {
      const payload = projectSnapshot(req.postDataJSON(), options.record ?? RECORD);
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ seo: payload.seo, version: payload.version }),
      });
    }
    if (req.method() === "POST" && path.endsWith("/export")) {
      const format = url.searchParams.get("format") || "html";
      const payload = projectSnapshot(req.postDataJSON(), options.record ?? RECORD);
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(buildExportResult(payload, format)),
      });
    }
    // Phase 7 collaboration panel counters load on startup; answer them empty.
    if (req.method() === "GET" && path.endsWith("/comments")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ comments: [], capabilities: { canEdit: true, canModerate: true } }),
      });
    }
    if (req.method() === "GET" && path.endsWith("/suggestions")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ suggestions: [], capabilities: { canEdit: true, canModerate: true } }),
      });
    }
    if (req.method() === "PUT" && path.endsWith("/working-copy")) {
      const body = req.postDataJSON();
      saved.push(body);
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { etag: '"8"' },
        body: JSON.stringify({ version: 8, savedAt: "2027-01-01T10:05:00.000Z", checklist: CHECKLIST }),
      });
    }
    return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ code: "not_found", message: "not mocked" }) });
  });
  await page.setContent(pageHtml(model), { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-ed-root]");
  await page.waitForSelector(".jodit-wysiwyg", { timeout: 10000 });
  return { page, errors, consoleErrors, saved, previewRequests };
}

async function openTab(page, tab) {
  await page.locator(`[data-tab="${tab}"]`).click();
  await page.waitForTimeout(80);
}

async function widthOf(page, selector) {
  const box = await page.locator(selector).boundingBox();
  assert.ok(box, `no box for ${selector}`);
  return Math.round(box.width);
}

async function overflowAt(page, width) {
  await page.setViewportSize({ width, height: 900 });
  await page.waitForTimeout(120);
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

async function axeSerious(page) {
  await page.addScriptTag({ content: axeSource });
  const violations = await page.evaluate(async () => {
    const res = await window.axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
    });
    return res.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target) }));
  });
  assert.deepEqual(violations, [], `axe serious/critical: ${JSON.stringify(violations)}`);
}

async function readDownload(page, click) {
  const [download] = await Promise.all([page.waitForEvent("download"), click()]);
  const path = await download.path();
  return { name: download.suggestedFilename(), text: readFileSync(path, "utf8") };
}

const browser = await chromium.launch();
const report = {};
try {
  /* =====================================================================
   * 1. Editor -> unsaved edits -> full article preview
   * ================================================================== */
  const a = await setupPage(browser, baseModel());

  // Real controls (promoted from soon): web-layout, print-layout, share-preview.
  await openTab(a.page, "view");
  for (const act of ["web-layout", "print-layout"]) {
    const tag = await a.page.locator(`[data-act="${act}"]`).first().evaluate((el) => el.outerHTML);
    assert.ok(!tag.includes('data-soon="true"'), `${act} must be a real control`);
  }
  await openTab(a.page, "research");
  const shareTag = await a.page.locator('[data-act="share-preview"]').first().evaluate((el) => el.outerHTML);
  assert.ok(!shareTag.includes('data-soon="true"'), "share-preview must be a real control");
  assert.equal(await a.page.locator('header.titlebar button.share[data-act="export"]').count(), 1);
  // Phase 9 AI is eliminated: zero AI controls, placeholders or labels render.
  const aiActs = await a.page.evaluate(
    (acts) =>
      [...document.querySelectorAll("[data-act]")]
        .map((el) => el.getAttribute("data-act"))
        .filter((act) => acts.includes(act)),
    ["ai-assist", "dictate", "ai-review", "transcribe", "summarise", "fact-check"],
  );
  assert.deepEqual(aiActs, [], "no eliminated Phase 9 AI control renders");
  const ribbonText = await a.page.locator(".ribbons").textContent();
  for (const label of ["AI assist", "AI review", "Dictate", "Transcribe", "Summarise", "Fact check"]) {
    assert.ok(!ribbonText.includes(label), `AI label must not render: ${label}`);
  }
  assert.equal(await a.page.locator('#ed-overflow-menu [data-act="export"]').count(), 1);

  // Unsaved edits: title + body (typed into the real Jodit contenteditable).
  const NEW_TITLE = "Unsaved preview title for Thornandon manor";
  await a.page.locator("#ed-title").fill(NEW_TITLE);
  await a.page.waitForTimeout(60);
  await a.page.evaluate(() => {
    const doc = document.querySelector(".jodit-wysiwyg");
    const p = doc.querySelectorAll("p")[1];
    p.textContent = p.textContent + " UNSAVED-EDIT-MARKER";
    p.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await a.page.waitForTimeout(80);

  // Select text inside the editor: preview is an overlay and must preserve it.
  await a.page.evaluate(() => {
    const doc = document.querySelector(".jodit-wysiwyg");
    const p = doc.querySelectorAll("p")[1];
    const node = p.firstChild;
    const idx = node.nodeValue.indexOf("UNSAVED-EDIT-MARKER");
    const range = document.createRange();
    range.setStart(node, idx);
    range.setEnd(node, idx + "UNSAVED-EDIT-MARKER".length);
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  });
  const selectionBefore = await a.page.evaluate(() => String(getSelection()));
  assert.equal(selectionBefore, "UNSAVED-EDIT-MARKER");

  await openTab(a.page, "view");
  await a.page.locator('[data-act="web-layout"]').click();
  await a.page.waitForSelector("#ed-preview:not([hidden])");
  await a.page.waitForFunction(
    (t) => {
      const h1 = document.querySelector("#ed-preview-article h1");
      return h1 && h1.textContent === t;
    },
    NEW_TITLE,
    { timeout: 5000 },
  );
  // Editor chrome is covered/hidden; overlay shows the reader output.
  assert.equal(await a.page.locator(".titlebar").evaluate((el) => getComputedStyle(el).display), "none");
  assert.equal(await a.page.locator("#ed-preview-title").textContent(), "Article preview");
  assert.equal(await a.page.locator("#ed-preview-article h1").textContent(), NEW_TITLE);
  const previewBody = await a.page.locator("#ed-preview-article .blog-body").textContent();
  assert.ok(previewBody.includes("UNSAVED-EDIT-MARKER"), "unsaved body edit must appear in preview");
  assert.ok(previewBody.includes("the manor survey"), "body text present");
  const previewHtml = await a.page.locator("#ed-preview-article").innerHTML();
  assert.ok(previewHtml.includes('<strong>') || previewHtml.includes("blog-body"));
  assert.ok(previewHtml.includes(`/api/editor/media/${IMG}`), "draft image uses the private media gateway");
  assert.ok(!previewHtml.includes(`src="/media/${IMG}"`), "never the public media path for a draft");
  assert.ok(previewHtml.includes('<sup class="refn">[1]</sup>'), "citation marker rendered by the reader");
  assert.ok(previewHtml.includes('class="blog-section-card"'), "reader bibliography section rendered");
  assert.ok(previewHtml.includes("Manor court rolls, 1540–1620, ERO D/DC 12"), "bibliography text present");
  assert.ok(previewHtml.includes("<h2>The survey</h2>"), "heading rendered via markdown pipeline");
  // Phase 5 parity: theme/accent wrapper, editorial table and picture tokens
  // reach the preview DOM through the safe allowlist.
  assert.ok(previewHtml.includes('class="efr-doc" data-efr-theme="modern" data-efr-accent="ink"'), "Phase 5 theme/accent wrapper preserved in preview");
  assert.ok(previewHtml.includes('class="efr-table-scroll"'), "Phase 5 editorial table rendered in preview");
  assert.ok(previewHtml.includes('<table class="efr-table">'));
  assert.ok(previewHtml.includes("<caption>Manor court extracts</caption>"));
  assert.ok(previewHtml.includes("<th scope=\"col\">Year</th>"));
  assert.ok(previewHtml.includes("<td>Manor court roll</td>"));
  assert.ok(previewHtml.includes('data-efr-align="left"') && previewHtml.includes('data-efr-wrap="off"') && previewHtml.includes('data-efr-size="small"'), "Phase 5 picture tokens preserved in preview");
  assert.ok((await a.page.locator("#ed-preview-status").textContent()).includes("includes unsaved edits"));
  // The preview request carried the unsaved snapshot.
  if (a.previewRequests.length !== 1) { console.log('PREVIEW REQS', a.previewRequests.length, a.previewRequests.map(r => r.title)); }
  assert.equal(a.previewRequests.length, 1);
  assert.equal(a.previewRequests[0].title, NEW_TITLE);
  assert.ok(JSON.stringify(a.previewRequests[0].document).includes("UNSAVED-EDIT-MARKER"));

  // ELC widths across device frames + Reading/Wide/Full (desktop viewport 1440).
  const widths = {};
  for (const [device, mode, expected] of [
    ["desktop", "reading", 800],
    ["desktop", "wide", 1000],
    ["desktop", "full", 1236],
    ["tablet", "reading", 752],
    ["tablet", "wide", 776],
    ["tablet", "full", 776],
    ["mobile", "reading", 358],
    ["mobile", "wide", 358],
    ["mobile", "full", 358],
  ]) {
    await a.page.locator(`[data-act="pv-${device}"]`).click();
    await a.page.locator(`[data-act="pv-width-${mode}"]`).click();
    await a.page.waitForTimeout(60);
    assert.equal(await a.page.locator("#ed-preview-frame").getAttribute("data-pv-device"), device);
    assert.equal(await a.page.locator("#ed-preview-article").getAttribute("data-efr-width"), mode);
    const w = await widthOf(a.page, "#ed-preview-article");
    assert.ok(Math.abs(w - expected) <= 2, `${device}/${mode}: expected ${expected}, got ${w}`);
    const frameW = await widthOf(a.page, "#ed-preview-frame");
    const maxFrame = device === "tablet" ? 820 : device === "mobile" ? 390 : 1280;
    assert.ok(frameW <= maxFrame + 1, `${device} frame ${frameW} exceeds ${maxFrame}`);
    widths[`${device}-${mode}`] = w;
  }

  // No horizontal overflow while previewing at 1440/820/390.
  const previewOverflow = {};
  for (const viewport of [1440, 820, 390]) {
    previewOverflow[viewport] = await overflowAt(a.page, viewport);
    assert.ok(previewOverflow[viewport] <= 1, `preview overflow at ${viewport}: ${previewOverflow[viewport]}`);
  }
  await a.page.setViewportSize({ width: 1440, height: 900 });
  await a.page.waitForTimeout(100);

  // Axe on the preview overlay (desktop reading).
  await a.page.locator('[data-act="pv-desktop"]').click();
  await a.page.locator('[data-act="pv-width-reading"]').click();
  await axeSerious(a.page);

  // Close preview: selection and editor DOM are preserved.
  await a.page.locator('[data-act="pv-close"]').click();
  await a.page.waitForFunction(() => document.querySelector("#ed-preview").hasAttribute("hidden"));
  assert.equal(await a.page.locator(".titlebar").evaluate((el) => getComputedStyle(el).display), "flex");
  const selectionAfter = await a.page.evaluate(() => String(getSelection()));
  assert.equal(selectionAfter, "UNSAVED-EDIT-MARKER", "preview mode must preserve the editor selection");
  const docTextAfter = await a.page.locator(".jodit-wysiwyg").textContent();
  assert.ok(docTextAfter.includes("UNSAVED-EDIT-MARKER"), "editor content untouched by the preview");

  // Regression (QA finding 3): the Phase 8 article preview mode must not
  // clobber the device preview mode (previewMode vs articlePreviewMode).
  await openTab(a.page, "view");
  await a.page.locator('[data-act="preview-tablet"]').click();
  assert.equal(await a.page.getAttribute("[data-ed-root]", "data-preview"), "tablet");
  await openTab(a.page, "view");
  await a.page.locator('[data-act="web-layout"]').click();
  await a.page.waitForSelector("#ed-preview:not([hidden])");
  await a.page.waitForFunction(() => document.querySelector("#ed-preview-article h1")?.textContent.length > 0);
  await a.page.locator('[data-act="pv-close"]').click();
  await a.page.waitForFunction(() => document.querySelector("#ed-preview").hasAttribute("hidden"));
  // Device preview state survives opening/closing the article preview.
  assert.equal(await a.page.getAttribute("[data-ed-root]", "data-preview"), "tablet");
  await openTab(a.page, "view");
  await a.page.locator('[data-act="preview-tablet"]').click();
  assert.equal(await a.page.getAttribute("[data-ed-root]", "data-preview"), null);
  assert.ok((await a.page.locator("#ed-workspace-label").textContent()).startsWith("Reading width"));

  // Escape closes the overlay too.
  await openTab(a.page, "view");
  await a.page.locator('[data-act="web-layout"]').click();
  await a.page.waitForSelector("#ed-preview:not([hidden])");
  await a.page.waitForTimeout(150);
  await a.page.keyboard.press("Escape");
  await a.page.waitForFunction(() => document.querySelector("#ed-preview").hasAttribute("hidden"));

  /* ---- SEO check: real items, refresh, persistence in document.publishing.seo ---- */
  await openTab(a.page, "research");
  await a.page.locator('[data-act="seo-check"]').click();
  await a.page.waitForSelector("#ed-dlg-seo[open]");
  await a.page.waitForFunction(() => {
    const list = document.querySelector("#ed-seo-list");
    return list && list.querySelectorAll(".ed-seo-item").length >= 10;
  });
  const seoItems = await a.page.locator("#ed-seo-list .ed-seo-item").evaluateAll((nodes) =>
    nodes.map((n) => ({
      id: n.getAttribute("data-seo-id"),
      status: n.getAttribute("data-seo-status"),
      text: n.textContent,
    })),
  );
  assert.ok(seoItems.length >= 12, `expected real SEO items, got ${seoItems.length}`);
  for (const entry of seoItems) {
    assert.ok(["pass", "warning", "fail"].includes(entry.status), `bad status ${entry.status}`);
    assert.ok(entry.text.length > 10, `empty detail for ${entry.id}`);
  }
  const ids = seoItems.map((e) => e.id);
  for (const required of ["title", "summary", "seoDescription", "slug", "headings", "duplicateHeadings", "links", "images", "readingTime", "sources", "bibliography", "cover", "topics", "terms"]) {
    assert.ok(ids.includes(required), `missing SEO item ${required}`);
  }
  const seoSummaryText = await a.page.locator("#ed-seo-summary").textContent();
  assert.match(seoSummaryText, /^\d+ passed · \d+ warnings · \d+ failed$/);
  // Persist the check with the current draft (Run check), then close the dialog.
  await a.page.locator('[data-act="seo-run"]').click();
  await a.page.waitForTimeout(300);
  await a.page.locator('[data-act="dlg-close"]:visible').last().click();
  await a.page.waitForFunction(() => !document.querySelector("#ed-dlg-seo[open]"));

  // Unsaved title change is reflected: an empty unsaved title FAILS the title item.
  await a.page.locator("#ed-title").fill("");
  await openTab(a.page, "research");
  await a.page.locator('[data-act="seo-check"]').click();
  await a.page.waitForFunction(() => {
    const item = document.querySelector('#ed-seo-list [data-seo-id="title"]');
    return item && item.getAttribute("data-seo-status") === "fail";
  });
  assert.equal(await a.page.locator('#ed-seo-list [data-seo-id="title"]').getAttribute("data-seo-status"), "fail");
  await a.page.locator('[data-act="dlg-close"]:visible').last().click();
  await a.page.waitForFunction(() => !document.querySelector("#ed-dlg-seo[open]"));

  // Restore the valid unsaved title, run + persist the check, then save now.
  await a.page.locator("#ed-title").fill(NEW_TITLE);
  await openTab(a.page, "research");
  await a.page.locator('[data-act="seo-check"]').click();
  await a.page.waitForFunction(() => {
    const item = document.querySelector('#ed-seo-list [data-seo-id="title"]');
    return item && item.getAttribute("data-seo-status") !== "fail";
  });
  await a.page.locator('[data-act="seo-run"]').click();
  await a.page.waitForTimeout(300);
  await a.page.locator('[data-act="dlg-close"]:visible').last().click();
  await a.page.waitForFunction(() => !document.querySelector("#ed-dlg-seo[open]"));
  await openTab(a.page, "file");
  await a.page.locator('[data-act="save-now"]:visible').first().click();
  // Wait for the mocked PUT to arrive.
  for (let i = 0; i < 60 && a.saved.length === 0; i += 1) await a.page.waitForTimeout(100);
  assert.ok(a.saved.length >= 1, "working copy saved after SEO check");
  const persistedSeo = a.saved[a.saved.length - 1].document.publishing?.seo;
  assert.ok(persistedSeo, "document.publishing.seo persisted with the working copy");
  assert.ok(persistedSeo.items.length >= 12);
  const counted = { pass: 0, warning: 0, fail: 0 };
  for (const item of persistedSeo.items) counted[item.status] += 1;
  assert.deepEqual(persistedSeo.summary, counted, "persisted summary matches its items");

  /* ---- Share preview (private draft) ---- */
  await openTab(a.page, "research");
  await a.page.locator('[data-act="share-preview"]').click();
  await a.page.waitForSelector("#ed-dlg-share-preview[open]");
  const shareText = await a.page.locator("#ed-dlg-share-preview").textContent();
  assert.ok(shareText.includes("Private — only you can see this article"), "private audience is honest");
  if (!shareText.includes(NEW_TITLE)) { console.log("SHARE TEXT", shareText.slice(0, 600)); }
  assert.ok(shareText.includes(NEW_TITLE), "card reflects current unsaved title");
  assert.ok(shareText.includes("Essex"), "topic chip shown");
  assert.ok(shareText.includes("Not public yet — preview URL"), "not presented as live public");
  assert.ok(shareText.includes("/community/" + SLUG), "slug path shown");
  assert.ok(shareText.includes("Search result"));
  assert.ok(shareText.includes("A search description that sits comfortably"), "SEO description shown");
  const cover = a.page.locator("#ed-dlg-share-preview .ed-sp-cover");
  assert.equal(await cover.getAttribute("alt"), "East wing of Thornandon hall");
  assert.equal(await cover.getAttribute("src"), `/api/editor/media/${IMG}`);
  await a.page.waitForFunction(() => {
    const img = document.querySelector("#ed-dlg-share-preview .ed-sp-cover");
    return img && img.complete && img.naturalWidth > 0;
  }, null, { timeout: 5000 });
  assert.ok(await cover.evaluate((el) => el.complete && el.naturalWidth > 0), "share preview cover loads through the private media gateway");
  assert.ok(shareText.includes("All required checks pass for the last saved copy."));
  await axeSerious(a.page);
  // Share settings opens the real share dialog.
  await a.page.locator('[data-act="share-settings"]').click();
  await a.page.waitForSelector("#ed-dlg-share[open]");

  /* ---- Export: Markdown + HTML downloads (real content, images inlined) ---- */
  await a.page.locator('[data-act="dlg-close"]:visible').last().click();
  await a.page.locator('header.titlebar button.share[data-act="export"]').click();
  await a.page.waitForSelector("#ed-dlg-export[open]");
  const md = await readDownload(a.page, () => a.page.locator('[data-act="export-md"]').click());
  assert.equal(md.name, `${SLUG}.md`);
  assert.ok(md.text.startsWith(`# ${NEW_TITLE}\n`), "markdown title from unsaved edit");
  assert.ok(md.text.includes("A survey of the manor court rolls"));
  assert.ok(md.text.includes("*Member One · 2 min read*"));
  assert.ok(md.text.includes("## The survey"));
  assert.ok(md.text.includes("UNSAVED-EDIT-MARKER"));
  assert.ok(md.text.includes("## Sources"));
  assert.ok(md.text.includes("Manor court rolls, 1540–1620, ERO D/DC 12"));
  const html = await readDownload(a.page, () => a.page.locator('[data-act="export-html"]').click());
  assert.equal(html.name, `${SLUG}.html`);
  assert.ok(html.text.startsWith("<!doctype html>"));
  assert.ok(html.text.includes(`<title>${NEW_TITLE}</title>`));
  assert.ok(!/<script/i.test(html.text), "exported HTML is script-free");
  assert.ok(html.text.includes('<div class="blog-body">'));
  assert.ok(html.text.includes('<sup class="refn">[1]</sup>'));
  assert.ok(html.text.includes("blog-section-card"), "bibliography included");
  assert.ok(html.text.includes('class="efr-doc" data-efr-theme="modern" data-efr-accent="ink"'), "export keeps Phase 5 theme/accent");
  assert.ok(html.text.includes('class="efr-table-scroll"') && html.text.includes("Manor court extracts"), "export keeps Phase 5 table");
  assert.ok(html.text.includes('data-efr-wrap="off"') && html.text.includes('data-efr-size="small"'), "export keeps Phase 5 picture layout");
  assert.ok(html.text.includes("data:image/png;base64,"), "draft image inlined for offline use");
  assert.ok(!html.text.includes(`/api/editor/media/${IMG}`), "no private gateway URL left in the downloaded HTML");
  await axeSerious(a.page);

  /* ---- Print layout: browser print path + @media print + real PDF bytes ---- */
  await a.page.locator('[data-act="dlg-close"]:visible').last().click();
  await openTab(a.page, "view");
  await a.page.locator('[data-act="print-layout"]').click();
  await a.page.waitForSelector("#ed-preview:not([hidden])");
  await a.page.waitForFunction(() => document.querySelector("#ed-preview-article h1")?.textContent.length > 0);
  assert.equal(await a.page.evaluate(() => document.body.classList.contains("ed-printing")), true);
  assert.equal(await a.page.locator("#ed-preview-kind").textContent(), "Print layout");
  assert.equal(await a.page.locator("#ed-print-actions").isVisible(), true);
  assert.equal(await a.page.locator('[data-act="pv-do-print"]').isVisible(), true);
  await a.page.evaluate(() => {
    window.__printed = 0;
    window.print = () => {
      window.__printed += 1;
    };
  });
  await a.page.locator('[data-act="pv-do-print"]').click();
  await a.page.waitForFunction(() => window.__printed >= 1, null, { timeout: 5000 });
  assert.ok((await a.page.evaluate(() => window.__printed)) >= 1, "Print / Save as PDF calls window.print()");
  // Print media: shell + editor chrome hidden, reader article visible.
  await a.page.emulateMedia({ media: "print" });
  const printStyles = await a.page.evaluate(() => {
    const display = (sel) => {
      const el = document.querySelector(sel);
      return el ? getComputedStyle(el).display : "missing";
    };
    return {
      side: display(".dash-side"),
      titlebar: display(".titlebar"),
      previewBar: display(".ed-preview-bar"),
      printActions: display(".ed-print-actions"),
      frame: display(".ed-preview-frame"),
      article: display(".ed-preview-article"),
      status: display("#ed-preview-status"),
    };
  });
  assert.equal(printStyles.side, "none");
  assert.equal(printStyles.titlebar, "none");
  assert.equal(printStyles.previewBar, "none");
  assert.equal(printStyles.printActions, "none");
  assert.equal(printStyles.status, "none");
  assert.equal(printStyles.frame, "block");
  assert.equal(printStyles.article, "block");
  const pdf = await a.page.pdf({ format: "A4", printBackground: true });
  assert.ok(pdf.subarray(0, 4).toString() === "%PDF", "Chromium produced a real PDF");
  assert.ok(pdf.length > 5000, `PDF too small: ${pdf.length}`);
  await a.page.emulateMedia({ media: "screen" });
  await a.page.locator('[data-act="pv-close"]').click();
  await a.page.waitForFunction(() => document.querySelector("#ed-preview").hasAttribute("hidden"));
  assert.equal(await a.page.evaluate(() => document.body.classList.contains("ed-printing")), false);

  // Axe on the editor page itself + no overflow at 390/820/1440.
  await a.page.setViewportSize({ width: 1440, height: 900 });
  await axeSerious(a.page);
  const editorOverflow = {};
  for (const viewport of [1440, 820, 390]) {
    editorOverflow[viewport] = await overflowAt(a.page, viewport);
    assert.ok(editorOverflow[viewport] <= 1, `editor overflow at ${viewport}: ${editorOverflow[viewport]}`);
  }

  // Same-viewport consistency: Editor canvas and Article Preview reading
  // width must match the Editorial Layout Contract (and the Phase 5 reader):
  // 1440 → 800, 820 → 752, 390 → 358.
  const sameViewport = {};
  for (const [viewport, device, expected] of [
    [1440, "desktop", 800],
    [820, "tablet", 752],
    [390, "mobile", 358],
  ]) {
    await a.page.setViewportSize({ width: viewport, height: 900 });
    await a.page.waitForTimeout(140);
    const editorW = await widthOf(a.page, "#ed-page");
    assert.ok(Math.abs(editorW - expected) <= 2, `editor ${viewport}: expected ${expected}, got ${editorW}`);
    await openTab(a.page, "view");
    await a.page.locator('[data-act="web-layout"]').click();
    await a.page.waitForSelector("#ed-preview:not([hidden])");
    await a.page.waitForFunction(() => document.querySelector("#ed-preview-article h1")?.textContent.length > 0);
    await a.page.locator(`[data-act="pv-${device}"]`).click();
    await a.page.locator('[data-act="pv-width-reading"]').click();
    await a.page.waitForTimeout(100);
    const previewW = await widthOf(a.page, "#ed-preview-article");
    assert.ok(Math.abs(previewW - expected) <= 2, `preview ${viewport}: expected ${expected}, got ${previewW}`);
    assert.ok(Math.abs(editorW - previewW) <= 2, `same-viewport ${viewport}: editor ${editorW} vs preview ${previewW}`);
    const ov = await a.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(ov <= 1, `preview overflow at ${viewport}: ${ov}`);
    sameViewport[viewport] = { editor: editorW, preview: previewW };
    await a.page.locator('[data-act="pv-close"]').click();
    await a.page.waitForFunction(() => document.querySelector("#ed-preview").hasAttribute("hidden"));
  }
  await a.page.setViewportSize({ width: 1440, height: 900 });
  await a.page.waitForTimeout(120);
  assert.deepEqual(a.errors, [], `page errors: ${a.errors.join("; ")}`);
  assert.deepEqual(a.consoleErrors, [], `console errors: ${a.consoleErrors.join("; ")}`);
  await a.page.close();

  /* =====================================================================
   * 2. Persisted SEO report survives reload (SSR) + shared/public share preview
   * ================================================================== */
  const persistedModel = baseModel({
    document: { ...baseModel().document, publishing: { seo: persistedSeo } },
  });
  const b = await setupPage(browser, persistedModel);
  const ssrReport = await b.page.locator("#ed-seo-report").textContent();
  assert.ok(ssrReport.includes("Saved check") || ssrReport.includes("warnings"), "SSR renders persisted report");
  assert.ok(ssrReport.includes(`${persistedSeo.summary.pass} passed · ${persistedSeo.summary.warning} warnings · ${persistedSeo.summary.fail} failed`));
  const bootstrap = await b.page.locator("#ed-seo-data").textContent();
  assert.ok(bootstrap.includes(persistedSeo.checkedAt), "client bootstrap carries persisted report");
  await b.page.close();

  const sharedModel = baseModel({
    visibility: "SHARED",
    requestedVisibility: "SHARED",
    shareRecipients: [{ recipientId: RECIPIENT, revisionId: REV, createdAt: "2026-12-28T11:00:00.000Z" }],
  });
  const c = await setupPage(browser, sharedModel, {
    record: { ...RECORD, visibility: "SHARED", working: { version: 7, requestedVisibility: "SHARED" } },
  });
  await openTab(c.page, "research");
  await c.page.locator('[data-act="share-preview"]').click();
  const sharedText = await c.page.locator("#ed-dlg-share-preview").textContent();
  assert.ok(sharedText.includes("1 invited reader sees the pinned revision"));
  assert.ok(sharedText.includes(RECIPIENT), "recipient listed");
  assert.ok(sharedText.includes("What invited readers see"));
  await c.page.close();

  const publicModel = baseModel({
    visibility: "PUBLIC",
    requestedVisibility: "PUBLIC",
    status: "PUBLISHED",
    shareRecipients: [],
  });
  const d = await setupPage(browser, publicModel, {
    record: { ...RECORD, visibility: "PUBLIC", status: "PUBLISHED", working: { version: 7, requestedVisibility: "PUBLIC" } },
  });
  await openTab(d.page, "research");
  await d.page.locator('[data-act="share-preview"]').click();
  const publicText = await d.page.locator("#ed-dlg-share-preview").textContent();
  assert.ok(publicText.includes("Public — visible to everyone on Community Discover"));
  assert.ok(publicText.includes("https://www.essexfamilyresearch.org/community/" + SLUG), "live public URL shown");
  assert.ok(publicText.includes("Published."));
  await d.page.close();

  /* =====================================================================
   * 3. Phase 6 parity in preview + export: compact references, endnotes,
   *    simple research blocks, evidence table template
   * ================================================================== */
  const NOTE_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1";
  const phase6Model = baseModel({
    document: {
      schemaVersion: 1,
      citationStyle: "essexfr-compact",
      notes: [{ id: NOTE_ID, text: "A first endnote about the manor survey." }],
      blocks: [
        { type: "heading2", runs: [{ text: "Compact references" }] },
        {
          type: "paragraph",
          runs: [
            { text: words(130) + " " },
            { text: "noted claim", noteId: NOTE_ID },
            { text: " and a cited claim", citationId: SRC },
            { text: " " + words(40, "tail") },
          ],
        },
        {
          type: "table",
          rows: [
            ["Source", "Claim"],
            ["Court roll", "Held in 1540"],
          ],
          caption: "Evidence matrix",
          align: "left",
          template: "evidence-matrix",
        },
        { type: "timeline", title: "Manor timeline", events: [{ date: "1540", text: "Court roll recorded" }] },
        { type: "personProfile", name: "Alice Thornandon", relation: "Widow", born: "1540", residence: "Thornandon" },
        { type: "familyTree", title: "Thornandon family", people: [{ name: "Alice Thornandon", relation: "Widow", born: "1540" }] },
      ],
    },
  });
  const e = await setupPage(browser, phase6Model);
  await openTab(e.page, "view");
  await e.page.locator('[data-act="web-layout"]').click();
  await e.page.waitForSelector("#ed-preview:not([hidden])");
  await e.page.waitForFunction(() => document.querySelector("#ed-preview-article h1")?.textContent.length > 0);
  const p6 = await e.page.locator("#ed-preview-article").evaluate((el) => ({
    compactRef: el.querySelectorAll(".blog-citations--compact").length,
    refHeading: el.querySelector(".blog-section-card h2")?.textContent,
    compactMarker: el.querySelectorAll("sup.refn.refn--compact").length,
    noteHref: el.querySelector(".note-ref a")?.getAttribute("href"),
    notes: [...el.querySelectorAll(".research-notes-list li")].map((li) => li.textContent),
    researchBlocks: [...el.querySelectorAll(".research-block")].map((b) => b.className),
    rbDate: el.querySelector(".research-block .rb-date")?.textContent,
    rbFact: el.querySelector(".research-block .rb-fact dt")?.textContent,
    rbNameTag: el.querySelector(".research-block .rb-name")?.tagName,
    templateAttr: el.querySelector(".efr-table--evidence-matrix")?.getAttribute("data-efr-template"),
    scrollClass: el.querySelector(".efr-table-scroll")?.className,
  }));
  assert.equal(p6.compactRef, 1, "compact bibliography rendered");
  assert.equal(p6.refHeading, "References");
  assert.equal(p6.compactMarker, 1, "compact citation marker rendered");
  assert.equal(p6.noteHref, "#research-note-1", "endnote anchor preserved by the preview allowlist");
  assert.deepEqual(p6.notes, ["A first endnote about the manor survey."]);
  assert.equal(p6.researchBlocks.length, 3, "three simple research blocks rendered");
  for (const cls of ["research-timeline", "research-personProfile", "research-familyTree"]) {
    assert.ok(p6.researchBlocks.some((c) => c.includes(cls)), `missing ${cls}`);
  }
  assert.equal(p6.rbDate, "1540");
  assert.equal(p6.rbFact, "Relation");
  assert.equal(p6.rbNameTag, "B");
  assert.equal(p6.templateAttr, "evidence-matrix", "evidence table template attr preserved");
  assert.ok(p6.scrollClass.includes("efr-table-scroll--evidence-matrix"));
  // Mobile frame + mobile viewport: notes/research blocks/table never overflow.
  await e.page.locator('[data-act="pv-mobile"]').click();
  await e.page.waitForTimeout(80);
  assert.ok((await overflowAt(e.page, 390)) <= 1, "no overflow with research blocks on mobile");
  assert.ok((await overflowAt(e.page, 1440)) <= 1, "no overflow with research blocks at desktop");
  await e.page.setViewportSize({ width: 1440, height: 900 });
  await e.page.waitForTimeout(80);
  await axeSerious(e.page);
  await e.page.locator('[data-act="pv-close"]').click();
  await e.page.waitForFunction(() => document.querySelector("#ed-preview").hasAttribute("hidden"));
  await e.page.locator('header.titlebar button.share[data-act="export"]').click();
  await e.page.waitForSelector("#ed-dlg-export[open]");
  const p6html = await readDownload(e.page, () => e.page.locator('[data-act="export-html"]').click());
  for (const fragment of [
    "blog-citations--compact",
    ">References</h2>",
    'class="research-notes"',
    "research-block research-timeline",
    'href="#research-note-1"',
    "efr-table--evidence-matrix",
    'data-efr-template="evidence-matrix"',
  ]) {
    assert.ok(p6html.text.includes(fragment), `export HTML missing ${fragment}`);
  }
  const p6md = await readDownload(e.page, () => e.page.locator('[data-act="export-md"]').click());
  assert.ok(p6md.text.includes("## References"), "compact markdown export uses References");
  assert.ok(!p6md.text.includes("## Sources"));
  assert.deepEqual(e.errors, [], `phase6 page errors: ${e.errors.join("; ")}`);
  assert.deepEqual(e.consoleErrors, [], `phase6 console errors: ${e.consoleErrors.join("; ")}`);
  await e.page.close();
  report.phase6Parity = {
    compactRef: p6.compactRef,
    refHeading: p6.refHeading,
    researchBlocks: p6.researchBlocks.length,
    template: p6.templateAttr,
  };

  report.ok = true;
  report.previewWidths = widths;
  report.previewOverflow = previewOverflow;
  report.editorOverflow = editorOverflow;
  report.sameViewport = sameViewport;
  report.seoItems = seoItems.length;
  report.seoSummary = seoSummaryText;
  report.persistedSeo = persistedSeo.summary;
  report.exportMarkdown = md.name;
  report.exportHtml = html.name;
  report.pdfBytes = pdf.length;
  console.log("PHASE 8 E2E PASS " + JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}

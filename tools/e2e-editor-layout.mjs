#!/usr/bin/env node
/**
 * Phase 5 — Professional Editorial Layout — focused Chromium E2E with the real
 * vendored Jodit.
 *
 * Drives the real controls end to end:
 *   - Design tab: theme editorial/modern/archive + accent colours (persisted
 *     on document.theme / document.accent, reflected on the editor root);
 *   - Insert tab: Table inserts a real editable table block; cells are edited
 *     with real keyboard input; the contextual Table toolbar (visible only
 *     while a table is selected) adds/deletes rows and columns, toggles the
 *     header row, sets a safe caption and aligns the table left/centre/full;
 *   - Picture contextual toolbar (visible only while a figure is selected):
 *     alignment left/right/full, wrap text, size small/medium/large, caption;
 *     ribbon Wrap text / Left-right / Full width drive the same figure;
 *   - File → Save now PUTs the canonical payload (theme, accent, table block,
 *     figure wrap/size) with If-Match; the saved payload is reloaded through
 *     renderEditorMain and the DOM round-trips;
 *   - Editorial Layout Contract v1 parity: Writing/Editor reading/preview
 *     widths and Platform Article Reader `.blog-article` widths agree at
 *     1440 (800), 820 (752) and 390 (358); no page overflow; axe
 *     serious/critical = 0.
 *
 * Run: node tools/e2e-editor-layout.mjs
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { build } from "../node_modules/.pnpm/node_modules/esbuild/lib/main.js";

const bundled = await build({
  stdin: {
    contents: `export { renderEditorMain } from "./src/editor/render.ts";
export { EDITOR_CSS } from "./src/editor/editor-css.ts";
export { EDITOR_SCRIPT } from "./src/editor/editor-script.ts";
export { editorIconRegistryErrors } from "./src/editor/icons.ts";
export { renderBlogArticlePage } from "./src/blog/pages.ts";`,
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
const { renderEditorMain, EDITOR_CSS, EDITOR_SCRIPT, editorIconRegistryErrors, renderBlogArticlePage } = built;
assert.deepEqual(editorIconRegistryErrors(), [], "editor icon registry must be valid");

const MEDIA_ID = "6f5f0000-0000-4000-8000-000000000000";
const FIGURE_ID = "7a7a0000-0000-4000-8000-000000000001";
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

const model = {
  articleId: "0b8f2a4e-1c3d-4f6a-9b21-7f0a2c5d9e11",
  version: 7,
  savedAt: "2026-12-28T11:40:00.000Z",
  title: "Phase 5 editorial layout checks",
  summary: "A summary long enough to satisfy the forty character minimum check.",
  seoDescription: "An SEO description long enough to satisfy the fifty character minimum check.",
  document: {
    schemaVersion: 1,
    blocks: [
      { type: "heading1", runs: [{ text: "Thornandon hall" }] },
      { type: "paragraph", runs: [{ text: "The survey lists the east wing of the manor." }] },
      { type: "figure", mediaId: FIGURE_ID, caption: "Existing caption", alignment: "right" },
    ],
  },
  sources: [],
  images: [
    {
      mediaId: FIGURE_ID,
      alt: "East wing",
      title: "East wing",
      creator: "Michael J",
      credit: "Essex FR",
      licence: "OWN_WORK",
      width: 1600,
      height: 1067,
    },
  ],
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
const saved = [];
const consoleErrors = [];
const pageErrors = [];

function pageHtml(m = model) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Editor layout</title><base href="https://editor.test/"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>html, body { margin: 0; }${EDITOR_CSS}</style></head><body><main id="main">${renderEditorMain(m)}</main>
<script>${EDITOR_SCRIPT}</script></body></html>`;
}

let currentHtml = pageHtml();

async function wireRoutes(page) {
  await page.route("https://editor.test/", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: currentHtml }),
  );
  await page.route("https://editor.test/reload", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: currentHtml }),
  );
  const vendorDir = "public/editor/vendor";
  await page.route("https://editor.test/editor/vendor/**", (route) => {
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
  await page.route("https://editor.test/api/editor/media/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: PNG_1X1 }),
  );
  await page.route("https://editor.test/api/editor/articles/**", async (route) => {
    const req = route.request();
    if (req.method() === "GET" && req.url().endsWith("/comments")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ comments: [], capabilities: { canEdit: true, canModerate: true } }),
      });
    }
    if (req.method() === "GET" && req.url().endsWith("/suggestions")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ suggestions: [], capabilities: { canEdit: true, canModerate: true } }),
      });
    }
    if (req.method() === "PUT" && req.url().endsWith("/working-copy")) {
      const body = JSON.parse(req.postData() || "{}");
      body.version = model.version + saved.length + 1;
      saved.push(body);
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ version: body.version, savedAt: "2026-12-31T12:00:00.000Z", checklist: model.checklist }),
      });
    }
    return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });
}

const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  await wireRoutes(page);
  await page.goto("https://editor.test/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-ed-root]");
  await page.waitForSelector(".jodit-wysiwyg", { timeout: 10000 });
  assert.equal(await page.evaluate(() => Boolean(window.Jodit)), true, "Jodit must load");

  const root = page.locator("[data-ed-root]");
  const editor = page.locator(".jodit-wysiwyg");
  const clickTab = async (tab) => {
    await page.locator(`[data-tab="${tab}"]`).click();
    await page.waitForTimeout(60);
  };
  const clickAct = async (act) => {
    await page.locator(`[data-act="${act}"]:visible`).first().click();
    await page.waitForTimeout(80);
  };
  const ctx = (id) => page.locator(`#${id}`);
  const waitCtx = async (id, visible) => {
    await page.waitForFunction(
      ({ id, visible }) => {
        const el = document.getElementById(id);
        return Boolean(el) && (el.hasAttribute("hidden") ? !visible : visible);
      },
      { id, visible },
      { timeout: 3000 },
    );
  };

  // 1. Initial state: defaults, contextual toolbars hidden, no table yet.
  assert.equal(await root.getAttribute("data-ed-theme"), "editorial");
  assert.equal(await root.getAttribute("data-ed-accent"), "burgundy");
  assert.equal(await ctx("ed-ctx-figure").isHidden(), true);
  assert.equal(await ctx("ed-ctx-table").isHidden(), true);
  assert.equal(await editor.locator("table").count(), 0);
  // Phase 9 AI is eliminated: no AI control, placeholder or disabled AI control renders.
  const aiActs = await page.evaluate(() =>
    [...document.querySelectorAll("[data-act]")]
      .map((el) => el.getAttribute("data-act"))
      .filter((act) => ["ai-assist", "dictate", "ai-review", "transcribe", "summarise", "fact-check"].includes(act)),
  );
  assert.deepEqual(aiActs, [], "no Phase 9 AI control may render");
  const rootText = await root.innerText();
  for (const label of ["AI assist", "AI review", "Dictate", "Transcribe", "Summarise", "Fact check"]) {
    assert.ok(!rootText.includes(label), `AI label must not render: ${label}`);
  }

  // 2. Design tab: theme + accent controls are real and persistable.
  await clickTab("design");
  await clickAct("theme-modern");
  assert.equal(await root.getAttribute("data-ed-theme"), "modern");
  assert.equal(await page.locator('[data-act="theme-modern"]').getAttribute("aria-pressed"), "true");
  assert.equal(await page.locator('[data-act="theme-editorial"]').getAttribute("aria-pressed"), "false");
  await clickAct("theme-archive");
  assert.equal(await root.getAttribute("data-ed-theme"), "archive");
  await clickAct("theme-editorial");
  assert.equal(await root.getAttribute("data-ed-theme"), "editorial");
  await clickAct("colour-ink");
  assert.equal(await root.getAttribute("data-ed-accent"), "ink");
  assert.equal(await page.locator('[data-act="colour-ink"]').getAttribute("aria-pressed"), "true");
  await clickAct("colour-burgundy");
  assert.equal(await root.getAttribute("data-ed-accent"), "burgundy");
  // Final chosen theme/accent for the persisted payload.
  await clickAct("theme-modern");
  await clickAct("colour-ink");

  // 3. Insert tab: real table insertion with editable cells.
  await clickTab("insert");
  await clickAct("table");
  await page.waitForSelector(".jodit-wysiwyg table");
  assert.equal(await editor.locator("table").count(), 1, "one table inserted");
  assert.equal(await editor.locator("thead th").count(), 3, "header row with 3 cells");
  assert.equal(await editor.locator("tbody tr").count(), 2, "two body rows");
  await waitCtx("ed-ctx-table", true);
  assert.equal(await ctx("ed-ctx-figure").isHidden(), true);

  // Edit header + body cells with real keyboard input.
  const typeInCell = async (selector, text) => {
    const cell = editor.locator(selector).first();
    await cell.click();
    await page.waitForTimeout(60);
    await page.keyboard.type(text);
    await page.waitForTimeout(60);
  };
  await typeInCell("thead th", "Name");
  await typeInCell("tbody tr td", "Alice");
  assert.equal((await editor.locator("thead th").first().innerText()).trim(), "Name");
  assert.equal((await editor.locator("tbody tr td").first().innerText()).trim(), "Alice");
  await waitCtx("ed-ctx-table", true);

  // 4. Contextual table toolbar: add row/column, header toggle, caption, align.
  // Add a row after the last body row so the typed Alice row stays intact.
  await editor.locator("tbody tr:last-child td").first().click();
  await page.waitForTimeout(60);
  await clickAct("ctx-table-row-add");
  assert.equal(await editor.locator("tbody tr").count(), 3, "row added");
  await clickAct("ctx-table-col-add");
  assert.equal(await editor.locator("thead th").count(), 4, "column added");
  assert.equal(await editor.locator("tbody tr").first().locator("td").count(), 4);
  // Header row toggle off/on.
  await clickAct("ctx-table-header");
  assert.equal(await editor.locator("thead").count(), 0, "header removed");
  assert.equal(await editor.locator("tbody tr").count(), 4, "header became first body row");
  await clickAct("ctx-table-header");
  assert.equal(await editor.locator("thead").count(), 1, "header restored");
  await clickAct("ctx-table-header");
  await clickAct("ctx-table-header");
  // Caption dialog: raw HTML-like text is rejected client-side with an honest
  // error (QA F1) and nothing is applied or lost.
  await clickAct("ctx-table-caption");
  await page.waitForSelector("#ed-dlg-caption[open]");
  await page.fill("#ed-caption-text", "<script>alert(1)</script>");
  await page.locator('[data-act="caption-save"]').click();
  await page.waitForTimeout(100);
  assert.ok(await page.locator("#ed-dlg-caption").evaluate((el) => el.open), "dialog stays open on invalid caption");
  assert.ok((await page.locator("#ed-dlg-caption-error").innerText()).includes("raw HTML"), "honest raw HTML caption error");
  assert.equal(await editor.locator("table caption").count(), 0, "invalid caption not applied");
  await page.fill("#ed-caption-text", "Parish register, 1841");
  await page.locator('[data-act="caption-save"]').click();
  await page.waitForTimeout(100);
  assert.equal(await editor.locator("table caption").innerText(), "Parish register, 1841");
  // Table alignment.
  await clickAct("ctx-table-align-center");
  assert.equal(await editor.locator(".ed-table-block").first().getAttribute("data-ed-align"), "center");
  await clickAct("ctx-table-align-full");
  assert.equal(await editor.locator(".ed-table-block").first().getAttribute("data-ed-align"), "full");
  assert.equal(await page.locator('[data-act="ctx-table-align-full"]').getAttribute("aria-pressed"), "true");
  // Delete/add an empty middle column (keeps the Name/Alice column intact).
  await editor.locator("thead th:nth-child(3)").click();
  await page.waitForTimeout(60);
  await clickAct("ctx-table-col-delete");
  assert.equal(await editor.locator("thead th").count(), 3, "column deleted");
  await clickAct("ctx-table-col-add");
  assert.equal(await editor.locator("thead th").count(), 4, "column re-added");
  // Delete/add the last empty body row (keeps the Alice row intact).
  await editor.locator("tbody tr:last-child td").first().click();
  await page.waitForTimeout(60);
  await clickAct("ctx-table-row-delete");
  assert.equal(await editor.locator("tbody tr").count(), 2, "row deleted");
  await editor.locator("tbody tr td").first().click();
  await page.waitForTimeout(60);
  await clickAct("ctx-table-row-add");
  assert.equal(await editor.locator("tbody tr").count(), 3, "row re-added");

  // 5. Picture contextual toolbar: alignment, wrap, size, caption.
  await editor.locator("figure").first().click();
  await page.waitForTimeout(80);
  await waitCtx("ed-ctx-figure", true);
  assert.equal(await ctx("ed-ctx-table").isHidden(), true, "table toolbar hides when picture selected");
  await clickAct("ctx-figure-small");
  assert.equal(await editor.locator("figure").first().getAttribute("data-ed-size"), "small");
  await clickAct("ctx-figure-wrap");
  assert.equal(await editor.locator("figure").first().getAttribute("data-ed-wrap"), "off");
  assert.equal(await page.locator('[data-act="ctx-figure-wrap"]').getAttribute("aria-pressed"), "false");
  await clickAct("ctx-figure-left");
  assert.equal(await editor.locator("figure").first().getAttribute("data-ed-align"), "left");
  await clickAct("ctx-figure-caption");
  await page.waitForSelector("#ed-dlg-caption[open]");
  await page.fill("#ed-caption-text", "New picture caption");
  await page.locator('[data-act="caption-save"]').click();
  await page.waitForTimeout(100);
  assert.equal((await editor.locator("figure figcaption").first().innerText()).trim(), "New picture caption");

  // Ribbon Layout controls drive the same selected figure.
  await clickTab("layout");
  await clickAct("wrap-text");
  assert.equal(await editor.locator("figure").first().getAttribute("data-ed-wrap"), null, "wrap back on");
  await clickAct("wrap-text");
  assert.equal(await editor.locator("figure").first().getAttribute("data-ed-wrap"), "off");
  await clickAct("figure-full");
  assert.equal(await editor.locator("figure").first().getAttribute("data-ed-align"), "full");
  await clickAct("figure-left");
  assert.equal(await editor.locator("figure").first().getAttribute("data-ed-align"), "left");
  // Out-of-scope paper controls remain honestly disabled.
  for (const act of ["margins", "columns", "page-size"]) {
    assert.equal(await page.locator(`[data-act="${act}"]`).isDisabled(), true, `${act} disabled`);
  }

  // 5b. QA F1: raw HTML typed into a table cell is blocked client-side with
  // an honest error; nothing invalid is sent and the author text is kept.
  await editor.locator("thead th").first().click();
  await page.keyboard.type(" <b>");
  await page.waitForTimeout(80);
  assert.ok((await editor.locator("thead th").first().innerText()).includes("<b>"), "raw tag typed in cell");
  await clickTab("file");
  const savesBeforeRawHtml = saved.length;
  await clickAct("save-now");
  await page.waitForTimeout(400);
  assert.equal(saved.length, savesBeforeRawHtml, "raw HTML payload must not be sent");
  assert.equal(await page.locator("#ed-saved").getAttribute("data-state"), "error", "honest Not saved state");
  assert.ok((await page.locator("#ed-toast").innerText()).includes("raw HTML"), "honest raw HTML notice");
  assert.ok((await editor.locator("thead th").first().innerText()).includes("<b>"), "author text preserved (no silent loss)");
  // Remove the tag again: the author text is intact and saving succeeds.
  await editor.locator("thead th").first().click();
  await page.keyboard.press("End");
  for (let i = 0; i < 4; i += 1) await page.keyboard.press("Backspace");
  assert.equal((await editor.locator("thead th").first().innerText()).trim(), "Name");

  // 6. Save now → canonical payload with Phase 5 fields.
  await clickTab("file");
  await clickAct("save-now");
  await page.waitForFunction(() => document.querySelector("#ed-saved")?.getAttribute("data-state") === "saved");
  assert.ok(saved.length >= 1, "working copy PUT sent");
  const payload = saved[saved.length - 1];
  assert.equal(payload.document.theme, "modern", "document.theme persisted");
  assert.equal(payload.document.accent, "ink", "document.accent persisted");
  const tableBlock = payload.document.blocks.find((b) => b.type === "table");
  assert.ok(tableBlock, "table block serialized");
  assert.equal(tableBlock.headerRow, undefined, "default header row omitted");
  assert.equal(tableBlock.align, "full", "table alignment persisted");
  assert.equal(tableBlock.caption, "Parish register, 1841", "table caption persisted");
  assert.equal(tableBlock.rows.length, 4, "header + 3 body rows");
  assert.ok(tableBlock.rows.every((row) => row.length === 4), "rectangular 4 columns");
  assert.equal(tableBlock.rows[0][0], "Name");
  assert.equal(tableBlock.rows[1][0], "Alice");
  const figureBlock = payload.document.blocks.find((b) => b.type === "figure");
  assert.equal(figureBlock.alignment, "left");
  assert.equal(figureBlock.wrap, false);
  assert.equal(figureBlock.size, "small");
  assert.equal(figureBlock.caption, "New picture caption");

  // 7. Reload the canonical payload through renderEditorMain (round-trip).
  const model2 = { ...model, document: payload.document, version: payload.version };
  currentHtml = pageHtml(model2);
  await page.goto("https://editor.test/reload", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".jodit-wysiwyg", { timeout: 10000 });
  assert.equal(await root.getAttribute("data-ed-theme"), "modern");
  assert.equal(await root.getAttribute("data-ed-accent"), "ink");
  assert.equal(await page.locator('.jodit-wysiwyg .ed-table-block').first().getAttribute("data-ed-align"), "full");
  assert.equal(await page.locator(".jodit-wysiwyg table caption").innerText(), "Parish register, 1841");
  assert.equal(await page.locator(".jodit-wysiwyg thead th").count(), 4);
  assert.equal(await page.locator(".jodit-wysiwyg tbody tr").count(), 3);
  assert.equal((await page.locator(".jodit-wysiwyg tbody tr td").first().innerText()).trim(), "Alice");
  const reloadedFigure = page.locator(".jodit-wysiwyg figure").first();
  assert.equal(await reloadedFigure.getAttribute("data-ed-align"), "left");
  assert.equal(await reloadedFigure.getAttribute("data-ed-wrap"), "off");
  assert.equal(await reloadedFigure.getAttribute("data-ed-size"), "small");
  assert.equal((await reloadedFigure.locator("figcaption").innerText()).trim(), "New picture caption");
  assert.equal(await ctx("ed-ctx-table").isHidden(), true);
  assert.equal(await ctx("ed-ctx-figure").isHidden(), true);
  // Escaped caption text is never live HTML.
  assert.equal(await editor.locator("caption script").count(), 0, "caption not live HTML");

  // 7b. Save again straight after reload: the canonical blocks round-trip idempotently.
  const beforeSecondSave = saved.length;
  await clickTab("file");
  await clickAct("save-now");
  await page.waitForFunction(() => document.querySelector("#ed-saved")?.getAttribute("data-state") === "saved");
  await page.waitForTimeout(300);
  assert.ok(saved.length > beforeSecondSave, "second save after reload");
  const payload2 = saved[saved.length - 1];
  assert.equal(payload2.document.theme, "modern", "theme survives reload + save");
  assert.equal(payload2.document.accent, "ink", "accent survives reload + save");
  assert.deepEqual(payload2.document.blocks.find((b) => b.type === "table"), tableBlock, "table block round-trips");
  assert.deepEqual(payload2.document.blocks.find((b) => b.type === "figure"), figureBlock, "figure block round-trips");

  // 8. Editorial Layout Contract v1 widths: Editor vs Reader at 1440/820/390.
  const pageBox = page.locator("#ed-page");
  const editorWidth = async () => Math.round((await pageBox.boundingBox()).width);
  const measure = {};
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(80);
  measure.editor1440 = await editorWidth();
  await clickTab("view");
  await clickAct("preview-tablet");
  measure.editorPreviewTablet = await editorWidth();
  await clickAct("preview-mobile");
  measure.editorPreviewMobile = await editorWidth();
  await clickAct("preview-mobile"); // toggle off
  await page.setViewportSize({ width: 820, height: 900 });
  await page.waitForTimeout(80);
  measure.editor820 = await editorWidth();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(80);
  measure.editor390 = await editorWidth();
  assert.ok(Math.abs(measure.editor1440 - 800) <= 2, `editor 1440 width ${measure.editor1440}`);
  assert.ok(Math.abs(measure.editorPreviewTablet - 752) <= 2, `editor tablet preview ${measure.editorPreviewTablet}`);
  assert.ok(Math.abs(measure.editorPreviewMobile - 358) <= 2, `editor mobile preview ${measure.editorPreviewMobile}`);
  assert.ok(Math.abs(measure.editor820 - 752) <= 2, `editor 820 width ${measure.editor820}`);
  assert.ok(Math.abs(measure.editor390 - 358) <= 2, `editor 390 width ${measure.editor390}`);
  // No horizontal page overflow in editor at all breakpoints (with table + figure).
  for (const width of [390, 834, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(80);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 1, `editor overflow at ${width}: ${overflow}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(80);

  // Platform Article Reader with the same document markers.
  const bodyMarkdown = [
    "{{efr:doc|t=modern;a=ink}}",
    "",
    "The survey lists the east wing of the manor.",
    "",
    "Literal {{\uE000efr:table|a=left|X~Y}} marker line",
    "",
    "{{efr:table|a=full;cap=Parish%20register%2C%201841|Name~~~#Alice~~~}}",
    "",
    "{{efr:fig|a=left;s=small;w=off}}",
    `![East wing](/media/${MEDIA_ID})`,
    "*East wing — New picture caption. Photo: Michael J, CC_BY_4_0, via Wikimedia Commons (https://commons.wikimedia.org/wiki/File:east.jpg)*",
  ].join("\n");
  const readerHtml = renderBlogArticlePage(
    {
      article: {
        articleId: "a1",
        slug: "layout-check",
        title: "Phase 5 editorial layout checks",
        excerpt: "A summary long enough to satisfy the forty character minimum check.",
        bodyMarkdown,
        authorDisplayName: "Member One",
        revisionId: "r1",
        publishedAt: "2026-12-20T10:00:00.000Z",
        updatedAt: "2026-12-21T10:00:00.000Z",
        version: 1,
      },
      citations: [],
      categories: [],
      tags: [],
    },
    { mode: "v50" },
  );
  const readerContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
  const reader = await readerContext.newPage();
  await reader.route("https://reader.test/**", (route) => {
    const req = route.request();
    if (req.url().includes("/media/")) return route.fulfill({ status: 200, contentType: "image/png", body: PNG_1X1 });
    return route.fulfill({ status: 200, contentType: "text/html", body: readerHtml });
  });
  await reader.goto("https://reader.test/community/layout-check", { waitUntil: "domcontentloaded" });
  await reader.waitForSelector(".blog-article");
  assert.notEqual(await reader.locator(".efr-doc").count(), 0, "reader applies theme wrapper");
  assert.equal(await reader.locator(".efr-doc").getAttribute("data-efr-theme"), "modern");
  assert.equal(await reader.locator(".efr-doc").getAttribute("data-efr-accent"), "ink");
  assert.equal(await reader.locator(".efr-table-scroll").count(), 1, "reader renders table block");
  assert.equal(await reader.locator("caption script").count(), 0, "reader escapes caption");
  // QA F2: a literal sentinel-escaped marker line renders as visible text, not a second table.
  assert.ok(
    (await reader.locator(".blog-body").innerText()).includes("{{efr:table|a=left|X~Y}}"),
    "literal marker text is visible in the reader",
  );
  assert.equal(await reader.locator(".blog-body table").count(), 1, "literal marker did not become a table");
  // QA F3: reader default accent CSS matches the editor burgundy token.
  assert.ok(readerHtml.includes(".blog-body { --colors-accent: #7a1f2b; }"), "reader default accent aligned");
  assert.ok(
    readerHtml.includes(".efr-doc { --efr-doc-accent: #7a1f2b; --colors-accent: var(--efr-doc-accent); }"),
    "themed reader accent tokens aligned",
  );
  assert.notEqual(await reader.locator("figure.fig[data-efr-wrap='off'][data-efr-size='small']").count(), 0, "reader renders figure layout");
  const readerWidth = async () => Math.round((await reader.locator(".blog-article").boundingBox()).width);
  measure.reader1440 = await readerWidth();
  await reader.setViewportSize({ width: 820, height: 900 });
  await reader.waitForTimeout(60);
  measure.reader820 = await readerWidth();
  await reader.setViewportSize({ width: 390, height: 844 });
  await reader.waitForTimeout(60);
  measure.reader390 = await readerWidth();
  assert.ok(Math.abs(measure.reader1440 - 800) <= 2, `reader 1440 width ${measure.reader1440}`);
  assert.ok(Math.abs(measure.reader820 - 752) <= 2, `reader 820 width ${measure.reader820}`);
  assert.ok(Math.abs(measure.reader390 - 358) <= 2, `reader 390 width ${measure.reader390}`);
  // Same viewport ⇒ same reading geometry across Editor and Reader.
  assert.ok(Math.abs(measure.reader1440 - measure.editor1440) <= 2, "1440 editor/reader parity");
  assert.ok(Math.abs(measure.reader820 - measure.editor820) <= 2, "820 editor/reader parity");
  assert.ok(Math.abs(measure.reader390 - measure.editor390) <= 2, "390 editor/reader parity");
  // Reader: no horizontal page overflow and table scrolls inside its region on mobile.
  for (const width of [390, 820, 1440]) {
    await reader.setViewportSize({ width, height: 900 });
    await reader.waitForTimeout(60);
    const overflow = await reader.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 1, `reader overflow at ${width}: ${overflow}`);
  }
  const tableScroll = await reader.locator(".efr-table-scroll").evaluate((el) => getComputedStyle(el).overflowX);
  assert.equal(tableScroll, "auto", "table uses designed horizontal scroll region");
  await readerContext.close();

  // 9. Editor a11y: axe serious/critical = 0 with the Phase 5 layout controls.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(80);
  await page.addScriptTag({ content: axeSource });
  const axe = await page.evaluate(async () => {
    const res = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return res.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, targets: v.nodes.map((n) => n.target) }));
  });
  assert.deepEqual(axe, [], `axe serious/critical: ${JSON.stringify(axe)}`);

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join("; ")}`);
  assert.deepEqual(consoleErrors, [], `console errors: ${consoleErrors.join("; ")}`);

  console.log(
    JSON.stringify(
      {
        ok: true,
        savedPayloads: saved.length,
        table: { rows: tableBlock.rows.length, columns: tableBlock.rows[0].length, align: tableBlock.align },
        figure: { align: figureBlock.alignment, wrap: figureBlock.wrap, size: figureBlock.size },
        theme: `${payload.document.theme}/${payload.document.accent}`,
        widths: measure,
        axe: "0 serious/critical",
        overflow: "editor + reader 0 at 390/820/1440 (834 editor)",
      },
      null,
      2,
    ),
  );
} catch (err) {
  console.error("PHASE 5 E2E FAILURE:", err && err.message ? err.message : err);
  if (pageErrors.length) console.error("page errors:", pageErrors.join("; "));
  if (consoleErrors.length) console.error("console errors:", consoleErrors.join("; "));
  process.exitCode = 1;
} finally {
  await browser.close();
}

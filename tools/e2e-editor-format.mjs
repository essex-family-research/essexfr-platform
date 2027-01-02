#!/usr/bin/env node
/**
 * Phase 4 Core Editor — focused browser check with the real vendored Jodit.
 *
 * Drives the real ribbon with real mouse/keyboard/select interactions:
 * clipboard, marks, font family/size, text colour/highlight, alignment,
 * indent/outdent, line spacing, block styles, lists, find/replace, undo/redo,
 * selection state sync, disabled unsupported controls, canonical autosave
 * payload (closed tokens), reload from canonical document, icon registry
 * rendering, no horizontal overflow and axe serious/critical = 0.
 *
 * Run: node tools/e2e-editor-format.mjs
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
export { EDITOR_ICON_REGISTRY, editorIconRegistryErrors } from "./src/editor/icons.ts";
export { SOON_RIBBON_ACTS } from "./src/editor/ribbon-inventory.ts";`,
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
  editorIconRegistryErrors,
  SOON_RIBBON_ACTS,
} = built;
assert.deepEqual(editorIconRegistryErrors(), [], "editor icon registry must be valid");

const model = {
  articleId: "0b8f2a4e-1c3d-4f6a-9b21-7f0a2c5d9e11",
  version: 7,
  savedAt: "2026-12-28T11:40:00.000Z",
  title: "Phase 4 editor checks",
  summary: "A summary long enough to satisfy the forty character minimum check.",
  seoDescription: "An SEO description long enough to satisfy the fifty character minimum check.",
  document: {
    schemaVersion: 1,
    blocks: [
      {
        type: "paragraph",
        runs: [
          { text: "alpha beta gamma " },
          { text: "existing", marks: ["bold", "underline"], fontFamily: "georgia", fontSize: "20", color: "burgundy", highlight: "yellow" },
          { text: " " },
        ],
      },
      { type: "paragraph", runs: [{ text: "Align me here" }] },
      { type: "paragraph", runs: [{ text: "Heading me here" }] },
      { type: "paragraph", runs: [{ text: "List me here" }] },
      { type: "paragraph", runs: [{ text: "replaceme and replaceme again" }] },
      { type: "paragraph", runs: [{ text: "clipword cutword target" }] },
      {
        type: "heading2",
        align: "center",
        runs: [{ text: "Centred heading" }],
      },
      {
        type: "paragraph",
        align: "right",
        indent: 1,
        lineHeight: "1.5",
        runs: [{ text: "Block formatted paragraph" }],
      },
      { type: "paragraph", lineHeight: "1.5", runs: [{ text: "Spacing one" }] },
      { type: "paragraph", lineHeight: "2", runs: [{ text: "Spacing two" }] },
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
  hiddenRecipientIds: [],
  audienceAccounts: [
    { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", displayName: "Alice Follower", initials: "AF" },
    { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", displayName: "Bob Follower", initials: "BF" },
  ],
  facetOptions: [],
  discoverCardHtml: "",
  viewerRole: "MEMBER",
};

const saved = [];
const audiencePosts = [];
const consoleErrors = [];
const pageErrors = [];
const axeSource = readFileSync("node_modules/axe-core/axe.min.js", "utf8");

function pageHtml(m = model) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Editor format</title><base href="https://editor.test/"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>${EDITOR_CSS}</style></head><body><main id="main">${renderEditorMain(m)}</main>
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
    const type = name.endsWith(".js") ? "application/javascript" : name.endsWith(".css") ? "text/css" : "application/octet-stream";
    return route.fulfill({ status: 200, contentType: type, body: readFileSync(file) });
  });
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
      saved.push(body);
      const version = model.version + saved.length;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ version, savedAt: "2026-12-31T12:00:00.000Z", checklist: model.checklist }),
      });
    }
    if (req.method() === "GET" && req.url().endsWith("/followers")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ accounts: model.audienceAccounts }),
      });
    }
    if (req.method() === "POST" && req.url().endsWith("/audience")) {
      const body = JSON.parse(req.postData() || "{}");
      audiencePosts.push(body);
      const mode = body.mode;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          articleId: model.articleId,
          mode,
          requestedVisibility: mode === "ONLY" ? "SHARED" : mode === "PRIVATE" ? "PRIVATE" : "PUBLIC",
          visibility: "PRIVATE",
          status: "DRAFT",
          version: model.version + 1,
          allowedIds: mode === "ONLY" ? body.recipientIds : [],
          excludedIds: mode === "HIDE_FROM" ? body.recipientIds : [],
          revoked: false,
        }),
      });
    }
    return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });
}

const browser = await chromium.launch();
let failed = 0;
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  await wireRoutes(page);
  await page.goto("https://editor.test/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-ed-root]");
  await page.waitForSelector(".jodit-wysiwyg", { timeout: 10000 });
  assert.equal(await page.evaluate(() => Boolean(window.Jodit)), true, "Jodit must load");

  // Every control exposes a non-empty hover tooltip (title attribute), both
  // the server-rendered controls and those rebuilt by the client script.
  const missingTooltips = await page.evaluate(() =>
    [...document.querySelectorAll("[data-ed-root] button, [data-ed-root] select, [data-ed-root] a[data-act]")]
      .filter((el) => !(el.getAttribute("title") || "").trim())
      .map((el) => (el.getAttribute("data-act") || el.textContent || "").trim().slice(0, 40)),
  );
  assert.deepEqual(missingTooltips, [], "every editor control has a hover tooltip");
  assert.equal(
    await page.locator('[data-act="find"]:visible').first().getAttribute("title"),
    "Find and replace text in the article",
    "Find control tooltip explains its function",
  );

  const editor = page.locator(".jodit-wysiwyg");
  const selectText = async (needle, occurrence = 0) => {
    await page.evaluate(({ needle, occurrence }) => {
      const root = document.querySelector(".jodit-wysiwyg");
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let n, seen = 0;
      root.focus();
      while ((n = walker.nextNode())) {
        const i = n.nodeValue.indexOf(needle);
        if (i >= 0) {
          if (seen++ < occurrence) continue;
          const r = document.createRange();
          r.setStart(n, i);
          r.setEnd(n, i + needle.length);
          const s = window.getSelection();
          s.removeAllRanges();
          s.addRange(r);
          return;
        }
      }
      throw new Error("text not found: " + needle);
    }, { needle, occurrence });
    await page.waitForTimeout(60);
  };
  const caretIn = async (needle) => {
    await page.evaluate((needle) => {
      const root = document.querySelector(".jodit-wysiwyg");
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let n;
      root.focus();
      while ((n = walker.nextNode())) {
        const i = n.nodeValue.indexOf(needle);
        if (i >= 0) {
          const r = document.createRange();
          r.setStart(n, i + 1);
          r.collapse(true);
          const s = window.getSelection();
          s.removeAllRanges();
          s.addRange(r);
          return;
        }
      }
      throw new Error("text not found: " + needle);
    }, needle);
    await page.waitForTimeout(60);
  };
  const clickAct = async (act) => {
    const btn = page.locator(`[data-act="${act}"]:visible`).first();
    await btn.click();
    await page.waitForTimeout(80);
  };
  const html = () => editor.evaluate((el) => el.innerHTML);
  const text = () => editor.evaluate((el) => el.textContent.replace(/\uFEFF/g, ""));

  // 1. Icon registry: every SVG has registered geometry (no empty icons).
  const icons = await page.evaluate(() =>
    [...document.querySelectorAll(".ed-root svg")].map((svg) => ({
      shapes: svg.children.length,
      shapeTags: [...svg.children].map((c) => c.tagName.toLowerCase()),
    })),
  );
  assert.ok(icons.length > 30, `expected editor icons, got ${icons.length}`);
  for (const icon of icons) {
    assert.ok(icon.shapes > 0, "svg must have registered geometry");
    for (const tag of icon.shapeTags) {
      assert.ok(["path", "circle", "rect", "line", "polyline", "polygon", "ellipse", "title"].includes(tag), `bad icon element ${tag}`);
    }
  }

  // 1b. Clean writing surface: no title/subtitle/byline block; title and
  // summary edit the Discover card from Discover & sharing.
  assert.equal(await page.locator("#ed-h1").count(), 0, "canvas title removed");
  assert.equal(await page.locator("#ed-dek").count(), 0, "canvas subtitle removed");
  assert.equal(await page.locator(".byline").count(), 0, "canvas byline removed");
  await page.fill("#ed-discover-title", "Updated card title");
  await page.fill("#ed-summary", "Updated card summary text long enough for the card preview.");
  await page.waitForTimeout(80);
  assert.equal(await page.inputValue("#ed-title"), "Updated card title", "title bar stays in sync");
  const cardAfterEdit = await page.locator("#ed-discover-card").textContent();
  assert.ok(cardAfterEdit.includes("Updated card title"), "card title preview updates");
  assert.ok(cardAfterEdit.includes("Updated card summary"), "card summary preview updates");

  // 1c. Visibility dropdown: four options; last two open the follower-account
  // popover and Save persists the selected account ids.
  const visOptions = await page.locator("#ed-visibility-select option").allTextContents();
  assert.deepEqual(visOptions, ["Public", "Private", "Don't show to...", "Only show to..."]);
  await page.selectOption("#ed-visibility-select", "HIDE_FROM");
  assert.equal(await page.locator("#ed-vis-popover").isVisible(), true, "popover opens for Don't show to...");
  await page.check('#ed-vis-account-list input[value="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"]');
  await clickAct("audience-save");
  await page.waitForFunction(() => document.querySelector("[data-ed-root]")?.getAttribute("data-audience-mode") === "HIDE_FROM");
  assert.deepEqual(audiencePosts[0], { mode: "HIDE_FROM", recipientIds: ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"] });
  await page.selectOption("#ed-visibility-select", "ONLY");
  await page.check('#ed-vis-account-list input[value="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"]');
  await clickAct("audience-save");
  await page.waitForFunction(() => document.querySelector("[data-ed-root]")?.getAttribute("data-audience-mode") === "ONLY");
  assert.deepEqual(audiencePosts[1], { mode: "ONLY", recipientIds: ["bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"] });
  assert.equal(await page.locator("#ed-vis-popover").isVisible(), false, "popover closes after save");

  // 2. SSR rendering of canonical formatting.
  let h = await html();
  assert.ok(h.includes("<strong>existing</strong>"), "bold mark rendered");
  assert.ok(/<u[^>]*>.*existing|existing.*<\/u>/.test(h) || h.includes("underline"), "underline rendered");
  assert.ok(h.includes("font-family:Georgia"), "font family rendered");
  assert.ok(h.includes("color:#7a1f2b"), "colour rendered");
  assert.ok(h.includes("background-color:#fff3a3"), "highlight rendered");
  assert.ok(/<h2[^>]*text-align:center/.test(h), "centred heading rendered");
  const blockStyle = await editor.evaluate((el) => {
    const p = [...el.querySelectorAll("p")].find((x) => x.textContent.replace(/\uFEFF/g, "").includes("Block formatted paragraph"));
    return p ? { align: p.style.textAlign, ml: p.style.marginLeft, lh: p.style.lineHeight } : null;
  });
  assert.deepEqual(blockStyle, { align: "right", ml: "24px", lh: "1.5" }, "block formatting rendered");

  // 3. Unsupported controls are visibly disabled with a reason and click nothing.
  const soon = await page.evaluate(() =>
    [...document.querySelectorAll('[data-soon="true"]')].map((el) => ({
      disabled: el.disabled === true,
      aria: el.getAttribute("aria-disabled"),
      title: el.getAttribute("title") || "",
      act: el.getAttribute("data-act"),
    })),
  );
  assert.equal(
    soon.length,
    SOON_RIBBON_ACTS.length,
    `rendered ${soon.length} unavailable controls, inventory declares ${SOON_RIBBON_ACTS.length}`,
  );
  assert.deepEqual(
    new Set(soon.map((s) => s.act)),
    new Set(SOON_RIBBON_ACTS),
    "rendered unavailable controls must match the ribbon inventory",
  );
  // Phase 9 AI is eliminated: no AI button, placeholder or disabled AI control.
  const removedAi = ["ai-assist", "dictate", "ai-review", "transcribe", "summarise", "fact-check"];
  const aiControls = await page.evaluate(
    (acts) =>
      [...document.querySelectorAll("[data-act]")]
        .map((el) => el.getAttribute("data-act"))
        .filter((act) => acts.includes(act)),
    removedAi,
  );
  assert.deepEqual(aiControls, [], "no Phase 9 AI control may render");
  const pageLayoutReasons = {
    margins: "Margins — The continuous Editorial Layout canvas",
    columns: "Columns — Articles use one reading column",
    "page-size": "Page size — There is no fixed A4 page sheet",
  };
  for (const s of soon) {
    assert.equal(s.disabled, true, `${s.act} must be disabled`);
    assert.equal(s.aria, "true", `${s.act} aria-disabled`);
    const expected = pageLayoutReasons[s.act];
    if (expected) assert.ok(s.title.startsWith(expected), `${s.act} reason title`);
    else assert.ok(s.title.includes("Not available yet"), `${s.act} reason title`);
  }
  const beforeDisabled = await html();
  await page.locator('[data-soon="true"][data-act="place"]').click({ force: true }).catch(() => {});
  assert.equal(await html(), beforeDisabled, "disabled control must not mutate content");
  assert.equal(await page.locator("#ed-toast").getAttribute("hidden"), "", "no placeholder toast");

  // 4. Selection state sync: caret inside existing styled bold text.
  await caretIn("existing");
  assert.equal(await page.locator('[data-act="bold"]:visible').first().getAttribute("aria-pressed"), "true", "bold state synced");
  assert.equal(await page.locator('[data-act="underline"]:visible').first().getAttribute("aria-pressed"), "true", "underline state synced");
  assert.equal(await page.inputValue("#ed-font-family"), "georgia", "font family select synced");
  assert.equal(await page.inputValue("#ed-font-size"), "20", "font size select synced");

  // 5. Marks on selection: bold, italic, underline, strike, sub, sup (selection preserved across clicks).
  const markChain = async (needle) =>
    editor.evaluate((el, needle) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        if (n.nodeValue.includes(needle)) {
          const chain = [];
          let p = n.parentNode;
          while (p && p !== el) { chain.push(p.tagName + (p.getAttribute("style") || "")); p = p.parentNode; }
          return chain.join("|");
        }
      }
      return "";
    }, needle);
  await selectText("alpha");
  await clickAct("bold");
  await clickAct("italic");
  await clickAct("underline");
  await clickAct("strike");
  await clickAct("subscript");
  h = await html();
  assert.ok(h.includes("alpha"), "alpha remains");
  const alphaChain = await markChain("alpha");
  assert.ok(/STRONG|B\b|font-weight/.test(alphaChain), `bold mark on alpha: ${alphaChain}`);
  assert.ok(/EM|I\b|font-style/.test(alphaChain), `italic mark on alpha: ${alphaChain}`);
  assert.ok(/U\b|underline/.test(alphaChain), `underline mark on alpha: ${alphaChain}`);
  assert.ok(/S\b|line-through/.test(alphaChain), `strike mark on alpha: ${alphaChain}`);
  assert.ok(/SUB\b|vertical-align/.test(alphaChain), `subscript mark on alpha: ${alphaChain}`);
  await selectText("beta");
  await clickAct("superscript");
  const betaChain = await markChain("beta");
  assert.ok(/SUP\b|vertical-align/.test(betaChain), `superscript mark on beta: ${betaChain}`);

  // 6. Font family/size selects + colour/highlight palettes on gamma.
  await selectText("gamma");
  await page.selectOption("#ed-font-family", "arial");
  await page.selectOption("#ed-font-size", "24");
  await clickAct("font-color");
  await page.locator('#ed-dlg-color [data-token="blue"]').click();
  await page.waitForTimeout(80);
  await clickAct("highlight");
  await page.locator('#ed-dlg-highlight [data-token="pink"]').click();
  await page.waitForTimeout(80);
  const gammaStyles = await editor.evaluate((el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (n.nodeValue.includes("gamma")) {
        const out = [];
        let p = n.parentNode;
        while (p && p !== el) { if (p.style) out.push(p.style.cssText); p = p.parentNode; }
        return out.join(" | ");
      }
    }
    return "";
  });
  assert.ok(/font-family:\s*Arial/i.test(gammaStyles), `font family applied: ${gammaStyles}`);
  assert.ok(/font-size:\s*24px/i.test(gammaStyles), `font size applied: ${gammaStyles}`);
  assert.ok(/color:\s*rgb\(29,\s*78,\s*137\)|color:\s*#1d4e89/i.test(gammaStyles), `colour applied: ${gammaStyles}`);
  assert.ok(/background-color:\s*rgb\(251,\s*217,\s*226\)|background-color:\s*#fbd9e2/i.test(gammaStyles), `highlight applied: ${gammaStyles}`);
  // Clicking a native select (opening then dismissing it) must not apply or dirty.
  const beforeSelectText = await text();
  const beforeSelectState = await page.locator("#ed-saved").getAttribute("data-state");
  await page.locator("#ed-font-family").click();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(80);
  assert.equal(await text(), beforeSelectText, "clicking a select must not mutate text");
  assert.ok(!(await html()).includes("inherit"), "select click must not apply inherit styles");
  assert.equal(await page.locator("#ed-saved").getAttribute("data-state"), beforeSelectState, "select click must not change save state");

  // 7. Paragraph formatting: align centre, indent, line spacing, outdent, align left.
  await caretIn("Align me");
  await clickAct("align-center");
  await clickAct("indent");
  await page.selectOption("#ed-line-spacing", "1.5");
  await page.waitForTimeout(80);
  let alignBlock = await editor.evaluate((el) => {
    const p = [...el.querySelectorAll("p")].find((x) => x.textContent.replace(/\uFEFF/g, "").includes("Align me"));
    return p ? { align: p.style.textAlign, ml: p.style.marginLeft, lh: p.style.lineHeight, pressed: document.querySelector('[data-act="align-center"]').getAttribute("aria-pressed") } : null;
  });
  assert.equal(alignBlock.align, "center");
  assert.equal(alignBlock.ml, "24px");
  assert.equal(alignBlock.lh, "1.5");
  assert.equal(alignBlock.pressed, "true");
  await caretIn("Align me");
  await clickAct("align-right");
  await clickAct("align-justify");
  await clickAct("align-left");
  await clickAct("outdent");
  await page.selectOption("#ed-line-spacing", "");
  await page.waitForTimeout(80);
  alignBlock = await editor.evaluate((el) => {
    const p = [...el.querySelectorAll("p")].find((x) => x.textContent.replace(/\uFEFF/g, "").includes("Align me"));
    return { align: p.style.textAlign || "", ml: p.style.marginLeft || "", lh: p.style.lineHeight || "" };
  });
  assert.deepEqual(alignBlock, { align: "", ml: "", lh: "" });

  // 8. Block styles, lists, quote toggle.
  await caretIn("Heading me");
  await clickAct("block-h1");
  assert.equal(await editor.evaluate((el) => [...el.querySelectorAll("h1")].some((x) => x.textContent.replace(/\uFEFF/g, "").includes("Heading me"))), true);
  await clickAct("block-h2");
  assert.equal(await editor.evaluate((el) => [...el.querySelectorAll("h2")].some((x) => x.textContent.replace(/\uFEFF/g, "").includes("Heading me"))), true);
  const h2Tile = await page.locator('[data-act="block-h2"]').first().evaluate((el) => ({ pressed: el.getAttribute("aria-pressed"), on: el.classList.contains("on") }));
  assert.deepEqual(h2Tile, { pressed: "true", on: true }, "style tile selected state synced");
  const normalTile = await page.locator('[data-act="block-normal"]').first().evaluate((el) => ({ pressed: el.getAttribute("aria-pressed"), on: el.classList.contains("on") }));
  assert.deepEqual(normalTile, { pressed: "false", on: false }, "previous style tile cleared");
  await clickAct("block-quote");
  assert.equal(await editor.evaluate((el) => [...el.querySelectorAll("blockquote")].some((x) => x.textContent.replace(/\uFEFF/g, "").includes("Heading me"))), true);
  await clickAct("block-normal");
  assert.equal(await editor.evaluate((el) => [...el.querySelectorAll("p")].some((x) => x.textContent.replace(/\uFEFF/g, "").includes("Heading me"))), true);

  await caretIn("List me");
  await page.selectOption("#ed-line-spacing", "1.5");
  await page.waitForTimeout(80);
  const listSpacingBefore = await editor.evaluate((el) => {
    const p = [...el.querySelectorAll("p")].find((x) => x.textContent.replace(/\uFEFF/g, "").includes("List me"));
    return p ? { inline: p.style.lineHeight, computed: getComputedStyle(p).lineHeight } : null;
  });
  assert.deepEqual(listSpacingBefore, { inline: "1.5", computed: "26.25px" });
  await clickAct("list-bullet");
  assert.equal(await editor.evaluate((el) => [...el.querySelectorAll("ul li")].some((x) => x.textContent.replace(/\uFEFF/g, "").includes("List me"))), true);
  const bulletSpacing = await editor.evaluate((el) => {
    const li = [...el.querySelectorAll("ul li")].find((x) => x.textContent.replace(/\uFEFF/g, "").includes("List me"));
    return li ? { list: li.parentElement.style.lineHeight, computed: getComputedStyle(li).lineHeight } : null;
  });
  assert.deepEqual(bulletSpacing, { list: "1.5", computed: "26.25px" }, "bullet toggle keeps existing line spacing");
  await clickAct("list-number");
  const numberSpacing = await editor.evaluate((el) => {
    const li = [...el.querySelectorAll("ol li")].find((x) => x.textContent.replace(/\uFEFF/g, "").includes("List me"));
    return li ? { list: li.parentElement.style.lineHeight, computed: getComputedStyle(li).lineHeight } : null;
  });
  assert.deepEqual(numberSpacing, { list: "1.5", computed: "26.25px" }, "bullet -> number keeps existing line spacing");
  await clickAct("list-bullet");
  await clickAct("list-bullet");
  const paragraphAfterList = await editor.evaluate((el) => {
    const p = [...el.querySelectorAll("p")].find((x) => x.textContent.replace(/\uFEFF/g, "").includes("List me"));
    return p ? { inline: p.style.lineHeight, computed: getComputedStyle(p).lineHeight } : null;
  });
  assert.deepEqual(paragraphAfterList, { inline: "1.5", computed: "26.25px" }, "removing a list keeps existing line spacing");
  await clickAct("list-number");
  assert.equal(await editor.evaluate((el) => [...el.querySelectorAll("ol li")].some((x) => x.textContent.replace(/\uFEFF/g, "").includes("List me"))), true);

  // 8b. Multi-line bullet toggle preserves each line's own line spacing.
  await editor.evaluate((el) => {
    const p1 = [...el.querySelectorAll("p")].find((x) => x.textContent.replace(/\uFEFF/g, "").includes("Spacing one"));
    const p2 = [...el.querySelectorAll("p")].find((x) => x.textContent.replace(/\uFEFF/g, "").includes("Spacing two"));
    const r = document.createRange();
    r.setStart(p1.firstChild, 0);
    r.setEnd(p2.firstChild, p2.firstChild.nodeValue.length);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
    el.focus();
  });
  await page.waitForTimeout(80);
  await clickAct("list-bullet");
  const mixedSpacing = await editor.evaluate((el) => {
    const lis = [...el.querySelectorAll("ul li")].filter((x) => /Spacing (one|two)/.test(x.textContent));
    return lis.map((li) => ({ text: li.textContent.replace(/\uFEFF/g, "").trim(), inline: li.style.lineHeight, computed: getComputedStyle(li).lineHeight }));
  });
  assert.deepEqual(
    mixedSpacing,
    [
      { text: "Spacing one", inline: "1.5", computed: "26.25px" },
      { text: "Spacing two", inline: "2", computed: "35px" },
    ],
    "multi-line bullet keeps each line's line spacing",
  );

  // 9. Undo/redo.
  const beforeUndo = await html();
  await caretIn("List me");
  await clickAct("bold");
  const afterBold = await html();
  assert.notEqual(afterBold, beforeUndo, "bold changed DOM");
  await page.locator('[data-act="undo"]').first().click();
  await page.waitForTimeout(120);
  const afterUndo = await html();
  assert.notEqual(afterUndo, afterBold, "undo changed DOM");
  await page.locator('[data-act="redo"]').first().click();
  await page.waitForTimeout(120);
  const afterRedo = await html();
  assert.notEqual(afterRedo, afterUndo, "redo changed DOM");

  // 10. Find/Replace.
  await clickAct("find");
  await page.fill("#ed-find-q", "replaceme");
  await page.fill("#ed-find-r", "replaced");
  await page.locator('[data-act="find-replace-all"]').click();
  await page.waitForTimeout(100);
  let bodyText = await text();
  assert.ok(bodyText.includes("replaced and replaced again"), "replace all applied");
  assert.ok(!bodyText.includes("replaceme"), "old text replaced");
  await page.fill("#ed-find-q", "replaced");
  await page.waitForTimeout(80);
  assert.equal(await page.locator("#ed-find-status").textContent(), "2 found", "find status counts matches");
  assert.equal(await page.locator('[data-act="find-clear"]').isVisible(), true, "clear-search button is visible");
  assert.equal(await page.evaluate(() => CSS.highlights.has("ed-find-match")), true, "all matches highlighted");
  await page.locator('[data-act="find-next"]').click();
  await page.waitForTimeout(80);
  assert.equal(await page.evaluate(() => window.getSelection().toString()), "replaced", "find selects match");
  assert.equal(await page.evaluate(() => window.getSelection().getRangeAt(0).startOffset), 0, "first match selected");
  assert.equal(await page.evaluate(() => CSS.highlights.get("ed-find-current").size), 1, "current match highlighted");
  await page.locator('[data-act="find-next"]').click();
  await page.waitForTimeout(80);
  assert.ok(await page.evaluate(() => window.getSelection().getRangeAt(0).startOffset > 0), "Find next advances to the next match");
  await page.fill("#ed-find-q", "no-such-term");
  await page.waitForTimeout(80);
  assert.equal(await page.locator("#ed-find-status").textContent(), "Not found", "missing term reports Not found");
  await page.locator('[data-act="find-clear"]').click();
  await page.waitForTimeout(80);
  assert.equal(await page.inputValue("#ed-find-q"), "", "clear search empties the query");
  assert.equal(await page.locator("#ed-find-status").textContent(), "", "clear search resets the status");
  assert.equal(await page.evaluate(() => CSS.highlights.has("ed-find-match")), false, "clear search removes highlights");
  await page.fill("#ed-find-q", "replaced");
  await page.locator('[data-act="find-next"]').click();
  await page.waitForTimeout(80);
  await page.fill("#ed-find-r", "fixed");
  await page.locator('[data-act="find-replace"]').click();
  await page.waitForTimeout(100);
  bodyText = await text();
  assert.ok(bodyText.includes("fixed and replaced again"), "single replace applied");
  await page.locator('[data-act="dlg-close"]:visible').last().click();
  await page.waitForTimeout(80);

  // 11. Clipboard: copy, paste, cut.
  await selectText("clipword");
  await clickAct("copy");
  await page.waitForTimeout(120);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  assert.equal(clip, "clipword", "copy wrote clipboard");
  await selectText("target");
  await clickAct("paste");
  await page.waitForTimeout(150);
  bodyText = await text();
  assert.ok(bodyText.includes("clipword"), "paste inserted text");
  await selectText("cutword");
  await clickAct("cut");
  await page.waitForTimeout(150);
  const clip2 = await page.evaluate(() => navigator.clipboard.readText());
  assert.equal(clip2, "cutword", "cut wrote clipboard");
  bodyText = await text();
  assert.ok(!bodyText.includes("cutword"), "cut removed text");

  // 12. Autosave canonical payload: manual save now and inspect captured document.
  await page.locator('[data-tab="file"]').click();
  await page.waitForTimeout(60);
  await page.locator('[data-act="save-now"]:visible').first().click();
  await page.waitForTimeout(500);
  assert.ok(saved.length >= 1, "autosave payload captured");
  const payload = saved[saved.length - 1];
  assert.equal(payload.document.schemaVersion, 1);
  const allRuns = payload.document.blocks.flatMap((b) => (b.runs ? b.runs : b.items ? b.items.flat() : []));
  const alphaRun = allRuns.find((r) => r.text.includes("alpha"));
  for (const mark of ["bold", "italic", "underline", "strike", "subscript"]) {
    assert.ok(alphaRun.marks.includes(mark), `canonical marks include ${mark}: ${JSON.stringify(alphaRun)}`);
  }
  const betaRun = allRuns.find((r) => r.text === "beta");
  assert.ok(betaRun.marks.includes("superscript"), `superscript canonical: ${JSON.stringify(betaRun)}`);
  const gammaRun = allRuns.find((r) => r.text === "gamma");
  assert.deepEqual(
    { ff: gammaRun.fontFamily, fs: gammaRun.fontSize, c: gammaRun.color, hl: gammaRun.highlight },
    { ff: "arial", fs: "24", c: "blue", hl: "pink" },
    `gamma canonical tokens: ${JSON.stringify(gammaRun)}`,
  );
  const listBlock = payload.document.blocks.find((b) => b.items);
  assert.ok(listBlock, "list block serialized");
  assert.deepEqual({ type: listBlock.type, lineHeight: listBlock.lineHeight }, { type: "numberList", lineHeight: "1.5" }, "list keeps persisted line spacing");
  const mixedList = payload.document.blocks.find((b) => b.items && b.items.some((item) => item.some((run) => run.text.includes("Spacing one"))));
  assert.ok(mixedList, "mixed-spacing list serialized");
  assert.deepEqual(mixedList.itemFormats, [{ lineHeight: "1.5" }, { lineHeight: "2" }], "per-item line spacing serialized in schema");
  const blockPara = payload.document.blocks.find((b) => "runs" in b && b.runs.some((r) => r.text.includes("Align me")));
  assert.ok(blockPara, "aligned paragraph present");
  const bodyBlock = payload.document.blocks.find((b) => "runs" in b && b.runs.some((r) => r.text.includes("Block formatted paragraph")));
  assert.deepEqual({ align: bodyBlock.align, indent: bodyBlock.indent, lineHeight: bodyBlock.lineHeight }, { align: "right", indent: 1, lineHeight: "1.5" });
  assert.ok(allRuns.some((r) => r.text.includes("fixed")), "replacement persisted");
  assert.ok(!allRuns.some((r) => r.text.includes("cutword")), "cut persisted");

  // 13. Reload from the canonical payload (canonical -> DOM path).
  const model2 = { ...model, document: payload.document, version: payload.version ?? 8 };
  currentHtml = pageHtml(model2);
  await page.goto("https://editor.test/reload", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".jodit-wysiwyg", { timeout: 10000 });
  const reloaded = await page.locator(".jodit-wysiwyg").evaluate((el) => el.innerHTML);
  assert.ok(reloaded.includes("fixed"), "reloaded text");
  assert.ok(reloaded.includes("font-family:") || reloaded.includes("Georgia"), "reloaded styles");
  const reloadedBlock = await page.locator(".jodit-wysiwyg").evaluate((el) => {
    const p = [...el.querySelectorAll("p")].find((x) => x.textContent.replace(/\uFEFF/g, "").includes("Block formatted paragraph"));
    return p ? { align: p.style.textAlign, ml: p.style.marginLeft, lh: p.style.lineHeight } : null;
  });
  assert.deepEqual(reloadedBlock, { align: "right", ml: "24px", lh: "1.5" }, "reloaded block formatting");
  const reloadedMixed = await page.locator(".jodit-wysiwyg").evaluate((el) =>
    [...el.querySelectorAll("ul li")]
      .filter((li) => /Spacing (one|two)/.test(li.textContent))
      .map((li) => ({ text: li.textContent.replace(/\uFEFF/g, "").trim(), lh: li.style.lineHeight })),
  );
  assert.deepEqual(reloadedMixed, [
    { text: "Spacing one", lh: "1.5" },
    { text: "Spacing two", lh: "2" },
  ], "reloaded list keeps per-item line spacing");

  // 13b. Clearing Default font/size/colour on a reloaded formatted run persists.
  await selectText("existing");
  await page.selectOption("#ed-font-family", "");
  await page.waitForTimeout(60);
  await selectText("existing");
  await page.selectOption("#ed-font-size", "");
  await page.waitForTimeout(60);
  await selectText("existing");
  await clickAct("font-color");
  await page.locator('#ed-dlg-color [data-token=""]').click();
  await page.waitForTimeout(80);
  await page.locator('[data-tab="file"]').click();
  await page.waitForTimeout(60);
  await page.locator('[data-act="save-now"]:visible').first().click();
  await page.waitForTimeout(500);
  const clearedPayload = saved[saved.length - 1];
  const clearedRuns = clearedPayload.document.blocks.flatMap((b) => (b.runs ? b.runs : b.items ? b.items.flat() : []));
  const cleared = clearedRuns.find((r) => r.text.includes("existing"));
  assert.ok(cleared, "reloaded styled run serialized");
  assert.equal(cleared.fontFamily, undefined, "Default font cleared fontFamily");
  assert.equal(cleared.fontSize, undefined, "Default size cleared fontSize");
  assert.equal(cleared.color, undefined, "Default colour cleared color");
  assert.equal(cleared.highlight, "yellow", "highlight unaffected by colour clear");

  // 14. No horizontal overflow at 390/834/1440 + axe serious/critical = 0.
  for (const width of [390, 834, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(80);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 1, `overflow at ${width}: ${overflow}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addScriptTag({ content: axeSource });
  const axe = await page.evaluate(async () => {
    const res = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return res.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, targets: v.nodes.map((n) => n.target) }));
  });
  assert.deepEqual(axe, [], `axe serious/critical: ${JSON.stringify(axe)}`);

  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join("; ")}`);
  assert.deepEqual(consoleErrors, [], `console errors: ${consoleErrors.join("; ")}`);

  console.log(
    JSON.stringify(
      {
        ok: true,
        icons: icons.length,
        unavailable: soon.length,
        autosaves: saved.length,
        blocks: payload.document.blocks.length,
        axe: "0 serious/critical",
        overflow: "0 at 390/834/1440",
      },
      null,
      2,
    ),
  );
} catch (err) {
  failed = 1;
  console.error("PHASE 4 E2E FAILURE:", err.message);
  if (pageErrors.length) console.error("pageErrors:", pageErrors);
  if (consoleErrors.length) console.error("consoleErrors:", consoleErrors);
  process.exitCode = 1;
} finally {
  await browser.close();
}

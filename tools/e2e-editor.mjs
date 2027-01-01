#!/usr/bin/env node
/**
 * V50-04 integrator E2E rig — local 2-worker preview (platform :8788,
 * studio :8787) against Neon dev. Journey (task 4 of briefs/integrator.md):
 *
 *   member writes → autosave → image with licence/credit → citation →
 *   submit → SHARE (pins the revision) → recipient reads the pin →
 *   author edits + uploads a second image + resubmits → recipient still
 *   sees the pinned revision and the new media 404s → outsider sees nothing
 *   private → OWNER approve + publish → Discover/public slug live with the
 *   revision SEO description.
 *
 * V50-04 fix round 1 additions:
 *   - every restored ribbon control whose behaviour is not built yet is
 *     accounted for across all nine tabs. Phase 4 made them visibly disabled
 *     with the honest reason "Not available yet — planned for a later phase.";
 *     the expected set is computed from src/editor/ribbon-inventory.ts, never
 *     a stale hardcoded count;
 *   - 2027-01-01 owner directive: Phase 9 AI is eliminated, so no AI control
 *     or label (`ai-assist`, `dictate`, `ai-review`, `transcribe`, `summarise`,
 *     `fact-check`) may render in the ribbon;
 *   - the MEMBER never sees the OWNER review strip;
 *   - the OWNER approves + publishes THROUGH the editor's Approve / Publish
 *     buttons (If-Match CAS), not through raw API calls, and the strip then
 *     hides itself.
 *
 * V50-04 fix round 2 additions (evidence/deepseek-qa.md):
 *   - D1: a real Bulleted list is typed, autosaved and then read back after a
 *     FULL editor reload — the canonical `{type, items: Run[][]}` block used to
 *     crash SSR and paint an empty list on conflict reload;
 *   - D4: the public slug's og:image is the APPROVED COVER with decoded
 *     og:image:width/height, not the first inline body image;
 *   - D5: axe on the editor reports NO nested-<main> landmark violations;
 *   - D6: the OWNER session can actually SEE the member's figure in the review
 *     editor (the /api/editor/media/ 404 exemption in consoleGate is gone);
 *   - the drawer-open screenshot waits for `.is-open` + the CSS transition, so
 *     the evidence really shows the drawer.
 *
 * Evidence: screenshots in evidence/shots/, axe (serious/critical = 0),
 * console errors = 0, overflow scrollWidth <= innerWidth + 1 at
 * 390/834/1440 on Chromium AND WebKit.
 *
 * Run:  node tools/e2e-editor.mjs   (from platform/, both workers running)
 * Synthetic accounts are created OUTSIDE this script (signup/verify/setup);
 * cleanup runs afterwards (see evidence/integrator-report.md).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, webkit } from "playwright";

// Local HTTPS: secure session cookies must be acceptable to WebKit too.
// RIG_ORIGIN lets a rig run on another local port when 8788 is occupied.
const ORIGIN = process.env.RIG_ORIGIN || "https://127.0.0.1:8788";
const SHOTS = path.resolve(fileURLToPath(import.meta.url), "../../../evidence/shots");
const PNG = path.resolve(fileURLToPath(import.meta.url), "../../../evidence/shots/synthetic-test-image.png");
const AXE_SOURCE = fs.readFileSync(
  path.resolve(fileURLToPath(import.meta.url), "../../node_modules/axe-core/axe.min.js"),
  "utf8",
);

const OWNER = { email: "owner-synthetic@example.test", password: "SyntheticRig!2026" };
const AUTHOR = { email: "rig_one@example.test", password: "SyntheticRig!2026" };
const RECIPIENT = { email: "rig_two@example.test", password: "SyntheticRig!2026" };
const OUTSIDER = { email: "rig_three@example.test", password: "SyntheticRig!2026" };
// The share dialog needs the RECIPIENT member's author UUID, which only exists
// once this run's accounts are provisioned; the setup step reads it back from
// identity.author and exports it. There is deliberately NO hardcoded default:
// the old one pointed at a rig row from an earlier run that cleanup had since
// deleted, so a forgotten env var shared to nobody and failed much later and
// much more confusingly (QA D9).
const RECIPIENT_ID = process.env.RIG_RECIPIENT_ID || "";
// Single source of truth for the expected ribbon inventory: parse the TS
// table directly so these expectations cannot go stale when a phase promotes
// or removes a control (2027-01-01: six Phase 9 AI controls were removed).
const INVENTORY_FILE = path.resolve(fileURLToPath(import.meta.url), "../../src/editor/ribbon-inventory.ts");
function readRibbonInventory() {
  const source = fs.readFileSync(INVENTORY_FILE, "utf8");
  return [...source.matchAll(/b\("([^"]+)",\s*"([^"]+)",\s*"([^"]+)",\s*"([^"]+)",\s*(true|false)\)/g)].map((m) => ({
    tab: m[1],
    group: m[2],
    label: m[3],
    act: m[4],
    soon: m[5] === "true",
  }));
}
const RIBBON_INVENTORY = readRibbonInventory();
if (RIBBON_INVENTORY.length === 0) throw new Error(`could not read the ribbon inventory from ${INVENTORY_FILE}`);
const SOON_ACTS = [...new Set(RIBBON_INVENTORY.filter((entry) => entry.soon).map((entry) => entry.act))];
// Controls whose behaviour is not built yet — the count PER ENGINE; every
// engine must see exactly these disabled with the honest reason.
const SOON_COUNT = SOON_ACTS.length;
const ENGINE_COUNT = 2;
const UNAVAILABLE_REASON = "Not available yet — planned for a later phase.";
// Phase 5: paper-layout controls stay disabled with their own specific reason
// (continuous Editorial Layout canvas — no fixed A4 page sheet).
const PAGE_LAYOUT_REASONS = {
  margins: "Margins — The continuous Editorial Layout canvas",
  columns: "Columns — Articles use one reading column",
  "page-size": "Page size — There is no fixed A4 page sheet",
};
// Eliminated Phase 9 AI controls that must never render again.
const REMOVED_AI_ACTS = ["ai-assist", "dictate", "ai-review", "transcribe", "summarise", "fact-check"];

const VIEWPORTS = {
  390: { width: 390, height: 844 },
  834: { width: 834, height: 1112 },
  1440: { width: 1440, height: 900 },
};
const TABS = ["file", "home", "insert", "design", "layout", "refs", "review", "view", "research"];

const issues = [];
let unavailableTotal = 0;
const shots = [];
const consoleErrors = [];
const axeResults = [];
const overflowResults = [];

function fail(msg) {
  issues.push(msg);
  console.error("FAIL:", msg);
}

function shotName(engine, name) {
  return path.join(SHOTS, `${engine}-${name}.png`);
}

async function saveShot(page, engine, name) {
  const file = shotName(engine, name);
  await page.screenshot({ path: file });
  shots.push(path.relative(path.join(SHOTS, ".."), file));
  return file;
}

const httpFails = [];

function watchConsole(page, label) {
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(`${label}: ${msg.text()}`);
  });
  page.on("pageerror", (err) => consoleErrors.push(`${label}: pageerror ${String(err)}`));
  page.on("response", (res) => {
    if (res.status() >= 400) {
      httpFails.push({ label, status: res.status(), path: new URL(res.url()).pathname });
    }
  });
}

/**
 * Console-clean gate (task 4): zero JS/page errors. Chromium also mirrors
 * failed HTTP subresources into the console ("Failed to load resource…") —
 * those are judged from the URL capture instead:
 *   - 503 on /media/* = LOCAL RIG ONLY: pre-existing dev media bytes live in
 *     the remote preview R2, not the local miniflare copy (rig-created media
 *     all serve 200; the real preview has the objects);
 *   - the outsider's deliberate direct-slug 404 navigation;
 *   - NOTHING about the OWNER's review: fix round 2 opened studio's working-
 *     media gateway to an OWNER session (evidence/fix2-report.md, D6), so a
 *     member's figure now loads for the reviewer and any 404 on
 *     /api/editor/media/ is a real regression to fail on.
 * Everything else fails the gate.
 */
function consoleGate() {
  const jsErrors = consoleErrors.filter(
    (line) => !line.includes("Failed to load resource"),
  );
  const unexpected = httpFails.filter(
    (f) =>
      // local-rig artifact: pre-existing dev media bytes live in the remote
      // preview R2, not the local miniflare copy (503 = object missing);
      !(f.status === 503 && f.path.startsWith("/media/")) &&
      // deliberate direct-slug privacy probe;
      !(f.status === 404 && f.label.includes("outsider")) &&
      // the pinned-media assertion itself (new media must 404 for the
      // recipient — the journey already fails if this status is not 404);
      !(f.status === 404 && f.label.includes("recipient") && f.path.startsWith("/media/")) &&
      // the rig's own sign-in pacing tripping Better Auth's /sign-in/email
      // limiter (5/60 s): login() backs off a full window and SUCCEEDS, and
      // no page JS depends on this POST;
      !(f.status === 429 && f.path === "/wall/login"),
  );
  return { jsErrors, unexpected };
}

async function checkOverflow(page, label) {
  const result = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  const ok = result.scrollWidth <= result.innerWidth + 1;
  overflowResults.push({ label, ...result, ok });
  if (!ok) fail(`overflow ${label}: scrollWidth ${result.scrollWidth} > innerWidth ${result.innerWidth}+1`);
  return ok;
}

async function runAxe(page, label) {
  await page.evaluate(AXE_SOURCE);
  const violations = await page.evaluate(async () => {
    const results = await window.axe.run(document, { resultTypes: ["violations"] });
    return results.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      nodes: v.nodes.length,
      sample: v.nodes[0]?.html?.slice(0, 160),
      why: v.nodes[0]?.any?.[0]?.message?.slice(0, 200),
    }));
  });
  const blocking = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  axeResults.push({ label, violations });
  if (blocking.length > 0) {
    fail(`axe ${label}: ${JSON.stringify(blocking)}`);
  }
  /* D5: the editor canvas used to be a SECOND top-level <main>, nested inside
     the dashboard shell's <main id="main"> — three MODERATE landmark
     violations on every editor page (the gate only counts serious/critical,
     so they slipped through). The canvas is a <div> now; fail loudly if any
     landmark rule comes back on an editor checkpoint. */
  const isEditor = await page.evaluate(() => !!document.querySelector("[data-ed-root]"));
  const landmarks = violations.filter((v) => v.id.startsWith("landmark-"));
  if (isEditor && landmarks.length > 0) {
    fail(`axe ${label}: landmark violations on an editor page (D5): ${JSON.stringify(landmarks)}`);
  }
  return violations;
}

// Better Auth limits /sign-in/email to 5 per 60 s per client — the rig logs in
// 5 accounts per engine, so keep every login >= 13 s apart and back off a full
// window if a 429 still slips through.
let nextLoginAt = 0;

async function login(page, account) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const wait = nextLoginAt - Date.now();
    if (wait > 0) await page.waitForTimeout(wait);
    nextLoginAt = Date.now() + 18000;
    await page.goto(`${ORIGIN}/wall/login`, { waitUntil: "domcontentloaded" });
    await page.fill("#login-email", account.email);
    await page.fill("#login-password", account.password);
    await Promise.all([
      page.waitForURL((u) => !u.pathname.startsWith("/wall/login"), {
        timeout: 40000,
        waitUntil: "domcontentloaded",
      }).catch(() => null),
      page.click("button[type=submit]"),
    ]);
    if (!page.url().includes("/wall/login")) return;
    // Still on the login page — rate limited or a transient backend miss.
    nextLoginAt = Date.now() + 62000;
  }
  throw new Error(`login failed for ${account.email}`);
}

/**
 * The editable surface: Jodit moves the content into its own visible
 * `.jodit-wysiwyg` area (the #ed-doc source stays hidden). Everything the
 * rig types/clicks must target the VISIBLE node — engine fallback = #ed-doc.
 */
function docArea(page) {
  return page.locator(".jodit-wysiwyg").first();
}

async function clickDoc(page) {
  const area = docArea(page);
  if ((await area.count()) > 0 && (await area.isVisible())) {
    await area.click();
    return;
  }
  await page.locator("#ed-doc").click();
}

/**
 * The document surface the rig can actually read. Jodit moves the content
 * into its own visible `.jodit-wysiwyg` and keeps `#ed-doc` (the JSON source)
 * hidden and only periodically synced — reading `#ed-doc` while typing returns
 * a stale/empty snapshot, which is exactly how the first attempt at the D1
 * probe produced `{"items":1,"text":""}`. Probe the same surface the rig types
 * into, and use `textContent` (innerText is "" for a non-rendered node).
 */
const DOC_SURFACE = ".jodit-wysiwyg";

async function readDocument(page) {
  return page.evaluate((surface) => {
    const root =
      (document.querySelector(surface) && document.querySelector(surface).offsetParent !== null
        ? document.querySelector(surface)
        : null) || document.getElementById("ed-doc");
    if (!root) return { blocks: [], items: 0, text: "" };
    const ul = root.querySelector("ul");
    const ol = root.querySelector("ol");
    const list = ul || ol;
    return {
      blocks: Array.from(root.children).map((n) => n.tagName),
      items: list ? list.querySelectorAll(":scope > li").length : 0,
      text: list ? (list.textContent || "") : "",
      hasList: !!list,
    };
  }, DOC_SURFACE);
}

/**
 * Park the caret at the END OF THE LAST TEXT BLOCK (h1/h2/p/blockquote) of the
 * visible surface, with focus genuinely inside the editable.
 *
 * `Control+End` does NOT move the caret in this engine — QA's own evidence
 * already showed `insertCitation`'s "caret at the end of the long paragraph"
 * landing in the MIDDLE of it (`w85[1]w86` in the published body). Clicking a
 * block puts the caret at its geometric centre, and a subsequent Enter then
 * SPLITS the paragraph mid-sentence, which is how a bulleted list first ate the
 * tail of the last paragraph. Setting the DOM Range directly is deterministic
 * and is a rig-side technique only — the shipped product code is untouched.
 *
 * Lists are deliberately skipped: the caret must not sit inside an <li>, or the
 * figure inserted next would be nested in the list and dropped on serialise.
 */
async function caretAtTextEnd(page) {
  await page.evaluate((surface) => {
    const visible = document.querySelector(surface);
    const host = visible && visible.offsetParent !== null ? visible : document.getElementById("ed-doc");
    if (!host) return;
    if (typeof host.focus === "function") host.focus();
    const TEXT = ["H1", "H2", "P", "BLOCKQUOTE"];
    const blocks = Array.from(host.children).filter((n) => TEXT.includes(n.tagName));
    const target = blocks.length > 0 ? blocks[blocks.length - 1] : host;
    const range = document.createRange();
    range.selectNodeContents(target);
    range.collapse(false);
    const sel = window.getSelection();
    if (!sel) return;
    sel.removeAllRanges();
    sel.addRange(range);
  }, DOC_SURFACE);
}

const root = (page) => page.locator("[data-ed-root]");
const announceText = async (page) => (await page.locator("#ed-live").textContent()) ?? "";

async function waitVersionAbove(page, before, timeout = 30000) {
  await page.waitForFunction(
    (min) => Number(document.querySelector("[data-ed-root]")?.getAttribute("data-version") ?? -1) > min,
    before,
    { timeout },
  );
}

async function currentVersion(page) {
  return Number(await root(page).getAttribute("data-version"));
}

async function waitSaved(page) {
  await page.waitForFunction(
    () => document.querySelector("[data-ed-root]")?.getAttribute("data-version") !== null &&
      document.getElementById("ed-saved")?.getAttribute("data-state") === "saved",
    null,
    { timeout: 30000 },
  );
}

async function waitForEditor(page) {
  // #ed-doc (the JSON source) is hidden once Jodit takes over — wait for the
  // visible engine area, falling back to the plain contenteditable surface.
  await page.waitForSelector("[data-ed-root]", { timeout: 40000 });
  const area = page.locator(".jodit-wysiwyg");
  try {
    await area.first().waitFor({ state: "visible", timeout: 20000 });
  } catch {
    await page.waitForSelector("[data-ed-root] #ed-doc", { state: "attached", timeout: 10000 });
  }
}

async function openEditorViaSidebar(page) {
  await page.click('a[data-nav-title="Write / Editor"]');
  await page.waitForURL(/\/editor(\/|$)/, { timeout: 30000, waitUntil: "domcontentloaded" });
  await page.waitForURL(/\/editor\/[0-9a-f-]{36}/, { timeout: 30000, waitUntil: "domcontentloaded" });
  await waitForEditor(page);
}

async function articleIdFromUrl(page) {
  return new URL(page.url()).pathname.split("/")[2];
}

async function selectTab(page, id) {
  await page.click(`#ed-tab-${id}`);
  await page.waitForFunction(
    (tab) => document.querySelector(`#ed-tab-${tab}`)?.getAttribute("aria-selected") === "true",
    id,
  );
}

async function typeBody(page, engine) {
  await clickDoc(page);
  await page.keyboard.type("The Thornandon grant at war");
  await selectTab(page, "home");
  await page.click('[data-act="block-h1"]');
  await page.keyboard.press("Enter");
  const filler = Array.from({ length: 140 }, (_, i) => `w${i}`).join(" ");
  await page.keyboard.type(
    `Essex parish record archive census evidence for the Thornandon manor study. ${filler}`,
  );
  await page.keyboard.press("Enter");
  await page.click('[data-act="block-h2"]');
  await page.keyboard.type("Evidence in the archive");
  await page.keyboard.press("Enter");
  await page.keyboard.type(
    "Cited sources follow below with licence and credit for every image in this rig article.",
  );
}

async function addSource(page) {
  await page.click('[data-act="add-source"]');
  await page.waitForSelector("#ed-dlg-source[open], #ed-dlg-source[open=''] , #ed-dlg-source", { timeout: 5000 });
  await page.fill("#ed-source-label", "Doomsday Book");
  await page.fill("#ed-source-citation", "Doomsday Book, rig citation");
  await page.fill("#ed-source-url", "https://example.org/doomsday");
  await page.click('[data-act="source-save"]');
  await page.waitForSelector('[data-source-id] b:text-is("Doomsday Book")', { timeout: 5000 });
}

async function insertCitation(page) {
  // Park the caret at the END of the long body paragraph (Control+End does not
  // move it in this engine — see caretAtTextEnd) so the citation lands there.
  await caretAtTextEnd(page);
  await selectTab(page, "refs");
  await page.click('[data-act="insert-citation"]');
  await page.waitForSelector("#ed-dlg-cite input[name=ed-cite-pick]", { timeout: 5000 });
  await page.check("#ed-dlg-cite input[name=ed-cite-pick] >> nth=0");
  await page.click('[data-act="cite-insert"]');
  await page.waitForSelector("[data-ed-root] sup[data-ed-cite]", { timeout: 5000 });
}

async function uploadImage(page, file, { alt, title, creator, credit, licence, sourceUrl }) {
  await selectTab(page, "insert");
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.click('[data-act="pictures"]'),
  ]);
  await chooser.setFiles(file);
  await page.waitForSelector("#ed-image-licence", { state: "visible", timeout: 10000 });
  await page.fill("#ed-image-alt", alt);
  await page.fill("#ed-image-title", title);
  await page.fill("#ed-image-creator", creator);
  await page.fill("#ed-image-credit", credit);
  await page.selectOption("#ed-image-licence", licence);
  if (sourceUrl) await page.fill("#ed-image-source", sourceUrl);
  await page.click('[data-act="image-save"]');
  await page.waitForSelector("[data-ed-root] figure[data-ed-media]", { timeout: 30000 });
}

async function setCover(page) {
  await selectTab(page, "design");
  await page.click('[data-act="cover-image"]');
  await page.waitForSelector("#ed-dlg-cover input[name=ed-cover-pick]", { timeout: 5000 });
  await page.check("#ed-dlg-cover input[name=ed-cover-pick] >> nth=0");
  await page.click('[data-act="cover-set"]');
}

async function addTopic(page) {
  await page.click('[data-act="add-topic"]');
  await page.waitForSelector("#ed-dlg-topics input[name=ed-topic-pick]", { timeout: 5000 });
  await page.check("#ed-dlg-topics input[name=ed-topic-pick] >> nth=0");
  await page.click('[data-act="topics-save"]');
}

async function setVisibility(page, mode) {
  const before = await currentVersion(page);
  await page.click(`[data-vis="${mode}"]`);
  await page.waitForFunction(
    (m) => document.querySelector("[data-ed-root]")?.getAttribute("data-requested-visibility") === m,
    mode,
    { timeout: 60000 },
  );
  void before;
}

async function submitArticle(page, expectStatus) {
  await page.click('[data-act="publish"]');
  // Success is the server announcement (status alone cannot distinguish a
  // resubmit: PENDING_REVIEW is already set from revision 1).
  await page.waitForFunction(
    () => (document.getElementById("ed-live")?.textContent ?? "").indexOf("Submitted for review") !== -1,
    null,
    { timeout: 45000 },
  );
  await page.waitForFunction(
    (s) => document.querySelector("[data-ed-root]")?.getAttribute("data-status") === s,
    expectStatus,
    { timeout: 15000 },
  );
}

async function shareWithRecipient(page) {
  await page.click('[data-act="share"]');
  await page.waitForSelector("#ed-share-recipient", { state: "visible" });
  await page.fill("#ed-share-recipient", RECIPIENT_ID);
  await page.click('[data-act="share-add"]');
  await page.waitForSelector(`#ed-share-list [data-recipient-id="${RECIPIENT_ID}"]`, { timeout: 30000 });
}

/**
 * Every ribbon control marked data-soon="true" must be visibly disabled with
 * its honest reason — no silent button, no fake result, no baked-in enabled
 * placeholder. Walks ALL nine tabs, proves the rendered set equals the ribbon
 * inventory, and returns how many unavailable controls were checked.
 */
async function verifyUnavailableControls(page, engine) {
  let checked = 0;
  const seen = new Set();
  for (const tab of TABS) {
    await selectTab(page, tab);
    const soon = page.locator('.ribbons > .ribbon:not([hidden]) button[data-soon="true"]');
    const count = await soon.count();
    for (let i = 0; i < count; i += 1) {
      const target = soon.nth(i);
      const info = await target.evaluate((el) => ({
        disabled: el.disabled === true,
        ariaDisabled: el.getAttribute("aria-disabled"),
        title: el.getAttribute("title") || "",
        name: (el.getAttribute("aria-label") || el.innerText || "").trim(),
        unavailable: el.classList.contains("is-unavailable"),
        act: el.getAttribute("data-act"),
      }));
      if (!info.disabled || info.ariaDisabled !== "true" || !info.unavailable) {
        fail(`${engine}: unavailable ${tab}[${i}] "${info.name}" is not disabled/aria-disabled`);
      }
      const expectedReason = PAGE_LAYOUT_REASONS[info.act];
      if (expectedReason) {
        if (!info.title.startsWith(expectedReason)) {
          fail(`${engine}: unavailable ${tab}[${i}] "${info.name}" lacks its page-layout reason title`);
        }
      } else if (!info.title.includes(UNAVAILABLE_REASON)) {
        fail(`${engine}: unavailable ${tab}[${i}] "${info.name}" lacks the honest reason title`);
      }
      seen.add(info.act);
      checked += 1;
    }
  }
  const declared = new Set(SOON_ACTS);
  for (const act of declared) {
    if (!seen.has(act)) fail(`${engine}: unavailable control "${act}" from the ribbon inventory did not render`);
  }
  for (const act of seen) {
    if (!declared.has(act)) fail(`${engine}: rendered unavailable control "${act}" is not in the ribbon inventory`);
  }
  return checked;
}

/** 2027-01-01 directive: Phase 9 AI is eliminated — no AI control may render. */
async function verifyNoAiControls(page, engine) {
  const found = await page.evaluate(
    (acts) =>
      [...document.querySelectorAll("[data-act]")]
        .map((el) => el.getAttribute("data-act"))
        .filter((act) => acts.includes(act)),
    REMOVED_AI_ACTS,
  );
  for (const act of new Set(found)) fail(`${engine}: removed Phase 9 AI control "${act}" is still rendered`);
  const ribbonText = (await page.locator("#ribbons").textContent()) || "";
  for (const label of ["AI assist", "Dictate", "AI review", "Transcribe", "Summarise", "Fact check"]) {
    if (ribbonText.includes(label)) fail(`${engine}: removed Phase 9 AI label "${label}" is still in the ribbon`);
  }
}

/**
 * OWNER review: open the article in the editor and drive the REAL Approve +
 * Publish buttons (POST …/approve then …/publish, both with the page's own
 * If-Match ETag). Replaces the integrator run's raw-API helper — this round is
 * about those buttons existing in the UI.
 */
async function ownerApproveAndPublish(page, engine, articleId) {
  await page.goto(`${ORIGIN}/editor/${articleId}`, { waitUntil: "networkidle" });
  await waitForEditor(page);

  /* D6: the reviewer must actually SEE the member's figure. studio's
     GET /api/editor/media/:id now admits an OWNER session as well as the
     author, and consoleGate no longer exempts a 404 there — so assert the
     bytes, not just the absence of a console line. */
  const ownerMedia = await page.evaluate(async () => {
    const img = document.querySelector("[data-ed-root] figure.ed-figure img");
    if (!img) return { ok: true, why: "no figure in this article" };
    if (img.complete && img.naturalWidth > 0) return { ok: true, src: img.getAttribute("src") };
    await new Promise((resolve) => {
      img.addEventListener("load", resolve, { once: true });
      img.addEventListener("error", resolve, { once: true });
      setTimeout(resolve, 8000);
    });
    return { ok: img.naturalWidth > 0, src: img.getAttribute("src"), w: img.naturalWidth };
  });
  if (!ownerMedia.ok) {
    fail(`${engine}: OWNER review cannot load the member's figure (${JSON.stringify(ownerMedia)})`);
  } else {
    console.log("owner sees member media:", ownerMedia.src ?? ownerMedia.why);
  }
  await saveShot(page, engine, "owner-review-media-1440");

  const strip = page.locator("#ed-owner-actions");
  if ((await strip.count()) === 0) {
    fail(`${engine}: OWNER review strip is missing from the OWNER DOM entirely`);
    return;
  }
  if (!(await strip.isVisible())) {
    fail(`${engine}: OWNER does not see the Approve/Publish strip on an In review article`);
    return;
  }
  await saveShot(page, engine, "editor-owner-review-1440");

  await page.click('[data-act="owner-approve"]');
  await page
    .waitForFunction(
      () => (document.getElementById("ed-live")?.textContent ?? "").indexOf("Revision approved.") !== -1,
      null,
      { timeout: 45000 },
    )
    .catch(() => fail(`${engine}: Approve button gave no "Revision approved." acknowledgement`));

  await page.click('[data-act="owner-publish"]');
  await page
    .waitForFunction(
      () =>
        (document.getElementById("ed-live")?.textContent ?? "").indexOf("Published — the article is live.") !== -1,
      null,
      { timeout: 45000 },
    )
    .catch(() => fail(`${engine}: Publish button gave no publish acknowledgement`));

  await page
    .waitForFunction(
      () => document.querySelector("[data-ed-root]")?.getAttribute("data-status") === "PUBLISHED",
      null,
      { timeout: 20000 },
    )
    .catch(() => fail(`${engine}: status never reached PUBLISHED through the editor buttons`));

  // the strip must hide itself once the article leaves "in review"
  await page
    .waitForFunction(() => document.getElementById("ed-owner-actions")?.hasAttribute("hidden") === true, null, {
      timeout: 10000,
    })
    .catch(() => fail(`${engine}: OWNER review strip stayed visible after publish`));
  await saveShot(page, engine, "editor-owner-published-1440");

  /* D10 (fix round 3): the in-session hide above is client state — the
     AUTHOR can hide it either way. The server truth is what a FULL reload
     boots from: this article now has 2 revisions with revision 2 approved,
     and hasPendingRevision must compare the NEWEST revision against
     approved_revision_id. The old EXISTS (any revision <> approved) query
     answered true here, so the strip reappeared on every reload of a
     PUBLISHED article with >= 2 revisions. */
  await page.reload({ waitUntil: "networkidle" });
  await waitForEditor(page);
  await page
    .waitForFunction(() => document.getElementById("ed-owner-actions")?.hasAttribute("hidden") === true, null, {
      timeout: 20000,
    })
    .catch(() => fail(`${engine}: OWNER review strip reappeared after reloading a PUBLISHED article (D10)`));
  await saveShot(page, engine, "editor-owner-published-after-reload-1440");
  console.log("strip stays hidden after publish reload (D10)");
}

async function listOwnArticles(request) {
  const res = await request.get(`${ORIGIN}/api/editor/articles`);
  if (res.status() !== 200) throw new Error(`list ${res.status()}`);
  return res.json();
}

async function axeAndOverflow(page, label) {
  await checkOverflow(page, `${label} @${page.viewportSize().width}`);
  await runAxe(page, label);
}

/* ========================================================================= */

async function runEngine(browser, engine) {
  console.log(`\n=== ${engine} ===`);
  const context = await browser.newContext({ viewport: VIEWPORTS[1440], ignoreHTTPSErrors: true });

  /* ---- 1. member author signs in and opens the real editor ---- */
  const page = await context.newPage();
  watchConsole(page, `${engine}/author`);
  await login(page, AUTHOR);
  await page.goto(`${ORIGIN}/wall/member`, { waitUntil: "networkidle" });
  await saveShot(page, engine, "member-library-1440");
  await axeAndOverflow(page, `${engine} member library 1440`);

  await openEditorViaSidebar(page);
  const articleId = await articleIdFromUrl(page);
  console.log("articleId:", articleId);
  await saveShot(page, engine, "editor-initial-1440");
  await axeAndOverflow(page, `${engine} editor 1440`);

  /* ---- 2. write: title, summary, SEO, body with headings ----
     The title is UNIQUE per run: earlier rig runs published articles with the
     same title, which would legitimately show up in the outsider's Discover
     feed and make the privacy assertion a false positive. */
  const runTitle = `Thornandon manor at war ${articleId.slice(0, 8)}`;
  await page.fill("#ed-title", runTitle);
  await page.fill(
    "#ed-summary",
    "A synthetic rig article about the Thornandon manor records, written end to end for the V50 editor gates.",
  );
  const runSeo = `Synthetic rig SEO ${articleId.slice(0, 8)} — unique meta description long enough for the public gate.`;
  await page.fill("#ed-seo", runSeo);
  await typeBody(page, engine);

  /* ---- 3. autosave (debounced CAS PUT) bumps the server version ---- */
  const v0 = await currentVersion(page);
  await waitVersionAbove(page, v0);
  await waitSaved(page);
  console.log("autosave ok, version", await currentVersion(page));

  /* ---- 4. source + inline citation + image with licence/credit ---- */
  const vBeforeMedia = await currentVersion(page);
  await addSource(page);
  await insertCitation(page);
  const firstImage = path.join("/tmp", `rig-img1-${engine}-${articleId}.png`);
  const firstBytes = fs.readFileSync(PNG);
  for (let i = 500; i < 564; i += 1) firstBytes[i] = Math.floor(Math.random() * 256);
  fs.writeFileSync(firstImage, firstBytes);
  await uploadImage(page, firstImage, {
    alt: "Rig test image",
    title: "Rig image",
    creator: "Rig author",
    credit: "Synthetic rig credit",
    licence: "CC_BY_4_0",
    sourceUrl: "https://example.org/rig-image",
  });
  await setCover(page);
  await addTopic(page);
  await waitVersionAbove(page, vBeforeMedia);
  await waitSaved(page);

  /* ---- 4b. D1: a REAL bulleted list, autosaved and read back on reload ----
     The canonical block is {type, items: Run[][]} (studio/src/editor/document.ts
     rejects anything else). Before fix round 2 the platform render/client still
     read `runs`, so this saved fine and then killed /editor/:id on SSR with
     `TypeError: block.runs is not iterable` — and the conflict reload painted
     an empty list, which the next autosave then persisted. The list is created
     AFTER the citation and the figure so a caret sitting in the last <li> can
     never swallow them; the caret simply stays in the list from here on. */
  await selectTab(page, "home");
  await caretAtTextEnd(page);
  await page.keyboard.press("Enter");
  await page.click('[data-act="list-bullet"]');
  await page.keyboard.type("Manor court minute book, 1851");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Tithe map for the east wing");
  const typedList = await readDocument(page);
  if (typedList.items !== 2 || !typedList.text.includes("Manor court minute book, 1851")) {
    fail(`${engine}: bulleted list did not take while typing: ${JSON.stringify(typedList)}`);
  }
  console.log("list typed:", JSON.stringify(typedList.blocks));

  const vBeforeList = await currentVersion(page);
  await waitVersionAbove(page, vBeforeList);
  await waitSaved(page);
  console.log("list autosaved, version", await currentVersion(page));

  /* Full editor reload = the exact SSR path QA reproduced. */
  await page.reload({ waitUntil: "networkidle" });
  await waitForEditor(page);
  const reloadedList = await readDocument(page);
  if (!reloadedList.hasList) {
    fail(`${engine}: bullet list vanished on editor reload (D1): ${JSON.stringify(reloadedList)}`);
  } else if (reloadedList.items !== 2) {
    fail(`${engine}: bullet list came back with ${reloadedList.items} items, want 2 (D1)`);
  } else if (
    !reloadedList.text.includes("Manor court minute book, 1851") ||
    !reloadedList.text.includes("Tithe map for the east wing")
  ) {
    fail(`${engine}: bullet list lost its text on reload: ${JSON.stringify(reloadedList.text)}`);
  }
  await saveShot(page, engine, "editor-list-after-reload-1440");
  console.log("list survived reload:", JSON.stringify(reloadedList.blocks));

  // D4: the SSR state now carries the cover the member set in step 4.
  const coverMediaId = await page.evaluate(() => {
    try {
      const state = JSON.parse(document.getElementById("ed-state")?.textContent ?? "{}");
      return typeof state.coverMediaId === "string" && state.coverMediaId
        ? state.coverMediaId
        : null;
    } catch {
      return null;
    }
  });
  if (!coverMediaId) fail(`${engine}: cover was not persisted on the working copy (D4)`);

  /* ---- 5. ribbon tab screenshots (every tab) ---- */
  for (const tab of TABS) {
    await selectTab(page, tab);
    await saveShot(page, engine, `editor-tab-${tab}-1440`);
  }
  await selectTab(page, "home");
  await saveShot(page, engine, "editor-publish-panel-1440");
  await axeAndOverflow(page, `${engine} editor ribbon 1440`);

  /* ---- 5b. every still-unsupported control is disabled honestly ---- */
  await verifyNoAiControls(page, engine);
  const unavailable = await verifyUnavailableControls(page, engine);
  unavailableTotal += unavailable;
  console.log("unavailable controls verified disabled:", unavailable);
  if (unavailable !== SOON_COUNT) {
    fail(`${engine}: saw ${unavailable} unavailable controls, expected ${SOON_COUNT}`);
  }
  // the disabled state on camera, and axe/overflow over that tab
  await selectTab(page, "review");
  await saveShot(page, engine, "editor-unavailable-controls-1440");
  await axeAndOverflow(page, `${engine} editor unavailable controls 1440`);
  await selectTab(page, "home");

  /* ---- 6. sidebar wrap open/co + profile menu ----
     The wrap control is state-aware (label "Collapse sidebar" when expanded,
     "Expand sidebar" when collapsed) and gets 1px-clipped while collapsed —
     a real mouse click would hit the overlapping rail, so drive the listener
     directly and shoot BOTH states whichever one we start in. */
  const collapseBtn = page.locator("[data-collapse]").first();
  const collapseLabel = (await collapseBtn.getAttribute("aria-label")) ?? "";
  if (collapseLabel === "Expand sidebar") {
    await collapseBtn.dispatchEvent("click"); // collapsed -> expanded
  }
  await saveShot(page, engine, "sidebar-expanded-1440");
  await collapseBtn.dispatchEvent("click"); // expanded -> collapsed
  await page.waitForFunction(() => (document.querySelector(".dash-side")?.className ?? "").includes("is-collapsed"), null, { timeout: 5000 });
  await saveShot(page, engine, "sidebar-collapsed-1440");
  await collapseBtn.dispatchEvent("click"); // leave expanded for the rest
  await page.click("[data-menu-toggle]");
  await page.waitForSelector('[data-menu-root] [role="menu"], [data-menu-root] .dash-menu', { timeout: 5000 }).catch(async () => {
    await page.waitForSelector("[data-menu-root] a, [data-menu-root] button", { timeout: 5000 });
  });
  await saveShot(page, engine, "profile-menu-1440");
  await page.keyboard.press("Escape");

  /* ---- 7. PUBLIC intent + submit revision 1 ---- */
  await setVisibility(page, "PUBLIC");
  await submitArticle(page, "PENDING_REVIEW");
  // fix round 1: the OWNER review strip is OWNER-only markup — a MEMBER
  // session must not even have it in the DOM while the article is In review.
  if ((await page.locator("#ed-owner-actions").count()) > 0) {
    fail(`${engine}: MEMBER session has the OWNER review strip in its DOM`);
  }
  await saveShot(page, engine, "editor-after-submit-1440");

  /* ---- 8. share pins the current (first) revision ---- */
  await shareWithRecipient(page);
  await saveShot(page, engine, "share-dialog-1440");
  await page.keyboard.press("Escape");

  const list1 = await listOwnArticles(page.request);
  const row = (list1.articles ?? []).find((a) => a.articleId === articleId);
  if (!row) fail(`${engine}: article missing from own list`);
  const slug = row?.slug ?? "";
  console.log("slug:", slug);

  /* ---- 9. recipient sees the pinned revision ---- */
  const rctx = await browser.newContext({ viewport: VIEWPORTS[1440], ignoreHTTPSErrors: true });
  const rpage = await rctx.newPage();
  watchConsole(rpage, `${engine}/recipient`);
  await login(rpage, RECIPIENT);
  await rpage.goto(`${ORIGIN}/community`, { waitUntil: "networkidle" });
  const sharedCardVisible = await rpage.locator(`a[href="/community/${slug}"]`).count();
  if (sharedCardVisible === 0) fail(`${engine}: shared article missing from recipient Discover`);
  await rpage.goto(`${ORIGIN}/community/${slug}`, { waitUntil: "networkidle" });
  const pinnedBody1 = await rpage.locator("article, main").first().innerText().catch(() => "");
  await saveShot(rpage, engine, "shared-pinned-1440");
  await axeAndOverflow(rpage, `${engine} shared article 1440`);
  const REV2_MARKER = "SECOND-DRAFT-MARKER-ZZZ";
  if (pinnedBody1.includes(REV2_MARKER)) fail(`${engine}: recipient sees draft marker before it exists`);

  /* ---- 10. outsider sees nothing private ---- */
  const octx = await browser.newContext({ viewport: VIEWPORTS[1440], ignoreHTTPSErrors: true });
  const opage = await octx.newPage();
  watchConsole(opage, `${engine}/outsider`);
  await login(opage, OUTSIDER);
  await opage.goto(`${ORIGIN}/community`, { waitUntil: "networkidle" });
  const outsiderFeed = await opage.locator("main").innerText();
  if (outsiderFeed.includes(runTitle)) {
    fail(`${engine}: private article visible in outsider Discover feed`);
  }
  const direct = await opage.goto(`${ORIGIN}/community/${slug}`, { waitUntil: "networkidle" });
  if (direct.status() !== 404) fail(`${engine}: private slug direct status ${direct.status()} (want 404)`);

  /* ---- 11. author edits, uploads a second image, resubmits (revision 2) ---- */
  await page.bringToFront();
  await selectTab(page, "home");
  await caretAtTextEnd(page);
  await page.keyboard.type(` ${REV2_MARKER} with more archive evidence words.`);
  const FIGURE_IDS = "[data-ed-root] figure[data-ed-media]";
  const figuresBefore = await page.$$eval(FIGURE_IDS, (els) =>
    els.map((el) => el.getAttribute("data-ed-media")),
  );
  const second = path.join("/tmp", `rig-img2-${engine}-${articleId}.png`);
  const bytes = fs.readFileSync(PNG);
  // Random bytes => a fresh sha256 every run: a fresh media id that is NOT
  // on any older public revision, so the recipient-404 assertion is honest.
  for (let i = 400; i < 464; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  fs.writeFileSync(second, bytes);
  await uploadImage(page, second, {
    alt: "Second rig image",
    title: "Second rig image",
    creator: "Rig author",
    credit: "Synthetic rig credit",
    licence: "OWN_WORK",
    sourceUrl: "",
  });
  await waitSaved(page);
  const figuresAfter = await page.$$eval(FIGURE_IDS, (els) =>
    els.map((el) => el.getAttribute("data-ed-media")),
  );
  const secondMediaId = figuresAfter.find((id) => id && !figuresBefore.includes(id)) ?? null;
  if (!secondMediaId) {
    fail(
      `${engine}: the second upload did not add a figure — before ${JSON.stringify(figuresBefore)} ` +
        `after ${JSON.stringify(figuresAfter)}`,
    );
  } else if (figuresAfter.length !== figuresBefore.length + 1) {
    // not fatal: an engine may reorder, but say so rather than stay silent
    console.log("figure ids before/after:", JSON.stringify(figuresBefore), JSON.stringify(figuresAfter));
  }
  await submitArticle(page, "PENDING_REVIEW"); // resubmit creates revision 2

  /* ---- 12. pinned recipient still sees revision 1; new media 404s ---- */
  await rpage.reload({ waitUntil: "networkidle" });
  const pinnedBody2 = await rpage.locator("article, main").first().innerText().catch(() => "");
  if (!pinnedBody2.includes("Thornandon grant at war")) {
    fail(`${engine}: pinned shared read lost revision 1 heading`);
  }
  if (pinnedBody2.includes(REV2_MARKER)) {
    fail(`${engine}: pinned shared read leaked the author's newer revision`);
  }
  const mediaRecipient = await rpage.goto(`${ORIGIN}/media/${secondMediaId}`, { waitUntil: "domcontentloaded" });
  if (mediaRecipient.status() !== 404) {
    fail(`${engine}: new media visible to recipient (status ${mediaRecipient.status()}, want 404)`);
  }
  const mediaAuthor = await page.goto(`${ORIGIN}/media/${secondMediaId}`, { waitUntil: "domcontentloaded" });
  if (mediaAuthor.status() !== 200) fail(`${engine}: author cannot read own media (${mediaAuthor.status()})`);
  await page.goBack({ waitUntil: "networkidle" });
  await page.waitForSelector("[data-ed-root]");

  /* ---- 13. mobile + tablet shots and gates on the author session ---- */
  await page.setViewportSize(VIEWPORTS[834]);
  await page.reload({ waitUntil: "networkidle" });
  await waitForEditor(page);
  await saveShot(page, engine, "editor-834");
  await axeAndOverflow(page, `${engine} editor 834`);

  await page.setViewportSize(VIEWPORTS[390]);
  await page.reload({ waitUntil: "networkidle" });
  await waitForEditor(page);
  await saveShot(page, engine, "editor-390");
  await axeAndOverflow(page, `${engine} editor 390`);
  const toggle = page.locator("#ed-check-toggle");
  if (await toggle.isVisible()) {
    await toggle.click();
    await page.waitForFunction(() => document.getElementById("ed-check-toggle")?.getAttribute("aria-expanded") === "true");
    await saveShot(page, engine, "editor-390-checklist-open");
    await toggle.click();
  }
  // Fix round 2 (QA §3.3): the old selector `#dash-drawer:not([hidden])` is
  // true even while the drawer is CLOSED, so both drawer-open screenshots were
  // taken mid-transition and showed only the overlay. Wait for the OPEN class
  // and for the 0.3 s transform to settle before shooting.
  const burger = page.locator("[data-drawer-open]");
  if (await burger.isVisible()) {
    await burger.click();
    const drawerOpen = await page
      .waitForSelector("#dash-drawer.is-open", { timeout: 5000 })
      .catch(() => null);
    if (!drawerOpen) {
      fail(`${engine}: dashboard drawer never reached .is-open at 390`);
    } else {
      await page.waitForTimeout(450); // CSS: transform .3s on .dash-drawer
      const drawerBox = await page.locator("#dash-drawer").boundingBox();
      if (!drawerBox || Math.round(drawerBox.x) !== 0) {
        fail(
          `${engine}: drawer not parked at x=0 (got ${drawerBox ? Math.round(drawerBox.x) : "null"})`,
        );
      }
      await saveShot(page, engine, "editor-390-drawer-open");
    }
    await page.keyboard.press("Escape");
    await page
      .waitForSelector("#dash-drawer.is-open", { state: "detached", timeout: 5000 })
      .catch(() => fail(`${engine}: Escape did not close the dashboard drawer`));
    await page.waitForTimeout(350);
  }
  await page.setViewportSize(VIEWPORTS[1440]);

  /* ---- 14. OWNER approves + publishes ---- */
  const octx2 = await browser.newContext({ viewport: VIEWPORTS[1440], ignoreHTTPSErrors: true });
  const ownerPage = await octx2.newPage();
  watchConsole(ownerPage, `${engine}/owner`);
  await login(ownerPage, OWNER);
  // fix round 1: through the editor's own Approve + Publish buttons (If-Match)
  await ownerApproveAndPublish(ownerPage, engine, articleId);
  console.log("owner approved + published through the editor buttons");

  /* ---- 15. public: Discover + slug page with revision SEO ---- */
  const gctx = await browser.newContext({ viewport: VIEWPORTS[1440], ignoreHTTPSErrors: true });
  const gpage = await gctx.newPage();
  watchConsole(gpage, `${engine}/guest`);
  const discoverRes = await gpage.goto(`${ORIGIN}/api/public/discover`, { waitUntil: "domcontentloaded" });
  const discoverText = await discoverRes.text();
  if (!discoverText.includes(runTitle)) {
    fail(`${engine}: published article missing from /api/public/discover`);
  }
  const pub = await gpage.goto(`${ORIGIN}/community/${slug}`, { waitUntil: "networkidle" });
  if (pub.status() !== 200) fail(`${engine}: public slug status ${pub.status()}`);
  const html = await pub.text();
  const metaDesc = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? "";
  if (metaDesc !== runSeo) {
    fail(`${engine}: meta description not from revision SEO (got "${metaDesc.slice(0, 90)}")`);
  }
  if (!/og:image/.test(html)) fail(`${engine}: og:image missing on public slug`);
  /* D4: a member article's social card is the APPROVED COVER, and the
     dimensions decoded at upload ride along as og:image:width/height. */
  const ogImage = /<meta property="og:image" content="([^"]*)"/.exec(html)?.[1] ?? "";
  const ogWidth = Number(/<meta property="og:image:width" content="(\d+)"/.exec(html)?.[1] ?? "0");
  const ogHeight = Number(/<meta property="og:image:height" content="(\d+)"/.exec(html)?.[1] ?? "0");
  if (!Number.isFinite(ogWidth) || ogWidth <= 0 || !Number.isFinite(ogHeight) || ogHeight <= 0) {
    fail(
      `${engine}: og:image:width/height missing or non-positive (got ${ogWidth}x${ogHeight}) — D4`,
    );
  }
  if (!coverMediaId) {
    fail(`${engine}: the article has no approved cover to card (D4)`);
  } else if (!ogImage.endsWith(`/media/${coverMediaId}`)) {
    fail(
      `${engine}: og:image is not the approved cover (got "${ogImage}", want .../media/${coverMediaId}) — D4`,
    );
  } else {
    console.log("og:image = approved cover", ogImage, `${ogWidth}x${ogHeight}`);
  }
  if (!html.includes(REV2_MARKER)) {
    fail(`${engine}: public render missing revision 2 content`);
  }
  await saveShot(gpage, engine, "public-article-1440");
  await axeAndOverflow(gpage, `${engine} public article 1440`);

  await rctx.close();
  await octx.close();
  await octx2.close();
  await gctx.close();
  await context.close();
  return { articleId, slug };
}

/* ========================================================================= */

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  if (!fs.existsSync(PNG)) throw new Error(`missing rig image ${PNG}`);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(RECIPIENT_ID)) {
    throw new Error(
      "RIG_RECIPIENT_ID must be the provisioned rig_two author UUID " +
        "(SELECT author_id FROM identity.author … for rig_two@example.test)",
    );
  }

  const meta = {};
  for (const [name, type] of [
    ["chromium", chromium],
    ["webkit", webkit],
  ]) {
    const browser = await type.launch();
    try {
      meta[name] = await runEngine(browser, name);
    } finally {
      await browser.close();
    }
  }

  const gate = consoleGate();
  const summary = {
    generatedAt: new Date().toISOString(),
    origin: ORIGIN,
    article: meta,
    screenshots: shots.length,
    axe: axeResults.map((entry) => ({
      label: entry.label,
      violations: entry.violations.length,
      blocking: entry.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
      landmark: entry.violations.filter((v) => v.id.startsWith("landmark-")),
    })),
    consoleErrors,
    httpFails,
    unavailable: unavailableTotal,
    unavailablePerEngine: SOON_COUNT,
    expectedUnavailable: SOON_COUNT * ENGINE_COUNT,
    unavailableReason: UNAVAILABLE_REASON,
    removedAiControls: REMOVED_AI_ACTS,
    gate,
    overflow: overflowResults,
    issues,
  };
  fs.writeFileSync(path.join(SHOTS, "e2e-summary.json"), JSON.stringify(summary, null, 2));

  console.log("\n=== SUMMARY ===");
  console.log("screenshots:", shots.length);
  console.log("axe checkpoints:", axeResults.length,
    "blocking:", axeResults.reduce((n, e) => n + e.violations.filter((v) => v.impact === "serious" || v.impact === "critical").length, 0),
    "landmark:", axeResults.reduce((n, e) => n + e.violations.filter((v) => v.id.startsWith("landmark-")).length, 0));
  console.log("js console/page errors:", gate.jsErrors.length);
  console.log("unexpected http failures:", gate.unexpected.length,
    gate.unexpected.length ? JSON.stringify(gate.unexpected) : "");
  console.log("expected http noise (local-rig media 503 + outsider 404):",
    httpFails.length - gate.unexpected.length);
  console.log("overflow checks:", overflowResults.length, "failed:", overflowResults.filter((o) => !o.ok).length);
  console.log(
    "unavailable controls verified disabled:",
    unavailableTotal,
    "of",
    SOON_COUNT * ENGINE_COUNT,
    `(${SOON_COUNT} per engine x ${ENGINE_COUNT} engines)`,
  );
  console.log("issues:", issues.length);
  if (gate.jsErrors.length > 0) console.log(JSON.stringify(gate.jsErrors, null, 2));
  if (
    issues.length > 0 ||
    gate.jsErrors.length > 0 ||
    gate.unexpected.length > 0 ||
    unavailableTotal !== SOON_COUNT * ENGINE_COUNT
  ) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("E2E crashed:", err);
  process.exitCode = 1;
});

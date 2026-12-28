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
const ORIGIN = "https://127.0.0.1:8788";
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
const RECIPIENT_ID = "512731d5-6b70-4b95-bdea-8460c6e05770";

const VIEWPORTS = {
  390: { width: 390, height: 844 },
  834: { width: 834, height: 1112 },
  1440: { width: 1440, height: 900 },
};
const TABS = ["file", "home", "insert", "design", "layout", "refs", "review", "view", "research"];

const issues = [];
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
 *   - the outsider's deliberate direct-slug 404 navigation.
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

async function typeBody(page) {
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
  // Caret at the end of the long paragraph first — the citation lands there
  // (inside the visible Jodit area).
  await clickDoc(page);
  await page.keyboard.press("Control+End");
  await page.keyboard.press("End");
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

async function fetchDto(request, articleId) {
  const res = await request.get(`${ORIGIN}/api/editor/articles/${articleId}`);
  if (res.status() !== 200) throw new Error(`GET dto ${res.status()}`);
  return res.json();
}

async function ownerApproveAndPublish(request, articleId) {
  const dto = await fetchDto(request, articleId);
  const version = String(dto.version);
  const approve = await request.post(`${ORIGIN}/api/editor/articles/${articleId}/approve`, {
    headers: { origin: ORIGIN, "if-match": `"${version}"`, "content-type": "application/json" },
    data: {},
  });
  if (approve.status() !== 200) throw new Error(`approve ${approve.status()}: ${await approve.text()}`);
  const publish = await request.post(`${ORIGIN}/api/editor/articles/${articleId}/publish`, {
    headers: { origin: ORIGIN, "if-match": `"${version}"`, "content-type": "application/json" },
    data: {},
  });
  if (publish.status() !== 200) throw new Error(`publish ${publish.status()}: ${await publish.text()}`);
  return publish.json();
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
  await typeBody(page);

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

  /* ---- 5. ribbon tab screenshots (every tab) ---- */
  for (const tab of TABS) {
    await selectTab(page, tab);
    await saveShot(page, engine, `editor-tab-${tab}-1440`);
  }
  await selectTab(page, "home");
  await saveShot(page, engine, "editor-publish-panel-1440");
  await axeAndOverflow(page, `${engine} editor ribbon 1440`);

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
  await clickDoc(page);
  await page.keyboard.press("Control+End");
  await page.keyboard.type(` ${REV2_MARKER} with more archive evidence words.`);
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
  await submitArticle(page, "PENDING_REVIEW"); // resubmit creates revision 2

  const secondMediaId = await page
    .locator("[data-ed-root] figure[data-ed-media]")
    .last()
    .getAttribute("data-ed-media");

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
  const burger = page.locator("[data-drawer-open]");
  if (await burger.isVisible()) {
    await burger.click();
    await page.waitForSelector("[data-drawer][data-open], #dash-drawer.open, #dash-drawer:not([hidden])", { timeout: 5000 }).catch(() => {});
    await saveShot(page, engine, "editor-390-drawer-open");
    await page.keyboard.press("Escape");
  }
  await page.setViewportSize(VIEWPORTS[1440]);

  /* ---- 14. OWNER approves + publishes ---- */
  const octx2 = await browser.newContext({ viewport: VIEWPORTS[1440], ignoreHTTPSErrors: true });
  const ownerPage = await octx2.newPage();
  watchConsole(ownerPage, `${engine}/owner`);
  await login(ownerPage, OWNER);
  await ownerApproveAndPublish(ownerPage.request, articleId);
  console.log("owner approved + published");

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
    })),
    consoleErrors,
    httpFails,
    gate,
    overflow: overflowResults,
    issues,
  };
  fs.writeFileSync(path.join(SHOTS, "e2e-summary.json"), JSON.stringify(summary, null, 2));

  console.log("\n=== SUMMARY ===");
  console.log("screenshots:", shots.length);
  console.log("axe checkpoints:", axeResults.length,
    "blocking:", axeResults.reduce((n, e) => n + e.violations.filter((v) => v.impact === "serious" || v.impact === "critical").length, 0));
  console.log("js console/page errors:", gate.jsErrors.length);
  console.log("unexpected http failures:", gate.unexpected.length,
    gate.unexpected.length ? JSON.stringify(gate.unexpected) : "");
  console.log("expected http noise (local-rig media 503 + outsider 404):",
    httpFails.length - gate.unexpected.length);
  console.log("overflow checks:", overflowResults.length, "failed:", overflowResults.filter((o) => !o.ok).length);
  console.log("issues:", issues.length);
  if (gate.jsErrors.length > 0) console.log(JSON.stringify(gate.jsErrors, null, 2));
  if (issues.length > 0 || gate.jsErrors.length > 0 || gate.unexpected.length > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error("E2E crashed:", err);
  process.exitCode = 1;
});

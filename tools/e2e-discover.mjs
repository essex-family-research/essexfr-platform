#!/usr/bin/env node
/**
 * Discover E2E rig (task 2.6 scaffolding; full matrix = task 5.1).
 *
 * Mode `mock` (default, runnable now):
 *   1. starts the in-memory mock editorial-studio Worker
 *      (`tools/discover-e2e/mock-studio`, service name
 *      `editorial-studio-preview`) on 127.0.0.1:8787
 *      (env DISCOVER_E2E_MOCK_PORT);
 *   2. starts the real platform Worker (`wrangler.preview.jsonc`) on
 *      127.0.0.1:8791 (env DISCOVER_E2E_PORT) with the local
 *      INTERNAL_BINDING_SECRET var so the EDITORIAL_STUDIO service binding
 *      resolves to the mock studio in local dev;
 *   3. drives Playwright against the real SSR/proxy/CSP and records a JSON
 *      report + screenshots in docs/evidence/discover-v2/.
 *
 * Wave 0 smoke suite (runs now):
 *   - GET /community → 200, h1 "Discover", 12 cards (first page, limit 12);
 *   - /api/discover?q=wood → contract JSON through the platform proxy
 *     (items, total, facets, featured boolean), duplicate-scalar 422,
 *     multi-facet AND forwarding;
 *   - member/public cursor isolation through the proxy (member shared item,
 *     total 6 vs 5, cross-session / cross-endpoint cursor → 400);
 *   - no horizontal overflow at 1440×900, 820×1180, 390×844, 360×800;
 *   - mobile 390px Themes picker overlay panel inside the viewport and
 *     clickable (Wave 0 dependency: Agent 1's overlay fix task 1.4 has not
 *     landed yet — a failure here is recorded as EXPECTED-FAIL, never
 *     skipped silently, and stops being expected once the fix lands).
 *
 * Full scenario matrix (task 5.1: search, legacy redirect, sorting,
 * pagination, history, no-JS, keyboard, a11y, visual regression) plugs into
 * SCENARIOS below and runs on Chromium, Firefox and WebKit (--engines=...) at
 * 1440×900 / 820×1180 / 390×844 / 360×800.
 *
 * Usage (from the platform repo root):
 *   node tools/e2e-discover.mjs --mode=mock
 *   node tools/e2e-discover.mjs --mode=mock --engines=chromium,webkit
 *   node tools/e2e-discover.mjs --mode=mock --strict   # expected-fail = exit 1
 *
 * Exit codes: 0 all non-expected smoke cases pass; 1 unexpected failure;
 * 2 setup failure (port busy, worker failed to start, browser unavailable).
 *
 * Integration mode (`--mode=integration`, task 5.2) is intentionally NOT
 * implemented yet: it needs explicit env-only targets + guardrails from
 * docs/discover-testing.md and refuses to run otherwise.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, firefox, webkit } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EVIDENCE_DIR = path.join(ROOT, "docs", "evidence", "discover-v2");
const WRANGLER_BIN = path.join(ROOT, "node_modules", ".bin", "wrangler");
const MOCK_STUDIO_CONFIG = path.join(ROOT, "tools", "discover-e2e", "mock-studio", "wrangler.toml");
const PLATFORM_CONFIG = path.join(ROOT, "wrangler.preview.jsonc");
const LOCAL_BINDING_SECRET = "local-discover-e2e-secret-0123456789abcdef";
const MEDIA_FIXTURE = path.join(ROOT, "public", "hero-thorndon.webp");

export const VIEWPORTS = [
  { id: "1440x900", width: 1440, height: 900 },
  { id: "820x1180", width: 820, height: 1180 },
  { id: "390x844", width: 390, height: 844 },
  { id: "360x800", width: 360, height: 800 },
];

const ENGINES = { chromium, firefox, webkit };

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const out = {
    mode: "mock",
    engines: ["chromium"],
    strict: false,
    suite: "smoke",
    keepOpen: false,
  };
  for (const arg of argv) {
    if (arg === "--help" || arg === "-h") out.help = true;
    else if (arg.startsWith("--mode=")) out.mode = arg.slice("--mode=".length);
    else if (arg.startsWith("--engines=")) {
      out.engines = arg
        .slice("--engines=".length)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (arg.startsWith("--suite=")) out.suite = arg.slice("--suite=".length);
    else if (arg === "--strict") out.strict = true;
    else if (arg === "--keep-open") out.keepOpen = true;
    else if (arg.startsWith("--")) throw new Error(`Unknown flag: ${arg}`);
  }
  return out;
}

function printHelp() {
  console.log(`Discover E2E rig

  node tools/e2e-discover.mjs --mode=mock [--engines=chromium,webkit] [--strict]

Flags:
  --mode=mock|integration   mock (default) or integration (not yet implemented, task 5.2)
  --engines=a,b,c           chromium (default), firefox, webkit
  --suite=smoke|full        smoke (default, wave 0) or full (task 5.1 matrix)
  --strict                  treat expected-fail Wave-0 dependency cases as failures
  --keep-open               leave both workers running after the suite (debugging)

Env:
  DISCOVER_E2E_MOCK_PORT    mock studio port (default 8787)
  DISCOVER_E2E_PORT         platform worker port (default 8791)

Evidence: docs/evidence/discover-v2/mock-e2e-report.json + screenshots.
`);
}

// ---------------------------------------------------------------------------
// Process management (tree-safe)
// ---------------------------------------------------------------------------

const activeChildren = [];

function spawnWorker(label, args, cwd, logPath) {
  const logFd = fs.openSync(logPath, "a");
  const child = spawn(WRANGLER_BIN, args, {
    cwd,
    env: {
      ...process.env,
      CI: "1",
      WRANGLER_SEND_METRICS: "false",
      NO_COLOR: "1",
      FORCE_COLOR: "0",
    },
    detached: true, // own process group so we can kill the whole wrangler tree
    stdio: ["ignore", logFd, logFd],
  });
  const entry = { label, child, logPath, exited: false, exitCode: null, signal: null };
  child.on("exit", (code, signal) => {
    entry.exited = true;
    entry.exitCode = code;
    entry.signal = signal;
  });
  activeChildren.push(entry);
  return entry;
}

function killTree(entry, signal) {
  if (!entry || entry.exited) return;
  try {
    process.kill(-entry.child.pid, signal);
  } catch {
    try {
      entry.child.kill(signal);
    } catch {
      /* already gone */
    }
  }
}

async function stopWorker(entry) {
  if (!entry || entry.exited) return;
  const exited = new Promise((resolve) => entry.child.once("exit", resolve));
  killTree(entry, "SIGTERM");
  const graceful = await Promise.race([
    exited.then(() => true),
    new Promise((resolve) => setTimeout(() => resolve(false), 5000)),
  ]);
  if (!graceful && !entry.exited) {
    killTree(entry, "SIGKILL");
    await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 3000))]);
  }
}

function killAllSync() {
  for (const entry of activeChildren) killTree(entry, "SIGKILL");
}

process.on("SIGINT", () => {
  killAllSync();
  process.exit(130);
});
process.on("SIGTERM", () => {
  killAllSync();
  process.exit(143);
});
process.on("exit", killAllSync);

function portInUse(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host });
    const done = (value) => {
      socket.destroy();
      resolve(value);
    };
    socket.setTimeout(400);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
}

async function waitForReady({ url, child, label, timeoutMs = 60000, predicate }) {
  const deadline = Date.now() + timeoutMs;
  let lastError = "";
  while (Date.now() < deadline) {
    if (child?.exited) {
      throw new Error(
        `${label} exited before becoming ready (code ${child.exitCode}, signal ${child.signal}). See log: ${child.logPath}`,
      );
    }
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
      if (res.status === 200) {
        if (!predicate) return;
        const body = await res.clone().json().catch(() => null);
        if (predicate(body, res)) return;
        lastError = `unexpected body from ${url}: ${JSON.stringify(body)?.slice(0, 200)}`;
      } else {
        lastError = `${url} answered ${res.status}`;
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
  throw new Error(`${label} not ready at ${url} within ${timeoutMs}ms (${lastError})`);
}

function logTail(file, maxChars = 3000) {
  try {
    const text = fs.readFileSync(file, "utf8");
    return text.length > maxChars ? text.slice(-maxChars) : text;
  } catch {
    return "";
  }
}

// ---------------------------------------------------------------------------
// Result recording
// ---------------------------------------------------------------------------

const results = [];
const screenshots = [];

function record(entry) {
  results.push({ screenshots: [], error: null, expectedFailure: false, ...entry });
}

async function shot(page, name) {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  const file = path.join(EVIDENCE_DIR, name);
  await page.screenshot({ path: file, fullPage: false });
  const rel = path.relative(ROOT, file).split(path.sep).join("/");
  screenshots.push(rel);
  return rel;
}

// ---------------------------------------------------------------------------
// Smoke cases (wave 0)
// ---------------------------------------------------------------------------

/**
 * Case registry. Each case: { id, viewports, engines?, run(ctx) }.
 * `ctx` = { engineName, browser, viewport, origin, platformPort, shot }.
 * Wave 0 registers the smoke cases; task 5.1 adds the full matrix.
 */
const SCENARIOS = [];

function registerScenario(scenario) {
  SCENARIOS.push(scenario);
}

registerScenario({
  id: "smoke-community-200",
  description: "GET /community 200, h1 Discover, 12 server-rendered cards",
  viewports: ["1440x900"],
  async run({ baseUrl, page, viewport, shot: takeShot }) {
    const consoleErrors = [];
    page.on("pageerror", (err) => consoleErrors.push(`pageerror: ${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(`console.error: ${msg.text()}`);
    });
    const response = await page.goto(`${baseUrl}/community`, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    if (!response || response.status() !== 200) {
      throw new Error(`GET /community status ${response?.status()}`);
    }
    const h1 = (await page.locator("h1").first().textContent())?.trim();
    if (h1 !== "Discover") throw new Error(`h1 is ${JSON.stringify(h1)}, expected "Discover"`);
    await page.waitForSelector("[data-discover-items] article.card", { timeout: 10000 });
    const cards = await page.locator("[data-discover-items] article.card").count();
    if (cards !== 12) throw new Error(`expected 12 cards on page 1, got ${cards}`);
    const errorState = await page.locator(".g-error").count();
    if (errorState !== 0) throw new Error(`unexpected error state (.g-error x${errorState})`);
    const s = await takeShot(page, `smoke-community-${viewport.id}.png`);
    if (consoleErrors.length > 0) {
      throw new Error(`console/page errors: ${consoleErrors.join(" | ")}`);
    }
    return { note: `12 cards, h1 Discover, screenshot ${s}` };
  },
});

registerScenario({
  id: "smoke-api-proxy-contract",
  description:
    "/api/discover?q=wood returns contract JSON through the platform proxy; unknown params dropped; facets endpoint shape",
  viewports: ["1440x900"],
  async run({ baseUrl, context }) {
    const api = context.request;
    const res = await api.get(`${baseUrl}/api/discover?q=wood`, { timeout: 15000 });
    if (res.status() !== 200) throw new Error(`/api/discover?q=wood status ${res.status()}`);
    const body = await res.json();
    if (!Array.isArray(body.items)) throw new Error("items is not an array");
    if (body.total !== 5) throw new Error(`expected total 5 for q=wood (public), got ${body.total}`);
    if (body.items.length !== 5) throw new Error(`expected 5 items, got ${body.items.length}`);
    if (body.nextCursor !== null) throw new Error(`expected nextCursor null, got ${body.nextCursor}`);
    if (!Array.isArray(body.facets)) throw new Error("first-page facets missing");
    const kinds = new Set(body.facets.map((f) => f.kind));
    for (const kind of ["SURNAME", "PARISH", "RECORD_TYPE", "PERIOD", "THEME"]) {
      if (!kinds.has(kind)) throw new Error(`facets missing kind ${kind}`);
    }
    for (const facet of body.facets) {
      if (
        typeof facet.kind !== "string" ||
        typeof facet.slug !== "string" ||
        typeof facet.label !== "string" ||
        typeof facet.count !== "number"
      ) {
        throw new Error(`malformed facet entry: ${JSON.stringify(facet)}`);
      }
    }
    const order = ["SURNAME", "PARISH", "RECORD_TYPE", "PERIOD", "THEME"];
    const featuredFlags = body.items.map((item) => item.featured);
    if (!featuredFlags.every((flag) => typeof flag === "boolean")) {
      throw new Error("every item must carry boolean featured");
    }
    if (featuredFlags.filter(Boolean).length !== 1) {
      throw new Error(`expected exactly one featured item in q=wood, got ${JSON.stringify(featuredFlags)}`);
    }
    if (body.items[0].featured !== true) {
      throw new Error("newest sort must put the featured item first");
    }
    for (const item of body.items) {
      const idxs = item.facets.map((f) => order.indexOf(f.kind));
      if (idxs.some((v, i) => i > 0 && v < idxs[i - 1])) {
        throw new Error(`item ${item.slug} facets not in canonical kind order`);
      }
      if (!Array.isArray(item.mediaIds)) throw new Error(`item ${item.slug} missing mediaIds`);
      if (!item.author || typeof item.author.displayName !== "string") {
        throw new Error(`item ${item.slug} missing author`);
      }
      if (typeof item.publishedAt !== "string" || typeof item.updatedAt !== "string") {
        throw new Error(`item ${item.slug} missing dates`);
      }
    }
    // Unknown params are dropped by the proxy (q still works).
    const unknown = await api.get(`${baseUrl}/api/public/discover?q=wood&debug=1&admin=true`);
    if (unknown.status() !== 200) throw new Error(`unknown-param request status ${unknown.status()}`);
    // Facet vocabulary endpoint shape (public counts only).
    const facetsRes = await api.get(`${baseUrl}/api/public/facets?kind=THEME&evil=1`);
    if (facetsRes.status() !== 200) throw new Error(`facets status ${facetsRes.status()}`);
    const facetsBody = await facetsRes.json();
    const themeEntries = facetsBody?.data?.facets;
    if (!Array.isArray(themeEntries) || themeEntries.length !== 6) {
      throw new Error(`facets endpoint expected 6 THEME entries, got ${JSON.stringify(themeEntries)?.slice(0, 120)}`);
    }
    const household = themeEntries.find((f) => f.slug === "household");
    if (!household || household.count !== 2) {
      throw new Error(`THEME household public count should be 2, got ${JSON.stringify(household)}`);
    }
    // Over-long values map to 400 invalid_cursor / 422 invalid_input in the proxy.
    const longCursor = await api.get(`${baseUrl}/api/public/discover?cursor=${"c".repeat(1025)}`);
    if (longCursor.status() !== 400) throw new Error(`over-long cursor expected 400, got ${longCursor.status()}`);
    const longQ = await api.get(`${baseUrl}/api/public/discover?q=${"x".repeat(1025)}`);
    if (longQ.status() !== 422) throw new Error(`over-long q expected 422, got ${longQ.status()}`);
    return { note: "q=wood total 5, 5 facet kinds, facets endpoint 6 THEME, over-long 400/422" };
  },
});

registerScenario({
  id: "smoke-mock-contract",
  description:
    "mock studio contract parity: multi-facet AND, zero-count disjunctive facets, validation 422, sorts, pagination, cursor binding",
  viewports: ["1440x900"],
  async run({ mockUrl, context }) {
    const api = context.request;
    const get = async (qs, extra = {}) => {
      const res = await api.get(`${mockUrl}/api/public/discover${qs ? `?${qs}` : ""}`, extra);
      return { status: res.status(), body: await res.json().catch(() => null) };
    };
    const getMember = async (qs, cookie) => {
      const res = await api.get(`${mockUrl}/api/discover${qs ? `?${qs}` : ""}`, {
        headers: { cookie },
      });
      return { status: res.status(), body: await res.json().catch(() => null) };
    };
    const expectStatus = (res, status, code, label) => {
      if (res.status !== status) {
        throw new Error(`${label}: expected ${status}, got ${res.status} ${JSON.stringify(res.body)?.slice(0, 160)}`);
      }
      if (code && res.body?.error?.code !== code) {
        throw new Error(`${label}: expected error code ${code}, got ${JSON.stringify(res.body)}`);
      }
    };
    const hasFacet = (item, kind, slug) =>
      item.facets.some((f) => f.kind === kind && f.slug === slug);

    // Multi-facet AND (direct mock; the platform proxy forwards repeated
    // facets only after Agent 1 wires src/discovery/proxy.ts — see the
    // expected-fail proxy case below).
    const multi = await get("facet=PARISH:hutton&facet=THEME:household");
    expectStatus(multi, 200, null, "multi-facet AND");
    if (multi.body.total !== 1) throw new Error(`multi-facet AND total ${multi.body.total}, expected 1`);
    for (const item of multi.body.items) {
      if (!hasFacet(item, "PARISH", "hutton") || !hasFacet(item, "THEME", "household")) {
        throw new Error(`item ${item.slug} does not carry both selected facets`);
      }
    }

    // Disjunctive counts (own kind excluded), zero counts and complete
    // vocabulary (28 entries: 6+6+6+4+6).
    const dis = await get("q=wood&facet=SURNAME:wood&facet=PARISH:thorndon");
    expectStatus(dis, 200, null, "disjunctive facets");
    if (dis.body.total !== 1) throw new Error(`q=wood+wood+thorndon total ${dis.body.total}, expected 1`);
    if (dis.body.facets.length !== 28) throw new Error(`expected complete vocabulary 28, got ${dis.body.facets.length}`);
    const kindCount = (kind) => dis.body.facets.filter((f) => f.kind === kind).length;
    for (const [kind, n] of [["SURNAME", 6], ["PARISH", 6], ["RECORD_TYPE", 6], ["PERIOD", 4], ["THEME", 6]]) {
      if (kindCount(kind) !== n) throw new Error(`facet kind ${kind} expected ${n} entries, got ${kindCount(kind)}`);
    }
    const findFacet = (kind, slug) => dis.body.facets.find((f) => f.kind === kind && f.slug === slug);
    // SURNAME ignores own selection (SURNAME:wood): counts q=wood + PARISH:thorndon → Wood 1, Petre 1, others 0.
    if (findFacet("SURNAME", "wood")?.count !== 1) throw new Error("SURNAME:wood disjunctive count should be 1");
    if (findFacet("SURNAME", "petre")?.count !== 1) throw new Error("SURNAME:petre disjunctive count should be 1");
    if (findFacet("SURNAME", "turner")?.count !== 0) throw new Error("zero-count option SURNAME:turner should be present with 0");
    // PARISH ignores own selection (PARISH:thorndon): counts q=wood + SURNAME:wood → thorndon 1, hutton 2, billericay 1.
    if (findFacet("PARISH", "hutton")?.count !== 2) throw new Error("PARISH:hutton disjunctive count should be 2");
    if (findFacet("PARISH", "thorndon")?.count !== 1) throw new Error("selected PARISH:thorndon should stay present with count 1");

    // Unknown well-formed slug → 200 empty, total 0, full vocabulary, slug absent.
    const nowhere = await get("facet=PARISH:nowhere");
    expectStatus(nowhere, 200, null, "unknown slug");
    if (nowhere.body.total !== 0 || nowhere.body.items.length !== 0 || nowhere.body.nextCursor !== null) {
      throw new Error("unknown slug should yield items [], total 0, nextCursor null");
    }
    if (nowhere.body.facets.length !== 28) throw new Error("unknown slug must still return the full vocabulary");
    if (nowhere.body.facets.some((f) => f.slug === "nowhere")) {
      throw new Error("unknown selected slug must not be an option in facets");
    }

    // Validation → 422 invalid_input, no query executed.
    const invalidCases = [
      ["q=wood&q=turner", "duplicate q"],
      ["sort=oldest&sort=newest", "duplicate sort"],
      ["facet=PARISH", "facet without colon"],
      ["facet=parish:thorndon", "lowercase kind"],
      ["facet=PARISH:Thorndon", "uppercase slug"],
      ["facet=PARISH:thorndon&facet=PARISH:hutton", "duplicate facet kind"],
      ["facet=SURNAME:wood&facet=PARISH:thorndon&facet=RECORD_TYPE:probate&facet=PERIOD:1650-1700&facet=THEME:probate&facet=SURNAME:turner", "six facets"],
      ["kind=SURNAME&facet=wood&facet=PARISH:thorndon", "mixing kind with facet list"],
      ["kind=THEME&facet=THEME:probate", "mixing kind with colon facet"],
      ["sort=bogus", "unsupported sort"],
      ["sort=relevance", "relevance without q"],
      ["sort=relevance&q=%20%20%20", "relevance with whitespace q"],
      ["kind=NOPE", "unknown kind-only"],
    ];
    for (const [qs, label] of invalidCases) {
      const res = await get(qs);
      expectStatus(res, 422, "invalid_input", label);
    }

    // Legacy pair equivalence + kind-only.
    const legacy = await get("kind=THEME&facet=probate&sort=newest");
    const modern = await get("facet=THEME:probate&sort=newest");
    expectStatus(legacy, 200, null, "legacy pair");
    expectStatus(modern, 200, null, "modern facet");
    if (legacy.body.total !== modern.body.total) throw new Error("legacy pair total differs from modern facet");
    const legacySlugs = legacy.body.items.map((i) => i.slug).join(",");
    const modernSlugs = modern.body.items.map((i) => i.slug).join(",");
    if (legacySlugs !== modernSlugs) throw new Error("legacy pair order differs from modern facet");
    const kindOnly = await get("kind=PARISH");
    expectStatus(kindOnly, 200, null, "kind-only");
    if (kindOnly.body.total !== 18) throw new Error(`kind-only PARISH total ${kindOnly.body.total}, expected 18`);
    if (!kindOnly.body.items.every((i) => i.facets.some((f) => f.kind === "PARISH"))) {
      throw new Error("kind-only PARISH returned an item without a PARISH facet");
    }

    // Sorts: relevance requires q (done above); featured promoted only in newest.
    const newest = await get("limit=1&sort=newest");
    if (newest.body.items[0]?.slug !== "wood-thorndon-probate-inventories") {
      throw new Error(`newest first should be featured item, got ${newest.body.items[0]?.slug}`);
    }
    const oldest = await get("limit=1&sort=oldest");
    if (oldest.body.items[0]?.slug !== "mildmay-billericay-fragment") {
      throw new Error(`oldest first should be 2026-10-01 item, got ${oldest.body.items[0]?.slug}`);
    }
    const title = await get("limit=1&sort=title");
    if (title.body.items[0]?.slug !== "mildmay-thorndon-map") {
      throw new Error(`title first should be "A map of Mildmay...", got ${title.body.items[0]?.slug}`);
    }
    const relevance = await get("q=wood&sort=relevance");
    expectStatus(relevance, 200, null, "relevance sort");
    if (relevance.body.items.length !== 5) throw new Error("relevance sort should keep all 5 q=wood items");
    if (relevance.body.items[0]?.slug !== "wood-thorndon-probate-inventories") {
      throw new Error(`relevance first unexpected: ${relevance.body.items[0]?.slug}`);
    }

    // Pagination: 18 items, limit 12 → page 1 (12, facets) + page 2 (6, no facets).
    const p1 = await get("limit=12");
    expectStatus(p1, 200, null, "page 1");
    if (p1.body.items.length !== 12 || p1.body.total !== 18 || !p1.body.nextCursor) {
      throw new Error(`page 1 expected 12 items/total 18/cursor, got ${p1.body.items.length}/${p1.body.total}/${p1.body.nextCursor}`);
    }
    const p2 = await get(`limit=12&cursor=${encodeURIComponent(p1.body.nextCursor)}`);
    expectStatus(p2, 200, null, "page 2");
    if (p2.body.items.length !== 6 || p2.body.total !== 18 || p2.body.nextCursor !== null) {
      throw new Error(`page 2 expected 6 items/total 18/null cursor, got ${p2.body.items.length}/${p2.body.total}/${p2.body.nextCursor}`);
    }
    if (p2.body.facets !== undefined) throw new Error("cursor page must omit facets");

    // Tie-safe walking on every sort: each article once.
    for (const sort of ["newest", "oldest", "title", "relevance"]) {
      const qs = sort === "relevance" ? `q=wood&sort=relevance&limit=2` : `sort=${sort}&limit=5`;
      const seen = [];
      let cursor = null;
      let guard = 0;
      do {
        const q = cursor ? `${qs}&cursor=${encodeURIComponent(cursor)}` : qs;
        const res = await get(q);
        expectStatus(res, 200, null, `walk ${sort}`);
        seen.push(...res.body.items.map((i) => i.slug));
        cursor = res.body.nextCursor;
        guard += 1;
      } while (cursor && guard < 20);
      const expectedTotal = sort === "relevance" ? 5 : 18;
      if (seen.length !== expectedTotal || new Set(seen).size !== expectedTotal) {
        throw new Error(`walk ${sort}: expected ${expectedTotal} unique items, got ${seen.length} (${new Set(seen).size} unique)`);
      }
    }

    // Cursor binding: changed criteria / garbage / cross-endpoint / cross-session → 400.
    const c1 = (await get("limit=2")).body.nextCursor;
    expectStatus(await get(`limit=2&sort=oldest&cursor=${encodeURIComponent(c1)}`), 400, "invalid_cursor", "cursor changed sort");
    expectStatus(await get(`limit=2&facet=PARISH:hutton&cursor=${encodeURIComponent(c1)}`), 400, "invalid_cursor", "cursor changed facets");
    expectStatus(await get("cursor=garbage"), 400, "invalid_cursor", "garbage cursor");
    expectStatus(await getMember(`cursor=${encodeURIComponent(c1)}`, "essexfr.session_token=mock-member-a"), 400, "invalid_cursor", "public cursor on member");

    // Member feed: shared null-date item + total 6 for q=wood; public total 5.
    const memWood = await getMember("q=wood", "essexfr.session_token=mock-member-a");
    expectStatus(memWood, 200, null, "member q=wood");
    if (memWood.body.total !== 6) throw new Error(`member q=wood total ${memWood.body.total}, expected 6`);
    const shared = memWood.body.items.find((i) => i.sharedBy);
    if (!shared || shared.publishedAt !== null || shared.featured !== false) {
      throw new Error("member shared item must have sharedBy, publishedAt null, featured false");
    }
    const memCursor = (await getMember("limit=2", "essexfr.session_token=mock-member-a")).body.nextCursor;
    expectStatus(
      await getMember(`limit=2&cursor=${encodeURIComponent(memCursor)}`, "essexfr.session_token=mock-member-b"),
      400,
      "invalid_cursor",
      "member B replaying member A cursor",
    );
    expectStatus(
      await get(`limit=2&cursor=${encodeURIComponent(memCursor)}`),
      400,
      "invalid_cursor",
      "member cursor on public endpoint",
    );

    return { note: "multi-facet AND, disjunctive/zero-count facets, 13 invalid cases 422, sorts, pagination, tie walks, cursor binding, member shared item" };
  },
});

registerScenario({
  id: "smoke-proxy-extended-forwarding",
  description:
    "platform proxy forwards repeated facet + preserves duplicate scalars (requires src/discovery/proxy.ts wired in src/app.ts)",
  viewports: ["1440x900"],
  wave0Dependency:
    "Proxy helper wiring into src/app.ts (task 1.5, Agent 1 — Wave 1, not merged in Wave 0)",
  async run({ baseUrl, context }) {
    const api = context.request;
    const multi = await api.get(
      `${baseUrl}/api/public/discover?facet=PARISH:hutton&facet=THEME:household`,
    );
    if (multi.status() !== 200) throw new Error(`multi-facet status ${multi.status()}`);
    const body = await multi.json();
    if (body.total !== 1) throw new Error(`proxy forwarded only ${body.total === 0 ? "some" : "wrong"} facets (total ${body.total}, expected 1)`);
    for (const item of body.items) {
      const has = (kind, slug) => item.facets.some((f) => f.kind === kind && f.slug === slug);
      if (!has("PARISH", "hutton") || !has("THEME", "household")) {
        throw new Error(`item ${item.slug} does not carry both selected facets through the proxy`);
      }
    }
    for (const qs of ["q=wood&q=turner", "sort=oldest&sort=newest"]) {
      const dup = await api.get(`${baseUrl}/api/public/discover?${qs}`);
      if (dup.status() !== 422) throw new Error(`duplicate ${qs} expected 422, got ${dup.status()}`);
    }
    return { note: "repeated facet AND + duplicate scalar 422 forwarded through the proxy" };
  },
});

registerScenario({
  id: "smoke-member-cursor-isolation",
  description:
    "member /api/discover cookie forwarding, shared item + total 6, cursor isolation across sessions/endpoints",
  viewports: ["1440x900"],
  async run({ baseUrl, context }) {
    const api = context.request;
    const memberA = { cookie: "essexfr.session_token=mock-member-a" };
    const memberB = { cookie: "essexfr.session_token=mock-member-b" };

    const pub = await api.get(`${baseUrl}/api/public/discover?q=wood`);
    const pubBody = await pub.json();
    if (pubBody.total !== 5) throw new Error(`public q=wood total ${pubBody.total}, expected 5`);

    const mem = await api.get(`${baseUrl}/api/discover?q=wood`, { headers: memberA });
    if (mem.status() !== 200) throw new Error(`member q=wood status ${mem.status()}`);
    const memBody = await mem.json();
    if (memBody.total !== 6) throw new Error(`member q=wood total ${memBody.total}, expected 6`);
    const shared = memBody.items.find((item) => item.sharedBy);
    if (!shared) throw new Error("member feed missing shared item with sharedBy");
    if (shared.publishedAt !== null) throw new Error("shared item publishedAt should be null");
    if (shared.featured !== false) throw new Error("shared item featured should be false");

    // Member cursor (limit=2) on page 2.
    const page1 = await api.get(`${baseUrl}/api/discover?limit=2`, { headers: memberA });
    const page1Body = await page1.json();
    if (!page1Body.nextCursor) throw new Error("member limit=2 missing nextCursor");
    const cursor = page1Body.nextCursor;

    const contA = await api.get(
      `${baseUrl}/api/discover?limit=2&cursor=${encodeURIComponent(cursor)}`,
      { headers: memberA },
    );
    if (contA.status() !== 200) throw new Error(`member A cursor status ${contA.status()}`);
    const contABody = await contA.json();
    if (contABody.items.length !== 2) throw new Error("member A cursor page should return 2 items");
    if (contABody.facets !== undefined) throw new Error("cursor page must omit facets");

    const crossSession = await api.get(
      `${baseUrl}/api/discover?limit=2&cursor=${encodeURIComponent(cursor)}`,
      { headers: memberB },
    );
    if (crossSession.status() !== 400) {
      throw new Error(`member B replaying A's cursor expected 400, got ${crossSession.status()}`);
    }
    const crossBody = await crossSession.json();
    if (crossBody?.error?.code !== "invalid_cursor") {
      throw new Error(`cross-session error code ${JSON.stringify(crossBody)}`);
    }

    const crossEndpoint = await api.get(
      `${baseUrl}/api/public/discover?limit=2&cursor=${encodeURIComponent(cursor)}`,
    );
    if (crossEndpoint.status() !== 400) {
      throw new Error(`public endpoint replaying member cursor expected 400, got ${crossEndpoint.status()}`);
    }

    // Public cursor replayed on member endpoint → 400.
    const pubPage1 = await api.get(`${baseUrl}/api/public/discover?limit=2`);
    const pubCursor = (await pubPage1.json()).nextCursor;
    if (!pubCursor) throw new Error("public limit=2 missing nextCursor");
    const pubOnMember = await api.get(
      `${baseUrl}/api/discover?limit=2&cursor=${encodeURIComponent(pubCursor)}`,
      { headers: memberA },
    );
    if (pubOnMember.status() !== 400) {
      throw new Error(`member endpoint replaying public cursor expected 400, got ${pubOnMember.status()}`);
    }
    return { note: "member total 6 (shared null-date item), public total 5, cursor isolation 400" };
  },
});

registerScenario({
  id: "smoke-no-overflow",
  description: "no horizontal overflow at 1440/820/390/360 on /community",
  viewports: VIEWPORTS.map((v) => v.id),
  async run({ baseUrl, page, viewport }) {
    const response = await page.goto(`${baseUrl}/community`, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    if (!response || response.status() !== 200) {
      throw new Error(`GET /community status ${response?.status()}`);
    }
    await page.waitForSelector("[data-discover-items] article.card", { timeout: 10000 });
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    if (metrics.scrollWidth > metrics.innerWidth + 1) {
      throw new Error(
        `horizontal overflow at ${viewport.id}: scrollWidth ${metrics.scrollWidth} > innerWidth ${metrics.innerWidth}`,
      );
    }
    return { note: `scrollWidth ${metrics.scrollWidth} <= innerWidth ${metrics.innerWidth}` };
  },
});

/**
 * Wave-0 dependency case: the current Themes menu lives inside `.chips`
 * (overflow + mask) and is clipped on mobile; Agent 1's overlay fix (task 1.4)
 * moves pickers to the top layer. Until that lands this case is recorded as
 * EXPECTED-FAIL (never skipped); once the fix lands it must pass.
 */
registerScenario({
  id: "smoke-mobile-themes-overlay",
  description: "390px: Themes picker panel wholly inside the viewport and an option is clickable",
  viewports: ["390x844"],
  wave0Dependency: "Mobile overlay fix (task 1.4, Agent 1 — not yet merged in Wave 0)",
  async run({ baseUrl, page, viewport, shot: takeShot }) {
    const response = await page.goto(`${baseUrl}/community`, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    if (!response || response.status() !== 200) {
      throw new Error(`GET /community status ${response?.status()}`);
    }
    await page.waitForSelector("[data-discover-items] article.card", { timeout: 10000 });

    // Locate the Themes trigger across the current markup (`details.g-themes
    // summary`) and the upcoming overlay markup (data-* / ARIA label).
    const triggerCandidates = [
      '[data-discover-picker="THEME"] [data-discover-picker-trigger]',
      'button[aria-label="Filter by theme"]',
      '[data-discover-picker="THEME"] button',
      "details.g-themes summary",
      'summary:has-text("Themes")',
      'button:has-text("Themes")',
    ];
    let trigger = null;
    for (const selector of triggerCandidates) {
      const loc = page.locator(selector).first();
      if ((await loc.count()) > 0 && (await loc.isVisible().catch(() => false))) {
        trigger = loc;
        break;
      }
    }
    if (!trigger) throw new Error("Themes picker trigger not found");

    await trigger.click({ timeout: 5000 });
    await page.waitForTimeout(350);

    const panelCandidates = [
      '[data-discover-picker-panel="THEME"]',
      "[data-picker-panel]",
      ".g-themes-menu",
      '[role="dialog"]',
      "[popover]",
    ];
    let panel = null;
    for (const selector of panelCandidates) {
      const loc = page.locator(selector).first();
      if ((await loc.count()) > 0 && (await loc.isVisible().catch(() => false))) {
        panel = loc;
        break;
      }
    }
    if (!panel) throw new Error("Themes picker panel not visible after opening");

    const box = await panel.boundingBox();
    if (!box) throw new Error("Themes picker panel has no bounding box");
    const vw = viewport.width;
    const vh = viewport.height;
    const inViewport =
      box.width > 0 &&
      box.height > 0 &&
      box.x >= -1 &&
      box.y >= -1 &&
      box.x + box.width <= vw + 1 &&
      box.y + box.height <= vh + 1;
    if (!inViewport) {
      throw new Error(
        `Themes panel outside viewport: box ${JSON.stringify(box)} vs ${vw}x${vh}`,
      );
    }

    const option = panel.locator("a, button, [role='option']").first();
    if ((await option.count()) === 0 || !(await option.isVisible())) {
      throw new Error("Themes panel has no visible option");
    }
    const optionBox = await option.boundingBox();
    if (!optionBox) throw new Error("Themes option has no bounding box");
    const cx = optionBox.x + optionBox.width / 2;
    const cy = optionBox.y + optionBox.height / 2;
    const hit = await page.evaluate(
      ({ x, y }) => {
        const el = document.elementFromPoint(x, y);
        if (!el) return null;
        const panelEl = el.closest(
          '.g-themes-menu, [data-discover-picker-panel], [data-picker-panel], [role="dialog"], [popover]',
        );
        return { tag: el.tagName, text: (el.textContent || "").trim().slice(0, 60), inPanel: Boolean(panelEl) };
      },
      { x: cx, y: cy },
    );
    if (!hit || !hit.inPanel) {
      throw new Error(`Themes option is covered/clipped at its centre: ${JSON.stringify(hit)}`);
    }

    const s = await takeShot(page, `themes-overlay-${viewport.id}.png`);
    // Really click the option: the panel must be interactive, not just painted.
    await Promise.all([
      page.waitForLoadState("domcontentloaded", { timeout: 8000 }).catch(() => {}),
      option.click({ timeout: 5000 }),
    ]);
    await page.waitForTimeout(400);
    return {
      note: `panel box ${Math.round(box.x)},${Math.round(box.y)} ${Math.round(box.width)}x${Math.round(box.height)} inside ${vw}x${vh}; clicked "${hit.text}" (${s})`,
    };
  },
});

// Full matrix placeholder: task 5.1 registers additional scenarios here
// (search, legacy 301, validation, sorting, pagination, history, no-JS,
// keyboard, a11y, visual regression) on all engines/viewports.
const FULL_SUITE_SCENARIOS = [
  "search-and-validation",
  "legacy-301",
  "multi-facet-filtering",
  "sorting-across-pages",
  "pagination-load-more",
  "history-back-forward-reload",
  "expired-cursor-prefix-restore",
  "mobile-dropdown-native-and-fallback",
  "keyboard-navigation",
  "a11y-axe-and-contrast-timestamps",
  "reduced-motion",
  "no-js-including-cursor-upgrade",
  "visual-regression",
];

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function runMockMode(args) {
  const mockPort = Number(process.env.DISCOVER_E2E_MOCK_PORT ?? "8787");
  const platformPort = Number(process.env.DISCOVER_E2E_PORT ?? "8791");
  const platformUrl = `http://127.0.0.1:${platformPort}`;
  const mockUrl = `http://127.0.0.1:${mockPort}`;

  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "discover-e2e-"));
  const mockLog = path.join(tmpDir, "mock-studio.log");
  const platformLog = path.join(tmpDir, "platform.log");

  for (const [label, port] of [
    ["mock studio", mockPort],
    ["platform", platformPort],
  ]) {
    if (await portInUse(port)) {
      throw new Error(
        `${label} port ${port} is already in use; stop the process or set DISCOVER_E2E_${label === "platform" ? "" : "MOCK_"}PORT`,
      );
    }
  }
  if (!fs.existsSync(WRANGLER_BIN)) throw new Error(`wrangler not found at ${WRANGLER_BIN} (run pnpm install)`);
  if (!fs.existsSync(MEDIA_FIXTURE)) throw new Error(`media fixture missing: ${MEDIA_FIXTURE}`);

  const mockWorker = spawnWorker(
    "mock-studio",
    [
      "dev",
      "--config",
      MOCK_STUDIO_CONFIG,
      "--port",
      String(mockPort),
      "--ip",
      "127.0.0.1",
      "--local",
      "--inspector-port",
      String(mockPort + 10000),
      "--persist-to",
      path.join(tmpDir, "mock-state"),
      "--show-interactive-dev-session=false",
    ],
    ROOT,
    mockLog,
  );

  const platformWorker = spawnWorker(
    "platform",
    [
      "dev",
      "--config",
      PLATFORM_CONFIG,
      "--port",
      String(platformPort),
      "--ip",
      "127.0.0.1",
      "--local",
      "--inspector-port",
      String(platformPort + 10000),
      "--persist-to",
      path.join(tmpDir, "platform-state"),
      "--var",
      `INTERNAL_BINDING_SECRET:${LOCAL_BINDING_SECRET}`,
      "--show-interactive-dev-session=false",
    ],
    ROOT,
    platformLog,
  );

  const report = {
    generatedAt: new Date().toISOString(),
    mode: "mock",
    suite: args.suite,
    runId: path.basename(tmpDir),
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    engines: [],
    viewports: VIEWPORTS,
    targets: { platform: platformUrl, mockStudio: mockUrl },
    summary: { total: 0, passed: 0, failed: 0, expectedFailed: 0, skipped: 0 },
    cases: [],
    screenshots: [],
    knownWave0Dependencies: [
      "Mobile overlay fix (task 1.4, Agent 1 — not yet merged in Wave 0): smoke-mobile-themes-overlay may fail until pickers render in the top layer.",
      "Proxy helper wiring into src/app.ts (task 1.5, Agent 1 — Wave 1, not merged in Wave 0): smoke-proxy-extended-forwarding may fail until the route uses src/discovery/proxy.ts.",
    ],
    fullSuitePending: FULL_SUITE_SCENARIOS,
    logs: { mockStudio: mockLog, platform: platformLog, tmpDir },
  };

  let browsers = [];
  let exitCode = 0;
  try {
    await waitForReady({
      url: `${mockUrl}/health`,
      child: mockWorker,
      label: "mock studio",
      predicate: (body) => body?.status === "ok",
    });
    await waitForReady({ url: `${platformUrl}/health`, child: platformWorker, label: "platform" });
    // The service binding resolves through wrangler's local dev registry;
    // wait until the platform can reach the mock studio through it.
    await waitForReady({
      url: `${platformUrl}/api/public/discover?limit=1`,
      child: platformWorker,
      label: "platform → mock studio service binding",
      timeoutMs: 60000,
      predicate: (body) => Array.isArray(body?.items) && body.items.length === 1,
    });

    const mediaBody = fs.readFileSync(MEDIA_FIXTURE);
    const suiteScenarios =
      args.suite === "full" ? SCENARIOS : SCENARIOS; // full matrix registers here in task 5.1

    for (const engineName of args.engines) {
      const engineType = ENGINES[engineName];
      if (!engineType) {
        report.engines.push({ name: engineName, available: false, version: null, error: "unknown engine" });
        exitCode = Math.max(exitCode, 2);
        continue;
      }
      let browser;
      try {
        browser = await engineType.launch({ headless: true });
        report.engines.push({ name: engineName, available: true, version: browser.version(), error: null });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        report.engines.push({ name: engineName, available: false, version: null, error: message });
        console.error(`[engine ${engineName}] unavailable: ${message.split("\n")[0]}`);
        if (engineName === "chromium") {
          throw new Error(`Chromium failed to launch: ${message}`);
        }
        // e.g. Firefox binary not installed locally: reported loudly (non-zero
        // setup exit), never silently skipped. Run `pnpm exec playwright install firefox`.
        exitCode = Math.max(exitCode, 2);
        continue;
      }
      browsers.push(browser);

      for (const scenario of suiteScenarios) {
        for (const viewport of VIEWPORTS.filter((v) => scenario.viewports.includes(v.id))) {
          if (scenario.engines && !scenario.engines.includes(engineName)) continue;
          const started = Date.now();
          const context = await browser.newContext({
            viewport: { width: viewport.width, height: viewport.height },
            reducedMotion: "no-preference",
            locale: "en-GB",
          });
          // Deterministic local media for every /media/** request.
          await context.route("**/media/**", (route) =>
            route.fulfill({
              status: 200,
              contentType: "image/webp",
              body: mediaBody,
            }),
          );
          const page = await context.newPage();
          const caseShots = [];
          try {
            const note = await scenario.run({
              baseUrl: platformUrl,
              origin: platformUrl,
              context,
              page,
              browser,
              engineName,
              viewport,
              platformPort,
              mockUrl,
              shot: async (p, name) => {
                const rel = await shot(p, name);
                caseShots.push(rel);
                return rel;
              },
            });
            record({
              id: scenario.id,
              engine: engineName,
              viewport: viewport.id,
              status: "pass",
              expectedFailure: false,
              error: null,
              note: typeof note === "string" ? note : note?.note ?? null,
              durationMs: Date.now() - started,
              screenshots: caseShots,
            });
          } catch (err) {
            const message = err instanceof Error ? err.message.split("\n")[0] : String(err);
            // Wave 0 dependency: record as EXPECTED-FAIL (not skipped, not
            // silently ignored). Once Agent 1's overlay fix lands the same
            // case must pass; no code change is needed here.
            const expected = Boolean(scenario.wave0Dependency);
            try {
              if (!page.isClosed()) {
                const name = `${expected ? "expected-fail" : "fail"}-${scenario.id}-${viewport.id}.png`;
                caseShots.push(await shot(page, name));
              }
            } catch {
              /* screenshot is best-effort evidence */
            }
            record({
              id: scenario.id,
              engine: engineName,
              viewport: viewport.id,
              status: expected ? "expected-fail" : "fail",
              expectedFailure: expected,
              dependency: scenario.wave0Dependency ?? null,
              error: message,
              durationMs: Date.now() - started,
              screenshots: caseShots,
            });
          } finally {
            await context.close().catch(() => {});
          }
        }
      }
    }
  } catch (err) {
    exitCode = 2;
    report.setupError = err instanceof Error ? err.message : String(err);
    report.workerLogTail = {
      mockStudio: logTail(mockLog),
      platform: logTail(platformLog),
    };
    console.error(`[setup] ${report.setupError}`);
  } finally {
    for (const browser of browsers) await browser.close().catch(() => {});
    if (!args.keepOpen) {
      await stopWorker(platformWorker);
      await stopWorker(mockWorker);
    }
    report.generatedAt = new Date().toISOString();
    report.summary = {
      total: results.length,
      passed: results.filter((r) => r.status === "pass").length,
      failed: results.filter((r) => r.status === "fail").length,
      expectedFailed: results.filter((r) => r.status === "expected-fail").length,
      skipped: 0,
    };
    report.cases = results;
    report.screenshots = [...new Set(screenshots)];
    report.completedAt = new Date().toISOString();
    fs.writeFileSync(
      path.join(EVIDENCE_DIR, "mock-e2e-report.json"),
      `${JSON.stringify(report, null, 2)}\n`,
    );
    if (exitCode === 0) {
      if (report.summary.failed > 0) exitCode = 1;
      if (args.strict && report.summary.expectedFailed > 0) exitCode = 1;
    }
    if (!args.keepOpen) {
      // Keep no temp artifacts beyond logs referenced by the report.
      try {
        fs.rmSync(path.join(tmpDir, "mock-state"), { recursive: true, force: true });
        fs.rmSync(path.join(tmpDir, "platform-state"), { recursive: true, force: true });
      } catch {
        /* best effort */
      }
    }
  }

  // Console summary.
  for (const c of report.cases) {
    const tag =
      c.status === "pass" ? "PASS" : c.status === "expected-fail" ? "EXPECTED-FAIL" : "FAIL";
    console.log(`[${tag}] ${c.id} @ ${c.viewport} (${c.engine}) ${c.durationMs}ms${c.error ? ` — ${c.error}` : ""}`);
  }
  if (report.setupError) console.error(`Setup error: ${report.setupError}`);
  console.log(
    `Summary: ${report.summary.passed} passed, ${report.summary.failed} failed, ${report.summary.expectedFailed} expected-fail, ${report.summary.skipped} skipped`,
  );
  for (const e of report.engines) {
    console.log(`Engine ${e.name}: ${e.available ? `v${e.version}` : `unavailable (${e.error?.split("\n")[0]})`}`);
  }
  console.log(`Report: ${path.relative(ROOT, path.join(EVIDENCE_DIR, "mock-e2e-report.json"))}`);
  return { exitCode, report };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return 0;
  }
  if (args.mode === "mock") {
    const { exitCode } = await runMockMode(args);
    return exitCode;
  }
  if (args.mode === "integration") {
    console.error(
      "Integration mode is not implemented yet (task 5.2, see docs/discover-testing.md guardrails). Refusing to run.",
    );
    return 2;
  }
  console.error(`Unknown mode: ${args.mode}`);
  return 2;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main()
    .then((code) => {
      process.exitCode = code;
      // Let stdio flush, then exit; killAllSync on exit handles leftovers.
      setTimeout(() => process.exit(code), 100).unref();
    })
    .catch((err) => {
      console.error(err);
      killAllSync();
      process.exit(2);
    });
}

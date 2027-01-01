#!/usr/bin/env node
/**
 * Discover E2E rig (tasks 2.6, 5.1, 5.2).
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
 *   3. drives Playwright against the real SSR/proxy/CSP on Chromium, Firefox
 *      and WebKit (`--engines=chromium,firefox,webkit`) at 1440×900,
 *      820×1180, 390×844 and 360×800, and records a JSON report, screenshots
 *      and visual-regression evidence in docs/evidence/discover-v2/.
 *
 * Suites:
 *   --suite=full (default)  smoke cases + the full task 5.1 scenario matrix
 *                           (tools/discover-e2e/scenarios/{smoke,full,visual}.mjs)
 *   --suite=smoke           Wave 0 smoke cases only
 *
 * Expected-fail registry (never silent skips): scenarios that depend on a
 * Wave 1 lane declare `requires: [capability]`. After the workers start the
 * rig probes the running platform for each capability (`core`: legacy 301 and
 * canonical criteria; `proxyExtended`: repeated-facet forwarding through the
 * proxy; `filters`: heading/sort/active-filters/pickers hooks; `cards`: card
 * hook contract). A failing scenario whose required capability is absent is
 * recorded as `expected-fail` with the missing capability and dependency;
 * once the capability exists the SAME scenario must pass or it is a real
 * `fail`. `--strict` turns any remaining expected-fail into exit code 1.
 *
 * Visual regression: baselines live in
 * docs/evidence/discover-v2/baselines/<engine>/<viewport>-<state>.png with
 * manifest.json (tolerance 0.2% differing pixels). Regenerate after Wave 1
 * lands and re-run to prove repeatability:
 *   node tools/e2e-discover.mjs --mode=mock --suite=full \
 *     --engines=chromium,firefox,webkit --update-baselines
 *
 * Mode `integration` (task 5.2): real platform + studio + allowed Neon
 * development branch, env-only configuration with guardrails; refuses
 * cleanly with exit code 2 before any write when configuration is missing/
 * unsafe (see docs/discover-testing.md §7; tools/discover-e2e/integration.mjs).
 *
 * Usage (from the platform repo root):
 *   node tools/e2e-discover.mjs --mode=mock
 *   node tools/e2e-discover.mjs --mode=mock --suite=full --engines=chromium,firefox,webkit
 *   node tools/e2e-discover.mjs --mode=mock --suite=smoke --engines=chromium,webkit
 *   node tools/e2e-discover.mjs --mode=mock --strict
 *   node tools/e2e-discover.mjs --mode=mock --suite=full --update-baselines
 *   node tools/e2e-discover.mjs --mode=integration
 *
 * Exit codes: 0 all non-expected cases pass; 1 unexpected failure; 2 setup
 * failure / integration refusal / integration preflight failure; 4 integration
 * cleanup failure. With --strict, expected-fail cases also exit 1.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, firefox, webkit } from "playwright";
import { DEFAULT_VISUAL_TOLERANCE, comparePngBuffers } from "./discover-e2e/png-compare.mjs";
import { registerSmokeScenarios } from "./discover-e2e/scenarios/smoke.mjs";
import { registerFullScenarios } from "./discover-e2e/scenarios/full.mjs";
import { registerVisualScenarios } from "./discover-e2e/scenarios/visual.mjs";
import { runIntegrationCli } from "./discover-e2e/integration.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EVIDENCE_DIR = path.join(ROOT, "docs", "evidence", "discover-v2");
const BASELINES_DIR = path.join(EVIDENCE_DIR, "baselines");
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

const FULL_SUITE_GROUPS = [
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
  "card-navigation",
  "visual-regression",
];

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const out = {
    mode: "mock",
    engines: ["chromium"],
    strict: false,
    suite: "full",
    keepOpen: false,
    updateBaselines: false,
    reportDir: null,
    only: [],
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
    else if (arg.startsWith("--report-dir=")) out.reportDir = arg.slice("--report-dir=".length);
    else if (arg.startsWith("--scenario=")) {
      out.only = arg
        .slice("--scenario=".length)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }
    else if (arg === "--strict") out.strict = true;
    else if (arg === "--keep-open") out.keepOpen = true;
    else if (arg === "--update-baselines") out.updateBaselines = true;
    else if (arg.startsWith("--")) throw new Error(`Unknown flag: ${arg}`);
  }
  return out;
}

function printHelp() {
  console.log(`Discover E2E rig

  node tools/e2e-discover.mjs --mode=mock [--suite=full|smoke] [--engines=chromium,firefox,webkit] [--strict]
  node tools/e2e-discover.mjs --mode=mock --suite=full --update-baselines
  node tools/e2e-discover.mjs --mode=integration

Flags:
  --mode=mock|integration   mock (default) or integration (task 5.2; refuses without safe env config)
  --engines=a,b,c           chromium (default), firefox, webkit
  --suite=full|smoke        full (default): smoke + task 5.1 matrix; smoke: Wave 0 smoke cases only
  --strict                  treat expected-fail (pending Wave 1 capability) cases as failures
  --update-baselines        write visual-regression baselines under docs/evidence/discover-v2/baselines/<engine>/
  --keep-open               leave both workers running after the suite (debugging)
  --report-dir=<dir>        override the report directory (default docs/evidence/discover-v2)
  --scenario=a,b            run only the named scenario ids (e.g. --scenario=visual-regression)

Env:
  DISCOVER_E2E_MOCK_PORT    mock studio port (default 8787)
  DISCOVER_E2E_PORT         platform worker port (default 8791)
  Integration mode only:    DISCOVER_E2E_PLATFORM_URL, DISCOVER_E2E_STUDIO_URL,
                            DISCOVER_E2E_DATABASE_URL, DISCOVER_E2E_BRANCH,
                            DISCOVER_E2E_ALLOW_DEV=1 (see docs/discover-testing.md §7)

Evidence: docs/evidence/discover-v2/mock-e2e-report.json + screenshots + baselines.
`);
}

// ---------------------------------------------------------------------------
// Scenario registry
// ---------------------------------------------------------------------------

const SCENARIOS = [];

function registerScenario(scenario) {
  SCENARIOS.push(scenario);
}

registerSmokeScenarios(registerScenario);
registerFullScenarios(registerScenario);
registerVisualScenarios(registerScenario);

export const SCENARIO_IDS = SCENARIOS.map((s) => s.id);

// ---------------------------------------------------------------------------
// Process management (tree-safe)
// ---------------------------------------------------------------------------

const activeChildren = [];

function spawnWorker(label, args, cwd, logPath) {
  const logFd = fs.openSync(logPath, "a");
  // Isolate the local dev registry so other sessions' wrangler dev workers
  // with the same service name cannot hijack the mock studio binding.
  const registryPath =
    process.env.WRANGLER_REGISTRY_PATH ||
    path.join(process.env.TMPDIR || "/tmp", `discover-e2e-registry-${process.pid}`);
  try {
    fs.mkdirSync(registryPath, { recursive: true });
  } catch {
    /* best effort */
  }
  const child = spawn(WRANGLER_BIN, args, {
    cwd,
    env: {
      ...process.env,
      CI: "1",
      WRANGLER_SEND_METRICS: "false",
      WRANGLER_REGISTRY_PATH: registryPath,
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
// Capability detection (expected-fail registry)
// ---------------------------------------------------------------------------

/**
 * Probe the running platform for Wave 1 capabilities. A capability is true
 * only when the feature is observably present, so an expected-fail turns into
 * a real failure the moment the corresponding lane merges.
 */
async function detectCapabilities({ baseUrl }) {
  const caps = { core: false, proxyExtended: false, filters: false, cards: false };
  try {
    const res = await fetch(`${baseUrl}/community?kind=THEME&facet=probate`, { redirect: "manual" });
    caps.core = res.status === 301;
  } catch {
    /* stays false */
  }
  try {
    const res = await fetch(`${baseUrl}/api/public/discover?facet=PARISH:hutton&facet=THEME:household`);
    if (res.status === 200) {
      const body = await res.json().catch(() => null);
      caps.proxyExtended = body?.total === 1;
    }
  } catch {
    /* stays false */
  }
  try {
    const res = await fetch(`${baseUrl}/community`);
    const html = await res.text();
    caps.filters =
      /data-discover-heading/.test(html) &&
      /select[^>]*data-discover-sort|data-discover-sort[=\s>]/.test(html) &&
      /data-discover-active-filters/.test(html) &&
      /data-discover-picker="surname"/.test(html);
    caps.cards =
      /data-article-slug/.test(html) &&
      /data-discover-card-link/.test(html) &&
      /data-discover-view/.test(html);
  } catch {
    /* stays false */
  }
  return caps;
}

function capabilityReason(caps) {
  return `pending Wave 1 capability: ${Object.entries(caps)
    .filter(([, ok]) => !ok)
    .map(([name]) => name)
    .join(", ")}`;
}

// ---------------------------------------------------------------------------
// Result recording + screenshots
// ---------------------------------------------------------------------------

const results = [];
const screenshots = [];

function record(entry) {
  results.push({ screenshots: [], error: null, expectedFailure: false, ...entry });
}

async function shot(page, name, relativeDir = "") {
  const dir = relativeDir ? path.join(EVIDENCE_DIR, relativeDir) : EVIDENCE_DIR;
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, name);
  await page.screenshot({ path: file, fullPage: false });
  const rel = path.relative(ROOT, file).split(path.sep).join("/");
  screenshots.push(rel);
  return rel;
}

// ---------------------------------------------------------------------------
// Visual regression helpers
// ---------------------------------------------------------------------------

function visualManifestPath() {
  return path.join(BASELINES_DIR, "manifest.json");
}

function readVisualManifest() {
  try {
    return JSON.parse(fs.readFileSync(visualManifestPath(), "utf8"));
  } catch {
    return {
      tolerance: { ...DEFAULT_VISUAL_TOLERANCE },
      note: "Baselines are per engine; regenerate after Wave 1 merge with --update-baselines.",
      engines: {},
    };
  }
}

function writeVisualManifest(manifest) {
  fs.mkdirSync(BASELINES_DIR, { recursive: true });
  fs.writeFileSync(visualManifestPath(), `${JSON.stringify(manifest, null, 2)}\n`);
}

function makeCompareScreenshot({ engineName, engineVersion, viewport, updateBaselines }) {
  const tolerance = { ...DEFAULT_VISUAL_TOLERANCE };
  return async (page, state, opts = {}) => {
    const base = `${viewport.id}-${state}`;
    const evidencePath = path.join(EVIDENCE_DIR, "visual", engineName, `${base}.png`);
    const baselinePath = path.join(BASELINES_DIR, engineName, `${base}.png`);
    const relEvidence = path.relative(ROOT, evidencePath).split(path.sep).join("/");
    const relBaseline = path.relative(ROOT, baselinePath).split(path.sep).join("/");
    fs.mkdirSync(path.dirname(evidencePath), { recursive: true });
    await page.screenshot({
      path: evidencePath,
      animations: "disabled",
      caret: "hide",
      fullPage: false,
      timeout: 15000,
      mask: opts.mask ?? [],
    });
    screenshots.push(relEvidence);

    if (updateBaselines) {
      fs.mkdirSync(path.dirname(baselinePath), { recursive: true });
      fs.copyFileSync(evidencePath, baselinePath);
      const manifest = readVisualManifest();
      manifest.tolerance = { ...tolerance };
      manifest.engines = manifest.engines ?? {};
      const engineEntry = manifest.engines[engineName] ?? { version: engineVersion, states: {} };
      engineEntry.version = engineVersion;
      engineEntry.updatedAt = new Date().toISOString();
      engineEntry.states = engineEntry.states ?? {};
      engineEntry.states[base] = {
        file: relBaseline,
        tolerance,
        viewport: viewport.id,
        state,
      };
      manifest.engines[engineName] = engineEntry;
      writeVisualManifest(manifest);
      return { state, updated: true, evidence: relEvidence, baseline: relBaseline };
    }

    if (!fs.existsSync(baselinePath)) {
      throw new Error(
        `visual baseline missing: ${relBaseline} — generate baselines after Wave 1 merge with --update-baselines`,
      );
    }
    const cmp = comparePngBuffers(fs.readFileSync(evidencePath), fs.readFileSync(baselinePath), tolerance);
    if (!cmp.ok) {
      let diffNote = "";
      if (cmp.diffPng) {
        const diffPath = path.join(EVIDENCE_DIR, "visual-diff", engineName, `${base}.png`);
        fs.mkdirSync(path.dirname(diffPath), { recursive: true });
        fs.writeFileSync(diffPath, cmp.diffPng);
        diffNote = `; diff ${path.relative(ROOT, diffPath).split(path.sep).join("/")}`;
        screenshots.push(path.relative(ROOT, diffPath).split(path.sep).join("/"));
      }
      throw new Error(
        `visual diff ${base}: ${(cmp.ratio * 100).toFixed(3)}% pixels differ (tolerance ${(tolerance.maxDiffPixelRatio * 100).toFixed(3)}%)${cmp.reason ? ` — ${cmp.reason}` : ""}${diffNote}`,
      );
    }
    return { state, updated: false, ratio: cmp.ratio, evidence: relEvidence, baseline: relBaseline };
  };
}

// ---------------------------------------------------------------------------
// Mock mode
// ---------------------------------------------------------------------------

async function runMockMode(args) {
  const mockPort = Number(process.env.DISCOVER_E2E_MOCK_PORT ?? "8787");
  const platformPort = Number(process.env.DISCOVER_E2E_PORT ?? "8791");
  const platformUrl = `http://127.0.0.1:${platformPort}`;
  const mockUrl = `http://127.0.0.1:${mockPort}`;
  const reportDir = args.reportDir ? path.resolve(args.reportDir) : EVIDENCE_DIR;
  let suiteScenarios =
    args.suite === "smoke" ? SCENARIOS.filter((s) => s.id.startsWith("smoke-")) : SCENARIOS;
  if (args.only?.length) suiteScenarios = suiteScenarios.filter((s) => args.only.includes(s.id));

  if (args.suite !== "smoke" && args.suite !== "full") {
    console.error(`Unknown suite: ${args.suite} (expected smoke|full)`);
    return { exitCode: 2, report: null };
  }

  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  fs.mkdirSync(reportDir, { recursive: true });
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
    capabilities: null,
    expectedFailRegistry: suiteScenarios
      .filter((s) => (s.requires?.length ?? 0) > 0 || s.wave0Dependency)
      .map((s) => ({
        id: s.id,
        requires: s.requires ?? [],
        dependency: s.dependency ?? s.wave0Dependency ?? null,
      })),
    fullSuiteGroups: FULL_SUITE_GROUPS,
    fullSuitePending: [],
    visualBaselines: {
      dir: path.relative(ROOT, BASELINES_DIR).split(path.sep).join("/"),
      tolerance: DEFAULT_VISUAL_TOLERANCE,
      updateBaselines: args.updateBaselines,
    },
    summary: { total: 0, passed: 0, failed: 0, expectedFailed: 0, skipped: 0, omittedViewportRuns: 0 },
    cases: [],
    screenshots: [],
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
    await waitForReady({
      url: `${platformUrl}/api/public/discover?limit=1`,
      child: platformWorker,
      label: "platform → mock studio service binding",
      timeoutMs: 60000,
      predicate: (body) => Array.isArray(body?.items) && body.items.length === 1,
    });

    const capabilities = await detectCapabilities({ baseUrl: platformUrl });
    report.capabilities = capabilities;
    const mediaBody = fs.readFileSync(MEDIA_FIXTURE);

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
        exitCode = Math.max(exitCode, 2);
        continue;
      }
      const engineVersion = browser.version();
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
          await context.route("**/media/**", (route) =>
            route.fulfill({
              status: 200,
              contentType: "image/webp",
              body: mediaBody,
            }),
          );
          const page = await context.newPage();
          const caseShots = [];
          const createdContexts = [];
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
              mediaBody,
              args,
              shot: async (p, name) => {
                const rel = await shot(p, name);
                caseShots.push(rel);
                return rel;
              },
              newContext: async (opts = {}) => {
                const extra = await browser.newContext({
                  viewport: { width: viewport.width, height: viewport.height },
                  locale: "en-GB",
                  reducedMotion: opts.reducedMotion ?? "no-preference",
                  javaScriptEnabled: opts.javaScriptEnabled ?? true,
                });
                await extra.route("**/media/**", (route) =>
                  route.fulfill({ status: 200, contentType: "image/webp", body: mediaBody }),
                );
                if (opts.cookie) {
                  await extra.addCookies([
                    { name: "essexfr.session_token", value: opts.cookie, domain: "127.0.0.1", path: "/" },
                  ]);
                }
                if (opts.initScript) await extra.addInitScript(opts.initScript);
                createdContexts.push(extra);
                return extra;
              },
              compareScreenshot: makeCompareScreenshot({
                engineName,
                engineVersion,
                viewport,
                updateBaselines: args.updateBaselines,
              }),
            });
            record({
              id: scenario.id,
              group: scenario.group ?? null,
              engine: engineName,
              viewport: viewport.id,
              status: "pass",
              expectedFailure: false,
              requirements: scenario.requires ?? [],
              error: null,
              note: typeof note === "string" ? note : note?.note ?? null,
              durationMs: Date.now() - started,
              screenshots: caseShots,
            });
          } catch (err) {
            const message = err instanceof Error ? err.message.split("\n")[0] : String(err);
            const missing = (scenario.requires ?? []).filter((cap) => !capabilities[cap]);
            // Expected-fail ONLY while a required Wave 1 capability is
            // observably absent; once present the same case must pass.
            const expected = Boolean(scenario.wave0Dependency) || missing.length > 0;
            const dependency =
              scenario.dependency ??
              scenario.wave0Dependency ??
              (missing.length > 0 ? capabilityReason(Object.fromEntries(missing.map((c) => [c, false]))) : null);
            // Screenshot evidence for real failures and the Wave 0 smoke
            // expected-fail cases; full-matrix expected-fails (pending Wave 1
            // hooks) stay compact in the report only (no stale PNG clutter).
            try {
              if (!page.isClosed() && (!expected || scenario.id.startsWith("smoke-"))) {
                const name = `${expected ? "expected-fail-" : "fail-"}${scenario.id}-${viewport.id}.png`;
                const rel = await shot(page, name);
                caseShots.push(rel);
              }
            } catch {
              /* screenshot is best-effort evidence */
            }
            record({
              id: scenario.id,
              group: scenario.group ?? null,
              engine: engineName,
              viewport: viewport.id,
              status: expected ? "expected-fail" : "fail",
              expectedFailure: expected,
              requirements: scenario.requires ?? [],
              missingCapabilities: missing,
              dependency,
              error: message,
              durationMs: Date.now() - started,
              screenshots: caseShots,
            });
          } finally {
            for (const extra of createdContexts) await extra.close().catch(() => {});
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
    const availableEngines = report.engines.filter((e) => e.available).map((e) => e.name);
    const runsByEngineViewport = {};
    for (const r of results) {
      const key = `${r.engine}:${r.viewport}`;
      runsByEngineViewport[key] = (runsByEngineViewport[key] ?? 0) + 1;
    }
    const omittedPerEngine = suiteScenarios.reduce((sum, sc) => {
      const covered = VIEWPORTS.filter((v) => sc.viewports.includes(v.id)).length;
      return sum + Math.max(0, VIEWPORTS.length - covered);
    }, 0);
    report.summary = {
      total: results.length,
      passed: results.filter((r) => r.status === "pass").length,
      failed: results.filter((r) => r.status === "fail").length,
      expectedFailed: results.filter((r) => r.status === "expected-fail").length,
      // Runtime skips only (the runner never marks a dependency case skipped).
      skipped: results.filter((r) => r.status === "skip").length,
      // Scenario/viewport pairs declared out of scope by the scenario's own
      // viewport list — surfaced so reduced coverage is never hidden.
      omittedViewportRuns: omittedPerEngine * availableEngines.length,
    };
    report.coverage = {
      scenarios: suiteScenarios.length,
      viewports: VIEWPORTS.map((v) => v.id),
      engines: availableEngines,
      runsByEngineViewport,
      omittedViewportRuns: report.summary.omittedViewportRuns,
    };
    report.cases = results;
    report.screenshots = [...new Set(screenshots)];
    report.completedAt = new Date().toISOString();
    fs.writeFileSync(path.join(reportDir, "mock-e2e-report.json"), `${JSON.stringify(report, null, 2)}\n`);
    if (exitCode === 0) {
      if (report.summary.failed > 0) exitCode = 1;
      if (args.strict && report.summary.expectedFailed > 0) exitCode = 1;
    }
    if (!args.keepOpen) {
      try {
        fs.rmSync(path.join(tmpDir, "mock-state"), { recursive: true, force: true });
        fs.rmSync(path.join(tmpDir, "platform-state"), { recursive: true, force: true });
      } catch {
        /* best effort */
      }
    }
  }

  for (const c of report.cases) {
    const tag = c.status === "pass" ? "PASS" : c.status === "expected-fail" ? "EXPECTED-FAIL" : "FAIL";
    const why = c.error ? ` — ${c.error}` : c.dependency && c.status === "expected-fail" ? ` — ${c.dependency}` : "";
    console.log(`[${tag}] ${c.id} @ ${c.viewport} (${c.engine}) ${c.durationMs}ms${why}`);
  }
  if (report.setupError) console.error(`Setup error: ${report.setupError}`);
  if (report.capabilities) {
    console.log(
      `Wave 1 capabilities: ${Object.entries(report.capabilities)
        .map(([k, v]) => `${k}=${v ? "yes" : "pending"}`)
        .join(", ")}`,
    );
  }
  console.log(
    `Summary: ${report.summary.passed} passed, ${report.summary.failed} failed, ${report.summary.expectedFailed} expected-fail, ${report.summary.skipped} skipped, ${report.summary.omittedViewportRuns} omitted-viewport runs`,
  );
  for (const e of report.engines) {
    console.log(`Engine ${e.name}: ${e.available ? `v${e.version}` : `unavailable (${e.error?.split("\n")[0]})`}`);
  }
  console.log(`Report: ${path.relative(ROOT, path.join(reportDir, "mock-e2e-report.json"))}`);
  return { exitCode, report };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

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
    return runIntegrationCli({ reportDir: args.reportDir ? path.resolve(args.reportDir) : undefined });
  }
  console.error(`Unknown mode: ${args.mode}`);
  return 2;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main()
    .then((code) => {
      process.exitCode = code;
      setTimeout(() => process.exit(code), 100).unref();
    })
    .catch((err) => {
      console.error(err);
      killAllSync();
      process.exit(2);
    });
}

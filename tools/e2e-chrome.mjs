#!/usr/bin/env node
/**
 * Shared Design System chrome E2E (Phase 2 platform adoption).
 *
 * Starts the real platform preview Worker (`wrangler.preview.jsonc`) locally
 * on 127.0.0.1:8806 (override with `--port=` / CHROME_E2E_PORT; `--base=`
 * skips starting a worker and drives an already-running origin) and drives
 * Playwright against the rendered pages:
 *
 *  - `/` (public showcase shell) at desktop 1280×900, tablet 820×1024,
 *    mobile 390×844: canonical shared Menubar + Footer markup, both logo
 *    assets actually load, environment-aware links, canonical responsive
 *    flip, no horizontal overflow;
 *  - canonical Menubar behaviour: hover-open on hover-capable pointers,
 *    click toggles close, Escape closes and returns focus to the trigger,
 *    closed panels stay inert, body.menu-open page-behind blur, the
 *    `essexfr:session` real-session hook (guest → authenticated → guest);
 *  - mobile burger panel: auth actions, sidebar research destinations,
 *    Escape close + focus return;
 *  - `/community` guest route (no backend call): honest 503 guest surface
 *    with the canonical header/footer, current Community link, real
 *    Sign in / Create account Worker paths.
 *
 * No backend, DB or secrets are needed: the routes exercised are the
 * no-cookie public shell surfaces. Server-rendered member state (real name,
 * @handle, POST sign-out form, notifications/profile links) is asserted by
 * the unit suites (`src/shell/menubar.test.ts`, `src/dashboard/shell.test.ts`,
 * `src/shell/shell.test.ts`).
 *
 * Usage (from the platform repo root):
 *   node tools/e2e-chrome.mjs
 *   node tools/e2e-chrome.mjs --engines=chromium,firefox,webkit
 *   node tools/e2e-chrome.mjs --base=http://127.0.0.1:8806
 *
 * Exit codes: 0 all checks pass, 1 assertion failure, 2 setup failure.
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, firefox, webkit } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WRANGLER_BIN = path.join(ROOT, "node_modules", ".bin", "wrangler");
const ENGINES = { chromium, firefox, webkit };
const VIEWPORTS = [
  ["desktop", { width: 1280, height: 900 }],
  ["tablet", { width: 820, height: 1024 }],
  ["mobile", { width: 390, height: 844 }],
];

function parseArgs(argv) {
  const args = { port: Number(process.env.CHROME_E2E_PORT || 8806), engines: ["chromium"], base: null };
  for (const arg of argv) {
    if (arg.startsWith("--port=")) args.port = Number(arg.slice("--port=".length));
    else if (arg.startsWith("--engines=")) args.engines = arg.slice("--engines=".length).split(",").filter(Boolean);
    else if (arg.startsWith("--base=")) args.base = arg.slice("--base=".length).replace(/\/+$/, "");
    else if (arg === "--help" || arg === "-h") {
      console.log("Usage: node tools/e2e-chrome.mjs [--port=8806] [--engines=chromium,firefox,webkit] [--base=http://origin]");
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${arg}`);
      process.exit(2);
    }
  }
  if (!Number.isInteger(args.port) || args.port < 1 || args.port > 65535) {
    console.error("Invalid --port");
    process.exit(2);
  }
  for (const engine of args.engines) {
    if (!(engine in ENGINES)) {
      console.error(`Unknown engine: ${engine}`);
      process.exit(2);
    }
  }
  return args;
}

async function waitForHealth(base, timeoutMs = 45000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(`${base}/health`);
      if (res.status === 200) return true;
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return false;
}

function startWorker(port) {
  const child = spawn(
    WRANGLER_BIN,
    ["dev", "--config", "wrangler.preview.jsonc", "--ip", "127.0.0.1", "--port", String(port)],
    {
      cwd: ROOT,
      env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false", BROWSER: "none" },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let output = "";
  child.stdout.on("data", (chunk) => { output += String(chunk); });
  child.stderr.on("data", (chunk) => { output += String(chunk); });
  return { child, output: () => output };
}

async function stopWorker(worker) {
  if (!worker || worker.child.exitCode !== null) return;
  worker.child.kill("SIGTERM");
  const deadline = Date.now() + 4000;
  while (worker.child.exitCode === null && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (worker.child.exitCode === null) worker.child.kill("SIGKILL");
}

/** Run all checks for one browser engine; returns { ok, failures } counters. */
async function runEngine(engineName, base, log) {
  const browser = await ENGINES[engineName].launch({ headless: true });
  let okCount = 0;
  let failCount = 0;
  const check = (cond, msg) => {
    if (cond) { okCount++; log(`ok   [${engineName}] ${msg}`); }
    else { failCount++; log(`FAIL [${engineName}] ${msg}`); }
  };
  try {
    for (const [name, viewport] of VIEWPORTS) {
      const ctx = await browser.newContext({ viewport });
      const page = await ctx.newPage();
      const pageErrors = [];
      page.on("pageerror", (error) => pageErrors.push(String(error)));
      const res = await page.goto(`${base}/`, { waitUntil: "load" });
      check(res.status() === 200, `${name}: / status ${res.status()}`);
      check(await page.locator("header#top.site-header[data-menubar]").count() === 1, `${name}: canonical header present`);
      check(await page.locator("footer.efr-footer").count() === 1, `${name}: canonical footer present`);
      check(await page.locator("header .logoImg").evaluate((img) => img.complete && img.naturalWidth > 0), `${name}: menubar logo loaded`);
      check(await page.locator("footer .brand-logo").evaluate((img) => img.complete && img.naturalWidth > 0), `${name}: footer logo loaded`);
      check(await page.locator('header nav[aria-label="Main"] a').count() === 3, `${name}: primary nav has 3 links`);
      check((await page.locator("header .account > button.avatarBtn").evaluate((el) => getComputedStyle(el).display)) === "none", `${name}: guest avatar hidden`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(overflow <= 1, `${name}: no horizontal overflow (${overflow})`);
      const burgerVisible = await page.locator("header .burger").isVisible();
      const navVisible = await page.locator('header nav[aria-label="Main"]').isVisible();

      if (name === "mobile") {
        check((await page.locator("header .account > a.signin").evaluate((el) => getComputedStyle(el).display)) === "none", "mobile: bar Sign in hidden (moved into panel)");
        check(burgerVisible, "mobile: burger visible");
        check(!navVisible, "mobile: primary nav hidden");
        await page.locator("header .burger").click();
        await page.waitForTimeout(400);
        check(await page.locator("#mega-mobile").evaluate((el) => el.classList.contains("open") && !el.hasAttribute("inert")), "mobile: menu opens (open, not inert)");
        check(await page.locator("header .burger").getAttribute("aria-expanded") === "true", "mobile: burger aria-expanded true");
        check(await page.locator("body").evaluate((el) => el.classList.contains("menu-open")), "mobile: body.menu-open set");
        check(await page.locator("#mega-mobile .mm-auth a.signin").isVisible(), "mobile: auth sign-in visible in panel");
        check(await page.locator("#mega-mobile .mm-auth a.cta").isVisible(), "mobile: auth create-account visible in panel");
        check(await page.locator("#mega-mobile").textContent().then((t) => t.includes("Your research") && t.includes("My research") && t.includes("Write / Editor") && t.includes("Settings")), "mobile: sidebar research links present in panel");
        await page.keyboard.press("Escape");
        await page.waitForTimeout(400);
        check(await page.locator("#mega-mobile").evaluate((el) => !el.classList.contains("open") && el.hasAttribute("inert")), "mobile: Escape closes + inert restored");
        check(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains("burger")), "mobile: Escape returns focus to burger");
        check(!(await page.locator("body").evaluate((el) => el.classList.contains("menu-open"))), "mobile: body.menu-open cleared");
        check((await page.locator("#mega-mobile").isVisible()) === false, "mobile: closed panel hidden");
      } else {
        check(await page.locator("header .account > a.signin").isVisible(), `${name}: guest Sign in visible in bar`);
        check(navVisible, `${name}: primary nav visible`);
        if (name === "tablet") check(!burgerVisible, "tablet: shell burger hidden (canonical 760 flip)");
        if (name === "desktop") {
          check(!burgerVisible, "desktop: burger hidden");
          const trigger = page.locator('header [data-menu="collections"]');
          await trigger.hover();
          await page.waitForTimeout(400);
          check(await page.locator("#mega-collections").evaluate((el) => el.classList.contains("open") && !el.hasAttribute("inert")), "desktop: Collections hovers open");
          check(await trigger.getAttribute("aria-expanded") === "true", "desktop: Collections aria-expanded true");
          check(await page.locator("body").evaluate((el) => el.classList.contains("menu-open")), "desktop: body.menu-open set");
          const filter = await page.locator("main").evaluate((el) => getComputedStyle(el).filter);
          check(filter.includes("blur"), `desktop: page-behind blur active (${filter})`);
          await trigger.click();
          await page.waitForTimeout(150);
          check(await page.locator("#mega-collections").evaluate((el) => !el.classList.contains("open") && el.hasAttribute("inert")), "desktop: click toggles hovered menu closed");
          await page.mouse.move(10, 300);
          await trigger.hover();
          await page.waitForTimeout(400);
          check(await page.locator("#mega-collections").evaluate((el) => el.classList.contains("open")), "desktop: Collections hover re-opens");
          await page.keyboard.press("Escape");
          await page.waitForTimeout(100);
          check(await page.locator("#mega-collections").evaluate((el) => !el.classList.contains("open") && el.hasAttribute("inert")), "desktop: Escape closes mega + inert");
          check(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute("data-menu") === "collections"), "desktop: Escape returns focus to Collections trigger");
          check(!(await page.locator("body").evaluate((el) => el.classList.contains("menu-open"))), "desktop: body.menu-open cleared");
          // canonical real-session hook (no fake login: driven like a real session update)
          await page.evaluate(() => document.dispatchEvent(new CustomEvent("essexfr:session", { detail: { logged: true, name: "Smoke Member", handle: "smoke" } })));
          check(await page.locator("header").getAttribute("data-session-state") === "authenticated", "desktop: essexfr:session hook sets authenticated");
          check(await page.locator("header .account > button.avatarBtn").isVisible(), "desktop: avatar visible after session hook");
          check(await page.locator("[data-account-name]").textContent() === "Smoke Member", "desktop: account name updated by session hook");
          await page.locator("header .account > button.avatarBtn").hover();
          await page.waitForTimeout(400);
          check(await page.locator("#mega-account").evaluate((el) => el.classList.contains("open") && !el.hasAttribute("inert")), "desktop: account mega opens from avatar hover");
          await page.keyboard.press("Escape");
          await page.waitForTimeout(100);
          check(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains("avatarBtn")), "desktop: Escape returns focus to avatar");
          await page.evaluate(() => document.dispatchEvent(new CustomEvent("essexfr:session", { detail: { logged: false } })));
          check(await page.locator("header").getAttribute("data-session-state") === "guest", "desktop: session hook resets to guest");
        }
      }
      check(pageErrors.length === 0, `${name}: no page errors (${pageErrors.join("; ")})`);
      await ctx.close();
    }

    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(String(error)));
    const res = await page.goto(`${base}/community`, { waitUntil: "load" });
    check(res.status() === 503, `community: honest 503 guest error page (${res.status()})`);
    check(await page.locator("header#top.site-header[data-menubar]").count() === 1, "community: canonical header");
    check(await page.locator("footer.efr-footer").count() === 1, "community: canonical footer");
    check(await page.locator('header nav[aria-label="Main"] a[aria-current="page"]').getAttribute("href") === "/community", "community: Community link aria-current=page");
    check(await page.locator("header .account > a.signin").getAttribute("href") === "/wall/login", "community: Sign in -> /wall/login");
    check(await page.locator("header .logoImg").evaluate((img) => img.complete && img.naturalWidth > 0), "community: logo loaded");
    check(await page.locator('footer a[href="/wall/signup"]').count() === 1, "community: footer Create account -> /wall/signup");
    check(pageErrors.length === 0, `community: no page errors (${pageErrors.join("; ")})`);
    await ctx.close();
  } finally {
    await browser.close();
  }
  return { ok: okCount, failed: failCount };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const base = args.base ?? `http://127.0.0.1:${args.port}`;
  let worker = null;
  if (!args.base) {
    worker = startWorker(args.port);
    const ready = await waitForHealth(base);
    if (!ready) {
      console.error("Worker did not become ready on", base);
      console.error(worker.output().split("\n").slice(-25).join("\n"));
      await stopWorker(worker);
      process.exit(2);
    }
  }
  let ok = 0;
  let failed = 0;
  try {
    for (const engine of args.engines) {
      const result = await runEngine(engine, base, (line) => console.log(line));
      ok += result.ok;
      failed += result.failed;
    }
  } catch (error) {
    console.error("E2E setup error:", error);
    await stopWorker(worker);
    process.exit(2);
  }
  await stopWorker(worker);
  console.log(`\nSUMMARY: ${ok} ok, ${failed} failed (${args.engines.join(", ")})`);
  process.exit(failed === 0 ? 0 : 1);
}

await main();

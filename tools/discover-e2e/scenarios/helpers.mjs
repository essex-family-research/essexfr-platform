/**
 * Shared helpers for the Discover mock E2E scenario matrix (task 5.1).
 *
 * Every selector comes from the stable E2E hook contract documented in
 * docs/discover-testing.md §2 — scenarios never depend on styling classes
 * except where the contract names them (`.card`, `.tag`, `.meta`, `.card-
 * facets`, `.chips`).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, "..", "..", "..");

export const SEL = {
  results: "[data-discover-results]",
  items: "[data-discover-items]",
  card: "[data-discover-items] article.card",
  status: "[data-discover-status]",
  more: "[data-discover-more]",
  startOver: "[data-discover-start-over]",
  heading: "[data-discover-heading]",
  count: "[data-discover-count]",
  sort: "select[data-discover-sort]",
  sortLabel: "[data-discover-sort-label]",
  activeFilters: "[data-discover-active-filters]",
  activeFilter: "[data-discover-active-filter]",
  removeFilter: "[data-discover-remove-filter]",
  clearSearch: "[data-discover-clear-search]",
  clearAll: "[data-discover-clear-all]",
  loading: "[data-discover-loading]",
  empty: "[data-discover-empty]",
  error: '[data-discover-error], .g-error[role="alert"], [role="alert"]',
  errorStrict: "[data-discover-error]",
  retry: "[data-discover-retry]",
  restoreNotice: "[data-discover-restore-notice]",
  cardLink: "a[data-discover-card-link]",
  cardTitleLink: "a[data-discover-card-link], .card h3 a",
  slideshowToggle: "[data-discover-slideshow-toggle]",
  viewToggle: "[data-discover-view]",
  searchInput: '#discover-search, input[data-discover-search], input[name="q"]',
  searchForm: "[data-discover-form]",
  chips: ".chips",
};

export const PICKER_ID_BY_KIND = {
  SURNAME: "surname",
  PARISH: "parish",
  RECORD_TYPE: "record_type",
  PERIOD: "period",
  THEME: "theme",
};

export const PICKER_IDS = ["surname", "parish", "record_type", "period", "theme"];

export function pickerSelector(id) {
  return `[data-discover-picker="${id}"]`;
}
export function panelSelector(id) {
  return `[data-discover-panel="${id}"]`;
}
export function optionSelector(kind, slug) {
  return `a[data-discover-option][data-facet-kind="${kind}"][data-facet-slug="${slug}"]`;
}

export function assert(condition, message) {
  if (!condition) throw new Error(message);
}

export function communityUrl(baseUrl, search = "") {
  if (!search) return `${baseUrl}/community`;
  const qs = search.startsWith("?") ? search : `?${search}`;
  return `${baseUrl}/community${qs}`;
}

export async function gotoCommunity(page, baseUrl, search = "", opts = {}) {
  return page.goto(communityUrl(baseUrl, search), {
    waitUntil: opts.waitUntil ?? "domcontentloaded",
    timeout: opts.timeout ?? 30000,
  });
}

export async function waitForIdle(page, timeout = 8000) {
  await page.waitForFunction(
    () => {
      const results = document.querySelector("[data-discover-results]");
      if (!results) return false;
      if (results.getAttribute("aria-busy") === "true") return false;
      const loading = document.querySelector("[data-discover-loading]");
      if (loading) {
        const cs = getComputedStyle(loading);
        const visible =
          loading.offsetParent !== null || cs.position === "fixed"
            ? cs.display !== "none" && cs.visibility !== "hidden" && parseFloat(cs.opacity || "1") > 0.01
            : false;
        if (visible) return false;
      }
      return true;
    },
    undefined,
    { timeout },
  );
}

export async function waitForResults(page, timeout = 6000) {
  // Wait for the results region (not the grid) so empty states with zero
  // cards (no visible bounding box for the grid) resolve too.
  await page.waitForSelector(SEL.results, { state: "visible", timeout });
  await waitForIdle(page, timeout);
}

export async function waitForCardCount(page, expected, timeout = 8000) {
  await page.waitForFunction(
    (n) => document.querySelectorAll("[data-discover-items] article.card").length === n,
    expected,
    { timeout },
  );
}

export async function cardCount(page) {
  return page.locator(SEL.card).count();
}

export async function cardSlugs(page) {
  return page.locator(SEL.card).evaluateAll((els) =>
    els.map((el) => {
      const attr = el.getAttribute("data-article-slug");
      if (attr) return attr;
      const link = el.querySelector("a[data-discover-card-link], h3 a");
      const href = link?.getAttribute("href") ?? "";
      return href.split("/").filter(Boolean).pop() ?? "";
    }),
  );
}

export async function waitForUrl(page, predicate, timeout = 8000) {
  const deadline = Date.now() + timeout;
  let last = page.url();
  while (Date.now() < deadline) {
    last = page.url();
    const ok = typeof predicate === "string" ? last === predicate : predicate(new URL(last));
    if (ok) return last;
    await page.waitForTimeout(50);
  }
  throw new Error(`URL did not match expectation within ${timeout}ms (last ${last})`);
}

export async function urlParams(page) {
  return Object.fromEntries(new URL(page.url()).searchParams.entries());
}

export async function urlParamList(page, name) {
  return new URL(page.url()).searchParams.getAll(name);
}

export async function historyLength(page) {
  return page.evaluate(() => window.history.length);
}

export async function historyState(page) {
  return page.evaluate(() => window.history.state);
}

export async function setHistoryState(page, state) {
  await page.evaluate((next) => window.history.replaceState(next, ""), state);
}

export async function searchInput(page) {
  const input = page.locator(SEL.searchInput).first();
  await input.waitFor({ state: "visible", timeout: 5000 });
  return input;
}

/** Fill the search box and optionally submit (Enter). */
export async function search(page, text, { submit = true, timeout = 5000 } = {}) {
  const input = await searchInput(page);
  await input.fill(text, { timeout });
  if (submit) await input.press("Enter", { timeout });
}

/** Wait for the debounced live search (replaceState) without pressing Enter. */
export async function typeSearch(page, text) {
  const input = await searchInput(page);
  await input.fill(text);
}

export async function openPicker(page, id, timeout = 4000) {
  const trigger = page.locator(pickerSelector(id)).first();
  await trigger.waitFor({ state: "visible", timeout });
  await trigger.click({ timeout });
  const panel = page.locator(panelSelector(id)).first();
  await panel.waitFor({ state: "visible", timeout });
  await page.waitForTimeout(80);
  return { trigger, panel };
}

export async function closePickerWithEscape(page, id) {
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    (sel) => {
      const panel = document.querySelector(sel);
      if (!panel) return true;
      const cs = getComputedStyle(panel);
      return cs.display === "none" || cs.visibility === "hidden" || !panel.matches(":popover-open");
    },
    panelSelector(id),
    { timeout: 3000 },
  );
}

export async function pickFacet(page, kind, slug) {
  const id = PICKER_ID_BY_KIND[kind];
  await openPicker(page, id);
  const panel = page.locator(panelSelector(id)).first();
  const option = panel.locator(optionSelector(kind, slug)).first();
  await option.waitFor({ state: "visible", timeout: 4000 });
  await option.click({ timeout: 4000 });
  await waitForIdle(page);
  await page.waitForTimeout(100);
}

export async function selectSort(page, value) {
  const select = page.locator(SEL.sort).first();
  await select.waitFor({ state: "visible", timeout: 5000 });
  await select.selectOption(value, { timeout: 5000 });
  await waitForIdle(page);
  await page.waitForTimeout(100);
}

export async function clickRemoveFilter(page, filterKey) {
  const pill = page
    .locator(`${SEL.activeFilter}[data-filter-key="${filterKey}"]`)
    .or(page.locator(SEL.activeFilter))
    .first();
  const remove = pill.locator(SEL.removeFilter).first();
  await remove.click({ timeout: 5000 });
  await waitForIdle(page);
  await page.waitForTimeout(100);
}

/**
 * Remove the active-filter pill whose `data-filter-key` matches one of the
 * accepted keys (case-insensitive, e.g. "parish" or "PARISH"), else the pill
 * containing the given label text. Keeps tests resilient to the exact key
 * casing while still requiring the contract hook.
 */
export async function clickRemoveFilterByKeys(page, keys, labelHint) {
  const pill = page.locator(SEL.activeFilter).filter({
    has: page.locator(SEL.removeFilter),
  });
  const count = await pill.count();
  if (count === 0) throw new Error("no active-filter pills with a remove link found");
  const wanted = keys.map((k) => k.toLowerCase());
  let targetIndex = -1;
  for (let i = 0; i < count; i += 1) {
    const key = ((await pill.nth(i).getAttribute("data-filter-key")) ?? "").toLowerCase();
    if (wanted.includes(key)) {
      targetIndex = i;
      break;
    }
  }
  if (targetIndex === -1 && labelHint) {
    for (let i = 0; i < count; i += 1) {
      const key = ((await pill.nth(i).getAttribute("data-filter-key")) ?? "").toLowerCase();
      if (key === "q") continue; // never match the query pill by facet label text
      const text = ((await pill.nth(i).textContent()) ?? "").toLowerCase();
      if (text.includes(labelHint.toLowerCase())) {
        targetIndex = i;
        break;
      }
    }
  }
  if (targetIndex === -1) {
    const keysSeen = [];
    for (let i = 0; i < count; i += 1) keysSeen.push(await pill.nth(i).getAttribute("data-filter-key"));
    throw new Error(`no active-filter pill matched ${JSON.stringify(keys)} (saw ${JSON.stringify(keysSeen)})`);
  }
  await pill.nth(targetIndex).locator(SEL.removeFilter).first().click({ timeout: 5000 });
  await waitForIdle(page);
  await page.waitForTimeout(100);
}

export async function activeFilterKeys(page) {
  return page.locator(SEL.activeFilter).evaluateAll((els) =>
    els.map((el) => el.getAttribute("data-filter-key") ?? ""),
  );
}

export async function textOf(page, selector, timeout = 5000) {
  const loc = page.locator(selector).first();
  await loc.waitFor({ state: "visible", timeout });
  return ((await loc.textContent()) ?? "").replace(/\s+/g, " ").trim();
}

export async function panelGeometry(panel, viewport) {
  const box = await panel.boundingBox();
  const meta = await panel.evaluate((el) => ({
    inChips: Boolean(el.closest(".chips")),
    position: getComputedStyle(el).position,
    options: el.querySelectorAll("a[data-discover-option], [data-discover-option]").length,
  }));
  if (!box) throw new Error("picker panel has no bounding box");
  const inside =
    box.width > 0 &&
    box.height > 0 &&
    box.x >= -1 &&
    box.y >= -1 &&
    box.x + box.width <= viewport.width + 1 &&
    box.y + box.height <= viewport.height + 1;
  return { box, ...meta, inside };
}

/** Hit-test an option centre against the top-most element (no clipping). */
export async function optionHitTest(page, option, panelSelectorStr) {
  const box = await option.boundingBox();
  if (!box) throw new Error("picker option has no bounding box");
  return page.evaluate(
    ({ x, y, sel }) => {
      const el = document.elementFromPoint(x, y);
      if (!el) return { ok: false, reason: "no element at point" };
      const panel = el.closest(sel);
      const optionEl = el.closest("[data-discover-option], a, button");
      return {
        ok: Boolean(panel && optionEl),
        tag: el.tagName,
        text: (el.textContent || "").trim().slice(0, 60),
      };
    },
    { x: box.x + box.width / 2, y: box.y + box.height / 2, sel: panelSelectorStr },
  );
}

/** Force the JS-positioned overlay fallback path (Agent 1 overlays.ts hook). */
export async function forceOverlayFallback(context) {
  await context.addInitScript(() => {
    window.__discoverForceOverlayFallback = true;
    for (const key of ["showPopover", "hidePopover", "togglePopover", "popover"]) {
      try {
        delete HTMLElement.prototype[key];
      } catch {
        /* ignore */
      }
      try {
        Object.defineProperty(HTMLElement.prototype, key, {
          value: undefined,
          configurable: true,
          writable: true,
        });
      } catch {
        /* ignore */
      }
    }
  });
}

/** Intercept browser `/api/discover` fetches (client-side requests only). */
export function discoverApiPredicate(url) {
  return url.pathname === "/api/discover" || url.pathname === "/api/public/discover";
}

export async function failDiscover(page, { status = 503, times = 1, body } = {}) {
  const seen = [];
  let failures = 0;
  const predicate = discoverApiPredicate;
  const handler = async (route) => {
    const req = route.request();
    if (req.method() !== "GET") return route.continue();
    seen.push(req.url());
    if (failures < times) {
      failures += 1;
      return route.fulfill({
        status,
        contentType: "application/json; charset=utf-8",
        body: JSON.stringify(body ?? { error: { code: "unavailable", message: "Injected failure" } }),
      });
    }
    return route.continue();
  };
  await page.route(predicate, handler);
  return { seen, dispose: () => page.unroute(predicate, handler) };
}

export async function delayDiscover(page, ms, { times = 1 } = {}) {
  const seen = [];
  let delayed = 0;
  const predicate = discoverApiPredicate;
  const handler = async (route) => {
    const req = route.request();
    if (req.method() !== "GET") return route.continue();
    seen.push(req.url());
    if (delayed < times) {
      delayed += 1;
      await new Promise((resolve) => setTimeout(resolve, ms));
    }
    return route.continue();
  };
  await page.route(predicate, handler);
  return { seen, dispose: () => page.unroute(predicate, handler) };
}

/** Rewrite a client `/api/discover` JSON response (e.g. changed total). */
export async function mutateDiscoverResponse(page, mutator, { times = 1, cursorOnly = false } = {}) {
  const seen = [];
  let mutated = 0;
  const predicate = discoverApiPredicate;
  const handler = async (route) => {
    const req = route.request();
    if (req.method() !== "GET") return route.continue();
    const url = new URL(req.url());
    if (cursorOnly && !url.searchParams.get("cursor")) return route.continue();
    seen.push(req.url());
    if (mutated >= times) return route.continue();
    mutated += 1;
    const response = await route.fetch();
    let json = null;
    try {
      json = await response.json();
    } catch {
      return route.fulfill({ response });
    }
    const next = mutator(json, url) ?? json;
    return route.fulfill({ response, json: next });
  };
  await page.route(predicate, handler);
  return { seen, dispose: () => page.unroute(predicate, handler) };
}

export async function trackDiscoverRequests(page) {
  const seen = [];
  const onRequest = (req) => {
    try {
      const url = new URL(req.url());
      if (discoverApiPredicate(url)) seen.push(req.url());
    } catch {
      /* ignore */
    }
  };
  page.on("request", onRequest);
  return { seen, dispose: () => page.off("request", onRequest) };
}

export function collectPageErrors(page) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
  });
  return errors;
}

export async function measureOverflow(page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const vw = window.innerWidth;
    const insideScroller = (el) => {
      let node = el.parentElement;
      while (node && node !== document.body && node !== doc) {
        const cs = getComputedStyle(node);
        if (/(auto|scroll|hidden|clip)/.test(cs.overflowX) && node.getBoundingClientRect().width <= vw + 1) {
          return true;
        }
        node = node.parentElement;
      }
      return false;
    };
    const offenders = [];
    for (const el of document.querySelectorAll("body *")) {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      // Visually-hidden offscreen elements (e.g. a -9999px skip-link) are
      // not layout overflow; only flag elements crossing a viewport edge
      // while at least partially on-screen.
      const crossesRight = r.right > vw + 1 && r.left < vw;
      const crossesLeft = r.left < -1 && r.right > 0;
      if ((crossesRight || crossesLeft) && !insideScroller(el)) {
        offenders.push({
          tag: el.tagName,
          cls: String(el.className || "").slice(0, 80),
          left: Math.round(r.left),
          right: Math.round(r.right),
        });
      }
    }
    return {
      scrollWidth: doc.scrollWidth,
      innerWidth: vw,
      offenders: offenders.slice(0, 12),
      offenderCount: offenders.length,
    };
  });
}

export async function assertNoOverflow(page, label) {
  const report = await measureOverflow(page);
  if (report.scrollWidth > report.innerWidth + 1 || report.offenderCount > 0) {
    throw new Error(
      `horizontal overflow (${label}): scrollWidth ${report.scrollWidth} vs innerWidth ${report.innerWidth}; offenders ${JSON.stringify(
        report.offenders,
      )}`,
    );
  }
  return report;
}

// ---------------------------------------------------------------------------
// Accessibility: contrast audit and axe-core (settled)
// ---------------------------------------------------------------------------

export async function auditContrast(page, rootSelector = "[data-discover-results]") {
  return page.evaluate((rootSel) => {
    function parseColor(str) {
      if (!str) return null;
      const m = str.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const parts = m[1]
        .split(/[,\s/]+/)
        .filter(Boolean)
        .map(Number);
      if (parts.length < 3 || parts.slice(0, 3).some((n) => Number.isNaN(n))) return null;
      return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 && !Number.isNaN(parts[3]) ? parts[3] : 1 };
    }
    function luminance(c) {
      const f = (v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    }
    function contrast(a, b) {
      const la = luminance(a);
      const lb = luminance(b);
      const hi = Math.max(la, lb);
      const lo = Math.min(la, lb);
      return (hi + 0.05) / (lo + 0.05);
    }
    function composite(fg, bg) {
      const a = fg.a;
      return {
        r: fg.r * a + bg.r * (1 - a),
        g: fg.g * a + bg.g * (1 - a),
        b: fg.b * a + bg.b * (1 - a),
        a: 1,
      };
    }
    function effectiveBg(el) {
      const layers = [];
      let node = el;
      let hasImage = false;
      while (node && node.nodeType === 1) {
        const cs = getComputedStyle(node);
        // CSS gradients (scrims) are approximated by the opaque background
        // beneath them; url() background images cannot be composited, so
        // those text elements are skipped (documented in the test docs).
        if (cs.backgroundImage && /url\(/.test(cs.backgroundImage)) hasImage = true;
        const c = parseColor(cs.backgroundColor);
        if (c && c.a > 0) layers.push(c);
        node = node.parentElement;
      }
      let bg = { r: 255, g: 255, b: 255, a: 1 };
      for (let i = layers.length - 1; i >= 0; i -= 1) bg = composite(layers[i], bg);
      return { color: bg, hasImage };
    }
    function effectiveOpacity(el) {
      let op = 1;
      let node = el;
      while (node && node.nodeType === 1) {
        const cs = getComputedStyle(node);
        const v = parseFloat(cs.opacity);
        if (!Number.isNaN(v)) op *= v;
        node = node.parentElement;
      }
      return op;
    }
    const root = document.querySelector(rootSel) || document.body;
    const checked = [];
    const seen = new Set();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = (walker.currentNode.textContent || "").trim();
      if (!text) continue;
      const el = walker.currentNode.parentElement;
      if (!el || seen.has(el)) continue;
      seen.add(el);
      if (el.closest("[hidden]")) continue;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      if (cs.clipPath === "inset(50%)" || /sr-only|visually-hidden|screen-reader/.test(String(el.className || ""))) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1) continue;
      const fgRaw = parseColor(cs.color);
      if (!fgRaw) continue;
      const bgInfo = effectiveBg(el);
      if (bgInfo.hasImage) continue; // text over images is covered by the scrim/overlay colour; documented skip
      // Element/ancestor opacity is the reveal/animation property that must
      // stay 1; the text colour's own alpha (rgba over a scrim) still feeds
      // the contrast calculation below.
      const elementOpacity = effectiveOpacity(el);
      const fg = composite({ ...fgRaw, a: elementOpacity * fgRaw.a }, bgInfo.color);
      const cr = contrast(fg, bgInfo.color);
      const fontSize = parseFloat(cs.fontSize) || 16;
      const weight = parseInt(cs.fontWeight, 10) || 400;
      const large = fontSize >= 24 || (fontSize >= 18.66 && weight >= 700);
      const min = large ? 3 : 4.5;
      checked.push({
        tag: el.tagName,
        text: text.slice(0, 32),
        opacity: Number(elementOpacity.toFixed(3)),
        contrast: Number(cr.toFixed(2)),
        min,
        fontSize,
        weight,
      });
    }
    const failures = checked.filter((c) => c.opacity < 0.999 || c.contrast < c.min);
    return { checked: checked.length, failures };
  }, rootSelector);
}

export function assertContrastHealthy(sample, label) {
  if (!sample || sample.checked === 0) throw new Error(`${label}: no text elements measured`);
  if (sample.failures.length > 0) {
    throw new Error(
      `${label}: ${sample.failures.length}/${sample.checked} text samples failed opacity/contrast: ${JSON.stringify(
        sample.failures.slice(0, 5),
      )}`,
    );
  }
}

/** Sample contrast at fixed timestamps after the results DOM appears. */
export async function sampleContrastTimeline(page, url, opts = {}) {
  const times = opts.times ?? [0, 100, 300, 600];
  const settledMs = opts.settledMs ?? 1400;
  const rootSelector = opts.rootSelector ?? "[data-discover-results]";
  const samples = [];
  await page.goto(url, { waitUntil: "commit", timeout: 30000 });
  const deadline = Date.now() + 8000;
  let found = false;
  while (Date.now() < deadline) {
    found = await page.evaluate((sel) => Boolean(document.querySelector(sel)), rootSelector).catch(() => false);
    if (found) break;
    await page.waitForTimeout(10);
  }
  if (!found) throw new Error(`results container ${rootSelector} did not appear`);
  const start = Date.now();
  for (const target of times) {
    const wait = target - (Date.now() - start);
    if (wait > 0) await page.waitForTimeout(wait);
    const sample = await auditContrast(page, rootSelector);
    samples.push({ targetMs: target, elapsedMs: Date.now() - start, ...sample });
  }
  const settledWait = settledMs - (Date.now() - start);
  if (settledWait > 0) await page.waitForTimeout(settledWait);
  samples.push({ targetMs: "settled", elapsedMs: Date.now() - start, ...(await auditContrast(page, rootSelector)) });
  return samples;
}

let axeSourceCache = null;
export async function runAxe(page) {
  if (!axeSourceCache) {
    axeSourceCache = fs.readFileSync(path.join(REPO_ROOT, "node_modules", "axe-core", "axe.min.js"), "utf8");
  }
  await page.addScriptTag({ content: axeSourceCache });
  return page.evaluate(async () => {
    const result = await window.axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
      resultTypes: ["violations"],
    });
    return result.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: (v.nodes || []).slice(0, 3).map((n) => (n.target || []).join(" ")),
    }));
  });
}

/** Open a fresh isolated context (for no-JS, reduced-motion, fallback paths). */
export async function isolatedPage(browser, viewport, options = {}) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    locale: "en-GB",
    reducedMotion: options.reducedMotion ?? "no-preference",
    javaScriptEnabled: options.javaScriptEnabled ?? true,
    bypassCSP: options.bypassCSP ?? false,
  });
  await context.route("**/media/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/webp", body: options.mediaBody }),
  );
  if (options.cookie) {
    await context.addCookies([
      { name: "essexfr.session_token", value: options.cookie, domain: "127.0.0.1", path: "/" },
    ]);
  }
  if (options.initScript) await context.addInitScript(options.initScript);
  const page = await context.newPage();
  return { context, page };
}

/** Request helper through Playwright's APIRequestContext. */
export async function apiGet(request, url, options = {}) {
  const res = await request.get(url, { timeout: 15000, ...options });
  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { status: res.status(), body, headers: res.headers() };
}

export async function requestNoRedirect(request, url, method = "GET") {
  return request.fetch(url, { method, maxRedirects: 0, timeout: 15000 });
}

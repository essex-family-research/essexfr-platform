/**
 * Visual-regression scenarios (task 5.1; baselines per engine/viewport stored
 * under docs/evidence/discover-v2/baselines/<engine>/).
 *
 * Deterministic inputs: the fixed mock corpus, en-GB locale, frozen clock,
 * reduced motion (reveal settled, slideshow not autoplaying), Playwright
 * `animations: "disabled"` + `caret: "hide"` on capture, local media fixture.
 * Comparison uses the dependency-free PNG diff in png-compare.mjs with the
 * documented tolerance (0.2% of pixels, per-channel delta > 10%).
 *
 * Baselines must be (re)generated AFTER Wave 1 lanes merge into the
 * integration branch, because the Wave 1 markup changes every state:
 *   node tools/e2e-discover.mjs --mode=mock --suite=full --engines=chromium,firefox,webkit --update-baselines
 * A second run without --update-baselines compares against them and must be
 * clean (repeatable).
 */
import {
  SEL,
  assert,
  failDiscover,
  gotoCommunity,
  isolatedPage,
  openPicker,
  selectSort,
  waitForIdle,
  waitForResults,
} from "./helpers.mjs";

const ALL_VIEWPORTS = ["1440x900", "820x1180", "390x844", "360x800"];

const FROZEN_TIME = new Date("2026-12-31T12:00:00.000Z");

export function registerVisualScenarios(registerScenario) {
  registerScenario({
    id: "visual-regression",
    group: "visual-regression",
    description:
      "Baseline screenshots per engine/viewport for grid, list, picker-open, active-filters, search-results, article and error states (tolerance 0.2%, repeatable)",
    viewports: ALL_VIEWPORTS,
    requires: ["core", "filters", "cards"],
    dependency: "Wave 1 markup + regenerated baselines after merge (task 4.7/5.1; --update-baselines).",
    async run({ baseUrl, browser, viewport, mediaBody, compareScreenshot }) {
      const iso = await isolatedPage(browser, viewport, { reducedMotion: "reduce", mediaBody });
      const results = [];
      try {
        const page = iso.page;
        // Freeze the clock so nothing date-dependent can move between runs.
        await page.clock.install({ time: FROZEN_TIME }).catch(async () => {
          await page.clock.setFixedTime(FROZEN_TIME).catch(() => {});
        });

        // 1. Discover grid (default, settled, reduced motion).
        await gotoCommunity(page, baseUrl);
        await waitForResults(page);
        await page.locator(SEL.heading).first().waitFor({ state: "visible", timeout: 2500 });
        await page.waitForTimeout(250);
        results.push(await compareScreenshot(page, "grid"));

        // 2. List view.
        await page.locator(`${SEL.viewToggle}[data-discover-view="list"]`).first().click({ timeout: 5000 });
        await page.waitForTimeout(250);
        results.push(await compareScreenshot(page, "list"));
        await page.locator(`${SEL.viewToggle}[data-discover-view="grid"]`).first().click({ timeout: 5000 });
        await page.waitForTimeout(150);

        // 3. Picker open (Theme picker, top-layer panel / bottom sheet).
        await openPicker(page, "theme");
        await page.waitForTimeout(200);
        results.push(await compareScreenshot(page, "picker-open"));
        await page.keyboard.press("Escape");
        await page.waitForTimeout(150);

        // 4. Active filters (q + surname + parish + sort=oldest).
        await gotoCommunity(page, baseUrl, "q=wood&surname=wood&parish=thorndon&sort=oldest");
        await waitForResults(page);
        await page.waitForTimeout(250);
        results.push(await compareScreenshot(page, "active-filters"));

        // 5. Search results (q=wood, newest).
        await gotoCommunity(page, baseUrl, "q=wood");
        await waitForResults(page);
        await page.waitForTimeout(250);
        results.push(await compareScreenshot(page, "search-results"));

        // 6. Article page.
        await page.goto(`${baseUrl}/community/wood-thorndon-probate-inventories`, {
          waitUntil: "domcontentloaded",
          timeout: 30000,
        });
        await page.waitForSelector("h1", { timeout: 6000 });
        await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(250);
        results.push(await compareScreenshot(page, "article"));

        // 7. Error state (503 on a client sort change → role=alert).
        await gotoCommunity(page, baseUrl, "q=wood");
        await waitForResults(page);
        const fail = await failDiscover(page, { status: 503, times: 1 });
        try {
          await selectSort(page, "oldest");
          await page.locator(SEL.error).first().waitFor({ state: "visible", timeout: 5000 });
          await waitForIdle(page).catch(() => {});
          await page.waitForTimeout(250);
          results.push(await compareScreenshot(page, "error"));
        } finally {
          await fail.dispose();
        }
      } finally {
        await iso.context.close().catch(() => {});
      }
      const updated = results.filter((r) => r.updated).length;
      assert(results.length === 7, `expected 7 visual states, captured ${results.length}`);
      return {
        note:
          updated > 0
            ? `updated ${updated} baseline(s) for ${viewport.id}`
            : `7 states matched baselines (max diff ratio ${Math.max(...results.map((r) => r.ratio ?? 0)).toFixed(5)})`,
      };
    },
  });
}

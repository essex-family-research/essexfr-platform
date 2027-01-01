/**
 * Full mock E2E scenario matrix (task 5.1; specs DX-1…DX-16, design D9).
 *
 * Every scenario targets the stable E2E hook contract documented in
 * docs/discover-testing.md §2. Scenarios that depend on Wave 1 lanes declare
 * `requires: [capability]`; the runner auto-detects capabilities against the
 * built page and records a missing-capability failure as `expected-fail`
 * (never skipped), while a failure AFTER the capability exists is a real
 * failure. No test is loosened when Wave 1 merges.
 */
import {
  PICKER_IDS,
  PICKER_ID_BY_KIND,
  SEL,
  activeFilterKeys,
  apiGet,
  assert,
  assertContrastHealthy,
  assertNoOverflow,
  cardCount,
  cardSlugs,
  clickRemoveFilterByKeys,
  closePickerWithEscape,
  delayDiscover,
  failDiscover,
  forceOverlayFallback,
  gotoCommunity,
  historyLength,
  historyState,
  isolatedPage,
  mutateDiscoverResponse,
  openPicker,
  optionHitTest,
  optionSelector,
  panelGeometry,
  panelSelector,
  pickFacet,
  pickerSelector,
  runAxe,
  sampleContrastTimeline,
  search,
  selectSort,
  setHistoryState,
  textOf,
  trackDiscoverRequests,
  typeSearch,
  waitForCardCount,
  waitForIdle,
  waitForResults,
  waitForUrl,
} from "./helpers.mjs";

const ALL_VIEWPORTS = ["1440x900", "820x1180", "390x844", "360x800"];

async function mockExpected(context, mockUrl, qs = "") {
  const res = await context.request.get(`${mockUrl}/api/public/discover${qs ? `?${qs}` : ""}`);
  const body = await res.json();
  return body;
}

async function loadMoreClick(page) {
  const before = await cardCount(page);
  const more = page.locator(SEL.more).first();
  await more.waitFor({ state: "visible", timeout: 5000 });
  await more.click({ timeout: 5000 });
  await page.waitForFunction(
    (n) => document.querySelectorAll("[data-discover-items] article.card").length > n,
    before,
    { timeout: 8000 },
  );
  await waitForIdle(page);
  await page.waitForTimeout(150);
  return cardCount(page);
}

function sameList(actual, expected, label) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

export function registerFullScenarios(registerScenario) {
  // -------------------------------------------------------------------------
  // DX-1/DX-2 — validation matrix + legacy 301
  // -------------------------------------------------------------------------
  registerScenario({
    id: "search-and-validation-matrix",
    group: "search-and-validation",
    description:
      "DX-2 validation matrix on /community: whitespace q omitted, control/bidi/>100 q, duplicate q/sort, relevance without q, uppercase/bad-encoded/overlong slug, unknown slug 200 empty, kind-only 200",
    viewports: ["1440x900"],
    requires: ["core"],
    dependency: "Canonical criteria codec + validation matrix (task 1.5, Agent 1).",
    async run({ baseUrl, context, page }) {
      const get = async (qs) => {
        const res = await context.request.get(`${baseUrl}/community${qs ? `?${qs}` : ""}`, {
          maxRedirects: 0,
          timeout: 15000,
        });
        return { status: res.status(), text: await res.text(), headers: res.headers() };
      };
      const countCards = (html) => (html.match(/data-article-slug=/g) || []).length;

      // whitespace-only q is treated as absent (200, default listing, no q pill).
      const spaces = await get("q=%20%20%20");
      assert(spaces.status === 200, `whitespace q expected 200, got ${spaces.status}`);
      assert(countCards(spaces.text) === 12, `whitespace q should list page 1 (12 cards), got ${countCards(spaces.text)}`);
      assert(!/data-filter-key=["']q["']/.test(spaces.text), "whitespace q must not render a q active filter");

      const invalid = [
        ["q=wood%00x", "q with NUL control char"],
        ["q=wood%1Fx", "q with control char"],
        ["q=wood%E2%80%AE", "q with bidi formatting char"],
        [`q=${"x".repeat(101)}`, "q over 100 chars"],
        ["q=wood&q=turner", "duplicate q"],
        ["sort=oldest&sort=newest", "duplicate sort"],
        ["sort=bogus", "unknown sort"],
        ["sort=relevance", "relevance without q"],
        ["sort=relevance&q=%20%20", "relevance with whitespace q"],
        ["surname=Wood", "uppercase surname slug"],
        ["parish=%E0%A4%A", "badly percent-encoded slug"],
        [`period=${"a".repeat(65)}`, "overlong period slug"],
        ["record_type=Probate", "uppercase record_type slug"],
        ["theme=land_tenure", "underscore/uppercase-slug invalid"],
      ];
      const problems = [];
      for (const [qs, label] of invalid) {
        const res = await get(qs);
        if (res.status !== 422) problems.push(`${label}: expected 422, got ${res.status}`);
        if (!/role=["']alert["']/.test(res.text)) problems.push(`${label}: 422 body missing role="alert"`);
        if (countCards(res.text) !== 0) problems.push(`${label}: 422 body rendered ${countCards(res.text)} cards`);
      }
      if (problems.length > 0) throw new Error(problems.join("; "));

      // Valid lowercase slug passes; unknown well-formed slug → 200 empty.
      const valid = await get("parish=thorndon");
      assert(valid.status === 200, `valid parish=thorndon expected 200, got ${valid.status}`);
      assert(countCards(valid.text) === 4, `parish=thorndon expected 4 cards, got ${countCards(valid.text)}`);
      const unknown = await get("parish=nowhere");
      assert(unknown.status === 200, `unknown slug expected 200, got ${unknown.status}`);
      assert(countCards(unknown.text) === 0, "unknown slug must render no cards");
      assert(/data-discover-empty/.test(unknown.text), "unknown slug must render the filtered empty state");
      const kindOnly = await get("kind=SURNAME");
      assert(kindOnly.status === 200, `kind-only expected 200, got ${kindOnly.status}`);
      assert(!kindOnly.headers.location, "kind-only must not redirect");
      assert(countCards(kindOnly.text) === 12, `kind-only SURNAME expected 12 cards, got ${countCards(kindOnly.text)}`);

      // DOM check of the 422 input-error state: role=alert, no cards.
      const response = await gotoCommunity(page, baseUrl, "q=wood&q=turner");
      assert(response?.status() === 422, `duplicate q DOM status ${response?.status()}`);
      assert((await page.locator('[role="alert"]').count()) > 0, "422 page must render role=alert");
      assert((await cardCount(page)) === 0, "422 page must render no cards");
      return { note: `${invalid.length} invalid cases → 422 with role=alert and no cards; whitespace q, unknown slug, kind-only 200` };
    },
  });

  registerScenario({
    id: "legacy-301-redirect",
    group: "legacy-301",
    description:
      "GET/HEAD legacy kind+facet → 301 canonical Location preserving q/other criteria/sort/cursor; kind-only 200; POST 405; redirect renders 200",
    viewports: ["1440x900", "390x844"],
    requires: ["core"],
    dependency: "Legacy 301 redirect (task 1.5, Agent 1).",
    async run({ baseUrl, context, page }) {
      const req = context.request;
      const check = async (qs, method, expectedLocation, label) => {
        const res = await req.fetch(`${baseUrl}/community?${qs}`, { method, maxRedirects: 0, timeout: 15000 });
        assert(res.status() === 301, `${label}: expected 301, got ${res.status()}`);
        const loc = res.headers().location;
        assert(loc === expectedLocation, `${label}: Location ${JSON.stringify(loc)}, expected ${JSON.stringify(expectedLocation)}`);
      };
      await check(
        "kind=THEME&facet=probate&q=woods&sort=oldest",
        "GET",
        "/community?q=woods&theme=probate&sort=oldest",
        "legacy theme + q + sort",
      );
      await check(
        "kind=THEME&facet=probate&q=woods&sort=oldest&cursor=abc123",
        "GET",
        "/community?q=woods&theme=probate&sort=oldest&cursor=abc123",
        "legacy preserves cursor last",
      );
      await check(
        "kind=THEME&facet=probate&q=woods&sort=oldest&cursor=abc123",
        "HEAD",
        "/community?q=woods&theme=probate&sort=oldest&cursor=abc123",
        "HEAD redirect",
      );
      await check(
        "kind=SURNAME&facet=wood&parish=thorndon&q=wood&sort=title",
        "GET",
        "/community?q=wood&surname=wood&parish=thorndon&sort=title",
        "legacy preserves other criteria in canonical order",
      );
      await check(
        "kind=RECORD_TYPE&facet=probate&period=1650-1700&theme=probate",
        "GET",
        "/community?record_type=probate&period=1650-1700&theme=probate",
        "legacy converts only kind+facet pair",
      );

      const kindOnly = await req.fetch(`${baseUrl}/community?kind=SURNAME`, { maxRedirects: 0, timeout: 15000 });
      assert(kindOnly.status() === 200, `kind-only expected 200, got ${kindOnly.status()}`);
      assert(!kindOnly.headers().location, "kind-only must not redirect");

      const post = await req.fetch(`${baseUrl}/community?kind=THEME&facet=probate`, {
        method: "POST",
        maxRedirects: 0,
        timeout: 15000,
      });
      assert(post.status() === 405, `POST /community expected 405, got ${post.status()}`);

      // Following the redirect renders the canonical URL with 200.
      const response = await gotoCommunity(page, baseUrl, "kind=THEME&facet=probate&q=woods&sort=oldest");
      assert(response?.status() === 200, `followed legacy redirect status ${response?.status()}`);
      const finalUrl = new URL(page.url());
      assert(finalUrl.pathname === "/community", `canonical path ${finalUrl.pathname}`);
      assert(finalUrl.searchParams.get("theme") === "probate", "canonical URL missing theme=probate");
      assert(finalUrl.searchParams.get("q") === "woods", "canonical URL missing q=woods");
      assert(finalUrl.searchParams.get("sort") === "oldest", "canonical URL missing sort=oldest");
      assert(finalUrl.searchParams.get("kind") === null && finalUrl.searchParams.get("facet") === null, "legacy params must be dropped");
      return { note: "301 Location canonical (GET/HEAD, q/sort/cursor preserved), kind-only 200, POST 405, follow → 200 canonical" };
    },
  });

  // -------------------------------------------------------------------------
  // DX-1 — URL canonicalization + shared URL reproduction
  // -------------------------------------------------------------------------
  registerScenario({
    id: "url-canonicalization-shared",
    group: "search-and-validation",
    description:
      "Shared URL q=wood&surname=wood&parish=thorndon&sort=oldest reproduces active filters, sort, heading and AND results; address bar canonical after interactions",
    viewports: ["1440x900", "390x844"],
    requires: ["core", "filters", "cards"],
    dependency: "Canonical URL + SSR active filters/pickers/sort (Agent 1 task 1.5/1.6, Agent 2 tasks 3.2/3.5).",
    async run({ baseUrl, page, context }) {
      const shared = "q=wood&surname=wood&parish=thorndon&sort=oldest";
      const response = await gotoCommunity(page, baseUrl, shared);
      assert(response?.status() === 200, `shared URL status ${response?.status()}`);
      await waitForResults(page);
      await waitForCardCount(page, 1);
      const slugs = await cardSlugs(page);
      sameList(slugs, ["wood-thorndon-probate-inventories"], "shared URL results");

      const keys = await activeFilterKeys(page);
      assert(keys.some((k) => k.toLowerCase() === "q"), `shared URL active filters missing q (keys ${JSON.stringify(keys)})`);
      assert(keys.some((k) => k.toLowerCase() === "surname"), `missing surname pill (keys ${JSON.stringify(keys)})`);
      assert(keys.some((k) => k.toLowerCase() === "parish"), `missing parish pill (keys ${JSON.stringify(keys)})`);
      const sortValue = await page.locator(SEL.sort).first().inputValue();
      assert(sortValue === "oldest", `sort select value ${sortValue}, expected oldest`);
      const sortLabel = await textOf(page, SEL.sortLabel);
      assert(/oldest/i.test(sortLabel), `sort label ${JSON.stringify(sortLabel)} should say Oldest`);
      const heading = await textOf(page, SEL.heading);
      assert(!/latest public research/i.test(heading), `heading should reflect filters, got ${JSON.stringify(heading)}`);
      const count = await textOf(page, SEL.count);
      assert(/\b1\b/.test(count), `count ${JSON.stringify(count)} should show 1`);

      // Copy the address bar into a fresh page: same criteria + results.
      const copied = page.url();
      const page2 = await context.newPage();
      const res2 = await page2.goto(copied, { waitUntil: "domcontentloaded", timeout: 30000 });
      assert(res2?.status() === 200, `shared copy status ${res2?.status()}`);
      await page2.waitForSelector(SEL.items, { timeout: 6000 });
      await waitForIdle(page2);
      sameList(await cardSlugs(page2), ["wood-thorndon-probate-inventories"], "shared URL copy results");
      await page2.close();

      // Address bar canonical after interaction: facet add pushes canonical params.
      await gotoCommunity(page, baseUrl, "q=wood");
      await waitForResults(page);
      await pickFacet(page, "SURNAME", "wood");
      const url = new URL(page.url());
      const params = [...url.searchParams.keys()];
      assert(url.searchParams.get("q") === "wood", "URL missing q=wood after facet add");
      assert(url.searchParams.get("surname") === "wood", "URL missing surname=wood after facet add");
      assert(!params.includes("cursor"), "address bar must never contain cursor while JS runs");
      assert(!params.includes("sort") || url.searchParams.get("sort") !== "newest", "default sort must be omitted from canonical URL");
      const order = ["q", "surname", "parish", "record_type", "period", "theme", "kind", "sort"];
      const canonical = params.filter((p) => order.includes(p));
      const sorted = [...canonical].sort((a, b) => order.indexOf(a) - order.indexOf(b));
      sameList(canonical, sorted, "canonical parameter order");
      return { note: "shared URL reproduces q/surname/parish + sort=oldest + 1 card; canonical param order after interaction" };
    },
  });

  // -------------------------------------------------------------------------
  // DX-3 — history push/replace/dedupe, Back/Forward, reload, restore, scroll
  // -------------------------------------------------------------------------
  registerScenario({
    id: "history-push-replace-dedupe",
    group: "history-back-forward-reload",
    description:
      "Typing replaces history; Enter with unchanged criteria pushes nothing; changed Enter/facet/sort/clear push exactly one entry; history.state shape",
    viewports: ["1440x900"],
    requires: ["core", "filters"],
    dependency: "History state + push/replace policy (task 1.7 Agent 1, task 3.6 Agent 2).",
    async run({ baseUrl, context, page }) {
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      const startLen = await historyLength(page);

      // Debounced live typing → replaceState only (history length unchanged).
      await typeSearch(page, "wood");
      await waitForUrl(page, (u) => u.searchParams.get("q") === "wood");
      await waitForCardCount(page, 5);
      await page.waitForTimeout(400);
      assert((await historyLength(page)) === startLen, `live typing must replace, not push (history ${await historyLength(page)} vs ${startLen})`);
      let state = await historyState(page);
      assert(state && state.discover === 1, `history.state.discover should be 1, got ${JSON.stringify(state)}`);
      assert(state.criteria && state.criteria.q === "wood", `history.state.criteria.q should be wood: ${JSON.stringify(state)}`);
      assert(Array.isArray(state.pages) && state.pages.length >= 1, `history.state.pages missing: ${JSON.stringify(state)}`);
      assert(typeof state.totalAtLoad === "number" && state.totalAtLoad === 5, `totalAtLoad should be 5: ${JSON.stringify(state)}`);
      assert(typeof state.scrollY === "number", `scrollY should be a number: ${JSON.stringify(state)}`);

      // Enter with unchanged criteria → no duplicate entry.
      const input = page.locator(SEL.searchInput).first();
      await input.press("Enter");
      await page.waitForTimeout(450);
      assert((await historyLength(page)) === startLen, "Enter with unchanged criteria must not push");

      // Change query without waiting for debounce, then Enter → exactly one push.
      await input.fill("turner");
      await input.press("Enter");
      await page.waitForTimeout(350);
      await waitForIdle(page);
      assert((await historyLength(page)) === startLen + 1, `changed Enter should push once (history ${await historyLength(page)}, start ${startLen})`);
      await waitForCardCount(page, 3);

      // Back to wood via search, then facet/sort/remove/clear each push once.
      await search(page, "wood");
      await waitForCardCount(page, 5);
      await page.waitForTimeout(300);
      const afterSearch = await historyLength(page);
      assert(afterSearch === startLen + 2, `changed search should push once (${afterSearch})`);

      await pickFacet(page, "SURNAME", "wood");
      await waitForCardCount(page, 4);
      assert((await historyLength(page)) === afterSearch + 1, "facet selection must push exactly one entry");
      assert(new URL(page.url()).searchParams.get("surname") === "wood", "URL missing surname=wood after picker");

      await selectSort(page, "oldest");
      await page.waitForTimeout(250);
      assert((await historyLength(page)) === afterSearch + 2, "sort change must push exactly one entry");
      assert(new URL(page.url()).searchParams.get("sort") === "oldest", "URL missing sort=oldest");

      await clickRemoveFilterByKeys(page, ["surname"], "Wood");
      await page.waitForTimeout(250);
      assert((await historyLength(page)) === afterSearch + 3, "removing a filter must push exactly one entry");
      assert(new URL(page.url()).searchParams.get("surname") === null, "surname should be removed from URL");

      const clearAll = page.locator(SEL.clearAll).first();
      await clearAll.waitFor({ state: "visible", timeout: 5000 });
      await clearAll.click();
      await waitForIdle(page);
      await page.waitForTimeout(250);
      assert((await historyLength(page)) === afterSearch + 4, "Clear all must push exactly one entry");
      const finalUrl = new URL(page.url());
      assert(finalUrl.pathname === "/community" && finalUrl.search === "", `Clear all should land on /community, got ${page.url()}`);
      await waitForCardCount(page, 12);
      return { note: `typing replace (len ${startLen}), unchanged Enter no-op, changed Enter/facet/sort/remove/clear each +1; state shape verified` };
    },
  });

  registerScenario({
    id: "history-back-forward-criteria",
    group: "history-back-forward-reload",
    description: "Back and Forward across criteria sets restore criteria, pages and results",
    viewports: ["1440x900", "390x844"],
    requires: ["core", "filters"],
    dependency: "History restore on popstate (task 1.7, Agent 1).",
    async run({ baseUrl, page }) {
      await gotoCommunity(page, baseUrl, "q=wood");
      await waitForResults(page);
      await waitForCardCount(page, 5);
      await selectSort(page, "oldest");
      await waitForCardCount(page, 5);
      const oldestFirst = await cardSlugs(page);
      sameList(oldestFirst.slice(0, 2), ["billericay-wood-education", "hutton-wood-inventory"], "q=wood sort=oldest order");
      await pickFacet(page, "PARISH", "hutton");
      await waitForCardCount(page, 2);
      const bUrl = page.url();
      assert(new URL(bUrl).searchParams.get("parish") === "hutton", "URL missing parish=hutton");
      const bSlugs = await cardSlugs(page);
      sameList(bSlugs, ["hutton-wood-inventory", "wood-hutton-deed"], "q=wood&parish=hutton&sort=oldest results");

      await page.goBack({ waitUntil: "domcontentloaded" });
      await waitForUrl(page, (u) => u.searchParams.get("q") === "wood" && u.searchParams.get("sort") === "oldest" && !u.searchParams.get("parish"));
      await waitForCardCount(page, 5);
      sameList(await cardSlugs(page), oldestFirst, "Back restores q=wood&sort=oldest results");
      const backState = await historyState(page);
      assert(backState?.discover === 1 && backState.criteria?.sort === "oldest", `Back state not restored: ${JSON.stringify(backState)}`);

      await page.goForward({ waitUntil: "domcontentloaded" });
      await waitForUrl(page, (u) => u.searchParams.get("parish") === "hutton");
      await waitForCardCount(page, 2);
      sameList(await cardSlugs(page), bSlugs, "Forward restores parish=hutton results");
      return { note: "Back → q=wood&sort=oldest (5 cards order kept); Forward → parish=hutton (2 cards); state restored" };
    },
  });

  registerScenario({
    id: "pagination-load-more",
    group: "pagination-load-more",
    description:
      "Load more appends server-ordered page 2 (12→18), never writes cursor to address, announces live status, removes control at end",
    viewports: ["1440x900", "390x844"],
    requires: ["core", "filters"],
    dependency: "Client pagination/history (task 1.7 Agent 1) + results status (Agent 2).",
    async run({ baseUrl, context, mockUrl, page }) {
      const expected = (await mockExpected(context, mockUrl, "limit=24")).items.map((i) => i.slug);
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      await waitForCardCount(page, 12);
      sameList(await cardSlugs(page), expected.slice(0, 12), "page 1 server order");
      assert((await page.locator(SEL.more).count()) > 0, "Load more control missing on page 1");

      const statusBefore = await page.locator(SEL.status).first().textContent();
      const after = await loadMoreClick(page);
      assert(after === 18, `expected 18 cards after Load more, got ${after}`);
      sameList(await cardSlugs(page), expected, "page 1+2 server order with no duplicates");
      const url = new URL(page.url());
      assert(!url.searchParams.has("cursor"), `address bar must not contain cursor: ${page.url()}`);
      assert(url.search === "", `address bar should remain /community, got ${page.url()}`);
      assert((await page.locator(SEL.more).count()) === 0, "Load more should disappear when nextCursor is null");
      const statusAfter = await page.locator(SEL.status).first().textContent();
      assert(
        /loaded|18|shown/i.test(statusAfter ?? "") || statusAfter !== statusBefore,
        `live status should announce appended results (was ${JSON.stringify(statusBefore)}, now ${JSON.stringify(statusAfter)})`,
      );
      const state = await historyState(page);
      assert(state?.discover === 1, `history.state missing after Load more: ${JSON.stringify(state)}`);
      assert(Array.isArray(state.pages) && state.pages.length === 2, `history.state.pages should hold 2 pages: ${JSON.stringify(state.pages)}`);
      assert(state.totalAtLoad === 18, `totalAtLoad ${state.totalAtLoad}`);
      return { note: "12 → 18 cards in server order, no cursor in URL, pages=2, live status announced" };
    },
  });

  registerScenario({
    id: "reload-after-load-more",
    group: "history-back-forward-reload",
    description: "Reload after Load more keeps all 18 loaded cards (not just page 2 / 6), no cursor in URL, pages restored",
    viewports: ["1440x900", "390x844"],
    requires: ["core"],
    dependency: "History-state pagination restore (task 1.7, Agent 1).",
    async run({ baseUrl, page }) {
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      const after = await loadMoreClick(page);
      assert(after === 18, `pre-reload expected 18 cards, got ${after}`);
      const preReloadState = await historyState(page);
      assert(preReloadState?.pages?.length === 2, `pre-reload history.state.pages should be 2: ${JSON.stringify(preReloadState)}`);
      const before = await cardSlugs(page);

      await page.reload({ waitUntil: "domcontentloaded" });
      await waitForResults(page);
      await page.waitForFunction(() => document.querySelectorAll("[data-discover-items] article.card").length === 18, undefined, {
        timeout: 10000,
      });
      const reloaded = await cardSlugs(page);
      sameList(reloaded, before, "reload keeps all 18 cards in the same order");
      assert(!new URL(page.url()).searchParams.has("cursor"), `reload URL must stay cursor-free: ${page.url()}`);
      const state = await historyState(page);
      assert(state?.pages?.length === 2, `history.state.pages should be restored to 2: ${JSON.stringify(state)}`);
      return { note: "Load more → 18; reload → 18 (not 6); cursor-free address; pages restored" };
    },
  });

  registerScenario({
    id: "expired-cursor-prefix-restore",
    group: "expired-cursor-prefix-restore",
    description:
      "Expired/invalid stored cursor and changed total restore the first valid prefix (12 cards) with an explicit notice, never only the remainder",
    viewports: ["1440x900", "390x844"],
    requires: ["core"],
    dependency: "Prefix restore + notice (task 1.7, Agent 1).",
    async run({ baseUrl, page }) {
      // Phase 1: invalid cursor → 400 → prefix page 1 + notice.
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      await loadMoreClick(page);
      const state = await historyState(page);
      const validPages = state?.pages;
      assert(Array.isArray(validPages) && validPages.length === 2 && validPages[1].cursor, `missing stored page 2 cursor: ${JSON.stringify(state)}`);
      const broken = {
        ...state,
        pages: [{ cursor: null }, { cursor: "v1.12.deadbeef" }],
      };
      await setHistoryState(page, broken);
      await page.reload({ waitUntil: "domcontentloaded" });
      await waitForResults(page);
      await page.locator(SEL.restoreNotice).first().waitFor({ state: "visible", timeout: 8000 });
      await page.waitForTimeout(250);
      const cards = await cardCount(page);
      assert(cards === 12, `invalid cursor restore should keep page-1 prefix (12 cards), got ${cards}`);
      const stateAfter = await historyState(page);
      assert(stateAfter?.pages?.length === 1, `restored state.pages should be clamped to 1: ${JSON.stringify(stateAfter)}`);
      assert(!new URL(page.url()).searchParams.has("cursor"), "restore must not leave a cursor in the URL");

      // Phase 2: changed total on the cursor page → prefix restore + notice.
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      await loadMoreClick(page);
      const goodState = await historyState(page);
      assert(goodState?.pages?.length === 2, "missing 2-page state before changed-total restore");
      const mutate = await mutateDiscoverResponse(page, (json) => ({ ...json, total: 17 }), { cursorOnly: true });
      try {
        await page.reload({ waitUntil: "domcontentloaded" });
        await waitForResults(page);
        await page.locator(SEL.restoreNotice).first().waitFor({ state: "visible", timeout: 8000 });
        await page.waitForTimeout(250);
        const prefixCount = await cardCount(page);
        assert(prefixCount === 12, `changed-total restore should keep the valid prefix (12 cards), got ${prefixCount}`);
        const noticeText = await textOf(page, SEL.restoreNotice);
        assert(/changed|latest|showing/i.test(noticeText), `restore notice copy unexpected: ${JSON.stringify(noticeText)}`);
      } finally {
        await mutate.dispose();
      }
      return { note: "invalid cursor → 12-card prefix + notice; changed total → 12-card prefix + notice; state clamped" };
    },
  });

  registerScenario({
    id: "scroll-restore-return-from-article",
    group: "history-back-forward-reload",
    description:
      "Returning from an article via Back restores criteria, loaded pages (18 cards), sort, view mode and scroll position without duplicates",
    viewports: ["1440x900", "390x844"],
    requires: ["core", "filters", "cards"],
    dependency: "Scroll restore + card navigation + history state (tasks 1.7 Agent 1, 4.1 Agent 3).",
    async run({ baseUrl, page }) {
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      await loadMoreClick(page);
      await page.waitForTimeout(300);
      // Scroll down and click a card that is visible at that position (no
      // scrollIntoView after saving scrollY — the restore target must be the
      // position the reader actually clicked from).
      let target = null;
      let scrollBefore = 0;
      for (const y of [1200, 900, 1500, 600]) {
        await page.evaluate((top) => window.scrollTo(0, top), y);
        await page.waitForTimeout(450); // throttled scrollY persisted into history.state
        target = await page.evaluate(() => {
          const cards = Array.from(document.querySelectorAll("[data-discover-items] article.card"));
          for (const card of cards) {
            const r = card.getBoundingClientRect();
            if (r.top > 80 && r.bottom < window.innerHeight - 20 && r.width > 0) {
              const link = card.querySelector("a[data-discover-card-link], h3 a");
              const slug =
                card.getAttribute("data-article-slug") ||
                (link?.getAttribute("href") || "").split("/").filter(Boolean).pop();
              return {
                slug,
                x: r.left + r.width / 2,
                y: r.top + r.height * 0.65,
              };
            }
          }
          return null;
        });
        if (target && target.slug) {
          scrollBefore = await page.evaluate(() => window.scrollY);
          break;
        }
      }
      assert(target && target.slug, "no card visible at the scrolled position");
      const targetSlug = target.slug;
      const beforeSlugs = await cardSlugs(page);
      assert(new Set(beforeSlugs).size === 18, `expected 18 unique cards before navigation, got ${new Set(beforeSlugs).size}`);
      await Promise.all([
        page.waitForURL((u) => u.pathname === `/community/${targetSlug}`, { timeout: 10000 }),
        page.mouse.click(target.x, target.y),
      ]);
      await page.waitForLoadState("domcontentloaded");

      await page.goBack({ waitUntil: "domcontentloaded" });
      await waitForUrl(page, (u) => u.pathname === "/community");
      await waitForResults(page);
      await page.waitForFunction(() => document.querySelectorAll("[data-discover-items] article.card").length === 18, undefined, {
        timeout: 10000,
      });
      await page.waitForTimeout(500);
      const afterSlugs = await cardSlugs(page);
      sameList(afterSlugs, beforeSlugs, "Back from article restores all 18 cards without duplicates");
      const scrollAfter = await page.evaluate(() => window.scrollY);
      const delta = Math.abs(scrollAfter - scrollBefore);
      assert(delta <= 220, `scroll position not restored: before ${scrollBefore}, after ${scrollAfter} (delta ${delta})`);
      const state = await historyState(page);
      assert(state?.discover === 1 && state.pages?.length === 2, `history state lost after article round-trip: ${JSON.stringify(state)}`);
      return { note: `18 cards + scroll ${scrollBefore}→${scrollAfter} (Δ${Math.round(delta)}) restored after Back from /community/${targetSlug}` };
    },
  });

  // -------------------------------------------------------------------------
  // DX-5/DX-6 — multi-facet pickers, counts, active filters
  // -------------------------------------------------------------------------
  registerScenario({
    id: "multi-facet-filtering",
    group: "multi-facet-filtering",
    description:
      "Five pickers: choose surname + parish (AND) updates URL/results/counts (disjunctive incl zero-count), full vocabulary on empty result, request sends repeated facet params",
    viewports: ["1440x900", "390x844"],
    requires: ["core", "filters"],
    dependency: "Five pickers + counts + active filters (task 3.1/3.2 Agent 2), criteria codec (Agent 1).",
    async run({ baseUrl, page }) {
      const tracker = await trackDiscoverRequests(page);
      try {
        await gotoCommunity(page, baseUrl);
        await waitForResults(page);
        await waitForCardCount(page, 12);

        // Select Surname=wood via picker.
        await pickFacet(page, "SURNAME", "wood");
        await waitForUrl(page, (u) => u.searchParams.get("surname") === "wood");
        await waitForCardCount(page, 4);
        assert(new URL(page.url()).searchParams.get("parish") === null, "parish should not be set yet");

        // Open Parish picker: disjunctive counts for surname=wood.
        const parishPicker = await openPicker(page, "parish");
        const parishPanel = parishPicker.panel;
        const countFor = async (panel, kind, slug) => {
          const option = panel.locator(optionSelector(kind, slug)).first();
          await option.waitFor({ state: "visible", timeout: 4000 });
          const count = option.locator("[data-facet-count]").first();
          if ((await count.count()) === 0) {
            throw new Error(`option ${kind}:${slug} missing [data-facet-count]: ${JSON.stringify((await option.textContent()) ?? "")}`);
          }
          const countText = ((await count.textContent()) ?? "").trim();
          const m = countText.match(/\d+/);
          if (!m) throw new Error(`no count found for ${kind}:${slug} in ${JSON.stringify(countText)}`);
          return Number(m[0]);
        };
        const thorndonCount = await countFor(parishPanel, "PARISH", "thorndon");
        const huttonCount = await countFor(parishPanel, "PARISH", "hutton");
        const billericayCount = await countFor(parishPanel, "PARISH", "billericay");
        assert(thorndonCount === 1, `PARISH:thorndon disjunctive count should be 1 for surname=wood, got ${thorndonCount}`);
        assert(huttonCount === 2, `PARISH:hutton disjunctive count should be 2, got ${huttonCount}`);
        assert(billericayCount === 1, `PARISH:billericay disjunctive count should be 1, got ${billericayCount}`);

        // Choose Parish=thorndon from the open panel → AND with surname.
        await parishPanel.locator(optionSelector("PARISH", "thorndon")).first().click({ timeout: 4000 });
        await waitForIdle(page);
        await page.waitForTimeout(150);
        await waitForUrl(page, (u) => u.searchParams.get("surname") === "wood" && u.searchParams.get("parish") === "thorndon");
        await waitForCardCount(page, 1);
        sameList(await cardSlugs(page), ["wood-thorndon-probate-inventories"], "surname=wood&parish=thorndon AND result");

        // The API request carried both repeated facets (canonical kind order).
        const last = tracker.seen[tracker.seen.length - 1];
        const lastUrl = new URL(last);
        const facets = lastUrl.searchParams.getAll("facet");
        assert(
          facets.includes("SURNAME:wood") && facets.includes("PARISH:thorndon"),
          `request facets ${JSON.stringify(facets)} should include SURNAME:wood and PARISH:thorndon`,
        );
        assert(facets.indexOf("SURNAME:wood") < facets.indexOf("PARISH:thorndon"), `facets not in canonical order: ${JSON.stringify(facets)}`);

        // Counts update: Surname picker ignores own selection (base parish=thorndon).
        const surnamePicker = await openPicker(page, "surname");
        const woodCount = await countFor(surnamePicker.panel, "SURNAME", "wood");
        const petreCount = await countFor(surnamePicker.panel, "SURNAME", "petre");
        const turnerCount = await countFor(surnamePicker.panel, "SURNAME", "turner");
        assert(woodCount === 1, `SURNAME:wood count should be 1, got ${woodCount}`);
        assert(petreCount === 2, `SURNAME:petre count should be 2, got ${petreCount}`);
        assert(turnerCount === 0, `zero-count SURNAME:turner should be listed with 0, got ${turnerCount}`);
        const optionCount = await surnamePicker.panel.locator("a[data-discover-option]").count();
        assert(optionCount >= 6, `surname picker should list full vocabulary (>=6), got ${optionCount}`);

        // Empty result still lists the full vocabulary.
        await gotoCommunity(page, baseUrl, "parish=nowhere");
        await waitForResults(page);
        const emptyPicker = await openPicker(page, "surname");
        const emptyOptions = await emptyPicker.panel.locator("a[data-discover-option]").count();
        assert(emptyOptions >= 6, `empty result should still list vocabulary (>=6 surname options), got ${emptyOptions}`);
        const nowhere = emptyPicker.panel.locator(optionSelector("PARISH", "nowhere"));
        assert((await nowhere.count()) === 0, "unknown slug must not appear as a picker option");
        await closePickerWithEscape(page, "surname");
        return {
          note: "surname=wood + parish=thorndon → 1 card; disjunctive counts (thorndon 1, hutton 2, billericay 1; surname wood 1, petre 2, turner 0); empty result keeps 6+ options",
        };
      } finally {
        await tracker.dispose();
      }
    },
  });

  registerScenario({
    id: "active-filters-remove-clear",
    group: "multi-facet-filtering",
    description:
      "Active filter pills: remove one keeps others; Clear search removes only q; Clear all resets q/facets/sort to Newest; kind-only and unknown slug removable",
    viewports: ["1440x900", "390x844"],
    requires: ["core", "filters"],
    dependency: "Active filter region + clear controls (task 3.2, Agent 2).",
    async run({ baseUrl, page }) {
      await gotoCommunity(page, baseUrl, "q=wood&surname=wood&parish=thorndon&sort=oldest");
      await waitForResults(page);
      await waitForCardCount(page, 1);
      assert((await page.locator(SEL.activeFilters).count()) > 0, "active filters region missing");
      const keys = await activeFilterKeys(page);
      for (const wanted of ["q", "surname", "parish"]) {
        assert(keys.some((k) => k.toLowerCase() === wanted), `active pill ${wanted} missing (keys ${JSON.stringify(keys)})`);
      }

      // Remove Surname → keeps q + parish + sort=oldest → 2 results.
      await clickRemoveFilterByKeys(page, ["surname"], "Wood");
      await waitForUrl(
        page,
        (u) => u.searchParams.get("q") === "wood" && u.searchParams.get("parish") === "thorndon" && !u.searchParams.get("surname") && u.searchParams.get("sort") === "oldest",
      );
      await waitForCardCount(page, 2);
      sameList(
        (await cardSlugs(page)).sort(),
        ["thorndon-probate-dispute", "wood-thorndon-probate-inventories"],
        "q=wood&parish=thorndon&sort=oldest results",
      );

      // Clear search → removes only q, keeps parish + sort.
      const clearSearch = page.locator(SEL.clearSearch).first();
      await clearSearch.waitFor({ state: "visible", timeout: 5000 });
      await clearSearch.click();
      await waitForIdle(page);
      await waitForUrl(page, (u) => !u.searchParams.get("q") && u.searchParams.get("parish") === "thorndon" && u.searchParams.get("sort") === "oldest");
      await waitForCardCount(page, 4);
      const keysAfterClear = await activeFilterKeys(page);
      assert(!keysAfterClear.some((k) => k.toLowerCase() === "q"), `q pill should be gone after Clear search (${JSON.stringify(keysAfterClear)})`);

      // Clear all → /community, sort Newest, unfiltered 12 cards.
      const clearAll = page.locator(SEL.clearAll).first();
      await clearAll.waitFor({ state: "visible", timeout: 5000 });
      await clearAll.click();
      await waitForIdle(page);
      await waitForUrl(page, (u) => u.pathname === "/community" && u.search === "");
      await waitForCardCount(page, 12);
      assert((await page.locator(SEL.activeFilter).count()) === 0, "no active pills after Clear all");
      const sortValue = await page.locator(SEL.sort).first().inputValue();
      assert(sortValue === "newest", `Clear all must reset sort to newest, got ${sortValue}`);
      const heading = await textOf(page, SEL.heading);
      assert(/latest public research/i.test(heading), `unfiltered heading should be Latest public research, got ${JSON.stringify(heading)}`);

      // Kind-only removable.
      await gotoCommunity(page, baseUrl, "kind=SURNAME&q=wood");
      await waitForResults(page);
      await waitForCardCount(page, 5);
      const kindKeys = await activeFilterKeys(page);
      assert(kindKeys.some((k) => /kind/i.test(k)), `kind-only pill missing (keys ${JSON.stringify(kindKeys)})`);
      await clickRemoveFilterByKeys(page, ["kind", "kind:surname", "surname-kind"], "surname");
      await waitForUrl(page, (u) => u.searchParams.get("q") === "wood" && !u.searchParams.get("kind"));
      await waitForCardCount(page, 5);

      // Unknown slug is removable.
      await gotoCommunity(page, baseUrl, "parish=nowhere");
      await waitForResults(page);
      const unknownKeys = await activeFilterKeys(page);
      assert(unknownKeys.some((k) => k.toLowerCase() === "parish"), `unknown-slug pill missing (keys ${JSON.stringify(unknownKeys)})`);
      await clickRemoveFilterByKeys(page, ["parish"], "nowhere");
      await waitForUrl(page, (u) => u.pathname === "/community" && u.search === "");
      await waitForCardCount(page, 12);
      return { note: "remove surname → 2 cards; Clear search keeps parish+sort; Clear all → /community newest; kind-only & unknown slug pills removable" };
    },
  });

  // -------------------------------------------------------------------------
  // DX-7/DX-8 — heading/count, loading, error/retry, empty states
  // -------------------------------------------------------------------------
  registerScenario({
    id: "dynamic-heading-count",
    group: "search-and-validation",
    description:
      "Dynamic heading + exact count from API total; changed total from a later cursor response replaces the old count; unknown/absent count not fabricated",
    viewports: ["1440x900", "390x844"],
    requires: ["core", "filters"],
    dependency: "Dynamic heading/count (task 3.3 Agent 2) + total mapping (Agent 1/4 contract).",
    async run({ baseUrl, page }) {
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      const baseHeading = await textOf(page, SEL.heading);
      assert(/latest public research/i.test(baseHeading), `default heading unexpected: ${JSON.stringify(baseHeading)}`);
      const baseCount = await textOf(page, SEL.count);
      assert(/\b18\b/.test(baseCount), `default count should show 18, got ${JSON.stringify(baseCount)}`);

      await gotoCommunity(page, baseUrl, "q=wood&parish=thorndon");
      await waitForResults(page);
      const filteredHeading = await textOf(page, SEL.heading);
      assert(!/latest public research/i.test(filteredHeading), `filtered heading must replace Latest public research: ${JSON.stringify(filteredHeading)}`);
      assert(/wood|thorndon/i.test(filteredHeading), `filtered heading should name active criteria: ${JSON.stringify(filteredHeading)}`);
      const filteredCount = await textOf(page, SEL.count);
      assert(/\b2\b/.test(filteredCount), `filtered count should show 2 (mock corpus matches), got ${JSON.stringify(filteredCount)}`);

      // Changed total on the cursor response must replace the stale count.
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      const mutate = await mutateDiscoverResponse(page, (json) => ({ ...json, total: 17 }), { cursorOnly: true });
      try {
        await loadMoreClick(page);
        await page.waitForTimeout(300);
        const changedCount = await textOf(page, SEL.count);
        assert(/\b17\b/.test(changedCount), `count should update to latest total 17, got ${JSON.stringify(changedCount)}`);
        assert(!/\b18\b/.test(changedCount), `stale 18 must not be displayed alongside new total: ${JSON.stringify(changedCount)}`);
      } finally {
        await mutate.dispose();
      }
      return { note: "default 18, filtered heading names criteria + count 1, cursor total 17 replaces 18" };
    },
  });

  registerScenario({
    id: "loading-feedback",
    group: "search-and-validation",
    description:
      "Slow request shows visible loading indicator + aria-busy, keeps previous results until the new response, then replaces atomically",
    viewports: ["1440x900", "390x844"],
    requires: ["core", "filters"],
    dependency: "Loading feedback after delay (task 3.3 Agent 2; client abort Agent 1).",
    async run({ baseUrl, page }) {
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      await waitForCardCount(page, 12);
      const delay = await delayDiscover(page, 900, { times: 1 });
      try {
        await search(page, "wood");
        await page.locator(SEL.loading).first().waitFor({ state: "visible", timeout: 3000 });
        const busy = await page.locator(SEL.results).first().getAttribute("aria-busy");
        assert(busy === "true", `aria-busy should be true while loading, got ${busy}`);
        const cardsDuringLoad = await cardCount(page);
        assert(cardsDuringLoad === 12, `previous results should stay visible while loading, got ${cardsDuringLoad}`);
        await waitForCardCount(page, 5);
        await waitForIdle(page);
        await page.locator(SEL.loading).first().waitFor({ state: "hidden", timeout: 3000 });
        assert((await page.locator(SEL.results).first().getAttribute("aria-busy")) === "false", "aria-busy should clear after response");
      } finally {
        await delay.dispose();
      }
      return { note: "loading indicator visible + aria-busy during 900ms delay; 12 cards kept, then replaced by 5" };
    },
  });

  registerScenario({
    id: "error-503-retry-preserves-criteria",
    group: "search-and-validation",
    description:
      "503 renders role=alert error with Retry; Retry re-requests the same q/facets/sort and renders results once the backend recovers",
    viewports: ["1440x900", "390x844"],
    requires: ["core", "filters"],
    dependency: "Error/Retry states (task 3.4 Agent 2) + client retry (Agent 1).",
    async run({ baseUrl, page }) {
      await gotoCommunity(page, baseUrl, "q=wood&sort=oldest");
      await waitForResults(page);
      await waitForCardCount(page, 5);
      const fail = await failDiscover(page, { status: 503, times: 1 });
      try {
        await selectSort(page, "title");
        await page.locator(SEL.error).first().waitFor({ state: "visible", timeout: 5000 });
        const errorRole = await page.locator(SEL.error).first().getAttribute("role");
        assert(errorRole === "alert", `error block role should be alert, got ${errorRole}`);
        const retry = page.locator(SEL.retry).first();
        await retry.waitFor({ state: "visible", timeout: 4000 });
        const sortAfterError = await page.locator(SEL.sort).first().inputValue();
        assert(sortAfterError === "title", `sort criterion lost on error: ${sortAfterError}`);
        const inputValue = await page.locator(SEL.searchInput).first().inputValue();
        assert(inputValue === "wood", `query criterion lost on error: ${JSON.stringify(inputValue)}`);

        const failedRequest = fail.seen[0];
        assert(failedRequest, "no failed request captured");
        const failedUrl = new URL(failedRequest);
        assert(failedUrl.searchParams.get("q") === "wood" && failedUrl.searchParams.get("sort") === "title", `failed request criteria wrong: ${failedRequest}`);

        await retry.click({ timeout: 5000 });
        const retryDeadline = Date.now() + 8000;
        while (fail.seen.length < 2 && Date.now() < retryDeadline) await page.waitForTimeout(50);
        const retriedRequest = fail.seen[1];
        assert(retriedRequest, "Retry did not issue a second request");
        await page.locator(SEL.error).first().waitFor({ state: "hidden", timeout: 5000 });
        await page.waitForFunction(() => document.querySelectorAll("[data-discover-items] article.card").length === 5, undefined, {
          timeout: 8000,
        });
        await waitForIdle(page);
        const retriedUrl = new URL(retriedRequest);
        assert(retriedUrl.searchParams.get("q") === "wood", `retry query changed: ${retriedRequest}`);
        assert(retriedUrl.searchParams.get("sort") === "title", `retry sort changed: ${retriedRequest}`);
        sameList(
          await cardSlugs(page),
          [
            "thorndon-probate-dispute",
            "wood-hutton-deed",
            "hutton-wood-inventory",
            "wood-thorndon-probate-inventories",
            "billericay-wood-education",
          ],
          "recovered q=wood&sort=title order",
        );
        assert((await page.locator(SEL.error).count()) === 0, "error block should disappear after Retry succeeds");
      } finally {
        await fail.dispose();
      }
      return { note: "503 role=alert; Retry re-sent q=wood&sort=title unchanged and rendered 5 title-ordered cards" };
    },
  });

  registerScenario({
    id: "empty-states",
    group: "search-and-validation",
    description:
      "Filtered empty (unknown slug / q with no match) shows guidance with working remove/clear actions; unfiltered empty stays honest",
    viewports: ["1440x900", "390x844"],
    requires: ["core", "filters"],
    dependency: "Empty states + actions (task 3.4 Agent 2).",
    async run({ baseUrl, page }) {
      await gotoCommunity(page, baseUrl, "q=notebook");
      await waitForResults(page);
      await page.locator(SEL.empty).first().waitFor({ state: "visible", timeout: 5000 });
      assert((await cardCount(page)) === 0, "q=notebook (public) should show no cards");
      const emptyText = await textOf(page, SEL.empty);
      assert(/no published research|matches these filters/i.test(emptyText), `filtered empty copy unexpected: ${JSON.stringify(emptyText)}`);
      const qBefore = await activeFilterKeys(page);
      assert(qBefore.some((k) => k.toLowerCase() === "q"), "filtered empty must keep the active q criterion");
      const clear = page.locator(SEL.clearAll).or(page.locator(SEL.clearSearch)).first();
      await clear.waitFor({ state: "visible", timeout: 4000 });
      await clear.click();
      await waitForIdle(page);
      await page.waitForFunction(() => document.querySelectorAll("[data-discover-items] article.card").length === 12, undefined, { timeout: 8000 });

      // Unfiltered empty via injected empty response (honest copy, not filtered guidance).
      await gotoCommunity(page, baseUrl, "q=wood");
      await waitForResults(page);
      const mutate = await mutateDiscoverResponse(
        page,
        (json, url) => (url.searchParams.get("q") ? json : { items: [], nextCursor: null, total: 0, facets: [] }),
        { times: 1 },
      );
      try {
        await search(page, "");
        await page.waitForTimeout(350);
        await page.locator(SEL.empty).first().waitFor({ state: "visible", timeout: 5000 });
        const unfilteredText = await textOf(page, SEL.empty);
        assert(!/matches these filters/i.test(unfilteredText), `unfiltered empty should not use filtered copy: ${JSON.stringify(unfilteredText)}`);
      } finally {
        await mutate.dispose();
      }
      return { note: "filtered empty keeps criteria with working clear; unfiltered empty honest" };
    },
  });

  // -------------------------------------------------------------------------
  // DX-9 — sorting
  // -------------------------------------------------------------------------
  registerScenario({
    id: "sorting-across-pages",
    group: "sorting-across-pages",
    description:
      "Sort control: Newest/Oldest/A–Z + Relevance only with q; server order across pages; sort change resets pagination; label reflects sort; requests carry sort",
    viewports: ["1440x900", "390x844"],
    requires: ["core", "filters"],
    dependency: "Server-side sort control (task 3.5 Agent 2) + criteria codec (Agent 1).",
    async run({ baseUrl, context, mockUrl, page }) {
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      const select = page.locator(SEL.sort).first();
      await select.waitFor({ state: "visible", timeout: 5000 });
      const optionsWithoutQ = await select.evaluate((el) => Array.from(el.options).map((o) => o.value));
      assert(optionsWithoutQ.includes("newest") && optionsWithoutQ.includes("oldest") && optionsWithoutQ.includes("title"), `sort options missing: ${JSON.stringify(optionsWithoutQ)}`);
      assert(!optionsWithoutQ.includes("relevance"), `relevance must be hidden without q: ${JSON.stringify(optionsWithoutQ)}`);

      const tracker = await trackDiscoverRequests(page);
      try {
        const oldestExpected = (await mockExpected(context, mockUrl, "sort=oldest&limit=24")).items.map((i) => i.slug);
        await selectSort(page, "oldest");
        await waitForUrl(page, (u) => u.searchParams.get("sort") === "oldest");
        await waitForCardCount(page, 12);
        sameList(await cardSlugs(page), oldestExpected.slice(0, 12), "oldest page 1 server order");
        const label = await textOf(page, SEL.sortLabel);
        assert(/oldest/i.test(label), `sort label should say Oldest, got ${JSON.stringify(label)}`);
        await loadMoreClick(page);
        sameList(await cardSlugs(page), oldestExpected, "oldest across pages 1+2 (18 unique)");
        const sortRequests = tracker.seen.map((u) => new URL(u).searchParams.get("sort"));
        assert(sortRequests.every((s) => s === "oldest"), `all paged requests must carry sort=oldest, got ${JSON.stringify(sortRequests)}`);

        // Changing sort resets pagination to page 1 of the new order.
        const titleExpected = (await mockExpected(context, mockUrl, "sort=title&limit=24")).items.map((i) => i.slug);
        await selectSort(page, "title");
        await waitForUrl(page, (u) => u.searchParams.get("sort") === "title");
        await waitForCardCount(page, 12);
        sameList(await cardSlugs(page), titleExpected.slice(0, 12), "title sort resets to first page");
        const resetState = await historyState(page);
        assert(resetState?.pages?.length === 1, `sort change must reset history pages to 1: ${JSON.stringify(resetState)}`);

        // Relevance offered only with a query.
        await gotoCommunity(page, baseUrl, "q=wood");
        await waitForResults(page);
        const optionsWithQ = await page.locator(SEL.sort).first().evaluate((el) => Array.from(el.options).map((o) => o.value));
        for (const v of ["newest", "oldest", "title", "relevance"]) {
          assert(optionsWithQ.includes(v), `sort option ${v} missing with q active: ${JSON.stringify(optionsWithQ)}`);
        }
        const relExpected = (await mockExpected(context, mockUrl, "q=wood&sort=relevance&limit=24")).items.map((i) => i.slug);
        await selectSort(page, "relevance");
        await waitForUrl(page, (u) => u.searchParams.get("q") === "wood" && u.searchParams.get("sort") === "relevance");
        await page.waitForTimeout(200);
        await waitForIdle(page);
        sameList(await cardSlugs(page), relExpected, "relevance order from server");
      } finally {
        await tracker.dispose();
      }
      return { note: "oldest/title/relevance server order across pages; relevance only with q; sort change resets pages to 1" };
    },
  });

  // -------------------------------------------------------------------------
  // DX-4 — no-JS (load more, start over, invalid cursor, links, cursor upgrade)
  // -------------------------------------------------------------------------
  registerScenario({
    id: "no-js-including-cursor-upgrade",
    group: "no-js-including-cursor-upgrade",
    description:
      "No-JS: Load more link with cursor, cursor page 200 + Start from beginning, invalid cursor 400 alert with reset link, legacy redirect, active-filter links; JS upgrades cursor URL (replaceState + prepend page 1)",
    viewports: ["1440x900", "390x844"],
    requires: ["core", "filters"],
    dependency: "No-JS links + cursor URL upgrade (task 1.7 Agent 1) + active filter links (task 3.2 Agent 2).",
    async run({ baseUrl, mockUrl, browser, viewport, mediaBody, page }) {
      const noJs = await isolatedPage(browser, viewport, { javaScriptEnabled: false, mediaBody });
      try {
        const p = noJs.page;
        // Load more link carries criteria + cursor; cursor page shows remainder.
        const res = await gotoCommunity(p, baseUrl, "sort=oldest");
        assert(res?.status() === 200, `no-JS /community?sort=oldest status ${res?.status()}`);
        const more = p.locator(SEL.more).first();
        await more.waitFor({ state: "visible", timeout: 5000 });
        const moreHref = await more.getAttribute("href");
        assert(moreHref && moreHref.includes("cursor="), `no-JS Load more href missing cursor: ${moreHref}`);
        assert(moreHref.includes("sort=oldest"), `no-JS Load more href must keep sort=oldest: ${moreHref}`);
        await Promise.all([p.waitForNavigation({ waitUntil: "domcontentloaded" }), more.click()]);
        assert((await cardCount(p)) === 6, `no-JS cursor page should render only the remaining 6 items, got ${await cardCount(p)}`);
        assert(new URL(p.url()).searchParams.get("sort") === "oldest", "cursor page lost sort=oldest");
        const startOver = p.locator(SEL.startOver).first();
        await startOver.waitFor({ state: "visible", timeout: 4000 });
        const startOverHref = await startOver.getAttribute("href");
        assert(startOverHref && !startOverHref.includes("cursor="), `Start from the beginning must drop cursor: ${startOverHref}`);
        assert(startOverHref.includes("sort=oldest"), `Start from the beginning must keep sort=oldest: ${startOverHref}`);
        await Promise.all([p.waitForNavigation({ waitUntil: "domcontentloaded" }), startOver.click()]);
        assert((await cardCount(p)) === 12, `start-over should render page 1 (12 cards), got ${await cardCount(p)}`);
        assert(!p.url().includes("cursor="), `start-over URL still has cursor: ${p.url()}`);

        // Invalid no-JS cursor → 400 alert page keeping criteria, dropping cursor.
        const bad = await gotoCommunity(p, baseUrl, "kind=SURNAME&cursor=bad");
        assert(bad?.status() === 400, `invalid no-JS cursor expected 400, got ${bad?.status()}`);
        assert((await p.locator('[role="alert"]').count()) > 0, "invalid cursor page must render role=alert");
        const resetLinks = await p.locator("a[href]").evaluateAll((els) => els.map((el) => el.getAttribute("href")));
        const reset = resetLinks.find((h) => h && h.includes("kind=SURNAME") && !h.includes("cursor="));
        assert(reset, `invalid cursor page must offer a reset link keeping kind=SURNAME without cursor: ${JSON.stringify(resetLinks)}`);

        // Legacy redirect works without JS and lands on canonical URL.
        const legacy = await gotoCommunity(p, baseUrl, "kind=THEME&facet=probate&q=woods&sort=oldest");
        assert(legacy?.status() === 200, `no-JS legacy redirect final status ${legacy?.status()}`);
        const canonical = new URL(p.url());
        assert(canonical.searchParams.get("theme") === "probate" && canonical.searchParams.get("sort") === "oldest" && !canonical.searchParams.get("kind"), `no-JS legacy address not canonical: ${p.url()}`);

        // Active filter remove + Clear all are real links without JS.
        const filtered = await gotoCommunity(p, baseUrl, "q=wood&surname=wood&parish=thorndon");
        assert(filtered?.status() === 200, `no-JS filtered page status ${filtered?.status()}`);
        const removeHrefs = await p.locator(SEL.removeFilter).evaluateAll((els) => els.map((el) => el.getAttribute("href")));
        assert(removeHrefs.some((h) => h && h.includes("q=wood") && h.includes("surname=wood") && !h.includes("parish=")), `no-JS parish remove link wrong: ${JSON.stringify(removeHrefs)}`);
        const clearAllHref = await p.locator(SEL.clearAll).first().getAttribute("href");
        assert(clearAllHref === "/community" || clearAllHref?.endsWith("/community"), `no-JS Clear all link should be /community, got ${clearAllHref}`);
        // Click the parish remove link specifically (href drops parish=).
        const parishLink = p.locator(`${SEL.removeFilter}[href*="q=wood"][href*="surname=wood"]`).first();
        if ((await parishLink.count()) > 0) {
          await Promise.all([p.waitForNavigation({ waitUntil: "domcontentloaded" }), parishLink.click()]);
        } else {
          const idx = removeHrefs.findIndex((h) => h && h.includes("q=wood") && h.includes("surname=wood") && !h.includes("parish="));
          await Promise.all([p.waitForNavigation({ waitUntil: "domcontentloaded" }), p.locator(SEL.removeFilter).nth(idx).click()]);
        }
        const afterRemove = new URL(p.url());
        assert(afterRemove.searchParams.get("q") === "wood" && afterRemove.searchParams.get("surname") === "wood" && !afterRemove.searchParams.get("parish"), `no-JS remove kept wrong criteria: ${p.url()}`);
        assert((await cardCount(p)) === 4, `no-JS after removing parish should show 4 cards, got ${await cardCount(p)}`);
        await Promise.all([p.waitForNavigation({ waitUntil: "domcontentloaded" }), p.locator(SEL.clearAll).first().click()]);
        assert(new URL(p.url()).search === "", `no-JS Clear all should land on /community, got ${p.url()}`);
        assert((await cardCount(p)) === 12, `no-JS Clear all should show 12 cards, got ${await cardCount(p)}`);
      } finally {
        await noJs.context.close().catch(() => {});
      }

      // JS upgrades a no-JS cursor URL: replaceState to criteria-only URL,
      // stores pages [{cursor:null},{cursor}], fetches page 1 and prepends.
      const apiRes = await apiGet(page.context().request, `${mockUrl}/api/public/discover?kind=SURNAME&limit=12`);
      const cursor = apiRes.body?.nextCursor;
      assert(typeof cursor === "string" && cursor.length > 0, "mock API missing nextCursor for kind=SURNAME");
      await page.goto(`${baseUrl}/community?kind=SURNAME&cursor=${encodeURIComponent(cursor)}`, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      });
      await waitForUrl(page, (u) => u.pathname === "/community" && u.searchParams.get("kind") === "SURNAME" && !u.searchParams.has("cursor"));
      await page.waitForFunction(() => document.querySelectorAll("[data-discover-items] article.card").length === 18, undefined, {
        timeout: 10000,
      });
      await waitForIdle(page);
      const state = await historyState(page);
      assert(state?.discover === 1, `cursor upgrade history.state.discover missing: ${JSON.stringify(state)}`);
      assert(Array.isArray(state.pages) && state.pages.length === 2, `cursor upgrade pages should be 2: ${JSON.stringify(state.pages)}`);
      assert(state.pages[1]?.cursor === cursor, `cursor upgrade did not store cursor: ${JSON.stringify(state.pages)}`);
      const upgraded = await cardSlugs(page);
      assert(new Set(upgraded).size === 18, `cursor upgrade must dedupe to 18 unique cards, got ${new Set(upgraded).size}`);
      await page.reload({ waitUntil: "domcontentloaded" });
      await waitForResults(page);
      await page.waitForFunction(() => document.querySelectorAll("[data-discover-items] article.card").length === 18, undefined, {
        timeout: 10000,
      });
      return { note: "no-JS load more 12→6→start-over; invalid cursor 400 alert; legacy redirect; filter links; JS upgrade 18 cards + reload keeps 18" };
    },
  });

  registerScenario({
    id: "qa-error-boot-and-picker-focus",
    group: "no-js-including-cursor-upgrade",
    description:
      "Independent-QA regressions: server-rendered 400/422 error pages stay intact under JS; valid cursor upgrade removes Start-over and shows the full result set; picker keyboard selection returns focus to its trigger; Enter opens the panel with focus inside",
    viewports: ["1440x900", "390x844"],
    requires: ["core", "filters", "cards"],
    dependency: "Boot error guard + cursor upgrade (Agent 1), picker focus handoff (Agent 2), overlay keyboard (Agent 1).",
    async run({ baseUrl, mockUrl, page }) {
      // 1) Valid no-JS cursor URL upgraded by JS: 18 cards, count, no stale
      //    Start-over, URL canonical, no error block.
      const apiRes = await apiGet(page.context().request, `${mockUrl}/api/public/discover?kind=SURNAME&limit=12`);
      const cursor = apiRes.body?.nextCursor;
      assert(typeof cursor === "string" && cursor.length > 0, "mock API missing nextCursor for cursor-upgrade check");
      await page.goto(`${baseUrl}/community?kind=SURNAME&cursor=${encodeURIComponent(cursor)}`, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      });
      await waitForUrl(page, (u) => u.pathname === "/community" && u.searchParams.get("kind") === "SURNAME" && !u.searchParams.has("cursor"));
      await page.waitForFunction(() => document.querySelectorAll("[data-discover-items] article.card").length === 18, undefined, { timeout: 10000 });
      await waitForIdle(page);
      assert((await page.locator(SEL.startOver).count()) === 0, "valid cursor upgrade must remove the stale Start-from-beginning control");
      assert((await page.locator(SEL.error).count()) === 0, "valid cursor upgrade must not leave an error block");
      const count = await textOf(page, SEL.count);
      assert(/18/.test(count), `cursor upgrade should show total 18, got ${JSON.stringify(count)}`);

      // 2) Invalid cursor with JS: honest 400 page stays intact (no cards
      //    prepended, URL untouched, exactly one Start-over link).
      const bad = await gotoCommunity(page, baseUrl, "kind=SURNAME&cursor=definitely-invalid");
      assert(bad?.status() === 400, `invalid cursor with JS expected HTTP 400, got ${bad?.status()}`);
      await page.waitForTimeout(350);
      assert(new URL(page.url()).searchParams.get("cursor") === "definitely-invalid", `invalid cursor URL must not be rewritten: ${page.url()}`);
      assert((await cardCount(page)) === 0, `invalid cursor page must not receive prepended cards, got ${await cardCount(page)}`);
      assert((await page.locator(SEL.error).count()) > 0, "invalid cursor page must keep its role=alert error block");
      assert((await page.locator(SEL.startOver).count()) === 1, `invalid cursor page should have exactly one Start-over link, got ${await page.locator(SEL.startOver).count()}`);

      // 3) Invalid 422 URL with JS: URL and alert remain; no silent rewrite/fetch.
      const badInput = await gotoCommunity(page, baseUrl, "parish=Wood");
      assert(badInput?.status() === 422, `invalid input with JS expected HTTP 422, got ${badInput?.status()}`);
      await page.waitForTimeout(300);
      assert(new URL(page.url()).searchParams.get("parish") === "Wood", `422 URL must not be rewritten: ${page.url()}`);
      assert((await page.locator(SEL.error).count()) > 0, "422 page must keep its alert");
      assert((await cardCount(page)) === 0, "422 page must not show cards");

      // 4) Picker keyboard: ArrowDown opens + focuses option; ArrowDown moves;
      //    Enter selects and focus returns to the picker trigger (not body).
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      const trigger = page.locator(pickerSelector("surname")).first();
      await trigger.focus();
      await page.keyboard.press("ArrowDown");
      const panel = page.locator(panelSelector("surname")).first();
      await panel.waitFor({ state: "visible", timeout: 4000 });
      await page.waitForTimeout(80);
      const inPanel = await page.evaluate((sel) => Boolean(document.activeElement?.closest(sel)), panelSelector("surname"));
      assert(inPanel, "ArrowDown on trigger should move focus into the panel");
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(60);
      await page.keyboard.press("Enter");
      await waitForUrl(page, (u) => u.searchParams.get("surname") !== null);
      await waitForIdle(page);
      const active = await page.evaluate(() => ({
        tag: document.activeElement?.tagName ?? "",
        picker: document.activeElement?.getAttribute?.("data-discover-picker") ?? null,
      }));
      assert(active.picker === "surname", `focus should return to the surname picker trigger, got ${JSON.stringify(active)}`);

      // 5) Enter on a trigger opens the panel with focus inside.
      await page.locator(pickerSelector("parish")).first().focus();
      await page.keyboard.press("Enter");
      await page.locator(panelSelector("parish")).first().waitFor({ state: "visible", timeout: 4000 });
      await page.waitForTimeout(80);
      const enterFocus = await page.evaluate((sel) => Boolean(document.activeElement?.closest(sel)), panelSelector("parish"));
      assert(enterFocus, "Enter on a trigger should open the panel with focus inside");
      await page.keyboard.press("Escape");
      return { note: "error pages intact under JS; cursor upgrade clean 18/count/no start-over; picker select focuses trigger; Enter opens with focus inside" };
    },
  });

  // -------------------------------------------------------------------------
  // DX-5/DX-13 — mobile pickers native + forced fallback, keyboard, targets
  // -------------------------------------------------------------------------
  registerScenario({
    id: "mobile-dropdown-native-and-fallback",
    group: "mobile-dropdown-native-and-fallback",
    description:
      "Five pickers at every viewport: panel wholly inside viewport, outside .chips, options clickable; exercised on native Popover path and forced JS fallback path",
    viewports: ALL_VIEWPORTS,
    requires: ["filters"],
    dependency: "Five pickers + overlay controller (tasks 3.1 Agent 2, 1.4 Agent 1).",
    async run({ baseUrl, context, page, viewport }) {
      const expectedOptions = { surname: 6, parish: 6, record_type: 6, period: 4, theme: 6 };
      const checkAllPickers = async (label) => {
        const res = await gotoCommunity(page, baseUrl);
        assert(res?.status() === 200, `${label}: /community status ${res?.status()}`);
        await waitForResults(page);
        for (const id of PICKER_IDS) {
          const { trigger, panel } = await openPicker(page, id);
          const geo = await panelGeometry(panel, viewport);
          assert(geo.inside, `${label} ${viewport.id} ${id}: panel outside viewport ${JSON.stringify(geo.box)} vs ${viewport.width}x${viewport.height}`);
          assert(!geo.inChips, `${label} ${viewport.id} ${id}: panel must not be inside .chips`);
          assert(geo.options >= expectedOptions[id], `${label} ${viewport.id} ${id}: expected >= ${expectedOptions[id]} options, got ${geo.options}`);
          const firstOption = panel.locator("a[data-discover-option], [data-discover-option]").first();
          const hit = await optionHitTest(page, firstOption, panelSelector(id));
          assert(hit.ok, `${label} ${viewport.id} ${id}: option centre hit test failed ${JSON.stringify(hit)}`);
          const expanded = await trigger.getAttribute("aria-expanded");
          assert(expanded === "true", `${label} ${viewport.id} ${id}: aria-expanded should be true while open`);
          await closePickerWithEscape(page, id);
          await page.waitForFunction(
            (sel) => document.querySelector(sel)?.getAttribute("aria-expanded") === "false",
            pickerSelector(id),
            { timeout: 3000 },
          );
        }
        // Choose a theme from the theme picker → filter applied.
        await pickFacet(page, "THEME", "probate");
        await waitForUrl(page, (u) => u.searchParams.get("theme") === "probate");
        await waitForCardCount(page, 4);
      };

      const nativeAvailable = await page.evaluate(() => typeof HTMLElement.prototype.showPopover === "function");
      await checkAllPickers(nativeAvailable ? "native" : "native-unavailable-fallback");

      // Forced fallback path using the Agent 1 test hook.
      await forceOverlayFallback(context);
      await gotoCommunity(page, baseUrl);
      const forced = await page.evaluate(() => ({
        hook: window.__discoverForceOverlayFallback === true,
        hasShowPopover: typeof HTMLElement.prototype.showPopover === "function",
      }));
      assert(forced.hook, "forceOverlayFallback hook not set");
      assert(!forced.hasShowPopover, "showPopover should be unavailable in forced fallback");
      await checkAllPickers("forced-fallback");
      return { note: `${nativeAvailable ? "native Popover" : "fallback only"} + forced fallback: 5 pickers inside viewport, outside .chips, options clickable; theme=probate → 4 cards` };
    },
  });

  registerScenario({
    id: "keyboard-navigation",
    group: "keyboard-navigation",
    description:
      "Picker keyboard (open, arrows, Escape + focus return, outside click), card reached once with accessible name / no nested interactive, focus-visible rings, Load more focus + announcement",
    viewports: ["1440x900", "390x844"],
    requires: ["filters", "cards"],
    dependency: "Picker keyboard/overlay (Agent 1/2) + card stretched link/focus (Agent 3).",
    async run({ baseUrl, page }) {
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);

      // Picker keyboard: ArrowDown opens and focuses the first option; arrow
      // keys/Tab move through options; Escape closes and returns focus.
      const trigger = page.locator(pickerSelector("surname")).first();
      await trigger.focus({ timeout: 4000 });
      await page.keyboard.press("ArrowDown");
      const panel = page.locator(panelSelector("surname")).first();
      await panel.waitFor({ state: "visible", timeout: 4000 });
      await page.waitForTimeout(100);
      const optionCount = await panel.locator("a[data-discover-option], [data-discover-option]").count();
      assert(optionCount >= 6, `surname picker expected >= 6 options, got ${optionCount}`);
      const focusInPanel = await page.evaluate((sel) => Boolean(document.activeElement?.closest(sel)), panelSelector("surname"));
      assert(focusInPanel, "opening a picker with ArrowDown should move focus into the panel/first option");
      const focusedBefore = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? "");
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(60);
      const focusedAfter = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? "");
      assert(focusedAfter !== focusedBefore || optionCount === 1, `ArrowDown should move focus between options (still ${JSON.stringify(focusedAfter)})`);
      await page.keyboard.press("Tab");
      await page.waitForTimeout(60);
      const tabInPanel = await page.evaluate((sel) => Boolean(document.activeElement?.closest(sel)), panelSelector("surname"));
      assert(tabInPanel, "Tab from an option should stay within the picker options (all options reachable)");
      await page.keyboard.press("Escape");
      await page.waitForFunction(
        (sel) => document.querySelector(sel)?.getAttribute("aria-expanded") === "false",
        pickerSelector("surname"),
        { timeout: 3000 },
      );
      const focusReturned = await page.evaluate((sel) => document.activeElement === document.querySelector(sel), pickerSelector("surname"));
      assert(focusReturned, "Escape must return focus to the picker trigger");

      // Enter re-opens; outside click closes.
      await page.keyboard.press("Enter");
      await panel.waitFor({ state: "visible", timeout: 4000 });
      const expandedOnEnter = await trigger.getAttribute("aria-expanded");
      assert(expandedOnEnter === "true", `Enter on the trigger should open the picker (aria-expanded ${expandedOnEnter})`);
      await page.locator("h1").first().click({ position: { x: 5, y: 5 } });
      await page.waitForFunction(
        (sel) => document.querySelector(sel)?.getAttribute("aria-expanded") === "false",
        pickerSelector("surname"),
        { timeout: 3000 },
      );

      // Card structure: one primary link, accessible name, no nested interactive.
      const cards = page.locator(SEL.card);
      const cardInfo = await cards.evaluateAll((els) =>
        els.map((card) => {
          const links = Array.from(card.querySelectorAll("a"));
          const interactive = Array.from(card.querySelectorAll("a, button, input, select, textarea")).map((el) => ({
            tag: el.tagName,
            slideshow: el.hasAttribute("data-discover-slideshow-toggle"),
          }));
          const title = card.querySelector("a[data-discover-card-link], h3 a");
          return {
            slug: card.getAttribute("data-article-slug"),
            links: links.length,
            nestedInteractive: interactive.filter((el) => !(el.tag === "A" && el === interactive[0]) && !el.slideshow).length,
            titleText: (title?.textContent ?? "").trim(),
            titleHref: title?.getAttribute("href") ?? "",
          };
        }),
      );
      for (const info of cardInfo) {
        assert(info.links === 1, `card ${info.slug} should have exactly 1 link, got ${info.links}`);
        assert(info.titleText.length > 0, `card ${info.slug} title link has no accessible name`);
        assert(info.titleHref.startsWith("/community/"), `card ${info.slug} title href wrong: ${info.titleHref}`);
        assert(info.nestedInteractive === 0, `card ${info.slug} has nested interactive elements`);
      }

      // Focus-visible ring while tabbing through primary controls.
      const focusSamples = [];
      const ringFailures = [];
      await page.evaluate(() => {
        if (document.activeElement && typeof document.activeElement.blur === "function") document.activeElement.blur();
      });
      for (let i = 0; i < 70; i += 1) {
        await page.keyboard.press("Tab");
        const info = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return null;
          const cs = getComputedStyle(el);
          const visible =
            el.matches(":focus-visible") ||
            el.matches(":focus");
          const outline = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth || "0") > 0;
          const shadow = cs.boxShadow && cs.boxShadow !== "none";
          const wrapper = el.closest(".search");
          const wrapperRing = Boolean(
            wrapper &&
              wrapper.matches(":focus-within") &&
              (getComputedStyle(wrapper).boxShadow !== "none" || getComputedStyle(wrapper).outlineStyle !== "none"),
          );
          return {
            tag: el.tagName,
            cls: String(el.className || "").slice(0, 60),
            inResults: Boolean(el.closest("[data-discover-results]")),
            visible,
            ring: outline || shadow || wrapperRing,
            isPicker: el.hasAttribute("data-discover-picker"),
            isControl:
              el.hasAttribute("data-discover-picker") ||
              el.hasAttribute("data-discover-view") ||
              el.hasAttribute("data-discover-more") ||
              el.matches("select[data-discover-sort]") ||
              el.matches("#discover-search, [data-discover-search], input[name='q']") ||
              el.tagName === "BUTTON",
          };
        });
        if (!info) continue;
        focusSamples.push(info);
        if (info.isControl && info.visible && !info.ring) ringFailures.push(info);
        if (info.inResults && info.tag === "A") break;
      }
      assert(focusSamples.length > 0, "Tab did not reach any focusable control");
      assert(
        ringFailures.length === 0,
        `controls without a focus-visible ring: ${JSON.stringify(ringFailures.slice(0, 5))}`,
      );

      // Icon-only controls have accessible names.
      const unnamed = await page.evaluate(() => {
        const out = [];
        for (const el of document.querySelectorAll("[data-discover-view], [data-discover-slideshow-toggle]")) {
          const name = (el.getAttribute("aria-label") || el.textContent || "").trim();
          if (!name) out.push(el.outerHTML.slice(0, 80));
        }
        return out;
      });
      assert(unnamed.length === 0, `icon-only controls missing accessible names: ${JSON.stringify(unnamed)}`);

      // Load more: focus stays in the reader's flow and the addition is announced.
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      const more = page.locator(SEL.more).first();
      await more.focus({ timeout: 4000 });
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => document.querySelectorAll("[data-discover-items] article.card").length === 18, undefined, {
        timeout: 8000,
      });
      await waitForIdle(page);
      await page.waitForTimeout(150);
      const activeAfter = await page.evaluate(() => {
        const el = document.activeElement;
        return {
          tag: el?.tagName ?? "",
          isBody: el === document.body,
          inResults: Boolean(el?.closest("[data-discover-results]")),
          text: (el?.textContent || "").trim().slice(0, 60),
        };
      });
      assert(!activeAfter.isBody && activeAfter.inResults, `focus lost after Load more: ${JSON.stringify(activeAfter)}`);
      const statusText = await page.locator(SEL.status).first().textContent();
      assert(/loaded|18|shown/i.test(statusText ?? ""), `Load more announcement missing: ${JSON.stringify(statusText)}`);
      return { note: "picker Enter/Arrow/Escape focus-return + outside click; cards 1 link each; focus rings present; Load more focus+announce" };
    },
  });

  registerScenario({
    id: "tap-targets-mobile",
    group: "keyboard-navigation",
    description: "Primary mobile controls at 390/360 have tap targets >= 44px and icon controls have accessible names",
    viewports: ["390x844", "360x800"],
    requires: ["filters", "cards"],
    dependency: "44px mobile targets + accessible names (task 4.6 Agent 3, task 3.x Agent 2).",
    async run({ baseUrl, page, viewport }) {
      await gotoCommunity(page, baseUrl, "q=wood&surname=wood");
      await waitForResults(page);
      await waitForIdle(page);
      const selectors = [
        ...PICKER_IDS.map((id) => pickerSelector(id)),
        SEL.sort,
        `${SEL.viewToggle}`,
        SEL.searchInput,
        `${SEL.searchForm} button[type="submit"], ${SEL.searchForm} input[type="submit"]`,
        SEL.more,
        SEL.slideshowToggle,
      ];
      const failures = [];
      const checked = [];
      for (const selector of selectors) {
        const nodes = await page.locator(selector).evaluateAll(
          (els, sel) =>
            els
              .filter((el) => {
                const cs = getComputedStyle(el);
                const r = el.getBoundingClientRect();
                return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0;
              })
              .map((el) => {
                const r = el.getBoundingClientRect();
                return {
                  selector: sel,
                  tag: el.tagName,
                  label: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30),
                  width: Math.round(r.width * 10) / 10,
                  height: Math.round(r.height * 10) / 10,
                };
              }),
          selector,
        );
        for (const node of nodes) {
          checked.push(node);
          if (node.width < 43.5 || node.height < 43.5) {
            failures.push(`${node.selector} "${node.label}" is ${node.width}x${node.height} (<44px)`);
          }
        }
      }
      assert(checked.length >= 10, `expected >= 10 measurable primary controls, measured ${checked.length}`);
      if (failures.length > 0) throw new Error(`tap targets below 44px at ${viewport.id}: ${failures.join("; ")}`);
      return { note: `${checked.length} primary controls >= 44px at ${viewport.id}` };
    },
  });

  // -------------------------------------------------------------------------
  // DX-14 — contrast timeline, axe, reduced motion, slideshow
  // -------------------------------------------------------------------------
  registerScenario({
    id: "a11y-contrast-timeline-and-axe",
    group: "a11y-axe-and-contrast-timestamps",
    description:
      "Reveal timeline: text opacity 1 and WCAG 2.2 AA contrast at 0/100/300/600ms + settled; axe after settle reports zero violations",
    viewports: ["1440x900", "390x844"],
    requires: ["filters", "cards"],
    dependency: "Transform-only reveal + contrast-safe text + axe-clean markup (task 4.6 Agent 3, lane 2 markup).",
    async run({ baseUrl, page, browser, viewport, mediaBody }) {
      const url = `${baseUrl}/community`;
      const samples = await sampleContrastTimeline(page, url, { times: [0, 100, 300, 600], settledMs: 1400 });
      for (const sample of samples) {
        assertContrastHealthy(sample, `timeline t=${sample.targetMs}ms (elapsed ${sample.elapsedMs}ms)`);
      }
      // Settled axe runs need a CSP-bypassing context to inject axe-core
      // (the page CSP pins only the guest script hash — unchanged by design).
      const iso = await isolatedPage(browser, viewport, { reducedMotion: "reduce", mediaBody, bypassCSP: true });
      try {
        const p = iso.page;
        await p.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
        await waitForResults(p);
        await p.waitForTimeout(250);
        const violations = await runAxe(p);
        assert(violations.length === 0, `axe violations after settle: ${JSON.stringify(violations)}`);
        await p.locator(`${SEL.viewToggle}[data-discover-view="list"]`).first().click({ timeout: 5000 });
        await p.waitForTimeout(250);
        const listViolations = await runAxe(p);
        assert(listViolations.length === 0, `axe violations in list view: ${JSON.stringify(listViolations)}`);
        await openPicker(p, "surname");
        await p.waitForTimeout(200);
        const pickerViolations = await runAxe(p);
        assert(pickerViolations.length === 0, `axe violations with picker open: ${JSON.stringify(pickerViolations)}`);
      } finally {
        await iso.context.close().catch(() => {});
      }
      return {
        note: `contrast+opacity ok at ${samples.map((s) => s.targetMs).join("/")}ms (${samples[samples.length - 1].checked} settled samples); axe 0 violations grid+list+picker`,
      };
    },
  });

  registerScenario({
    id: "reduced-motion",
    group: "reduced-motion",
    description:
      "prefers-reduced-motion: reduce — no slideshow autoplay, reveal text immediately at opacity 1 with no transform animation",
    viewports: ["1440x900", "390x844"],
    requires: ["cards"],
    dependency: "Reduced-motion behaviour for slideshow/reveal (Agent 3, task 4.5/4.6).",
    async run({ baseUrl, browser, viewport, mediaBody }) {
      const iso = await isolatedPage(browser, viewport, { reducedMotion: "reduce", mediaBody });
      try {
        const p = iso.page;
        await p.goto(`${baseUrl}/community`, { waitUntil: "domcontentloaded", timeout: 30000 });
        await waitForResults(p);
        const reduced = await p.evaluate(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
        assert(reduced, "reduced-motion context did not apply");
        // Reveal: text immediately at opacity 1, no transform animation on result cards.
        const reveal = await p.evaluate(() => {
          const els = Array.from(document.querySelectorAll("[data-discover-results] .rv, [data-discover-results] article.card"));
          const badOpacity = [];
          const badTransform = [];
          for (const el of els.slice(0, 12)) {
            const cs = getComputedStyle(el);
            if (parseFloat(cs.opacity) < 0.999) badOpacity.push(`${el.className}:${cs.opacity}`);
            if (cs.transform && cs.transform !== "none" && cs.transform !== "matrix(1, 0, 0, 1, 0, 0)") {
              badTransform.push(`${el.className}:${cs.transform}`);
            }
            const anim = cs.animationName && cs.animationName !== "none" && parseFloat(cs.animationDuration || "0") > 0.01;
            if (anim) badTransform.push(`${el.className}:animation ${cs.animationName}`);
          }
          return { checked: els.length, badOpacity, badTransform };
        });
        assert(reveal.checked > 0, "no reveal/card elements found");
        assert(reveal.badOpacity.length === 0, `reduced-motion text opacity not 1: ${JSON.stringify(reveal.badOpacity)}`);
        assert(reveal.badTransform.length === 0, `reduced-motion still animating transform: ${JSON.stringify(reveal.badTransform)}`);

        // Slideshow: no autoplay under reduced motion.
        const toggles = p.locator(SEL.slideshowToggle);
        assert((await toggles.count()) > 0, "slideshow toggle missing on multi-image card");
        const activeSlide = () =>
          p.evaluate(() => {
            const card = document.querySelector("[data-discover-items] article.card [data-discover-slideshow], [data-discover-items] article.card.slide");
            const container = card ?? document.querySelector("[data-discover-items] article.card");
            const imgs = Array.from(document.querySelectorAll("[data-discover-items] article.card img"));
            return imgs.map((img) => img.className).join("|");
          });
        const initial = await activeSlide();
        await p.waitForTimeout(4300);
        const later = await activeSlide();
        assert(initial === later, `slideshow autoplayed under reduced motion: ${initial} → ${later}`);
        return { note: `reduced motion: opacity 1/no transform at t0; slideshow static over 4.3s (${toggles && (await toggles.count())} controls)` };
      } finally {
        await iso.context.close().catch(() => {});
      }
    },
  });

  registerScenario({
    id: "slideshow-pause-play",
    group: "reduced-motion",
    description:
      "Slideshow pause/play control (accessible name) pauses autoplay and resumes it on the multi-image card",
    viewports: ["1440x900", "390x844"],
    requires: ["cards"],
    dependency: "Slideshow pause/play control (task 4.5 Agent 3).",
    async run({ baseUrl, page }) {
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      const toggle = page.locator(SEL.slideshowToggle).first();
      await toggle.waitFor({ state: "visible", timeout: 5000 });
      const nameOf = async () => {
        const label = await toggle.getAttribute("aria-label");
        const title = await toggle.getAttribute("title");
        const text = await toggle.textContent();
        return ((label || "") + " " + (title || "") + " " + (text || "")).trim();
      };
      const stateOf = async () => {
        const index = await page.evaluate(() => {
          const card = document.querySelector("[data-discover-items] article.card");
          const imgs = Array.from(card ? card.querySelectorAll("img") : []);
          if (imgs.length > 1) {
            const direct = imgs.findIndex(
              (img) =>
                img.classList.contains("on") ||
                img.getAttribute("data-active") === "true" ||
                img.getAttribute("aria-current") === "true",
            );
            if (direct >= 0) return direct;
            const byOpacity = imgs.findIndex((img) => parseFloat(getComputedStyle(img).opacity || "0") >= 0.99);
            if (byOpacity >= 0) return byOpacity;
            return imgs.findIndex((img) => getComputedStyle(img).visibility !== "hidden" && getComputedStyle(img).display !== "none");
          }
          const slides = Array.from(document.querySelectorAll("[data-discover-slide]"));
          return slides.findIndex((s) => s.classList.contains("on") || s.getAttribute("aria-current") === "true");
        });
        if (index < 0) throw new Error("could not determine the active slideshow slide");
        return index;
      };
      const nameInitial = await nameOf();
      assert(/pause|stop/i.test(nameInitial), `initial slideshow control name should offer pause, got ${JSON.stringify(nameInitial)}`);
      const before = await stateOf();
      await toggle.click({ timeout: 5000 });
      await page.waitForTimeout(120);
      const namePaused = await nameOf();
      assert(/play|resume/i.test(namePaused), `paused control name should offer play/resume, got ${JSON.stringify(namePaused)}`);
      await page.waitForTimeout(4300);
      const whilePaused = await stateOf();
      assert(whilePaused === before, `slideshow advanced while paused: ${before} → ${whilePaused}`);
      await toggle.click({ timeout: 5000 });
      await page.waitForTimeout(120);
      const nameResumed = await nameOf();
      assert(/pause|stop/i.test(nameResumed), `resumed control name should offer pause, got ${JSON.stringify(nameResumed)}`);
      // Resume: the slide should advance within one interval (up to 5s).
      let advanced = false;
      for (let i = 0; i < 10; i += 1) {
        await page.waitForTimeout(600);
        if ((await stateOf()) !== before) {
          advanced = true;
          break;
        }
      }
      assert(advanced, "slideshow did not resume advancing after Play");
      return { note: `pause (name "${nameInitial}") held slide ${before} for 4.3s; play resumed and advanced` };
    },
  });

  // -------------------------------------------------------------------------
  // DX-10/DX-11/DX-12 — cards, featured, metadata, grid/list
  // -------------------------------------------------------------------------
  registerScenario({
    id: "cards-whole-card-featured",
    group: "card-navigation",
    description:
      "Tap cover/excerpt/meta navigates at mobile; one stretched title link per card, no nested interactive; featured only from API flag; search first item not auto-featured; missing featured safe",
    viewports: ["390x844", "1440x900"],
    requires: ["cards"],
    dependency: "Stretched-link card + truthful featured (tasks 4.1/4.2, Agent 3).",
    async run({ baseUrl, page, viewport, context }) {
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      const card = page.locator(SEL.card).nth(1);
      const slug = await card.getAttribute("data-article-slug");
      assert(slug, "card missing data-article-slug");
      const targets = [
        ["cover", card.locator(".media img, img").first()],
        ["excerpt", card.locator("p").first()],
        ["meta", card.locator(".meta").first()],
      ];
      for (const [label, target] of targets) {
        if ((await target.count()) === 0) {
          if (label === "excerpt") continue;
          throw new Error(`card target ${label} missing`);
        }
        await target.scrollIntoViewIfNeeded();
        const box = await target.boundingBox();
        assert(box && box.width > 0 && box.height > 0, `target ${label} has no box`);
        await Promise.all([
          page.waitForURL((u) => u.pathname === `/community/${slug}`, { timeout: 8000 }),
          page.mouse.click(box.x + box.width / 2, box.y + box.height / 2),
        ]);
        await page.goBack({ waitUntil: "domcontentloaded" });
        await waitForResults(page);
      }

      // Featured flag from API only.
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      const featuredInfo = await page.locator(SEL.card).evaluateAll((els) =>
        els.map((el) => ({
          slug: el.getAttribute("data-article-slug"),
          featuredAttr: el.getAttribute("data-featured"),
          featClass: el.classList.contains("feat"),
          hasBadge: /featured/i.test(el.textContent || ""),
        })),
      );
      const featured = featuredInfo.filter((c) => c.featuredAttr === "true" || c.featClass);
      assert(featured.length === 1 && featured[0].slug === "wood-thorndon-probate-inventories", `only API-featured item should be featured: ${JSON.stringify(featured)}`);
      assert(featuredInfo[0].slug === "wood-thorndon-probate-inventories", "newest first should be the featured item");

      // Search result whose first item is unfeatured (q=wood&sort=oldest) must not auto-feature index 0.
      await gotoCommunity(page, baseUrl, "q=wood&sort=oldest");
      await waitForResults(page);
      const oldestSlugs = await cardSlugs(page);
      assert(oldestSlugs[0] === "billericay-wood-education", `expected unfeatured first item under oldest, got ${oldestSlugs[0]}`);
      const oldestInfo = await page.locator(SEL.card).evaluateAll((els) =>
        els.map((el) => {
          const attr = el.getAttribute("data-featured");
          return {
            slug: el.getAttribute("data-article-slug"),
            featured: (attr !== null && attr !== "false" && attr !== "0") || el.classList.contains("feat"),
          };
        }),
      );
      const first = oldestInfo[0];
      assert(!first.featured, `search result first item must not be auto-featured: ${JSON.stringify(first)}`);
      const apiFeatured = oldestInfo.filter((c) => c.featured).map((c) => c.slug);
      sameList(apiFeatured, ["wood-thorndon-probate-inventories"], "only API featured item marked under oldest sort");

      // Older backend response without featured → no card featured, uniform grid.
      await gotoCommunity(page, baseUrl, "q=wood");
      await waitForResults(page);
      const strip = await mutateDiscoverResponse(
        page,
        (json) => ({ ...json, items: (json.items ?? []).map(({ featured, ...rest }) => rest) }),
        { times: 1 },
      );
      try {
        await selectSort(page, "oldest");
        await page.waitForTimeout(250);
        const flags = await page.locator(SEL.card).evaluateAll((els) =>
          els.map((el) => {
            const attr = el.getAttribute("data-featured");
            return (attr !== null && attr !== "false" && attr !== "0") || el.classList.contains("feat");
          }),
        );
        assert(flags.every((f) => f === false), `missing featured field must mark no card featured: ${JSON.stringify(flags)}`);
      } finally {
        await strip.dispose();
      }
      return { note: `tap cover/excerpt/meta → /community/${slug}; 1 API-featured card; oldest first unfeatured; missing featured → 0 featured` };
    },
  });

  registerScenario({
    id: "cards-metadata-grid-list",
    group: "card-navigation",
    description:
      "Cards render real metadata only; list view shows all facets/date/read time; missing metadata omitted; grid/list toggle persists across Load more + reload without refetch",
    viewports: ["1440x900", "390x844"],
    requires: ["cards"],
    dependency: "Card metadata + grid/list toggle (tasks 4.3/4.4, Agent 3).",
    async run({ baseUrl, page }) {
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      // Item 1 metadata in grid + list.
      const item1 = page.locator(`${SEL.card}[data-article-slug="wood-thorndon-probate-inventories"]`).first();
      await item1.waitFor({ state: "visible", timeout: 5000 });
      const timeInfo = await item1.locator(".meta time").first().evaluate((el) => ({
        datetime: el.getAttribute("datetime"),
        text: (el.textContent ?? "").trim(),
      }));
      assert(timeInfo.datetime?.startsWith("2026-12-20"), `card time datetime should carry ISO date, got ${JSON.stringify(timeInfo)}`);
      assert(/20\s+Dec\s+2026/.test(timeInfo.text), `en-GB date expected "20 Dec 2026", got ${JSON.stringify(timeInfo.text)}`);
      const item1Text = await item1.textContent();
      assert(/Margaret Essex/.test(item1Text ?? ""), "author name missing on card");
      assert(/ME/.test(item1Text ?? ""), "author initials missing on card");
      assert(/12\s*min/.test(item1Text ?? ""), `reading time "12 min" missing: ${JSON.stringify(item1Text?.slice(0, 120))}`);
      // Author is plain text (not a link).
      const authorLinks = await item1.locator("a").evaluateAll((els) => els.filter((a) => /Margaret Essex/.test(a.textContent ?? "")).length);
      assert(authorLinks === 0, "author name must be plain text, never a link");

      // Toggle to list view (no refetch) and verify all facets + date + read time.
      const beforeToggle = await trackDiscoverRequests(page);
      try {
        await page.locator(`${SEL.viewToggle}[data-discover-view="list"]`).first().click({ timeout: 5000 });
        await page.waitForTimeout(250);
        assert(beforeToggle.seen.length === 0, `grid/list toggle must not refetch (${beforeToggle.seen.length} requests)`);
        const listState = await page.evaluate(() => {
          const results = document.querySelector("[data-discover-results]");
          const pressed = Array.from(document.querySelectorAll("[data-discover-view]")).map((el) => ({
            view: el.getAttribute("data-discover-view"),
            pressed: el.getAttribute("aria-pressed"),
          }));
          return {
            cls: results?.className ?? "",
            dataView: results?.getAttribute("data-view"),
            pressed,
            stored: localStorage.getItem("essexfr.discover.view"),
          };
        });
        const isList = /g-view-list|list/.test(listState.cls) || listState.dataView === "list";
        assert(isList, `results container not in list mode: ${JSON.stringify(listState)}`);
        assert(listState.pressed.find((p) => p.view === "list")?.pressed === "true", `list toggle aria-pressed wrong: ${JSON.stringify(listState.pressed)}`);
        assert(listState.stored === "list", `localStorage essexfr.discover.view should be list, got ${listState.stored}`);

        const listItem = item1;
        const facets = await listItem.locator(".card-facets [data-facet-kind], [data-facet-kind]").evaluateAll((els) =>
          els.map((el) => ({ kind: el.getAttribute("data-facet-kind"), text: (el.textContent ?? "").trim() })),
        );
        const kinds = new Set(facets.map((f) => f.kind));
        for (const kind of ["SURNAME", "PARISH", "RECORD_TYPE", "PERIOD", "THEME"]) {
          assert(kinds.has(kind), `list view item 1 missing facet kind ${kind}: ${JSON.stringify(facets)}`);
        }
        const facetText = facets.map((f) => f.text).join(" ");
        for (const value of ["Wood", "Thorndon", "Probate", "1650"]) {
          assert(facetText.includes(value), `list view facet labels missing ${value}: ${JSON.stringify(facetText)}`);
        }
        const listTime = await listItem.locator(".meta time").first().textContent();
        assert(/20\s+Dec\s+2026/.test(listTime ?? ""), `list view date missing: ${JSON.stringify(listTime)}`);
        assert(/12\s*min/.test((await listItem.textContent()) ?? ""), "list view reading time missing");

        // Load more while in list view → 18 cards all list; reload keeps list + 18.
        await loadMoreClick(page);
        await waitForCardCount(page, 18);
        const afterMore = await page.evaluate(() => document.querySelector("[data-discover-results]")?.className ?? "");
        assert(/g-view-list|list/.test(afterMore), `runtime cards should follow list mode: ${afterMore}`);
        await page.reload({ waitUntil: "domcontentloaded" });
        await waitForResults(page);
        await page.waitForFunction(() => document.querySelectorAll("[data-discover-items] article.card").length === 18, undefined, {
          timeout: 10000,
        });
        const afterReload = await page.evaluate(() => ({
          cls: document.querySelector("[data-discover-results]")?.className ?? "",
          pressed: document.querySelector('[data-discover-view="list"]')?.getAttribute("aria-pressed"),
        }));
        assert(/g-view-list|list/.test(afterReload.cls) && afterReload.pressed === "true", `list mode should persist across reload: ${JSON.stringify(afterReload)}`);

        // Toggle grid → list → grid keeps 18 cards and no refetch (requests
        // before this point may include the reload/restore fetch).
        const requestsBeforeToggles = beforeToggle.seen.length;
        await page.locator(`${SEL.viewToggle}[data-discover-view="grid"]`).first().click({ timeout: 5000 });
        await page.waitForTimeout(150);
        await page.locator(`${SEL.viewToggle}[data-discover-view="list"]`).first().click({ timeout: 5000 });
        await page.waitForTimeout(150);
        assert((await cardCount(page)) === 18, "toggling views must keep all 18 loaded cards");
        assert(beforeToggle.seen.length === requestsBeforeToggles, "view toggles must not refetch");

        // Missing metadata omitted (item 18 via member-free list page 2).
        // Use a distinct URL so history.state from the previous 18-card state
        // is not restored and Load more is present again.
        await gotoCommunity(page, baseUrl, "fresh=1");
        await waitForResults(page);
        await loadMoreClick(page);
        const missing = page.locator(`${SEL.card}[data-article-slug="mildmay-billericay-fragment"]`).first();
        await missing.waitFor({ state: "visible", timeout: 5000 });
        const missingText = (await missing.textContent()) ?? "";
        assert(!/\d+\s*min/.test(missingText), `missing reading time must be omitted: ${JSON.stringify(missingText)}`);
        assert(!/1650|1600|1550|1700|period/i.test(missingText), `missing period must be omitted: ${JSON.stringify(missingText)}`);
        assert((await missing.locator("img").count()) === 0, "cover-less card should not render an image");
        const missingFacets = await missing.locator("[data-facet-kind]").evaluateAll((els) => els.map((el) => el.getAttribute("data-facet-kind")));
        assert(!missingFacets.includes("PERIOD") && !missingFacets.includes("THEME"), `missing period/theme facets must be omitted: ${JSON.stringify(missingFacets)}`);
        assert(missingFacets.includes("SURNAME") && missingFacets.includes("PARISH"), `present facets should render: ${JSON.stringify(missingFacets)}`);
      } finally {
        await beforeToggle.dispose();
      }
      return { note: "metadata/time/author plain; list shows all 5 facets + date + 12 min; toggle persists across Load more/reload; missing metadata omitted" };
    },
  });

  registerScenario({
    id: "member-shared-card-label",
    group: "card-navigation",
    description: "Member shared item surfaces on page 1 even with a full public corpus, with shared-with-you label and null date; guest never sees it; cursor pages public-only",
    viewports: ["1440x900"],
    requires: ["core", "cards"],
    dependency: "SYNC-R2 shared-first page 1 + shared label/null-date tolerance (task 4.3 Agent 3) + member proxy path (Agent 1/4).",
    async run({ baseUrl, context }) {
      const page = context.pages()[0] ?? (await context.newPage());
      const guest = await gotoCommunity(page, baseUrl, "q=notebook");
      assert(guest?.status() === 200, `guest /community?q=notebook status ${guest?.status()}`);
      await waitForResults(page);
      assert((await cardCount(page)) === 0, "guest must not see the member-shared notebook");
      const guestApi = await apiGet(context.request, `${baseUrl}/api/public/discover?limit=12`);
      assert(guestApi.status === 200, `guest public API status ${guestApi.status}`);
      assert(guestApi.body.items.length === 12 && guestApi.body.total === 18, `guest public feed should be 12/18, got ${guestApi.body.items.length}/${guestApi.body.total}`);
      assert(!guestApi.body.items.some((i) => i.slug === "shared-wood-notebook"), "guest public feed must not contain the shared item");

      await context.addCookies([
        { name: "essexfr.session_token", value: "mock-member-a", domain: "127.0.0.1", path: "/" },
      ]);
      // Member first page: shared item FIRST even when 12 public items exist
      // (shared publishedAt:null must not be sorted last behind the public
      // corpus); public page-1 items follow unchanged; cursor pages public-only.
      const memberPage1 = await apiGet(context.request, `${baseUrl}/api/discover?limit=12`);
      assert(memberPage1.status === 200, `member /api/discover status ${memberPage1.status}`);
      assert(memberPage1.body.items[0]?.slug === "shared-wood-notebook", `member page 1 must start with the shared item, got ${JSON.stringify(memberPage1.body.items.slice(0, 3).map((i) => i.slug))}`);
      assert(memberPage1.body.items.length === 13, `member page 1 should be shared + 12 public = 13 items, got ${memberPage1.body.items.length}`);
      assert(memberPage1.body.total === 19, `member total should be 19 (18 public + 1 shared), got ${memberPage1.body.total}`);
      assert(memberPage1.body.items.slice(1).every((i) => i.slug !== "shared-wood-notebook"), "shared item must not be duplicated in the public portion");
      const memberCursor = memberPage1.body.nextCursor;
      assert(typeof memberCursor === "string" && memberCursor.length > 0, "member page 1 missing nextCursor");
      const memberPage2 = await apiGet(context.request, `${baseUrl}/api/discover?limit=12&cursor=${encodeURIComponent(memberCursor)}`);
      assert(memberPage2.status === 200, `member page 2 status ${memberPage2.status}`);
      assert(memberPage2.body.items.length === 6, `member cursor page should be the 6 public remainder only, got ${memberPage2.body.items.length}`);
      assert(!memberPage2.body.items.some((i) => i.slug === "shared-wood-notebook"), "shared item must not repeat on a cursor page");
      assert(memberPage2.body.total === 19, `member total should stay 19 on page 2, got ${memberPage2.body.total}`);

      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      await search(page, "notebook");
      await page.waitForFunction(() => document.querySelectorAll("[data-discover-items] article.card").length === 1, undefined, {
        timeout: 8000,
      });
      await waitForIdle(page);
      const shared = page.locator(`${SEL.card}[data-article-slug="shared-wood-notebook"]`).first();
      await shared.waitFor({ state: "visible", timeout: 5000 });
      const text = (await shared.textContent()) ?? "";
      assert(/Shared with you/i.test(text), `shared card missing "Shared with you" label: ${JSON.stringify(text.slice(0, 120))}`);
      assert(/Eleanor Rigby/.test(text), "shared card missing sharer name");
      const timeCount = await shared.locator(".meta time").count();
      if (timeCount > 0) {
        const dt = await shared.locator(".meta time").first().getAttribute("datetime");
        assert(dt !== null && dt !== "" && dt !== "null", `null publishedAt must not render an invalid time: ${dt}`);
      }
      return { note: "guest q=notebook → 0 cards; member q=notebook → shared-wood-notebook with Shared with you label, null date tolerated" };
    },
  });

  // -------------------------------------------------------------------------
  // Overflow in every state (DX-14)
  // -------------------------------------------------------------------------
  registerScenario({
    id: "overflow-all-states",
    group: "a11y-axe-and-contrast-timestamps",
    description:
      "No horizontal overflow or off-viewport elements at 1440/820/390/360 in default, filtered, empty, list, picker-open, error and active-filter states",
    viewports: ALL_VIEWPORTS,
    requires: ["core", "filters", "cards"],
    dependency: "Responsive layout for all Wave 1 states (lanes 1–3).",
    async run({ baseUrl, page, viewport }) {
      const states = [];
      const record = async (label) => {
        const report = await assertNoOverflow(page, `${viewport.id} ${label}`);
        states.push(`${label}:${report.scrollWidth}/${report.innerWidth}`);
      };
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      await record("default-grid");
      await gotoCommunity(page, baseUrl, "q=wood&surname=wood&parish=thorndon&sort=oldest");
      await waitForResults(page);
      await record("filtered-active");
      await gotoCommunity(page, baseUrl, "parish=nowhere");
      await waitForResults(page);
      await record("empty");
      await gotoCommunity(page, baseUrl);
      await waitForResults(page);
      await page.locator(`${SEL.viewToggle}[data-discover-view="list"]`).first().click({ timeout: 5000 });
      await page.waitForTimeout(200);
      await record("list");
      for (const id of PICKER_IDS) {
        await openPicker(page, id);
        await record(`picker-${id}`);
        await closePickerWithEscape(page, id);
      }
      // Error state via injected 503 on a client sort change.
      const fail = await failDiscover(page, { status: 503, times: 1 });
      try {
        await selectSort(page, "oldest");
        await page.locator(SEL.error).first().waitFor({ state: "visible", timeout: 5000 });
        await record("error");
      } finally {
        await fail.dispose();
      }
      return { note: states.join(", ") };
    },
  });

  // Keep PICKER_ID_BY_KIND referenced for documentation/lint parity.
  void PICKER_ID_BY_KIND;
}

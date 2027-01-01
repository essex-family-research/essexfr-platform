/**
 * Wave 0 smoke cases (task 2.6) moved out of tools/e2e-discover.mjs so the
 * task 5.1 matrix can live in its own module. Behaviour is unchanged except:
 *   - selectors accept both the Wave 0 markup and the stable Wave 1 hook
 *     contract ([data-discover-picker="theme"|"themes"],
 *     [data-discover-panel="theme"|"themes"]);
 *   - Wave 1 dependencies are expressed as `requires: [capability]` and are
 *     resolved by the runner's capability detection (auto-turning an
 *     expected-fail into a real failure once the feature is present).
 */
import {
  SEL,
  assert,
  auditContrast,
  cardCount,
  collectPageErrors,
  gotoCommunity,
  isolatedPage,
  pickerSelector,
  runAxe,
  panelSelector,
  waitForResults,
} from "./helpers.mjs";

async function waitForShotSettle(page) {
  // Deterministic screenshots: wait for fonts and card images to load before
  // capture (otherwise a fast run can capture dark placeholders).
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) {
      try {
        await document.fonts.ready;
      } catch {
        /* best effort */
      }
    }
  });
  await page
    .waitForFunction(
      () => {
        const imgs = Array.from(document.querySelectorAll(".card img"));
        return imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0);
      },
      undefined,
      { timeout: 5000 },
    )
    .catch(() => {});
  await page.waitForTimeout(150);
}

export function registerSmokeScenarios(registerScenario) {
  registerScenario({
    id: "smoke-community-200",
    group: "search-and-validation",
    description: "GET /community 200, h1 Discover, 12 server-rendered cards",
    viewports: ["1440x900"],
    async run({ baseUrl, page, viewport, shot: takeShot }) {
      const consoleErrors = collectPageErrors(page);
      const response = await gotoCommunity(page, baseUrl);
      if (!response || response.status() !== 200) {
        throw new Error(`GET /community status ${response?.status()}`);
      }
      const h1 = (await page.locator("h1").first().textContent())?.trim();
      if (h1 !== "Discover") throw new Error(`h1 is ${JSON.stringify(h1)}, expected "Discover"`);
      await page.waitForSelector(`${SEL.items} article.card`, { timeout: 10000 });
      const cards = await cardCount(page);
      if (cards !== 12) throw new Error(`expected 12 cards on page 1, got ${cards}`);
      const errorState = await page.locator(".g-error").count();
      if (errorState !== 0) throw new Error(`unexpected error state (.g-error x${errorState})`);
      await waitForShotSettle(page);
      const s = await takeShot(page, `smoke-community-${viewport.id}.png`);
      if (consoleErrors.length > 0) {
        throw new Error(`console/page errors: ${consoleErrors.join(" | ")}`);
      }
      return { note: `12 cards, h1 Discover, screenshot ${s}` };
    },
  });

  registerScenario({
    id: "smoke-api-proxy-contract",
    group: "search-and-validation",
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
      const unknown = await api.get(`${baseUrl}/api/public/discover?q=wood&debug=1&admin=true`);
      if (unknown.status() !== 200) throw new Error(`unknown-param request status ${unknown.status()}`);
      const facetsRes = await api.get(`${baseUrl}/api/public/facets?kind=THEME&evil=1`);
      if (facetsRes.status() !== 200) throw new Error(`facets status ${facetsRes.status()}`);
      const facetsBody = await facetsRes.json();
      const themeEntries = facetsBody?.data?.facets;
      if (!Array.isArray(themeEntries) || themeEntries.length !== 6) {
        throw new Error(
          `facets endpoint expected 6 THEME entries, got ${JSON.stringify(themeEntries)?.slice(0, 120)}`,
        );
      }
      const household = themeEntries.find((f) => f.slug === "household");
      if (!household || household.count !== 2) {
        throw new Error(`THEME household public count should be 2, got ${JSON.stringify(household)}`);
      }
      const longCursor = await api.get(`${baseUrl}/api/public/discover?cursor=${"c".repeat(1025)}`);
      if (longCursor.status() !== 400) throw new Error(`over-long cursor expected 400, got ${longCursor.status()}`);
      const longQ = await api.get(`${baseUrl}/api/public/discover?q=${"x".repeat(1025)}`);
      if (longQ.status() !== 422) throw new Error(`over-long q expected 422, got ${longQ.status()}`);
      return { note: "q=wood total 5, 5 facet kinds, facets endpoint 6 THEME, over-long 400/422" };
    },
  });

  registerScenario({
    id: "smoke-mock-contract",
    group: "search-and-validation",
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
      const hasFacet = (item, kind, slug) => item.facets.some((f) => f.kind === kind && f.slug === slug);

      const multi = await get("facet=PARISH:hutton&facet=THEME:household");
      expectStatus(multi, 200, null, "multi-facet AND");
      if (multi.body.total !== 1) throw new Error(`multi-facet AND total ${multi.body.total}, expected 1`);
      for (const item of multi.body.items) {
        if (!hasFacet(item, "PARISH", "hutton") || !hasFacet(item, "THEME", "household")) {
          throw new Error(`item ${item.slug} does not carry both selected facets`);
        }
      }

      const dis = await get("q=wood&facet=SURNAME:wood&facet=PARISH:thorndon");
      expectStatus(dis, 200, null, "disjunctive facets");
      if (dis.body.total !== 1) throw new Error(`q=wood+wood+thorndon total ${dis.body.total}, expected 1`);
      if (dis.body.facets.length !== 28) throw new Error(`expected complete vocabulary 28, got ${dis.body.facets.length}`);
      const kindCount = (kind) => dis.body.facets.filter((f) => f.kind === kind).length;
      for (const [kind, n] of [
        ["SURNAME", 6],
        ["PARISH", 6],
        ["RECORD_TYPE", 6],
        ["PERIOD", 4],
        ["THEME", 6],
      ]) {
        if (kindCount(kind) !== n) throw new Error(`facet kind ${kind} expected ${n} entries, got ${kindCount(kind)}`);
      }
      const findFacet = (kind, slug) => dis.body.facets.find((f) => f.kind === kind && f.slug === slug);
      if (findFacet("SURNAME", "wood")?.count !== 1) throw new Error("SURNAME:wood disjunctive count should be 1");
      if (findFacet("SURNAME", "petre")?.count !== 1) throw new Error("SURNAME:petre disjunctive count should be 1");
      if (findFacet("SURNAME", "turner")?.count !== 0) {
        throw new Error("zero-count option SURNAME:turner should be present with 0");
      }
      if (findFacet("PARISH", "hutton")?.count !== 2) throw new Error("PARISH:hutton disjunctive count should be 2");
      if (findFacet("PARISH", "thorndon")?.count !== 1) {
        throw new Error("selected PARISH:thorndon should stay present with count 1");
      }

      const nowhere = await get("facet=PARISH:nowhere");
      expectStatus(nowhere, 200, null, "unknown slug");
      if (nowhere.body.total !== 0 || nowhere.body.items.length !== 0 || nowhere.body.nextCursor !== null) {
        throw new Error("unknown slug should yield items [], total 0, nextCursor null");
      }
      if (nowhere.body.facets.length !== 28) throw new Error("unknown slug must still return the full vocabulary");
      if (nowhere.body.facets.some((f) => f.slug === "nowhere")) {
        throw new Error("unknown selected slug must not be an option in facets");
      }

      const invalidCases = [
        ["q=wood&q=turner", "duplicate q"],
        ["sort=oldest&sort=newest", "duplicate sort"],
        ["facet=PARISH", "facet without colon"],
        ["facet=parish:thorndon", "lowercase kind"],
        ["facet=PARISH:Thorndon", "uppercase slug"],
        ["facet=PARISH:thorndon&facet=PARISH:hutton", "duplicate facet kind"],
        [
          "facet=SURNAME:wood&facet=PARISH:thorndon&facet=RECORD_TYPE:probate&facet=PERIOD:1650-1700&facet=THEME:probate&facet=SURNAME:turner",
          "six facets",
        ],
        ["kind=SURNAME&facet=wood&facet=PARISH:thorndon", "mixing kind with facet list"],
        ["kind=THEME&facet=THEME:probate", "mixing kind with colon facet"],
        ["sort=bogus", "unsupported sort"],
        ["sort=relevance", "relevance without q"],
        ["sort=relevance&q=%20%20%20", "relevance with whitespace q"],
        ["kind=NOPE", "unknown kind-only"],
      ];
      for (const [qs, label] of invalidCases) {
        expectStatus(await get(qs), 422, "invalid_input", label);
      }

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

      const p1 = await get("limit=12");
      expectStatus(p1, 200, null, "page 1");
      if (p1.body.items.length !== 12 || p1.body.total !== 18 || !p1.body.nextCursor) {
        throw new Error(
          `page 1 expected 12 items/total 18/cursor, got ${p1.body.items.length}/${p1.body.total}/${p1.body.nextCursor}`,
        );
      }
      const p2 = await get(`limit=12&cursor=${encodeURIComponent(p1.body.nextCursor)}`);
      expectStatus(p2, 200, null, "page 2");
      if (p2.body.items.length !== 6 || p2.body.total !== 18 || p2.body.nextCursor !== null) {
        throw new Error(
          `page 2 expected 6 items/total 18/null cursor, got ${p2.body.items.length}/${p2.body.total}/${p2.body.nextCursor}`,
        );
      }
      if (p2.body.facets !== undefined) throw new Error("cursor page must omit facets");

      for (const sort of ["newest", "oldest", "title", "relevance"]) {
        const qs = sort === "relevance" ? "q=wood&sort=relevance&limit=2" : `sort=${sort}&limit=5`;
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
          throw new Error(
            `walk ${sort}: expected ${expectedTotal} unique items, got ${seen.length} (${new Set(seen).size} unique)`,
          );
        }
      }

      const c1 = (await get("limit=2")).body.nextCursor;
      expectStatus(await get(`limit=2&sort=oldest&cursor=${encodeURIComponent(c1)}`), 400, "invalid_cursor", "cursor changed sort");
      expectStatus(
        await get(`limit=2&facet=PARISH:hutton&cursor=${encodeURIComponent(c1)}`),
        400,
        "invalid_cursor",
        "cursor changed facets",
      );
      expectStatus(await get("cursor=garbage"), 400, "invalid_cursor", "garbage cursor");
      expectStatus(
        await getMember(`cursor=${encodeURIComponent(c1)}`, "essexfr.session_token=mock-member-a"),
        400,
        "invalid_cursor",
        "public cursor on member",
      );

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

      return {
        note: "multi-facet AND, disjunctive/zero-count facets, 13 invalid cases 422, sorts, pagination, tie walks, cursor binding, member shared item",
      };
    },
  });

  registerScenario({
    id: "smoke-proxy-extended-forwarding",
    group: "multi-facet-filtering",
    description:
      "platform proxy forwards repeated facet + preserves duplicate scalars (requires src/discovery/proxy.ts wired in src/app.ts)",
    viewports: ["1440x900"],
    requires: ["proxyExtended"],
    dependency:
      "Proxy helper wiring into src/app.ts (task 1.5, Agent 1 — Wave 1). Auto-detected: once the proxy forwards repeated facets this case must pass as a normal case.",
    async run({ baseUrl, context }) {
      const api = context.request;
      const multi = await api.get(`${baseUrl}/api/public/discover?facet=PARISH:hutton&facet=THEME:household`);
      if (multi.status() !== 200) throw new Error(`multi-facet status ${multi.status()}`);
      const body = await multi.json();
      if (body.total !== 1) {
        throw new Error(`proxy forwarded only some facets (total ${body.total}, expected 1)`);
      }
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
    group: "pagination-load-more",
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

      const page1 = await api.get(`${baseUrl}/api/discover?limit=2`, { headers: memberA });
      const page1Body = await page1.json();
      if (!page1Body.nextCursor) throw new Error("member limit=2 missing nextCursor");
      const cursor = page1Body.nextCursor;

      const contA = await api.get(`${baseUrl}/api/discover?limit=2&cursor=${encodeURIComponent(cursor)}`, {
        headers: memberA,
      });
      if (contA.status() !== 200) throw new Error(`member A cursor status ${contA.status()}`);
      const contABody = await contA.json();
      if (contABody.items.length !== 2) throw new Error("member A cursor page should return 2 items");
      if (contABody.facets !== undefined) throw new Error("cursor page must omit facets");

      const crossSession = await api.get(`${baseUrl}/api/discover?limit=2&cursor=${encodeURIComponent(cursor)}`, {
        headers: memberB,
      });
      if (crossSession.status() !== 400) {
        throw new Error(`member B replaying A's cursor expected 400, got ${crossSession.status()}`);
      }
      const crossBody = await crossSession.json();
      if (crossBody?.error?.code !== "invalid_cursor") {
        throw new Error(`cross-session error code ${JSON.stringify(crossBody)}`);
      }

      const crossEndpoint = await api.get(`${baseUrl}/api/public/discover?limit=2&cursor=${encodeURIComponent(cursor)}`);
      if (crossEndpoint.status() !== 400) {
        throw new Error(`public endpoint replaying member cursor expected 400, got ${crossEndpoint.status()}`);
      }

      const pubPage1 = await api.get(`${baseUrl}/api/public/discover?limit=2`);
      const pubCursor = (await pubPage1.json()).nextCursor;
      if (!pubCursor) throw new Error("public limit=2 missing nextCursor");
      const pubOnMember = await api.get(`${baseUrl}/api/discover?limit=2&cursor=${encodeURIComponent(pubCursor)}`, {
        headers: memberA,
      });
      if (pubOnMember.status() !== 400) {
        throw new Error(`member endpoint replaying public cursor expected 400, got ${pubOnMember.status()}`);
      }
      return { note: "member total 6 (shared null-date item), public total 5, cursor isolation 400" };
    },
  });

  registerScenario({
    id: "smoke-no-overflow",
    group: "a11y-axe-and-contrast-timestamps",
    description: "no horizontal overflow at 1440/820/390/360 on /community",
    viewports: ["1440x900", "820x1180", "390x844", "360x800"],
    async run({ baseUrl, page, viewport }) {
      const response = await gotoCommunity(page, baseUrl);
      if (!response || response.status() !== 200) {
        throw new Error(`GET /community status ${response?.status()}`);
      }
      await waitForResults(page);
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

  registerScenario({
    id: "smoke-mobile-themes-overlay",
    group: "mobile-dropdown-native-and-fallback",
    description: "390px: Themes picker panel wholly inside the viewport and an option is clickable",
    viewports: ["390x844"],
    requires: ["filters"],
    dependency:
      "Picker/overlay markup + mobile overlay fix (tasks 1.4 Agent 1 + 3.1 Agent 2). Auto-detected: once the five pickers render in the top layer this case must pass as a normal case.",
    async run({ baseUrl, page, viewport, shot: takeShot }) {
      const response = await gotoCommunity(page, baseUrl);
      if (!response || response.status() !== 200) {
        throw new Error(`GET /community status ${response?.status()}`);
      }
      await waitForResults(page);

      const triggerCandidates = [
        pickerSelector("theme"),
        '[data-discover-picker="themes"]',
        '[data-discover-picker="THEME"] [data-discover-picker-trigger]',
        'button[aria-label="Filter by theme"]',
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
        panelSelector("theme"),
        '[data-discover-panel="themes"]',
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
      if (!inViewport) throw new Error(`Themes panel outside viewport: box ${JSON.stringify(box)} vs ${vw}x${vh}`);

      const option = panel.locator("a[data-discover-option], a, button, [role='option']").first();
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
            '.g-themes-menu, [data-discover-panel], [data-discover-picker-panel], [data-picker-panel], [role="dialog"], [popover]',
          );
          return { tag: el.tagName, text: (el.textContent || "").trim().slice(0, 60), inPanel: Boolean(panelEl) };
        },
        { x: cx, y: cy },
      );
      if (!hit || !hit.inPanel) {
        throw new Error(`Themes option is covered/clipped at its centre: ${JSON.stringify(hit)}`);
      }

      await waitForShotSettle(page);
      const s = await takeShot(page, `themes-overlay-${viewport.id}.png`);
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

  registerScenario({
    id: "smoke-reduced-motion-quiet",
    group: "reduced-motion",
    description: "settled page is readable with reduced motion and zero axe violations (sanity)",
    viewports: ["1440x900"],
    requires: ["filters"],
    dependency: "Wave 1 filters/cards markup (headings, pickers, cards).",
    async run({ baseUrl, browser, viewport, mediaBody }) {
      const iso = await isolatedPage(browser, viewport, { reducedMotion: "reduce", mediaBody, bypassCSP: true });
      try {
        await gotoCommunity(iso.page, baseUrl);
        await waitForResults(iso.page);
        const contrast = await auditContrast(iso.page);
        assert(contrast.checked > 0, "no text measured");
        const violations = await runAxe(iso.page);
        assert(violations.length === 0, `axe violations: ${JSON.stringify(violations)}`);
        return { note: `${contrast.checked} text samples checked; 0 axe violations` };
      } finally {
        await iso.context.close().catch(() => {});
      }
    },
  });
}

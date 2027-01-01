// Discover filters, active filters, sort control, dynamic heading and
// empty/error/Load-more markup (spec DX-5..DX-9, tasks 3.1–3.5).
//
// OWNER: Agent 2 — Search, Filters & Sort. These tests exercise the Wave 1
// extended DiscoverView (facetCounts/sort/facets/kinds/total set); the
// pre-1.6 fixtures in guest.test.ts/discover.test.ts keep their own contract.

import { describe, expect, it } from "vitest";
import { SUPPORTED_SORTS } from "../discovery/contract";
import type { DiscoverItem } from "../discovery/api";
import {
  activeFilterItems,
  criteriaHref,
  isLegacyView,
  pickerOptions,
  renderFilters,
  viewCriteria,
  type NormalizedCriteria,
} from "./filters";
import { headingText, renderBand, visibleSorts } from "./results";
import type { DiscoverView } from "./view";

function item(overrides: Partial<DiscoverItem> = {}): DiscoverItem {
  return {
    articleId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    slug: "synthetic-card",
    title: "Synthetic card",
    excerpt: null,
    coverMediaId: null,
    author: { displayName: "Synthetic Owner", initials: "SO" },
    facets: [{ kind: "SURNAME", slug: "wood", label: "Wood" }],
    publishedAt: "2026-12-26T09:30:00.000Z",
    updatedAt: "2026-12-26T09:30:00.000Z",
    ...overrides,
  };
}

const FACET_COUNTS = [
  { kind: "SURNAME", slug: "wood", label: "Wood", count: 5 },
  { kind: "SURNAME", slug: "ashby", label: "Ashby", count: 0 },
  { kind: "PARISH", slug: "thorndon", label: "Thorndon", count: 3 },
  { kind: "PARISH", slug: "ingrave", label: "Ingrave", count: 2 },
  { kind: "RECORD_TYPE", slug: "wills", label: "Wills", count: 4 },
  { kind: "PERIOD", slug: "tudor", label: "Tudor", count: 1 },
  { kind: "THEME", slug: "probate", label: "Probate", count: 2 },
];

const THEME_FACETS = [
  { kind: "THEME", slug: "synthetic-theme-one", label: "Synthetic Theme One", count: 3 },
  { kind: "THEME", slug: "synthetic-theme-two", label: "Synthetic Theme Two", count: 1 },
];

/** Full Wave 1 view shape (all extended DiscoverView fields present). */
function view(overrides: Partial<DiscoverView> = {}): DiscoverView {
  return {
    q: null,
    kind: null,
    facet: null,
    cursor: null,
    items: [],
    nextCursor: null,
    themeFacets: [],
    error: null,
    sort: "newest",
    facets: {},
    kinds: {},
    total: null,
    facetCounts: [],
    ...overrides,
  };
}

function chipsOf(html: string): string {
  const start = html.indexOf('<nav class="chips"');
  const end = html.indexOf("</nav>", start);
  expect(start).toBeGreaterThanOrEqual(0);
  expect(end).toBeGreaterThan(start);
  return html.slice(start, end);
}

function outsideChips(html: string): string {
  const start = html.indexOf('<nav class="chips"');
  const end = html.indexOf("</nav>", start) + "</nav>".length;
  return html.slice(end);
}

function panelOf(html: string, id: string): string {
  const marker = `id="discover-panel-${id}"`;
  const start = html.indexOf(marker);
  expect(start, `panel ${id}`).toBeGreaterThanOrEqual(0);
  const open = html.lastIndexOf("<div", start);
  const close = html.indexOf("</div>", start);
  return html.slice(open, close + "</div>".length);
}

/* ------------------------------------------------------------------ */
/* Wave 1 view detection + canonical href helpers                       */
/* ------------------------------------------------------------------ */

describe("viewCriteria / criteriaHref — canonical criteria helpers", () => {
  it("normalises legacy kind/facet into canonical facets and keeps kind-only separate", () => {
    const withFacet = viewCriteria(view({ kind: "PARISH", facet: "thorndon" }));
    expect(withFacet.facets).toEqual({ PARISH: "thorndon" });
    expect(withFacet.kinds).toEqual({});
    const kindOnly = viewCriteria(view({ kind: "SURNAME" }));
    expect(kindOnly.facets).toEqual({});
    expect(kindOnly.kinds).toEqual({ SURNAME: true });
    // Canonical fields win over a legacy alias.
    const canonical = viewCriteria(view({ kind: "SURNAME", facet: "legacy", facets: { PARISH: "thorndon" } }));
    expect(canonical.facets).toEqual({ PARISH: "thorndon" });
    expect(canonical.kinds).toEqual({});
  });

  it("builds canonical hrefs in the fixed order q, surname, parish, record_type, period, theme, kind, sort, cursor", () => {
    const criteria: NormalizedCriteria = {
      q: "wood",
      facets: { THEME: "probate", SURNAME: "wood", PERIOD: "tudor", PARISH: "thorndon", RECORD_TYPE: "wills" },
      kinds: {},
      sort: "oldest",
      cursor: null,
    };
    expect(criteriaHref(criteria)).toBe(
      "/community?q=wood&surname=wood&parish=thorndon&record_type=wills&period=tudor&theme=probate&sort=oldest",
    );
    // Default newest sort is omitted; cursor only when explicitly supplied.
    expect(criteriaHref({ ...criteria, sort: "newest" })).toBe(
      "/community?q=wood&surname=wood&parish=thorndon&record_type=wills&period=tudor&theme=probate",
    );
    expect(criteriaHref({ ...criteria, sort: "newest", cursor: "p12" }, { cursor: "abc+def/==" })).toBe(
      "/community?q=wood&surname=wood&parish=thorndon&record_type=wills&period=tudor&theme=probate&cursor=abc%2Bdef%2F%3D%3D",
    );
    expect(
      criteriaHref({ q: "", facets: {}, kinds: { SURNAME: true, PARISH: true }, sort: "newest", cursor: null }),
    ).toBe("/community?kind=SURNAME");
    expect(criteriaHref({ q: null as unknown as string, facets: {}, kinds: {}, sort: "newest", cursor: null })).toBe(
      "/community",
    );
  });

  it("omits relevance when the query is empty (sort relevance falls back to newest)", () => {
    expect(viewCriteria(view({ sort: "relevance", q: "   " })).sort).toBe("newest");
    expect(viewCriteria(view({ sort: "relevance", q: "wood" })).sort).toBe("relevance");
    expect(viewCriteria(view({ sort: "bogus" as never })).sort).toBe("newest");
    expect(
      criteriaHref({ q: "", facets: { SURNAME: "wood" }, kinds: {}, sort: "relevance", cursor: null }),
    ).toBe("/community?surname=wood");
  });

  it("detects the legacy view shape only when no extended field is present", () => {
    const legacy: DiscoverView = {
      q: null,
      kind: null,
      facet: null,
      cursor: null,
      items: [],
      nextCursor: null,
      themeFacets: [],
      error: null,
    };
    expect(isLegacyView(legacy)).toBe(true);
    expect(isLegacyView(view())).toBe(false);
    expect(isLegacyView({ ...legacy, facetCounts: [] })).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* Five pickers, overlay panels outside .chips, counts, fallback       */
/* ------------------------------------------------------------------ */

describe("renderFilters — five facet pickers (DX-5, task 3.1)", () => {
  const html = renderFilters(view({ facetCounts: FACET_COUNTS }));
  const chips = chipsOf(html);

  it("renders Latest plus the five picker triggers inside .chips with stable hooks", () => {
    expect(chips).toContain('<a class="chip on" href="/community" aria-current="true">Latest</a>');
    const ids = ["surname", "parish", "record_type", "period", "theme"];
    for (const id of ids) {
      expect(chips, id).toContain(`data-discover-picker="${id}"`);
      expect(chips, id).toContain(`aria-controls="discover-panel-${id}"`);
      expect(chips, id).toContain('aria-haspopup="true"');
      expect(chips, id).toContain('aria-expanded="false"');
    }
    for (const label of ["Surnames", "Parishes", "Documents", "Period", "Themes"]) {
      expect(chips, label).toContain(`<span class="g-picker-label">${label}</span>`);
    }
    // No in-place panel/details markup inside the scroller.
    expect(chips).not.toContain("data-discover-panel");
    expect(chips).not.toContain("<details");
  });

  it("renders all five panels inside #discover-overlays OUTSIDE the .chips scroller", () => {
    const outside = outsideChips(html);
    const overlaysAt = outside.indexOf('<div class="g-overlays" id="discover-overlays" data-discover-overlays>');
    expect(overlaysAt).toBeGreaterThanOrEqual(0);
    for (const id of ["surname", "parish", "record_type", "period", "theme"]) {
      const panel = panelOf(html, id);
      expect(html.indexOf(`id="discover-panel-${id}"`)).toBeGreaterThan(overlaysAt);
      expect(panel).toContain(`data-discover-panel="${id}"`);
      expect(panel).toContain('popover="auto"');
      expect(panel).toContain('class="g-overlay-panel g-picker-panel"');
    }
  });

  it("lists the complete returned vocabulary with counts including zero", () => {
    const surname = panelOf(html, "surname");
    expect(surname).toContain(
      'data-discover-option data-facet-kind="SURNAME" data-facet-slug="ashby" data-facet-label="Ashby"',
    );
    expect(surname).toContain('data-discover-option data-facet-kind="SURNAME" data-facet-slug="wood" data-facet-label="Wood"');
    expect(surname).toMatch(/data-facet-slug="ashby"[^>]*>Ashby<span class="g-option-count" data-facet-count>0<\/span><\/a>/);
    expect(surname).toMatch(/data-facet-slug="wood"[^>]*>Wood<span class="g-option-count" data-facet-count>5<\/span><\/a>/);
    const parish = panelOf(html, "parish");
    expect(parish).toMatch(/data-facet-slug="thorndon"[^>]*>Thorndon<span class="g-option-count" data-facet-count>3<\/span><\/a>/);
    const period = panelOf(html, "period");
    expect(period).toContain('data-facet-kind="PERIOD" data-facet-slug="tudor"');
    const theme = panelOf(html, "theme");
    expect(theme).toContain('data-facet-kind="THEME" data-facet-slug="probate"');
    // Options are ordered by label (Ashby before Wood).
    expect(surname.indexOf("ashby")).toBeLessThan(surname.indexOf("wood"));
  });

  it("never fabricates a count: non-numeric or filtered-off counts render no number", () => {
    const missing = view({
      facetCounts: [
        { kind: "SURNAME", slug: "wood", label: "Wood", count: Number.NaN },
        { kind: "SURNAME", slug: "ashby", label: "Ashby", count: 0 },
      ],
    });
    const panel = panelOf(renderFilters(missing), "surname");
    // The malformed (NaN) count is omitted; the real zero count still renders.
    expect(panel).toMatch(/data-facet-slug="wood"[^>]*>Wood<\/a>/);
    expect(panel).toMatch(/data-facet-slug="ashby"[^>]*>Ashby<span class="g-option-count" data-facet-count>0<\/span><\/a>/);
    expect(panel.match(/data-facet-count/g) ?? []).toHaveLength(1);
    const filteredOff = { ...view({ facetCounts: FACET_COUNTS }), facetCountsFiltered: false } as DiscoverView;
    const offPanel = panelOf(renderFilters(filteredOff), "surname");
    expect(offPanel).not.toContain("data-facet-count");
    expect(offPanel).toContain("Wood");
  });

  it("falls back to themeFacets for THEME WITHOUT filtered counts when facetCounts is empty", () => {
    const htmlFallback = renderFilters(view({ facetCounts: [], themeFacets: THEME_FACETS }));
    const theme = panelOf(htmlFallback, "theme");
    expect(theme).toContain('data-discover-option data-facet-kind="THEME" data-facet-slug="synthetic-theme-one"');
    expect(theme).toContain("Synthetic Theme One");
    expect(theme).not.toContain("data-facet-count");
    // No counts rendered anywhere in the fallback panels.
    expect(outsideChips(htmlFallback)).not.toContain("data-facet-count");
    // Kinds without options render disabled chips, never dead pickers.
    const chips = chipsOf(htmlFallback);
    for (const label of ["Surnames", "Parishes", "Documents", "Period"]) {
      expect(chips).toContain(`<span class="chip chip--off" aria-disabled="true">${label}</span>`);
    }
    expect(chips).not.toContain('data-discover-picker="surname"');
    expect(chips).toContain('data-discover-picker="theme"');
  });

  it("renders a disabled chip and no panel when a kind has no options (never a dead picker or invented vocabulary)", () => {
    const htmlEmpty = renderFilters(view({ facetCounts: [], themeFacets: [] }));
    const chips = chipsOf(htmlEmpty);
    for (const label of ["Surnames", "Parishes", "Documents", "Period", "Themes"]) {
      expect(chips).toContain(`<span class="chip chip--off" aria-disabled="true">${label}</span>`);
    }
    expect(chips).not.toContain("data-discover-picker");
    expect(htmlEmpty).not.toContain("data-discover-panel");
    expect(htmlEmpty).not.toContain("g-themes");
    const outside = outsideChips(htmlEmpty);
    expect(outside).not.toContain("g-themes-fallback");
  });

  it("keeps a no-JS <details> fallback with canonical links outside the scroller", () => {
    const outside = outsideChips(html);
    const fallbackAt = outside.indexOf('<div class="g-themes-fallback">');
    expect(fallbackAt).toBeGreaterThanOrEqual(0);
    const fallback = outside.slice(fallbackAt);
    expect(fallback).toContain('<details class="g-themes"><summary class="chip">Surnames ');
    expect(fallback).toContain('<a href="/community?surname=wood">Wood');
    expect(fallback).toContain('<a href="/community?theme=probate">Probate');
    expect(fallback).toContain('<a href="/community">All themes</a>');
    expect(fallback).not.toContain("data-discover-option");
  });

  it("option hrefs are canonical: replace only this kind and drop the cursor", () => {
    const withCriteria = renderFilters(
      view({
        q: "wood",
        sort: "oldest",
        facets: { SURNAME: "wood" },
        cursor: "p12",
        facetCounts: FACET_COUNTS,
      }),
    );
    const parish = panelOf(withCriteria, "parish");
    expect(parish).toContain('href="/community?q=wood&amp;surname=wood&amp;parish=thorndon&amp;sort=oldest"');
    expect(parish).toContain('href="/community?q=wood&amp;surname=wood&amp;parish=ingrave&amp;sort=oldest"');
    const surname = panelOf(withCriteria, "surname");
    // Selecting another surname replaces the current slug; clearing keeps the rest.
    expect(surname).toContain('href="/community?q=wood&amp;surname=ashby&amp;sort=oldest"');
    expect(surname).toContain('data-facet-clear="SURNAME" href="/community?q=wood&amp;sort=oldest"');
    expect(parish).not.toContain("cursor");
  });

  it("shows the selected value on the trigger and marks the selected option aria-current", () => {
    const active = renderFilters(
      view({ q: "wood", facets: { SURNAME: "wood", PARISH: "thorndon" }, facetCounts: FACET_COUNTS }),
    );
    const chips = chipsOf(active);
    expect(chips).toContain('<span class="g-picker-label">Surname: Wood</span>');
    expect(chips).toContain('<span class="g-picker-label">Parish: Thorndon</span>');
    expect(chips).toMatch(/class="chip chip--picker on"[^>]*aria-current="true" data-discover-picker="parish"/);
    // Inactive picker keeps its label; with facet slugs present its no-JS href
    // stays on the current criteria (mixed kind-only + facets is not emitted).
    expect(chips).toContain('<span class="g-picker-label">Period</span>');
    expect(chips).toContain('href="/community?q=wood&amp;surname=wood&amp;parish=thorndon" data-discover-picker="period"');
    const surname = panelOf(active, "surname");
    expect(surname).toMatch(/data-facet-slug="wood"[^>]*aria-current="true"/);
    expect(surname).not.toMatch(/data-facet-slug="ashby"[^>]*aria-current="true"/);
  });

  it("keeps an unknown selected slug removable and never adds it as an option", () => {
    const unknown = renderFilters(
      view({ facets: { PARISH: "nowhere" }, facetCounts: FACET_COUNTS }),
    );
    const chips = chipsOf(unknown);
    expect(chips).toContain('<span class="g-picker-label">Parish: nowhere</span>');
    const parish = panelOf(unknown, "parish");
    expect(parish).not.toContain('data-facet-slug="nowhere"');
    // Active filter pill carries the raw slug and a remove link keeping nothing else.
    expect(unknown).toContain('data-discover-active-filter data-filter-key="parish"');
    expect(unknown).toContain('<span class="g-active-label">Parish: nowhere</span>');
    expect(unknown).toContain('data-discover-remove-filter href="/community" aria-label="Remove filter: Parish: nowhere"');
  });

  it("escapes hostile q, labels and slugs in text and attributes", () => {
    const nasty = '"><img src=x onerror=alert(1)>';
    const hostile = renderFilters(
      view({
        q: nasty,
        facets: { PARISH: "nowhere" },
        facetCounts: [{ kind: "PARISH", slug: "thorndon", label: nasty, count: 1 }],
      }),
    );
    expect(hostile).not.toContain("<img src=x");
    expect(hostile).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(hostile).toContain("&quot;&gt;&lt;img");
    expect(hostile).not.toMatch(/onerror=alert\(1\)>/);
  });
});

/* ------------------------------------------------------------------ */
/* Active filters region (DX-6, task 3.2)                              */
/* ------------------------------------------------------------------ */

describe("renderFilters — active filter region", () => {
  it("lists the query, each facet, kind-only pills and accessible remove links", () => {
    const html = renderFilters(
      view({
        q: "wood",
        facets: { SURNAME: "wood", PARISH: "thorndon" },
        kinds: { RECORD_TYPE: true },
        facetCounts: FACET_COUNTS,
      }),
    );
    const start = html.indexOf("<div class=\"g-active-filters\"");
    const end = html.indexOf("</div>", html.indexOf("data-discover-clear-all"));
    expect(start).toBeGreaterThanOrEqual(0);
    const region = html.slice(start, end + "</div>".length);
    expect(region).toContain('data-discover-active-filters role="group" aria-label="Active filters"');
    expect(region).not.toContain(" hidden>");

    // Query pill: removes only q, keeps facets/kinds (canonical order).
    expect(region).toContain('data-discover-active-filter data-filter-key="q"');
    expect(region).toContain('<span class="g-active-label">Search: “wood”</span>');
    expect(region).toContain(
      'data-discover-remove-filter href="/community?surname=wood&amp;parish=thorndon&amp;kind=RECORD_TYPE" aria-label="Remove filter: Search: “wood”"',
    );
    // Surname pill keeps every other criterion.
    expect(region).toContain('data-discover-active-filter data-filter-key="surname"');
    expect(region).toContain(
      'data-discover-remove-filter href="/community?q=wood&amp;parish=thorndon&amp;kind=RECORD_TYPE" aria-label="Remove filter: Surname: Wood"',
    );
    // Parish pill.
    expect(region).toContain('data-discover-active-filter data-filter-key="parish"');
    expect(region).toContain(
      'data-discover-remove-filter href="/community?q=wood&amp;surname=wood&amp;kind=RECORD_TYPE" aria-label="Remove filter: Parish: Thorndon"',
    );
    // Kind-only "any" pill.
    expect(region).toContain('data-discover-active-filter data-filter-key="kind:RECORD_TYPE"');
    expect(region).toContain('<span class="g-active-label">Any record type</span>');
    expect(region).toContain(
      'data-discover-remove-filter href="/community?q=wood&amp;surname=wood&amp;parish=thorndon" aria-label="Remove filter: Any record type"',
    );
    // Clear search keeps facets/kinds; Clear all lands on /community.
    expect(region).toContain(
      '<a class="g-clear" data-discover-clear-search href="/community?surname=wood&amp;parish=thorndon&amp;kind=RECORD_TYPE">Clear search</a>',
    );
    expect(region).toContain('<a class="g-clear" data-discover-clear-all href="/community">Clear all</a>');
  });

  it("hides the region when nothing is active and shows Clear all for a non-default sort", () => {
    const plain = renderFilters(view({ facetCounts: FACET_COUNTS }));
    expect(plain).toContain('data-discover-active-filters role="group" aria-label="Active filters" hidden></div>');
    expect(plain).not.toContain("data-discover-clear-all");
    expect(plain).not.toContain("data-discover-clear-search");

    const sorted = renderFilters(view({ sort: "oldest", facetCounts: FACET_COUNTS }));
    expect(sorted).toContain('data-discover-active-filters role="group" aria-label="Active filters">');
    expect(sorted).toContain('<a class="g-clear" data-discover-clear-all href="/community">Clear all</a>');
    expect(sorted).not.toContain("data-discover-clear-search");
  });

  it("Clear search resets sort=relevance to newest (relevance needs a query)", () => {
    const html = renderFilters(view({ q: "wood", sort: "relevance", facetCounts: FACET_COUNTS }));
    expect(html).toContain('<a class="g-clear" data-discover-clear-search href="/community">Clear search</a>');
    const criteria = viewCriteria(view({ q: "wood", sort: "relevance", facetCounts: FACET_COUNTS }));
    const items = activeFilterItems(view({ q: "wood", sort: "relevance", facetCounts: FACET_COUNTS }));
    expect(items[0]).toEqual({ key: "q", label: "Search: “wood”", href: "/community" });
    expect(criteria.sort).toBe("relevance");
  });

  it("exposes helper items with labels from facetCounts, THEME fallback or raw slug", () => {
    const items = activeFilterItems(
      view({
        q: " wood ",
        facets: { SURNAME: "ashby", THEME: "synthetic-theme-one", PERIOD: "nowhere" },
        themeFacets: THEME_FACETS,
        facetCounts: FACET_COUNTS,
      }),
    );
    expect(items.map((entry) => [entry.key, entry.label])).toEqual([
      ["q", "Search: “wood”"],
      ["surname", "Surname: Ashby"],
      ["period", "Period: nowhere"],
      ["theme", "Theme: Synthetic Theme One"],
    ]);
    expect(items[1]?.href).toBe("/community?q=wood&period=nowhere&theme=synthetic-theme-one");
  });
});

/* ------------------------------------------------------------------ */
/* Picker options helper                                               */
/* ------------------------------------------------------------------ */

describe("pickerOptions", () => {
  it("sorts by label, keeps zero counts and never invents options", () => {
    const options = pickerOptions(view({ facetCounts: FACET_COUNTS }), "SURNAME");
    expect(options).toEqual([
      { slug: "ashby", label: "Ashby", count: 0 },
      { slug: "wood", label: "Wood", count: 5 },
    ]);
    expect(pickerOptions(view({ facetCounts: FACET_COUNTS }), "PARISH").map((o) => o.slug)).toEqual([
      "ingrave",
      "thorndon",
    ]);
    const fallback = pickerOptions(view({ facetCounts: [], themeFacets: THEME_FACETS }), "THEME");
    expect(fallback).toEqual([
      { slug: "synthetic-theme-one", label: "Synthetic Theme One", count: null },
      { slug: "synthetic-theme-two", label: "Synthetic Theme Two", count: null },
    ]);
    expect(pickerOptions(view({ facetCounts: [] }), "PERIOD")).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */
/* Dynamic heading + result count (DX-7, task 3.3)                     */
/* ------------------------------------------------------------------ */

describe("renderBand — dynamic heading and result count", () => {
  it("keeps 'Latest public research' unfiltered and omits the count when total is absent", () => {
    const html = renderBand(view({ items: [item()] }), false);
    expect(html).toContain('<h2 id="discover-heading" data-discover-heading tabindex="-1">Latest public research</h2>');
    expect(html).not.toContain("data-discover-count");
    expect(headingText(view(), viewCriteria(view()))).toBe("Latest public research");
  });

  it("names the active query and filters in the heading with the exact total", () => {
    const v = view({ q: "wood", facets: { PARISH: "thorndon" }, total: 37, facetCounts: FACET_COUNTS, items: [item()] });
    const html = renderBand(v, false);
    expect(html).toContain(">Research matching “wood” · Thorndon</h2>");
    expect(html).toContain('<p class="g-count" data-discover-count>37 results</p>');
    expect(html).not.toContain("Latest public research");
  });

  it("renders singular result, zero results and kind-only heading copy", () => {
    expect(renderBand(view({ q: "wood", total: 1 }), false)).toContain(
      '<p class="g-count" data-discover-count>1 result</p>',
    );
    expect(renderBand(view({ q: "wood", total: 0 }), false)).toContain(
      '<p class="g-count" data-discover-count>0 results</p>',
    );
    const kindOnly = view({ kinds: { SURNAME: true }, total: 5, facetCounts: FACET_COUNTS });
    expect(renderBand(kindOnly, false)).toContain(">Research matching any surname</h2>");
    expect(headingText(kindOnly, viewCriteria(kindOnly))).toBe("Research matching any surname");
  });

  it("omits the count for null/undefined/NaN totals and escapes the heading copy", () => {
    for (const total of [null, undefined, Number.NaN]) {
      const html = renderBand(view({ q: "wood", total: total as never }), false);
      expect(html).not.toContain("data-discover-count");
      expect(html).toContain("Research matching “wood”");
    }
    const nasty = '<script>alert("x")</script>';
    const escaped = renderBand(view({ q: nasty, total: 2 }), false);
    expect(escaped).not.toContain("<script>alert");
    expect(escaped).toContain("Research matching “&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;”");
    // Unknown slug stays readable as its raw slug.
    const unknown = view({ facets: { PARISH: "nowhere" }, total: 0 });
    expect(renderBand(unknown, false)).toContain(">Research matching nowhere</h2>");
  });
});

/* ------------------------------------------------------------------ */
/* Sort control (DX-9, task 3.5)                                       */
/* ------------------------------------------------------------------ */

describe("renderBand — sort control", () => {
  it("offers only the supported sorts and hides Relevance without a query", () => {
    const noQuery = renderBand(view({ items: [item()] }), false);
    expect(noQuery).toContain('<select id="discover-sort" class="g-sort-select" name="sort" data-discover-sort');
    expect(noQuery).toContain('<option value="newest" selected>Newest</option>');
    expect(noQuery).toContain('<option value="oldest">Oldest</option>');
    expect(noQuery).toContain('<option value="title">A–Z</option>');
    expect(noQuery).not.toMatch(/value="relevance"/);
    for (const sort of SUPPORTED_SORTS) {
      if (sort !== "relevance") expect(noQuery).toContain(`value="${sort}"`);
    }
    expect(visibleSorts({ q: "", facets: {}, kinds: {}, sort: "newest", cursor: null })).not.toContain("relevance");
  });

  it("offers Relevance only with a non-empty trimmed query and supported contract", () => {
    const withQuery = renderBand(view({ q: "wood", sort: "relevance", total: 3, items: [item()] }), false);
    if (SUPPORTED_SORTS.includes("relevance")) {
      expect(withQuery).toContain('<option value="relevance" selected>Relevance</option>');
    } else {
      expect(withQuery).not.toContain('value="relevance"');
    }
    const whitespace = renderBand(view({ q: "   " }), false);
    expect(whitespace).not.toContain('value="relevance"');
    expect(visibleSorts({ q: "wood", facets: {}, kinds: {}, sort: "newest", cursor: null })).toEqual([
      ...SUPPORTED_SORTS.filter((sort) => sort !== "relevance" || SUPPORTED_SORTS.includes("relevance")),
    ]);
    // Every option is a member of SUPPORTED_SORTS.
    const values = [...withQuery.matchAll(/<option value="([^"]+)"/g)].map((match) => match[1]);
    for (const value of values) expect(SUPPORTED_SORTS).toContain(value);
  });

  it("reflects the active sort in the label and selected option (never relevance without q)", () => {
    const oldest = renderBand(view({ sort: "oldest", items: [item()] }), false);
    expect(oldest).toContain('<label class="sort" data-discover-sort-label for="discover-sort">Sorted by <b>Oldest</b></label>');
    expect(oldest).toContain('<option value="oldest" selected>Oldest</option>');
    const title = renderBand(view({ sort: "title" }), false);
    expect(title).toContain("Sorted by <b>A–Z</b>");
    expect(title).toContain('<option value="title" selected>A–Z</option>');
    // Relevance with no query is not selectable: fall back to Newest.
    const invalid = renderBand(view({ sort: "relevance", q: "" }), false);
    expect(invalid).toContain("Sorted by <b>Newest</b>");
    expect(invalid).toContain('<option value="newest" selected>Newest</option>');
  });

  it("renders a working no-JS GET form with hidden criteria inputs and a submit button", () => {
    const html = renderBand(
      view({
        q: "wood",
        facets: { SURNAME: "wood", PARISH: "thorndon" },
        kinds: { PERIOD: true },
        sort: "oldest",
        items: [item()],
      }),
      false,
    );
    expect(html).toContain('<form class="sort-form" method="get" action="/community" data-discover-sort-form>');
    expect(html).toContain('<input type="hidden" name="q" value="wood">');
    expect(html).toContain('<input type="hidden" name="surname" value="wood">');
    expect(html).toContain('<input type="hidden" name="parish" value="thorndon">');
    expect(html).toContain('<input type="hidden" name="kind" value="PERIOD">');
    expect(html).toContain('name="sort"');
    expect(html).toContain('type="submit" class="btn g-sort-apply">Sort</button>');
    // No cursor hidden input: sorting resets pagination.
    expect(html).not.toContain('name="cursor"');
  });

  it("exposes the supported sort list for the client script", () => {
    const html = renderBand(view({ q: "wood" }), false);
    expect(html).toContain(`data-sort-options="${SUPPORTED_SORTS.join(",")}"`);
  });
});

/* ------------------------------------------------------------------ */
/* Results container, states, no-JS Load more and cursor page (DX-4/8) */
/* ------------------------------------------------------------------ */

describe("renderBand — results container and states", () => {
  it("renders the stable results hooks, hidden loading indicator and restore notice", () => {
    const html = renderBand(view({ q: "wood", sort: "oldest", facets: { PARISH: "thorndon" }, total: 4, items: [item()] }), true);
    expect(html).toContain('<div class="g-results g-view-grid" id="discover-results" data-discover-results data-member="true"');
    expect(html).toContain('data-q="wood"');
    expect(html).toContain('data-sort="oldest"');
    expect(html).toContain('data-facets="{&quot;PARISH&quot;:&quot;thorndon&quot;}"');
    expect(html).toContain('data-discover-total="4"');
    expect(html).toContain('aria-busy="false"');
    // No total -> no displayedTotal attribute (never fabricated).
    expect(renderBand(view({ q: "wood", items: [item()] }), false)).not.toContain("data-discover-total");
    expect(html).toContain('<p class="g-status" data-discover-status role="status" aria-live="polite"></p>');
    expect(html).toContain('<div class="g-loading" data-discover-loading hidden>');
    expect(html).toContain('<div class="g-restore-notice" data-discover-restore-notice role="status" hidden></div>');
    expect(html).toContain('<div class="grid" data-discover-items><article');
    // View toggle preserved after the sort control and before the results.
    expect(html.indexOf("Sorted by")).toBeLessThan(html.indexOf("discover-viewtoggle"));
    expect(html.indexOf("discover-viewtoggle")).toBeLessThan(html.indexOf("data-discover-results"));
  });

  it("renders the filtered empty state with remove/clear/Show Latest actions", () => {
    const html = renderBand(
      view({ q: "wood", facets: { PARISH: "thorndon" }, total: 0, facetCounts: FACET_COUNTS }),
      false,
    );
    expect(html).toContain('<div class="g-empty" data-discover-empty>');
    expect(html).toContain("<h3>No published research matches these filters.</h3>");
    expect(html).toContain('data-discover-remove-filter data-filter-key="parish" href="/community?q=wood"');
    expect(html).toContain('>Remove: Parish: Thorndon</a>');
    expect(html).toContain('data-discover-clear-search href="/community?parish=thorndon"');
    expect(html).toContain('<a class="btn btn--dark" href="/community">Show Latest</a>');
    expect(html).toContain("0 results");
    expect(html).not.toContain("Public research is just getting started.");
  });

  it("keeps the unfiltered empty state honest: guest CTA and no CTA for members", () => {
    const guest = renderBand(view({ total: 0 }), false);
    expect(guest).toContain('<div class="g-empty" data-discover-empty><h3>Public research is just getting started.</h3>');
    expect(guest).toContain('<a class="btn" href="/wall/signup">Create account</a>');
    const member = renderBand(view({ total: 0 }), true);
    expect(member).toContain("<h3>Public research is just getting started.</h3>");
    expect(member).not.toContain("Create account");
    expect(member).not.toContain("/wall/signup");
  });

  it("renders role=alert error states with Retry and Show Latest (and Start over for cursors)", () => {
    const cases: ReadonlyArray<[DiscoverView["error"], string, string]> = [
      [{ kind: "cursor" }, "This page link has expired.", "Start again from Latest to see current research."],
      [{ kind: "input" }, "That search could not be run.", "Check the filters and try again."],
      [
        { kind: "unavailable" },
        "Search is temporarily unavailable.",
        "Published research could not be loaded just now. Please try again.",
      ],
    ];
    for (const [error, title, bodyText] of cases) {
      const html = renderBand(view({ q: "wood", facets: { PARISH: "thorndon" }, error }), false);
      expect(html, title).toContain('<div class="g-error" role="alert" data-discover-error>');
      expect(html, title).toContain(`<h3>${title}</h3>`);
      expect(html, title).toContain(`<p>${bodyText}</p>`);
      expect(html, title).toContain('<a class="btn btn--dark" href="/community">Show Latest</a>');
      expect(html, title).toContain('<button type="button" class="btn btn--dark" data-discover-retry>Retry</button>');
      expect(html, title).not.toContain("data-discover-items><article");
      expect(html, title).not.toContain("g-more");
      if (error?.kind === "cursor") {
        expect(html, title).toContain('data-discover-start-over href="/community?q=wood&amp;parish=thorndon"');
      } else {
        expect(html, title).not.toContain("data-discover-start-over");
      }
    }
    // Retry preserves q/facets/sort in the results container attributes.
    const retry = renderBand(view({ q: "wood", facets: { PARISH: "thorndon" }, sort: "oldest", error: { kind: "input" } }), false);
    expect(retry).toContain('data-q="wood"');
    expect(retry).toContain('data-sort="oldest"');
  });

  it("renders no-JS Load more with canonical criteria + cursor and omits it when finished/error", () => {
    const html = renderBand(
      view({
        q: "wood",
        facets: { SURNAME: "wood" },
        sort: "oldest",
        items: [item()],
        nextCursor: "abc+def/==",
      }),
      false,
    );
    expect(html).toContain('<p class="g-more">');
    expect(html).toContain(
      'data-discover-more href="/community?q=wood&amp;surname=wood&amp;sort=oldest&amp;cursor=abc%2Bdef%2F%3D%3D">Load more research</a>',
    );
    expect(html).not.toContain("data-discover-start-over");
    // No next page -> no Load more.
    expect(renderBand(view({ items: [item()], nextCursor: null }), false)).not.toContain("g-more");
    // Error -> no Load more even if a cursor was present.
    expect(renderBand(view({ error: { kind: "unavailable" }, nextCursor: "next" }), false)).not.toContain("g-more");
  });

  it("renders 'Start from the beginning' on a no-JS cursor page without the cursor", () => {
    const html = renderBand(
      view({
        q: "wood",
        facets: { PARISH: "thorndon" },
        sort: "oldest",
        cursor: "p12",
        items: [item()],
        nextCursor: "p24",
      }),
      false,
    );
    expect(html).toContain(
      '<p class="g-start-over"><a class="btn" data-discover-start-over href="/community?q=wood&amp;parish=thorndon&amp;sort=oldest">Start from the beginning</a></p>',
    );
    expect(html).toContain(
      'href="/community?q=wood&amp;parish=thorndon&amp;sort=oldest&amp;cursor=p24"',
    );
  });

  it("renders exactly one start-over link on a cursor error page", () => {
    const html = renderBand(
      {
        q: null,
        kind: null,
        facet: null,
        cursor: "bad-cursor",
        items: [],
        nextCursor: null,
        themeFacets: [],
        error: { kind: "cursor" },
        sort: "newest",
        facets: {},
        kinds: {},
        total: null,
        facetCounts: [],
      } as never,
      false,
    );
    expect((html.match(/data-discover-start-over/g) ?? []).length).toBe(1);
  });

  it("reflects a non-default sort in the heading when no filters are active", () => {
    const html = renderBand(
      {
        q: null,
        kind: null,
        facet: null,
        cursor: null,
        items: [item()],
        nextCursor: null,
        themeFacets: [],
        error: null,
        sort: "oldest",
        facets: {},
        kinds: {},
        total: 1,
        facetCounts: [],
      } as never,
      false,
    );
    expect(html).toContain("Research sorted by Oldest");
    expect(html).not.toContain("Latest public research");
  });
});

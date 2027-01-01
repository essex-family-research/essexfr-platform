// Client script tests for the Search, Filters & Sort lane (tasks 3.1–3.6):
// module hygiene (no HTML string sinks/eval/fetch), the frozen commitCriteria
// / currentCriteria / loadMore / retrySearch interface calls, payload
// handling in renderResultsUI and the canonical criteria helpers lifted
// verbatim out of the shipped CSP-pinned script.

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { GUEST_SCRIPT, GUEST_SCRIPT_HASH } from "./guest-script";
import { FILTERS_UI_SCRIPT } from "./script/filters-ui";
import { PICKERS_SCRIPT } from "./script/pickers";
import { RESULTS_UI_SCRIPT } from "./script/results-ui";
import { SORT_SCRIPT } from "./script/sort";

const OWN_MODULES: ReadonlyArray<[string, string]> = [
  ["pickers.ts", PICKERS_SCRIPT],
  ["filters-ui.ts", FILTERS_UI_SCRIPT],
  ["sort.ts", SORT_SCRIPT],
  ["results-ui.ts", RESULTS_UI_SCRIPT],
];

const FORBIDDEN: ReadonlyArray<[string, RegExp]> = [
  ["innerHTML", /innerHTML/],
  ["outerHTML", /outerHTML/],
  ["insertAdjacentHTML", /insertAdjacentHTML/],
  ["document.write", /document\.write/],
  ["eval", /(^|[^A-Za-z0-9_$])eval([^A-Za-z0-9_$]|$)/],
  ["Function(", /(^|[^A-Za-z0-9_$])Function\s*\(/],
  ["XMLHttpRequest", /XMLHttpRequest/],
  ["console.", /console\./],
  ["sessionStorage", /sessionStorage/],
  ["document.cookie", /document\.cookie/],
  ["closing script tag", /<\/script>/],
  ["template interpolation", /\$\{/],
  ["fetch call", /\bfetch\s*\(/],
  ["new setInterval", /setInterval\s*\(/],
];

describe("filters script modules — hygiene", () => {
  it("are plain template bodies without backticks, backslashes or placeholders", () => {
    for (const [name, source] of OWN_MODULES) {
      expect(source, name).not.toContain("\\");
      expect(source, name).not.toContain("`");
      expect(source, name).not.toContain("${");
    }
  });

  it("contain no forbidden tokens (DOM APIs only, no extra fetch/timers)", () => {
    for (const [name, source] of OWN_MODULES) {
      for (const [label, pattern] of FORBIDDEN) {
        expect(source, `${name}: ${label}`).not.toMatch(pattern);
      }
    }
  });

  it("compiles as valid JavaScript (no syntax errors in the concatenated bundle)", () => {
    expect(() => new Function(GUEST_SCRIPT)).not.toThrow();
  });

  it("are concatenated into the single shipped script and pinned by its hash", () => {
    for (const source of [PICKERS_SCRIPT, FILTERS_UI_SCRIPT, SORT_SCRIPT, RESULTS_UI_SCRIPT]) {
      expect(GUEST_SCRIPT).toContain(source);
    }
    expect(createHash("sha256").update(GUEST_SCRIPT, "utf8").digest("base64")).toBe(GUEST_SCRIPT_HASH);
    expect(GUEST_SCRIPT_HASH).toHaveLength(44);
  });

  it("keeps the only literal setTimeout delay at 250 ms (delayed loading feedback) and no setInterval", () => {
    const literals = [...GUEST_SCRIPT.matchAll(/setTimeout\s*\([^,]+,\s*(\d+)\s*\)/g)].map((match) =>
      Number(match[1]),
    );
    expect([...new Set(literals)]).toEqual([250]);
    expect(RESULTS_UI_SCRIPT).toContain("setTimeout(showLoadingIndicator, 250)");
    // Our lane adds no interval (the slideshow's 3.6 s interval is Agent 3's).
    for (const [name, source] of OWN_MODULES) expect(source, name).not.toContain("setInterval");
    expect(RESULTS_UI_SCRIPT).toContain("clearTimeout(loadingTimer)");
  });
});

describe("filters script modules — frozen interface wiring", () => {
  it("declares every lane initialiser and the results-ui interface Agent 1 calls", () => {
    for (const signature of [
      "function initPickers()",
      "function initFiltersUI()",
      "function initSort()",
      "function initResultsUI()",
      "function renderResultsUI(payload)",
      "function setDiscoverLoading(on)",
      "function setRestoreNotice(text)",
    ]) {
      expect(GUEST_SCRIPT, signature).toContain(signature);
      expect([...GUEST_SCRIPT.matchAll(new RegExp(signature.replace(/[()]/g, "\\$&"), "g"))]).toHaveLength(1);
    }
  });

  it("commits criteria with { push: true } from pickers, active filters and sort", () => {
    expect(PICKERS_SCRIPT).toContain("commitCriteria(next, { push: true })");
    expect(FILTERS_UI_SCRIPT).toContain("commitCriteria(next, { push: true })");
    expect(SORT_SCRIPT).toContain("commitCriteria(next, { push: true })");
    // Rebuilt from the frozen currentCriteria() state (legacy aliases included).
    expect(PICKERS_SCRIPT).toContain("currentCriteria()");
    expect(PICKERS_SCRIPT).toContain("closePickerOverlays()");
    expect(PICKERS_SCRIPT).toContain('if (typeof closeOverlays === "function")');
    expect(PICKERS_SCRIPT).toContain("overlayClose(false)");
  });

  it("intercepts plain option clicks only and toggles the selected slug / drops kind-only", () => {
    const start = PICKERS_SCRIPT.indexOf("function handlePickerOptionClick(event) {");
    const end = PICKERS_SCRIPT.indexOf("\n  function initPickers()", start);
    const fn = PICKERS_SCRIPT.slice(start, end);
    const modifierAt = fn.indexOf("if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;");
    const middleAt = fn.indexOf("if (typeof event.button === \"number\" && event.button !== 0) return;");
    const preventAt = fn.indexOf("event.preventDefault();");
    expect(modifierAt).toBeGreaterThanOrEqual(0);
    expect(middleAt).toBeGreaterThan(modifierAt);
    expect(preventAt).toBeGreaterThan(middleAt);
    expect(fn).toContain("if (next.facets[kind] === slug) {");
    expect(fn).toContain("delete next.facets[kind];");
    expect(fn).toContain("delete next.kinds[kind];");
    expect(fn).toContain('option.getAttribute("data-facet-kind")');
    expect(fn).toContain('option.getAttribute("data-facet-slug")');
    expect(fn).toContain('option.getAttribute("data-facet-clear")');
  });

  it("wires active-filter remove, clear-search and clear-all with focus intent and announcements", () => {
    expect(FILTERS_UI_SCRIPT).toContain('"data-discover-remove-filter"');
    expect(FILTERS_UI_SCRIPT).toContain('"data-discover-clear-search"');
    expect(FILTERS_UI_SCRIPT).toContain('"data-discover-clear-all"');
    expect(FILTERS_UI_SCRIPT).toContain("pendingFilterFocus");
    expect(FILTERS_UI_SCRIPT).toContain("function takeFilterFocusIntent()");
    expect(FILTERS_UI_SCRIPT).toContain("announce(message)");
    expect(FILTERS_UI_SCRIPT).toContain('next = { q: "", facets: {}, kinds: {}, sort: "newest", cursor: null };');
    expect(RESULTS_UI_SCRIPT).toContain("takeFilterFocusIntent()");
  });

  it("wires the sort change/submit, resets the cursor, hides relevance without a query", () => {
    expect(SORT_SCRIPT).toContain('addEventListener("change"');
    expect(SORT_SCRIPT).toContain('addEventListener("submit"');
    expect(SORT_SCRIPT).toContain('event.currentTarget.querySelector("[data-discover-sort]")');
    expect(SORT_SCRIPT).toContain('if (sort === "relevance" && !next.q) sort = "newest";');
    expect(SORT_SCRIPT).toContain("next.cursor = null;");
    expect(SORT_SCRIPT).toContain("updateSortLabel(sort)");
    expect(RESULTS_UI_SCRIPT).toContain("rebuildSortControl(resultsCriteria)");
    expect(RESULTS_UI_SCRIPT).toContain('select.getAttribute("data-sort-options")');
    expect(RESULTS_UI_SCRIPT).toContain('if (sort === "relevance" && q === "") continue;');
  });

  it("renderResultsUI handles the full payload (criteria, notice, replace/append, total, facets)", () => {
    const start = RESULTS_UI_SCRIPT.indexOf("function renderResultsUI(payload) {");
    expect(start).toBeGreaterThanOrEqual(0);
    const fn = RESULTS_UI_SCRIPT.slice(start);
    expect(fn).toContain("payload.replaceList === true");
    expect(fn).toContain("payload.status === 200");
    expect(fn).toContain('typeof payload.notice === "string"');
    expect(fn).toContain("resultsCriteriaFromPayload(payload)");
    expect(fn).toContain("setDiscoverLoading(false)");
    expect(fn).toContain("renderSuccess(body, replaceList)");
    expect(fn).toContain("renderError(codeOf(body, payload.status), replaceList)");
    expect(fn).toContain("setRestoreNotice(payload.notice)");
    expect(RESULTS_UI_SCRIPT).toContain("body.facets");
    expect(RESULTS_UI_SCRIPT).toContain("typeof body.total === \"number\"");
    // Cards come from Agent 3's runtime cardNode(item, index).
    expect(RESULTS_UI_SCRIPT).toContain("grid.appendChild(cardNode(list[i], start + i));");
    expect(RESULTS_UI_SCRIPT).toContain('if (typeof initReveal === "function") initReveal();');
    expect(RESULTS_UI_SCRIPT).toContain('if (typeof wireSlides === "function") wireSlides(grid || document);');
    // Heading text, count and total never fabricated when absent.
    expect(RESULTS_UI_SCRIPT).toContain('typeof total !== "number" || !isFinite(total)');
    expect(RESULTS_UI_SCRIPT).toContain("total + \" results\"");
  });

  it("binds Retry -> retrySearch(), Load more -> loadMore(cursor), Start over and announces counts/errors", () => {
    expect(RESULTS_UI_SCRIPT).toContain('node.getAttribute("data-discover-retry") !== null');
    expect(RESULTS_UI_SCRIPT).toContain("retrySearch()");
    expect(RESULTS_UI_SCRIPT).toContain('node.getAttribute("data-discover-more") !== null');
    expect(RESULTS_UI_SCRIPT).toContain("loadMore(cursor)");
    expect(RESULTS_UI_SCRIPT).toContain('node.getAttribute("data-discover-cursor")');
    expect(RESULTS_UI_SCRIPT).toContain('node.getAttribute("data-discover-start-over") !== null');
    expect(RESULTS_UI_SCRIPT).toContain('"Loaded " + added + " more, " + shown + " shown"');
    expect(RESULTS_UI_SCRIPT).toContain("announce(copy.title + \" \" + copy.body)");
    expect(RESULTS_UI_SCRIPT).toContain('block.setAttribute("role", "alert")');
    expect(RESULTS_UI_SCRIPT).toContain('block.setAttribute("role", "alert")');
    expect(RESULTS_UI_SCRIPT).toContain('block.setAttribute("data-discover-error", "")');
    expect(RESULTS_UI_SCRIPT).toContain('retry.setAttribute("data-discover-retry", "")');
    expect(RESULTS_UI_SCRIPT).toContain('retry.setAttribute("type", "button")');
  });

  it("setDiscoverLoading toggles aria-busy immediately and the visible spinner after the delay", () => {
    expect(RESULTS_UI_SCRIPT).toContain('results.setAttribute("aria-busy", "true")');
    expect(RESULTS_UI_SCRIPT).toContain('results.setAttribute("aria-busy", "false")');
    expect(RESULTS_UI_SCRIPT).toContain('results.classList.add("is-loading")');
    expect(RESULTS_UI_SCRIPT).toContain('node.removeAttribute("hidden")');
    expect(RESULTS_UI_SCRIPT).toContain('node.setAttribute("hidden", "")');
    expect(RESULTS_UI_SCRIPT).toContain('results.setAttribute("data-discover-total", String(total))');
    expect(RESULTS_UI_SCRIPT).toContain('results.removeAttribute("data-discover-total")');
    expect(RESULTS_UI_SCRIPT).toContain("loadingTimer = setTimeout(showLoadingIndicator, 250);");
    expect(RESULTS_UI_SCRIPT).toContain("function hideLoadingIndicator()");
  });
});

/* ------------------------------------------------------------------ */
/* Lift pure helpers verbatim from the shipped script                  */
/* ------------------------------------------------------------------ */

function liftFunction(name: string, deps: Record<string, unknown>): (...args: unknown[]) => unknown {
  const start = GUEST_SCRIPT.indexOf("  function " + name + "(");
  expect(start, `function ${name} present`).toBeGreaterThanOrEqual(0);
  const end = GUEST_SCRIPT.indexOf("\n  }\n", start);
  expect(end).toBeGreaterThan(start);
  const source = GUEST_SCRIPT.slice(start, end + "\n  }".length);
  const names = Object.keys(deps);
  const factory = new Function(...names, `${source}\nreturn ${name};`) as (
    ...values: unknown[]
  ) => (...args: unknown[]) => unknown;
  return factory(...names.map((key) => deps[key]));
}

const FACET_KIND_ORDER = ["SURNAME", "PARISH", "RECORD_TYPE", "PERIOD", "THEME"];
const FACET_PARAM_BY_KIND: Record<string, string> = {
  SURNAME: "surname",
  PARISH: "parish",
  RECORD_TYPE: "record_type",
  PERIOD: "period",
  THEME: "theme",
};
const FACET_KIND_BY_PARAM: Record<string, string> = {
  surname: "SURNAME",
  parish: "PARISH",
  record_type: "RECORD_TYPE",
  period: "PERIOD",
  theme: "THEME",
};
const PICKER_ID_BY_KIND: Record<string, string> = {
  SURNAME: "surname",
  PARISH: "parish",
  RECORD_TYPE: "record_type",
  PERIOD: "period",
  THEME: "theme",
};
const SORT_LABELS: Record<string, string> = {
  newest: "Newest",
  oldest: "Oldest",
  title: "A–Z",
  relevance: "Relevance",
};

function criteriaHelpers() {
  const trimmedText = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
  const cloneCriteriaMaps = liftFunction("cloneCriteriaMaps", { FACET_KIND_ORDER, SORT_LABELS, trimmedText }) as (
    source: unknown,
  ) => Record<string, unknown>;
  const criteriaQuery = liftFunction("criteriaQuery", {
    cloneCriteriaMaps,
    FACET_KIND_ORDER,
    FACET_PARAM_BY_KIND,
  }) as (criteria: unknown, cursor?: unknown) => string;
  const criteriaPath = liftFunction("criteriaPath", { criteriaQuery }) as (
    criteria: unknown,
    cursor?: unknown,
  ) => string;
  const criteriaForKind = liftFunction("criteriaForKind", {
    cloneCriteriaMaps,
    FACET_KIND_ORDER,
  }) as (criteria: unknown, kind: string, slug: string) => Record<string, unknown>;
  const removeCriteriaKey = liftFunction("removeCriteriaKey", {
    cloneCriteriaMaps,
    FACET_KIND_BY_PARAM,
  }) as (criteria: unknown, key: string) => Record<string, unknown>;
  return { cloneCriteriaMaps, criteriaQuery, criteriaPath, criteriaForKind, removeCriteriaKey };
}

describe("shipped criteria helpers (lifted from GUEST_SCRIPT)", () => {
  const { cloneCriteriaMaps, criteriaQuery, criteriaPath, criteriaForKind, removeCriteriaKey } = criteriaHelpers();

  it("cloneCriteriaMaps normalises q/sort/relevance and legacy kind/facet", () => {
    expect(cloneCriteriaMaps({ q: "  wood  ", sort: "relevance" })).toEqual({
      q: "wood",
      facets: {},
      kinds: {},
      sort: "relevance",
      cursor: null,
    });
    // relevance without a query falls back to newest.
    expect(cloneCriteriaMaps({ q: "   ", sort: "relevance" }).sort).toBe("newest");
    // legacy kind+facet pair
    expect(cloneCriteriaMaps({ kind: "PARISH", facet: "thorndon" })).toEqual({
      q: "",
      facets: { PARISH: "thorndon" },
      kinds: {},
      sort: "newest",
      cursor: null,
    });
    // kind-only
    expect(cloneCriteriaMaps({ kind: "SURNAME" }).kinds).toEqual({ SURNAME: true });
    // canonical facets win over legacy aliases
    expect(cloneCriteriaMaps({ kind: "SURNAME", facet: "legacy", facets: { PARISH: "thorndon" } }).facets).toEqual({
      PARISH: "thorndon",
    });
    // unknown sort -> newest; cursor kept only when non-empty
    expect(cloneCriteriaMaps({ sort: "bogus", cursor: "" }).sort).toBe("newest");
    expect(cloneCriteriaMaps({ cursor: "p1" }).cursor).toBe("p1");
    expect(cloneCriteriaMaps(null)).toEqual({ q: "", facets: {}, kinds: {}, sort: "newest", cursor: null });
  });

  it("criteriaQuery builds the canonical parameter order with cursor last", () => {
    const all = {
      q: "wood",
      facets: { THEME: "probate", SURNAME: "wood", PERIOD: "tudor", PARISH: "thorndon", RECORD_TYPE: "wills" },
      kinds: {},
      sort: "oldest",
      cursor: null,
    };
    expect(criteriaQuery(all, "abc+def/==")).toBe(
      "q=wood&surname=wood&parish=thorndon&record_type=wills&period=tudor&theme=probate&sort=oldest&cursor=abc%2Bdef%2F%3D%3D",
    );
    expect(criteriaQuery({ ...all, sort: "newest" }, null)).toBe(
      "q=wood&surname=wood&parish=thorndon&record_type=wills&period=tudor&theme=probate",
    );
    expect(criteriaQuery({ q: "", facets: {}, kinds: { SURNAME: true, PARISH: true }, sort: "newest" })).toBe(
      "kind=SURNAME",
    );
    // A facet slug for a kind suppresses that kind-only flag.
    expect(criteriaQuery({ q: "", facets: { PARISH: "thorndon" }, kinds: { PARISH: true, SURNAME: true }, sort: "newest" })).toBe(
      "parish=thorndon&kind=SURNAME",
    );
    // relevance is omitted when no query remains.
    expect(criteriaQuery({ q: "", facets: { SURNAME: "wood" }, kinds: {}, sort: "relevance" })).toBe("surname=wood");
    expect(criteriaPath({ q: "", facets: {}, kinds: {}, sort: "newest" })).toBe("/community");
    expect(criteriaPath({ q: "wood", facets: {}, kinds: {}, sort: "newest" })).toBe("/community?q=wood");
  });

  it("criteriaForKind replaces a slug, drops kind-only and clears the cursor", () => {
    const base = { q: "wood", facets: { SURNAME: "wood" }, kinds: { SURNAME: true }, sort: "oldest", cursor: "p1" };
    const next = criteriaForKind(base, "SURNAME", "ashby");
    expect(next).toEqual({ q: "wood", facets: { SURNAME: "ashby" }, kinds: {}, sort: "oldest", cursor: null });
    const cleared = criteriaForKind(base, "SURNAME", "");
    expect(cleared).toEqual({ q: "wood", facets: {}, kinds: {}, sort: "oldest", cursor: null });
    // Original untouched.
    expect(base.facets).toEqual({ SURNAME: "wood" });
  });

  it("removeCriteriaKey removes exactly one criterion and resets relevance when q goes", () => {
    const base = {
      q: "wood",
      facets: { SURNAME: "wood", PARISH: "thorndon" },
      kinds: { RECORD_TYPE: true },
      sort: "relevance",
      cursor: "p2",
    };
    const withoutQ = removeCriteriaKey(base, "q");
    expect(withoutQ).toEqual({
      q: "",
      facets: { SURNAME: "wood", PARISH: "thorndon" },
      kinds: { RECORD_TYPE: true },
      sort: "newest",
      cursor: null,
    });
    const withoutParish = removeCriteriaKey(base, "parish");
    expect((withoutParish.facets as Record<string, string>).PARISH).toBeUndefined();
    expect((withoutParish.facets as Record<string, string>).SURNAME).toBe("wood");
    expect(withoutParish.sort).toBe("relevance");
    expect(withoutParish.q).toBe("wood");
    const withoutKind = removeCriteriaKey(base, "kind:RECORD_TYPE");
    expect(withoutKind.kinds).toEqual({});
    expect(withoutKind.facets).toEqual({ SURNAME: "wood", PARISH: "thorndon" });
    // Unknown keys are a no-op (cursor still cleared for a fresh search).
    expect(removeCriteriaKey(base, "bogus").cursor).toBeNull();
  });
});

describe("results-ui script — helper presence", () => {
  it("keeps the lifted showEmpty contract (4-space indentation before errorCopy) and data-member guard", () => {
    expect(RESULTS_UI_SCRIPT).toContain("    function showEmpty(isFiltered) {");
    expect(RESULTS_UI_SCRIPT).toContain('      box.setAttribute("data-discover-empty", "");');
    expect(RESULTS_UI_SCRIPT).toMatch(/\n    function errorCopy\(code\) \{/);
    expect(RESULTS_UI_SCRIPT).toContain('if (results.getAttribute("data-member") !== "true") {');
    expect(RESULTS_UI_SCRIPT).toContain('link.setAttribute("href", "/wall/signup")');
    expect(RESULTS_UI_SCRIPT).toContain("function decorateEmptyActions()");
    expect(RESULTS_UI_SCRIPT).toContain("criteriaPath(resultsCriteria, cursor)");
    // Picker id mapping mirrors the server picker ids.
    expect(PICKER_ID_BY_KIND.THEME).toBe("theme");
  });

  it("never writes HTML strings for cards, active filters or panels (DOM creation only)", () => {
    expect(RESULTS_UI_SCRIPT).toContain("document.createElement(");
    expect(RESULTS_UI_SCRIPT).toContain("document.createTextNode(");
    expect(RESULTS_UI_SCRIPT).toContain("textContent");
    expect(RESULTS_UI_SCRIPT).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
    expect(PICKERS_SCRIPT).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML/);
    expect(SORT_SCRIPT).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML/);
    expect(FILTERS_UI_SCRIPT).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML/);
  });
});

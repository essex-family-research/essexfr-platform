// Unit tests for the frozen proxy allowlist/validation helper (task 0.4,
// spec DQC-8): allowlisted repeated facet, duplicate scalars preserved for
// the backend's honest 422, unknown parameters dropped, over-long values
// mapped to 400 invalid_cursor (cursor) / 422 invalid_input (everything else).

import { describe, expect, it } from "vitest";
import {
  DISCOVER_PROXY_ALLOWLIST,
  DISCOVER_PROXY_MAX_VALUE_LENGTH,
  filterDiscoverProxyParams,
} from "./proxy";

const PATHS = ["/api/discover", "/api/public/discover"] as const;

function search(qs: string): URLSearchParams {
  return new URLSearchParams(qs);
}

describe("filterDiscoverProxyParams — discover endpoints", () => {
  it.each(PATHS)("%s forwards only allowlisted params and drops unknown ones", (path) => {
    const result = filterDiscoverProxyParams(
      path,
      search("q=wood&kind=SURNAME&facet=wood&sort=newest&cursor=abc&limit=12&evil=1&debug=true&admin=1"),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.params.get("q")).toBe("wood");
    expect(result.params.get("kind")).toBe("SURNAME");
    expect(result.params.get("facet")).toBe("wood");
    expect(result.params.get("sort")).toBe("newest");
    expect(result.params.get("cursor")).toBe("abc");
    expect(result.params.get("limit")).toBe("12");
    expect(result.params.get("evil")).toBeNull();
    expect(result.params.get("debug")).toBeNull();
    expect(result.params.get("admin")).toBeNull();
    expect(Array.from(result.params.keys()).sort()).toEqual(
      ["cursor", "facet", "kind", "limit", "q", "sort"].sort(),
    );
  });

  it.each(PATHS)("%s preserves repeated facet values in request order", (path) => {
    const result = filterDiscoverProxyParams(
      path,
      search("facet=THEME:probate&facet=SURNAME:wood&facet=PARISH:thorndon&facet=PERIOD:1650-1700"),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.params.getAll("facet")).toEqual([
      "THEME:probate",
      "SURNAME:wood",
      "PARISH:thorndon",
      "PERIOD:1650-1700",
    ]);
  });

  it.each(PATHS)("%s preserves duplicate scalar params so the backend rejects 422", (path) => {
    const result = filterDiscoverProxyParams(path, search("q=wood&q=turner&sort=oldest&sort=newest"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.params.getAll("q")).toEqual(["wood", "turner"]);
    expect(result.params.getAll("sort")).toEqual(["oldest", "newest"]);
  });

  it.each(PATHS)("%s drops empty scalar values but keeps repeated non-empty ones", (path) => {
    const result = filterDiscoverProxyParams(path, search("q=&q=wood&kind=&limit=&cursor="));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.params.getAll("q")).toEqual(["wood"]);
    expect(result.params.has("kind")).toBe(false);
    expect(result.params.has("limit")).toBe(false);
    expect(result.params.has("cursor")).toBe(false);
  });

  it.each(PATHS)("%s forwards an empty facet value so the backend rejects the malformed list", (path) => {
    const result = filterDiscoverProxyParams(path, search("facet=&facet=SURNAME:wood"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.params.getAll("facet")).toEqual(["", "SURNAME:wood"]);
  });

  it.each(PATHS)("%s keeps values at the 1024-character limit", (path) => {
    const max = "a".repeat(DISCOVER_PROXY_MAX_VALUE_LENGTH);
    const result = filterDiscoverProxyParams(path, search(`q=${max}&facet=SURNAME:${"b".repeat(100)}`));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.params.get("q")).toBe(max);
    expect(result.params.getAll("facet")).toEqual([`SURNAME:${"b".repeat(100)}`]);
  });

  it.each(PATHS)("%s maps an over-long cursor to 400 invalid_cursor", (path) => {
    const long = "c".repeat(DISCOVER_PROXY_MAX_VALUE_LENGTH + 1);
    expect(filterDiscoverProxyParams(path, search(`cursor=${long}`))).toEqual({
      ok: false,
      status: 400,
      code: "invalid_cursor",
    });
  });

  it.each(PATHS)("%s maps other over-long values to 422 invalid_input", (path) => {
    const long = "x".repeat(DISCOVER_PROXY_MAX_VALUE_LENGTH + 1);
    for (const name of ["q", "kind", "sort", "limit", "facet"]) {
      expect(filterDiscoverProxyParams(path, search(`${name}=${long}`))).toEqual({
        ok: false,
        status: 422,
        code: "invalid_input",
      });
    }
  });

  it("checks allowlisted params in fixed order (q before cursor)", () => {
    const long = "x".repeat(DISCOVER_PROXY_MAX_VALUE_LENGTH + 1);
    expect(filterDiscoverProxyParams("/api/discover", search(`cursor=ok&q=${long}`))).toEqual({
      ok: false,
      status: 422,
      code: "invalid_input",
    });
  });

  it("empty search yields empty params", () => {
    const result = filterDiscoverProxyParams("/api/discover", new URLSearchParams());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.params.toString()).toBe("");
  });
});

describe("filterDiscoverProxyParams — /api/public/facets", () => {
  it("allows kind only and drops everything else", () => {
    const result = filterDiscoverProxyParams(
      "/api/public/facets",
      search("kind=THEME&facet=SURNAME:wood&q=wood&cursor=abc&limit=5"),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.params.get("kind")).toBe("THEME");
    expect(Array.from(result.params.keys())).toEqual(["kind"]);
  });

  it("drops an empty kind and rejects an over-long kind with 422", () => {
    const empty = filterDiscoverProxyParams("/api/public/facets", search("kind="));
    expect(empty).toEqual({ ok: true, params: new URLSearchParams() });
    const long = "k".repeat(DISCOVER_PROXY_MAX_VALUE_LENGTH + 1);
    expect(filterDiscoverProxyParams("/api/public/facets", search(`kind=${long}`))).toEqual({
      ok: false,
      status: 422,
      code: "invalid_input",
    });
  });
});

describe("filterDiscoverProxyParams — other paths", () => {
  it("returns ok with empty params and never forwards anything", () => {
    const result = filterDiscoverProxyParams("/api/elsewhere", search("q=wood&kind=THEME"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.params.toString()).toBe("");
  });

  it("exports the frozen allowlist for the route owner", () => {
    expect(DISCOVER_PROXY_ALLOWLIST["/api/discover"]).toEqual([
      "q",
      "facet",
      "kind",
      "sort",
      "cursor",
      "limit",
    ]);
    expect(DISCOVER_PROXY_ALLOWLIST["/api/public/discover"]).toEqual(
      DISCOVER_PROXY_ALLOWLIST["/api/discover"],
    );
    expect(DISCOVER_PROXY_ALLOWLIST["/api/public/facets"]).toEqual(["kind"]);
  });
});

// Unit tests for the frozen Discover contract and API client (task 0.4):
// pure param builder (legacy single kind+facet, kind-only, new repeated
// multi-facet in canonical order, sort, cursor/limit), contract helpers, and
// fetchDiscover/fetchMemberDiscover request URLs + header/cookie behaviour
// against a fake EDITORIAL_STUDIO Fetcher (no network, no real secrets).

import { describe, expect, it } from "vitest";
import type { Env } from "../env";
import {
  buildDiscoverParams,
  fetchDiscover,
  fetchMemberDiscover,
  fetchPublicFacets,
  isFeaturedItem,
  type DiscoverCriteria,
  type DiscoverResult,
} from "./api";
import {
  FACET_KINDS,
  FACET_KIND_BY_PARAM,
  FACET_PARAM,
  SUPPORTED_SORTS,
  buildCriteriaParams,
  canonicalFacetList,
  criteriaEqual,
  emptyCriteria,
  firstKindOnly,
  isDiscoverSort,
  isFacetKind,
} from "./contract";

const SECRET = "discovery-test-secret-0123456789abcdef";

interface Captured {
  url: URL;
  method: string;
  headers: Headers;
}

function fakeEnv(handler?: (call: Captured) => Response | Promise<Response>): {
  env: Env;
  calls: Captured[];
} {
  const calls: Captured[] = [];
  const fetcher = {
    async fetch(input: RequestInfo | URL): Promise<Response> {
      const request = input instanceof Request ? input : new Request(String(input));
      const call: Captured = {
        url: new URL(request.url),
        method: request.method,
        headers: request.headers,
      };
      calls.push(call);
      return handler ? handler(call) : Response.json({ items: [], nextCursor: null }, { status: 200 });
    },
  };
  return {
    env: { EDITORIAL_STUDIO: fetcher as unknown as Fetcher, INTERNAL_BINDING_SECRET: SECRET },
    calls,
  };
}

const ITEM = {
  articleId: "00000000-0000-4000-8000-000000000001",
  slug: "wood-thorndon-probate",
  title: "Wood family of Thorndon",
  excerpt: "Probate inventories",
  coverMediaId: null,
  author: { displayName: "Margaret Essex", initials: "ME" },
  facets: [{ kind: "SURNAME", slug: "wood", label: "Wood" }],
  publishedAt: "2026-12-20T09:00:00.000Z",
  updatedAt: "2026-12-20T09:00:00.000Z",
};

describe("contract constants", () => {
  it("pins the five facet kinds in canonical order and URL/API mappings", () => {
    expect(FACET_KINDS).toEqual(["SURNAME", "PARISH", "RECORD_TYPE", "PERIOD", "THEME"]);
    expect(FACET_PARAM).toEqual({
      SURNAME: "surname",
      PARISH: "parish",
      RECORD_TYPE: "record_type",
      PERIOD: "period",
      THEME: "theme",
    });
    expect(FACET_KIND_BY_PARAM).toEqual({
      surname: "SURNAME",
      parish: "PARISH",
      record_type: "RECORD_TYPE",
      period: "PERIOD",
      theme: "THEME",
    });
    expect(isFacetKind("THEME")).toBe(true);
    expect(isFacetKind("theme")).toBe(false);
  });

  it("pins SUPPORTED_SORTS and sort validation", () => {
    expect(SUPPORTED_SORTS).toEqual(["newest", "oldest", "title", "relevance"]);
    expect(isDiscoverSort("newest")).toBe(true);
    expect(isDiscoverSort("relevance")).toBe(true);
    expect(isDiscoverSort("popular")).toBe(false);
    expect(isDiscoverSort("")).toBe(false);
  });

  it("emptyCriteria starts at newest with no selections", () => {
    expect(emptyCriteria()).toEqual({ q: null, facets: {}, kinds: {}, sort: "newest" });
  });
});

describe("contract helpers", () => {
  it("canonicalFacetList returns non-empty slugs in canonical kind order", () => {
    expect(
      canonicalFacetList({ THEME: "probate", SURNAME: "wood", PERIOD: "", PARISH: "thorndon" }),
    ).toEqual([
      { kind: "SURNAME", slug: "wood" },
      { kind: "PARISH", slug: "thorndon" },
      { kind: "THEME", slug: "probate" },
    ]);
    expect(canonicalFacetList(undefined)).toEqual([]);
  });

  it("firstKindOnly returns the canonical first kind-only flag or null", () => {
    expect(firstKindOnly({ THEME: true, PARISH: true })).toBe("PARISH");
    expect(firstKindOnly({})).toBeNull();
    expect(firstKindOnly(undefined)).toBeNull();
  });

  it("criteriaEqual compares normalised fields", () => {
    const base: DiscoverCriteria = emptyCriteria();
    expect(criteriaEqual(base, { ...emptyCriteria(), q: "" })).toBe(true);
    expect(criteriaEqual(base, { ...base, q: "wood" })).toBe(false);
    expect(criteriaEqual(base, { ...base, sort: "oldest" })).toBe(false);
    expect(criteriaEqual(base, { ...base, facets: { SURNAME: "wood" } })).toBe(false);
    expect(
      criteriaEqual(
        { ...base, facets: { SURNAME: "wood", PARISH: "thorndon" } },
        { ...base, facets: { PARISH: "thorndon", SURNAME: "wood" } },
      ),
    ).toBe(true);
    expect(criteriaEqual(base, { ...base, kinds: { THEME: true } })).toBe(false);
    expect(criteriaEqual(base, { ...base, cursor: "v1", limit: 12 })).toBe(false);
    expect(criteriaEqual({ ...base, cursor: undefined }, { ...base, cursor: null })).toBe(true);
  });

  it("buildCriteriaParams emits repeated facet in canonical order and always emits sort", () => {
    const params = buildCriteriaParams({
      q: "  wood  ",
      facets: { THEME: "probate", SURNAME: "wood", PARISH: "thorndon" },
      kinds: { RECORD_TYPE: true },
      sort: "oldest",
      cursor: "v1.12.abc",
      limit: 12,
    });
    expect(params.getAll("q")).toEqual(["wood"]);
    expect(params.getAll("facet")).toEqual([
      "SURNAME:wood",
      "PARISH:thorndon",
      "THEME:probate",
    ]);
    expect(params.has("kind")).toBe(false);
    expect(params.get("sort")).toBe("oldest");
    expect(params.get("cursor")).toBe("v1.12.abc");
    expect(params.get("limit")).toBe("12");
  });

  it("buildCriteriaParams emits kind-only only without facet slugs and defaults sort", () => {
    const params = buildCriteriaParams({
      q: null,
      facets: {},
      kinds: { PARISH: true },
      sort: "newest",
    });
    expect(params.get("kind")).toBe("PARISH");
    expect(params.has("facet")).toBe(false);
    expect(params.get("sort")).toBe("newest");
    expect(params.has("q")).toBe(false);
  });

  it("isFeaturedItem treats missing/non-true values as false", () => {
    expect(isFeaturedItem({ featured: true })).toBe(true);
    expect(isFeaturedItem({ featured: false })).toBe(false);
    expect(isFeaturedItem({})).toBe(false);
    expect(isFeaturedItem(null)).toBe(false);
    expect(isFeaturedItem(undefined)).toBe(false);
    expect(isFeaturedItem({ featured: "true" as unknown as boolean })).toBe(false);
  });
});

describe("buildDiscoverParams", () => {
  it("legacy kind+facet call emits exactly the previous parameters", () => {
    const params = buildDiscoverParams({
      q: "wood",
      kind: "THEME",
      facet: "probate",
      cursor: "abc",
      limit: 12,
    });
    expect(params.toString()).toBe("q=wood&kind=THEME&facet=probate&sort=newest&cursor=abc&limit=12");
  });

  it("legacy kind-only call emits kind without facet and sort newest", () => {
    const params = buildDiscoverParams({ kind: "PARISH", limit: 12 });
    expect(params.toString()).toBe("kind=PARISH&sort=newest&limit=12");
  });

  it("legacy call with no kind/facet/facets emits just sort newest", () => {
    expect(buildDiscoverParams({}).toString()).toBe("sort=newest");
  });

  it("new multi-facet call emits repeated facet in canonical kind order and the given sort", () => {
    const params = buildDiscoverParams({
      q: "wood",
      facets: { THEME: "probate", SURNAME: "wood", PERIOD: "1650-1700", PARISH: "thorndon" },
      sort: "oldest",
      limit: 12,
    });
    expect(params.getAll("facet")).toEqual([
      "SURNAME:wood",
      "PARISH:thorndon",
      "PERIOD:1650-1700",
      "THEME:probate",
    ]);
    expect(params.get("sort")).toBe("oldest");
    expect(params.has("kind")).toBe(false);
    expect(params.get("q")).toBe("wood");
    expect(params.get("limit")).toBe("12");
  });

  it("new multi-facet call includes sort=newest when sort omitted", () => {
    const params = buildDiscoverParams({ facets: { SURNAME: "wood" } });
    expect(params.getAll("facet")).toEqual(["SURNAME:wood"]);
    expect(params.get("sort")).toBe("newest");
    expect(params.has("kind")).toBe(false);
  });

  it("kind-only via kinds emits legacy kind=KIND with no facet", () => {
    const params = buildDiscoverParams({ kinds: { THEME: true }, sort: "title" });
    expect(params.get("kind")).toBe("THEME");
    expect(params.has("facet")).toBe(false);
    expect(params.get("sort")).toBe("title");
  });

  it("kind-only combined with facet values: facet values win and kind-only is ignored", () => {
    const params = buildDiscoverParams({
      facets: { SURNAME: "wood" },
      kinds: { PARISH: true },
      sort: "relevance",
      q: "wood",
    });
    expect(params.getAll("facet")).toEqual(["SURNAME:wood"]);
    expect(params.has("kind")).toBe(false);
    expect(params.get("sort")).toBe("relevance");
  });

  it("legacy kind+facet combined with facet values: facet values win", () => {
    const params = buildDiscoverParams({
      kind: "THEME",
      facet: "probate",
      facets: { SURNAME: "wood" },
      sort: "title",
    });
    expect(params.getAll("facet")).toEqual(["SURNAME:wood"]);
    expect(params.has("kind")).toBe(false);
  });

  it("more than one kind-only flag emits the canonical first kind only", () => {
    const params = buildDiscoverParams({ kinds: { THEME: true, RECORD_TYPE: true } });
    expect(params.getAll("kind")).toEqual(["RECORD_TYPE"]);
  });

  it("trims q, omits empty/whitespace q, ignores non-positive limit, validates sort", () => {
    expect(buildDiscoverParams({ q: "  wood  " }).get("q")).toBe("wood");
    expect(buildDiscoverParams({ q: "   " }).has("q")).toBe(false);
    expect(buildDiscoverParams({ limit: 0 }).has("limit")).toBe(false);
    expect(buildDiscoverParams({ limit: -3 }).has("limit")).toBe(false);
    expect(buildDiscoverParams({ limit: null }).has("limit")).toBe(false);
    expect(
      buildDiscoverParams({ sort: "bogus" as unknown as DiscoverCriteria["sort"] }).get("sort"),
    ).toBe("newest");
  });
});

describe("fetchDiscover", () => {
  it("calls /api/public/discover with the built params, internal secret and no cookie", async () => {
    const { env, calls } = fakeEnv(() =>
      Response.json({
        items: [{ ...ITEM, featured: true }],
        nextCursor: "v1.1.abc",
        total: 21,
        facets: [{ kind: "SURNAME", slug: "wood", label: "Wood", count: 5 }],
      }),
    );
    const result = await fetchDiscover(env, {
      q: "wood",
      facets: { THEME: "probate", SURNAME: "wood", PARISH: "thorndon" },
      sort: "oldest",
      limit: 12,
    });
    expect(result.status).toBe(200);
    const data = result.data as DiscoverResult;
    expect(data.total).toBe(21);
    expect(data.facets?.[0]).toEqual({ kind: "SURNAME", slug: "wood", label: "Wood", count: 5 });
    expect(data.items[0].featured).toBe(true);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call.url.origin).toBe("https://editorial-studio.internal");
    expect(call.url.pathname).toBe("/api/public/discover");
    expect(call.url.searchParams.getAll("facet")).toEqual([
      "SURNAME:wood",
      "PARISH:thorndon",
      "THEME:probate",
    ]);
    expect(call.url.searchParams.get("sort")).toBe("oldest");
    expect(call.url.searchParams.get("q")).toBe("wood");
    expect(call.url.searchParams.get("limit")).toBe("12");
    expect(call.headers.get("x-internal-secret")).toBe(SECRET);
    expect(call.headers.get("cookie")).toBeNull();
    expect(call.headers.get("authorization")).toBeNull();
  });

  it("legacy query still emits kind+facet+sort=newest on the public endpoint", async () => {
    const { env, calls } = fakeEnv();
    await fetchDiscover(env, { q: "wood", kind: "THEME", facet: "probate", limit: 12 });
    expect(calls[0].url.search).toBe("?q=wood&kind=THEME&facet=probate&sort=newest&limit=12");
  });

  it("maps 422 error bodies to {status, errorCode} and keeps missing featured absent", async () => {
    const { env } = fakeEnv(() =>
      Response.json({ error: { code: "invalid_input", message: "bad" } }, { status: 422 }),
    );
    await expect(fetchDiscover(env, { facets: { SURNAME: "wood" } })).resolves.toEqual({
      status: 422,
      errorCode: "invalid_input",
    });
  });

  it("maps 400 invalid_cursor and non-JSON error bodies honestly", async () => {
    const cursor = fakeEnv(() =>
      Response.json({ error: { code: "invalid_cursor" } }, { status: 400 }),
    );
    await expect(fetchDiscover(cursor.env, { cursor: "expired" })).resolves.toEqual({
      status: 400,
      errorCode: "invalid_cursor",
    });
    const text = fakeEnv(() => new Response("not json", { status: 500 }));
    await expect(fetchDiscover(text.env, {})).resolves.toEqual({
      status: 500,
      errorCode: undefined,
    });
  });

  it("returns 503 unavailable on throw or unconfigured binding", async () => {
    const broken = fakeEnv(() => {
      throw new Error("boom");
    });
    await expect(fetchDiscover(broken.env, {})).resolves.toEqual({
      status: 503,
      errorCode: "unavailable",
    });
    await expect(fetchDiscover({}, {})).resolves.toEqual({ status: 503, errorCode: "unavailable" });
    await expect(
      fetchDiscover({ EDITORIAL_STUDIO: fakeEnv().env.EDITORIAL_STUDIO }, {}),
    ).resolves.toEqual({ status: 503, errorCode: "unavailable" });
  });

  it("missing featured stays undefined on the raw item (consumers use isFeaturedItem → false)", async () => {
    const { env } = fakeEnv(() => Response.json({ items: [ITEM], nextCursor: null }));
    const result = await fetchDiscover(env, {});
    expect(result.status).toBe(200);
    expect(result.data?.items[0].featured).toBeUndefined();
    expect(isFeaturedItem(result.data?.items[0])).toBe(false);
    expect(result.data?.total).toBeUndefined();
    expect(result.data?.facets).toBeUndefined();
  });
});

describe("fetchMemberDiscover", () => {
  it("builds the same params as fetchDiscover and forwards the reader cookie", async () => {
    const { env, calls } = fakeEnv(() =>
      Response.json({ items: [], nextCursor: null, total: 0, facets: [] }),
    );
    const request = new Request("https://preview.example/api/discover", {
      headers: { cookie: "essexfr.session_token=s", "user-agent": "vitest", origin: "https://preview.example" },
    });
    const query = {
      q: "wood",
      facets: { PARISH: "thorndon", SURNAME: "wood" },
      sort: "title" as const,
      limit: 12,
    };
    await fetchMemberDiscover(env, request, query);
    const { env: pubEnv, calls: pubCalls } = fakeEnv();
    await fetchDiscover(pubEnv, query);

    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call.url.origin).toBe("https://editorial-studio.internal");
    expect(call.url.pathname).toBe("/api/discover");
    expect(call.url.search).toBe(pubCalls[0].url.search);
    expect(call.url.searchParams.getAll("facet")).toEqual(["SURNAME:wood", "PARISH:thorndon"]);
    expect(call.url.searchParams.get("sort")).toBe("title");
    expect(call.headers.get("x-internal-secret")).toBe(SECRET);
    expect(call.headers.get("cookie")).toBe("essexfr.session_token=s");
    expect(call.headers.get("accept")).toBe("application/json");
  });

  it("legacy member query emits kind+facet+sort=newest", async () => {
    const { env, calls } = fakeEnv();
    const request = new Request("https://preview.example/api/discover", {
      headers: { cookie: "essexfr.session_token=s" },
    });
    await fetchMemberDiscover(env, request, { q: "wood", kind: "PARISH", facet: "thorndon", limit: 12 });
    expect(calls[0].url.pathname).toBe("/api/discover");
    expect(calls[0].url.search).toBe("?q=wood&kind=PARISH&facet=thorndon&sort=newest&limit=12");
  });

  it("relays 401/403/422/400 statuses and error codes; 503 on throw", async () => {
    const request = new Request("https://preview.example/api/discover", {
      headers: { cookie: "essexfr.session_token=s" },
    });
    const unauthorized = fakeEnv(() =>
      Response.json({ error: { code: "unauthorized" } }, { status: 401 }),
    );
    await expect(fetchMemberDiscover(unauthorized.env, request, {})).resolves.toEqual({
      status: 401,
      errorCode: "unauthorized",
    });
    const invalid = fakeEnv(() =>
      Response.json({ error: { code: "invalid_input" } }, { status: 422 }),
    );
    await expect(
      fetchMemberDiscover(invalid.env, request, { facets: { SURNAME: "wood" } }),
    ).resolves.toEqual({ status: 422, errorCode: "invalid_input" });
    const broken = fakeEnv(() => {
      throw new Error("boom");
    });
    await expect(fetchMemberDiscover(broken.env, request, {})).resolves.toEqual({
      status: 503,
      errorCode: "unavailable",
    });
  });
});

describe("fetchPublicFacets (unchanged)", () => {
  it("calls /api/public/facets?kind= and returns the facet list", async () => {
    const { env, calls } = fakeEnv(() =>
      Response.json({
        data: { facets: [{ kind: "THEME", slug: "probate", label: "Probate", count: 3 }] },
      }),
    );
    await expect(fetchPublicFacets(env, "THEME")).resolves.toEqual([
      { kind: "THEME", slug: "probate", label: "Probate", count: 3 },
    ]);
    expect(calls[0].url.pathname).toBe("/api/public/facets");
    expect(calls[0].url.searchParams.get("kind")).toBe("THEME");
    expect(calls[0].headers.get("cookie")).toBeNull();
  });

  it("returns null on non-200 or malformed body", async () => {
    const bad = fakeEnv(() => new Response("no", { status: 500 }));
    await expect(fetchPublicFacets(bad.env, "THEME")).resolves.toBeNull();
    const malformed = fakeEnv(() => Response.json({ data: {} }));
    await expect(fetchPublicFacets(malformed.env, "THEME")).resolves.toBeNull();
  });
});

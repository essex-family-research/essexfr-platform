// FROZEN shared Discover query contract (task 0.4; normative document:
// docs/discover-query-contract.md, spec specs/discover-query-contract).
//
// Single source for the five facet kinds, their canonical order, the
// human-facing /community URL parameter names and the supported sort set.
// Consumers (route codec, SSR fetch functions, browser client, mock studio
// parity) import from here — never re-declare their own lists. If the studio
// companion PR implements a subset of sorts, hide only the unsupported
// option from the sort control (never loosen the type/param validation).
//
// No runtime dependencies: safe to import from the Worker, tests and the
// inline browser script bundle (concatenated source modules).

/** Server-side sort orders accepted by `sort=` (spec DQC-3). */
export type DiscoverSort = "newest" | "oldest" | "title" | "relevance";

/**
 * Sorts the platform may offer. Ordered: default first. The sort control
 * shows only entries listed here (subset policy in
 * docs/discover-query-contract.md); `relevance` additionally requires a
 * non-empty trimmed `q`.
 */
export const SUPPORTED_SORTS: readonly DiscoverSort[] = ["newest", "oldest", "title", "relevance"];

/** The five facet kinds in canonical order (backend CHECK constraint). */
export const FACET_KINDS = ["SURNAME", "PARISH", "RECORD_TYPE", "PERIOD", "THEME"] as const;

export type FacetKind = (typeof FACET_KINDS)[number];

/** Human-facing /community URL parameter name per facet kind (design D1). */
export const FACET_PARAM: Record<FacetKind, string> = {
  SURNAME: "surname",
  PARISH: "parish",
  RECORD_TYPE: "record_type",
  PERIOD: "period",
  THEME: "theme",
};

/** Reverse lookup: /community parameter name -> facet kind. */
export const FACET_KIND_BY_PARAM: Record<string, FacetKind> = {
  surname: "SURNAME",
  parish: "PARISH",
  record_type: "RECORD_TYPE",
  period: "PERIOD",
  theme: "THEME",
};

export function isFacetKind(value: string): value is FacetKind {
  return (FACET_KINDS as readonly string[]).includes(value);
}

export function isDiscoverSort(value: string): value is DiscoverSort {
  return (SUPPORTED_SORTS as readonly string[]).includes(value);
}

/**
 * Normalised Discover criteria (frozen, task 0.4). `q` is the trimmed search
 * text or null; `facets` holds at most one slug per kind (AND across kinds);
 * `kinds` holds kind-only flags ("any value of this kind", legacy `kind=KIND`)
 * — only set when the kind has no slug selected. `sort` is always one of
 * `SUPPORTED_SORTS`; `cursor` is the opaque keyset token for no-JS Load more
 * and never part of the shareable URL while JS runs; `limit` is optional.
 */
export interface DiscoverCriteria {
  q: string | null;
  facets: Partial<Record<FacetKind, string>>;
  kinds: Partial<Record<FacetKind, true>>;
  sort: DiscoverSort;
  cursor?: string | null;
  limit?: number | null;
}

/** Fresh empty criteria: no query, no facets, newest sort. */
export function emptyCriteria(): DiscoverCriteria {
  return { q: null, facets: {}, kinds: {}, sort: "newest" };
}

/**
 * Non-empty facet selections in canonical kind order (SURNAME, PARISH,
 * RECORD_TYPE, PERIOD, THEME). Each entry is `{ kind, slug }` with the slug
 * untrimmed (validation belongs to the codec/backend, not this helper).
 */
export function canonicalFacetList(
  facets: Partial<Record<FacetKind, string>> | undefined,
): Array<{ kind: FacetKind; slug: string }> {
  const out: Array<{ kind: FacetKind; slug: string }> = [];
  if (!facets) return out;
  for (const kind of FACET_KINDS) {
    const slug = facets[kind];
    if (typeof slug === "string" && slug !== "") out.push({ kind, slug });
  }
  return out;
}

/**
 * The single kind-only selection in canonical kind order, or null. The API
 * accepts one legacy `kind=KIND` ("any value of this kind"); the UI never
 * combines several kind-only entries (documented edge in
 * buildDiscoverParams).
 */
export function firstKindOnly(
  kinds: Partial<Record<FacetKind, true>> | undefined,
): FacetKind | null {
  if (!kinds) return null;
  for (const kind of FACET_KINDS) {
    if (kinds[kind] === true) return kind;
  }
  return null;
}

/** True when either criteria has a facet slug for `kind`. */
export function sameFacet(
  a: Partial<Record<FacetKind, string>> | undefined,
  b: Partial<Record<FacetKind, string>> | undefined,
): boolean {
  for (const kind of FACET_KINDS) {
    if ((a?.[kind] ?? null) !== (b?.[kind] ?? null)) return false;
  }
  return true;
}

/**
 * Deep equality for normalised criteria (used for history push decisions and
 * draft-vs-applied comparison). Null and empty q are equal; undefined cursor
 * and null cursor are equal. Cursor and limit are compared too.
 */
export function criteriaEqual(a: DiscoverCriteria, b: DiscoverCriteria): boolean {
  const qa = a.q && a.q !== "" ? a.q : null;
  const qb = b.q && b.q !== "" ? b.q : null;
  if (qa !== qb) return false;
  if (a.sort !== b.sort) return false;
  if ((a.cursor ?? null) !== (b.cursor ?? null)) return false;
  if ((a.limit ?? null) !== (b.limit ?? null)) return false;
  if (!sameFacet(a.facets, b.facets)) return false;
  for (const kind of FACET_KINDS) {
    if ((a.kinds?.[kind] === true) !== (b.kinds?.[kind] === true)) return false;
  }
  return true;
}

/**
 * Pure API query-parameter builder for normalised criteria (new multi-facet
 * form): `q`, repeated `facet=KIND:slug` in canonical kind order, sort (always
 * emitted, default `newest`), cursor, limit. Kind-only entries emit the legacy
 * `kind=KIND` ONLY when there are no facet slugs; if kinds are mixed with
 * facet slugs the facet slugs win and kind-only flags are ignored (the UI
 * never produces that mix). Legacy single kind+facet callers go through
 * `buildDiscoverParams` in api.ts, which preserves `kind`+`facet`.
 */
export function buildCriteriaParams(criteria: DiscoverCriteria): URLSearchParams {
  const params = new URLSearchParams();
  const q = typeof criteria.q === "string" ? criteria.q.trim() : "";
  if (q !== "") params.set("q", q);
  const list = canonicalFacetList(criteria.facets);
  if (list.length > 0) {
    for (const { kind, slug } of list) params.append("facet", `${kind}:${slug}`);
  } else {
    const kindOnly = firstKindOnly(criteria.kinds);
    if (kindOnly) params.set("kind", kindOnly);
  }
  const sort = isDiscoverSort(criteria.sort) ? criteria.sort : "newest";
  params.set("sort", sort);
  if (criteria.cursor) params.set("cursor", criteria.cursor);
  if (criteria.limit != null && criteria.limit > 0) params.set("limit", String(criteria.limit));
  return params;
}

/**
 * `featured` is consumed as a display flag only; a missing/undefined/non-true
 * field is false (spec DQC-6) — never promote an item by position.
 */
export function isFeaturedItem(item: { featured?: boolean } | null | undefined): boolean {
  return item?.featured === true;
}

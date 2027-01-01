// One server-rendered Discover result set — the shared view model behind the
// ONE Discover renderer used by BOTH the guest page and the signed-in
// dashboard page (brief discover-sync 2026-12-28: guest and signed-in must
// render the same hero/search/chips/cards; only the shell differs).
//
// Moved out of community/pages.ts so guest.ts and pages.ts can both import
// it without an import cycle (pages.ts composes the guest main fragment for
// the dashboard shell).

import type { DiscoverItem, FacetKind, PublicFacet } from "../discovery/api";
import { isFacetKind, type DiscoverCriteria } from "../discovery/contract";
import { canonicalCommunityUrl } from "./criteria";

/** Frozen sort keys for Discover (task 1.2). */
export type DiscoverSort = "newest" | "oldest" | "title" | "relevance";

/** One facet option + count from the first-page API `facets` array. */
export interface DiscoverFacetCount {
  kind: string;
  slug: string;
  label: string;
  count: number;
}

/** One server-rendered Discover result set (built by app.ts handleCommunity). */
export interface DiscoverView {
  q: string | null;
  /** Legacy single-filter projection for the shared fragment (first facet/kind). */
  kind: FacetKind | null;
  facet: string | null;
  cursor: string | null;
  items: DiscoverItem[];
  nextCursor: string | null;
  /** Real THEME facets for the Themes menu (may be []). */
  themeFacets: PublicFacet[];
  error: null | { kind: "cursor" | "input" | "unavailable" };
  /* ---- Frozen fields (task 1.2/1.5); route populates all of them.
   * Defaults are published on EMPTY_DISCOVER_VIEW. ---- */
  /** Sort key; defaults to "newest" when absent. */
  sort?: DiscoverSort;
  /** Selected facet slug per kind (canonical multi-facet form); defaults to {}. */
  facets?: Partial<Record<FacetKind, string>>;
  /** Kind-only selection when no facet slug is chosen; defaults to {}. */
  kinds?: Partial<Record<FacetKind, true>>;
  /** Total matching items from the API when supplied; defaults to null. */
  total?: number | null;
  /** Complete visible facet vocabulary + counts for the first page; defaults to []. */
  facetCounts?: DiscoverFacetCount[];
  /**
   * True when `facetCounts` comes from the first-page API `facets` array
   * (disjunctive filtered counts). False when it came from the
   * `/api/public/facets?kind=` vocabulary fallback (no filtered counts —
   * never fabricated). Defaults to false.
   */
  facetCountsFiltered?: boolean;
}

export const EMPTY_DISCOVER_VIEW: DiscoverView = {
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
  facetCountsFiltered: false,
};

/** Shareable criteria derived from a view (facets/kinds, legacy fallback). */
export function viewCriteria(view: DiscoverView): DiscoverCriteria {
  const facets: Partial<Record<FacetKind, string>> = { ...(view.facets ?? {}) };
  const kinds: Partial<Record<FacetKind, true>> = { ...(view.kinds ?? {}) };
  if (
    Object.keys(facets).length === 0 &&
    Object.keys(kinds).length === 0 &&
    view.kind !== null &&
    view.kind !== undefined
  ) {
    if (view.facet) facets[view.kind] = view.facet;
    else kinds[view.kind] = true;
  }
  return {
    q: view.q ?? null,
    facets,
    kinds,
    sort: view.sort ?? "newest",
  };
}

/** Canonical shareable `/community` URL for a view (cursor omitted by default). */
export function viewCommunityHref(
  view: DiscoverView,
  options: { cursor?: string | null } = {},
): string {
  const criteria = viewCriteria(view);
  return canonicalCommunityUrl(criteria, {
    cursor: options.cursor !== undefined ? options.cursor : null,
  });
}

/**
 * /community href from the current filter state (omits empty params).
 *
 * Two modes:
 *  - Legacy callers passing only `{ q, kind, facet, cursor }` keep the exact
 *    pre-split output (Wave 0 lane modules + pinned mockup tests).
 *  - Callers passing canonical fields (`facets`, `kinds` or `sort`) get the
 *    canonical parameter order from the shared codec (q, surname, parish,
 *    record_type, period, theme, kind, sort, cursor).
 */
export function communityHref(parts: {
  q?: string | null;
  kind?: string | null;
  facet?: string | null;
  cursor?: string | null;
  facets?: Partial<Record<FacetKind, string>>;
  kinds?: Partial<Record<FacetKind, true>>;
  sort?: DiscoverSort | null;
}): string {
  if (parts.facets !== undefined || parts.kinds !== undefined || parts.sort !== undefined) {
    const facets: Partial<Record<FacetKind, string>> = { ...(parts.facets ?? {}) };
    const kinds: Partial<Record<FacetKind, true>> = { ...(parts.kinds ?? {}) };
    if (
      Object.keys(facets).length === 0 &&
      Object.keys(kinds).length === 0 &&
      typeof parts.kind === "string" &&
      parts.kind !== "" &&
      isFacetKind(parts.kind)
    ) {
      if (parts.facet) facets[parts.kind] = parts.facet;
      else kinds[parts.kind] = true;
    }
    return canonicalCommunityUrl(
      {
        q: parts.q ?? null,
        facets,
        kinds,
        sort: parts.sort ?? "newest",
      },
      { cursor: parts.cursor ?? null },
    );
  }
  const params = new URLSearchParams();
  const q = parts.q ?? null;
  if (q) params.set("q", q);
  const kind = parts.kind ?? null;
  const facet = parts.facet ?? null;
  if (kind) params.set("kind", kind);
  if (facet && kind) params.set("facet", facet);
  if (parts.cursor) params.set("cursor", parts.cursor);
  const qs = params.toString();
  return qs ? `/community?${qs}` : "/community";
}

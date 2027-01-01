// One server-rendered Discover result set — the shared view model behind the
// ONE Discover renderer used by BOTH the guest page and the signed-in
// dashboard page (brief discover-sync 2026-12-28: guest and signed-in must
// render the same hero/search/chips/cards; only the shell differs).
//
// Moved out of community/pages.ts so guest.ts and pages.ts can both import
// it without an import cycle (pages.ts composes the guest main fragment for
// the dashboard shell).

import type { DiscoverItem, FacetKind, PublicFacet } from "../discovery/api";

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
  kind: FacetKind | null;
  facet: string | null;
  cursor: string | null;
  items: DiscoverItem[];
  nextCursor: string | null;
  /** Real THEME facets for the Themes menu (may be []). */
  themeFacets: PublicFacet[];
  error: null | { kind: "cursor" | "input" | "unavailable" };
  /* ---- Frozen fields (task 1.2); optional while callers migrate in task 1.6.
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
};

/** /community href from the current filter state (omits empty params). */
export function communityHref(parts: {
  q?: string | null;
  kind?: string | null;
  facet?: string | null;
  cursor?: string | null;
}): string {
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

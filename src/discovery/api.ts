// Server-side client for the editorial-studio discovery APIs:
//   PUBLIC  (V50-02, design §3.1/§3.3): `GET /api/public/discover` and
//           `GET /api/public/facets?kind=` — no cookie, no identity: the
//           public read store only contains the public projection
//           (public_read schema, least-privilege role). Guest reads use these.
//   MEMBER  (brief discover-sync 2026-12-28): `GET /api/discover` — the
//           signed-in feed (public + posts shared with the session) plus the
//           member article/media reads. These FORWARD the reader's session
//           cookie through the binding (like src/wall/backend.ts), because
//           the studio resolves the Better Auth session from it. They are
//           only called when the route already probed a valid session.

import { publicBackendConfigured } from "../blog/api";
import type { Env } from "../env";
import { callBackend } from "../wall/backend";
import type { BlogArticleDetail } from "../blog/api";
import {
  canonicalFacetList,
  firstKindOnly,
  isDiscoverSort,
  type DiscoverSort,
  type FacetKind,
} from "./contract";

// Frozen shared contract (task 0.4, docs/discover-query-contract.md):
// re-exported here so existing imports from `discovery/api` keep working.
export {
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
  isFeaturedItem,
} from "./contract";
export type { DiscoverCriteria, DiscoverSort, FacetKind } from "./contract";

/** One facet reference on a discover card (kind/slug/label only, no counts). */
export interface DiscoverFacet {
  kind: string;
  slug: string;
  label: string;
}

/** One `/api/public/discover` item (mirrors the backend contract exactly). */
export interface DiscoverItem {
  articleId: string;
  slug: string;
  title: string;
  excerpt: string | null;
  coverMediaId: string | null;
  /**
   * Public image ids for a card slideshow (gallery projection 0011, cover
   * first, at most 4). Optional: an older backend may omit it, in which case
   * the card falls back to coverMediaId.
   */
  mediaIds?: string[];
  /**
   * Whole minutes to read the article's body (0011, derived server-side from
   * the article's own text). Optional: when absent the card shows no reading
   * time — it is never estimated on the client.
   */
  readingMinutes?: number;
  author: { displayName: string; initials: string };
  facets: DiscoverFacet[];
  publishedAt: string;
  updatedAt: string;
  /**
   * Present ONLY on signed-in feed items that reached the session through a
   * member share (/api/discover): the sharer's name for the card's
   * "Shared with you · <name>" label. Public items never carry it — guest
   * cards and public cards show no such label (brief discover-sync
   * 2026-12-28).
   */
  sharedBy?: { displayName: string; initials: string };
  /**
   * Operator-marked featured article (spec DQC-6). Optional for backward
   * compatibility: consumers treat a missing/non-true value as false
   * (`isFeaturedItem`) and never promote a card by position. Shared items
   * are always false.
   */
  featured?: boolean;
  /**
   * NOTE: at runtime a member shared post may carry `publishedAt: null`
   * (spec DQC-3, "null published dates sort last"); the frozen type keeps
   * the existing `string` for backward compatibility, so consumers that
   * format the date must tolerate null.
   */
  // (documented here; field declared above stays `publishedAt: string`)
}

/** One first-page facet count (`/api/public/discover` `facets[]`, spec DQC-5). */
export interface DiscoverFacetCount {
  kind: string;
  slug: string;
  label: string;
  count: number;
}

/** `/api/public/discover` 200 body (top-level, not wrapped in `data`). */
export interface DiscoverResult {
  items: DiscoverItem[];
  nextCursor: string | null;
  /**
   * Exact matches for the full q + facet set before limit/cursor, evaluated
   * per request over the requester's visible set (spec DQC-4). Optional for
   * older backends; callers render no count when absent.
   */
  total?: number | null;
  /**
   * Complete visible facet vocabulary with disjunctive counts, first page
   * only (spec DQC-5); cursor pages may omit it. When absent, the platform
   * falls back to `/api/public/facets?kind=` for options and shows no
   * filtered counts.
   */
  facets?: DiscoverFacetCount[];
}

/** One row of `/api/public/facets` (`count` is never rendered on cards). */
export interface PublicFacet {
  kind: string;
  slug: string;
  label: string;
  count?: number;
}

/** True when the public read binding + internal secret are configured. */
export function publicDiscoverConfigured(env: Env | undefined): boolean {
  return publicBackendConfigured(env);
}

async function publicCall(env: Env, path: string): Promise<Response> {
  if (!publicBackendConfigured(env) || !env.EDITORIAL_STUDIO || !env.INTERNAL_BINDING_SECRET) {
    throw new Error("BACKEND_NOT_CONFIGURED");
  }
  const headers = new Headers();
  headers.set("x-internal-secret", env.INTERNAL_BINDING_SECRET);
  headers.set("accept", "application/json");
  return env.EDITORIAL_STUDIO.fetch(
    new Request(`https://editorial-studio.internal${path}`, { method: "GET", headers }),
  );
}

export interface DiscoverQuery {
  q?: string | null;
  /** Legacy single-facet pair (`kind=KIND&facet=slug`), kept compatible. */
  kind?: string | null;
  facet?: string | null;
  /** New multi-facet form: at most one slug per kind (AND). */
  facets?: Partial<Record<FacetKind, string>>;
  /** New kind-only form: "any value of this kind" (legacy `kind=KIND`). */
  kinds?: Partial<Record<FacetKind, true>>;
  /** Sort order; omitted = `newest`. */
  sort?: DiscoverSort;
  cursor?: string | null;
  limit?: number | null;
}

/**
 * Pure builder for the discovery API query string, shared by
 * `fetchDiscover` and `fetchMemberDiscover` (spec DQC-1/DQC-2/DQC-8).
 *
 *  - `q`, `cursor`, `limit` are emitted as before (q trimmed, empty omitted).
 *  - New multi-facet form: when any `facets` slug is present, emit repeated
 *    `facet=KIND:slug` in canonical kind order and `sort=<sort>` (always,
 *    including the default `newest`).
 *  - Any `kinds` (kind-only) entries are IGNORED when facet slugs are present:
 *    the API rejects mixing kind-only/legacy forms with facet lists, and the
 *    UI never produces that mix. When there are no facet slugs, at most one
 *    kind-only entry emits the legacy `kind=KIND` (canonical first if a
 *    caller accidentally passes more than one).
 *  - Legacy single pair: a caller passing `kind` + `facet` (no `facets`)
 *    emits the legacy `kind=KIND&facet=slug` exactly as before, plus
 *    `sort=newest` (or the given sort) — old studio compatibility is kept.
 *  - A legacy `kind` alone (no `facet`, no `facets`/`kinds`) emits `kind=KIND`.
 */
export function buildDiscoverParams(query: DiscoverQuery): URLSearchParams {
  const params = new URLSearchParams();
  const q = typeof query.q === "string" ? query.q.trim() : "";
  if (q !== "") params.set("q", q);

  const facetList = canonicalFacetList(query.facets);
  const legacyKind = typeof query.kind === "string" && query.kind !== "" ? query.kind : null;
  const legacyFacet = typeof query.facet === "string" && query.facet !== "" ? query.facet : null;

  if (facetList.length > 0) {
    for (const { kind, slug } of facetList) params.append("facet", `${kind}:${slug}`);
  } else if (legacyKind !== null && legacyFacet !== null) {
    params.set("kind", legacyKind);
    params.set("facet", legacyFacet);
  } else if (legacyKind !== null) {
    params.set("kind", legacyKind);
  } else {
    const kindOnly = firstKindOnly(query.kinds);
    if (kindOnly) params.set("kind", kindOnly);
  }

  const sort: DiscoverSort =
    typeof query.sort === "string" && isDiscoverSort(query.sort) ? query.sort : "newest";
  params.set("sort", sort);
  if (query.cursor) params.set("cursor", query.cursor);
  if (query.limit != null && query.limit > 0) params.set("limit", String(query.limit));
  return params;
}

/**
 * Call `/api/public/discover`. Returns `{ status, data }` on 200,
 * `{ status, errorCode }` otherwise (errorCode read from the backend's
 * `{error:{code}}` body when present) and `{ status: 503, errorCode:
 * "unavailable" }` on any throw (binding unconfigured or fetch failure).
 * Never throws at the call site.
 */
export async function fetchDiscover(
  env: Env,
  query: DiscoverQuery,
): Promise<{ status: number; data?: DiscoverResult; errorCode?: string }> {
  const params = buildDiscoverParams(query);
  try {
    const response = await publicCall(env, `/api/public/discover?${params.toString()}`);
    if (response.status === 200) {
      const data = (await response.json()) as DiscoverResult;
      return { status: 200, data };
    }
    let errorCode: string | undefined;
    try {
      const body = (await response.json()) as { error?: { code?: string } };
      errorCode = typeof body.error?.code === "string" ? body.error.code : undefined;
    } catch {
      errorCode = undefined;
    }
    return { status: response.status, errorCode };
  } catch {
    return { status: 503, errorCode: "unavailable" };
  }
}

/**
 * Call `/api/public/facets?kind=` (Themes menu vocabulary). Returns the facet
 * list, or null on any failure — callers fall back to `[]` (an empty menu is
 * honest; a fabricated one is not).
 */
export async function fetchPublicFacets(env: Env, kind: string): Promise<PublicFacet[] | null> {
  try {
    const response = await publicCall(env, `/api/public/facets?kind=${encodeURIComponent(kind)}`);
    if (response.status !== 200) return null;
    const body = (await response.json()) as { data?: { facets?: PublicFacet[] } };
    const facets = body.data?.facets;
    return Array.isArray(facets) ? facets : null;
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------
 * Signed-in (session-scoped) discovery client — brief discover-sync
 * ---------------------------------------------------------------------- */

/**
 * Call `GET /api/discover` with the reader's session cookie: the SAME public
 * feed the guest endpoint returns, plus (first page) the non-public posts
 * shared with this session, each carrying `sharedBy` for the "Shared with
 * you" label. Same return contract as fetchDiscover ({status, data} on 200,
 * {status, errorCode} otherwise, 503 on throw); a 401/403 means the session
 * the route already probed has gone stale mid-request — callers fall back to
 * the public feed rather than failing the page.
 */
export async function fetchMemberDiscover(
  env: Env,
  request: Request,
  query: DiscoverQuery,
): Promise<{ status: number; data?: DiscoverResult; errorCode?: string }> {
  // Same param builder as fetchDiscover: member and public requests must
  // emit identical q/facet/sort/cursor/limit for the same criteria so their
  // cursors/filter hashes are comparable across endpoints.
  const params = buildDiscoverParams(query);
  try {
    const response = await callBackend(env, {
      path: `/api/discover?${params.toString()}`,
      request,
      method: "GET",
    });
    if (response.status === 200) {
      const data = (await response.json()) as DiscoverResult;
      return { status: 200, data };
    }
    let errorCode: string | undefined;
    try {
      const body = (await response.json()) as { error?: { code?: string } };
      errorCode = typeof body.error?.code === "string" ? body.error.code : undefined;
    } catch {
      errorCode = undefined;
    }
    return { status: response.status, errorCode };
  } catch {
    return { status: 503, errorCode: "unavailable" };
  }
}

/**
 * Session-scoped article read (`GET /api/discover/articles/:slug`): public
 * posts read identically to the guest endpoint; posts shared with (or written
 * by) the session resolve too; everything else is 404. Returns null on any
 * failure — callers treat null like "not found or unavailable" exactly as
 * they do for the public client.
 */
export async function fetchMemberArticle(
  env: Env,
  request: Request,
  slug: string,
): Promise<{ status: number; data?: BlogArticleDetail } | null> {
  try {
    const response = await callBackend(env, {
      path: `/api/discover/articles/${encodeURIComponent(slug)}`,
      request,
      method: "GET",
    });
    if (response.status === 200) {
      const body = (await response.json()) as { data?: BlogArticleDetail };
      if (!body.data) return null;
      return { status: 200, data: body.data };
    }
    if (response.status === 404) return { status: 404 };
    // Stale session / backend trouble: let the caller fall back to the
    // public read, which is the honest behaviour for a public post and a
    // truthful 404 for a private one the session no longer may see.
    return null;
  } catch {
    return null;
  }
}

/**
 * Session-scoped media read (`GET /api/discover/media/:id`): images that are
 * currently public OR attached to a post shared with this session. Returns
 * the backend Response (200 bytes / 404) or null on failure, mirroring
 * fetchPublicMedia's "caller maps null to 503" contract.
 */
export async function fetchMemberMedia(
  env: Env,
  request: Request,
  mediaId: string,
): Promise<Response | null> {
  try {
    return await callBackend(env, {
      path: `/api/discover/media/${encodeURIComponent(mediaId)}`,
      request,
      method: "GET",
    });
  } catch {
    return null;
  }
}

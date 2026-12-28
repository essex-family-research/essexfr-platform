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

/** The five facet kinds (backend CHECK constraint, design §2.1). */
export type FacetKind = "SURNAME" | "PARISH" | "RECORD_TYPE" | "PERIOD" | "THEME";

export const FACET_KINDS: readonly FacetKind[] = [
  "SURNAME",
  "PARISH",
  "RECORD_TYPE",
  "PERIOD",
  "THEME",
];

export function isFacetKind(value: string): value is FacetKind {
  return (FACET_KINDS as readonly string[]).includes(value);
}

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
}

/** `/api/public/discover` 200 body (top-level, not wrapped in `data`). */
export interface DiscoverResult {
  items: DiscoverItem[];
  nextCursor: string | null;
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
  kind?: string | null;
  facet?: string | null;
  cursor?: string | null;
  limit?: number | null;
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
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.kind) params.set("kind", query.kind);
  if (query.facet) params.set("facet", query.facet);
  params.set("sort", "newest");
  if (query.cursor) params.set("cursor", query.cursor);
  if (query.limit != null && query.limit > 0) params.set("limit", String(query.limit));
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
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.kind) params.set("kind", query.kind);
  if (query.facet) params.set("facet", query.facet);
  params.set("sort", "newest");
  if (query.cursor) params.set("cursor", query.cursor);
  if (query.limit != null && query.limit > 0) params.set("limit", String(query.limit));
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

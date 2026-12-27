// Server-side client for the editorial-studio PUBLIC discovery API
// (V50-02, design §3.1/§3.3): `GET /api/public/discover` and
// `GET /api/public/facets?kind=`.
//
// Like src/blog/api.ts, every call goes through the EDITORIAL_STUDIO Service
// Binding with the internal secret, and deliberately does NOT forward any
// reader cookie, authorization header or origin: the public read store only
// contains the public projection (public_read schema, least-privilege role).

import { publicBackendConfigured } from "../blog/api";
import type { Env } from "../env";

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

// Server-side client for the editorial-studio PUBLIC read API.
//
// Public blog calls go through the EDITORIAL_STUDIO Service Binding with the
// internal secret, and deliberately do NOT forward any reader cookie,
// authorization header or origin: the public read store only contains the
// public projection (public_read schema, least-privilege role).

import type { Env } from "../env";

export function publicBackendConfigured(env: Env | undefined): boolean {
  return Boolean(
    env?.EDITORIAL_STUDIO &&
      typeof env.EDITORIAL_STUDIO.fetch === "function" &&
      env.INTERNAL_BINDING_SECRET &&
      env.INTERNAL_BINDING_SECRET.length >= 16,
  );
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

export interface BlogTaxonomy {
  id: string;
  slug: string;
  name: string;
}

export interface BlogCategory extends BlogTaxonomy {
  articleCount?: number;
}

export interface BlogArticleSummary {
  articleId: string;
  slug: string;
  title: string;
  excerpt: string | null;
  authorDisplayName: string;
  publishedAt: string;
  updatedAt: string;
  version: number;
  /** Approved cover media id (returned by the studio list API). */
  coverMediaId?: string | null;
  categories: BlogTaxonomy[];
  tags: BlogTaxonomy[];
}

export interface BlogPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface BlogListResult {
  articles: BlogArticleSummary[];
  pagination: BlogPagination;
  filters: { category: string | null; tag: string | null; q: string | null };
}

export interface BlogCitation {
  citationId: string;
  sourceTitle: string;
  sourceUrl: string | null;
  locator: string | null;
  ordinal: number;
}

export interface BlogArticleDetail {
  article: {
    articleId: string;
    slug: string;
    title: string;
    excerpt: string | null;
    /** Revision SEO description (V50-04) — present on studio reads. */
    seoDescription?: string;
    bodyMarkdown: string;
    authorDisplayName: string;
    revisionId: string;
    /**
     * The APPROVED cover (V50-04 fix round 2, D4) plus the alt/dimensions
     * decoded when the file was uploaded — the og:image of a member article.
     * Optional: older backend reads and the shared (non-public) member
     * endpoint may omit it, and a legacy cover has no `editor_media_metadata`
     * row, in which case width/height stay absent rather than guessed.
     */
    coverMediaId?: string | null;
    coverAlt?: string | null;
    coverWidth?: number | null;
    coverHeight?: number | null;
    /**
     * null on a non-public post read through the member endpoint
     * (/api/discover/articles/:slug, brief discover-sync): it was never
     * published, so there is no public date to show — the article meta then
     * renders Updated only. Public posts always carry a date.
     */
    publishedAt: string | null;
    updatedAt: string;
    version: number;
    /** Present on member reads: the post's visibility for this session. */
    visibility?: "PUBLIC" | "PRIVATE";
  };
  citations: BlogCitation[];
  categories: BlogTaxonomy[];
  tags: BlogTaxonomy[];
}

export interface ListQuery {
  page?: number;
  limit?: number;
  category?: string | null;
  tag?: string | null;
  q?: string | null;
}

export async function fetchBlogList(env: Env, query: ListQuery): Promise<BlogListResult | null> {
  const params = new URLSearchParams();
  if (query.page && query.page > 1) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));
  if (query.category) params.set("category", query.category);
  if (query.tag) params.set("tag", query.tag);
  if (query.q) params.set("q", query.q);
  const qs = params.toString();
  try {
    const response = await publicCall(env, `/api/public/articles${qs ? `?${qs}` : ""}`);
    if (response.status !== 200) return null;
    const body = (await response.json()) as { data: BlogListResult };
    return body.data;
  } catch {
    return null;
  }
}

export async function fetchBlogArticle(
  env: Env,
  slug: string,
): Promise<{ status: number; data?: BlogArticleDetail }> {
  try {
    const response = await publicCall(env, `/api/public/articles/${encodeURIComponent(slug)}`);
    if (response.status === 200) {
      const body = (await response.json()) as { data: BlogArticleDetail };
      return { status: 200, data: body.data };
    }
    return { status: response.status };
  } catch {
    return { status: 503 };
  }
}

export async function fetchCategories(env: Env): Promise<BlogCategory[] | null> {
  try {
    const response = await publicCall(env, "/api/public/categories");
    if (response.status !== 200) return null;
    const body = (await response.json()) as { data: { categories: BlogCategory[] } };
    return body.data.categories;
  } catch {
    return null;
  }
}

export async function fetchTags(env: Env): Promise<BlogCategory[] | null> {
  try {
    const response = await publicCall(env, "/api/public/tags");
    if (response.status !== 200) return null;
    const body = (await response.json()) as { data: { tags: BlogCategory[] } };
    return body.data.tags;
  } catch {
    return null;
  }
}

/**
 * Fetch every public article summary across pages (for the sitemap).
 * Refuses to return a truncated sitemap: if there are more pages beyond the
 * safety cap the caller gets null (503) instead of silently missing articles.
 */
export async function fetchAllPublicSummaries(env: Env): Promise<BlogArticleSummary[] | null> {
  const MAX_PAGES = 200; // 4,800 articles at 24/page
  const first = await fetchBlogList(env, { page: 1, limit: 24 });
  if (!first) return null;
  const all: BlogArticleSummary[] = [...first.articles];
  if (!first.pagination.hasNext) return all;
  if (first.pagination.totalPages > MAX_PAGES) return null;
  // Fetch the remaining pages concurrently (the page numbers are known from
  // page 1) instead of one serial API round-trip per page.
  const remaining: number[] = [];
  for (let page = 2; page <= first.pagination.totalPages; page += 1) remaining.push(page);
  if (remaining.length > MAX_PAGES - 1) return null;
  const pages = await Promise.all(
    remaining.map((page) => fetchBlogList(env, { page, limit: 24 })),
  );
  for (const data of pages) {
    if (!data) return null;
    all.push(...data.articles);
  }
  return all;
}

/** Public media gateway (images only; backend checks the current public revision). */
export async function fetchPublicMedia(env: Env, mediaId: string): Promise<Response> {
  if (!publicBackendConfigured(env) || !env.EDITORIAL_STUDIO || !env.INTERNAL_BINDING_SECRET) {
    throw new Error("BACKEND_NOT_CONFIGURED");
  }
  const headers = new Headers();
  headers.set("x-internal-secret", env.INTERNAL_BINDING_SECRET);
  return env.EDITORIAL_STUDIO.fetch(
    new Request(`https://editorial-studio.internal/api/public/media/${encodeURIComponent(mediaId)}`, {
      method: "GET",
      headers,
    }),
  );
}

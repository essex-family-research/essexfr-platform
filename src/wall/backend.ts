// Server-side client for the editorial-studio Worker via the EDITORIAL_STUDIO
// Service Binding. The browser never talks to the backend directly: this Worker
// adds the shared binding secret itself (it never forwards a client-supplied
// value) and forwards only the headers the backend needs.

import type { Env } from "../env";

export function backendConfigured(env: Env | undefined): boolean {
  return Boolean(
    env?.EDITORIAL_STUDIO &&
      typeof env.EDITORIAL_STUDIO.fetch === "function" &&
      env.INTERNAL_BINDING_SECRET &&
      env.INTERNAL_BINDING_SECRET.length >= 16,
  );
}

export interface BackendCallOptions {
  method?: "GET" | "POST";
  path: string;
  request?: Request;
  cookie?: string | null;
  json?: unknown;
  /** Origin the browser sent; Better Auth checks it against the trusted origin. */
  origin?: string | null;
  /** Service-token bearer forwarded only for the public submission endpoint. */
  authorization?: string | null;
}

const FORWARDED_REQUEST_HEADERS = [
  "cf-connecting-ip",
  "user-agent",
  "accept-language",
] as const;

export async function callBackend(
  env: Env,
  options: BackendCallOptions,
): Promise<Response> {
  if (!backendConfigured(env) || !env.EDITORIAL_STUDIO || !env.INTERNAL_BINDING_SECRET) {
    throw new Error("BACKEND_NOT_CONFIGURED");
  }
  const method = options.method ?? "GET";
  const headers = new Headers();
  headers.set("x-internal-secret", env.INTERNAL_BINDING_SECRET);
  headers.set("accept", "application/json");
  if (options.request) {
    for (const name of FORWARDED_REQUEST_HEADERS) {
      const value = options.request.headers.get(name);
      if (value) headers.set(name, value);
    }
  }
  const cookie = options.cookie ?? options.request?.headers.get("cookie") ?? null;
  if (cookie && !options.authorization) headers.set("cookie", cookie);
  const origin = options.origin ?? options.request?.headers.get("origin") ?? null;
  if (origin && !options.authorization) headers.set("origin", origin);
  if (options.authorization) headers.set("authorization", options.authorization);
  let body: string | undefined;
  if (options.json !== undefined) {
    headers.set("content-type", "application/json");
    body = JSON.stringify(options.json);
  }
  return env.EDITORIAL_STUDIO.fetch(
    new Request(`https://editorial-studio.internal${options.path}`, {
      method,
      headers,
      body,
      redirect: "manual",
    }),
  );
}

export interface WallOwnerSummary {
  authorId: string;
  displayName: string;
  role: "OWNER";
  biography: string | null;
  hasAvatar: boolean;
}

export type SessionCheck =
  | { kind: "ok"; owner: WallOwnerSummary }
  | { kind: "anonymous" }
  | { kind: "forbidden" }
  | { kind: "unavailable" };

export async function checkSession(env: Env, request: Request): Promise<SessionCheck> {
  if (!backendConfigured(env)) return { kind: "unavailable" };
  try {
    const response = await callBackend(env, { path: "/api/wall/me", request });
    if (response.status === 401) return { kind: "anonymous" };
    if (response.status === 403) return { kind: "forbidden" };
    if (response.status !== 200) return { kind: "unavailable" };
    const data = (await response.json()) as { owner?: WallOwnerSummary };
    if (!data.owner?.authorId || data.owner.role !== "OWNER") return { kind: "unavailable" };
    return { kind: "ok", owner: data.owner };
  } catch {
    return { kind: "unavailable" };
  }
}

export type WallTab = "all" | "published" | "private" | "drafts" | "pending";

export const WALL_TABS: ReadonlyArray<{ key: WallTab; label: string }> = [
  { key: "all", label: "All Research" },
  { key: "published", label: "Published" },
  { key: "private", label: "Private" },
  { key: "drafts", label: "Drafts" },
  { key: "pending", label: "Pending Review" },
];

export function parseTab(value: string | null): WallTab {
  return value === "published" || value === "private" || value === "drafts" || value === "pending"
    ? value
    : "all";
}

export interface WallArticle {
  articleId: string;
  slug: string;
  title: string;
  status: "DRAFT" | "PENDING_REVIEW" | "PUBLISHED" | "ARCHIVED";
  visibility: "PRIVATE" | "PUBLIC";
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  revisionNo: number | null;
  approved: boolean;
  integrityError: boolean;
}

export interface WallArticlesData {
  tab: WallTab;
  items: WallArticle[];
  counts: Record<WallTab, number> & { integrityErrors: number };
}

export async function fetchArticles(
  env: Env,
  request: Request,
  tab: WallTab,
): Promise<WallArticlesData | null> {
  try {
    const response = await callBackend(env, { path: `/api/wall/articles?tab=${tab}`, request });
    if (response.status !== 200) return null;
    return (await response.json()) as WallArticlesData;
  } catch {
    return null;
  }
}

export interface SignInInput {
  email: string;
  password: string;
}

export async function signIn(
  env: Env,
  request: Request,
  input: SignInInput,
): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/auth/sign-in/email",
    request,
    origin: new URL(request.url).origin,
    json: { email: input.email, password: input.password },
  });
}

export async function signOut(env: Env, request: Request): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/auth/sign-out",
    request,
    origin: new URL(request.url).origin,
    json: {},
  });
}

export async function submitOwnerSetup(
  env: Env,
  request: Request,
  input: { token: string; email: string; password: string },
): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/wall/setup",
    request,
    json: input,
  });
}


// ---------------------------------------------------------------------------
// Publishing API calls (owner actions through the binding; browser never
// calls the backend directly). Each returns the raw backend Response so the
// caller can map status/error codes.
// ---------------------------------------------------------------------------

export interface ArticleDetail {
  article: {
    articleId: string;
    slug: string;
    status: "DRAFT" | "PENDING_REVIEW" | "PUBLISHED" | "ARCHIVED";
    visibility: "PRIVATE" | "PUBLIC";
    approvedRevisionId: string | null;
    publicVersion: number;
    createdAt: string;
    updatedAt: string;
  };
  revisions: Array<{
    revision_id: string;
    revision_no: number;
    title: string;
    excerpt: string | null;
    body_markdown: string;
    content_hash: string;
    private_notes: string | null;
    created_at: string;
  }>;
  citations: Array<{
    citation_id: string;
    revision_id: string;
    source_title: string;
    source_url: string | null;
    locator: string | null;
    public_approved: boolean;
  }>;
  reviews: Array<{ review_id: string; revision_id: string; decision: string; notes: string | null; created_at: string }>;
  provenance: Array<{ revision_id: string; language: string; source_metadata: unknown; ai_attribution: unknown; footnotes: string[] }>;
  media: Array<{ media_id: string; revision_id: string; role: string; ordinal: number; content_type: string; byte_size: number; status: string; original_filename: string | null }>;
  taxonomy: { categories: Array<{ category_id: string; slug: string; name: string }>; tags: Array<{ tag_id: string; slug: string; name: string }> };
  publication: { article_id: string; revision_id: string; slug: string; published_at: string; updated_at: string } | null;
}

export async function researchCall(
  env: Env,
  request: Request,
  method: "GET" | "POST",
  path: string,
  json?: unknown,
): Promise<Response> {
  return callBackend(env, {
    method,
    path,
    request,
    origin: method === "POST" ? new URL(request.url).origin : null,
    json,
  });
}

export async function fetchArticle(
  env: Env,
  request: Request,
  articleId: string,
): Promise<{ status: number; article?: ArticleDetail; errorCode?: string }> {
  try {
    const response = await researchCall(env, request, "GET", `/api/research/articles/${encodeURIComponent(articleId)}`);
    if (response.status === 200) {
      const body = (await response.json()) as { data: ArticleDetail };
      return { status: 200, article: body.data };
    }
    return { status: response.status, errorCode: await errorCodeOf(response) };
  } catch {
    return { status: 503, errorCode: "unavailable" };
  }
}

export async function errorCodeOf(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: { code?: string } | string };
    if (typeof body.error === "string") return body.error;
    return body.error?.code ?? "error";
  } catch {
    return "error";
  }
}

export async function proxySubmission(
  env: Env,
  request: Request,
  body: unknown,
  authorization: string,
): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/research/submissions",
    request,
    authorization,
    json: body,
  });
}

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
  if (cookie) headers.set("cookie", cookie);
  const origin = options.origin ?? options.request?.headers.get("origin") ?? null;
  if (origin) headers.set("origin", origin);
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

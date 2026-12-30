// Server-side client for the editorial-studio Worker via the EDITORIAL_STUDIO
// Service Binding. The browser never talks to the backend directly: this Worker
// adds the shared binding secret itself (it never forwards a client-supplied
// value) and forwards only the headers the backend needs.

import type { Env } from "../env";
import { isAvatarTheme, type AvatarTheme } from "../dashboard/types";

export function backendConfigured(env: Env | undefined): boolean {
  return Boolean(
    env?.EDITORIAL_STUDIO &&
      typeof env.EDITORIAL_STUDIO.fetch === "function" &&
      env.INTERNAL_BINDING_SECRET &&
      env.INTERNAL_BINDING_SECRET.length >= 16,
  );
}

export interface BackendCallOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  path: string;
  request?: Request;
  cookie?: string | null;
  json?: unknown;
  /** Raw (non-JSON) body — avatar upload bytes with an explicit content type. */
  rawBody?: Uint8Array;
  contentType?: string;
  /** Origin the browser sent; Better Auth checks it against the trusted origin. */
  origin?: string | null;
  /** Service-token bearer forwarded only for the public submission endpoint. */
  authorization?: string | null;
  /**
   * Extra request headers copied from `request` (editor proxy: If-Match and
   * the x-media-* attribution headers). Lower-case names.
   */
  forwardHeaders?: readonly string[];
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
    for (const name of options.forwardHeaders ?? []) {
      const value = options.request.headers.get(name);
      if (value) headers.set(name, value);
    }
  }
  const cookie = options.cookie ?? options.request?.headers.get("cookie") ?? null;
  if (cookie && !options.authorization) headers.set("cookie", cookie);
  const origin = options.origin ?? options.request?.headers.get("origin") ?? null;
  if (origin && !options.authorization) headers.set("origin", origin);
  if (options.authorization) headers.set("authorization", options.authorization);
  let body: string | Uint8Array | undefined;
  if (options.json !== undefined) {
    headers.set("content-type", "application/json");
    body = JSON.stringify(options.json);
  } else if (options.rawBody !== undefined) {
    headers.set("content-type", options.contentType ?? "application/octet-stream");
    body = options.rawBody;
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
  /** Dashboard shell fields (studio 0021): handle + initials theme. */
  username: string | null;
  avatarTheme: AvatarTheme;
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
    const data = (await response.json()) as {
      owner?: Partial<WallOwnerSummary> & { avatarTheme?: unknown; username?: unknown };
    };
    if (!data.owner?.authorId || data.owner.role !== "OWNER") return { kind: "unavailable" };
    return {
      kind: "ok",
      owner: {
        authorId: data.owner.authorId,
        displayName: data.owner.displayName ?? "",
        role: "OWNER",
        biography: typeof data.owner.biography === "string" ? data.owner.biography : null,
        hasAvatar: data.owner.hasAvatar === true,
        username: typeof data.owner.username === "string" ? data.owner.username : null,
        avatarTheme: isAvatarTheme(data.owner.avatarTheme) ? data.owner.avatarTheme : "wine",
      },
    };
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
  /** V50-02 cursor list only (optional so V50-01 fixtures keep compiling). */
  excerpt?: string | null;
  coverMediaId?: string | null;
  pendingRevisionNo?: number | null;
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

// ---------------------------------------------------------------------------
// V50-02 owner library: /api/wall/summary and the cursor page of
// /api/wall/articles (design §3.5). Both stay owner-scoped on the backend;
// this Worker only forwards the session cookie through the binding.
// ---------------------------------------------------------------------------

/** Real owner-scoped counts from `GET /api/wall/summary` (never fabricated). */
export interface WallSummary {
  all: number;
  published: number;
  private: number;
  drafts: number;
  pending: number;
  integrityErrors: number;
}

/** One cursor page of `GET /api/wall/articles` (V50-02 contract). */
export interface WallPageData {
  tab: WallTab;
  items: WallArticle[];
  counts: WallSummary;
  nextCursor: string | null;
  sort?: "updated" | "title";
}

function toCount(value: unknown): number {
  const count = typeof value === "number" ? value : Number(value);
  return Number.isFinite(count) ? count : 0;
}

export async function fetchWallSummary(env: Env, request: Request): Promise<WallSummary | null> {
  try {
    const response = await callBackend(env, { path: "/api/wall/summary", request });
    if (response.status !== 200) return null;
    const body = (await response.json()) as Partial<Record<keyof WallSummary, unknown>>;
    return {
      all: toCount(body.all),
      published: toCount(body.published),
      private: toCount(body.private),
      drafts: toCount(body.drafts),
      pending: toCount(body.pending),
      integrityErrors: toCount(body.integrityErrors),
    };
  } catch {
    return null;
  }
}

export async function fetchWallPage(
  env: Env,
  request: Request,
  tab: WallTab,
  options: { limit: number; cursor?: string | null; sort?: "updated" | "title" },
): Promise<WallPageData | null> {
  try {
    let path = `/api/wall/articles?tab=${tab}&limit=${options.limit}&sort=${options.sort ?? "updated"}`;
    const cursor = options.cursor ?? null;
    if (cursor) path += `&cursor=${encodeURIComponent(cursor)}`;
    const response = await callBackend(env, { path, request });
    if (response.status !== 200) return null;
    const body = (await response.json()) as WallPageData;
    return { ...body, nextCursor: body.nextCursor ?? null };
  } catch {
    return null;
  }
}

export interface SignInInput {
  email: string;
  password: string;
  /**
   * Value of the "Remember me" checkbox. Better Auth honours it: true keeps a
   * persistent 12 h session cookie; false issues a browser-session cookie
   * with a 1-day server expiry. Omitted → false (conservative default).
   */
  rememberMe?: boolean;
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
    json: { email: input.email, password: input.password, rememberMe: input.rememberMe !== false },
  });
}

/**
 * Email-verified sign-up (add-email-verification-signup EMAILVER-R3/R4/R5):
 *   1. startSignup  — Step 1 → studio POST /api/wall/signup/start. Only
 *      {name, username, email, password} leave the platform; the studio stores
 *      the pending registration and sends the 6-digit code via Resend.
 *   2. resendSignupCode — studio POST /api/wall/signup/resend ({email} only).
 *   3. verifySignup — final Step 3 → studio POST /api/wall/signup/verify with
 *      {email, code, termsAccepted:true, pendingToken}. Phone, address, the
 *      re-entered password and the display name never leave the platform on
 *      verify; nothing here is logged or echoed.
 */
export async function startSignup(
  env: Env,
  request: Request,
  input: {
    name: string;
    username: string;
    email: string;
    password: string;
  },
): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/wall/signup/start",
    request,
    origin: new URL(request.url).origin,
    json: {
      name: input.name,
      username: input.username,
      email: input.email,
      password: input.password,
    },
  });
}

export async function resendSignupCode(
  env: Env,
  request: Request,
  input: { email: string },
): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/wall/signup/resend",
    request,
    origin: new URL(request.url).origin,
    json: { email: input.email },
  });
}

export async function verifySignup(
  env: Env,
  request: Request,
  input: {
    email: string;
    code: string;
    termsAccepted: true;
    pendingToken: string;
    /** Step-2 contact fields (already validated by the platform) — the
     *  studio stores them privately with the new account (0020). */
    phone: string;
    address: string;
  },
): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/wall/signup/verify",
    request,
    origin: new URL(request.url).origin,
    json: {
      email: input.email,
      code: input.code,
      termsAccepted: true,
      pendingToken: input.pendingToken,
      phone: input.phone,
      address: input.address,
    },
  });
}

export type SessionAccess =
  | {
      kind: "ok";
      role: "OWNER" | "MEMBER";
      displayName: string;
      /** Dashboard shell fields (studio 0021): handle + photo + theme. */
      authorId: string;
      username: string | null;
      hasAvatar: boolean;
      avatarTheme: AvatarTheme;
      /**
       * Management grant conveyed by the session DTO (admin v26, design §2),
       * parsed defensively — absent or anything but ADMIN/EDITOR is null, so
       * signed-in pages render the Admin nav from the SAME single probe.
       */
      grant: "ADMIN" | "EDITOR" | null;
      /** Assertion grant version when the DTO conveys a plausible one (v5). */
      grantVersion: number | null;
    }
  | { kind: "anonymous" }
  | { kind: "forbidden" }
  | { kind: "unavailable" };

/** Conveyed Admin/Editor grant from a session/profile DTO, else null. */
export function parseConveyedGrant(value: unknown): "ADMIN" | "EDITOR" | null {
  return value === "ADMIN" || value === "EDITOR" ? value : null;
}

/**
 * Assertion grant version from a session DTO: `grantVersion`, else
 * `adminGrantVersion`, else a plausible nested `grant` object's
 * `grantVersion`/`version` — positive integers up to 2147483647
 * (Postgres INT4 max) only, else null.
 */
export function parseGrantVersion(data: Record<string, unknown>): number | null {
  const positiveInt = (value: unknown): number | null =>
    typeof value === "number" && Number.isInteger(value) && value > 0 && value <= 2147483647
      ? value
      : null;
  const direct = positiveInt(data.grantVersion) ?? positiveInt(data.adminGrantVersion);
  if (direct !== null) return direct;
  const nested = data.grant;
  if (nested !== null && typeof nested === "object" && !Array.isArray(nested)) {
    const rec = nested as Record<string, unknown>;
    return positiveInt(rec.grantVersion) ?? positiveInt(rec.version);
  }
  return null;
}

/**
 * Role-aware session probe (`GET /api/wall/session`). Used to pick a
 * truthful landing (OWNER → /wall, MEMBER → /wall/member) AND — since studio
 * 0021 — as the ONE session call that also yields the dashboard shell's user
 * fields (username/avatarUrl/avatarTheme), so signed-in pages make no extra
 * backend round-trip. Owner-only data is never returned here.
 */
export async function fetchSession(env: Env, request: Request): Promise<SessionAccess> {
  if (!backendConfigured(env)) return { kind: "unavailable" };
  try {
    const response = await callBackend(env, { path: "/api/wall/session", request });
    if (response.status === 401) return { kind: "anonymous" };
    if (response.status === 403) return { kind: "forbidden" };
    if (response.status !== 200) return { kind: "unavailable" };
    const data = (await response.json()) as {
      role?: unknown;
      displayName?: unknown;
      authorId?: unknown;
      username?: unknown;
      hasAvatar?: unknown;
      avatarTheme?: unknown;
      grant?: unknown;
      grantVersion?: unknown;
      adminGrantVersion?: unknown;
    };
    if ((data.role !== "OWNER" && data.role !== "MEMBER") || typeof data.displayName !== "string") {
      return { kind: "unavailable" };
    }
    if (data.displayName.trim() === "") return { kind: "unavailable" };
    return {
      kind: "ok",
      role: data.role,
      displayName: data.displayName,
      authorId: typeof data.authorId === "string" ? data.authorId : "",
      username: typeof data.username === "string" ? data.username : null,
      hasAvatar: data.hasAvatar === true,
      avatarTheme: isAvatarTheme(data.avatarTheme) ? data.avatarTheme : "wine",
      grant: parseConveyedGrant(data.grant),
      grantVersion: parseGrantVersion(data as Record<string, unknown>),
    };
  } catch {
    return { kind: "unavailable" };
  }
}

/**
 * Better Auth request-password-reset through the binding (AUTH-R4). The studio
 * Worker answers 503 `email_not_configured` before Better Auth while
 * RESEND_API_KEY / AUTH_EMAIL_FROM are absent (D7).
 */
export async function requestPasswordReset(
  env: Env,
  request: Request,
  input: { email: string; redirectTo: string },
): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/auth/request-password-reset",
    request,
    origin: new URL(request.url).origin,
    json: { email: input.email, redirectTo: input.redirectTo },
  });
}

/**
 * Capability probe `GET /api/wall/auth-config` →
 * `{ passwordResetEmail, signupEmail }` or null. Booleans only.
 */
export async function fetchAuthConfig(
  env: Env,
  request: Request,
): Promise<{ passwordResetEmail: boolean; signupEmail: boolean } | null> {
  try {
    const response = await callBackend(env, { path: "/api/wall/auth-config", request });
    if (response.status !== 200) return null;
    const body = (await response.json()) as { passwordResetEmail?: unknown; signupEmail?: unknown };
    if (typeof body.passwordResetEmail !== "boolean") return null;
    return { passwordResetEmail: body.passwordResetEmail, signupEmail: body.signupEmail === true };
  } catch {
    return null;
  }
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

// ---------------------------------------------------------------------------
// Profile / Settings API (profile-settings-complete). Every call is made with
// the browser's session cookie through the binding; the studio answers fixed
// codes only. The browser never talks to the backend directly.
// ---------------------------------------------------------------------------

export interface ProfileData {
  displayName: string;
  username: string | null;
  email: string;
  phone: string | null;
  address: string | null;
  biography: string | null;
  hasAvatar: boolean;
  avatarUrl: string | null;
  discoverable: boolean;
  role: "OWNER" | "MEMBER";
  deletionRequestedAt: string | null;
  deletionDueAt: string | null;
  /**
   * Dashboard onboarding fields (studio migration 0021). Optional so fixtures
   * built before 0021 keep type-checking; fetchProfile ALWAYS fills both with
   * the contract defaults (wine / false) when the studio omits or mangles
   * them, so consumers only ever see the keys on a fetched snapshot.
   */
  avatarTheme?: AvatarTheme;
  researchNotifications?: boolean;
  /**
   * Management grant conveyed by the profile DTO (admin v26), parsed
   * defensively so Profile & settings renders the same grant-gated Admin nav
   * as every other signed-in page; null when the DTO does not convey one.
   */
  grant?: "ADMIN" | "EDITOR" | null;
}

export type ProfileFetch =
  | { kind: "ok"; profile: ProfileData }
  | { kind: "anonymous" }
  | { kind: "forbidden" }
  | { kind: "unavailable" };

/** GET /api/wall/profile — the signed-in account's own snapshot. */
export async function fetchProfile(env: Env, request: Request): Promise<ProfileFetch> {
  if (!backendConfigured(env)) return { kind: "unavailable" };
  try {
    const response = await callBackend(env, { path: "/api/wall/profile", request });
    if (response.status === 401) return { kind: "anonymous" };
    if (response.status === 403) return { kind: "forbidden" };
    if (response.status !== 200) return { kind: "unavailable" };
    const body = (await response.json()) as Partial<ProfileData>;
    if (
      typeof body.displayName !== "string" ||
      typeof body.email !== "string" ||
      typeof body.discoverable !== "boolean" ||
      (body.role !== "OWNER" && body.role !== "MEMBER")
    ) {
      return { kind: "unavailable" };
    }
    return {
      kind: "ok",
      profile: {
        displayName: body.displayName,
        username: typeof body.username === "string" ? body.username : null,
        email: body.email,
        phone: typeof body.phone === "string" && body.phone !== "" ? body.phone : null,
        address: typeof body.address === "string" && body.address !== "" ? body.address : null,
        biography: typeof body.biography === "string" && body.biography !== "" ? body.biography : null,
        hasAvatar: body.hasAvatar === true,
        avatarUrl: typeof body.avatarUrl === "string" ? body.avatarUrl : null,
        discoverable: body.discoverable,
        // Older/partial backends may omit the 0021 fields — keep rendering
        // (wine = the database default) instead of failing the snapshot.
        avatarTheme: isAvatarTheme(body.avatarTheme) ? body.avatarTheme : "wine",
        researchNotifications: body.researchNotifications === true,
        grant: parseConveyedGrant(body.grant),
        role: body.role,
        deletionRequestedAt:
          typeof body.deletionRequestedAt === "string" ? body.deletionRequestedAt : null,
        deletionDueAt: typeof body.deletionDueAt === "string" ? body.deletionDueAt : null,
      },
    };
  } catch {
    return { kind: "unavailable" };
  }
}

export interface ProfileUpdateFields {
  displayName: string;
  username: string;
  phone: string;
  address: string;
  biography: string;
}

export async function postProfile(
  env: Env,
  request: Request,
  fields: ProfileUpdateFields,
): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/wall/profile",
    request,
    origin: new URL(request.url).origin,
    json: fields,
  });
}

/** POST /api/wall/profile/avatar — already-converted WebP bytes. */
export async function postAvatar(
  env: Env,
  request: Request,
  bytes: Uint8Array,
  contentType: string,
): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/wall/profile/avatar",
    request,
    rawBody: bytes,
    contentType,
  });
}

export async function deleteAvatar(env: Env, request: Request): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/wall/profile/avatar/delete",
    request,
    origin: new URL(request.url).origin,
    json: {},
  });
}

/** GET /api/wall/profile/avatar?authorId= — bytes or a fixed failure. */
export async function fetchAvatar(
  env: Env,
  request: Request,
  authorId: string,
): Promise<Response> {
  return callBackend(env, {
    path: `/api/wall/profile/avatar?authorId=${encodeURIComponent(authorId)}`,
    request,
  });
}

export async function postPrivacy(
  env: Env,
  request: Request,
  discoverable: boolean,
): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/wall/profile/privacy",
    request,
    origin: new URL(request.url).origin,
    json: { discoverable },
  });
}

export async function postPasswordChange(
  env: Env,
  request: Request,
  input: { currentPassword: string; newPassword: string; revokeOtherSessions: boolean },
): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/wall/profile/password",
    request,
    origin: new URL(request.url).origin,
    json: input,
  });
}

export async function postEmailChangeStart(
  env: Env,
  request: Request,
  input: { password: string; emailNew: string },
): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/wall/profile/email/start",
    request,
    origin: new URL(request.url).origin,
    json: input,
  });
}

export async function postEmailChangeResend(
  env: Env,
  request: Request,
  input: { password: string; emailNew: string; pendingToken?: string },
): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/wall/profile/email/resend",
    request,
    origin: new URL(request.url).origin,
    json: input,
  });
}

export async function postEmailChangeVerify(
  env: Env,
  request: Request,
  input: { emailNew: string; code: string; pendingToken: string },
): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/wall/profile/email/verify",
    request,
    origin: new URL(request.url).origin,
    json: input,
  });
}

export async function postDeletionRequest(
  env: Env,
  request: Request,
  input: { password: string; confirm: string },
): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/wall/profile/delete",
    request,
    origin: new URL(request.url).origin,
    json: input,
  });
}

export async function postDeletionCancel(env: Env, request: Request): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/wall/profile/delete/cancel",
    request,
    origin: new URL(request.url).origin,
    json: {},
  });
}

// ---------------------------------------------------------------------------
// Dashboard onboarding (brief D / studio migration 0021): initials theme,
// research notifications and the once-only first-login claim.
// ---------------------------------------------------------------------------

/** POST /api/wall/profile/avatar-theme — {avatarTheme: wine|forest|bronze|plum}. */
export async function postAvatarTheme(
  env: Env,
  request: Request,
  avatarTheme: AvatarTheme,
): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/wall/profile/avatar-theme",
    request,
    origin: new URL(request.url).origin,
    json: { avatarTheme },
  });
}

/** POST /api/wall/profile/notifications — {researchNotifications: boolean}. */
export async function postResearchNotifications(
  env: Env,
  request: Request,
  researchNotifications: boolean,
): Promise<Response> {
  return callBackend(env, {
    method: "POST",
    path: "/api/wall/profile/notifications",
    request,
    origin: new URL(request.url).origin,
    json: { researchNotifications },
  });
}

/**
 * POST /api/wall/first-login/claim with the session cookie issued by a
 * successful sign-in. The studio answers {firstLogin:true} exactly once per
 * account (atomic dashboard_onboarded_at claim); every failure maps to
 * `false` here so a backend hiccup can never block or loop a login
 * (contract D: fail -> false, không kẹt login).
 */
export async function claimFirstLogin(
  env: Env,
  cookieHeader: string | null,
): Promise<boolean> {
  if (!backendConfigured(env)) return false;
  try {
    const response = await callBackend(env, {
      method: "POST",
      path: "/api/wall/first-login/claim",
      cookie: cookieHeader,
      json: {},
    });
    if (response.status !== 200) return false;
    const body = (await response.json()) as { firstLogin?: unknown };
    return body.firstLogin === true;
  } catch {
    return false;
  }
}

// essexfr-platform preview Worker routing.
//
// Existing routes (unchanged): / and /design-system render the design-system
// showcase, /health returns JSON, everything else is a JSON 404.
//
// V50-01 shell (openspec connect-v50-shell-and-navigation): one mode per
// request — shellMode(env) is "v50" unless V50_SHELL is off/false/0 (design
// §7). Every HTML response and redirect goes through the matching mode-aware
// header set (privateHeaders / publicBlogHeaders / showcaseHeaders) so the CSP
// allows exactly the inline script the body serves (design §8); JSON, XML,
// robots and media responses keep the Phase 1 headers verbatim. In v50 mode
// /community and /community/* route through the community foundation; with the
// flag off they fall through to the Phase 1 JSON 404.
//
// Personal research wall (OpenSpec build-secure-personal-research-wall):
//   GET  /wall            Worker-first session check BEFORE any HTML; then the
//                         owner's profile + tabs, rendered server-side
//   GET  /wall/login      owner sign-in form (no public registration)
//   POST /wall/login      server-side sign-in through the backend binding
//   POST /wall/logout     server-side sign-out + session revocation
//   GET  /wall/setup      one-time owner password setup form
//   POST /wall/setup      completes setup through the backend binding
// The browser never talks to the backend directly; all backend calls go through
// the EDITORIAL_STUDIO Service Binding with the shared secret added here.

import { renderShowcasePage } from "./design/render";
import {
  fetchAllPublicSummaries,
  fetchBlogArticle,
  fetchBlogList,
  fetchCategories,
  fetchPublicMedia,
  fetchTags,
  publicBackendConfigured,
} from "./blog/api";
import { BLOG_SCRIPT_HASH } from "./blog/article-script";
import {
  PREVIEW_ROBOTS_TXT,
  renderBlogArticlePage,
  renderBlogErrorPage,
  renderBlogListPage,
  renderSitemapXml,
  type RelatedArticle,
} from "./blog/pages";
import { renderCommunityNotFoundPage, renderCommunityPage, renderCommunityRollbackPage, type DiscoverView } from "./community/pages";
import { renderGuestCommunityPage } from "./community/guest";
import { GUEST_SCRIPT_HASH } from "./community/guest-script";
import { MENUBAR_SCRIPT_HASH } from "./shell/menubar-script";
import {
  FACET_KINDS,
  canonicalFacetList,
  fetchDiscover,
  fetchMemberArticle,
  fetchMemberDiscover,
  fetchMemberMedia,
  fetchPublicFacets,
  firstKindOnly,
  publicDiscoverConfigured,
  type DiscoverFacetCount,
  type DiscoverItem,
} from "./discovery/api";
import { filterDiscoverProxyParams } from "./discovery/proxy";
import { readCommunityCriteria } from "./community/criteria";
import { EMPTY_DISCOVER_VIEW } from "./community/view";
import { discoveryEnabled, type Env } from "./env";
import {
  handleWillsProxy,
  isWillsCompanionPath,
  validateWillsReturnTo,
  willsEnabled,
} from "./wills/proxy";
import { renderDashboardContent } from "./dashboard/content";
import { ADMIN_CSS, ADMIN_SCRIPT, ADMIN_SCRIPT_HASH, renderAdminMain } from "./admin/console/index";
import { COMMUNITY_WEBP_ALLOWLIST, communityWebpObjectUrl } from "./media/community-webp";
import { resolveCommunityRoute } from "./shell/nav";
import { cspHeaderHashes, editorCsp, legacyCsp, v50Csp } from "./shell/script-hash";
import { renderEditorMain } from "./editor/render";
import { EDITOR_SCRIPT } from "./editor/editor-script";
import { buildPreviewResponse, type PreviewPayload } from "./editor/preview";
import { buildExportResult, isExportFormat, type ExportFormat } from "./editor/export";
import { EDITOR_CSS } from "./editor/editor-css";
import { EDITOR_PRINT_CSS } from "./editor/print-css";
import type { EditorModel } from "./editor/types";
import { shellEnabled, type ShellMode } from "./shell/shell";
import {
  backendConfigured,
  callBackend,
  checkSession,
  deleteAvatar,
  errorCodeOf,
  fetchArticle,
  fetchArticles,
  fetchAuthConfig,
  fetchAvatar,
  fetchProfile,
  fetchSession,
  fetchWallPage,
  fetchWallSummary,
  claimFirstLogin,
  postAvatar,
  postAvatarTheme,
  postDeletionCancel,
  postDeletionRequest,
  postEmailChangeResend,
  postEmailChangeStart,
  postEmailChangeVerify,
  postPasswordChange,
  postPrivacy,
  postProfile,
  postResearchNotifications,
  resendSignupCode,
  startSignup,
  verifySignup,
  parseConveyedGrant,
  parseGrantVersion,
  parseTab,
  proxySubmission,
  requestPasswordReset,
  researchCall,
  signIn,
  signOut,
  submitOwnerSetup,
  type ProfileData,
  type WallOwnerSummary,
} from "./wall/backend";
import {
  EMAIL_INVALID_ERROR,
  FORGOT_FAILED_ERROR,
  FORGOT_FIELDS_ERROR,
  FORGOT_RATE_LIMIT_ERROR,
  FORGOT_SENT_NOTICE,
  FORGOT_UNAVAILABLE_MESSAGE,
  renderForgotPasswordPage,
  renderSignUpPage,
  renderVerifyEmailPage,
  SIGNIN_FIELDS_ERROR,
  SIGNIN_GENERIC_ERROR,
  SIGNIN_RATE_LIMIT_ERROR,
  SIGNUP_ADDRESS_ERROR,
  SIGNUP_CODE_ERROR,
  SIGNUP_CODE_REJECTED_ERROR,
  SIGNUP_CREATED_NOTICE,
  SIGNUP_EMAIL_FAILED_ERROR,
  SIGNUP_EMAIL_UNAVAILABLE_ERROR,
  SIGNUP_FIELDS_ERROR,
  SIGNUP_NAME_ERROR,
  SIGNUP_PASSWORD_ERROR,
  SIGNUP_PASSWORD_MATCH_ERROR,
  SIGNUP_PHONE_ERROR,
  SIGNUP_RATE_LIMIT_ERROR,
  SIGNUP_RESEND_NOTICE,
  SIGNUP_TERMS_ERROR,
  SIGNUP_UNAVAILABLE_ERROR,
  SIGNUP_USERNAME_ERROR,
  SIGNUP_USERNAME_UNAVAILABLE_ERROR,
  SIGNUP_USERNAME_UNAVAILABLE_VERIFY_ERROR,
  SIGNUP_VERIFY_FIELDS_ERROR,
} from "./wall/auth-pages";
import { EYE_SCRIPT_HASH, SIGNUP_SCRIPT_HASH, VERIFY_SCRIPT_HASH } from "./wall/signup-script";
import { PROFILE_ERRORS, PROFILE_NOTICES, renderProfilePage } from "./wall/profile-pages";
import {
  parseDashboardSection,
  profilePageScriptHashes,
  renderDashboardProfilePage,
} from "./dashboard/profile-page";
import { isAvatarTheme, type DashboardSection, type DashboardUser, type ProfileSnapshot } from "./dashboard/types";
import { DASHBOARD_SCRIPT_HASH, resolveAdminView } from "./dashboard/shell";
import {
  renderArticleDetailPage,
  shellOwnerOf,
  dashboardUserOfOwner,
  renderDenyPage,
  renderImportPage,
  renderLoginPage,
  renderMemberHomePage,
  type MemberLibraryItem,
  renderNewDraftPage,
  renderNotFoundPage,
  renderSetupPage,
  renderWallDashboardPage,
  renderWallPage,
} from "./wall/pages";

export const SERVICE_NAME = "essexfr-platform";

const BASE_SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};

const PRIVATE_HEADERS: Record<string, string> = {
  ...BASE_SECURITY_HEADERS,
  // same-origin (not no-referrer): Chromium sends Origin: null on form POSTs
  // when the document policy is no-referrer, which would break the same-origin
  // CSRF check and Better Auth's trusted-origin check. Same-origin still leaks
  // nothing to other origins.
  "Referrer-Policy": "same-origin",
  "Cache-Control": "private, no-store",
  Vary: "Cookie",
  Pragma: "no-cache",
  // Only the static menu script is allowed by its SHA-256 hash (no
  // 'unsafe-inline' for scripts); styles remain inline by design-system rule.
  // This literal is the Phase 1 (legacy-mode) hash; HTML responses and
  // redirects use privateHeaders(mode) below, which swaps in the v50 shell
  // script hash when the flag is on.
  "Content-Security-Policy":
    "default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-LuVRGmJs5/sUJqUt/rgc0ypG8BOORAkgtJ1VCzMgi28='; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};

/** V50-01 rollback flag (design §7): "v50" unless V50_SHELL is off/false/0. */
function shellMode(env: Env): ShellMode {
  return shellEnabled(env) ? "v50" : "legacy";
}

/**
 * Phase 1 PRIVATE_HEADERS fields with the CSP of the current mode's inline
 * script (design §8). Legacy mode is byte-identical to the Phase 1 header;
 * v50 allows only the shell script hash. Every private HTML response and
 * redirect uses this — success and error alike.
 */
function privateHeaders(mode: ShellMode): Record<string, string> {
  return {
    ...PRIVATE_HEADERS,
    "Content-Security-Policy": mode === "v50" ? v50Csp() : legacyCsp(),
  };
}

/**
 * Headers for a v50 page rendered inside the DASHBOARD shell (contract
 * §Integrator): private + a CSP that also allows the dashboard script's hash.
 * The public shell hash stays listed too, so deny/error pages rendered by the
 * same handler (public shell) remain covered. Legacy is byte-identical.
 */
function dashboardHeaders(mode: ShellMode): Record<string, string> {
  return {
    ...PRIVATE_HEADERS,
    "Content-Security-Policy":
      mode === "v50" ? v50Csp([DASHBOARD_SCRIPT_HASH]) : legacyCsp(),
  };
}

/**
 * Auth pages (sign-in / sign-up / forgot) in v50 mode: private headers plus a
 * CSP that keeps the shell-script hash and allows the existing public-media
 * photo origin in `img-src` (add-auth-pages AUTH-R6). Used by /wall/forgot
 * (no password field → single hash). Legacy mode is byte-identical to
 * privateHeaders("legacy"); every other v50 route keeps `img-src 'self'`.
 */
function authHeaders(mode: ShellMode): Record<string, string> {
  return {
    ...PRIVATE_HEADERS,
    "Content-Security-Policy": mode === "v50" ? v50Csp([], { imgPublicMedia: true }) : legacyCsp(),
  };
}

/**
 * `/wall/login` CSP (auth-mockup-v2): the shell-script hash plus the
 * eye-toggle script hash (Lucide eye/eye-off on the password field), with the
 * public-media img-src. Forgot keeps `authHeaders` (single hash) and every
 * other route keeps its existing CSP byte-identical.
 */
function loginHeaders(mode: ShellMode): Record<string, string> {
  return {
    ...PRIVATE_HEADERS,
    "Content-Security-Policy":
      mode === "v50" ? v50Csp([EYE_SCRIPT_HASH], { imgPublicMedia: true }) : legacyCsp(),
  };
}

/**
 * `/wall/signup` CSP (signup-three-steps SIGNUP-R5): the shell script hash plus
 * the signup step/modal script hash, with the public-media img-src. Login and
 * forgot keep `authHeaders` (single shell hash) and every other route keeps
 * its existing CSP byte-identical.
 */
function signupHeaders(mode: ShellMode): Record<string, string> {
  return {
    ...PRIVATE_HEADERS,
    "Content-Security-Policy":
      mode === "v50" ? v50Csp([SIGNUP_SCRIPT_HASH], { imgPublicMedia: true }) : legacyCsp(),
  };
}

/**
 * `/wall/profile` CSP (dashboard shell): the shell script hash plus the
 * combined panel-script hash (PROFILE_PAGE_EXTRA_HASH), with `img-src 'self'
 * data:` — the `data:` source is only ever a data URL of the member's own
 * local photo (avatar preview), no remote image origin. Every other route
 * keeps its CSP byte-identical.
 */
function profileHeaders(mode: ShellMode): Record<string, string> {
  return {
    ...PRIVATE_HEADERS,
    "Content-Security-Policy":
      mode === "v50"
        ? v50Csp(profilePageScriptHashes(), { imgData: true })
        : legacyCsp(),
  };
}

/**
 * Verification screen CSP: the shell script hash plus VERIFY_SCRIPT_HASH
 * (Step 2/3 navigation, inline validation, resend countdown, rules dialog).
 */
function verifyHeaders(mode: ShellMode): Record<string, string> {
  return {
    ...PRIVATE_HEADERS,
    "Content-Security-Policy":
      mode === "v50" ? v50Csp([VERIFY_SCRIPT_HASH], { imgPublicMedia: true }) : legacyCsp(),
  };
}

/**
 * Showcase headers: exactly the Phase 1 showcase set (BASE + Content-Type, NO
 * CSP) in legacy mode; v50 adds the shell-script CSP so the inline shell
 * script is allowed on / and /design-system.
 */
function showcaseHeaders(mode: ShellMode): Record<string, string> {
  const headers: Record<string, string> = {
    ...BASE_SECURITY_HEADERS,
    "Content-Type": "text/html; charset=utf-8",
  };
  if (mode === "v50") headers["Content-Security-Policy"] = v50Csp();
  return headers;
}

function jsonResponse(
  body: unknown,
  status: number,
  headers: Record<string, string> = BASE_SECURITY_HEADERS,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json; charset=utf-8" },
  });
}

function htmlResponse(html: string, status: number, headers: Record<string, string>): Response {
  return new Response(html, {
    status,
    headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
  });
}

// Redirects carry privateHeaders(mode) so a v50 redirect allows the shell
// script hash and a legacy redirect is byte-identical to Phase 1 headers.
function redirectResponse(location: string, status: 301 | 302 | 303, headers: Record<string, string>): Response {
  return new Response(null, { status, headers: { ...headers, Location: location } });
}

/** Browsers send Origin on form POSTs; require it to be this exact origin. */
function isSameOriginPost(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

// Transport cap for urlencoded form bodies (the default for every /wall
// form route). Browsers percent-encode UTF-8 — 3 ASCII chars per byte — so
// the largest documented form worst-cases as: biography 4000 × 3 bytes × 3
// = 36 000, displayName 100 × 9 = 900, address 200 × 9 = 1 800, phone
// 40 × 9 = 360, username 30 × 9 = 270, field names/separators ≈ 100 →
// ≈ 39 430 bytes. 64 KB bounds that with room to spare; the old 8 KB cap
// rejected a 4 000-char Vietnamese-diacritic biography (~36 010 bytes)
// inside the documented 4000-char limit (QA verdict note 2). Avatar
// multipart bodies never go through here — their caps are unchanged.
const FORM_BODY_MAX_BYTES = 64 * 1024;

async function readForm(
  request: Request,
  maxBytes = FORM_BODY_MAX_BYTES,
): Promise<{ form: URLSearchParams | null; tooLarge: boolean }> {
  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.includes("application/x-www-form-urlencoded")) return { form: null, tooLarge: false };
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) return { form: null, tooLarge: true };
  return { form: new URLSearchParams(text), tooLarge: false };
}

/** Copy backend Set-Cookie headers, stripping any Domain (cookies stay host-only). */
function relaySetCookies(backend: Response, target: Headers): void {
  const anyHeaders = backend.headers as Headers & { getSetCookie?: () => string[] };
  const single = backend.headers.get("set-cookie");
  const list =
    typeof anyHeaders.getSetCookie === "function"
      ? anyHeaders.getSetCookie()
      : single
        ? [single]
        : [];
  for (const cookie of list) {
    target.append("Set-Cookie", cookie.replace(/;\s*Domain=[^;]*/gi, ""));
  }
}

function renderLoginFromBackendFailure(
  status: number,
  mode: ShellMode,
  returnTo?: string,
): Response {
  if (status === 429) {
    return htmlResponse(
      renderLoginPage({ error: SIGNIN_RATE_LIMIT_ERROR, returnTo }, mode),
      429,
      loginHeaders(mode),
    );
  }
  if (status === 401 || status === 400) {
    return htmlResponse(
      renderLoginPage({ error: SIGNIN_GENERIC_ERROR, returnTo }, mode),
      401,
      loginHeaders(mode),
    );
  }
  return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
}

async function handleWall(request: Request, env: Env, url: URL, mode: ShellMode): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  if (!backendConfigured(env)) {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  const session = await checkSession(env, request);
  if (session.kind === "anonymous") {
    return redirectResponse("/wall/login", 302, privateHeaders(mode));
  }
  if (session.kind === "forbidden") {
    // add-email-verification-signup: a signed-in MEMBER is sent to the
    // member-safe landing instead of the owner dashboard; every other
    // non-owner account keeps the 403 deny page. No owner data is fetched.
    const access = await fetchSession(env, request);
    if (access.kind === "ok" && access.role === "MEMBER") {
      return redirectResponse("/wall/member", 302, privateHeaders(mode));
    }
    return htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode));
  }
  if (session.kind === "unavailable") {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  const tab = parseTab(url.searchParams.get("tab"));
  // V50-02 "My research" dashboard: real summary counts + recent cards, or the
  // View-all cursor list (title A-Z). V50_DISCOVERY=off (or legacy) falls back
  // to the V50-01 tabs+list page below.
  if (mode === "v50" && discoveryEnabled(env)) {
    const view = url.searchParams.get("view") === "all" ? "all" : "recent";
    const rawCursor = url.searchParams.get("cursor");
    const [summary, page] = await Promise.all([
      fetchWallSummary(env, request),
      fetchWallPage(
        env,
        request,
        tab,
        view === "all"
          ? { limit: 8, sort: "title", cursor: rawCursor !== null && rawCursor !== "" ? rawCursor : null }
          : { limit: 4, sort: "updated" },
      ),
    ]);
    if (!summary || !page) {
      return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
    }
    return htmlResponse(
      renderWallDashboardPage(
        session.owner,
        { tab, view, summary, items: page.items, nextCursor: page.nextCursor ?? null },
        mode,
        dashboardUserOfOwner(session.owner),
      ),
      200,
      dashboardHeaders(mode),
    );
  }
  const data = await fetchArticles(env, request, tab);
  if (!data) {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  return htmlResponse(renderWallPage(session.owner, data, mode, dashboardUserOfOwner(session.owner)), 200, dashboardHeaders(mode));
}

/** Admin docs entry paths — the only /admin/* returnTo values sign-in honours. */
export const DOCS_ENTRY_PATHS: ReadonlySet<string> = new Set([
  "/admin/api-docs/studio",
  "/admin/api-docs/collections",
]);

/** Exact-match allowlist for the docs entry returnTo (never an open redirect). */
export function validateDocsReturnTo(raw: string | null | undefined): string | null {
  return raw != null && DOCS_ENTRY_PATHS.has(raw) ? raw : null;
}

/**
 * Sign-in returnTo: the two docs entry paths are always honoured (exact
 * allowlist above); the Wills companion returnTo keeps its existing rule —
 * honoured ONLY while WILLS_PROXY=on and ONLY for the canonical /wills/.
 * Every other value is dropped, so sign-in is never an open redirect.
 */
function validateLoginReturnTo(env: Env, raw: string | null | undefined): string | undefined {
  return (
    validateDocsReturnTo(raw) ??
    (willsEnabled(env) ? (validateWillsReturnTo(raw) ?? undefined) : undefined)
  );
}

async function handleLogin(request: Request, env: Env, url: URL, mode: ShellMode): Promise<Response> {
  const queryReturnTo = validateLoginReturnTo(env, url.searchParams.get("returnTo"));
  if (request.method === "GET" || request.method === "HEAD") {
    if (!backendConfigured(env)) {
      return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
    }
    // If the browser already has a valid session, go straight to Discover
    // (contract: GET /wall/login with a session -> /community), or to the
    // validated Wills returnTo when the companion sent them here.
    if (request.headers.get("cookie")) {
      const access = await fetchSession(env, request);
      if (access.kind === "ok") {
        return redirectResponse(queryReturnTo ?? "/community", 302, privateHeaders(mode));
      }
    }
    const notice =
      url.searchParams.get("setup") === "ok"
        ? "Password saved. Sign in with your email and password."
        : url.searchParams.get("created") === "1"
          ? SIGNUP_CREATED_NOTICE
          : undefined;
    return htmlResponse(
      renderLoginPage({ notice, returnTo: queryReturnTo }, mode),
      200,
      loginHeaders(mode),
    );
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  if (!isSameOriginPost(request)) {
    return htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode));
  }
  if (!backendConfigured(env)) {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  const { form } = await readForm(request);
  if (!form) {
    return htmlResponse(
      renderLoginPage({ error: SIGNIN_FIELDS_ERROR, returnTo: queryReturnTo }, mode),
      400,
      loginHeaders(mode),
    );
  }
  const returnTo = validateLoginReturnTo(env, form.get("returnTo")) ?? queryReturnTo;
  const email = (form.get("email") ?? "").trim().toLowerCase();
  const password = form.get("password") ?? "";
  if (!email || !password || email.length > 254 || password.length > 128) {
    return htmlResponse(
      renderLoginPage({ error: SIGNIN_FIELDS_ERROR, returnTo }, mode),
      400,
      loginHeaders(mode),
    );
  }
  // "Remember me" is real: only the submitted `on` value keeps the persistent
  // 12 h session cookie; anything else (or an omitted field) is a browser-
  // session cookie with a 1-day server expiry (Better Auth rememberMe:false).
  const rememberMe = form.get("rememberMe") === "on";
  let backend: Response;
  try {
    backend = await signIn(env, request, { email, password, rememberMe });
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  if (backend.status === 200) {
    const headers = new Headers(privateHeaders(mode));
    relaySetCookies(backend, headers);
    // First login lands on Profile & settings; every later login goes to
    // Discover (contract). The claim uses the NEW session cookie issued by
    // this sign-in, and any backend hiccup maps to false so login never blocks.
    if (returnTo) {
      // Wills companion: the validated returnTo wins. The first-login
      // claim is NOT consumed here, so the normal Profile landing still
      // happens on the next ordinary sign-in.
      headers.set("Location", returnTo);
      return new Response(null, { status: 303, headers });
    }
    const newCookie = cookieHeaderFromSetCookie(backend);
    const firstLogin = await claimFirstLogin(env, newCookie);
    headers.set("Location", firstLogin ? "/wall/profile" : "/community");
    return new Response(null, { status: 303, headers });
  }
  return renderLoginFromBackendFailure(backend.status, mode, returnTo);
}

/**
 * Build a `Cookie` request header from a backend response's Set-Cookie headers
 * (name=value pairs only), so a follow-up binding call (first-login claim) is
 * made as the just-signed-in session. Returns null when no cookie was set.
 */
function cookieHeaderFromSetCookie(response: Response): string | null {
  const anyHeaders = response.headers as Headers & { getSetCookie?: () => string[] };
  const list =
    typeof anyHeaders.getSetCookie === "function"
      ? anyHeaders.getSetCookie()
      : response.headers.get("set-cookie")
        ? [response.headers.get("set-cookie") as string]
        : [];
  const pairs: string[] = [];
  for (const cookie of list) {
    const first = cookie.split(";", 1)[0] ?? "";
    if (first.includes("=")) pairs.push(first.trim());
  }
  return pairs.length > 0 ? pairs.join("; ") : null;
}

// ---------------------------------------------------------------------------
// Auth pages (OpenSpec add-auth-pages + signup-three-steps + add-email-
// verification-signup): /wall/signup (Step 1), the verification screen
// rendered by POST /wall/signup and re-rendered by /wall/signup/verify and
// /wall/signup/resend, and /wall/forgot (honest reset-email state). v50 mode
// only — with V50_SHELL=off they fall through to the Phase 1 JSON 404.
// ---------------------------------------------------------------------------

const EMAIL_SYNTAX_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_FORMAT_RE = /^[A-Za-z0-9_]{3,30}$/;
const CODE_FORMAT_RE = /^[0-9]{6}$/;
const PHONE_FORMAT_RE = /^[0-9+()\-.\s]{5,40}$/;
const PENDING_TOKEN_FORMAT_RE = /^[0-9a-f]{64}$/;

/**
 * First failing Step-1 rule in DOM order (name, username, email, password,
 * re-enter match), or null when the raw POST is valid. Depends only on the
 * submitted values' shape — never on whether an account or username exists —
 * so validation errors reveal nothing about membership.
 */
function signupValidationError(form: URLSearchParams): string | null {
  const name = (form.get("name") ?? "").trim();
  if (name === "" || name.length > 100) return SIGNUP_NAME_ERROR;
  const username = (form.get("username") ?? "").trim();
  if (!USERNAME_FORMAT_RE.test(username)) return SIGNUP_USERNAME_ERROR;
  const email = (form.get("email") ?? "").trim().toLowerCase();
  if (email === "" || email.length > 254 || !EMAIL_SYNTAX_RE.test(email)) {
    return EMAIL_INVALID_ERROR;
  }
  const password = form.get("password") ?? "";
  if (password.length < 12 || password.length > 128) return SIGNUP_PASSWORD_ERROR;
  const confirm = form.get("passwordConfirm") ?? "";
  if (confirm !== password) return SIGNUP_PASSWORD_MATCH_ERROR;
  return null;
}

/** Read a fixed `{ error }` code from a studio JSON response (never echoed). */
async function studioErrorCode(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown };
    return typeof body.error === "string" ? body.error : "";
  } catch {
    return "";
  }
}

/** Read `{ ok:true, pendingToken }` from a studio 202 (null when malformed). */
async function studioPendingToken(response: Response): Promise<string | null> {
  try {
    const body = (await response.json()) as { ok?: unknown; pendingToken?: unknown };
    if (body.ok !== true || typeof body.pendingToken !== "string") return null;
    const token = body.pendingToken.trim().toLowerCase();
    return PENDING_TOKEN_FORMAT_RE.test(token) ? token : null;
  } catch {
    return null;
  }
}

async function handleSignUp(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method === "GET" || request.method === "HEAD") {
    if (!backendConfigured(env)) {
      return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
    }
    const config = await fetchAuthConfig(env, request);
    if (!config) {
      return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
    }
    return htmlResponse(
      renderSignUpPage({ emailUnavailable: !config.signupEmail }),
      200,
      signupHeaders(mode),
    );
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  if (!isSameOriginPost(request)) {
    return htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode));
  }
  if (!backendConfigured(env)) {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  const { form } = await readForm(request);
  if (!form) {
    return htmlResponse(renderSignUpPage({ error: SIGNUP_FIELDS_ERROR }), 400, signupHeaders(mode));
  }
  // Server-side validation is the control: the Step-1 fields are checked in
  // DOM order before any backend call. Failures return 400 with a canonical
  // alert (never echoing input), create nothing and make zero backend calls.
  const validationError = signupValidationError(form);
  if (validationError !== null) {
    return htmlResponse(renderSignUpPage({ error: validationError }), 400, signupHeaders(mode));
  }
  const name = (form.get("name") ?? "").trim();
  const email = (form.get("email") ?? "").trim().toLowerCase();
  // Step 1 → Step 2: only {name, username, email, password} leave the
  // platform. The studio stores the pending registration and sends the
  // 6-digit code via Resend; the response is the verification screen.
  const payload = {
    name,
    username: (form.get("username") ?? "").trim().toLowerCase(),
    email,
    password: form.get("password") ?? "",
  };
  let backend: Response;
  try {
    backend = await startSignup(env, request, payload);
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  if (backend.status === 202) {
    const pendingToken = await studioPendingToken(backend);
    if (!pendingToken) {
      return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
    }
    return htmlResponse(
      renderVerifyEmailPage({ email, name, pendingToken }),
      200,
      verifyHeaders(mode),
    );
  }
  if (backend.status === 409) {
    return htmlResponse(
      renderSignUpPage({ error: SIGNUP_USERNAME_UNAVAILABLE_ERROR }),
      409,
      signupHeaders(mode),
    );
  }
  if (backend.status === 429) {
    return htmlResponse(
      renderSignUpPage({ error: SIGNUP_RATE_LIMIT_ERROR }),
      429,
      signupHeaders(mode),
    );
  }
  if (backend.status === 403) {
    return htmlResponse(
      renderSignUpPage({ error: SIGNUP_UNAVAILABLE_ERROR }),
      403,
      signupHeaders(mode),
    );
  }
  if (backend.status === 503) {
    const code = await studioErrorCode(backend);
    if (code === "email_not_configured") {
      return htmlResponse(
        renderSignUpPage({ error: SIGNUP_EMAIL_UNAVAILABLE_ERROR, emailUnavailable: true }),
        503,
        signupHeaders(mode),
      );
    }
    if (code === "email_send_failed") {
      return htmlResponse(
        renderSignUpPage({ error: SIGNUP_EMAIL_FAILED_ERROR }),
        503,
        signupHeaders(mode),
      );
    }
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  if (backend.status === 400) {
    return htmlResponse(renderSignUpPage({ error: SIGNUP_FIELDS_ERROR }), 400, signupHeaders(mode));
  }
  // Fail closed on anything else: the deny page never relays cookies or
  // claims an account was created.
  return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
}

/** Shared hidden-field values carried by the verification screen forms. */
function verifyScreenFields(form: URLSearchParams | null): {
  email: string;
  name: string;
  pendingToken: string;
} {
  return {
    email: (form?.get("email") ?? "").trim().toLowerCase().slice(0, 254),
    name: (form?.get("name") ?? "").trim().slice(0, 100),
    pendingToken: (form?.get("pending") ?? "").trim().toLowerCase(),
  };
}

/**
 * POST /wall/signup/verify — final Step-3 submit (code + Terms tick; Phone
 * and Address are validated here and forwarded to the studio, which stores
 * them PRIVATELY with the new account — profile-settings-complete; the name
 * field is never forwarded).
 */
async function handleSignupVerify(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method === "GET" || request.method === "HEAD") {
    return redirectResponse("/wall/signup", 302, privateHeaders(mode));
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  if (!isSameOriginPost(request)) {
    return htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode));
  }
  if (!backendConfigured(env)) {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  const { form } = await readForm(request);
  if (!form) {
    return htmlResponse(
      renderVerifyEmailPage({
        email: "",
        name: "",
        pendingToken: "",
        error: SIGNUP_VERIFY_FIELDS_ERROR,
      }),
      400,
      verifyHeaders(mode),
    );
  }
  const fields = verifyScreenFields(form);
  const rerender = (status: number, error: string) =>
    htmlResponse(
      renderVerifyEmailPage({ ...fields, error }),
      status,
      verifyHeaders(mode),
    );
  if (fields.email === "" || !EMAIL_SYNTAX_RE.test(fields.email)) {
    return rerender(400, EMAIL_INVALID_ERROR);
  }
  const code = (form.get("code") ?? "").trim().replace(/[\s-]+/g, "");
  if (!CODE_FORMAT_RE.test(code)) return rerender(400, SIGNUP_CODE_ERROR);
  const phone = (form.get("phone") ?? "").trim();
  const phoneDigits = phone.replace(/[^0-9]/g, "");
  if (!PHONE_FORMAT_RE.test(phone) || phoneDigits.length < 5 || phoneDigits.length > 20) {
    return rerender(400, SIGNUP_PHONE_ERROR);
  }
  const address = (form.get("address") ?? "").trim();
  if (address === "" || address.length > 200) return rerender(400, SIGNUP_ADDRESS_ERROR);
  if (form.get("termsAccepted") !== "on") return rerender(400, SIGNUP_TERMS_ERROR);
  if (!PENDING_TOKEN_FORMAT_RE.test(fields.pendingToken)) {
    // Without the pending token issued by start, verification cannot complete:
    // the same generic answer as a wrong code.
    return rerender(403, SIGNUP_CODE_REJECTED_ERROR);
  }
  let backend: Response;
  try {
    backend = await verifySignup(env, request, {
      email: fields.email,
      code,
      termsAccepted: true,
      pendingToken: fields.pendingToken,
      phone,
      address,
    });
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  if (backend.status === 200) {
    let ok = false;
    try {
      const body = (await backend.json()) as { ok?: unknown };
      ok = body.ok === true;
    } catch {
      ok = false;
    }
    if (ok) return redirectResponse("/wall/login?created=1", 303, privateHeaders(mode));
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  if (backend.status === 400 || backend.status === 403) {
    return rerender(403, SIGNUP_CODE_REJECTED_ERROR);
  }
  if (backend.status === 409) return rerender(409, SIGNUP_USERNAME_UNAVAILABLE_VERIFY_ERROR);
  if (backend.status === 429) return rerender(429, SIGNUP_RATE_LIMIT_ERROR);
  return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
}

/**
 * POST /wall/signup/resend — asks the studio for a fresh code. The answer is
 * always the generic resend notice (the studio enforces the 60 s cooldown and
 * the 3-resend cap and answers 202 for unknown, existing, cooled-down and
 * capped emails alike).
 */
async function handleSignupResend(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method === "GET" || request.method === "HEAD") {
    return redirectResponse("/wall/signup", 302, privateHeaders(mode));
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  if (!isSameOriginPost(request)) {
    return htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode));
  }
  if (!backendConfigured(env)) {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  const { form } = await readForm(request);
  const fields = verifyScreenFields(form);
  if (!form || fields.email === "" || !EMAIL_SYNTAX_RE.test(fields.email)) {
    return htmlResponse(
      renderVerifyEmailPage({ ...fields, error: EMAIL_INVALID_ERROR }),
      400,
      verifyHeaders(mode),
    );
  }
  let backend: Response;
  try {
    backend = await resendSignupCode(env, request, { email: fields.email });
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  if (backend.status === 202) {
    let ok = false;
    try {
      const body = (await backend.json()) as { ok?: unknown };
      ok = body.ok === true;
    } catch {
      ok = false;
    }
    if (ok) {
      return htmlResponse(
        renderVerifyEmailPage({ ...fields, resendNotice: SIGNUP_RESEND_NOTICE }),
        200,
        verifyHeaders(mode),
      );
    }
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  if (backend.status === 429) {
    return htmlResponse(
      renderVerifyEmailPage({ ...fields, error: SIGNUP_RATE_LIMIT_ERROR }),
      429,
      verifyHeaders(mode),
    );
  }
  if (backend.status === 503) {
    const code = await studioErrorCode(backend);
    if (code === "email_not_configured") {
      return htmlResponse(
        renderVerifyEmailPage({ ...fields, error: SIGNUP_EMAIL_UNAVAILABLE_ERROR }),
        503,
        verifyHeaders(mode),
      );
    }
    if (code === "email_send_failed") {
      return htmlResponse(
        renderVerifyEmailPage({ ...fields, error: SIGNUP_EMAIL_FAILED_ERROR }),
        503,
        verifyHeaders(mode),
      );
    }
  }
  return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
}

/**
 * `/wall/member` (v50 only, add-email-verification-signup EMAILVER-R9): truthful
 * member-safe landing. OWNER → /wall; anonymous → /wall/login; MEMBER → the
 * page; anything else → 403 deny. No owner data is ever fetched here.
 */
async function handleMemberHome(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  if (!backendConfigured(env)) {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  const access = await fetchSession(env, request);
  if (access.kind === "anonymous") {
    return redirectResponse("/wall/login", 302, privateHeaders(mode));
  }
  if (access.kind === "unavailable") {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  if (access.kind === "forbidden") {
    return htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode));
  }
  if (access.role === "OWNER") {
    return redirectResponse("/wall", 302, privateHeaders(mode));
  }
  // V50-04: /wall/member IS the member library (design "MEMBER library is
  // /wall/member"). With the editor gate off — or if the library fetch
  // fails — the pre-V50-04 landing renders unchanged (rollback path).
  let articles: MemberLibraryItem[] | null = null;
  if (editorEnabled(env)) {
    try {
      const res = await callBackend(env, { path: "/api/editor/articles", request });
      if (res.status === 200) {
        const body = (await res.json()) as {
          data?: { articles?: Array<{ articleId: string; title: string; status: string; savedAt: string }> };
        };
        articles = (body.data?.articles ?? []).map((article) => ({
          articleId: article.articleId,
          title: typeof article.title === "string" ? article.title : "",
          status: typeof article.status === "string" ? article.status : "",
          savedAt: typeof article.savedAt === "string" ? article.savedAt : "",
        }));
      }
    } catch {
      articles = null;
    }
  }
  return htmlResponse(
    renderMemberHomePage({ displayName: access.displayName }, mode, dashboardUserFromSession(access), articles),
    200,
    dashboardHeaders(mode),
  );
}

async function handleForgot(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  const configDeny = () => htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  if (request.method === "GET" || request.method === "HEAD") {
    if (!backendConfigured(env)) return configDeny();
    const config = await fetchAuthConfig(env, request);
    if (!config) return configDeny();
    return htmlResponse(
      renderForgotPasswordPage({ emailAvailable: config.passwordResetEmail }),
      200,
      authHeaders(mode),
    );
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  if (!isSameOriginPost(request)) {
    return htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode));
  }
  if (!backendConfigured(env)) return configDeny();
  const config = await fetchAuthConfig(env, request);
  if (!config) return configDeny();
  const emailAvailable = config.passwordResetEmail;
  const { form } = await readForm(request);
  if (!form) {
    return htmlResponse(
      renderForgotPasswordPage({ emailAvailable, error: FORGOT_FIELDS_ERROR }),
      400,
      authHeaders(mode),
    );
  }
  // D7: while RESEND_API_KEY / AUTH_EMAIL_FROM are absent, nothing can be
  // sent — say so honestly and never call the reset endpoint (the studio
  // Worker guards it too). No "email sent" claim is made.
  if (!emailAvailable) {
    return htmlResponse(
      renderForgotPasswordPage({ emailAvailable: false, error: FORGOT_UNAVAILABLE_MESSAGE }),
      503,
      authHeaders(mode),
    );
  }
  const email = (form.get("email") ?? "").trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_SYNTAX_RE.test(email)) {
    return htmlResponse(
      renderForgotPasswordPage({ emailAvailable: true, error: EMAIL_INVALID_ERROR }),
      400,
      authHeaders(mode),
    );
  }
  const redirectTo = `${new URL(request.url).origin}/wall/reset-password`;
  let backend: Response;
  try {
    backend = await requestPasswordReset(env, request, { email, redirectTo });
  } catch {
    return htmlResponse(
      renderForgotPasswordPage({ emailAvailable: true, error: FORGOT_FAILED_ERROR }),
      503,
      authHeaders(mode),
    );
  }
  if (backend.status === 200) {
    return htmlResponse(
      renderForgotPasswordPage({ emailAvailable: true, notice: FORGOT_SENT_NOTICE }),
      200,
      authHeaders(mode),
    );
  }
  if (backend.status === 429) {
    return htmlResponse(
      renderForgotPasswordPage({ emailAvailable: true, error: FORGOT_RATE_LIMIT_ERROR }),
      429,
      authHeaders(mode),
    );
  }
  if (backend.status === 400 || backend.status === 422) {
    return htmlResponse(
      renderForgotPasswordPage({ emailAvailable: true, error: EMAIL_INVALID_ERROR }),
      400,
      authHeaders(mode),
    );
  }
  return htmlResponse(
    renderForgotPasswordPage({ emailAvailable: true, error: FORGOT_FAILED_ERROR }),
    503,
    authHeaders(mode),
  );
}

async function handleLogout(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  if (!isSameOriginPost(request)) {
    return htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode));
  }
  if (!backendConfigured(env)) {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  try {
    const backend = await signOut(env, request);
    if (backend.status !== 200 && backend.status !== 204) {
      return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
    }
    const headers = new Headers(privateHeaders(mode));
    relaySetCookies(backend, headers);
    headers.set("Location", "/wall/login");
    return new Response(null, { status: 303, headers });
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
}

async function handleSetup(request: Request, env: Env, url: URL, mode: ShellMode): Promise<Response> {
  if (request.method === "GET" || request.method === "HEAD") {
    const token = (url.searchParams.get("token") ?? "").trim();
    if (token.length < 20 || token.length > 256) {
      return htmlResponse(renderSetupPage({ invalidLink: true }, mode), 400, privateHeaders(mode));
    }
    return htmlResponse(renderSetupPage({ token }, mode), 200, privateHeaders(mode));
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  if (!isSameOriginPost(request)) {
    return htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode));
  }
  if (!backendConfigured(env)) {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  const { form } = await readForm(request);
  if (!form) {
    return htmlResponse(renderSetupPage({ invalidLink: true }, mode), 400, privateHeaders(mode));
  }
  const token = (form.get("token") ?? "").trim();
  const email = (form.get("email") ?? "").trim().toLowerCase();
  const password = form.get("password") ?? "";
  const confirm = form.get("confirm") ?? "";
  if (token.length < 20 || token.length > 256) {
    return htmlResponse(renderSetupPage({ invalidLink: true }, mode), 400, privateHeaders(mode));
  }
  if (password.length < 12 || password.length > 128) {
    return htmlResponse(
      renderSetupPage({ token, error: "Use a password of at least 12 characters." }, mode),
      400,
      privateHeaders(mode),
    );
  }
  if (password !== confirm) {
    return htmlResponse(
      renderSetupPage({ token, error: "The two passwords do not match." }, mode),
      400,
      privateHeaders(mode),
    );
  }
  try {
    const backend = await submitOwnerSetup(env, request, { token, email, password });
    if (backend.status === 200) {
      return redirectResponse("/wall/login?setup=ok", 303, privateHeaders(mode));
    }
    if (backend.status === 503) {
      return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
    }
    return htmlResponse(
      renderSetupPage({ token, error: "This setup link is invalid, expired, or already used." }, mode),
      400,
      privateHeaders(mode),
    );
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
}

// ---------------------------------------------------------------------------
// /wall/profile — Profile & Settings (profile-settings-complete), v50 only.
//
// GET renders the signed-in member's OWN snapshot (session-gated, private
// no-store). Every POST is same-origin checked, validated server-side, then
// proxied through the binding; success answers PRG (303 + ?notice=), failure
// re-renders with a fixed ?error= code or the typed draft (never a password).
// Anonymous -> /wall/login; a non-member/forbidden session -> 403 deny; any
// backend failure -> 503 fail closed. With V50_SHELL=off these paths fall
// through to the Phase 1 JSON 404 (same rollback as the other v50 routes).
// ---------------------------------------------------------------------------

const PROFILE_AVATAR_MAX_BYTES = 600_000;
const PROFILE_AVATAR_FORM_MAX_BYTES = 9 * 1024 * 1024;

/** Build the ProfileSnapshot the dashboard panels render from a fetch result. */
function toSnapshot(p: ProfileData): ProfileSnapshot {
  return {
    displayName: p.displayName,
    username: p.username,
    email: p.email,
    avatarUrl: p.hasAvatar ? p.avatarUrl : null,
    avatarTheme: p.avatarTheme ?? "wine",
    role: p.role,
    // Conveyed grant, so Profile & settings renders the same grant-gated
    // Admin nav as the rest of the shared sidebar (null when not conveyed).
    grant: p.grant ?? null,
    phone: p.phone,
    address: p.address,
    biography: p.biography,
    discoverable: p.discoverable,
    researchNotifications: p.researchNotifications === true,
    deletionRequestedAt: p.deletionRequestedAt,
    deletionDueAt: p.deletionDueAt,
  };
}

/** Resolve a `?notice=` code to the mockup banner sentence (null if unknown). */
function noticeMessage(code: string | null): string | null {
  if (!code) return null;
  const entry = PROFILE_NOTICES[code];
  return entry ? `${entry.title}. ${entry.body}` : null;
}

/** Resolve a `?error=` code to its fixed display copy (never echoes input). */
function errorMessage(code: string | null): string | null {
  if (!code) return null;
  return PROFILE_ERRORS[code] ?? PROFILE_ERRORS.unavailable;
}

function profileRedirect(mode: ShellMode, notice: string, section: DashboardSection): Response {
  return redirectResponse(
    `/wall/profile?section=${encodeURIComponent(section)}&notice=${encodeURIComponent(notice)}`,
    303,
    profileHeaders(mode),
  );
}

interface ProfilePageExtra {
  section?: DashboardSection;
  /** `?notice=` code (mapped to banner copy). */
  notice?: string | null;
  /** `?error=` code (mapped to fixed copy). */
  error?: string | null;
  /** Rendered on the email section after a 202 /email/start. */
  emailPending?: { emailNew: string; pendingToken: string; resendNotice?: string | null } | null;
  /** Values just typed, replayed after a failed POST (never passwords). */
  draft?: Partial<ProfileData>;
  /** Legacy call sites pass these; tolerated, ignored by the dashboard page. */
  mode?: ShellMode;
  owner?: { displayName: string; avatarUrl?: string | null };
}

function profilePage(profile: ProfileData, mode: ShellMode, extra: ProfilePageExtra = {}): string {
  const merged: ProfileData = { ...profile, ...(extra.draft ?? {}) };
  const section = extra.section ?? "profile";
  // A resend hint rides the banner when no canonical ?notice= is present.
  const notice =
    noticeMessage(extra.notice ?? null) ?? extra.emailPending?.resendNotice ?? null;
  return renderDashboardProfilePage(toSnapshot(merged), {
    section,
    notice,
    error: errorMessage(extra.error ?? null),
    emailPending: extra.emailPending ?? null,
  });
}

async function loadProfileOrResponse(
  request: Request,
  env: Env,
  mode: ShellMode,
): Promise<{ profile: ProfileData } | { response: Response }> {
  if (!backendConfigured(env)) {
    return { response: htmlResponse(renderDenyPage("unavailable", mode), 503, profileHeaders(mode)) };
  }
  const result = await fetchProfile(env, request);
  if (result.kind === "anonymous") {
    return { response: redirectResponse("/wall/login", 302, profileHeaders(mode)) };
  }
  if (result.kind === "forbidden") {
    return { response: htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode)) };
  }
  if (result.kind === "unavailable") {
    return { response: htmlResponse(renderDenyPage("unavailable", mode), 503, profileHeaders(mode)) };
  }
  return { profile: result.profile };
}

function profileErrorResponse(
  mode: ShellMode,
  status: number,
  errorCode: string,
  section: DashboardSection,
): Response {
  if (status === 401) return redirectResponse("/wall/login", 302, profileHeaders(mode));
  if (status === 403) {
    return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
  }
  return redirectResponse(
    `/wall/profile?section=${encodeURIComponent(section)}&error=${encodeURIComponent(errorCode)}`,
    303,
    profileHeaders(mode),
  );
}

/** Map a studio profile error code to the page's fixed error string. */
function studioProfileError(code: string): string {
  const map: Record<string, string> = {
    username_unavailable: "username-unavailable",
    invalid_input: "invalid-input",
    rate_limited: "rate-limited",
    password_invalid: "password-invalid",
    confirm_mismatch: "confirm-mismatch",
    invalid_media: "media-invalid",
    payload_too_large: "too-large",
    email_not_configured: "email-unavailable",
    email_send_failed: "email-send-failed",
    unauthorized: "unavailable",
    forbidden: "unavailable",
    unavailable: "unavailable",
  };
  return map[code] ?? "unavailable";
}

/**
 * Build the dashboard-shell user from a role-aware session probe. The shell
 * renders displayName/username/avatar only (email is never shown in the chrome),
 * so `email` is a placeholder here — pages that need the real address use
 * fetchProfile. avatarUrl is the same-origin photo route when a photo exists.
 */
function dashboardUserFromSession(access: {
  role: "OWNER" | "MEMBER";
  displayName: string;
  authorId: string;
  username: string | null;
  hasAvatar: boolean;
  avatarTheme: DashboardUser["avatarTheme"];
  grant: DashboardUser["grant"];
}): DashboardUser {
  return {
    displayName: access.displayName,
    username: access.username,
    email: "",
    avatarUrl: access.hasAvatar && access.authorId ? `/wall/avatar/${access.authorId}` : null,
    avatarTheme: isAvatarTheme(access.avatarTheme) ? access.avatarTheme : "wine",
    role: access.role,
    // Conveyed grant straight from the session DTO (rendering only — legacy
    // OWNER → ADMIN fallback lives in effectiveGrant, design §2).
    grant: access.grant ?? null,
  };
}

async function handleProfilePage(request: Request, env: Env, url: URL, mode: ShellMode): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  const loaded = await loadProfileOrResponse(request, env, mode);
  if ("response" in loaded) return loaded.response;
  return htmlResponse(
    profilePage(loaded.profile, mode, {
      section: parseDashboardSection(url.searchParams.get("section")),
      notice: profileNoticeParam(url),
      error: url.searchParams.get("error"),
    }),
    200,
    profileHeaders(mode),
  );
}

function profileNoticeParam(url: URL): string | null {
  return url.searchParams.get("notice");
}

async function handleProfileFieldsPost(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
  const loaded = await loadProfileOrResponse(request, env, mode);
  if ("response" in loaded) return loaded.response;
  const profile = loaded.profile;
  const { form, tooLarge } = await readForm(request);
  if (!form) {
    return htmlResponse(
      profilePage(profile, mode, { section: "profile", mode, owner: { displayName: profile.displayName }, error: tooLarge ? "too-large" : "invalid-input" }),
      400,
      profileHeaders(mode),
    );
  }

  const displayName = (form.get("displayName") ?? "").trim();
  const username = (form.get("username") ?? "").trim().toLowerCase();
  const phone = (form.get("phone") ?? "").trim();
  const address = (form.get("address") ?? "").trim();
  const biography = (form.get("biography") ?? "").trim();
  const phoneDigits = phone.replace(/[^0-9]/g, "");
  const phoneValid =
    phone === "" || (PHONE_FORMAT_RE.test(phone) && phoneDigits.length >= 5 && phoneDigits.length <= 20);
  const draft = { displayName, username, phone, address, biography };
  if (
    displayName === "" ||
    displayName.length > 100 ||
    !USERNAME_FORMAT_RE.test(username) ||
    !phoneValid ||
    address.length > 200 ||
    biography.length > 4000
  ) {
    return htmlResponse(
      profilePage(profile, mode, { section: "profile", mode, owner: { displayName: profile.displayName }, error: "invalid-input", draft }),
      400,
      profileHeaders(mode),
    );
  }

  try {
    const response = await postProfile(env, request, { displayName, username, phone, address, biography });
    if (response.status === 200) return profileRedirect(mode, "profile-saved", "profile");
    if (response.status === 401) return redirectResponse("/wall/login", 302, profileHeaders(mode));
    if (response.status === 403) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
    const code = await studioErrorCode(response);
    if (response.status === 409) {
      return htmlResponse(
        profilePage(profile, mode, { section: "profile",
          mode,
          owner: { displayName: profile.displayName },
          error: "username-unavailable",
          draft,
        }),
        409,
        profileHeaders(mode),
      );
    }
    return htmlResponse(
      profilePage(profile, mode, { section: "profile",
        mode,
        owner: { displayName: profile.displayName },
        error: studioProfileError(code),
        draft,
      }),
      response.status === 429 ? 429 : 400,
      profileHeaders(mode),
    );
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, profileHeaders(mode));
  }
}

async function handleProfileAvatarUpload(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method === "GET" || request.method === "HEAD") {
    return redirectResponse("/wall/profile#avatar", 302, profileHeaders(mode));
  }
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
  const loaded = await loadProfileOrResponse(request, env, mode);
  if ("response" in loaded) return loaded.response;
  const profile = loaded.profile;
  const renderError = (errorCode: string, status: number): Response =>
    htmlResponse(
      profilePage(profile, mode, { section: "photo", mode, owner: { displayName: profile.displayName }, error: errorCode }),
      status,
      profileHeaders(mode),
    );

  const length = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(length) && length > PROFILE_AVATAR_FORM_MAX_BYTES) {
    return renderError("too-large", 413);
  }
  let file: File | null = null;
  try {
    const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
    if (!contentType.includes("multipart/form-data")) return renderError("media-invalid", 415);
    const data = await request.formData();
    const value = data.get("avatar");
    // Duck-typed File check: the FormData entry is a File exactly when it
    // carries a name and an arrayBuffer() reader (workers-types exposes File
    // as a type only in this compilation mode).
    if (value && typeof value === "object" && typeof (value as File).arrayBuffer === "function") {
      file = value as File;
    }
  } catch {
    return renderError("too-large", 413);
  }
  if (!file) return renderError("media-invalid", 415);
  // The page's script converts any JPEG/PNG/WebP to a <=512 px image in the
  // browser (which strips EXIF): WebP where the browser can encode it, PNG
  // as the Safari/WebKit canvas fallback — both are EXIF-free by construction,
  // so JPEG still never reaches the servers. The declared type must MATCH the
  // magic bytes, checked here AND again on the studio side.
  const declared = file.type;
  if (
    (declared !== "image/webp" && declared !== "image/png") ||
    file.size === 0 ||
    file.size > PROFILE_AVATAR_MAX_BYTES
  ) {
    return renderError(file.size > PROFILE_AVATAR_MAX_BYTES ? "too-large" : "media-invalid", file.size > PROFILE_AVATAR_MAX_BYTES ? 413 : 415);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isWebp =
    bytes.length >= 16 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  const isPng =
    bytes.length >= 16 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  if ((declared === "image/webp" && !isWebp) || (declared === "image/png" && !isPng)) {
    return renderError("media-invalid", 415);
  }

  try {
    const response = await postAvatar(env, request, bytes, declared);
    if (response.status === 200) return profileRedirect(mode, "avatar-saved", "photo");
    if (response.status === 401) return redirectResponse("/wall/login", 302, profileHeaders(mode));
    if (response.status === 403) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
    const code = await studioErrorCode(response);
    return renderError(studioProfileError(code), response.status === 429 ? 429 : 400);
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, profileHeaders(mode));
  }
}

async function handleProfileAvatarDelete(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
  const loaded = await loadProfileOrResponse(request, env, mode);
  if ("response" in loaded) return loaded.response;
  try {
    const response = await deleteAvatar(env, request);
    if (response.status === 200) return profileRedirect(mode, "avatar-removed", "photo");
    if (response.status === 401) return redirectResponse("/wall/login", 302, profileHeaders(mode));
    if (response.status === 403) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
    const code = await studioErrorCode(response);
    return profileErrorResponse(mode, response.status, studioProfileError(code), "photo");
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, profileHeaders(mode));
  }
}

/**
 * GET /wall/avatar/:authorId — avatar bytes through the binding. The studio
 * decides: own avatar always, another author's only when that author is
 * discoverable (default OFF) — otherwise a plain 404, so a non-guessable URL
 * is never a listing and a private photo never leaves the boundary.
 */
async function handleAvatarView(request: Request, env: Env, authorId: string, mode: ShellMode): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  if (!UUID_RE.test(authorId)) return jsonResponse({ error: "not_found" }, 404, PRIVATE_HEADERS);
  if (!backendConfigured(env)) return jsonResponse({ error: "unavailable" }, 503, PRIVATE_HEADERS);
  try {
    const backend = await fetchAvatar(env, request, authorId);
    if (backend.status === 404) return jsonResponse({ error: "not_found" }, 404, PRIVATE_HEADERS);
    if (backend.status !== 200) {
      return jsonResponse({ error: backend.status === 401 ? "not_found" : "unavailable" }, backend.status === 401 ? 404 : 503, PRIVATE_HEADERS);
    }
    const headers = new Headers({
      "Cache-Control": "private, no-store",
      Pragma: "no-cache",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
      "X-Robots-Tag": "noindex, nofollow",
      "Content-Type": backend.headers.get("content-type") ?? "image/webp",
    });
    return new Response(request.method === "HEAD" ? null : backend.body, { status: 200, headers });
  } catch {
    return jsonResponse({ error: "unavailable" }, 503, PRIVATE_HEADERS);
  }
}

async function handleProfilePrivacyPost(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
  const loaded = await loadProfileOrResponse(request, env, mode);
  if ("response" in loaded) return loaded.response;
  const { form } = await readForm(request);
  if (!form) {
    return htmlResponse(
      profilePage(loaded.profile, mode, { section: "privacy", mode, owner: { displayName: loaded.profile.displayName }, error: "invalid-input" }),
      400,
      profileHeaders(mode),
    );
  }
  const discoverable = form.get("discoverable") === "on";
  try {
    const response = await postPrivacy(env, request, discoverable);
    if (response.status === 200) return profileRedirect(mode, "privacy-saved", "privacy");
    if (response.status === 401) return redirectResponse("/wall/login", 302, profileHeaders(mode));
    if (response.status === 403) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
    const code = await studioErrorCode(response);
    return profileErrorResponse(mode, response.status, studioProfileError(code), "privacy");
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, profileHeaders(mode));
  }
}

// POST /wall/profile/avatar-theme — save the chosen initials colour (0021).
// Same-origin + session gate like every profile route; validates the theme
// server-side (fixed code) and PRGs back to the photo section.
async function handleProfileAvatarThemePost(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
  const loaded = await loadProfileOrResponse(request, env, mode);
  if ("response" in loaded) return loaded.response;
  const { form } = await readForm(request);
  if (!form) {
    return htmlResponse(
      profilePage(loaded.profile, mode, { section: "photo", error: "invalid-input" }),
      400,
      profileHeaders(mode),
    );
  }
  const theme = form.get("avatarTheme") ?? "";
  if (!isAvatarTheme(theme)) {
    return htmlResponse(
      profilePage(loaded.profile, mode, { section: "photo", error: "invalid-input" }),
      400,
      profileHeaders(mode),
    );
  }
  try {
    const response = await postAvatarTheme(env, request, theme);
    if (response.status === 200) return profileRedirect(mode, "avatar-theme-saved", "photo");
    if (response.status === 401) return redirectResponse("/wall/login", 302, profileHeaders(mode));
    if (response.status === 403) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
    const code = await studioErrorCode(response);
    return profileErrorResponse(mode, response.status, studioProfileError(code), "photo");
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, profileHeaders(mode));
  }
}

// POST /wall/profile/notifications — research-notifications toggle (0021).
// The checkbox posts when the switch is flipped (JS) or via the fallback save
// button (no JS); absent field = off. PRGs back to the email section.
async function handleProfileNotificationsPost(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
  const loaded = await loadProfileOrResponse(request, env, mode);
  if ("response" in loaded) return loaded.response;
  const { form } = await readForm(request);
  if (!form) {
    return htmlResponse(
      profilePage(loaded.profile, mode, { section: "email", error: "invalid-input" }),
      400,
      profileHeaders(mode),
    );
  }
  const researchNotifications = form.get("researchNotifications") === "on";
  try {
    const response = await postResearchNotifications(env, request, researchNotifications);
    if (response.status === 200) return profileRedirect(mode, "notifications-saved", "email");
    if (response.status === 401) return redirectResponse("/wall/login", 302, profileHeaders(mode));
    if (response.status === 403) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
    const code = await studioErrorCode(response);
    return profileErrorResponse(mode, response.status, studioProfileError(code), "email");
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, profileHeaders(mode));
  }
}

async function handleProfilePasswordPost(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
  const loaded = await loadProfileOrResponse(request, env, mode);
  if ("response" in loaded) return loaded.response;
  const { form } = await readForm(request);
  const fail = (errorCode: string, status = 400): Response =>
    profileErrorResponse(mode, status, errorCode, "password");
  if (!form) return fail("invalid-input");
  const currentPassword = form.get("currentPassword") ?? "";
  const newPassword = form.get("newPassword") ?? "";
  const passwordConfirm = form.get("passwordConfirm") ?? "";
  if (
    currentPassword.length === 0 ||
    currentPassword.length > 128 ||
    newPassword.length < 12 ||
    newPassword.length > 128
  ) {
    return fail("invalid-input");
  }
  if (newPassword !== passwordConfirm) return fail("password-mismatch");
  if (newPassword === currentPassword) return fail("password-same");
  const revokeOtherSessions = form.get("revokeOtherSessions") === "on";
  try {
    const response = await postPasswordChange(env, request, {
      currentPassword,
      newPassword,
      revokeOtherSessions,
    });
    // State-aware notice: the success copy may only claim a sign-out when
    // the member actually asked for one (QA verdict note 1).
    if (response.status === 200) {
      return profileRedirect(
        mode,
        revokeOtherSessions ? "password-updated" : "password-updated-kept",
        "password",
      );
    }
    if (response.status === 401) return redirectResponse("/wall/login", 302, profileHeaders(mode));
    if (response.status === 403) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
    const code = await studioErrorCode(response);
    return fail(studioProfileError(code), response.status === 429 ? 429 : 400);
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, profileHeaders(mode));
  }
}

async function handleProfileEmailStart(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
  const loaded = await loadProfileOrResponse(request, env, mode);
  if ("response" in loaded) return loaded.response;
  const profile = loaded.profile;
  const { form } = await readForm(request);
  if (!form) {
    return htmlResponse(
      profilePage(profile, mode, { section: "email", mode, owner: { displayName: profile.displayName }, error: "invalid-input" }),
      400,
      profileHeaders(mode),
    );
  }
  const emailNew = (form.get("emailNew") ?? "").trim().toLowerCase();
  const password = form.get("password") ?? "";
  if (emailNew.length === 0 || emailNew.length > 254 || !EMAIL_SYNTAX_RE.test(emailNew) || password.length === 0) {
    return htmlResponse(
      profilePage(profile, mode, { section: "email", mode, owner: { displayName: profile.displayName }, error: "invalid-input" }),
      400,
      profileHeaders(mode),
    );
  }
  try {
    const response = await postEmailChangeStart(env, request, { password, emailNew });
    if (response.status === 202) {
      const pendingToken = await studioPendingToken(response);
      if (!pendingToken) {
        return htmlResponse(renderDenyPage("unavailable", mode), 503, profileHeaders(mode));
      }
      return htmlResponse(
        profilePage(profile, mode, { section: "email",
          mode,
          owner: { displayName: profile.displayName },
          notice: "email-code-sent",
          emailPending: { emailNew, pendingToken },
        }),
        200,
        profileHeaders(mode),
      );
    }
    if (response.status === 401) return redirectResponse("/wall/login", 302, profileHeaders(mode));
    if (response.status === 403) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
    const code = await studioErrorCode(response);
    // password_invalid from re-auth is a form error, not a session failure.
    const mapped = code === "password_invalid" ? "password-invalid" : studioProfileError(code);
    return htmlResponse(
      profilePage(profile, mode, { section: "email", mode, owner: { displayName: profile.displayName }, error: mapped }),
      response.status === 429 ? 429 : 400,
      profileHeaders(mode),
    );
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, profileHeaders(mode));
  }
}

async function handleProfileEmailResend(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
  const loaded = await loadProfileOrResponse(request, env, mode);
  if ("response" in loaded) return loaded.response;
  const profile = loaded.profile;
  const { form } = await readForm(request);
  if (!form) {
    return htmlResponse(
      profilePage(profile, mode, { section: "email", mode, owner: { displayName: profile.displayName }, error: "invalid-input" }),
      400,
      profileHeaders(mode),
    );
  }
  const emailNew = (form.get("emailNew") ?? "").trim().toLowerCase();
  const password = form.get("password") ?? "";
  const pendingToken = (form.get("pendingToken") ?? "").trim().toLowerCase();
  const keep = { emailNew, pendingToken };
  if (!PENDING_TOKEN_FORMAT_RE.test(pendingToken) || emailNew === "" || password.length === 0) {
    return htmlResponse(
      profilePage(profile, mode, { section: "email", mode, owner: { displayName: profile.displayName }, error: "invalid-input", emailPending: keep }),
      400,
      profileHeaders(mode),
    );
  }
  try {
    const response = await postEmailChangeResend(env, request, { password, emailNew, pendingToken });
    if (response.status === 202) {
      return htmlResponse(
        profilePage(profile, mode, { section: "email",
          mode,
          owner: { displayName: profile.displayName },
          emailPending: { ...keep, resendNotice: "If that address can receive mail, a new code is on its way (wait up to 60 seconds)." },
        }),
        200,
        profileHeaders(mode),
      );
    }
    if (response.status === 401) return redirectResponse("/wall/login", 302, profileHeaders(mode));
    if (response.status === 403) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
    const code = await studioErrorCode(response);
    const mapped = code === "password_invalid" ? "password-invalid" : studioProfileError(code);
    return htmlResponse(
      profilePage(profile, mode, { section: "email", mode, owner: { displayName: profile.displayName }, error: mapped, emailPending: keep }),
      response.status === 429 ? 429 : 400,
      profileHeaders(mode),
    );
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, profileHeaders(mode));
  }
}

async function handleProfileEmailVerify(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
  const loaded = await loadProfileOrResponse(request, env, mode);
  if ("response" in loaded) return loaded.response;
  const profile = loaded.profile;
  const { form } = await readForm(request);
  if (!form) {
    return htmlResponse(
      profilePage(profile, mode, { section: "email", mode, owner: { displayName: profile.displayName }, error: "invalid-input" }),
      400,
      profileHeaders(mode),
    );
  }
  const emailNew = (form.get("emailNew") ?? "").trim().toLowerCase();
  const pendingToken = (form.get("pendingToken") ?? "").trim().toLowerCase();
  const code = (form.get("code") ?? "").trim().replace(/[\s-]+/g, "");
  const keep = { emailNew, pendingToken };
  const badForm = (): Response =>
    htmlResponse(
      profilePage(profile, mode, { section: "email",
        mode,
        owner: { displayName: profile.displayName },
        error: "email-code-rejected",
        emailPending: keep,
      }),
      400,
      profileHeaders(mode),
    );
  if (!CODE_FORMAT_RE.test(code) || !PENDING_TOKEN_FORMAT_RE.test(pendingToken) || emailNew === "") {
    return badForm();
  }
  try {
    const response = await postEmailChangeVerify(env, request, { emailNew, code, pendingToken });
    if (response.status === 200) return profileRedirect(mode, "email-updated", "email");
    if (response.status === 401) return redirectResponse("/wall/login", 302, profileHeaders(mode));
    if (response.status === 403) return badForm();
    const err = await studioErrorCode(response);
    if (response.status === 429) {
      return htmlResponse(
        profilePage(profile, mode, { section: "email",
          mode,
          owner: { displayName: profile.displayName },
          error: "rate-limited",
          emailPending: keep,
        }),
        429,
        profileHeaders(mode),
      );
    }
    if (response.status >= 500) {
      return htmlResponse(renderDenyPage("unavailable", mode), 503, profileHeaders(mode));
    }
    return htmlResponse(
      profilePage(profile, mode, { section: "email",
        mode,
        owner: { displayName: profile.displayName },
        error: studioProfileError(err),
        emailPending: keep,
      }),
      400,
      profileHeaders(mode),
    );
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, profileHeaders(mode));
  }
}

async function handleProfileDeletePost(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
  const loaded = await loadProfileOrResponse(request, env, mode);
  if ("response" in loaded) return loaded.response;
  const profile = loaded.profile;
  const { form } = await readForm(request);
  if (!form) {
    return htmlResponse(
      profilePage(profile, mode, { section: "delete", mode, owner: { displayName: profile.displayName }, error: "invalid-input" }),
      400,
      profileHeaders(mode),
    );
  }
  const password = form.get("password") ?? "";
  const confirm = (form.get("confirm") ?? "").trim();
  if (password.length === 0 || password.length > 128 || confirm.length === 0 || confirm.length > 60) {
    return htmlResponse(
      profilePage(profile, mode, { section: "delete", mode, owner: { displayName: profile.displayName }, error: "invalid-input" }),
      400,
      profileHeaders(mode),
    );
  }
  try {
    const response = await postDeletionRequest(env, request, { password, confirm });
    if (response.status === 200) return profileRedirect(mode, "deletion-requested", "delete");
    if (response.status === 401) return redirectResponse("/wall/login", 302, profileHeaders(mode));
    if (response.status === 403) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
    const code = await studioErrorCode(response);
    const mapped = code === "password_invalid" ? "password-invalid" : studioProfileError(code);
    return htmlResponse(
      profilePage(profile, mode, { section: "delete", mode, owner: { displayName: profile.displayName }, error: mapped }),
      response.status === 429 ? 429 : 400,
      profileHeaders(mode),
    );
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, profileHeaders(mode));
  }
}

async function handleProfileDeleteCancel(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
  const loaded = await loadProfileOrResponse(request, env, mode);
  if ("response" in loaded) return loaded.response;
  try {
    const response = await postDeletionCancel(env, request);
    if (response.status === 200) return profileRedirect(mode, "deletion-cancelled", "delete");
    if (response.status === 401) return redirectResponse("/wall/login", 302, profileHeaders(mode));
    if (response.status === 403) return htmlResponse(renderDenyPage("forbidden", mode), 403, profileHeaders(mode));
    const code = await studioErrorCode(response);
    return profileErrorResponse(mode, response.status, studioProfileError(code), "delete");
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, profileHeaders(mode));
  }
}

// ---------------------------------------------------------------------------
// Public Research Blog (preview: noindex, SSR no-store — see design.md)
//
// Public headers are distinct from PRIVATE_HEADERS: anonymous, identical for
// every reader, no `private`, no `Vary: Cookie`. Phase 1 serves SSR with
// Cache-Control: no-store; edge/CDN caching is gated on a global revocation
// proof at production cutover (Cloudflare Cache API purge is per-datacenter).
// ---------------------------------------------------------------------------

const PUBLIC_BLOG_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "X-Robots-Tag": "noindex, nofollow",
  // Phase 1 (legacy) hash. Blog HTML goes through publicBlogHeaders(mode)
  // below, which swaps in the v50 shell script hash when the flag is on;
  // JSON/XML/robots keep this constant exactly as Phase 1 served it.
  "Content-Security-Policy":
    "default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-LuVRGmJs5/sUJqUt/rgc0ypG8BOORAkgtJ1VCzMgi28='; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};

/** Phase 1 PUBLIC_BLOG_HEADERS fields with the current mode's script hash. */
function publicBlogHeaders(mode: ShellMode, extraHashes: string[] = []): Record<string, string> {
  return {
    ...PUBLIC_BLOG_HEADERS,
    "Content-Security-Policy": mode === "v50" ? v50Csp(extraHashes) : legacyCsp(),
  };
}

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function blogHtml(html: string, mode: ShellMode, status = 200, extraHashes: string[] = []): Response {
  return new Response(html, {
    status,
    headers: {
      ...publicBlogHeaders(mode, extraHashes),
      "Content-Type": "text/html; charset=utf-8",
    },
  });
}

function parsePageParam(value: string | null): number {
  if (!value || !/^\d{1,5}$/.test(value)) return 1;
  return Math.min(1000, Math.max(1, Number(value)));
}

async function handleBlogList(
  request: Request,
  env: Env,
  url: URL,
  mode: ShellMode,
  active: { category?: string | null; tag?: string | null } = {},
): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PUBLIC_BLOG_HEADERS);
  }
  if (!publicBackendConfigured(env)) return blogHtml(renderBlogErrorPage("unavailable", mode), mode, 503);
  const qRaw = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
  const page = parsePageParam(url.searchParams.get("page"));
  // Filters come from the path (/blog/category/:slug, /blog/tag/:slug) or,
  // for compatibility with plain query links, validated query parameters.
  const queryCategory = url.searchParams.get("category");
  const queryTag = url.searchParams.get("tag");
  const effectiveCategory =
    active.category ?? (queryCategory && SLUG_RE.test(queryCategory) ? queryCategory : null);
  const effectiveTag = active.tag ?? (queryTag && SLUG_RE.test(queryTag) ? queryTag : null);
  const [data, categories, tags] = await Promise.all([
    fetchBlogList(env, {
      page,
      limit: 12,
      category: effectiveCategory,
      tag: effectiveTag,
      q: qRaw || null,
    }),
    fetchCategories(env),
    effectiveTag ? fetchTags(env) : Promise.resolve([]),
  ]);
  if (!data || !categories) return blogHtml(renderBlogErrorPage("unavailable", mode), mode, 503);
  return blogHtml(
    renderBlogListPage(
      {
        data,
        categories,
        activeCategory: effectiveCategory,
        activeTag: effectiveTag,
        tagName: effectiveTag ? (tags ?? []).find((t) => t.slug === effectiveTag)?.name ?? null : null,
      },
      mode,
    ),
    mode,
  );
}

async function handleBlogArticle(
  request: Request,
  env: Env,
  slug: string,
  mode: ShellMode,
  url: URL,
): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PUBLIC_BLOG_HEADERS);
  }
  if (!publicBackendConfigured(env)) return blogHtml(renderBlogErrorPage("unavailable", mode), mode, 503);
  if (slug.length > 100 || !SLUG_RE.test(slug)) return blogHtml(renderBlogErrorPage("not_found", mode), mode, 404);
  // Session probe FIRST when a cookie was sent (zero calls for anonymous
  // readers/crawlers). Signed-in readers get the session-scoped article read
  // (brief discover-sync): public posts read identically to the guest path;
  // a post shared with them (or their own) resolves in the dashboard shell;
  // anyone else's post and every unknown slug answer the same 404 the guest
  // endpoint gives — existence is never leaked and there is no login
  // redirect that would reveal the slug.
  let dashboard: DashboardUser | null = null;
  if (request.headers.get("cookie")) {
    const access = await fetchSession(env, request);
    if (access.kind === "ok") dashboard = dashboardUserFromSession(access);
  }
  const articlePromise = dashboard
    ? fetchMemberArticle(env, request, slug).then((result) => {
        // null = stale session / backend trouble → fall back to the public
        // read (200 for a public post, 404 for a private one the session may
        // no longer see). 404 from the member read is final.
        if (result === null) return fetchBlogArticle(env, slug);
        return result.status === 200 ? { status: 200, data: result.data } : { status: result.status };
      })
    : fetchBlogArticle(env, slug);
  const [result, list, discover] = await Promise.all([
    articlePromise,
    fetchBlogList(env, { page: 1, limit: 24 }),
    discoveryEnabled(env)
      ? fetchDiscover(env, { limit: 24 })
      : Promise.resolve<{ status: number; data?: undefined }>({ status: 0 }),
  ]);
  if (result.status === 404) return blogHtml(renderBlogErrorPage("not_found", mode), mode, 404);
  if (result.status !== 200 || !result.data) return blogHtml(renderBlogErrorPage("unavailable", mode), mode, 503);
  // Related Articles: the other PUBLISHED articles (up to 9 today), with
  // cover thumbnails from the same public discovery feed the Discover page
  // uses — honest API data only, never sample cards, and never another
  // member's shared (non-public) post: related sources stay public-only.
  const covers = new Map<string, string>();
  if (discover.status === 200 && discover.data) {
    for (const item of discover.data.items) {
      if (typeof item.coverMediaId === "string" && item.coverMediaId.length > 0) {
        covers.set(item.slug, item.coverMediaId);
      }
    }
  }
  const related: RelatedArticle[] = (list?.articles ?? [])
    .filter((a) => a.slug !== slug)
    .map((a) => ({ slug: a.slug, title: a.title, excerpt: a.excerpt, coverMediaId: covers.get(a.slug) ?? null }));
  // Signed-in reader → dashboard shell wrapping the SAME article (SEO/JSON-LD
  // unchanged); guest keeps the public shell. Shared (non-public) posts render
  // noindex like every preview page and are only reachable through the
  // session-scoped read above (guest/crawler → 404).
  const html = renderBlogArticlePage(result.data, { mode, origin: url.origin, related, dashboard });
  const hashes = mode === "v50" ? (dashboard ? [DASHBOARD_SCRIPT_HASH, BLOG_SCRIPT_HASH] : [BLOG_SCRIPT_HASH]) : [];
  return blogHtml(html, mode, 200, hashes);
}

async function handleBlogSitemap(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PUBLIC_BLOG_HEADERS);
  }
  if (!publicBackendConfigured(env)) {
    return new Response("unavailable", { status: 503, headers: { ...PUBLIC_BLOG_HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
  }
  const articles = await fetchAllPublicSummaries(env);
  if (!articles) {
    return new Response("unavailable", { status: 503, headers: { ...PUBLIC_BLOG_HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
  }
  const xml = renderSitemapXml(articles);
  return new Response(request.method === "HEAD" ? null : xml, {
    status: 200,
    headers: { ...PUBLIC_BLOG_HEADERS, "Content-Type": "application/xml; charset=utf-8" },
  });
}

function handleRobotsTxt(request: Request): Response {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PUBLIC_BLOG_HEADERS);
  }
  return new Response(request.method === "HEAD" ? null : PREVIEW_ROBOTS_TXT, {
    status: 200,
    headers: { ...PUBLIC_BLOG_HEADERS, "Content-Type": "text/plain; charset=utf-8" },
  });
}

/**
 * Same-origin proxy for the 20 approved community WebP images:
 * `/media/community/<file>` → `https://public-media.essexfr.org/media/
 * astro-public/community/<file>` (bucket `essex-media`).
 *
 * The file name is checked against the fixed 20-file allowlist BEFORE any
 * upstream request is made (no user-controlled upstream path, no open proxy,
 * og cards intentionally not proxied), the upstream response must be 200 +
 * `image/webp`, and the response carries the same hardening headers as
 * handlePublicMedia. Serving these same-origin is what lets the page CSP keep
 * `img-src 'self'` byte-for-byte — no CSP relaxation anywhere.
 */
async function handleCommunityWebp(request: Request, file: string): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PUBLIC_BLOG_HEADERS);
  }
  const notFound = () =>
    jsonResponse({ error: "not_found" }, 404, { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" });
  if (!COMMUNITY_WEBP_ALLOWLIST.has(file)) return notFound();
  try {
    const upstream = await fetch(communityWebpObjectUrl(file), {
      method: "GET",
      headers: { accept: "image/webp,*/*;q=0.8" },
    });
    const contentType = (upstream.headers.get("content-type") ?? "").toLowerCase();
    if (upstream.status === 200 && contentType.startsWith("image/webp")) {
      const headers = new Headers({
        "Cache-Control": "no-store",
        Pragma: "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "X-Robots-Tag": "noindex, nofollow",
      });
      for (const name of ["content-type", "content-length"]) {
        const value = upstream.headers.get(name);
        if (value) headers.set(name, value);
      }
      return new Response(request.method === "HEAD" ? null : upstream.body, { status: 200, headers });
    }
    if (upstream.status === 404) return notFound();
    return jsonResponse({ error: "unavailable" }, 503, { "Cache-Control": "no-store" });
  } catch {
    return jsonResponse({ error: "unavailable" }, 503, { "Cache-Control": "no-store" });
  }
}

async function handlePublicMedia(request: Request, env: Env, mediaId: string): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PUBLIC_BLOG_HEADERS);
  }
  if (!UUID_RE.test(mediaId)) {
    return jsonResponse({ error: "not_found" }, 404, { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" });
  }
  if (!publicBackendConfigured(env)) {
    return jsonResponse({ error: "unavailable" }, 503, { "Cache-Control": "no-store" });
  }
  try {
    // Session-scoped read first when a cookie was sent (brief discover-sync):
    // covers images attached to a post shared with this member; a stale
    // session (401/403) and cookie-less readers fall back to the public
    // gateway, whose membership check (current public revision) is a subset
    // of the member check. 404 passes through — existence stays hidden.
    let backend: Response | null = request.headers.get("cookie")
      ? await fetchMemberMedia(env, request, mediaId)
      : null;
    if (backend === null || backend.status === 401 || backend.status === 403) {
      backend = await fetchPublicMedia(env, mediaId);
    }
    if (backend.status === 200) {
      const headers = new Headers({
        "Cache-Control": "no-store",
        Pragma: "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "X-Robots-Tag": "noindex, nofollow",
      });
      for (const name of ["content-type", "content-length", "content-disposition"]) {
        const value = backend.headers.get(name);
        if (value) headers.set(name, value);
      }
      return new Response(request.method === "HEAD" ? null : backend.body, { status: 200, headers });
    }
    const status = backend.status === 404 ? 404 : 503;
    return jsonResponse({ error: status === 404 ? "not_found" : "unavailable" }, status, {
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    });
  } catch {
    return jsonResponse({ error: "unavailable" }, 503, { "Cache-Control": "no-store" });
  }
}

// ---------------------------------------------------------------------------
// Publishing UI (owner review/preview/visibility) + external submission proxy
// ---------------------------------------------------------------------------

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function redirectArticle(articleId: string, mode: ShellMode, notice?: string | null, error?: string | null): Response {
  const params = new URLSearchParams();
  if (notice) params.set("notice", notice);
  if (error) params.set("error", error);
  const query = params.toString();
  return redirectResponse(`/wall/articles/${articleId}${query ? `?${query}` : ""}`, 303, privateHeaders(mode));
}

async function gateSession(
  env: Env,
  request: Request,
  mode: ShellMode,
): Promise<{ ok: true; owner: WallOwnerSummary } | { ok: false; response: Response }> {
  if (!backendConfigured(env)) {
    return { ok: false, response: htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode)) };
  }
  const session = await checkSession(env, request);
  if (session.kind === "anonymous") return { ok: false, response: redirectResponse("/wall/login", 303, privateHeaders(mode)) };
  if (session.kind === "forbidden") {
    // Contract: a signed-in MEMBER who opens Write/Editor, Import or an article
    // is sent to the truthful member landing (now in the dashboard shell), NOT
    // a bare 403. Every other non-owner account keeps the 403 deny page. This
    // role probe runs only on the forbidden path (rare), so owner pages stay at
    // one session call.
    const access = await fetchSession(env, request);
    if (access.kind === "ok" && access.role === "MEMBER") {
      return { ok: false, response: redirectResponse("/wall/member", 303, privateHeaders(mode)) };
    }
    return { ok: false, response: htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode)) };
  }
  if (session.kind === "unavailable") return { ok: false, response: htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode)) };
  return { ok: true, owner: session.owner };
}

async function handleNewDraft(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method === "GET" || request.method === "HEAD") {
    const gate = await gateSession(env, request, mode);
    if (!gate.ok) return gate.response;
    return htmlResponse(renderNewDraftPage({}, { mode, owner: shellOwnerOf(gate.owner), dashboard: dashboardUserOfOwner(gate.owner) }), 200, dashboardHeaders(mode));
  }
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode));
  const gate = await gateSession(env, request, mode);
  if (!gate.ok) return gate.response;
  const { form, tooLarge } = await readForm(request, 262144);
  if (!form) {
    return htmlResponse(
      renderNewDraftPage({ error: tooLarge ? "payload_too_large" : "invalid_input" }, { mode, owner: shellOwnerOf(gate.owner), dashboard: dashboardUserOfOwner(gate.owner) }),
      tooLarge ? 413 : 400,
      privateHeaders(mode),
    );
  }
  const payload = {
    slug: (form.get("slug") ?? "").trim(),
    title: (form.get("title") ?? "").trim(),
    excerpt: (form.get("excerpt") ?? "").trim() || undefined,
    bodyMarkdown: form.get("bodyMarkdown") ?? "",
  };
  try {
    const response = await researchCall(env, request, "POST", "/api/research/articles", payload);
    if (response.status === 201) {
      const body = (await response.json()) as { data: { articleId: string } };
      return redirectArticle(body.data.articleId, mode, "created");
    }
    if (response.status === 401) return redirectResponse("/wall/login", 303, privateHeaders(mode));
    if (response.status === 503) return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
    const code = await errorCodeOf(response);
    return htmlResponse(renderNewDraftPage({ error: code, values: payload }, { mode, owner: shellOwnerOf(gate.owner), dashboard: dashboardUserOfOwner(gate.owner) }), response.status === 422 || response.status === 409 ? 400 : 400, dashboardHeaders(mode));
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
}

async function handleImport(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method === "GET" || request.method === "HEAD") {
    const gate = await gateSession(env, request, mode);
    if (!gate.ok) return gate.response;
    return htmlResponse(renderImportPage({}, { mode, owner: shellOwnerOf(gate.owner), dashboard: dashboardUserOfOwner(gate.owner) }), 200, dashboardHeaders(mode));
  }
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode));
  const gate = await gateSession(env, request, mode);
  if (!gate.ok) return gate.response;
  const { form, tooLarge } = await readForm(request, 262144);
  if (!form) {
    return htmlResponse(renderImportPage({ error: tooLarge ? "payload_too_large" : "invalid_input" }, { mode, owner: shellOwnerOf(gate.owner), dashboard: dashboardUserOfOwner(gate.owner) }), tooLarge ? 413 : 400, dashboardHeaders(mode));
  }
  const payloadRaw = (form.get("payload") ?? "").trim();
  const fields = {
    externalSubmissionId: (form.get("externalSubmissionId") ?? "").trim(),
    title: (form.get("title") ?? "").trim(),
    summary: (form.get("summary") ?? "").trim(),
    body: form.get("body") ?? "",
  };
  let payload: unknown;
  if (payloadRaw.length > 0) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(payloadRaw);
    } catch {
      return htmlResponse(renderImportPage({ error: "invalid_json", payload: payloadRaw.slice(0, 8000), values: fields }, { mode, owner: shellOwnerOf(gate.owner), dashboard: dashboardUserOfOwner(gate.owner) }), 400, dashboardHeaders(mode));
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return htmlResponse(renderImportPage({ error: "invalid_input", payload: payloadRaw.slice(0, 8000), values: fields }, { mode, owner: shellOwnerOf(gate.owner), dashboard: dashboardUserOfOwner(gate.owner) }), 400, dashboardHeaders(mode));
    }
    payload = parsed;
  } else {
    if (!fields.externalSubmissionId || !fields.title || !fields.body.trim()) {
      return htmlResponse(renderImportPage({ error: "invalid_input", values: fields }, { mode, owner: shellOwnerOf(gate.owner), dashboard: dashboardUserOfOwner(gate.owner) }), 400, dashboardHeaders(mode));
    }
    payload = {
      externalSubmissionId: fields.externalSubmissionId,
      idempotencyKey: fields.externalSubmissionId,
      title: fields.title,
      summary: fields.summary || undefined,
      body: fields.body,
      format: "markdown",
    };
  }
  try {
    const response = await researchCall(env, request, "POST", "/api/research/import", payload);
    if (response.status === 201 || response.status === 200) {
      const body = (await response.json()) as { data?: { articleId?: string } };
      if (body.data?.articleId) return redirectArticle(body.data.articleId, mode, "imported");
      return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
    }
    if (response.status === 401) return redirectResponse("/wall/login", 303, privateHeaders(mode));
    if (response.status >= 500) return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
    const code = await errorCodeOf(response);
    return htmlResponse(
      renderImportPage({ error: code, payload: payloadRaw.slice(0, 8000), values: fields }, { mode, owner: shellOwnerOf(gate.owner), dashboard: dashboardUserOfOwner(gate.owner) }),
      response.status === 409 ? 409 : 400,
      privateHeaders(mode),
    );
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
}

async function handleArticleDetail(request: Request, env: Env, url: URL, articleId: string, mode: ShellMode): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  // Pre-gate bad id: public 404 (no session context yet).
  if (!UUID_RE.test(articleId)) return htmlResponse(renderNotFoundPage({ mode }), 404, privateHeaders(mode));
  const gate = await gateSession(env, request, mode);
  if (!gate.ok) return gate.response;
  const result = await fetchArticle(env, request, articleId);
  if (result.status === 404) return htmlResponse(renderNotFoundPage({ mode, owner: shellOwnerOf(gate.owner) }), 404, privateHeaders(mode));
  if (result.status === 401) return redirectResponse("/wall/login", 303, privateHeaders(mode));
  if (result.status === 403) return htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode));
  if (result.status !== 200 || !result.article) {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  const notice = url.searchParams.get("notice");
  const error = url.searchParams.get("error");
  return htmlResponse(renderArticleDetailPage(result.article, { notice, error, mode, owner: shellOwnerOf(gate.owner), dashboard: dashboardUserOfOwner(gate.owner) }), 200, dashboardHeaders(mode));
}

async function handleArticleAction(
  request: Request,
  env: Env,
  articleId: string,
  action: string,
  mode: ShellMode,
  revisionId?: string,
  citationId?: string,
): Promise<Response> {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode));
  // Pre-gate bad ids: public 404, same as Phase 1.
  if (!UUID_RE.test(articleId) || (revisionId !== undefined && !UUID_RE.test(revisionId)) || (citationId !== undefined && !UUID_RE.test(citationId))) {
    return htmlResponse(renderNotFoundPage({ mode }), 404, privateHeaders(mode));
  }
  const gate = await gateSession(env, request, mode);
  if (!gate.ok) return gate.response;
  const { form, tooLarge } = await readForm(request, 262144);
  if (tooLarge) return redirectArticle(articleId, mode, null, "payload_too_large");

  let path = "";
  let payload: unknown = undefined;
  let notice = "";
  if (action === "submit-review") {
    path = `/api/research/articles/${articleId}/submit-review`;
    notice = "submitted";
  } else if (action === "approve" && revisionId) {
    path = `/api/research/articles/${articleId}/revisions/${revisionId}/approve`;
    payload = { notes: (form?.get("notes") ?? "").trim() || undefined };
    notice = "approved";
  } else if (action === "citation" && revisionId && citationId) {
    const raw = form?.get("publicApproved");
    if (raw !== "true" && raw !== "false") return redirectArticle(articleId, mode, null, "invalid_input");
    path = `/api/research/articles/${articleId}/revisions/${revisionId}/citations/${citationId}/approval`;
    payload = { publicApproved: raw === "true" };
    notice = "citation_approved";
  } else if (action === "publish") {
    if (form?.get("confirm") !== "PUBLISH") return redirectArticle(articleId, mode, null, "invalid_input");
    path = `/api/research/articles/${articleId}/publish`;
    notice = "published";
  } else if (action === "revoke") {
    if (form?.get("confirm") !== "REVOKE") return redirectArticle(articleId, mode, null, "invalid_input");
    path = `/api/research/articles/${articleId}/revoke`;
    notice = "revoked";
  } else if (action === "archive") {
    path = `/api/research/articles/${articleId}/archive`;
    notice = "archived";
  } else if (action === "revisions") {
    if (!form) return redirectArticle(articleId, mode, null, "invalid_input");
    const expectedRaw = form.get("expectedRevisionNo");
    const expected = expectedRaw !== null && expectedRaw !== "" ? Number(expectedRaw) : undefined;
    path = `/api/research/articles/${articleId}/revisions`;
    payload = {
      title: (form.get("title") ?? "").trim(),
      excerpt: (form.get("excerpt") ?? "").trim() || undefined,
      bodyMarkdown: form.get("bodyMarkdown") ?? "",
      expectedRevisionNo: Number.isInteger(expected) ? expected : undefined,
    };
    notice = "revision_added";
  } else {
    return htmlResponse(renderNotFoundPage({ mode }), 404, privateHeaders(mode));
  }

  try {
    const response = await researchCall(env, request, "POST", path, payload);
    if (response.status >= 200 && response.status < 300) return redirectArticle(articleId, mode, notice);
    if (response.status === 401) return redirectResponse("/wall/login", 303, privateHeaders(mode));
    if (response.status === 503) return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
    return redirectArticle(articleId, mode, null, await errorCodeOf(response));
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
}

/**
 * POST /wall/articles/:id/share — the minimal real share action (brief
 * discover-sync): the signed-in author shares THIS article with a member by
 * email through the session-scoped studio endpoint
 * (`POST /api/discover/shares`, cookie forwarded). Studio validates: article
 * belongs to the session author (else 404), recipient is an ACTIVE verified
 * member (else 404 `recipient_not_found`), no self-share (422), no duplicate
 * (409 `already_shared`). Success/error redirects back to the article detail
 * with the shared notice/error banner — no fake button, no local state.
 */
async function handleArticleShare(
  request: Request,
  env: Env,
  articleId: string,
  mode: ShellMode,
): Promise<Response> {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode));
  if (!UUID_RE.test(articleId)) return htmlResponse(renderNotFoundPage({ mode }), 404, privateHeaders(mode));
  const gate = await gateSession(env, request, mode);
  if (!gate.ok) return gate.response;
  const { form, tooLarge } = await readForm(request, 4096);
  if (tooLarge) return redirectArticle(articleId, mode, null, "payload_too_large");
  const recipientEmail = (form?.get("recipientEmail") ?? "").trim();
  if (recipientEmail.length === 0) return redirectArticle(articleId, mode, null, "invalid_input");
  try {
    const response = await callBackend(env, {
      method: "POST",
      path: "/api/discover/shares",
      request,
      json: { articleId, recipientEmail },
    });
    if (response.status >= 200 && response.status < 300) return redirectArticle(articleId, mode, "shared");
    if (response.status === 401) return redirectResponse("/wall/login", 303, privateHeaders(mode));
    if (response.status === 503) return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
    return redirectArticle(articleId, mode, null, await errorCodeOf(response));
  } catch {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
}

async function handleWallMedia(request: Request, env: Env, mediaId: string, mode: ShellMode): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  if (!UUID_RE.test(mediaId)) return jsonResponse({ error: "not_found" }, 404, PRIVATE_HEADERS);
  const gate = await gateSession(env, request, mode);
  if (!gate.ok) return gate.response;
  try {
    const backend = await callBackend(env, { path: `/api/research/media/${mediaId}/content`, request });
    if (backend.status !== 200) {
      const status = backend.status === 404 ? 404 : backend.status === 401 ? 401 : 503;
      return jsonResponse({ error: status === 404 ? "not_found" : "unavailable" }, status, PRIVATE_HEADERS);
    }
    const headers = new Headers(PRIVATE_HEADERS);
    const contentType = backend.headers.get("content-type");
    const disposition = backend.headers.get("content-disposition");
    const length = backend.headers.get("content-length");
    if (contentType) headers.set("Content-Type", contentType);
    if (disposition) headers.set("Content-Disposition", disposition);
    if (length) headers.set("Content-Length", length);
    headers.delete("Content-Security-Policy");
    return new Response(backend.body, { status: 200, headers });
  } catch {
    return jsonResponse({ error: "unavailable" }, 503, PRIVATE_HEADERS);
  }
}

/** Public service-to-service ingress for scoped submissions (change 3 wires Muse). */
async function handleSubmissionProxy(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!backendConfigured(env)) return jsonResponse({ error: "unavailable" }, 503, PRIVATE_HEADERS);
  const authorization = request.headers.get("authorization");
  if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) {
    return jsonResponse({ error: "unauthorized" }, 401, PRIVATE_HEADERS);
  }
  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.includes("application/json")) {
    return jsonResponse({ error: "unsupported_media_type" }, 415, PRIVATE_HEADERS);
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).length > 262144) {
    return jsonResponse({ error: "payload_too_large" }, 413, PRIVATE_HEADERS);
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400, PRIVATE_HEADERS);
  }
  try {
    const backend = await proxySubmission(env, request, body, authorization);
    const headers = new Headers(PRIVATE_HEADERS);
    headers.set("Content-Type", "application/json; charset=utf-8");
    return new Response(await backend.text(), { status: backend.status, headers });
  } catch {
    return jsonResponse({ error: "unavailable" }, 503, PRIVATE_HEADERS);
  }
}

// ---------------------------------------------------------------------------
// /community (+ /community/*) — V50-01 routing foundation (design §5) plus the
// V50-02 Discover feed (design §4.2, spec V502-R6/R8/R11).
// v50 only: with V50_SHELL=off every /community* path falls through to the
// final Phase 1 JSON 404 below; with V50_DISCOVERY=off /community serves the
// kept V50-01 hero/live-links view (shared shell + menubar CSP).
// ---------------------------------------------------------------------------

async function handleCommunity(request: Request, env: Env, wallPath: string, mode: ShellMode): Promise<Response> {
  // GET/HEAD only, otherwise 405 JSON (Phase 1 JSON shape).
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, privateHeaders(mode));
  }
  // wallPath is already trailing-slash normalised ("/community/" -> "/community").
  const segments = wallPath.split("/").filter(Boolean).slice(1); // drop "community"
  const route = resolveCommunityRoute(segments);
  if (!route || !route.available) {
    // Unknown or declared-but-unavailable destination: shared 404 shell page
    // (shared shell + menubar scripts/CSP, as on the V50-01 shell pages).
    return htmlResponse(renderCommunityNotFoundPage(wallPath), 404, privateHeaders(mode));
  }
  const hasCookie = request.headers.get("cookie") !== null;

  // Rollback (V502-R11): discovery off serves the V50-01 page byte-for-byte,
  // with no discovery calls and the shared shell + menubar CSP. That page shows an
  // owner profile chip, so it resolves owner data here — only on this path.
  if (!discoveryEnabled(env)) {
    let owner: WallOwnerSummary | null = null;
    if (hasCookie) {
      const session = await checkSession(env, request);
      owner = session.kind === "ok" ? session.owner : null;
    }
    return htmlResponse(renderCommunityRollbackPage({ owner }), 200, privateHeaders(mode));
  }

  const url = new URL(request.url);
  const parsed = readCommunityCriteria(url.searchParams);
  // Legacy GET/HEAD kind+facet → 301 canonical Location BEFORE any session or
  // discovery call (cheap, works without JavaScript; no backend/session call).
  if (parsed.status === "redirect") {
    return redirectResponse(parsed.location, 301, privateHeaders(mode));
  }

  // Resolve the signed-in user ONLY when a cookie was sent (no cookie = zero
  // session calls); any backend failure renders anonymously — never a fake
  // person. fetchSession is role-aware (OWNER + MEMBER) and yields every field
  // the dashboard shell needs in this ONE call (contract: least backend calls).
  let dashboardUser: DashboardUser | null = null;
  if (hasCookie) {
    const access = await fetchSession(env, request);
    if (access.kind === "ok") dashboardUser = dashboardUserFromSession(access);
  }

  // Guests (no valid session) get the approved guest Discover page: a
  // standalone document (no app sidebar) that ships the shared Menubar v11
  // script before </body> and GUEST_SCRIPT in <head>, so its CSP lists the
  // menubar + guest hashes plus connect-src 'self' for the same-origin
  // discovery fetch.
  // Signed-in members/owners get the SAME Discover page (same hero, search,
  // chips, cards — renderDiscoverMain + GUEST_CSS + GUEST_SCRIPT) wrapped in
  // the DASHBOARD shell: the sidebar/mobile drawer is the only difference
  // plus no Sign in / Create account (brief discover-sync 2026-12-28).
  const guest = dashboardUser === null;
  const feedHeaders: Record<string, string> = guest
    ? {
        ...privateHeaders(mode),
        // + the shared menubar v11 script (both pages render it).
        "Content-Security-Policy": cspHeaderHashes(
          [MENUBAR_SCRIPT_HASH, GUEST_SCRIPT_HASH],
          { connectSelf: true },
        ),
      }
    : {
        ...privateHeaders(mode),
        // connect-src 'self' lets the (shared) Discover script fetch the
        // same-origin proxy; hashes cover the dashboard shell script + the
        // shared menubar v11 script + the shared guest/Discover client script.
        "Content-Security-Policy": cspHeaderHashes(
          [DASHBOARD_SCRIPT_HASH, MENUBAR_SCRIPT_HASH, GUEST_SCRIPT_HASH],
          { connectSelf: true },
        ),
      };
  const renderFeed = (view: DiscoverView): string =>
    guest
      ? renderGuestCommunityPage({ view, origin: url.origin })
      : renderCommunityPage({ view, dashboard: dashboardUser });
  if (parsed.status === "invalid") {
    // Local validation failure: 422 with the real input error state, no
    // backend call, no fabricated cards.
    const view: DiscoverView = {
      ...EMPTY_DISCOVER_VIEW,
      error: { kind: "input" },
    };
    return htmlResponse(renderFeed(view), 422, feedHeaders);
  }

  const criteria = parsed.criteria;
  const query = {
    q: criteria.q,
    facets: criteria.facets,
    kinds: criteria.kinds,
    sort: criteria.sort,
    cursor: criteria.cursor ?? null,
    limit: 12,
  };
  // Signed-in reads the session-scoped feed (public + posts shared with this
  // member, brief discover-sync); guests keep the cookie-free public call.
  // A 401/403 from the member read means the session the route just probed
  // went stale mid-request — fall back to the honest public feed rather than
  // failing the page.
  const discoverPromise = guest
    ? fetchDiscover(env, query)
    : fetchMemberDiscover(env, request, query).then((result) =>
        result.status === 401 || result.status === 403
          ? fetchDiscover(env, query)
          : result,
      );
  const discover = await discoverPromise;

  let status = 200;
  let error: DiscoverView["error"] = null;
  let items: DiscoverItem[] = [];
  let nextCursor: string | null = null;
  let total: number | null = null;
  let facetCounts: DiscoverFacetCount[] = [];
  let facetCountsFiltered = false;
  if (discover.status === 200 && discover.data) {
    const data = discover.data;
    items = Array.isArray(data.items) ? data.items : [];
    nextCursor = data.nextCursor ?? null;
    total = typeof data.total === "number" ? data.total : null;
    if (Array.isArray(data.facets)) {
      // First-page API facets: complete visible vocabulary with disjunctive
      // filtered counts (spec DQC-5).
      facetCounts = data.facets
        .filter((entry) => entry && typeof entry.slug === "string")
        .map((entry) => ({
          kind: entry.kind,
          slug: entry.slug,
          label: typeof entry.label === "string" ? entry.label : entry.slug,
          count: typeof entry.count === "number" ? entry.count : 0,
        }));
      facetCountsFiltered = true;
    } else {
      // Older backend without `facets`: fetch all five vocabularies in
      // parallel, show options with vocabulary counts but no filtered counts.
      const vocabularies = await Promise.all(
        FACET_KINDS.map((kind) => fetchPublicFacets(env, kind)),
      );
      const seen = new Set<string>();
      const fallback: DiscoverFacetCount[] = [];
      for (let index = 0; index < FACET_KINDS.length; index += 1) {
        const kind = FACET_KINDS[index];
        const vocabulary = vocabularies[index];
        if (!Array.isArray(vocabulary)) continue;
        for (const facet of vocabulary) {
          if (!facet || typeof facet.slug !== "string") continue;
          const entryKind =
            typeof facet.kind === "string" && facet.kind !== "" ? facet.kind : kind;
          const key = `${entryKind}:${facet.slug}`;
          if (seen.has(key)) continue;
          seen.add(key);
          fallback.push({
            kind: entryKind,
            slug: facet.slug,
            label: typeof facet.label === "string" ? facet.label : facet.slug,
            count: typeof facet.count === "number" ? facet.count : 0,
          });
        }
      }
      facetCounts = fallback;
      facetCountsFiltered = false;
    }
  } else if (discover.status === 400) {
    error = { kind: "cursor" };
    status = 400;
  } else if (discover.status === 422) {
    error = { kind: "input" };
    status = 422;
  } else {
    // Backend failure or binding unconfigured: honest 503 error state.
    error = { kind: "unavailable" };
    status = 503;
  }

  // Real THEME facets for the existing Themes menu, derived from the first
  // page facet vocabulary (or the THEME fallback vocabulary).
  const themeFacets = facetCounts
    .filter((entry) => entry.kind === "THEME")
    .map((entry) => ({
      kind: "THEME",
      slug: entry.slug,
      label: entry.label,
      count: entry.count,
    }));

  // Legacy single-filter projection for the shared fragment: first canonical
  // facet, else the kind-only flag.
  const facetList = canonicalFacetList(criteria.facets);
  const firstKind =
    facetList.length > 0 ? facetList[0].kind : (firstKindOnly(criteria.kinds) ?? null);
  const legacyKind = firstKind;
  const legacyFacet = firstKind ? (criteria.facets?.[firstKind] ?? null) : null;

  const view: DiscoverView = {
    q: criteria.q,
    kind: legacyKind,
    facet: legacyFacet,
    cursor: criteria.cursor ?? null,
    items,
    nextCursor,
    themeFacets,
    error,
    sort: criteria.sort,
    facets: criteria.facets,
    kinds: criteria.kinds,
    total,
    facetCounts,
    facetCountsFiltered,
  };
  return htmlResponse(renderFeed(view), status, feedHeaders);
}

// ---------------------------------------------------------------------------
// Discovery JSON proxies (V502-R8 + brief discover-sync): GET|HEAD
//   /api/public/discover, /api/public/facets  — cookie-free public reads, one
//     binding call with the internal secret and allowlisted query params, no
//     client headers forwarded (unchanged);
//   /api/discover  — the path the shared client script calls. With no session
//     cookie it is rewritten to /api/public/discover server-side (guests get
//     the exact public feed). With a session cookie the reader's cookie IS
//     forwarded (only this route ever forwards it) so the studio can resolve
//     the session and return the member feed — public + posts shared with
//     this member; a stale session (401/403) falls back to the public feed.
// Backend 200/400/404/422 pass through; anything else (and any throw) maps
// to 503; unconfigured binding answers 503 without calling. Off / legacy
// paths fall through to the Phase 1 JSON 404 at the bottom of handleRequest.
// ---------------------------------------------------------------------------

const DISCOVER_PROXY_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store",
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "X-Robots-Tag": "noindex, nofollow",
};

const DISCOVER_JSON_TYPE = "application/json; charset=utf-8";

function discoverJson(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...DISCOVER_PROXY_HEADERS, "Content-Type": DISCOVER_JSON_TYPE },
  });
}

async function handleDiscoverProxy(request: Request, env: Env, url: URL): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return discoverJson({ error: { code: "method_not_allowed", message: "Method not allowed." } }, 405);
  }
  if (!publicDiscoverConfigured(env) || !env.EDITORIAL_STUDIO || !env.INTERNAL_BINDING_SECRET) {
    return discoverJson({ error: { code: "unavailable", message: "Search is temporarily unavailable." } }, 503);
  }
  // Session-scoped member SUB-paths (discover-sync): /api/discover/articles/
  // and /api/discover/media/ are forwarded verbatim with the reader's cookie
  // when present. Statuses pass through honestly — 401 (no/stale session) and
  // 403 reach the client unchanged so the permission matrix is observable;
  // anything else maps to 503 like every other proxy path. POST (share
  // creation) is never proxied to the browser: the UI posts through
  // /wall/articles/:id/share, which is same-origin-checked server-side.
  if (url.pathname.startsWith("/api/discover/")) {
    try {
      const headers = new Headers();
      headers.set("x-internal-secret", env.INTERNAL_BINDING_SECRET);
      headers.set("accept", "application/json");
      const cookie = request.headers.get("cookie");
      if (cookie) headers.set("cookie", cookie);
      const backend = await env.EDITORIAL_STUDIO.fetch(
        new Request(`https://editorial-studio.internal${url.pathname}`, { method: "GET", headers }),
      );
      if ([200, 400, 401, 403, 404, 422].includes(backend.status)) {
        // Relay the backend's own content type (JSON answers AND media bytes:
        // the media sub-path streams image/* through here) plus the framing
        // headers; never buffer images as text.
        const headers: Record<string, string> = { ...DISCOVER_PROXY_HEADERS };
        const backendType = backend.headers.get("content-type") ?? "";
        // JSON answers keep the proxy's canonical charset-ful type; anything
        // else (image/* media bytes) relays verbatim.
        headers["Content-Type"] = backendType.startsWith("application/json")
          ? DISCOVER_JSON_TYPE
          : backendType || DISCOVER_JSON_TYPE;
        for (const name of ["content-length", "content-disposition"]) {
          const value = backend.headers.get(name);
          if (value) headers[name] = value;
        }
        return new Response(backend.status === 204 ? null : backend.body, {
          status: backend.status,
          headers,
        });
      }
      return discoverJson({ error: { code: "unavailable", message: "Search is temporarily unavailable." } }, 503);
    } catch {
      return discoverJson({ error: { code: "unavailable", message: "Search is temporarily unavailable." } }, 503);
    }
  }
  // Allowlist + validation helper from src/discovery/proxy.ts (Agent 4's
  // frozen interface): repeated `facet` values and duplicate scalars are
  // preserved so the backend can reject malformed lists/duplicates honestly;
  // unknown params are dropped; over-long values keep today's 400/422.
  const filtered = filterDiscoverProxyParams(url.pathname, url.searchParams);
  if (!filtered.ok) {
    return filtered.code === "invalid_cursor"
      ? discoverJson({ error: { code: "invalid_cursor", message: "Invalid cursor." } }, 400)
      : discoverJson({ error: { code: "invalid_input", message: "Invalid input." } }, 422);
  }
  const qs = filtered.params.toString();
  // Member path: with a session cookie the cookie is forwarded (the ONLY
  // route that forwards it) so the studio returns public + shared-with-me;
  // cookie-less (guests, expired sessions) it is rewritten to the public
  // endpoint — byte-identical to the guest feed.
  const clientCookie = request.headers.get("cookie");
  let pathname = url.pathname;
  if (pathname === "/api/discover" && !clientCookie) pathname = "/api/public/discover";
  const path = `${pathname}${qs ? `?${qs}` : ""}`;
  try {
    // Like blog/api publicCall: internal secret + accept only; never forward
    // the client's origin or authorization. The cookie is forwarded ONLY for
    // the member path above, and only when actually present.
    const headers = new Headers();
    headers.set("x-internal-secret", env.INTERNAL_BINDING_SECRET);
    headers.set("accept", "application/json");
    if (pathname === "/api/discover" && clientCookie) headers.set("cookie", clientCookie);
    let backend = await env.EDITORIAL_STUDIO.fetch(
      new Request(`https://editorial-studio.internal${path}`, { method: "GET", headers }),
    );
    // Stale session (the route-level session probe and the studio's own
    // resolution raced): fall back to the public feed instead of erroring.
    if (pathname === "/api/discover" && (backend.status === 401 || backend.status === 403)) {
      const publicPath = `/api/public/discover${qs ? `?${qs}` : ""}`;
      const publicHeaders = new Headers();
      publicHeaders.set("x-internal-secret", env.INTERNAL_BINDING_SECRET);
      publicHeaders.set("accept", "application/json");
      backend = await env.EDITORIAL_STUDIO.fetch(
        new Request(`https://editorial-studio.internal${publicPath}`, { method: "GET", headers: publicHeaders }),
      );
    }
    if (backend.status === 200 || backend.status === 400 || backend.status === 404 || backend.status === 422) {
      const body = await backend.text();
      // Phase 1 semantics: HEAD carries the same body as GET.
      return new Response(body, {
        status: backend.status,
        headers: { ...DISCOVER_PROXY_HEADERS, "Content-Type": DISCOVER_JSON_TYPE },
      });
    }
    return discoverJson({ error: { code: "unavailable", message: "Search is temporarily unavailable." } }, 503);
  } catch {
    return discoverJson({ error: { code: "unavailable", message: "Search is temporarily unavailable." } }, 503);
  }
}

/* -------------------------------------------------------------------------
 * V50-04 Write/Editor — /editor page + /api/editor same-origin proxy.
 *
 * Both surfaces exist ONLY while V50_EDITOR trims/lowercases to exactly "on"
 * (and the v50 shell is active); otherwise they fall through to the Phase 1
 * JSON 404 below — the rollback path from the design's rollout section.
 * Legacy and Discover CSP headers stay byte-identical: the editor delta is
 * served only by editorHeaders() on /editor/* pages.
 * ---------------------------------------------------------------------- */

const EDITOR_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Contract: request 512 KiB JSON / 10 MiB media (+128 KiB multipart room). */
const EDITOR_JSON_MAX_BYTES = 512 * 1024;
const EDITOR_MEDIA_MAX_BYTES = 10 * 1024 * 1024 + 131072;
/** If-Match + the x-media-* upload attribution headers (design proxy rules). */
const EDITOR_FORWARD_HEADERS = [
  "if-match",
  "x-media-alt",
  "x-media-title",
  "x-media-creator",
  "x-media-credit",
  "x-media-licence",
  "x-media-source-url",
  "x-media-filename",
] as const;

function editorEnabled(env: Env): boolean {
  const raw = (env as { V50_EDITOR?: unknown }).V50_EDITOR;
  return typeof raw === "string" && raw.trim().toLowerCase() === "on";
}

/** Private + noindex + the exact Gate 0 editor CSP delta. */
function editorHeaders(): Record<string, string> {
  return { ...PRIVATE_HEADERS, "Content-Security-Policy": editorCsp() };
}

function editorEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function editorHtml(title: string, message: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${editorEscape(title)}</title>
</head>
<body>
<main>
<h1>${editorEscape(title)}</h1>
<p>${editorEscape(message)}</p>
<p><a href="/wall">Back to My research</a></p>
</main>
</body>
</html>`;
}

/**
 * Studio envelope → client body (contract-handoff error example is FLAT):
 * `{"data": X}` unwraps to X, `{"error": {…}}` unwraps to the error object.
 * Status, ETag and Retry-After are relayed verbatim.
 */
function unwrapEditorJson(text: string): string {
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const keys = Object.keys(parsed);
      if (keys.length === 1 && keys[0] === "data") return JSON.stringify(parsed.data);
      if (keys.length === 1 && keys[0] === "error" && parsed.error && typeof parsed.error === "object") {
        return JSON.stringify(parsed.error);
      }
    }
  } catch {
    /* not JSON — pass through untouched */
  }
  return text;
}

async function handleEditorProxy(request: Request, env: Env, url: URL): Promise<Response> {
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "POST" && method !== "PUT" && method !== "DELETE") {
    return jsonResponse({ code: "method_not_allowed", message: "Method not allowed." }, 405, PRIVATE_HEADERS);
  }
  // Same-Origin verification on every mutation (design): browsers always
  // send Origin on POST/PUT/DELETE; a missing or foreign Origin never
  // reaches the studio binding.
  if (method !== "GET") {
    const origin = request.headers.get("origin");
    if (!origin || origin !== url.origin) {
      return jsonResponse({ code: "forbidden", message: "Cross-origin request rejected." }, 403, PRIVATE_HEADERS);
    }
  }
  const contentType = request.headers.get("content-type") ?? "";
  let rawBody: Uint8Array | undefined;
  if (method === "POST" || method === "PUT") {
    const declared = Number(request.headers.get("content-length") ?? "0");
    const hasBody = contentType !== "" || (Number.isFinite(declared) && declared > 0);
    if (hasBody) {
      const lower = contentType.toLowerCase();
      let cap: number;
      if (lower.includes("application/json")) cap = EDITOR_JSON_MAX_BYTES;
      else if (lower.includes("multipart/form-data")) cap = EDITOR_MEDIA_MAX_BYTES;
      else {
        return jsonResponse(
          { code: "unsupported_media_type", message: "Unsupported content type." },
          415,
          PRIVATE_HEADERS,
        );
      }
      if (Number.isFinite(declared) && declared > cap) {
        return jsonResponse({ code: "payload_too_large", message: "Request body is too large." }, 413, PRIVATE_HEADERS);
      }
      rawBody = new Uint8Array(await request.arrayBuffer());
      if (rawBody.byteLength > cap) {
        return jsonResponse({ code: "payload_too_large", message: "Request body is too large." }, 413, PRIVATE_HEADERS);
      }
    }
  }
  // Phase 8: preview / SEO check / export share the proxy's same-origin and
  // body-cap gates, then render through the platform reader pipeline before
  // answering the browser (studio stays the validation + conversion authority).
  const publishing = await handleEditorPublishingRoute(request, env, url, rawBody, contentType);
  if (publishing) return publishing;
  let backend: Response;
  try {
    backend = await callBackend(env, {
      method,
      path: `/api/editor${url.pathname.slice("/api/editor".length)}${url.search}`,
      request,
      rawBody,
      contentType: rawBody !== undefined ? contentType : undefined,
      origin: request.headers.get("origin"),
      forwardHeaders: EDITOR_FORWARD_HEADERS,
    });
  } catch {
    return jsonResponse({ code: "unavailable", message: "Service temporarily unavailable." }, 503, PRIVATE_HEADERS);
  }
  const status = backend.status;
  const headers = new Headers();
  for (const [key, value] of Object.entries(PRIVATE_HEADERS)) headers.set(key, value);
  for (const name of ["etag", "retry-after"]) {
    const value = backend.headers.get(name);
    if (value) headers.set(name, value);
  }
  const backendType = backend.headers.get("content-type") ?? "";
  if (backendType.toLowerCase().includes("application/json")) {
    headers.set("Content-Type", "application/json; charset=utf-8");
    return new Response(unwrapEditorJson(await backend.text()), { status, headers });
  }
  // Raw media bytes (GET /api/editor/media/:id) stream through untouched.
  if (backendType) headers.set("Content-Type", backendType);
  headers.set("X-Content-Type-Options", "nosniff");
  return new Response(backend.body, { status, headers });
}

const EDITOR_PUBLISHING_RE =
  /^\/api\/editor\/articles\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/(preview|seo-check|export)$/i;

/**
 * Phase 8 — POST /api/editor/articles/:id/{preview,seo-check,export}?format=…
 *
 * Same-origin + method + body-cap checks have already run in
 * handleEditorProxy before this point. The current working-copy snapshot is
 * forwarded to studio (which validates it with validateEditable, checks
 * author/OWNER access and returns the reader projection or SEO report). This
 * Worker then renders the real reader output (`renderMarkdown` +
 * `renderCitations`) or the export document. No state is written anywhere.
 */
async function handleEditorPublishingRoute(
  request: Request,
  env: Env,
  url: URL,
  rawBody: Uint8Array | undefined,
  contentType: string,
): Promise<Response | null> {
  const match = EDITOR_PUBLISHING_RE.exec(url.pathname);
  if (!match) return null;
  const method = request.method.toUpperCase();
  if (method !== "POST") {
    return jsonResponse({ code: "method_not_allowed", message: "Method not allowed." }, 405, PRIVATE_HEADERS);
  }
  const articleId = match[1].toLowerCase();
  const action = match[2].toLowerCase() as "preview" | "seo-check" | "export";
  let format: ExportFormat = "html";
  if (action === "export") {
    const rawFormat = url.searchParams.get("format") ?? "html";
    if (!isExportFormat(rawFormat)) {
      return jsonResponse(
        { code: "invalid_input", message: "format must be html, markdown or print." },
        422,
        PRIVATE_HEADERS,
      );
    }
    format = rawFormat;
  }
  if (rawBody === undefined || rawBody.byteLength === 0) {
    return jsonResponse({ code: "invalid_input", message: "A working-copy snapshot is required." }, 422, PRIVATE_HEADERS);
  }
  let backend: Response;
  try {
    backend = await callBackend(env, {
      method: "POST",
      path: `/api/editor/articles/${articleId}/${action}`,
      request,
      rawBody,
      contentType,
      origin: request.headers.get("origin"),
    });
  } catch {
    return jsonResponse({ code: "unavailable", message: "Service temporarily unavailable." }, 503, PRIVATE_HEADERS);
  }
  if (backend.status !== 200) {
    const headers = new Headers();
    for (const [key, value] of Object.entries(PRIVATE_HEADERS)) headers.set(key, value);
    const retryAfter = backend.headers.get("retry-after");
    if (retryAfter) headers.set("Retry-After", retryAfter);
    headers.set("Content-Type", "application/json; charset=utf-8");
    return new Response(unwrapEditorJson(await backend.text()), { status: backend.status, headers });
  }
  let payload: unknown;
  try {
    const parsed = (await backend.json()) as { data?: unknown };
    payload = parsed.data;
  } catch {
    payload = undefined;
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return jsonResponse({ code: "unavailable", message: "Service temporarily unavailable." }, 503, PRIVATE_HEADERS);
  }
  if (action === "seo-check") {
    const report = payload as { seo?: unknown; version?: unknown };
    if (!report.seo) {
      return jsonResponse({ code: "unavailable", message: "Service temporarily unavailable." }, 503, PRIVATE_HEADERS);
    }
    return jsonResponse(
      { seo: report.seo, version: typeof report.version === "number" ? report.version : 0 },
      200,
      PRIVATE_HEADERS,
    );
  }
  const projection = payload as PreviewPayload;
  if (action === "preview") {
    return jsonResponse(buildPreviewResponse(projection), 200, PRIVATE_HEADERS);
  }
  return jsonResponse(buildExportResult(projection, format), 200, PRIVATE_HEADERS);
}

/** Loose shape of the studio GET editor DTO (frozen in contract-handoff). */
interface EditorDtoLike {
  articleId?: string;
  slug?: string;
  version?: number;
  savedAt?: string;
  title?: string;
  summary?: string;
  seoDescription?: string;
  document?: EditorModel["document"];
  sources?: EditorModel["sources"];
  images?: EditorModel["images"];
  terms?: EditorModel["terms"];
  facetIds?: string[];
  categoryIds?: string[];
  tags?: string[];
  coverMediaId?: string | null;
  requestedVisibility?: EditorModel["requestedVisibility"];
  visibility?: EditorModel["visibility"];
  status?: EditorModel["status"];
  checklist?: EditorModel["checklist"];
  byline?: EditorModel["byline"];
  /** V50-04 fix round 2 (D3): a revision is waiting for OWNER approval. */
  hasPendingRevision?: boolean;
}

async function handleEditorPage(
  request: Request,
  env: Env,
  wallPath: string,
  mode: ShellMode,
  url: URL,
): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, editorHeaders());
  }
  if (!backendConfigured(env)) {
    return htmlResponse(
      editorHtml("Temporarily unavailable", "The editor service is not available right now."),
      503,
      editorHeaders(),
    );
  }
  const access = await fetchSession(env, request);
  if (access.kind === "anonymous") return redirectResponse("/wall/login", 302, privateHeaders(mode));
  if (access.kind === "forbidden") {
    return htmlResponse(editorHtml("Access denied", "This account cannot use the editor."), 403, editorHeaders());
  }
  if (access.kind === "unavailable") {
    return htmlResponse(
      editorHtml("Temporarily unavailable", "Your session could not be verified right now."),
      503,
      editorHeaders(),
    );
  }
  const dashboard = dashboardUserFromSession(access);

  const parts = wallPath.split("/").filter(Boolean); // ["editor", ":id"?]

  // GET /editor — Write nav entry: reuse the newest empty draft (a reload or
  // a stray prefetch must not litter the library) or create one, then land on
  // the real editor. Empty drafts are visible only in the author's library.
  if (parts.length === 1) {
    const listRes = await callBackend(env, { path: "/api/editor/articles", request });
    if (listRes.status === 200) {
      const body = (await listRes.json()) as {
        data?: { articles?: Array<{ articleId: string; title: string; status: string; hasRevision: boolean }> };
      };
      const articles = body.data?.articles ?? [];
      const empty = articles.find(
        (article) =>
          article.status === "DRAFT" &&
          article.hasRevision === false &&
          (article.title ?? "").trim() === "",
      );
      if (empty) return redirectResponse(`/editor/${empty.articleId}`, 302, privateHeaders(mode));
    } else if (listRes.status === 401) {
      return redirectResponse("/wall/login", 302, privateHeaders(mode));
    }
    const createRes = await callBackend(env, {
      method: "POST",
      path: "/api/editor/articles",
      json: {},
      request,
      origin: url.origin,
    });
    if (createRes.status === 201) {
      const body = (await createRes.json()) as { data?: { articleId?: string } };
      const articleId = body.data?.articleId;
      if (articleId && EDITOR_UUID_RE.test(articleId)) {
        return redirectResponse(`/editor/${articleId}`, 303, privateHeaders(mode));
      }
    }
    return htmlResponse(
      editorHtml("Could not start a new article", "Please try again in a moment."),
      503,
      editorHeaders(),
    );
  }

  // GET /editor/:articleId — the editor page itself.
  const articleId = parts[1];
  if (parts.length !== 2 || !EDITOR_UUID_RE.test(articleId)) {
    return htmlResponse(editorHtml("Not found", "That article does not exist."), 404, editorHeaders());
  }
  const [dtoRes, sharesRes, facetsRes, audienceRes] = await Promise.all([
    callBackend(env, { path: `/api/editor/articles/${articleId}`, request }),
    callBackend(env, { path: `/api/editor/articles/${articleId}/shares`, request }),
    callBackend(env, { path: "/api/editor/facets", request }),
    callBackend(env, { path: `/api/editor/articles/${articleId}/audience`, request }),
  ]);
  if (dtoRes.status === 401) return redirectResponse("/wall/login", 302, privateHeaders(mode));
  if (dtoRes.status === 404) {
    return htmlResponse(editorHtml("Not found", "That article does not exist."), 404, editorHeaders());
  }
  if (dtoRes.status === 403) {
    return htmlResponse(editorHtml("Access denied", "You cannot open this article."), 403, editorHeaders());
  }
  if (dtoRes.status !== 200) {
    return htmlResponse(
      editorHtml("Temporarily unavailable", "The article could not be loaded right now."),
      503,
      editorHeaders(),
    );
  }
  const dtoBody = (await dtoRes.json()) as { data?: EditorDtoLike };
  const data = dtoBody.data;
  if (!data || typeof data.articleId !== "string" || typeof data.version !== "number") {
    return htmlResponse(
      editorHtml("Temporarily unavailable", "The article could not be loaded right now."),
      503,
      editorHeaders(),
    );
  }
  // Shares + facets are enhancements: a hiccup renders empty lists (the
  // client refetches shares/facets through the proxy on demand).
  let shareRecipients: EditorModel["shareRecipients"] = [];
  if (sharesRes.status === 200) {
    const body = (await sharesRes.json()) as {
      data?: { shares?: Array<{ recipientId: string; revisionId: string; createdAt: string }> };
    };
    shareRecipients = body.data?.shares ?? [];
  }
  let facetOptions: EditorModel["facetOptions"] = [];
  if (facetsRes.status === 200) {
    const body = (await facetsRes.json()) as { data?: { facets?: Array<{ id: string; label: string }> } };
    facetOptions = body.data?.facets ?? [];
  }
  let hiddenRecipientIds: string[] = [];
  let audienceAccounts: NonNullable<EditorModel["audienceAccounts"]> = [];
  if (audienceRes.status === 200) {
    const body = (await audienceRes.json()) as {
      data?: { excludedIds?: unknown; accounts?: unknown };
    };
    if (Array.isArray(body.data?.excludedIds)) {
      hiddenRecipientIds = body.data.excludedIds.filter((id): id is string => typeof id === "string");
    }
    if (Array.isArray(body.data?.accounts)) {
      audienceAccounts = body.data.accounts
        .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === "object")
        .map((entry) => ({
          id: typeof entry.id === "string" ? entry.id : "",
          displayName: typeof entry.displayName === "string" ? entry.displayName : "",
          initials: typeof entry.initials === "string" ? entry.initials : undefined,
          username: typeof entry.username === "string" ? entry.username : undefined,
        }))
        .filter((entry) => entry.id !== "");
    }
  }

  const model: EditorModel = {
    articleId: data.articleId,
    slug: typeof data.slug === "string" ? data.slug : "",
    version: data.version,
    savedAt: typeof data.savedAt === "string" ? data.savedAt : "",
    title: typeof data.title === "string" ? data.title : "",
    summary: typeof data.summary === "string" ? data.summary : "",
    seoDescription: typeof data.seoDescription === "string" ? data.seoDescription : "",
    document: data.document ?? { schemaVersion: 1, blocks: [] },
    sources: data.sources ?? [],
    images: data.images ?? [],
    terms: data.terms ?? [],
    facetIds: data.facetIds ?? [],
    categoryIds: data.categoryIds ?? [],
    tags: data.tags ?? [],
    coverMediaId: data.coverMediaId ?? null,
    requestedVisibility: data.requestedVisibility ?? "PRIVATE",
    visibility: data.visibility ?? "PRIVATE",
    status: data.status ?? "DRAFT",
    checklist: data.checklist ?? { items: [], passed: 0, total: 11 },
    byline: data.byline ?? { authorName: access.displayName, minutesRead: 1 },
    hasPendingRevision: data.hasPendingRevision === true,
    saveState: "saved",
    shareRecipients,
    hiddenRecipientIds,
    audienceAccounts,
    facetOptions,
    // renderEditorMain falls back to its own SSR card (saved title/summary/
    // cover) when this is empty — trusted integrator fragment slot.
    discoverCardHtml: "",
    // UI-only: the reviewing role of THIS session (frozen DTO has no role).
    // Only an OWNER ever receives the in-editor Approve/Publish strip; the
    // studio re-checks the role on POST /approve + /publish regardless.
    viewerRole: access.role,
  };

  const html = renderDashboardContent({
    title: model.title.trim() === "" ? "Untitled article" : model.title,
    user: dashboard,
    activeNav: "write",
    main: renderEditorMain(model),
    contentCss: EDITOR_CSS + "\n" + EDITOR_PRINT_CSS,
    // renderDashboardPage wraps extraScript in its own <script> tag — pass the
    // raw script body so the CSP hash matches EDITOR_SCRIPT_HASH.
    extraScript: EDITOR_SCRIPT,
    // Menubar v11: the editor page never rendered a menubar (brief: only
    // integrate where one already renders), so it opts out — no menubar
    // markup/CSS/script is added and editorCsp() is unchanged. The document
    // is NOT byte-identical to base: the shared design/shell sheets it
    // already inlines shrank in v11 (CSP identical, no menubar; CSS shrank).
    menubar: false,
  });
  return htmlResponse(html, 200, editorHeaders());
}

// ---------------------------------------------------------------------------
// Admin v26 (plan-admin-v26-parallel-delivery, tasks 2.1-2.5 + 6.2):
//   GET /admin            session + effective-grant gated page in the ONE
//                         shared dashboard shell (activeNav "admin").
//   /api/admin/*          same-origin proxy to the contract owners. Studio
//                         paths go through EDITORIAL_STUDIO with the internal
//                         secret added here; collections catalogue paths go
//                         through COLLECTIONS with a short-lived signed
//                         aud=collections-admin-v1 assertion minted only after
//                         studio session resolution (design Contract v1).
//                         Internal-only routes (authorize/operations/
//                         eligibility/stats) are never browser-routable.
//                         Upstream status/body/ETag/Retry-After pass through
//                         verbatim (422 stays 422); no browser ever receives
//                         a service credential. Missing binding/assertion
//                         config answers the truthful 503 envelope.
// ---------------------------------------------------------------------------

const ADMIN_JSON_MAX_BYTES = 512 * 1024;
const ADMIN_UPLOAD_MAX_BYTES = 25 * 1024 * 1024;

function adminError(status: number, code: string, message: string): Response {
  return jsonResponse(
    { error: { code, message }, requestId: crypto.randomUUID() },
    status,
    PRIVATE_HEADERS,
  );
}

interface AdminActor {
  role: "OWNER" | "MEMBER";
  grant: "ADMIN" | "EDITOR" | null;
  /** Assertion grant version when the session DTO conveys one (else null). */
  grantVersion: number | null;
  authorId: string;
  displayName: string;
  username: string | null;
  hasAvatar: boolean;
  avatarTheme: DashboardUser["avatarTheme"];
}

type AdminActorResult =
  | { kind: "ok"; actor: AdminActor }
  | { kind: "anonymous" }
  | { kind: "forbidden" }
  | { kind: "unavailable" };

async function resolveAdminActor(env: Env, request: Request): Promise<AdminActorResult> {
  if (!backendConfigured(env)) return { kind: "unavailable" };
  try {
    const response = await callBackend(env, { path: "/api/wall/session", request });
    if (response.status === 401) return { kind: "anonymous" };
    if (response.status === 403) return { kind: "forbidden" };
    if (response.status !== 200) return { kind: "unavailable" };
    const data = (await response.json()) as Record<string, unknown>;
    if ((data.role !== "OWNER" && data.role !== "MEMBER") || typeof data.displayName !== "string") {
      return { kind: "unavailable" };
    }
    const conveyed = parseConveyedGrant(data.grant);
    return {
      kind: "ok",
      actor: {
        role: data.role,
        // Effective grant: conveyed grant wins; legacy OWNER maps to ADMIN
        // for rendering/legacy compatibility only (design section 2). The
        // owning backend re-authorizes every request against its database.
        grant: conveyed ?? (data.role === "OWNER" ? "ADMIN" : null),
        grantVersion: parseGrantVersion(data),
        authorId: typeof data.authorId === "string" ? data.authorId : "",
        displayName: data.displayName,
        username: typeof data.username === "string" ? data.username : null,
        hasAvatar: data.hasAvatar === true,
        avatarTheme: isAvatarTheme(data.avatarTheme) ? data.avatarTheme : "wine",
      },
    };
  } catch {
    return { kind: "unavailable" };
  }
}

function adminHeaders(): Record<string, string> {
  return {
    ...PRIVATE_HEADERS,
    // Menubar v11: signed-in pages (including /admin) render the shared
    // menubar script above the dashboard shell, so its hash joins the
    // dashboard + admin inline script hashes.
    "Content-Security-Policy": cspHeaderHashes(
      [DASHBOARD_SCRIPT_HASH, MENUBAR_SCRIPT_HASH, ADMIN_SCRIPT_HASH],
      { connectSelf: true },
    ),
  };
}

async function handleAdminPage(request: Request, env: Env, mode: ShellMode): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return adminError(405, "method_not_allowed", "Method not allowed.");
  }
  const resolved = await resolveAdminActor(env, request);
  if (resolved.kind === "anonymous") return redirectResponse("/wall/login", 302, privateHeaders(mode));
  if (resolved.kind === "forbidden") {
    return htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode));
  }
  if (resolved.kind === "unavailable") {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  const { actor } = resolved;
  if (actor.grant === null) {
    return htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode));
  }
  const user: DashboardUser = {
    displayName: actor.displayName,
    username: actor.username,
    email: "",
    avatarUrl: actor.hasAvatar && actor.authorId ? `/wall/avatar/${actor.authorId}` : null,
    avatarTheme: actor.avatarTheme,
    role: actor.role,
    grant: actor.grant,
  };
  const adminView = resolveAdminView(new URL(request.url).searchParams.get("view"));
  const html = renderDashboardContent({
    title: "Admin",
    user,
    activeNav: "admin",
    adminView,
    main: renderAdminMain({ grant: actor.grant }),
    contentCss: ADMIN_CSS,
    extraScript: ADMIN_SCRIPT,
    // Admin workspace uses the shared shell's centred column + padding (mockup
    // v26 `.main` 34/40/72, `.wrap` max-width 1060px), never edge-to-edge.
    wide: false,
    bodyClass: "admin-page",
  });
  return htmlResponse(html, 200, adminHeaders());
}

// ---------------------------------------------------------------------------
// Admin docs entry (Scalar docs login): GET /admin/api-docs/studio and
// GET /admin/api-docs/collections. The Scalar pages on the studio and
// collections Workers are grant-only, but the platform session cookie is
// host-only to the platform domain, so a direct visit answers a bare 401.
// These entry routes reuse the /admin page gate (resolveAdminActor); on
// success they mint a short-lived (120s) two-part signed ticket —
// base64url(JSON payload) + "." + base64url(HMAC-SHA256(payload_b64, key)) —
// and 302 the browser to the target's exchange page with the ticket in the
// URL fragment (fragments are never sent to a server or logged), where the
// target sets its own docs cookie. Both ADMIN and EDITOR grants may enter;
// the ticket carries the actor's ACTUAL grant as its role.
// Preview origins: the studio/collections preview Workers are the docs
// hosts today; promote these constants when the docs hosts move.
// ---------------------------------------------------------------------------

const STUDIO_DOCS_ORIGIN = "https://editorial-studio-preview.wudessex.workers.dev";
const COLLECTIONS_DOCS_ORIGIN = "https://collections.wudessex.workers.dev";

interface DocsEntryTarget {
  entryPath: string;
  aud: string;
  exchangeUrl: string;
  secret: (env: Env) => string | undefined;
}

const DOCS_ENTRY_TARGETS: Record<"studio" | "collections", DocsEntryTarget> = {
  studio: {
    entryPath: "/admin/api-docs/studio",
    aud: "studio-docs",
    exchangeUrl: `${STUDIO_DOCS_ORIGIN}/docs/exchange`,
    secret: (env) => env.INTERNAL_BINDING_SECRET,
  },
  collections: {
    entryPath: "/admin/api-docs/collections",
    aud: "collections-docs",
    exchangeUrl: `${COLLECTIONS_DOCS_ORIGIN}/api/docs/exchange`,
    secret: (env) => env.ADMIN_ASSERTION_HMAC_SECRET,
  },
};

async function mintDocsTicket(
  secret: string,
  aud: string,
  actor: AdminActor,
  grant: "ADMIN" | "EDITOR",
): Promise<string> {
  const nonceBytes = new Uint8Array(16);
  crypto.getRandomValues(nonceBytes);
  const nonce = Array.from(nonceBytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const payload = {
    v: 1,
    aud,
    sub: actor.authorId,
    role: grant,
    kind: "USER",
    exp: Math.floor(Date.now() / 1000) + 120,
    nonce,
  };
  const payloadB64 = base64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payloadB64),
  );
  return `${payloadB64}.${base64Url(new Uint8Array(signature))}`;
}

async function handleAdminDocsEntry(
  request: Request,
  env: Env,
  mode: ShellMode,
  targetKey: "studio" | "collections",
): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return adminError(405, "method_not_allowed", "Method not allowed.");
  }
  const target = DOCS_ENTRY_TARGETS[targetKey];
  // Gate EXACTLY like handleAdminPage (resolveAdminActor), except the
  // anonymous redirect preserves the entry route as the sign-in returnTo.
  const resolved = await resolveAdminActor(env, request);
  if (resolved.kind === "anonymous") {
    return redirectResponse(
      `/wall/login?returnTo=${encodeURIComponent(target.entryPath)}`,
      302,
      privateHeaders(mode),
    );
  }
  if (resolved.kind === "forbidden") {
    return htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode));
  }
  if (resolved.kind === "unavailable") {
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  const { actor } = resolved;
  if (actor.grant === null) {
    return htmlResponse(renderDenyPage("forbidden", mode), 403, privateHeaders(mode));
  }
  if (!actor.authorId.trim()) {
    // `sub` must never be empty: refuse to mint a subject-less ticket.
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  const secret = target.secret(env);
  if (!secret || secret.length < 16) {
    // Fail closed: a missing/short signing secret answers a 503 page and
    // NEVER redirects the browser to the docs host.
    return htmlResponse(renderDenyPage("unavailable", mode), 503, privateHeaders(mode));
  }
  const token = await mintDocsTicket(secret, target.aud, actor, actor.grant);
  return redirectResponse(`${target.exchangeUrl}#t=${token}`, 302, privateHeaders(mode));
}

function isCollectionsAdminPath(pathname: string): boolean {
  return (
    /^\/api\/admin\/(wills|maps)(\/|$)/.test(pathname) ||
    /^\/api\/admin\/exports\/(wills|maps)$/.test(pathname)
  );
}

function isInternalOnlyAdminPath(pathname: string): boolean {
  return (
    pathname === "/api/admin/authorize" ||
    pathname === "/api/admin/stats" ||
    pathname === "/api/admin/operations" ||
    pathname.startsWith("/api/admin/operations/") ||
    /^\/api\/admin\/(wills|maps)\/[^/]+\/eligibility$/.test(pathname)
  );
}

/**
 * Closed action enum for the collections assertion (contract v1). Every
 * pattern is anchored to the exact canonical route so an unrelated path that
 * merely CONTAINS "/publish" or "/uploads" can never be misclassified.
 */
function adminActionFor(method: string, pathname: string): string {
  if (/^\/api\/admin\/exports\/(wills|maps)$/.test(pathname)) return "CATALOGUE_EXPORT";
  if (/^\/api\/admin\/(wills|maps)\/[^/]+\/(publish|unpublish)$/.test(pathname)) {
    return "CATALOGUE_PUBLISH";
  }
  if (/^\/api\/admin\/(wills|maps)\/[^/]+\/uploads\/[^/]+\/content$/.test(pathname)) {
    return "CATALOGUE_UPLOAD";
  }
  if (method === "GET" || method === "HEAD") return "CATALOGUE_READ";
  return "CATALOGUE_WRITE";
}

/** decodeURIComponent that reports malformed percent-encoding as null. */
function decodePathname(pathname: string): string | null {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return null;
  }
}

/**
 * Canonical form of an ALREADY-DECODED pathname: collapse repeated slashes,
 * resolve "." / ".." segments and strip the trailing slash (root stays "/").
 * Admin routing/classification/forwarding only ever see this form.
 *
 * Segments keep their decoded value for classification; forwarding
 * re-encodes each segment (encodeCanonicalPath) so a decoded "?" / "#" / backslash
 * inside a segment can never become URL structure in the forwarded Request.
 */
function canonicalPathname(pathname: string): string {
  const stack: string[] = [];
  for (const segment of pathname.split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      stack.pop();
      continue;
    }
    stack.push(segment);
  }
  return "/" + stack.join("/");
}

/** Re-encode a canonical pathname segment-by-segment for upstream forwarding. */
function encodeCanonicalPath(pathname: string): string {
  return pathname.split("/").map(encodeURIComponent).join("/");
}

/**
 * Aggressive normalization used ONLY for internal-only denial (never for
 * routing or forwarding): repeatedly percent-decode the whole path (bounded,
 * malformed-safe — a failing decode stops the loop), treat backslash as "/"
 * (some upstreams do), then per segment truncate at the first control byte
 * (NUL-truncating upstreams), strip ";params" and trailing dots, then
 * resolve "." / "..". Catches suffix
 * variants the canonical form keeps literal: "/api/admin/stats;foo",
 * "/api/admin/stats.", "/api/admin/foo/..;/stats",
 * "/api/admin/foo/%252e%252e/stats". If the result is internal-only the
 * request 404s before any forwarding; every other path is judged on the
 * canonical form exactly as before.
 */
function aggressiveNormalizePathname(pathname: string): string {
  let current = pathname;
  for (let pass = 0; pass < 3; pass++) {
    const next = decodePathname(current);
    if (next === null || next === current) break;
    current = next;
  }
  current = current.replace(/\\/g, "/");
  const stack: string[] = [];
  for (const rawPart of current.split("/")) {
    const raw = rawPart.split(/[\u0000-\u001f\u007f]/)[0];
    const semi = raw.indexOf(";");
    let segment = semi === -1 ? raw : raw.slice(0, semi);
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      stack.pop();
      continue;
    }
    segment = segment.replace(/\.+$/, "");
    if (segment === "" || segment === ".") continue;
    stack.push(segment);
  }
  return "/" + stack.join("/");
}

/** A canonical path is an admin route only at /api/admin or under /api/admin/. */
function isRoutableAdminPath(pathname: string): boolean {
  return pathname === "/api/admin" || pathname.startsWith("/api/admin/");
}

/**
 * Raw-path check used ONLY when decoding fails: an admin-looking variant with
 * malformed encoding answers 404 and is never forwarded anywhere.
 */
function rawLooksLikeAdminPath(pathname: string): boolean {
  return (
    pathname === "/api/admin" ||
    pathname.startsWith("/api/admin/") ||
    pathname.startsWith("/api/admin%")
  );
}

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function mintAdminAssertion(
  secret: string,
  actor: AdminActor,
  action: string,
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: unknown) =>
    base64Url(new TextEncoder().encode(JSON.stringify(value)));
  const header = encode({ alg: "HS256", typ: "JWT" });
  const payloadBody: Record<string, unknown> = {
    aud: "collections-admin-v1",
    sub: actor.authorId,
    actorKind: "USER",
    grant: actor.grant,
    action,
    iat: now,
    exp: now + 60,
    jti: crypto.randomUUID(),
    nonce: crypto.randomUUID(),
  };
  // grantVersion is included ONLY when the session DTO actually conveys a
  // plausible positive integer. Repo search: the studio session DTO does not
  // currently carry grantVersion/adminGrantVersion anywhere in this codebase
  // (only the OpenSpec design mentions it), so the claim is normally absent —
  // omitting it is truthful; collections must not be told a version we never
  // read.
  if (actor.grantVersion !== null) payloadBody.grantVersion = actor.grantVersion;
  const payload = encode(payloadBody);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${header}.${payload}`),
  );
  return `${header}.${payload}.${base64Url(new Uint8Array(signature))}`;
}

type AdminBodyRead =
  | { kind: "ok"; body: Uint8Array }
  | { kind: "too_large" }
  | { kind: "failed" };

/**
 * Read the request body through a streaming reader with the cap enforced
 * DURING the read: a chunked/oversized stream is cancelled the moment it
 * passes the cap, so an oversized payload is never buffered whole first.
 */
async function readAdminBody(request: Request, cap: number): Promise<AdminBodyRead> {
  const stream = request.body;
  if (!stream) {
    try {
      const buffer = new Uint8Array(await request.arrayBuffer());
      return buffer.byteLength > cap ? { kind: "too_large" } : { kind: "ok", body: buffer };
    } catch {
      return { kind: "failed" };
    }
  }
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > cap) {
        await reader.cancel().catch(() => undefined);
        return { kind: "too_large" };
      }
      chunks.push(value);
    }
  } catch {
    return { kind: "failed" };
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { kind: "ok", body };
}

async function handleAdminProxy(
  request: Request,
  env: Env,
  url: URL,
  /** Canonical pathname — the ONLY path used for checks and forwarding. */
  pathname: string,
): Promise<Response> {
  const method = request.method.toUpperCase();
  if (!["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    return adminError(405, "method_not_allowed", "Method not allowed.");
  }
  // Internal-only denial runs on the canonical path AND on the aggressively
  // normalized form (suffix/encoding variants above), both BEFORE anything
  // is forwarded — no variant of an internal route can reach an upstream
  // or carry a secret. The aggressive form is denial-only: a non-internal
  // result keeps routing on the canonical path unchanged.
  if (
    isInternalOnlyAdminPath(pathname) ||
    isInternalOnlyAdminPath(aggressiveNormalizePathname(pathname))
  ) {
    return adminError(404, "not_found", "Not found.");
  }
  if (method !== "GET" && method !== "HEAD") {
    const origin = request.headers.get("origin");
    if (!origin || origin !== url.origin) {
      return adminError(403, "forbidden", "Cross-origin request rejected.");
    }
  }
  const isUploadContent =
    method === "PUT" && /^\/api\/admin\/(wills|maps)\/[^/]+\/uploads\/[^/]+\/content$/.test(pathname);
  const contentType = request.headers.get("content-type") ?? "";
  let rawBody: Uint8Array | undefined;
  if (method !== "GET" && method !== "HEAD") {
    const declaredHeader = request.headers.get("content-length");
    const declared = declaredHeader === null ? Number.NaN : Number(declaredHeader);
    // A present body stream (chunked request) counts as a body even without
    // Content-Length/Content-Type, so it can never be silently dropped.
    const hasStream = request.body !== null;
    const chunked = (request.headers.get("transfer-encoding") ?? "").trim() !== "";
    const hasBody =
      contentType !== "" || (Number.isFinite(declared) && declared > 0) || hasStream || chunked;
    if (hasBody) {
      const cap = isUploadContent ? ADMIN_UPLOAD_MAX_BYTES : ADMIN_JSON_MAX_BYTES;
      if (!isUploadContent && !contentType.toLowerCase().includes("application/json")) {
        return adminError(415, "unsupported_media_type", "Unsupported content type.");
      }
      if (Number.isFinite(declared) && declared > cap) {
        return adminError(413, "payload_too_large", "Request body is too large.");
      }
      const read = await readAdminBody(request, cap);
      if (read.kind === "too_large") {
        return adminError(413, "payload_too_large", "Request body is too large.");
      }
      if (read.kind === "failed") {
        return adminError(400, "malformed_request", "Request body could not be read.");
      }
      rawBody = read.body;
    }
  }

  const headers = new Headers();
  headers.set("accept", "application/json");
  for (const name of ["if-match", "idempotency-key"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("x-request-id", request.headers.get("x-request-id") ?? crypto.randomUUID());
  if (rawBody !== undefined) {
    headers.set("content-type", contentType || "application/octet-stream");
  }

  let backend: Response;
  try {
    if (isCollectionsAdminPath(pathname)) {
      const secret = env.ADMIN_ASSERTION_HMAC_SECRET;
      if (!env.COLLECTIONS || typeof env.COLLECTIONS.fetch !== "function" || !secret || secret.length < 32) {
        return adminError(503, "dependency_unavailable", "Catalogue service is not configured.");
      }
      const resolved = await resolveAdminActor(env, request);
      if (resolved.kind === "anonymous") return adminError(401, "unauthenticated", "Sign in required.");
      if (resolved.kind === "unavailable") {
        return adminError(503, "dependency_unavailable", "Session could not be verified.");
      }
      if (resolved.kind === "forbidden" || resolved.actor.grant === null) {
        return adminError(403, "forbidden", "Admin access required.");
      }
      if (!resolved.actor.authorId.trim()) {
        // `sub` must never be empty: refuse to mint an assertion rather than
        // forward a subject-less one (truthful 503, zero collections calls).
        return adminError(503, "dependency_unavailable", "Your account identity could not be verified.");
      }
      headers.set(
        "x-essex-admin-assertion",
        await mintAdminAssertion(secret, resolved.actor, adminActionFor(method, pathname)),
      );
      backend = await env.COLLECTIONS.fetch(
        new Request(`https://collections.internal${encodeCanonicalPath(pathname)}${url.search}`, {
          method,
          headers,
          body: rawBody,
          redirect: "manual",
        }),
      );
    } else {
      if (!backendConfigured(env) || !env.EDITORIAL_STUDIO || !env.INTERNAL_BINDING_SECRET) {
        return adminError(503, "dependency_unavailable", "Admin service is not configured.");
      }
      headers.set("x-internal-secret", env.INTERNAL_BINDING_SECRET);
      const cookie = request.headers.get("cookie");
      if (cookie) headers.set("cookie", cookie);
      const origin = request.headers.get("origin");
      if (origin) headers.set("origin", origin);
      // CSRF: mutations already require a same-origin Origin (origin-check
      // equivalence), and the contract header allowlist forwards a CSRF token
      // when the browser sent one — we never invent one, and never forward
      // cookie/internal secret to collections (assertion branch above).
      for (const name of ["x-csrf-token", "x-xsrf-token", "csrf-token"]) {
        const value = request.headers.get(name);
        if (value) headers.set(name, value);
      }
      backend = await env.EDITORIAL_STUDIO.fetch(
        new Request(`https://editorial-studio.internal${encodeCanonicalPath(pathname)}${url.search}`, {
          method,
          headers,
          body: rawBody,
          redirect: "manual",
        }),
      );
    }
  } catch {
    return adminError(503, "dependency_unavailable", "Admin service is temporarily unavailable.");
  }

  const responseHeaders = new Headers();
  for (const [key, value] of Object.entries(PRIVATE_HEADERS)) responseHeaders.set(key, value);
  for (const name of ["content-type", "etag", "retry-after", "content-disposition", "x-request-id"]) {
    const value = backend.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  return new Response(backend.body, { status: backend.status, headers: responseHeaders });
}

export async function handleRequest(request: Request, env: Env = {}): Promise<Response> {
  const url = new URL(request.url);
  const mode = shellMode(env);

  // Wills companion (flag-gated, default off): same-host /wills/ +
  // /api/wills/* + collections /_astro/* + favicon via the COLLECTIONS
  // Service Binding. Flag off => these paths fall through unchanged
  // (Phase 1 JSON 404 / static assets), exactly like the editor gate.
  if (willsEnabled(env) && isWillsCompanionPath(url.pathname)) {
    return handleWillsProxy(request, env, url, privateHeaders(mode));
  }

  // V502-R8 public discovery proxies: only in v50 mode with the discovery
  // flag on; flag off / legacy fall through to the Phase 1 JSON 404 below.
  if (
    mode === "v50" &&
    discoveryEnabled(env) &&
    (url.pathname === "/api/public/discover" ||
      url.pathname === "/api/public/facets" ||
      url.pathname === "/api/discover" ||
      url.pathname.startsWith("/api/discover/"))
  ) {
    return handleDiscoverProxy(request, env, url);
  }

  if (mode === "v50") {
    // Admin routing runs ONLY on the canonical path (decoded once, repeated
    // slashes collapsed, "." / ".." resolved, trailing slash stripped): a
    // non-canonical variant of an internal-only route 404s here and is never
    // forwarded, and no variant path or internal secret can leave on a
    // variant. A raw admin-looking path with malformed percent-encoding also
    // 404s (never forwarded); any other malformed path keeps its existing
    // non-admin routing.
    const decoded = decodePathname(url.pathname);
    if (decoded === null) {
      if (rawLooksLikeAdminPath(url.pathname)) {
        return adminError(404, "not_found", "Not found.");
      }
    } else {
      const canonical = canonicalPathname(decoded);
      if (isRoutableAdminPath(canonical)) {
        return handleAdminProxy(request, env, url, canonical);
      }
    }
  }

  if (url.pathname === "/api/research/submissions") return handleSubmissionProxy(request, env);

  // V50-04 editor API: same-origin proxy for GET/POST/PUT/DELETE
  // /api/editor/* (cookie + Origin + If-Match forwarded, ETag/Retry-After
  // relayed, 512 KiB JSON / 10 MiB media caps, envelope unwrapped). Gate off
  // → falls through to the Phase 1 JSON 404 (design rollout rollback).
  if (
    mode === "v50" &&
    editorEnabled(env) &&
    (url.pathname === "/api/editor" || url.pathname.startsWith("/api/editor/"))
  ) {
    return handleEditorProxy(request, env, url);
  }

  if (url.pathname === "/robots.txt") return handleRobotsTxt(request);
  if (url.pathname === "/sitemap.xml") return handleBlogSitemap(request, env);
  if (url.pathname.startsWith("/media/")) {
    const mediaParts = url.pathname.split("/").filter(Boolean);
    if (mediaParts.length === 2) return handlePublicMedia(request, env, mediaParts[1]);
    // Allowlisted community WebP images (20 exact file names — never a glob).
    if (mediaParts.length === 3 && mediaParts[1] === "community") {
      return handleCommunityWebp(request, mediaParts[2]);
    }
    return jsonResponse({ error: "not_found" }, 404, { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" });
  }

  if (url.pathname === "/health") {
    return jsonResponse({ status: "ok", service: SERVICE_NAME }, 200, BASE_SECURITY_HEADERS);
  }

  if (url.pathname === "/" || url.pathname === "/design-system") {
    return htmlResponse(renderShowcasePage(mode), 200, showcaseHeaders(mode));
  }

  const wallPath = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
  // V50-04 /editor/* page (Write / Editor sidebar row → the real editor).
  // Gate off / legacy mode → falls through to the Phase 1 JSON 404 below.
  if (mode === "v50" && wallPath === "/admin") {
    return handleAdminPage(request, env, mode);
  }
  if (mode === "v50" && wallPath === "/admin/api-docs/studio") {
    return handleAdminDocsEntry(request, env, mode, "studio");
  }
  if (mode === "v50" && wallPath === "/admin/api-docs/collections") {
    return handleAdminDocsEntry(request, env, mode, "collections");
  }
  if (mode === "v50" && editorEnabled(env) && (wallPath === "/editor" || wallPath.startsWith("/editor/"))) {
    return handleEditorPage(request, env, wallPath, mode, url);
  }
  // Community routes exist only in v50 mode; legacy falls through to the
  // final Phase 1 JSON 404 at the bottom of this function. In v50, a single
  // valid article slug under /community (<slug>) renders the public research
  // reader (the /blog pages were removed and their URLs moved here).
  if (mode === "v50" && (wallPath === "/community" || wallPath.startsWith("/community/"))) {
    const parts = wallPath.split("/").filter(Boolean).slice(1);
    if (
      parts.length === 1 &&
      resolveCommunityRoute(parts) === null &&
      parts[0].length <= 100 &&
      SLUG_RE.test(parts[0])
    ) {
      return handleBlogArticle(request, env, parts[0], mode, url);
    }
    return handleCommunity(request, env, wallPath, mode);
  }
  // The /blog listing and taxonomy pages were removed in v50; old /blog URLs
  // move to /community (/blog -> /community, /blog/:slug -> /community/:slug)
  // with a PERMANENT 301 so crawlers re-index the community URLs (SEO cutover).
  // With V50_SHELL=off the Phase 1 blog routes stay byte-identical (rollback).
  const blogMoved = (location: string): Response => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return jsonResponse({ error: "method_not_allowed" }, 405, PUBLIC_BLOG_HEADERS);
    }
    return redirectResponse(location, 301, publicBlogHeaders(mode));
  };
  if (wallPath === "/blog") {
    if (mode === "v50") return blogMoved("/community");
    return handleBlogList(request, env, url, mode);
  }
  if (wallPath.startsWith("/blog/category/")) {
    if (mode === "v50") return blogMoved("/community");
    const parts = wallPath.split("/").filter(Boolean);
    if (parts.length !== 3 || !SLUG_RE.test(parts[2])) return blogHtml(renderBlogErrorPage("not_found", mode), mode, 404);
    return handleBlogList(request, env, url, mode, { category: parts[2] });
  }
  if (wallPath.startsWith("/blog/tag/")) {
    if (mode === "v50") return blogMoved("/community");
    const parts = wallPath.split("/").filter(Boolean);
    if (parts.length !== 3 || !SLUG_RE.test(parts[2])) return blogHtml(renderBlogErrorPage("not_found", mode), mode, 404);
    return handleBlogList(request, env, url, mode, { tag: parts[2] });
  }
  if (wallPath.startsWith("/blog/")) {
    const parts = wallPath.split("/").filter(Boolean);
    if (mode === "v50") {
      if (parts.length !== 2 || parts[1].length > 100 || !SLUG_RE.test(parts[1])) {
        return jsonResponse({ error: "not_found", service: SERVICE_NAME }, 404, BASE_SECURITY_HEADERS);
      }
      return blogMoved(`/community/${parts[1]}`);
    }
    if (parts.length !== 2) return blogHtml(renderBlogErrorPage("not_found", mode), mode, 404);
    return handleBlogArticle(request, env, parts[1], mode, url);
  }
  if (mode === "v50" && wallPath === "/wall/profile") {
    return request.method === "POST"
      ? handleProfileFieldsPost(request, env, mode)
      : handleProfilePage(request, env, url, mode);
  }
  if (mode === "v50" && wallPath === "/wall/profile/avatar") return handleProfileAvatarUpload(request, env, mode);
  if (mode === "v50" && wallPath === "/wall/profile/avatar/delete") return handleProfileAvatarDelete(request, env, mode);
  if (mode === "v50" && wallPath === "/wall/profile/privacy") return handleProfilePrivacyPost(request, env, mode);
  if (mode === "v50" && wallPath === "/wall/profile/avatar-theme") return handleProfileAvatarThemePost(request, env, mode);
  if (mode === "v50" && wallPath === "/wall/profile/notifications") return handleProfileNotificationsPost(request, env, mode);
  if (mode === "v50" && wallPath === "/wall/profile/password") return handleProfilePasswordPost(request, env, mode);
  if (mode === "v50" && wallPath === "/wall/profile/email/start") return handleProfileEmailStart(request, env, mode);
  if (mode === "v50" && wallPath === "/wall/profile/email/resend") return handleProfileEmailResend(request, env, mode);
  if (mode === "v50" && wallPath === "/wall/profile/email/verify") return handleProfileEmailVerify(request, env, mode);
  if (mode === "v50" && wallPath === "/wall/profile/delete") return handleProfileDeletePost(request, env, mode);
  if (mode === "v50" && wallPath === "/wall/profile/delete/cancel") return handleProfileDeleteCancel(request, env, mode);
  if (wallPath.startsWith("/wall/avatar/")) {
    const parts = wallPath.split("/").filter(Boolean);
    if (parts.length === 3) return handleAvatarView(request, env, parts[2], mode);
    return jsonResponse({ error: "not_found" }, 404, PRIVATE_HEADERS);
  }
  if (wallPath === "/wall/import") return handleImport(request, env, mode);
  if (wallPath === "/wall/articles/new") return handleNewDraft(request, env, mode);
  if (wallPath.startsWith("/wall/articles/")) {
    const parts = wallPath.split("/").filter(Boolean); // wall, articles, ...
    const articleId = parts[2] ?? "";
    if (parts.length === 3) return handleArticleDetail(request, env, url, articleId, mode);
    if (parts.length === 4 && parts[3] === "submit-review") return handleArticleAction(request, env, articleId, "submit-review", mode);
    if (parts.length === 4 && parts[3] === "share") return handleArticleShare(request, env, articleId, mode);
    if (parts.length === 4 && parts[3] === "publish") return handleArticleAction(request, env, articleId, "publish", mode);
    if (parts.length === 4 && parts[3] === "revoke") return handleArticleAction(request, env, articleId, "revoke", mode);
    if (parts.length === 4 && parts[3] === "archive") return handleArticleAction(request, env, articleId, "archive", mode);
    if (parts.length === 4 && parts[3] === "revisions") return handleArticleAction(request, env, articleId, "revisions", mode);
    if (parts.length === 6 && parts[3] === "revisions" && parts[5] === "approve") {
      return handleArticleAction(request, env, articleId, "approve", mode, parts[4]);
    }
    if (parts.length === 8 && parts[3] === "revisions" && parts[5] === "citations" && parts[7] === "approval") {
      return handleArticleAction(request, env, articleId, "citation", mode, parts[4], parts[6]);
    }
    return jsonResponse({ error: "not_found", service: SERVICE_NAME }, 404, PRIVATE_HEADERS);
  }
  if (wallPath.startsWith("/wall/media/")) {
    const parts = wallPath.split("/").filter(Boolean);
    if (parts.length === 3) return handleWallMedia(request, env, parts[2], mode);
  }
  if (wallPath === "/wall") return handleWall(request, env, url, mode);
  if (wallPath === "/wall/login") return handleLogin(request, env, url, mode);
  if (mode === "v50" && wallPath === "/wall/member") return handleMemberHome(request, env, mode);
  if (mode === "v50" && wallPath === "/wall/signup") return handleSignUp(request, env, mode);
  if (mode === "v50" && wallPath === "/wall/signup/verify") return handleSignupVerify(request, env, mode);
  if (mode === "v50" && wallPath === "/wall/signup/resend") return handleSignupResend(request, env, mode);
  if (mode === "v50" && wallPath === "/wall/forgot") return handleForgot(request, env, mode);
  if (wallPath === "/wall/logout") return handleLogout(request, env, mode);
  if (wallPath === "/wall/setup") return handleSetup(request, env, url, mode);

  return jsonResponse({ error: "not_found", service: SERVICE_NAME }, 404, BASE_SECURITY_HEADERS);
}

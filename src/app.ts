// essexfr-platform preview Worker routing.
//
// Existing routes (unchanged): / and /design-system render the design-system
// showcase, /health returns JSON, everything else is a JSON 404.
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
import {
  PREVIEW_ROBOTS_TXT,
  renderBlogArticlePage,
  renderBlogErrorPage,
  renderBlogListPage,
  renderSitemapXml,
} from "./blog/pages";
import type { Env } from "./env";
import {
  backendConfigured,
  callBackend,
  checkSession,
  errorCodeOf,
  fetchArticle,
  fetchArticles,
  parseTab,
  proxySubmission,
  researchCall,
  signIn,
  signOut,
  submitOwnerSetup,
} from "./wall/backend";
import {
  renderArticleDetailPage,
  renderDenyPage,
  renderImportPage,
  renderLoginPage,
  renderNewDraftPage,
  renderNotFoundPage,
  renderSetupPage,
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
  "Content-Security-Policy":
    "default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-LuVRGmJs5/sUJqUt/rgc0ypG8BOORAkgtJ1VCzMgi28='; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};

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

function redirectResponse(location: string, status: 302 | 303, headers: Record<string, string> = PRIVATE_HEADERS): Response {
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

async function readForm(
  request: Request,
  maxBytes = 8192,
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

function renderLoginFromBackendFailure(status: number): Response {
  if (status === 429) {
    return htmlResponse(
      renderLoginPage({ error: "Too many sign-in attempts. Wait a minute and try again." }),
      429,
      PRIVATE_HEADERS,
    );
  }
  if (status === 401 || status === 400) {
    return htmlResponse(
      renderLoginPage({ error: "Email or password was not accepted." }),
      401,
      PRIVATE_HEADERS,
    );
  }
  return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
}

async function handleWall(request: Request, env: Env, url: URL): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  if (!backendConfigured(env)) {
    return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
  }
  const session = await checkSession(env, request);
  if (session.kind === "anonymous") {
    return redirectResponse("/wall/login", 302);
  }
  if (session.kind === "forbidden") {
    return htmlResponse(renderDenyPage("forbidden"), 403, PRIVATE_HEADERS);
  }
  if (session.kind === "unavailable") {
    return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
  }
  const tab = parseTab(url.searchParams.get("tab"));
  const data = await fetchArticles(env, request, tab);
  if (!data) {
    return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
  }
  return htmlResponse(renderWallPage(session.owner, data), 200, PRIVATE_HEADERS);
}

async function handleLogin(request: Request, env: Env, url: URL): Promise<Response> {
  if (request.method === "GET" || request.method === "HEAD") {
    if (!backendConfigured(env)) {
      return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
    }
    // If the browser already has a valid session, go straight to the wall.
    if (request.headers.get("cookie")) {
      const session = await checkSession(env, request);
      if (session.kind === "ok") return redirectResponse("/wall", 302);
    }
    const notice = url.searchParams.get("setup") === "ok" ? "Password saved. Sign in with your email and password." : undefined;
    return htmlResponse(renderLoginPage({ notice }), 200, PRIVATE_HEADERS);
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  if (!isSameOriginPost(request)) {
    return htmlResponse(renderDenyPage("forbidden"), 403, PRIVATE_HEADERS);
  }
  if (!backendConfigured(env)) {
    return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
  }
  const { form } = await readForm(request);
  if (!form) {
    return htmlResponse(renderLoginPage({ error: "Enter your email and password." }), 400, PRIVATE_HEADERS);
  }
  const email = (form.get("email") ?? "").trim().toLowerCase();
  const password = form.get("password") ?? "";
  if (!email || !password || email.length > 254 || password.length > 128) {
    return htmlResponse(renderLoginPage({ error: "Enter your email and password." }), 400, PRIVATE_HEADERS);
  }
  let backend: Response;
  try {
    backend = await signIn(env, request, { email, password });
  } catch {
    return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
  }
  if (backend.status === 200) {
    const headers = new Headers(PRIVATE_HEADERS);
    relaySetCookies(backend, headers);
    headers.set("Location", "/wall");
    return new Response(null, { status: 303, headers });
  }
  return renderLoginFromBackendFailure(backend.status);
}

async function handleLogout(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  if (!isSameOriginPost(request)) {
    return htmlResponse(renderDenyPage("forbidden"), 403, PRIVATE_HEADERS);
  }
  if (!backendConfigured(env)) {
    return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
  }
  try {
    const backend = await signOut(env, request);
    if (backend.status !== 200 && backend.status !== 204) {
      return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
    }
    const headers = new Headers(PRIVATE_HEADERS);
    relaySetCookies(backend, headers);
    headers.set("Location", "/wall/login");
    return new Response(null, { status: 303, headers });
  } catch {
    return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
  }
}

async function handleSetup(request: Request, env: Env, url: URL): Promise<Response> {
  if (request.method === "GET" || request.method === "HEAD") {
    const token = (url.searchParams.get("token") ?? "").trim();
    if (token.length < 20 || token.length > 256) {
      return htmlResponse(renderSetupPage({ invalidLink: true }), 400, PRIVATE_HEADERS);
    }
    return htmlResponse(renderSetupPage({ token }), 200, PRIVATE_HEADERS);
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  if (!isSameOriginPost(request)) {
    return htmlResponse(renderDenyPage("forbidden"), 403, PRIVATE_HEADERS);
  }
  if (!backendConfigured(env)) {
    return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
  }
  const { form } = await readForm(request);
  if (!form) {
    return htmlResponse(renderSetupPage({ invalidLink: true }), 400, PRIVATE_HEADERS);
  }
  const token = (form.get("token") ?? "").trim();
  const email = (form.get("email") ?? "").trim().toLowerCase();
  const password = form.get("password") ?? "";
  const confirm = form.get("confirm") ?? "";
  if (token.length < 20 || token.length > 256) {
    return htmlResponse(renderSetupPage({ invalidLink: true }), 400, PRIVATE_HEADERS);
  }
  if (password.length < 12 || password.length > 128) {
    return htmlResponse(
      renderSetupPage({ token, error: "Use a password of at least 12 characters." }),
      400,
      PRIVATE_HEADERS,
    );
  }
  if (password !== confirm) {
    return htmlResponse(
      renderSetupPage({ token, error: "The two passwords do not match." }),
      400,
      PRIVATE_HEADERS,
    );
  }
  try {
    const backend = await submitOwnerSetup(env, request, { token, email, password });
    if (backend.status === 200) {
      return redirectResponse("/wall/login?setup=ok", 303);
    }
    if (backend.status === 503) {
      return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
    }
    return htmlResponse(
      renderSetupPage({ token, error: "This setup link is invalid, expired, or already used." }),
      400,
      PRIVATE_HEADERS,
    );
  } catch {
    return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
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
  "Content-Security-Policy":
    "default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-LuVRGmJs5/sUJqUt/rgc0ypG8BOORAkgtJ1VCzMgi28='; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function blogHtml(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: { ...PUBLIC_BLOG_HEADERS, "Content-Type": "text/html; charset=utf-8" },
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
  active: { category?: string | null; tag?: string | null } = {},
): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PUBLIC_BLOG_HEADERS);
  }
  if (!publicBackendConfigured(env)) return blogHtml(renderBlogErrorPage("unavailable"), 503);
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
  if (!data || !categories) return blogHtml(renderBlogErrorPage("unavailable"), 503);
  return blogHtml(
    renderBlogListPage({
      data,
      categories,
      activeCategory: effectiveCategory,
      activeTag: effectiveTag,
      tagName: effectiveTag ? (tags ?? []).find((t) => t.slug === effectiveTag)?.name ?? null : null,
    }),
  );
}

async function handleBlogArticle(request: Request, env: Env, slug: string): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PUBLIC_BLOG_HEADERS);
  }
  if (!publicBackendConfigured(env)) return blogHtml(renderBlogErrorPage("unavailable"), 503);
  if (slug.length > 100 || !SLUG_RE.test(slug)) return blogHtml(renderBlogErrorPage("not_found"), 404);
  const result = await fetchBlogArticle(env, slug);
  if (result.status === 404) return blogHtml(renderBlogErrorPage("not_found"), 404);
  if (result.status !== 200 || !result.data) return blogHtml(renderBlogErrorPage("unavailable"), 503);
  return blogHtml(renderBlogArticlePage(result.data));
}

async function handleBlogSitemap(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PUBLIC_BLOG_HEADERS);
  }
  if (!publicBackendConfigured(env)) {
    return new Response("unavailable", { status: 503, headers: { ...PUBLIC_BLOG_HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
  }
  const [articles, categories, tags] = await Promise.all([
    fetchAllPublicSummaries(env),
    fetchCategories(env),
    fetchTags(env),
  ]);
  if (!articles || !categories || !tags) {
    return new Response("unavailable", { status: 503, headers: { ...PUBLIC_BLOG_HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
  }
  const xml = renderSitemapXml(articles, categories, tags);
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
    const backend = await fetchPublicMedia(env, mediaId);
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

function redirectArticle(articleId: string, notice?: string | null, error?: string | null): Response {
  const params = new URLSearchParams();
  if (notice) params.set("notice", notice);
  if (error) params.set("error", error);
  const query = params.toString();
  return redirectResponse(`/wall/articles/${articleId}${query ? `?${query}` : ""}`, 303);
}

async function gateSession(
  env: Env,
  request: Request,
): Promise<{ ok: true } | { ok: false; response: Response }> {
  if (!backendConfigured(env)) {
    return { ok: false, response: htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS) };
  }
  const session = await checkSession(env, request);
  if (session.kind === "anonymous") return { ok: false, response: redirectResponse("/wall/login", 303) };
  if (session.kind === "forbidden") return { ok: false, response: htmlResponse(renderDenyPage("forbidden"), 403, PRIVATE_HEADERS) };
  if (session.kind === "unavailable") return { ok: false, response: htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS) };
  return { ok: true };
}

async function handleNewDraft(request: Request, env: Env): Promise<Response> {
  if (request.method === "GET" || request.method === "HEAD") {
    const gate = await gateSession(env, request);
    if (!gate.ok) return gate.response;
    return htmlResponse(renderNewDraftPage(), 200, PRIVATE_HEADERS);
  }
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden"), 403, PRIVATE_HEADERS);
  const gate = await gateSession(env, request);
  if (!gate.ok) return gate.response;
  const { form, tooLarge } = await readForm(request, 262144);
  if (!form) {
    return htmlResponse(
      renderNewDraftPage({ error: tooLarge ? "payload_too_large" : "invalid_input" }),
      tooLarge ? 413 : 400,
      PRIVATE_HEADERS,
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
      return redirectArticle(body.data.articleId, "created");
    }
    if (response.status === 401) return redirectResponse("/wall/login", 303);
    if (response.status === 503) return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
    const code = await errorCodeOf(response);
    return htmlResponse(renderNewDraftPage({ error: code, values: payload }), response.status === 422 || response.status === 409 ? 400 : 400, PRIVATE_HEADERS);
  } catch {
    return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
  }
}

async function handleImport(request: Request, env: Env): Promise<Response> {
  if (request.method === "GET" || request.method === "HEAD") {
    const gate = await gateSession(env, request);
    if (!gate.ok) return gate.response;
    return htmlResponse(renderImportPage(), 200, PRIVATE_HEADERS);
  }
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden"), 403, PRIVATE_HEADERS);
  const gate = await gateSession(env, request);
  if (!gate.ok) return gate.response;
  const { form, tooLarge } = await readForm(request, 262144);
  if (!form) {
    return htmlResponse(renderImportPage({ error: tooLarge ? "payload_too_large" : "invalid_input" }), tooLarge ? 413 : 400, PRIVATE_HEADERS);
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
      return htmlResponse(renderImportPage({ error: "invalid_json", payload: payloadRaw.slice(0, 8000), values: fields }), 400, PRIVATE_HEADERS);
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return htmlResponse(renderImportPage({ error: "invalid_input", payload: payloadRaw.slice(0, 8000), values: fields }), 400, PRIVATE_HEADERS);
    }
    payload = parsed;
  } else {
    if (!fields.externalSubmissionId || !fields.title || !fields.body.trim()) {
      return htmlResponse(renderImportPage({ error: "invalid_input", values: fields }), 400, PRIVATE_HEADERS);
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
      if (body.data?.articleId) return redirectArticle(body.data.articleId, "imported");
      return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
    }
    if (response.status === 401) return redirectResponse("/wall/login", 303);
    if (response.status >= 500) return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
    const code = await errorCodeOf(response);
    return htmlResponse(
      renderImportPage({ error: code, payload: payloadRaw.slice(0, 8000), values: fields }),
      response.status === 409 || response.status === 422 ? 400 : 400,
      PRIVATE_HEADERS,
    );
  } catch {
    return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
  }
}

async function handleArticleDetail(request: Request, env: Env, url: URL, articleId: string): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  if (!UUID_RE.test(articleId)) return htmlResponse(renderNotFoundPage(), 404, PRIVATE_HEADERS);
  const gate = await gateSession(env, request);
  if (!gate.ok) return gate.response;
  const result = await fetchArticle(env, request, articleId);
  if (result.status === 404) return htmlResponse(renderNotFoundPage(), 404, PRIVATE_HEADERS);
  if (result.status === 401) return redirectResponse("/wall/login", 303);
  if (result.status === 403) return htmlResponse(renderDenyPage("forbidden"), 403, PRIVATE_HEADERS);
  if (result.status !== 200 || !result.article) {
    return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
  }
  const notice = url.searchParams.get("notice");
  const error = url.searchParams.get("error");
  return htmlResponse(renderArticleDetailPage(result.article, { notice, error }), 200, PRIVATE_HEADERS);
}

async function handleArticleAction(
  request: Request,
  env: Env,
  articleId: string,
  action: string,
  revisionId?: string,
  citationId?: string,
): Promise<Response> {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  if (!isSameOriginPost(request)) return htmlResponse(renderDenyPage("forbidden"), 403, PRIVATE_HEADERS);
  if (!UUID_RE.test(articleId) || (revisionId !== undefined && !UUID_RE.test(revisionId)) || (citationId !== undefined && !UUID_RE.test(citationId))) {
    return htmlResponse(renderNotFoundPage(), 404, PRIVATE_HEADERS);
  }
  const gate = await gateSession(env, request);
  if (!gate.ok) return gate.response;
  const { form, tooLarge } = await readForm(request, 262144);
  if (tooLarge) return redirectArticle(articleId, null, "payload_too_large");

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
    if (raw !== "true" && raw !== "false") return redirectArticle(articleId, null, "invalid_input");
    path = `/api/research/articles/${articleId}/revisions/${revisionId}/citations/${citationId}/approval`;
    payload = { publicApproved: raw === "true" };
    notice = "citation_approved";
  } else if (action === "publish") {
    if (form?.get("confirm") !== "PUBLISH") return redirectArticle(articleId, null, "invalid_input");
    path = `/api/research/articles/${articleId}/publish`;
    notice = "published";
  } else if (action === "revoke") {
    if (form?.get("confirm") !== "REVOKE") return redirectArticle(articleId, null, "invalid_input");
    path = `/api/research/articles/${articleId}/revoke`;
    notice = "revoked";
  } else if (action === "archive") {
    path = `/api/research/articles/${articleId}/archive`;
    notice = "archived";
  } else if (action === "revisions") {
    if (!form) return redirectArticle(articleId, null, "invalid_input");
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
    return htmlResponse(renderNotFoundPage(), 404, PRIVATE_HEADERS);
  }

  try {
    const response = await researchCall(env, request, "POST", path, payload);
    if (response.status >= 200 && response.status < 300) return redirectArticle(articleId, notice);
    if (response.status === 401) return redirectResponse("/wall/login", 303);
    if (response.status === 503) return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
    return redirectArticle(articleId, null, await errorCodeOf(response));
  } catch {
    return htmlResponse(renderDenyPage("unavailable"), 503, PRIVATE_HEADERS);
  }
}

async function handleWallMedia(request: Request, env: Env, mediaId: string): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "method_not_allowed" }, 405, PRIVATE_HEADERS);
  }
  if (!UUID_RE.test(mediaId)) return jsonResponse({ error: "not_found" }, 404, PRIVATE_HEADERS);
  const gate = await gateSession(env, request);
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

export async function handleRequest(request: Request, env: Env = {}): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === "/api/research/submissions") return handleSubmissionProxy(request, env);

  if (url.pathname === "/robots.txt") return handleRobotsTxt(request);
  if (url.pathname === "/sitemap.xml") return handleBlogSitemap(request, env);
  if (url.pathname.startsWith("/media/")) {
    const mediaParts = url.pathname.split("/").filter(Boolean);
    if (mediaParts.length === 2) return handlePublicMedia(request, env, mediaParts[1]);
    return jsonResponse({ error: "not_found" }, 404, { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" });
  }

  if (url.pathname === "/health") {
    return jsonResponse({ status: "ok", service: SERVICE_NAME }, 200, BASE_SECURITY_HEADERS);
  }

  if (url.pathname === "/" || url.pathname === "/design-system") {
    return htmlResponse(renderShowcasePage(), 200, {
      ...BASE_SECURITY_HEADERS,
      "Content-Type": "text/html; charset=utf-8",
    });
  }

  const wallPath = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
  if (wallPath === "/blog") return handleBlogList(request, env, url);
  if (wallPath.startsWith("/blog/category/")) {
    const parts = wallPath.split("/").filter(Boolean);
    if (parts.length !== 3 || !SLUG_RE.test(parts[2])) return blogHtml(renderBlogErrorPage("not_found"), 404);
    return handleBlogList(request, env, url, { category: parts[2] });
  }
  if (wallPath.startsWith("/blog/tag/")) {
    const parts = wallPath.split("/").filter(Boolean);
    if (parts.length !== 3 || !SLUG_RE.test(parts[2])) return blogHtml(renderBlogErrorPage("not_found"), 404);
    return handleBlogList(request, env, url, { tag: parts[2] });
  }
  if (wallPath.startsWith("/blog/")) {
    const parts = wallPath.split("/").filter(Boolean);
    if (parts.length !== 2) return blogHtml(renderBlogErrorPage("not_found"), 404);
    return handleBlogArticle(request, env, parts[1]);
  }
  if (wallPath === "/wall/import") return handleImport(request, env);
  if (wallPath === "/wall/articles/new") return handleNewDraft(request, env);
  if (wallPath.startsWith("/wall/articles/")) {
    const parts = wallPath.split("/").filter(Boolean); // wall, articles, ...
    const articleId = parts[2] ?? "";
    if (parts.length === 3) return handleArticleDetail(request, env, url, articleId);
    if (parts.length === 4 && parts[3] === "submit-review") return handleArticleAction(request, env, articleId, "submit-review");
    if (parts.length === 4 && parts[3] === "publish") return handleArticleAction(request, env, articleId, "publish");
    if (parts.length === 4 && parts[3] === "revoke") return handleArticleAction(request, env, articleId, "revoke");
    if (parts.length === 4 && parts[3] === "archive") return handleArticleAction(request, env, articleId, "archive");
    if (parts.length === 4 && parts[3] === "revisions") return handleArticleAction(request, env, articleId, "revisions");
    if (parts.length === 6 && parts[3] === "revisions" && parts[5] === "approve") {
      return handleArticleAction(request, env, articleId, "approve", parts[4]);
    }
    if (parts.length === 8 && parts[3] === "revisions" && parts[5] === "citations" && parts[7] === "approval") {
      return handleArticleAction(request, env, articleId, "citation", parts[4], parts[6]);
    }
    return jsonResponse({ error: "not_found", service: SERVICE_NAME }, 404, PRIVATE_HEADERS);
  }
  if (wallPath.startsWith("/wall/media/")) {
    const parts = wallPath.split("/").filter(Boolean);
    if (parts.length === 3) return handleWallMedia(request, env, parts[2]);
  }
  if (wallPath === "/wall") return handleWall(request, env, url);
  if (wallPath === "/wall/login") return handleLogin(request, env, url);
  if (wallPath === "/wall/logout") return handleLogout(request, env);
  if (wallPath === "/wall/setup") return handleSetup(request, env, url);

  return jsonResponse({ error: "not_found", service: SERVICE_NAME }, 404, BASE_SECURITY_HEADERS);
}

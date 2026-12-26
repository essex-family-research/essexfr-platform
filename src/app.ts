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
import type { Env } from "./env";
import {
  backendConfigured,
  checkSession,
  fetchArticles,
  parseTab,
  signIn,
  signOut,
  submitOwnerSetup,
} from "./wall/backend";
import {
  renderDenyPage,
  renderLoginPage,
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

async function readForm(request: Request): Promise<URLSearchParams | null> {
  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.includes("application/x-www-form-urlencoded")) return null;
  const text = await request.text();
  if (text.length > 8192) return null;
  return new URLSearchParams(text);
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
  const form = await readForm(request);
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
  const form = await readForm(request);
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

export async function handleRequest(request: Request, env: Env = {}): Promise<Response> {
  const url = new URL(request.url);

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
  if (wallPath === "/wall") return handleWall(request, env, url);
  if (wallPath === "/wall/login") return handleLogin(request, env, url);
  if (wallPath === "/wall/logout") return handleLogout(request, env);
  if (wallPath === "/wall/setup") return handleSetup(request, env, url);

  return jsonResponse({ error: "not_found", service: SERVICE_NAME }, 404, BASE_SECURITY_HEADERS);
}

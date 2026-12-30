// Wills Community-auth companion (collections contract
// docs/wills-identity-contract.md @ df64bcc).
//
// Same-host member-only proxy: /wills/ + /api/wills/* + the collections
// Astro assets (/_astro/*, favicon) are forwarded ONLY through the
// COLLECTIONS Service Binding (no public fetch fallback). Guests are sent
// to Community sign-in with a /wills/-only returnTo. Members get a FRESH
// short-lived HMAC identity ticket minted per request (including every PDF
// range request): x-essex-identity is base64url JSON
// {sub, role, aud, iat, exp, nonce}, x-essex-signature is base64url
// HMAC-SHA256 over "v1." + the identity header, role member|owner,
// aud collections-wills, lifetime <= 60s, single-use nonce.
//
// Fail closed everywhere: WILLS_PROXY defaults OFF (only exact "on"
// enables; off = the Phase 1 JSON 404, like the editor gate), a missing
// binding/secret or a failed/empty session answers 503 and forwards
// nothing, and client-supplied cookie/authorization/x-essex-* headers are
// never forwarded (the forwarded header set is an allowlist built here).
// Collections Set-Cookie is never relayed.

import type { Env } from "../env";
import { fetchSession } from "../wall/backend";

export const WILLS_RETURN_TO = "/wills/";
export const WILLS_AUDIENCE = "collections-wills";
/** Ticket lifetime: 45s, inside the contract's <=60s bound. */
const TICKET_LIFETIME_SECONDS = 45;
const UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
// Astro build assets: hashed file names under /_astro/, no traversal, no
// empty segments, no backslashes or percent-escapes (URL pathname keeps
// escapes, so %2e%2e simply fails this allowlist).
const ASTRO_ASSET_RE = /^\/_astro\/[A-Za-z0-9][A-Za-z0-9._-]*(\/[A-Za-z0-9][A-Za-z0-9._-]*)*$/;
const FAVICON_PATHS = new Set(["/favicon.ico", "/favicon.svg"]);

/** WILLS_PROXY gate: only trimmed/lowercased exact "on" enables. Default off. */
export function willsEnabled(env: Env | undefined): boolean {
  const raw = env?.WILLS_PROXY;
  return typeof raw === "string" && raw.trim().toLowerCase() === "on";
}

/**
 * The ONLY returnTo this companion honours: the canonical Wills page.
 * "/wills" normalizes to "/wills/"; everything else (absolute URLs,
 * protocol-relative //host, backslashes, queries, other paths) is rejected
 * so sign-in can never become an open redirect. Flag-gated by callers.
 */
export function validateWillsReturnTo(raw: string | null | undefined): string | null {
  if (raw === "/wills/" || raw === "/wills") return WILLS_RETURN_TO;
  return null;
}

/** True for paths this companion may intercept at all (flag on only). */
export function isWillsCompanionPath(pathname: string): boolean {
  return (
    pathname === "/wills" ||
    pathname.startsWith("/wills/") ||
    pathname === "/api/wills" ||
    pathname.startsWith("/api/wills/") ||
    pathname.startsWith("/_astro/") ||
    FAVICON_PATHS.has(pathname)
  );
}

/** Strict forward allowlist. Anything else under the companion paths 404s. */
export function isAllowlistedWillsPath(pathname: string): boolean {
  if (pathname === WILLS_RETURN_TO) return true;
  if (pathname === "/api/wills/search" || pathname === "/api/wills/facets") return true;
  if (FAVICON_PATHS.has(pathname)) return true;
  if (ASTRO_ASSET_RE.test(pathname) && !pathname.split("/").includes("..")) return true;
  const parts = pathname.split("/").filter(Boolean);
  return (
    parts.length === 4 &&
    parts[0] === "api" &&
    parts[1] === "wills" &&
    UUID_RE.test(parts[2]) &&
    parts[3] === "pdf"
  );
}

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export interface WillsIdentityClaims {
  sub: string;
  role: "member" | "owner";
  aud: string;
  iat: number;
  exp: number;
  nonce: string;
}

/**
 * Mint one fresh identity ticket. A new nonce (32 random bytes, hex) and
 * iat/exp are generated on every call — tickets are never cached or reused,
 * so PDF range requests each carry their own single-use nonce.
 */
export async function mintWillsIdentityHeaders(
  secret: string,
  sub: string,
  role: "OWNER" | "MEMBER",
  nowSeconds: number = Math.floor(Date.now() / 1000),
): Promise<{ "x-essex-identity": string; "x-essex-signature": string }> {
  const nonceBytes = new Uint8Array(32);
  crypto.getRandomValues(nonceBytes);
  const nonce = [...nonceBytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  const claims: WillsIdentityClaims = {
    sub,
    role: role === "OWNER" ? "owner" : "member",
    aud: WILLS_AUDIENCE,
    iat: nowSeconds,
    exp: nowSeconds + TICKET_LIFETIME_SECONDS,
    nonce,
  };
  const identity = base64Url(new TextEncoder().encode(JSON.stringify(claims)));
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
    new TextEncoder().encode(`v1.${identity}`),
  );
  return {
    "x-essex-identity": identity,
    "x-essex-signature": base64Url(new Uint8Array(signature)),
  };
}

const PRIVATE_JSON_HEADERS: Record<string, string> = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "private, no-store",
  Vary: "Cookie",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "X-Robots-Tag": "noindex, nofollow",
};

function errorJson(error: string, status: number): Response {
  return new Response(JSON.stringify({ error }), { status, headers: PRIVATE_JSON_HEADERS });
}

/** Request headers forwarded to collections (allowlist; everything else drops). */
const FORWARD_REQUEST_HEADERS = [
  "accept",
  "accept-language",
  "user-agent",
  "range",
  "if-range",
  "if-none-match",
  "if-modified-since",
] as const;

/** Response headers relayed from collections. Set-Cookie is NEVER relayed. */
const RELAY_RESPONSE_HEADERS = [
  "content-type",
  "content-length",
  "content-range",
  "accept-ranges",
  "content-disposition",
  "etag",
  "last-modified",
  "content-security-policy",
  "retry-after",
] as const;

/**
 * Handle one companion request. Callers gate on willsEnabled(env) first;
 * with the flag off these paths fall through to the Phase 1 JSON 404 and
 * this handler never runs. `headers` carries the platform private header
 * set for redirects so CSP stays mode-correct.
 */
export async function handleWillsProxy(
  request: Request,
  env: Env,
  url: URL,
  redirectHeaders: Record<string, string>,
): Promise<Response> {
  const pathname = url.pathname;

  // Canonical page URL: /wills -> /wills/ (query preserved), before any
  // session work so guests land on sign-in with returnTo=/wills/ next hop.
  if (pathname === "/wills") {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return errorJson("method_not_allowed", 405);
    }
    return new Response(null, {
      status: 302,
      headers: { ...redirectHeaders, Location: `${WILLS_RETURN_TO}${url.search}` },
    });
  }

  if (!isAllowlistedWillsPath(pathname)) return errorJson("not_found", 404);
  if (request.method !== "GET" && request.method !== "HEAD") {
    return errorJson("method_not_allowed", 405);
  }

  // Config failure is 503 before any auth answer and forwards nothing:
  // no Service Binding, no/short secret => no ticket can be minted.
  const secret = env.COLLECTIONS_IDENTITY_HMAC_SECRET;
  if (
    !env.COLLECTIONS ||
    typeof env.COLLECTIONS.fetch !== "function" ||
    typeof secret !== "string" ||
    secret.length < 16
  ) {
    return errorJson("unavailable", 503);
  }

  // Session predicate (studio-enforced ACTIVE + OWNER/MEMBER + verified
  // email, surfaced by fetchSession): guest -> sign-in, forbidden -> 403,
  // unavailable or an empty authorId -> 503 with no forward.
  const session = await fetchSession(env, request);
  if (session.kind === "anonymous") {
    return new Response(null, {
      status: 302,
      headers: {
        ...redirectHeaders,
        Location: `/wall/login?returnTo=${encodeURIComponent(WILLS_RETURN_TO)}`,
      },
    });
  }
  if (session.kind === "forbidden") return errorJson("forbidden", 403);
  if (session.kind !== "ok" || session.authorId.trim() === "") {
    return errorJson("unavailable", 503);
  }

  let identity: { "x-essex-identity": string; "x-essex-signature": string };
  try {
    identity = await mintWillsIdentityHeaders(secret, session.authorId, session.role);
  } catch {
    return errorJson("unavailable", 503);
  }

  // Build the forwarded request from scratch: only allowlisted client
  // headers survive, so cookie / authorization / client x-essex-* /
  // x-internal-secret can never reach collections.
  const headers = new Headers();
  for (const name of FORWARD_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("x-essex-identity", identity["x-essex-identity"]);
  headers.set("x-essex-signature", identity["x-essex-signature"]);

  let backend: Response;
  try {
    backend = await env.COLLECTIONS.fetch(
      new Request(`https://collections.internal${pathname}${url.search}`, {
        method: request.method,
        headers,
        redirect: "manual",
      }),
    );
  } catch {
    return errorJson("unavailable", 503);
  }

  // Relay status/body with an allowlisted header set. Location is relayed
  // only when it is a same-host absolute path (never an internal host or an
  // external URL); Set-Cookie is dropped unconditionally.
  const responseHeaders = new Headers();
  for (const name of RELAY_RESPONSE_HEADERS) {
    const value = backend.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  const location = backend.headers.get("location");
  if (location && location.startsWith("/") && !location.startsWith("//")) {
    responseHeaders.set("Location", location);
  }
  responseHeaders.set("Cache-Control", "private, no-store");
  responseHeaders.set("Vary", "Cookie");
  responseHeaders.set("X-Content-Type-Options", "nosniff");
  responseHeaders.set("Referrer-Policy", "same-origin");
  responseHeaders.set("X-Robots-Tag", "noindex, nofollow");
  return new Response(backend.body, { status: backend.status, headers: responseHeaders });
}

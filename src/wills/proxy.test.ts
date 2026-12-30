// Wills companion tests: guest redirect, member pass-through with a fresh
// valid HMAC ticket per request, header stripping, returnTo open-redirect
// blocking, flag-off behaviour, and collections-contract-level rejection
// (forged / expired / replayed tickets) via a verifier mock that mirrors
// docs/wills-identity-contract.md. Dummy secrets only.
import { createHmac, timingSafeEqual } from "node:crypto";
import { describe, expect, it } from "vitest";
import worker from "../index";
import type { Env } from "../env";
import { isAllowlistedWillsPath, mintWillsIdentityHeaders, validateWillsReturnTo, willsEnabled } from "./proxy";

const ORIGIN = "https://preview.example";
const INTERNAL = "test-internal-secret-0123456789abcdef";
const HMAC_SECRET = "test-only-wills-hmac-secret-0123456789";
const UUID = "123e4567-e89b-12d3-a456-426614174000";

interface Call { url: string; method: string; headers: Headers }

function fetcher(handler: (call: Call) => Response | Promise<Response>, calls: Call[]): Fetcher {
  return {
    async fetch(input: RequestInfo | URL): Promise<Response> {
      const request = input as Request;
      const call: Call = { url: request.url, method: request.method, headers: new Headers(request.headers) };
      calls.push(call);
      return handler(call);
    },
  } as unknown as Fetcher;
}

const SESSION_OK = {
  role: "MEMBER", displayName: "Test Member", authorId: "author-123",
  username: "member", hasAvatar: false, avatarTheme: "wine",
};

/** Studio mock: session by cookie value; sign-in succeeds for good@example. */
function studioHandler(call: Call): Response {
  const path = new URL(call.url).pathname;
  if (path === "/api/wall/session") {
    const cookie = call.headers.get("cookie") ?? "";
    if (cookie.includes("member=1")) return Response.json(SESSION_OK);
    if (cookie.includes("owner=1")) return Response.json({ ...SESSION_OK, role: "OWNER", authorId: "owner-9" });
    if (cookie.includes("empty=1")) return Response.json({ ...SESSION_OK, authorId: "" });
    if (cookie.includes("forbidden=1")) return Response.json({ error: "forbidden" }, { status: 403 });
    if (cookie.includes("down=1")) return Response.json({ error: "x" }, { status: 500 });
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (path === "/api/auth/sign-in/email") {
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "content-type": "application/json", "set-cookie": "session=member; Path=/; HttpOnly" },
    });
  }
  if (path === "/api/wall/first-login/claim") return Response.json({ firstLogin: false });
  return new Response("unexpected", { status: 500 });
}

/**
 * Collections contract verifier mock: base64url identity + base64url
 * HMAC-SHA256 over "v1."+header, aud/role/lifetime/expiry/nonce bounds,
 * single-use nonce replay cache. Any failure => 401, catalogue-off style
 * 503 is a separate handler in its own test.
 */
function collectionsVerifier(seen = new Set<string>()) {
  return (call: Call): Response => {
    const identity = call.headers.get("x-essex-identity");
    const signature = call.headers.get("x-essex-signature");
    const reject = () => Response.json({ error: "unauthorized" }, { status: 401 });
    if (!identity || !signature) return reject();
    const expected = createHmac("sha256", HMAC_SECRET).update(`v1.${identity}`).digest();
    let provided: Buffer;
    try { provided = Buffer.from(signature, "base64url"); } catch { return reject(); }
    if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return reject();
    let claims: Record<string, unknown>;
    try { claims = JSON.parse(Buffer.from(identity, "base64url").toString("utf8")); } catch { return reject(); }
    const now = Math.floor(Date.now() / 1000);
    if (claims.aud !== "collections-wills") return reject();
    if (claims.role !== "member" && claims.role !== "owner") return reject();
    if (typeof claims.sub !== "string" || claims.sub === "") return reject();
    if (typeof claims.iat !== "number" || typeof claims.exp !== "number") return reject();
    if (claims.exp - claims.iat > 60 || claims.exp <= now || claims.iat > now + 5) return reject();
    if (typeof claims.nonce !== "string" || claims.nonce.length < 16 || claims.nonce.length > 128) return reject();
    if (seen.has(claims.nonce)) return reject();
    seen.add(claims.nonce);
    return new Response(`collections:${new URL(call.url).pathname}`, {
      status: 200,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "set-cookie": "collections=leak; Path=/",
        "x-internal-secret": "must-not-relay",
      },
    });
  };
}

function makeEnv(overrides: Partial<Env> = {}, collections = collectionsVerifier()) {
  const studioCalls: Call[] = [];
  const collectionsCalls: Call[] = [];
  const env: Env = {
    EDITORIAL_STUDIO: fetcher(studioHandler, studioCalls),
    INTERNAL_BINDING_SECRET: INTERNAL,
    COLLECTIONS: fetcher(collections, collectionsCalls),
    COLLECTIONS_IDENTITY_HMAC_SECRET: HMAC_SECRET,
    WILLS_PROXY: "on",
    ...overrides,
  };
  return { env, studioCalls, collectionsCalls };
}

const get = (path: string, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}${path}`, { headers });

describe("wills flag + allowlist + returnTo validation", () => {
  it("flag defaults off; only exact on enables", () => {
    expect(willsEnabled({})).toBe(false);
    expect(willsEnabled({ WILLS_PROXY: "off" })).toBe(false);
    expect(willsEnabled({ WILLS_PROXY: "true" })).toBe(false);
    expect(willsEnabled({ WILLS_PROXY: " ON " })).toBe(true);
  });

  it("allowlist is strict", () => {
    for (const ok of ["/wills/", "/api/wills/search", "/api/wills/facets",
      `/api/wills/${UUID}/pdf`, "/_astro/app.abc123.js", "/favicon.ico", "/favicon.svg"]) {
      expect(isAllowlistedWillsPath(ok), ok).toBe(true);
    }
    for (const bad of ["/wills", "/wills/extra", "/api/wills", "/api/wills/search/extra",
      "/api/wills/not-a-uuid/pdf", `/api/wills/${UUID}`, `/api/wills/${UUID}/pdf/extra`,
      "/_astro/", "/_astro/../secret", "/_astro/%2e%2e/secret", "/favicon.png", "/maps/"]) {
      expect(isAllowlistedWillsPath(bad), bad).toBe(false);
    }
  });

  it("returnTo accepts only canonical /wills/", () => {
    expect(validateWillsReturnTo("/wills/")).toBe("/wills/");
    expect(validateWillsReturnTo("/wills")).toBe("/wills/");
    for (const bad of ["https://evil.example/wills/", "//evil.example", "/\\evil.example",
      "/wills/../wall", "/wills/?x=1", "/community", "", null, undefined]) {
      expect(validateWillsReturnTo(bad as string), String(bad)).toBeNull();
    }
  });
});

describe("flag off behaviour", () => {
  it("/wills/ 404s and forwards nothing; returnTo ignored on sign-in", async () => {
    const { env, collectionsCalls } = makeEnv({ WILLS_PROXY: "off" });
    const res = await worker.fetch(get("/wills/", { cookie: "member=1" }), env);
    expect(res.status).toBe(404);
    expect(collectionsCalls).toHaveLength(0);

    const login = await worker.fetch(get("/wall/login?returnTo=%2Fwills%2F"), env);
    expect(login.status).toBe(200);
    expect(await login.text()).not.toContain('name="returnTo"');

    const already = await worker.fetch(
      get("/wall/login?returnTo=%2Fwills%2F", { cookie: "member=1" }), env);
    expect(already.status).toBe(302);
    expect(already.headers.get("location")).toBe("/community");
  });

  it("unset flag behaves as off", async () => {
    const { env, collectionsCalls } = makeEnv({ WILLS_PROXY: undefined });
    expect((await worker.fetch(get("/wills/"), env)).status).toBe(404);
    expect(collectionsCalls).toHaveLength(0);
  });
});

describe("guest + canonical + config failure", () => {
  it("canonical /wills -> /wills/ preserving query, before auth", async () => {
    const { env, collectionsCalls } = makeEnv();
    const res = await worker.fetch(get("/wills?q=robson"), env);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/wills/?q=robson");
    expect(collectionsCalls).toHaveLength(0);
  });

  it("guest is 302 to sign-in with returnTo=/wills/ and nothing forwards", async () => {
    const { env, collectionsCalls } = makeEnv();
    for (const path of ["/wills/", "/api/wills/search", `/_astro/app.js`, "/favicon.svg"]) {
      const res = await worker.fetch(get(path), env);
      expect(res.status, path).toBe(302);
      expect(res.headers.get("location")).toBe("/wall/login?returnTo=%2Fwills%2F");
    }
    expect(collectionsCalls).toHaveLength(0);
  });

  it("missing secret/binding, empty authorId, session down => 503, no forward", async () => {
    for (const overrides of [
      { COLLECTIONS_IDENTITY_HMAC_SECRET: undefined },
      { COLLECTIONS_IDENTITY_HMAC_SECRET: "short" },
      { COLLECTIONS: undefined },
    ] as Partial<Env>[]) {
      const { env, collectionsCalls } = makeEnv(overrides);
      const res = await worker.fetch(get("/wills/", { cookie: "member=1" }), env);
      expect(res.status).toBe(503);
      expect(collectionsCalls).toHaveLength(0);
    }
    for (const cookie of ["empty=1", "down=1"]) {
      const { env, collectionsCalls } = makeEnv();
      const res = await worker.fetch(get("/wills/", { cookie }), env);
      expect(res.status, cookie).toBe(503);
      expect(collectionsCalls).toHaveLength(0);
    }
  });

  it("forbidden session => 403, non-allowlisted => 404, POST => 405; no forward", async () => {
    const { env, collectionsCalls } = makeEnv();
    expect((await worker.fetch(get("/wills/", { cookie: "forbidden=1" }), env)).status).toBe(403);
    expect((await worker.fetch(get("/api/wills/admin", { cookie: "member=1" }), env)).status).toBe(404);
    const post = await worker.fetch(new Request(`${ORIGIN}/wills/`, { method: "POST" }), env);
    expect(post.status).toBe(405);
    expect(collectionsCalls).toHaveLength(0);
  });
});

describe("member pass-through", () => {
  it("forwards with a valid fresh ticket, strips client secrets, relays no Set-Cookie", async () => {
    const { env, collectionsCalls } = makeEnv();
    const res = await worker.fetch(get("/api/wills/search?q=robson", {
      cookie: "member=1",
      authorization: "Bearer client-token",
      "x-essex-identity": "forged",
      "x-essex-signature": "forged",
      "x-internal-secret": "client-secret",
      range: "bytes=0-99",
    }), env);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("collections:/api/wills/search");
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(res.headers.get("x-internal-secret")).toBeNull();
    expect(res.headers.get("cache-control")).toContain("no-store");

    expect(collectionsCalls).toHaveLength(1);
    const sent = collectionsCalls[0];
    expect(sent.url).toBe("https://collections.internal/api/wills/search?q=robson");
    expect(sent.headers.get("cookie")).toBeNull();
    expect(sent.headers.get("authorization")).toBeNull();
    expect(sent.headers.get("x-internal-secret")).toBeNull();
    expect(sent.headers.get("range")).toBe("bytes=0-99");
    const identity = sent.headers.get("x-essex-identity") ?? "";
    expect(identity).not.toBe("forged");
    const claims = JSON.parse(Buffer.from(identity, "base64url").toString("utf8"));
    expect(claims).toMatchObject({ sub: "author-123", role: "member", aud: "collections-wills" });
    expect(claims.exp - claims.iat).toBeLessThanOrEqual(60);
    expect(claims.nonce.length).toBeGreaterThanOrEqual(16);
  });

  it("owner maps to owner; every request (incl. PDF range) gets a fresh nonce", async () => {
    const { env, collectionsCalls } = makeEnv();
    for (let i = 0; i < 3; i++) {
      const res = await worker.fetch(get(`/api/wills/${UUID}/pdf`, {
        cookie: "owner=1", range: `bytes=${i * 100}-${i * 100 + 99}`,
      }), env);
      expect(res.status).toBe(200);
    }
    const nonces = collectionsCalls.map((c) =>
      JSON.parse(Buffer.from(c.headers.get("x-essex-identity") ?? "", "base64url").toString("utf8")));
    expect(new Set(nonces.map((c) => c.nonce)).size).toBe(3);
    expect(nonces.every((c) => c.role === "owner" && c.sub === "owner-9")).toBe(true);
  });

  it("collections catalogue-off 503 relays as 503 (before any 401 semantics)", async () => {
    const { env } = makeEnv({}, () => Response.json({ error: "unavailable" }, { status: 503 }));
    const res = await worker.fetch(get("/wills/", { cookie: "member=1" }), env);
    expect(res.status).toBe(503);
  });
});

describe("collections contract rejection (forged / expired / replayed)", () => {
  it("verifier rejects forged, expired and replayed tickets", async () => {
    const seen = new Set<string>();
    const verify = collectionsVerifier(seen);
    const call = (headers: Record<string, string>): Call => ({
      url: "https://collections.internal/wills/", method: "GET", headers: new Headers(headers),
    });
    const good = await mintWillsIdentityHeaders(HMAC_SECRET, "author-123", "MEMBER");
    expect(verify(call(good)).status).toBe(200);
    // Replay: same ticket again.
    expect(verify(call(good)).status).toBe(401);
    // Forged signature.
    const forged = await mintWillsIdentityHeaders("wrong-secret-wrong-secret-0123", "author-123", "MEMBER");
    expect(verify(call(forged)).status).toBe(401);
    // Expired (minted 120s ago, 45s lifetime).
    const expired = await mintWillsIdentityHeaders(
      HMAC_SECRET, "author-123", "MEMBER", Math.floor(Date.now() / 1000) - 120);
    expect(verify(call(expired)).status).toBe(401);
    // Tampered claims with the original signature.
    const tamperedClaims = Buffer.from(JSON.stringify({
      sub: "attacker", role: "owner", aud: "collections-wills",
      iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 45,
      nonce: "a".repeat(32),
    })).toString("base64url");
    expect(verify(call({
      "x-essex-identity": tamperedClaims,
      "x-essex-signature": good["x-essex-signature"],
    })).status).toBe(401);
  });
});

describe("sign-in returnTo flow (flag on)", () => {
  it("GET renders hidden returnTo; already-logged-in goes to /wills/", async () => {
    const { env } = makeEnv();
    const login = await worker.fetch(get("/wall/login?returnTo=%2Fwills%2F"), env);
    expect(login.status).toBe(200);
    expect(await login.text()).toContain('<input type="hidden" name="returnTo" value="/wills/">');

    const already = await worker.fetch(get("/wall/login?returnTo=%2Fwills%2F", { cookie: "member=1" }), env);
    expect(already.status).toBe(302);
    expect(already.headers.get("location")).toBe("/wills/");
  });

  it("open-redirect returnTo values are dropped everywhere", async () => {
    const { env } = makeEnv();
    for (const evil of ["https://evil.example/", "//evil.example", "/community", "/wills/../wall"]) {
      const login = await worker.fetch(
        get(`/wall/login?returnTo=${encodeURIComponent(evil)}`), env);
      expect(await login.text(), evil).not.toContain('name="returnTo"');
      const already = await worker.fetch(
        get(`/wall/login?returnTo=${encodeURIComponent(evil)}`, { cookie: "member=1" }), env);
      expect(already.headers.get("location"), evil).toBe("/community");
    }
  });

  it("POST success lands on /wills/; error re-render preserves returnTo", async () => {
    const { env } = makeEnv();
    const post = (fields: Record<string, string>) => new Request(`${ORIGIN}/wall/login`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN },
      body: new URLSearchParams(fields).toString(),
    });
    const ok = await worker.fetch(post({
      email: "member@example.org", password: "correct horse battery", returnTo: "/wills/",
    }), env);
    expect(ok.status).toBe(303);
    expect(ok.headers.get("location")).toBe("/wills/");
    expect(ok.headers.get("set-cookie")).toContain("session=member");

    // Missing password => local fields error, returnTo survives re-render.
    const bad = await worker.fetch(post({ email: "member@example.org", returnTo: "/wills/" }), env);
    expect(bad.status).toBe(400);
    expect(await bad.text()).toContain('<input type="hidden" name="returnTo" value="/wills/">');

    // Evil returnTo on POST never redirects off-site.
    const evil = await worker.fetch(post({
      email: "member@example.org", password: "correct horse battery",
      returnTo: "https://evil.example/",
    }), env);
    expect(evil.headers.get("location")).toBe("/community");
  });

  it("backend sign-in failure re-render preserves returnTo", async () => {
    const studioCalls: Call[] = [];
    const collectionsCalls: Call[] = [];
    const env: Env = {
      EDITORIAL_STUDIO: fetcher((call) => {
        if (new URL(call.url).pathname === "/api/auth/sign-in/email") {
          return Response.json({ error: "invalid" }, { status: 401 });
        }
        return studioHandler(call);
      }, studioCalls),
      INTERNAL_BINDING_SECRET: INTERNAL,
      COLLECTIONS: fetcher(collectionsVerifier(), collectionsCalls),
      COLLECTIONS_IDENTITY_HMAC_SECRET: HMAC_SECRET,
      WILLS_PROXY: "on",
    };
    const res = await worker.fetch(new Request(`${ORIGIN}/wall/login`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN },
      body: new URLSearchParams({
        email: "member@example.org", password: "wrong-password", returnTo: "/wills/",
      }).toString(),
    }), env);
    expect(res.status).toBe(401);
    expect(await res.text()).toContain('<input type="hidden" name="returnTo" value="/wills/">');
  });
});

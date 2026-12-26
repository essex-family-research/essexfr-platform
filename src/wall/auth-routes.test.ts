// Route-level tests for the auth pages (OpenSpec add-auth-pages AUTH-R2…R6):
// /wall/login (rememberMe), /wall/signup (invite-only closed state) and
// /wall/forgot (honest reset-email state) through the Worker with a mocked
// service binding. Golden legacy (V50_SHELL=off) bytes stay in wall.test.ts.

import { describe, expect, it } from "vitest";
import worker from "../index";
import type { Env } from "../env";
import { v50Csp, legacyCsp } from "../shell/script-hash";
import {
  EMAIL_INVALID_ERROR,
  FORGOT_FAILED_ERROR,
  FORGOT_FIELDS_ERROR,
  FORGOT_RATE_LIMIT_ERROR,
  FORGOT_SENT_NOTICE,
  FORGOT_UNAVAILABLE_MESSAGE,
  SIGNIN_FIELDS_ERROR,
  SIGNIN_GENERIC_ERROR,
  SIGNIN_RATE_LIMIT_ERROR,
  SIGNUP_CLOSED_ERROR,
  SIGNUP_FIELDS_ERROR,
  SIGNUP_RATE_LIMIT_ERROR,
} from "./auth-pages";

const ORIGIN = "https://preview.example";
const SECRET = "platform-test-internal-secret-0123456789";
const AUTH_CSP = v50Csp([], { imgPublicMedia: true });
const WALL_CSP = v50Csp();

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

type Handler = (call: RecordedCall) => Response | Promise<Response>;

function makeEnv(handler: Handler, extra: Partial<Env> = {}): { env: Env; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetcher = {
    async fetch(input: RequestInfo | URL): Promise<Response> {
      const request = input as Request;
      const body = request.method === "GET" || request.method === "HEAD" ? null : await request.text();
      const call: RecordedCall = {
        url: request.url,
        method: request.method,
        headers: new Headers(request.headers),
        body,
      };
      calls.push(call);
      return handler(call);
    },
  };
  return {
    env: { EDITORIAL_STUDIO: fetcher as unknown as Fetcher, INTERNAL_BINDING_SECRET: SECRET, ...extra },
    calls,
  };
}

function formPost(path: string, fields: Record<string, string>, headers: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}${path}`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, ...headers },
    body: new URLSearchParams(fields).toString(),
  });
}

function mainOf(html: string): string {
  return html.match(/<main id="main">([\s\S]*)<\/main>/)?.[1] ?? "";
}

/** True when the page claims a reset email was sent (the honest negative is excluded). */
function claimsSent(html: string): boolean {
  return /on its way|email sent|check your inbox|(?<!Nothing )has been sent/i.test(html.replaceAll("Nothing has been sent.", ""));
}

async function jsonBody(call: RecordedCall | undefined): Promise<Record<string, unknown>> {
  expect(call?.body).toBeTruthy();
  return JSON.parse(call?.body ?? "{}") as Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Headers, CSP, rendering
// ---------------------------------------------------------------------------

describe("auth page headers and CSP (AUTH-R1, AUTH-R6)", () => {
  it("v50 auth pages: private no-store, Vary Cookie, noindex, shell hash + public-media img-src", async () => {
    const { env } = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/auth-config")) {
        return Response.json({ passwordResetEmail: false }, { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    for (const path of ["/wall/login", "/wall/login?setup=ok", "/wall/signup", "/wall/forgot"]) {
      const res = await worker.fetch(new Request(`${ORIGIN}${path}`), env);
      expect(res.status, path).toBe(200);
      expect(res.headers.get("cache-control"), path).toBe("private, no-store");
      expect(res.headers.get("vary"), path).toContain("Cookie");
      expect(res.headers.get("pragma"), path).toBe("no-cache");
      expect(res.headers.get("x-robots-tag"), path).toBe("noindex, nofollow");
      expect(res.headers.get("referrer-policy"), path).toBe("same-origin");
      expect(res.headers.get("content-security-policy"), path).toBe(AUTH_CSP);
      expect(res.headers.get("content-security-policy"), path).not.toBe(WALL_CSP);
      const html = await res.text();
      expect(html, path).toContain('<meta name="robots" content="noindex, nofollow">');
      expect((html.match(/<script\b/g) ?? []).length, path).toBe(1);
    }
  });

  it("auth CSP lists the shell hash once, public-media img-src only, and leaves other routes unchanged", async () => {
    expect(AUTH_CSP).toBe(
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-ArRtmNwhXkmOoDh9T47bthyvD99FZxshtsp2do86Y1g='; img-src 'self' https://public-media.essexfr.org; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    );
    expect(WALL_CSP).toContain("; img-src 'self'; ");
    expect(WALL_CSP).not.toContain("public-media");
    // /community keeps its two-hash + connect-src CSP with img-src 'self'
    const { env } = makeEnv(() => Response.json({ items: [], nextCursor: null }, { status: 200 }));
    const community = await worker.fetch(new Request(`${ORIGIN}/community`), env);
    expect(community.status).toBe(200);
    const communityCsp = community.headers.get("content-security-policy") ?? "";
    expect(communityCsp).toContain("img-src 'self';");
    expect(communityCsp).not.toContain("public-media.essexfr.org");
    expect(communityCsp).toContain("connect-src 'self'");
  });

  it("error re-renders of /wall/login use the auth CSP and generic escaped messages (AUTH-R2)", async () => {
    const { env, calls } = makeEnv(() => Response.json({ message: "Invalid email or password" }, { status: 401 }));
    const res = await worker.fetch(
      formPost("/wall/login", { email: "owner@example.invalid", password: "wrong-password-123" }),
      env,
    );
    expect(res.status).toBe(401);
    expect(res.headers.get("content-security-policy")).toBe(AUTH_CSP);
    const html = await res.text();
    expect(html).toContain('role="alert"');
    expect(html).toContain(SIGNIN_GENERIC_ERROR);
    expect(html).not.toContain("owner@example.invalid");
    expect(html).not.toContain("Invalid email or password");
    expect(calls).toHaveLength(1);

    const limited = makeEnv(() => new Response("rate limited", { status: 429 }));
    const res2 = await worker.fetch(
      formPost("/wall/login", { email: "owner@example.invalid", password: "wrong-password-123" }),
      limited.env,
    );
    expect(res2.status).toBe(429);
    expect(res2.headers.get("content-security-policy")).toBe(AUTH_CSP);
    expect(await res2.text()).toContain(SIGNIN_RATE_LIMIT_ERROR);
  });

  it("legacy mode (V50_SHELL=off): new routes are Phase 1 JSON 404 and login keeps legacy CSP", async () => {
    const { env, calls } = makeEnv(() => new Response("unexpected", { status: 500 }), { V50_SHELL: "off" });
    for (const path of ["/wall/signup", "/wall/forgot"]) {
      const res = await worker.fetch(new Request(`${ORIGIN}${path}`), env);
      expect(res.status, path).toBe(404);
      expect(res.headers.get("content-type"), path).toContain("application/json");
      await expect(res.json(), path).resolves.toMatchObject({ error: "not_found" });
      const post = await worker.fetch(formPost(path, { email: "a@b.co", password: "x" }), env);
      expect(post.status, `POST ${path}`).toBe(404);
      await expect(post.json(), `POST ${path}`).resolves.toMatchObject({ error: "not_found" });
    }
    const login = await worker.fetch(new Request(`${ORIGIN}/wall/login`), env);
    expect(login.status).toBe(200);
    expect(login.headers.get("content-security-policy")).toBe(legacyCsp());
    await expect(login.text()).resolves.toContain("Owner sign in");
    expect(calls).toHaveLength(0);
  });

  it("sign-in page (v50) keeps the setup notice, forgot/signup links and hidden providers", async () => {
    const { env } = makeEnv(() => new Response("unexpected", { status: 500 }));
    const res = await worker.fetch(new Request(`${ORIGIN}/wall/login?setup=ok`), env);
    const html = await res.text();
    expect(html).toContain("Password saved. Sign in with your email and password.");
    expect(html).toContain('role="status"');
    expect(html).toContain('href="/wall/forgot"');
    expect(html).toContain('href="/wall/signup"');
    expect(html).not.toMatch(/Google|Passkey|Apple/);
  });
});

// ---------------------------------------------------------------------------
// Sign-in: rememberMe (AUTH-R2)
// ---------------------------------------------------------------------------

describe("POST /wall/login — Remember me forwarded truthfully (AUTH-R2)", () => {
  const denied = () => Response.json({ message: "Invalid email or password" }, { status: 401 });

  it("sends rememberMe:true only when the checkbox was submitted", async () => {
    const on = makeEnv(denied);
    await worker.fetch(
      formPost("/wall/login", { email: "Owner@Example.invalid", password: "synthetic-password-123", rememberMe: "on" }),
      on.env,
    );
    expect(await jsonBody(on.calls[0])).toEqual({
      email: "owner@example.invalid",
      password: "synthetic-password-123",
      rememberMe: true,
    });

    const off = makeEnv(denied);
    await worker.fetch(
      formPost("/wall/login", { email: "owner@example.invalid", password: "synthetic-password-123" }),
      off.env,
    );
    expect(await jsonBody(off.calls[0])).toEqual({
      email: "owner@example.invalid",
      password: "synthetic-password-123",
      rememberMe: false,
    });

    // A raw client sending another value is not treated as "remembered".
    const odd = makeEnv(denied);
    await worker.fetch(
      formPost("/wall/login", { email: "owner@example.invalid", password: "synthetic-password-123", rememberMe: "false" }),
      odd.env,
    );
    expect((await jsonBody(odd.calls[0])).rememberMe).toBe(false);
  });

  it("rejects malformed sign-in posts locally without a backend call", async () => {
    const { env, calls } = makeEnv(() => new Response("unexpected", { status: 500 }));
    const empty = await worker.fetch(formPost("/wall/login", { email: "", password: "" }), env);
    expect(empty.status).toBe(400);
    expect(empty.headers.get("content-security-policy")).toBe(AUTH_CSP);
    expect(await empty.text()).toContain(SIGNIN_FIELDS_ERROR);
    const wrongType = await worker.fetch(
      new Request(`${ORIGIN}/wall/login`, { method: "POST", headers: { origin: ORIGIN, "content-type": "application/json" }, body: "{}" }),
      env,
    );
    expect(wrongType.status).toBe(400);
    expect(calls).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Sign-up: invite-only closed state (AUTH-R3)
// ---------------------------------------------------------------------------

describe("POST /wall/signup — invite-only, closed, truthful (AUTH-R3)", () => {
  const signupFields = {
    inviteCode: "SYNTHETIC-INVITE-CODE-0001",
    name: "Synthetic Signup Attempt",
    email: "Synthetic.Signup@Wall-Preview.Invalid",
    password: "Synthetic-Password-0001!",
  };

  it("calls sign-up/email with only name/email/password, maps 4xx to 403 invite-only, echoes nothing, relays no cookie", async () => {
    const { env, calls } = makeEnv(
      () =>
        new Response(JSON.stringify({ code: "EMAIL_PASSWORD_SIGN_UP_DISABLED", message: "Email and password sign up is not enabled" }), {
          status: 400,
          headers: { "content-type": "application/json", "set-cookie": "essexfr.session_token=must-not-relay; Path=/; HttpOnly; Secure" },
        }),
    );
    const res = await worker.fetch(formPost("/wall/signup", signupFields), env);
    expect(res.status).toBe(403);
    expect(res.headers.get("content-security-policy")).toBe(AUTH_CSP);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://editorial-studio.internal/api/auth/sign-up/email");
    expect(calls[0].method).toBe("POST");
    expect(calls[0].headers.get("x-internal-secret")).toBe(SECRET);
    expect(calls[0].headers.get("origin")).toBe(ORIGIN);
    expect(await jsonBody(calls[0])).toEqual({
      name: "Synthetic Signup Attempt",
      email: "synthetic.signup@wall-preview.invalid",
      password: "Synthetic-Password-0001!",
    });
    expect(calls[0].body).not.toContain("SYNTHETIC-INVITE-CODE-0001");
    expect(calls[0].body).not.toContain("inviteCode");
    const html = await res.text();
    expect(html).toContain('class="auth-alert" role="alert"');
    expect(html).toContain(SIGNUP_CLOSED_ERROR);
    expect(html).not.toContain("Synthetic-Password-0001!");
    expect(html).not.toContain("SYNTHETIC-INVITE-CODE-0001");
    expect(html).not.toContain("synthetic.signup@wall-preview.invalid");
    expect(html).not.toMatch(/account created|welcome!|check your inbox|email sent/i);
  });

  it("answers identically for an existing-looking and a fresh email", async () => {
    const handler = () => Response.json({ code: "EMAIL_PASSWORD_SIGN_UP_DISABLED" }, { status: 400 });
    const a = makeEnv(handler);
    const b = makeEnv(handler);
    const resA = await worker.fetch(
      formPost("/wall/signup", { ...signupFields, email: "synthetic-owner@wall-preview.invalid" }),
      a.env,
    );
    const resB = await worker.fetch(
      formPost("/wall/signup", { ...signupFields, email: "brand-new-person-0000@wall-preview.invalid" }),
      b.env,
    );
    expect(resA.status).toBe(resB.status);
    expect(resA.status).toBe(403);
    expect(await resA.text()).toBe(await resB.text());
  });

  it("preserves the 429 rate-limit answer", async () => {
    const { env } = makeEnv(() => new Response("Too many requests", { status: 429 }));
    const res = await worker.fetch(formPost("/wall/signup", signupFields), env);
    expect(res.status).toBe(429);
    const html = await res.text();
    expect(html).toContain(SIGNUP_RATE_LIMIT_ERROR);
    expect(html).toContain('role="alert"');
    expect(html).not.toContain(SIGNUP_CLOSED_ERROR);
  });

  it("fails closed on an unexpected 2xx: 503 deny page, no cookie relayed, no success claim", async () => {
    const { env } = makeEnv(
      () =>
        new Response(JSON.stringify({ user: { id: "u1" }, token: "t" }), {
          status: 200,
          headers: { "content-type": "application/json", "set-cookie": "essexfr.session_token=evil; Path=/; HttpOnly; Secure" },
        }),
    );
    const res = await worker.fetch(formPost("/wall/signup", signupFields), env);
    expect(res.status).toBe(503);
    expect(res.headers.get("set-cookie")).toBeNull();
    const html = await res.text();
    expect(html).toContain("Temporarily unavailable");
    expect(html).not.toContain("Create account");
    expect(html).not.toContain(SIGNUP_CLOSED_ERROR);
  });

  it("maps backend 5xx and thrown binding errors to the 503 deny page", async () => {
    const five = makeEnv(() => new Response("boom", { status: 500 }));
    expect((await worker.fetch(formPost("/wall/signup", signupFields), five.env)).status).toBe(503);
    const thrown = makeEnv(() => {
      throw new Error("binding down");
    });
    expect((await worker.fetch(formPost("/wall/signup", signupFields), thrown.env)).status).toBe(503);
  });

  it("rejects cross-origin posts before any backend call", async () => {
    const { env, calls } = makeEnv(() => new Response("unexpected", { status: 500 }));
    const missing = await worker.fetch(
      new Request(`${ORIGIN}/wall/signup`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: "email=a%40b.co",
      }),
      env,
    );
    expect(missing.status).toBe(403);
    const foreign = await worker.fetch(
      formPost("/wall/signup", signupFields, { origin: "https://evil.example" }),
      env,
    );
    expect(foreign.status).toBe(403);
    expect(calls).toHaveLength(0);
  });

  it("returns the 400 field error for a non-form body without calling the backend", async () => {
    const { env, calls } = makeEnv(() => new Response("unexpected", { status: 500 }));
    const res = await worker.fetch(
      new Request(`${ORIGIN}/wall/signup`, { method: "POST", headers: { origin: ORIGIN, "content-type": "text/plain" }, body: "x" }),
      env,
    );
    expect(res.status).toBe(400);
    expect(await res.text()).toContain(SIGNUP_FIELDS_ERROR);
    expect(calls).toHaveLength(0);
  });

  it("GET works without a backend session call and fails closed when the binding is missing", async () => {
    const { env, calls } = makeEnv(() => new Response("unexpected", { status: 500 }));
    const ok = await worker.fetch(new Request(`${ORIGIN}/wall/signup`), env);
    expect(ok.status).toBe(200);
    expect(calls).toHaveLength(0);
    const html = await ok.text();
    expect(html).toContain("Essex Family Research is invite-only while we beta test.");
    expect(html).toContain('href="/wall/login"');

    const noBackend = await worker.fetch(new Request(`${ORIGIN}/wall/signup`), {});
    expect(noBackend.status).toBe(503);
    const noBackendPost = await worker.fetch(formPost("/wall/signup", signupFields), {});
    expect(noBackendPost.status).toBe(503);
  });

  it("rejects non-GET/POST methods with 405 JSON", async () => {
    const { env } = makeEnv(() => new Response("unexpected", { status: 500 }));
    const res = await worker.fetch(new Request(`${ORIGIN}/wall/signup`, { method: "DELETE" }), env);
    expect(res.status).toBe(405);
  });
});

// ---------------------------------------------------------------------------
// Forgot password (AUTH-R4)
// ---------------------------------------------------------------------------

describe("/wall/forgot — honest reset-email state (AUTH-R4)", () => {
  const email = "synthetic-owner@wall-preview.invalid";

  it("unavailable (preview today): GET 200 honest notice; POST 503 honest alert, no reset call, no sent claim", async () => {
    const { env, calls } = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/auth-config")) {
        return Response.json({ passwordResetEmail: false }, { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    const get = await worker.fetch(new Request(`${ORIGIN}/wall/forgot`), env);
    expect(get.status).toBe(200);
    expect(get.headers.get("content-security-policy")).toBe(AUTH_CSP);
    const getMain = mainOf(await get.text());
    expect(getMain).toContain('role="status"');
    expect(getMain).toContain(FORGOT_UNAVAILABLE_MESSAGE);
    expect(claimsSent(getMain)).toBe(false);

    calls.length = 0;
    const post = await worker.fetch(formPost("/wall/forgot", { email }), env);
    expect(post.status).toBe(503);
    expect(post.headers.get("content-security-policy")).toBe(AUTH_CSP);
    const postMain = mainOf(await post.text());
    expect(postMain).toContain('class="auth-alert" role="alert"');
    expect(postMain).toContain(FORGOT_UNAVAILABLE_MESSAGE);
    expect(claimsSent(postMain)).toBe(false);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://editorial-studio.internal/api/wall/auth-config");
    expect(calls.some((c) => c.url.includes("request-password-reset"))).toBe(false);
  });

  it("unavailable: same honest answer for existing-looking and fresh emails", async () => {
    const handler = (call: RecordedCall) =>
      call.url.endsWith("/api/wall/auth-config")
        ? Response.json({ passwordResetEmail: false }, { status: 200 })
        : new Response("unexpected", { status: 500 });
    const a = await worker.fetch(formPost("/wall/forgot", { email }), makeEnv(handler).env);
    const b = await worker.fetch(formPost("/wall/forgot", { email: "someone-new@wall-preview.invalid" }), makeEnv(handler).env);
    expect(a.status).toBe(503);
    expect(b.status).toBe(503);
    expect(await a.text()).toBe(await b.text());
  });

  it("configured: GET shows the plain form; POST calls request-password-reset and returns the enumeration-safe 200", async () => {
    const seen: RecordedCall[] = [];
    const handler = (call: RecordedCall) => {
      if (call.url.endsWith("/api/wall/auth-config")) {
        return Response.json({ passwordResetEmail: true }, { status: 200 });
      }
      if (call.url.endsWith("/api/auth/request-password-reset")) {
        seen.push(call);
        return Response.json({ status: true, message: "If this email exists in our system, check your email for the reset link" }, { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    };
    const { env } = makeEnv(handler);
    const get = await worker.fetch(new Request(`${ORIGIN}/wall/forgot`), env);
    expect(get.status).toBe(200);
    const getMain = mainOf(await get.text());
    expect(getMain).not.toContain(FORGOT_UNAVAILABLE_MESSAGE);
    expect(getMain).not.toContain('role="status"');
    expect(getMain).not.toContain('role="alert"');

    const bodies: string[] = [];
    for (const address of [email, "fresh-address@wall-preview.invalid"]) {
      const res = await worker.fetch(formPost("/wall/forgot", { email: address }), env);
      expect(res.status).toBe(200);
      const main = mainOf(await res.text());
      expect(main).toContain('role="status"');
      expect(main).toContain(FORGOT_SENT_NOTICE);
      expect(main).not.toContain(FORGOT_UNAVAILABLE_MESSAGE);
      expect(main).not.toContain("Nothing has been sent");
      bodies.push(main);
    }
    expect(bodies[0]).toBe(bodies[1]);
    expect(seen).toHaveLength(2);
    expect(seen[0].url).toBe("https://editorial-studio.internal/api/auth/request-password-reset");
    expect(seen[0].headers.get("origin")).toBe(ORIGIN);
    expect(await jsonBody(seen[0])).toEqual({
      email,
      redirectTo: `${ORIGIN}/wall/reset-password`,
    });
  });

  it("configured: invalid email 400 locally, 429 rate limit, 400/422 invalid, 5xx + throw → honest 503", async () => {
    const config = () => Response.json({ passwordResetEmail: true }, { status: 200 });

    const invalidEnv = makeEnv((call) => (call.url.endsWith("/auth-config") ? config() : new Response("unexpected", { status: 500 })));
    const invalid = await worker.fetch(formPost("/wall/forgot", { email: "not-an-email" }), invalidEnv.env);
    expect(invalid.status).toBe(400);
    expect(invalid.headers.get("content-security-policy")).toBe(AUTH_CSP);
    expect(await invalid.text()).toContain(EMAIL_INVALID_ERROR);
    expect(invalidEnv.calls.some((c) => c.url.includes("request-password-reset"))).toBe(false);

    const limitedEnv = makeEnv((call) => {
      if (call.url.endsWith("/auth-config")) return config();
      return new Response("Too many requests", { status: 429 });
    });
    const limited = await worker.fetch(formPost("/wall/forgot", { email }), limitedEnv.env);
    expect(limited.status).toBe(429);
    expect(await limited.text()).toContain(FORGOT_RATE_LIMIT_ERROR);

    const badEmailEnv = makeEnv((call) => {
      if (call.url.endsWith("/auth-config")) return config();
      return Response.json({ code: "INVALID_EMAIL" }, { status: 400 });
    });
    const badEmail = await worker.fetch(formPost("/wall/forgot", { email }), badEmailEnv.env);
    expect(badEmail.status).toBe(400);
    expect(await badEmail.text()).toContain(EMAIL_INVALID_ERROR);

    const failedEnv = makeEnv((call) => {
      if (call.url.endsWith("/auth-config")) return config();
      return new Response("boom", { status: 500 });
    });
    const failed = await worker.fetch(formPost("/wall/forgot", { email }), failedEnv.env);
    expect(failed.status).toBe(503);
    const failedHtml = await failed.text();
    expect(failedHtml).toContain(FORGOT_FAILED_ERROR);
    expect(failedHtml).not.toContain(FORGOT_SENT_NOTICE);
    expect(failedHtml).not.toMatch(/on its way/i);

    const thrownEnv = makeEnv((call) => {
      if (call.url.endsWith("/auth-config")) return config();
      throw new Error("binding down");
    });
    const thrown = await worker.fetch(formPost("/wall/forgot", { email }), thrownEnv.env);
    expect(thrown.status).toBe(503);
    expect(await thrown.text()).toContain(FORGOT_FAILED_ERROR);

    const noFormEnv = makeEnv((call) => (call.url.endsWith("/auth-config") ? config() : new Response("unexpected", { status: 500 })));
    const noForm = await worker.fetch(
      new Request(`${ORIGIN}/wall/forgot`, { method: "POST", headers: { origin: ORIGIN, "content-type": "text/plain" }, body: "x" }),
      noFormEnv.env,
    );
    expect(noForm.status).toBe(400);
    expect(await noForm.text()).toContain(FORGOT_FIELDS_ERROR);
    expect(noFormEnv.calls.some((c) => c.url.includes("request-password-reset"))).toBe(false);
  });

  it("capability unavailable: fail closed with 503 deny and no reset call", async () => {
    for (const handler of [() => new Response("boom", { status: 500 }), () => Response.json({ passwordResetEmail: "yes" }, { status: 200 })]) {
      const { env, calls } = makeEnv(handler);
      const get = await worker.fetch(new Request(`${ORIGIN}/wall/forgot`), env);
      expect(get.status).toBe(503);
      expect(await get.text()).toContain("Temporarily unavailable");
      const post = await worker.fetch(formPost("/wall/forgot", { email }), env);
      expect(post.status).toBe(503);
      expect(calls.every((c) => c.url.endsWith("/api/wall/auth-config"))).toBe(true);
    }
    const noBackend = await worker.fetch(new Request(`${ORIGIN}/wall/forgot`), {});
    expect(noBackend.status).toBe(503);
  });

  it("rejects cross-origin posts before any backend call and non-GET/POST with 405", async () => {
    const { env, calls } = makeEnv(() => new Response("unexpected", { status: 500 }));
    const missing = await worker.fetch(
      new Request(`${ORIGIN}/wall/forgot`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: `email=${encodeURIComponent(email)}`,
      }),
      env,
    );
    expect(missing.status).toBe(403);
    const foreign = await worker.fetch(formPost("/wall/forgot", { email }, { origin: "https://evil.example" }), env);
    expect(foreign.status).toBe(403);
    expect(calls).toHaveLength(0);
    const del = await worker.fetch(new Request(`${ORIGIN}/wall/forgot`, { method: "DELETE" }), env);
    expect(del.status).toBe(405);
  });
});

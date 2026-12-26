// Route-level tests for the auth pages (OpenSpec add-auth-pages AUTH-R2…R6):
// /wall/login (rememberMe), /wall/signup (invite-only closed state) and
// /wall/forgot (honest reset-email state) through the Worker with a mocked
// service binding. Golden legacy (V50_SHELL=off) bytes stay in wall.test.ts.

import { describe, expect, it } from "vitest";
import worker from "../index";
import type { Env } from "../env";
import { v50Csp, legacyCsp } from "../shell/script-hash";
import { SIGNUP_SCRIPT_HASH } from "./signup-script";
import {
  SIGNUP_ADDRESS_ERROR,
  SIGNUP_INVITE_ERROR,
  SIGNUP_NAME_ERROR,
  SIGNUP_PASSWORD_ERROR,
  SIGNUP_PASSWORD_MATCH_ERROR,
  SIGNUP_TERMS_ERROR,
  EMAIL_INVALID_ERROR,
  FORGOT_FAILED_ERROR,
  FORGOT_FIELDS_ERROR,
  FORGOT_RATE_LIMIT_ERROR,
  FORGOT_SENT_NOTICE,
  FORGOT_UNAVAILABLE_MESSAGE,
  SIGNIN_FIELDS_ERROR,
  SIGNIN_GENERIC_ERROR,
  SIGNIN_RATE_LIMIT_ERROR,
  SIGNUP_CREATED_NOTICE,
  SIGNUP_REJECTED_ERROR,
  SIGNUP_FIELDS_ERROR,
  SIGNUP_RATE_LIMIT_ERROR,
} from "./auth-pages";

const ORIGIN = "https://preview.example";
const SECRET = "platform-test-internal-secret-0123456789";
const AUTH_CSP = v50Csp([], { imgPublicMedia: true });
const SIGNUP_CSP = v50Csp([SIGNUP_SCRIPT_HASH], { imgPublicMedia: true });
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
    for (const [path, csp, scripts] of [
      ["/wall/login", AUTH_CSP, 1],
      ["/wall/login?setup=ok", AUTH_CSP, 1],
      ["/wall/signup", SIGNUP_CSP, 2],
      ["/wall/forgot", AUTH_CSP, 1],
    ] as const) {
      const res = await worker.fetch(new Request(`${ORIGIN}${path}`), env);
      expect(res.status, path).toBe(200);
      expect(res.headers.get("cache-control"), path).toBe("private, no-store");
      expect(res.headers.get("vary"), path).toContain("Cookie");
      expect(res.headers.get("pragma"), path).toBe("no-cache");
      expect(res.headers.get("x-robots-tag"), path).toBe("noindex, nofollow");
      expect(res.headers.get("referrer-policy"), path).toBe("same-origin");
      expect(res.headers.get("content-security-policy"), path).toBe(csp);
      expect(res.headers.get("content-security-policy"), path).not.toBe(WALL_CSP);
      const html = await res.text();
      expect(html, path).toContain('<meta name="robots" content="noindex, nofollow">');
      expect((html.match(/<script\b/g) ?? []).length, path).toBe(scripts);
    }
  });

  it("signup CSP lists exactly the shell hash + signup script hash, never unsafe-inline for scripts (SIGNUP-R5)", () => {
    expect(SIGNUP_CSP).toBe(v50Csp([SIGNUP_SCRIPT_HASH], { imgPublicMedia: true }));
    expect(SIGNUP_CSP).toContain(`script-src 'sha256-ArRtmNwhXkmOoDh9T47bthyvD99FZxshtsp2do86Y1g=' 'sha256-${SIGNUP_SCRIPT_HASH}'`);
    expect(SIGNUP_CSP.match(/sha256-/g)).toHaveLength(2);
    expect(SIGNUP_CSP.split("script-src")[1]?.split(";")[0] ?? "").not.toContain("unsafe-inline");
    expect(SIGNUP_CSP).toContain("img-src 'self' https://public-media.essexfr.org");
    expect(SIGNUP_CSP).not.toContain("connect-src");
    // login/forgot keep the single shell hash byte-identical to PR #12
    expect(AUTH_CSP).toContain(`script-src 'sha256-ArRtmNwhXkmOoDh9T47bthyvD99FZxshtsp2do86Y1g=';`);
    expect(AUTH_CSP.match(/sha256-/g)).toHaveLength(1);
    expect(AUTH_CSP).not.toContain(SIGNUP_SCRIPT_HASH);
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
// Sign-up: real invite-gated flow (add-invite-code-signup INVITE-R2/R6)
// ---------------------------------------------------------------------------

describe("POST /wall/signup — invite-gated, generic rejection, fail closed (INVITE-R6)", () => {
  const signupFields = {
    name: "Synthetic Signup Attempt",
    address: "1 Synthetic Test Lane, Nowhere",
    inviteCode: "EFR-ABCDE-FGHJK-MNPQR-STVWX",
    email: "Synthetic.Signup@Wall-Preview.Invalid",
    password: "Synthetic-Password-0001!",
    passwordConfirm: "Synthetic-Password-0001!",
    termsAccepted: "on",
  };

  it("calls invite-signup with exactly name/email/password/inviteCode/termsAccepted; address never forwarded; 403 generic; no echo; no cookie relay", async () => {
    const { env, calls } = makeEnv(
      () =>
        new Response(JSON.stringify({ error: "signup_rejected" }), {
          status: 403,
          headers: {
            "content-type": "application/json",
            "set-cookie": "essexfr.session_token=must-not-relay; Path=/; HttpOnly; Secure",
          },
        }),
    );
    const res = await worker.fetch(formPost("/wall/signup", signupFields), env);
    expect(res.status).toBe(403);
    expect(res.headers.get("content-security-policy")).toBe(SIGNUP_CSP);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://editorial-studio.internal/api/wall/invite-signup");
    expect(calls[0].method).toBe("POST");
    expect(calls[0].headers.get("x-internal-secret")).toBe(SECRET);
    expect(calls[0].headers.get("origin")).toBe(ORIGIN);
    expect(await jsonBody(calls[0])).toEqual({
      name: "Synthetic Signup Attempt",
      email: "synthetic.signup@wall-preview.invalid",
      password: "Synthetic-Password-0001!",
      inviteCode: "EFR-ABCDE-FGHJK-MNPQR-STVWX",
      termsAccepted: true,
    });
    // address, re-entered password and the raw checkbox value never leave the platform
    expect(calls[0].body).not.toContain("1 Synthetic Test Lane");
    expect(calls[0].body).not.toContain("address");
    expect(calls[0].body).not.toContain("passwordConfirm");
    expect(calls[0].body).not.toContain('"on"');
    const html = await res.text();
    expect(html).toContain('class="auth-alert" role="alert"');
    expect(html).toContain(SIGNUP_REJECTED_ERROR);
    expect(html).not.toContain("Synthetic-Password-0001!");
    expect(html).not.toContain("EFR-ABCDE-FGHJK-MNPQR-STVWX");
    expect(html).not.toContain("1 Synthetic Test Lane");
    expect(html).not.toContain("synthetic.signup@wall-preview.invalid");
    expect(html).not.toMatch(/account created|welcome!|check your inbox|email sent/i);
  });

  it("forwards the client IP and a trimmed invite code to the studio endpoint", async () => {
    const { env, calls } = makeEnv(() => Response.json({ error: "signup_rejected" }, { status: 403 }));
    await worker.fetch(
      formPost(
        "/wall/signup",
        { ...signupFields, inviteCode: "  EFR-ABCDE-FGHJK-MNPQR-STVWX  " },
        { "cf-connecting-ip": "203.0.113.7" },
      ),
      env,
    );
    expect(calls[0].headers.get("cf-connecting-ip")).toBe("203.0.113.7");
    expect((await jsonBody(calls[0])).inviteCode).toBe("EFR-ABCDE-FGHJK-MNPQR-STVWX");
  });

  it("answers identically for every rejection reason and for an existing-looking vs fresh email (no enumeration)", async () => {
    // Studio 400 (malformed), 403 signup_rejected (wrong/expired/used/revoked/
    // email-mismatch/duplicate email) and 403 signup_closed all collapse to
    // ONE status and ONE body on the platform.
    const statuses: Array<[number, Record<string, unknown>]> = [
      [403, { error: "signup_rejected" }],
      [400, { error: "signup_failed" }],
      [403, { error: "signup_closed" }],
    ];
    const bodies: string[] = [];
    for (const [status, body] of statuses) {
      for (const email of ["synthetic-owner@wall-preview.invalid", "brand-new-person-0000@wall-preview.invalid"]) {
        const { env } = makeEnv(() => Response.json(body, { status }));
        const res = await worker.fetch(formPost("/wall/signup", { ...signupFields, email }), env);
        expect(res.status, `${status} ${email}`).toBe(403);
        bodies.push(await res.text());
      }
    }
    expect(new Set(bodies).size).toBe(1);
    const alert = mainOf(bodies[0]).match(/<div class="auth-alert" role="alert">[\s\S]*?<span>([\s\S]*?)<\/span><\/div>/);
    expect(alert?.[1]).toBe(SIGNUP_REJECTED_ERROR);
    expect(alert?.[1] ?? "").not.toMatch(/already|exists|expired|revoked|used|closed|not found/i);
  });

  it("preserves the 429 rate-limit answer", async () => {
    const { env } = makeEnv(() => Response.json({ error: "rate_limited" }, { status: 429 }));
    const res = await worker.fetch(formPost("/wall/signup", signupFields), env);
    expect(res.status).toBe(429);
    expect(res.headers.get("content-security-policy")).toBe(SIGNUP_CSP);
    const html = await res.text();
    expect(html).toContain(SIGNUP_RATE_LIMIT_ERROR);
    expect(html).toContain('role="alert"');
    expect(html).not.toContain(SIGNUP_REJECTED_ERROR);
  });

  it("success: explicit 201 {ok:true} → 303 to /wall/login?created=1, no cookie relayed; the login page shows the created notice", async () => {
    const { env, calls } = makeEnv(
      () =>
        new Response(JSON.stringify({ ok: true, authorId: "11111111-1111-4111-8111-111111111111" }), {
          status: 201,
          headers: {
            "content-type": "application/json",
            "set-cookie": "essexfr.session_token=must-not-relay; Path=/; HttpOnly; Secure",
          },
        }),
    );
    const res = await worker.fetch(formPost("/wall/signup", signupFields), env);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/wall/login?created=1");
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("content-security-policy")).toBe(WALL_CSP);
    const html = await res.text();
    expect(html).not.toContain(SIGNUP_REJECTED_ERROR);
    expect(html).not.toContain("Synthetic-Password-0001!");
    expect(html).not.toContain("EFR-ABCDE-FGHJK-MNPQR-STVWX");
    expect(calls).toHaveLength(1);

    // Following the redirect: GET /wall/login?created=1 shows the notice, no backend call.
    const loginEnv = makeEnv(() => new Response("unexpected", { status: 500 }));
    const login = await worker.fetch(new Request(`${ORIGIN}/wall/login?created=1`), loginEnv.env);
    expect(login.status).toBe(200);
    expect(await login.text()).toContain(SIGNUP_CREATED_NOTICE);
    expect(loginEnv.calls).toHaveLength(0);
    // ?created=0 does not show it
    const plain = await worker.fetch(new Request(`${ORIGIN}/wall/login?created=0`), loginEnv.env);
    expect(await plain.text()).not.toContain(SIGNUP_CREATED_NOTICE);
  });

  it("fails closed on every non-success shape: 403 never reaches success, 5xx/404/malformed 2xx/throw → 503 deny page, no cookie, no success claim", async () => {
    const failClosed: Array<[string, () => Response]> = [
      ["201 without ok", () => Response.json({ ok: false }, { status: 201 })],
      ["201 ok as string", () => Response.json({ ok: "true" }, { status: 201 })],
      ["201 invalid json", () => new Response("<html>ok</html>", { status: 201 })],
      ["200 with ok:true", () => Response.json({ ok: true }, { status: 200 })],
      ["500", () => new Response("boom", { status: 500 })],
      ["503", () => Response.json({ error: "unavailable" }, { status: 503 })],
      ["404", () => Response.json({ error: "not_found" }, { status: 404 })],
    ];
    for (const [label, make] of failClosed) {
      const { env } = makeEnv(
        () =>
          new Response(make().body, {
            status: make().status,
            headers: { "content-type": "application/json", "set-cookie": "essexfr.session_token=evil; Path=/; HttpOnly; Secure" },
          }),
      );
      const res = await worker.fetch(formPost("/wall/signup", signupFields), env);
      expect(res.status, label).toBe(503);
      expect(res.headers.get("set-cookie"), label).toBeNull();
      const html = await res.text();
      expect(html, label).toContain("Temporarily unavailable");
      expect(html, label).not.toContain(SIGNUP_REJECTED_ERROR);
      expect(html, label).not.toContain("Account created");
    }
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

  it("raw-POST bypass matrix: every incomplete/inconsistent post is rejected locally (400), no backend call, no echo (SIGNUP-R4)", async () => {
    const base = {
      name: "Synthetic Signup Attempt",
      address: "1 Synthetic Test Lane, Nowhere",
      inviteCode: "EFR-ABCDE-FGHJK-MNPQR-STVWX",
      email: "Synthetic.Signup@Wall-Preview.Invalid",
      password: "Synthetic-Password-0001!",
      passwordConfirm: "Synthetic-Password-0001!",
      termsAccepted: "on",
    };
    const cases: Array<[string, Record<string, string>, string]> = [
      ["missing terms", { ...base, termsAccepted: "" }, SIGNUP_TERMS_ERROR],
      ["terms = yes", { ...base, termsAccepted: "yes" }, SIGNUP_TERMS_ERROR],
      ["terms = true", { ...base, termsAccepted: "true" }, SIGNUP_TERMS_ERROR],
      ["terms = 1", { ...base, termsAccepted: "1" }, SIGNUP_TERMS_ERROR],
      ["terms = ON (case)", { ...base, termsAccepted: "ON" }, SIGNUP_TERMS_ERROR],
      ["terms = on, extra space", { ...base, termsAccepted: " on" }, SIGNUP_TERMS_ERROR],
      ["missing address", { ...base, address: "" }, SIGNUP_ADDRESS_ERROR],
      ["whitespace address", { ...base, address: "   " }, SIGNUP_ADDRESS_ERROR],
      ["address too long", { ...base, address: "x".repeat(201) }, SIGNUP_ADDRESS_ERROR],
      ["missing invite code", { ...base, inviteCode: "" }, SIGNUP_INVITE_ERROR],
      ["whitespace invite code", { ...base, inviteCode: "  " }, SIGNUP_INVITE_ERROR],
      ["invite too long", { ...base, inviteCode: "x".repeat(65) }, SIGNUP_INVITE_ERROR],
      ["missing name", { ...base, name: "" }, SIGNUP_NAME_ERROR],
      ["whitespace name", { ...base, name: "\t  " }, SIGNUP_NAME_ERROR],
      ["name too long", { ...base, name: "x".repeat(101) }, SIGNUP_NAME_ERROR],
      ["missing email", { ...base, email: "" }, EMAIL_INVALID_ERROR],
      ["malformed email", { ...base, email: "not-an-email" }, EMAIL_INVALID_ERROR],
      ["email too long", { ...base, email: `${"a".repeat(250)}@b.co` }, EMAIL_INVALID_ERROR],
      ["short password (11)", { ...base, password: "short-pass1", passwordConfirm: "short-pass1" }, SIGNUP_PASSWORD_ERROR],
      ["empty password", { ...base, password: "", passwordConfirm: "" }, SIGNUP_PASSWORD_ERROR],
      ["password too long", { ...base, password: "p".repeat(129), passwordConfirm: "p".repeat(129) }, SIGNUP_PASSWORD_ERROR],
      ["mismatched re-enter", { ...base, passwordConfirm: "Synthetic-Password-0002!" }, SIGNUP_PASSWORD_MATCH_ERROR],
      ["missing re-enter", { ...base, passwordConfirm: "" }, SIGNUP_PASSWORD_MATCH_ERROR],
      ["re-enter only differs by case", { ...base, passwordConfirm: "synthetic-password-0001!" }, SIGNUP_PASSWORD_MATCH_ERROR],
    ];
    for (const [label, fields, message] of cases) {
      const { env, calls } = makeEnv(() => new Response("unexpected", { status: 500 }));
      const res = await worker.fetch(formPost("/wall/signup", fields), env);
      expect(res.status, label).toBe(400);
      expect(res.headers.get("content-security-policy"), label).toBe(SIGNUP_CSP);
      expect(res.headers.get("cache-control"), label).toBe("private, no-store");
      expect(calls, label).toHaveLength(0);
      const html = await res.text();
      const main = mainOf(html);
      expect(main, label).toContain(message);
      // alert is outside the steps, above the progress bar
      const alertAt = main.indexOf('class="auth-alert" role="alert"');
      expect(alertAt, label).toBeGreaterThanOrEqual(0);
      expect(alertAt, label).toBeLessThan(main.indexOf('data-step="1"'));
      expect(alertAt, label).toBeLessThan(main.indexOf('class="auth-progress"'));
      // never echo secrets or the address
      expect(html, label).not.toContain("Synthetic-Password-0001!");
      expect(html, label).not.toContain("Synthetic-Password-0002!");
      expect(html, label).not.toContain("EFR-ABCDE-FGHJK-MNPQR-STVWX");
      expect(html, label).not.toContain("1 Synthetic Test Lane");
      expect(html, label).not.toContain("synthetic.signup@wall-preview.invalid");
      expect((html.match(/<script\b/g) ?? []).length, label).toBe(2);
    }
  });

  it("raw-POST edge encodings: array-style names, duplicate fields, oversize body, HTML in fields", async () => {
    const handler = () => new Response("unexpected", { status: 500 });

    // Array-style field names are not recognised -> treated as missing.
    const arrayStyle = makeEnv(handler);
    const arrRes = await worker.fetch(
      new Request(`${ORIGIN}/wall/signup`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN },
        body: new URLSearchParams([
          ["name[]", "Synthetic"],
          ["address[]", "1 Lane"],
          ["inviteCode[]", "CODE"],
          ["email[]", "a@b.co"],
          ["password[]", "Synthetic-Password-0001!"],
          ["passwordConfirm[]", "Synthetic-Password-0001!"],
          ["termsAccepted[]", "on"],
        ]).toString(),
      }),
      arrayStyle.env,
    );
    expect(arrRes.status).toBe(400);
    expect(await arrRes.text()).toContain(SIGNUP_NAME_ERROR);
    expect(arrayStyle.calls).toHaveLength(0);

    // Duplicate fields: URLSearchParams.get returns the first value only.
    const dup = makeEnv(handler);
    const dupRes = await worker.fetch(
      new Request(`${ORIGIN}/wall/signup`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN },
        body: "name=&name=Synthetic&address=1+Lane&inviteCode=CODE&email=a%40b.co&password=Synthetic-Password-0001%21&passwordConfirm=Synthetic-Password-0001%21&termsAccepted=on",
      }),
      dup.env,
    );
    expect(dupRes.status).toBe(400);
    expect(await dupRes.text()).toContain(SIGNUP_NAME_ERROR);
    expect(dup.calls).toHaveLength(0);

    // Oversized body (> 8 KiB) is rejected before parsing.
    const big = makeEnv(handler);
    const bigRes = await worker.fetch(
      formPost("/wall/signup", {
        name: "x".repeat(9000),
        address: "1 Lane",
        inviteCode: "CODE",
        email: "a@b.co",
        password: "Synthetic-Password-0001!",
        passwordConfirm: "Synthetic-Password-0001!",
        termsAccepted: "on",
      }),
      big.env,
    );
    expect(bigRes.status).toBe(400);
    expect(await bigRes.text()).toContain(SIGNUP_FIELDS_ERROR);
    expect(big.calls).toHaveLength(0);

    // HTML in a field is never reflected; validation fails on the next field.
    const xss = makeEnv(handler);
    const xssRes = await worker.fetch(
      formPost("/wall/signup", {
        name: "<img src=x onerror=alert(1)>",
        address: "",
        inviteCode: "CODE",
        email: "a@b.co",
        password: "Synthetic-Password-0001!",
        passwordConfirm: "Synthetic-Password-0001!",
        termsAccepted: "on",
      }),
      xss.env,
    );
    expect(xssRes.status).toBe(400);
    const xssHtml = await xssRes.text();
    expect(xssHtml).toContain(SIGNUP_ADDRESS_ERROR);
    expect(xssHtml).not.toContain("<img src=x");
    expect(xssHtml).not.toContain("onerror=alert");
    expect(xss.calls).toHaveLength(0);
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
// Member-safe landing: /wall/member and the MEMBER redirects (INVITE-R5)
// ---------------------------------------------------------------------------

describe("MEMBER landing — /wall/member, /wall and /wall/login redirects (INVITE-R5)", () => {
  const COOKIE = { cookie: "essexfr.session_token=s" };
  const OWNER = {
    authorId: "11111111-1111-4111-8111-111111111111",
    displayName: "Synthetic Owner",
    role: "OWNER",
    biography: null,
    hasAvatar: false,
  };

  function memberEnv() {
    return makeEnv((call) => {
      if (call.url.endsWith("/api/wall/me")) return Response.json({ error: "forbidden" }, { status: 403 });
      if (call.url.endsWith("/api/wall/session")) {
        return Response.json({ role: "MEMBER", displayName: "Synthetic Member" }, { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
  }

  it("GET /wall for a MEMBER → 302 /wall/member without touching owner data endpoints", async () => {
    const { env, calls } = memberEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/wall`, { headers: COOKIE }), env);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/wall/member");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("content-security-policy")).toBe(WALL_CSP);
    const urls = calls.map((c) => c.url);
    expect(urls).toEqual([
      "https://editorial-studio.internal/api/wall/me",
      "https://editorial-studio.internal/api/wall/session",
    ]);
    expect(urls.some((u) => u.includes("/api/wall/summary") || u.includes("/api/wall/articles"))).toBe(false);
  });

  it("GET /wall/member for a MEMBER → 200 truthful landing (no email, sign-out form, Community link, owner-wall notice)", async () => {
    const { env, calls } = memberEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/wall/member`, { headers: COOKIE }), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("vary")).toContain("Cookie");
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(res.headers.get("content-security-policy")).toBe(WALL_CSP);
    const html = await res.text();
    expect(html).toContain("Your member account is ready, Synthetic Member.");
    expect(html).toContain("You are signed in to Essex Family Research as a member.");
    expect(html).toContain("Member profile, settings and the partner directory are coming in a later update.");
    expect(html).toContain("Email verification is not available yet, so your email address is not verified.");
    expect(html).toContain("the personal research wall is for the site owner.");
    expect(html).toContain('<a href="/community">Community</a>');
    expect(html).toContain('<form class="wall-logout" method="post" action="/wall/logout">');
    expect(html).toContain("Sign out");
    const main = mainOf(html);
    expect(main).not.toContain("@");
    expect(main).not.toContain("Settings");
    expect(calls.map((c) => c.url)).toEqual(["https://editorial-studio.internal/api/wall/session"]);
    // single shell script only (no extra inline script)
    expect((html.match(/<script\b/g) ?? []).length).toBe(1);
  });

  it("escapes the display name on the member landing (no HTML injection)", async () => {
    const { env } = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/session")) {
        return Response.json({ role: "MEMBER", displayName: '<img src=x onerror=alert(1)> & "co"' }, { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/wall/member`, { headers: COOKIE }), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).not.toContain("<img src=x");
    expect(html).not.toMatch(/<img[^>]*onerror/i);
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt; &amp; &quot;co&quot;");
  });

  it("anonymous /wall/member → 302 /wall/login; OWNER /wall/member → 302 /wall", async () => {
    const anon = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/session")) return Response.json({ error: "unauthorized" }, { status: 401 });
      return new Response("unexpected", { status: 500 });
    });
    const anonRes = await worker.fetch(new Request(`${ORIGIN}/wall/member`), anon.env);
    expect(anonRes.status).toBe(302);
    expect(anonRes.headers.get("location")).toBe("/wall/login");

    const owner = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/session")) return Response.json({ role: "OWNER", displayName: "Synthetic Owner" }, { status: 200 });
      return new Response("unexpected", { status: 500 });
    });
    const ownerRes = await worker.fetch(new Request(`${ORIGIN}/wall/member`, { headers: COOKIE }), owner.env);
    expect(ownerRes.status).toBe(302);
    expect(ownerRes.headers.get("location")).toBe("/wall");
  });

  it("forbidden / unavailable / non-member on /wall/member → 403 or 503 deny page, never member data", async () => {
    const forbidden = makeEnv(() => Response.json({ error: "forbidden" }, { status: 403 }));
    const fRes = await worker.fetch(new Request(`${ORIGIN}/wall/member`, { headers: COOKIE }), forbidden.env);
    expect(fRes.status).toBe(403);
    expect(await fRes.text()).toContain("Access denied");

    const down = makeEnv(() => new Response("boom", { status: 500 }));
    const dRes = await worker.fetch(new Request(`${ORIGIN}/wall/member`, { headers: COOKIE }), down.env);
    expect(dRes.status).toBe(503);

    const noBackend = await worker.fetch(new Request(`${ORIGIN}/wall/member`, { headers: COOKIE }), {});
    expect(noBackend.status).toBe(503);
  });

  it("a forbidden non-member on /wall keeps the 403 deny page (no session role)", async () => {
    const { env } = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/me")) return Response.json({ error: "forbidden" }, { status: 403 });
      if (call.url.endsWith("/api/wall/session")) return Response.json({ error: "forbidden" }, { status: 403 });
      return new Response("unexpected", { status: 500 });
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/wall`, { headers: COOKIE }), env);
    expect(res.status).toBe(403);
    expect(await res.text()).toContain("This account does not have access to the personal research wall.");
  });

  it("OWNER still gets the owner dashboard from /wall (unchanged backend calls)", async () => {
    const { env, calls } = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/me")) return Response.json({ owner: OWNER }, { status: 200 });
      if (call.url.endsWith("/api/wall/summary")) {
        return Response.json({ all: 0, published: 0, private: 0, drafts: 0, pending: 0, integrityErrors: 0 }, { status: 200 });
      }
      if (call.url.includes("/api/wall/articles")) {
        return Response.json(
          { tab: "all", items: [], counts: { all: 0, published: 0, private: 0, drafts: 0, pending: 0, integrityErrors: 0 }, nextCursor: null },
          { status: 200 },
        );
      }
      if (call.url.endsWith("/api/wall/session")) return Response.json({ role: "OWNER", displayName: "Synthetic Owner" }, { status: 200 });
      return new Response("unexpected", { status: 500 });
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/wall`, { headers: COOKIE }), env);
    expect(res.status).toBe(200);
    const urls = calls.map((c) => c.url);
    expect(urls[0]).toBe("https://editorial-studio.internal/api/wall/me");
    expect(urls).toContain("https://editorial-studio.internal/api/wall/summary");
    expect(urls.some((u) => u.includes("/api/wall/articles"))).toBe(true);
    expect(urls).not.toContain("https://editorial-studio.internal/api/wall/session");
  });

  it("GET /wall/login with a signed-in MEMBER cookie → 302 /wall/member; OWNER → 302 /wall", async () => {
    const member = memberEnv();
    const mRes = await worker.fetch(new Request(`${ORIGIN}/wall/login`, { headers: COOKIE }), member.env);
    expect(mRes.status).toBe(302);
    expect(mRes.headers.get("location")).toBe("/wall/member");

    const owner = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/me")) return Response.json({ owner: OWNER }, { status: 200 });
      return new Response("unexpected", { status: 500 });
    });
    const oRes = await worker.fetch(new Request(`${ORIGIN}/wall/login`, { headers: COOKIE }), owner.env);
    expect(oRes.status).toBe(302);
    expect(oRes.headers.get("location")).toBe("/wall");
  });

  it("/wall/member is v50-only (legacy JSON 404) and rejects non-GET methods with 405", async () => {
    const { env } = makeEnv(() => new Response("unexpected", { status: 500 }));
    const legacy = await worker.fetch(new Request(`${ORIGIN}/wall/member`, { headers: COOKIE }), { ...env, V50_SHELL: "off" });
    expect(legacy.status).toBe(404);
    expect(legacy.headers.get("content-type")).toContain("application/json");
    const del = await worker.fetch(new Request(`${ORIGIN}/wall/member`, { method: "DELETE" }), env);
    expect(del.status).toBe(405);
    const post = await worker.fetch(new Request(`${ORIGIN}/wall/member`, { method: "POST", body: "x" }), env);
    expect(post.status).toBe(405);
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
    expect(getMain.split(FORGOT_UNAVAILABLE_MESSAGE).length - 1).toBe(1);
    expect(claimsSent(getMain)).toBe(false);

    calls.length = 0;
    const post = await worker.fetch(formPost("/wall/forgot", { email }), env);
    expect(post.status).toBe(503);
    expect(post.headers.get("content-security-policy")).toBe(AUTH_CSP);
    const postMain = mainOf(await post.text());
    expect(postMain).toContain('class="auth-alert" role="alert"');
    expect(postMain).toContain(FORGOT_UNAVAILABLE_MESSAGE);
    // FORGOT-R1 / Q3: the honest unavailable message appears exactly ONCE on the POST re-render
    expect(postMain.split(FORGOT_UNAVAILABLE_MESSAGE).length - 1).toBe(1);
    expect(postMain).not.toContain('role="status"');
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

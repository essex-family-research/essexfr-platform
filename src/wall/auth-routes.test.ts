// Route-level tests for the auth pages (OpenSpec add-auth-pages AUTH-R2…R6,
// signup-three-steps, add-email-verification-signup EMAILVER-R3…R9):
// /wall/login (rememberMe), /wall/signup (Step 1), the verification screen
// (/wall/signup/verify, /wall/signup/resend) and /wall/forgot (honest
// reset-email state) through the Worker with a mocked service binding. Golden
// legacy (V50_SHELL=off) bytes stay in wall.test.ts.

import { describe, expect, it } from "vitest";
import worker from "../index";
import type { Env } from "../env";
import { v50Csp, legacyCsp } from "../shell/script-hash";
import { MENUBAR_SCRIPT_HASH } from "../shell/menubar-script";
import { DASHBOARD_SCRIPT_HASH } from "../dashboard/shell";
import { EYE_SCRIPT_HASH, SIGNUP_SCRIPT_HASH, VERIFY_SCRIPT_HASH } from "./signup-script";
import { fetchSession } from "./backend";
import {
  SIGNUP_ADDRESS_ERROR,
  SIGNUP_CODE_ERROR,
  SIGNUP_CODE_REJECTED_ERROR,
  SIGNUP_EMAIL_FAILED_ERROR,
  SIGNUP_EMAIL_UNAVAILABLE_ERROR,
  SIGNUP_EMAIL_UNAVAILABLE_NOTICE,
  SIGNUP_NAME_ERROR,
  SIGNUP_PASSWORD_ERROR,
  SIGNUP_PASSWORD_MATCH_ERROR,
  SIGNUP_PHONE_ERROR,
  SIGNUP_RESEND_NOTICE,
  SIGNUP_TERMS_ERROR,
  SIGNUP_UNAVAILABLE_ERROR,
  SIGNUP_USERNAME_ERROR,
  SIGNUP_USERNAME_UNAVAILABLE_ERROR,
  SIGNUP_USERNAME_UNAVAILABLE_VERIFY_ERROR,
  SIGNUP_VERIFY_FIELDS_ERROR,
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
  SIGNUP_FIELDS_ERROR,
  SIGNUP_RATE_LIMIT_ERROR,
} from "./auth-pages";

const ORIGIN = "https://preview.example";
const SECRET = "platform-test-internal-secret-0123456789";
const AUTH_CSP = v50Csp([], { imgPublicMedia: true });
const LOGIN_CSP = v50Csp([EYE_SCRIPT_HASH], { imgPublicMedia: true });
const SIGNUP_CSP = v50Csp([SIGNUP_SCRIPT_HASH], { imgPublicMedia: true });
const VERIFY_CSP = v50Csp([VERIFY_SCRIPT_HASH], { imgPublicMedia: true });
const WALL_CSP = v50Csp();
const PENDING_TOKEN = "a1b2c3d4e5f60718".repeat(4);
const PENDING_TOKEN_B = "9f8e7d6c5b4a3021".repeat(4);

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
  return html.match(/<main id="main"[^>]*>([\s\S]*)<\/main>/)?.[1] ?? "";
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
  it("v50 auth pages: private no-store, Vary Cookie, noindex, shell + menubar hashes + public-media img-src", async () => {
    const { env } = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/auth-config")) {
        return Response.json({ passwordResetEmail: false, signupEmail: true }, { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    // Menubar v11: every auth page adds the shared MENUBAR_SCRIPT inline —
    // shell + menubar + page script (eye / signup), forgot = shell + menubar.
    for (const [path, csp, scripts] of [
      ["/wall/login", LOGIN_CSP, 3],
      ["/wall/login?setup=ok", LOGIN_CSP, 3],
      ["/wall/signup", SIGNUP_CSP, 3],
      ["/wall/forgot", AUTH_CSP, 2],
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

  it("signup CSP lists exactly the shell + menubar hashes + signup script hash, never unsafe-inline for scripts (SIGNUP-R5)", () => {
    expect(SIGNUP_CSP).toBe(v50Csp([SIGNUP_SCRIPT_HASH], { imgPublicMedia: true }));
    expect(SIGNUP_CSP).toContain(`script-src 'sha256-ArRtmNwhXkmOoDh9T47bthyvD99FZxshtsp2do86Y1g=' 'sha256-${MENUBAR_SCRIPT_HASH}' 'sha256-${SIGNUP_SCRIPT_HASH}'`);
    expect(SIGNUP_CSP.match(/sha256-/g)).toHaveLength(3);
    expect(SIGNUP_CSP.split("script-src")[1]?.split(";")[0] ?? "").not.toContain("unsafe-inline");
    expect(SIGNUP_CSP).toContain("img-src 'self' https://public-media.essexfr.org");
    expect(SIGNUP_CSP).not.toContain("connect-src");
    // login adds the eye-toggle hash beside the shell + menubar hashes
    // (auth-mockup-v2); forgot keeps just the shell + menubar base hashes
    expect(LOGIN_CSP).toContain(
      `script-src 'sha256-ArRtmNwhXkmOoDh9T47bthyvD99FZxshtsp2do86Y1g=' 'sha256-${MENUBAR_SCRIPT_HASH}' 'sha256-${EYE_SCRIPT_HASH}'`,
    );
    expect(LOGIN_CSP.match(/sha256-/g)).toHaveLength(3);
    expect(LOGIN_CSP).not.toContain(SIGNUP_SCRIPT_HASH);
    expect(LOGIN_CSP).not.toContain(VERIFY_SCRIPT_HASH);
    expect(AUTH_CSP).toContain(`script-src 'sha256-ArRtmNwhXkmOoDh9T47bthyvD99FZxshtsp2do86Y1g=' 'sha256-${MENUBAR_SCRIPT_HASH}';`);
    expect(AUTH_CSP.match(/sha256-/g)).toHaveLength(2);
    expect(AUTH_CSP).not.toContain(SIGNUP_SCRIPT_HASH);
  });

  it("auth CSP lists the shell + menubar hashes once, public-media img-src only, and leaves other routes unchanged", async () => {
    expect(AUTH_CSP).toBe(
      `default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-ArRtmNwhXkmOoDh9T47bthyvD99FZxshtsp2do86Y1g=' 'sha256-${MENUBAR_SCRIPT_HASH}'; img-src 'self' https://public-media.essexfr.org; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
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
    expect(res.headers.get("content-security-policy")).toBe(LOGIN_CSP);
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
    expect(res2.headers.get("content-security-policy")).toBe(LOGIN_CSP);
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
    expect(empty.headers.get("content-security-policy")).toBe(LOGIN_CSP);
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
// Sign-up: email-verified flow (add-email-verification-signup EMAILVER-R3…R8)
// ---------------------------------------------------------------------------

describe("GET /wall/signup — Step 1 and the honest capability notice (EMAILVER-R7/R8)", () => {
  it("probes auth-config; configured → Step 1 with no notice, signup CSP and the Step-1 script", async () => {
    const { env, calls } = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/auth-config")) {
        return Response.json({ passwordResetEmail: false, signupEmail: true }, { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/wall/signup`), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(res.headers.get("content-security-policy")).toBe(SIGNUP_CSP);
    const html = await res.text();
    const main = mainOf(html);
    expect(main).toContain('<h1 class="auth-title">Create new account</h1>');
    expect(main).toContain('aria-label="Step 1 of 3"');
    expect(main).toContain("Full Name");
    expect(main).toContain("Username");
    expect(main).toContain("Email");
    expect(main).not.toContain(SIGNUP_EMAIL_UNAVAILABLE_NOTICE);
    expect(main).not.toMatch(/invit/i);
    expect(main).not.toContain('name="inviteCode"');
    // shell + menubar + Step-1 signup script
    expect((html.match(/<script\b/g) ?? []).length).toBe(3);
    expect(calls.map((c) => c.url)).toEqual(["https://editorial-studio.internal/api/wall/auth-config"]);
  });

  it("unconfigured (no Resend secret / flag off): honest status notice, still Step 1, no sent claim", async () => {
    const { env } = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/auth-config")) {
        return Response.json({ passwordResetEmail: false, signupEmail: false }, { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/wall/signup`), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    const main = mainOf(html);
    expect(main).toContain(SIGNUP_EMAIL_UNAVAILABLE_NOTICE);
    expect(main).toContain('<p class="auth-notice" role="status">');
    expect(main).not.toMatch(/code has been sent|email sent|check your inbox/i);
    expect(main).toContain('aria-label="Full Name"');
  });

  it("fails closed (503) when auth-config fails or the binding is missing", async () => {
    const failing = makeEnv(() => new Response("boom", { status: 500 }));
    const res = await worker.fetch(new Request(`${ORIGIN}/wall/signup`), failing.env);
    expect(res.status).toBe(503);
    expect(await res.text()).not.toContain("Create account</h1>");
    const noBackend = await worker.fetch(new Request(`${ORIGIN}/wall/signup`), {});
    expect(noBackend.status).toBe(503);
  });

  it("legacy mode (V50_SHELL=off): /wall/signup is a Phase 1 JSON 404", async () => {
    const { env } = makeEnv(() => new Response("unexpected", { status: 500 }), { V50_SHELL: "off" });
    const res = await worker.fetch(new Request(`${ORIGIN}/wall/signup`), env);
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("application/json");
  });

  it("rejects non-GET/POST methods with 405 JSON", async () => {
    const { env } = makeEnv(() => new Response("unexpected", { status: 500 }));
    const res = await worker.fetch(new Request(`${ORIGIN}/wall/signup`, { method: "DELETE" }), env);
    expect(res.status).toBe(405);
  });
});

describe("POST /wall/signup — Step 1 → start → verification screen (EMAILVER-R3/R6/R7)", () => {
  const signupFields = {
    name: "Synthetic Signup Attempt",
    username: "Synthetic_User",
    email: "Synthetic.Signup@Wall-Preview.Invalid",
    password: "Synthetic-Password-0001!",
    passwordConfirm: "Synthetic-Password-0001!",
  };
  const stepOne = () =>
    makeEnv((call) => {
      if (call.url.endsWith("/api/wall/signup/start")) {
        return Response.json({ ok: true, pendingToken: PENDING_TOKEN }, { status: 202 });
      }
      return new Response("unexpected", { status: 500 });
    });

  it("forwards exactly {name, username, email, password} to start and renders the verification screen on 202", async () => {
    const { env, calls } = stepOne();
    const res = await worker.fetch(formPost("/wall/signup", signupFields), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(res.headers.get("content-security-policy")).toBe(VERIFY_CSP);
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://editorial-studio.internal/api/wall/signup/start");
    expect(calls[0].method).toBe("POST");
    expect(await jsonBody(calls[0])).toEqual({
      name: "Synthetic Signup Attempt",
      username: "synthetic_user",
      email: "synthetic.signup@wall-preview.invalid",
      password: "Synthetic-Password-0001!",
    });
    // Re-enter password, address and checkbox never leave the platform.
    const sent = calls[0].body ?? "";
    expect(sent).not.toContain("passwordConfirm");
    expect(sent).not.toContain("address");
    expect(sent).not.toContain("termsAccepted");
    const html = await res.text();
    const main = mainOf(html);
    expect(main).toContain('<h1 class="auth-title">Verify your email</h1>');
    expect(main).toContain("Enter the 6-digit code sent to synthetic.signup@wall-preview.invalid.");
    expect(main).toContain('aria-label="Step 2 of 3"');
    expect(main).toContain('data-step="2"');
    expect(main).toContain('data-step="3"');
    expect(main).toContain('aria-label="Verification code"');
    expect(main).toContain('aria-label="Phone number"');
    expect(main).toContain('aria-label="Address"');
    expect(main).not.toContain("<label for=");
    expect(main).toContain('formaction="/wall/signup/resend"');
    expect(main).toContain("expires 10 minutes");
    expect(main).toContain(`<input type="hidden" name="pending" value="${PENDING_TOKEN}">`);
    expect(main).toContain('<input type="hidden" name="name" value="Synthetic Signup Attempt">');
    expect(main).toContain("<span data-terms-name>Synthetic Signup Attempt</span>");
    expect(main).toContain("Use a different email");
    // The password is never echoed into the screen.
    expect(html).not.toContain("Synthetic-Password-0001!");
    // shell + menubar + verify-screen script
    expect((html.match(/<script\b/g) ?? []).length).toBe(3);
    expect(html).not.toContain(SIGNUP_SCRIPT_HASH);
  });

  it("studio 409 username_unavailable → 409 Step-1 page with ONE generic username message", async () => {
    const { env } = makeEnv(() => Response.json({ error: "username_unavailable" }, { status: 409 }));
    const res = await worker.fetch(formPost("/wall/signup", signupFields), env);
    expect(res.status).toBe(409);
    expect(res.headers.get("content-security-policy")).toBe(SIGNUP_CSP);
    const html = await res.text();
    expect(html).toContain(SIGNUP_USERNAME_UNAVAILABLE_ERROR);
    expect(html).toContain('<div class="auth-alert" role="alert">');
    expect(html).not.toContain("Verify your email");
    expect(html).not.toMatch(/already taken|already exists|registered by/i);
  });

  it("studio 503 email_not_configured → truthful 503 Step-1 page; nothing claimed sent, no verify screen", async () => {
    const { env } = makeEnv(() => Response.json({ error: "email_not_configured" }, { status: 503 }));
    const res = await worker.fetch(formPost("/wall/signup", signupFields), env);
    expect(res.status).toBe(503);
    expect(res.headers.get("content-security-policy")).toBe(SIGNUP_CSP);
    const html = await res.text();
    const main = mainOf(html);
    expect(main).toContain(SIGNUP_EMAIL_UNAVAILABLE_ERROR);
    expect(main).toContain("No account was created and nothing you entered was saved.");
    expect(main).not.toContain("Verify your email");
    expect(main).not.toContain("signup-code");
    expect(main).not.toMatch(/code has been sent|email sent|check your inbox/i);
  });

  it("studio 503 email_send_failed → truthful 503 Step-1 error", async () => {
    const { env } = makeEnv(() => Response.json({ error: "email_send_failed" }, { status: 503 }));
    const res = await worker.fetch(formPost("/wall/signup", signupFields), env);
    expect(res.status).toBe(503);
    const main = mainOf(await res.text());
    expect(main).toContain(SIGNUP_EMAIL_FAILED_ERROR);
    expect(main).not.toContain("Verify your email");
  });

  it("studio 403 closed → 403 Step-1 page; 429 → 429; 400 → 400; 5xx/unexpected → 503 deny", async () => {
    const cases: Array<[Handler, number, string | null]> = [
      [() => Response.json({ error: "signup_closed" }, { status: 403 }), 403, SIGNUP_UNAVAILABLE_ERROR],
      [() => Response.json({ error: "rate_limited" }, { status: 429 }), 429, SIGNUP_RATE_LIMIT_ERROR],
      [() => Response.json({ error: "signup_failed" }, { status: 400 }), 400, SIGNUP_FIELDS_ERROR],
      [() => new Response("boom", { status: 500 }), 503, null],
      [() => new Response("not json", { status: 202 }), 503, null],
      [() => Response.json({ ok: true }, { status: 202 }), 503, null],
      [() => Response.json({ ok: true, pendingToken: "short" }, { status: 202 }), 503, null],
      [() => Response.json({ ok: false, pendingToken: PENDING_TOKEN }, { status: 202 }), 503, null],
      [
        () => {
          throw new Error("binding down");
        },
        503,
        null,
      ],
    ];
    for (const [handler, status, message] of cases) {
      const { env } = makeEnv(handler);
      const res = await worker.fetch(formPost("/wall/signup", signupFields), env);
      expect(res.status, `${status} ${message}`).toBe(status);
      const html = await res.text();
      if (message) expect(html).toContain(message);
      expect(html).not.toContain("Verify your email");
      expect(html).not.toContain("Account created");
    }
  });

  it("rejects cross-origin posts and non-form bodies before any backend call", async () => {
    const { env, calls } = stepOne();
    const cross = await worker.fetch(
      formPost("/wall/signup", signupFields, { origin: "https://evil.example" }),
      env,
    );
    expect(cross.status).toBe(403);
    expect(calls).toHaveLength(0);
    const nonForm = await worker.fetch(
      new Request(`${ORIGIN}/wall/signup`, { method: "POST", headers: { origin: ORIGIN, "content-type": "text/plain" }, body: "x" }),
      env,
    );
    expect(nonForm.status).toBe(400);
    expect(mainOf(await nonForm.text())).toContain(SIGNUP_FIELDS_ERROR);
    expect(calls).toHaveLength(0);
  });

  it("raw-POST validation matrix: every invalid Step-1 post is rejected locally (400), no backend call, no echo", async () => {
    const invalid: Array<[string, Record<string, string>, string]> = [
      ["missing name", { ...signupFields, name: "   " }, SIGNUP_NAME_ERROR],
      ["long name", { ...signupFields, name: "n".repeat(101) }, SIGNUP_NAME_ERROR],
      ["short username", { ...signupFields, username: "ab" }, SIGNUP_USERNAME_ERROR],
      ["long username", { ...signupFields, username: "u".repeat(31) }, SIGNUP_USERNAME_ERROR],
      ["hyphen username", { ...signupFields, username: "has-hyphen" }, SIGNUP_USERNAME_ERROR],
      ["space username", { ...signupFields, username: "has space" }, SIGNUP_USERNAME_ERROR],
      ["missing username", { ...signupFields, username: "" }, SIGNUP_USERNAME_ERROR],
      ["bad email", { ...signupFields, email: "not-an-email" }, EMAIL_INVALID_ERROR],
      ["missing email", { ...signupFields, email: "" }, EMAIL_INVALID_ERROR],
      ["short password", { ...signupFields, password: "short", passwordConfirm: "short" }, SIGNUP_PASSWORD_ERROR],
      ["long password", { ...signupFields, password: "p".repeat(129), passwordConfirm: "p".repeat(129) }, SIGNUP_PASSWORD_ERROR],
      ["mismatch", { ...signupFields, passwordConfirm: "Different-Password-0001!" }, SIGNUP_PASSWORD_MATCH_ERROR],
      ["missing confirm", { ...signupFields, passwordConfirm: "" }, SIGNUP_PASSWORD_MATCH_ERROR],
    ];
    for (const [label, fields, message] of invalid) {
      const { env, calls } = stepOne();
      const res = await worker.fetch(formPost("/wall/signup", fields), env);
      expect(res.status, label).toBe(400);
      expect(mainOf(await res.text()), label).toContain(message);
      expect(calls, label).toHaveLength(0);
    }
    // HTML in fields is rejected (username) or escaped when re-rendered in the verify screen.
    const xssFields = {
      ...signupFields,
      name: '<img src=x onerror=alert(1)>',
      username: "valid_user",
      email: "xss@wall-preview.invalid",
    };
    const { env } = stepOne();
    const ok = await worker.fetch(formPost("/wall/signup", xssFields), env);
    expect(ok.status).toBe(200);
    const okHtml = await ok.text();
    expect(okHtml).not.toContain("<img src=x");
    expect(okHtml).toContain("&lt;img src=x onerror=alert(1)&gt;");
    // The email is never reflected into an alert on a local validation error.
    const badName = { ...signupFields, name: "<b>x</b>", username: "bad name" };
    const bad = await worker.fetch(formPost("/wall/signup", badName), stepOne().env);
    const badHtml = await bad.text();
    expect(badHtml).not.toContain("<b>x</b>");
    expect(badHtml).toContain(SIGNUP_USERNAME_ERROR);
  });

  it("fails closed without the binding (503)", async () => {
    const res = await worker.fetch(formPost("/wall/signup", signupFields), {});
    expect(res.status).toBe(503);
  });
});

describe("POST /wall/signup/verify — final Step-3 submit (EMAILVER-R4/R6/R7)", () => {
  const fields = {
    email: "synthetic.signup@wall-preview.invalid",
    name: "Synthetic Signup Attempt",
    pending: PENDING_TOKEN,
    code: "123456",
    phone: "+1 (555) 010-0100",
    address: "1 Synthetic Test Lane, Nowhere",
    termsAccepted: "on",
  };
  const okEnv = () =>
    makeEnv((call) => {
      if (call.url.endsWith("/api/wall/signup/verify")) return Response.json({ ok: true }, { status: 200 });
      return new Response("unexpected", { status: 500 });
    });

  it("forwards exactly {email, code, termsAccepted:true, pendingToken, phone, address}; name never forwarded; 303 /wall/login?created=1", async () => {
    const { env, calls } = okEnv();
    const res = await worker.fetch(formPost("/wall/signup/verify", { ...fields, code: " 123 456 " }), env);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/wall/login?created=1");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://editorial-studio.internal/api/wall/signup/verify");
    expect(await jsonBody(calls[0])).toEqual({
      email: "synthetic.signup@wall-preview.invalid",
      code: "123456",
      termsAccepted: true,
      pendingToken: PENDING_TOKEN,
      // Step-2 contact fields are stored PRIVATELY by the studio (0020).
      phone: "+1 (555) 010-0100",
      address: "1 Synthetic Test Lane, Nowhere",
    });
    const sent = calls[0].body ?? "";
    expect(sent).not.toContain("Synthetic Signup Attempt");
  });

  it("generic rejection: studio 403 (and 400) → 403 verify screen with the ONE generic message; nothing echoed", async () => {
    for (const status of [403, 400]) {
      const { env } = makeEnv(() => Response.json({ error: status === 403 ? "code_rejected" : "signup_failed" }, { status }));
      const res = await worker.fetch(formPost("/wall/signup/verify", fields), env);
      expect(res.status, String(status)).toBe(403);
      expect(res.headers.get("content-security-policy")).toBe(VERIFY_CSP);
      const html = await res.text();
      const main = mainOf(html);
      expect(main).toContain(SIGNUP_CODE_REJECTED_ERROR);
      expect(main).toContain('<div class="auth-alert" role="alert">');
      expect(main).toContain('<h1 class="auth-title">Verify your email</h1>');
      expect(main).toContain(`<input type="hidden" name="pending" value="${PENDING_TOKEN}">`);
      expect(main).toContain('<input type="hidden" name="name" value="Synthetic Signup Attempt">');
      // The submitted code, phone and address are not echoed back.
      expect(html).not.toContain("123456");
      expect(html).not.toContain("555");
      expect(html).not.toContain("Synthetic Test Lane");
      expect(main).not.toMatch(/Account created|signed in/i);
    }
  });

  it("studio 409 → 409 verify screen username message; 429 → 429; 5xx/404/throw → 503 deny", async () => {
    const cases: Array<[Handler, number, string | null]> = [
      [() => Response.json({ error: "username_unavailable" }, { status: 409 }), 409, SIGNUP_USERNAME_UNAVAILABLE_VERIFY_ERROR],
      [() => Response.json({ error: "rate_limited" }, { status: 429 }), 429, SIGNUP_RATE_LIMIT_ERROR],
      [() => new Response("boom", { status: 500 }), 503, null],
      [() => Response.json({ error: "not_found" }, { status: 404 }), 503, null],
      [() => Response.json({ ok: true }, { status: 200 }), 303, null],
      [
        () => {
          throw new Error("binding down");
        },
        503,
        null,
      ],
    ];
    for (const [handler, status, message] of cases) {
      const { env } = makeEnv(handler);
      const res = await worker.fetch(formPost("/wall/signup/verify", fields), env);
      expect(res.status, `${status} ${message}`).toBe(status);
      if (message) {
        const html = await res.text();
        expect(html).toContain(message);
      }
    }
    // ok:false on a 200 is not success.
    const { env } = makeEnv(() => Response.json({ ok: false }, { status: 200 }));
    const res = await worker.fetch(formPost("/wall/signup/verify", fields), env);
    expect(res.status).toBe(503);
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("local validation matrix: code, phone, address, terms, email and the pending token are checked before any backend call", async () => {
    const invalid: Array<[string, Record<string, string>, number, string]> = [
      ["short code", { ...fields, code: "12345" }, 400, SIGNUP_CODE_ERROR],
      ["alpha code", { ...fields, code: "12a456" }, 400, SIGNUP_CODE_ERROR],
      ["empty code", { ...fields, code: "" }, 400, SIGNUP_CODE_ERROR],
      ["short phone", { ...fields, phone: "1234" }, 400, SIGNUP_PHONE_ERROR],
      ["alpha phone", { ...fields, phone: "call me" }, 400, SIGNUP_PHONE_ERROR],
      ["long phone", { ...fields, phone: "1".repeat(41) }, 400, SIGNUP_PHONE_ERROR],
      ["empty address", { ...fields, address: "   " }, 400, SIGNUP_ADDRESS_ERROR],
      ["long address", { ...fields, address: "a".repeat(201) }, 400, SIGNUP_ADDRESS_ERROR],
      ["terms unticked", { ...fields, termsAccepted: "" }, 400, SIGNUP_TERMS_ERROR],
      ["terms missing", { ...fields, termsAccepted: undefined as unknown as string }, 400, SIGNUP_TERMS_ERROR],
      ["bad email", { ...fields, email: "not-an-email" }, 400, EMAIL_INVALID_ERROR],
      ["missing pending token", { ...fields, pending: "" }, 403, SIGNUP_CODE_REJECTED_ERROR],
      ["malformed pending token", { ...fields, pending: "zz" }, 403, SIGNUP_CODE_REJECTED_ERROR],
    ];
    for (const [label, input, status, message] of invalid) {
      const { env, calls } = okEnv();
      const payload: Record<string, string> = {};
      for (const [k, v] of Object.entries(input)) {
        if (typeof v === "string") payload[k] = v;
      }
      const res = await worker.fetch(formPost("/wall/signup/verify", payload), env);
      expect(res.status, label).toBe(status);
      expect(mainOf(await res.text()), label).toContain(message);
      expect(calls, label).toHaveLength(0);
    }
  });

  it("cross-origin → 403 deny without a backend call; non-form → 400 verify screen; GET → 302 /wall/signup; other methods 405; legacy 404", async () => {
    const { env, calls } = okEnv();
    const cross = await worker.fetch(formPost("/wall/signup/verify", fields, { origin: "https://evil.example" }), env);
    expect(cross.status).toBe(403);
    expect(calls).toHaveLength(0);
    const nonForm = await worker.fetch(
      new Request(`${ORIGIN}/wall/signup/verify`, { method: "POST", headers: { origin: ORIGIN, "content-type": "text/plain" }, body: "x" }),
      env,
    );
    expect(nonForm.status).toBe(400);
    expect(mainOf(await nonForm.text())).toContain(SIGNUP_VERIFY_FIELDS_ERROR);
    expect(calls).toHaveLength(0);
    const get = await worker.fetch(new Request(`${ORIGIN}/wall/signup/verify`), env);
    expect(get.status).toBe(302);
    expect(get.headers.get("location")).toBe("/wall/signup");
    const del = await worker.fetch(new Request(`${ORIGIN}/wall/signup/verify`, { method: "DELETE" }), env);
    expect(del.status).toBe(405);
    const legacy = makeEnv(() => new Response("unexpected", { status: 500 }), { V50_SHELL: "off" });
    const legacyRes = await worker.fetch(formPost("/wall/signup/verify", fields), legacy.env);
    expect(legacyRes.status).toBe(404);
    expect(legacy.calls).toHaveLength(0);
  });
});

describe("POST /wall/signup/resend — generic, rate limited (EMAILVER-R5)", () => {
  const fields = {
    email: "synthetic.signup@wall-preview.invalid",
    name: "Synthetic Signup Attempt",
    pending: PENDING_TOKEN,
  };
  const resendEnv = (handler: Handler) =>
    makeEnv((call) => {
      if (call.url.endsWith("/api/wall/signup/resend")) return handler(call);
      return new Response("unexpected", { status: 500 });
    });

  it("forwards only {email}; 202 → verify screen with the generic resend notice (no unconditional sent claim)", async () => {
    const { env, calls } = resendEnv(() => Response.json({ ok: true }, { status: 202 }));
    const res = await worker.fetch(formPost("/wall/signup/resend", fields), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-security-policy")).toBe(VERIFY_CSP);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://editorial-studio.internal/api/wall/signup/resend");
    expect(await jsonBody(calls[0])).toEqual({ email: "synthetic.signup@wall-preview.invalid" });
    const html = await res.text();
    const main = mainOf(html);
    expect(main).toContain(SIGNUP_RESEND_NOTICE);
    expect(main).toContain("If a verification code is pending for that email, a new code has been sent.");
    expect(main).toContain('<h1 class="auth-title">Verify your email</h1>');
    expect(main).toContain(`<input type="hidden" name="pending" value="${PENDING_TOKEN}">`);
    expect(main).toContain('<input type="hidden" name="name" value="Synthetic Signup Attempt">');
    expect(main).toContain('data-resend-cooldown="60"');
  });

  it("429 → 429 verify screen; 503 email_not_configured / email_send_failed → truthful 503; other → 503 deny; malformed 202 → 503", async () => {
    const cases: Array<[Handler, number, string | null]> = [
      [() => Response.json({ error: "rate_limited" }, { status: 429 }), 429, SIGNUP_RATE_LIMIT_ERROR],
      [() => Response.json({ error: "email_not_configured" }, { status: 503 }), 503, SIGNUP_EMAIL_UNAVAILABLE_ERROR],
      [() => Response.json({ error: "email_send_failed" }, { status: 503 }), 503, SIGNUP_EMAIL_FAILED_ERROR],
      [() => new Response("boom", { status: 500 }), 503, null],
      [() => new Response("not json", { status: 202 }), 503, null],
      [() => Response.json({ ok: false }, { status: 202 }), 503, null],
      [() => Response.json({ error: "signup_closed" }, { status: 403 }), 503, null],
    ];
    for (const [handler, status, message] of cases) {
      const { env } = resendEnv(handler);
      const res = await worker.fetch(formPost("/wall/signup/resend", fields), env);
      expect(res.status, `${status} ${message}`).toBe(status);
      const html = await res.text();
      if (message) expect(html).toContain(message);
      expect(html).not.toContain("Account created");
    }
  });

  it("invalid email → 400 verify screen without a backend call; cross-origin → 403; GET → 302; DELETE → 405", async () => {
    const { env, calls } = resendEnv(() => Response.json({ ok: true }, { status: 202 }));
    const bad = await worker.fetch(formPost("/wall/signup/resend", { ...fields, email: "nope" }), env);
    expect(bad.status).toBe(400);
    expect(mainOf(await bad.text())).toContain(EMAIL_INVALID_ERROR);
    expect(calls).toHaveLength(0);
    const cross = await worker.fetch(formPost("/wall/signup/resend", fields, { origin: "https://evil.example" }), env);
    expect(cross.status).toBe(403);
    expect(calls).toHaveLength(0);
    const get = await worker.fetch(new Request(`${ORIGIN}/wall/signup/resend`), env);
    expect(get.status).toBe(302);
    expect(get.headers.get("location")).toBe("/wall/signup");
    const del = await worker.fetch(new Request(`${ORIGIN}/wall/signup/resend`, { method: "DELETE" }), env);
    expect(del.status).toBe(405);
  });
});

// ---------------------------------------------------------------------------
// Member-safe landing: /wall/member and the MEMBER redirects (EMAILVER-R9)
// ---------------------------------------------------------------------------

describe("MEMBER landing — /wall/member, /wall and /wall/login redirects (EMAILVER-R9)", () => {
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
    expect(res.headers.get("content-security-policy")).toBe(v50Csp([DASHBOARD_SCRIPT_HASH]));
    const html = await res.text();
    expect(html).toContain("Your member account is ready, Synthetic Member.");
    expect(html).toContain("You are signed in to Essex Family Research as a member.");
    expect(html).toContain("The partner directory is coming in a later update.");
    expect(html).toContain("Your email address is verified.");
    expect(html).toContain("Your phone number and address are stored privately and never shown publicly.");
    expect(html).toContain('<a href="/wall/profile">Profile &amp; settings</a>');
    expect(html).not.toContain("Email verification is not available yet");
    expect(html).toContain("the personal research wall is for the site owner.");
    expect(html).toContain('<a href="/community">Community</a>');
    expect(html).toContain('<form class="wall-logout" method="post" action="/wall/logout">');
    expect(html).toContain("Sign out");
    // Dashboard shell chrome (contract §Integrator).
    expect(html).toContain('<aside class="dash-side"');
    const main = mainOf(html);
    expect(main).not.toContain("@");
    expect(main).not.toContain("Settings");
    expect(calls.map((c) => c.url)).toEqual(["https://editorial-studio.internal/api/wall/session"]);
    // dashboard shell script + the shared menubar script only (no extra
    // page inline script)
    expect((html.match(/<script\b/g) ?? []).length).toBe(2);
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

  it("GET /wall/login with a signed-in cookie → 302 /community (MEMBER and OWNER alike)", async () => {
    const member = memberEnv();
    const mRes = await worker.fetch(new Request(`${ORIGIN}/wall/login`, { headers: COOKIE }), member.env);
    expect(mRes.status).toBe(302);
    expect(mRes.headers.get("location")).toBe("/community");

    const owner = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/session")) {
        return Response.json(
          { role: "OWNER", displayName: "Synthetic Owner", authorId: "11111111-1111-4111-8111-111111111111", username: "owner", hasAvatar: false, avatarTheme: "wine" },
          { status: 200 },
        );
      }
      return new Response("unexpected", { status: 500 });
    });
    const oRes = await worker.fetch(new Request(`${ORIGIN}/wall/login`, { headers: COOKIE }), owner.env);
    expect(oRes.status).toBe(302);
    expect(oRes.headers.get("location")).toBe("/community");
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
// admin v26 (MED 3): the conveyed grant rides the ONE session probe, and the
// member landing renders the grant-gated Admin nav from it.
// ---------------------------------------------------------------------------

describe("fetchSession conveys the admin grant + grantVersion", () => {
  const REQ = () => new Request(`${ORIGIN}/wall`, { headers: { cookie: "essexfr.session_token=s" } });
  const envFor = (dto: Record<string, unknown>): Env =>
    makeEnv(() => Response.json(dto, { status: 200 })).env;

  it("returns grant and a plausible grantVersion from the session DTO", async () => {
    const access = await fetchSession(
      envFor({
        role: "MEMBER",
        displayName: "Ed Writer",
        grant: "EDITOR",
        grantVersion: 7,
      }),
      REQ(),
    );
    expect(access).toMatchObject({ kind: "ok", grant: "EDITOR", grantVersion: 7 });
  });

  it("returns null grant/grantVersion when absent, wrong or implausible", async () => {
    const cases: Array<{
      dto: Record<string, unknown>;
      grant: "ADMIN" | "EDITOR" | null;
      grantVersion: number | null;
    }> = [
      { dto: { role: "MEMBER", displayName: "Plain Member" }, grant: null, grantVersion: null },
      {
        dto: { role: "MEMBER", displayName: "Plain Member", grant: "owner", grantVersion: 0 },
        grant: null,
        grantVersion: null,
      },
      { dto: { role: "OWNER", displayName: "Legacy Owner", grantVersion: "seven" }, grant: null, grantVersion: null },
      // plausible nested shape only (positive integer), grant string stays null
      { dto: { role: "MEMBER", displayName: "Nested", grant: { grantVersion: 5 } }, grant: null, grantVersion: 5 },
      {
        dto: { role: "MEMBER", displayName: "Alias", grant: "ADMIN", adminGrantVersion: 3 },
        grant: "ADMIN",
        grantVersion: 3,
      },
      // sane bound: only positive integers <= 2147483647 (Postgres INT4 max)
      {
        dto: { role: "MEMBER", displayName: "Max Int4", grant: "EDITOR", grantVersion: 2147483647 },
        grant: "EDITOR",
        grantVersion: 2147483647,
      },
      {
        dto: { role: "MEMBER", displayName: "Int4 Plus One", grant: "ADMIN", grantVersion: 2147483648 },
        grant: "ADMIN",
        grantVersion: null,
      },
      {
        dto: { role: "MEMBER", displayName: "Huge", grant: "ADMIN", grantVersion: 9007199254740991 },
        grant: "ADMIN",
        grantVersion: null,
      },
      {
        dto: { role: "MEMBER", displayName: "Nested Huge", grant: { grantVersion: 1e300 } },
        grant: null,
        grantVersion: null,
      },
    ];
    for (const c of cases) {
      const access = await fetchSession(envFor(c.dto), REQ());
      expect(access.kind, JSON.stringify(c.dto)).toBe("ok");
      if (access.kind !== "ok") continue;
      expect(access.grant, JSON.stringify(c.dto)).toBe(c.grant);
      expect(access.grantVersion, JSON.stringify(c.dto)).toBe(c.grantVersion);
    }
  });
});

describe("/wall/member Admin nav grant gating (shared sidebar)", () => {
  const COOKIE = { cookie: "essexfr.session_token=s" };
  const memberEnv = (extra: Record<string, unknown> = {}) =>
    makeEnv((call) => {
      if (call.url.endsWith("/api/wall/session")) {
        return Response.json(
          {
            role: "MEMBER",
            displayName: "Granted Member",
            authorId: "11111111-1111-4111-8111-111111111111",
            username: "granted",
            hasAvatar: false,
            avatarTheme: "wine",
            ...extra,
          },
          { status: 200 },
        );
      }
      return new Response("unexpected", { status: 500 });
    }).env;

  it("shows Admin nav for MEMBER+EDITOR and MEMBER+ADMIN, none for a plain MEMBER", async () => {
    for (const grant of ["EDITOR", "ADMIN"]) {
      const res = await worker.fetch(
        new Request(`${ORIGIN}/wall/member`, { headers: COOKIE }),
        memberEnv({ grant }),
      );
      expect(res.status, grant).toBe(200);
      const html = await res.text();
      expect(html, grant).toContain('href="/admin"');
      expect(html, grant).toContain('data-nav-title="Admin"');
    }
    const plain = await worker.fetch(new Request(`${ORIGIN}/wall/member`, { headers: COOKIE }), memberEnv());
    expect(plain.status).toBe(200);
    const html = await plain.text();
    expect(html).not.toContain('href="/admin"');
    expect(html).not.toContain('data-nav-title="Admin"');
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

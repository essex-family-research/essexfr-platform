import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import worker from "../index";
import type { Env } from "../env";
import type { ArticleDetail, WallArticlesData, WallOwnerSummary } from "./backend";
import {
  renderArticleDetailPage,
  renderDenyPage,
  renderImportPage,
  renderLoginPage,
  renderNewDraftPage,
  renderNotFoundPage,
  renderSetupPage,
  renderWallPage,
} from "./pages";

const ORIGIN = "https://preview.example";
const SECRET = "platform-test-internal-secret-0123456789";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

type Handler = (call: RecordedCall) => Response | Promise<Response>;

function makeEnv(handler: Handler): { env: Env; calls: RecordedCall[] } {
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
  return { env: { EDITORIAL_STUDIO: fetcher as unknown as Fetcher, INTERNAL_BINDING_SECRET: SECRET }, calls };
}

const OWNER: WallOwnerSummary = { authorId: "11111111-1111-4111-8111-111111111111", displayName: "Michael Sample", role: "OWNER", biography: null, hasAvatar: false, username: "michaelsample", avatarTheme: "wine" };

const SUMMARY = { all: 2, published: 1, private: 1, drafts: 1, pending: 0, integrityErrors: 0 };

const ARTICLES = {
  tab: "all" as const,
  nextCursor: null as string | null,
  items: [
    {
      articleId: "a1",
      slug: "sample-public",
      title: "A public sample research note",
      status: "PUBLISHED" as const,
      visibility: "PUBLIC" as const,
      createdAt: "2026-12-20T10:00:00.000Z",
      updatedAt: "2026-12-21T10:00:00.000Z",
      publishedAt: "2026-12-21T10:00:00.000Z",
      revisionNo: 2,
      approved: true,
      integrityError: false,
    },
    {
      articleId: "a2",
      slug: "sample-draft",
      title: "A private draft sample",
      status: "DRAFT" as const,
      visibility: "PRIVATE" as const,
      createdAt: "2026-12-22T10:00:00.000Z",
      updatedAt: "2026-12-22T10:00:00.000Z",
      publishedAt: null,
      revisionNo: 1,
      approved: false,
      integrityError: false,
    },
  ],
  counts: { all: 2, published: 1, private: 1, drafts: 1, pending: 0, integrityErrors: 0 },
};

function okSession(call: RecordedCall): Response | null {
  if (call.url.endsWith("/api/wall/me")) {
    return Response.json({ owner: OWNER }, { status: 200 });
  }
  if (call.url.endsWith("/api/wall/summary")) {
    return Response.json(SUMMARY, { status: 200 });
  }
  if (call.url.includes("/api/wall/articles")) {
    return Response.json(ARTICLES, { status: 200 });
  }
  return null;
}

describe("wall session gate and backend binding", () => {
  it("fails closed with 503 when the backend binding is not configured", async () => {
    const res = await worker.fetch(new Request(`${ORIGIN}/wall`));
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    const html = await res.text();
    expect(html).toContain("Temporarily unavailable");
    expect(html).not.toContain("Michael Sample");
  });

  it("redirects anonymous visitors to /wall/login before any shell", async () => {
    const { env } = makeEnv(() => Response.json({ error: "unauthorized" }, { status: 401 }));
    const res = await worker.fetch(new Request(`${ORIGIN}/wall?tab=drafts`), env);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/wall/login");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.text()).toBe("");
  });

  it("denies an authenticated non-owner with 403 and no data", async () => {
    const { env } = makeEnv(() => Response.json({ error: "forbidden" }, { status: 403 }));
    const res = await worker.fetch(new Request(`${ORIGIN}/wall`), env);
    expect(res.status).toBe(403);
    const html = await res.text();
    expect(html).toContain("Access denied");
    expect(html).not.toContain("A public sample research note");
  });

  it("fails closed with 503 when the backend errors or is unreachable", async () => {
    const first = makeEnv(() => new Response("boom", { status: 500 }));
    const res1 = await worker.fetch(new Request(`${ORIGIN}/wall`), first.env);
    expect(res1.status).toBe(503);
    const second = makeEnv(() => {
      throw new Error("network down");
    });
    const res2 = await worker.fetch(new Request(`${ORIGIN}/wall`), second.env);
    expect(res2.status).toBe(503);
    expect(res2.headers.get("cache-control")).toBe("private, no-store");
  });

  it("sends the internal secret itself and never forwards a client-supplied one", async () => {
    const { env, calls } = makeEnv((call) => okSession(call) ?? new Response("nope", { status: 404 }));
    const request = new Request(`${ORIGIN}/wall`, {
      headers: {
        cookie: "essexfr.session_token=session-value",
        "x-internal-secret": "attacker-supplied-secret",
        "cf-connecting-ip": "203.0.113.9",
        "user-agent": "vitest-browser",
      },
    });
    const res = await worker.fetch(request, env);
    expect(res.status).toBe(200);
    // V50-02 dashboard: session check + real summary counts + recent cards page.
    expect(calls.length).toBe(3);
    expect(calls.some((c) => c.url.endsWith("/api/wall/me"))).toBe(true);
    expect(calls.some((c) => c.url.endsWith("/api/wall/summary"))).toBe(true);
    expect(calls.some((c) => c.url.includes("/api/wall/articles?tab=all&limit=4&sort=updated"))).toBe(true);
    for (const call of calls) {
      expect(call.headers.get("x-internal-secret")).toBe(SECRET);
      expect(call.headers.get("x-internal-secret")).not.toContain("attacker");
      expect(call.headers.get("cookie")).toBe("essexfr.session_token=session-value");
      expect(call.headers.get("cf-connecting-ip")).toBe("203.0.113.9");
      expect(call.url.startsWith("https://editorial-studio.internal/")).toBe(true);
    }
  });

  it("renders the owner wall with profile, tabs, labels and private headers", async () => {
    const { env } = makeEnv((call) => okSession(call) ?? new Response("nope", { status: 404 }));
    const res = await worker.fetch(
      new Request(`${ORIGIN}/wall?tab=all`, { headers: { cookie: "essexfr.session_token=s" } }),
      env,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("vary")).toContain("Cookie");
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    expect(res.headers.get("referrer-policy")).toBe("same-origin");
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(res.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toMatch(/script-src 'sha256-[A-Za-z0-9+/=]+'/);
    expect(csp).not.toContain("script-src 'unsafe-inline'");
    const html = await res.text();
    expect(html).toContain('name="robots" content="noindex, nofollow"');
    expect(html).toContain("Welcome back, Michael Sample");
    expect(html).toContain("MS");
    expect(html).toContain('aria-label="Placeholder avatar for Michael Sample"');
    expect(html).toContain("Biography not provided yet.");
    expect(html).toContain("Owner · placeholder avatar");
    expect(html).toContain("All Research");
    expect(html).toContain("Pending Review");
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("A public sample research note");
    expect(html).toContain("A private draft sample");
    expect(html).toContain("Published");
    expect(html).toContain("Private");
    expect(html).toContain("Draft");
    expect(html).toContain('action="/wall/logout"');
    expect(html).toContain('<aside class="dash-side"'); // dashboard shell
    // menubar pages drop the duplicate .dash-mobilebar — the ONE burger +
    // avatar live in the menubar; the drawer component markup stays (and the
    // editor keeps the bar). Script/CSS text still names both hooks.
    expect(html).not.toContain('<header class="dash-mobilebar">');
    expect(html).not.toContain("data-drawer-open aria-expanded");
    expect(html).toContain('data-menu="mobile"');
    expect(html).toContain('id="dash-drawer"');
    expect(html).not.toContain('class="menubar"');
    // No divider <hr> in the page content (the dashboard account menu's rule
    // is shell chrome, scoped out via the <main> landmark).
    expect(html.slice(html.indexOf("<main"), html.indexOf("</main>"))).not.toContain("<hr");
    // No insecure http:// links anywhere in the page (the inline shell script's
    // SVG namespace URI is not a fetched resource and is exempt by shape).
    expect(html).not.toMatch(/(?:href|src)="http:\/\//);
  });

  it("renders the dashboard shell on /wall and the public shell on /wall/login", async () => {
    const { env } = makeEnv((call) => okSession(call) ?? new Response("nope", { status: 404 }));
    const wall = await worker.fetch(
      new Request(`${ORIGIN}/wall?tab=all`, { headers: { cookie: "essexfr.session_token=s" } }),
      env,
    );
    expect(wall.status).toBe(200);
    const html = await wall.text();
    // Dashboard shell: sidebar with the active My research item + real owner.
    expect(html).toContain('<aside class="dash-side"');
    expect(html).toContain('class="dash-nav-link is-active"');
    expect(html).toContain("My research");
    expect(html).toContain("Michael Sample");

    const loginEnv = makeEnv(() => new Response("unexpected", { status: 500 }));
    const login = await worker.fetch(new Request(`${ORIGIN}/wall/login`), loginEnv.env);
    expect(login.status).toBe(200);
    const loginHtml = await login.text();
    // Public context: no sidebar on the sign-in page.
    expect(loginHtml).not.toContain('<aside class="dash-side"');
    expect(loginHtml).not.toContain("Michael Sample");
  });

  it("renders the integrity warning and never hides an inconsistent row as public", async () => {
    const { env } = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/me")) return Response.json({ owner: OWNER }, { status: 200 });
      if (call.url.endsWith("/api/wall/summary")) {
        return Response.json({ all: 1, published: 0, private: 0, drafts: 0, pending: 0, integrityErrors: 1 });
      }
      return Response.json({
        tab: "all",
        nextCursor: null,
        items: [
          {
            ...ARTICLES.items[1],
            articleId: "bad",
            slug: "bad-row",
            title: "Inconsistent row sample",
            status: "DRAFT",
            visibility: "PUBLIC",
            integrityError: true,
          },
        ],
        counts: { all: 1, published: 0, private: 0, drafts: 0, pending: 0, integrityErrors: 1 },
      });
    });
    const res = await worker.fetch(
      new Request(`${ORIGIN}/wall`, { headers: { cookie: "essexfr.session_token=s" } }),
      env,
    );
    const html = await res.text();
    expect(html).toContain("Data integrity warning");
    expect(html).toContain("Integrity warning");
    expect(html).toContain("not treated as public");
  });

  it("shows the empty state per tab", async () => {
    const { env } = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/me")) return Response.json({ owner: OWNER }, { status: 200 });
      if (call.url.endsWith("/api/wall/summary")) {
        return Response.json({ all: 0, published: 0, private: 0, drafts: 0, pending: 0, integrityErrors: 0 });
      }
      return Response.json({
        tab: "pending",
        nextCursor: null,
        items: [],
        counts: { all: 0, published: 0, private: 0, drafts: 0, pending: 0, integrityErrors: 0 },
      });
    });
    const res = await worker.fetch(
      new Request(`${ORIGIN}/wall?tab=pending`, { headers: { cookie: "essexfr.session_token=s" } }),
      env,
    );
    const html = await res.text();
    expect(html).toContain("No research in Pending Review yet.");
  });
});

describe("wall login, logout and setup forms", () => {
  // v50 mode renders the reference-design sign-in page, which links the
  // sign-up page at /wall/signup (email-verified registration, OpenSpec
  // add-email-verification-signup). The Phase 1 copy stays pinned through the
  // legacy renderer (byte-compared to the golden fixture below).
  it("serves the sign-in form: v50 links the sign-up page, legacy keeps Phase 1 copy", async () => {
    const { env } = makeEnv(() => new Response("unexpected", { status: 500 }));
    const res = await worker.fetch(new Request(`${ORIGIN}/wall/login`), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const html = await res.text();
    expect(html).toContain('method="post" action="/wall/login"');
    expect(html).toContain('<a class="auth-link" href="/wall/signup">Create account</a>');
    expect(html).not.toMatch(/register now|create a free account|public registration/i);
    const legacy = renderLoginPage({}, "legacy");
    expect(legacy).toContain("There is no public registration.");
    expect(legacy).not.toMatch(/sign[ -]?up|register now|create account/i);
    expect(legacy).not.toContain("/wall/signup");
  });

  it("rejects cross-origin login posts before calling the backend", async () => {
    const { env, calls } = makeEnv(() => new Response("unexpected", { status: 500 }));
    const missingOrigin = await worker.fetch(
      new Request(`${ORIGIN}/wall/login`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: "email=a%40b.co&password=whatever",
      }),
      env,
    );
    expect(missingOrigin.status).toBe(403);
    const foreign = await worker.fetch(
      new Request(`${ORIGIN}/wall/login`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://evil.example" },
        body: "email=a%40b.co&password=whatever",
      }),
      env,
    );
    expect(foreign.status).toBe(403);
    expect(calls).toHaveLength(0);
  });

  it("signs in server-side, relays the host-only cookie and redirects per the first-login claim", async () => {
    // The sign-in call returns the session cookie; the follow-up first-login
    // claim answers {firstLogin:false} (a returning account) → /community.
    const { env, calls } = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/first-login/claim")) {
        return Response.json({ firstLogin: false }, { status: 200 });
      }
      return new Response(
        JSON.stringify({ token: "must-not-reach-browser", user: { email: "owner@example.invalid" } }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
            "set-cookie":
              "essexfr.session_token=abc123; Max-Age=43200; Path=/; HttpOnly; Secure; SameSite=Lax; Domain=evil.example",
          },
        },
      );
    });
    const res = await worker.fetch(
      new Request(`${ORIGIN}/wall/login`, {
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          origin: ORIGIN,
          "cf-connecting-ip": "203.0.113.10",
        },
        body: "email=Owner%40Example.invalid&password=synthetic-password-123",
      }),
      env,
    );
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/community");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("essexfr.session_token=abc123");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).not.toContain("Domain=");
    const body = await res.text();
    expect(body).toBe("");
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toContain("/api/auth/sign-in/email");
    expect(calls[0].headers.get("x-internal-secret")).toBe(SECRET);
    expect(calls[0].headers.get("origin")).toBe(ORIGIN);
    expect(calls[0].body).toContain("owner@example.invalid");
    // The claim is made with the NEW session cookie issued by this sign-in.
    expect(calls[1].url).toContain("/api/wall/first-login/claim");
    expect(calls[1].headers.get("cookie")).toContain("essexfr.session_token=abc123");
  });

  it("first login (claim true) redirects to /wall/profile", async () => {
    const { env } = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/first-login/claim")) {
        return Response.json({ firstLogin: true }, { status: 200 });
      }
      return new Response(JSON.stringify({ token: "t", user: { email: "o@example.invalid" } }), {
        status: 200,
        headers: {
          "content-type": "application/json",
          "set-cookie": "essexfr.session_token=abc123; Path=/; HttpOnly; Secure; SameSite=Lax",
        },
      });
    });
    const res = await worker.fetch(
      new Request(`${ORIGIN}/wall/login`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN },
        body: "email=owner%40example.invalid&password=synthetic-password-123",
      }),
      env,
    );
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/wall/profile");
  });

  it("a failed first-login claim still signs in (redirects /community, never blocks)", async () => {
    const { env } = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/first-login/claim")) {
        return new Response("boom", { status: 500 });
      }
      return new Response(JSON.stringify({ token: "t", user: { email: "o@example.invalid" } }), {
        status: 200,
        headers: {
          "content-type": "application/json",
          "set-cookie": "essexfr.session_token=abc123; Path=/; HttpOnly; Secure; SameSite=Lax",
        },
      });
    });
    const res = await worker.fetch(
      new Request(`${ORIGIN}/wall/login`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN },
        body: "email=owner%40example.invalid&password=synthetic-password-123",
      }),
      env,
    );
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/community");
  });

  it("relays every Set-Cookie header without joining or dropping any", async () => {
    const headers = new Headers({ "content-type": "application/json" });
    headers.append("set-cookie", "essexfr.session_token=one; Path=/; HttpOnly; Secure; SameSite=Lax");
    headers.append("set-cookie", "essexfr.session_data=two; Path=/; HttpOnly; Secure; SameSite=Lax; Domain=evil.example");
    const { env } = makeEnv(() => new Response(JSON.stringify({ user: { id: "u" } }), { status: 200, headers }));
    const res = await worker.fetch(
      new Request(`${ORIGIN}/wall/login`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN },
        body: "email=owner%40example.invalid&password=synthetic-password-123",
      }),
      env,
    );
    expect(res.status).toBe(303);
    const anyHeaders = res.headers as Headers & { getSetCookie?: () => string[] };
    const cookies = anyHeaders.getSetCookie ? anyHeaders.getSetCookie() : [res.headers.get("set-cookie") ?? ""];
    expect(cookies).toHaveLength(2);
    expect(cookies[0]).toContain("essexfr.session_token=one");
    expect(cookies[1]).toContain("essexfr.session_data=two");
    expect(cookies.join(" ")).not.toContain("Domain=");
  });

  it("re-renders generic errors on bad credentials and rate limits", async () => {
    const bad = makeEnv(() => Response.json({ message: "Invalid email or password" }, { status: 401 }));
    const res = await worker.fetch(
      new Request(`${ORIGIN}/wall/login`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN },
        body: "email=owner%40example.invalid&password=wrong-password-123",
      }),
      bad.env,
    );
    expect(res.status).toBe(401);
    const html = await res.text();
    expect(html).toContain("Email or password was not accepted.");
    expect(html).not.toContain("owner@example.invalid");
    expect(html).not.toContain("Invalid email or password");

    const limited = makeEnv(() => new Response("rate limited", { status: 429 }));
    const res2 = await worker.fetch(
      new Request(`${ORIGIN}/wall/login`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN },
        body: "email=owner%40example.invalid&password=wrong-password-123",
      }),
      limited.env,
    );
    expect(res2.status).toBe(429);
    expect(await res2.text()).toContain("Too many sign-in attempts");
  });

  it("logs out via POST only, revoking the session server-side", async () => {
    const { env, calls } = makeEnv(
      () =>
        new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { "set-cookie": "essexfr.session_token=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax" },
        }),
    );
    const get = await worker.fetch(new Request(`${ORIGIN}/wall/logout`), env);
    expect(get.status).toBe(405);
    const cross = await worker.fetch(
      new Request(`${ORIGIN}/wall/logout`, {
        method: "POST",
        headers: { origin: "https://evil.example", cookie: "essexfr.session_token=s" },
      }),
      env,
    );
    expect(cross.status).toBe(403);
    expect(calls).toHaveLength(0);
    const res = await worker.fetch(
      new Request(`${ORIGIN}/wall/logout`, {
        method: "POST",
        headers: { origin: ORIGIN, cookie: "essexfr.session_token=abc123" },
      }),
      env,
    );
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/wall/login");
    expect(res.headers.get("set-cookie")).toContain("Max-Age=0");
    expect(calls[0].url).toContain("/api/auth/sign-out");
    expect(calls[0].headers.get("cookie")).toBe("essexfr.session_token=abc123");
  });

  it("renders the one-time setup form and rejects invalid links", async () => {
    const { env } = makeEnv(() => new Response("unexpected", { status: 500 }));
    const missing = await worker.fetch(new Request(`${ORIGIN}/wall/setup`), env);
    expect(missing.status).toBe(400);
    expect(await missing.text()).toContain("missing or invalid");
    const token = "a".repeat(43);
    const ok = await worker.fetch(new Request(`${ORIGIN}/wall/setup?token=${token}`), env);
    expect(ok.status).toBe(200);
    const html = await ok.text();
    expect(html).toContain('action="/wall/setup"');
    expect(html).toContain(`value="${token}"`);
    expect(html).toContain('minlength="12"');
    expect(html).toContain("Set your owner password");
  });

  it("validates setup locally and completes it server-side", async () => {
    const token = "b".repeat(43);
    const { env, calls } = makeEnv(() => Response.json({ ok: true }, { status: 200 }));
    const form = (password: string, confirm: string) =>
      new Request(`${ORIGIN}/wall/setup`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN },
        body: new URLSearchParams({ token, email: "owner@example.invalid", password, confirm }).toString(),
      });
    const mismatch = await worker.fetch(form("long-enough-password", "different-password-1"), env);
    expect(mismatch.status).toBe(400);
    expect(await mismatch.text()).toContain("do not match");
    const short = await worker.fetch(form("short", "short"), env);
    expect(short.status).toBe(400);
    expect(calls).toHaveLength(0);

    const okRes = await worker.fetch(form("a-long-owner-chosen-password", "a-long-owner-chosen-password"), env);
    expect(okRes.status).toBe(303);
    expect(okRes.headers.get("location")).toBe("/wall/login?setup=ok");
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain("/api/wall/setup");
    expect(calls[0].body).toContain("a-long-owner-chosen-password");

    const invalid = makeEnv(() => Response.json({ error: "setup_failed" }, { status: 400 }));
    const bad = await worker.fetch(form("a-long-owner-chosen-password", "a-long-owner-chosen-password"), invalid.env);
    expect(bad.status).toBe(400);
    expect(await bad.text()).toContain("invalid, expired, or already used");
  });
});

// ---------------------------------------------------------------------------
// Phase 1 golden rollback (V50_SHELL off)
// ---------------------------------------------------------------------------

const GOLDEN = JSON.parse(readFileSync("tests/fixtures/phase1-golden.json", "utf8")) as {
  routes: Record<string, { status: number; location?: string | null; sha256?: string; bytes?: number; html?: string }>;
};

const sha256 = (value: string): string => createHash("sha256").update(value, "utf8").digest("hex");

/** Fixture-capture inputs (w3 brief history): setup token and login notice. */
const GOLDEN_SETUP_TOKEN = "abcdefghijklmnopqrstuvwxyz0123456789";
const GOLDEN_LOGIN_NOTICE = "Password saved. Sign in with your email and password.";

/** Fixture-capture wall list: one published public article, no integrity errors. */
const GOLDEN_WALL_DATA: WallArticlesData = {
  tab: "all",
  items: [ARTICLES.items[0]],
  counts: { all: 1, published: 1, private: 0, drafts: 0, pending: 0, integrityErrors: 0 },
};

const GOLDEN_ARTICLE_ID = "22222222-2222-4222-8222-222222222222";
const GOLDEN_REVISION_ID = "33333333-3333-4333-8333-333333333333";

/** Fixture-capture article detail: DRAFT/PRIVATE, one revision, no citations/provenance. */
const GOLDEN_DETAIL: ArticleDetail = {
  article: {
    articleId: GOLDEN_ARTICLE_ID,
    slug: "synthetic-detail",
    status: "DRAFT",
    visibility: "PRIVATE",
    approvedRevisionId: null,
    publicVersion: 0,
    createdAt: "2026-12-26T00:00:00.000Z",
    updatedAt: "2026-12-26T00:00:00.000Z",
  },
  revisions: [
    {
      revision_id: GOLDEN_REVISION_ID,
      revision_no: 1,
      title: "Synthetic detail title",
      excerpt: "Synthetic excerpt",
      body_markdown: "# Heading\n\nSome **bold** text.",
      content_hash: "a".repeat(64),
      private_notes: null,
      created_at: "2026-12-26T00:00:00.000Z",
    },
  ],
  citations: [],
  reviews: [],
  provenance: [],
  media: [],
  taxonomy: { categories: [], tags: [] },
  publication: null,
};

function flagOff(env: Env): Env {
  return { ...env, V50_SHELL: "off" } as Env;
}

describe("Phase 1 golden rollback (V50_SHELL off)", () => {
  // Route statuses and the anonymous redirect are captured through the real
  // router with the flag set. Full-body sha256 equality is asserted below
  // against the legacy render path (the same functions the router calls in
  // legacy mode); src/shell/rollback.test.ts additionally asserts the
  // route-level bodies through worker.fetch for every captured wall route.
  it("keeps Phase 1 route statuses and the anonymous redirect with the flag off", async () => {
    const status = (name: string): number => GOLDEN.routes[name]?.status ?? -1;

    const formEnv = makeEnv(() => new Response("unexpected", { status: 500 }));
    const login = await worker.fetch(new Request(`${ORIGIN}/wall/login`), flagOff(formEnv.env));
    expect(login.status).toBe(status("wall-login"));
    const notice = await worker.fetch(new Request(`${ORIGIN}/wall/login?setup=ok`), flagOff(formEnv.env));
    expect(notice.status).toBe(status("wall-login-notice"));
    const setup = await worker.fetch(
      new Request(`${ORIGIN}/wall/setup?token=${GOLDEN_SETUP_TOKEN}`),
      flagOff(formEnv.env),
    );
    expect(setup.status).toBe(status("wall-setup"));
    const setupInvalid = await worker.fetch(new Request(`${ORIGIN}/wall/setup`), flagOff(formEnv.env));
    expect(setupInvalid.status).toBe(status("wall-setup-invalid"));

    const anonEnv = makeEnv(() => Response.json({ error: "unauthorized" }, { status: 401 }));
    const anon = await worker.fetch(new Request(`${ORIGIN}/wall`), flagOff(anonEnv.env));
    expect(anon.status).toBe(GOLDEN.routes["wall-anon-redirect"]?.status);
    expect(anon.headers.get("location")).toBe(GOLDEN.routes["wall-anon-redirect"]?.location ?? null);
    expect(anon.headers.get("location")).toBe("/wall/login");

    const authedEnv = makeEnv((call) => okSession(call) ?? new Response("nope", { status: 404 }));
    const authed = await worker.fetch(
      new Request(`${ORIGIN}/wall?tab=all`, { headers: { cookie: "essexfr.session_token=s" } }),
      flagOff(authedEnv.env),
    );
    expect(authed.status).toBe(status("wall-authed"));

    const forbiddenEnv = makeEnv(() => Response.json({ error: "forbidden" }, { status: 403 }));
    const forbidden = await worker.fetch(
      new Request(`${ORIGIN}/wall`, { headers: { cookie: "essexfr.session_token=s" } }),
      flagOff(forbiddenEnv.env),
    );
    expect(forbidden.status).toBe(status("wall-forbidden"));

    const unavailableEnv = makeEnv(() => new Response("boom", { status: 500 }));
    const unavailable = await worker.fetch(
      new Request(`${ORIGIN}/wall`, { headers: { cookie: "essexfr.session_token=s" } }),
      flagOff(unavailableEnv.env),
    );
    expect(unavailable.status).toBe(status("wall-unavailable"));

    const unconfigured = await worker.fetch(new Request(`${ORIGIN}/wall`), flagOff({} as Env));
    expect(unconfigured.status).toBe(status("wall-unconfigured"));

    const detailOkEnv = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/me")) return Response.json({ owner: OWNER }, { status: 200 });
      if (call.url.includes(`/api/research/articles/${GOLDEN_ARTICLE_ID}`)) {
        return Response.json({ data: GOLDEN_DETAIL }, { status: 200 });
      }
      return new Response("no", { status: 404 });
    });
    const cookie = { headers: { cookie: "essexfr.session_token=s" } };
    const newDraft = await worker.fetch(new Request(`${ORIGIN}/wall/articles/new`, cookie), flagOff(detailOkEnv.env));
    expect(newDraft.status).toBe(status("wall-new-draft"));
    const imported = await worker.fetch(new Request(`${ORIGIN}/wall/import`, cookie), flagOff(detailOkEnv.env));
    expect(imported.status).toBe(status("wall-import"));
    const detail = await worker.fetch(
      new Request(`${ORIGIN}/wall/articles/${GOLDEN_ARTICLE_ID}`, cookie),
      flagOff(detailOkEnv.env),
    );
    expect(detail.status).toBe(status("wall-article-detail"));

    const detailMissingEnv = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/me")) return Response.json({ owner: OWNER }, { status: 200 });
      return Response.json({ error: { code: "not_found" } }, { status: 404 });
    });
    const notFound = await worker.fetch(
      new Request(`${ORIGIN}/wall/articles/${GOLDEN_ARTICLE_ID}`, cookie),
      flagOff(detailMissingEnv.env),
    );
    expect(notFound.status).toBe(status("wall-article-notfound"));
  });

  it("renders byte-exact Phase 1 bodies for every captured wall route", () => {
    const cases: Array<[string, string]> = [
      ["wall-login", renderLoginPage({}, "legacy")],
      ["wall-login-notice", renderLoginPage({ notice: GOLDEN_LOGIN_NOTICE }, "legacy")],
      ["wall-setup", renderSetupPage({ token: GOLDEN_SETUP_TOKEN }, "legacy")],
      ["wall-setup-invalid", renderSetupPage({ invalidLink: true }, "legacy")],
      ["wall-authed", renderWallPage(OWNER, GOLDEN_WALL_DATA, "legacy")],
      ["wall-forbidden", renderDenyPage("forbidden", "legacy")],
      ["wall-unavailable", renderDenyPage("unavailable", "legacy")],
      ["wall-unconfigured", renderDenyPage("unavailable", "legacy")],
      ["wall-new-draft", renderNewDraftPage({}, { mode: "legacy" })],
      ["wall-import", renderImportPage({}, { mode: "legacy" })],
      ["wall-article-notfound", renderNotFoundPage({ mode: "legacy" })],
      ["wall-article-detail", renderArticleDetailPage(GOLDEN_DETAIL, { mode: "legacy" })],
    ];
    for (const [name, html] of cases) {
      expect(sha256(html), `${name} must match the Phase 1 golden sha256`).toBe(GOLDEN.routes[name]?.sha256);
    }
    // wall-login ships its full Phase 1 HTML in the fixture: byte-compare too.
    expect(renderLoginPage({}, "legacy")).toBe(GOLDEN.routes["wall-login"]?.html);
  });
});

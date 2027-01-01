// Admin v26 integration (6.2): /admin page gate + /api/admin/* proxy routing,
// header allowlist, internal-only denial, truthful 503s, assertion minting.
import { describe, expect, it } from "vitest";
import worker from "./index";
import type { Env } from "./env";
import { MENUBAR_SCRIPT_HASH } from "./shell/menubar-script";

const ORIGIN = "https://preview.example";
const SECRET = "platform-test-internal-secret-0123456789";
const ASSERTION_SECRET = "platform-test-assertion-secret-0123456789abcdef";

interface Call { url: string; method: string; headers: Headers; text: string }

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers },
  });
}

function makeEnv(opts: {
  session?: Record<string, unknown> | null;
  studio?: (call: Call) => Response;
  collections?: (call: Call) => Response;
  assertionSecret?: boolean;
}): { env: Env; studioCalls: Call[]; collectionsCalls: Call[] } {
  const studioCalls: Call[] = [];
  const collectionsCalls: Call[] = [];
  const record = async (input: RequestInfo | URL, init?: RequestInit): Promise<Call> => {
    const request = input instanceof Request ? input : new Request(input, init);
    return {
      url: request.url,
      method: request.method,
      headers: new Headers(request.headers),
      text: request.method === "GET" || request.method === "HEAD" ? "" : await request.text(),
    };
  };
  const studio = {
    async fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
      const call = await record(input, init);
      studioCalls.push(call);
      if (call.url.includes("/api/wall/session")) {
        if (opts.session === null) return json({ error: { code: "unauthenticated" } }, 401);
        return json(opts.session ?? {
          role: "OWNER", displayName: "Owner One",
          authorId: "11111111-1111-4111-8111-111111111111",
          username: "owner-one", hasAvatar: false, avatarTheme: "wine",
        });
      }
      return opts.studio ? opts.studio(call) : json({ data: { ok: true } });
    },
  };
  const collections = {
    async fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
      const call = await record(input, init);
      collectionsCalls.push(call);
      return opts.collections ? opts.collections(call) : json({ items: [], nextCursor: null });
    },
  };
  return {
    env: {
      EDITORIAL_STUDIO: studio as unknown as Fetcher,
      COLLECTIONS: collections as unknown as Fetcher,
      INTERNAL_BINDING_SECRET: SECRET,
      ...(opts.assertionSecret === false ? {} : { ADMIN_ASSERTION_HMAC_SECRET: ASSERTION_SECRET }),
      V50_SHELL: "on",
    } as Env,
    studioCalls,
    collectionsCalls,
  };
}

function req(path: string, init: RequestInit = {}): Request {
  return new Request(`${ORIGIN}${path}`, {
    ...init,
    headers: { cookie: "session=abc", ...(init.headers as Record<string, string> | undefined) },
  });
}

/** Decode the HS256 assertion payload a collections call received. */
function assertionPayload(call: Call): Record<string, unknown> {
  const assertion = call.headers.get("x-essex-admin-assertion") ?? "";
  return JSON.parse(
    atob(assertion.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
  ) as Record<string, unknown>;
}

describe("GET /admin", () => {
  it("renders the six views in the shared shell for a legacy OWNER (effective ADMIN)", async () => {
    const { env } = makeEnv({});
    const res = await worker.fetch(req("/admin"), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    for (const view of ["view-overview", "view-review", "view-wills", "view-maps", "view-blog", "view-access"]) {
      expect(html).toContain(`id="${view}"`);
    }
    expect(html).toContain('href="/admin"');
    expect(html).toContain("data-tooltip=");
    expect(res.headers.get("content-security-policy")).toContain("connect-src 'self'");
    // Menubar v11: the signed-in /admin page renders the shared menubar script,
    // so its CSP hash must be listed alongside dashboard + admin.
    expect(res.headers.get("content-security-policy")).toContain(
      `sha256-${MENUBAR_SCRIPT_HASH}`,
    );
    // Admin section links live in the shared sidebar (mockup #adminNav),
    // under the "Admin" label — never as a page-level tab row.
    expect(html).toContain('<div class="dash-side-label">Admin</div>');
    expect(html).not.toContain("adm-tabs");
    for (const view of ["overview", "review", "wills", "maps", "blog", "access"]) {
      expect(html.match(new RegExp(`data-admin-view="${view}"`, "g")) ?? []).toHaveLength(2);
    }
    // Centred 1060px workspace inside the shell: not the full-bleed wide layout.
    expect(html).toContain('<body class="admin-page">');
    // Canonical shared Menubar: signed-in pages carry the ONE shared header
    // instead of the dashboard mobile bar; the Admin mobile-bar title remains
    // only on the menubar:false editor opt-out (covered in shell.test.ts).
    expect(html).toContain('<header id="top" class="site-header site-header--dash" data-menubar');
    expect(html).not.toContain('<header class="dash-mobilebar">');
    expect(html).toContain('class="dash-content"');
    expect(html).not.toContain('class="dash-content dash-content--wide"');
    expect(html).not.toContain('class="dash-wrap dash-wrap--wide"');
  });

  it("highlights the ?view= section in the sidebar for deep links", async () => {
    const { env } = makeEnv({});
    const res = await worker.fetch(req("/admin?view=wills"), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html.match(/href="\/admin\?view=wills"[^>]*aria-current="page"/g) ?? []).toHaveLength(3);
    // Mobile/tablet has no visible sidebar: the canonical mobile panel carries
    // the same six Admin destinations, with the current section marked.
    const panel = /<section class="mega" id="mega-mobile"[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";
    expect(panel).toContain('<p class="kicker">Admin</p>');
    for (const href of [
      "/admin",
      "/admin?view=review",
      "/admin?view=wills",
      "/admin?view=maps",
      "/admin?view=blog",
      "/admin?view=access",
    ]) {
      expect(panel).toContain(`href="${href}"`);
    }
  });

  it("denies a MEMBER without a grant and redirects anonymous to login", async () => {
    const member = makeEnv({ session: { role: "MEMBER", displayName: "Mem", authorId: "2", username: "mem", hasAvatar: false, avatarTheme: "wine" } });
    expect((await worker.fetch(req("/admin"), member.env)).status).toBe(403);
    const anon = makeEnv({ session: null });
    const res = await worker.fetch(req("/admin"), anon.env);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/wall/login");
  });

  it("admits a MEMBER with a conveyed EDITOR grant", async () => {
    const { env } = makeEnv({ session: { role: "MEMBER", grant: "EDITOR", displayName: "Ed", authorId: "3", username: "ed", hasAvatar: false, avatarTheme: "wine" } });
    const res = await worker.fetch(req("/admin"), env);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('data-grant="EDITOR"');
  });
});

describe("/api/admin proxy", () => {
  it("forwards studio paths with cookie + internal secret, preserving 422/ETag/Retry-After", async () => {
    const { env, studioCalls } = makeEnv({
      studio: () => json({ error: { code: "invalid_checklist", message: "Summary too short." } }, 422, { etag: '"v3"', "retry-after": "7" }),
    });
    const res = await worker.fetch(req("/api/admin/articles/a1/publish", {
      method: "POST",
      headers: { origin: ORIGIN, "content-type": "application/json", "if-match": '"v2"', "idempotency-key": "k-1" },
      body: JSON.stringify({ expectedWorkingVersion: 3 }),
    }), env);
    expect(res.status).toBe(422);
    expect(res.headers.get("etag")).toBe('"v3"');
    expect(res.headers.get("retry-after")).toBe("7");
    const call = studioCalls.find((c) => c.url.includes("/api/admin/articles"));
    expect(call?.headers.get("x-internal-secret")).toBe(SECRET);
    expect(call?.headers.get("cookie")).toBe("session=abc");
    expect(call?.headers.get("if-match")).toBe('"v2"');
    expect(call?.headers.get("idempotency-key")).toBe("k-1");
  });

  it("rejects cross-origin mutations and internal-only routes without forwarding", async () => {
    const { env, studioCalls } = makeEnv({});
    const cross = await worker.fetch(req("/api/admin/invites", {
      method: "POST", headers: { origin: "https://evil.example", "content-type": "application/json" },
      body: JSON.stringify({ email: "a@b.c", role: "EDITOR" }),
    }), env);
    expect(cross.status).toBe(403);
    const internal = await worker.fetch(req("/api/admin/authorize", {
      method: "POST", headers: { origin: ORIGIN, "content-type": "application/json" }, body: "{}",
    }), env);
    expect(internal.status).toBe(404);
    expect(studioCalls.filter((c) => c.url.includes("/api/admin/"))).toHaveLength(0);
  });

  it("mints a collections assertion and forwards no cookie or internal secret", async () => {
    const { env, collectionsCalls } = makeEnv({});
    const res = await worker.fetch(req("/api/admin/wills?status=ALL"), env);
    expect(res.status).toBe(200);
    expect(collectionsCalls).toHaveLength(1);
    const call = collectionsCalls[0];
    const assertion = call.headers.get("x-essex-admin-assertion") ?? "";
    expect(assertion.split(".")).toHaveLength(3);
    const payload = JSON.parse(atob(assertion.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    expect(payload.aud).toBe("collections-admin-v1");
    expect(payload.grant).toBe("ADMIN");
    expect(payload.action).toBe("CATALOGUE_READ");
    expect(payload.exp - payload.iat).toBeLessThanOrEqual(60);
    expect(call.headers.get("cookie")).toBeNull();
    expect(call.headers.get("x-internal-secret")).toBeNull();
  });

  it("answers truthful 503 for collections paths when assertion config is absent", async () => {
    const { env, collectionsCalls } = makeEnv({ assertionSecret: false });
    const res = await worker.fetch(req("/api/admin/maps"), env);
    expect(res.status).toBe(503);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe("dependency_unavailable");
    expect(collectionsCalls).toHaveLength(0);
  });
});

describe("admin path canonicalization (internal-only stays unreachable)", () => {
  const internalVariants = [
    "/api/admin/authorize/",
    "/api/admin/stats/",
    "/api/admin/operations",
    "/api/admin/operations/op-123/",
    "/api/admin/%61uthorize",
    "/api/admin//authorize",
    "/api/admin/wills/w-1/eligibility/",
    "/api/admin/wills/../authorize",
    "/api/admin/./authorize",
    // aggressive-normalization suffix variants (denial-only check): ;params,
    // trailing dots, encoded parent segments and double-encoded dots
    "/api/admin/stats;foo",
    "/api/admin/stats.",
    "/api/admin/foo/..;/stats",
    "/api/admin/foo/%252e%252e/stats",
    "/api/admin/authorize;x",
    "/api/admin/operations;recent",
    "/api/admin/operations.",
    "/api/admin/wills/w-1/eligibility;probe",
    "/api/admin/wills/w-1/eligibility.",
    "/api/admin/maps/m-1/eligibility.",
    // backslash / NUL separator variants (upstream-dependent normalization)
    "/api/admin/stats%5C",
    "/api/admin/foo%5C..%5Cstats",
    "/api/admin/stats%00foo",
    "/api/admin/authorize%00",
  ];
  for (const path of internalVariants) {
    it(`404s ${path} with zero upstream calls`, async () => {
      const { env, studioCalls, collectionsCalls } = makeEnv({});
      const res = await worker.fetch(
        req(path, {
          method: "POST",
          headers: { origin: ORIGIN, "content-type": "application/json" },
          body: "{}",
        }),
        env,
      );
      expect(res.status).toBe(404);
      expect(studioCalls).toHaveLength(0);
      expect(collectionsCalls).toHaveLength(0);
    });
  }

  it("404s a malformed-percent-encoded admin path without forwarding anywhere", async () => {
    const { env, studioCalls, collectionsCalls } = makeEnv({});
    const res = await worker.fetch(
      req("/api/admin/authorize%ZZ", {
        method: "POST",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        body: "{}",
      }),
      env,
    );
    expect(res.status).toBe(404);
    expect(studioCalls).toHaveLength(0);
    expect(collectionsCalls).toHaveLength(0);
  });

  it("routes the trailing-slash exports variant to collections as CATALOGUE_EXPORT (no studio admin call, no secret)", async () => {
    const { env, studioCalls, collectionsCalls } = makeEnv({});
    const res = await worker.fetch(req("/api/admin/exports/wills/"), env);
    expect(res.status).toBe(200);
    expect(collectionsCalls).toHaveLength(1);
    const call = collectionsCalls[0];
    expect(new URL(call.url).pathname).toBe("/api/admin/exports/wills");
    const payload = assertionPayload(call);
    expect(payload.action).toBe("CATALOGUE_EXPORT");
    expect(call.headers.get("x-internal-secret")).toBeNull();
    expect(call.headers.get("cookie")).toBeNull();
    // No studio call ever touches an admin path (the session probe is the
    // single /api/wall/session resolution the design requires).
    expect(studioCalls.filter((c) => c.url.includes("/api/admin/"))).toHaveLength(0);
  });

  it("classifies the trailing-slash publish variant as CATALOGUE_PUBLISH on the canonical path", async () => {
    const { env, collectionsCalls } = makeEnv({});
    const res = await worker.fetch(
      req("/api/admin/wills/w-1/publish/", {
        method: "POST",
        headers: { origin: ORIGIN, "content-type": "application/json", "if-match": '"v4"' },
        body: JSON.stringify({ reason: "ready" }),
      }),
      env,
    );
    expect(res.status).toBe(200);
    expect(collectionsCalls).toHaveLength(1);
    const call = collectionsCalls[0];
    expect(new URL(call.url).pathname).toBe("/api/admin/wills/w-1/publish");
    expect(assertionPayload(call).action).toBe("CATALOGUE_PUBLISH");
  });

  it("keeps exports of articles/review on the studio path", async () => {
    const { env, studioCalls, collectionsCalls } = makeEnv({});
    const res = await worker.fetch(req("/api/admin/exports/articles?format=csv"), env);
    expect(res.status).toBe(200);
    expect(collectionsCalls).toHaveLength(0);
    const call = studioCalls.find((c) => c.url.includes("/api/admin/exports/articles"));
    expect(call).toBeDefined();
    expect(call?.headers.get("x-internal-secret")).toBe(SECRET);
  });

  it("does not classify unrelated paths containing /publish or /uploads as those actions", async () => {
    const { env, collectionsCalls } = makeEnv({});
    await worker.fetch(
      req("/api/admin/wills/w-1/notes/uploads-backup", {
        method: "POST",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        body: "{}",
      }),
      env,
    );
    await worker.fetch(
      req("/api/admin/wills/w-1/not/publish", {
        method: "POST",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        body: "{}",
      }),
      env,
    );
    expect(collectionsCalls).toHaveLength(2);
    for (const call of collectionsCalls) {
      expect(assertionPayload(call).action).toBe("CATALOGUE_WRITE");
    }
  });
});

describe("assertion claims (contract v1)", () => {
  const session = (extra: Record<string, unknown>) => ({
    role: "MEMBER",
    displayName: "Granted Member",
    authorId: "33333333-3333-4333-8333-333333333333",
    username: "granted",
    hasAvatar: false,
    avatarTheme: "wine",
    grant: "ADMIN",
    ...extra,
  });

  it("includes grantVersion when the session DTO conveys a positive integer", async () => {
    const { env, collectionsCalls } = makeEnv({ session: session({ grantVersion: 7 }) });
    await worker.fetch(req("/api/admin/wills"), env);
    expect(collectionsCalls).toHaveLength(1);
    expect(assertionPayload(collectionsCalls[0]).grantVersion).toBe(7);
  });

  it("falls back to adminGrantVersion and rejects implausible values", async () => {
    const alias = makeEnv({ session: session({ adminGrantVersion: 3 }) });
    await worker.fetch(req("/api/admin/wills"), alias.env);
    expect(assertionPayload(alias.collectionsCalls[0]).grantVersion).toBe(3);

    for (const bad of [
      { grantVersion: 0 },
      { grantVersion: -2 },
      { grantVersion: "seven" },
      // sane bound: positive integer <= 2147483647 (Postgres INT4 max)
      { grantVersion: 2147483648 },
      { grantVersion: 9007199254740991 },
      {},
    ]) {
      const env2 = makeEnv({ session: session(bad) });
      await worker.fetch(req("/api/admin/wills"), env2.env);
      expect(assertionPayload(env2.collectionsCalls[0]), JSON.stringify(bad)).not.toHaveProperty(
        "grantVersion",
      );
    }
  });

  it("never mints an assertion with an empty sub: 503 and no collections call", async () => {
    const { env, collectionsCalls } = makeEnv({
      session: {
        role: "MEMBER",
        grant: "ADMIN",
        displayName: "No Identifier",
        username: "noid",
        hasAvatar: false,
        avatarTheme: "wine",
        // authorId deliberately absent
      },
    });
    const res = await worker.fetch(req("/api/admin/wills"), env);
    expect(res.status).toBe(503);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe("dependency_unavailable");
    expect(collectionsCalls).toHaveLength(0);
  });
});

describe("CSRF header allowlist (browser → studio)", () => {
  it("forwards x-csrf-token when the browser sent one", async () => {
    const { env, studioCalls } = makeEnv({});
    await worker.fetch(req("/api/admin/articles", { headers: { "x-csrf-token": "tok-1" } }), env);
    const call = studioCalls.find((c) => c.url.includes("/api/admin/articles"));
    expect(call).toBeDefined();
    expect(call?.headers.get("x-csrf-token")).toBe("tok-1");
  });

  it("never invents a CSRF header when none was sent", async () => {
    const { env, studioCalls } = makeEnv({});
    await worker.fetch(req("/api/admin/articles"), env);
    const call = studioCalls.find((c) => c.url.includes("/api/admin/articles"));
    expect(call).toBeDefined();
    for (const name of ["x-csrf-token", "x-xsrf-token", "csrf-token"]) {
      expect(call?.headers.get(name)).toBeNull();
    }
  });

  it("does not forward CSRF headers to collections", async () => {
    const { env, collectionsCalls } = makeEnv({});
    await worker.fetch(req("/api/admin/wills", { headers: { "x-csrf-token": "tok-2" } }), env);
    expect(collectionsCalls).toHaveLength(1);
    expect(collectionsCalls[0].headers.get("x-csrf-token")).toBeNull();
  });
});

describe("chunked / streaming bodies", () => {
  it("aborts an oversized chunked stream at the cap (413) with no upstream call", async () => {
    const { env, studioCalls, collectionsCalls } = makeEnv({});
    const chunk = new Uint8Array(64 * 1024); // 12 × 64 KiB = 768 KiB > 512 KiB JSON cap
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < 12; i++) controller.enqueue(chunk);
        controller.close();
      },
    });
    const request = new Request(`${ORIGIN}/api/admin/articles/a1`, {
      method: "PATCH",
      headers: {
        cookie: "session=abc",
        origin: ORIGIN,
        "content-type": "application/json",
        "if-match": '"v1"',
      },
      body: stream,
      duplex: "half",
    } as RequestInit & { duplex: "half" });
    const res = await worker.fetch(request, env);
    expect(res.status).toBe(413);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe("payload_too_large");
    expect(studioCalls).toHaveLength(0);
    expect(collectionsCalls).toHaveLength(0);
  });

  it("still forwards a chunked JSON body that fits the cap", async () => {
    const { env, studioCalls } = makeEnv({});
    const payload = new TextEncoder().encode(JSON.stringify({ title: "Chunked" }));
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(payload);
        controller.close();
      },
    });
    const request = new Request(`${ORIGIN}/api/admin/articles/a1`, {
      method: "PATCH",
      headers: {
        cookie: "session=abc",
        origin: ORIGIN,
        "content-type": "application/json",
        "if-match": '"v2"',
      },
      body: stream,
      duplex: "half",
    } as RequestInit & { duplex: "half" });
    const res = await worker.fetch(request, env);
    expect(res.status).toBe(200);
    const call = studioCalls.find((c) => c.url.includes("/api/admin/articles/a1"));
    expect(call).toBeDefined();
    expect(call?.text).toBe(JSON.stringify({ title: "Chunked" }));
    expect(call?.headers.get("x-internal-secret")).toBe(SECRET);
  });
});

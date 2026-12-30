// Admin v26 integration (6.2): /admin page gate + /api/admin/* proxy routing,
// header allowlist, internal-only denial, truthful 503s, assertion minting.
import { describe, expect, it } from "vitest";
import worker from "./index";
import type { Env } from "./env";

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

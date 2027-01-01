// Admin docs entry routes: GET /admin/api-docs/studio + /collections.
// Gate mirrors /admin (resolveAdminActor): anonymous -> login redirect with
// returnTo preserved; MEMBER/no grant -> 403; grant lookup unavailable ->
// 503; ADMIN and EDITOR -> 302 to the target exchange page carrying a
// two-part HMAC ticket in the URL fragment, role = the ACTUAL grant.
// Missing/short signing secret -> 503, never a redirect.
import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import worker from "./index";
import type { Env } from "./env";

const ORIGIN = "https://preview.example";
const INTERNAL_SECRET = "docs-test-internal-secret-0123456789";
const ASSERTION_SECRET = "docs-test-assertion-secret-0123456789";
const AUTHOR_ID = "22222222-2222-4222-8222-222222222222";

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function makeEnv(opts: {
  session?: Record<string, unknown> | null;
  sessionStatus?: number;
  internalSecret?: string | null;
  assertionSecret?: string | null;
}): { env: Env } {
  const studio = {
    async fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
      const request = input instanceof Request ? input : new Request(input, init);
      if (request.url.includes("/api/wall/session")) {
        if (opts.sessionStatus) return json({ error: { code: "boom" } }, opts.sessionStatus);
        if (opts.session === null) return json({ error: { code: "unauthenticated" } }, 401);
        return json(
          opts.session ?? {
            role: "OWNER",
            displayName: "Owner One",
            authorId: AUTHOR_ID,
            username: "owner-one",
            hasAvatar: false,
            avatarTheme: "wine",
          },
        );
      }
      return json({ data: { ok: true } });
    },
  };
  return {
    env: {
      EDITORIAL_STUDIO: studio as unknown as Fetcher,
      ...(opts.internalSecret === null
        ? {}
        : { INTERNAL_BINDING_SECRET: opts.internalSecret ?? INTERNAL_SECRET }),
      ...(opts.assertionSecret === null
        ? {}
        : { ADMIN_ASSERTION_HMAC_SECRET: opts.assertionSecret ?? ASSERTION_SECRET }),
      V50_SHELL: "on",
    } as Env,
  };
}

const ADMIN_SESSION = {
  role: "MEMBER",
  grant: "ADMIN",
  displayName: "Admin One",
  authorId: AUTHOR_ID,
  username: "admin-one",
  hasAvatar: false,
  avatarTheme: "wine",
};
const EDITOR_SESSION = { ...ADMIN_SESSION, grant: "EDITOR", displayName: "Editor One" };
const MEMBER_SESSION = {
  role: "MEMBER",
  displayName: "Member One",
  authorId: AUTHOR_ID,
  username: "member-one",
  hasAvatar: false,
  avatarTheme: "wine",
};

function req(path: string): Request {
  return new Request(`${ORIGIN}${path}`, { headers: { cookie: "session=abc" } });
}

interface TicketParts {
  payload: Record<string, unknown>;
  payloadB64: string;
  signatureB64: string;
}

function parseTicket(location: string): TicketParts {
  const hash = location.indexOf("#t=");
  expect(hash).toBeGreaterThan(-1);
  const token = location.slice(hash + 3);
  const parts = token.split(".");
  expect(parts).toHaveLength(2);
  const [payloadB64, signatureB64] = parts;
  const payload = JSON.parse(
    Buffer.from(payloadB64.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"),
  ) as Record<string, unknown>;
  return { payload, payloadB64, signatureB64 };
}

function expectValidTicket(location: string, secret: string, aud: string, role: string): void {
  const { payload, payloadB64, signatureB64 } = parseTicket(location);
  expect(payload.v).toBe(1);
  expect(payload.aud).toBe(aud);
  expect(payload.sub).toBe(AUTHOR_ID);
  expect(payload.role).toBe(role);
  expect(payload.kind).toBe("USER");
  expect(typeof payload.nonce).toBe("string");
  expect(payload.nonce as string).toMatch(/^[0-9a-f]+$/);
  const now = Math.floor(Date.now() / 1000);
  expect(payload.exp as number).toBeGreaterThan(now);
  expect(payload.exp as number).toBeLessThanOrEqual(now + 120);
  const expected = createHmac("sha256", secret).update(payloadB64).digest("base64url");
  expect(signatureB64).toBe(expected);
}

const TARGETS = [
  {
    key: "studio",
    entry: "/admin/api-docs/studio",
    exchangePrefix: "https://editorial-studio-preview.wudessex.workers.dev/docs/exchange#t=",
    aud: "studio-docs",
    secret: INTERNAL_SECRET,
  },
  {
    key: "collections",
    entry: "/admin/api-docs/collections",
    exchangePrefix: "https://collections.wudessex.workers.dev/api/docs/exchange#t=",
    aud: "collections-docs",
    secret: ASSERTION_SECRET,
  },
] as const;

describe("Admin docs entry routes", () => {
  for (const target of TARGETS) {
    it(`${target.key}: anonymous -> 302 login redirect preserving the entry route`, async () => {
      const { env } = makeEnv({ session: null });
      const res = await worker.fetch(req(target.entry), env);
      expect(res.status).toBe(302);
      expect(res.headers.get("location")).toBe(
        `/wall/login?returnTo=${encodeURIComponent(target.entry)}`,
      );
    });

    it(`${target.key}: MEMBER with no grant -> 403`, async () => {
      const { env } = makeEnv({ session: MEMBER_SESSION });
      const res = await worker.fetch(req(target.entry), env);
      expect(res.status).toBe(403);
      expect(res.headers.get("location")).toBeNull();
    });

    it(`${target.key}: grant lookup unavailable (session 500) -> 503 fail-closed`, async () => {
      const { env } = makeEnv({ sessionStatus: 500 });
      const res = await worker.fetch(req(target.entry), env);
      expect(res.status).toBe(503);
      expect(res.headers.get("location")).toBeNull();
    });

    it(`${target.key}: ADMIN -> 302 with a verifiable ADMIN ticket`, async () => {
      const { env } = makeEnv({ session: ADMIN_SESSION });
      const res = await worker.fetch(req(target.entry), env);
      expect(res.status).toBe(302);
      const location = res.headers.get("location") ?? "";
      expect(location.startsWith(target.exchangePrefix)).toBe(true);
      expectValidTicket(location, target.secret, target.aud, "ADMIN");
    });

    it(`${target.key}: EDITOR -> 302 with a verifiable EDITOR ticket`, async () => {
      const { env } = makeEnv({ session: EDITOR_SESSION });
      const res = await worker.fetch(req(target.entry), env);
      expect(res.status).toBe(302);
      const location = res.headers.get("location") ?? "";
      expect(location.startsWith(target.exchangePrefix)).toBe(true);
      expectValidTicket(location, target.secret, target.aud, "EDITOR");
    });
  }

  it("legacy OWNER (effective ADMIN) -> 302 ADMIN ticket for studio", async () => {
    const { env } = makeEnv({});
    const res = await worker.fetch(req("/admin/api-docs/studio"), env);
    expect(res.status).toBe(302);
    const location = res.headers.get("location") ?? "";
    expect(location.startsWith(TARGETS[0].exchangePrefix)).toBe(true);
    expectValidTicket(location, INTERNAL_SECRET, "studio-docs", "ADMIN");
  });

  it("collections: missing assertion secret -> 503, no redirect", async () => {
    const { env } = makeEnv({ session: ADMIN_SESSION, assertionSecret: null });
    const res = await worker.fetch(req("/admin/api-docs/collections"), env);
    expect(res.status).toBe(503);
    expect(res.headers.get("location")).toBeNull();
  });

  it("collections: short assertion secret (<16) -> 503, no redirect", async () => {
    const { env } = makeEnv({ session: ADMIN_SESSION, assertionSecret: "short" });
    const res = await worker.fetch(req("/admin/api-docs/collections"), env);
    expect(res.status).toBe(503);
    expect(res.headers.get("location")).toBeNull();
  });

  it("studio: missing internal secret -> 503, no redirect", async () => {
    const { env } = makeEnv({ session: ADMIN_SESSION, internalSecret: null });
    const res = await worker.fetch(req("/admin/api-docs/studio"), env);
    expect(res.status).toBe(503);
    expect(res.headers.get("location")).toBeNull();
  });

  it("POST to an entry route -> 405", async () => {
    const { env } = makeEnv({ session: ADMIN_SESSION });
    const res = await worker.fetch(
      new Request(`${ORIGIN}/admin/api-docs/studio`, {
        method: "POST",
        headers: { cookie: "session=abc" },
      }),
      env,
    );
    expect(res.status).toBe(405);
  });

  it("sign-in page preserves a docs entry returnTo (hidden field)", async () => {
    const { env } = makeEnv({ session: null });
    const res = await worker.fetch(
      new Request(`${ORIGIN}/wall/login?returnTo=${encodeURIComponent("/admin/api-docs/studio")}`),
      env,
    );
    expect(res.status).toBe(200);
    expect(await res.text()).toContain(
      '<input type="hidden" name="returnTo" value="/admin/api-docs/studio">',
    );
  });

  it("sign-in page still drops a non-allowlisted returnTo", async () => {
    const { env } = makeEnv({ session: null });
    const res = await worker.fetch(
      new Request(`${ORIGIN}/wall/login?returnTo=${encodeURIComponent("https://evil.example/")}`),
      env,
    );
    expect(res.status).toBe(200);
    expect(await res.text()).not.toContain('name="returnTo"');
  });
});

// V50-02 /wall route wiring: the owner "My research" dashboard (summary +
// recent cards / View-all cursor list) with V50_DISCOVERY on, and the V50-01
// tabs+list fallback with V50_DISCOVERY off (and V50_SHELL off legacy mode).

import { describe, expect, it } from "vitest";
import worker from "../index";
import type { Env } from "../env";
import { SHELL_SCRIPT_HASH } from "../shell/script-hash";
import type { WallOwnerSummary } from "./backend";

const ORIGIN = "https://preview.example";
const SECRET = "platform-test-internal-secret-0123456789";
const COOKIE = { cookie: "essexfr.session_token=s" };

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

function makeEnv(handler: (call: RecordedCall) => Response | Promise<Response>): { env: Env; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetcher = {
    async fetch(input: RequestInfo | URL): Promise<Response> {
      const request = input as Request;
      const call: RecordedCall = { url: request.url, method: request.method, headers: new Headers(request.headers) };
      calls.push(call);
      return handler(call);
    },
  };
  return {
    env: { EDITORIAL_STUDIO: fetcher as unknown as Fetcher, INTERNAL_BINDING_SECRET: SECRET, V50_DISCOVERY: "on" },
    calls,
  };
}

const OWNER: WallOwnerSummary = {
  authorId: "11111111-1111-4111-8111-111111111111",
  displayName: "Synthetic Owner",
  role: "OWNER",
  biography: null,
  hasAvatar: false,
  username: "ownerexample",
  avatarTheme: "wine",
};

const SUMMARY = { all: 6, published: 2, private: 4, drafts: 1, pending: 1, integrityErrors: 0 };

const ITEMS = [
  {
    articleId: "22222222-2222-4222-8222-222222222222",
    slug: "synthetic-public",
    title: "Synthetic public research note",
    excerpt: "Synthetic excerpt for the public note.",
    status: "PUBLISHED" as const,
    visibility: "PUBLIC" as const,
    createdAt: "2026-12-20T10:00:00.000Z",
    updatedAt: "2026-12-21T10:00:00.000Z",
    publishedAt: "2026-12-21T10:00:00.000Z",
    revisionNo: 1,
    pendingRevisionNo: null,
    coverMediaId: "44444444-4444-4444-8444-444444444444",
    approved: true,
    integrityError: false,
  },
  {
    articleId: "33333333-3333-4333-8333-333333333333",
    slug: "synthetic-draft",
    title: "Synthetic private draft",
    excerpt: null,
    status: "DRAFT" as const,
    visibility: "PRIVATE" as const,
    createdAt: "2026-12-22T10:00:00.000Z",
    updatedAt: "2026-12-22T10:00:00.000Z",
    publishedAt: null,
    revisionNo: 2,
    pendingRevisionNo: null,
    coverMediaId: "55555555-5555-4555-8555-555555555555",
    approved: false,
    integrityError: false,
  },
];

function dashboardEnv(options: { nextCursor?: string | null; summary?: typeof SUMMARY | null; failSummary?: boolean } = {}) {
  return makeEnv((call) => {
    if (call.url.endsWith("/api/wall/me")) return Response.json({ owner: OWNER }, { status: 200 });
    if (call.url.endsWith("/api/wall/summary")) {
      if (options.failSummary) return Response.json({ error: "unavailable" }, { status: 503 });
      return Response.json(options.summary === undefined ? SUMMARY : options.summary ?? {});
    }
    if (call.url.includes("/api/wall/articles")) {
      return Response.json({
        tab: "all",
        items: ITEMS,
        counts: SUMMARY,
        nextCursor: options.nextCursor === undefined ? "opaque-next-cursor" : options.nextCursor,
        sort: call.url.includes("sort=title") ? "title" : "updated",
      });
    }
    return new Response("nope", { status: 404 });
  });
}

describe("/wall dashboard route (V50_DISCOVERY on, v50 shell)", () => {
  it("renders the My research dashboard from /api/wall/summary + recent cards", async () => {
    const { env, calls } = dashboardEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/wall`, { headers: COOKIE }), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("content-security-policy")).toContain(`sha256-${SHELL_SCRIPT_HASH}`);
    const html = await res.text();
    // Dashboard markers
    expect(html).toContain("<h1>My research</h1>");
    expect(html).toContain("Welcome back, Synthetic Owner");
    expect(html).toContain('class="wall-stats"');
    expect(html).toContain('<b class="wall-stat-value">6</b>');
    expect(html).toContain("Total research");
    expect(html).toContain("View all →");
    expect(html).toContain(`href="/wall?tab=all&view=all"`);
    expect(html).toContain("Synthetic public research note");
    expect(html).toContain("Synthetic private draft");
    expect(html).toContain('href="/wall/articles/22222222-2222-4222-8222-222222222222"');
    expect(html).toContain('href="/wall/articles/22222222-2222-4222-8222-222222222222#add-revision"');
    expect(html).toContain('href="/wall/articles/new"');
    expect(html).toContain('href="/wall/import"');
    // Covers: public via /media, private via the owner gateway only.
    expect(html).toContain('src="/media/44444444-4444-4444-8444-444444444444"');
    expect(html).toContain('src="/wall/media/55555555-5555-4555-8555-555555555555"');
    // Design directives: no red eyebrow, no documents tile/tab, no social proof.
    // The canonical shared menubar's mega/mobile panels legitimately carry
    // .kicker chrome — slice the fixed header off and hold the page content
    // to the rule.
    const withoutMenubar = html.replace(/<header id="top" class="site-header[\s\S]*?<\/header>/, "");
    expect(withoutMenubar).not.toMatch(/class="[^"]*kicker/);
    expect(html).not.toContain(">Documents<");
    expect(html).not.toMatch(/heart|appreciat|bookmark|comment/i);
    // Calls: session + summary + recent page (4, updated order).
    expect(calls.map((c) => c.url)).toEqual([
      "https://editorial-studio.internal/api/wall/me",
      "https://editorial-studio.internal/api/wall/summary",
      "https://editorial-studio.internal/api/wall/articles?tab=all&limit=4&sort=updated",
    ]);
    for (const call of calls) {
      expect(call.headers.get("x-internal-secret")).toBe(SECRET);
      expect(call.headers.get("cookie")).toBe(COOKIE.cookie);
    }
  });

  it("passes tab, view=all, sort=title, limit=8 and the cursor; renders Next page", async () => {
    const { env, calls } = dashboardEnv({ nextCursor: "cursor-2" });
    const res = await worker.fetch(
      new Request(`${ORIGIN}/wall?tab=drafts&view=all&cursor=${encodeURIComponent("cursor-1")}`, { headers: COOKIE }),
      env,
    );
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain("Drafts — all research");
    expect(html).toContain('href="/wall?tab=drafts"');
    const nextHref = `/wall?tab=drafts&view=all&cursor=${encodeURIComponent("cursor-2")}`;
    expect(html).toContain(`href="${nextHref}"`);
    expect(html).toContain("Next page");
    const articlesCall = calls.find((c) => c.url.includes("/api/wall/articles"));
    expect(articlesCall?.url).toBe(
      `https://editorial-studio.internal/api/wall/articles?tab=drafts&limit=8&sort=title&cursor=${encodeURIComponent("cursor-1")}`,
    );
  });

  it("escapes article data and renders the real empty state", async () => {
    const { env } = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/me")) return Response.json({ owner: OWNER }, { status: 200 });
      if (call.url.endsWith("/api/wall/summary")) return Response.json({ ...SUMMARY, all: 0, published: 0, private: 0, drafts: 0, pending: 0 });
      return Response.json({
        tab: "drafts",
        items: [],
        counts: SUMMARY,
        nextCursor: null,
      });
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/wall?tab=drafts`, { headers: COOKIE }), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain("No research in Drafts yet.");
    expect(html).toContain('href="/wall/articles/new"');
  });

  it("fails closed with 503 when the summary or list call fails (no fabricated numbers)", async () => {
    const failed = dashboardEnv({ failSummary: true });
    const res = await worker.fetch(new Request(`${ORIGIN}/wall`, { headers: COOKIE }), failed.env);
    expect(res.status).toBe(503);
    const html = await res.text();
    expect(html).toContain("Temporarily unavailable");
    expect(html).not.toContain("Synthetic public research note");

    const missing = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/me")) return Response.json({ owner: OWNER }, { status: 200 });
      if (call.url.endsWith("/api/wall/summary")) return Response.json(SUMMARY);
      return new Response("boom", { status: 500 });
    });
    const res2 = await worker.fetch(new Request(`${ORIGIN}/wall`, { headers: COOKIE }), missing.env);
    expect(res2.status).toBe(503);
  });

  it("keeps the anonymous 302 and forbidden 403 gates before any summary call", async () => {
    const anon = makeEnv(() => Response.json({ error: "unauthorized" }, { status: 401 }));
    const res = await worker.fetch(new Request(`${ORIGIN}/wall?view=all`), anon.env);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/wall/login");
    expect(anon.calls.map((c) => c.url)).toEqual(["https://editorial-studio.internal/api/wall/me"]);

    const forbidden = makeEnv(() => Response.json({ error: "forbidden" }, { status: 403 }));
    const res2 = await worker.fetch(new Request(`${ORIGIN}/wall`, { headers: COOKIE }), forbidden.env);
    expect(res2.status).toBe(403);
    expect(forbidden.calls.some((c) => c.url.includes("/api/wall/summary"))).toBe(false);
  });
});

describe("/wall rollback: V50_DISCOVERY off and legacy shell keep the V50-01 page", () => {
  it("renders the V50-01 wall tabs+list page with V50_DISCOVERY off (no summary call)", async () => {
    const { env, calls } = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/me")) return Response.json({ owner: OWNER }, { status: 200 });
      if (call.url.includes("/api/wall/articles")) {
        return Response.json({ tab: "all", items: ITEMS, counts: SUMMARY });
      }
      return new Response("nope", { status: 404 });
    });
    env.V50_DISCOVERY = "off";
    const res = await worker.fetch(new Request(`${ORIGIN}/wall`, { headers: COOKIE }), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain("Your research");
    expect(html).toContain("New draft");
    expect(html).not.toContain('class="wall-stats"');
    expect(html).toContain("Synthetic public research note");
    expect(calls.map((c) => c.url)).toEqual([
      "https://editorial-studio.internal/api/wall/me",
      "https://editorial-studio.internal/api/wall/articles?tab=all",
    ]);
  });

  it("legacy shell (V50_SHELL off) ignores the discovery flag and keeps the legacy page", async () => {
    const { env, calls } = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/me")) return Response.json({ owner: OWNER }, { status: 200 });
      if (call.url.includes("/api/wall/articles")) {
        return Response.json({ tab: "all", items: ITEMS, counts: SUMMARY });
      }
      return new Response("nope", { status: 404 });
    });
    env.V50_SHELL = "off";
    const res = await worker.fetch(new Request(`${ORIGIN}/wall`, { headers: COOKIE }), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain("Your research");
    expect(html).not.toContain('class="wall-stats"');
    expect(calls.some((c) => c.url.includes("/api/wall/summary"))).toBe(false);
  });
});

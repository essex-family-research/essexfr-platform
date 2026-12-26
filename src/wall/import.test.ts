import { describe, expect, it } from "vitest";
import worker from "../index";
import type { Env } from "../env";

const ORIGIN = "https://preview.example";
const SECRET = "platform-test-internal-secret-0123456789";
const ARTICLE_ID = "88888888-8888-4888-8888-888888888888";
const OWNER = { authorId: "11111111-1111-4111-8111-111111111111", displayName: "Michael Sample", role: "OWNER", biography: null, hasAvatar: false };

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
      const call: RecordedCall = { url: request.url, method: request.method, headers: new Headers(request.headers), body };
      calls.push(call);
      return handler(call);
    },
  };
  return { env: { EDITORIAL_STUDIO: fetcher as unknown as Fetcher, INTERNAL_BINDING_SECRET: SECRET }, calls };
}

const sessionOk = (call: RecordedCall) =>
  call.url.endsWith("/api/wall/me") ? Response.json({ owner: OWNER }, { status: 200 }) : null;

function postImport(body: string, extra: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}/wall/import`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      origin: ORIGIN,
      cookie: "essexfr.session_token=synthetic",
      ...extra,
    },
    body,
  });
}

describe("owner manual import UI (/wall/import)", () => {
  it("links from the Wall and gates the page behind the owner session", async () => {
    const { env } = makeEnv((call) => {
      if (call.url.endsWith("/api/wall/me")) return Response.json({ owner: OWNER }, { status: 200 });
      if (call.url.endsWith("/api/wall/summary")) {
        return Response.json({ all: 0, published: 0, private: 0, drafts: 0, pending: 0, integrityErrors: 0 });
      }
      if (call.url.includes("/api/wall/articles")) {
        return Response.json({
          tab: "all",
          nextCursor: null,
          items: [],
          counts: { all: 0, published: 0, private: 0, drafts: 0, pending: 0, integrityErrors: 0 },
        });
      }
      return new Response("no", { status: 404 });
    });
    const wall = await worker.fetch(
      new Request(`${ORIGIN}/wall`, { headers: { cookie: "essexfr.session_token=s" } }),
      env,
    );
    expect(await wall.text()).toContain('href="/wall/import"');

    const anon = makeEnv(() => Response.json({ error: "unauthorized" }, { status: 401 }));
    for (const method of ["GET", "POST"]) {
      const res = await worker.fetch(
        new Request(`${ORIGIN}/wall/import`, {
          method,
          headers: method === "POST" ? { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN } : {},
          body: method === "POST" ? "payload=%7B%7D" : undefined,
        }),
        anon.env,
      );
      expect(res.status).toBe(303);
      expect(res.headers.get("location")).toBe("/wall/login");
    }

    const page = await worker.fetch(
      new Request(`${ORIGIN}/wall/import`, { headers: { cookie: "essexfr.session_token=s" } }),
      env,
    );
    expect(page.status).toBe(200);
    expect(page.headers.get("cache-control")).toBe("private, no-store");
    expect(page.headers.get("content-security-policy")).toContain("script-src 'sha256-");
    const html = await page.text();
    expect(html).toContain('action="/wall/import"');
    expect(html).toContain("Import research from Muse");
    expect(html).toContain("nothing is published until you approve a revision");
  });

  it("rejects cross-origin posts before calling the backend", async () => {
    const { env, calls } = makeEnv((call) => sessionOk(call) ?? new Response("unexpected", { status: 500 }));
    const res = await worker.fetch(postImport("payload=%7B%7D", { origin: "https://evil.example" }), env);
    expect(res.status).toBe(403);
    expect(calls.filter((c) => c.url.includes("/api/research/import"))).toHaveLength(0);
  });

  it("imports pasted Muse JSON as a private draft and redirects to the article", async () => {
    let received: unknown = null;
    const { env, calls } = makeEnv((call) => {
      const s = sessionOk(call);
      if (s) return s;
      received = JSON.parse(call.body ?? "null");
      return Response.json(
        { data: { articleId: ARTICLE_ID, status: "DRAFT", effectiveVisibility: "PRIVATE", deduplicated: false } },
        { status: 201 },
      );
    });
    const payload = {
      externalSubmissionId: "muse-export-0001",
      idempotencyKey: "muse-export-0001",
      title: "Synthetic import title",
      body: "# Synthetic\n\nBody text.",
      format: "markdown",
      requestedVisibility: "PUBLIC",
    };
    const res = await worker.fetch(postImport(new URLSearchParams({ payload: JSON.stringify(payload) }).toString()), env);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`/wall/articles/${ARTICLE_ID}?notice=imported`);
    expect(received).toEqual(payload);
    const importCall = calls.find((c) => c.url.endsWith("/api/research/import"));
    expect(importCall?.headers.get("x-internal-secret")).toBe(SECRET);
    expect(importCall?.headers.get("origin")).toBe(ORIGIN);
    expect(importCall?.headers.get("cookie")).toContain("session_token=");
  });

  it("builds a payload from the minimal fields when no JSON is pasted", async () => {
    let received: any = null;
    const { env } = makeEnv((call) => {
      const s = sessionOk(call);
      if (s) return s;
      received = JSON.parse(call.body ?? "null");
      return Response.json({ data: { articleId: ARTICLE_ID } }, { status: 201 });
    });
    const body = new URLSearchParams({
      payload: "",
      externalSubmissionId: "muse-export-0002",
      title: "Minimal import title",
      summary: "Minimal summary",
      body: "Minimal markdown body.",
    }).toString();
    const res = await worker.fetch(postImport(body), env);
    expect(res.status).toBe(303);
    expect(received).toMatchObject({
      externalSubmissionId: "muse-export-0002",
      idempotencyKey: "muse-export-0002",
      title: "Minimal import title",
      summary: "Minimal summary",
      body: "Minimal markdown body.",
      format: "markdown",
    });
  });

  it("re-renders validation errors safely and maps backend conflicts", async () => {
    const { env, calls } = makeEnv((call) => sessionOk(call) ?? new Response("unexpected", { status: 500 }));
    const bad = await worker.fetch(
      postImport(new URLSearchParams({ payload: '{"externalSubmissionId":"x","title":"<script>alert(1)</script>"' }).toString()),
      env,
    );
    expect(bad.status).toBe(400);
    const badHtml = await bad.text();
    expect(badHtml).toContain("The pasted JSON is not valid.");
    expect(badHtml).not.toContain("<script>alert(1)</script>");
    expect(badHtml).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(calls.filter((c) => c.url.includes("/api/research/import"))).toHaveLength(0);

    const missing = await worker.fetch(postImport(new URLSearchParams({ payload: "", externalSubmissionId: "", title: "", body: "" }).toString()), env);
    expect(missing.status).toBe(400);
    expect(calls.filter((c) => c.url.includes("/api/research/import"))).toHaveLength(0);

    const conflictEnv = makeEnv((call) =>
      sessionOk(call) ?? Response.json({ error: { code: "submission_conflict" } }, { status: 409 }),
    );
    const conflict = await worker.fetch(
      postImport(new URLSearchParams({ payload: JSON.stringify({ externalSubmissionId: "x", title: "T", body: "B", format: "markdown" }) }).toString()),
      conflictEnv.env,
    );
    expect(conflict.status).toBe(409);
    expect(await conflict.text()).toContain("already used with different content");

    const downEnv = makeEnv((call) => sessionOk(call) ?? new Response("err", { status: 500 }));
    const down = await worker.fetch(
      postImport(new URLSearchParams({ payload: JSON.stringify({ externalSubmissionId: "x", title: "T", body: "B", format: "markdown" }) }).toString()),
      downEnv.env,
    );
    expect(down.status).toBe(503);
    expect(await down.text()).toContain("Temporarily unavailable");
  });

  it("rejects oversized imports with a clear message", async () => {
    const { env, calls } = makeEnv((call) => sessionOk(call) ?? new Response("unexpected", { status: 500 }));
    const big = "x".repeat(262145);
    const res = await worker.fetch(postImport(`payload=${big}`), env);
    expect(res.status).toBe(413);
    expect(await res.text()).toContain("The text is too long to submit.");
    expect(calls.filter((c) => c.url.includes("/api/research/import"))).toHaveLength(0);
  });
});

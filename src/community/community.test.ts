// /community route tests (pages-contract § W4): routing foundation, mode-aware
// headers, anonymous vs signed-in rendering, backend failure behaviour, and
// the flag-off Phase 1 fallthrough — all through the real router.

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import worker from "../index";
import type { Env } from "../env";
import { SHELL_SCRIPT_HASH } from "../shell/script-hash";
import type { WallOwnerSummary } from "../wall/backend";

const ORIGIN = "https://preview.example";
const SECRET = "platform-test-internal-secret-0123456789";

/** Sidebar/mobile labels of slots that must emit nothing in V50-01. */
const HIDDEN_LABELS = [
  "Find partners",
  "Research rooms",
  "Bookmarks",
  "Notes",
  "Activity",
  "Settings",
];

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

type Handler = (call: RecordedCall) => Response | Promise<Response>;

/** Fake EDITORIAL_STUDIO binding, same shape as wall.test.ts. */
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

const OWNER: WallOwnerSummary = {
  authorId: "11111111-1111-4111-8111-111111111111",
  displayName: "Owner Example",
  role: "OWNER",
  biography: null,
  hasAvatar: false,
};

const SIGNED_IN_HEADERS = { cookie: "essexfr.session_token=s" };

function anonymousEnv(): { env: Env; calls: RecordedCall[] } {
  // Backend answers 500 for everything: /community must still render 200
  // anonymously (never 503, never a fake person).
  return makeEnv(() => new Response("boom", { status: 500 }));
}

describe("/community route (v50 default)", () => {
  it("serves the app-context Discover shell with the private no-store headers", async () => {
    const { env, calls } = anonymousEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/community`), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("vary")).toContain("Cookie");
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("sha256-");
    expect(csp).toContain(`sha256-${SHELL_SCRIPT_HASH}`);

    const html = await res.text();
    expect(html).toContain("<h1>Find research that helps yours.</h1>");
    expect(html).toContain('class="btn btn--primary" href="/blog"'); // DSC-01
    expect(html).toContain('href="/wall"'); // My research card
    expect(html).toContain('href="/wall/articles/new"'); // Write / Editor card
    expect(html).toContain("<aside"); // app context sidebar
    expect(html).toContain('class="sidebar-signin" href="/wall/login"');
    expect(html).toContain('<a href="/wall/login">Sign in</a>'); // Sign in card (anonymous)
    expect(html).not.toContain("Owner Example"); // never an invented person
    expect(html).not.toContain("<input");
    for (const label of HIDDEN_LABELS) expect(html).not.toContain(label);
    expect(calls).toHaveLength(0);
  });

  it("serves the same shell at /community/ and keeps the GET body for HEAD", async () => {
    const { env } = anonymousEnv();
    const trailing = await worker.fetch(new Request(`${ORIGIN}/community/`), env);
    expect(trailing.status).toBe(200);
    expect(await trailing.text()).toContain("<h1>Find research that helps yours.</h1>");

    const head = await worker.fetch(new Request(`${ORIGIN}/community`, { method: "HEAD" }), env);
    expect(head.status).toBe(200);
    expect(head.headers.get("content-type")).toContain("text/html");
    // Phase 1 HEAD semantics: HTML handlers keep returning the GET body.
    expect(await head.text()).toContain("<h1>Find research that helps yours.</h1>");
  });

  it("rejects non-GET/HEAD methods with 405 JSON", async () => {
    const { env } = anonymousEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/community`, { method: "POST" }), env);
    expect(res.status).toBe(405);
    expect(res.headers.get("content-type")).toContain("application/json");
    await expect(res.json()).resolves.toEqual({ error: "method_not_allowed" });
  });

  it("serves exactly one inline script whose hash matches the CSP", async () => {
    const { env } = anonymousEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/community`), env);
    const html = await res.text();
    const scripts = html.match(/<script>[\s\S]*?<\/script>/g) ?? [];
    expect(scripts).toHaveLength(1);
    const match = html.match(/<script>([\s\S]*?)<\/script>/);
    expect(match).not.toBeNull();
    const body = match === null ? "" : match[1];
    const digest = createHash("sha256").update(body, "utf8").digest("base64");
    expect(digest).toBe(SHELL_SCRIPT_HASH);
    expect(res.headers.get("content-security-policy")).toContain(`sha256-${SHELL_SCRIPT_HASH}`);
  });

  it("answers 404 shell pages for unavailable and unknown /community/* paths", async () => {
    const { env, calls } = anonymousEnv();
    const paths = [
      "/community/partners",
      "/community/rooms",
      "/community/bookmarks",
      "/community/notes",
      "/community/activity",
      "/community/settings",
      "/community/xyz",
      "/community/a/b",
    ];
    for (const path of paths) {
      const res = await worker.fetch(new Request(`${ORIGIN}${path}`), env);
      expect(res.status, path).toBe(404);
      expect(res.headers.get("content-type"), path).toContain("text/html");
      const csp = res.headers.get("content-security-policy") ?? "";
      expect(csp, path).toContain(`sha256-${SHELL_SCRIPT_HASH}`);
      const html = await res.text();
      expect(html, path).toContain("<h1>Page not found</h1>");
      expect(html, path).toContain('class="pill-nav"');
      // No link to the requested destination anywhere in the shell.
      expect(html, path).not.toContain(`href="${path}"`);
      for (const label of HIDDEN_LABELS) expect(html, path).not.toContain(label);
    }
    expect(calls).toHaveLength(0);
  });

  it("shows the real session owner in the profile chip and drops Sign in", async () => {
    const { env } = makeEnv((call) =>
      call.url.endsWith("/api/wall/me")
        ? Response.json({ owner: OWNER }, { status: 200 })
        : new Response("nope", { status: 404 }),
    );
    const res = await worker.fetch(new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<span class="profile-monogram" aria-hidden="true">OE</span>');
    expect(html).toContain('<span class="profile-name">Owner Example</span>');
    // No Sign in card, no sidebar Sign in link, no mobile Sign in link (the
    // inline stylesheet also mentions .sidebar-signin, so assert on hrefs).
    expect(html).not.toContain('href="/wall/login"');
    expect(html).not.toContain('class="sidebar-signin"');
  });

  it("renders anonymously when the backend fails for a signed-in request", async () => {
    const { env } = makeEnv(() => new Response("boom", { status: 500 }));
    const res = await worker.fetch(new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).not.toContain("Owner Example");
    expect(html).not.toContain("profile-monogram\" aria-hidden=\"true\">OE"); // no chip
    expect(html).toContain('class="sidebar-signin" href="/wall/login"');
    expect(html).toContain('<a href="/wall/login">Sign in</a>');
  });

  it("never calls the backend when the request has no cookie", async () => {
    const { env, calls } = makeEnv((call) =>
      call.url.endsWith("/api/wall/me")
        ? Response.json({ owner: OWNER }, { status: 200 })
        : new Response("nope", { status: 404 }),
    );
    const res = await worker.fetch(new Request(`${ORIGIN}/community`), env);
    expect(res.status).toBe(200);
    expect(calls).toHaveLength(0);
    expect(await res.text()).not.toContain("Owner Example");
  });

  it("falls through to the Phase 1 JSON 404 with V50_SHELL off", async () => {
    const res = await worker.fetch(new Request(`${ORIGIN}/community`), { V50_SHELL: "off" });
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("application/json");
    const body = await res.text();
    expect(body).not.toContain("<html");
    expect(JSON.parse(body)).toMatchObject({ error: "not_found" });
  });
});

// /community route tests (pages-contract § W4 + V50-02 design §4.2/§4.3):
// routing foundation, mode-aware headers, anonymous vs signed-in rendering,
// backend failure behaviour, and the flag-off fallthrough — all through the
// real router. Adapted from V50-01 to the V50-02 Discover feed contract:
// no-cookie requests hit only the public discover/facets calls (never
// /api/wall/me), backend failure renders the honest 503 error state, and the
// feed page ships three inline scripts under a three-hash CSP. The V50-01
// rollback view itself is covered by pages.test.ts (render) and
// discover.test.ts (V50_DISCOVERY=off route matrix). Menubar v11: the feed
// ships three inline scripts (dashboard + menubar + guest) under a three-hash
// CSP; shell pages (rollback/404) ship two (shell + menubar).

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import worker from "../index";
import type { Env } from "../env";
import { GUEST_SCRIPT_HASH } from "./guest-script";
import { DASHBOARD_SCRIPT_HASH } from "../dashboard/shell";
import { cspHeaderHashes, SHELL_SCRIPT_HASH } from "../shell/script-hash";
import { MENUBAR_SCRIPT_HASH } from "../shell/menubar-script";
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
  username: "ownerexample",
  avatarTheme: "wine",
};

const SIGNED_IN_HEADERS = { cookie: "essexfr.session_token=s" };

const DISCOVER_RESULT = {
  items: [
    {
      articleId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      slug: "synthetic-route-card",
      title: "Synthetic route card",
      excerpt: "Synthetic excerpt.",
      coverMediaId: null,
      author: { displayName: "Synthetic Owner", initials: "SO" },
      facets: [],
      publishedAt: "2026-12-26T00:00:00.000Z",
      updatedAt: "2026-12-26T00:00:00.000Z",
    },
  ],
  nextCursor: null,
};

/** The member feed adds a post shared with the session, labelled. */
const MEMBER_DISCOVER_RESULT = {
  items: [
    {
      articleId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      slug: "synthetic-shared-card",
      title: "Synthetic shared card",
      excerpt: "Shared excerpt.",
      coverMediaId: null,
      author: { displayName: "Synthetic Author", initials: "SA" },
      facets: [],
      publishedAt: null,
      updatedAt: "2026-12-27T00:00:00.000Z",
      sharedBy: { displayName: "Synthetic Sharer", initials: "SS" },
    },
    ...DISCOVER_RESULT.items,
  ],
  nextCursor: null,
};

const THEME_FACETS = {
  data: { facets: [{ kind: "THEME", slug: "synthetic-theme", label: "Synthetic Theme", count: 1 }] },
};

/** Backend that answers the public discovery calls (and the session probe). */
function feedEnv(): { env: Env; calls: RecordedCall[] } {
  return makeEnv((call) => {
    if (call.url.includes("/api/wall/session")) {
      return Response.json(
        {
          role: "OWNER",
          displayName: "Owner Example",
          authorId: OWNER.authorId,
          username: OWNER.username,
          hasAvatar: false,
          avatarTheme: "wine",
        },
        { status: 200 },
      );
    }
    if (call.url.includes("/api/wall/me")) {
      return Response.json({ owner: OWNER }, { status: 200 });
    }
    // Signed-in feed (session-scoped): public + shared-with-me.
    if (call.url.includes("/api/discover?") || call.url.endsWith("/api/discover")) {
      expect(call.headers.get("cookie")).toBeTruthy(); // the route forwards it
      return Response.json(MEMBER_DISCOVER_RESULT, { status: 200 });
    }
    if (call.url.includes("/api/public/discover")) {
      return Response.json(DISCOVER_RESULT, { status: 200 });
    }
    if (call.url.includes("/api/public/facets")) {
      return Response.json(THEME_FACETS, { status: 200 });
    }
    return new Response("nope", { status: 404 });
  });
}

/** Backend that answers session + discovery with 500 (failure path). */
function brokenEnv(): { env: Env; calls: RecordedCall[] } {
  return makeEnv(() => new Response("boom", { status: 500 }));
}

function sessionOnlyEnv(): { env: Env; calls: RecordedCall[] } {
  return makeEnv((call) =>
    call.url.endsWith("/api/wall/session") || call.url.endsWith("/api/wall/me")
      ? Response.json(
          call.url.endsWith("/api/wall/session")
            ? { role: "OWNER", displayName: "Owner Example", authorId: OWNER.authorId, username: OWNER.username, hasAvatar: false, avatarTheme: "wine" }
            : { owner: OWNER },
          { status: 200 },
        )
      : new Response("nope", { status: 404 }),
  );
}

describe("/community route (v50 default)", () => {
  it("serves the signed-in dashboard-shell Discover feed with the private no-store headers", async () => {
    const { env, calls } = feedEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("vary")).toContain("Cookie");
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("sha256-");
    expect(csp).toContain(`sha256-${DASHBOARD_SCRIPT_HASH}`);
    expect(csp).toContain(`sha256-${MENUBAR_SCRIPT_HASH}`);
    expect(csp).toContain(`sha256-${GUEST_SCRIPT_HASH}`);

    const html = await res.text();
    // SAME hero/search/chips/cards as the guest page (discover-sync)…
    expect(html).toContain("<h1>Discover</h1>");
    expect(html).toContain('role="search" data-discover-form');
    expect(html).toContain('<input id="discover-search" name="q" type="search"');
    expect(html).toContain('class="chips"');
    expect(html).toContain('<aside class="dash-side"'); // …plus the dashboard shell
    expect(html).toContain("Owner Example"); // real session owner in the shell
    // Real cards from the fake backend — no fabricated data on the platform.
    expect(html).toContain('href="/community/synthetic-route-card"');
    expect(html).toContain("Synthetic route card");
    // The shared card carries the clear label with the sharer's name.
    expect(html).toContain('href="/community/synthetic-shared-card"');
    expect(html).toContain("Shared with you · Synthetic Sharer");
    // …and the page never shows guest auth CTAs (assert the VISIBLE text —
    // the shared stylesheet mentions the words in comments only).
    expect(html).not.toContain(">Create account<");
    expect(html).not.toContain(">Sign in<");
    expect(html).not.toContain('href="/wall/signup"');
    // no red eyebrow on the feed content (the canonical menubar panels own
    // their own .kicker labels inside the shared header)
    const feedMain = html.slice(html.indexOf('<main id="main"'), html.indexOf("</main>"));
    expect(feedMain).not.toContain('class="kicker"');
    for (const label of HIDDEN_LABELS) expect(html).not.toContain(label);
    // With a cookie the role-aware session endpoint is consulted; the feed
    // comes from the SESSION-scoped member endpoint (cookie forwarded), the
    // Themes vocabulary from the public facets endpoint.
    expect(calls.some((call) => call.url.includes("/api/wall/session"))).toBe(true);
    expect(calls.some((call) => call.url.includes("/api/discover?"))).toBe(true);
    expect(calls.some((call) => call.url.includes("/api/public/discover"))).toBe(false);
    expect(calls.some((call) => call.url.includes("/api/public/facets"))).toBe(true);
  });

  it("serves the same shell at /community/ and keeps the GET body for HEAD", async () => {
    const { env } = feedEnv();
    const trailing = await worker.fetch(new Request(`${ORIGIN}/community/`, { headers: SIGNED_IN_HEADERS }), env);
    expect(trailing.status).toBe(200);
    expect(await trailing.text()).toContain("<h1>Discover</h1>");

    const head = await worker.fetch(new Request(`${ORIGIN}/community`, { method: "HEAD", headers: SIGNED_IN_HEADERS }), env);
    expect(head.status).toBe(200);
    expect(head.headers.get("content-type")).toContain("text/html");
    // Phase 1 HEAD semantics: HTML handlers keep returning the GET body.
    expect(await head.text()).toContain("<h1>Discover</h1>");
  });

  it("rejects non-GET/HEAD methods with 405 JSON", async () => {
    const { env } = feedEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/community`, { method: "POST" }), env);
    expect(res.status).toBe(405);
    expect(res.headers.get("content-type")).toContain("application/json");
    await expect(res.json()).resolves.toEqual({ error: "method_not_allowed" });
  });

  it("serves exactly three inline scripts whose hashes match the CSP (signed-in feed)", async () => {
    const { env } = feedEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }), env);
    const html = await res.text();
    const scripts = html.match(/<script>[\s\S]*?<\/script>/g) ?? [];
    expect(scripts).toHaveLength(3);
    const bodies = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
    const digests = bodies.map((body) => createHash("sha256").update(body, "utf8").digest("base64"));
    // Document order: dashboard shell script, shared menubar script,
    // the ONE shared Discover script.
    expect(digests).toEqual([DASHBOARD_SCRIPT_HASH, MENUBAR_SCRIPT_HASH, GUEST_SCRIPT_HASH]);
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toBe(
      cspHeaderHashes(
        [DASHBOARD_SCRIPT_HASH, MENUBAR_SCRIPT_HASH, GUEST_SCRIPT_HASH],
        { connectSelf: true },
      ),
    );
    expect(csp).toContain(`sha256-${DASHBOARD_SCRIPT_HASH}`);
    expect(csp).toContain(`sha256-${MENUBAR_SCRIPT_HASH}`);
    expect(csp).toContain(`sha256-${GUEST_SCRIPT_HASH}`);
  });

  it("answers 404 shell pages for unavailable and unknown /community/* paths", async () => {
    const { env, calls } = feedEnv();
    const paths = [
      "/community/partners",
      "/community/rooms",
      "/community/bookmarks",
      "/community/notes",
      "/community/activity",
      "/community/settings",
      "/community/NOT_A_SLUG",
      "/community/a/b",
    ];
    for (const path of paths) {
      const res = await worker.fetch(new Request(`${ORIGIN}${path}`), env);
      expect(res.status, path).toBe(404);
      expect(res.headers.get("content-type"), path).toContain("text/html");
      const csp = res.headers.get("content-security-policy") ?? "";
      expect(csp, path).toContain(`sha256-${SHELL_SCRIPT_HASH}`);
      expect(csp, path).toContain(`sha256-${MENUBAR_SCRIPT_HASH}`);
      expect(csp, path).not.toContain(GUEST_SCRIPT_HASH); // 404 keeps no Discover script
      const html = await res.text();
      expect(html, path).toContain("<h1>Page not found</h1>");
      expect(html, path).toContain('<header id="top" class="site-header"');
      expect(html, path).toContain('<nav aria-label="Main">');
      expect(html, path).toMatch(/<script>/g);
      // No link to the requested destination anywhere in the shell.
      expect(html, path).not.toContain(`href="${path}"`);
      for (const label of HIDDEN_LABELS) expect(html, path).not.toContain(label);
    }
    // 404s are answered before any backend call.
    expect(calls).toHaveLength(0);
  });

  it("shows the real session owner in the dashboard shell avatar and drops Sign in", async () => {
    const { env } = feedEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    // Dashboard shell renders the member's name + initials avatar in the sidebar.
    expect(html).toContain("Owner Example");
    expect(html).toContain('class="dash-avatar"');
    // No sidebar Sign in link and no mobile Sign in link.
    expect(html).not.toContain('href="/wall/login"');
    expect(html).not.toContain('class="sidebar-signin"');
  });

  it("hides the brand logo in the shell chrome of signed-in /community", async () => {
    const { env } = feedEnv();
    const res = await worker.fetch(
      new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }),
      env,
    );
    expect(res.status).toBe(200);
    const html = await res.text();
    // No logo in the desktop sidebar row, the mobile drawer or the mobile bar…
    expect(html).not.toContain('class="dash-logo"');
    expect(html).not.toContain('class="dash-logo dash-logo--sm"');
    expect(html).not.toContain('aria-label="Essex Family Research home"');
    // …but both columns are marked bare so the nav moves onto that line.
    expect(
      html.match(/class="dash-side-inner dash-side-inner--nologo"/g) ?? [],
    ).toHaveLength(2);
    expect(html).toContain("data-collapse");
    expect(html).toContain("data-drawer-close");
    for (const title of ["Discover", "My research", "Write / Editor"]) {
      expect(html).toContain(`data-nav-title="${title}"`);
    }
  });

  it("renders the guest Discover page with an honest 503 error state when the backend fails", async () => {
    const { env } = brokenEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }), env);
    expect(res.status).toBe(503);
    const html = await res.text();
    // The session lookup failed (backend 500) → treated as a guest, never an
    // invented person: the guest Discover page renders its own error state.
    expect(html).toContain("<h1>Discover</h1>");
    expect(html).toContain('<div class="g-error" role="alert" data-discover-error>');
    expect(html).toContain("<h3>Search is temporarily unavailable.</h3>");
    expect(html).toContain('<a class="btn btn--dark" href="/community">Show Latest</a>');
    expect(html).not.toContain("Owner Example");
    expect(html).not.toContain('<aside class="sidebar"');
    // No fabricated cards on a failed page.
    expect(html).not.toContain('class="card');
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain(`sha256-${GUEST_SCRIPT_HASH}`);
    expect(csp).not.toContain(`sha256-${SHELL_SCRIPT_HASH}`);
  });

  it("never calls /api/wall/me when the request has no cookie", async () => {
    const { env, calls } = sessionOnlyEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/community`), env);
    // The public discover call fails against this backend (404) -> 503 page,
    // but the owner session endpoint must never be touched without a cookie.
    expect(res.status).toBe(503);
    expect(calls.filter((call) => call.url.includes("/api/wall/me"))).toHaveLength(0);
    // Anonymous discovery still runs through the public binding.
    expect(calls.some((call) => call.url.includes("/api/public/discover"))).toBe(true);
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

/* ------------------------------------------------------------------ */
/* admin v26 (MED 3): the grant-gated Admin nav follows the conveyed   */
/* session grant on Discover — the same pipeline every signed-in page  */
/* uses (dashboardUserFromSession ← fetchSession).                     */

describe("/community Admin nav grant gating", () => {
  function grantEnv(session: Record<string, unknown>) {
    return makeEnv((call) => {
      if (call.url.includes("/api/wall/session")) {
        return Response.json(session, { status: 200 });
      }
      if (call.url.includes("/api/wall/me")) {
        return Response.json({ owner: OWNER }, { status: 200 });
      }
      if (call.url.includes("/api/discover?") || call.url.endsWith("/api/discover")) {
        return Response.json(MEMBER_DISCOVER_RESULT, { status: 200 });
      }
      if (call.url.includes("/api/public/discover")) {
        return Response.json(DISCOVER_RESULT, { status: 200 });
      }
      if (call.url.includes("/api/public/facets")) {
        return Response.json(THEME_FACETS, { status: 200 });
      }
      return new Response("nope", { status: 404 });
    });
  }

  const memberSession = (grant?: string): Record<string, unknown> => ({
    role: "MEMBER",
    ...(grant ? { grant } : {}),
    displayName: "Granted Member",
    authorId: OWNER.authorId,
    username: "granted-member",
    hasAvatar: false,
    avatarTheme: "wine",
  });

  it("renders Admin nav for MEMBER+EDITOR and MEMBER+ADMIN, never for a plain MEMBER", async () => {
    for (const grant of ["EDITOR", "ADMIN"]) {
      const { env } = grantEnv(memberSession(grant));
      const res = await worker.fetch(
        new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }),
        env,
      );
      expect(res.status, grant).toBe(200);
      const html = await res.text();
      expect(html, grant).toContain('href="/admin"');
      expect(html, grant).toContain('data-nav-title="Admin"');
    }
    const plain = grantEnv(memberSession());
    const res = await worker.fetch(
      new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }),
      plain.env,
    );
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).not.toContain('href="/admin"');
    expect(html).not.toContain('data-nav-title="Admin"');
    // the three pre-existing nav items still render
    for (const title of ["Discover", "My research", "Write / Editor"]) {
      expect(html).toContain(`data-nav-title="${title}"`);
    }
  });
});

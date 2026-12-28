import { describe, expect, it } from "vitest";
import worker from "../index";
import type { Env } from "../env";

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
      const call: RecordedCall = { url: request.url, method: request.method, headers: new Headers(request.headers), body };
      calls.push(call);
      return handler(call);
    },
  };
  return { env: { EDITORIAL_STUDIO: fetcher as unknown as Fetcher, INTERNAL_BINDING_SECRET: SECRET }, calls };
}

const ARTICLE_ID = "22222222-2222-4222-8222-222222222222";
const REV_ID = "33333333-3333-4333-8333-333333333333";
const CIT_ID = "44444444-4444-4444-8444-444444444444";
const MEDIA_ID = "55555555-5555-4555-8555-555555555555";

function detail(overrides: { status?: string; visibility?: string; approvedRevisionId?: string | null } = {}) {
  return {
    article: {
      articleId: ARTICLE_ID,
      slug: "synthetic-detail",
      status: overrides.status ?? "PENDING_REVIEW",
      visibility: overrides.visibility ?? "PRIVATE",
      approvedRevisionId: overrides.approvedRevisionId ?? null,
      publicVersion: 0,
      createdAt: "2026-12-26T00:00:00.000Z",
      updatedAt: "2026-12-26T00:00:00.000Z",
    },
    revisions: [
      {
        revision_id: REV_ID,
        revision_no: 1,
        title: "Synthetic detail title",
        excerpt: "Synthetic excerpt",
        body_markdown: "# Heading\n\nSome **bold** text and <script>alert(1)</script>.",
        content_hash: "a".repeat(64),
        private_notes: "Synthetic owner note",
        created_at: "2026-12-26T00:00:00.000Z",
      },
    ],
    citations: [
      {
        citation_id: CIT_ID,
        revision_id: REV_ID,
        source_title: "Synthetic Source",
        source_url: "https://example.org/source",
        locator: null,
        public_approved: false,
      },
    ],
    reviews: [],
    provenance: [
      { revision_id: REV_ID, language: "en", source_metadata: { archive: "Synthetic" }, ai_attribution: { assisted: true }, footnotes: ["Synthetic footnote"] },
    ],
    media: [],
    taxonomy: { categories: [], tags: [] },
    publication: null,
  };
}

const OWNER = { authorId: "11111111-1111-4111-8111-111111111111", displayName: "Michael Sample", role: "OWNER", biography: null, hasAvatar: false };

function sessionOk(call: RecordedCall): Response | null {
  if (call.url.endsWith("/api/wall/me")) return Response.json({ owner: OWNER }, { status: 200 });
  return null;
}

function cookie(): Record<string, string> {
  return { cookie: "essexfr.session_token=synthetic" };
}

describe("wall article detail and review UI", () => {
  it("gates the new draft page and detail page behind the owner session", async () => {
    const { env } = makeEnv(() => Response.json({ error: "unauthorized" }, { status: 401 }));
    for (const path of ["/wall/articles/new", `/wall/articles/${ARTICLE_ID}`]) {
      const res = await worker.fetch(new Request(`${ORIGIN}${path}`), env);
      expect(res.status).toBe(303);
      expect(res.headers.get("location")).toBe("/wall/login");
      expect(res.headers.get("cache-control")).toBe("private, no-store");
    }
  });

  it("renders the owner detail with safe preview, citations, provenance and state-appropriate actions", async () => {
    const { env } = makeEnv((call) => sessionOk(call) ?? Response.json({ data: detail() }, { status: 200 }));
    const res = await worker.fetch(new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}`, { headers: cookie() }), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("content-security-policy")).toContain("script-src 'sha256-");
    const html = await res.text();
    expect(html).toContain("Synthetic detail title");
    expect(html).toContain("<h2>Heading</h2>");
    expect(html).toContain("<strong>bold</strong>");
    // Raw HTML from the body is escaped, never executed.
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("Synthetic Source");
    expect(html).toContain("https://example.org/source");
    expect(html).toContain("Synthetic footnote");
    expect(html).toContain("Synthetic owner note");
    // PENDING_REVIEW: approve form + add revision form; no publish form yet.
    expect(html).toContain(`action="/wall/articles/${ARTICLE_ID}/revisions/${REV_ID}/approve"`);
    expect(html).toContain(`action="/wall/articles/${ARTICLE_ID}/revisions"`);
    expect(html).toContain(`action="/wall/articles/${ARTICLE_ID}/revisions/${REV_ID}/citations/${CIT_ID}/approval"`);
    expect(html).not.toContain(`action="/wall/articles/${ARTICLE_ID}/publish"`);
    expect(html).not.toContain(`action="/wall/articles/${ARTICLE_ID}/revoke"`);
  });

  it("shows publish + archive for an approved private article and revoke for a public one", async () => {
    const privateApproved = detail({ status: "PUBLISHED", visibility: "PRIVATE", approvedRevisionId: REV_ID });
    const a = makeEnv((call) => sessionOk(call) ?? Response.json({ data: privateApproved }, { status: 200 }));
    const htmlPrivate = await (await worker.fetch(new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}`, { headers: cookie() }), a.env)).text();
    expect(htmlPrivate).toContain(`action="/wall/articles/${ARTICLE_ID}/publish"`);
    expect(htmlPrivate).toContain(`action="/wall/articles/${ARTICLE_ID}/archive"`);
    expect(htmlPrivate).toContain("Approved");

    const publicArticle = detail({ status: "PUBLISHED", visibility: "PUBLIC", approvedRevisionId: REV_ID });
    const b = makeEnv((call) => sessionOk(call) ?? Response.json({ data: publicArticle }, { status: 200 }));
    const htmlPublic = await (await worker.fetch(new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}`, { headers: cookie() }), b.env)).text();
    expect(htmlPublic).toContain(`action="/wall/articles/${ARTICLE_ID}/revoke"`);
    expect(htmlPublic).not.toContain(`action="/wall/articles/${ARTICLE_ID}/publish"`);
    expect(htmlPublic).toContain("Public");
  });

  it("returns a 404 page for unknown or malformed article ids", async () => {
    const { env } = makeEnv((call) => sessionOk(call) ?? Response.json({ error: { code: "not_found" } }, { status: 404 }));
    const unknown = await worker.fetch(new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}`, { headers: cookie() }), env);
    expect(unknown.status).toBe(404);
    expect(await unknown.text()).toContain("That article was not found.");
    const malformed = await worker.fetch(new Request(`${ORIGIN}/wall/articles/not-a-uuid`, { headers: cookie() }), env);
    expect(malformed.status).toBe(404);
  });

  it("creates drafts server-side and redirects to the new article", async () => {
    let created: unknown = null;
    const { env, calls } = makeEnv((call) => {
      const s = sessionOk(call);
      if (s) return s;
      created = JSON.parse(call.body ?? "{}");
      return Response.json({ data: { articleId: ARTICLE_ID } }, { status: 201 });
    });
    const body = new URLSearchParams({
      slug: "synthetic-new-draft",
      title: "Synthetic new draft",
      excerpt: "Summary",
      bodyMarkdown: "# Hello\n\nBody text.",
    }).toString();
    const res = await worker.fetch(
      new Request(`${ORIGIN}/wall/articles/new`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, ...cookie() },
        body,
      }),
      env,
    );
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`/wall/articles/${ARTICLE_ID}?notice=created`);
    expect(created).toMatchObject({ slug: "synthetic-new-draft", title: "Synthetic new draft", bodyMarkdown: "# Hello\n\nBody text." });
    const createCall = calls.find((c) => c.url.endsWith("/api/research/articles"));
    expect(createCall?.headers.get("x-internal-secret")).toBe(SECRET);
    expect(createCall?.headers.get("origin")).toBe(ORIGIN);
  });

  it("rejects cross-origin actions and anonymous actions before calling the backend", async () => {
    const { env, calls } = makeEnv((call) =>
      call.url.endsWith("/api/wall/me")
        ? Response.json({ error: "unauthorized" }, { status: 401 })
        : Response.json({ data: detail() }, { status: 200 }),
    );
    const cross = await worker.fetch(
      new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}/publish`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://evil.example", ...cookie() },
        body: "confirm=PUBLISH",
      }),
      env,
    );
    expect(cross.status).toBe(403);
    expect(calls).toHaveLength(0);

    const anon = await worker.fetch(
      new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}/publish`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN },
        body: "confirm=PUBLISH",
      }),
      env,
    );
    expect(anon.status).toBe(303);
    expect(anon.headers.get("location")).toBe("/wall/login");
  });

  it("requires explicit confirmation for publish and revoke", async () => {
    const { env, calls } = makeEnv(
      (call) =>
        sessionOk(call) ??
        (call.url.includes("/publish") || call.url.includes("/revoke")
          ? Response.json({ data: { version: 1 } }, { status: 200 })
          : Response.json({ error: { code: "x" } }, { status: 500 })),
    );
    const noConfirm = await worker.fetch(
      new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}/publish`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, ...cookie() },
        body: "confirm=yes",
      }),
      env,
    );
    expect(noConfirm.status).toBe(303);
    expect(noConfirm.headers.get("location")).toBe(`/wall/articles/${ARTICLE_ID}?error=invalid_input`);
    expect(calls.filter((c) => c.url.includes("/publish"))).toHaveLength(0);

    const okPublish = await worker.fetch(
      new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}/publish`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, ...cookie() },
        body: "confirm=PUBLISH",
      }),
      env,
    );
    expect(okPublish.status).toBe(303);
    expect(okPublish.headers.get("location")).toBe(`/wall/articles/${ARTICLE_ID}?notice=published`);
    expect(calls.some((c) => c.url.endsWith(`/api/research/articles/${ARTICLE_ID}/publish`) && c.method === "POST")).toBe(true);

    const okRevoke = await worker.fetch(
      new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}/revoke`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, ...cookie() },
        body: "confirm=REVOKE",
      }),
      env,
    );
    expect(okRevoke.headers.get("location")).toBe(`/wall/articles/${ARTICLE_ID}?notice=revoked`);
  });

  it("forwards approve, citation toggle and add-revision payloads and maps backend errors", async () => {
    let lastBody: unknown = null;
    const { env, calls } = makeEnv((call) => {
      const s = sessionOk(call);
      if (s) return s;
      if (call.url.includes("/revisions") && call.method === "POST") {
        lastBody = JSON.parse(call.body ?? "{}");
        return call.url.endsWith("/approve")
          ? Response.json({ data: { version: 1 } }, { status: 200 })
          : Response.json({ data: { revisionId: REV_ID, revisionNo: 2 } }, { status: 201 });
      }
      return Response.json({ data: { ok: true } }, { status: 200 });
    });
    const approve = await worker.fetch(
      new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}/revisions/${REV_ID}/approve`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, ...cookie() },
        body: "notes=Synthetic+approval+note",
      }),
      env,
    );
    expect(approve.headers.get("location")).toBe(`/wall/articles/${ARTICLE_ID}?notice=approved`);
    expect(lastBody).toEqual({ notes: "Synthetic approval note" });

    const rev = await worker.fetch(
      new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}/revisions`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, ...cookie() },
        body: new URLSearchParams({ title: "Revised", excerpt: "", bodyMarkdown: "New body", expectedRevisionNo: "1" }).toString(),
      }),
      env,
    );
    expect(rev.headers.get("location")).toBe(`/wall/articles/${ARTICLE_ID}?notice=revision_added`);
    expect(lastBody).toMatchObject({ title: "Revised", bodyMarkdown: "New body", expectedRevisionNo: 1 });

    const cite = await worker.fetch(
      new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}/revisions/${REV_ID}/citations/${CIT_ID}/approval`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, ...cookie() },
        body: "publicApproved=true",
      }),
      env,
    );
    expect(cite.headers.get("location")).toBe(`/wall/articles/${ARTICLE_ID}?notice=citation_approved`);
    expect(lastBody).toEqual({ publicApproved: true });

    const conflictEnv = makeEnv((call) => sessionOk(call) ?? Response.json({ error: { code: "revision_conflict" } }, { status: 409 }));
    const conflict = await worker.fetch(
      new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}/revisions`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, ...cookie() },
        body: new URLSearchParams({ title: "Stale", bodyMarkdown: "Stale", expectedRevisionNo: "0" }).toString(),
      }),
      conflictEnv.env,
    );
    expect(conflict.headers.get("location")).toBe(`/wall/articles/${ARTICLE_ID}?error=revision_conflict`);
    expect(calls.length).toBeGreaterThan(0);
  });

  it("proxies owner-only private media through the binding", async () => {
    const { env } = makeEnv((call) => {
      if (call.url.includes(`/api/research/media/${MEDIA_ID}/content`)) {
        return new Response(new Uint8Array([1, 2, 3]), {
          status: 200,
          headers: { "content-type": "image/png", "content-disposition": "inline", "content-length": "3" },
        });
      }
      return sessionOk(call) ?? new Response("no", { status: 404 });
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/wall/media/${MEDIA_ID}`, { headers: cookie() }), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    expect(res.headers.get("content-security-policy")).toBeNull();
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  });
});

describe("public submission ingress (Bearer service token)", () => {
  it("requires a Bearer token and JSON before calling the backend", async () => {
    const { env, calls } = makeEnv(() => Response.json({ data: {} }, { status: 201 }));
    const noAuth = await worker.fetch(
      new Request(`${ORIGIN}/api/research/submissions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ externalSubmissionId: "x" }),
      }),
      env,
    );
    expect(noAuth.status).toBe(401);
    const badType = await worker.fetch(
      new Request(`${ORIGIN}/api/research/submissions`, {
        method: "POST",
        headers: { "content-type": "text/plain", authorization: "Bearer esfr_test" },
        body: "x",
      }),
      env,
    );
    expect(badType.status).toBe(415);
    expect(calls).toHaveLength(0);
    const get = await worker.fetch(new Request(`${ORIGIN}/api/research/submissions`), env);
    expect(get.status).toBe(405);
  });

  it("forwards the bearer token and adds the internal secret itself, never a client value", async () => {
    const { env, calls } = makeEnv(() =>
      Response.json({ data: { articleId: ARTICLE_ID, status: "DRAFT", effectiveVisibility: "PRIVATE" } }, { status: 201 }),
    );
    const res = await worker.fetch(
      new Request(`${ORIGIN}/api/research/submissions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer esfr_synthetic-token-value",
          "x-internal-secret": "attacker-supplied",
          cookie: "essexfr.session_token=should-not-matter",
        },
        body: JSON.stringify({ externalSubmissionId: "ext-1", title: "T", body: "B", format: "markdown" }),
      }),
      env,
    );
    expect(res.status).toBe(201);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const body = await res.json();
    expect((body as { data: { effectiveVisibility: string } }).data.effectiveVisibility).toBe("PRIVATE");
    expect(calls).toHaveLength(1);
    expect(calls[0].headers.get("authorization")).toBe("Bearer esfr_synthetic-token-value");
    expect(calls[0].headers.get("x-internal-secret")).toBe(SECRET);
    expect(calls[0].headers.get("cookie")).toBeNull();
    expect(calls[0].headers.get("origin")).toBeNull();
  });

  it("passes through backend error statuses (401/403/409/422) and rejects oversized bodies", async () => {
    const { env } = makeEnv(() => Response.json({ error: { code: "submission_conflict" } }, { status: 409 }));
    const conflict = await worker.fetch(
      new Request(`${ORIGIN}/api/research/submissions`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer esfr_x" },
        body: JSON.stringify({ externalSubmissionId: "ext-1" }),
      }),
      env,
    );
    expect(conflict.status).toBe(409);
    const big = await worker.fetch(
      new Request(`${ORIGIN}/api/research/submissions`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer esfr_x" },
        body: JSON.stringify({ x: "a".repeat(262145) }),
      }),
      env,
    );
    expect(big.status).toBe(413);
  });
});

/* ------------------------------------------------------------------ */
/* Share with a member — discover-sync 2026-12-28                      */
/* ------------------------------------------------------------------ */

describe("share with a member (discover-sync)", () => {
  it("renders the real share form on the v50 detail page", async () => {
    const { env } = makeEnv((call) => sessionOk(call) ?? Response.json({ data: detail() }, { status: 200 }));
    const res = await worker.fetch(new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}`, { headers: cookie() }), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain(`action="/wall/articles/${ARTICLE_ID}/share"`);
    expect(html).toContain('name="recipientEmail" type="email"');
    expect(html).toContain("Share with member");
    expect(html).toContain("Shared with you");
  });

  it("POSTs the email to the session-scoped studio endpoint and redirects with the shared notice", async () => {
    let payload: unknown = null;
    const { env, calls } = makeEnv((call) => {
      const s = sessionOk(call);
      if (s) return s;
      if (call.url.includes("/api/discover/shares")) {
        payload = JSON.parse(call.body ?? "{}");
        return Response.json({ data: { shareId: "99999999-9999-4999-8999-999999999999" } }, { status: 201 });
      }
      return Response.json({ data: detail() }, { status: 200 });
    });
    const res = await worker.fetch(
      new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}/share`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, ...cookie() },
        body: new URLSearchParams({ recipientEmail: "member@synthetic.invalid" }).toString(),
      }),
      env,
    );
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`/wall/articles/${ARTICLE_ID}?notice=shared`);
    expect(payload).toMatchObject({ articleId: ARTICLE_ID, recipientEmail: "member@synthetic.invalid" });
    const shareCall = calls.find((c) => c.url.endsWith("/api/discover/shares") && c.method === "POST");
    expect(shareCall).toBeDefined();
    // Session-scoped: the reader's cookie rides along; no bearer/origin spoofing.
    expect(shareCall?.headers.get("cookie")).toBe(cookie().cookie);
    expect(shareCall?.headers.get("x-internal-secret")).toBe(SECRET);
    expect(shareCall?.headers.get("authorization")).toBeNull();
  });

  it("maps studio validation codes to the banner and empty input without a backend call", async () => {
    const cases: ReadonlyArray<[string, number, string]> = [
      [JSON.stringify({ error: { code: "already_shared", message: "x" } }), 409, "already_shared"],
      [JSON.stringify({ error: { code: "recipient_not_found", message: "x" } }), 404, "recipient_not_found"],
      [JSON.stringify({ error: { code: "not_found", message: "x" } }), 404, "not_found"],
      [JSON.stringify({ error: { code: "invalid_input", message: "x" } }), 422, "invalid_input"],
    ];
    for (const [body, status, code] of cases) {
      const { env, calls } = makeEnv((call) => {
        const s = sessionOk(call);
        if (s) return s;
        if (call.url.includes("/api/discover/shares")) return new Response(body, { status });
        return Response.json({ data: detail() }, { status: 200 });
      });
      const res = await worker.fetch(
        new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}/share`, {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, ...cookie() },
          body: new URLSearchParams({ recipientEmail: "member@synthetic.invalid" }).toString(),
        }),
        env,
      );
      expect(res.status, code).toBe(303);
      expect(res.headers.get("location"), code).toBe(`/wall/articles/${ARTICLE_ID}?error=${code}`);
      expect(calls.filter((c) => c.url.includes("/api/discover/shares")).length, code).toBe(1);
    }

    // Empty email never reaches the backend.
    const { env, calls } = makeEnv((call) => sessionOk(call) ?? Response.json({ data: detail() }, { status: 200 }));
    const empty = await worker.fetch(
      new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}/share`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, ...cookie() },
        body: new URLSearchParams({ recipientEmail: "  " }).toString(),
      }),
      env,
    );
    expect(empty.status).toBe(303);
    expect(empty.headers.get("location")).toBe(`/wall/articles/${ARTICLE_ID}?error=invalid_input`);
    expect(calls.filter((c) => c.url.includes("/api/discover/shares"))).toHaveLength(0);
  });

  it("rejects cross-origin and anonymous share posts before calling the backend", async () => {
    const { env, calls } = makeEnv((call) =>
      call.url.endsWith("/api/wall/me")
        ? Response.json({ error: "unauthorized" }, { status: 401 })
        : Response.json({ data: detail() }, { status: 200 }),
    );
    const cross = await worker.fetch(
      new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}/share`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://evil.example", ...cookie() },
        body: new URLSearchParams({ recipientEmail: "member@synthetic.invalid" }).toString(),
      }),
      env,
    );
    expect(cross.status).toBe(403);
    expect(calls.filter((c) => c.url.includes("/api/discover/shares"))).toHaveLength(0);

    const anon = await worker.fetch(
      new Request(`${ORIGIN}/wall/articles/${ARTICLE_ID}/share`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN },
        body: new URLSearchParams({ recipientEmail: "member@synthetic.invalid" }).toString(),
      }),
      env,
    );
    expect(anon.status).toBe(303);
    expect(anon.headers.get("location")).toBe("/wall/login");

    const badId = await worker.fetch(
      new Request(`${ORIGIN}/wall/articles/not-a-uuid/share`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, ...cookie() },
        body: new URLSearchParams({ recipientEmail: "member@synthetic.invalid" }).toString(),
      }),
      env,
    );
    expect(badId.status).toBe(404);
    expect(calls.filter((c) => c.url.includes("/api/discover/shares"))).toHaveLength(0);
  });
});

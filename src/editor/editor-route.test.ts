// V50-04 editor route wiring (integrator): the V50_EDITOR gate (off = Phase 1
// JSON 404 for both the page and the proxy), the session gate, the exact
// Gate 0 editor CSP header on /editor/*, the sidebar Write / Editor entry,
// the create-or-reuse flow at GET /editor, and the same-origin /api/editor/*
// proxy (Origin check on mutations, body caps, If-Match forwarding, ETag
// relay, studio {data}/{error} envelope unwrapping).

import { describe, expect, it } from "vitest";
import worker from "../index";
import type { Env } from "../env";
import { editorCsp, SHELL_SCRIPT_HASH } from "../shell/script-hash";
import { DASHBOARD_SCRIPT_HASH } from "../dashboard/shell";
import { EDITOR_SCRIPT_HASH } from "./editor-script";

const ORIGIN = "https://preview.example";
const SECRET = "platform-test-internal-secret-0123456789";
const AID = "0b8f2a4e-1c3d-4f6a-9b21-7f0a2c5d9e11";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  bytes: Uint8Array | null;
}

interface FakeOptions {
  editorOn?: boolean;
  session?: Response;
  handler: (call: RecordedCall) => Response;
}

function makeEnv(options: FakeOptions): { env: Env; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetcher = {
    async fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
      const request = input instanceof Request ? input : new Request(input, init);
      const bytes = request.method === "GET" ? null : new Uint8Array(await request.arrayBuffer());
      const call: RecordedCall = {
        url: request.url,
        method: request.method,
        headers: new Headers(request.headers),
        bytes,
      };
      calls.push(call);
      if (call.url.includes("/api/wall/session")) {
        return (
          options.session ??
          new Response(
            JSON.stringify({
              role: "MEMBER",
              displayName: "Member One",
              authorId: "11111111-1111-4111-8111-111111111111",
              username: "member-one",
              hasAvatar: false,
              avatarTheme: "wine",
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          )
        );
      }
      return options.handler(call);
    },
  };
  return {
    env: {
      EDITORIAL_STUDIO: fetcher as unknown as Fetcher,
      INTERNAL_BINDING_SECRET: SECRET,
      V50_SHELL: "on",
      ...(options.editorOn === false ? {} : { V50_EDITOR: "on" }),
    } as Env,
    calls,
  };
}

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers },
  });
}

function dtoFixture(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    articleId: AID,
    slug: "thornandon-the-manor-records-0b8f2a4e",
    version: 7,
    savedAt: "2026-12-28T11:40:00.000Z",
    title: "Thornandon the manor records",
    summary: "A summary that comfortably clears the forty character minimum.",
    seoDescription: "An SEO description long enough to pass the fifty character minimum rule.",
    document: { schemaVersion: 1, blocks: [{ type: "heading1", runs: [{ text: "Hall" }] }] },
    sources: [],
    images: [],
    terms: [],
    facetIds: [],
    categoryIds: [],
    tags: [],
    coverMediaId: null,
    requestedVisibility: "PRIVATE",
    visibility: "PRIVATE",
    status: "DRAFT",
    checklist: { items: [], passed: 0, total: 11 },
    byline: { authorName: "Member One", minutesRead: 1 },
    ...over,
  };
}

const get = (env: Env, path: string, headers: Record<string, string> = {}) =>
  worker.fetch(new Request(`${ORIGIN}${path}`, { headers }), env);

const post = (env: Env, path: string, body: BodyInit, headers: Record<string, string> = {}) =>
  worker.fetch(
    new Request(`${ORIGIN}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body,
    }),
    env,
  );

describe("V50_EDITOR gate", () => {
  it("off (default) → /editor and /api/editor/* are the Phase 1 JSON 404 with no backend call", async () => {
    const { env, calls } = makeEnv({
      editorOn: false,
      handler: () => json({ error: "should_not_be_called" }, 500),
    });
    const page = await get(env, "/editor");
    expect(page.status).toBe(404);
    expect(await page.json()).toEqual({ error: "not_found", service: "essexfr-platform" });
    const api = await get(env, "/api/editor/articles");
    expect(api.status).toBe(404);
    expect(calls.filter((call) => call.url.includes("/api/editor"))).toHaveLength(0);
  });

  it("on but anonymous → GET /editor redirects to /wall/login", async () => {
    const { env } = makeEnv({
      session: new Response("nope", { status: 401 }),
      handler: () => json({ error: "not_called" }, 500),
    });
    const res = await get(env, "/editor");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/wall/login");
  });
});

describe("GET /editor (create-or-reuse)", () => {
  it("reuses the newest empty draft instead of creating another", async () => {
    const { env, calls } = makeEnv({
      handler: (call) => {
        if (call.url.endsWith("/api/editor/articles")) {
          return json({
            data: {
              articles: [
                {
                  articleId: AID,
                  title: "",
                  status: "DRAFT",
                  hasRevision: false,
                  version: 1,
                  savedAt: "",
                  updatedAt: "",
                  slug: "draft-0b8f2a4e",
                  visibility: "PRIVATE",
                  requestedVisibility: "PRIVATE",
                },
              ],
            },
          });
        }
        return json({ error: "not_found" }, 404);
      },
    });
    const res = await get(env, "/editor");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(`/editor/${AID}`);
    expect(calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("creates a draft when the library has no empty one, then redirects 303", async () => {
    const { env, calls } = makeEnv({
      handler: (call) => {
        if (call.method === "GET" && call.url.endsWith("/api/editor/articles")) {
          return json({ data: { articles: [] } });
        }
        if (call.method === "POST" && call.url.endsWith("/api/editor/articles")) {
          return json({ data: { articleId: AID } }, 201, { etag: '"0"' });
        }
        return json({ error: "not_found" }, 404);
      },
    });
    const res = await get(env, "/editor");
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`/editor/${AID}`);
    const create = calls.find((call) => call.method === "POST" && call.url.endsWith("/api/editor/articles"));
    expect(create).toBeDefined();
    expect(create?.headers.get("origin")).toBe(ORIGIN);
  });
});

describe("GET /wall/member — member library (V50-04)", () => {
  it("lists the member's own articles with links into the editor", async () => {
    const { env } = makeEnv({
      handler: (call) => {
        if (call.url.endsWith("/api/editor/articles")) {
          return json({
            data: {
              articles: [
                {
                  articleId: AID,
                  title: "Thornandon the manor records",
                  status: "DRAFT",
                  savedAt: "2026-12-28T11:40:00.000Z",
                  slug: "draft-0b8f2a4e",
                  visibility: "PRIVATE",
                  requestedVisibility: "PRIVATE",
                  version: 3,
                  updatedAt: "",
                  hasRevision: false,
                },
              ],
            },
          });
        }
        return json({ error: "not_found" }, 404);
      },
    });
    const res = await get(env, "/wall/member");
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('id="member-library"');
    expect(html).toContain(`href="/editor/${AID}"`);
    expect(html).toContain("Thornandon the manor records");
    expect(html).toContain('href="/editor">Write a new article</a>');
  });

  it("keeps the pre-V50-04 landing byte-for-byte when the editor gate is off", async () => {
    const { env, calls } = makeEnv({
      editorOn: false,
      handler: () => json({ error: "not_called" }, 500),
    });
    const res = await get(env, "/wall/member");
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).not.toContain("member-library");
    expect(calls.filter((call) => call.url.includes("/api/editor"))).toHaveLength(0);
  });
});

describe("GET /editor/:id page", () => {
  const pageEnv = () =>
    makeEnv({
      handler: (call) => {
        if (call.url.includes(`/api/editor/articles/${AID}/shares`)) {
          return json({ data: { shares: [] } });
        }
        if (call.url.includes(`/api/editor/articles/${AID}`)) {
          return json({ data: dtoFixture() }, 200, { etag: '"7"' });
        }
        if (call.url.endsWith("/api/editor/facets")) {
          return json({ data: { facets: [{ id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", label: "War" }] } });
        }
        return json({ error: "not_found" }, 404);
      },
    });

  it("serves the editor with the exact Gate 0 editor CSP + noindex and the active Write nav", async () => {
    const { env } = pageEnv();
    const res = await get(env, `/editor/${AID}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-security-policy")).toBe(editorCsp());
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain(`'sha256-${SHELL_SCRIPT_HASH}'`);
    expect(csp).toContain(`'sha256-${DASHBOARD_SCRIPT_HASH}'`);
    expect(csp).toContain(`'sha256-${EDITOR_SCRIPT_HASH}'`);
    expect(csp).not.toContain("script-src 'unsafe-inline'");
    expect(csp).toContain("img-src 'self' blob:");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    const html = await res.text();
    expect(html).toContain("Thornandon the manor records");
    expect(html).toContain('id="ed-doc"');
    expect(html).toContain('<script>');
    expect(html).toContain(EDITOR_SCRIPT_HASH.length > 0 ? "data-ed-root" : "");
    expect(html).toContain('href="/editor" data-nav-link');
    expect(html).toContain('data-nav-title="Write / Editor" aria-current="page"');
    // Same-origin vendor assets are loaded by the inline script, never CDN.
    expect(html).not.toContain("cdn.");
  });

  it("gates the shared Admin nav on the conveyed session grant (MEMBER+EDITOR yes, plain MEMBER no)", async () => {
    const handler = (call: RecordedCall): Response => {
      if (call.url.includes(`/api/editor/articles/${AID}/shares`)) {
        return json({ data: { shares: [] } });
      }
      if (call.url.includes(`/api/editor/articles/${AID}`)) {
        return json({ data: dtoFixture() }, 200, { etag: '"7"' });
      }
      if (call.url.endsWith("/api/editor/facets")) {
        return json({ data: { facets: [{ id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", label: "War" }] } });
      }
      return json({ error: "not_found" }, 404);
    };
    const session = (extra: Record<string, unknown>) =>
      new Response(
        JSON.stringify({
          role: "MEMBER",
          displayName: "Member One",
          authorId: AID,
          username: "member-one",
          hasAvatar: false,
          avatarTheme: "wine",
          ...extra,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    for (const grant of ["EDITOR", "ADMIN"]) {
      const { env } = makeEnv({ session: session({ grant }), handler });
      const res = await get(env, `/editor/${AID}`);
      expect(res.status, grant).toBe(200);
      const html = await res.text();
      expect(html, grant).toContain('href="/admin"');
      expect(html, grant).toContain('data-nav-title="Admin"');
    }
    const plain = makeEnv({ session: session({}), handler });
    const res = await get(plain.env, `/editor/${AID}`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).not.toContain('href="/admin"');
    expect(html).not.toContain('data-nav-title="Admin"');
  });

  it("404s a malformed article id without touching the editor API", async () => {
    const { env, calls } = pageEnv();
    const res = await get(env, "/editor/not-a-uuid");
    expect(res.status).toBe(404);
    expect(calls.filter((call) => call.url.includes("/api/editor/articles/not-a-uuid"))).toHaveLength(0);
  });

  it("maps a studio 404 to the editor 404 page", async () => {
    const { env } = makeEnv({ handler: () => json({ error: { code: "not_found", message: "Article not found." } }, 404) });
    const res = await get(env, `/editor/${AID}`);
    expect(res.status).toBe(404);
    expect(await res.text()).toContain("That article does not exist.");
  });

  it("renders Phase 6 references, notes and research blocks from the studio DTO", async () => {
    const sourceId = "22222222-0000-4000-8000-000000000000";
    const noteId = "44444444-0000-4000-8000-000000000000";
    const { env } = makeEnv({
      handler: (call) => {
        if (call.url.includes(`/api/editor/articles/${AID}/shares`)) return json({ data: { shares: [] } });
        if (call.url.includes(`/api/editor/articles/${AID}`)) {
          return json(
            {
              data: dtoFixture({
                document: {
                  schemaVersion: 1,
                  citationStyle: "essexfr-compact",
                  notes: [{ id: noteId, text: "Footnote text from the studio DTO." }],
                  blocks: [
                    { type: "paragraph", runs: [{ text: "Cited", citationId: sourceId, noteId }] },
                    { type: "familyTree", title: "The Smiths", people: [{ name: "John Smith" }] },
                  ],
                },
                sources: [
                  {
                    id: sourceId,
                    label: "Census",
                    citationText: "1851 Census, TNA HO107",
                    url: "https://example.org/census",
                  },
                ],
              }),
            },
            200,
            { etag: '"7"' },
          );
        }
        if (call.url.endsWith("/api/editor/facets")) return json({ data: { facets: [] } });
        return json({ error: "not_found" }, 404);
      },
    });
    const res = await get(env, `/editor/${AID}`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('data-bib-style="compact"');
    expect(html).toContain(`data-ed-note="${noteId}"`);
    expect(html).toContain('data-ed-research="familyTree"');
    expect(html).toContain("Footnote text from the studio DTO.");
    expect(html).toContain('id="ed-card-notes"');
    expect(html).toContain('id="ed-source-search"');
  });
});

describe("Phase 8 preview / SEO / export routes", () => {
  const IMG = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const SRC = "cccccccc-cccc-4ccc-8ccc-cccccccccccd";

  function payload(over: Record<string, unknown> = {}): Record<string, unknown> {
    return {
      articleId: AID,
      version: 7,
      slug: "thornandon-the-manor-records-0b8f2a4e",
      status: "DRAFT",
      visibility: "PRIVATE",
      requestedVisibility: "PRIVATE",
      title: "Thornandon the manor records",
      summary: "A summary that comfortably clears the forty character minimum.",
      seoDescription: "An SEO description long enough to pass the fifty character minimum rule.",
      authorName: "Member One",
      minutesRead: 2,
      wordCount: 320,
      bodyMarkdown: "## The hall\n\nA cited claim[1] with **bold** text.\n\n![Nave](/media/" + IMG + ")\n\n*St Mary — The nave. Photo: J Smith, OWN_WORK*",
      citations: [
        {
          citationId: SRC,
          marker: 1,
          sourceTitle: "1851 Census",
          sourceUrl: "https://example.org/census",
          locator: "fol. 12",
        },
      ],
      bibliography: [{ id: SRC, label: "Census", citationText: "1851 Census", url: "https://example.org/census" }],
      images: [
        {
          mediaId: IMG,
          alt: "Nave",
          title: "St Mary",
          creator: "J Smith",
          credit: "Parish archive",
          licence: "OWN_WORK",
        },
      ],
      terms: [],
      coverMediaId: IMG,
      facetIds: [],
      categoryIds: [],
      tags: [],
      seo: {
        checkedAt: "2027-01-01T00:00:00.000Z",
        version: 7,
        summary: { pass: 14, warning: 0, fail: 0 },
        items: [{ id: "title", label: "Title", status: "pass", blocking: false, detail: "ok" }],
      },
      ...over,
    };
  }

  const publishingEnv = (handler: (call: RecordedCall) => Response) => makeEnv({ handler });

  it("POST /preview forwards the snapshot and renders the real reader output", async () => {
    const { env, calls } = publishingEnv((call) => {
      if (call.url.endsWith(`/api/editor/articles/${AID}/preview`)) return json({ data: payload() });
      return json({ error: { code: "not_found", message: "nope" } }, 404);
    });
    const res = await post(env, `/api/editor/articles/${AID}/preview`, JSON.stringify({ title: "x" }), {
      origin: ORIGIN,
      cookie: "essexfr.session_token=s",
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(res.headers.get("cache-control")).toContain("no-store");
    const body = (await res.json()) as Record<string, any>;
    expect(body.title).toBe("Thornandon the manor records");
    expect(body.slug).toBe("thornandon-the-manor-records-0b8f2a4e");
    expect(body.authorName).toBe("Member One");
    expect(body.seo).toEqual(payload().seo);
    // Reader pipeline output: heading + body + refn + citations + private media gateway.
    expect(body.html).toContain("<h1>Thornandon the manor records</h1>");
    expect(body.html).toContain('<div class="blog-body"><h2>The hall</h2>');
    expect(body.html).toContain("<strong>bold</strong>");
    expect(body.html).toContain('<sup class="refn">[1]</sup>');
    expect(body.html).toContain(`src="/api/editor/media/${IMG}"`);
    expect(body.html).toContain('<section class="blog-section-card" aria-labelledby="sources-heading">');
    expect(body.html).toContain("1851 Census");
    // Studio got the raw snapshot, the internal secret and the session cookie.
    const studioCall = calls.find((call) => call.url.endsWith(`/api/editor/articles/${AID}/preview`));
    expect(studioCall?.method).toBe("POST");
    expect(studioCall?.headers.get("x-internal-secret")).toBe(SECRET);
    expect(studioCall?.headers.get("cookie")).toBe("essexfr.session_token=s");
    expect(new TextDecoder().decode(studioCall?.bytes ?? new Uint8Array())).toBe(JSON.stringify({ title: "x" }));
  });

  it("POST /seo-check returns the flat report and version", async () => {
    const { env } = publishingEnv((call) => {
      if (call.url.endsWith(`/api/editor/articles/${AID}/seo-check`)) {
        return json({ data: { seo: payload().seo, version: 7 } });
      }
      return json({ error: { code: "not_found", message: "nope" } }, 404);
    });
    const res = await post(env, `/api/editor/articles/${AID}/seo-check`, "{}", { origin: ORIGIN });
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, any>;
    expect(body.version).toBe(7);
    expect(body.seo.items).toHaveLength(1);
  });

  it("POST /export builds markdown, standalone HTML and print-ready HTML", async () => {
    const { env, calls } = publishingEnv((call) => {
      if (call.url.endsWith(`/api/editor/articles/${AID}/export`)) return json({ data: payload() });
      return json({ error: { code: "not_found", message: "nope" } }, 404);
    });
    const md = await post(env, `/api/editor/articles/${AID}/export?format=markdown`, "{}", { origin: ORIGIN });
    expect(md.status).toBe(200);
    const mdBody = (await md.json()) as Record<string, any>;
    expect(mdBody.filename).toBe("thornandon-the-manor-records-0b8f2a4e.md");
    expect(mdBody.contentType).toBe("text/markdown; charset=utf-8");
    expect(mdBody.content).toContain("# Thornandon the manor records");
    expect(mdBody.content).toContain("## Sources");
    const html = await post(env, `/api/editor/articles/${AID}/export?format=html`, "{}", { origin: ORIGIN });
    const htmlBody = (await html.json()) as Record<string, any>;
    expect(htmlBody.filename.endsWith(".html")).toBe(true);
    expect(htmlBody.content).toContain("<!doctype html>");
    expect(htmlBody.content).not.toMatch(/<script/i);
    expect(htmlBody.content).toContain(`src="/api/editor/media/${IMG}"`);
    expect(htmlBody.content).toContain('<section class="blog-section-card"');
    const print = await post(env, `/api/editor/articles/${AID}/export?format=print`, "{}", { origin: ORIGIN });
    const printBody = (await print.json()) as Record<string, any>;
    expect(printBody.format).toBe("print");
    expect(printBody.content).toContain("@media print");
    // Default format is html.
    const defaulted = await post(env, `/api/editor/articles/${AID}/export`, "{}", { origin: ORIGIN });
    expect(((await defaulted.json()) as Record<string, any>).format).toBe("html");
    // Every export hits the REAL studio export route path (POST .../export,
    // format stays a platform query and is not forwarded) with the snapshot body.
    const exportCalls = calls.filter((call) => call.url.endsWith(`/api/editor/articles/${AID}/export`));
    expect(exportCalls).toHaveLength(4);
    for (const call of exportCalls) {
      expect(call.method).toBe("POST");
      expect(call.url).not.toContain("format=");
      expect(new TextDecoder().decode(call.bytes ?? new Uint8Array())).toBe("{}");
    }
  });

  it("propagates a studio export 404 (missing studio route) instead of fabricating output", async () => {
    const { env, calls } = publishingEnv((call) => {
      if (call.url.endsWith(`/api/editor/articles/${AID}/export`)) {
        return json({ error: { code: "not_found", message: "Not found." } }, 404);
      }
      return json({ data: payload() });
    });
    const res = await post(env, `/api/editor/articles/${AID}/export?format=html`, "{}", { origin: ORIGIN });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ code: "not_found", message: "Not found." });
    expect(calls.some((call) => call.url.endsWith(`/api/editor/articles/${AID}/export`))).toBe(true);
  });

  it("rejects bad format, wrong method, cross-origin and missing snapshot before any backend call", async () => {
    const { env, calls } = publishingEnv(() => json({ data: payload() }));
    expect((await post(env, `/api/editor/articles/${AID}/export?format=pdf`, "{}", { origin: ORIGIN })).status).toBe(422);
    expect((await post(env, `/api/editor/articles/${AID}/export?format=pdf`, "{}", { origin: ORIGIN, cookie: "c" })).status).toBe(422);
    expect((await get(env, `/api/editor/articles/${AID}/preview`)).status).toBe(405);
    expect((await post(env, `/api/editor/articles/${AID}/preview`, "{}", { origin: "https://evil.example" })).status).toBe(403);
    expect((await post(env, `/api/editor/articles/${AID}/preview`, "", { origin: ORIGIN })).status).toBe(422);
    expect(calls.filter((call) => call.url.includes("/api/editor"))).toHaveLength(0);
  });

  it("relays studio errors (401/404/422) unwrapped with Retry-After when present", async () => {
    const { env } = publishingEnv(() => json({ error: { code: "not_found", message: "Article not found." } }, 404));
    const notFound = await post(env, `/api/editor/articles/${AID}/preview`, "{}", { origin: ORIGIN });
    expect(notFound.status).toBe(404);
    expect(await notFound.json()).toEqual({ code: "not_found", message: "Article not found." });
    const limitedEnv = publishingEnv(() =>
      json({ error: { code: "rate_limited", message: "slow down", retryAfter: 30 } }, 429, { "retry-after": "30" }),
    );
    const limited = await post(limitedEnv.env, `/api/editor/articles/${AID}/seo-check`, "{}", { origin: ORIGIN });
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("30");
  });

  it("serves the editor page with the slug in the client state (share preview / SEO)", async () => {
    const { env } = publishingEnv((call) => {
      if (call.url.includes(`/api/editor/articles/${AID}/shares`)) return json({ data: { shares: [] } });
      if (call.url.includes(`/api/editor/articles/${AID}`)) return json({ data: dtoFixture() }, 200, { etag: '"7"' });
      if (call.url.endsWith("/api/editor/facets")) return json({ data: { facets: [] } });
      return json({ error: "not_found" }, 404);
    });
    const res = await get(env, `/editor/${AID}`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain("thornandon-the-manor-records-0b8f2a4e");
  });
});

describe("/api/editor/* proxy", () => {
  it("rejects mutations without a same-origin Origin before any backend call", async () => {
    const { env, calls } = makeEnv({ handler: () => json({ data: {} }) });
    const noOrigin = await post(env, "/api/editor/articles", "{}");
    expect(noOrigin.status).toBe(403);
    const foreign = await post(env, "/api/editor/articles", "{}", { origin: "https://evil.example" });
    expect(foreign.status).toBe(403);
    expect(calls.filter((call) => call.url.includes("/api/editor"))).toHaveLength(0);
  });

  it("enforces the 512 KiB JSON cap before any backend call", async () => {
    const { env, calls } = makeEnv({ handler: () => json({ data: {} }) });
    const big = JSON.stringify({ title: "x".repeat(600 * 1024) });
    const res = await post(env, "/api/editor/articles/00000000-0000-4000-8000-000000000000/working-copy", big, {
      origin: ORIGIN,
      "if-match": '"7"',
    });
    expect(res.status).toBe(413);
    expect(calls.filter((call) => call.url.includes("/api/editor"))).toHaveLength(0);
  });

  it("forwards cookie/Origin/If-Match, relays ETag and unwraps the {data} envelope", async () => {
    const { env, calls } = makeEnv({
      handler: () =>
        json({ data: { version: 8, savedAt: "2026-12-28T11:41:30.000Z", checklist: { items: [], passed: 0, total: 11 } } }, 200, {
          etag: '"8"',
        }),
    });
    const res = await worker.fetch(
      new Request(`${ORIGIN}/api/editor/articles/${AID}/working-copy`, {
        method: "PUT",
        headers: {
          "content-type": "application/json",
          origin: ORIGIN,
          cookie: "essexfr.session_token=s",
          "if-match": '"7"',
        },
        body: JSON.stringify({ title: "New title" }),
      }),
      env,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("etag")).toBe('"8"');
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.version).toBe(8); // flat — no data: wrapper for the client
    expect(body.data).toBeUndefined();
    const call = calls.find((c) => c.url.includes("/api/editor/articles/"));
    expect(call).toBeDefined();
    expect(call?.headers.get("if-match")).toBe('"7"');
    expect(call?.headers.get("origin")).toBe(ORIGIN);
    expect(call?.headers.get("cookie")).toBe("essexfr.session_token=s");
    expect(call?.headers.get("x-internal-secret")).toBe(SECRET);
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  it("unwraps the {error} envelope and relays status + Retry-After", async () => {
    const { env } = makeEnv({
      handler: () =>
        json(
          { error: { code: "conflict", message: "stale", currentVersion: 9, savedAt: "2026-12-28T11:42:00.000Z" } },
          409,
        ),
    });
    const res = await worker.fetch(
      new Request(`${ORIGIN}/api/editor/articles/${AID}/working-copy`, {
        method: "PUT",
        headers: { "content-type": "application/json", origin: ORIGIN, "if-match": '"7"' },
        body: "{}",
      }),
      env,
    );
    expect(res.status).toBe(409);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toEqual({
      code: "conflict",
      message: "stale",
      currentVersion: 9,
      savedAt: "2026-12-28T11:42:00.000Z",
    });
  });

  it("streams non-JSON media bytes through with nosniff", async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    const { env } = makeEnv({
      handler: () =>
        new Response(png, { status: 200, headers: { "content-type": "image/png", "content-length": "4" } }),
    });
    const res = await get(env, "/api/editor/media/00000000-0000-4000-8000-000000000000");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(png);
  });

  it("rejects unknown methods with 405", async () => {
    const { env } = makeEnv({ handler: () => json({ data: {} }) });
    const res = await worker.fetch(
      new Request(`${ORIGIN}/api/editor/articles`, { method: "PATCH", headers: { origin: ORIGIN } }),
      env,
    );
    expect(res.status).toBe(405);
  });
});

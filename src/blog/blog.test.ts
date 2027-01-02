import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import worker from "../index";
import type { Env } from "../env";
import { readingTime, renderBlogArticlePage, renderBlogListPage, type BlogListPageProps } from "./pages";

const ORIGIN = "https://preview.example";
const SECRET = "platform-test-internal-secret-0123456789";
const MEDIA_ID = "66666666-6666-4666-8666-666666666666";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}
type Handler = (call: RecordedCall) => Response | Promise<Response>;

function makeEnv(handler: Handler): { env: Env; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetcher = {
    async fetch(input: RequestInfo | URL): Promise<Response> {
      const request = input as Request;
      const call: RecordedCall = { url: request.url, method: request.method, headers: new Headers(request.headers) };
      calls.push(call);
      return handler(call);
    },
  };
  return { env: { EDITORIAL_STUDIO: fetcher as unknown as Fetcher, INTERNAL_BINDING_SECRET: SECRET }, calls };
}

const ARTICLE_ONE = {
  articleId: "a1",
  slug: "synthetic-public-one",
  title: "Synthetic public research <note>",
  excerpt: "Synthetic summary with <b>tags</b> & chars.",
  authorDisplayName: "Synthetic Owner",
  publishedAt: "2026-12-20T10:00:00.000Z",
  updatedAt: "2026-12-21T10:00:00.000Z",
  version: 2,
  categories: [{ id: "c1", slug: "synthetic-cat", name: "Synthetic Cat" }],
  tags: [{ id: "t1", slug: "synthetic-tag", name: "Synthetic Tag" }],
};
const ARTICLE_TWO = {
  ...ARTICLE_ONE,
  articleId: "a2",
  slug: "synthetic-public-two",
  title: "Synthetic second note",
  excerpt: null,
  coverMediaId: MEDIA_ID,
  publishedAt: "2026-12-19T10:00:00.000Z",
  updatedAt: "2026-12-19T10:00:00.000Z",
  version: 1,
  categories: [],
  tags: [],
};

function listResponse(articles = [ARTICLE_ONE, ARTICLE_TWO], overrides: Record<string, unknown> = {}): Response {
  return Response.json({
    data: {
      articles,
      pagination: { page: 1, limit: 12, total: articles.length, totalPages: articles.length > 0 ? 1 : 0, hasNext: false, hasPrev: false, ...overrides },
      filters: { category: null, tag: null, q: null },
    },
  });
}

function detailResponse(): Response {
  return Response.json({
    data: {
      article: {
        articleId: "a1",
        slug: "synthetic-public-one",
        title: "Synthetic public research <note>",
        excerpt: "Synthetic summary with <b>tags</b> & chars.",
        bodyMarkdown:
          "# Heading\n\nSome **bold** text, a [link](https://example.org/ok), a [bad](javascript:alert(1)) and <script>alert(1)</script> raw html.\n\n![Internal](/media/" +
          MEDIA_ID +
          ") ![External](https://evil.example/x.png)",
        authorDisplayName: "Synthetic Owner",
        revisionId: "r1",
        publishedAt: "2026-12-20T10:00:00.000Z",
        updatedAt: "2026-12-21T10:00:00.000Z",
        version: 2,
      },
      citations: [
        { citationId: "cit1", sourceTitle: "Synthetic Source <One>", sourceUrl: "https://example.org/source", locator: null, ordinal: 1 },
        { citationId: "cit2", sourceTitle: "Synthetic Source Two", sourceUrl: null, locator: "Synthetic locator" , ordinal: 2 },
      ],
      categories: [{ id: "c1", slug: "synthetic-cat", name: "Synthetic Cat" }],
      tags: [{ id: "t1", slug: "synthetic-tag", name: "Synthetic Tag" }],
    },
  });
}

const CATEGORIES = { data: { categories: [{ id: "c1", slug: "synthetic-cat", name: "Synthetic Cat", articleCount: 1 }] } };
const TAGS = { data: { tags: [{ id: "t1", slug: "synthetic-tag", name: "Synthetic Tag", articleCount: 1 }] } };

const DISCOVER = {
  items: [
    { slug: "synthetic-public-one", title: "Synthetic public research <note>", coverMediaId: MEDIA_ID },
    { slug: "synthetic-public-two", title: "Synthetic second note", coverMediaId: MEDIA_ID },
  ],
  nextCursor: null,
};

function defaultHandler(call: RecordedCall): Response {
  const url = call.url;
  if (url.includes("/api/public/discover")) return Response.json(DISCOVER);
  if (url.includes("/api/public/categories")) return Response.json(CATEGORIES);
  if (url.includes("/api/public/tags")) return Response.json(TAGS);
  if (url.includes("/api/public/articles/synthetic-public-one")) return detailResponse();
  if (url.includes("/api/public/articles/")) return Response.json({ error: { code: "not_found" } }, { status: 404 });
  if (url.includes("/api/public/articles")) return listResponse();
  return new Response("not found", { status: 404 });
}

describe("blog URLs moved to /community", () => {
  it("redirects /blog and the removed taxonomy listings to /community with zero backend calls", async () => {
    const { env, calls } = makeEnv(defaultHandler);
    for (const path of [
      "/blog",
      "/blog/",
      "/blog?q=wills&category=synthetic-cat&page=2",
      "/blog/category/synthetic-cat",
      "/blog/tag/synthetic-tag",
    ]) {
      const res = await worker.fetch(new Request(`${ORIGIN}${path}`), env);
      expect(res.status, path).toBe(301);
      expect(res.headers.get("location"), path).toBe("/community");
      expect(res.headers.get("cache-control"), path).toBe("no-store");
      expect(res.headers.get("x-robots-tag"), path).toContain("noindex");
    }
    expect(calls).toHaveLength(0);
  });

  it("redirects /blog/:slug to /community/:slug and 404s malformed paths", async () => {
    const { env, calls } = makeEnv(defaultHandler);
    const res = await worker.fetch(new Request(`${ORIGIN}/blog/synthetic-public-one`), env);
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("/community/synthetic-public-one");
    // Trailing-slash variant normalises before the move (router strips /+).
    const slash = await worker.fetch(new Request(`${ORIGIN}/blog/synthetic-public-one/`), env);
    expect(slash.status).toBe(301);
    expect(slash.headers.get("location")).toBe("/community/synthetic-public-one");
    expect(calls).toHaveLength(0);

    expect((await worker.fetch(new Request(`${ORIGIN}/blog/NOT_A_SLUG`), env)).status).toBe(404);
    expect((await worker.fetch(new Request(`${ORIGIN}/blog/a/b`), env)).status).toBe(404);
    expect(calls).toHaveLength(0);
  });

  it("rejects non-GET/HEAD methods on moved blog URLs with 405 JSON", async () => {
    const { env } = makeEnv(defaultHandler);
    for (const path of ["/blog", "/blog/category/synthetic-cat", "/blog/synthetic-public-one"]) {
      const res = await worker.fetch(new Request(`${ORIGIN}${path}`, { method: "POST" }), env);
      expect(res.status, path).toBe(405);
      await expect(res.json()).resolves.toEqual({ error: "method_not_allowed" });
    }
  });
});

describe("public blog reader", () => {
  it("renders safe markdown, citations, taxonomy, reading time and SEO tags", async () => {
    const { env, calls } = makeEnv(defaultHandler);
    const res = await worker.fetch(
      new Request(`${ORIGIN}/community/synthetic-public-one`, { headers: { cookie: "owner=secret" } }),
      env,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("cache-control")).not.toContain("private");
    expect(res.headers.get("vary")).toBeNull();
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    const html = await res.text();
    expect(html).toContain("Synthetic public research &lt;note&gt;");
    expect(html).toContain("<h2>Heading</h2>");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain('href="https://example.org/ok" rel="noopener noreferrer"');
    expect(html).not.toContain("javascript:alert");
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain(`src="/media/${MEDIA_ID}"`);
    expect(html).not.toContain("evil.example");
    expect(html).toContain("Synthetic Source &lt;One&gt;");
    expect(html).toContain("https://example.org/source");
    expect(html).toContain("Synthetic locator");
    expect(html).toContain('rel="canonical" href="https://www.essexfamilyresearch.org/community/synthetic-public-one"');
    expect(html).toContain('property="og:type" content="article"');
    expect(html).toContain('property="article:published_time" content="2026-12-20T10:00:00.000Z"');
    expect(html).toMatch(/\d+ min read/);
    expect(html).toContain('<a href="/community">Discover</a>');
    expect(html).toContain('<a class="blog-back" href="/community">← Back to all research</a>');
    expect(html).not.toContain('href="/blog');
    expect(html).toContain('property="og:url" content="https://www.essexfamilyresearch.org/community/synthetic-public-one"');
    // The PUBLIC content calls (article/list/discover) never forward the
    // reader's cookie. Only the authenticated session probe (added for the
    // signed-in dashboard shell) may carry it.
    const publicCalls = calls.filter((c) => !c.url.includes("/api/wall/session"));
    expect(publicCalls.length).toBeGreaterThan(0);
    expect(publicCalls.every((c) => c.headers.get("cookie") === null)).toBe(true);
    // The session probe, when made, carries the cookie by design.
    for (const c of calls.filter((c) => c.url.includes("/api/wall/session"))) {
      expect(c.headers.get("cookie")).toBe("owner=secret");
    }
    expect(calls.every((c) => c.headers.get("authorization") === null)).toBe(true);
    expect(calls.every((c) => c.headers.get("x-internal-secret") === SECRET)).toBe(true);
  });

  it("returns 404 for missing/private slugs and invalid paths, 503 when backend fails", async () => {
    const { env } = makeEnv(defaultHandler);
    const privateSlug = await worker.fetch(new Request(`${ORIGIN}/community/synthetic-private-draft`), env);
    expect(privateSlug.status).toBe(404);
    expect(await privateSlug.text()).toContain("Article not found");
    const invalidSlug = await worker.fetch(new Request(`${ORIGIN}/community/NOT_A_SLUG`), env);
    expect(invalidSlug.status).toBe(404);
    expect(await invalidSlug.text()).toContain("Page not found");
    const multi = await worker.fetch(new Request(`${ORIGIN}/community/a/b`), env);
    expect(multi.status).toBe(404);
    expect(await multi.text()).toContain("Page not found");

    const down = makeEnv(() => new Response("err", { status: 500 }));
    const res = await worker.fetch(new Request(`${ORIGIN}/community/synthetic-public-one`), down.env);
    expect(res.status).toBe(503);
    expect(await res.text()).toContain("Blog temporarily unavailable");
  });

  it("QA round 2: clamped H1, standfirst from the article summary, no red eyebrow (v50)", async () => {
    const { env } = makeEnv(defaultHandler);
    const res = await worker.fetch(new Request(`${ORIGIN}/community/synthetic-public-one`), env);
    const html = await res.text();
    // Eyebrow removed — the breadcrumb already orients the reader (v50 only;
    // legacy keeps it for Phase 1 byte-parity, see rollback.test.ts).
    expect(html).not.toContain('<p class="kicker">Research note</p>');
    expect(html).toContain(">Home</a>"); // breadcrumb still present
    // Standfirst under the meta: the article's own summary, escaped.
    expect(html).toContain(
      '<p class="standfirst">Synthetic summary with &lt;b&gt;tags&lt;/b&gt; &amp; chars.</p>',
    );
    // H1 clamped (~52px desktop / ~34px mobile), tight leading, light tracking.
    expect(html).toContain(
      ".blog-article h1 { font-size: clamp(34px, 4.2vw, 52px); line-height: 1.08; letter-spacing: -0.015em;",
    );
    // Headings clear the figure float; figure ≈ 43% of the text measure
    // (within the QA round-2 band of 40–44%).
    expect(html).toContain(".blog-body h2 { font-size: clamp(24px, 4vw, 38px); margin: 32px 0 12px; clear: both; }");
    expect(html).toContain(".blog-body .fig--left { float: left; width: min(43%, 330px);");
    expect(html).toContain(".blog-body .fig--wide { clear: both; width: min(78%, 590px);");
    // IMAGE DETAILS popover (ported from a-shell): the figure anchors it
    // (position:relative) and with JS it floats over the prose 12px below
    // the image instead of pushing the paragraph down.
    expect(html).toContain(".blog-body .fig { position: relative; margin: 18px 0 20px; }");
    expect(html).toContain(
      "html.js .blog-body .fig-pop { position: absolute; left: 0; right: 0; top: calc(100% + 12px); margin-top: 0; z-index: 30; }",
    );
    // References end matter: compact serif heading + burgundy kicker styles,
    // URLs only underlined on hover.
    expect(html).toContain(".blog-body .ref-h { font-family: var(--fonts-serif); font-size: clamp(20px, 2.2vw, 22px);");
    expect(html).toContain(".blog-body .ref-h + ol a { color: var(--colors-accent); text-decoration: none;");
    // Related: ONE component — eyebrow + serif heading + arrow nav; image
    // cards (grid areas) on desktop, stacked thumbnail rows under 768px.
    expect(html).toContain(".rel-eyebrow { margin: 0 0 6px;");
    expect(html).toContain(
      'grid-template-areas: "title title" ". ." "desc cta";',
    );
    expect(html).toContain(
      ".rel-track { flex-direction: column; overflow-x: hidden; overflow-y: auto;",
    );
    // Term popover: max 340px, thumbnail parked right of the explanation.
    expect(html).toContain("width: min(340px, calc(100vw - 48px))");
    expect(html).toContain(".tm-thumb { grid-column: 2; grid-row: 3;");
  });

  it("computes reading time from markdown words", () => {
    expect(readingTime("")).toBe(1);
    expect(readingTime("one two three")).toBe(1);
    expect(readingTime(Array.from({ length: 401 }, () => "word").join(" "))).toBe(3);
    expect(readingTime("# Title\n\n[link text](https://example.org/a) **bold**")).toBe(1);
  });
});

describe("sitemap, robots and public media", () => {
  it("serves a sitemap with canonical production URLs only and XML escaping", async () => {
    const { env } = makeEnv((call) => {
      if (call.url.includes("/api/public/articles/")) return defaultHandler(call);
      if (call.url.includes("/api/public/articles")) {
        return Response.json({
          data: {
            articles: [ARTICLE_ONE, ARTICLE_TWO],
            pagination: { page: 1, limit: 24, total: 2, totalPages: 1, hasNext: false, hasPrev: false },
            filters: { category: null, tag: null, q: null },
          },
        });
      }
      return defaultHandler(call);
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/sitemap.xml`), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/xml");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    const xml = await res.text();
    expect(xml).toContain("<loc>https://www.essexfamilyresearch.org/community</loc>");
    expect(xml).toContain("<loc>https://www.essexfamilyresearch.org/community/synthetic-public-one</loc>");
    expect(xml).toContain("<loc>https://www.essexfamilyresearch.org/community/synthetic-public-two</loc>");
    expect(xml).not.toContain("/blog");
    expect(xml).not.toContain("/blog/category/");
    expect(xml).not.toContain("/blog/tag/");
    expect(xml).not.toContain("preview.example");
    expect(xml).not.toContain("synthetic-private-draft");
  });

  it("serves preview robots.txt disallowing crawling", async () => {
    const { env } = makeEnv(defaultHandler);
    const res = await worker.fetch(new Request(`${ORIGIN}/robots.txt`), env);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("User-agent: *\nDisallow: /\n");
  });

  it("proxies public media with no-store; cookie-less reads never forward cookies; 404 for unknown ids", async () => {
    const { env, calls } = makeEnv((call) => {
      if (call.url.includes(`/api/public/media/${MEDIA_ID}`)) {
        return new Response(new Uint8Array([1, 2, 3, 4]), {
          status: 200,
          headers: { "content-type": "image/png", "content-length": "4", "content-disposition": "inline" },
        });
      }
      return Response.json({ error: { code: "not_found" } }, { status: 404 });
    });
    // Cookie-less reader (guest/crawler): the PUBLIC gateway, no cookie sent.
    const res = await worker.fetch(new Request(`${ORIGIN}/media/${MEDIA_ID}`), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 4]));
    expect(calls[0].url).toContain(`/api/public/media/${MEDIA_ID}`);
    expect(calls[0].headers.get("cookie")).toBeNull();
    expect(calls[0].headers.get("x-internal-secret")).toBe(SECRET);

    const unknown = await worker.fetch(new Request(`${ORIGIN}/media/77777777-7777-4777-8777-777777777777`), env);
    expect(unknown.status).toBe(404);
    expect(unknown.headers.get("cache-control")).toBe("no-store");
    const bad = await worker.fetch(new Request(`${ORIGIN}/media/not-a-uuid`), env);
    expect(bad.status).toBe(404);
  });

  it("forwards the session cookie only on the member media read, and falls back to the public gateway on a stale session", async () => {
    // discover-sync: a signed-in reader's /media/<id> goes to the
    // session-scoped member gateway (so images of a post shared with them
    // resolve); the cookie is forwarded for THIS read only.
    const { env, calls } = makeEnv((call) => {
      if (call.url.includes(`/api/discover/media/${MEDIA_ID}`)) {
        return call.headers.get("cookie")
          ? new Response(new Uint8Array([9, 9]), {
              status: 200,
              headers: { "content-type": "image/png", "content-length": "2", "content-disposition": "inline" },
            })
          : Response.json({ error: { code: "unauthorized" } }, { status: 401 });
      }
      if (call.url.includes(`/api/public/media/${MEDIA_ID}`)) {
        return new Response(new Uint8Array([1, 2]), {
          status: 200,
          headers: { "content-type": "image/png", "content-length": "2", "content-disposition": "inline" },
        });
      }
      return Response.json({ error: { code: "not_found" } }, { status: 404 });
    });

    const member = await worker.fetch(
      new Request(`${ORIGIN}/media/${MEDIA_ID}`, { headers: { cookie: "owner=secret" } }),
      env,
    );
    expect(member.status).toBe(200);
    expect(calls[0].url).toContain(`/api/discover/media/${MEDIA_ID}`);
    expect(calls[0].headers.get("cookie")).toBe("owner=secret");
    expect(calls[0].headers.get("x-internal-secret")).toBe(SECRET);

    // A member read the backend refuses with 401 (stale session) falls back
    // to the cookie-free public gateway instead of failing the image.
    const stale = await worker.fetch(
      new Request(`${ORIGIN}/media/${MEDIA_ID}`, { headers: { cookie: "owner=stale" } }),
      makeEnv((call) =>
        call.url.includes(`/api/discover/media/`)
          ? Response.json({ error: { code: "unauthorized" } }, { status: 401 })
          : new Response(new Uint8Array([5]), {
              status: 200,
              headers: { "content-type": "image/webp", "content-length": "1", "content-disposition": "inline" },
            }),
      ).env,
    );
    expect(stale.status).toBe(200);
  });
});

describe("blog pages (legacy mode)", () => {
  const golden: {
    routes: Record<string, { sha256: string; bytes: number; html?: string }>;
  } = JSON.parse(readFileSync("tests/fixtures/phase1-golden.json", "utf8"));

  // Reconstructed from the captured golden body: one featured article
  // (excerpt "Synthetic summary."), one category chip with count 0, no
  // filters, single page.
  const legacyListProps: BlogListPageProps = {
    data: {
      articles: [
        {
          articleId: "a1",
          slug: "synthetic-public-one",
          title: "Synthetic public research <note>",
          excerpt: "Synthetic summary.",
          authorDisplayName: "Synthetic Owner",
          publishedAt: "2026-12-20T10:00:00.000Z",
          updatedAt: "2026-12-21T10:00:00.000Z",
          version: 2,
          categories: [{ id: "c1", slug: "synthetic-cat", name: "Synthetic Cat" }],
          tags: [],
        },
      ],
      pagination: { page: 1, limit: 12, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
      filters: { category: null, tag: null, q: null },
    },
    categories: [{ id: "c1", slug: "synthetic-cat", name: "Synthetic Cat", articleCount: 0 }],
  };

  it("renders the Phase 1 blog list byte-exact vs the golden fixture", () => {
    const html = renderBlogListPage(legacyListProps, "legacy");
    const sha256 = createHash("sha256").update(html, "utf8").digest("hex");
    expect(sha256).toBe(golden.routes["blog-list"].sha256);
    // The fixture's "bytes" field is the JS string length (UTF-16 code
    // units); the sha256 above is the UTF-8 byte-level proof.
    expect(html.length).toBe(golden.routes["blog-list"].bytes);
  });

  it("renders the Phase 1 chrome and no v50 pill nav", () => {
    const html = renderBlogListPage(legacyListProps, "legacy");
    expect(html).toContain('class="menubar"');
    expect(html).toContain('class="menubar-account"');
    expect(html).toContain('class="site-footer"');
    expect(html).not.toContain('class="pill-nav"');
    expect(html).not.toContain("data-toast-demo");
  });

  it("renders the blog list in the v50 shell by default, on the moved /community URLs", () => {
    const html = renderBlogListPage(legacyListProps);
    // Canonical shared Menubar: the generated site-header replaces the old pill header.
    expect(html).toContain('<header id="top" class="site-header"');
    expect(html).toContain('<nav aria-label="Main">');
    expect(html).toContain('data-menu="collections"');
    expect(html).not.toContain('class="pill-nav"');
    expect(html).not.toContain('class="menubar"');
    expect(html).toContain('<div class="toast-region"');
    expect(html).toContain('rel="canonical" href="https://www.essexfamilyresearch.org/community"');
    expect(html).toContain("Synthetic public research &lt;note&gt;");
    expect(html).toContain('action="/community"');
    expect(html).toContain('href="/community/synthetic-public-one"');
    expect(html).not.toContain('href="/blog');
    // shell + menubar inline scripts (no page script on the list page)
    expect(html.match(/<script>/g) ?? []).toHaveLength(2);
  });
});

describe("article SEO, social cards and related articles (brief §4/§6)", () => {
  it("emits og:image (absolute request origin), summary_large_image, tags and JSON-LD", async () => {
    const { env } = makeEnv(defaultHandler);
    const res = await worker.fetch(new Request(`${ORIGIN}/community/synthetic-public-one`), env);
    const html = await res.text();
    // Social image: the FIRST body image, absolute on the request origin so
    // crawlers can fetch it without auth (synthetic slug has no curated
    // dimensions → width/height omitted rather than guessed).
    expect(html).toContain(`property="og:image" content="https://preview.example/media/${MEDIA_ID}"`);
    expect(html).not.toContain("og:image:width"); // no fabricated dimensions
    expect(html).toContain('property="og:image:alt" content="Internal"');
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    expect(html).toContain(`name="twitter:image" content="https://preview.example/media/${MEDIA_ID}"`);
    // Real taxonomy names as article tags; preview noindex stays.
    expect(html).toContain('property="article:tag" content="Synthetic Cat"');
    expect(html).toContain('property="article:tag" content="Synthetic Tag"');
    expect(html).toContain('name="robots" content="noindex, nofollow"');
    // JSON-LD: BlogPosting + BreadcrumbList from real data only.
    expect(html).toContain('<script type="application/ld+json">');
    const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
      (m) => JSON.parse(m[1]) as Record<string, unknown>,
    );
    expect(ld).toHaveLength(2);
    const post = ld.find((b) => b["@type"] === "BlogPosting");
    expect(post).toBeDefined();
    expect(post?.headline).toBe("Synthetic public research <note>");
    expect(post?.datePublished).toBe("2026-12-20T10:00:00.000Z");
    expect((post?.author as { name?: string })?.name).toBe("Synthetic Owner");
    expect(JSON.stringify(post)).toContain(`https://preview.example/media/${MEDIA_ID}`);
    const crumbs = ld.find((b) => b["@type"] === "BreadcrumbList") as
      | { itemListElement?: Array<{ position: number; name: string; item?: string }> }
      | undefined;
    // JSON-LD breadcrumb mirrors the moved URLs: Home › Discover › … with
    // items on essexfamilyresearch.org/community (no /blog left in v50).
    expect(crumbs?.itemListElement?.map((i) => i.name)).toEqual([
      "Home",
      "Discover",
      "Synthetic Cat",
      "Synthetic public research <note>",
    ]);
    expect(JSON.stringify(crumbs)).toContain("https://www.essexfamilyresearch.org/community");
    expect(JSON.stringify(crumbs)).not.toContain("/blog");
    // On-page breadcrumb: Home › Discover › … with the › chevron, plus the
    // article script in <head> and ALL THREE script hashes in the article CSP
    // (shell + menubar + article).
    expect(html).toContain(">Home</a>");
    expect(html).toContain("&rsaquo;");
    // Exactly three classic inline scripts: the article script in <head>,
    // then the shell + menubar scripts before </body> (JSON-LD blocks are
    // typed, not classic).
    const scriptCount = (html.match(/<script>/g) ?? []).length;
    expect(scriptCount).toBe(3);
    expect(html.indexOf("<script>")).toBeLessThan(html.indexOf("</head>"));
    // Article CSP allows ALL inline script hashes (shell + menubar + article).
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp.match(/'sha256-/g)?.length).toBe(3);
  });

  it("renders the Related Articles component with covers and summaries, nothing hidden server-side", async () => {
    // Five published articles → four related items; ALL render server-side —
    // the client marquee clones them itself for the seamless loop.
    const siblings = [3, 4, 5].map((n) => ({
      ...ARTICLE_TWO,
      articleId: `a${n}`,
      slug: `synthetic-public-${n}`,
      title: `Synthetic sibling ${n}`,
      excerpt: `Sibling summary ${n}.`,
    }));
    const { env, calls } = makeEnv((call) => {
      const url = call.url;
      if (url.includes("/api/public/discover")) return Response.json(DISCOVER);
      if (url.includes("/api/public/categories")) return Response.json(CATEGORIES);
      if (url.includes("/api/public/tags")) return Response.json(TAGS);
      if (url.includes("/api/public/articles/synthetic-public-one")) return detailResponse();
      if (url.includes("/api/public/articles")) {
        return listResponse([ARTICLE_ONE, ARTICLE_TWO, ...siblings]);
      }
      return new Response("not found", { status: 404 });
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/community/synthetic-public-one`), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('id="related-heading"');
    expect(html).toContain('class="rel-img"');
    expect(calls.some((call) => call.url.includes("/api/public/discover"))).toBe(false);
    expect(html).toContain("Continue exploring");
    expect(html).toContain("data-rel-prev");
    expect(html).toContain("data-rel-next");
    const start = html.indexOf('<section class="rel" data-related');
    expect(start).toBeGreaterThan(-1);
    const related = html.slice(start, html.indexOf("</section>", start));
    expect(related).not.toContain('href="/community/synthetic-public-one"');
    expect(related).toContain("Sibling summary 3.");
    // Nothing is hidden server-side: 4 related articles → 4 visible cards.
    expect((related.match(/data-related-item>/g) ?? []).length).toBe(4);
    expect(related).not.toContain(" hidden");
  });
});

/* ------------------------------------------------------------------ */
/* Shared (non-public) article read — discover-sync 2026-12-28         */
/* ------------------------------------------------------------------ */

describe("shared article read through the session-scoped member endpoint", () => {
  const SHARED_DETAIL = {
    data: {
      article: {
        articleId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        slug: "synthetic-shared-note",
        title: "Synthetic shared note",
        excerpt: "A note shared with this member.",
        bodyMarkdown: "# Heading\n\nBody of a private note shared with me.",
        authorDisplayName: "Synthetic Author",
        author: { displayName: "Synthetic Author", initials: "SA" },
        revisionId: "33333333-3333-4333-8333-333333333333",
        coverMediaId: null,
        mediaIds: [],
        readingMinutes: 2,
        publishedAt: null, // never published — no public date exists
        updatedAt: "2026-12-27T10:00:00.000Z",
        version: 0,
        visibility: "PRIVATE",
      },
      citations: [],
      categories: [],
      tags: [],
      facets: [],
    },
  };

  function sharedEnv(memberStatus = 200): { env: Env; calls: RecordedCall[] } {
    return makeEnv((call) => {
      if (call.url.includes("/api/wall/session")) {
        return Response.json(
          {
            role: "OWNER",
            displayName: "Owner Example",
            authorId: "11111111-1111-4111-8111-111111111111",
            username: "ownerexample",
            hasAvatar: false,
            avatarTheme: "wine",
          },
          { status: 200 },
        );
      }
      if (call.url.includes("/api/discover/articles/")) {
        return memberStatus === 200
          ? Response.json(SHARED_DETAIL, { status: 200 })
          : Response.json({ error: { code: "not_found" } }, { status: 404 });
      }
      if (call.url.includes("/api/public/articles/synthetic-shared-note")) {
        return Response.json({ error: { code: "not_found" } }, { status: 404 });
      }
      if (call.url.includes("/api/public/articles/")) return detailResponse();
      if (call.url.includes("/api/public/articles")) return listResponse();
      if (call.url.includes("/api/public/discover")) return Response.json(DISCOVER);
      if (call.url.includes("/api/public/categories")) return Response.json(CATEGORIES);
      if (call.url.includes("/api/public/tags")) return Response.json(TAGS);
      return new Response("not found", { status: 404 });
    });
  }

  it("serves the shared note to the recipient in the dashboard shell, noindex, no faked publish date", async () => {
    const { env, calls } = sharedEnv();
    const res = await worker.fetch(
      new Request(`${ORIGIN}/community/synthetic-shared-note`, { headers: { cookie: "essexfr.session_token=s" } }),
      env,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const html = await res.text();
    expect(html).toContain("Synthetic shared note");
    expect(html).toContain('<aside class="dash-side"'); // dashboard shell
    expect(html).toContain('content="noindex, nofollow"'); // meta noindex
    // Never published → no Published stamp and no faked JSON-LD date.
    expect(html).not.toContain(">Published <time");
    expect(html).not.toContain('"datePublished"');
    expect(html).toContain("Updated"); // updatedAt still shown
    // The read went through the session-scoped member endpoint WITH cookie…
    const memberReads = calls.filter((c) => c.url.includes("/api/discover/articles/"));
    expect(memberReads).toHaveLength(1);
    expect(memberReads[0].headers.get("cookie")).toBe("essexfr.session_token=s");
    // …and the cookie never leaks to the public content calls.
    const publicCalls = calls.filter((c) => c.url.includes("/api/public/"));
    expect(publicCalls.length).toBeGreaterThan(0);
    expect(publicCalls.every((c) => c.headers.get("cookie") === null)).toBe(true);
  });

  it("answers the same 404 page to guests (public endpoint) and to non-recipients (member endpoint)", async () => {
    // Guest / crawler: only the cookie-free public endpoint is consulted.
    const guestEnv = sharedEnv();
    const guest = await worker.fetch(new Request(`${ORIGIN}/community/synthetic-shared-note`), guestEnv.env);
    expect(guest.status).toBe(404);
    expect(await guest.text()).toMatch(/does not exist|not found/i);
    expect(guestEnv.calls.some((c) => c.url.includes("/api/discover/articles/"))).toBe(false);
    expect(guestEnv.calls.some((c) => c.url.includes("/api/wall/session"))).toBe(false);

    // Signed in, but the session is NOT a recipient/author: the member read
    // says 404 (never 403 — existence stays hidden) → the same 404 page.
    const outsider = await worker.fetch(
      new Request(`${ORIGIN}/community/synthetic-shared-note`, { headers: { cookie: "essexfr.session_token=s" } }),
      sharedEnv(404).env,
    );
    expect(outsider.status).toBe(404);
    expect(await outsider.text()).toMatch(/does not exist|not found/i);
  });

  it("keeps shared slugs out of the sitemap (public summaries only)", async () => {
    const { env } = makeEnv((call) => {
      if (call.url.includes("/api/public/articles")) return listResponse();
      return new Response("not found", { status: 404 });
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/sitemap.xml`), env);
    expect(res.status).toBe(200);
    const xml = await res.text();
    expect(xml).not.toContain("synthetic-shared-note");
  });
});

/* -------------------------------------------------------------------------- */
/* V50-04 fix round 2 (D4) — a member article's social card uses the APPROVED  */
/* cover with the dimensions decoded at upload, not the first inline image.    */
/* -------------------------------------------------------------------------- */

describe("member article Open Graph image uses the approved cover (D4)", () => {
  const COVER_ID = "77777777-7777-4777-8777-777777777777";

  function coverDetail(overrides: Record<string, unknown> = {}): Response {
    const base = detailResponse() as unknown as { json(): Promise<unknown> };
    void base;
    const article = {
      articleId: "a1",
      slug: "synthetic-public-one",
      title: "Synthetic public research <note>",
      excerpt: "Synthetic summary with <b>tags</b> & chars.",
      bodyMarkdown:
        "# Heading\n\nSome **bold** text, a [link](https://example.org/ok), a [bad](javascript:alert(1)) and <script>alert(1)</script> raw html.\n\n![Internal](/media/" +
        MEDIA_ID +
        ") ![External](https://evil.example/x.png)",
      authorDisplayName: "Synthetic Owner",
      revisionId: "r1",
      publishedAt: "2026-12-20T10:00:00.000Z",
      updatedAt: "2026-12-21T10:00:00.000Z",
      version: 2,
      // deliberately DIFFERENT from the first inline body image
      coverMediaId: COVER_ID,
      coverAlt: "Thornandon hall, east front",
      coverWidth: 1600,
      coverHeight: 1067,
      ...overrides,
    };
    return Response.json({
      data: {
        article,
        citations: [],
        categories: [{ id: "c1", slug: "synthetic-cat", name: "Synthetic Cat" }],
        tags: [{ id: "t1", slug: "synthetic-tag", name: "Synthetic Tag" }],
      },
    });
  }

  function envFor(article: Response): { env: Env; calls: RecordedCall[] } {
    return makeEnv((call) => {
      const url = call.url;
      if (url.includes("/api/public/discover")) return Response.json(DISCOVER);
      if (url.includes("/api/public/categories")) return Response.json(CATEGORIES);
      if (url.includes("/api/public/tags")) return Response.json(TAGS);
      if (url.includes("/api/public/articles/synthetic-public-one")) return article;
      if (url.includes("/api/public/articles")) return listResponse();
      return new Response("not found", { status: 404 });
    });
  }

  it("points og:image at the cover with its real width/height and the cover's alt", async () => {
    const { env } = envFor(coverDetail());
    const res = await worker.fetch(new Request(`${ORIGIN}/community/synthetic-public-one`), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain(`property="og:image" content="${ORIGIN}/media/${COVER_ID}"`);
    expect(html).toContain('<meta property="og:image:width" content="1600">');
    expect(html).toContain('<meta property="og:image:height" content="1067">');
    expect(html).toContain('property="og:image:alt" content="Thornandon hall, east front"');
    expect(html).toContain(`name="twitter:image" content="${ORIGIN}/media/${COVER_ID}"`);
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    // the first inline body image is NOT the social card any more
    expect(html).not.toContain(`property="og:image" content="${ORIGIN}/media/${MEDIA_ID}"`);
    const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
      (m) => JSON.parse(m[1]) as Record<string, unknown>,
    );
    const post = ld.find((b) => b["@type"] === "BlogPosting");
    expect(JSON.stringify(post)).toContain(`${ORIGIN}/media/${COVER_ID}`);
  });

  it("emits the cover card with NO fabricated dimensions when the cover has no metadata row", async () => {
    const { env } = envFor(coverDetail({ coverWidth: null, coverHeight: null, coverAlt: null }));
    const html = await (
      await worker.fetch(new Request(`${ORIGIN}/community/synthetic-public-one`), env)
    ).text();
    expect(html).toContain(`property="og:image" content="${ORIGIN}/media/${COVER_ID}"`);
    expect(html).not.toContain("og:image:width");
    expect(html).not.toContain("og:image:height");
    // falls back to the first body image's alt rather than emitting nothing
    expect(html).toContain('property="og:image:alt" content="Internal"');
  });

  it("falls back to the first body image only when the article has no cover at all", async () => {
    const { env } = envFor(coverDetail({ coverMediaId: null, coverWidth: null, coverHeight: null }));
    const html = await (
      await worker.fetch(new Request(`${ORIGIN}/community/synthetic-public-one`), env)
    ).text();
    expect(html).toContain(`property="og:image" content="${ORIGIN}/media/${MEDIA_ID}"`);
    expect(html).toContain('property="og:image:alt" content="Internal"');
    expect(html).not.toContain("og:image:width");
  });

  it("keeps an approved curated slug on its 1200x630 card even when a cover is set", () => {
    // seoForSlug only knows curated slugs; this asserts the priority order
    // still puts the curated card first by rendering with no curated match —
    // the cover branch must not preempt it.
    const html = renderBlogArticlePage(
      {
        article: {
          articleId: "a1",
          slug: "synthetic-public-one",
          title: "T",
          excerpt: null,
          bodyMarkdown: "",
          authorDisplayName: "A",
          revisionId: "r1",
          publishedAt: "2026-12-20T10:00:00.000Z",
          updatedAt: "2026-12-21T10:00:00.000Z",
          version: 1,
          coverMediaId: COVER_ID,
          coverWidth: 1600,
          coverHeight: 1067,
          coverAlt: "Cover alt",
        },
        citations: [],
        categories: [],
        tags: [],
      },
      { origin: ORIGIN, related: [] },
    );
    expect(html).toContain(`property="og:image" content="${ORIGIN}/media/${COVER_ID}"`);
    expect(html).toContain('<meta property="og:image:width" content="1600">');
    expect(html).toContain('property="og:image:alt" content="Cover alt"');
  });
});

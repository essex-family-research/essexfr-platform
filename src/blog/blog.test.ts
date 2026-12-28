import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import worker from "../index";
import type { Env } from "../env";
import { readingTime, renderBlogListPage, type BlogListPageProps } from "./pages";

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

describe("public blog listing", () => {
  it("renders hero, featured, latest cards, category chips and search without forwarding reader cookies", async () => {
    const { env, calls } = makeEnv(defaultHandler);
    const res = await worker.fetch(
      new Request(`${ORIGIN}/blog`, { headers: { cookie: "essexfr.session_token=owner-secret", authorization: "Bearer leak" } }),
      env,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("cache-control")).not.toContain("private");
    expect(res.headers.get("vary")).toBeNull();
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    expect(res.headers.get("content-security-policy")).toContain("script-src 'sha256-");
    const html = await res.text();
    expect(html).toContain("Research notes from the Essex archive");
    expect(html).toContain("Featured research");
    expect(html).toContain("Latest research");
    expect(html).toContain("Synthetic public research &lt;note&gt;");
    expect(html).toContain('href="/blog/synthetic-public-one"');
    expect(html).toContain('href="/blog/category/synthetic-cat"');
    expect(html).toContain('action="/blog"');
    expect(html).toContain('name="robots" content="noindex, nofollow"');
    expect(html).toContain('rel="canonical" href="https://www.essexfamilyresearch.org/blog"');
    expect(html).toContain('property="og:url" content="https://www.essexfamilyresearch.org/blog"');
    expect(html).not.toContain("preview.example");
    // No reader credentials forwarded to the backend.
    for (const call of calls) {
      expect(call.headers.get("cookie")).toBeNull();
      expect(call.headers.get("authorization")).toBeNull();
      expect(call.headers.get("x-internal-secret")).toBe(SECRET);
    }
  });

  it("routes category and tag views, marks the active chip and sets canonical", async () => {
    const calls: string[] = [];
    const { env } = makeEnv((call) => {
      calls.push(call.url);
      return defaultHandler(call);
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/blog/category/synthetic-cat`), env);
    expect(res.status).toBe(200);
    const articlesUrl = calls.find((u) => u.includes("/api/public/articles")) ?? "";
    expect(articlesUrl).toContain("category=synthetic-cat");
    const html = await res.text();
    expect(html).toContain('aria-current="page">Synthetic Cat');
    expect(html).toContain('rel="canonical" href="https://www.essexfamilyresearch.org/blog/category/synthetic-cat"');

    calls.length = 0;
    const tag = await worker.fetch(new Request(`${ORIGIN}/blog/tag/synthetic-tag`), env);
    expect(tag.status).toBe(200);
    expect(calls.find((u) => u.includes("/api/public/articles")) ?? "").toContain("tag=synthetic-tag");
    const tagHtml = await tag.text();
    expect(tagHtml).toContain("Synthetic Tag");
    expect(tagHtml).toContain('rel="canonical" href="https://www.essexfamilyresearch.org/blog/tag/synthetic-tag"');
    const bad = await worker.fetch(new Request(`${ORIGIN}/blog/category/NOT_A_SLUG`), env);
    expect(bad.status).toBe(404);
  });

  it("passes search and pagination parameters through and builds preserved links", async () => {
    let lastUrl = "";
    const { env } = makeEnv((call) => {
      if (call.url.includes("/api/public/articles")) {
        lastUrl = call.url;
        return Response.json({
          data: {
            articles: [ARTICLE_ONE],
            pagination: { page: 2, limit: 12, total: 25, totalPages: 3, hasNext: true, hasPrev: true },
            filters: { category: "synthetic-cat", tag: null, q: "wills" },
          },
        });
      }
      return defaultHandler(call);
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/blog?q=wills&category=synthetic-cat&page=2`), env);
    expect(res.status).toBe(200);
    expect(lastUrl).toContain("q=wills");
    expect(lastUrl).toContain("category=synthetic-cat");
    expect(lastUrl).toContain("page=2");
    const html = await res.text();
    expect(html).not.toContain("Featured research");
    expect(html).toContain("Page 2 of 3");
    expect(html).toContain("rel=\"next\" href=\"/blog?page=3&amp;category=synthetic-cat&amp;q=wills\"");
    expect(html).toContain("rel=\"prev\" href=\"/blog?category=synthetic-cat&amp;q=wills\"");
    expect(html).toContain("Results for search “wills”");
  });

  it("shows an honest empty state and fails closed with 503 when the backend is unavailable", async () => {
    const empty = makeEnv((call) => {
      if (call.url.includes("/api/public/articles")) return listResponse([], { total: 0, totalPages: 0 });
      return defaultHandler(call);
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/blog`), empty.env);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("No published research matches this view yet.");

    const down = makeEnv(() => {
      throw new Error("down");
    });
    const res2 = await worker.fetch(new Request(`${ORIGIN}/blog`), down.env);
    expect(res2.status).toBe(503);
    expect(res2.headers.get("cache-control")).toBe("no-store");
    expect(await res2.text()).toContain("Blog temporarily unavailable");

    const noEnv = await worker.fetch(new Request(`${ORIGIN}/blog`));
    expect(noEnv.status).toBe(503);
  });
});

describe("public blog reader", () => {
  it("renders safe markdown, citations, taxonomy, reading time and SEO tags", async () => {
    const { env, calls } = makeEnv(defaultHandler);
    const res = await worker.fetch(
      new Request(`${ORIGIN}/blog/synthetic-public-one`, { headers: { cookie: "owner=secret" } }),
      env,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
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
    expect(html).toContain('rel="canonical" href="https://www.essexfamilyresearch.org/blog/synthetic-public-one"');
    expect(html).toContain('property="og:type" content="article"');
    expect(html).toContain('property="article:published_time" content="2026-12-20T10:00:00.000Z"');
    expect(html).toMatch(/\d+ min read/);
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
  });

  it("returns 404 for missing/private slugs and invalid paths, 503 when backend fails", async () => {
    const { env } = makeEnv(defaultHandler);
    const privateSlug = await worker.fetch(new Request(`${ORIGIN}/blog/synthetic-private-draft`), env);
    expect(privateSlug.status).toBe(404);
    expect(await privateSlug.text()).toContain("Article not found");
    expect((await worker.fetch(new Request(`${ORIGIN}/blog/NOT_A_SLUG`), env)).status).toBe(404);
    expect((await worker.fetch(new Request(`${ORIGIN}/blog/a/b`), env)).status).toBe(404);

    const down = makeEnv(() => new Response("err", { status: 500 }));
    const res = await worker.fetch(new Request(`${ORIGIN}/blog/synthetic-public-one`), down.env);
    expect(res.status).toBe(503);
    expect(await res.text()).toContain("Blog temporarily unavailable");
  });

  it("QA round 2: clamped H1, standfirst from the article summary, no red eyebrow (v50)", async () => {
    const { env } = makeEnv(defaultHandler);
    const res = await worker.fetch(new Request(`${ORIGIN}/blog/synthetic-public-one`), env);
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
    // References end matter: compact serif heading + burgundy kicker styles,
    // URLs only underlined on hover.
    expect(html).toContain(".blog-body .ref-h { font-family: var(--fonts-serif); font-size: clamp(20px, 2.2vw, 22px);");
    expect(html).toContain(".blog-body .ref-h + ol a { color: var(--colors-accent); text-decoration: none;");
    // Related: 3 columns, 56px round thumbs, 2-line titles, hover lift.
    expect(html).toContain("grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }");
    expect(html).toContain(".rel-thumb { width: 56px; height: 56px; border-radius: 50%;");
    expect(html).toContain(".rel-item a:hover { transform: translateY(-2px);");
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
    expect(xml).toContain("<loc>https://www.essexfamilyresearch.org/blog</loc>");
    expect(xml).toContain("<loc>https://www.essexfamilyresearch.org/blog/synthetic-public-one</loc>");
    expect(xml).toContain("<loc>https://www.essexfamilyresearch.org/blog/synthetic-public-two</loc>");
    expect(xml).toContain("<loc>https://www.essexfamilyresearch.org/blog/category/synthetic-cat</loc>");
    expect(xml).toContain("<loc>https://www.essexfamilyresearch.org/blog/tag/synthetic-tag</loc>");
    expect(xml).not.toContain("preview.example");
    expect(xml).not.toContain("synthetic-private-draft");
  });

  it("serves preview robots.txt disallowing crawling", async () => {
    const { env } = makeEnv(defaultHandler);
    const res = await worker.fetch(new Request(`${ORIGIN}/robots.txt`), env);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("User-agent: *\nDisallow: /\n");
  });

  it("proxies public media with no-store and no reader cookies; 404 for unknown ids", async () => {
    const { env, calls } = makeEnv((call) => {
      if (call.url.includes(`/api/public/media/${MEDIA_ID}`)) {
        return new Response(new Uint8Array([1, 2, 3, 4]), {
          status: 200,
          headers: { "content-type": "image/png", "content-length": "4", "content-disposition": "inline" },
        });
      }
      return Response.json({ error: { code: "not_found" } }, { status: 404 });
    });
    const res = await worker.fetch(
      new Request(`${ORIGIN}/media/${MEDIA_ID}`, { headers: { cookie: "owner=secret" } }),
      env,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 4]));
    expect(calls[0].headers.get("cookie")).toBeNull();
    expect(calls[0].headers.get("x-internal-secret")).toBe(SECRET);

    const unknown = await worker.fetch(new Request(`${ORIGIN}/media/77777777-7777-4777-8777-777777777777`), env);
    expect(unknown.status).toBe(404);
    expect(unknown.headers.get("cache-control")).toBe("no-store");
    const bad = await worker.fetch(new Request(`${ORIGIN}/media/not-a-uuid`), env);
    expect(bad.status).toBe(404);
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

  it("renders the blog list in the v50 shell by default", () => {
    const html = renderBlogListPage(legacyListProps);
    expect(html).toContain('class="pill-nav"');
    expect(html).toContain('data-mega-button="collections"');
    expect(html).not.toContain('class="menubar"');
    expect(html).toContain('<div class="toast-region"');
    expect(html).toContain('rel="canonical" href="https://www.essexfamilyresearch.org/blog"');
    expect(html).toContain("Synthetic public research &lt;note&gt;");
    expect(html).toContain('action="/blog"');
    expect(html.match(/<script>/g) ?? []).toHaveLength(1);
  });
});

describe("article SEO, social cards and related articles (brief §4/§6)", () => {
  it("emits og:image (absolute request origin), summary_large_image, tags and JSON-LD", async () => {
    const { env } = makeEnv(defaultHandler);
    const res = await worker.fetch(new Request(`${ORIGIN}/blog/synthetic-public-one`), env);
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
    expect(crumbs?.itemListElement?.map((i) => i.name)).toEqual([
      "Home",
      "Blog",
      "Synthetic Cat",
      "Synthetic public research <note>",
    ]);
    // On-page breadcrumb: Home › Blog › … with the › chevron, plus the
    // article script in <head> and BOTH script hashes in the article CSP.
    expect(html).toContain(">Home</a>");
    expect(html).toContain("&rsaquo;");
    // Exactly two classic inline scripts: the article script in <head> and
    // the shell script before </body> (JSON-LD blocks are typed, not classic).
    const scriptCount = (html.match(/<script>/g) ?? []).length;
    expect(scriptCount).toBe(2);
    expect(html.indexOf("<script>")).toBeLessThan(html.indexOf("</head>"));
    // Article CSP allows BOTH inline script hashes (shell + article).
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp.match(/'sha256-/g)?.length).toBe(2);
  });

  it("renders a Related Articles block of the other articles with covers, first 3 visible", async () => {
    // Five published articles → four related items; the server shows the
    // first 3 and hides the rest for the client rotation window.
    const siblings = [3, 4, 5].map((n) => ({
      ...ARTICLE_TWO,
      articleId: `a${n}`,
      slug: `synthetic-public-${n}`,
      title: `Synthetic sibling ${n}`,
    }));
    const { env } = makeEnv((call) => {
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
    const res = await worker.fetch(new Request(`${ORIGIN}/blog/synthetic-public-one`), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('id="related-heading"');
    expect(html).toContain('class="rel-thumb"');
    const related = html.slice(html.indexOf('<section class="blog-section-card" data-related'));
    expect(related).not.toContain('href="/blog/synthetic-public-one"');
    const shown = (related.match(/data-related-item>/g) ?? []).length;
    const hidden = (related.match(/data-related-item hidden>/g) ?? []).length;
    expect(shown).toBe(3);
    expect(hidden).toBe(1);
  });
});

// Phase 1 rollback proof (spec V501-R8): with V50_SHELL=off, "/",
// "/design-system", "/blog*" and "/wall*" render exactly as main 313f043.
// The golden fixture was captured from 313f043 BEFORE any V50-01 edit; this
// test re-renders every captured route through worker.fetch and compares
// status, Location and body SHA-256 / byte length (plus full HTML where the
// fixture stored it).

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import worker from "../index";
import type { Env } from "../env";

const ORIGIN = "https://preview.example";
const SECRET = "platform-test-internal-secret-0123456789";
const OWNER = {
  authorId: "11111111-1111-4111-8111-111111111111",
  displayName: "Michael Sample",
  role: "OWNER",
  biography: null,
  hasAvatar: false,
};
const ARTICLE_ID = "22222222-2222-4222-8222-222222222222";
const REV_ID = "33333333-3333-4333-8333-333333333333";

interface GoldenRoute {
  status: number;
  location?: string | null;
  sha256?: string;
  bytes?: number;
  html?: string;
}
const golden = JSON.parse(readFileSync("tests/fixtures/phase1-golden.json", "utf8")) as {
  capturedFromSha: string;
  routes: Record<string, GoldenRoute>;
};

type Handler = (url: string) => Response;
function envWith(handler: Handler, flag: "off" | "on" = "off"): Env {
  return {
    EDITORIAL_STUDIO: {
      fetch: async (input: RequestInfo | URL) => handler((input as Request).url),
    } as unknown as Fetcher,
    INTERNAL_BINDING_SECRET: SECRET,
    V50_SHELL: flag,
  };
}
function okSession(url: string): Response | null {
  if (url.endsWith("/api/wall/me")) return Response.json({ owner: OWNER }, { status: 200 });
  return null;
}
const WALL_ARTICLES = {
  tab: "all",
  items: [
    {
      articleId: "a1",
      slug: "sample-public",
      title: "A public sample research note",
      status: "PUBLISHED",
      visibility: "PUBLIC",
      createdAt: "2026-12-20T10:00:00.000Z",
      updatedAt: "2026-12-21T10:00:00.000Z",
      publishedAt: "2026-12-21T10:00:00.000Z",
      revisionNo: 2,
      approved: true,
      integrityError: false,
    },
  ],
  counts: { all: 1, published: 1, private: 0, drafts: 0, pending: 0, integrityErrors: 0 },
};
const BLOG_ARTICLE = {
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
};
const DETAIL = {
  article: {
    articleId: ARTICLE_ID,
    slug: "synthetic-detail",
    status: "DRAFT",
    visibility: "PRIVATE",
    approvedRevisionId: null,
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
      body_markdown: "# Heading\n\nSome **bold** text.",
      content_hash: "a".repeat(64),
      private_notes: null,
      created_at: "2026-12-26T00:00:00.000Z",
    },
  ],
  citations: [],
  reviews: [],
  provenance: [],
  media: [],
  taxonomy: { categories: [], tags: [] },
  publication: null,
};

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

const noBackend: Env = { V50_SHELL: "off" };
const authWall = envWith(
  (url) =>
    okSession(url) ??
    (url.includes("/api/wall/articles")
      ? Response.json(WALL_ARTICLES, { status: 200 })
      : Response.json({ error: "not_found" }, { status: 404 })),
);
const authDetail = envWith(
  (url) =>
    okSession(url) ??
    (url.includes(`/api/research/articles/${ARTICLE_ID}`)
      ? Response.json({ data: DETAIL }, { status: 200 })
      : Response.json({ error: "not_found" }, { status: 404 })),
);
const anon = envWith(() => Response.json({ error: "unauthorized" }, { status: 401 }));
const forbidden = envWith(() => Response.json({ error: "forbidden" }, { status: 403 }));
const unavailable = envWith(() => Response.json({ error: "boom" }, { status: 500 }));
const BLOG_DETAIL = {
  article: {
    articleId: "a1",
    slug: "synthetic-public-one",
    title: "Synthetic public research <note>",
    excerpt: "Synthetic summary with <b>tags</b> & chars.",
    bodyMarkdown:
      "# Heading\n\nSome **bold** text, a [link](https://example.org/ok), a [bad](javascript:alert(1)) and <script>alert(1)</script> raw html.\n\n![Internal](/media/" +
      "66666666-6666-4666-8666-666666666666" +
      ") ![External](https://evil.example/x.png)",
    authorDisplayName: "Synthetic Owner",
    revisionId: "r1",
    publishedAt: "2026-12-20T10:00:00.000Z",
    updatedAt: "2026-12-21T10:00:00.000Z",
    version: 2,
  },
  citations: [
    { citationId: "cit1", sourceTitle: "Synthetic Source <One>", sourceUrl: "https://example.org/source", locator: null, ordinal: 1 },
    { citationId: "cit2", sourceTitle: "Synthetic Source Two", sourceUrl: null, locator: "Synthetic locator", ordinal: 2 },
  ],
  categories: [{ id: "c1", slug: "synthetic-cat", name: "Synthetic Cat" }],
  tags: [{ id: "t1", slug: "synthetic-tag", name: "Synthetic Tag" }],
};
const blog = envWith((url) => {
  if (url.includes("/api/public/articles/synthetic-public-one")) return Response.json({ data: BLOG_DETAIL }, { status: 200 });
  if (url.includes("/api/public/articles"))
    return Response.json(
      {
        data: {
          articles: [BLOG_ARTICLE],
          pagination: { page: 1, limit: 12, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
          filters: { category: null, tag: null, q: null },
        },
      },
      { status: 200 },
    );
  if (url.includes("/api/public/categories"))
    return Response.json({ data: { categories: [{ id: "c1", slug: "synthetic-cat", name: "Synthetic Cat" }] } }, { status: 200 });
  if (url.includes("/api/public/tags")) return Response.json({ data: { tags: [] } }, { status: 200 });
  return Response.json({ error: "not_found" }, { status: 404 });
});

const CASES: Array<[key: string, path: string, env: Env]> = [
  ["showcase", "/", noBackend],
  ["design-system", "/design-system", noBackend],
  ["health", "/health", noBackend],
  ["community-phase1", "/community", noBackend],
  ["blog-list", "/blog", blog],
  ["blog-article", "/blog/synthetic-public-one", blog],
  ["wall-login", "/wall/login", anon],
  ["wall-login-notice", "/wall/login?setup=ok", anon],
  ["wall-setup", "/wall/setup?token=abcdefghijklmnopqrstuvwxyz0123456789", noBackend],
  ["wall-setup-invalid", "/wall/setup", noBackend],
  ["wall-anon-redirect", "/wall", anon],
  ["wall-authed", "/wall", authWall],
  ["wall-forbidden", "/wall", forbidden],
  ["wall-unavailable", "/wall", unavailable],
  ["wall-unconfigured", "/wall", noBackend],
  ["wall-new-draft", "/wall/articles/new", authWall],
  ["wall-import", "/wall/import", authWall],
  ["wall-article-detail", `/wall/articles/${ARTICLE_ID}`, authDetail],
  ["wall-article-notfound", "/wall/articles/99999999-9999-4999-8999-999999999999", authWall],
];

describe("V50_SHELL=off restores Phase 1 rendering", () => {
  for (const [key, path, env] of CASES) {
    it(`${key} (${path}) matches the 313f043 golden output`, async () => {
      const g = golden.routes[key];
      expect(g, `golden route ${key} exists`).toBeDefined();
      const res = await worker.fetch(new Request(`${ORIGIN}${path}`), env);
      const text = await res.text();
      expect(res.status).toBe(g.status);
      expect(res.headers.get("location")).toBe(g.location ?? null);
      if (g.sha256) {
        expect(text.length).toBe(g.bytes);
        expect(sha256(text)).toBe(g.sha256);
      }
      if (g.html !== undefined) {
        expect(text).toBe(g.html);
      }
    });
  }

  it("keeps the Phase 1 CSP hash and noindex on legacy HTML", async () => {
    const res = await worker.fetch(new Request(`${ORIGIN}/wall/login`), anon);
    expect(res.headers.get("content-security-policy")).toContain(
      "script-src 'sha256-LuVRGmJs5/sUJqUt/rgc0ypG8BOORAkgtJ1VCzMgi28='",
    );
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    const res2 = await worker.fetch(new Request(`${ORIGIN}/blog`), blog);
    expect(res2.headers.get("content-security-policy")).toContain("sha256-LuVRGmJs5/sUJqUt/rgc0ypG8BOORAkgtJ1VCzMgi28=");
  });

  it("treats false and 0 like off, and leaves /community* a Phase 1 JSON 404", async () => {
    for (const flag of ["off", "OFF", " false ", "0"]) {
      const env: Env = { ...noBackend, V50_SHELL: flag };
      const res = await worker.fetch(new Request(`${ORIGIN}/`), env);
      expect(sha256(await res.text())).toBe(golden.routes.showcase.sha256);
      const community = await worker.fetch(new Request(`${ORIGIN}/community`), env);
      expect(community.status).toBe(404);
      expect(community.headers.get("content-type")).toContain("application/json");
      const deeper = await worker.fetch(new Request(`${ORIGIN}/community/partners`), env);
      expect(deeper.status).toBe(404);
    }
  });
});

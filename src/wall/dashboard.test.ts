// V50-02 owner "My research" dashboard (spec V502-R10, R12, R13) and the
// V50-02 backend clients (design §3.5: /api/wall/summary + cursor
// /api/wall/articles). Rendered-page assertions read the whole document
// (shell included); CSS hygiene assertions read WALL_DASHBOARD_CSS alone.
// The legacy Phase 1 golden bytes live in wall.test.ts — run it too.

import { describe, expect, it } from "vitest";
import type { Env } from "../env";
import {
  fetchWallPage,
  fetchWallSummary,
  WALL_TABS,
  type ArticleDetail,
  type WallArticle,
  type WallOwnerSummary,
  type WallSummary,
} from "./backend";
import {
  renderArticleDetailPage,
  renderWallDashboardPage,
  WALL_DASHBOARD_CSS,
  type WallDashboardData,
} from "./pages";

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
  displayName: "Michael Sample",
  role: "OWNER",
  biography: null,
  hasAvatar: false,
  username: "ownerexample",
  avatarTheme: "wine",
};

const SUMMARY: WallSummary = { all: 7, published: 3, private: 2, drafts: 1, pending: 1, integrityErrors: 0 };

const PUBLIC_COVER_ID = "66666666-6666-4666-8666-666666666666";
const PRIVATE_COVER_ID = "77777777-7777-4777-8777-777777777777";

function article(overrides: Partial<WallArticle> = {}): WallArticle {
  return {
    articleId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    slug: "sample-research-note",
    title: "A sample research note",
    status: "DRAFT",
    visibility: "PRIVATE",
    createdAt: "2026-12-20T10:00:00.000Z",
    updatedAt: "2026-12-21T10:00:00.000Z",
    publishedAt: null,
    revisionNo: 1,
    approved: false,
    integrityError: false,
    ...overrides,
  };
}

function data(overrides: Partial<WallDashboardData> = {}): WallDashboardData {
  return { tab: "all", view: "recent", summary: SUMMARY, items: [], nextCursor: null, ...overrides };
}

function render(overrides: Partial<WallDashboardData> = {}, owner: WallOwnerSummary = OWNER): string {
  return renderWallDashboardPage(owner, data(overrides));
}

/** The dashboard body only (excludes sidebar/header/footer chrome). */
function mainOf(html: string): string {
  return html.match(/<main id="main">([\s\S]*)<\/main>/)?.[1] ?? "";
}

/** The dashboard tabs nav only (the shell emits its own aria-current marks). */
function tabsNavOf(html: string): string {
  return html.match(/<nav class="wall-dash-tabs"[^>]*>[\s\S]*?<\/nav>/)?.[0] ?? "";
}

// ---------------------------------------------------------------------------
// Hero, tabs, stat tiles (V502-R10 dashboard content)
// ---------------------------------------------------------------------------

describe("renderWallDashboardPage — hero, tabs and stat tiles", () => {
  it("renders the My research hero with the welcome line and no red kicker", () => {
    const html = render();
    expect(html).toContain("<h1>My research</h1>");
    expect(html).toContain(
      "Welcome back, Michael Sample. Manage your research, drafts and documents in one place.",
    );
    // no red eyebrow in the page content (the canonical menubar header owns
    // its own .kicker panel labels)
    const content = html.replace(/<header id="top" class="site-header[\s\S]*?<\/header>/, "");
    expect(content).not.toContain('class="kicker"');
    // Profile card preserved from V50-01.
    expect(html).toContain('aria-label="Placeholder avatar for Michael Sample"');
    expect(html).toContain("Owner · placeholder avatar");
    expect(html).toContain("Biography not provided yet.");
    expect(html).toContain('action="/wall/logout"');
  });

  it("renders a real biography when the owner has one", () => {
    const html = render({}, { ...OWNER, biography: "Essex parish register specialist." });
    expect(html).toContain('<p class="wall-profile-bio">Essex parish register specialist.</p>');
  });

  it("renders all five tabs with the real summary counts and one aria-current", () => {
    const nav = tabsNavOf(render({ tab: "all" }));
    expect(nav).toContain(
      '<a class="wall-tab" href="/wall?tab=all" aria-current="page">All Research<span class="wall-count">7</span></a>',
    );
    expect(nav).toContain(
      '<a class="wall-tab" href="/wall?tab=published">Published<span class="wall-count">3</span></a>',
    );
    expect(nav).toContain(
      '<a class="wall-tab" href="/wall?tab=private">Private<span class="wall-count">2</span></a>',
    );
    expect(nav).toContain(
      '<a class="wall-tab" href="/wall?tab=drafts">Drafts<span class="wall-count">1</span></a>',
    );
    expect(nav).toContain(
      '<a class="wall-tab" href="/wall?tab=pending">Pending Review<span class="wall-count">1</span></a>',
    );
    expect((nav.match(/class="wall-tab"/g) ?? [])).toHaveLength(5);
    expect((nav.match(/aria-current="page"/g) ?? [])).toHaveLength(1);
    expect(nav).toContain('aria-label="Research status"');
  });

  it("marks aria-current=page on exactly the active tab in every tab state", () => {
    for (const { key } of WALL_TABS) {
      const nav = tabsNavOf(render({ tab: key }));
      expect((nav.match(/aria-current="page"/g) ?? []).length, `tab ${key}`).toBe(1);
      expect(nav, `tab ${key}`).toContain(`href="/wall?tab=${key}" aria-current="page">`);
    }
  });

  it("renders exactly four stat tiles with real values and tab hrefs", () => {
    const main = mainOf(render());
    expect(main).toContain('<ul class="wall-stats" aria-label="Research totals">');
    expect(main).toContain(
      '<li><a class="wall-stat" href="/wall?tab=all"><b class="wall-stat-value">7</b><span class="wall-stat-label">Total research</span></a></li>',
    );
    expect(main).toContain(
      '<li><a class="wall-stat" href="/wall?tab=published"><b class="wall-stat-value">3</b><span class="wall-stat-label">Published</span></a></li>',
    );
    expect(main).toContain(
      '<li><a class="wall-stat" href="/wall?tab=private"><b class="wall-stat-value">2</b><span class="wall-stat-label">Private</span></a></li>',
    );
    expect(main).toContain(
      '<li><a class="wall-stat" href="/wall?tab=drafts"><b class="wall-stat-value">1</b><span class="wall-stat-label">Drafts</span></a></li>',
    );
    expect((main.match(/class="wall-stat"/g) ?? [])).toHaveLength(4);
  });

  it("has no Documents tab, tile or link anywhere", () => {
    const main = mainOf(render());
    const tabHrefs = Array.from(main.matchAll(/<a class="wall-tab" href="([^"]+)"/g), (m) => m[1]);
    expect(tabHrefs).toEqual([
      "/wall?tab=all",
      "/wall?tab=published",
      "/wall?tab=private",
      "/wall?tab=drafts",
      "/wall?tab=pending",
    ]);
    expect(main).not.toMatch(/wall\?tab=documents/i);
    expect(main).not.toContain('wall-stat-label">Documents');
    expect(main).not.toMatch(/>Documents</);
    expect(main).not.toContain("/wall/documents");
  });

  it("renders Write research -> /wall/articles/new with the pen-line icon, and View all ->", () => {
    const main = mainOf(render());
    expect(main).toContain('<a class="btn btn--primary wall-write" href="/wall/articles/new">');
    expect(main).toMatch(
      /<a class="btn btn--primary wall-write" href="\/wall\/articles\/new"><svg viewBox="0 0 24 24"[^>]*aria-hidden="true"[^>]*>/,
    );
    expect(main).toContain("Write research</a>");
    expect(main).toContain("<h2>Recent research</h2>");
    expect(main).toContain('<a class="wall-viewall" href="/wall?tab=all&view=all">View all →</a>');
  });
});

// ---------------------------------------------------------------------------
// Empty and integrity states (V502-R10 empty/error states)
// ---------------------------------------------------------------------------

describe("renderWallDashboardPage — empty and integrity states", () => {
  it("shows the real per-tab empty state", () => {
    for (const { key, label } of WALL_TABS) {
      const main = mainOf(render({ tab: key }));
      expect(main, `tab ${key}`).toContain(`No research in ${label} yet.`);
      expect(main, `tab ${key}`).toContain("Start a new piece of research.");
      expect(main, `tab ${key}`).toContain('<a class="btn btn--primary" href="/wall/articles/new">Write research</a>');
    }
    expect(mainOf(render({ tab: "drafts" }))).toContain("No research in Drafts yet.");
    expect(mainOf(render({ tab: "pending" }))).toContain("No research in Pending Review yet.");
  });

  it("renders the integrity banner only when integrityErrors > 0", () => {
    const shown = mainOf(render({ summary: { ...SUMMARY, integrityErrors: 2 } }));
    expect(shown).toContain('role="alert"');
    expect(shown).toContain("Data integrity warning.");
    expect(shown).toContain("2 article(s) have a status and visibility combination");
    expect(shown).toContain("not treated as public");

    const hidden = mainOf(render({ summary: { ...SUMMARY, integrityErrors: 0 } }));
    expect(hidden).not.toContain("Data integrity warning");
  });
});

// ---------------------------------------------------------------------------
// Cards: covers, badges, excerpt, meta, links, escaping (V502-R10, R12)
// ---------------------------------------------------------------------------

describe("renderWallDashboardPage — cards", () => {
  it("uses the public media gateway only for a real public article with a cover", () => {
    const main = mainOf(
      render({
        items: [
          article({
            status: "PUBLISHED",
            visibility: "PUBLIC",
            approved: true,
            publishedAt: "2026-12-21T10:00:00.000Z",
            coverMediaId: PUBLIC_COVER_ID,
          }),
        ],
      }),
    );
    expect(main).toContain(
      `<img src="/media/${PUBLIC_COVER_ID}" alt="" loading="lazy" decoding="async">`,
    );
    expect(main).not.toContain('src="/wall/media/');
    expect(main).toContain('<ul class="wall-cards">');
  });

  it("uses the authenticated owner gateway for a private/draft cover, never /media/", () => {
    const main = mainOf(render({ items: [article({ coverMediaId: PRIVATE_COVER_ID })] }));
    expect(main).toContain(
      `<img src="/wall/media/${PRIVATE_COVER_ID}" alt="" loading="lazy" decoding="async">`,
    );
    expect(main).not.toContain('src="/media/');
    // Also a published-but-private article must not leak to the public gateway.
    const approvedPrivate = mainOf(
      render({
        items: [
          article({ status: "PUBLISHED", visibility: "PRIVATE", approved: true, coverMediaId: PRIVATE_COVER_ID }),
        ],
      }),
    );
    expect(approvedPrivate).toContain(`src="/wall/media/${PRIVATE_COVER_ID}`);
    expect(approvedPrivate).not.toContain('src="/media/');
  });

  it("falls back to the design tile when there is no valid cover id", () => {
    const noCover = mainOf(render({ items: [article()] }));
    expect(noCover).toContain('class="wall-card-cover-fallback"');
    expect(noCover).toContain("Research note");
    expect(noCover).not.toContain("<img");

    const invalid = mainOf(render({ items: [article({ coverMediaId: "not-a-uuid" })] }));
    expect(invalid).toContain('class="wall-card-cover-fallback"');
    expect(invalid).not.toContain("<img");
  });

  it("renders the status, visibility and special badges", () => {
    const published = mainOf(
      render({ items: [article({ status: "PUBLISHED", visibility: "PUBLIC", approved: true })] }),
    );
    expect(published).toContain('<span class="wall-badge">Published</span>');
    expect(published).toContain('<span class="wall-badge wall-badge--public">Public</span>');
    expect(published).not.toContain("Approved · not public");

    const draft = mainOf(render({ items: [article()] }));
    expect(draft).toContain('<span class="wall-badge">Draft</span>');
    expect(draft).toContain('<span class="wall-badge">Private</span>');
    expect(draft).not.toContain("wall-badge--public\">Private");

    const pending = mainOf(render({ items: [article({ status: "PENDING_REVIEW" })] }));
    expect(pending).toContain('<span class="wall-badge">Pending review</span>');

    const approvedNotPublic = mainOf(
      render({ items: [article({ status: "PUBLISHED", visibility: "PRIVATE", approved: true })] }),
    );
    expect(approvedNotPublic).toContain('<span class="wall-badge">Approved · not public</span>');

    const integrity = mainOf(render({ items: [article({ integrityError: true })] }));
    expect(integrity).toContain('<span class="wall-badge wall-badge--public">Integrity warning</span>');
  });

  it("shows a non-empty excerpt and omits an empty one", () => {
    const withExcerpt = mainOf(
      render({ items: [article({ excerpt: "A short excerpt about parish registers." })] }),
    );
    expect(withExcerpt).toContain(
      '<p class="wall-card-excerpt">A short excerpt about parish registers.</p>',
    );

    const nullExcerpt = mainOf(render({ items: [article({ excerpt: null })] }));
    expect(nullExcerpt).not.toContain("wall-card-excerpt");

    const blankExcerpt = mainOf(render({ items: [article({ excerpt: "   " })] }));
    expect(blankExcerpt).not.toContain("wall-card-excerpt");
  });

  it("renders the meta line: revision, published, updated and pending revision", () => {
    const main = mainOf(
      render({
        items: [
          article({
            status: "PENDING_REVIEW",
            revisionNo: 4,
            pendingRevisionNo: 5,
            publishedAt: "2026-12-21T10:00:00.000Z",
            updatedAt: "2026-12-24T09:30:00.000Z",
          }),
        ],
      }),
    );
    expect(main).toContain("<span>Revision 4</span>");
    expect(main).toContain("<span>Published 2026-12-21</span>");
    expect(main).toContain("<span>Updated 2026-12-24</span>");
    expect(main).toContain("<span>Pending revision 5</span>");
    expect(main).not.toContain("heart");
  });

  it("links Open to the article and Edit to the #add-revision anchor", () => {
    const id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const main = mainOf(render({ items: [article({ articleId: id })] }));
    expect(main).toContain(`<h3 class="wall-item-title"><a href="/wall/articles/${id}">`);
    expect(main).toContain(`<a class="btn btn--secondary wall-card-open" href="/wall/articles/${id}">Open</a>`);
    expect(main).toContain(
      `<a class="btn btn--secondary wall-card-edit" href="/wall/articles/${id}#add-revision">Edit</a>`,
    );
    expect(main).toContain(`<a class="wall-card-cover" href="/wall/articles/${id}" tabindex="-1" aria-hidden="true">`);
  });

  it("escapes hostile titles, excerpts and the owner name (no raw script runs)", () => {
    const html = render(
      {
        items: [
          article({
            title: `Evil "title" <script>alert('x')</script>`,
            excerpt: `Excerpt <script>alert('y')</script> & "quotes"`,
            slug: `<script>alert('z')</script>`,
          }),
        ],
      },
      { ...OWNER, displayName: `Bad <script>alert('o')</script> Owner` },
    );
    expect(html).not.toMatch(/<script>alert\(/);
    expect(html).not.toContain("<script>alert");
    expect(html).toContain(
      "Evil &quot;title&quot; &lt;script&gt;alert(&apos;x&apos;)&lt;/script&gt;",
    );
    expect(html).toContain(
      "Excerpt &lt;script&gt;alert(&apos;y&apos;)&lt;/script&gt; &amp; &quot;quotes&quot;",
    );
    expect(html).toContain(
      "Welcome back, Bad &lt;script&gt;alert(&apos;o&apos;)&lt;/script&gt; Owner.",
    );
    expect(html).toContain(
      'aria-label="Placeholder avatar for Bad &lt;script&gt;alert(&apos;o&apos;)&lt;/script&gt; Owner"',
    );
  });
});

// ---------------------------------------------------------------------------
// View-all cursor list (V502-R10 view all)
// ---------------------------------------------------------------------------

describe("renderWallDashboardPage — view all", () => {
  it("renders the all-research heading, back link and the --all card grid", () => {
    const main = mainOf(render({ view: "all", tab: "all", items: [article()] }));
    expect(main).toContain("<h2>All Research — all research</h2>");
    expect(main).toContain('<a class="wall-viewall" href="/wall?tab=all">Back to recent</a>');
    expect(main).toContain('<ul class="wall-cards wall-cards--all">');
    expect(main).not.toContain("View all →");
    expect(main).not.toContain("<h2>Recent research</h2>");
  });

  it("uses the tab label in the all-research heading per tab", () => {
    expect(mainOf(render({ view: "all", tab: "drafts" }))).toContain(
      "<h2>Drafts — all research</h2>",
    );
    expect(mainOf(render({ view: "all", tab: "pending" }))).toContain(
      "<h2>Pending Review — all research</h2>",
    );
  });

  it("renders Next page with the encoded cursor, and hides it when nextCursor is null", () => {
    const withCursor = mainOf(render({ view: "all", tab: "all", items: [article()], nextCursor: "WyJhIl0=" }));
    expect(withCursor).toContain(
      '<p class="wall-more-wrap"><a class="btn btn--secondary wall-nextpage" href="/wall?tab=all&view=all&cursor=WyJhIl0%3D">Next page</a></p>',
    );

    const withoutCursor = mainOf(render({ view: "all", items: [article()], nextCursor: null }));
    expect(withoutCursor).not.toContain("wall-nextpage");
    expect(withoutCursor).not.toContain("Next page");

    // Pagination only exists in the view=all list, never in the recent grid.
    const recent = mainOf(render({ view: "recent", items: [article()], nextCursor: "WyJhIl0=" }));
    expect(recent).not.toContain("wall-nextpage");
  });

  it("shows the empty state in the all view too", () => {
    expect(mainOf(render({ view: "all", tab: "private" }))).toContain(
      "No research in Private yet.",
    );
  });
});

// ---------------------------------------------------------------------------
// D9 / privacy and design conformance (V502-R12, R13)
// ---------------------------------------------------------------------------

describe("renderWallDashboardPage — privacy and design conformance", () => {
  it("shows no counts, social proof or glyphs anywhere on the page", () => {
    const html = render({ items: [article({ excerpt: "Some excerpt." })] }).toLowerCase();
    for (const word of ["heart", "appreciation", "comment", "bookmark"]) {
      expect(html, word).not.toContain(word);
    }
    for (const glyph of ["♡", "◯", "▱"]) {
      expect(html, glyph).not.toContain(glyph);
    }
  });

  it("renders no kicker/eyebrow element in the page content", () => {
    const html = render();
    const content = html.replace(/<header id="top" class="site-header[\s\S]*?<\/header>/, "");
    expect(content).not.toContain('class="kicker"');
    expect(content).not.toMatch(/<p class="kicker"/);
  });

  it("uses only viewBox-24 aria-hidden stroke SVG icons", () => {
    const svgs = render().match(/<svg[^>]*>/g) ?? [];
    expect(svgs.length).toBeGreaterThan(0);
    for (const tag of svgs) {
      expect(tag).toContain('viewBox="0 0 24 24"');
      expect(tag).toContain('aria-hidden="true"');
      expect(tag).toContain('stroke="currentColor"');
    }
  });
});

// ---------------------------------------------------------------------------
// WALL_DASHBOARD_CSS hygiene (V502-R13, design §4.5)
// ---------------------------------------------------------------------------

describe("WALL_DASHBOARD_CSS hygiene", () => {
  it("has no colour literals, no cream token, only var(--colors-…)", () => {
    expect(WALL_DASHBOARD_CSS).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(WALL_DASHBOARD_CSS).not.toMatch(/\b(?:rgb|rgba|hsl|hsla)\s*\(/i);
    expect(WALL_DASHBOARD_CSS).not.toContain("--colors-cream");
    expect(WALL_DASHBOARD_CSS).toContain("var(--colors-");
  });

  it("draws no border or divider line of any kind (border-radius allowed)", () => {
    const borderDeclaration = /(^|[;\s{])border(?!-radius)[a-z-]*\s*:/;
    expect(WALL_DASHBOARD_CSS).not.toMatch(borderDeclaration);
  });

  it("is transition-only motion: no keyframes, no animation", () => {
    expect(WALL_DASHBOARD_CSS).not.toContain("@keyframes");
    expect(WALL_DASHBOARD_CSS).not.toMatch(/(^|[;\s{])animation\s*:/);
    expect(WALL_DASHBOARD_CSS).not.toMatch(/(^|[;\s{])animation-name\s*:/);
    expect(WALL_DASHBOARD_CSS).toContain("transition:");
  });

  it("uses larger readable type and 44px+ controls", () => {
    const titleRule = WALL_DASHBOARD_CSS.match(/\.wall-card \.wall-item-title \{[^}]*\}/)?.[0] ?? "";
    expect(Number(titleRule.match(/font-size:\s*([0-9.]+)rem/)?.[1])).toBeGreaterThanOrEqual(1.25);
    const excerptRule = WALL_DASHBOARD_CSS.match(/\.wall-card-excerpt \{[^}]*\}/)?.[0] ?? "";
    expect(Number(excerptRule.match(/font-size:\s*([0-9.]+)rem/)?.[1])).toBeGreaterThanOrEqual(1.0625);
    for (const selector of [
      "\\.wall-dash-tabs \\.wall-tab",
      "\\.wall-card-actions \\.btn",
      "\\.wall-viewall",
    ]) {
      const rule = WALL_DASHBOARD_CSS.match(new RegExp(`${selector} \\{[^}]*\\}`))?.[0] ?? "";
      const min = Number(rule.match(/min-height:\s*(\d+)px/)?.[1]);
      expect(min, selector).toBeGreaterThanOrEqual(44);
    }
    // Tabs wrap on narrow screens.
    expect(WALL_DASHBOARD_CSS).toContain(".wall-dash-tabs .wall-tabs { flex-wrap: wrap;");
  });

  it("lays the card grid out 1 column, 2 columns >=768px, 4 columns >=1120px", () => {
    const baseCards = WALL_DASHBOARD_CSS.match(/\.wall-cards \{[^}]*\}/)?.[0] ?? "";
    expect(baseCards).toContain("grid-template-columns: minmax(0, 1fr);");
    expect(baseCards).not.toContain("repeat(");
    const at768 = WALL_DASHBOARD_CSS.match(/@media \(min-width: 768px\) \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(at768).toContain("grid-template-columns: repeat(2, minmax(0, 1fr));");
    const at1120 = WALL_DASHBOARD_CSS.match(/@media \(min-width: 1120px\) \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(at1120).toContain("grid-template-columns: repeat(4, minmax(0, 1fr));");
    expect(WALL_DASHBOARD_CSS).toContain("@media (min-width: 768px)");
    expect(WALL_DASHBOARD_CSS).toContain("@media (min-width: 1120px)");
  });

  it("has balanced braces", () => {
    expect((WALL_DASHBOARD_CSS.match(/\{/g) ?? []).length).toBe(
      (WALL_DASHBOARD_CSS.match(/\}/g) ?? []).length,
    );
  });
});

// ---------------------------------------------------------------------------
// #add-revision anchor (design §4.4; legacy golden stays in wall.test.ts)
// ---------------------------------------------------------------------------

const DETAIL: ArticleDetail = {
  article: {
    articleId: "22222222-2222-4222-8222-222222222222",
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
      revision_id: "33333333-3333-4333-8333-333333333333",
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

describe("renderArticleDetailPage — #add-revision anchor", () => {
  it("anchors the revision panel in v50 mode only", () => {
    const v50 = renderArticleDetailPage(DETAIL);
    expect(v50).toContain('<div class="wall-panel" id="add-revision">');
    expect(v50).toContain("<h2>Add a revision</h2>");

    const legacy = renderArticleDetailPage(DETAIL, { mode: "legacy" });
    expect(legacy).not.toContain('id="add-revision"');
    expect(legacy).toContain('<div class="wall-panel">\n        <h2>Add a revision</h2>');
  });
});

// ---------------------------------------------------------------------------
// Backend clients (design §3.5 / V502-R9)
// ---------------------------------------------------------------------------

const COOKIE = "essexfr.session_token=session-value";

describe("fetchWallSummary", () => {
  it("calls /api/wall/summary with the internal secret and the client cookie, coercing counts", async () => {
    const { env, calls } = makeEnv((call) =>
      call.url.endsWith("/api/wall/summary")
        ? Response.json({ all: "7", published: 3, private: "2", drafts: 1, pending: 0, integrityErrors: 1 })
        : new Response("nope", { status: 404 }),
    );
    const request = new Request(`${ORIGIN}/wall`, { headers: { cookie: COOKIE } });
    const summary = await fetchWallSummary(env, request);
    expect(summary).toEqual({ all: 7, published: 3, private: 2, drafts: 1, pending: 0, integrityErrors: 1 });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://editorial-studio.internal/api/wall/summary");
    expect(calls[0].method).toBe("GET");
    expect(calls[0].headers.get("x-internal-secret")).toBe(SECRET);
    expect(calls[0].headers.get("cookie")).toBe(COOKIE);
  });

  it("returns null on a non-200 response and when the backend throws", async () => {
    const request = new Request(`${ORIGIN}/wall`, { headers: { cookie: COOKIE } });
    const bad = makeEnv(() => Response.json({ error: { code: "unavailable" } }, { status: 503 }));
    expect(await fetchWallSummary(bad.env, request)).toBeNull();
    const unauthorized = makeEnv(() => Response.json({ error: "unauthorized" }, { status: 401 }));
    expect(await fetchWallSummary(unauthorized.env, request)).toBeNull();
    const boom = makeEnv(() => {
      throw new Error("network down");
    });
    expect(await fetchWallSummary(boom.env, request)).toBeNull();
  });
});

describe("fetchWallPage", () => {
  function pageEnv(nextCursor: string | null | undefined) {
    return makeEnv((call) =>
      call.url.includes("/api/wall/articles")
        ? Response.json({
            tab: "drafts",
            items: [article()],
            counts: SUMMARY,
            ...(nextCursor === undefined ? {} : { nextCursor }),
            sort: "title",
          })
        : new Response("nope", { status: 404 }),
    );
  }

  it("builds the exact cursor query (tab, limit, sort, encoded cursor) and forwards headers", async () => {
    const { env, calls } = pageEnv("abc");
    const request = new Request(`${ORIGIN}/wall`, { headers: { cookie: COOKIE } });
    const page = await fetchWallPage(env, request, "drafts", { limit: 8, cursor: "a b+c==", sort: "title" });
    expect(page).not.toBeNull();
    expect(page?.tab).toBe("drafts");
    expect(page?.nextCursor).toBe("abc");
    expect(page?.sort).toBe("title");
    expect(page?.items).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(
      "https://editorial-studio.internal/api/wall/articles?tab=drafts&limit=8&sort=title&cursor=a%20b%2Bc%3D%3D",
    );
    expect(calls[0].headers.get("x-internal-secret")).toBe(SECRET);
    expect(calls[0].headers.get("cookie")).toBe(COOKIE);
  });

  it("defaults sort=updated and omits the cursor param when none is given", async () => {
    const { env, calls } = pageEnv(null);
    const request = new Request(`${ORIGIN}/wall`, { headers: { cookie: COOKIE } });
    const page = await fetchWallPage(env, request, "all", { limit: 4 });
    expect(page?.nextCursor).toBeNull();
    expect(calls[0].url).toBe("https://editorial-studio.internal/api/wall/articles?tab=all&limit=4&sort=updated");
    expect(calls[0].url).not.toContain("cursor=");
  });

  it("normalises a missing nextCursor to null", async () => {
    const { env } = pageEnv(undefined);
    const request = new Request(`${ORIGIN}/wall`, { headers: { cookie: COOKIE } });
    const page = await fetchWallPage(env, request, "all", { limit: 4, sort: "updated" });
    expect(page).not.toBeNull();
    expect(page?.nextCursor).toBeNull();
  });

  it("returns null on a non-200 response and when the backend throws", async () => {
    const request = new Request(`${ORIGIN}/wall`, { headers: { cookie: COOKIE } });
    const bad = makeEnv(() => new Response("bad cursor", { status: 400 }));
    expect(await fetchWallPage(bad.env, request, "all", { limit: 4 })).toBeNull();
    const invalid = makeEnv(() => new Response("invalid", { status: 422 }));
    expect(await fetchWallPage(invalid.env, request, "all", { limit: 4 })).toBeNull();
    const boom = makeEnv(() => {
      throw new Error("network down");
    });
    expect(await fetchWallPage(boom.env, request, "all", { limit: 4 })).toBeNull();
  });
});

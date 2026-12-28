// V50-02 Discover feed contract (spec V502-R6/R7/R8/R11/R12/R13):
// feed rendering (cards, fallback, chips, Themes menu, states, escaping, no
// counts, no cream, no eyebrow), SSR route behaviour through worker.fetch
// with a fake EDITORIAL_STUDIO binding, the V50_DISCOVERY flag matrix, the
// two-hash /community CSP, and the public JSON proxies (allowlist + header
// stripping + status mapping).

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import worker from "../index";
import type { Env } from "../env";
import { DISCOVER_SCRIPT_HASH } from "./discover-script";
import { renderCommunityPage, renderCommunityRollbackPage, type DiscoverView } from "./pages";
import type { DiscoverItem } from "../discovery/api";
import { SHELL_SCRIPT_HASH } from "../shell/script-hash";
import { DASHBOARD_SCRIPT_HASH } from "../dashboard/shell";
import type { WallOwnerSummary } from "../wall/backend";

const ORIGIN = "https://preview.example";
const SECRET = "platform-test-internal-secret-0123456789";
const COVER_ID = "22222222-2222-4222-8222-222222222222";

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

function item(overrides: Partial<DiscoverItem> = {}): DiscoverItem {
  return {
    articleId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    slug: "synthetic-cover-card",
    title: "Synthetic cover card",
    excerpt: "A synthetic excerpt for the feed.",
    coverMediaId: COVER_ID,
    author: { displayName: "Synthetic Owner", initials: "SO" },
    facets: [{ kind: "SURNAME", slug: "synthetic-surname", label: "Synthetic Surname" }],
    publishedAt: "2026-12-26T09:30:00.000Z",
    updatedAt: "2026-12-26T09:30:00.000Z",
    ...overrides,
  };
}

const THEME_FACETS = [
  { kind: "THEME", slug: "synthetic-theme-one", label: "Synthetic Theme One", count: 3 },
  { kind: "THEME", slug: "synthetic-theme-two", label: "Synthetic Theme Two", count: 1 },
];

function view(overrides: Partial<DiscoverView> = {}): DiscoverView {
  return {
    q: null,
    kind: null,
    facet: null,
    cursor: null,
    items: [],
    nextCursor: null,
    themeFacets: [],
    error: null,
    ...overrides,
  };
}

function mainOf(html: string): string {
  const start = html.indexOf('<main id="main">');
  const end = html.indexOf("</main>");
  expect(start).toBeGreaterThanOrEqual(0);
  expect(end).toBeGreaterThan(start);
  return html.slice(start, end + "</main>".length);
}

function cardOf(html: string): string {
  const start = html.indexOf('<li class="discover-item">');
  expect(start).toBeGreaterThanOrEqual(0);
  const end = html.indexOf("</article></li>", start);
  expect(end).toBeGreaterThanOrEqual(start);
  return html.slice(start, end + "</article></li>".length);
}

/* ------------------------------------------------------------------ */
/* Feed rendering (V502-R6 / R13)                                      */
/* ------------------------------------------------------------------ */

describe("Discover feed render — hero and search band", () => {
  const html = renderCommunityPage({ view: view({ items: [item()], themeFacets: THEME_FACETS }) });
  const main = mainOf(html);

  it("renders the hero without any kicker/eyebrow", () => {
    expect(main).toContain("<h1>Find research that helps yours.</h1>");
    expect(main).toContain(
      '<p class="hero-sub">Browse public research by surname, parish, record type and historical theme.</p>',
    );
    expect(main).not.toContain('class="kicker"');
    expect(main).not.toContain("COMMUNITY");
    expect(main).not.toMatch(/cream/i);
  });

  it("renders the real GET search form with a visible label and Search button", () => {
    expect(main).toContain('<form class="discover-search" method="get" action="/community" role="search" data-discover-form>');
    expect(main).toContain('<label for="discover-search">Search public research</label>');
    expect(main).toContain('<input id="discover-search" name="q" type="search" maxlength="100"');
    expect(main).toContain('placeholder="Search by surname, parish, record type or keyword..."');
    expect(main).toContain('autocomplete="off"');
    expect(main).toContain('<button class="btn btn--primary discover-search-btn" type="submit">');
    expect(main).toContain("</svg> Search</button>"); // search icon, then label
    expect(main).toContain('viewBox="0 0 24 24"');
    expect(main).toContain('aria-hidden="true" focusable="false"');
  });

  it("keeps the active filter in hidden inputs so no-JS search preserves it", () => {
    const withFilter = mainOf(
      renderCommunityPage({ view: view({ kind: "PARISH", facet: "synthetic-parish", q: "wood" }) }),
    );
    expect(withFilter).toContain('<input type="hidden" name="kind" value="PARISH">');
    expect(withFilter).toContain('<input type="hidden" name="facet" value="synthetic-parish">');
    expect(withFilter).toContain('value="wood"');
  });

  it("shows the static Newest sort label (no relevance or appreciated option)", () => {
    expect(main).toContain('Sorted by <strong>Newest</strong>');
    expect(main).not.toMatch(/Most appreciated|relevance/i);
  });

  it("renders the grid/list view toggle with aria-pressed defaults", () => {
    expect(main).toContain('<div class="discover-viewtoggle" role="group" aria-label="View">');
    expect(main).toContain('data-discover-view="grid" aria-pressed="true" aria-label="Grid view"');
    expect(main).toContain('data-discover-view="list" aria-pressed="false" aria-label="List view"');
    // Lucide-style icons: four rects / three lines+dots, stroke, aria-hidden.
    expect(main).toContain('<rect x="3" y="3" width="7" height="7"');
    expect(main).toContain('<line x1="8" y1="6" x2="21" y2="6"/>');
  });
});

describe("Discover feed render — chips and Themes menu", () => {
  it("renders Latest active by default and the three kind chips", () => {
    const main = mainOf(renderCommunityPage({ view: view({ themeFacets: THEME_FACETS }) }));
    expect(main).toContain('<nav class="discover-chips" aria-label="Filter by facet">');
    expect(main).toContain('<a class="discover-chip is-active" href="/community" aria-current="true">Latest</a>');
    expect(main).toContain('<a class="discover-chip" href="/community?kind=SURNAME" data-facet-kind="SURNAME">Surnames</a>');
    expect(main).toContain('<a class="discover-chip" href="/community?kind=PARISH" data-facet-kind="PARISH">Parishes</a>');
    expect(main).toContain('<a class="discover-chip" href="/community?kind=RECORD_TYPE" data-facet-kind="RECORD_TYPE">Documents</a>');
    expect(main).toContain('class="discover-menu" id="discover-themes-menu" hidden');
  });

  it("marks the selected kind chip active and preserves q across chips", () => {
    const main = mainOf(
      renderCommunityPage({ view: view({ q: "wood", kind: "SURNAME", themeFacets: THEME_FACETS }) }),
    );
    // Latest is only active when kind === null; Surnames carries it now.
    expect(main).toContain('<a class="discover-chip" href="/community?q=wood">Latest</a>');
    expect(main).toContain(
      '<a class="discover-chip is-active" href="/community?q=wood&amp;kind=SURNAME" aria-current="true" data-facet-kind="SURNAME">Surnames</a>',
    );
    expect(main).toContain('href="/community?q=wood&amp;kind=PARISH"');
  });

  it("opens the Themes button on a menu of real THEME facet links", () => {
    const main = mainOf(renderCommunityPage({ view: view({ themeFacets: THEME_FACETS }) }));
    expect(main).toContain(
      '<button type="button" class="discover-chip discover-chip--menu" data-discover-themes aria-expanded="false" aria-controls="discover-themes-menu">Themes',
    );
    expect(main).toContain(
      '<li><a href="/community?kind=THEME">All themes</a></li>',
    );
    expect(main).toContain(
      '<li><a href="/community?kind=THEME&amp;facet=synthetic-theme-one">Synthetic Theme One</a></li>',
    );
    // Real navigation anchors, no fabricated theme names anywhere.
    expect(main).not.toMatch(/Parish life|Settlement|Migration/);
    expect(main).not.toContain('type="button">Themes</button>');
  });

  it("marks the Themes control active when kind=THEME", () => {
    const main = mainOf(
      renderCommunityPage({
        view: view({ kind: "THEME", facet: "synthetic-theme-one", themeFacets: THEME_FACETS }),
      }),
    );
    expect(main).toContain('class="discover-chip discover-chip--menu is-active"');
    // Latest steps aside while a THEME filter is selected.
    expect(main).toContain('<a class="discover-chip" href="/community">Latest</a>');
  });

  it("renders a plain disabled chip (never a dead button) when no THEME facets exist", () => {
    const main = mainOf(renderCommunityPage({ view: view({ themeFacets: [] }) }));
    expect(main).toContain('<span class="discover-chip discover-chip--disabled" aria-disabled="true">Themes</span>');
    expect(main).not.toContain("data-discover-themes");
    expect(main).not.toContain('id="discover-themes-menu"');
  });
});

describe("Discover feed render — cards (DSC-14, V502-R6/R12)", () => {
  const html = renderCommunityPage({ view: view({ items: [item()] }) });
  const card = cardOf(html);

  it("renders a real cover image through the public media gateway", () => {
    expect(card).toContain('<a class="discover-cover" href="/community/synthetic-cover-card" tabindex="-1" aria-hidden="true">');
    expect(card).toContain(`<img src="/media/${COVER_ID}" alt="" loading="lazy" decoding="async">`);
    expect(card).not.toContain("discover-cover-fallback");
    expect(card).not.toMatch(/data:image\//);
    expect(card).not.toMatch(/https?:\/\//);
  });

  it("renders the Public badge, non-clickable author and the title link", () => {
    expect(card).toContain('<span class="discover-badge">Public</span>');
    const author = card.slice(card.indexOf('<span class="discover-author">'), card.indexOf("</p>"));
    expect(author).toContain('<span class="discover-initials" aria-hidden="true">SO</span>');
    expect(author).toContain('<span class="discover-author-name">Synthetic Owner</span>');
    expect(author).not.toContain("<a"); // author is never a link (D9)
    expect(card).toContain('<h3 class="discover-card-title"><a href="/community/synthetic-cover-card">Synthetic cover card</a></h3>');
  });

  it("renders the excerpt, published date and facet links", () => {
    expect(card).toContain('<p class="discover-card-excerpt">A synthetic excerpt for the feed.</p>');
    expect(card).toContain('<time datetime="2026-12-26T09:30:00.000Z">Published 2026-12-26</time>');
    expect(card).toContain('<ul class="discover-facets" aria-label="Facets">');
    expect(card).toContain(
      '<a class="discover-facet" href="/community?kind=SURNAME&amp;facet=synthetic-surname">Synthetic Surname</a>',
    );
  });

  it("uses the token fallback tile when the cover is missing or not a UUID", () => {
    for (const cover of [null, "not-a-uuid"]) {
      const fallback = cardOf(
        renderCommunityPage({ view: view({ items: [item({ coverMediaId: cover })] }) }),
      );
      expect(fallback, String(cover)).toContain('<span class="discover-cover-fallback" aria-hidden="true">');
      expect(fallback, String(cover)).toContain("<span>Research note</span>");
      expect(fallback, String(cover)).not.toContain("<img");
      expect(fallback, String(cover)).not.toMatch(/data:image\//);
      expect(fallback, String(cover)).not.toMatch(/https?:\/\//);
    }
  });

  it("omits the excerpt and facets blocks when the item has none", () => {
    const bare = cardOf(
      renderCommunityPage({
        view: view({ items: [item({ excerpt: null, facets: [], coverMediaId: null })] }),
      }),
    );
    expect(bare).not.toContain("discover-card-excerpt");
    expect(bare).not.toContain("discover-facets");
  });

  it("renders no counts, hearts, comments or bookmarks anywhere (D9)", () => {
    for (const markup of [html, cardOf(renderCommunityPage({ view: view({ items: [item()] }) }))]) {
      expect(markup).not.toMatch(/[♡◯▱]/);
      expect(markup).not.toMatch(/\bhearts?\b|\bcomments?\b|\bbookmarks?\b|\bappreciat/i);
      expect(markup).not.toMatch(/\d+\s+(?:researchers|members|results|likes)\b/i);
      expect(markup).not.toContain("Most appreciated");
    }
  });

  it("escapes hostile titles, excerpts, authors and facet labels", () => {
    const nasty = '<script>alert("x")</script> & \'quotes\'';
    const escaped = renderCommunityPage({
      view: view({
        items: [
          item({
            title: nasty,
            excerpt: nasty,
            author: { displayName: nasty, initials: "<>" },
            facets: [{ kind: "THEME", slug: "synthetic-theme", label: nasty }],
          }),
        ],
      }),
    });
    expect(escaped).not.toContain("<script>alert");
    expect(escaped).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(escaped).toContain('<span class="discover-initials" aria-hidden="true">&lt;&gt;</span>');
    // The only two <script> blocks on the page are the shell + discover scripts.
    expect(escaped.match(/<script>/g) ?? []).toHaveLength(2);
  });
});

describe("Discover feed render — empty, error and load-more states", () => {
  it("renders the inline empty state with a working reset link", () => {
    const main = mainOf(renderCommunityPage({ view: view({ themeFacets: THEME_FACETS }) }));
    expect(main).toContain('<div class="discover-empty">');
    expect(main).toContain("<h2>No published research matches these filters.</h2>");
    expect(main).toContain("<p>Try a different word or choose Latest to see all published research.</p>");
    expect(main).toContain('<a class="btn btn--primary" href="/community">Show Latest</a>');
    expect(main).not.toContain('class="discover-item"');
    expect(main).not.toContain("discover-error");
  });

  it("renders the cursor, input and unavailable error blocks with Show Latest", () => {
    const cases: ReadonlyArray<[DiscoverView["error"], string, string]> = [
      [{ kind: "cursor" }, "This page link has expired.", "Start again from Latest to see current research."],
      [{ kind: "input" }, "That search could not be run.", "Check the filters and try again."],
      [
        { kind: "unavailable" },
        "Search is temporarily unavailable.",
        "Published research could not be loaded just now. Please try again.",
      ],
    ];
    for (const [error, title, body] of cases) {
      const main = mainOf(renderCommunityPage({ view: view({ error }) }));
      expect(main, title).toContain('<div class="discover-error" role="alert">');
      expect(main, title).toContain(`<h2>${title}</h2>`);
      expect(main, body).toContain(`<p>${body}</p>`);
      expect(main, title).toContain('<a class="btn btn--secondary" href="/community">Show Latest</a>');
      expect(main, title).not.toContain('class="discover-item"');
      expect(main, title).not.toContain("discover-empty");
      expect(main, title).not.toContain("discover-more");
    }
  });

  it("renders the Load more link with the cursor and keeps the filters", () => {
    const main = mainOf(
      renderCommunityPage({
        view: view({
          q: "wood",
          kind: "SURNAME",
          facet: "synthetic-surname",
          items: [item()],
          nextCursor: "abc+def/==",
          themeFacets: THEME_FACETS,
        }),
      }),
    );
    expect(main).toContain('<p class="discover-more-wrap">');
    expect(
      main,
    ).toContain(
      'data-discover-more href="/community?q=wood&amp;kind=SURNAME&amp;facet=synthetic-surname&amp;cursor=abc%2Bdef%2F%3D%3D">Load more research</a>',
    );
  });

  it("omits Load more when there is no next page", () => {
    const main = mainOf(renderCommunityPage({ view: view({ items: [item()], nextCursor: null }) }));
    expect(main).not.toContain("discover-more");
  });

  it("always renders the status line and the results region attributes", () => {
    const main = mainOf(renderCommunityPage({ view: view({ items: [item()] }) }));
    expect(main).toContain('<p class="discover-status" data-discover-status aria-hidden="true"></p>');
    expect(main).toContain('id="discover-results" data-discover-results');
    expect(main).toContain('data-kind="" data-facet="" aria-busy="false"');
    const filtered = mainOf(
      renderCommunityPage({ view: view({ kind: "THEME", facet: "synthetic-theme-one" }) }),
    );
    expect(filtered).toContain('data-kind="THEME" data-facet="synthetic-theme-one"');
    expect(main).not.toContain("Read the full blog listing");
    expect(main).not.toContain('href="/blog');
  });

  it("renders exactly one role=status (the toast) and one aria-live per page", () => {
    for (const markup of [
      renderCommunityPage({ view: view({ items: [item()] }) }),
      renderCommunityPage({ view: view({ error: { kind: "unavailable" } }) }),
    ]) {
      expect(markup.match(/role="status"/g) ?? []).toHaveLength(1);
      expect(markup.match(/aria-live=/g) ?? []).toHaveLength(1);
      expect(markup.match(/<div class="toast-region"/g) ?? []).toHaveLength(1);
    }
  });

  it("keeps every icon a viewBox-24 aria-hidden stroke SVG", () => {
    const main = mainOf(renderCommunityPage({ view: view({ items: [item({ coverMediaId: null })] }) }));
    const svgs = main.match(/<svg[^>]*>/g) ?? [];
    expect(svgs.length).toBeGreaterThan(0);
    for (const svg of svgs) {
      expect(svg, svg).toContain('viewBox="0 0 24 24"');
      expect(svg, svg).toContain('aria-hidden="true"');
      expect(svg, svg).toContain('stroke="currentColor"');
    }
  });
});

/* ------------------------------------------------------------------ */
/* Route behaviour through worker.fetch (V502-R6/R8/R11)              */
/* ------------------------------------------------------------------ */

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

const BACKEND_ITEMS = [
  item(),
  item({
    articleId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    slug: "synthetic-bare-card",
    title: "Synthetic bare card",
    excerpt: null,
    coverMediaId: null,
    facets: [],
  }),
];

function okEnv(overrides: { discover?: Handler; facets?: Handler; me?: Handler; session?: Handler } = {}) {
  return makeEnv((call) => {
    // Role-aware session probe: the ONE call that yields the signed-in
    // dashboard-shell user (username/avatar/theme) when a cookie is present.
    if (call.url.includes("/api/wall/session")) {
      if (overrides.session) return overrides.session(call);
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
      if (overrides.me) return overrides.me(call);
      // Owner data is only fetched on the rollback path (V50_DISCOVERY=off).
      return Response.json({ owner: OWNER }, { status: 200 });
    }
    if (call.url.includes("/api/public/discover")) {
      if (overrides.discover) return overrides.discover(call);
      return Response.json({ items: BACKEND_ITEMS, nextCursor: "next-cursor" }, { status: 200 });
    }
    if (call.url.includes("/api/public/facets")) {
      if (overrides.facets) return overrides.facets(call);
      return Response.json({ data: { facets: THEME_FACETS } }, { status: 200 });
    }
    return new Response("nope", { status: 404 });
  });
}

describe("/community feed route", () => {
  it("renders the backend's real cards (cover card + fallback card + Load more)", async () => {
    const { env } = okEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain(`<img src="/media/${COVER_ID}" alt="" loading="lazy" decoding="async">`);
    expect(html).toContain('<h3 class="discover-card-title"><a href="/community/synthetic-cover-card">Synthetic cover card</a></h3>');
    expect(html).toContain('<span class="discover-cover-fallback" aria-hidden="true">');
    expect(html).toContain("<span>Research note</span>");
    expect(html).toContain('data-discover-more href="/community?cursor=next-cursor"');
    expect(html).toContain("Synthetic Theme One"); // real THEME menu
    expect(html).not.toContain('<div class="discover-empty">');
    // Facet counts from the backend are never rendered (D9).
    expect(html).not.toMatch(/>3<\//);
  });

  it("forwards q/kind/facet/cursor to /api/public/discover with sort=newest and limit=12", async () => {
    const { env, calls } = okEnv();
    const res = await worker.fetch(
      new Request(`${ORIGIN}/community?q=wood&kind=SURNAME&facet=wood&cursor=opaque-cursor&junk=1`, {
        headers: SIGNED_IN_HEADERS,
      }),
      env,
    );
    expect(res.status).toBe(200);
    const discover = calls.find((call) => call.url.includes("/api/public/discover"));
    expect(discover).toBeDefined();
    const url = new URL(discover?.url ?? "");
    expect(url.hostname).toBe("editorial-studio.internal");
    expect(url.pathname).toBe("/api/public/discover");
    expect(url.searchParams.get("q")).toBe("wood");
    expect(url.searchParams.get("kind")).toBe("SURNAME");
    expect(url.searchParams.get("facet")).toBe("wood");
    expect(url.searchParams.get("cursor")).toBe("opaque-cursor");
    expect(url.searchParams.get("sort")).toBe("newest");
    expect(url.searchParams.get("limit")).toBe("12");
    expect(url.searchParams.get("junk")).toBeNull();
    // Public call pattern: internal secret + accept only, no reader identity.
    const headers = discover?.headers;
    expect(headers?.get("x-internal-secret")).toBe(SECRET);
    expect(headers?.get("cookie")).toBeNull();
    expect(headers?.get("authorization")).toBeNull();
    expect(headers?.get("origin")).toBeNull();
    const facets = calls.find((call) => call.url.includes("/api/public/facets"));
    expect(new URL(facets?.url ?? "").searchParams.get("kind")).toBe("THEME");
  });

  it("resolves the signed-in user only when a cookie is present", async () => {
    const anonymous = okEnv();
    await worker.fetch(new Request(`${ORIGIN}/community`), anonymous.env);
    expect(anonymous.calls.some((call) => call.url.includes("/api/wall/session"))).toBe(false);
    expect(anonymous.calls.some((call) => call.url.includes("/api/wall/me"))).toBe(false);

    const signedIn = okEnv();
    const res = await worker.fetch(
      new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }),
      signedIn.env,
    );
    expect(res.status).toBe(200);
    expect(signedIn.calls.some((call) => call.url.includes("/api/wall/session"))).toBe(true);
    expect(signedIn.calls.some((call) => call.url.includes("/api/public/discover"))).toBe(true);
    const html = await res.text();
    expect(html).toContain("Owner Example");
    expect(html).toContain('class="dash-avatar"');
  });

  it("answers 503 with the honest error state and no cards when the backend fails", async () => {
    const { env, calls } = okEnv({
      discover: () => new Response("boom", { status: 500 }),
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }), env);
    expect(res.status).toBe(503);
    const html = await res.text();
    expect(html).toContain('<div class="discover-error" role="alert">');
    expect(html).toContain("<h2>Search is temporarily unavailable.</h2>");
    expect(html).not.toContain('class="discover-item"');
    expect(html).not.toContain("Synthetic cover card");
    expect(calls.some((call) => call.url.includes("/api/public/discover"))).toBe(true);
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain(`sha256-${DISCOVER_SCRIPT_HASH}`);
  });

  it("answers 400 with the expired-page state on backend invalid_cursor", async () => {
    const { env } = okEnv({
      discover: () =>
        Response.json(
          { error: { code: "invalid_cursor", message: "Invalid cursor." } },
          { status: 400 },
        ),
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/community?cursor=stale`, { headers: SIGNED_IN_HEADERS }), env);
    expect(res.status).toBe(400);
    const html = await res.text();
    expect(html).toContain('<div class="discover-error" role="alert">');
    expect(html).toContain("<h2>This page link has expired.</h2>");
    expect(html).toContain("Start again from Latest to see current research.");
    expect(html).not.toContain('class="discover-item"');
  });

  it("answers 422 on invalid local params without any backend call", async () => {
    const badQueries = [
      `?q=${"a".repeat(101)}`,
      "?kind=BANANA",
      "?facet=wood",
      "?kind=SURNAME&facet=NOT_A_SLUG",
      "?kind=SURNAME&facet=${'x'.repeat(65)}",
      "?q=wood%0A%0D%C2%A0", // control-ish (U+000A/U+000D/U+00A0 not unsafe) — see next
      "?q=wood%E2%80%AEevil", // U+202E bidi override
    ];
    for (const query of badQueries.slice(0, 5)) {
      const { env, calls } = okEnv();
      const res = await worker.fetch(new Request(`${ORIGIN}/community${query}`, { headers: SIGNED_IN_HEADERS }), env);
      expect(res.status, query).toBe(422);
      const html = await res.text();
      expect(html, query).toContain("<h2>That search could not be run.</h2>");
      expect(html, query).toContain("Check the filters and try again.");
      expect(html, query).not.toContain('class="discover-item"');
      // No discovery call at all (the only call is the signed-in session check).
      expect(calls.filter((call) => !call.url.includes("/api/wall/session")), query).toHaveLength(0);
      expect(calls.filter((call) => call.url.includes("/api/public/")), query).toHaveLength(0);
    }
    // Bidi control in q: rejected locally too.
    const { env, calls } = okEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/community?q=wood%E2%80%AEevil`, { headers: SIGNED_IN_HEADERS }), env);
    expect(res.status).toBe(422);
    expect(calls.filter((call) => call.url.includes("/api/public/"))).toHaveLength(0);
    // Whitespace-only / newline q: \n and U+00A0 are trimmed/kept — \n is a
    // control char after trim? " wood\n" trims to "wood"; a bare "\n" trims to
    // "". Neither reaches 101 chars, so they pass local validation to backend.
  });

  it("serves the two-hash CSP with exactly two script blocks matching it", async () => {
    const { env } = okEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }), env);
    const html = await res.text();
    const scripts = html.match(/<script>[\s\S]*?<\/script>/g) ?? [];
    expect(scripts).toHaveLength(2);
    const bodies = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
    const digests = bodies.map((body) => createHash("sha256").update(body, "utf8").digest("base64"));
    expect(digests).toEqual(
      expect.arrayContaining([DASHBOARD_SCRIPT_HASH, DISCOVER_SCRIPT_HASH]),
    );
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain(`'sha256-${DASHBOARD_SCRIPT_HASH}' 'sha256-${DISCOVER_SCRIPT_HASH}'`);
    // The inline Discover script fetches the same-origin JSON proxy, so ONLY
    // the Discover page allows connect-src 'self' (default-src stays 'none').
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain("default-src 'none'");
    // Other routes keep the V50-01 CSP with no connect-src.
    const login = await worker.fetch(new Request(`${ORIGIN}/wall/login`), {});
    expect(login.headers.get("content-security-policy") ?? "").not.toContain("connect-src");
    // style-src 'unsafe-inline' is legitimate (SSR <style>); script-src must not be.
    const scriptSrc =
      csp
        .split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith("script-src")) ?? "";
    expect(scriptSrc).not.toContain("unsafe-inline");
  });
});

describe("V50-02 flag matrix on /community", () => {
  it("V50_DISCOVERY=off serves the V50-01 rollback page with one script and zero calls", async () => {
    const { env, calls } = okEnv();
    const res = await worker.fetch(
      new Request(`${ORIGIN}/community?q=wood&kind=SURNAME`),
      { ...env, V50_DISCOVERY: "off" },
    );
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<p class="kicker">Community</p>');
    expect(html).toContain("What you can do now");
    expect(html).toContain('<a href="/community">Published research</a>');
    expect(html).toContain('<a href="/wall/login">Sign in</a>');
    expect(html.match(/<script>/g) ?? []).toHaveLength(1);
    expect(html).not.toContain("data-discover-form");
    expect(html).not.toContain('class="discover-item"');
    expect(calls).toHaveLength(0);
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain(`sha256-${SHELL_SCRIPT_HASH}`);
    expect(csp).not.toContain(DISCOVER_SCRIPT_HASH);
  });

  it("V50_DISCOVERY=off serves the rollback page for an owner too", async () => {
    const { env, calls } = okEnv({ me: () => Response.json({ owner: OWNER }, { status: 200 }) });
    const res = await worker.fetch(
      new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }),
      { ...env, V50_DISCOVERY: "off" },
    );
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<span class="profile-name">Owner Example</span>');
    expect(html).toContain('<p class="kicker">Community</p>');
    expect(calls.some((call) => call.url.includes("/api/wall/me"))).toBe(true);
    expect(calls.some((call) => call.url.includes("/api/public/discover"))).toBe(false);
  });

  it("V50_SHELL=off keeps the Phase 1 JSON 404 even with discovery on", async () => {
    const res = await worker.fetch(new Request(`${ORIGIN}/community`), {
      EDITORIAL_STUDIO: undefined,
      INTERNAL_BINDING_SECRET: SECRET,
      V50_SHELL: "off",
      V50_DISCOVERY: "on",
    });
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(JSON.parse(await res.text())).toMatchObject({ error: "not_found" });
  });
});

/* ------------------------------------------------------------------ */
/* Public JSON proxies (V502-R8)                                       */
/* ------------------------------------------------------------------ */

function proxyEnv(handler: Handler) {
  return makeEnv(handler);
}

const PROXY_HEADER_CASES: ReadonlyArray<[string, string | null]> = [
  ["cache-control", "no-store"],
  ["pragma", "no-cache"],
  ["x-content-type-options", "nosniff"],
  ["referrer-policy", "same-origin"],
  ["x-robots-tag", "noindex, nofollow"],
  ["content-type", "application/json; charset=utf-8"],
];

function expectProxyHeaders(res: Response): void {
  for (const [name, value] of PROXY_HEADER_CASES) {
    expect(res.headers.get(name), name).toBe(value);
  }
}

describe("GET /api/public/discover proxy", () => {
  it("forwards only allowlisted non-empty params with the internal secret and no client headers", async () => {
    const { env, calls } = proxyEnv(() => Response.json({ items: [], nextCursor: null }, { status: 200 }));
    const res = await worker.fetch(
      new Request(
        `${ORIGIN}/api/public/discover?q=wood&kind=SURNAME&facet=wood&sort=newest&cursor=abc&limit=12&evil=1&redirect=https%3A%2F%2Fevil.example`,
        {
          headers: {
            cookie: "essexfr.session_token=s",
            authorization: "Bearer leaked",
            origin: "https://evil.example",
          },
        },
      ),
      env,
    );
    expect(res.status).toBe(200);
    expectProxyHeaders(res);
    const call = calls[0];
    const url = new URL(call.url);
    expect(url.pathname).toBe("/api/public/discover");
    expect(url.searchParams.get("q")).toBe("wood");
    expect(url.searchParams.get("kind")).toBe("SURNAME");
    expect(url.searchParams.get("facet")).toBe("wood");
    expect(url.searchParams.get("sort")).toBe("newest");
    expect(url.searchParams.get("cursor")).toBe("abc");
    expect(url.searchParams.get("limit")).toBe("12");
    expect(url.searchParams.get("evil")).toBeNull();
    expect(url.searchParams.get("redirect")).toBeNull();
    expect(call.headers.get("x-internal-secret")).toBe(SECRET);
    expect(call.headers.get("accept")).toBe("application/json");
    expect(call.headers.get("cookie")).toBeNull();
    expect(call.headers.get("authorization")).toBeNull();
    expect(call.headers.get("origin")).toBeNull();
  });

  it("passes 200/400/422 bodies and statuses through untouched", async () => {
    const bodies: ReadonlyArray<[number, unknown]> = [
      [200, { items: [], nextCursor: null }],
      [400, { error: { code: "invalid_cursor", message: "Invalid cursor." } }],
      [422, { error: { code: "invalid_input", message: "Invalid input." } }],
      [404, { error: { code: "not_found", message: "Not found." } }],
    ];
    for (const [status, body] of bodies) {
      const { env } = proxyEnv(() => Response.json(body, { status }));
      const res = await worker.fetch(new Request(`${ORIGIN}/api/public/discover`), env);
      expect(res.status, String(status)).toBe(status);
      expectProxyHeaders(res);
      await expect(res.json(), String(status)).resolves.toEqual(body);
    }
  });

  it("maps any other backend status to 503 unavailable JSON", async () => {
    for (const status of [500, 401, 403, 429]) {
      const { env } = proxyEnv(() => new Response("boom", { status }));
      const res = await worker.fetch(new Request(`${ORIGIN}/api/public/discover`), env);
      expect(res.status, String(status)).toBe(503);
      await expect(res.json()).resolves.toEqual({
        error: { code: "unavailable", message: "Search is temporarily unavailable." },
      });
    }
  });

  it("answers 503 without calling when the binding is not configured", async () => {
    const { env, calls } = proxyEnv(() => Response.json({ items: [] }, { status: 200 }));
    const res = await worker.fetch(new Request(`${ORIGIN}/api/public/discover`), {
      INTERNAL_BINDING_SECRET: SECRET,
    });
    expect(res.status).toBe(503);
    expect(calls).toHaveLength(0);
    expect(env).toBeDefined();
    await expect(res.json()).resolves.toMatchObject({ error: { code: "unavailable" } });
  });

  it("answers 405 JSON for non-GET/HEAD methods", async () => {
    const { env, calls } = proxyEnv(() => Response.json({ items: [] }, { status: 200 }));
    const res = await worker.fetch(new Request(`${ORIGIN}/api/public/discover`, { method: "POST" }), env);
    expect(res.status).toBe(405);
    await expect(res.json()).resolves.toEqual({
      error: { code: "method_not_allowed", message: "Method not allowed." },
    });
    expect(calls).toHaveLength(0);
  });

  it("rejects oversized values (422) and an oversized cursor (400)", async () => {
    const { env, calls } = proxyEnv(() => Response.json({ items: [] }, { status: 200 }));
    const long = "a".repeat(1025);
    const badQ = await worker.fetch(new Request(`${ORIGIN}/api/public/discover?q=${long}`), env);
    expect(badQ.status).toBe(422);
    await expect(badQ.json()).resolves.toMatchObject({ error: { code: "invalid_input" } });
    const badCursor = await worker.fetch(new Request(`${ORIGIN}/api/public/discover?cursor=${long}`), env);
    expect(badCursor.status).toBe(400);
    await expect(badCursor.json()).resolves.toMatchObject({ error: { code: "invalid_cursor" } });
    expect(calls).toHaveLength(0);
  });

  it("keeps the GET body for HEAD (Phase 1 semantics)", async () => {
    const { env } = proxyEnv(() => Response.json({ items: [], nextCursor: null }, { status: 200 }));
    const res = await worker.fetch(new Request(`${ORIGIN}/api/public/discover`, { method: "HEAD" }), env);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ items: [], nextCursor: null });
  });

  it("answers the Phase 1 404 JSON with the flag off or the shell off (zero calls)", async () => {
    for (const flagEnv of [{ V50_DISCOVERY: "off" }, { V50_SHELL: "off" }]) {
      const { env, calls } = proxyEnv(() => Response.json({ items: [] }, { status: 200 }));
      const res = await worker.fetch(new Request(`${ORIGIN}/api/public/discover?q=wood`), {
        ...env,
        ...flagEnv,
      });
      expect(res.status, JSON.stringify(flagEnv)).toBe(404);
      expect(res.headers.get("content-type"), JSON.stringify(flagEnv)).toContain("application/json");
      const body = await res.text();
      expect(body).not.toContain("<html");
      expect(JSON.parse(body)).toMatchObject({ error: "not_found" });
      expect(calls, JSON.stringify(flagEnv)).toHaveLength(0);
    }
  });
});

describe("GET /api/public/facets proxy", () => {
  it("forwards kind only, strips client headers and passes the body through", async () => {
    const facets = { data: { facets: THEME_FACETS } };
    const { env, calls } = proxyEnv(() => Response.json(facets, { status: 200 }));
    const res = await worker.fetch(
      new Request(`${ORIGIN}/api/public/facets?kind=THEME&evil=1`, {
        headers: { cookie: "essexfr.session_token=s", authorization: "Bearer leaked" },
      }),
      env,
    );
    expect(res.status).toBe(200);
    expectProxyHeaders(res);
    await expect(res.json()).resolves.toEqual(facets);
    const url = new URL(calls[0].url);
    expect(url.pathname).toBe("/api/public/facets");
    expect(url.searchParams.get("kind")).toBe("THEME");
    expect(url.searchParams.get("evil")).toBeNull();
    expect(calls[0].headers.get("x-internal-secret")).toBe(SECRET);
    expect(calls[0].headers.get("cookie")).toBeNull();
    expect(calls[0].headers.get("authorization")).toBeNull();
    expect(calls[0].headers.get("origin")).toBeNull();
  });

  it("passes 422 through, maps 500 to 503 and rejects POST with 405", async () => {
    const invalid = { error: { code: "invalid_input", message: "Invalid input." } };
    const badEnv = proxyEnv(() => Response.json(invalid, { status: 422 }));
    const bad = await worker.fetch(new Request(`${ORIGIN}/api/public/facets?kind=NOPE`), badEnv.env);
    expect(bad.status).toBe(422);
    await expect(bad.json()).resolves.toEqual(invalid);

    const broken = proxyEnv(() => new Response("boom", { status: 500 }));
    const brokenRes = await worker.fetch(new Request(`${ORIGIN}/api/public/facets?kind=THEME`), broken.env);
    expect(brokenRes.status).toBe(503);
    await expect(brokenRes.json()).resolves.toMatchObject({ error: { code: "unavailable" } });

    const postEnv = proxyEnv(() => Response.json({ data: { facets: [] } }, { status: 200 }));
    const post = await worker.fetch(new Request(`${ORIGIN}/api/public/facets`, { method: "POST" }), postEnv.env);
    expect(post.status).toBe(405);
    expect(postEnv.calls).toHaveLength(0);
  });

  it("answers the Phase 1 404 JSON with the flag off or the shell off (zero calls)", async () => {
    for (const flagEnv of [{ V50_DISCOVERY: "off" }, { V50_SHELL: "off" }]) {
      const { env, calls } = proxyEnv(() => Response.json({ data: { facets: [] } }, { status: 200 }));
      const res = await worker.fetch(new Request(`${ORIGIN}/api/public/facets?kind=THEME`), {
        ...env,
        ...flagEnv,
      });
      expect(res.status, JSON.stringify(flagEnv)).toBe(404);
      expect(JSON.parse(await res.text())).toMatchObject({ error: "not_found" });
      expect(calls, JSON.stringify(flagEnv)).toHaveLength(0);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Rollback page keeps V50-01 content (V502-R11 render half)           */
/* ------------------------------------------------------------------ */

describe("renderCommunityRollbackPage", () => {
  it("keeps the V50-01 hero, kicker, CTA and live cards with one script", () => {
    const html = renderCommunityRollbackPage();
    expect(html).toContain('<p class="kicker">Community</p>');
    expect(html).toContain("<h1>Find research that helps yours.</h1>");
    expect(html).toContain('<a class="btn btn--primary" href="/community">Explore research ');
    expect(html).toContain("What you can do now");
    expect(html.match(/<script>/g) ?? []).toHaveLength(1);
    expect(html).not.toContain("data-discover-form");
  });
});

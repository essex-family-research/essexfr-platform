// Discover feed contract (spec V502-R6/R7/R8/R11/R12/R13 + brief
// discover-sync 2026-12-28): the ONE renderer for guest AND signed-in —
// feed rendering (hero, search, chips, cards, states, escaping, no counts,
// no cream, no eyebrow, shared-with-you labels), SSR route behaviour through
// worker.fetch with a fake EDITORIAL_STUDIO binding (guest → public feed,
// signed-in → session-scoped /api/discover), the V50_DISCOVERY flag matrix,
// the CSPs (guest two-hash [menubar + guest], signed-in three-hash
// [dashboard + menubar + guest]), and the JSON proxies
// (public allowlist + header stripping + the member-path cookie routing).

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import worker from "../index";
import type { Env } from "../env";
import { GUEST_SCRIPT, GUEST_SCRIPT_HASH } from "./guest-script";
import { renderCommunityPage, renderCommunityRollbackPage, type DiscoverView } from "./pages";
import type { DiscoverItem } from "../discovery/api";
import {
  canonicalCommunityUrl,
  legacyCommunityRedirect,
  readCommunityCriteria,
} from "./criteria";
import { cspHeaderHashes, SHELL_SCRIPT_HASH } from "../shell/script-hash";
import { MENUBAR_SCRIPT_HASH } from "../shell/menubar-script";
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

const DASHBOARD_USER = {
  displayName: "Owner Example",
  username: "ownerexample",
  email: "owner@synthetic.invalid",
  avatarUrl: null,
  avatarTheme: "wine" as const,
  role: "OWNER" as const,
};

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
  const start = html.indexOf('<main id="main"');
  const end = html.indexOf("</main>");
  expect(start).toBeGreaterThanOrEqual(0);
  expect(end).toBeGreaterThan(start);
  return html.slice(start, end + "</main>".length);
}

function cardOf(html: string): string {
  const start = html.indexOf('<article class="card');
  expect(start).toBeGreaterThanOrEqual(0);
  const end = html.indexOf("</article>", start);
  expect(end).toBeGreaterThanOrEqual(start);
  return html.slice(start, end + "</article>".length);
}

/** The ONE feed main fragment, guest document (no session). */
const feedHtml = (v: DiscoverView): string => renderCommunityPage({ view: v });
/** The SAME fragment inside the dashboard shell (signed in). */
const memberHtml = (v: DiscoverView): string =>
  renderCommunityPage({ view: v, dashboard: DASHBOARD_USER });

/* ------------------------------------------------------------------ */
/* Feed rendering — ONE renderer, both audiences (discover-sync)       */
/* ------------------------------------------------------------------ */

describe("Discover feed render — hero and search band (shared fragment)", () => {
  const html = feedHtml(view({ items: [item()], themeFacets: THEME_FACETS }));
  const main = mainOf(html);

  it("renders the guest hero without any kicker/eyebrow, on BOTH shells", () => {
    for (const markup of [main, mainOf(memberHtml(view({ items: [item()] })))]) {
      expect(markup).toContain("<h1>Discover</h1>");
      expect(markup).toContain(
        "Public research from Essex researchers — browse by surname, parish, record type and historical theme.",
      );
      expect(markup).not.toContain('class="kicker"');
      expect(markup).not.toMatch(/cream/i);
    }
    // BOTH shells carry the canonical shared menubar; they differ by account
    // state and the dashboard chrome only.
    expect(html).toContain('<header id="top" class="site-header"');
    expect(html).toContain('class="signin" href="/wall/login"');
    expect(html).not.toContain('<aside class="dash-side"');
    const memberDoc = memberHtml(view());
    expect(memberDoc).toContain('<aside class="dash-side"');
    expect(memberDoc).toContain('class="avatarBtn"'); // logged-in avatar state
    expect(memberDoc).not.toContain('href="/wall/login"');
    expect(memberDoc).not.toContain('href="/wall/signup"');
    expect(memberDoc).not.toContain(">Sign in<");
    expect(memberDoc).not.toContain(">Create account<");
  });

  it("renders the real GET search form with a Search button", () => {
    expect(main).toContain('<form class="search" method="get" action="/community" role="search" data-discover-form>');
    expect(main).toContain('<input id="discover-search" name="q" type="search" maxlength="100"');
    expect(main).toContain('autocomplete="off"');
    expect(main).toContain('<button type="submit">Search</button>');
    expect(main).toContain('aria-label="Search public research"');
  });

  it("keeps the active filter in canonical hidden inputs so no-JS search preserves it", () => {
    const withFilter = mainOf(
      feedHtml(view({ kind: "PARISH", facet: "synthetic-parish", q: "wood" })),
    );
    expect(withFilter).toContain('<input type="hidden" name="parish" value="synthetic-parish">');
    expect(withFilter).not.toContain('name="facet"');
    expect(withFilter).toContain('value="wood"');

    // Canonical multi-facet + sort view: every criterion rides along, never a cursor.
    const multi = mainOf(
      feedHtml(
        view({
          q: "wood",
          facets: { SURNAME: "wood", PARISH: "thorndon" },
          kinds: {},
          sort: "oldest",
          cursor: "cursor-2",
        }),
      ),
    );
    expect(multi).toContain('<input type="hidden" name="surname" value="wood">');
    expect(multi).toContain('<input type="hidden" name="parish" value="thorndon">');
    expect(multi).toContain('<input type="hidden" name="sort" value="oldest">');
    expect(multi).not.toContain('name="cursor"');
    expect(multi).not.toContain('name="kind"');

    // Kind-only selection stays the canonical `kind` hidden input.
    const kindOnly = mainOf(feedHtml(view({ kinds: { SURNAME: true } })));
    expect(kindOnly).toContain('<input type="hidden" name="kind" value="SURNAME">');
    // The no-JS sort control is always present; kind-only stays canonical.
    expect(kindOnly).toContain('data-discover-sort');
  });

  it("shows the static Newest sort label (no relevance or appreciated option)", () => {
    expect(main).toContain('Sorted by <b>Newest</b>');
    expect(main).not.toMatch(/Most appreciated|relevance/i);
  });

  // brief gridlist 2026-12-28: the pre-sync Discover's grid/list toggle is
  // RESTORED for both audiences in this one shared fragment (was asserted
  // absent in round 1 — the requirement changed with Michael 01:01).
  it("renders BOTH grid/list view buttons (pre-sync markup) in the shared fragment", () => {
    const member = mainOf(memberHtml(view({ items: [item()] })));
    for (const markup of [main, member]) {
      expect(markup).toContain('<div class="discover-viewtoggle" role="group" aria-label="View">');
      expect(markup).toContain(
        '<button type="button" class="discover-viewbtn" data-discover-view="grid" aria-pressed="true" aria-label="Grid view">',
      );
      expect(markup).toContain(
        '<button type="button" class="discover-viewbtn" data-discover-view="list" aria-pressed="false" aria-label="List view">',
      );
      // Both glyphs are the pre-sync 18×18 stroke icons (4-square grid, rows list).
      expect(markup).toContain('<rect x="3" y="3" width="7" height="7" rx="1"/>');
      expect(markup).toContain('<line x1="8" y1="6" x2="21" y2="6"/>');
      // Exactly two toggle buttons, no more.
      expect(markup.match(/discover-viewbtn/g) ?? []).toHaveLength(2);
    }
    // Old position: right after the static "Sorted by Newest" label, above the results.
    const sortAt = main.indexOf("Sorted by");
    const toggleAt = main.indexOf("discover-viewtoggle");
    const resultsAt = main.indexOf("data-discover-results");
    expect(sortAt).toBeGreaterThanOrEqual(0);
    expect(toggleAt).toBeGreaterThan(sortAt);
    expect(resultsAt).toBeGreaterThan(toggleAt);
    // The guest document and the dashboard page differ ONLY by the shell.
    expect(member.indexOf("discover-viewtoggle")).toBeGreaterThanOrEqual(0);
  });

  it("starts in grid mode on the server and lets the script swap the mode class on the results container", () => {
    const html = feedHtml(view({ items: [item()] }));
    expect(html).toContain('<div class="g-results g-view-grid" id="discover-results" data-discover-results');
    // The container carries the mode class; cards render inside it, so search /
    // filter / load-more results follow the current mode with no re-render.
    const start = html.indexOf('<div class="g-results');
    expect(start).toBeGreaterThanOrEqual(0);
    const container = html.slice(start, html.indexOf(">", start) + 1);
    expect(container).toBe(
      '<div class="g-results g-view-grid" id="discover-results" data-discover-results data-member="false" data-kind="" data-facet="" aria-busy="false">',
    );
    expect(GUEST_SCRIPT).toContain('results.classList.add("g-view-" + view)');
  });

  // qa-verdict BUG-2 (2026-12-28): the JS-rendered empty state must know
  // which audience it is on, so a signed-in page never gains a guest
  // "Create account" CTA. The flag lives on the results container the script
  // already scopes every dynamic render to.
  it("marks the results container with data-member — true inside the shell, false for guests", () => {
    const guest = mainOf(feedHtml(view({ items: [item()] })));
    expect(guest).toContain('data-discover-results data-member="false" data-kind=""');
    const member = mainOf(memberHtml(view({ items: [item()] })));
    expect(member).toContain('data-discover-results data-member="true" data-kind=""');
    // The script reads exactly that attribute before adding the guest CTA.
    expect(GUEST_SCRIPT).toContain('results.getAttribute("data-member") !== "true"');
    expect(GUEST_SCRIPT).toContain('link.setAttribute("href", "/wall/signup")');
  });
});

describe("Discover feed render — chips and Themes menu (shared fragment)", () => {
  it("renders Latest active by default and the three kind chips", () => {
    const main = mainOf(feedHtml(view({ themeFacets: THEME_FACETS })));
    expect(main).toContain('<nav class="chips" aria-label="Filter by facet">');
    expect(main).toContain('<a class="chip on" href="/community" aria-current="true">Latest</a>');
    expect(main).toContain('<a class="chip" href="/community?kind=SURNAME">Surnames</a>');
    expect(main).toContain('<a class="chip" href="/community?kind=PARISH">Parishes</a>');
    expect(main).toContain('<a class="chip" href="/community?kind=RECORD_TYPE">Documents</a>');
    expect(main).toContain('<details class="g-themes">');
  });

  it("marks the selected kind chip active and preserves q across chips", () => {
    const main = mainOf(feedHtml(view({ q: "wood", kind: "SURNAME", themeFacets: THEME_FACETS })));
    expect(main).toContain('<a class="chip" href="/community?q=wood">Latest</a>');
    expect(main).toContain(
      '<a class="chip on" href="/community?q=wood&amp;kind=SURNAME" aria-current="true">Surnames</a>',
    );
    expect(main).toContain('href="/community?q=wood&amp;kind=PARISH"');
  });

  it("opens the Themes menu on real THEME facet links", () => {
    const main = mainOf(feedHtml(view({ themeFacets: THEME_FACETS })));
    expect(main).toContain('<summary class="chip">Themes ');
    expect(main).toContain('<a href="/community?kind=THEME">All themes</a>');
    expect(main).toContain('<a href="/community?kind=THEME&amp;facet=synthetic-theme-one">Synthetic Theme One</a>');
    // Real navigation anchors, no fabricated theme names anywhere.
    expect(main).not.toMatch(/Parish life|Settlement|Migration/);
  });

  it("renders a plain disabled chip (never a dead button) when no THEME facets exist", () => {
    const main = mainOf(feedHtml(view({ themeFacets: [] })));
    expect(main).toContain('<span class="chip chip--off" aria-disabled="true">Themes</span>');
    expect(main).not.toContain("g-themes");
  });
});

describe("Discover feed render — cards (shared fragment, DSC-14)", () => {
  const html = feedHtml(view({ items: [item({ featured: true })] }));
  const card = cardOf(html);

  it("renders the first card as Featured with the real cover through the media gateway", () => {
    // One cover id → a single-image Featured card (no slideshow, no dots).
    expect(card).toContain('<article class="card feat rv" data-article-slug="synthetic-cover-card" data-featured="true" tabindex="-1">');
    expect(card).toContain(`<img src="/media/${COVER_ID}" alt="" decoding="async">`);
    expect(card).toContain('<a href="/community/synthetic-cover-card" data-discover-card-link>Synthetic cover card</a>');
    expect(card).not.toContain('class="dots"');
    expect(card).not.toMatch(/data:image\//);
    expect(card).not.toMatch(/https?:\/\//);
  });

  it("runs the 2-image slideshow (dots + eager second slide) when the item carries mediaIds", () => {
    const slide = cardOf(
      feedHtml(
        view({
          items: [
            item({
              mediaIds: [COVER_ID, "33333333-3333-4333-8333-333333333333"],
              featured: true,
            }),
          ],
        }),
      ),
    );
    expect(slide).toContain('<article class="card feat slide rv" data-article-slug="synthetic-cover-card" data-featured="true" tabindex="-1">');
    expect(slide).toContain('<span class="dots" aria-hidden="true">');
    expect(slide.match(/<img /g) ?? []).toHaveLength(2);
    expect(slide).toContain(' src="/media/33333333-3333-4333-8333-333333333333" alt="" loading="eager"');
  });

  // brief gridlist 2026-12-28: LIST mode shows every field off the SAME card
  // markup (mode is pure CSS), including the shared label and slideshow.
  it("list mode card carries image/slideshow, title, excerpt, author, category, shared label and the real link", () => {
    const card = cardOf(
      memberHtml(
        view({
          items: [
            item({
              mediaIds: [COVER_ID, "33333333-3333-4333-8333-333333333333"],
              sharedBy: { displayName: "Synthetic Sharer", initials: "SS" },
            }),
          ],
        }),
      ),
    );
    // Media layer wraps the slideshow (both images + dots) for both modes.
    expect(card).toContain('<div class="media"><img class="on" src="/media/22222222-2222-4222-8222-222222222222" alt="" decoding="async"><img src="/media/33333333-3333-4333-8333-333333333333" alt="" loading="eager" decoding="async"><div class="scrim"></div><span class="dots"');
    expect(card).toContain("Shared with you · Synthetic Sharer");
    expect(card).toContain("<p>A synthetic excerpt for the feed.</p>");
    expect(card).toContain('<div class="meta"><span class="av" aria-hidden="true">SO</span><b>Synthetic Owner</b>');
    expect(card).toContain('<a href="/community/synthetic-cover-card" data-discover-card-link>Synthetic cover card</a>');
    expect(card).toContain("Synthetic Surname"); // category chip (grid shows the same one)
  });

  it("renders the facet tag chip (Featured on the first card) and plain-text author", () => {
    expect(card).toContain('<span class="tag">Synthetic Surname · Featured</span>');
    // Author is plain text in the meta line, never a link (D9/V50-03).
    expect(card).toContain('<span class="av" aria-hidden="true">SO</span><b>Synthetic Owner</b>');
    expect(card.slice(card.indexOf('<div class="meta">'))).not.toContain("<a");
    // Non-featured card: the facet label only (drop the first card first).
    const twoCards = memberHtml(view({ items: [item(), item({ slug: "synthetic-second" })] }));
    const second = cardOf(twoCards.replace(/<article class="card[\s\S]*?<\/article>/, ""));
    expect(second).toContain('<span class="tag">Synthetic Surname</span>');
    expect(second).not.toContain("Featured");
  });

  it("renders the excerpt under the title when present", () => {
    expect(card).toContain("<p>A synthetic excerpt for the feed.</p>");
    const bare = cardOf(feedHtml(view({ items: [item({ excerpt: null, facets: [], coverMediaId: null })] })));
    expect(bare).not.toContain("<p>A synthetic");
    // Missing featured is false and no facet → no tag at all, never a fake label.
    expect(bare).not.toContain('class="tag"');
    expect(bare).not.toContain("Synthetic Surname");
    expect(bare).not.toContain("<img"); // no cover → no image, honest card
  });

  it("labels a shared card with 'Shared with you · <sharer>' and never a public one", () => {
    const shared = cardOf(
      feedHtml(
        view({
          items: [
            item({
              slug: "synthetic-shared",
              sharedBy: { displayName: "Synthetic Sharer", initials: "SS" },
            }),
          ],
        }),
      ),
    );
    expect(shared).toContain("Shared with you · Synthetic Sharer");
    expect(shared).toContain('class="tag"');
    // Public cards (no sharedBy) never carry the label.
    expect(card).not.toContain("Shared with you");
    // Escaped like everything else.
    const hostile = cardOf(
      feedHtml(
        view({
          items: [item({ sharedBy: { displayName: '<script>alert("x")</script>', initials: "<>" } })],
        }),
      ),
    );
    expect(hostile).not.toContain("<script>alert");
    expect(hostile).toContain("Shared with you · &lt;script&gt;");
  });

  it("renders no counts, hearts, comments or bookmarks anywhere (D9)", () => {
    for (const markup of [html, memberHtml(view({ items: [item()] }))]) {
      expect(markup).not.toMatch(/[♡◯▱]/);
      expect(markup).not.toMatch(/\bhearts?\b|\bcomments?\b|\bbookmarks?\b|\bappreciat/i);
      expect(markup).not.toMatch(/\d+\s+(?:researchers|members|results|likes)\b/i);
      expect(markup).not.toContain("Most appreciated");
    }
  });

  it("escapes hostile titles, excerpts, authors and facet labels", () => {
    const nasty = '<script>alert("x")</script> & \'quotes\'';
    const escaped = memberHtml({
      ...view(),
      items: [
        item({
          title: nasty,
          excerpt: nasty,
          author: { displayName: nasty, initials: "<>" },
          facets: [{ kind: "THEME", slug: "synthetic-theme", label: nasty }],
        }),
      ],
    });
    expect(escaped).not.toContain("<script>alert");
    expect(escaped).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(escaped).toContain('<span class="av" aria-hidden="true">&lt;&gt;</span>');
    // The only three <script> blocks on the signed-in page are the dashboard
    // shell, the shared menubar and the shared Discover scripts.
    expect(escaped.match(/<script>/g) ?? []).toHaveLength(3);
  });
});

describe("Discover feed render — empty, error and load-more states (shared fragment)", () => {
  it("renders the inline empty state with a working reset link (guest keeps its Create account CTA)", () => {
    const main = mainOf(feedHtml(view({ q: "zzz-no-match", themeFacets: THEME_FACETS })));
    expect(main).toContain('<div class="g-empty">');
    expect(main).toContain("<h3>No published research matches these filters.</h3>");
    expect(main).toContain('class="btn btn--dark" href="/community">Show Latest');
    expect(main).not.toContain('class="card');
    expect(main).not.toContain("g-error");
  });

  it("drops the Create account button from the unfiltered empty state inside the shell", () => {
    const memberMain = mainOf(memberHtml(view({ themeFacets: [] })));
    expect(memberMain).toContain("<h3>Public research is just getting started.</h3>");
    expect(memberMain).not.toContain("Create account");
    const guestMain = mainOf(feedHtml(view({ themeFacets: [] })));
    expect(guestMain).toContain('class="btn" href="/wall/signup">Create account');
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
      const main = mainOf(feedHtml(view({ error })));
      expect(main, title).toContain('<div class="g-error" role="alert">');
      expect(main, title).toContain(`<h3>${title}</h3>`);
      expect(main, body).toContain(`<p>${body}</p>`);
      expect(main, title).toContain('class="btn btn--dark" href="/community">Show Latest');
      expect(main, title).not.toContain('class="card');
      expect(main, title).not.toContain("g-empty");
      expect(main, title).not.toContain("g-more");
    }
  });

  it("renders the Load more link with the cursor and keeps the filters", () => {
    const main = mainOf(
      feedHtml({
        ...view({
          q: "wood",
          kind: "SURNAME",
          facet: "synthetic-surname",
          items: [item()],
          nextCursor: "abc+def/==",
          themeFacets: THEME_FACETS,
        }),
      }),
    );
    expect(main).toContain('<p class="g-more">');
    expect(main).toContain(
      'data-discover-more href="/community?q=wood&amp;kind=SURNAME&amp;facet=synthetic-surname&amp;cursor=abc%2Bdef%2F%3D%3D">Load more research</a>',
    );
  });

  it("omits Load more when there is no next page", () => {
    const main = mainOf(feedHtml(view({ items: [item()], nextCursor: null })));
    expect(main).not.toContain("g-more");
  });

  it("always renders the status line and the results region attributes", () => {
    const main = mainOf(feedHtml(view({ items: [item()] })));
    expect(main).toContain('<p class="g-status" data-discover-status role="status" aria-live="polite"></p>');
    expect(main).toContain('id="discover-results" data-discover-results');
    expect(main).toContain('data-kind="" data-facet="" aria-busy="false"');
    const filtered = mainOf(feedHtml(view({ kind: "THEME", facet: "synthetic-theme-one" })));
    expect(filtered).toContain('data-kind="THEME" data-facet="synthetic-theme-one"');
    expect(main).not.toContain("Read the full blog listing");
    expect(main).not.toContain('href="/blog');
  });

  it("renders exactly one role=status (the results toast) and one aria-live per page", () => {
    for (const markup of [
      feedHtml(view({ items: [item()] })),
      feedHtml(view({ error: { kind: "unavailable" } })),
    ]) {
      expect(markup.match(/role="status"/g) ?? []).toHaveLength(1);
      expect(markup.match(/aria-live=/g) ?? []).toHaveLength(1);
    }
  });

  it("keeps every icon a viewBox-24 aria-hidden stroke SVG", () => {
    const main = mainOf(feedHtml(view({ items: [item({ coverMediaId: null })] })));
    const svgs = main.match(/<svg[^>]*>/g) ?? [];
    expect(svgs.length).toBeGreaterThan(0);
    for (const svg of svgs) {
      expect(svg, svg).toContain('viewBox="0 0 24 24"');
      expect(svg, svg).toContain('aria-hidden="true"');
      expect(svg, svg).toContain("stroke=");
    }
  });
});

/* ------------------------------------------------------------------ */
/* Route behaviour through worker.fetch (V502-R6/R8/R11 + sync)        */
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
    // Session-scoped member feed (signed-in /community → discover-sync).
    if (call.url.includes("/api/discover?") || call.url.endsWith("/api/discover")) {
      if (overrides.discover) return overrides.discover(call);
      return Response.json({ items: BACKEND_ITEMS, nextCursor: "next-cursor" }, { status: 200 });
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
  it("renders the backend's real cards in the shared markup (cover card + bare card + Load more)", async () => {
    const { env } = okEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain(`<img src="/media/${COVER_ID}" alt="" decoding="async">`);
    expect(html).toContain('<a href="/community/synthetic-cover-card" data-discover-card-link>Synthetic cover card</a>');
    expect(html).toContain('<a href="/community/synthetic-bare-card" data-discover-card-link>Synthetic bare card</a>');
    expect(html).toContain('data-discover-more href="/community?cursor=next-cursor"');
    expect(html).toContain("Synthetic Theme One"); // real THEME menu
    expect(html).not.toContain('<div class="g-empty">');
    // Facet counts from the backend are never rendered (D9).
    expect(html).not.toMatch(/>3<\//);
    // Signed-in only adds the shell — no guest auth CTAs (the stylesheet may
    // mention the words in comments; the VISIBLE text must not carry them).
    expect(html).toContain('<aside class="dash-side"');
    expect(html).not.toContain(">Create account<");
    expect(html).not.toContain(">Sign in<");
    expect(html).not.toContain('href="/wall/signup"');
  });

  it("forwards canonical q/facet/cursor to the SESSION-scoped /api/discover with sort and limit and the cookie", async () => {
    const { env, calls } = okEnv();
    const res = await worker.fetch(
      new Request(`${ORIGIN}/community?q=wood&surname=wood&cursor=opaque-cursor&junk=1`, {
        headers: SIGNED_IN_HEADERS,
      }),
      env,
    );
    expect(res.status).toBe(200);
    const discover = calls.find((call) => call.url.includes("/api/discover"));
    expect(discover).toBeDefined();
    const url = new URL(discover?.url ?? "");
    expect(url.hostname).toBe("editorial-studio.internal");
    expect(url.pathname).toBe("/api/discover");
    expect(url.searchParams.get("q")).toBe("wood");
    expect(url.searchParams.getAll("facet")).toEqual(["SURNAME:wood"]);
    expect(url.searchParams.get("kind")).toBeNull();
    expect(url.searchParams.get("cursor")).toBe("opaque-cursor");
    expect(url.searchParams.get("sort")).toBe("newest");
    expect(url.searchParams.get("limit")).toBe("12");
    expect(url.searchParams.get("junk")).toBeNull();
    // Member call pattern: internal secret + the reader's cookie (so the
    // studio can resolve the session), never authorization/origin.
    const headers = discover?.headers;
    expect(headers?.get("x-internal-secret")).toBe(SECRET);
    expect(headers?.get("cookie")).toBe(SIGNED_IN_HEADERS.cookie);
    expect(headers?.get("authorization")).toBeNull();
    expect(headers?.get("origin")).toBeNull();
    // The signed-in feed never reads the cookie-free public feed directly.
    expect(calls.some((call) => call.url.includes("/api/public/discover"))).toBe(false);
    // No `facets` array in the stub response → fallback fetches all five
    // vocabularies in parallel (options without filtered counts).
    const vocabKinds = calls
      .filter((call) => call.url.includes("/api/public/facets"))
      .map((call) => new URL(call.url).searchParams.get("kind"));
    expect(vocabKinds).toEqual(["SURNAME", "PARISH", "RECORD_TYPE", "PERIOD", "THEME"]);
  });

  it("resolves the signed-in user only when a cookie is present; guests hit the public feed", async () => {
    const anonymous = okEnv();
    await worker.fetch(new Request(`${ORIGIN}/community`), anonymous.env);
    expect(anonymous.calls.some((call) => call.url.includes("/api/wall/session"))).toBe(false);
    expect(anonymous.calls.some((call) => call.url.includes("/api/wall/me"))).toBe(false);
    expect(anonymous.calls.some((call) => call.url.includes("/api/public/discover"))).toBe(true);
    expect(anonymous.calls.some((call) => call.url.includes("/api/discover?"))).toBe(false);
    // The guest call never carries a cookie.
    const publicCall = anonymous.calls.find((call) => call.url.includes("/api/public/discover"));
    expect(publicCall?.headers.get("cookie")).toBeNull();

    const signedIn = okEnv();
    const res = await worker.fetch(
      new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }),
      signedIn.env,
    );
    expect(res.status).toBe(200);
    expect(signedIn.calls.some((call) => call.url.includes("/api/wall/session"))).toBe(true);
    expect(signedIn.calls.some((call) => call.url.includes("/api/discover?"))).toBe(true);
    const html = await res.text();
    expect(html).toContain("Owner Example");
    expect(html).toContain('class="dash-avatar"');
  });

  it("falls back to the public feed when the member feed answers 401/403 (stale session)", async () => {
    const { env, calls } = okEnv({
      discover: (call) =>
        call.url.includes("/api/discover")
          ? Response.json({ error: { code: "unauthorized", message: "Sign in required." } }, { status: 401 })
          : Response.json({ items: [item()], nextCursor: null }, { status: 200 }),
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<aside class="dash-side"');
    expect(html).toContain("Synthetic cover card");
    expect(calls.some((call) => call.url.includes("/api/discover?"))).toBe(true);
    expect(calls.some((call) => call.url.includes("/api/public/discover"))).toBe(true);
  });

  it("answers 503 with the honest error state and no cards when the backend fails", async () => {
    const { env, calls } = okEnv({
      discover: () => new Response("boom", { status: 500 }),
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }), env);
    expect(res.status).toBe(503);
    const html = await res.text();
    expect(html).toContain('<div class="g-error" role="alert" data-discover-error>');
    expect(html).toContain("<h3>Search is temporarily unavailable.</h3>");
    expect(html).not.toContain('class="card');
    expect(html).not.toContain("Synthetic cover card");
    expect(calls.some((call) => call.url.includes("/api/discover"))).toBe(true);
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain(`sha256-${GUEST_SCRIPT_HASH}`);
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
    expect(html).toContain('<div class="g-error" role="alert" data-discover-error>');
    expect(html).toContain("<h3>This page link has expired.</h3>");
    expect(html).toContain("Start again from Latest to see current research.");
    expect(html).not.toContain('class="card');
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
      expect(html, query).toContain("<h3>That search could not be run.</h3>");
      expect(html, query).toContain("Check the filters and try again.");
      expect(html, query).not.toContain('class="card');
      // No discovery call at all (the only call is the signed-in session check).
      expect(calls.filter((call) => !call.url.includes("/api/wall/session")), query).toHaveLength(0);
      expect(calls.filter((call) => call.url.includes("/api/public/")), query).toHaveLength(0);
      expect(calls.filter((call) => call.url.includes("/api/discover")), query).toHaveLength(0);
    }
    // Bidi control in q: rejected locally too.
    const { env, calls } = okEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/community?q=wood%E2%80%AEevil`, { headers: SIGNED_IN_HEADERS }), env);
    expect(res.status).toBe(422);
    expect(calls.filter((call) => call.url.includes("/api/public/"))).toHaveLength(0);
    expect(calls.filter((call) => call.url.includes("/api/discover"))).toHaveLength(0);
    // Whitespace-only / newline q: \n and U+00A0 are trimmed/kept — \n is a
    // control char after trim? " wood\n" trims to "wood"; a bare "\n" trims to
    // "". Neither reaches 101 chars, so they pass local validation to backend.
  });

  it("serves the three-hash CSP (dashboard + menubar + shared Discover script) with exactly three script blocks matching it", async () => {
    const { env } = okEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/community`, { headers: SIGNED_IN_HEADERS }), env);
    const html = await res.text();
    const scripts = html.match(/<script>[\s\S]*?<\/script>/g) ?? [];
    expect(scripts).toHaveLength(3);
    const bodies = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
    const digests = bodies.map((body) => createHash("sha256").update(body, "utf8").digest("base64"));
    // Document order: dashboard shell script, menubar script, Discover client.
    expect(digests).toEqual([DASHBOARD_SCRIPT_HASH, MENUBAR_SCRIPT_HASH, GUEST_SCRIPT_HASH]);
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toBe(
      cspHeaderHashes(
        [DASHBOARD_SCRIPT_HASH, MENUBAR_SCRIPT_HASH, GUEST_SCRIPT_HASH],
        { connectSelf: true },
      ),
    );
    expect(csp).toContain(
      `'sha256-${DASHBOARD_SCRIPT_HASH}' 'sha256-${MENUBAR_SCRIPT_HASH}' 'sha256-${GUEST_SCRIPT_HASH}'`,
    );
    // The shared Discover script fetches the same-origin JSON proxy, so ONLY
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

  it("serves the guest document to cookie-less readers with TWO scripts under the guest CSP", async () => {
    const { env } = okEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/community`), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain("<h1>Discover</h1>");
    expect(html).toContain('<header id="top" class="site-header"');
    expect(html).not.toContain('<aside class="dash-side"');
    // GUEST_SCRIPT in <head> + MENUBAR_SCRIPT before </body>.
    expect(html.match(/<script>/g) ?? []).toHaveLength(2);
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toBe(
      cspHeaderHashes([MENUBAR_SCRIPT_HASH, GUEST_SCRIPT_HASH], { connectSelf: true }),
    );
    expect(csp).toContain(`sha256-${GUEST_SCRIPT_HASH}`);
    expect(csp).not.toContain(DASHBOARD_SCRIPT_HASH);
  });
});

describe("V50-02 flag matrix on /community", () => {
  it("V50_DISCOVERY=off serves the V50-01 rollback page with two scripts (shell + menubar) and zero calls", async () => {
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
    // Shell script + the shared menubar script (the v11 header ships both).
    expect(html.match(/<script>/g) ?? []).toHaveLength(2);
    const bodies = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1] ?? "");
    const digests = bodies.map((body) => createHash("sha256").update(body, "utf8").digest("base64"));
    expect(digests).toEqual([SHELL_SCRIPT_HASH, MENUBAR_SCRIPT_HASH]);
    expect(html).not.toContain("data-discover-form");
    expect(html).not.toContain('class="card');
    expect(calls).toHaveLength(0);
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toBe(cspHeaderHashes([SHELL_SCRIPT_HASH, MENUBAR_SCRIPT_HASH]));
    expect(csp).toContain(`sha256-${SHELL_SCRIPT_HASH}`);
    expect(csp).toContain(`sha256-${MENUBAR_SCRIPT_HASH}`);
    expect(csp).not.toContain(GUEST_SCRIPT_HASH);
    expect(csp).not.toContain("connect-src"); // only the Discover feed allows it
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
    expect(calls.some((call) => call.url.includes("/api/discover"))).toBe(false);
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
/* JSON proxies: public (cookie-free) + member (cookie routing)        */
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
    // The PUBLIC path never forwards identity — even when the client sent one.
    expect(call.headers.get("cookie")).toBeNull();
    expect(call.headers.get("authorization")).toBeNull();
    expect(call.headers.get("origin")).toBeNull();
  });

  it("passes 200/400/422/404 bodies and statuses through untouched", async () => {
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

describe("GET /api/discover proxy (the shared script's path, discover-sync)", () => {
  it("rewrites cookie-less requests to the public feed with the same allowlist and no cookie", async () => {
    const { env, calls } = proxyEnv(() => Response.json({ items: [], nextCursor: null }, { status: 200 }));
    const res = await worker.fetch(
      new Request(`${ORIGIN}/api/discover?q=wood&kind=SURNAME&evil=1`),
      env,
    );
    expect(res.status).toBe(200);
    expectProxyHeaders(res);
    const url = new URL(calls[0].url);
    expect(url.pathname).toBe("/api/public/discover");
    expect(url.searchParams.get("q")).toBe("wood");
    expect(url.searchParams.get("kind")).toBe("SURNAME");
    expect(url.searchParams.get("evil")).toBeNull();
    expect(calls[0].headers.get("cookie")).toBeNull();
    expect(calls[0].headers.get("x-internal-secret")).toBe(SECRET);
  });

  it("forwards the session cookie ONLY on this member path, and falls back to the public feed on 401/403", async () => {
    const { env, calls } = proxyEnv((call) =>
      call.url.includes("/api/discover")
        ? Response.json({ error: { code: "unauthorized", message: "Sign in required." } }, { status: 401 })
        : Response.json({ items: [], nextCursor: null }, { status: 200 }),
    );
    const res = await worker.fetch(
      new Request(`${ORIGIN}/api/discover?q=wood`, { headers: SIGNED_IN_HEADERS }),
      env,
    );
    // Stale session → the proxy retries the public feed instead of failing.
    expect(res.status).toBe(200);
    expect(calls).toHaveLength(2);
    const [memberCall, publicCall] = calls;
    expect(new URL(memberCall.url).pathname).toBe("/api/discover");
    expect(memberCall.headers.get("cookie")).toBe(SIGNED_IN_HEADERS.cookie);
    expect(new URL(publicCall.url).pathname).toBe("/api/public/discover");
    expect(publicCall.headers.get("cookie")).toBeNull();

    // A healthy member 200 passes through with the body untouched.
    const member = { items: [], nextCursor: null };
    const ok = proxyEnv(() => Response.json(member, { status: 200 }));
    const okRes = await worker.fetch(
      new Request(`${ORIGIN}/api/discover`, { headers: SIGNED_IN_HEADERS }),
      ok.env,
    );
    expect(okRes.status).toBe(200);
    await expect(okRes.json()).resolves.toEqual(member);
    expect(ok.calls).toHaveLength(1);
    expect(new URL(ok.calls[0].url).pathname).toBe("/api/discover");
    expect(ok.calls[0].headers.get("cookie")).toBe(SIGNED_IN_HEADERS.cookie);
  });

  it("answers 405 and the flag/shell-off 404 without calling", async () => {
    const { env, calls } = proxyEnv(() => Response.json({ items: [] }, { status: 200 }));
    const post = await worker.fetch(new Request(`${ORIGIN}/api/discover`, { method: "POST" }), env);
    expect(post.status).toBe(405);
    expect(calls).toHaveLength(0);
    for (const flagEnv of [{ V50_DISCOVERY: "off" }, { V50_SHELL: "off" }]) {
      const res = await worker.fetch(new Request(`${ORIGIN}/api/discover?q=wood`), { ...env, ...flagEnv });
      expect(res.status, JSON.stringify(flagEnv)).toBe(404);
      expect(JSON.parse(await res.text())).toMatchObject({ error: "not_found" });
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
  it("keeps the V50-01 hero, kicker, CTA and live cards with the shell + menubar scripts", () => {
    const html = renderCommunityRollbackPage();
    expect(html).toContain('<p class="kicker">Community</p>');
    expect(html).toContain("<h1>Find research that helps yours.</h1>");
    expect(html).toContain('<a class="btn btn--primary" href="/community">Explore research ');
    expect(html).toContain("What you can do now");
    expect(html.match(/<script>/g) ?? []).toHaveLength(2);
    const bodies = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1] ?? "");
    const digests = bodies.map((body) => createHash("sha256").update(body, "utf8").digest("base64"));
    expect(digests).toEqual([SHELL_SCRIPT_HASH, MENUBAR_SCRIPT_HASH]);
    expect(html).not.toContain("data-discover-form");
  });
});

describe("GET /api/discover/* member sub-path proxies (discover-sync)", () => {
  it("forwards articles/media reads with the cookie and passes 200/401/404 through", async () => {
    const { env, calls } = proxyEnv((call) => {
      if (call.url.includes("/api/discover/articles/")) {
        return call.headers.get("cookie")
          ? Response.json({ data: { article: { slug: "synthetic-shared" } } }, { status: 200 })
          : Response.json({ error: { code: "unauthorized" } }, { status: 401 });
      }
      if (call.url.includes("/api/discover/media/")) {
        return new Response("IMG", {
          status: 200,
          headers: { "content-type": "image/webp", "content-length": "3", "content-disposition": "inline" },
        });
      }
      return Response.json({ error: { code: "not_found" } }, { status: 404 });
    });

    // Signed in: cookie rides along, 200 body passes through untouched.
    const ok = await worker.fetch(
      new Request(`${ORIGIN}/api/discover/articles/synthetic-shared`, { headers: SIGNED_IN_HEADERS }),
      env,
    );
    expect(ok.status).toBe(200);
    expectProxyHeaders(ok);
    await expect(ok.json()).resolves.toEqual({ data: { article: { slug: "synthetic-shared" } } });
    expect(calls[0].headers.get("cookie")).toBe(SIGNED_IN_HEADERS.cookie);
    expect(calls[0].headers.get("x-internal-secret")).toBe(SECRET);
    expect(calls[0].headers.get("authorization")).toBeNull();

    // No session: the member endpoint's 401 reaches the client (never a
    // cookie-less fallback that could mask the permission answer).
    const anon = await worker.fetch(new Request(`${ORIGIN}/api/discover/articles/synthetic-shared`), env);
    expect(anon.status).toBe(401);
    expect(calls[1].headers.get("cookie")).toBeNull();

    // Media bytes pass through; unknown member content stays 404.
    const media = await worker.fetch(
      new Request(`${ORIGIN}/api/discover/media/22222222-2222-4222-8222-222222222222`, { headers: SIGNED_IN_HEADERS }),
      env,
    );
    expect(media.status).toBe(200);
    expect(media.headers.get("content-type")).toBe("image/webp");

    // POST is never proxied to the browser (the share form posts server-side).
    const post = await worker.fetch(
      new Request(`${ORIGIN}/api/discover/shares`, { method: "POST", headers: SIGNED_IN_HEADERS }),
      env,
    );
    expect(post.status).toBe(405);
    expect(calls.every((c) => !c.url.includes("/api/discover/shares"))).toBe(true);
  });

  it("answers the flag/shell-off 404 without calling (sub-paths included)", async () => {
    const { env, calls } = proxyEnv(() => Response.json({ data: {} }, { status: 200 }));
    for (const flagEnv of [{ V50_DISCOVERY: "off" }, { V50_SHELL: "off" }]) {
      const res = await worker.fetch(
        new Request(`${ORIGIN}/api/discover/articles/synthetic-shared`, { headers: SIGNED_IN_HEADERS }),
        { ...env, ...flagEnv },
      );
      expect(res.status, JSON.stringify(flagEnv)).toBe(404);
    }
    expect(calls).toHaveLength(0);
  });
});

/* ------------------------------------------------------------------ */
/* Task 1.5 — canonical criteria codec, legacy 301 and validation      */
/* ------------------------------------------------------------------ */

describe("canonical /community criteria codec", () => {
  it("builds canonical URLs in the fixed order with defaults omitted and cursor last", () => {
    expect(canonicalCommunityUrl({ q: null, facets: {}, kinds: {}, sort: "newest" })).toBe("/community");
    expect(
      canonicalCommunityUrl({
        q: " wood ",
        facets: { THEME: "probate", PARISH: "thorndon", SURNAME: "wood" },
        kinds: {},
        sort: "oldest",
      }),
    ).toBe("/community?q=wood&surname=wood&parish=thorndon&theme=probate&sort=oldest");
    expect(
      canonicalCommunityUrl(
        {
          q: "wood",
          facets: {},
          kinds: { SURNAME: true },
          sort: "newest",
        },
        { cursor: "abc+def/==" },
      ),
    ).toBe("/community?q=wood&kind=SURNAME&cursor=abc%2Bdef%2F%3D%3D");
    expect(
      canonicalCommunityUrl({
        q: null,
        facets: { RECORD_TYPE: "wills", PERIOD: "1650-1700" },
        kinds: {},
        sort: "title",
      }),
    ).toBe("/community?record_type=wills&period=1650-1700&sort=title");
  });

  it("parses canonical criteria and normalizes whitespace q", () => {
    const ok = readCommunityCriteria("?q=%20wood%20&surname=wood&parish=thorndon&sort=oldest&debug=1");
    expect(ok.status).toBe("ok");
    if (ok.status !== "ok") return;
    expect(ok.criteria).toEqual({
      q: "wood",
      facets: { SURNAME: "wood", PARISH: "thorndon" },
      kinds: {},
      sort: "oldest",
    });
    expect(ok.canonicalPath).toBe("/community?q=wood&surname=wood&parish=thorndon&sort=oldest");

    const blank = readCommunityCriteria("?q=%20%20%20&sort=");
    expect(blank.status).toBe("ok");
    if (blank.status !== "ok") return;
    expect(blank.criteria.q).toBeNull();
    expect(blank.criteria.sort).toBe("newest");

    const relevance = readCommunityCriteria("?q=wood&sort=relevance");
    expect(relevance.status).toBe("ok");
    if (relevance.status === "ok") expect(relevance.criteria.sort).toBe("relevance");

    const unknownSlug = readCommunityCriteria("?parish=nowhere");
    expect(unknownSlug.status).toBe("ok");
    if (unknownSlug.status === "ok") expect(unknownSlug.criteria.facets).toEqual({ PARISH: "nowhere" });

    const kindOnly = readCommunityCriteria("?kind=SURNAME");
    expect(kindOnly.status).toBe("ok");
    if (kindOnly.status !== "ok") return;
    expect(kindOnly.criteria.facets).toEqual({});
    expect(kindOnly.criteria.kinds).toEqual({ SURNAME: true });
  });

  it("rejects every invalid case in the validation matrix", () => {
    const invalidQueries: ReadonlyArray<[string, string]> = [
      [`?q=${"a".repeat(101)}`, "q_too_long"],
      ["?q=wood%0Aevil", "q_unsafe"],
      ["?q=wood%E2%80%AEevil", "q_unsafe"],
      ["?q=wood&q=turner", "duplicate_q"],
      ["?sort=oldest&sort=newest", "duplicate_sort"],
      ["?sort=banana", "invalid_sort"],
      ["?sort=relevance", "relevance_requires_q"],
      ["?q=%20%20&sort=relevance", "relevance_requires_q"],
      ["?surname=Wood", "invalid_slug"],
      [`?surname=${"x".repeat(65)}`, "invalid_slug"],
      ["?surname=%E0%A4%A", "invalid_slug"],
      ["?surname=wood-", "invalid_slug"],
      ["?parish=thorndon&parish=hutton", "duplicate_facet_param"],
      ["?kind=banana", "invalid_kind"],
      ["?kind=SURNAME&surname=wood", "mixed_kind_slug"],
      ["?kind=SURNAME&kind=PARISH", "duplicate_kind"],
      ["?facet=wood", "facet_without_kind"],
      ["?kind=SURNAME&facet=NOT_A_SLUG", "invalid_slug"],
      ["?kind=SURNAME&facet=wood&surname=wood", "duplicate_facet_kind"],
      ["?cursor=a&cursor=b", "duplicate_cursor"],
    ];
    for (const [query, reason] of invalidQueries) {
      const parsed = readCommunityCriteria(query);
      expect(parsed.status, query).toBe("invalid");
      if (parsed.status === "invalid") expect(parsed.reason, query).toBe(reason);
    }
  });

  it("maps legacy kind+facet to a canonical redirect and leaves kind-only alone", () => {
    expect(legacyCommunityRedirect("?kind=THEME&facet=probate&q=woods&sort=oldest")).toBe(
      "/community?q=woods&theme=probate&sort=oldest",
    );
    expect(legacyCommunityRedirect("?kind=SURNAME&facet=wood&cursor=p12")).toBe(
      "/community?surname=wood&cursor=p12",
    );
    // Other canonical criteria are preserved alongside the legacy pair.
    expect(
      legacyCommunityRedirect("?kind=PARISH&facet=thorndon&q=wood&theme=probate&sort=title&cursor=c2"),
    ).toBe("/community?q=wood&parish=thorndon&theme=probate&sort=title&cursor=c2");
    // kind-only is already canonical, invalid input is never redirected.
    expect(legacyCommunityRedirect("?kind=SURNAME")).toBeNull();
    expect(legacyCommunityRedirect("?kind=SURNAME&facet=NOT_A_SLUG")).toBeNull();
    expect(legacyCommunityRedirect("?facet=wood")).toBeNull();
  });
});

describe("/community legacy 301, validation and multi-facet route wiring", () => {
  it("answers GET/HEAD legacy kind+facet with 301 Location before any session or backend call", async () => {
    for (const method of ["GET", "HEAD"] as const) {
      const { env, calls } = okEnv();
      const res = await worker.fetch(
        new Request(`${ORIGIN}/community?kind=THEME&facet=probate&q=woods&sort=oldest`, {
          method,
          headers: SIGNED_IN_HEADERS,
        }),
        env,
      );
      expect(res.status, method).toBe(301);
      expect(res.headers.get("location")).toBe("/community?q=woods&theme=probate&sort=oldest");
      expect(res.headers.get("cache-control")).toBe("private, no-store");
      expect(res.headers.get("pragma")).toBe("no-cache");
      expect(res.headers.get("vary")).toContain("Cookie");
      expect(await res.text()).toBe("");
      // Cheap redirect: no session probe, no discovery call, no facets call.
      expect(calls, method).toHaveLength(0);
    }
    const { env, calls } = okEnv();
    const withCursor = await worker.fetch(
      new Request(`${ORIGIN}/community?kind=SURNAME&facet=wood&q=wo&cursor=p12&junk=1`),
      env,
    );
    expect(withCursor.status).toBe(301);
    expect(withCursor.headers.get("location")).toBe("/community?q=wo&surname=wood&cursor=p12");
    expect(calls).toHaveLength(0);
  });

  it("keeps kind-only URLs canonical at 200 and forwards kind=KIND", async () => {
    const { env, calls } = okEnv();
    const res = await worker.fetch(new Request(`${ORIGIN}/community?kind=SURNAME`), env);
    expect(res.status).toBe(200);
    const discover = calls.find((call) => call.url.includes("/api/public/discover"));
    const url = new URL(discover?.url ?? "");
    expect(url.searchParams.get("kind")).toBe("SURNAME");
    expect(url.searchParams.get("facet")).toBeNull();
    expect(url.searchParams.get("sort")).toBe("newest");
    expect(url.searchParams.get("limit")).toBe("12");
    const html = await res.text();
    expect(html).toContain('data-discover-active-filter');
    expect(html).toContain('data-filter-key="kind:SURNAME"');
    expect(html).toContain('Any surname');
  });

  it("answers every invalid matrix case with 422 and zero backend/session calls", async () => {
    const badQueries = [
      `?q=${"a".repeat(101)}`,
      "?q=wood%0Aevil",
      "?q=wood%E2%80%AEevil",
      "?q=wood&q=turner",
      "?sort=oldest&sort=newest",
      "?sort=banana",
      "?sort=relevance",
      "?q=%20%20&sort=relevance",
      "?kind=BANANA",
      "?kind=SURNAME&surname=wood",
      "?surname=Wood",
      "?surname=%E0%A4%A",
      `?surname=${"x".repeat(65)}`,
      "?parish=thorndon&parish=hutton",
      "?facet=wood",
      "?kind=SURNAME&facet=NOT_A_SLUG",
      "?kind=SURNAME&facet=wood&surname=wood",
    ];
    for (const query of badQueries) {
      const { env, calls } = okEnv();
      const res = await worker.fetch(
        new Request(`${ORIGIN}/community${query}`, { headers: SIGNED_IN_HEADERS }),
        env,
      );
      expect(res.status, query).toBe(422);
      const html = await res.text();
      expect(html, query).toContain('<div class="g-error" role="alert" data-discover-error>');
      expect(html, query).toContain("<h3>That search could not be run.</h3>");
      expect(html, query).not.toContain('class="card');
      // Validation happens before any discovery call; the signed-in session
      // probe is the only call the route may make for rendering the shell.
      expect(
        calls.filter((call) => !call.url.includes("/api/wall/session")),
        query,
      ).toHaveLength(0);
    }
  });

  it("treats whitespace-only q as absent and forwards multi-facet criteria in canonical order", async () => {
    const blank = okEnv();
    const blankRes = await worker.fetch(new Request(`${ORIGIN}/community?q=%20%20%20`), blank.env);
    expect(blankRes.status).toBe(200);
    const blankUrl = new URL(
      blank.calls.find((call) => call.url.includes("/api/public/discover"))?.url ?? "",
    );
    expect(blankUrl.searchParams.get("q")).toBeNull();
    expect(blankUrl.searchParams.get("sort")).toBe("newest");

    const { env, calls } = okEnv();
    const res = await worker.fetch(
      new Request(`${ORIGIN}/community?q=wood&parish=thorndon&surname=wood&sort=title&junk=1`),
      env,
    );
    expect(res.status).toBe(200);
    const discover = calls.find((call) => call.url.includes("/api/public/discover"));
    const url = new URL(discover?.url ?? "");
    expect(url.searchParams.getAll("facet")).toEqual(["SURNAME:wood", "PARISH:thorndon"]);
    expect(url.searchParams.get("sort")).toBe("title");
    expect(url.searchParams.get("limit")).toBe("12");
    expect(url.searchParams.get("junk")).toBeNull();
    const html = await res.text();
    // SSR composition uses the normalized criteria: canonical hidden inputs,
    // canonical link and canonical shareable URL.
    expect(html).toMatch(
      /<link rel="canonical" href="https:\/\/preview\.example\/community\?q=wood&amp;surname=wood&amp;parish=thorndon&amp;sort=title"/,
    );
    expect(html).toContain('<input type="hidden" name="surname" value="wood">');
    expect(html).toContain('<input type="hidden" name="parish" value="thorndon">');
    expect(html).toContain('<input type="hidden" name="sort" value="title">');
    expect(html).not.toContain('name="facet"');
  });

  it("renders the filtered empty state for an unknown well-formed slug (200)", async () => {
    const { env, calls } = okEnv({
      discover: () =>
        Response.json({ items: [], nextCursor: null, total: 0, facets: [] }, { status: 200 }),
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/community?parish=nowhere`), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<div class="g-empty" data-discover-empty><h3>No published research matches these filters.</h3>');
    const url = new URL(
      calls.find((call) => call.url.includes("/api/public/discover"))?.url ?? "",
    );
    expect(url.searchParams.getAll("facet")).toEqual(["PARISH:nowhere"]);
    // `facets: []` is a present facets array → no vocabulary fallback calls.
    expect(calls.some((call) => call.url.includes("/api/public/facets"))).toBe(false);
  });

  it("uses first-page API facets (filtered counts) without calling the vocabulary fallback", async () => {
    const facets = [
      { kind: "SURNAME", slug: "wood", label: "Wood Surname", count: 2 },
      { kind: "THEME", slug: "probate", label: "Probate Theme", count: 4 },
    ];
    const { env, calls } = okEnv({
      discover: () => Response.json({ items: [item()], nextCursor: null, total: 37, facets }, { status: 200 }),
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/community`), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    // themeFacets derived from the THEME entries of the first-page facets,
    // rendered as canonical picker options with filtered counts.
    expect(html).toContain('data-facet-kind="THEME"');
    expect(html).toContain('data-facet-slug="probate"');
    expect(html).toContain('href="/community?theme=probate"');
    expect(html).toContain('data-facet-count>4<');
    expect(calls.some((call) => call.url.includes("/api/public/facets"))).toBe(false);
    // Card markup never renders counts (D9).
    const card = cardOf(html);
    expect(card).not.toContain('data-facet-count');
  });

  it("falls back to all five vocabularies when the response lacks facets", async () => {
    const vocab: Record<string, unknown[]> = {
      SURNAME: [{ kind: "SURNAME", slug: "wood", label: "Wood Surname", count: 5 }],
      PARISH: [{ kind: "PARISH", slug: "thorndon", label: "Thorndon Parish", count: 3 }],
      RECORD_TYPE: [{ kind: "RECORD_TYPE", slug: "wills", label: "Wills", count: 2 }],
      PERIOD: [{ kind: "PERIOD", slug: "1650-1700", label: "1650–1700", count: 1 }],
      THEME: [{ kind: "THEME", slug: "probate", label: "Probate Theme", count: 4 }],
    };
    const { env, calls } = okEnv({
      discover: () => Response.json({ items: [item()], nextCursor: null, total: 12 }, { status: 200 }),
      facets: (call) => {
        const kind = new URL(call.url).searchParams.get("kind") ?? "";
        return Response.json({ data: { facets: vocab[kind] ?? [] } }, { status: 200 });
      },
    });
    const res = await worker.fetch(new Request(`${ORIGIN}/community`), env);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('href="/community?theme=probate"');
    const kinds = calls
      .filter((call) => call.url.includes("/api/public/facets"))
      .map((call) => new URL(call.url).searchParams.get("kind"));
    expect(kinds).toEqual(["SURNAME", "PARISH", "RECORD_TYPE", "PERIOD", "THEME"]);
    // Fallback options are shown without filtered numbers and rendered as
    // canonical picker links.
    expect(html).toContain('href="/community?theme=probate"');
    expect(html).not.toMatch(/data-facet-count[^>]*>\d+</);
  });

  it("forwards relevance only with a query and keeps unknown parameters dropped", async () => {
    const bad = okEnv();
    const badRes = await worker.fetch(new Request(`${ORIGIN}/community?sort=relevance`), bad.env);
    expect(badRes.status).toBe(422);
    expect(bad.calls).toHaveLength(0);

    const good = okEnv();
    const goodRes = await worker.fetch(
      new Request(`${ORIGIN}/community?q=wood&sort=relevance&admin=true`),
      good.env,
    );
    expect(goodRes.status).toBe(200);
    const url = new URL(
      good.calls.find((call) => call.url.includes("/api/public/discover"))?.url ?? "",
    );
    expect(url.searchParams.get("q")).toBe("wood");
    expect(url.searchParams.get("sort")).toBe("relevance");
    expect(url.searchParams.get("admin")).toBeNull();
  });
});

describe("discover proxy uses the shared allowlist helper (repeated facet + duplicates)", () => {
  it("forwards repeated facet params in order and drops unknown params", async () => {
    const { env, calls } = proxyEnv(() => Response.json({ items: [], nextCursor: null }, { status: 200 }));
    const res = await worker.fetch(
      new Request(
        `${ORIGIN}/api/public/discover?q=wood&facet=SURNAME:wood&facet=PARISH:thorndon&sort=oldest&limit=12&debug=1&admin=true`,
        { headers: { cookie: "essexfr.session_token=s", authorization: "Bearer leaked" } },
      ),
      env,
    );
    expect(res.status).toBe(200);
    expectProxyHeaders(res);
    const url = new URL(calls[0].url);
    expect(url.pathname).toBe("/api/public/discover");
    expect(url.searchParams.getAll("facet")).toEqual(["SURNAME:wood", "PARISH:thorndon"]);
    expect(url.searchParams.get("q")).toBe("wood");
    expect(url.searchParams.get("sort")).toBe("oldest");
    expect(url.searchParams.get("limit")).toBe("12");
    expect(url.searchParams.get("debug")).toBeNull();
    expect(url.searchParams.get("admin")).toBeNull();
    expect(calls[0].headers.get("cookie")).toBeNull();
    expect(calls[0].headers.get("authorization")).toBeNull();
  });

  it("relays duplicate scalar params to the backend so its 422 invalid_input passes through", async () => {
    const invalid = { error: { code: "invalid_input", message: "Duplicate q." } };
    const { env, calls } = proxyEnv((call) => {
      const url = new URL(call.url);
      const duplicateQ = url.searchParams.getAll("q").length > 1;
      const duplicateSort = url.searchParams.getAll("sort").length > 1;
      return Response.json(invalid, { status: duplicateQ || duplicateSort ? 422 : 200 });
    });
    const dupQ = await worker.fetch(new Request(`${ORIGIN}/api/public/discover?q=wood&q=turner`), env);
    expect(dupQ.status).toBe(422);
    expect(await dupQ.json()).toEqual(invalid);
    expect(new URL(calls[0].url).searchParams.getAll("q")).toEqual(["wood", "turner"]);

    const dupSort = await worker.fetch(
      new Request(`${ORIGIN}/api/public/discover?sort=oldest&sort=newest`),
      env,
    );
    expect(dupSort.status).toBe(422);
    expect(new URL(calls[1].url).searchParams.getAll("sort")).toEqual(["oldest", "newest"]);
  });

  it("keeps empty facet values for honest backend rejection and rejects oversized facets", async () => {
    const { env, calls } = proxyEnv(() => Response.json({ items: [] }, { status: 200 }));
    const emptyFacet = await worker.fetch(
      new Request(`${ORIGIN}/api/public/discover?facet=&facet=PARISH:thorndon&q=`),
      env,
    );
    expect(emptyFacet.status).toBe(200);
    const forwarded = new URL(calls[0].url);
    expect(forwarded.searchParams.getAll("facet")).toEqual(["", "PARISH:thorndon"]);
    expect(forwarded.searchParams.has("q")).toBe(false);

    const longEnv = proxyEnv(() => Response.json({ items: [] }, { status: 200 }));
    const long = await worker.fetch(
      new Request(`${ORIGIN}/api/public/discover?facet=${encodeURIComponent(`PARISH:${"x".repeat(2000)}`)}`),
      longEnv.env,
    );
    expect(long.status).toBe(422);
    await expect(long.json()).resolves.toMatchObject({ error: { code: "invalid_input" } });
    expect(longEnv.calls).toHaveLength(0);
  });

  it("forwards repeated facet params on the member /api/discover path with the cookie only there", async () => {
    const { env, calls } = proxyEnv(() => Response.json({ items: [], nextCursor: null }, { status: 200 }));
    const res = await worker.fetch(
      new Request(
        `${ORIGIN}/api/discover?facet=PARISH:thorndon&facet=SURNAME:wood&sort=title`,
        { headers: SIGNED_IN_HEADERS },
      ),
      env,
    );
    expect(res.status).toBe(200);
    const url = new URL(calls[0].url);
    expect(url.pathname).toBe("/api/discover");
    expect(url.searchParams.getAll("facet")).toEqual(["PARISH:thorndon", "SURNAME:wood"]);
    expect(url.searchParams.get("sort")).toBe("title");
    expect(calls[0].headers.get("cookie")).toBe(SIGNED_IN_HEADERS.cookie);
  });
});

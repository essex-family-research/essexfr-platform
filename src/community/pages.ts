// /community — V50-02 Discover feed (openspec project-public-discovery-and-
// owner-library §4.2, spec V502-R6/R13) plus the kept V50-01 rollback view
// (V502-R11: with V50_DISCOVERY=off the hero + live-links page renders
// exactly as V50-01) and the shared 404.
//
// Render rules for the feed: app-context v50 shell (sidebar + pill + footer);
// NO kicker/eyebrow anywhere on the page (Michael's directive); white
// section backgrounds only (--colors-surface / --section--tile, never cream);
// no border/divider declarations; token-only CSS; every dynamic value
// escaped; cards show real covers through the public media gateway or the
// token fallback tile — never a stock image, never fabricated data, never
// counts/social proof; author names are plain text + initials, never links.

import { escapeAttr, escapeHtml } from "../design/components";
import type { DiscoverItem, FacetKind, PublicFacet } from "../discovery/api";
import { renderDashboardContent } from "../dashboard/content";
import type { DashboardUser } from "../dashboard/types";
import { communityImageSrc } from "../media/community-webp";
import { DISCOVER_SCRIPT } from "./discover-script";
import { renderShellPage, type ShellOwner } from "../shell/shell";

/* -------------------------------------------------------------------------
 * COMMUNITY_CSS — token-only: no colour literals, no border declarations
 * (border-radius is a radius, not a line), no cream band on this page.
 * ---------------------------------------------------------------------- */

/** Page styles for /community: token-only, no colour literals, no borders. */
export const COMMUNITY_CSS = `
.community-hero-inner { max-width: 46rem; }
/* Signed-in (dashboard shell): the hero, the search band and the result cards
   must share ONE left axis in the main region beside the sidebar. The guest
   46rem centre cap re-centres the narrower hero box, pushing it ~(wrap-46rem)/2
   to the RIGHT of the .wrap the search/cards use — a big dead gap left of the
   hero. In the shell the hero box IS the shared .wrap; guest pages keep the
   centred 46rem cap (this selector only matches inside .dash-main). */
.dash-main .community-hero-inner { max-width: none; }
.community-live-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--spacing-gutter);
}
@media (min-width: 768px) {
  .community-live-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.community-live-card {
  background: var(--colors-surface);
  border-radius: var(--radius-card);
  box-shadow: var(--shadows-card);
  padding: 28px;
}
.community-live-card p { margin: 0; color: var(--colors-gray); }
.community-live-title { margin: 0 0 8px; font-size: 20px; }
.community-live-title a { color: var(--colors-title); text-decoration: none; }
.community-live-title a:hover { color: var(--colors-accent); }
.btn-icon { display: inline-flex; align-items: center; }

/* ---- V50-02 Discover feed ---- */

.discover-band .wrap { display: grid; gap: 28px; }
.discover-search { max-width: 46rem; margin: 0; }
.discover-search label {
  display: block;
  margin-bottom: 10px;
  font-size: 1.125rem;
  font-weight: 600;
  color: var(--colors-title);
}
.discover-searchbox {
  display: flex;
  flex-wrap: wrap;
  align-items: stretch;
  gap: 12px;
  padding: 10px;
  background: var(--colors-surface);
  border-radius: var(--radius-card);
  box-shadow: var(--shadows-card);
}
.discover-searchbox input {
  flex: 1 1 260px;
  min-width: 0;
  min-height: 48px;
  padding: 10px 16px;
  font-family: var(--fonts-sans);
  font-size: 1.0625rem;
  color: var(--colors-ink);
  background: var(--colors-bg);
  border: 0;
  border-radius: var(--radius-pill);
}
.discover-search-btn { display: inline-flex; align-items: center; gap: 8px; min-height: 48px; border: 0; }

.discover-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.discover-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 8px 18px;
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--colors-surface);
  color: var(--colors-accent);
  font-size: 1rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color var(--motion-durations-fast) var(--motion-easing-standard),
    color var(--motion-durations-fast) var(--motion-easing-standard);
}
.discover-chip:hover { background: var(--colors-bg); }
.discover-chip.is-active,
.discover-chip.is-active:hover { background: var(--colors-accent); color: var(--colors-on-accent); }
.discover-chip--disabled {
  background: var(--colors-surface);
  color: var(--colors-gray);
  opacity: 0.6;
  cursor: default;
}
.discover-themes { position: relative; display: inline-flex; }
.discover-menu {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  z-index: 30;
  min-width: 250px;
  max-height: 320px;
  overflow-y: auto;
  margin: 0;
  padding: 8px;
  list-style: none;
  background: var(--colors-surface);
  border-radius: var(--radius-card);
  box-shadow: var(--shadows-raised);
}
.discover-menu li { margin: 0; }
.discover-menu a {
  display: flex;
  align-items: center;
  min-height: 44px;
  padding: 8px 14px;
  border-radius: var(--radius-fig);
  color: var(--colors-title);
  font-size: 1.0625rem;
  text-decoration: none;
  transition: background-color var(--motion-durations-fast) var(--motion-easing-standard);
}
.discover-menu a:hover { background: var(--colors-tile); color: var(--colors-accent); }

.discover-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.discover-sort { margin: 0; color: var(--colors-gray); font-size: 1.0625rem; }
.discover-sort strong { color: var(--colors-title); }
.discover-viewtoggle { display: inline-flex; gap: 8px; }
.discover-viewbtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 48px;
  min-height: 48px;
  padding: 8px;
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--colors-surface);
  color: var(--colors-gray);
  cursor: pointer;
  transition:
    background-color var(--motion-durations-fast) var(--motion-easing-standard),
    color var(--motion-durations-fast) var(--motion-easing-standard);
}
.discover-viewbtn:hover { background: var(--colors-bg); color: var(--colors-accent); }
.discover-viewbtn[aria-pressed="true"] { background: var(--colors-accent); color: var(--colors-on-accent); }

.discover-status {
  margin: 0;
  min-height: 1.5em;
  color: var(--colors-gray);
  font-size: 1.0625rem;
}
.discover-results-section .wrap { display: grid; gap: 24px; }

.discover-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--spacing-gutter);
}
@media (min-width: 768px) {
  .discover-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (min-width: 1120px) {
  .discover-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
.discover-item { min-width: 0; }
.discover-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  background: var(--colors-surface);
  border-radius: var(--radius-card);
  box-shadow: var(--shadows-card);
  transition: box-shadow var(--motion-durations-fast) var(--motion-easing-standard);
}
.discover-card:hover { box-shadow: var(--shadows-raised); }
.discover-cover {
  display: block;
  aspect-ratio: 16 / 10;
  min-width: 0;
  overflow: hidden;
  border-radius: var(--radius-fig);
  background: var(--colors-tile);
}
.discover-cover img { width: 100%; height: 100%; object-fit: cover; }
.discover-cover-fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
  height: 100%;
  padding: 20px;
  background: var(--colors-tile);
  color: var(--colors-gray);
  text-align: center;
  font-size: 1rem;
}
.discover-card-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 22px;
}
.discover-card-top { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin: 0; }
.discover-badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 12px;
  border-radius: var(--radius-pill);
  background: var(--colors-accent);
  color: var(--colors-on-accent);
  font-size: 0.875rem;
  font-weight: 700;
}
.discover-author { display: inline-flex; align-items: center; gap: 8px; color: var(--colors-gray); font-size: 1rem; }
.discover-initials {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: var(--radius-pill);
  background: var(--colors-tile);
  color: var(--colors-title);
  font-size: 0.8125rem;
  font-weight: 700;
}
.discover-card-title { margin: 0; font-size: 1.5rem; line-height: 1.25; letter-spacing: -0.01em; }
.discover-card-title a { color: var(--colors-title); text-decoration: none; }
.discover-card-title a:hover { color: var(--colors-accent); }
.discover-card-excerpt {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin: 0;
  color: var(--colors-gray);
  font-size: 1.0625rem;
  line-height: 1.55;
}
.discover-card-meta { margin: 0; color: var(--colors-gray); font-size: 1rem; }
.discover-facets { list-style: none; display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; }
.discover-facet {
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  padding: 4px 14px;
  border-radius: var(--radius-pill);
  background: var(--colors-tile);
  color: var(--colors-title);
  font-size: 0.9375rem;
  text-decoration: none;
  transition:
    background-color var(--motion-durations-fast) var(--motion-easing-standard),
    color var(--motion-durations-fast) var(--motion-easing-standard);
}
.discover-facet:hover { background: var(--colors-bg); color: var(--colors-accent); }

.discover-empty,
.discover-error {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
  padding: 40px 28px;
  background: var(--colors-tile);
  border-radius: var(--radius-card);
}
.discover-empty h2,
.discover-error h2 { margin: 0; font-size: 1.5rem; }
.discover-empty p,
.discover-error p { margin: 0; color: var(--colors-gray); font-size: 1.0625rem; }

.discover-more-wrap { margin: 0; text-align: center; }
.discover-more-wrap[hidden] { display: none; }
.discover-more { min-height: 48px; }
.discover-blog-link { margin: 0; font-size: 1.0625rem; }

/* List view: single column, horizontal cards (stacked on mobile). */
.discover-view-list .discover-grid { grid-template-columns: 1fr; }
.discover-view-list .discover-card {
  display: grid;
  grid-template-columns: minmax(140px, 220px) minmax(0, 1fr);
}
/* List mode: the cover fills its fixed-width grid cell (aspect-ratio: auto
   so height: 100% cannot widen the box past the column and overlap the body). */
.discover-view-list .discover-cover { height: 100%; aspect-ratio: auto; }
@media (max-width: 767px) {
  .discover-view-list .discover-card { grid-template-columns: minmax(0, 1fr); }
  .discover-view-list .discover-cover { height: auto; aspect-ratio: 16 / 10; }
}
`;

/* -------------------------------------------------------------------------
 * Icons (Lucide-style stroke SVG, viewBox 24, aria-hidden — never glyphs).
 * ---------------------------------------------------------------------- */

const ARROW_RIGHT_SVG =
  '<svg class="btn-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>';

const SEARCH_SVG =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>';

const CHEVRON_SVG =
  '<svg class="discover-chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg>';

const GRID_SVG =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>';

const LIST_SVG =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>';

function fileTextSvg(size: number): string {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>`;
}

/* -------------------------------------------------------------------------
 * V50-01 rollback view (V502-R11): the EXACT hero + live-links page from
 * V50-01, kept for V50_DISCOVERY=off (and its tests).
 * ---------------------------------------------------------------------- */

interface LiveCard {
  href: string;
  label: string;
  copy: string;
}

const LIVE_CARDS: readonly LiveCard[] = [
  {
    href: "/community",
    label: "Published research",
    copy: "Read research notes approved and published by the owner.",
  },
  {
    href: "/wall",
    label: "My research",
    copy: "The owner workspace for drafts, review and published work. Sign in required.",
  },
  {
    href: "/wall/articles/new",
    label: "Write / Editor",
    copy: "Start a new private draft. Sign in required.",
  },
];

const SIGN_IN_CARD: LiveCard = {
  href: "/wall/login",
  label: "Sign in",
  copy: "Owner sign in. There is no public registration.",
};

function liveCard(card: LiveCard): string {
  return `<li class="community-live-card"><h2 class="community-live-title"><a href="${escapeAttr(card.href)}">${escapeHtml(card.label)}</a></h2><p>${escapeHtml(card.copy)}</p></li>`;
}

/** Community main: hero + live-links section (Sign in card only when anonymous). */
function rollbackMain(owner: ShellOwner | null): string {
  const cards = owner === null ? [...LIVE_CARDS, SIGN_IN_CARD] : [...LIVE_CARDS];
  return `<section class="page-section section--bg community-hero">
  <div class="wrap community-hero-inner">
    <p class="kicker">Community</p>
    <h1>Find research that helps yours.</h1>
    <p class="hero-sub">Browse public research by surname, parish, record type and historical theme.</p>
    <div class="hero-actions"><a class="btn btn--primary" href="/community">Explore research ${ARROW_RIGHT_SVG}</a></div>
  </div>
</section>
<section class="page-section section--tile" aria-labelledby="community-live-heading">
  <div class="wrap">
    <div class="section-head"><h2 id="community-live-heading">What you can do now</h2><p class="section-intro">These pages are live today. More community features arrive in later releases.</p></div>
    <ul class="community-live-list">${cards.map(liveCard).join("")}</ul>
  </div>
</section>`;
}

/**
 * V50-01 /community exactly as V50-01 shipped it (hero with the Community
 * kicker, Explore research CTA, live destination cards, Sign in card for
 * anonymous readers only). Rendered when V50_DISCOVERY is off.
 */
export function renderCommunityRollbackPage(options: { owner?: ShellOwner | null } = {}): string {
  const owner = options.owner ?? null;
  return renderShellPage({
    title: "Community",
    description: "Public research discovery for Essex Family Research.",
    context: "app",
    active: "community",
    currentPath: "/community",
    owner,
    main: rollbackMain(owner),
    extraCss: COMMUNITY_CSS,
  });
}

/* -------------------------------------------------------------------------
 * V50-02 Discover feed.
 * ---------------------------------------------------------------------- */

/** One server-rendered Discover result set (built by app.ts handleCommunity). */
export interface DiscoverView {
  q: string | null;
  kind: FacetKind | null;
  facet: string | null;
  cursor: string | null;
  items: DiscoverItem[];
  nextCursor: string | null;
  /** Real THEME facets for the Themes menu (may be []). */
  themeFacets: PublicFacet[];
  error: null | { kind: "cursor" | "input" | "unavailable" };
}

const EMPTY_VIEW: DiscoverView = {
  q: null,
  kind: null,
  facet: null,
  cursor: null,
  items: [],
  nextCursor: null,
  themeFacets: [],
  error: null,
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** /community href from the current filter state (omits empty params). */
export function communityHref(parts: {
  q?: string | null;
  kind?: string | null;
  facet?: string | null;
  cursor?: string | null;
}): string {
  const params = new URLSearchParams();
  const q = parts.q ?? null;
  if (q) params.set("q", q);
  const kind = parts.kind ?? null;
  const facet = parts.facet ?? null;
  if (kind) params.set("kind", kind);
  if (facet && kind) params.set("facet", facet);
  if (parts.cursor) params.set("cursor", parts.cursor);
  const qs = params.toString();
  return qs ? `/community?${qs}` : "/community";
}

/* ---- section 2: search form, chips, tools ---- */

function searchForm(view: DiscoverView): string {
  const hiddenKind = view.kind ? `<input type="hidden" name="kind" value="${escapeAttr(view.kind)}">` : "";
  const hiddenFacet =
    view.kind && view.facet ? `<input type="hidden" name="facet" value="${escapeAttr(view.facet)}">` : "";
  return `<form class="discover-search" method="get" action="/community" role="search" data-discover-form>
  <label for="discover-search">Search public research</label>
  <div class="discover-searchbox">
    <input id="discover-search" name="q" type="search" maxlength="100" placeholder="Search by surname, parish, record type or keyword..." autocomplete="off" value="${escapeAttr(view.q ?? "")}">
    <button class="btn btn--primary discover-search-btn" type="submit">${SEARCH_SVG} Search</button>
  </div>${hiddenKind}${hiddenFacet}
</form>`;
}

function chipLink(label: string, kind: FacetKind | null, view: DiscoverView): string {
  const href = communityHref({ q: view.q, kind });
  const active = kind === null ? view.kind === null : view.kind === kind;
  const classes = active ? "discover-chip is-active" : "discover-chip";
  const current = active ? ' aria-current="true"' : "";
  const dataKind = kind === null ? "" : ` data-facet-kind="${escapeAttr(kind)}"`;
  return `<a class="${classes}" href="${escapeAttr(href)}"${current}${dataKind}>${escapeHtml(label)}</a>`;
}

function themesControl(view: DiscoverView): string {
  if (view.themeFacets.length === 0) {
    // No real THEME facets: a plain disabled chip — never a dead button
    // with fake entries.
    return '<span class="discover-chip discover-chip--disabled" aria-disabled="true">Themes</span>';
  }
  const active = view.kind === "THEME";
  const classes = active ? "discover-chip discover-chip--menu is-active" : "discover-chip discover-chip--menu";
  const allThemes = `<li><a href="${escapeAttr(communityHref({ q: view.q, kind: "THEME" }))}">All themes</a></li>`;
  const items = view.themeFacets
    .map(
      (facet) =>
        `<li><a href="${escapeAttr(communityHref({ q: view.q, kind: "THEME", facet: facet.slug }))}">${escapeHtml(facet.label)}</a></li>`,
    )
    .join("");
  return `<span class="discover-themes"><button type="button" class="${classes}" data-discover-themes aria-expanded="false" aria-controls="discover-themes-menu">Themes ${CHEVRON_SVG}</button><ul class="discover-menu" id="discover-themes-menu" hidden>${allThemes}${items}</ul></span>`;
}

function chipsNav(view: DiscoverView): string {
  return `<nav class="discover-chips" aria-label="Filter by facet">${chipLink(
    "Latest",
    null,
    view,
  )}${chipLink("Surnames", "SURNAME", view)}${chipLink("Parishes", "PARISH", view)}${chipLink(
    "Documents",
    "RECORD_TYPE",
    view,
  )}${themesControl(view)}</nav>`;
}

function toolsRow(): string {
  return `<div class="discover-tools">
  <p class="discover-sort">Sorted by <strong>Newest</strong></p>
  <div class="discover-viewtoggle" role="group" aria-label="View"><button type="button" class="discover-viewbtn" data-discover-view="grid" aria-pressed="true" aria-label="Grid view">${GRID_SVG}</button><button type="button" class="discover-viewbtn" data-discover-view="list" aria-pressed="false" aria-label="List view">${LIST_SVG}</button></div>
</div>`;
}

/* ---- section 3: cards and result states ---- */

function coverMarkup(item: DiscoverItem): string {
  const href = escapeAttr(`/community/${item.slug}`);
  if (item.coverMediaId && UUID_RE.test(item.coverMediaId)) {
    // Community WebP: mapped ids serve the approved 1600-class WebP over the
    // same-origin /media/community/ route; anything else keeps /media/<uuid>.
    return `<a class="discover-cover" href="${href}" tabindex="-1" aria-hidden="true"><img src="${escapeAttr(
      communityImageSrc(item.coverMediaId),
    )}" alt="" loading="lazy" decoding="async"></a>`;
  }
  // Design-system fallback tile — no stock photo, no data URL, no external URL.
  return `<a class="discover-cover" href="${href}" tabindex="-1" aria-hidden="true"><span class="discover-cover-fallback" aria-hidden="true">${fileTextSvg(
    24,
  )}<span>Research note</span></span></a>`;
}

function discoverCard(item: DiscoverItem): string {
  const slug = escapeAttr(item.slug);
  const excerpt = item.excerpt ? `<p class="discover-card-excerpt">${escapeHtml(item.excerpt)}</p>` : "";
  const facets =
    item.facets.length > 0
      ? `<ul class="discover-facets" aria-label="Facets">${item.facets
          .map(
            (facet) =>
              `<li><a class="discover-facet" href="${escapeAttr(
                communityHref({ kind: facet.kind, facet: facet.slug }),
              )}">${escapeHtml(facet.label)}</a></li>`,
          )
          .join("")}</ul>`
      : "";
  const day = item.publishedAt.length >= 10 ? item.publishedAt.slice(0, 10) : item.publishedAt;
  return `<li class="discover-item"><article class="discover-card">
  ${coverMarkup(item)}
  <div class="discover-card-body">
    <p class="discover-card-top"><span class="discover-badge">Public</span><span class="discover-author"><span class="discover-initials" aria-hidden="true">${escapeHtml(
      item.author.initials,
    )}</span><span class="discover-author-name">${escapeHtml(item.author.displayName)}</span></span></p>
    <h3 class="discover-card-title"><a href="/community/${slug}">${escapeHtml(item.title)}</a></h3>
    ${excerpt}
    <p class="discover-card-meta"><time datetime="${escapeAttr(item.publishedAt)}">Published ${escapeHtml(
      day,
    )}</time></p>
    ${facets}
  </div>
</article></li>`;
}

const EMPTY_STATE = `<div class="discover-empty">${fileTextSvg(24)}<h2>No published research matches these filters.</h2><p>Try a different word or choose Latest to see all published research.</p><a class="btn btn--primary" href="/community">Show Latest</a></div>`;

function errorBlock(kind: "cursor" | "input" | "unavailable"): string {
  const copy =
    kind === "cursor"
      ? { title: "This page link has expired.", body: "Start again from Latest to see current research." }
      : kind === "input"
        ? { title: "That search could not be run.", body: "Check the filters and try again." }
        : {
            title: "Search is temporarily unavailable.",
            body: "Published research could not be loaded just now. Please try again.",
          };
  return `<div class="discover-error" role="alert"><h2>${escapeHtml(copy.title)}</h2><p>${escapeHtml(
    copy.body,
  )}</p><a class="btn btn--secondary" href="/community">Show Latest</a></div>`;
}

function resultsSection(view: DiscoverView): string {
  const cards = view.items.map(discoverCard).join("");
  const list = `<ul class="discover-grid" data-discover-items>${cards}</ul>`;
  const state = view.error !== null ? errorBlock(view.error.kind) : view.items.length === 0 ? EMPTY_STATE : "";
  let more = "";
  if (view.error === null && view.nextCursor) {
    const href = communityHref({
      q: view.q,
      kind: view.kind,
      facet: view.facet,
      cursor: view.nextCursor,
    });
    more = `<p class="discover-more-wrap"><a class="btn btn--secondary discover-more" data-discover-more href="${escapeAttr(
      href,
    )}">Load more research</a></p>`;
  }
  return `<section class="page-section section--surface discover-results-section">
  <div class="wrap">
    <p class="discover-status" data-discover-status aria-hidden="true"></p>
    <div class="discover-view discover-view-grid" id="discover-results" data-discover-results data-kind="${escapeAttr(
      view.kind ?? "",
    )}" data-facet="${escapeAttr(view.facet ?? "")}" aria-busy="false">
      ${list}${state}${more}
    </div>
  </div>
</section>`;
}

function discoverMain(view: DiscoverView): string {
  return `<section class="page-section section--surface community-hero">
  <div class="wrap community-hero-inner">
    <h1>Find research that helps yours.</h1>
    <p class="hero-sub">Browse public research by surname, parish, record type and historical theme.</p>
  </div>
</section>
<section class="page-section section--tile discover-band">
  <div class="wrap">
    ${searchForm(view)}
    ${chipsNav(view)}
    ${toolsRow()}
  </div>
</section>
${resultsSection(view)}`;
}

/**
 * GET /community (v50 + V55 DISCOVERY on): the public Discover feed.
 * `owner` is the real session owner when the request carried a valid cookie,
 * otherwise null — never an invented person. Without `view` the feed renders as
 * a real empty result set (used by no-mock tests).
 *
 * Signed-in (a `dashboard` user is passed by the route): rendered inside the
 * DASHBOARD shell (contract §Integrator, activeNav discover) with the same
 * `discoverMain` fragment — slideshow/search/cards unchanged. Guest keeps the
 * standalone page below. Emits the shell script plus the Discover client
 * script; the route serves CSP covering both hashes.
 */
export function renderCommunityPage(
  options: {
    owner?: ShellOwner | null;
    view?: DiscoverView;
    /** Signed-in dashboard user → wrap in the dashboard shell (activeNav discover). */
    dashboard?: DashboardUser | null;
  } = {},
): string {
  const owner = options.owner ?? null;
  const view = options.view ?? EMPTY_VIEW;
  const dashboard = options.dashboard ?? null;
  if (dashboard !== null) {
    return renderDashboardContent({
      title: "Community",
      user: dashboard,
      activeNav: "discover",
      main: discoverMain(view),
      contentCss: COMMUNITY_CSS,
      extraScript: DISCOVER_SCRIPT,
      // Signed-in Discover hides the brand logo in the chrome (sidebar row,
      // mobile top bar, drawer) and pulls the nav up onto that line, so
      // Discover sits level with the collapse/close button.
      hideBrandLogo: true,
    });
  }
  return renderShellPage({
    title: "Community",
    description: "Public research discovery for Essex Family Research.",
    context: "app",
    active: "community",
    currentPath: "/community",
    owner,
    main: discoverMain(view),
    extraCss: COMMUNITY_CSS,
    extraScript: DISCOVER_SCRIPT,
  });
}

/**
 * Shared 404 for unknown or not-yet-available /community/* destinations.
 * `currentPath` is the requested (normalised) path so the active Community
 * pill only gets aria-current="page" when the path really is /community.
 */
export function renderCommunityNotFoundPage(currentPath: string = "/community"): string {
  return renderShellPage({
    title: "Page not found",
    context: "public",
    active: "community",
    currentPath,
    main: '<section class="page-section section--bg community-hero"><div class="wrap community-hero-inner"><p class="kicker">Community</p><h1>Page not found</h1><p class="section-intro" role="status">That community page is not available.</p><div class="hero-actions"><a class="btn btn--primary" href="/community">Back to Community</a><a class="btn btn--secondary" href="/community">Read published research</a></div></div></section>',
    extraCss: COMMUNITY_CSS,
  });
}

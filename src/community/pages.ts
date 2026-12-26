// /community — V50-01 Discover surface (openspec connect-v50-shell-and-navigation
// §5). App-context v50 shell (sidebar + pill + footer) with the hero and the
// links that are live TODAY only. No feed, cards, counts, search box, facets,
// sort, people or notifications: those ship in later changes, and hidden
// destinations emit nothing (no dead links, no mock data).

import { escapeAttr, escapeHtml } from "../design/components";
import { renderShellPage, type ShellOwner } from "../shell/shell";

/** Page styles for /community: token-only, no colour literals, no borders. */
export const COMMUNITY_CSS = `
.community-hero-inner { max-width: 46rem; }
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
`;

const ARROW_RIGHT_SVG =
  '<svg class="btn-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>';

interface LiveCard {
  href: string;
  label: string;
  copy: string;
}

const LIVE_CARDS: readonly LiveCard[] = [
  {
    href: "/blog",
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
function communityMain(owner: ShellOwner | null): string {
  const cards = owner === null ? [...LIVE_CARDS, SIGN_IN_CARD] : [...LIVE_CARDS];
  return `<section class="page-section section--bg community-hero">
  <div class="wrap community-hero-inner">
    <p class="kicker">Community</p>
    <h1>Find research that helps yours.</h1>
    <p class="hero-sub">Browse public research by surname, parish, record type and historical theme.</p>
    <div class="hero-actions"><a class="btn btn--primary" href="/blog">Explore research ${ARROW_RIGHT_SVG}</a></div>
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
 * GET /community (v50): app-context shell. `owner` is the real session owner
 * when the request carried a valid cookie, otherwise null — never an
 * invented person. Anonymous rendering adds the Sign in card; owners do
 * not get it.
 */
export function renderCommunityPage(options: { owner?: ShellOwner | null } = {}): string {
  const owner = options.owner ?? null;
  return renderShellPage({
    title: "Community",
    description: "Public research discovery for Essex Family Research.",
    context: "app",
    active: "community",
    currentPath: "/community",
    owner,
    main: communityMain(owner),
    extraCss: COMMUNITY_CSS,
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
    main: '<section class="page-section section--bg community-hero"><div class="wrap community-hero-inner"><p class="kicker">Community</p><h1>Page not found</h1><p class="section-intro" role="status">That community page is not available.</p><div class="hero-actions"><a class="btn btn--primary" href="/community">Back to Community</a><a class="btn btn--secondary" href="/blog">Read published research</a></div></div></section>',
    extraCss: COMMUNITY_CSS,
  });
}

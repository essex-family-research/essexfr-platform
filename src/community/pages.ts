// /community — the ONE Discover feed renderer for BOTH audiences (brief
// discover-sync 2026-12-28), plus the kept V50-01 rollback view
// (V502-R11: with V50_DISCOVERY=off the hero + live-links page renders
// exactly as V50-01) and the shared 404.
//
// The old signed-in burgundy feed (COMMUNITY_CSS .discover-* blocks, the
// discover-* markup helpers and DISCOVER_SCRIPT) is GONE: signed-in now
// composes the exact same `renderDiscoverMain()` fragment the guest document
// renders (community/guest.ts — same hero, search typing-loop, chips, 2-image
// slideshow cards, colours, spacing, typography) inside the dashboard shell,
// with GUEST_CSS + GUEST_SCRIPT. The signed-in page differs ONLY by the
// sidebar/mobile drawer shell and the absence of guest auth CTAs.
// DiscoverView + communityHref live in ./view.ts (shared by guest.ts and
// this module without an import cycle) and are re-exported here for callers.

import { renderDashboardContent } from "../dashboard/content";
import type { DashboardUser } from "../dashboard/types";
import { escapeAttr, escapeHtml } from "../design/components";
import { renderShellPage, type ShellOwner } from "../shell/shell";
import { COMMUNITY_HREF } from "../shell/nav";
import { GUEST_CSS } from "./guest-css";
import { GUEST_SCRIPT } from "./guest-script";
import { renderDiscoverMain, renderGuestCommunityPage } from "./guest";
import { EMPTY_DISCOVER_VIEW, type DiscoverView } from "./view";

export { communityHref, EMPTY_DISCOVER_VIEW, type DiscoverView } from "./view";

/* -------------------------------------------------------------------------
 * COMMUNITY_CSS — now ONLY the kept V50-01 rollback view + the shared 404
 * (token-only: no colour literals, no border declarations — border-radius is
 * a radius, not a line, no cream band). The feed itself styles through
 * GUEST_CSS on both sides (discover-sync).
 * ---------------------------------------------------------------------- */

/** Page styles for the rollback /community and the shared 404: token-only. */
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

/* -------------------------------------------------------------------------
 * Icons (Lucide-style stroke SVG, viewBox 24, aria-hidden — never glyphs).
 * ---------------------------------------------------------------------- */

const ARROW_RIGHT_SVG =
  '<svg class="btn-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>';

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
 * THE signed-in Discover feed — dashboard shell + the guest main fragment.
 * ---------------------------------------------------------------------- */

/**
 * GET /community, signed in (v50 + V50_DISCOVERY on): the SAME page the guest
 * document renders — `renderDiscoverMain(view, { member: true })` with the
 * same GUEST_CSS and GUEST_SCRIPT (hero, typing-loop search, chips, 2-image
 * slideshow cards, shared-with-you labels) — wrapped in the DASHBOARD shell
 * (contract §Integrator: activeNav discover, sidebar + mobile drawer, no
 * Sign in / Create account anywhere). Shared cards (item.sharedBy) carry the
 * "Shared with you · <sharer>" tag; public cards never do.
 *
 * Without `view` the feed renders as a real empty result set (used by
 * no-mock tests). The route serves CSP listing DASHBOARD_SCRIPT_HASH +
 * GUEST_SCRIPT_HASH for this page.
 */
export function renderCommunityPage(
  options: {
    view?: DiscoverView;
    /** Signed-in dashboard user — this renderer exists for the signed-in shell. */
    dashboard?: DashboardUser | null;
  } = {},
): string {
  const view = options.view ?? EMPTY_DISCOVER_VIEW;
  const dashboard = options.dashboard ?? null;
  if (dashboard === null) {
    // No session → the guest standalone document is the honest render (the
    // route only calls this with a real session; tests may pass null). There
    // is no third, shell-less variant of the feed.
    return renderGuestCommunityPage({ view });
  }
  return renderDashboardContent({
    title: "Community",
    user: dashboard,
    activeNav: "discover",
    currentPath: COMMUNITY_HREF,
    main: renderDiscoverMain(view, { member: true }),
    contentCss: GUEST_CSS,
    extraScript: GUEST_SCRIPT,
    // The dashboard shell is BRAND-FREE on every signed-in page since V50-04
    // M3 (no logo/brand name in the sidebar, mobile bar or drawer), so
    // Discover — the first nav item — sits level with the wrap/close button
    // here exactly as on My research, Write/Editor, Blog and Profile. No
    // per-page hideBrandLogo flag is needed any more.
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

/**
 * THE Discover page at /community — the approved guest mockup
 * (`mockup-community.html`, 2026-12-26) implemented in the platform, now the
 * ONE renderer for BOTH audiences (brief discover-sync 2026-12-28): the guest
 * standalone document and the signed-in dashboard page compose the SAME
 * `renderDiscoverMain()` fragment (same hero, search typing-loop, chips,
 * slideshow cards, colours, spacing, typography). The signed-in page differs
 * ONLY by the dashboard shell around it (see renderCommunityPage in
 * community/pages.ts) plus the removal of guest-only auth CTAs.
 *
 * Layout, in the mockup's order: thin frosted menubar (Home / Collections ▾
 * Maps, Wills / Learning / Mysteries ▾ Core Parishes, Ring Project, All
 * Mysteries / Community) + Sign in / Create account — GUEST DOCUMENT ONLY;
 * compact hero on the white-washed Thorndon image with the parish-names
 * serif italic line; rounded search bar + facet chips (Latest / Surnames /
 * Parishes / Documents / Themes) above the fold; the #f5f5f7 band "Latest
 * public research" with image-led cards (first card Featured, 2-column span;
 * a crossfade slideshow with dot indicators when the article has 2+ images;
 * strong bottom scrim; frosted tag chip; serif title; one-line author ·
 * reading-time meta); CTA "Your research belongs here too." + Create account
 * and the footer — GUEST DOCUMENT ONLY; footer-less, CTA-less inside the
 * dashboard shell (the shell provides the chrome and no auth buttons).
 *
 * Data rules: every card comes from the real discovery API through the one
 * DiscoverView — never a sample article, author or count. Signed-in cards
 * may additionally include posts shared with the session; those carry a
 * "Shared with you · <sharer>" tag (item.sharedBy) — public cards never do.
 * The hero image is the site's own Thorndon Hall photograph
 * (/hero-thorndon.webp, same origin). With no public articles the band shows
 * an honest, designed empty state (the guest-only state keeps its Create
 * account button; the member state has no auth CTA). Author names are plain
 * text (never links, V50-03). No comment/appreciation counts (D9). Burgundy
 * #8b071c is used ONLY on Create account buttons (see GUEST_CSS).
 *
 * The guest page is a standalone document (no app sidebar, no pill shell).
 * Signed-in members get the DASHBOARD shell wrapping `renderDiscoverMain`
 * (`renderCommunityPage`).
 *
 * Composition only (task 1.2): lane renderers live in `filters.ts`
 * (Agent 2), `results.ts` (Agent 2) and `cards.ts` (Agent 3); icons/tokens
 * come from `design-adapter.ts` (Agent 1).
 */

import { escapeAttr, escapeHtml } from "../design/components";
import type { DiscoverView } from "./view";
import {
  COMMUNITY_HREF,
  HOME_HREF,
  LEARNING_HREF,
  LOGIN_HREF,
  LOGO_SRC,
  MAPS_HREF,
  MYSTERIES_CORE_HREF,
  MYSTERIES_HREF,
  MYSTERIES_RING_HREF,
  SIGNUP_HREF,
  SITE_NAME,
  WILLS_HREF,
} from "../shell/nav";
import { CANONICAL_ORIGIN } from "../blog/pages";
import { FACET_KINDS, FACET_PARAM } from "../discovery/contract";
import { discoverIcon } from "./design-adapter";
import { renderFilters } from "./filters";
import { GUEST_CSS } from "./guest-css";
import { GUEST_SCRIPT } from "./guest-script";
import { renderBand } from "./results";
import { EMPTY_DISCOVER_VIEW, viewCommunityHref, viewCriteria } from "./view";

// Existing imports/tests keep using these helpers from ./guest; the
// implementations live in Agent 3's ./cards module.
export { guestCardImages, guestCardTag, guestReadingMinutes } from "./cards";

const GUEST_TITLE = "Discover — Essex Family Research";
const GUEST_DESCRIPTION =
  "Public research from Essex researchers — browse by surname, parish, record type and historical theme.";
const PARISH_LINE = "Thorndon · Ingrave · Hutton · Mountnessing · Shenfield · Buttsbury";

/* -------------------------------------------------------------------------
 * Menubar (desktop nav + mobile burger)
 * ---------------------------------------------------------------------- */

function dropMenu(id: "collections" | "mysteries", label: string, links: ReadonlyArray<{ label: string; href: string }>): string {
  const items = links
    .map((link) => `<a href="${escapeAttr(link.href)}">${escapeHtml(link.label)}</a>`)
    .join("");
  return `<details class="g-drop" data-menu="${escapeAttr(id)}"><summary>${escapeHtml(label)} ${discoverIcon("chevron")}</summary><div class="g-drop-panel">${items}</div></details>`;
}

const COLLECTION_LINKS = [
  { label: "Maps", href: MAPS_HREF },
  { label: "Wills", href: WILLS_HREF },
] as const;

const MYSTERY_LINKS = [
  { label: "Core Parishes", href: MYSTERIES_CORE_HREF },
  { label: "Ring Project", href: MYSTERIES_RING_HREF },
  { label: "All Mysteries", href: MYSTERIES_HREF },
] as const;

function guestHeader(): string {
  const mnav = [
    `<a href="${escapeAttr(HOME_HREF)}">Home</a>`,
    '<p class="mnav-label">Collections</p>',
    ...COLLECTION_LINKS.map((link) => `<a class="mnav-sub" href="${escapeAttr(link.href)}">${escapeHtml(link.label)}</a>`),
    `<a href="${escapeAttr(LEARNING_HREF)}">Learning</a>`,
    '<p class="mnav-label">Mysteries</p>',
    ...MYSTERY_LINKS.map((link) => `<a class="mnav-sub" href="${escapeAttr(link.href)}">${escapeHtml(link.label)}</a>`),
    `<a class="on" href="${escapeAttr(COMMUNITY_HREF)}" aria-current="page">Community</a>`,
    "<hr>",
    `<a href="${escapeAttr(LOGIN_HREF)}">Sign in</a>`,
    `<a class="btn" href="${escapeAttr(SIGNUP_HREF)}">Create account</a>`,
  ].join("");
  return `<header class="bar"><div class="bar-in">
 <a class="brand" href="${escapeAttr(COMMUNITY_HREF)}"><img src="${escapeAttr(LOGO_SRC)}" width="30" height="30" alt="">${escapeHtml(
   SITE_NAME,
 )}</a>
 <nav class="g-nav" aria-label="Primary"><a href="${escapeAttr(HOME_HREF)}">Home</a>${dropMenu(
   "collections",
   "Collections",
   COLLECTION_LINKS,
 )}<a href="${escapeAttr(LEARNING_HREF)}">Learning</a>${dropMenu(
   "mysteries",
   "Mysteries",
   MYSTERY_LINKS,
 )}<a class="on" href="${escapeAttr(COMMUNITY_HREF)}" aria-current="page">Community</a></nav>
 <div class="actions"><a class="signin" href="${escapeAttr(LOGIN_HREF)}">Sign in</a><a class="btn" href="${escapeAttr(
   SIGNUP_HREF,
 )}">Create account</a></div>
 <details class="burger"><summary aria-label="Menu">${discoverIcon("burger")}</summary><div class="mnav">${mnav}</div></details>
</div></header>`;
}

/* -------------------------------------------------------------------------
 * Hero: title, sub, search bar, chips (+ overlay panels), parish line
 * ---------------------------------------------------------------------- */

function guestSearchForm(view: DiscoverView): string {
  // No-JS search submit preserves every other active criterion in canonical
  // parameter form (never a cursor: a new search starts at page 1).
  const criteria = viewCriteria(view);
  const facetList = FACET_KINDS.filter((kind) => {
    const slug = criteria.facets?.[kind];
    return typeof slug === "string" && slug !== "";
  });
  let hidden = "";
  if (facetList.length > 0) {
    for (const kind of facetList) {
      const slug = criteria.facets?.[kind] ?? "";
      hidden += `<input type="hidden" name="${escapeAttr(FACET_PARAM[kind])}" value="${escapeAttr(slug)}">`;
    }
  } else {
    const kindOnly = FACET_KINDS.find((kind) => criteria.kinds?.[kind] === true);
    if (kindOnly) hidden += `<input type="hidden" name="kind" value="${escapeAttr(kindOnly)}">`;
  }
  if (criteria.sort !== "newest") {
    hidden += `<input type="hidden" name="sort" value="${escapeAttr(criteria.sort)}">`;
  }
  return `<form class="search" method="get" action="/community" role="search" data-discover-form>
 ${discoverIcon("search")}
 <input id="discover-search" name="q" type="search" maxlength="100" placeholder="Surname or parish" autocomplete="off" aria-label="Search public research" value="${escapeAttr(
   view.q ?? "",
 )}">
 <button type="submit">Search</button>${hidden}
</form>`;
}

function guestHero(view: DiscoverView): string {
  return `<section class="wrap hero">
 <h1>Discover</h1>
 <p class="sub">${escapeHtml(GUEST_DESCRIPTION)}</p>
 ${guestSearchForm(view)}
 ${renderFilters(view)}
 <p class="parishes">${escapeHtml(PARISH_LINE)}</p>
</section>`;
}

/* -------------------------------------------------------------------------
 * THE shared main fragment — hero + band (+ guest-only CTA).
 * Both audiences render exactly this: the guest standalone document below
 * and the signed-in dashboard page (community/pages.ts renderCommunityPage).
 * ---------------------------------------------------------------------- */

/**
 * The ONE Discover main fragment: hero (title/sub/search typing-loop/chips)
 * + the "Latest public research" band with cards/empty/error/load-more.
 * `member: false` (guest document) appends the Create-account CTA;
 * `member: true` (inside the dashboard shell) renders hero + band only —
 * no auth CTAs — otherwise identical markup, classes and ordering.
 */
export function renderDiscoverMain(view: DiscoverView, options: { member: boolean }): string {
  const { member } = options;
  return `${guestHero(view)}
${renderBand(view, member)}${member ? "" : `\n${GUEST_CTA}`}`;
}

/* -------------------------------------------------------------------------
 * CTA + footer
 * ---------------------------------------------------------------------- */

const GUEST_CTA = `<section class="wrap cta rv">
 <h2>Your research belongs here too.</h2>
 <p>Keep a private research home, find people working near your families, and publish when you are ready.</p>
 <a class="btn" href="${escapeAttr(SIGNUP_HREF)}">Create account</a>
</section>`;

const GUEST_FOOTER = `<footer><div class="f-in">
 <div class="rv"><b>${escapeHtml(SITE_NAME)}</b><br>Parish maps, wills and stories from centuries of Essex life.</div>
 <div class="rv">Parish maps · Historic wills · Learning guides · Unsolved mysteries</div>
 <div class="rv">© ${escapeHtml(SITE_NAME)}</div>
</div></footer>`;

/**
 * Complete HTML document for the guest (signed-out) /community Discover
 * page. `view` is the real server-side Discover result (same shape as the
 * signed-in feed); omitted → the honest empty state, never sample cards.
 * Exactly one inline <script> (GUEST_SCRIPT in <head>); the route serves CSP
 * `cspHeaderHashes([GUEST_SCRIPT_HASH], { connectSelf: true })`.
 * `origin` (the request origin) builds the absolute Open Graph / Twitter
 * card URLs so shared links show thumbnail + title + summary + link
 * (brief §6); without it the canonical origin is used.
 */
export function renderGuestCommunityPage(options: { view?: DiscoverView; origin?: string } = {}): string {
  const view = options.view ?? EMPTY_DISCOVER_VIEW;
  const origin = options.origin ?? CANONICAL_ORIGIN;
  const canonicalPath = viewCommunityHref(view);
  const pageUrl = `${origin}${canonicalPath}`;
  const imageUrl = `${origin}/hero-thorndon.webp`;
  // Real dimensions of public/hero-thorndon.webp (960×720, measured).
  const og = `<meta property="og:site_name" content="Essex Family Research">
<meta property="og:type" content="website">
<meta property="og:title" content="${escapeAttr(GUEST_TITLE)}">
<meta property="og:description" content="${escapeAttr(GUEST_DESCRIPTION)}">
<meta property="og:url" content="${escapeAttr(pageUrl)}">
<meta property="og:image" content="${escapeAttr(imageUrl)}">
<meta property="og:image:width" content="960">
<meta property="og:image:height" content="720">
<meta property="og:image:alt" content="Thorndon Hall, Essex">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeAttr(GUEST_TITLE)}">
<meta name="twitter:description" content="${escapeAttr(GUEST_DESCRIPTION)}">
<meta name="twitter:image" content="${escapeAttr(imageUrl)}">
<meta name="twitter:image:alt" content="Thorndon Hall, Essex">
<link rel="canonical" href="${escapeAttr(pageUrl)}">`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="description" content="${escapeAttr(GUEST_DESCRIPTION)}">
<title>${escapeHtml(GUEST_TITLE)}</title>
${og}
<script>${GUEST_SCRIPT}</script><style>${GUEST_CSS}</style>
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
${guestHeader()}
<main id="main">
${renderDiscoverMain(view, { member: false })}
</main>
${GUEST_FOOTER}
</body>
</html>`;
}

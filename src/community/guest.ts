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
 */

import { escapeAttr, escapeHtml } from "../design/components";
import type { DiscoverItem, FacetKind, PublicFacet } from "../discovery/api";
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
import { communityImageSrc } from "../media/community-webp";
import { GUEST_CSS } from "./guest-css";
import { GUEST_SCRIPT } from "./guest-script";
import { communityHref, type DiscoverView } from "./view";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_CARD_IMAGES = 4;

const GUEST_TITLE = "Discover — Essex Family Research";
const GUEST_DESCRIPTION =
  "Public research from Essex researchers — browse by surname, parish, record type and historical theme.";
const PARISH_LINE = "Thorndon · Ingrave · Hutton · Mountnessing · Shenfield · Buttsbury";

const CHEVRON_SVG =
  '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg>';
const BURGER_SVG =
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>';
const SEARCH_SVG =
  '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>';
/* Grid/list toggle glyphs — the EXACT 18×18 Lucide-style stroke SVGs the
 * pre-sync Discover used (base b8f8425, src/community/pages.ts GRID_SVG /
 * LIST_SVG), kept shape-for-shape; only the colour changed (see GUEST_CSS:
 * active black, never burgundy — brief gridlist item 3). */
const GRID_SVG =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>';
const LIST_SVG =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>';

/* -------------------------------------------------------------------------
 * Menubar (desktop nav + mobile burger)
 * ---------------------------------------------------------------------- */

function dropMenu(id: "collections" | "mysteries", label: string, links: ReadonlyArray<{ label: string; href: string }>): string {
  const items = links
    .map((link) => `<a href="${escapeAttr(link.href)}">${escapeHtml(link.label)}</a>`)
    .join("");
  return `<details class="g-drop" data-menu="${escapeAttr(id)}"><summary>${escapeHtml(label)} ${CHEVRON_SVG}</summary><div class="g-drop-panel">${items}</div></details>`;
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
 <details class="burger"><summary aria-label="Menu">${BURGER_SVG}</summary><div class="mnav">${mnav}</div></details>
</div></header>`;
}

/* -------------------------------------------------------------------------
 * Hero: title, sub, search bar, chips, parish line
 * ---------------------------------------------------------------------- */

function guestSearchForm(view: DiscoverView): string {
  const hiddenKind = view.kind ? `<input type="hidden" name="kind" value="${escapeAttr(view.kind)}">` : "";
  const hiddenFacet =
    view.kind && view.facet ? `<input type="hidden" name="facet" value="${escapeAttr(view.facet)}">` : "";
  return `<form class="search" method="get" action="/community" role="search" data-discover-form>
 ${SEARCH_SVG}
 <input id="discover-search" name="q" type="search" maxlength="100" placeholder="Surname or parish" autocomplete="off" aria-label="Search public research" value="${escapeAttr(
   view.q ?? "",
 )}">
 <button type="submit">Search</button>${hiddenKind}${hiddenFacet}
</form>`;
}

function guestChip(label: string, kind: FacetKind | null, view: DiscoverView): string {
  const href = communityHref({ q: view.q, kind });
  const active = kind === null ? view.kind === null : view.kind === kind;
  const classes = active ? "chip on" : "chip";
  const current = active ? ' aria-current="true"' : "";
  return `<a class="${classes}" href="${escapeAttr(href)}"${current}>${escapeHtml(label)}</a>`;
}

function guestThemes(view: DiscoverView): string {
  if (view.themeFacets.length === 0) {
    // No real THEME facets exist: a plain, visibly disabled chip — never a
    // dead control and never fabricated theme names.
    return '<span class="chip chip--off" aria-disabled="true">Themes</span>';
  }
  const active = view.kind === "THEME";
  const classes = active ? "chip on" : "chip";
  const allThemes = `<a href="${escapeAttr(communityHref({ q: view.q, kind: "THEME" }))}">All themes</a>`;
  const items = view.themeFacets
    .map(
      (facet: PublicFacet) =>
        `<a href="${escapeAttr(communityHref({ q: view.q, kind: "THEME", facet: facet.slug }))}">${escapeHtml(facet.label)}</a>`,
    )
    .join("");
  return `<details class="g-themes"><summary class="${classes}">Themes ${CHEVRON_SVG}</summary><div class="g-themes-menu">${allThemes}${items}</div></details>`;
}

function guestHero(view: DiscoverView): string {
  return `<section class="wrap hero">
 <h1>Discover</h1>
 <p class="sub">${escapeHtml(GUEST_DESCRIPTION)}</p>
 ${guestSearchForm(view)}
 <nav class="chips" aria-label="Filter by facet">${guestChip("Latest", null, view)}${guestChip(
   "Surnames",
   "SURNAME",
   view,
 )}${guestChip("Parishes", "PARISH", view)}${guestChip("Documents", "RECORD_TYPE", view)}${guestThemes(view)}</nav>
 <p class="parishes">${escapeHtml(PARISH_LINE)}</p>
</section>`;
}

/* -------------------------------------------------------------------------
 * Band: "Latest public research" + cards / empty / error / load more
 * ---------------------------------------------------------------------- */

/** Ordered public image ids for a card: real mediaIds (cover first), else the cover, else none. */
export function guestCardImages(item: DiscoverItem): string[] {
  const out: string[] = [];
  const list = Array.isArray(item.mediaIds) ? item.mediaIds : [];
  for (const id of list) {
    if (typeof id === "string" && UUID_RE.test(id) && !out.includes(id) && out.length < MAX_CARD_IMAGES) {
      out.push(id);
    }
  }
  if (out.length === 0 && typeof item.coverMediaId === "string" && UUID_RE.test(item.coverMediaId)) {
    out.push(item.coverMediaId);
  }
  return out;
}

/** Tag chip text: shared cards lead with the clear "Shared with you" label
 *  (+ the sharer's name); otherwise the first real facet label. The first
 *  card is marked Featured. Public cards never say "Shared with you"
 *  (brief discover-sync 2026-12-28). */
export function guestCardTag(item: DiscoverItem, featured: boolean): string {
  const shared = item.sharedBy ? `Shared with you · ${item.sharedBy.displayName}` : "";
  const label =
    item.facets.length > 0 && item.facets[0].label
      ? shared
        ? `${shared} · ${item.facets[0].label}`
        : item.facets[0].label
      : shared;
  if (featured) return label ? `${label} · Featured` : "Featured";
  return label;
}

/** Whole reading minutes from the API (> 0), or null when the API did not provide one. */
export function guestReadingMinutes(item: DiscoverItem): number | null {
  const value: unknown = (item as unknown as { readingMinutes?: unknown }).readingMinutes;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 1) return null;
  return Math.round(value);
}

function guestCard(item: DiscoverItem, index: number): string {
  const featured = index === 0;
  const images = guestCardImages(item);
  const slide = images.length > 1;
  const classes = ["card", featured ? "feat" : "", slide ? "slide" : "", "rv"].filter(Boolean).join(" ");
  const href = escapeAttr(`/community/${item.slug}`);
  const imgs = images
    .map((id, i) => {
      const cls = slide && i === 0 ? ' class="on"' : "";
      // Slide 2 loads eagerly: with loading="lazy" the first 3.6 s crossfade
      // waited on an image the browser had not started fetching (iPhone).
      const loading = i === 0 ? "" : i === 1 ? ' loading="eager"' : ' loading="lazy"';
      // Community WebP: mapped ids serve the approved WebP same-origin; the
      // rest keep /media/<uuid> (behaviour and markup otherwise unchanged).
      return `<img${cls} src="${escapeAttr(communityImageSrc(id))}" alt=""${loading} decoding="async">`;
    })
    .join("");
  const tag = guestCardTag(item, featured);
  const tagHtml = tag ? `<span class="tag">${escapeHtml(tag)}</span>` : "";
  const dots = slide
    ? `<span class="dots" aria-hidden="true">${images.map((_, i) => `<i${i === 0 ? ' class="on"' : ""}></i>`).join("")}</span>`
    : "";
  const excerpt =
    item.excerpt !== null && item.excerpt !== "" ? `<p>${escapeHtml(item.excerpt)}</p>` : "";
  const minutes = guestReadingMinutes(item);
  const reading = minutes !== null ? `<span>· ${minutes} min read</span>` : "";
  // The media layer (slideshow images + scrim + dots) is its own box so the
  // SAME markup works in both view modes: it absolutely fills the card in
  // grid mode (identical to the mockup) and becomes the left image column of
  // the horizontal list card in list mode (GUEST_CSS .g-view-list).
  return `<article class="${classes}"><div class="media">${imgs}<div class="scrim"></div>${dots}</div>${tagHtml}<div class="bd"><h3><a href="${href}">${escapeHtml(
    item.title,
  )}</a></h3>${excerpt}<div class="meta"><span class="av" aria-hidden="true">${escapeHtml(
    item.author.initials,
  )}</span><b>${escapeHtml(item.author.displayName)}</b>${reading}</div></div></article>`;
}

/** Empty state with no filters: the guest copy keeps its Create account CTA;
 *  the member state (dashboard shell) has no auth button — same words,
 *  no "thừa" auth prompt (brief discover-sync 2026-12-28). */
function guestEmptySite(member: boolean): string {
  const cta = member
    ? ""
    : `<a class="btn" href="${escapeAttr(SIGNUP_HREF)}">Create account</a>`;
  return `<div class="g-empty"><h3>Public research is just getting started.</h3><p>No research notes have been published publicly yet. When Essex researchers share their work, it will appear here.</p>${cta}</div>`;
}

const GUEST_EMPTY_FILTERED = `<div class="g-empty"><h3>No published research matches these filters.</h3><p>Try a different word or choose Latest to see all published research.</p><a class="btn btn--dark" href="${escapeAttr(
  COMMUNITY_HREF,
)}">Show Latest</a></div>`;

function guestError(kind: "cursor" | "input" | "unavailable"): string {
  const copy =
    kind === "cursor"
      ? { title: "This page link has expired.", body: "Start again from Latest to see current research." }
      : kind === "input"
        ? { title: "That search could not be run.", body: "Check the filters and try again." }
        : {
            title: "Search is temporarily unavailable.",
            body: "Published research could not be loaded just now. Please try again.",
          };
  return `<div class="g-error" role="alert"><h3>${escapeHtml(copy.title)}</h3><p>${escapeHtml(
    copy.body,
  )}</p><a class="btn btn--dark" href="${escapeAttr(COMMUNITY_HREF)}">Show Latest</a></div>`;
}

function guestResults(view: DiscoverView, member: boolean): string {
  const cards = view.items.map((item, index) => guestCard(item, index)).join("");
  let state = "";
  if (view.error !== null) {
    state = guestError(view.error.kind);
  } else if (view.items.length === 0) {
    const isFiltered = (view.q !== null && view.q !== "") || view.kind !== null;
    state = isFiltered ? GUEST_EMPTY_FILTERED : guestEmptySite(member);
  }
  let more = "";
  if (view.error === null && view.nextCursor) {
    const href = communityHref({
      q: view.q,
      kind: view.kind,
      facet: view.facet,
      cursor: view.nextCursor,
    });
    more = `<p class="g-more"><a class="btn btn--dark" data-discover-more href="${escapeAttr(href)}">Load more research</a></p>`;
  }
  // `g-view-grid` is the server default; GUEST_SCRIPT swaps it to
  // `g-view-list` when the reader previously chose list (localStorage, the
  // pre-sync key). Both modes are pure CSS on this container. `data-member`
  // is the flag the script's JS empty state reads: on a signed-in page it
  // must never add the guest "Create account" CTA (qa BUG-2 2026-12-28).
  return `<div class="g-results g-view-grid" id="discover-results" data-discover-results data-member="${
    member ? "true" : "false"
  }" data-kind="${escapeAttr(
    view.kind ?? "",
  )}" data-facet="${escapeAttr(view.facet ?? "")}" aria-busy="false">
 <p class="g-status" data-discover-status role="status" aria-live="polite"></p>
 <div class="grid" data-discover-items>${cards}</div>
 ${state}${more}
</div>`;
}

/** The pre-sync Discover grid/list view toggle (base b8f8425 pages.ts
 *  toolsRow(): same group/button markup, same 48×48 pill buttons, same 18×18
 *  glyphs, same place — right of "Sorted by Newest" — for BOTH audiences
 *  (renderDiscoverMain is the shared fragment). Only the colour changed:
 *  black/white/grey per Michael 01:02, never burgundy. */
function guestViewToggle(): string {
  return `<div class="discover-viewtoggle" role="group" aria-label="View"><button type="button" class="discover-viewbtn" data-discover-view="grid" aria-pressed="true" aria-label="Grid view">${GRID_SVG}</button><button type="button" class="discover-viewbtn" data-discover-view="list" aria-pressed="false" aria-label="List view">${LIST_SVG}</button></div>`;
}

function guestBand(view: DiscoverView, member: boolean): string {
  return `<section class="band"><div class="wrap">
 <div class="sec-head rv"><h2>Latest public research</h2><div class="sec-tools"><div class="sort">Sorted by <b>Newest</b></div>${guestViewToggle()}</div></div>
 ${guestResults(view, member)}
</div></section>`;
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
${guestBand(view, member)}${member ? "" : `\n${GUEST_CTA}`}`;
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

const EMPTY_GUEST_VIEW: DiscoverView = {
  q: null,
  kind: null,
  facet: null,
  cursor: null,
  items: [],
  nextCursor: null,
  themeFacets: [],
  error: null,
};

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
  const view = options.view ?? EMPTY_GUEST_VIEW;
  const origin = options.origin ?? CANONICAL_ORIGIN;
  const pageUrl = `${origin}${COMMUNITY_HREF}`;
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

/**
 * Discover results band: dynamic heading + exact result count, server-side
 * sort control (Newest, Oldest, A–Z, Relevance only with a query), grid/list
 * toggle, results container, loading/restore notices, empty/error/retry
 * states, no-JS Load more and cursor-page "Start from the beginning"
 * (tasks 3.3 / 3.4 / 3.5).
 *
 * OWNER: Agent 2 — Search, Filters & Sort.
 *
 * FROZEN INTERFACE consumed by `guest.ts`:
 *   - `renderBand(view: DiscoverView, member: boolean): string`
 * Cards are rendered by Agent 3's `guestCard` (`./cards.ts`); icons come
 * from the Agent 1 design adapter. All user-provided text is escaped.
 */

import { escapeAttr, escapeHtml } from "../design/components";
import type { DiscoverItem } from "../discovery/api";
import { FACET_KINDS, FACET_PARAM, SUPPORTED_SORTS, type DiscoverSort } from "../discovery/contract";
import type { DiscoverView } from "./view";
import { COMMUNITY_HREF, SIGNUP_HREF } from "../shell/nav";
import { guestCard } from "./cards";
import { discoverIcon } from "./design-adapter";
import { communityHref } from "./view";
import {
  activeFilterItems,
  criteriaHref,
  criteriaWithoutQuery,
  facetLabelFor,
  hasActiveCriteria,
  isLegacyView,
  pickerForKind,
  viewCriteria,
  type NormalizedCriteria,
} from "./filters";

const SORT_LABELS: Record<DiscoverSort, string> = {
  newest: "Newest",
  oldest: "Oldest",
  title: "A–Z",
  relevance: "Relevance",
};

function finiteTotal(view: DiscoverView): number | null {
  return typeof view.total === "number" && Number.isFinite(view.total) ? view.total : null;
}

function countText(total: number): string {
  return total === 1 ? "1 result" : `${total} results`;
}

/** Readable heading: unfiltered keeps "Latest public research"; filtered names
 *  the active query/filter values (matches client-side headingText). */
export function headingText(view: DiscoverView, criteria: NormalizedCriteria): string {
  const parts: string[] = [];
  if (criteria.q !== "") parts.push(`“${criteria.q}”`);
  for (const kind of FACET_KINDS) {
    const slug = criteria.facets[kind];
    if (slug) parts.push(facetLabelFor(view, kind, slug));
  }
  for (const kind of FACET_KINDS) {
    if (criteria.kinds[kind] === true && !criteria.facets[kind]) {
      parts.push(pickerForKind(kind).anyLabel.toLowerCase());
    }
  }
  if (parts.length > 0) return `Research matching ${parts.join(" · ")}`;
  if (criteria.sort !== "newest") return `Research sorted by ${SORT_LABELS[criteria.sort]}`;
  return "Latest public research";
}

/** Sort options the control may expose: only SUPPORTED_SORTS; Relevance only
 *  with a non-empty trimmed query. */
export function visibleSorts(criteria: NormalizedCriteria): DiscoverSort[] {
  const out: DiscoverSort[] = [];
  for (const sort of SUPPORTED_SORTS) {
    if (sort === "relevance" && criteria.q === "") continue;
    if (out.includes(sort)) continue;
    out.push(sort);
  }
  return out;
}

function activeSortValue(criteria: NormalizedCriteria, visible: DiscoverSort[]): DiscoverSort {
  if (visible.includes(criteria.sort)) return criteria.sort;
  return visible[0] ?? "newest";
}

function renderSortForm(criteria: NormalizedCriteria): string {
  const visible = visibleSorts(criteria);
  const current = activeSortValue(criteria, visible);
  const options = visible
    .map(
      (sort) =>
        `<option value="${sort}"${sort === current ? " selected" : ""}>${escapeHtml(SORT_LABELS[sort])}</option>`,
    )
    .join("");
  const hidden: string[] = [];
  if (criteria.q !== "") hidden.push(`<input type="hidden" name="q" value="${escapeAttr(criteria.q)}">`);
  for (const kind of FACET_KINDS) {
    const slug = criteria.facets[kind];
    if (slug) hidden.push(`<input type="hidden" name="${FACET_PARAM[kind]}" value="${escapeAttr(slug)}">`);
  }
  for (const kind of FACET_KINDS) {
    if (criteria.kinds[kind] === true && !criteria.facets[kind]) {
      hidden.push(`<input type="hidden" name="kind" value="${kind}">`);
    }
  }
  return `<form class="sort-form" method="get" action="/community" data-discover-sort-form>${hidden.join(
    "",
  )}<label class="sort" data-discover-sort-label for="discover-sort">Sorted by <b>${escapeHtml(
    SORT_LABELS[current],
  )}</b></label><select id="discover-sort" class="g-sort-select" name="sort" data-discover-sort data-sort-options="${escapeAttr(
    SUPPORTED_SORTS.join(","),
  )}">${options}</select><button type="submit" class="btn g-sort-apply">Sort</button></form>`;
}

/* -------------------------------------------------------------------------
 * Empty / error states (extended markup with data-discover-* hooks)
 * ---------------------------------------------------------------------- */

function emptySiteExtended(member: boolean): string {
  const cta = member ? "" : `<a class="btn" href="${escapeAttr(SIGNUP_HREF)}">Create account</a>`;
  return `<div class="g-empty" data-discover-empty><h3>Public research is just getting started.</h3><p>No research notes have been published publicly yet. When Essex researchers share their work, it will appear here.</p>${cta}</div>`;
}

function filteredEmptyExtended(view: DiscoverView, criteria: NormalizedCriteria): string {
  const items = activeFilterItems(view);
  const removeLinks = items
    .filter((item) => item.key !== "q")
    .map(
      (item) =>
        `<a class="g-action g-empty-remove" data-discover-remove-filter data-filter-key="${escapeAttr(
          item.key,
        )}" href="${escapeAttr(item.href)}">Remove: ${escapeHtml(item.label)}</a>`,
    )
    .join("");
  let clearSearch = "";
  if (criteria.q !== "") {
    clearSearch = `<a class="g-action g-empty-remove" data-discover-clear-search href="${escapeAttr(
      criteriaHref(criteriaWithoutQuery(criteria)),
    )}">Clear search</a>`;
  }
  const actions = removeLinks || clearSearch ? `<div class="g-empty-actions">${removeLinks}${clearSearch}</div>` : "";
  return `<div class="g-empty" data-discover-empty><h3>No published research matches these filters.</h3><p>Try a different word, remove a filter, or choose Latest to see all published research.</p>${actions}<a class="btn btn--dark" href="${escapeAttr(
    COMMUNITY_HREF,
  )}">Show Latest</a></div>`;
}

function errorCopy(kind: "cursor" | "input" | "unavailable"): { title: string; body: string } {
  if (kind === "cursor") {
    return { title: "This page link has expired.", body: "Start again from Latest to see current research." };
  }
  if (kind === "input") {
    return { title: "That search could not be run.", body: "Check the filters and try again." };
  }
  return {
    title: "Search is temporarily unavailable.",
    body: "Published research could not be loaded just now. Please try again.",
  };
}

function errorStateExtended(view: DiscoverView, criteria: NormalizedCriteria): string {
  const kind = view.error?.kind ?? "unavailable";
  const copy = errorCopy(kind);
  let startOver = "";
  if (kind === "cursor") {
    startOver = `<a class="g-action" data-discover-start-over href="${escapeAttr(
      criteriaHref(criteria),
    )}">Start from the beginning</a>`;
  }
  return `<div class="g-error" role="alert" data-discover-error><h3>${escapeHtml(copy.title)}</h3><p>${escapeHtml(
    copy.body,
  )}</p><div class="g-actions"><a class="btn btn--dark" href="${escapeAttr(
    COMMUNITY_HREF,
  )}">Show Latest</a>${startOver}<button type="button" class="btn btn--dark" data-discover-retry>Retry</button></div></div>`;
}

/* -------------------------------------------------------------------------
 * View toggle (unchanged pre-sync markup: 48×48 pill buttons, 18×18 glyphs)
 * ---------------------------------------------------------------------- */

function guestViewToggle(): string {
  return `<div class="discover-viewtoggle" role="group" aria-label="View"><button type="button" class="discover-viewbtn" data-discover-view="grid" aria-pressed="true" aria-label="Grid view">${discoverIcon(
    "grid",
  )}</button><button type="button" class="discover-viewbtn" data-discover-view="list" aria-pressed="false" aria-label="List view">${discoverIcon(
    "list",
  )}</button></div>`;
}

/* -------------------------------------------------------------------------
 * Results container (extended)
 * ---------------------------------------------------------------------- */

function guestResultsExtended(view: DiscoverView, member: boolean): string {
  const criteria = viewCriteria(view);
  const cards = view.items.map((item, index) => guestCard(item, index)).join("");
  const filtered = hasActiveCriteria(criteria);
  let startOver = "";
  if (criteria.cursor && view.error === null) {
    startOver = `<p class="g-start-over"><a class="btn" data-discover-start-over href="${escapeAttr(
      criteriaHref(criteria),
    )}">Start from the beginning</a></p>`;
  }
  let state = "";
  if (view.error !== null) {
    state = errorStateExtended(view, criteria);
  } else if (view.items.length === 0) {
    state = filtered ? filteredEmptyExtended(view, criteria) : emptySiteExtended(member);
  }
  let more = "";
  if (view.error === null && view.nextCursor) {
    const href = criteriaHref(criteria, { cursor: view.nextCursor });
    more = `<p class="g-more"><a class="btn btn--dark" data-discover-more href="${escapeAttr(
      href,
    )}">Load more research</a></p>`;
  }
  const statusMarkup = `<p class="g-status" data-discover-status role="status" aria-live="polite"></p>`;
  const restoreNotice = `<div class="g-restore-notice" data-discover-restore-notice role="status" hidden></div>`;
  const loadingIndicator = `<div class="g-loading" data-discover-loading hidden><span class="g-spinner" aria-hidden="true"></span>Searching…</div>`;
  return `<div class="g-results g-view-grid" id="discover-results" data-discover-results data-member="${
    member ? "true" : "false"
  }" data-kind="${escapeAttr(view.kind ?? "")}" data-facet="${escapeAttr(view.facet ?? "")}" data-q="${escapeAttr(
    criteria.q,
  )}" data-sort="${escapeAttr(criteria.sort)}" data-facets="${escapeAttr(
    JSON.stringify(criteria.facets),
  )}"${finiteTotal(view) !== null ? ` data-discover-total="${finiteTotal(view)}"` : ""} aria-busy="false">
 ${statusMarkup}${restoreNotice}${startOver}${loadingIndicator}
 <div class="grid" data-discover-items>${cards}</div>
 ${state}${more}
</div>`;
}

/** The Discover results band: heading + count, sort control, view toggle,
 *  results container, states and Load more. */
export function renderBand(view: DiscoverView, member: boolean): string {
  if (isLegacyView(view)) return renderBandLegacy(view, member);
  const criteria = viewCriteria(view);
  const total = finiteTotal(view);
  const count =
    total !== null ? `<p class="g-count" data-discover-count>${escapeHtml(countText(total))}</p>` : "";
  const heading = headingText(view, criteria);
  return `<section class="band"><div class="wrap">
 <div class="sec-head rv"><div class="sec-title"><h2 id="discover-heading" data-discover-heading tabindex="-1">${escapeHtml(
   heading,
 )}</h2>${count}</div><div class="sec-tools">${renderSortForm(criteria)}${guestViewToggle()}</div></div>
 ${guestResultsExtended(view, member)}
</div></section>`;
}

/* -------------------------------------------------------------------------
 * Wave 0 legacy markup (compatibility for pre-1.6 view shapes).
 * ---------------------------------------------------------------------- */

function legacyGuestEmptySite(member: boolean): string {
  const cta = member ? "" : `<a class="btn" href="${escapeAttr(SIGNUP_HREF)}">Create account</a>`;
  return `<div class="g-empty"><h3>Public research is just getting started.</h3><p>No research notes have been published publicly yet. When Essex researchers share their work, it will appear here.</p>${cta}</div>`;
}

const LEGACY_EMPTY_FILTERED = `<div class="g-empty"><h3>No published research matches these filters.</h3><p>Try a different word or choose Latest to see all published research.</p><a class="btn btn--dark" href="${escapeAttr(
  COMMUNITY_HREF,
)}">Show Latest</a></div>`;

function legacyGuestError(kind: "cursor" | "input" | "unavailable"): string {
  const copy = errorCopy(kind);
  return `<div class="g-error" role="alert"><h3>${escapeHtml(copy.title)}</h3><p>${escapeHtml(
    copy.body,
  )}</p><a class="btn btn--dark" href="${escapeAttr(COMMUNITY_HREF)}">Show Latest</a></div>`;
}

function legacyGuestResults(view: DiscoverView, member: boolean): string {
  const cards = view.items.map((item: DiscoverItem, index: number) => guestCard(item, index)).join("");
  let state = "";
  if (view.error !== null) {
    state = legacyGuestError(view.error.kind);
  } else if (view.items.length === 0) {
    const isFiltered = (view.q !== null && view.q !== "") || view.kind !== null;
    state = isFiltered ? LEGACY_EMPTY_FILTERED : legacyGuestEmptySite(member);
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

function renderBandLegacy(view: DiscoverView, member: boolean): string {
  return `<section class="band"><div class="wrap">
 <div class="sec-head rv"><h2>Latest public research</h2><div class="sec-tools"><div class="sort">Sorted by <b>Newest</b></div>${guestViewToggle()}</div></div>
 ${legacyGuestResults(view, member)}
</div></section>`;
}

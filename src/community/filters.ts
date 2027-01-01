/**
 * Discover filter controls (task 3.1 / 3.2 / 3.5).
 *
 * OWNER: Agent 2 — Search, Filters & Sort.
 *
 * FROZEN INTERFACE consumed by `guest.ts`:
 *   - `renderFilters(view: DiscoverView): string`
 *
 * Wave 1 provides the five facet pickers (Surnames, Parishes, Documents,
 * Period, Themes), the active-filter region (query pill, per-facet pills,
 * kind-only "any" pills, Clear search, Clear all) and the canonical criteria
 * URL builders shared with `results.ts` and the client script modules.
 *
 * Overlay panel markup MUST stay outside `.chips`: `.chips` is a horizontal
 * overflow-x scroller with a mask-image on mobile, which clipped the old
 * in-place dropdown. Panels live in the sibling `#discover-overlays`
 * container; triggers carry `data-discover-picker="<id>"`,
 * `aria-controls="discover-panel-<id>"`, `aria-haspopup="true"` and
 * `aria-expanded`; panels carry `data-discover-panel="<id>"`, `popover="auto"`
 * and the option links. `script/overlays.ts` owns open/close, positioning
 * (native Popover + fixed fallback) and keyboard handling.
 *
 * No-JS: every option/remove/clear control is a real `<a href>` to the
 * canonical /community URL (parameter order q, surname, parish, record_type,
 * period, theme, kind, sort, cursor-last). Panels are accompanied by a
 * `<details>` fallback rendered OUTSIDE `.chips` (hidden once `.js` is on).
 *
 * Options come from first-page `view.facetCounts` only; when it is absent the
 * THEME picker falls back to `view.themeFacets` WITHOUT filtered counts (never
 * fabricated). Counts render only when `facetCountsFiltered !== false` and the
 * count is a finite number (zero included). A kind with no options renders a
 * plain, visibly disabled chip — never a dead picker and never invented
 * vocabulary.
 *
 * Compatibility: a Wave 0-shaped view (all extended DiscoverView fields
 * undefined, as constructed by the pre-1.6 fixtures) keeps the original
 * markup so existing route/render tests stay green until callers pass the
 * extended fields (`EMPTY_DISCOVER_VIEW` / handleCommunity always do).
 */

import { escapeAttr, escapeHtml } from "../design/components";
import type { PublicFacet } from "../discovery/api";
import {
  FACET_KINDS,
  FACET_PARAM,
  isDiscoverSort,
  isFacetKind,
  type DiscoverSort,
  type FacetKind,
} from "../discovery/contract";
import { discoverIcon } from "./design-adapter";
import { communityHref, type DiscoverFacetCount, type DiscoverView } from "./view";

/** Normalised, shareable criteria derived from a DiscoverView. */
export interface NormalizedCriteria {
  q: string;
  facets: Partial<Record<FacetKind, string>>;
  kinds: Partial<Record<FacetKind, true>>;
  sort: DiscoverSort;
  cursor: string | null;
}

export interface PickerOption {
  slug: string;
  label: string;
  /** Filtered count for this option, or null when counts must be omitted. */
  count: number | null;
}

export interface PickerDefinition {
  id: string;
  kind: FacetKind;
  /** Chip/summary label matching the original chips (Surnames, Parishes…). */
  label: string;
  /** Singular label for active triggers ("Parish: Thorndon"). */
  singular: string;
  anyLabel: string;
  allLabel: string;
}

/** The five pickers in canonical facet-kind order. */
export const PICKERS: readonly PickerDefinition[] = [
  { id: "surname", kind: "SURNAME", label: "Surnames", singular: "Surname", anyLabel: "Any surname", allLabel: "All surnames" },
  { id: "parish", kind: "PARISH", label: "Parishes", singular: "Parish", anyLabel: "Any parish", allLabel: "All parishes" },
  {
    id: "record_type",
    kind: "RECORD_TYPE",
    label: "Documents",
    singular: "Record type",
    anyLabel: "Any record type",
    allLabel: "All record types",
  },
  { id: "period", kind: "PERIOD", label: "Period", singular: "Period", anyLabel: "Any period", allLabel: "All periods" },
  { id: "theme", kind: "THEME", label: "Themes", singular: "Theme", anyLabel: "Any theme", allLabel: "All themes" },
];

export function pickerForKind(kind: FacetKind): PickerDefinition {
  return PICKERS.find((picker) => picker.kind === kind) ?? PICKERS[0];
}

export interface ActiveFilterItem {
  key: string;
  label: string;
  href: string;
}

interface ExtendedDiscoverView extends DiscoverView {
  /** When explicitly false, filtered counts are never rendered. */
  facetCountsFiltered?: boolean;
}

/**
 * True for a Wave 0 view shape (none of the extended fields present). Real
 * composition (`EMPTY_DISCOVER_VIEW`, the route) always passes at least
 * `sort`/`facets`/`kinds`/`total`/`facetCounts`, so it takes the Wave 1 path.
 */
export function isLegacyView(view: DiscoverView): boolean {
  return (
    view.facetCounts === undefined &&
    view.sort === undefined &&
    view.facets === undefined &&
    view.kinds === undefined &&
    view.total === undefined
  );
}

/** Normalise a DiscoverView (canonical fields + legacy kind/facet) into criteria. */
export function viewCriteria(view: DiscoverView): NormalizedCriteria {
  const q = typeof view.q === "string" ? view.q.trim() : "";
  const facets: Partial<Record<FacetKind, string>> = {};
  const rawFacets = view.facets ?? {};
  for (const kind of FACET_KINDS) {
    const slug = rawFacets[kind];
    if (typeof slug === "string" && slug !== "") facets[kind] = slug;
  }
  const kinds: Partial<Record<FacetKind, true>> = {};
  const rawKinds = view.kinds ?? {};
  for (const kind of FACET_KINDS) {
    if (rawKinds[kind] === true && facets[kind] === undefined) kinds[kind] = true;
  }
  // Legacy single kind/facet pair (Wave 0 URL shape) maps only when no
  // canonical facets/kinds are present.
  const hasCanonical = Object.keys(facets).length > 0 || Object.keys(kinds).length > 0;
  if (!hasCanonical && view.kind && isFacetKind(view.kind)) {
    if (view.facet) facets[view.kind] = view.facet;
    else kinds[view.kind] = true;
  }
  let sort: DiscoverSort = "newest";
  if (typeof view.sort === "string" && isDiscoverSort(view.sort)) sort = view.sort;
  if (sort === "relevance" && q === "") sort = "newest";
  const cursor = typeof view.cursor === "string" && view.cursor !== "" ? view.cursor : null;
  return { q, facets, kinds, sort, cursor };
}

/** True when any filter (query, facet slug or kind-only) is active. */
export function hasActiveCriteria(criteria: NormalizedCriteria): boolean {
  if (criteria.q !== "") return true;
  for (const kind of FACET_KINDS) {
    if (criteria.facets[kind]) return true;
    if (criteria.kinds[kind] === true) return true;
  }
  return false;
}

function cloneCriteria(criteria: NormalizedCriteria): NormalizedCriteria {
  return {
    q: criteria.q,
    facets: { ...criteria.facets },
    kinds: { ...criteria.kinds },
    sort: criteria.sort,
    cursor: criteria.cursor,
  };
}

/** Criteria with one kind's facet slug replaced (slug null/"" removes it). */
export function criteriaWithFacet(
  criteria: NormalizedCriteria,
  kind: FacetKind,
  slug: string | null,
): NormalizedCriteria {
  const next = cloneCriteria(criteria);
  next.cursor = null;
  if (slug) {
    next.facets[kind] = slug;
    delete next.kinds[kind];
  } else {
    delete next.facets[kind];
    delete next.kinds[kind];
  }
  if (next.sort === "relevance" && next.q === "") next.sort = "newest";
  return next;
}

/** Criteria with the query removed (sort relevance falls back to newest). */
export function criteriaWithoutQuery(criteria: NormalizedCriteria): NormalizedCriteria {
  const next = cloneCriteria(criteria);
  next.q = "";
  next.cursor = null;
  if (next.sort === "relevance") next.sort = "newest";
  return next;
}

/** Criteria with one kind-only flag removed. */
export function criteriaWithoutKindOnly(criteria: NormalizedCriteria, kind: FacetKind): NormalizedCriteria {
  const next = cloneCriteria(criteria);
  next.cursor = null;
  delete next.kinds[kind];
  return next;
}

/**
 * Canonical /community query string (deterministic order: q, surname, parish,
 * record_type, period, theme, kind, sort, then cursor only when supplied).
 * The cursor is never emitted implicitly: pass it explicitly for no-JS links.
 */
export function criteriaQuery(criteria: NormalizedCriteria, cursor?: string | null): string {
  const params = new URLSearchParams();
  if (criteria.q) params.set("q", criteria.q);
  for (const kind of FACET_KINDS) {
    const slug = criteria.facets[kind];
    if (slug) params.set(FACET_PARAM[kind], slug);
  }
  let kindOnlyEmitted = false;
  for (const kind of FACET_KINDS) {
    if (criteria.kinds[kind] === true && !criteria.facets[kind] && !kindOnlyEmitted) {
      params.set("kind", kind);
      kindOnlyEmitted = true;
    }
  }
  const sort = criteria.sort === "relevance" && !criteria.q ? "newest" : criteria.sort;
  if (sort !== "newest" && isDiscoverSort(sort)) params.set("sort", sort);
  const explicitCursor = typeof cursor === "string" && cursor !== "" ? cursor : null;
  if (explicitCursor) params.set("cursor", explicitCursor);
  return params.toString();
}

/** Canonical /community href for criteria (cursor excluded unless explicit). */
export function criteriaHref(criteria: NormalizedCriteria, opts?: { cursor?: string | null }): string {
  const query = criteriaQuery(criteria, opts?.cursor ?? null);
  return query ? `/community?${query}` : "/community";
}

function countAllowed(view: DiscoverView): boolean {
  return (view as ExtendedDiscoverView).facetCountsFiltered !== false;
}

function compareOptions(a: PickerOption, b: PickerOption): number {
  const byLabel = a.label.localeCompare(b.label, "en", { sensitivity: "base" });
  return byLabel !== 0 ? byLabel : a.slug.localeCompare(b.slug);
}

/**
 * Options for one picker kind. Uses `view.facetCounts` (complete vocabulary
 * incl. zero counts); falls back to `view.themeFacets` for THEME without
 * filtered counts. Never returns fabricated entries.
 */
export function pickerOptions(view: DiscoverView, kind: FacetKind): PickerOption[] {
  const all: DiscoverFacetCount[] = Array.isArray(view.facetCounts) ? view.facetCounts : [];
  const own = all.filter(
    (entry): entry is DiscoverFacetCount =>
      !!entry && entry.kind === kind && typeof entry.slug === "string" && entry.slug !== "",
  );
  const allowCounts = countAllowed(view);
  if (own.length > 0) {
    return own
      .map((entry) => ({
        slug: entry.slug,
        label: typeof entry.label === "string" && entry.label !== "" ? entry.label : entry.slug,
        count:
          allowCounts && typeof entry.count === "number" && Number.isFinite(entry.count)
            ? entry.count
            : null,
      }))
      .sort(compareOptions);
  }
  if (kind === "THEME" && Array.isArray(view.themeFacets)) {
    const fallback = view.themeFacets.filter(
      (facet: PublicFacet) => !!facet && typeof facet.slug === "string" && facet.slug !== "",
    );
    if (fallback.length > 0) {
      // Fallback vocabulary: options only, no filtered numbers.
      return fallback
        .map((facet) => ({
          slug: facet.slug,
          label: typeof facet.label === "string" && facet.label !== "" ? facet.label : facet.slug,
          count: null,
        }))
        .sort(compareOptions);
    }
  }
  return [];
}

/** Human label for a selected slug (facetCounts label, THEME fallback, else raw slug). */
export function facetLabelFor(view: DiscoverView, kind: FacetKind, slug: string): string {
  const fromCounts = (Array.isArray(view.facetCounts) ? view.facetCounts : []).find(
    (entry) => !!entry && entry.kind === kind && entry.slug === slug,
  );
  if (fromCounts && typeof fromCounts.label === "string" && fromCounts.label !== "") {
    return fromCounts.label;
  }
  if (kind === "THEME" && Array.isArray(view.themeFacets)) {
    const theme = view.themeFacets.find((facet) => facet && facet.slug === slug);
    if (theme && typeof theme.label === "string" && theme.label !== "") return theme.label;
  }
  return slug;
}

function activeFilterItemsFor(
  criteria: NormalizedCriteria,
  labelFor: (kind: FacetKind, slug: string) => string,
): ActiveFilterItem[] {
  const items: ActiveFilterItem[] = [];
  if (criteria.q !== "") {
    items.push({
      key: "q",
      label: `Search: “${criteria.q}”`,
      href: criteriaHref(criteriaWithoutQuery(criteria)),
    });
  }
  for (const kind of FACET_KINDS) {
    const slug = criteria.facets[kind];
    if (slug) {
      const label = labelFor(kind, slug) || slug;
      items.push({
        key: FACET_PARAM[kind],
        label: `${pickerForKind(kind).singular}: ${label}`,
        href: criteriaHref(criteriaWithFacet(criteria, kind, null)),
      });
    }
  }
  for (const kind of FACET_KINDS) {
    if (criteria.kinds[kind] === true && !criteria.facets[kind]) {
      items.push({
        key: `kind:${kind}`,
        label: pickerForKind(kind).anyLabel,
        href: criteriaHref(criteriaWithoutKindOnly(criteria, kind)),
      });
    }
  }
  return items;
}

/** Active filter pills (query, facets, kind-only) with canonical remove hrefs. */
export function activeFilterItems(view: DiscoverView): ActiveFilterItem[] {
  const criteria = viewCriteria(view);
  return activeFilterItemsFor(criteria, (kind, slug) => facetLabelFor(view, kind, slug));
}

function renderActiveFilters(view: DiscoverView, criteria: NormalizedCriteria): string {
  const items = activeFilterItems(view);
  const pills = items
    .map(
      (item) =>
        `<span class="g-active-pill" data-discover-active-filter data-filter-key="${escapeAttr(
          item.key,
        )}"><span class="g-active-label">${escapeHtml(
          item.label,
        )}</span><a class="g-active-remove" data-discover-remove-filter href="${escapeAttr(
          item.href,
        )}" aria-label="Remove filter: ${escapeAttr(item.label)}">&times;</a></span>`,
    )
    .join("");
  let clearSearch = "";
  if (criteria.q !== "") {
    clearSearch = `<a class="g-clear" data-discover-clear-search href="${escapeAttr(
      criteriaHref(criteriaWithoutQuery(criteria)),
    )}">Clear search</a>`;
  }
  let clearAll = "";
  if (items.length > 0 || criteria.sort !== "newest") {
    clearAll = '<a class="g-clear" data-discover-clear-all href="/community">Clear all</a>';
  }
  const hidden = items.length === 0 && clearSearch === "" && clearAll === "" ? " hidden" : "";
  return `<div class="g-active-filters" data-discover-active-filters role="group" aria-label="Active filters"${hidden}>${pills}${clearSearch}${clearAll}</div>`;
}

function latestChip(criteria: NormalizedCriteria): string {
  const active = !hasSelection(criteria);
  const next: NormalizedCriteria = { ...cloneCriteria(criteria), facets: {}, kinds: {}, cursor: null };
  const classes = active ? "chip on" : "chip";
  return `<a class="${classes}" href="${escapeAttr(criteriaHref(next))}"${
    active ? ' aria-current="true"' : ""
  }>Latest</a>`;
}

function hasSelection(criteria: NormalizedCriteria): boolean {
  for (const kind of FACET_KINDS) {
    if (criteria.facets[kind] || criteria.kinds[kind] === true) return true;
  }
  return false;
}

function triggerHref(criteria: NormalizedCriteria, kind: FacetKind, active: boolean): string {
  if (active) return criteriaHref(criteriaWithFacet(criteria, kind, null));
  // No-JS trigger navigation: kind-only "any" filter when no facet slug is
  // selected anywhere; mixed kind + facets is avoided.
  const hasFacets = FACET_KINDS.some((k) => !!criteria.facets[k]);
  if (hasFacets) return criteriaHref({ ...cloneCriteria(criteria), cursor: null });
  const next = cloneCriteria(criteria);
  next.cursor = null;
  delete next.facets[kind];
  next.kinds[kind] = true;
  return criteriaHref(next);
}

function renderTrigger(view: DiscoverView, criteria: NormalizedCriteria, picker: PickerDefinition, options: PickerOption[]): string {
  if (options.length === 0) {
    // No real options for this kind: a visibly disabled chip, never a dead picker.
    return `<span class="chip chip--off" aria-disabled="true">${escapeHtml(picker.label)}</span>`;
  }
  const slug = criteria.facets[picker.kind];
  const anyOnly = criteria.kinds[picker.kind] === true && !slug;
  const active = !!slug || anyOnly;
  let text = picker.label;
  if (slug) text = `${picker.singular}: ${facetLabelFor(view, picker.kind, slug)}`;
  else if (anyOnly) text = picker.anyLabel;
  const classes = active ? "chip chip--picker on" : "chip chip--picker";
  return `<a class="${classes}" href="${escapeAttr(triggerHref(criteria, picker.kind, active))}"${
    active ? ' aria-current="true"' : ""
  } data-discover-picker="${picker.id}" aria-haspopup="true" aria-expanded="false" aria-controls="discover-panel-${picker.id}"><span class="g-picker-label">${escapeHtml(
    text,
  )}</span> ${discoverIcon("chevron")}</a>`;
}

function renderPanel(view: DiscoverView, criteria: NormalizedCriteria, picker: PickerDefinition, options: PickerOption[]): string {
  if (options.length === 0) return "";
  const selectedSlug = criteria.facets[picker.kind];
  const anyOnly = criteria.kinds[picker.kind] === true && !selectedSlug;
  const clearHref = criteriaHref(criteriaWithFacet(criteria, picker.kind, null));
  const rows: string[] = [
    `<a data-discover-option data-facet-clear="${picker.kind}" href="${escapeAttr(clearHref)}"${
      !selectedSlug && !anyOnly ? ' aria-current="true"' : ""
    }>${escapeHtml(picker.allLabel)}</a>`,
  ];
  for (const option of options) {
    const href = criteriaHref(criteriaWithFacet(criteria, picker.kind, option.slug));
    const selected = selectedSlug === option.slug;
    const selectedAttr = selected ? ' aria-current="true"' : "";
    const countHtml =
      option.count !== null ? `<span class="g-option-count" data-facet-count>${escapeHtml(String(option.count))}</span>` : "";
    rows.push(
      `<a data-discover-option data-facet-kind="${picker.kind}" data-facet-slug="${escapeAttr(
        option.slug,
      )}" data-facet-label="${escapeAttr(option.label)}" href="${escapeAttr(href)}"${selectedAttr}>${escapeHtml(
        option.label,
      )}${countHtml}</a>`,
    );
  }
  return `<div class="g-overlay-panel g-picker-panel" id="discover-panel-${picker.id}" data-discover-panel="${
    picker.id
  }" popover="auto" aria-label="${escapeAttr(picker.label)}" tabindex="-1">${rows.join("")}</div>`;
}

function renderFallback(view: DiscoverView, criteria: NormalizedCriteria): string {
  const details: string[] = [];
  for (const picker of PICKERS) {
    const options = pickerOptions(view, picker.kind);
    if (options.length === 0) continue;
    const clearHref = criteriaHref(criteriaWithFacet(criteria, picker.kind, null));
    const links: string[] = [`<a href="${escapeAttr(clearHref)}">${escapeHtml(picker.allLabel)}</a>`];
    for (const option of options) {
      const href = criteriaHref(criteriaWithFacet(criteria, picker.kind, option.slug));
      const countHtml = option.count !== null ? `<span class="g-option-count">${escapeHtml(String(option.count))}</span>` : "";
      links.push(`<a href="${escapeAttr(href)}">${escapeHtml(option.label)}${countHtml}</a>`);
    }
    details.push(
      `<details class="g-themes"><summary class="chip">${escapeHtml(picker.label)} ${discoverIcon(
        "chevron",
      )}</summary><div class="g-themes-menu">${links.join("")}</div></details>`,
    );
  }
  if (details.length === 0) return "";
  return `<div class="g-themes-fallback">${details.join("")}</div>`;
}

/** Wave 1 filter region: Latest + five pickers, active filters, overlay panels
 *  and no-JS fallback (panels/fallback outside the `.chips` scroller). */
function renderFiltersExtended(view: DiscoverView): string {
  const criteria = viewCriteria(view);
  const triggers = PICKERS.map((picker) =>
    renderTrigger(view, criteria, picker, pickerOptions(view, picker.kind)),
  ).join("");
  const panels = PICKERS.map((picker) =>
    renderPanel(view, criteria, picker, pickerOptions(view, picker.kind)),
  ).join("");
  return `<nav class="chips" aria-label="Filter by facet">${latestChip(criteria)}${triggers}</nav>
 ${renderActiveFilters(view, criteria)}
 <div class="g-overlays" id="discover-overlays" data-discover-overlays>${panels}</div>
 ${renderFallback(view, criteria)}`;
}

/* -------------------------------------------------------------------------
 * Wave 0 legacy markup (compatibility for pre-1.6 view shapes).
 * ---------------------------------------------------------------------- */

function legacyGuestChip(label: string, kind: FacetKind | null, view: DiscoverView): string {
  const href = communityHref({ q: view.q, kind });
  const active = kind === null ? view.kind === null : view.kind === kind;
  const classes = active ? "chip on" : "chip";
  const current = active ? ' aria-current="true"' : "";
  return `<a class="${classes}" href="${escapeAttr(href)}"${current}>${escapeHtml(label)}</a>`;
}

function legacyThemeLinks(view: DiscoverView, fallback: boolean): string {
  const allThemes = `<a${fallback ? "" : " data-discover-option"} href="${escapeAttr(
    communityHref({ q: view.q, kind: "THEME" }),
  )}">All themes</a>`;
  const items = view.themeFacets
    .map(
      (facet: PublicFacet) =>
        `<a${fallback ? "" : " data-discover-option"} href="${escapeAttr(
          communityHref({ q: view.q, kind: "THEME", facet: facet.slug }),
        )}">${escapeHtml(facet.label)}</a>`,
    )
    .join("");
  return `${allThemes}${items}`;
}

function legacyThemesTrigger(view: DiscoverView): string {
  const active = view.kind === "THEME";
  if (view.themeFacets.length === 0) {
    return '<span class="chip chip--off" aria-disabled="true">Themes</span>';
  }
  const classes = active ? "chip on" : "chip";
  return `<a class="${classes}" href="${escapeAttr(
    communityHref({ q: view.q, kind: "THEME" }),
  )}" data-discover-picker="themes" aria-haspopup="true" aria-expanded="false" aria-controls="discover-panel-themes">Themes ${discoverIcon(
    "chevron",
  )}</a>`;
}

function legacyThemesPanel(view: DiscoverView): string {
  if (view.themeFacets.length === 0) return "";
  return `<div class="g-overlay-panel g-picker-panel" id="discover-panel-themes" data-discover-panel="themes" popover="auto" aria-label="Themes" tabindex="-1">${legacyThemeLinks(
    view,
    false,
  )}</div>`;
}

function legacyThemesFallback(view: DiscoverView): string {
  if (view.themeFacets.length === 0) return "";
  const active = view.kind === "THEME";
  const classes = active ? "chip on" : "chip";
  return `<div class="g-themes-fallback"><details class="g-themes"><summary class="${classes}">Themes ${discoverIcon(
    "chevron",
  )}</summary><div class="g-themes-menu">${legacyThemeLinks(view, true)}</div></details></div>`;
}

function renderFiltersLegacy(view: DiscoverView): string {
  const chips = `${legacyGuestChip("Latest", null, view)}${legacyGuestChip("Surnames", "SURNAME", view)}${legacyGuestChip(
    "Parishes",
    "PARISH",
    view,
  )}${legacyGuestChip("Documents", "RECORD_TYPE", view)}${legacyThemesTrigger(view)}`;
  return `<nav class="chips" aria-label="Filter by facet">${chips}</nav>
 <div class="g-overlays" id="discover-overlays" data-discover-overlays>${legacyThemesPanel(view)}</div>
 ${legacyThemesFallback(view)}`;
}

/** Kind chips/pickers + active filters (inside the hero) followed by the
 *  overlay container and no-JS fallback (siblings OUTSIDE `.chips`). */
export function renderFilters(view: DiscoverView): string {
  if (isLegacyView(view)) return renderFiltersLegacy(view);
  return renderFiltersExtended(view);
}

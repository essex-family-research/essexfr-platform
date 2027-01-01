/**
 * Discover filter controls: kind chips, Themes picker trigger, overlay
 * panels and the no-JS fallback (task 1.2 / 1.4 skeleton).
 *
 * OWNER: Agent 2 — Search, Filters & Sort (Wave 1 adds the five pickers,
 * active-filter pills, sort control and clear actions here, reusing Agent
 * 1's overlay controller).
 *
 * FROZEN INTERFACE consumed by `guest.ts`:
 *   - `renderFilters(view: DiscoverView): string`
 *
 * Overlay panel markup MUST stay outside `.chips`: `.chips` is a horizontal
 * overflow-x scroller with a mask-image on mobile, which clipped the old
 * in-place dropdown. Panels live in the sibling `#discover-overlays`
 * container; triggers carry `data-discover-picker="<id>"`,
 * `aria-controls="discover-panel-<id>"` and `aria-expanded`; panels carry
 * `data-discover-panel="<id>"`. `script/overlays.ts` owns open/close,
 * positioning (native Popover + fixed fallback) and keyboard handling.
 *
 * No-JS: the trigger is a real link (All themes) and a `<details>` fallback
 * outside the scroller lists every theme link; `script/overlays.ts` hides
 * the fallback once JS is on (`.js .g-themes-fallback{display:none}`).
 */

import { escapeAttr, escapeHtml } from "../design/components";
import type { FacetKind, PublicFacet } from "../discovery/api";
import { discoverIcon } from "./design-adapter";
import { communityHref, type DiscoverView } from "./view";

function guestChip(label: string, kind: FacetKind | null, view: DiscoverView): string {
  const href = communityHref({ q: view.q, kind });
  const active = kind === null ? view.kind === null : view.kind === kind;
  const classes = active ? "chip on" : "chip";
  const current = active ? ' aria-current="true"' : "";
  return `<a class="${classes}" href="${escapeAttr(href)}"${current}>${escapeHtml(label)}</a>`;
}

function themeLinks(view: DiscoverView, fallback: boolean): string {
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

function themesTrigger(view: DiscoverView): string {
  const active = view.kind === "THEME";
  if (view.themeFacets.length === 0) {
    // No real THEME facets exist: a plain, visibly disabled chip — never a
    // dead control and never fabricated theme names.
    return '<span class="chip chip--off" aria-disabled="true">Themes</span>';
  }
  const classes = active ? "chip on" : "chip";
  return `<a class="${classes}" href="${escapeAttr(
    communityHref({ q: view.q, kind: "THEME" }),
  )}" data-discover-picker="themes" aria-haspopup="true" aria-expanded="false" aria-controls="discover-panel-themes">Themes ${discoverIcon(
    "chevron",
  )}</a>`;
}

function themesPanel(view: DiscoverView): string {
  if (view.themeFacets.length === 0) return "";
  return `<div class="g-overlay-panel g-picker-panel" id="discover-panel-themes" data-discover-panel="themes" popover="auto" aria-label="Themes" tabindex="-1">${themeLinks(
    view,
    false,
  )}</div>`;
}

function themesFallback(view: DiscoverView): string {
  if (view.themeFacets.length === 0) return "";
  const active = view.kind === "THEME";
  const classes = active ? "chip on" : "chip";
  return `<div class="g-themes-fallback"><details class="g-themes"><summary class="${classes}">Themes ${discoverIcon(
    "chevron",
  )}</summary><div class="g-themes-menu">${themeLinks(view, true)}</div></details></div>`;
}

/** Kind chips + Themes trigger (inside `.chips`) followed by the overlay
 *  container and no-JS fallback (siblings OUTSIDE the `.chips` scroller). */
export function renderFilters(view: DiscoverView): string {
  const chips = `${guestChip("Latest", null, view)}${guestChip("Surnames", "SURNAME", view)}${guestChip(
    "Parishes",
    "PARISH",
    view,
  )}${guestChip("Documents", "RECORD_TYPE", view)}${themesTrigger(view)}`;
  return `<nav class="chips" aria-label="Filter by facet">${chips}</nav>
 <div class="g-overlays" id="discover-overlays" data-discover-overlays>${themesPanel(view)}</div>
 ${themesFallback(view)}`;
}

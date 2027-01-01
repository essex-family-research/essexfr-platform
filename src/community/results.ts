/**
 * Discover results band: heading, sort label, grid/list toggle, results
 * container, empty/error states and Load more (task 1.2 skeleton).
 *
 * OWNER: Agent 2 — Search, Filters & Sort (Wave 1 adds the dynamic heading +
 * count, sort control, retry/empty-state actions and loading feedback).
 *
 * FROZEN INTERFACE consumed by `guest.ts`:
 *   - `renderBand(view: DiscoverView, member: boolean): string`
 * Cards are rendered by Agent 3's `guestCard` (`./cards.ts`); icons come
 * from the Agent 1 design adapter.
 */

import { escapeAttr, escapeHtml } from "../design/components";
import type { DiscoverView } from "./view";
import { COMMUNITY_HREF, SIGNUP_HREF } from "../shell/nav";
import { guestCard } from "./cards";
import { discoverIcon } from "./design-adapter";
import { communityHref } from "./view";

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
  return `<div class="discover-viewtoggle" role="group" aria-label="View"><button type="button" class="discover-viewbtn" data-discover-view="grid" aria-pressed="true" aria-label="Grid view">${discoverIcon(
    "grid",
  )}</button><button type="button" class="discover-viewbtn" data-discover-view="list" aria-pressed="false" aria-label="List view">${discoverIcon(
    "list",
  )}</button></div>`;
}

/** The "Latest public research" band: heading, sort label + view toggle,
 *  results container, states and Load more. */
export function renderBand(view: DiscoverView, member: boolean): string {
  return `<section class="band"><div class="wrap">
 <div class="sec-head rv"><h2>Latest public research</h2><div class="sec-tools"><div class="sort">Sorted by <b>Newest</b></div>${guestViewToggle()}</div></div>
 ${guestResults(view, member)}
</div></section>`;
}

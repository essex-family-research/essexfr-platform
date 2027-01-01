# Discover search, filters and sort

Lane documentation for **Agent 2 — Search, Filters & Sort** (tasks 3.1–3.7),
linked from `docs/discover-experience.md`. Contract rules for the JSON API and
cursors live in `docs/discover-query-contract.md`; this document describes the
rendered controls, client behaviour and tests that implement
`openspec/changes/discover-research-experience/specs/discover-experience`
(DX-5, DX-6, DX-7, DX-8, DX-9, DX-13).

## 1. Files

| File | Role |
|---|---|
| `src/community/filters.ts` | `renderFilters(view)` — Latest chip, five picker triggers, overlay panels, no-JS fallback, active-filter region; canonical criteria/URL helpers shared with `results.ts` (`viewCriteria`, `criteriaHref`, `activeFilterItems`, `pickerOptions`, `facetLabelFor`, `isLegacyView`) |
| `src/community/results.ts` | `renderBand(view, member)` — dynamic heading + count, sort control, view toggle, results container, loading/restore notices, empty/error/retry states, Load more and cursor-page "Start from the beginning" |
| `src/community/script/pickers.ts` | Picker option click delegation + canonical criteria helpers used by every lane-2 script module |
| `src/community/script/filters-ui.ts` | Active-filter remove / Clear search / Clear all delegation, focus intent and announcements |
| `src/community/script/sort.ts` | Sort `change`/`submit` handling, label update, push + pagination reset via `commitCriteria` |
| `src/community/script/results-ui.ts` | `initResultsUI`, `renderResultsUI(payload)`, `setDiscoverLoading(on)`, `setRestoreNotice(text)` — DOM-only rendering of cards, heading/count, active filters, panel counts, sort options, states and Load more |
| `src/community/guest-css-filters.ts` | Styles for pickers/panels/counts, active-filter pills, sort control, heading/count, loading indicator, restore notice, retry/empty actions; tokens from `design-adapter.ts` only; 44px mobile targets |
| `src/community/filters.test.ts` | Server render + helper tests (35 tests) |
| `src/community/filters-script.test.ts` | Script hygiene, frozen-interface wiring and lifted-helper tests (19 tests) |

`src/community/guest-script.ts` only changes its generated
`GUEST_SCRIPT_HASH` line (via `node tools/hash-guest-script.mjs`).

## 2. Canonical criteria URLs

Shareable `/community` parameters are emitted in one fixed order, default
`newest` sort omitted, `cursor` only for no-JS links and always last:

`q`, `surname`, `parish`, `record_type`, `period`, `theme`, `kind`
(kind-only "any value of this kind"), `sort`, `cursor`.

- `viewCriteria(view)` normalises `view.facets` / `view.kinds` (canonical
  fields) and falls back to the legacy single `view.kind` + `view.facet` pair
  only when no canonical fields are present. A facet slug for a kind
  suppresses that kind's kind-only flag; `sort=relevance` with an empty
  trimmed query normalises to `newest`.
- `criteriaHref(criteria, { cursor? })` builds the canonical href; the cursor
  is never emitted implicitly. Removing a criterion keeps every other one
  (query, facets, kind-only, sort).
- The client `criteriaQuery` / `criteriaPath` / `criteriaForKind` /
  `removeCriteriaKey` helpers in `pickers.ts` mirror the server helpers
  (pinned by lifted-helper tests against the shipped `GUEST_SCRIPT`).

## 3. Five facet pickers (DX-5, task 3.1)

| Picker id (`data-discover-picker`) | Kind | Chip label | Active trigger example | Kind-only pill | Clear option |
|---|---|---|---|---|---|
| `surname` | `SURNAME` | Surnames | `Surname: Wood` | Any surname | All surnames |
| `parish` | `PARISH` | Parishes | `Parish: Thorndon` | Any parish | All parishes |
| `record_type` | `RECORD_TYPE` | Documents | `Record type: Wills` | Any record type | All record types |
| `period` | `PERIOD` | Period | `Period: Tudor` | Any period | All periods |
| `theme` | `THEME` | Themes | `Theme: Probate` | Any theme | All themes |

Markup and hooks:

- Triggers stay inside `<nav class="chips" aria-label="Filter by facet">`
  (with the `Latest` chip) as `<a class="chip chip--picker">` carrying
  `href`, `data-discover-picker="<id>"`, `aria-haspopup="true"`,
  `aria-expanded="false"`, `aria-controls="discover-panel-<id>"`, an
  `aria-current="true"` when active, and a `<span class="g-picker-label">`
  holding the default/active label (`Parish: Thorndon`; raw slug for an
  unknown selected slug).
- Panels render **outside** `.chips` inside
  `<div class="g-overlays" id="discover-overlays" data-discover-overlays>`,
  each `<div class="g-overlay-panel g-picker-panel" id="discover-panel-<id>"
  data-discover-panel="<id>" popover="auto" aria-label="<label>"
  tabindex="-1">`. Agent 1's `overlays.ts` controller owns open/close,
  native Popover vs fixed fallback, bottom sheet, Escape/outside click,
  arrow/Home/End navigation and focus return.
- Options are real anchors:
  `<a data-discover-option data-facet-kind="SURNAME" data-facet-slug="wood"
  data-facet-label="Wood" href="/community?...">Wood<span
  class="g-option-count" data-facet-count>5</span></a>` plus a first clear
  option `<a data-discover-option data-facet-clear="SURNAME" href="...">All
  surnames</a>`. The selected option carries `aria-current="true"`. The
  option href is the canonical URL with this kind replaced (or cleared) and
  the cursor removed; without JavaScript the link navigates normally.
- A no-JS fallback `<div class="g-themes-fallback">` with one
  `<details class="g-themes">` per kind (canonical links, no
  `data-discover-option`) renders after the overlay container, also outside
  `.chips`; `.js .g-themes-fallback { display: none }` hides it once the
  script runs.
- With JS (`pickers.ts`): a plain click (no meta/ctrl/shift/alt, button 0) on
  an option is intercepted; `preventDefault`, next criteria are rebuilt from
  `currentCriteria()` (same slug selected → removed; otherwise
  `facets[kind] = slug`; kind-only flag dropped; clear option drops both),
  the overlay is closed via `closeOverlays()`/`overlayClose()`, and
  `commitCriteria(next, { push: true })` applies it. Modifier and middle
  clicks keep default navigation (new tab/window works).

### Options, counts and fallback

- Options come from first-page `view.facetCounts` (complete visible
  vocabulary, one kind at a time), sorted by label then slug. Zero counts are
  listed and rendered (`data-facet-count` containing `0`).
- A count is rendered only when `countsAllowed` (`facetCountsFiltered !==
  false`) and the entry's `count` is a finite number; otherwise the count
  span is omitted — no number is ever invented.
- When no `facetCounts` entry exists for `THEME`, the picker falls back to
  `view.themeFacets` (options only, **no** filtered counts). Other kinds have
  no fallback vocabulary in the view.
- A kind with no options renders a plainly disabled chip
  (`<span class="chip chip--off" aria-disabled="true">Surnames</span>`), no
  trigger, no panel and no fallback `details` — never a dead control or
  fabricated vocabulary.
- An unknown selected slug is not added as an option; its trigger shows the
  raw slug and the active-filter region shows a removable pill.
- Client-side after a response: `results-ui.ts` rebuilds panel options from
  `body.facets` (counts, labels, selected state, canonical hrefs) when
  present; when a response omits `facets` it keeps the fallback options and
  only syncs `aria-current` (counts stay absent). Picker trigger labels,
  `on` class, `aria-current` and hrefs are refreshed from the committed
  criteria.

## 4. Active filters, remove and clear (DX-6, task 3.2)

`renderFilters` renders `<div class="g-active-filters"
data-discover-active-filters role="group" aria-label="Active filters"
hidden?>` after the chips nav (hidden when empty). Entries:

| Pill | `data-filter-key` | Label | Remove href |
|---|---|---|---|
| Query | `q` | `Search: “wood”` | canonical without `q` (sort `relevance` → `newest`) |
| Surname facet | `surname` | `Surname: Wood` | canonical without `surname` |
| Parish facet | `parish` | `Parish: Thorndon` | canonical without `parish` |
| Record type facet | `record_type` | `Record type: Wills` | canonical without `record_type` |
| Period facet | `period` | `Period: Tudor` | canonical without `period` |
| Theme facet | `theme` | `Theme: Probate` | canonical without `theme` |
| Kind-only | `kind:SURNAME` | `Any surname` | canonical without `kind=SURNAME` |

Each pill is `<span class="g-active-pill" data-discover-active-filter
data-filter-key="..."><span class="g-active-label">…</span><a
class="g-active-remove" data-discover-remove-filter href="…"
aria-label="Remove filter: …">&times;</a></span>`. Facet labels come from a
matching `facetCounts` entry, the THEME fallback `themeFacets`, or the raw
slug.

- `[data-discover-clear-search]` ("Clear search") renders when `q` is active
  and lands on the canonical URL without `q` (keeping facets, kind-only and
  sort unless `relevance` falls back to `newest`).
- `[data-discover-clear-all]` ("Clear all", `href="/community"`) renders when
  any pill is active or the sort is not `newest`; activating it with JS
  commits `{ q: "", facets: {}, kinds: {}, sort: "newest", cursor: null }`.
- All controls are real links; without JavaScript they navigate to the
  canonical URL above.
- With JS (`filters-ui.ts`): plain clicks are intercepted; the next criteria
  come from `currentCriteria()` (`removeCriteriaKey`), `commitCriteria(next,
  { push: true })` is called, the action is announced via `announce(...)`
  ("Removed filter: parish.", "Search cleared.", "All filters cleared.
  Showing latest research."), and a focus intent is stored
  (`takeFilterFocusIntent`). After `results-ui.ts` updates the DOM,
  `applyFilterFocus()` focuses: the search input after Clear search; the
  picker trigger of the removed kind (or the first remaining remove control,
  then the `<h2 data-discover-heading tabindex="-1">`) after removing a pill;
  the first remaining remove control or the heading after Clear all.
  `results-ui` also announces the resulting count.

## 5. Dynamic heading, count and loading feedback (DX-7, task 3.3)

`renderBand` renders:

```html
<div class="sec-title">
  <h2 id="discover-heading" data-discover-heading tabindex="-1">…</h2>
  <p class="g-count" data-discover-count>5 results</p>
</div>
```

- Unfiltered heading: `Latest public research` (unchanged).
- Filtered heading: `Research matching “wood” · Thorndon` — query in curly
  quotes, then facet labels in canonical kind order, then kind-only "any …"
  entries; all user text is escaped (server) / set with `textContent`
  (client).
- Count wording: `1 result` / `N results`; rendered only when the latest API
  `total` is a finite number and omitted (server) / removed (client) when
  `total` is absent or non-numeric. After Load more the count follows the
  latest response's `total` (a changed total replaces the old one; a response
  without `total` removes the count instead of keeping a stale number).
- Loading: `setDiscoverLoading(true)` sets `aria-busy="true"` immediately and
  schedules the visible `[data-discover-loading]` indicator (and
  `.is-loading` grid dim) after the 250 ms delay (`setTimeout(
  showLoadingIndicator, 250)`); `setDiscoverLoading(false)` clears the timer,
  sets `aria-busy="false"`, hides the indicator and removes the dim class.
  Previous cards stay visible until the new response renders atomically.
  Aborts remain Agent 1's client responsibility.
- The indicator is `<div class="g-loading" data-discover-loading hidden>` and
  carries no `role="status"`/`aria-live` (announcements use the single
  `[data-discover-status]` live region from `status.ts`).

## 6. Empty, error and retry states (DX-8, task 3.4)

`results-ui.ts` announces (via `announce()`) `N results`, `1 result`,
`Loaded M more, S shown of T`, `No results` / `Results updated`, and error
copy.

| State | Server markup | Client behaviour |
|---|---|---|
| Filtered empty (query/facet/kind active, 0 items) | `<div class="g-empty" data-discover-empty>` with "No published research matches these filters.", guidance copy, per-facet remove links (`data-discover-remove-filter` + `data-filter-key`), `[data-discover-clear-search]` when `q` is active, and `<a class="btn btn--dark" href="/community">Show Latest</a>` | `showEmpty(true)` keeps the honest copy + Show Latest (lifted-test contract); `decorateEmptyActions()` appends the remove/clear links; active-filter pills above remain usable |
| Unfiltered empty | `data-discover-empty` copy "Public research is just getting started."; guest keeps the Create account CTA, member (`data-member="true"`) has none | `showEmpty(false)` mirrors `data-member` exactly |
| Error (`invalid_cursor` 400, `invalid_input` 422, `unavailable`/network/503) | `<div class="g-error" role="alert" data-discover-error>` with the honest title/body, `<a class="btn btn--dark" href="/community">Show Latest</a>`, `<button type="button" class="btn btn--dark" data-discover-retry>Retry</button>`, and for cursor errors `<a class="g-action" data-discover-start-over href="<canonical criteria without cursor>">Start from the beginning</a>` | `renderError(code, clearStaleList)` builds the same `role="alert"`/`data-discover-error` block with both actions; `clearStaleList` clears the stale grid and Load more; Retry calls `retrySearch()` (same `q`/facets/kinds/sort); errors announce their copy |
| No-JS cursor error | Server 400 page with the cursor alert state and `[data-discover-start-over]` link keeping criteria/sort without the cursor | Agent 1's route owns the 400 status; the link is a real anchor |
| Load more error | — | `replaceList=false` keeps existing cards, appends the alert, keeps the last known count |
| Restore notice | `<div class="g-restore-notice" data-discover-restore-notice role="status" hidden>` | `setRestoreNotice(text)` shows/announces the text or hides/clears it; `renderResultsUI` uses `payload.notice` (and clears it on a fresh replace page without a notice) |

All user text is escaped server-side (`escapeHtml`/`escapeAttr`) and set with
`textContent` client-side.

## 7. Sorting (DX-9, task 3.5)

- Options come from `SUPPORTED_SORTS` (`src/discovery/contract.ts`) only;
  labels: Newest, Oldest, A–Z, Relevance. Relevance is exposed only when
  `view.q` is non-empty trimmed and `SUPPORTED_SORTS` includes `relevance`
  (unsupported/absent sorts are never offered and no client re-sorting
  exists).
- Markup:

```html
<form class="sort-form" method="get" action="/community" data-discover-sort-form>
  <input type="hidden" name="q" value="wood"> <!-- when active -->
  <input type="hidden" name="surname" value="wood"> <!-- each selected facet -->
  <input type="hidden" name="kind" value="PERIOD"> <!-- each kind-only flag -->
  <label class="sort" data-discover-sort-label for="discover-sort">Sorted by <b>Newest</b></label>
  <select id="discover-sort" class="g-sort-select" name="sort"
          data-discover-sort data-sort-options="newest,oldest,title,relevance">
    <option value="newest" selected>Newest</option>…
  </select>
  <button type="submit" class="btn g-sort-apply">Sort</button>
</form>
```

- No-JS: the GET form submits `q`, facet params in canonical order, kind-only
  flags and `sort` (no cursor — sorting resets pagination); the submit button
  is visible without JS and hidden by `.js .g-sort-apply { display: none }`
  once the script runs.
- With JS (`sort.ts`): `change` on `[data-discover-sort]` (and form
  `submit`) is intercepted; the next sort is validated (relevance requires
  the current query, otherwise `newest`), `next.cursor = null`, the label is
  updated immediately (`Sorted by <b>…</b>`), `announce("Sorted by ….")` is
  called and `commitCriteria(next, { push: true })` pushes one history entry
  and resets loaded pages through Agent 1's client/history. A sort value not
  in the visible options (for example `relevance` after the query clears)
  falls back to `Newest`.
- `results-ui.ts` rebuilds the `<option>` list from `data-sort-options` on
  each response so Relevance appears/disappears with the query and keeps the
  select value and label in sync.

## 8. Results container, Load more and cursor pages (DX-4 / DX-13)

- Container: `<div class="g-results g-view-grid" id="discover-results"
  data-discover-results data-member="…" data-kind="…" data-facet="…"
  data-q="…" data-sort="…" data-facets="<JSON>" data-discover-total="N"
  aria-busy="false">` (`data-discover-total` only when the latest API `total`
  is a finite number; Agent 1's history reads it via `displayedTotal()` and
  `results-ui.ts` keeps it in sync).
- Inside: `[data-discover-status]` (single `role="status" aria-live="polite"`
  region), `[data-discover-restore-notice]`, optional `[data-discover-start-over]`
  on cursor pages, `[data-discover-loading]`, `<div class="grid"
  data-discover-items>` with Agent 3's `guestCard`/`cardNode`, then the state
  block and `[data-discover-more]`.
- Load more: `<p class="g-more"><a class="btn btn--dark" data-discover-more
  href="/community?<criteria>&cursor=<encoded>">Load more research</a></p>`
  (no-JS link; cursor last). With JS, `results-ui.ts` intercepts a plain
  click, reads the cursor from the link (`data-discover-cursor` when the
  script re-rendered it, else parsed from `href`) and calls Agent 1's
  `loadMore(cursor)` (keeping the link's modifier clicks); appended cards
  follow Agent 3's current grid/list mode and the addition is announced.
- Cursor page (`view.cursor` truthy): renders `<p class="g-start-over"><a
  class="btn" data-discover-start-over href="<canonical criteria without
  cursor>">Start from the beginning</a></p>`; clicking with JS commits the
  same criteria with `{ push: true }`.
- Cards are always created with Agent 3's `cardNode(item, index)`; after a
  render `initReveal()` and `wireSlides(scope)` run when present. No
  `innerHTML`/`eval`/`setInterval` is introduced by this lane.

## 9. Styles and accessibility

- New rules live only in `guest-css-filters.ts` and consume the design
  adapter custom properties (`var(--disc-color-*)`, `var(--disc-radius-*)`,
  `var(--disc-shadow-*)`) — no new colour literals, no `border`/`border-*`
  rules (the legacy CSS contract pins the only visible border and
  separators).
- Focus-visible rings (`outline: 2px solid var(--disc-color-ink); outline-
  offset: 2px`) on chips/picker triggers, active-filter remove links, clear
  links, sort select and secondary actions.
- Mobile (≤760px): chips and picker triggers, active-filter pills and remove
  controls, clear links, sort select, action buttons and panel option rows
  are at least 44px tall; panels are the bottom sheet from Agent 1's overlay
  CSS; active filters wrap and long labels use `overflow-wrap: anywhere`, so
  no horizontal overflow occurs at 390/360px.
- Counts are visually secondary; selected options and pills use the neutral
  ink/white palette (`chip.on`, dark pills).

## 10. Compatibility note

`isLegacyView(view)` (all extended `DiscoverView` fields — `sort`, `facets`,
`kinds`, `total`, `facetCounts` — undefined) keeps the Wave 0 markup for
pre-1.6 fixtures (`guest.test.ts`, `discover.test.ts`, the Wave 0 route), so
those tests stay green until their callers pass the extended fields. Real
composition (`EMPTY_DISCOVER_VIEW`, the route after task 1.6) always takes the
Wave 1 path above; this lane's tests construct the extended view.

## 11. Tests

Run:

```
pnpm typecheck
pnpm test
pnpm build
node tools/hash-guest-script.mjs
```

`src/community/filters.test.ts` (describe blocks):

- `viewCriteria / criteriaHref — canonical criteria helpers` — legacy
  normalisation, canonical parameter order, cursor handling, relevance with
  empty query, legacy-view detection.
- `renderFilters — five facet pickers (DX-5, task 3.1)` — five triggers and
  hooks inside `.chips`, all panels outside `.chips` in `#discover-overlays`,
  zero-count options and labels, never-fabricated counts
  (`facetCountsFiltered`), THEME fallback without counts + disabled chips,
  disabled chip with no options, no-JS `<details>` fallback, canonical option
  hrefs, selected trigger/option state, unknown selected slug, escaping.
- `renderFilters — active filter region` — q/facet/kind-only pills and
  remove/clear hrefs, hidden empty region, Clear all for non-default sort,
  Clear search dropping relevance, `activeFilterItems` label sources.
- `pickerOptions` — sorting, zero counts, fallback options, empty kinds.
- `renderBand — dynamic heading and result count` — unfiltered heading, no
  count without total, filtered summary, singular/zero/kind-only, escaping,
  unknown slug.
- `renderBand — sort control` — supported sorts only, relevance only with
  query, labels/selected option, no-JS GET form hidden inputs and submit,
  `data-sort-options`.
- `renderBand — results container and states` — stable hooks, loading/restore
  hidden, filtered empty actions, unfiltered empty guest/member CTA, all
  three error states with Retry/Show Latest/Start over, no-JS Load more,
  cursor-page Start from the beginning.

`src/community/filters-script.test.ts` (describe blocks):

- `filters script modules — hygiene` — plain template bodies, no forbidden
  tokens (innerHTML/eval/Function/fetch/extra timers), compiles as JS, hash
  match, only 250 ms literal `setTimeout`.
- `filters script modules — frozen interface wiring` — initialisers and
  `renderResultsUI`/`setDiscoverLoading`/`setRestoreNotice` declared once,
  `commitCriteria(next, { push: true })`, plain-click interception and slug
  toggle/kind-only drop, active-filter controls/focus intent/announcements,
  sort change/submit + relevance rule, full payload handling in
  `renderResultsUI`, Retry → `retrySearch()`, Load more → `loadMore(cursor)`,
  loading delay/`aria-busy`.
- `shipped criteria helpers (lifted from GUEST_SCRIPT)` — `cloneCriteriaMaps`,
  `criteriaQuery`, `criteriaPath`, `criteriaForKind`, `removeCriteriaKey`
  executed verbatim from the shipped script.
- `results-ui script — helper presence` — lifted `showEmpty` indentation and
  `data-member` guard, DOM creation only.

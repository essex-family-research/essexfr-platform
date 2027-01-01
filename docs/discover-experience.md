# Discover experience — criteria, navigation state and no-JS lifecycle

Owner: Agent 1 — Core & Navigation (tasks 1.5–1.8). This document describes
the implemented `/community` URL model, the shared criteria codec, the
`DiscoverView` SSR composition, the client history/pagination/restore state
machine, the legacy redirect and the no-JavaScript cursor lifecycle.

Related documents:

- [`docs/discover-query-contract.md`](discover-query-contract.md) — frozen
  studio/platform query contract (DQC-1…DQC-8), proxy allowlist, cursors,
  totals and first-page facets.
- [`docs/discover-search-filters.md`](discover-search-filters.md) — lane 2
  (filters, pickers, active filters, sort control, loading/empty/error/retry,
  `docs/discover-search-filters.md`).
- [`docs/discover-cards-accessibility.md`](discover-cards-accessibility.md) —
  lane 3 (cards, grid/list, slideshow controls, reveal animation, contrast
  and accessibility).
- [`docs/discover-testing.md`](discover-testing.md) — mock/integration E2E
  and QA evidence (lane 4).

Normative requirements live in
`openspec/changes/discover-research-experience/specs/discover-experience/spec.md`
(DX-1…DX-18) and
`openspec/changes/discover-research-experience/specs/discover-query-contract/spec.md`.

## 1. Canonical `/community` URL

Canonical parameters (all optional, at most one value each):

| Parameter | Meaning | Validation |
|---|---|---|
| `q` | Search text | trimmed; whitespace-only omitted; ≤100 chars; no control/bidi chars; duplicate `q` → 422 |
| `surname` | SURNAME slug | lowercase kebab-case `^[a-z0-9]+(-[a-z0-9]+)*$`, ≤64 chars after percent-decoding |
| `parish` | PARISH slug | same slug rule |
| `record_type` | RECORD_TYPE slug | same slug rule |
| `period` | PERIOD slug | same slug rule |
| `theme` | THEME slug | same slug rule |
| `kind` | Kind-only "any value of this kind" | one of `SURNAME`, `PARISH`, `RECORD_TYPE`, `PERIOD`, `THEME`; only valid when no slug parameter is selected (mixing `kind` with slugs → 422) |
| `sort` | `newest` (default) \| `oldest` \| `title` \| `relevance` | unknown sort → 422; duplicate `sort` → 422; `relevance` requires non-empty trimmed `q` |
| `cursor` | Opaque keyset token for no-JS pagination | never part of the shareable address bar while JS runs; appended last only on no-JS links |

Emission order is fixed so generated URLs are deterministic:
`q`, `surname`, `parish`, `record_type`, `period`, `theme`, `kind`, `sort`,
then `cursor` only when present. Defaults are omitted: `sort=newest` is not
emitted in canonical URLs. Unknown parameters are ignored (the proxy drops
them from API calls; the page codec reads only its allowlist).

Unknown but well-formed slugs are valid: the route answers 200 and renders
the filtered empty state with the API's honest result (never fabricated).
Uppercase slugs, badly encoded values, over-long slugs and duplicate scalar
parameters answer 422 with the input-error state and no discovery call.

### Server codec — `src/community/criteria.ts`

Exports:

- `readCommunityCriteria(input: URLSearchParams | string)` →
  `{ status: "ok", criteria, canonicalPath }` |
  `{ status: "redirect", criteria, location }` |
  `{ status: "invalid", reason }`
- `canonicalCommunityUrl(criteria, { cursor?, absoluteOrigin? })` and
  `canonicalCommunityQuery(criteria, { cursor? })`
- `legacyCommunityRedirect(input)` → canonical `Location` or `null`
- `isValidFacetSlug(value)`, `FACET_SLUG_RE`, `Q_UNSAFE_RE`,
  `QUERY_MAX_LENGTH = 100`, `FACET_SLUG_MAX_LENGTH = 64`, `COMMUNITY_PATH`
- `facetKindForParam(param)`

The codec imports the frozen contract (`src/discovery/contract.ts`) for the
facet kinds, parameter names, sort set and `DiscoverCriteria` shape.

### Legacy `kind`+`facet` → 301

`GET`/`HEAD /community?kind=KIND&facet=slug…` answers **301** with a
same-origin relative `Location` to the canonical URL, mapped to the single
canonical facet parameter and preserving `q`, other canonical criteria,
`sort` and `cursor` (cursor last):

```
GET /community?kind=THEME&facet=probate&q=woods&sort=oldest
→ 301 Location: /community?q=woods&theme=probate&sort=oldest

GET /community?kind=SURNAME&facet=wood&cursor=p12
→ 301 Location: /community?surname=wood&cursor=p12
```

The redirect is resolved before any session probe or discovery call (zero
backend calls; works without JavaScript) and carries the private no-store /
`Vary: Cookie` headers. `kind` alone (`/community?kind=SURNAME`) is already
canonical and answers 200. Invalid legacy input (bad kind, bad slug, `facet`
without `kind`, same kind also given canonically) answers 422, never 301.
Other HTTP methods keep the existing 405 JSON response.

### Route wiring — `src/app.ts` `handleCommunity`

1. Method check (405) and route resolution (404).
2. `V50_DISCOVERY=off` renders the V50-01 rollback page (no discovery calls).
3. `readCommunityCriteria(url.searchParams)`:
   - `redirect` → 301 `Location` with private headers, before session/backend.
   - `invalid` → 422 input-error view (after the optional session probe so
     the member shell renders when signed in; no discovery/facets calls).
4. Valid criteria build the `DiscoverQuery` `{ q, facets, kinds, sort, cursor,
   limit: 12 }` for `fetchDiscover` / `fetchMemberDiscover` (member 401/403
   still falls back to the public feed).
5. Response mapping:
   - 200 + `facets` array → `facetCounts = data.facets`,
     `facetCountsFiltered = true`, no `/api/public/facets` calls.
   - 200 without `facets` → fetch all five vocabularies with
     `fetchPublicFacets(env, kind)` in parallel, `facetCounts` from them,
     `facetCountsFiltered = false` (options without filtered counts).
   - `total` = numeric `data.total` or `null`;
     `themeFacets` = THEME entries of `facetCounts` mapped to
     `{ kind: "THEME", slug, label, count }`.
   - 400 → cursor error view; 422 → input error view; anything else → 503
     unavailable error view.

### `DiscoverView` — `src/community/view.ts`

The route populates every field; `EMPTY_DISCOVER_VIEW` publishes defaults:

```ts
interface DiscoverView {
  q: string | null;
  kind: FacetKind | null;   // legacy single-filter bridge: first facet/kind
  facet: string | null;     // first facet slug (legacy bridge)
  cursor: string | null;
  items: DiscoverItem[];
  nextCursor: string | null;
  themeFacets: PublicFacet[];
  error: null | { kind: "cursor" | "input" | "unavailable" };
  sort?: DiscoverSort;              // default "newest"
  facets?: Partial<Record<FacetKind, string>>;  // default {}
  kinds?: Partial<Record<FacetKind, true>>;     // default {}
  total?: number | null;            // default null
  facetCounts?: DiscoverFacetCount[]; // {kind,slug,label,count}; default []
  facetCountsFiltered?: boolean;    // true = first-page API facets; false = vocabulary fallback; default false
}
```

Helpers exported from `view.ts`: `viewCriteria(view)` (shareable criteria,
legacy fallback), `viewCommunityHref(view, { cursor? })` (canonical page URL;
cursor omitted by default) and `communityHref(parts)` (canonical when given
`facets`/`kinds`/`sort`; legacy output for Wave 0 callers passing only
`q`/`kind`/`facet`/`cursor`).

### SSR composition — `src/community/guest.ts`

- The search form keeps the active criteria as canonical hidden inputs
  (`surname`/`parish`/`record_type`/`period`/`theme`, or kind-only `kind`,
  plus non-default `sort`); `cursor` is never carried by a new search.
- `<link rel="canonical">` and `og:url` use the canonical criteria URL
  without a cursor.
- `renderDiscoverMain(view, { member })` passes the same `view` to lane 2's
  `renderFilters(view)` / `renderBand(view, member)` and lane 3's
  `guestCard(item, index)`; lane renderers consume the new `DiscoverView`
  fields (active filters, dynamic heading/count, facet counts, sort label,
  no-JS links, cursor page "Start from the beginning").

## 2. History state and restoration

Versioned `history.state` on each criteria entry (design D2):

```json
{
  "discover": 1,
  "criteria": {
    "q": "wood",
    "facets": { "SURNAME": "wood", "PARISH": "thorndon" },
    "kinds": {},
    "sort": "oldest"
  },
  "pages": [{ "cursor": null }, { "cursor": "<nextCursor-1>" }, { "cursor": "<nextCursor-2>" }],
  "loadedCount": 36,
  "totalAtLoad": 37,
  "scrollY": 640
}
```

- `pages[i].cursor` is the request cursor that loaded page `i`; page 0 is
  always `{ "cursor": null }`. Cursors live only in `history.state` while
  JavaScript runs — `loadMore` writes the state with `replaceState` on the
  canonical criteria-only URL and never writes `cursor` to the address bar.
- `totalAtLoad` is the latest returned total when the entry was loaded;
  `loadedCount` is the number of rendered cards; `scrollY` is the saved
  vertical scroll offset (throttled on scroll + recorded on `pagehide` and
  card-link click).

### Push / replace policy

- **Live typing** (250 ms debounce) applies the draft query with
  `replaceState` and never pushes. Unchanged criteria are a no-op.
- **Enter / Search submit** cancels the debounce timer, applies the draft
  query, and `pushState`s only when the resulting criteria differ from the
  applied criteria (pressing Enter after the debounced typing already applied
  the query pushes nothing).
- **Facet add/remove, sort change and clear** are explicit commits:
  `commitCriteria(next, { push: true })` (also the default for explicit
  commits) pushes one entry only when criteria changed and resets `pages` to
  `[{ "cursor": null }]`. `commitCriteria(next, { push: false })` replaces.
- Back/Forward restore each entry's criteria, pages and scroll from its own
  `history.state`.

### Client modules

- `src/community/script/criteria.ts` — browser codec mirroring the server
  and `buildDiscoverParams`: `readCriteria(search)`, `writeCriteria(criteria)`
  (canonical order, no cursor, default newest omitted), `criteriaHref`,
  `criteriaCursorHref`, `criteriaToApiQuery(criteria, { cursor, limit })`
  (repeated `facet=KIND:slug` in canonical order, `sort` always emitted,
  kind-only `kind=KIND`, cursor, limit), `normalizeCriteria(source, base)`,
  `shareableCriteria`, `sameCriteria`, `legacyFieldsForCriteria`.
- `src/community/script/history.ts` — view persistence (`essexfr.discover.view`)
  plus `makeHistoryState`, `readHistoryState` (validated), `writeHistoryState`,
  `replaceHistoryUrl(url, state)`, `pushHistoryUrl(url, state)`,
  `setManualScrollRestoration` (`history.scrollRestoration = "manual"` while
  Discover is active), `recordScrollState`, `scheduleScrollRecord`,
  `restoreScroll(y)` (manual, clamped to available content), `wireHistoryScroll`.
- `src/community/script/client.ts` — controller:
  - `commitCriteria(nextCriteria, opts)` — merges onto applied criteria,
    resets pages, aborts the previous request via `AbortController`, calls
    `setDiscoverLoading(true)` (guarded) for visible loading feedback and
    `renderResultsUI({ status, body, replaceList, criteria, notice })`.
  - `currentCriteria()` — `{ q, kind, facet, facets, kinds, sort, cursor }`.
  - `retrySearch()` — re-requests the last applied q/facets/sort preserving
    criteria, replacing the current entry (no push).
  - `loadMore(cursorOrLink)` — top-level function declaration visible to
    results-ui; accepts a cursor string or a `[data-discover-more]` link,
    appends via `renderResultsUI({ replaceList: false })`, updates pages and
    `totalAtLoad`, announces `"Loaded N more, M shown of T"`, and keeps focus
    on the retained Load-more control or moves focus to the first new card.
  - `filtered()` — whether the applied criteria are filtered (used by the
    JS empty state).
- `src/community/script/status.ts` — `setBusy`, `setStatus`, `announce`,
  `focusResultItem(index)` and the shared `results`/`statusNode`/`grid`/
  `baseParams` references.
- `src/community/script/guest-script.ts` — deterministic module manifest;
  after any script module edit run `node tools/hash-guest-script.mjs` and
  commit the updated `GUEST_SCRIPT_HASH`.

### Prefix restore

On `popstate` (Back/Forward), `pageshow` with `event.persisted` (bfcache),
reload and return from an article:

1. Read and validate `history.state`; normalize the address bar to the
   canonical criteria-only URL.
2. On reload/bfcache return with the same criteria, page 1 is the
   server-rendered baseline; on Back/Forward page 1 is re-fetched from the
   API. Stored cursor pages are then re-fetched in order with the same
   criteria/sort.
3. The first valid prefix is kept (at least page 1). Restore stops when a
   cursor is rejected (`400 invalid_cursor`), a page request fails, a
   response is non-200, or the returned `total` no longer equals
   `totalAtLoad`. A changed/expired restore never leaves only the remainder.
4. On stop, `history.state` is updated to the valid prefix with the latest
   total, the client shows the explicit notice
   `Some results changed since you left — showing the latest N results.`
   (via results-ui's `setRestoreNotice` hook when present, otherwise an own
   `[data-discover-restore-notice]` element plus the polite live region) and
   restores scroll clamped to the available content.
5. The grid/list preference (`essexfr.discover.view`) is re-applied from
   `localStorage`; it is a display preference, not a criterion.

## 3. No-JavaScript cursor lifecycle

- **Load more** without JS is a real link to
  `/community?<canonical criteria>&cursor=<nextCursor>` (the only place a
  cursor reaches a URL). The route renders the cursor page normally (200),
  showing only the remaining items under the same criteria/sort; lane 2
  renders the "Start from the beginning" link to the same criteria without
  `cursor`.
- **Invalid no-JS cursor**: the backend answers 400 `invalid_cursor`; the
  route renders the 400 cursor-error state (`role="alert"`) with reset links
  that keep the criteria and drop the cursor.
- **JavaScript upgrades a cursor URL**: when JS runs on a cursor URL with no
  matching `history.state`, the script immediately `replaceState`s to the
  canonical criteria-only URL with `history.state.pages =
  [{ "cursor": null }, { "cursor": "<current>" }]`, fetches page 1, prepends
  its cards ahead of the server-rendered remainder (deduped by
  articleId/slug) while keeping the viewport anchored to the same content,
  and updates `loadedCount`/`totalAtLoad`. Reload then restores both pages
  from history state, and subsequent Load more clicks use the cursor from
  the rendered control. If a saved state for the same criteria already exists
  (e.g. Back to an upgraded entry), the script restores from state instead.
- If the page-1 fetch during upgrade fails, the server-rendered remainder
  stays visible and the changed-results notice is shown.

## 4. Verification

Commands (run from the platform repository root; `node_modules` present):

```sh
./node_modules/.bin/tsc --noEmit
./node_modules/.bin/vitest run src
./node_modules/.bin/tsc -p tsconfig.json
node tools/hash-guest-script.mjs
```

Owned tests covering this document:

- `src/community/discover.test.ts` — server codec unit matrix (DX-1/DX-2),
  legacy 301 (status, `Location`, headers, zero backend/session calls),
  kind-only 200, validation matrix 422, multi-facet forwarding, first-page
  `facets` vs five-vocabulary fallback, proxy allowlist helper (repeated
  `facet`, duplicate scalar relay, oversized values, member cookie routing).
- `src/community/guest-script.test.ts` — client criteria codec byte-parity
  with `buildDiscoverParams`, canonical URL/cursor rules, history state
  schema/validation, scroll recording/clamping/manual restoration,
  push/replace policy, Load more cursor storage, prefix-restore notice and
  no-JS cursor upgrade hooks, CSP hash and hygiene invariants.
- `src/community/guest.test.ts`, `src/community/pages.test.ts`,
  `src/community/community.test.ts` — SSR composition, canonical hidden
  inputs/canonical link, route rendering and flag matrix.

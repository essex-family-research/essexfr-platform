# Design — Discover: Research Discovery Experience

## Context

See `proposal.md` for motivation. Current state verified on `main` plus the
2026-12-31 UX/UI survey (local platform Worker + mock studio binding,
Playwright Chromium + WebKit, 1440/834/390/360, axe, keyboard, reduced motion,
no-JS):

- **Platform**: `/community` is rendered by `src/community/guest.ts`
  (`renderDiscoverMain`) with `guest-css.ts` and one inline hashed script
  `guest-script.ts`; guest and signed-in share the fragment (`pages.ts`
  wraps it in the dashboard shell). `DiscoverView` currently carries only
  `q/kind/facet/cursor/items/nextCursor/themeFacets/error`; `handleCommunity`
  validates `q/kind/facet/cursor`, calls `fetchDiscover`/`fetchMemberDiscover`
  and `fetchPublicFacets(env, "THEME")`; `src/discovery/api.ts` hard-codes
  `sort=newest` in both fetch functions. `/api/discover` and
  `/api/public/discover` proxies allowlist `q,kind,facet,sort,cursor,limit`.
- **Studio** (`editorial-studio`, sibling repository, owned by the
  Studio-R2/Master Plan lane): `src/discovery/discover.ts`
  `parseDiscoverParams`/`discoverPage` accept a single `kind`+`facet`,
  `sort=newest` only, keyset cursor bound to `q/kind/facet/sort`, and already
  return `featured`, `mediaIds`, `readingMinutes` and ordered `facets`.
  `GET /api/public/facets?kind=` returns vocabulary + public article counts;
  `GET /api/discover` (member) returns public items plus first-page shared
  items with `sharedBy`.
- **Known defects from the survey**: mobile Themes menu clipped inside
  `.chips` (overflow + mask containing block); cursor persisted in URL by
  Load more (reload shows only the remainder); only the title is clickable;
  index-0 auto-featured; missing Period picker and metadata; no counts,
  active filters, loading feedback, retry-with-filters, sorting, pause control.
- **Parallel work**: another agent implements Master Plan Phases 1–10
  (Shared Design System, Shared Menubar/Footer, Jodit Editor, Article
  Renderer/Preview, Publishing, Auth). Phase 0 (`unified-design-system`,
  `engineering-standards`, `quality-gates`) is planning only today, so shared
  artifacts are not yet merged. Discover must stay independent of those files
  and use an adapter boundary.
- **Constraints**: no new DB schema/migrations; no competing design tokens,
  icon registry, Menubar, Footer, editor, article renderer, publishing or
  auth; no production data or deploy; no merge without owner approval.

## Goals / Non-Goals

**Goals:**

- A shareable, validated URL model for search, five facet kinds (AND),
  sorting and page/criteria history that survives reload, Back/Forward and
  article round-trips without losing loaded cards or scroll position.
- Facet pickers that work in every viewport and engine, including mobile and
  keyboard-only, rendered outside clipping ancestors; truthful counts/totals;
  active filters with individual remove and clear; visible loading and
  retry-with-criteria.
- Server-side sorting (Newest, Oldest, A–Z, Relevance-with-query) consistent
  with keyset pagination; only options the backend implements are shown.
- Cards that are wholly clickable without nested interactive elements, honor
  `featured`, show real research metadata, and differ meaningfully between
  image-led grid and scannable list.
- WCAG 2.2 AA behaviour in settled and mid-animation states, 44px mobile
  targets, focus management, announcements, pause/stop for auto-playing
  media, no horizontal overflow.
- A clear additive studio API contract change (coordinated with Studio-R2)
  and a repeatable mock + integration E2E suite on Chromium, Firefox, WebKit.

**Non-Goals (this design):**

- Shared Menubar/Footer, Shared Design System generator/artifacts, icon
  registry, global tokens; Article Renderer/Preview (including turning
  article taxonomy pills into links — separate owner); Jodit editor, document
  schema, publishing, auth, notifications, dark mode.
- Backlog features: autocomplete, recent/saved searches, bookmarks, follow
  surname/parish, notifications, more-by-author, related-research
  recommendations.
- New database tables/columns/migrations or moving discovery out of
  `public_read`.

## Decisions

### D1. Canonical URL criteria, legacy 301 and validation

Canonical `/community` query parameters, all optional:
`q`, `surname`, `parish`, `record_type`, `period`, `theme` (at most one
kebab-case slug each, ≤64 chars after percent-decoding), optional kind-only
`kind=KIND` (legacy "any value of this kind" filter, canonical only when no
slug for that kind is selected), and `sort`
(`newest|oldest|title|relevance`, default `newest` omitted). Parameter order
is fixed (q, surname, parish, record_type, period, theme, kind, sort, then
cursor only for no-JS links) so generated URLs are deterministic. Readable
per-kind names were chosen over repeating `kind=`/`facet=` because researchers
copy and share result URLs.

- **Legacy `kind`+`facet`**: GET/HEAD `/community?kind=KIND&facet=slug...`
  answers **301** with a same-origin relative `Location` to the canonical URL
  (`?q=...&<kind>=slug&sort=...&cursor=...`, preserving q, other criteria,
  sort and cursor). Redirect happens before session/discovery calls so it is
  cheap and works without JavaScript; other methods keep the existing 405.
  `kind` alone (no `facet`) is already canonical and answers 200.
- **Validation** is one shared criteria codec used by the server route, the
  inline script and the API fetch functions: trimmed `q` empty → omitted;
  control/bidi chars or >100 chars → 422; duplicate scalar `q` or `sort` →
  422; `sort` not in the four names → 422; `relevance` without a non-empty
  trimmed `q` → 422; slug decoded then checked `^[a-z0-9]+(-[a-z0-9]+)*$`
  ≤64 → else 422; unknown well-formed slug → normal 200 (empty result).
  Unknown/unlisted query parameters are ignored by the page (only the
  allowlist is read).
- *Alternative:* translate legacy without redirect — rejected: no-JS users
  would keep legacy URLs in the address bar and copied links would not be
  canonical.
- *Alternative:* repeated `facet=KIND:slug` in the page URL — rejected for
  the human-facing page (kept for the JSON API where it composes cleanly with
  existing params).

### D2. Pagination, history state and restoration

Pagination cursors are **not** part of the shareable URL. The client keeps a
versioned `history.state` on each criteria entry:

```
{ discover: 1,
  criteria: { q, facets: {SURNAME, PARISH, RECORD_TYPE, PERIOD, THEME},
              kinds: {any of the five, only when kind-only}, sort },
  pages: [{ cursor: null }, { cursor: "<nextCursor-1>" }, ...],
  loadedCount, totalAtLoad, scrollY }
```

- **Draft vs applied criteria**: the script tracks `appliedCriteria` (what the
  URL/results currently reflect). Debounced live typing applies criteria and
  uses `replaceState`; pressing Enter/Search cancels the timer, applies the
  current draft, and `pushState`s only when the resulting criteria differ from
  the current applied entry (an unchanged query is a no-op, never a duplicate
  entry). Facet add/remove, sort change and clear always `pushState` and reset
  `pages` to `[{cursor:null}]`. Scroll position is recorded into the current
  entry (throttled on scroll and on card navigation/`pagehide`).
- **Restoration (best-effort prefix)**: on `popstate`, `pageshow` (including
  `persisted`), reload or return from an article, the client reads
  `history.state`, renders page 1 from the server-rendered baseline when the
  criteria match and re-fetches the stored cursors in order. The first valid
  prefix is kept: if a cursor is rejected (`400 invalid_cursor`), a response
  fails, or the returned `total` no longer equals `totalAtLoad`, the client
  stops restoring, keeps the pages fetched so far (at least page 1), updates
  `history.state` to that prefix with the latest total, shows an explicit
  notice ("Some results changed since you left — showing the latest N"), and
  clamps scroll to the available content. It never leaves the reader on only
  the remaining page. `history.scrollRestoration = "manual"` while Discover
  is active so the browser does not race the async re-fetch.
- **Load more**: calls the API with the next cursor, appends cards, records
  the cursor in `history.state.pages` via `replaceState`, updates `total` from
  the response, and never writes `cursor` into the address bar when
  JavaScript runs. A removed "Load more" control moves focus to the first new
  card; if more pages remain the control stays focused with updated text.
- **No-JS**: the server renders Load more as a real link containing the
  cursor (the only place a cursor reaches a URL); a valid cursor page renders
  only the remaining items (200) plus a "Start from the beginning" link to the
  same criteria/sort without `cursor`; an invalid cursor answers 400 with the
  cursor-error state (`role="alert"`) and reset links that keep the criteria.
  When JavaScript runs on a cursor URL with no matching `history.state`, the
  script immediately `replaceState`s to the criteria-only URL, sets
  `history.state.pages = [{cursor:null},{cursor:"<current>"}]`, fetches page 1
  and prepends its cards (deduped by articleId) while keeping the viewport
  anchored; reload then restores both pages.
- *Alternative:* store item snapshots in history state — rejected: history
  size, stale/privacy risk; prefix restore + notice is simpler and honest.
- *Alternative:* server `?page=2` with OFFSET — rejected: backend is
  keyset-cursor-only and offsets duplicate/skip rows under ties.
- Grid/list remains `localStorage` (`essexfr.discover.view`) because it is a
  display preference, not a search criterion; restoration applies the stored
  mode before paint where possible (the existing `<head>` script already sets
  classes early).

### D3. Client state machine and announcements

One controller in the Discover script owns criteria, pages and request
lifecycle: `idle → loading → ready | empty | error`. A new request aborts the
previous one (`AbortController`); during loading the previous cards stay
visible but dimmed/`aria-busy="true"` with a visible spinner after a short
delay (≈250 ms) so fast responses do not flash. Responses apply atomically
(cards + heading + total + facet counts + active filters + URL/history in one
render); the heading always shows the `total` from the latest response (a
changed total replaces the old one and is never combined with stale counts).
Errors keep criteria and render a `role="alert"` block with **Retry** (same
criteria/sort) and **Show Latest**; filtered-empty keeps the input and
suggests removing filters. An `aria-live="polite"` status announces:
"N results for <criteria>", "Loading…", "Loaded N more, M shown of T",
restore notices and errors. No result count is rendered when the API omits
`total`.

### D4. API contract, studio ownership and budgets

The platform consumes additive capabilities from the existing discovery
query module (normative details in `specs/discover-query-contract`; exact
SQL/rank expression and benchmark method are pinned in
`docs/discover-query-contract.md` and reviewed with Studio-R2):

1. Repeated `facet=KIND:slug` (≤5, one per kind, AND), duplicate scalar
   `q`/`sort` rejected with 422, legacy `kind`+`facet` and kind-only `kind`
   accepted, mixing forms rejected.
2. `sort=newest|oldest|title|relevance` with explicit total orders and
   `NULLS LAST` handling: newest `(featured DESC, published_at DESC NULLS
   LAST, article_id DESC)`; oldest `(published_at ASC NULLS LAST, article_id
   ASC)`; title `(lower(title) ASC, article_id ASC)` using the database's
   deterministic collation; relevance `(ts_rank_cd(...) DESC, published_at
   DESC NULLS LAST, article_id DESC)` where the rank uses the same indexed
   `to_tsvector('english', …)` document and query as the FTS predicate.
   `relevance` requires non-empty trimmed `q` (else 422). Featured-promotion
   ordering is kept only for `newest`.
3. `total` per request (not a transaction snapshot): exact matches before
   `limit`/`cursor` over the requester's visible set; unchanged data/visibility
   yields the same total across pages; publish/revoke/share changes show on
   the next response. Clients show the latest returned total.
4. First-page `facets: [{kind,slug,label,count}]` = the **complete visible
   facet vocabulary** for all five kinds (same entries as
   `/api/public/facets` for public; session-visible for members), including
   options with `count: 0` and the selected values, ordered by canonical kind
   then label. Counts are disjunctive per kind (own kind excluded). Cursor
   pages may omit `facets`. When a backend response has no `facets` field,
   the platform falls back to `/api/public/facets?kind=<kind>` for options
   and shows no filtered counts. `/api/public/facets?kind=` itself stays
   unchanged.
5. `featured` is consumed as a display flag only; a missing field is treated
   as `false` so platform D1/D3 can ship before studio changes.
6. **Cursor visibility binding**: cursors remain opaque keyset tokens but
   bind `(endpoint, filter hash of q + canonical sorted facets + sort,
   visibility scope, key tuple)`. Public cursors bind the public scope;
   member cursors bind the session actor and visible-set scope. Replaying a
   member cursor from another session (or on the public endpoint) and sending
   a public cursor to `/api/discover` answers 400 `invalid_cursor` without
   items, counts or shared data. No schema change; existing `public_read`
   indexes only.
7. **Budgets** (targets from V502-R14, measured on a recorded development
   corpus with corpus size, request mix, browser/region; cold starts reported
   separately; targets are not production measurements): DB query p95 warm
   ≤50 ms, API p95 warm ≤300 ms, Discover lab LCP ≤2.5 s, INP ≤200 ms,
   CLS ≤0.1.
8. **Ownership split**: this platform change owns the consumer contract
   document, mock fixture/parity tests, proxy allowlist, types/client, UI and
   fallback behaviour. The `editorial-studio` implementation (parser, SQL,
   visibility-scoped cursors, totals, disjunctive facets, benchmarks) is a
   **separately owned companion change/PR** in the studio repository
   coordinated with Studio-R2; this worktree does NOT edit studio. The
   platform D2/D4 merge gate is: studio companion PR merged/preview-verified
   and its head SHA recorded in the contract document. The platform keeps one
   `SUPPORTED_SORTS` constant in `src/discovery/contract.ts` mirroring the
   agreed contract; if studio implements a subset, the contract document
   records it and the sort control hides only the unsupported option. Studio
   changes are additive; platform D1/D3 ship independently.

- *Alternative:* new `/api/public/search` endpoint — rejected: duplicates
  cursor/privacy/member-sharing logic and the public projection guard.
- *Alternative:* compute facet counts/totals client-side from loaded pages —
  rejected: false totals when more pages exist; requirement forbids claiming
  a global count/sort from loaded pages.
- *Alternative:* snapshot/version token for invariant totals — rejected:
  requires server snapshot state/schema; per-request totals with prefix
  restore + notice are honest and simple.

### D5. Facet pickers rendered in the top layer

All five pickers are server-rendered as disclosure triggers (buttons with
accessible names "Filter by surname", etc., showing the selected value) plus
**panel elements that are siblings of the scroller/mask ancestors**, never
descendants of `.chips` or any overflow/mask/transform container. Panels use
the native Popover API (`popover` + `popovertarget`, top layer) when
available so they escape clipping without JS. Positioning is computed by the
script as fixed coordinates from the trigger rect, flipped/clamped to the
viewport (no reliance on CSS anchor positioning); at ≤760px the panel is a
bottom sheet (fixed, inset 12px, max-height ≤70dvh, scrollable). Compatibility
policy: feature-detect `showPopover`/`popover`; when absent (or forced in
tests) the fallback toggles the same panel element as a JS-positioned fixed
layer with identical semantics. The script enhances `aria-expanded`/
`aria-controls`, roving arrow-key/Home/End navigation, Escape and
outside-click close with focus return (own handlers cover light-dismiss
differences across engines); option rows are 44px tall on mobile. Options are
`<a href>` links (real navigation without JS) intercepted by the script for
in-place updates. Option lists are the complete returned vocabulary sorted by
label, scrollable, no in-picker search/pagination in this change (autocomplete
is backlog); unknown selected slugs are not options but remain removable pills
in the active-filter region.

- *Alternative:* keep `<details>` inside `.chips` and patch CSS — rejected:
  any ancestor with overflow/mask/transform can recreate the clipping bug;
  top layer removes the class of failure.
- *Alternative:* CSS anchor positioning as the only placement — rejected:
  support varies; JS fixed coordinates + clamp works on both paths.

### D6. Cards: stretched link, truthful featured, metadata

Each card is an `<article>` containing media, badges, metadata and exactly one
anchor (the title). The anchor uses a stretched pseudo-element
(`a::after { position:absolute; inset:0 }`) over a `position:relative` card,
so the whole card is clickable/tappable and keyboard-focusable as one link
with the title as accessible name; there are no nested interactive elements.
Slideshow controls (pause/play) are buttons rendered as siblings above the
stretched overlay with a higher stacking layer so they remain operable (DOM
order outside the link; click does not navigate). Featured state comes from
`item.featured === true` (missing field → false): badge and the 2-column grid
span only then; if no item is featured the grid keeps uniform columns.
Metadata is rendered from real API fields only:

- facets shown as labelled chips by kind (`surname`, `parish`, `record type`,
  `period`, `theme`), omitted when absent; grid keeps a compact set (first
  facets + author + read time + date) while list shows all available
  metadata in a scannable row (image column on desktop, stacked on mobile);
- published date formatted with `Intl.DateTimeFormat("en-GB", { day:"numeric",
  month:"short", year:"numeric" })` inside `<time datetime>`;
- author remains plain text with initials (D9), shared label retained;
- cover-less cards keep the existing text-only treatment.

### D7. Accessibility, motion and contrast

- **Focus/tap targets**: focus-visible ring (2px solid neutral ink + 2px
  offset; white/ink double ring on dark image cards) on all controls; mobile
  primary controls (chips, pickers, sort, toggle, search, Load more) minimum
  44px height/width; icon-only controls have accessible names.
- **Slideshow**: auto-advance only when motion is allowed and the reader has
  not paused; visible pause/play button ("Pause slideshow"/"Play slideshow"),
  pause on hover, focus-within and hidden tab, no autoplay under
  `prefers-reduced-motion`; dots stay decorative or become labelled buttons
  within the same control group. Same pause semantics for the article
  page's marquee is out of Discover scope (article renderer owner).
- **Reveal animation and contrast (measurable)**: the survey caught contrast
  4.44 during the 0.9s opacity fade of text on light cards. Text-bearing
  reveal keeps text opacity at 1 and animates transform only (images/shadows
  may still fade). Acceptance is measurable rather than "every frame": at
  fixed timestamps 0/100/300/600 ms after reveal start and settled, assert
  text opacity is 1 and computed foreground/background contrast meets WCAG
  2.2 AA (4.5:1 normal, 3:1 large); axe runs after settling; reduced motion
  runs no animation.
- **Announcements/focus**: see D3. Skip link, landmarks, heading order and
  reduced-motion are preserved; no horizontal overflow at 1440/820/390/360 in
  any panel-open or filtered state.

### D8. Shared Design System adapter, SSR model and file boundaries

- A small adapter module owns Discover's theme variables and icon lookup:
  it consumes the approved Shared Design System contract (tokens, component
  classes, icon IDs, breakpoints) when the generated artifacts are merged,
  and otherwise exposes the approved neutral fallback values used by the
  current mockup (white/#f5f5f7/ink/burgundy only on Create account per the
  existing rule, grey text contrast-safe). Discover CSS references adapter
  variables/IDs only — no new colour literals outside the adapter, no new
  icon registry, no Menubar/Footer markup.
- **SSR model**: `DiscoverView` is extended with normalized criteria
  (`q`, per-kind facet slugs, kind-only flags, `sort`), `total`, first-page
  `facets` (options + counts), and the derived active filters, heading data
  and canonical/no-JS links the server needs to render the same state the
  client shows. `src/discovery/api.ts` `fetchDiscover`/`fetchMemberDiscover`
  take the full criteria (facets + sort, no hard-coded `newest`), build
  repeated `facet` params, and map `total`/`facets`/`featured` (missing →
  false). The browser client uses the same criteria codec and the same proxy
  paths (including member fallback on stale session).
- **File ownership**: Discover touches `src/community/*` (guest renderer/CSS/
  script/pages/view, new script modules), `src/discovery/api.ts`,
  `src/discovery/contract.ts` (shared `SUPPORTED_SORTS` and criteria types),
  the Discover route/proxy sections of `src/app.ts` (kept minimal and
  isolated), Discover tests, `tools/e2e-discover.mjs` and discover-related
  docs. It does not edit `src/shell/*`, `src/design/*`, `src/editor/*`,
  `src/blog/*`, `src/dashboard/*`, `src/admin/*`, `src/wall/*` or Menubar/
  Footer files; if the shared Menubar replaces the guest header concurrently,
  the header/footer markup is owned by that change and tests locate elements
  by `data-*`/ARIA roles rather than header classes.
- The client script is split into readable source modules (criteria/URL,
  history state, api client, cards, pickers, announcements, slideshow,
  reveal) concatenated deterministically into the single inline script
  because the CSP pins one hash; a test recomputes `GUEST_SCRIPT_HASH` from
  the exact concatenation and the route CSP uses the same value.

### D9. Testing architecture

- **Mock frontend suite** (`tools/e2e-discover.mjs --mode=mock`): starts the
  platform Worker (real SSR/proxy/CSP) with an in-memory mock studio service
  binding (same contract as D4, deterministic 18-item corpus incl. featured,
  multi-image, shared, missing-metadata, null-date and empty cases; `/media/**`
  served from a local fixture) and drives Playwright on Chromium, Firefox and
  WebKit (exact browser versions recorded in the report) at 1440×900,
  820×1180, 390×844 and 360×800. Covers the DX test list: URL/criteria incl.
  legacy 301 and validation matrix, reload/Back/Forward/scroll restore incl.
  expired-cursor prefix notice, multi-facet AND, counts/zero-count options,
  sorting, pagination, no-JS incl. cursor upgrade, pickers at all viewports in
  both native-Popover and forced-fallback modes, keyboard, focus,
  announcements, contrast at fixed animation timestamps, visual-regression
  snapshots (per engine, deterministic fixture, fixed clock, animations
  masked where appropriate), console/network cleanliness and overflow.
- **Integration suite** (`--mode=integration`): platform Worker + studio
  Worker + an allowed Neon **development** branch seeded through the studio
  API with a synthetic corpus (guest, member, recipient, outsider; public,
  shared, private, revoked), cleaned up afterwards. Guardrails: explicit
  environment variables only (no hard-coded URLs/credentials, no secret
  logging); refuse to run if the platform/studio target is the production
  hostname or if the database target/branch is production (or ambiguous);
  read-only preflight before seeding; synthetic namespace
  `synthetic-discover-<run-id>`; cleanup in `try/finally` with retries;
  cleanup failure exits non-zero and is reported; logs/evidence never contain
  connection strings, secrets or cookies. Verifies guest/member feeds,
  shared-with-me visibility, cursor isolation across sessions,
  private/revoked exclusion, totals/facets and article access.
- Unit/route/script tests in Vitest cover criteria codec/validation matrix,
  legacy redirects, state codecs, restore logic, response mapping, proxy
  allowlist, CSP hash and no-mock scans. Gates: `pnpm typecheck`, `pnpm test`,
  `pnpm build`, mock E2E, integration E2E, Independent QA on the exact final
  PR head SHA of every involved repository. No test may be skipped or loosened
  to hide a failure.

### D10. Parallel delivery with four agents

Delivery uses an integration branch `feat/discover-research-experience` and
four lane worktrees/PR streams with single-writer file ownership (full matrix,
waves and merge order in `tasks.md`):

- **Agent 1 — Core & Navigation**: composition/SSR (`guest.ts`, `view.ts`,
  `pages.ts`), criteria codec, history/pagination/restore, overlays,
  design adapter, `src/app.ts`, manifests and script/CSS bundle/hash tool,
  `docs/discover-experience.md`.
- **Agent 2 — Search, Filters & Sort**: `filters.ts`, `results.ts`,
  `script/{pickers,filters-ui,sort,results-ui}.ts`, `guest-css-filters.ts`,
  `docs/discover-search-filters.md`.
- **Agent 3 — Cards, Grid/List & Accessibility**: `cards.ts`,
  `script/{cards,slideshow,reveal}.ts`, `guest-css-cards.ts`,
  `docs/discover-cards-accessibility.md`.
- **Agent 4 — Contract, API & E2E**: contract/testing docs,
  `src/discovery/{contract,proxy,api}.ts` and tests, mock studio worker,
  `tools/e2e-discover.mjs`, evidence; coordinates the separately owned
  studio companion PR (never edits studio).

Wave 0 (parallel): Agent 1 freezes the module skeleton/manifests/overlays and
Agent 4 freezes contract types/proxy helper/mock rig scaffolding (lanes 2–3
draft their docs/tests only until Barrier 1). Wave 1: all four lanes work in
parallel on disjoint files; cross-lane interface changes go through the owning
agent. Barrier 2 gates platform D2/D4 integration on the merged studio
companion head SHA. Wave 2: Agent 4 runs full mock E2E, integration E2E,
gates and Independent QA while lanes 1–3 fix findings only in their own files.
Merge order and conflict rules live in `tasks.md`; one writer per file,
`src/app.ts` single owner Agent 1, `src/discovery/*` single owner Agent 4,
shared hash updated via `tools/hash-guest-script.mjs`, no lane edits
`openspec/`, studio, Shared Menubar/Footer, Shared Design System, editor,
article renderer, publishing or auth.

## Risks / Trade-offs

- **Studio-R2 concurrent work / API not ready** → ownership split (D4.8):
  platform contract doc + mock pinned first, separately owned studio
  companion PR, platform D2/D4 merge gate on the studio head SHA; D1/D3 ship
  independently; unsupported sorts hidden via `SUPPORTED_SORTS`.
- **Shared Design System/Menubar landing mid-flight** → adapter isolation;
  avoid shared files; tests use roles/`data-*`; rebase and re-run visual
  baselines when shared chrome arrives.
- **History/scroll restoration across browsers and bfcache** → one versioned
  history state schema, manual scroll restoration, `pageshow` handling, same
  E2E on three engines; expiry/change degrades to best-effort prefix + notice,
  never the remainder alone.
- **Cursor replay across sessions** → cursor binds visibility scope + actor;
  cross-session/public mixing rejected with 400 `invalid_cursor`; integration
  E2E covers member A/B/guest/public-mixing cases.
- **Disjunctive facet counts and totals cost** → first page only, grouped
  query over existing indexes, EXPLAIN + explicit p95 targets in studio; if a
  query exceeds budget, optimise the query, not the contract.
- **Relevance sort keyset** → `ts_rank_cd` rank is part of the cursor key with
  `(published_at DESC NULLS LAST, article_id DESC)` tie-break; exact
  expression pinned in contract doc; studio verifies no duplicates/skips; if
  ranking cannot meet contract in time the sort is omitted from
  `SUPPORTED_SORTS`.
- **Reveal animation change alters approved mockup look** → motion is kept
  (translation) and only the contrast-reducing opacity on text is removed;
  recorded as an accessibility correction, baselines updated.
- **Visual-regression noise** → deterministic mock data/fonts viewport,
  per-engine baselines, fixed date locale, animation masking, documented
  tolerance; flaky tests fixed, not retried away.
- **No-JS cursor URL vs shareable URL** → JS immediately normalises a cursor
  URL into history state (page 1 fetched and prepended); no-JS cursor pages
  carry an explicit "Start from the beginning" link; invalid cursors render
  the 400 alert page; tests cover both.
- **Popover API differences across engines** → feature detection + own
  Escape/outside-click/focus handlers; JS-computed fixed positioning with
  viewport clamp; forced-fallback path tested on all engines.
- **Integration test touching a development database** → guardrails in D9,
  explicit env, production refusal, read-only preflight, finally cleanup with
  retry, non-zero exit on cleanup failure, no secret logging.
- **Firefox browser binary not yet installed locally** → `playwright install
  firefox` in the dev environment; Firefox is required by DX-16 and failures
  are fixed, not skipped.

## Migration Plan

0. **Gate 0**: finish `docs/discover-query-contract.md` (cursor visibility
   binding, sort tuples/null/collation/rank expression, per-request `total`,
   complete facet vocabulary + zero counts + fallback, legacy 301 semantics,
   budgets/benchmark method, ownership/SHA gate, `SUPPORTED_SORTS` subset
   policy) and get Studio-R2 sign-off before D4/D2 implementation.
1. No database migration; no flag changes required. `V50_DISCOVERY=off` and
   `V50_SHELL=off` remain the rollback switches.
2. Deploy order: (a) D1 + D3 platform fixes (independent; backward compatible
   with the current studio API because new facet/sort params are not sent
   until D2 and a missing `featured` is treated as false); (b) separately
   owned studio companion PR for the D4 contract (additive: old params and
   responses stay valid), development DB only — its head SHA recorded in the
   contract doc; (c) platform D4 proxy/client and D2 UI integration consuming
   the merged contract; (d) D5 mock + integration E2E and Independent QA
   evidence.
3. Rollback: revert the platform PR(s) independently; the studio contract is
   additive so an older platform keeps working; no data changes to undo.
4. Merge/deploy production requires owner approval; preview only until then.

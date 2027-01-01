# Proposal — Discover: Research Discovery Experience

Status: planning only. Discover implementation runs on its own feature branch(es)
and worktree, independently of the Master Plan agent (Phase 1–10: Shared Design
System, Shared Menubar/Footer, Jodit Editor, Editorial Layout, References,
Genealogy, Publishing) and must not overwrite files that agent is changing.

## Why

The guest/signed-in Discover page at `/community` is currently a
"latest public research" feed with a single free-text search, a single
`kind`+`facet` filter and newest-only ordering. A local UX/UI E2E survey
(Playwright Chromium + WebKit at 1440/834/390/360, axe, keyboard, reduced
motion, no-JS) confirmed it is visually solid but not yet a professional
genealogical research tool:

- the **Themes menu is broken on mobile** (≤760px): it is rendered inside the
  horizontally scrolling, masked `.chips` container, so its fixed-position
  panel is clipped and offset out of the viewport and cannot be clicked;
- **Load more** writes the opaque cursor into the URL, so reload/Back/Forward
  show only the remaining page and lose already-loaded articles; search
  criteria, sort, grid/list mode and scroll position are not restored when the
  reader returns from an article;
- **only the title link** navigates (card image/body is inert); the first
  result is always labelled "Featured" even for searches; the real `featured`
  flag from the API is ignored; cards omit parish, record type, historical
  period, theme and published date;
- **facet pickers exist only for Themes**, the Period facet is not exposed at
  all, active facet values are invisible, and there is no per-filter remove /
  clear, result count, dynamic heading, visible loading feedback or
  retry-with-filters;
- **only Newest is supported**; there is no Oldest, A–Z or Relevance sort;
- accessibility gaps: sub-44px tap targets, inconsistent/default focus rings,
  focus loss after Load more, no pause/stop control for auto-playing card
  slideshows, contrast dips during reveal animations.

The goal is a Discover that helps genealogists combine surname, parish, record
type, period and theme, scan results quickly, share a search URL, and return
to their results without losing work — without duplicating the Shared Design
System, Shared Menubar/Footer, article renderer, editor, publishing or auth
work owned by other agents.

## What Changes

- **Gate 0 — Contract clarification (before D4/D2).** Pin in a reviewed
  contract document: session/visibility-bound cursors, exact sort tuples with
  null ordering/collation/relevance rank, per-request `total` semantics,
  complete facet vocabulary with zero-count options, legacy URL redirect and
  kind-only semantics, performance targets/benchmark method, and the
  platform/studio ownership and merge gate.
- **D1 — Bug fixes and navigation state.** Fix the mobile dropdown clipping
  (menus rendered in a non-clipping top layer or JS-positioned fallback,
  viewport-safe at 360/390/820/1440, accessible disclosure semantics); make
  Load more, Reload, Back, Forward and returning from an article preserve
  loaded articles, query, filters, sort, grid/list mode and scroll position;
  keep shareable criteria (`q`, facets, sort) in the URL while pagination
  cursors live in history state (never in shareable URLs); restore the first
  valid prefix on reload/Back with an honest notice when cursors expired or
  results changed; extend the server-rendered view model (`DiscoverView`) and
  keep a no-JS pagination fallback with a way back to page 1
  (`kind`+`facet` legacy links 301 to the canonical URL; duplicate scalar
  params rejected).
- **D2 — Search, filters, facets and sorting.** Add facet pickers for
  Surname, Parish, Record Type, Period and Theme (options and counts from the
  first-page `facets` vocabulary, including zero-count options, with the
  `/api/public/facets?kind=` fallback when absent); active-filter pills with
  individual remove (including kind-only and unknown slugs) and Clear all;
  Clear search; dynamic result heading and latest result count; visible
  loading feedback; Retry that keeps the query and filters; empty state with
  guidance; sorting options Newest / Oldest / A–Z / Relevance (only those
  actually supported by the backend contract; never client-side re-sorting of
  a loaded page presented as global sort).
- **D3 — Article cards, grid/list and accessibility.** Whole-card
  interaction without nested interactive elements (stretched title link);
  honor the API `featured` flag (missing field treated as false; never
  auto-feature the first search result); show real metadata when present
  (title, cover, excerpt, author, surname, parish, record type, period, theme,
  published date, reading time); image-led grid vs metadata-dense list; 44px
  tap targets; consistent focus-visible; accessible dropdowns; screen-reader
  announcements for search/load/errors; focus management after Load more;
  pause/stop control for card slideshows and reduced-motion safety;
  transform-only text reveal with AA contrast verified at fixed animation
  timestamps and settled states.
- **D4 — Multi-facet API integration.** Platform owns the consumer contract
  document, mock fixture/parity tests, proxy allowlist, types/client and UI
  fallback; a separately owned companion change/PR in `editorial-studio`
  (coordinated with Studio-R2) implements parser, SQL, session/visibility-
  bound cursors, totals, disjunctive facet counts and benchmarks. Contract:
  `GET /api/public/discover` and `GET /api/discover` accept repeated
  `facet=KIND:slug` (max one per kind, AND across kinds) and
  `sort=newest|oldest|title|relevance` with explicit total orders/null
  handling; responses add per-request `total`, first-page `facets` covering
  the complete visible vocabulary (including 0-count and selected options),
  and `featured`; legacy `kind`+`facet`/kind-only stays supported; member
  cursors bind session visibility so cross-session replay answers 400. Targets
  (dev corpus, cold starts separate, not production measurements): DB p95
  warm ≤50 ms, API p95 warm ≤300 ms, lab LCP ≤2.5 s / INP ≤200 ms / CLS
  ≤0.1. No new tables/schema; reuse `public_read` indexes. Platform D2/D4
  merge gate: studio companion merged with its head SHA recorded.
- **D5 — Full E2E and Independent QA.** Discover E2E rig on Chromium, Firefox
  and WebKit (versions recorded) at 1440×900, 820×1180, 390×844 and 360px
  covering search, multi-facet filtering, sorting, pagination, Load more,
  Back/Forward, Reload, shared URLs, scroll restoration, card navigation,
  keyboard navigation, mobile dropdowns (native and fallback paths),
  loading/error/retry, accessibility (settled and fixed animation timestamps)
  and visual regression; plus integration E2E with the Platform Worker,
  Studio Worker and an allowed Neon development branch for guest and
  signed-in member access/visibility under explicit safety guardrails
  (production refusal, synthetic namespace, finally cleanup with retry, no
  secret logging); all tests pass, no skips; Independent QA on the exact final
  PR head SHA of every involved repository.
- **Backlog (not implemented in this change, prioritized later):** Search
  autocomplete, Recent searches, Saved searches, Bookmarks, Follow
  surname/parish, Research notifications, More by this author, Related
  research recommendations. No new authentication or notification
  infrastructure without a separate contract and approval; no Dark Mode.
- **Supersedes/extends** the Discover UI and API requirements recorded in
  `project-public-discovery-and-owner-library` (V502-R1/R6/R7: single
  kind+facet, newest-only, no relevance, index-based featured, chip-only
  filters), `guest-discover-community` (GUEST-R3/R4/R5/R6) and
  `discover-shared-visibility` (SYNC-R1/R2: one shared renderer and member
  feed remain, extended with the new criteria/state rules). Existing
  rollback flags (`V50_DISCOVERY`, `V50_SHELL`), `noindex`/`no-store`,
  D9 (no social counts, author names not links), privacy and no-mock rules
  remain in force.

## Capabilities

### New Capabilities

- `discover-experience`: the Discover feed at `/community` (guest and signed-in
  shared renderer): URL criteria and history state, pagination/Load more,
  search, multi-facet filters and pickers, active filters, sorting, article
  cards and metadata, grid/list views, loading/empty/error/retry states,
  accessibility, shared-design-system integration boundaries and Discover E2E
  verification.
- `discover-query-contract`: the session-aware discovery query API contract
  consumed by the platform proxy and provided by `editorial-studio`:
  multi-facet AND query parameters, explicit sort orders and relevance,
  per-request result totals, complete disjunctive facet vocabulary with
  zero-count options, `featured` flag, session/visibility-bound cursor
  binding, proxy forwarding and backward compatibility with existing
  parameters.

### Modified Capabilities

None archived under `openspec/specs/` yet; the earlier Discover requirements
are delta specs in the changes listed above and are superseded as noted in
What Changes.

## Impact

- **essexfr-platform** (this change): `src/community/*` (guest renderer, CSS,
  client script modules, view model, pages), `src/discovery/api.ts` and
  `src/discovery/contract.ts` (criteria codec, `SUPPORTED_SORTS`, client),
  `src/app.ts` Discover route + `/api/discover`/`/api/public/discover` proxy
  parameter handling, Discover unit/route/script tests, new Discover E2E rig
  (`tools/e2e-discover.mjs`) and fixtures, `docs/discover-query-contract.md`
  and `docs/discover-experience.md`. No changes to Shared Menubar/Footer,
  Shared Design System generator/artifacts, SVG icon registry, Jodit editor,
  document schema, article renderer/preview, publishing workflow or
  authentication.
- **editorial-studio** (separately owned companion change/PR, coordinated
  with Studio-R2; not edited from this worktree): extend the existing
  public/member discovery query module and parameter parsing/response shape
  with session/visibility-bound cursors, sorts/relevance, totals and
  disjunctive facets; no migration, no schema change, no new grants, no
  production data; its merged head SHA is recorded in the contract document
  before platform D2/D4 integration.
- **Dependencies / constraints**: reuse existing `public_read` tables and
  indexes; no competing design tokens/icons/menubar/footer; if the Shared
  Design System contract is not yet merged, use the approved integration
  contract behind an adapter so functional fixes are not blocked; no new
  dependency without a reason and `THIRD_PARTY_NOTICES.md` entry; no merge or
  production deploy without owner approval.

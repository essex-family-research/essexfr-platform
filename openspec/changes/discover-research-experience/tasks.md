# Tasks — Discover: Research Discovery Experience

Groups follow the approved D1–D5 split plus Gate 0, ordered by dependency.
The parallel delivery plan below assigns every task to one of four agents with
single-writer file ownership so lanes can run in parallel without conflicts.
Every task names its verification. PRs stay small and reviewable; no merge or
production deploy without owner approval.

## Parallel delivery plan — 4 agents

### Branch and worktree model

- Integration branch: `feat/discover-research-experience` (from `main`).
- Each agent works in its own worktree/branch and opens small PRs into the
  integration branch:
  - **Agent 1 — Core & Navigation**: `feat/discover-core`
  - **Agent 2 — Search, Filters & Sort**: `feat/discover-filters`
  - **Agent 3 — Cards, Grid/List & Accessibility**: `feat/discover-cards`
  - **Agent 4 — Contract, API & E2E**: `feat/discover-contract-e2e`
- Only a final integration PR from `feat/discover-research-experience` to
  `main` is merged, and only with owner approval. No agent pushes/merges to
  `main`, edits the studio repository, edits `openspec/`, or touches files
  outside its ownership list.

### Ownership matrix (single writer per file)

| Agent | Owns (may edit) | Must not edit (read-only interfaces) |
|---|---|---|
| **1 — Core & Navigation** | `src/community/guest.ts` (composition), `view.ts`, `pages.ts`, `criteria` codec (server/client), new `src/community/design-adapter.ts`, `src/community/guest-script.ts` (manifest + `GUEST_SCRIPT_HASH`), `src/community/script/{boot,dom,criteria,history,client,status,overlays}.ts`, `src/community/guest-css.ts` (manifest) + `guest-css-core.ts`, `src/app.ts` (route + proxy call), `tools/hash-guest-script.mjs`, tests `guest.test.ts`, `guest-script.test.ts`, `pages.test.ts`, `discover.test.ts`, `docs/discover-experience.md` | `src/discovery/*`, `src/community/{filters,results,cards}.ts`, `src/community/script/{pickers,filters-ui,sort,results-ui,cards,slideshow,reveal}.ts`, `guest-css-filters.ts`, `guest-css-cards.ts`, `tools/e2e-discover.mjs`, `tools/discover-e2e/**`, `src/shell/*`, `src/design/*`, `src/editor/*`, `src/blog/*`, `src/dashboard/*`, `src/admin/*`, `src/wall/*` |
| **2 — Search, Filters & Sort** | `src/community/filters.ts` (picker triggers/panels, active filters, sort control), `results.ts` (band heading, result count, loading/empty/error/retry + Load more markup), `src/community/script/{pickers,filters-ui,sort,results-ui}.ts`, `src/community/guest-css-filters.ts`, tests `filters.test.ts`, `filters-script.test.ts`, `docs/discover-search-filters.md` | everything else, especially Agent 1 core/history/overlays/criteria and Agent 3 card modules |
| **3 — Cards, Grid/List & Accessibility** | `src/community/cards.ts` (card markup, metadata, slideshow + controls), `src/community/script/{cards,slideshow,reveal}.ts`, `src/community/guest-css-cards.ts`, tests `cards.test.ts`, `cards-script.test.ts`, `docs/discover-cards-accessibility.md` | everything else, especially Agent 1 composition/CSS manifest and Agent 2 results/filters |
| **4 — Contract, API & E2E** | `docs/discover-query-contract.md`, `docs/discover-testing.md`, `src/discovery/contract.ts`, `src/discovery/proxy.ts`, `src/discovery/api.ts`, `src/discovery/*.test.ts`, `tools/e2e-discover.mjs`, `tools/discover-e2e/**` (mock studio worker, fixture corpus, local media), `docs/evidence/discover-v2/**` | `src/community/*`, `src/app.ts` (Agent 1 wires the proxy helper), studio repository, `src/shell/*` and other out-of-scope paths |

Module skeletons and interface stubs for lanes 2 and 3 are created by Agent 1
in task 1.2; manifests (`guest-script.ts`, `guest-css.ts`, `guest.ts`
composition) are pre-wired so lanes 2/3 only edit their own module files.
`DiscoverView` and the criteria types are frozen in task 0.4/1.2. Cross-lane
interface changes go through the owning agent in a tiny PR; the consumer
rebases. After changing any script module, run
`node tools/hash-guest-script.mjs` and commit the updated hash (one-line
generated value; resolve rebase conflicts by re-running the tool).

### Waves and barriers

| Wave | Agent 1 (Core) | Agent 2 (Filters) | Agent 3 (Cards) | Agent 4 (Contract/E2E) |
|---|---|---|---|---|
| **0 — Foundation & contract** (parallel) | 1.1, 1.2, 1.3, 1.4 | Write `docs/discover-search-filters.md` + test matrix (no code edits until Barrier 1) | Write `docs/discover-cards-accessibility.md` + test matrix (no code edits until Barrier 1) | 0.1, 0.2, 0.3, 0.4, 2.6 (mock rig scaffold), start Studio-R2 review of contract |
| **Barrier 1** | Foundation PR merged to integration branch; interfaces/skeletons frozen; Studio-R2 sign-off on Gate 0 recorded | | | |
| **1 — Feature lanes** (all four parallel) | 1.5, 1.6, 1.7, 1.8 | 3.1–3.7 | 4.1–4.7 | 2.1, 2.2, 2.3, 2.4, 2.5; expand 5.1 mock cases as lanes land |
| **Barrier 2** | Studio companion PR merged with head SHA recorded in contract doc; platform lanes' PRs merged to integration branch in the merge order below | | | |
| **2 — Verification** (Agent 4 leads; 1–3 fix own files) | Fix failures in core files | Fix failures in filters/results files | Fix failures in cards/a11y files | 5.1, 5.2, 5.3, 5.4, 5.5 |

### Merge order (small PRs, rebased on integration branch)

1. **PR-0 (Agent 4):** contract doc + shared interfaces (`0.1–0.4`) + mock E2E
   rig scaffolding (`2.6`).
2. **PR-1 (Agent 1):** foundation — branches/worktrees (`1.1`), module
   split/skeletons/manifests + hash tool (`1.2`), design adapter (`1.3`),
   overlay/dropdown infrastructure (`1.4`).
3. **PR-2 (Agent 1):** criteria codec/legacy 301/route wiring (`1.5`),
   `DiscoverView` SSR composition (`1.6`), history/pagination/restore/no-JS
   (`1.7`), docs (`1.8`).
4. **PR-3 (Agent 3) and PR-4 (Agent 2):** cards/grid-list/accessibility
   (`4.1–4.8`) and filters/pickers/sort/states (`3.1–3.7`); disjoint files, may
   merge in either order after PR-1 (PR-2 recommended first).
5. **PR-5 (Agent 4):** platform proxy/client integration + contract parity
   tests (`2.4`, `2.5`) — allowed only after the studio companion PR is merged
   and its head SHA is recorded in the contract doc.
6. **PR-6 (Agent 4):** full mock E2E (`5.1`), integration E2E (`5.2`), gates
   (`5.3`), independent QA (`5.4`), evidence packet (`5.5`) — after all lanes
   are merged on the integration branch.
7. **Integration PR:** `feat/discover-research-experience` → `main`; owner
   approval required, agents do not merge.

### Conflict rules

- One writer per file; the ownership matrix is authoritative. A lane that
  needs a change outside its files requests it from the owning agent in a
  small PR/comment; the requesting lane rebases afterwards.
- `src/app.ts` has one owner (Agent 1); Agent 4 exposes the proxy allowlist
  helper from `src/discovery/proxy.ts` and never edits `src/app.ts`.
- `src/discovery/{contract,proxy,api}.ts` have one owner (Agent 4); Agent 1
  imports the frozen signatures and never edits them.
- `src/community/guest.ts`, `view.ts`, `guest-script.ts`, `guest-css.ts` are
  manifests/composition owned by Agent 1; lanes 2/3 only edit their module
  files and CSS modules. Shared generated hash is updated with
  `tools/hash-guest-script.mjs`.
- Each lane owns its test files; Agent 4 owns the E2E rig and adds scenarios
  requested by lanes; lanes never edit `tools/e2e-discover.mjs`.
- Docs are per lane (`docs/discover-experience.md` links the lane docs); no
  lane edits another lane's doc.
- No edits to `openspec/`, studio repository, Shared Menubar/Footer, Shared
  Design System, editor, article renderer, publishing or auth files.

## 0. Gate 0 — Contract clarification

- [x] 0.1 Write `docs/discover-query-contract.md` pinning: session/visibility-bound cursor rules (public scope vs member actor+visible set; cross-session and mixed-endpoint replay → 400 `invalid_cursor`), explicit sort tuples with `NULLS LAST`/collation/relevance rank expression (`ts_rank_cd` over the same `to_tsvector('english', …)` document and FTS query), per-request `total` semantics, complete visible facet vocabulary with zero-count and selected options plus `/api/public/facets?kind=` fallback, legacy 301 and kind-only rules, duplicate scalar rejection, `SUPPORTED_SORTS` subset policy, and `featured` missing → false; verify the document matches both spec files and is reviewed by Studio-R2 with sign-off recorded — owner: Agent 4
- [x] 0.2 Record the performance targets and benchmark method in the contract document: DB query p95 warm ≤50 ms, API p95 warm ≤300 ms, Discover lab LCP ≤2.5 s / INP ≤200 ms / CLS ≤0.1; corpus size, request mix, browser/region recorded; cold starts reported separately; labelled as targets from V502-R14, not production measurements; verify the section exists and task 2.3 references it — owner: Agent 4
- [x] 0.3 Confirm the companion ownership and merge gate with Studio-R2: the separately owned `editorial-studio` change/PR link, the `SUPPORTED_SORTS` location and subset policy, and the rule that platform D2/D4 PRs cannot merge until the studio companion is merged/preview-verified with its head SHA recorded in the contract document; verify the gate is written in the contract document and referenced in each platform PR description — owner: Agent 4
- [x] 0.4 Freeze shared interfaces: `src/discovery/contract.ts` (criteria types, `SUPPORTED_SORTS`, facet-kind and parameter mapping), `src/discovery/proxy.ts` (allowlist/validation helper consumed by the route), `src/discovery/api.ts` signatures (`fetchDiscover(env, criteria)`, `fetchMemberDiscover(env, request, criteria)`, `DiscoverItem.featured?: boolean`, `DiscoverResult.total?`/`facets?`) and the `DiscoverView` field list (Agent 1 owns `view.ts` and confirms the fields); verify `pnpm typecheck` and stub unit tests pass and consumers import only these interfaces — owner: Agent 4 (Agent 1 confirms view fields)

## 1. D1 — Bug fixes and navigation state

- [x] 1.1 Create the integration branch `feat/discover-research-experience` and the four lane branches/worktrees; verify the ownership matrix is respected with `git diff --stat main -- src/shell src/design src/editor src/blog src/wall src/dashboard src/admin` empty for each lane — owner: Agent 1
- [x] 1.2 Split the client script and CSS into readable modules concatenated deterministically into the one inline bundle: Agent 1 core modules (`boot`, `dom`, `criteria`, `history`, `client`, `status`, `overlays`) plus manifests (`guest-script.ts`, `guest-css.ts`, `guest.ts` composition) and placeholder module files for lanes 2/3 (`script/{pickers,filters-ui,sort,results-ui,cards,slideshow,reveal}.ts`, `guest-css-filters.ts`, `guest-css-cards.ts`, `filters.ts`, `results.ts`, `cards.ts`); add `tools/hash-guest-script.mjs` and recompute `GUEST_SCRIPT_HASH`; verify `pnpm test` hash/hygiene tests pass and the route CSP lists the new hash — owner: Agent 1
- [x] 1.3 Add the Discover design adapter (approved neutral tokens/components/icon IDs/breakpoints with fallbacks, no competing token set or icon registry) and refactor Discover CSS/icons to consume only the adapter; verify the design-adapter unit test, the colour-literal scan and `pnpm test` pass — owner: Agent 1
- [x] 1.4 Fix mobile/tablet dropdown clipping: render panels outside any overflow/mask/transform ancestor using native Popover when available with JS-computed fixed positioning clamped to the viewport, and a JS-positioned fixed fallback layer when Popover is unavailable (forced in tests); bottom sheet at ≤760px; trigger `aria-expanded`/`aria-controls`, keyboard, Escape, outside-click and focus return on both paths; verify unit tests for markup/feature-detection plus a local Playwright check at 360/390/820/1440 on both native and forced-fallback paths that each panel is wholly inside the viewport and every option is clickable — owner: Agent 1
- [x] 1.5 Implement the shared criteria codec (server route + client + discovery fetch builders), wire the proxy helper from `src/discovery/proxy.ts` into `src/app.ts`, and handle legacy links: canonical params `q`, `surname`, `parish`, `record_type`, `period`, `theme`, kind-only `kind`, `sort`; GET/HEAD legacy `kind`+`facet` → 301 `Location` preserving q/other criteria/sort/cursor; kind-only stays 200; validation matrix (whitespace q omitted, control/bidi q, q >100, relevance with missing/whitespace q, duplicate q/sort, uppercase/badly-encoded/over-long slug, unknown valid slug); verify unit tests cover every matrix case and the 301 redirect tests assert status, Location and no backend call — owner: Agent 1
- [x] 1.6 Extend `DiscoverView` and the server render composition with normalized criteria, sort, `total`, first-page `facets` (options + counts), active filters, dynamic heading data, canonical links and no-JS controls; compose the lane renderers (`filters.ts`, `results.ts`, `cards.ts`) through frozen interfaces; verify route/render tests assert the server output matches the URL criteria and the no-JS form/link controls work — owner: Agent 1
- [x] 1.7 Implement history state and pagination: draft vs applied criteria (typing `replaceState`, Enter/Search pushes only on changed criteria, facet/sort/clear push), Load more stores cursors in `history.state` with `totalAtLoad` and never writes `cursor` to the address bar, reload/Back/Forward/return-from-article restore the first valid prefix with an explicit notice on expired cursor or changed total (never only the remainder), manual scroll restoration, grid/list preserved; no-JS Load more link, cursor page "Start from the beginning" link, 400 alert page for invalid cursor, and JS cursor-URL upgrade (replaceState + page-1 fetch and prepend); verify script unit tests and local Playwright reload/Back/Forward/expired-cursor/scroll/no-JS-upgrade cases at 1440 and 390 — owner: Agent 1
- [x] 1.8 Document the URL/history-state schema, legacy redirect, no-JS cursor lifecycle and lane doc links in `docs/discover-experience.md`; verify the document matches the implemented state fields and that the documented commands run as written — owner: Agent 1

## 2. D4 — Multi-facet API integration (platform contract and studio coordination)

- [x] 2.1 Finalize the contract document with Studio-R2 (items from 0.1–0.3) and link the companion PR; verify the reviewed document is linked in both PR descriptions and matches `specs/discover-query-contract` — owner: Agent 4
- [x] 2.2 Coordinate the separately owned `editorial-studio` companion PR — do NOT edit studio from this worktree: parser (repeated `facet=KIND:slug`, legacy kind/facet and kind-only, mixing/duplicate scalar → 422), sort tuples with `NULLS LAST`/deterministic title collation/`ts_rank_cd` relevance, per-request `total`, complete visible vocabulary with zero-count/selected disjunctive `facets`, session/visibility-bound cursors (member actor scope, public scope, cross-session 400), no schema/migration, privacy; verify the studio PR is merged/preview-verified, its head SHA recorded in the contract document, and its unit/DB tests pass (AND combinations, malformed/duplicate params, relevance requires q, tie-walking incl. null dates on every sort, cursor isolation member A/B/guest/public, totals/facets, legacy, privacy) — owner: Agent 4
- [ ] 2.3 Studio performance evidence: benchmark multi-facet, each sort, total and disjunctive-facet queries on the recorded development corpus; verify EXPLAIN uses existing indexes, no migration exists, DB/API warm p95 and lab metrics meet the targets in 0.2, cold starts are reported separately, and the evidence file records corpus size and request mix — owner: Agent 4
- [x] 2.4 Platform proxy/client integration: implement the allowlist/validation helper in `src/discovery/proxy.ts` (Agent 1 wires it in `src/app.ts`), allowlist repeated `facet` plus `q`/`sort`/`cursor`/`limit` in `/api/discover` and `/api/public/discover`, relay duplicate-scalar 422 and 400/404/405/503 as today, keep cookie forwarding only on the member `/api/discover` path; update both SSR fetch functions (`fetchDiscover`, `fetchMemberDiscover`) and the browser client to send full facets/sort (no hard-coded `newest`), map `total`/`facets`/`featured` (missing → false), and keep the member stale-session fallback; verify route/discovery tests cover forwarding, cookie stripping, unknown-param drop, error mapping and legacy params — owner: Agent 4
- [x] 2.5 Contract compatibility and mock parity: update the mock studio fixture to the agreed contract and add platform tests pinning legacy kind+facet and kind-only equivalence, mixed-form 422, duplicate q/sort 422, repeated facet forwarding, member/public cursor isolation, missing `featured` → false, and no schema/migration; verify `pnpm typecheck && pnpm test` pass and the mock responses match the studio contract fixtures — owner: Agent 4
- [x] 2.6 Add `tools/e2e-discover.mjs --mode=mock` scaffolding: platform Worker + in-memory mock studio service binding implementing the agreed contract, deterministic fixture corpus (incl. null-date and missing-featured variants), local `/media/**` fixture, JSON report + screenshots; verify the contract/mock smoke cases pass on Chromium and the report lists pass/fail counts — owner: Agent 4

## 3. D2 — Search, filters, facets and sorting

- [x] 3.1 Implement the five facet pickers (Surname, Parish, Record Type, Period, Theme) in `filters.ts`/`script/pickers.ts` driven by first-page `facets` (complete vocabulary incl. zero counts), one selection per kind with AND, canonical URL updates and no-JS links; when `facets` is absent fetch options from `/api/public/facets?kind=` and show no filtered counts; unknown selected slugs stay removable in active filters; reuse Agent 1's overlay module; verify unit render tests and mock E2E cases (select two facets, zero-count options listed, selected value present, empty result still lists options, fallback options without counts, missing counts never fabricated) — owner: Agent 2
- [x] 3.2 Implement the active-filter region in `filters.ts`/`script/filters-ui.ts`: query pill, per-facet pills, kind-only "any" pills and unknown-slug pills with accessible remove controls, Clear search, Clear all (resets q, facets and sort to Newest), no-JS links and focus/announcement behaviour; verify unit tests for URL builders plus mock E2E remove/clear/kind-only/unknown-slug/focus cases — owner: Agent 2
- [x] 3.3 Implement dynamic heading and result count in `results.ts` from the latest API `total` (no number when absent; a changed total replaces the old and is never mixed with stale counts), visible loading feedback after the delay with `aria-busy`, keep previous results until the new response; request abort stays in Agent 1's client module (coordinate via frozen interface); verify unit/script tests and mock E2E heading/count/changed-total/loading/abort cases — owner: Agent 2
- [x] 3.4 Implement empty/error/retry states in `results.ts`/`script/results-ui.ts`: filtered empty guidance with remove/clear actions, unfiltered honest empty, `role="alert"` errors, Retry re-requesting the same q/facets/sort, Show Latest reset; verify route tests (422/400/503 server states) and mock E2E retry-preserves-criteria and empty-state cases — owner: Agent 2
- [x] 3.5 Implement the server-side sort control in `filters.ts`/`script/sort.ts` (Newest, Oldest, A–Z, Relevance only with non-empty trimmed `q` and only when listed in the shared `SUPPORTED_SORTS` contract constant), resetting loaded pages and pushing history through Agent 1's history module, with a working no-JS sort form and label reflecting the active sort; verify unit tests for the exposed options and mock E2E sort-across-pages, relevance-only-with-query, unsupported-sort-hidden and sort-change-resets-pagination cases — owner: Agent 2
- [x] 3.6 Make search submission/typing history rules explicit in the client UI (draft vs applied: Enter/Search pushes only on changed criteria, typing replaces, facet/sort/clear push once), wire Clear search, and verify criteria survive chip/picker/sort interactions and legacy URLs canonicalise via 301 then address bar; verify script tests plus mock E2E shared-URL, no-duplicate-history and history cases — owner: Agent 2
- [x] 3.7 Document filters, pickers, counts, states and sorting in `docs/discover-search-filters.md` (linked from `docs/discover-experience.md`); verify the document matches the rendered controls and test names — owner: Agent 2

## 4. D3 — Article cards, grid/list and accessibility

- [x] 4.1 Implement the stretched-link card in `cards.ts`/`script/cards.ts`/`guest-css-cards.ts`: one primary title link covering the whole card, no nested interactive elements, accessible name, middle-click/new-tab, identical in grid and list; verify markup/a11y tests and mock E2E tap on cover/excerpt/metadata at 390px navigates to the article — owner: Agent 3
- [x] 4.2 Use the API `featured` flag only for the Featured badge and featured grid layout (missing field → false; never index 0); verify tests with featured true/false, a search result whose first item is unfeatured, a response without `featured`, and a layout check when no item is featured — owner: Agent 3
- [x] 4.3 Render real card metadata only in `cards.ts` (title, cover/slideshow, excerpt, author plain text + initials, surname, parish, record type, period, theme, en-GB `<time datetime>` published date, reading time, Shared-with-you label) and omit absent fields; verify unit tests for full/partial/missing metadata, date formatting and shared label, plus mock E2E metadata assertions — owner: Agent 3
- [x] 4.4 Implement the metadata-dense list view and image-led grid view in `guest-css-cards.ts`/`script/cards.ts` with preserved toggle state (`essexfr.discover.view`), no refetch on toggle and runtime-rendered cards following the mode; verify script/CSS tests and mock E2E toggle + Load more + reload cases — owner: Agent 3
- [x] 4.5 Add the slideshow pause/play control in `cards.ts`/`script/slideshow.ts` with accessible name, pause on hover/focus-within/hidden tab, no autoplay under reduced motion, and accessible slide indicators; verify script tests and mock E2E pause/resume/reduced-motion cases — owner: Agent 3
- [x] 4.6 Accessibility and motion polish in `cards.ts`/`script/reveal.ts`/`guest-css-cards.ts`: 44px primary mobile targets for card controls, consistent focus-visible rings (including on image cards), accessible names for icon-only controls, Load-more focus handling hooks, transform-only text reveal keeping text opacity 1; verify contrast assertions at fixed timestamps 0/100/300/600 ms and settled meet WCAG 2.2 AA, axe passes after settle, keyboard/focus/tap-target tests pass and overflow is zero at 1440/820/390/360 — owner: Agent 3
- [ ] 4.7 Update visual-regression baselines and evidence screenshots for grid/list/cards states on all three engines (via Agent 4's rig); verify baseline comparison runs clean on a repeat run — owner: Agent 3
- [x] 4.8 Document cards, grid/list, slideshow controls and accessibility/contrast rules in `docs/discover-cards-accessibility.md` (linked from `docs/discover-experience.md`); verify the document matches the rendered cards and test names — owner: Agent 3

## 5. D5 — Full E2E and Independent QA

- [ ] 5.1 Complete `tools/e2e-discover.mjs --mode=mock` at 1440×900, 820×1180, 390×844 and 360×800 on recorded Chromium, Firefox and WebKit versions covering search, legacy 301 and validation matrix, multi-facet filtering, sorting, pagination, Load more, Back/Forward, Reload, expired-cursor prefix restore, shared URLs, scroll restoration, card navigation, keyboard navigation, mobile dropdowns (native and forced-fallback paths), loading/error/retry, accessibility (settled and fixed animation timestamps), reduced motion, no-JS (including cursor upgrade) and visual regression; verify every case passes on all engines/viewports with no skipped or loosened assertions — owner: Agent 4
- [ ] 5.2 Add and run `tools/e2e-discover.mjs --mode=integration` against the Platform Worker, Studio Worker and an allowed Neon development branch (never production) under explicit guardrails: env-only configuration, refuse production hosts/branches or ambiguous targets, read-only preflight, synthetic namespace `synthetic-discover-<run-id>`, seed guest/member/recipient/outsider corpus with public, shared, private and revoked articles, exercise guest and signed-in journeys including shared-with-me visibility, cursor isolation across sessions, totals/facets and article access, cleanup in `finally` with retry, non-zero exit and report if cleanup fails, and no connection string/secret/cookie in logs; verify all integration cases pass and the cleanup restores the dev branch state — owner: Agent 4
- [ ] 5.3 Run all repository gates for the final heads: `pnpm typecheck`, `pnpm test`, `pnpm build`, mock E2E, integration E2E (platform) and the studio companion gates; verify logs are green with zero skipped/weakened tests and record them in the evidence packet — owner: Agent 4 (lanes fix failures in their own files)
- [ ] 5.4 Independent QA review on the exact final PR head SHA(s) of every involved repository; verify findings are fixed or explicitly resolved and the QA sign-off names the reviewed SHA(s) — owner: Agent 4 (owning lane fixes findings)
- [ ] 5.5 Write the evidence packet (survey fixes, test counts per engine/viewport with exact browser versions, axe/contrast results, performance evidence, integration run + cleanup, rollback note, unverified items such as real-device Safari if applicable) and open small PRs with CI green; verify each PR links its SHA, CI run and QA sign-off — do not merge or deploy without owner approval — owner: Agent 4

## Wave 2 status (2026-12-31, integration branch)

- **Completed and verified:** D1 (1.1–1.8), D2 (3.1–3.7), D3 (4.1–4.6, 4.8),
  platform D4 (2.4–2.6), and the discoverable mock E2E infrastructure
  (0.2, 0.4). `pnpm typecheck`, `pnpm test` (64 files / 1366 tests) and
  `pnpm build` pass.
- **Mock E2E:** 37 scenarios, 72 case/viewport runs per engine → **144
  passed, 0 failed, 0 expected-fail, 0 skipped** on Chromium 161.0.8219.4 +
  WebKit 27.2, including visual baselines in
  `docs/evidence/discover-v2/baselines/`. Coverage is NOT "37 × 4 viewports":
  only four scenarios run at all four viewports; the report exposes
  `coverage.runsByEngineViewport` and `summary.omittedViewportRuns` (76 per
  engine). Full four-viewport coverage remains a follow-up; mock signed-in
  SSR and private/revoked checks remain for the integration run.
- **Blockers (not silently skipped):**
  - Studio companion **done**: Studio-R2 contract answers confirmed,
    independent QA PASS on PR #24 head `889d8e758b5ee291c25b2120be09c088d5a3e61d`,
    PR #24 merged on studio main as `fc4e5619e76581d2639430af60330d541bae5cad`,
    preview deploy run 53082427894 success (Worker version
    `08d7ccd0-932e-4ef2-b76c-4613ff7b7229`), recorded in
    `docs/discover-query-contract.md` §13. Benchmarks/caveats remain as
    disclosed (multi-facet p95 50.5–51.9 ms marginally over 50; member endpoint
    p95 331–394 ms over 300 due to auth resolution; lab LCP/INP/CLS not
    measured) — task 2.3 stays open for owner acceptance/lab measurement.
  - Platform integration E2E is implemented but **not run**: allowed Neon dev
    config/credentials are not available in this environment (`--mode=integration`
    refuses exit 2; refusal covered by `src/discovery/integration-refusal.test.ts`).
    Tasks 5.2–5.4 stay open; platform mock E2E is not an integration result.
  - Merge conflict with platform main (`96364f4`, Menubar v11 + DS pin #38 +
    Phase 3 editor) was resolved by merging main into the branch: Discover
    guest document now uses shared `renderMenubar`/`MENUBAR_CSS`/
    `MENUBAR_SCRIPT` (CSP includes `MENUBAR_SCRIPT_HASH`); old Discover-local
    menubar CSS/markup removed. QA must re-run on the new merge head.
  - Firefox 162.0.1 is installed but cannot launch in this environment
    (`Could not find profile folder`, reproduced with an explicit profile);
    `--engines=firefox` reports unavailable and exits 2. Task 4.7/5.1 Firefox
    and all-engine acceptance remain open.
  - Shared Design System pin #38 is not yet adopted (adapter fallback only);
    no competing token/icon registry was added.
  - Independent QA: PASS WITH FINDINGS on `29cc36d`, `bfba328`, `9d62828`
    and final merged head (see latest QA record); all MEDIUM/LOW findings
    fixed or documented as non-blocking follow-ups. Main advanced with
    Menubar v11 + Phase 3/4; the branch merged `origin/main` (`96364f4`,
    `8946d19`), resolved conflicts to shared Menubar v11, and aligned the
    stale `hideBrandLogo` dashboard tests introduced by main PR #27
    (test-only main regression fix). No merge to `main` and no production
    deploy occurred.

## Workflow follow-up

- Archive this OpenSpec change after the implementation PRs are approved and merged.
- Open separate, prioritized OpenSpec changes for the backlog (search autocomplete, recent searches, saved searches, bookmarks, follow surname/parish, research notifications, more by this author, related research recommendations) only when their contracts/approvals exist; no auth or notification infrastructure is added by Discover.
- If any new dependency is introduced, add its reason and licence entry to `THIRD_PARTY_NOTICES.md` before merge (none expected: Playwright/Firefox binaries use the existing Playwright dependency).

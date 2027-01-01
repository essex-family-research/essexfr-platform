# Discover testing architecture

Covers the platform-side test layers for Discover v2: unit tests, the mock
studio end-to-end rig (`tools/e2e-discover.mjs --mode=mock`, tasks 2.6 /
5.1), and the integration E2E harness/guardrails (`--mode=integration`, task
5.2). Contract rules live in `docs/discover-query-contract.md`; spec
requirements are `openspec/changes/discover-research-experience/specs/`
(DX-1…DX-18, DQC-1…DQC-8).

## 1. Layers

| Layer | What it proves | Command | Where |
|---|---|---|---|
| Unit (Vitest) | Contract constants/helpers, proxy allowlist + validation, API client param building + headers/errors, integration-E2E guardrails + CLI refusal, route/codec/rendering/script/CSS lane tests | `pnpm typecheck && pnpm test && pnpm build` | `src/discovery/*.test.ts`, `src/community/*.test.ts`, lane tests |
| Mock E2E (Playwright + real platform Worker + mock studio Worker) | Full SSR/proxy/CSP/client behaviour against a deterministic contract-faithful studio: smoke cases + full task 5.1 matrix + visual regression | `node tools/e2e-discover.mjs --mode=mock` | `tools/e2e-discover.mjs`, `tools/discover-e2e/{scenarios,mock-studio}/`, `tools/discover-e2e/png-compare.mjs`, evidence in `docs/evidence/discover-v2/` |
| Integration E2E (task 5.2 — harness implemented, blocked on external services) | Real platform Worker + real studio Worker + allowed Neon **development** branch with a seeded synthetic corpus; refuses before any write without safe env config | `node tools/e2e-discover.mjs --mode=integration` (refuses with exit 2 here — see §7) | `tools/e2e-discover.mjs`, `tools/discover-e2e/integration.mjs`, `src/discovery/e2e-guardrails.ts` |
| Gates (task 5.3–5.5) | `pnpm typecheck`, `pnpm test`, `pnpm build`, mock E2E, integration E2E, studio companion gates, Independent QA, evidence packet | recorded in the evidence packet | Agent 4 (Wave 2) |

No test may be skipped or loosened to hide a failure. A dependency that has
not merged yet is recorded as `expected-fail` (never `skipped`) and turns into
a real failure as soon as the missing capability is observably present (see
§4).

### Unit test coverage

Wave 0 (task 0.4 / 2.6):

- `src/discovery/api.test.ts` — contract constants (`FACET_KINDS`,
  `FACET_PARAM`, `FACET_KIND_BY_PARAM`, `SUPPORTED_SORTS`), helpers
  (`canonicalFacetList`, `firstKindOnly`, `criteriaEqual`,
  `buildCriteriaParams`, `isFeaturedItem`), `buildDiscoverParams` for legacy
  `kind`+`facet`, kind-only, new multi-facet canonical order, sort, cursor/
  limit, legacy/new mixing; `fetchDiscover` and `fetchMemberDiscover` request
  URLs, internal secret, no-cookie on public / cookie forwarding on member,
  400/422/503 mapping, `featured`/`total`/`facets` optionality; unchanged
  `fetchPublicFacets`. Uses a fake `Env` + `EDITORIAL_STUDIO` Fetcher
  capturing `Request`s — no network, no real secrets.
- `src/discovery/proxy.test.ts` — allowlist per path, unknown-param drop,
  repeated `facet` order preserved, duplicate scalars preserved for the
  backend's 422, empty scalar drop / empty facet forward, 1024-char boundary,
  over-long cursor → `400 invalid_cursor`, other over-long → `422
  invalid_input`, other paths → empty params.

Wave 1 (task 5.2):

- `src/discovery/e2e-guardrails.test.ts` — pure guardrail functions:
  required env names only, `DISCOVER_E2E_ALLOW_DEV=1` opt-in, production/
  ambiguous host refusal, same-origin refusal, credential URLs rejected,
  non-postgres / non-Neon / production DB URL refusal, forbidden branches
  (`main`/`master`/`production`/`prod`/`primary`/`default` and tokens), branch
  allowlist mismatch, run-id validation, synthetic namespace/slug,
  redaction (`redactUrl`, `redactSecretsInText`, `sanitizeReportValue`,
  `containsSecretLeak`), `withRetry`, `runCleanup` (retry, verify-absent,
  residual ids), `integrationExitCode` (0/1/2/4), `evaluatePreflight`.
- `src/discovery/integration-refusal.test.ts` — spawns
  `node tools/e2e-discover.mjs --mode=integration` with a clean
  `DISCOVER_E2E_*` environment and asserts exit code 2, the refusal message
  (env names + `before any write`), report `status: "refused"`, and that
  production targets/branches refuse before any network request with no DB
  password or token in stderr/report.

## 2. Stable E2E hook contract (selectors)

Scenarios depend only on these hooks (plus documented card classes); no
styling-only class is used as a test anchor.

| Area | Hooks |
|---|---|
| Results | `[data-discover-results]`, grid `[data-discover-items]`, status `[data-discover-status]`, load more `[data-discover-more]`, start-over on a cursor page `[data-discover-start-over]` |
| Heading/count | `[data-discover-heading]`, `[data-discover-count]` |
| Sort | `select[data-discover-sort]` options `newest`/`oldest`/`title`/`relevance`; `[data-discover-sort-label]` |
| Active filters | `[data-discover-active-filters]`, pills `[data-discover-active-filter]` with `data-filter-key`, remove link `[data-discover-remove-filter]`, `[data-discover-clear-search]`, `[data-discover-clear-all]` |
| Pickers | triggers `[data-discover-picker="surname\|parish\|record_type\|period\|theme"]`, panels `[data-discover-panel="<same>"]` (native Popover `popover="auto"` with JS fallback), options `a[data-discover-option][data-facet-kind="KIND"][data-facet-slug="slug"]`, count `[data-facet-count]` |
| States | `[data-discover-loading]`, `[data-discover-empty]`, `[data-discover-error]` with `role="alert"` + `[data-discover-retry]`, `[data-discover-restore-notice]` |
| Cards | `.card[data-article-slug][data-featured]`, title link `a[data-discover-card-link]` (or `.card h3 a`), `.tag`, `.meta time`, `.card-facets [data-facet-kind]`, `[data-discover-slideshow-toggle]`, view toggle `[data-discover-view="grid\|list"]` |
| Search | `[data-discover-form]`, `#discover-search` (or `input[data-discover-search]` / `input[name="q"]`) |
| History state | `history.state.discover === 1`, `criteria`, `pages`, `totalAtLoad`, `scrollY` |
| Overlay fallback | `window.__discoverForceOverlayFallback = true` (plus `showPopover`/`popover` removed) forces the JS fallback path |
| Legacy redirect | `GET`/`HEAD /community?kind=THEME&facet=probate&q=woods&sort=oldest` → `301 Location: /community?q=woods&theme=probate&sort=oldest`; validation matrix per spec DX-2; invalid cursor `400`; no-JS cursor URLs |
| Error injection | Playwright `page.route` on `/api/discover` (503 once then continue / delayed / mutated total) |

## 3. Mock E2E architecture

```
tools/e2e-discover.mjs (Node ESM orchestrator)
├─ spawns wrangler dev --config tools/discover-e2e/mock-studio/wrangler.toml
│    name = editorial-studio-preview, in-memory Worker, 127.0.0.1:8787
├─ spawns wrangler dev --config wrangler.preview.jsonc
│    services.EDITORIAL_STUDIO -> editorial-studio-preview (local dev registry)
│    --var INTERNAL_BINDING_SECRET:local-discover-e2e-secret-0123456789abcdef
│    127.0.0.1:8791 (real SSR, real /api/* proxies, real CSP)
├─ detects Wave 1 capabilities against the running platform (expected-fail registry)
└─ Playwright (chromium/firefox/webkit)
     context.route("**/media/**") -> public/hero-thorndon.webp
     scenario modules: tools/discover-e2e/scenarios/{smoke,full,visual}.mjs
     -> JSON report + screenshots + visual captures in docs/evidence/discover-v2/
```

- **Mock studio** (`tools/discover-e2e/mock-studio/src/index.mjs`):
  deterministic, in-memory, implements the agreed contract
  (`docs/discover-query-contract.md`): repeated `facet=KIND:slug` AND, legacy
  `kind`+`facet`, kind-only, duplicate scalar 422, malformed facet 422,
  `sort` newest/oldest/title/relevance (relevance needs q; featured promoted
  only in newest), opaque cursor `v1.<offset>.<hash8>` bound to scope +
  filter hash (400 `invalid_cursor` on changed criteria / cross-session /
  cross-endpoint), `limit` default 12 max 24, first-page complete vocabulary
  facets with disjunctive counts (zero counts, own kind excluded; omitted on
  cursor pages), `/api/public/facets?kind=` vocabulary-wide public counts,
  plus `/api/public/articles`, `/api/public/articles/:slug`,
  `/api/public/categories`, `/api/public/tags`, `/api/discover/articles/:slug`
  and media stubs for article/related pages.
- **Corpus**: 18 deterministic public items + 1 member-only shared item.
  Covers: 1 featured item, non-featured items, multi-image slideshow (3
  images), missing-metadata item (no PERIOD/THEME facet, no excerpt, no
  cover/images, no `readingMinutes`), all five facet kinds (6+6+6+4+6
  vocabulary entries), date ties, pagination (limit 12 → 12 + 6), `q=wood`
  → 5 public / 6 member (shared item has `publishedAt: null`,
  `sharedBy`, `featured: false`).
- **Process hygiene**: both `wrangler dev` processes are spawned detached
  (own process group), logs go to temp files (never contain secrets — the
  local binding secret is a fixed local-only test value), readiness is
  polled (`/health` on both + platform→mock service binding smoke), and
  both are stopped tree-safe (`SIGTERM` group → `SIGKILL` timeout) in
  `finally` and on `SIGINT`/`SIGTERM`.
- **Media**: every `**/media/**` request (both `/media/<uuid>` and
  `/media/community/<file>`) is fulfilled by Playwright from
  `public/hero-thorndon.webp` — no external network.
- **Evidence**: `docs/evidence/discover-v2/mock-e2e-report.json` (engines +
  exact versions, viewports, capabilities, expected-fail registry, per-case
  status/duration/error/dependency/screenshots, summary counts, visual
  baseline settings) and screenshots (`smoke-*.png`, `themes-overlay-*.png`,
  `expected-fail/<engine>/*.png`, `visual/<engine>/*.png`, `visual-diff/…`).
  The directory is tracked (`README.md`).

### Scenario matrix (task 5.1 — 37 scenarios, incl. the QA regression scenario `qa-error-boot-and-picker-focus`)

`SCENARIOS` is assembled from `registerSmokeScenarios`,
`registerFullScenarios` and `registerVisualScenarios`; each entry is
`{ id, group, description, viewports, requires?, dependency?, run(ctx) }`.
`requires` lists the Wave 1 capabilities the case depends on (`core`,
`proxyExtended`, `filters`, `cards`).

| Scenario id | Group | Viewports | Requires | Proves |
|---|---|---|---|---|
| `smoke-community-200` | search-and-validation | 1440 | — | GET /community 200, h1 Discover, 12 cards, no console/page errors |
| `smoke-api-proxy-contract` | search-and-validation | 1440 | — | `/api/discover?q=wood` contract JSON through proxy, facets endpoint shape, unknown params dropped, 400/422 over-long |
| `smoke-mock-contract` | search-and-validation | 1440 | — | Mock parity: multi-facet AND, disjunctive/zero-count facets, 13 invalid 422s, sorts, pagination, tie walks, cursor binding, member shared item |
| `smoke-proxy-extended-forwarding` | multi-facet-filtering | 1440 | proxyExtended | Proxy forwards repeated `facet` AND + duplicate scalars → 422 |
| `smoke-member-cursor-isolation` | pagination-load-more | 1440 | — | Member cookie forwarding, shared item + total 6, cross-session/endpoint cursors → 400 |
| `smoke-no-overflow` | a11y-axe-and-contrast-timestamps | all 4 | — | No horizontal overflow on `/community` at 1440/820/390/360 |
| `smoke-mobile-themes-overlay` | mobile-dropdown-native-and-fallback | 390 | filters | Themes picker panel inside viewport, option hit-test + click |
| `smoke-reduced-motion-quiet` | reduced-motion | 1440 | filters | Reduced-motion page contrast + axe (CSP-bypassing context for axe injection) |
| `search-and-validation-matrix` | search-and-validation | 1440 | core | DX-2 matrix: whitespace q omitted, control/bidi/>100 q, duplicate q/sort, relevance w/o q, uppercase/bad-encoded/overlong slug → 422 role=alert no cards; unknown slug 200 empty; kind-only 200; valid slug passes |
| `legacy-301-redirect` | legacy-301 | 1440, 390 | core | GET/HEAD legacy kind+facet → 301 canonical Location preserving q/other criteria/sort/cursor; kind-only 200; POST 405; follow → 200 canonical |
| `url-canonicalization-shared` | search-and-validation | 1440, 390 | core, filters, cards | Shared URL reproduces active filters/sort/heading/count/AND results; canonical param order, no cursor, default sort omitted |
| `history-push-replace-dedupe` | history-back-forward-reload | 1440 | core, filters | Typing replaces; Enter unchanged no push; changed Enter/facet/sort/remove/clear push once; `history.state` shape (`discover`, `criteria`, `pages`, `totalAtLoad`, `scrollY`) |
| `history-back-forward-criteria` | history-back-forward-reload | 1440, 390 | core, filters | Back/Forward restore criteria, state and results across criteria sets |
| `pagination-load-more` | pagination-load-more | 1440, 390 | core, filters | 12→18 server order, cursor never in URL, pages=2, live status, control removed at end |
| `reload-after-load-more` | history-back-forward-reload | 1440, 390 | core | Reload after Load more keeps all 18 cards (not 6), cursor-free URL, pages restored |
| `expired-cursor-prefix-restore` | expired-cursor-prefix-restore | 1440, 390 | core | Invalid stored cursor (400) and changed total (17≠18) restore the 12-card prefix with `[data-discover-restore-notice]`, state clamped |
| `scroll-restore-return-from-article` | history-back-forward-reload | 1440, 390 | core, filters, cards | Card → article → Back restores 18 cards, state and scroll (Δ ≤ 220px) without duplicates |
| `multi-facet-filtering` | multi-facet-filtering | 1440, 390 | core, filters | Five pickers; pick surname=wood + parish=thorndon → AND URL/results; disjunctive counts (1/2/1; 1/2/0); request repeats `facet` in canonical order; empty result keeps vocabulary |
| `active-filters-remove-clear` | multi-facet-filtering | 1440, 390 | core, filters | Remove one keeps others; Clear search removes only q; Clear all → `/community` Newest; kind-only and unknown-slug pills removable |
| `dynamic-heading-count` | search-and-validation | 1440, 390 | core, filters | Heading replaces "Latest public research" naming criteria; exact count; cursor total 17 replaces stale 18 |
| `loading-feedback` | search-and-validation | 1440, 390 | core, filters | 900ms delayed request shows `[data-discover-loading]` + `aria-busy`, keeps 12 previous cards, then replaces with 5 |
| `error-503-retry-preserves-criteria` | search-and-validation | 1440, 390 | core, filters | 503 → role=alert + Retry; Retry sends identical q/sort and renders title-ordered 5 cards |
| `empty-states` | search-and-validation | 1440, 390 | core, filters | Filtered empty keeps criteria + working clear; injected unfiltered empty uses honest copy |
| `sorting-across-pages` | sorting-across-pages | 1440, 390 | core, filters | Oldest/Top A–Z/Relevance only with q; server order across pages; all paged requests carry sort; sort change resets pages to 1; label reflects sort |
| `no-js-including-cursor-upgrade` | no-js-including-cursor-upgrade | 1440, 390 | core, filters | No-JS Load more 12→6 + Start over; invalid cursor 400 alert + reset link; legacy redirect; filter remove/Clear all links; JS cursor-URL upgrade replaceState + 18 cards + reload keeps 18 |
| `qa-error-boot-and-picker-focus` | no-js-including-cursor-upgrade | 1440, 390 | core, filters, cards | QA regressions: 400/422 error pages intact under JS (URL, no cards, single Start-over); valid cursor upgrade 18 cards/count/no Start-over; picker keyboard select returns focus to trigger; Enter opens with focus inside |
| `mobile-dropdown-native-and-fallback` | mobile-dropdown-native-and-fallback | all 4 | filters | Each of five pickers: panel inside viewport, outside `.chips`, ≥ vocabulary options, option hit-test, `aria-expanded`, Escape close; native Popover path and forced fallback (`__discoverForceOverlayFallback` + no `showPopover`); theme=probate → 4 cards |
| `keyboard-navigation` | keyboard-navigation | 1440, 390 | filters, cards | Picker Enter/Arrow/Escape focus-return + outside click; cards exactly one link, accessible name, no nested interactive; Tab focus-visible rings; icon controls named; Load more focus stays + announcement |
| `tap-targets-mobile` | keyboard-navigation | 390, 360 | filters, cards | Primary controls (pickers, sort, view toggle, search input/submit, Load more, slideshow toggle, active filter controls) ≥ 44px |
| `a11y-contrast-timeline-and-axe` | a11y-axe-and-contrast-timestamps | 1440, 390 | filters, cards | Text opacity 1 + WCAG 2.2 AA contrast at 0/100/300/600ms + settled; axe 0 violations settled grid, list, picker open (CSP-bypassing context) |
| `reduced-motion` | reduced-motion | 1440, 390 | cards | No text opacity/transform animation at t0; slideshow does not autoplay over 4.3s |
| `slideshow-pause-play` | reduced-motion | 1440, 390 | cards | Multi-image card toggle offers Pause/Play names; paused slide holds 4.3s; Play resumes and advances |
| `cards-whole-card-featured` | card-navigation | 390, 1440 | cards | Tap/tap cover, excerpt, meta → `/community/<slug>`; 1 link/card; featured only from API flag; search first item not auto-featured; missing `featured` → none featured |
| `cards-metadata-grid-list` | card-navigation | 1440, 390 | cards | en-GB `<time datetime>` ("20 Dec 2026"), author plain text + initials, read time, 5 facet kinds in list, missing metadata omitted; list toggle persists via `essexfr.discover.view` across Load more/reload without refetch; 18 cards kept on toggle |
| `member-shared-card-label` | card-navigation | 1440 | core, cards | Guest q=notebook → 0 cards; member (cookie) → shared card with "Shared with you" label, null date tolerated |
| `overflow-all-states` | a11y-axe-and-contrast-timestamps | all 4 | core, filters, cards | No overflow/off-viewport elements in default, filtered, empty, list, each picker open and error states |
| `visual-regression` | visual-regression | all 4 | core, filters, cards | 7 baselines (grid, list, picker-open, active-filters, search-results, article, error) compared per engine with 0.2% tolerance |

Notes:
- `SUPPORTED_SORTS` currently exposes all four sorts (`newest`, `oldest`,
  `title`, `relevance`); the sort scenario asserts relevance is hidden when
  q is empty, present with q, and that the three base sorts are offered. If
  the studio companion ships a subset, update `SUPPORTED_SORTS` and the
  expected option list in `sorting-across-pages` in the same PR.
- `a11y-contrast-timeline-and-axe` and `smoke-reduced-motion-quiet` inject
  `node_modules/axe-core/axe.min.js` in a Playwright context with
  `bypassCSP: true` because the page CSP is hash-pinned to the guest script
  only (unchanged by design); the page itself is never modified.
- Contrast audit measures every visible text element inside the results
  region for both effective text opacity (must be 1) and WCAG AA ratio
  (4.5:1 normal, 3:1 large), compositing `background-color` layers up to an
  opaque ancestor. CSS gradient scrims are approximated by the opaque card
  background beneath them; only text over a `url()` background image is
  skipped (none in the corpus card layout).

## 4. Expected-fail registry and capability detection

Wave 1 lanes (Agents 1–3) are implemented in parallel branches. The rig
detects each capability against the running platform after workers start and
records the result in `report.capabilities`:

| Capability | Detection | Pending dependency |
|---|---|---|
| `core` | `GET /community?kind=THEME&facet=probate` answers `301` | Agent 1 tasks 1.5–1.7 (canonical codec, legacy 301, history/restore/no-JS) |
| `proxyExtended` | `GET /api/public/discover?facet=PARISH:hutton&facet=THEME:household` answers 200 with `total === 1` | Agent 1 task 1.5 proxy wiring (Agent 4 helper) |
| `filters` | SSR `/community` HTML contains `data-discover-heading`, `data-discover-sort`, `data-discover-active-filters`, `data-discover-picker="surname"` | Agent 2 tasks 3.1–3.6 + Agent 1 overlay panels |
| `cards` | SSR `/community` HTML contains `data-article-slug`, `data-discover-card-link`, `data-discover-view` | Agent 3 tasks 4.1–4.6 |

A scenario failure is recorded as `expected-fail` **only when** one of its
`requires` capabilities is false; the case entry carries `missingCapabilities`
and the human `dependency` note, and a screenshot is saved under
`docs/evidence/discover-v2/expected-fail/<engine>/`. As soon as a capability
probe turns true, the same scenario failing is a normal `fail` (so Wave 2
cannot mask regressions). `--strict` makes any remaining `expected-fail` exit
`1`. `smoke-mobile-themes-overlay` currently passes via the no-JS `<details>`
fallback even before Wave 1; once `filters` is present it must keep passing on
the real top-layer picker markup or fail normally.

## 5. Browsers and viewports

- Playwright dependency: `playwright@1.66.1` (already in `package.json`; no new
  dependency). Browsers are the Playwright-managed binaries; exact versions
  are recorded in every report (`engines[].version`) and in the evidence
  packet.
- Browsers required by task 5.1: **Chromium, Firefox, WebKit**.
- Versions observed locally on 2026-12-31 (macOS arm64, Darwin 27.3.0, Node
  v22.24.0):
  - Chromium `161.0.8219.4` — launches and runs the full mock suite.
  - WebKit `27.2` — available.
  - Firefox `162.0.1` — the binary IS installed in the Playwright cache
    (`~/Library/Caches/ms-playwright/firefox-1589/firefox/Nightly.app`), but
    launching it in this Agent 4 environment fails immediately with
    `Could not find profile folder.` even with an explicit existing profile
    directory (direct binary invocation reproduces it; Chromium/WebKit are
    unaffected). The rig therefore reports Firefox as unavailable and exits
    `2` when `--engines=firefox` is requested — never silently skipped. This
    is an environment defect to resolve before the Wave 2 all-engine run
    (reinstall cache `pnpm exec playwright install firefox` or run on a host
    where Firefox launches); the Firefox cases remain required and must pass.
- Engine selection: `--engines=chromium` (default), `--engines=chromium,webkit`,
  `--engines=chromium,firefox,webkit` (task 5.1 full matrix).
- Viewports: 1440×900 (desktop), 820×1180 (tablet), 390×844 (mobile),
  360×800 (small mobile).

## 6. How to run

From the platform repo root (`pnpm install --frozen-lockfile` once):

```bash
# Unit + types + build (required before every push)
pnpm typecheck && pnpm test && pnpm build

# Mock E2E (defaults: --mode=mock --suite=full --engines=chromium), ports 8787/8791
node tools/e2e-discover.mjs --mode=mock

# Smoke only / all three engines / strict expected-fail handling
node tools/e2e-discover.mjs --mode=mock --suite=smoke
node tools/e2e-discover.mjs --mode=mock --suite=full --engines=chromium,firefox,webkit
node tools/e2e-discover.mjs --mode=mock --strict

# Visual regression: regenerate baselines after Wave 1 merge, then repeat clean
node tools/e2e-discover.mjs --mode=mock --suite=full --engines=chromium,firefox,webkit --update-baselines
node tools/e2e-discover.mjs --mode=mock --suite=full --engines=chromium,firefox,webkit
# (faster iteration: add --scenario=visual-regression to run only that scenario)

# Custom ports (must be free) / leave workers running for debugging
DISCOVER_E2E_MOCK_PORT=8887 DISCOVER_E2E_PORT=8891 node tools/e2e-discover.mjs --mode=mock
node tools/e2e-discover.mjs --mode=mock --keep-open

# Integration mode (needs real preview targets + Neon dev branch; see §7)
node tools/e2e-discover.mjs --mode=integration
```

- Defaults: `--mode=mock`, `--engines=chromium`, `--suite=full`. Ports: mock
  studio `DISCOVER_E2E_MOCK_PORT` (8787), platform `DISCOVER_E2E_PORT`
  (8791); wrangler inspector ports are `port + 10000`.
- Platform is started with `wrangler dev --config wrangler.preview.jsonc
  --port <p> --ip 127.0.0.1 --local --var
  INTERNAL_BINDING_SECRET:<fixed local test value>` — preview config only, no
  production route/domain, no real secrets.
- Exit codes: `0` all non-expected cases pass; `1` unexpected failure; `2`
  setup failure (port in use, worker failed to start, requested engine
  unavailable, unknown mode/suite) or integration refusal/preflight failure;
  `4` integration cleanup failure. With `--strict`, `expected-fail` cases
  also exit `1`.
- `--update-baselines` writes baselines under
  `docs/evidence/discover-v2/baselines/<engine>/` and updates
  `baselines/manifest.json`; it never turns a missing baseline into a pass
  during a normal run.

### Visual regression

- Baselines: `docs/evidence/discover-v2/baselines/<engine>/<viewport>-<state>.png`
  (`grid`, `list`, `picker-open`, `active-filters`, `search-results`,
  `article`, `error`) + `baselines/manifest.json` (per-engine browser
  version, state list, tolerance).
- Compare: `tools/discover-e2e/png-compare.mjs` (dependency-free PNG
  decode/diff; no new package). Tolerance: `maxDiffPixelRatio: 0.002` (0.2%
  of pixels), per-channel delta `> 0.1 × 255`. Failures write a diff image to
  `docs/evidence/discover-v2/visual-diff/<engine>/`.
- Determinism: fixed corpus, `en-GB` locale, frozen clock
  `2026-12-31T12:00:00Z`, `reducedMotion: "reduce"` context, Playwright
  `animations: "disabled"` + `caret: "hide"`, local media fixture.
  A second run without `--update-baselines` must compare clean.
- Baselines were generated on the integration branch after Wave 1 merge
  (`--update-baselines`) and are committed under
  `docs/evidence/discover-v2/baselines/` for Chromium and WebKit; the repeat
  run without `--update-baselines` compares clean. Firefox baselines are
  pending a working Firefox launch environment.

### Historical mock-suite status on the Wave 1 branch (before Wave 1 merge — superseded)

Recorded from `node tools/e2e-discover.mjs --mode=mock --engines=chromium`
(see `docs/evidence/discover-v2/mock-e2e-report.json` for the exact case
list):

- Command: `node tools/e2e-discover.mjs --mode=mock --engines=chromium`
  (default `--suite=full`), 2026-12-31, macOS arm64 / Node v22.24.0.
- Engine: Chromium `161.0.8219.4` (WebKit `27.2` also ran `--suite=smoke`:
  10 passed / 1 expected-fail / 0 failed). Detected capabilities:
  `core=pending, proxyExtended=pending, filters=pending, cards=pending`
  because Agents 1–3 Wave 1 PRs are not merged on this branch yet.
- Historical result (superseded by the Final integration run below): 10
  passed, 0 failed, 60 expected-fail, 0 skipped across 70 case/viewport runs
  (36 scenarios; exit code 0). Captured before the Wave 1 lane PRs merged.
  - Passed: `smoke-community-200`, `smoke-api-proxy-contract`,
    `smoke-mock-contract`, `smoke-member-cursor-isolation`,
    `smoke-no-overflow` (×4 viewports), `smoke-mobile-themes-overlay`
    (passes already via the no-JS `<details>` fallback),
    `smoke-reduced-motion-quiet` (contrast + axe in a `bypassCSP` context).
  - Expected-fail (29 scenarios, 60 runs): `smoke-proxy-extended-forwarding`
    plus every Wave 1 full-matrix scenario (`search-and-validation-matrix`,
    `legacy-301-redirect`, `url-canonicalization-shared`,
    `history-push-replace-dedupe`, `history-back-forward-criteria`,
    `pagination-load-more`, `reload-after-load-more`,
    `expired-cursor-prefix-restore`, `scroll-restore-return-from-article`,
    `multi-facet-filtering`, `active-filters-remove-clear`,
    `dynamic-heading-count`, `loading-feedback`,
    `error-503-retry-preserves-criteria`, `empty-states`,
    `sorting-across-pages`, `no-js-including-cursor-upgrade`,
    `mobile-dropdown-native-and-fallback`, `keyboard-navigation`,
    `tap-targets-mobile`, `a11y-contrast-timeline-and-axe`,
    `reduced-motion`, `slideshow-pause-play`, `cards-whole-card-featured`,
    `cards-metadata-grid-list`, `member-shared-card-label`,
    `overflow-all-states`, `visual-regression`). Each report entry names the
    missing capability and dependency; once the capability probe turns true
    these same scenarios must pass (or become real failures).
- Visual baselines: not generated on this branch (see
  `docs/evidence/discover-v2/baselines/README.md`); Wave 2 regenerates them
  on the integration branch after merge with `--update-baselines`.
- Integration mode: `node tools/e2e-discover.mjs --mode=integration` →
  refusal message (names only) and exit `2`; committed report
  `docs/evidence/discover-v2/integration-e2e-report.json` has
  `status: "refused"`, `reason: "guardrails-refused-before-write"`.
- Firefox: binary 162.0.1 is installed in the cache but cannot launch in
  this environment (`Could not find profile folder.`); requesting
  `--engines=firefox` reports it unavailable and exits 2 (never skipped).
  The Wave 2 all-engine run must run on a host where Firefox launches.

## 7. Integration E2E architecture and guardrails (task 5.2)

Mode `--mode=integration` (`tools/discover-e2e/integration.mjs`) drives the
real platform Worker, the real studio Worker (preview) and an allowed Neon
**development** branch seeded with a synthetic corpus through the studio
API. Guardrails are pure functions in `src/discovery/e2e-guardrails.ts`
(unit-tested).

**Environment variables (env-only configuration; values are never printed or
reported):**

| Variable | Required | Meaning |
|---|---|---|
| `DISCOVER_E2E_PLATFORM_URL` | yes | Platform Worker preview URL (loopback or clearly preview/dev-labelled host) |
| `DISCOVER_E2E_STUDIO_URL` | yes | Studio Worker preview URL (must differ in origin from the platform) |
| `DISCOVER_E2E_DATABASE_URL` | yes | `postgres://`/`postgresql://` URL for the allowed Neon **development** branch (host must be `*.neon.tech` or loopback; never logged/reported) |
| `DISCOVER_E2E_BRANCH` | yes | Explicit dev branch name; refuses `main`/`master`/`production`/`prod`/`primary`/`default` and any `prod`/`production`/`main`/`master`/`primary` token |
| `DISCOVER_E2E_ALLOW_DEV` | yes | Must be exactly `1` (explicit opt-in to a development branch) |
| `DISCOVER_E2E_RUN_ID` | no | Lowercase `^[a-z0-9][a-z0-9-]{2,40}$`; default generated |
| `DISCOVER_E2E_ALLOW_DEV_BRANCH` | no | If set, must equal `DISCOVER_E2E_BRANCH` |
| `DISCOVER_E2E_STUDIO_API_TOKEN` | no | Studio admin/seed bearer token (never logged/reported) |

**Guardrails (enforced before any write):**

1. **Refusal before any network write** — missing/empty required variable,
   `ALLOW_DEV` not `1`, production hostname (`essexfr.org`,
   `www.essexfr.org`, non-preview `*.essexfr.org`, `prod` labels), ambiguous
   host (no preview/dev/local label, non-loopback IP, bare `workers.dev`),
   same-origin platform+studio, URL with embedded credentials, non-postgres
   or non-Neon database URL, production/default branch, branch allowlist
   mismatch, invalid run id → print refusal reasons (env names/reasons only)
   and exit **2** with report `status: "refused"`,
   `reason: "guardrails-refused-before-write"`.
2. **Read-only preflight** — platform `/health`, studio `/health`, platform
   `/api/public/discover?limit=1` contract JSON (items array, numeric total,
   facets array), studio `GET /api/internal/e2e/branch` (must equal
   `DISCOVER_E2E_BRANCH`), studio
   `GET /api/internal/e2e/synthetic?namespace=…` (must be free). Any failure
   aborts before seeding (exit 2).
3. **Synthetic namespace** — `synthetic-discover-<run-id>`; every seeded
   slug/name is prefixed via `syntheticSlug(runId, label)`.
4. **Seeding via the studio API** — `POST
   /api/internal/e2e/synthetic/seed` with the namespace + corpus (public,
   featured, private draft, revoked, shared-with-recipient, shared-with-
   outsider). The internal endpoints belong to the separately owned studio
   companion PR (Studio-R2) — now merged at `fc4e5619e76581d2639430af60330d541bae5cad`; integration E2E still awaits allowed Neon dev config.
5. **Journeys** — guest feed (public only), owner/member feed (public + own
   shares), recipient (shared-with-me only), outsider (no shares),
   private/revoked absent from items/totals/facets, member total differs from
   public, cursor isolation (owner→recipient, member→public, public→member
   all `400 invalid_cursor`), article access (public 200; shared
   recipient/owner 200; outsider/guest 404; private/revoked 404).
6. **Cleanup in `try/finally` with retry** — `DELETE
   /api/internal/e2e/synthetic/:id` with 3 attempts + backoff, verify-absent
   `GET …/:id` → 404; residual ids reported.
7. **Non-zero exit + report on cleanup failure** — cleanup failure writes
   `residualIds` to the report/stderr and exits **4** (overrides journey
   status); journey failures exit **1**; success **0**.
8. **No secrets in logs/evidence** — `redactUrl`, `redactSecretsInText`,
   `sanitizeReportValue` scrub connection strings, tokens, cookies,
   authorization headers and session values before report/stderr;
   `containsSecretLeak` is unit-tested.

**Blocked status (honest):** the integration suite is **implemented but not
runnable** in this environment:

- **Studio companion**: `editorial-studio` PR #24 (parser/SQL/cursors/totals/
  facets contract + internal e2e seeding API) is **merged** on studio main as
  `fc4e5619e76581d2639430af60330d541bae5cad`, independent QA PASS on head
  `889d8e7`, preview deploy run 53082427894 success; recorded in
  `docs/discover-query-contract.md` §13. This gate is satisfied.
- **Neon development credentials (remaining blocker)**: no allowed Neon
  development branch connection string / studio admin token are provided; no
  production database is ever used.
- Running `node tools/e2e-discover.mjs --mode=integration` without config
  refuses cleanly (exit 2); the committed
  `docs/evidence/discover-v2/integration-e2e-report.json` records
  `status: "refused"`. CLI refusal is covered by
  `src/discovery/integration-refusal.test.ts`.

## 8. Gates and handoff (tasks 5.3–5.5)

Before pushing: `pnpm typecheck && pnpm test && pnpm build`. Full gates for
the final heads: those three + mock E2E on all engines/viewports with zero
expected-fail/skipped + visual baselines regenerated and repeat-clean +
integration E2E on the allowed dev branch (cleanup verified) + studio
companion gates; results and exact browser versions go in the evidence
packet (`docs/evidence/discover-v2/`), with rollback note
(`V50_DISCOVERY=off`, `V50_SHELL=off`) and unverified items listed honestly
(Firefox launch defect in this environment, real-device Safari, integration
run pending allowed Neon dev config/credentials). No merge or production deploy
without owner approval.

## Final integration run (2026-12-31)

- `pnpm typecheck && pnpm test && pnpm build`: pass (64 files / 1366 tests).
- `node tools/e2e-discover.mjs --mode=mock --engines=chromium,webkit`:
  **144 passed, 0 failed, 0 expected-fail, 0 skipped** across 37 scenarios
  (72 case/viewport runs per engine; Chromium 161.0.8219.4 + WebKit 27.2),
  including visual baselines regenerated and repeat-clean under
  `docs/evidence/discover-v2/baselines/`.
  - **Viewport coverage is not uniform:** only four scenarios
    (`smoke-no-overflow`, `mobile-dropdown-native-and-fallback`,
    `overflow-all-states`, `visual-regression`) run at all four viewports;
    the report now exposes `coverage.runsByEngineViewport` and
    `summary.omittedViewportRuns` (currently 76 omitted scenario/viewport
    pairs per engine) instead of hard-coding skipped to 0. Full four-viewport
    coverage for every flow is a follow-up; do not read the 144-pass total as
    "37 scenarios × 4 viewports".
  - Mock limitations: signed-in dashboard-shell SSR is not exercised (the
    mock studio has no `/api/wall/session`, so cookie requests fall back to
    the guest shell); `member-shared-card-label` exercises the client-side
    member fetch only; private/revoked visibility is asserted in the unrun
    integration harness.
- Firefox: binary installed (162.0.1) but the browser process fails to start
  in this environment (`Could not find profile folder`), reported as
  unavailable with exit 2 — not counted as pass or silently skipped.
- Integration E2E: not run; `--mode=integration` refuses with exit 2 until the
  Studio-R2 companion PR head SHA and allowed Neon development config exist.
  Platform never treats the mock run as a backend integration result.

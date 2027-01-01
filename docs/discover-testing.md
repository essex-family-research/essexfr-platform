# Discover testing architecture

Covers the platform-side test layers for Discover v2: unit tests, the mock
studio end-to-end rig (`tools/e2e-discover.mjs --mode=mock`), and the
integration E2E plan/guardrails (`--mode=integration`). Contract rules live in
`docs/discover-query-contract.md`.

## 1. Layers

| Layer | What it proves | Command | Where |
|---|---|---|---|
| Unit (Vitest) | Contract constants/helpers, proxy allowlist + validation, API client param building + headers/errors, route/codec/rendering/script/CSS lane tests | `pnpm typecheck && pnpm test && pnpm build` | `src/discovery/*.test.ts`, `src/community/*.test.ts`, lane tests |
| Mock E2E (Playwright + real platform Worker + mock studio Worker) | Full SSR/proxy/CSP/client behaviour against a deterministic contract-faithful studio | `node tools/e2e-discover.mjs --mode=mock` | `tools/e2e-discover.mjs`, `tools/discover-e2e/mock-studio/`, evidence in `docs/evidence/discover-v2/` |
| Integration E2E (task 5.2, not implemented yet) | Real platform Worker + real studio Worker + allowed Neon **development** branch with seeded synthetic corpus | `node tools/e2e-discover.mjs --mode=integration` (currently refuses — see §5) | `tools/e2e-discover.mjs` + guardrails §5 |
| Gates (task 5.3–5.5) | `pnpm typecheck`, `pnpm test`, `pnpm build`, mock E2E, integration E2E, studio companion gates, Independent QA, evidence packet | recorded in the evidence packet | Agent 4 |

No test may be skipped or loosened to hide a failure. A known Wave 0
dependency is recorded as `expected-fail` (never `skipped`) and turns into a
normal case as soon as the dependency lands.

### Unit test coverage added in Wave 0 (task 0.4)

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

## 2. Mock E2E architecture

```
tools/e2e-discover.mjs (Node ESM)
├─ spawns wrangler dev --config tools/discover-e2e/mock-studio/wrangler.toml
│    name = editorial-studio-preview, in-memory Worker, 127.0.0.1:8787
├─ spawns wrangler dev --config wrangler.preview.jsonc
│    services.EDITORIAL_STUDIO -> editorial-studio-preview (local dev registry)
│    --var INTERNAL_BINDING_SECRET:local-discover-e2e-secret-0123456789abcdef
│    127.0.0.1:8791 (real SSR, real /api/* proxies, real CSP)
└─ Playwright (chromium/firefox/webkit)
     context.route("**/media/**") -> public/hero-thorndon.webp
     smoke cases -> JSON report + screenshots in docs/evidence/discover-v2/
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
  exact versions, viewports, per-case status/duration/error/note/screenshots,
  summary counts, known Wave 0 dependencies, pending full-suite names) and
  `smoke-*.png` / `themes-overlay-*.png` screenshots. The directory is
  tracked (`README.md`).

### Scenario registry and full matrix (task 5.1)

`SCENARIOS` in `tools/e2e-discover.mjs` is the single registry; each entry is
`{ id, description, viewports, engines?, wave0Dependency?, run(ctx) }` and
receives `{ baseUrl, mockUrl, context, page, browser, engineName, viewport,
shot }`. Viewports are frozen as:

| Viewport | Use |
|---|---|
| 1440×900 | desktop |
| 820×1180 | tablet |
| 390×844 | mobile (iPhone-class) |
| 360×800 | small mobile |

Task 5.1 adds these cases to the same registry (currently listed in the
report as `fullSuitePending`): search-and-validation, legacy-301,
multi-facet-filtering, sorting-across-pages, pagination-load-more,
history-back-forward-reload, expired-cursor-prefix-restore,
mobile-dropdown-native-and-fallback, keyboard-navigation,
a11y-axe-and-contrast-timestamps, reduced-motion, no-js-including-cursor-
upgrade, visual-regression. Baseline screenshots are per engine, deterministic
fixture, fixed clock, animations masked; visual tolerance documented.

## 3. Browsers and viewports

- Playwright dependency: `playwright@1.66.1` (already in `package.json`; no new
  dependency). Browsers are the Playwright-managed binaries; exact versions
  are recorded in every report (`engines[].version`) and in the evidence
  packet.
- Browsers required by task 5.1: **Chromium, Firefox, WebKit**.
- Versions observed locally on 2026-12-31 for the Wave 0 mock rig:
  - Chromium `161.0.8219.4` — available, all smoke cases run.
  - WebKit `27.2` — available, all smoke cases run.
  - Firefox — **not installed in this environment** (`Failed to launch the
    browser process`); the rig reports it as unavailable and exits non-zero
    (setup exit 2) when it is requested. Install with
    `pnpm exec playwright install firefox` before task 5.1; Firefox is
    required and failures must be fixed, not skipped.
- Engine selection: `--engines=chromium` (default for Wave 0 smoke),
  `--engines=chromium,webkit`, `--engines=chromium,firefox,webkit` (task 5.1
  full matrix).

## 4. How to run

From the platform repo root (`pnpm install --frozen-lockfile` once):

```bash
# Unit + types + build (required before every push)
pnpm typecheck && pnpm test && pnpm build

# Mock E2E smoke (Wave 0): Chromium, ports 8787/8791
node tools/e2e-discover.mjs --mode=mock

# Other engines / strict expected-fail handling
node tools/e2e-discover.mjs --mode=mock --engines=chromium,webkit
node tools/e2e-discover.mjs --mode=mock --strict

# Custom ports (must be free)
DISCOVER_E2E_MOCK_PORT=8887 DISCOVER_E2E_PORT=8891 node tools/e2e-discover.mjs --mode=mock

# Debug: leave both workers running
node tools/e2e-discover.mjs --mode=mock --keep-open
```

- Defaults: `--mode=mock`, `--engines=chromium`, `--suite=smoke`. Ports:
  mock studio `DISCOVER_E2E_MOCK_PORT` (8787), platform `DISCOVER_E2E_PORT`
  (8791); wrangler inspector ports are `port + 10000`.
- Platform is started with
  `wrangler dev --config wrangler.preview.jsonc --port <p> --ip 127.0.0.1
  --local --var INTERNAL_BINDING_SECRET:<fixed local test value>` — preview
  config only, no production route/domain, no real secrets.
- Exit codes: `0` all non-expected cases pass; `1` unexpected failure;
  `2` setup failure (port in use, worker failed to start, requested engine
  unavailable, unknown mode). With `--strict`, `expected-fail` cases also
  exit `1`.
- `--mode=integration` currently exits `2` with a refusal message (task 5.2
  not implemented).

### Wave 0 smoke cases (task 2.6)

| Case | Viewports | Proves |
|---|---|---|
| `smoke-community-200` | 1440×900 | `GET /community` 200, `h1 Discover`, 12 cards, no error state, no console/page errors |
| `smoke-api-proxy-contract` | 1440×900 | `/api/discover?q=wood` contract JSON through the platform proxy (items, total 5, nextCursor null, first-page facets all 5 kinds, boolean `featured` exactly one, canonical facet order, mediaIds/author/dates), unknown params dropped, `/api/public/facets?kind=THEME` shape (6 entries, public household count 2), over-long cursor 400 / q 422 |
| `smoke-mock-contract` | 1440×900 | Direct mock parity: multi-facet AND, disjunctive counts incl. zero-count options + selected values + 28-entry vocabulary, unknown slug 200 empty, 13 invalid cases → 422 `invalid_input`, legacy pair equivalence + kind-only, newest/oldest/title/relevance orders (featured only in newest), pagination 12+6, tie-safe cursor walk all 4 sorts, cursor binding 400s, member shared null-date item + total 6 vs public 5, member A/B/public cursor isolation |
| `smoke-member-cursor-isolation` | 1440×900 | Through the platform proxy: cookie forwarding on `/api/discover`, shared item, cursor isolation across sessions and endpoints, cursor page omits facets |
| `smoke-no-overflow` | all four | `scrollWidth <= innerWidth + 1` at 1440/820/390/360 |
| `smoke-mobile-themes-overlay` | 390×844 | Themes picker panel wholly inside the viewport and an option clickable (`elementFromPoint` + real click). **Wave 0 dependency** (task 1.4 overlay fix not merged): currently `expected-fail` |
| `smoke-proxy-extended-forwarding` | 1440×900 | Platform proxy forwards repeated `facet` AND and preserves duplicate scalars for 422. **Wave 0 dependency** (task 1.5 wires `src/discovery/proxy.ts` into `src/app.ts`): currently `expected-fail` |

Expected Wave 0 failures are recorded with `status: "expected-fail"` and a
`dependency` note in the JSON report; when the dependency lands the same case
runs unchanged and must report `pass`.

## 5. Integration E2E architecture and guardrails (task 5.2)

Mode `--mode=integration` (not yet implemented in Wave 0; refuses to run)
drives the real platform Worker, the real studio Worker (preview) and an
allowed Neon **development** branch seeded with a synthetic corpus through the
studio API. It must verify guest/member feeds, shared-with-me visibility,
cursor isolation across sessions, private/revoked exclusion, totals/facets,
article access and cleanup restoring the dev branch state.

**Guardrails (mandatory, enforced before any write):**

1. **Env-only configuration** — all targets come from explicit environment
   variables (never hard-coded URLs, connection strings, credentials or
   cookies), e.g.:
   - `DISCOVER_INT_PLATFORM_URL` (platform Worker preview URL),
   - `DISCOVER_INT_STUDIO_URL` (studio Worker preview URL),
   - `DISCOVER_INT_DATABASE_URL` / `DISCOVER_INT_DB_BRANCH` (allowed dev
     branch),
   - `DISCOVER_INT_ALLOW_DEV_BRANCH=<branch-name>` explicit opt-in.
   Missing or empty required variable → refuse and exit non-zero.
2. **Refuse production hosts/branches or ambiguous targets** — reject any
   hostname matching production domains (`essexfr.org`, `www.essexfr.org`,
   production worker routes/custom domains, any non-`preview`/non-`dev`/non-
   `localhost`/non-`127.0.0.1` target), reject a database branch named
   `main`/`production`/`primary`/`default`, reject when the platform and
   studio targets or the database branch cannot be unambiguously identified
   (e.g. missing branch header or unknown target). The run aborts with zero
   writes.
3. **Read-only preflight** — before seeding: confirm platform `/health`,
   studio `/health`, `/api/public/discover` 200 with contract JSON, session
   capability, DB branch identity matches the allowlisted development branch,
   and that the synthetic namespace is free; any failure aborts.
4. **Synthetic namespace** — every seeded row is tagged with the run namespace
   `synthetic-discover-<run-id>` (e.g. in slugs/titles/namespace column),
   never colliding with real or other-run data.
5. **Cleanup in `try/finally` with retry** — revoke/delete every synthetic
   article/share/upload created by the run, verify absence, retry cleanup on
   transient failures.
6. **Non-zero exit and report if cleanup fails** — cleanup failure is written
   to the report + stderr and the process exits non-zero (the run is not
   "green"); the report names the namespace and the residual ids.
7. **No secrets in logs/evidence** — never log or write connection strings,
   tokens, passwords, internal secrets, cookies or session headers; redact
   before writing the JSON report/screenshots (screenshots of authenticated
   pages must not include secrets; no HAR/dump with headers).
8. **Read-only assertions where possible** — guest/member journeys via HTTP
   and Playwright; no production data, no deploy, no merge.

Current status: `--mode=integration` refuses to run with exit `2` and a
pointer to these guardrails. Implementation lands in task 5.2 after the mock
matrix and lanes are merged.

## 6. Gates (task 5.3–5.5)

Before pushing: `pnpm typecheck && pnpm test && pnpm build`. Full gates for
final heads: those three + mock E2E (all engines/viewports, no skipped or
weakened cases) + integration E2E + studio companion gates; results and
exact browser versions recorded in the evidence packet
(`docs/evidence/discover-v2/`), with rollback note (`V50_DISCOVERY=off`,
`V50_SHELL=off`) and unverified items listed honestly (e.g. real-device
Safari, Firefox pending install). No merge or production deploy without owner
approval.

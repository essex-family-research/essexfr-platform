# project-public-discovery-and-owner-library — tasks

Traceability: Task → Requirement (spec) → Test → Evidence. Evidence paths are
in `~/Developer/v50-02-2026-12-26/`.

## 1. Foundation

- [ ] T1.1 Verify remote mains of both repos, clone, record drift, run baseline gates → R15 · `progress-v50-02.md`.
- [ ] T1.2 Verify Neon dev branch (`br-frosty-sea-bf970g67`) before any DB work; confirm ledger 0001–0006; never connect production → R14, R15 · `progress-v50-02.md`, `evidence/`.
- [ ] T1.3 OpenSpec change written and `openspec validate project-public-discovery-and-owner-library --strict` green → R16.
- [ ] T1.4 GPT-6 Sol plan/split; DeepSeek V4 Pro independent cross-check (grants, projection/drift, cursor design, rollback); apply findings → R15 · `plan/`, `cross-check/`.
- [ ] T1.5 Feature branches `feat/project-public-discovery-and-owner-library` in both repos.

## 2. editorial-studio migration 0007

- [ ] T2.1 Update static guards first (`EXPECTED_VERSIONS` 0007, new tables/functions) → R5 · `tests/database/static.test.ts`.
- [ ] T2.2 `db/migrations/0007_public_discovery.up.sql`: `editorial.facet`, `editorial.article_facet`, `public_read.facet`, `public_read.article_facet`, `public_read.article.cover_media_id`; indexes (`idx_public_read_article_fts`, `_newest`, `_facet_facet`, `idx_public_read_facet_kind`, `idx_article_owner_status_updated`, `idx_article_owner_updated`, `idx_article_facet_facet`) → R4, R5.
- [ ] T2.3 Functions: `create_facet`, `_set_facets`; drop+recreate `create_owner_draft(13)`, `add_article_revision(14)`, `submit_external_draft(16)`; replace `_apply_public_change`, `approve_revision`, `publish_article`, `revoke_article`, `publishing._article_drift`, `projection_drift`; explicit grants → R4, R5.
- [ ] T2.4 `db/migrations/0007_public_discovery.down.sql` restoring 0004/0006 bodies and dropping only new objects → R11.
- [ ] T2.5 Apply 0007 to Neon dev branch via `scripts/db-migrate.mjs up`; verify `down --steps 1` then `up` again (before any content uses facets); record ledger + evidence → R11, R14.
- [ ] T2.6 DB tests (`tests/database/discovery.test.ts` etc.): projection/cover/facets on publish/approve-update/revoke, PUBLIC freeze, drift + repair (cover_drift/facet_drift/facet_content_drift), grants/denials (incl. app_public_read cover_media_id read), FTS, cursor ties (microsecond timestamps/titles, page sizes 1 and 2), shared-facet revoke, concurrent publish/revoke advisory-lock serialization, owner scoping, summary → R2, R3, R4, R5, R9 · `pnpm test:db` log.
- [ ] T2.7 Update `docs/database.md` (§15 public discovery + cover projection) → R5.

## 3. editorial-studio backend

- [ ] T3.1 `src/discovery/cursor.ts`: codec, filter hash, expiry, errors + unit tests → R2.
- [ ] T3.2 `src/discovery/routes.ts` + `src/public/routes.ts`: `/api/public/discover`, `/api/public/facets`, extended `/api/public/articles/:slug` → R1, R2, R3.
- [ ] T3.3 `src/wall/owner.ts` + `src/app.ts`: `/api/wall/summary`, cursor list (`updated` / `title`), item fields, owner scoping → R9.
- [ ] T3.4 `src/research/routes.ts`, `validation.ts`, `errors.ts`: facets on drafts/revisions/submissions/import, `POST|GET /api/research/facets`, error mappings → R4.
- [ ] T3.5 `V50_DISCOVERY` flag in `src/env.ts` + `wrangler.preview.jsonc`; off → 404 for discover/facets → R11.
- [ ] T3.6 Unit tests (`src/index.test.ts` route tests etc.); `pnpm typecheck`, `pnpm test`, `pnpm build`, wrangler dry-run → R15.

## 4. essexfr-platform pages

- [ ] T4.1 `src/discovery/api.ts` (public discover/facets client) + `src/community/pages.ts` Discover feed renderer (cards, fallback, chips, Themes menu, sort label, view toggle, empty/error states, no kicker, white background) + V50-01 rollback view kept → R6, R13.
- [ ] T4.2 `src/community/discover-script.ts` + hash + CSP on `/community` (two hashes) → R7, R13.
- [ ] T4.3 `src/app.ts`: `/community` feed SSR wiring, `/api/public/discover` + `/api/public/facets` proxies, `V50_DISCOVERY` flag matrix, legacy golden untouched → R8, R11.
- [ ] T4.4 `src/wall/backend.ts` + `src/wall/pages.ts` + `src/app.ts`: `renderWallDashboardPage` (tabs+counts, stat tiles, recent cards with Open/Edit, View all cursor list, Write research, empty/integrity states), v50 `#add-revision` anchor, V50-01 `renderWallPage` kept for rollback/legacy → R10, R11.
- [ ] T4.5 `src/env.ts` + `wrangler.preview.jsonc` `V50_DISCOVERY: "on"` → R11.
- [ ] T4.6 Platform tests: discover render/script/proxy, dashboard, flag matrix, CSS hygiene, no-mock grep over src + bundle; update V50-01 community/wall tests to the new contract without weakening; `pnpm typecheck`, `pnpm test`, `pnpm build`, wrangler dry-run → R15.

## 5. Evidence, QA, benchmarks, merge

- [ ] T5.1 Synthetic dev corpus for benchmarks/Playwright (namespaced `synthetic-…`, real cover image uploaded through the media API or R2, facets, public + private + draft rows); cleanup after; record any synthetic owner kept → R12, R14.
- [ ] T5.2 Benchmarks: `EXPLAIN (ANALYZE, BUFFERS)` for FTS / newest / facet queries; DB warm p95; API warm p95; Playwright lab CWV (LCP/INP/CLS) on Discover → R14 · `evidence/bench/`.
- [ ] T5.3 Playwright 1440/834/390: Discover grid+list, search debounce/Enter/button/abort, chips + Themes, pagination, empty state, real cover image, fallback card, dashboard tabs/stats/recent/view-all/Open/Edit, axe 0, keyboard, reduced motion, no overflow, 0 console errors → R6, R7, R10, R13, R15 · `evidence/shots/`, reports.
- [ ] T5.4 Security tests: private draft + revoked absent from every public response; injection via q/facets/cursor; proxy strips cookie; owner scoping; guessed ids 404 → R12.
- [ ] T5.5 CUA Driver Safari desktop attempt (record plainly if screen-locked; Playwright 390 is mobile evidence) → R15.
- [ ] T5.6 GLM-5.3-Flash independent QA (code + visual) on exact head SHAs; re-QA after fixes → R15.
- [ ] T5.7 One PR per repo, commits authored Muse AI, CI green (≤ 3 repair iterations); editorial-studio merges first then platform; auto-merge on CI green + QA PASS exact SHA → R15.
- [ ] T5.8 Post-merge preview deploys + smoke: `/health`, `/community` Discover feed with real cards/images, search/facet API, `/blog`, `/wall` anonymous 302 → `/wall/login`, noindex, no-store, no counts, no red COMMUNITY eyebrow; Playwright on deployed preview → R6, R12, R15 · `evidence/preview/`.
- [ ] T5.9 `EVIDENCE-PACKET.md` + `DONE` (or `BLOCKER.md` + `DONE`); `progress-v50-02.md` current.

## 6. 24-ID disposition checklist (V50-02 scope)

V = visible + working; H = hidden until owning change (no dead link, no fabricated data).
The table lists exactly the 24 scoped IDs: DSC-04…DSC-14, DSC-18; MY-01…MY-10, MY-12, MY-14.
MY-11 (Write research) belongs to V50-04 in the ledger (the dashboard still links it to the existing `/wall/articles/new`); MY-13 (Manage documents) and MY-15 (Document tiles) are V50-13 and out of scope.

### Requirement → Scenario → Task → Test → Evidence matrix

| Req | Scenarios (spec.md) | Tasks | Unit/static tests | DB / Playwright / evidence |
|---|---|---|---|---|
| R1 | Valid search and facet composition; Malformed parameters are rejected; Unknown facet yields an empty real result; No relevance ranking | T2.2, T3.2, T3.6 | `discovery/routes.test.ts`, `cursor.test.ts` | DB `discovery.test.ts`; API smoke; `evidence/bench/` |
| R2 | Filter-set mismatch; Malformed or expired cursor; Ties at page boundaries | T2.2, T3.1, T2.6 | `cursor.test.ts` | DB cursor tie tests; API 400 evidence |
| R3 | Extended detail; Revoked article detail; Facet counts over public articles only | T3.2, T2.6 | `discovery/routes.test.ts` | DB `discovery.test.ts` |
| R4 | Facet validation and authorisation; Facets freeze while public; Publish projects facets and cover; Cover requires a READY image cover on the projected revision; Revoke removes article and facets atomically; Drift detects cover and facet tampering | T2.2–T2.6, T3.4 | `validation.test.ts` (facets) | DB `discovery.test.ts`, `facets.test.ts` |
| R5 | Public role isolation; Static guard update | T2.1–T2.3, T2.7, T3.6 | `static.test.ts`, `index.test.ts` | DB `privileges` additions; `pnpm test:db` |
| R6 | Cards use real data only; Empty state is inline; Backend failure keeps the page honest; Author identity rule | T4.1, T4.6, T5.3 | `community/discover.test.ts` | Playwright Discover grid/list/empty/error shots |
| R7 | Debounce and abort; No-JS fallback; Script hygiene | T4.2, T4.6, T5.3 | `community/discover-script.test.ts` | Playwright debounce/abort/JS-disabled run |
| R8 | Proxy strips credentials; Flag off or legacy | T4.3, T4.6 | `community/discover.test.ts` route tests | header capture |
| R9 | Owner scoping; Cursor orders and ties; Summary equals real counts | T3.3, T2.6 | `wall/owner.test.ts` | DB `wall-library.test.ts` |
| R10 | Dashboard content; View all cursor list; Empty and error states | T4.4, T4.6, T5.3 | `wall/dashboard.test.ts` | Playwright dashboard + view-all shots |
| R11 | Discovery flag off; Shell flag off; Down then up on dev | T2.4, T2.5, T3.5, T4.3–T4.5 | rollback tests (`shell/rollback.test.ts` kept), flag matrix tests | dev down/up log; local flag-off smoke |
| R12 | Private and revoked articles never leak; Injection attempts are inert; Bundle grep | T2.6, T4.6, T5.1, T5.4 | no-mock grep tests | DB/API security tests; `evidence/no-mock-grep.log` |
| R13 | No eyebrow and white background; CSS hygiene and icons | T4.1–T4.4, T5.3 | CSS hygiene tests | axe 0; screenshots; computed-style checks |
| R14 | Index use; Budgets recorded | T2.5, T5.2 | — | `evidence/bench/explain.log`, `p95.json`, `cwv.json` |
| R15 | Test gate before merge | T3.6, T4.6, T5.3–T5.8 | full `pnpm test` / typecheck / build / dry-run | CI runs, QA reports, preview smoke |
| R16 | Disposition completeness | T6 checklist (§6) | tasks.md count test in QA | evidence packet disposition summary |

| ID | Disposition | Where / evidence | Requirement |
|---|---|---|---|
| DSC-04 | V — Discover search input: SSR GET form + 250 ms debounce + Enter/button + abort superseded | `community/pages.ts`, `discover-script.ts`; `discover.test.ts`, `discover-script.test.ts`; Playwright | R1, R6, R7 |
| DSC-05 | V — Search button submits the same query | `community/pages.ts`; Playwright | R6, R7 |
| DSC-06 | V — Chip Latest clears kind/facet, active by default | `community/pages.ts`; `discover.test.ts`; Playwright | R6 |
| DSC-07 | V — Chip Surnames → `kind=SURNAME` (real SURNAME facets) | `community/pages.ts`; DB + Playwright | R1, R6 |
| DSC-08 | V — Chip Parishes → `kind=PARISH` | same | R1, R6 |
| DSC-09 | V — Chip Documents → `kind=RECORD_TYPE` | same | R1, R6 |
| DSC-10 | V — Chip Themes opens a menu of real THEME facets (no hard-coded mock theme names) | `community/pages.ts`, `/api/public/facets?kind=THEME`; Playwright | R1, R6 |
| DSC-11 | V — Sort shown as Newest only (no Most appreciated, no relevance; V50-08 adds appreciated) | `community/pages.ts`; `discover.test.ts`; API rejects other sort | R1, R6 |
| DSC-12 | V — Grid view toggle button, client preference in `localStorage` | `discover-script.ts`; Playwright | R6, R7 |
| DSC-13 | V — List view toggle button, persisted preference | same | R6, R7 |
| DSC-14 | V — Discover article card: real cover `/media/:id` or fallback tile, Public badge, author initials + name (non-clickable), title link, excerpt, facet labels, published date; no counts | `community/pages.ts`; `discover.test.ts`; Playwright + cover fixture | R3, R6, R12, R13 |
| DSC-18 | V — Real inline empty state (replace mock toast when 0 results), with reset link | `community/pages.ts`; `discover.test.ts`; Playwright empty state | R6 |
| MY-01 | V — Tab All Research with real count | `wall/pages.ts`, `wall/backend.ts`; `dashboard.test.ts` | R9, R10 |
| MY-02 | V — Tab Published with real count | same | R9, R10 |
| MY-03 | V — Tab Private with real count | same | R9, R10 |
| MY-04 | V — Tab Drafts with real count (+ existing Pending Review kept) | same | R9, R10 |
| MY-05 | H — Documents tab hidden: `archive.document` ships in V50-13; no dead link, no fabricated count | `dashboard.test.ts` asserts no Documents tab/link | R10, R16 |
| MY-06 | V — Stat tile Total research from `/api/wall/summary` (`all`), links to All tab | `wall/pages.ts`; `dashboard.test.ts`; DB summary test | R9, R10 |
| MY-07 | V — Stat tile Published from DB | same | R9, R10 |
| MY-08 | V — Stat tile Private from DB | same | R9, R10 |
| MY-09 | V — Stat tile Drafts from DB | same | R9, R10 |
| MY-10 | H — Documents stat tile hidden until V50-13 (`archive.document`); never fabricated | `dashboard.test.ts` | R10, R16 |
| MY-12 | V — "View all →" opens the cursor-paginated title-ordered list (`view=all`) with Next page | `wall/pages.ts`, `wall/owner.ts`; `dashboard.test.ts`; DB cursor test; Playwright | R9, R10 |
| MY-14 | V — Research card: cover or fallback, status/visibility badge, title, excerpt, real dates, Open `/wall/articles/:id`, Edit `/wall/articles/:id#add-revision`; no hearts/comments/bookmarks | `wall/pages.ts`, `app.ts`; `dashboard.test.ts`; Playwright | R10, R12 |

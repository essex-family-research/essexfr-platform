# Phase 10 — Baseline Audit (read-only)

Date: 2027-01-01 (prep run). Method: read-only inspection of local worktrees,
`git` state, GitHub PR/CI metadata via `gh`, and source greps. **No tests were
run, no DB was contacted, no product code was edited, no secrets/DSN were
read.** This is baseline evidence for the Phase 10 QA plan
(`docs/phase10-qa-plan.md`); it is not a QA verdict on any PR.

## 1. Repository main SHAs at audit

| Repo | Remote `main` SHA |
|---|---|
| `essex-family-research/essexfr-platform` | `a430c66381694f76141936bf7d612f3df658802e` |
| `essex-family-research/editorial-studio` | `536449bb219078714de82b5580e35cc49bb2bdce` |
| `essex-family-research/static-page` | `302b90597e1d78e008817762558905617c2e14df` |
| `essex-family-research/collections` | `27518d73f648f510e6b349d9567c6253f0e49ff8` |
| `essex-family-research/essexfr-design-system` | `139fa1d484b8787c516969587eafd2e2e013549c` |

Local static-page reference worktree was on older `main` `aeb0e31` (Phase 0
reference baseline), not the current remote main.

## 2. Open PRs and CI status

| Repo | PR | Branch | Head SHA | Mergeability | CI checks | Notes |
|---|---|---|---|---|---|---|
| essexfr-design-system | #1 | `feat/phase1-foundation` | `2d772dba86dac0b93a123f2c0e770260beea6d7c` | MERGEABLE / CLEAN | `verify` PASS | Canonical Phase 1 foundation; **no tags or GitHub releases exist** (`git ls-remote --tags` empty) |
| editorial-studio | #26 | `fix/member-discover-shared-first` | `461af01eacbe268bb882038049a282a25ec1149b` | MERGEABLE / CLEAN | `check` PASS | Companion to platform #44; files include `src/discovery/*`, DB tests, `scripts/discover-e2e.mjs` |
| essexfr-platform | #44 | `fix/discover-member-shared-first-page` | `bf270c3af176e868254b98e4e714949dc15ff073` | MERGEABLE / CLEAN | `check` PASS | Discover shared-first contract + mock/E2E regression |
| essexfr-platform | #45 | `test/live-e2e-phase4-controls` | `3c612a519a329624ebc86825241609295112f036` | MERGEABLE / CLEAN | `check` PASS | Updates live E2E to 44 disabled unavailable controls; adds `RIG_ORIGIN` override |
| static-page | #14 | `feat/phase2-shared-chrome` | `5842ae7d6df180b0b368efadcb88ba1a324593e7` | MERGEABLE / CLEAN | `check` PASS | Phase 2 shared Menubar/Footer adoption + pin doc |
| static-page | #15 | `fix/homepage-canonical-maps-wills-links` | `97b5b884b7e3de22c59fdec88874c1b48329ceaa` | MERGEABLE / CLEAN | `check` PASS | PR #12 follow-up `/maps/` `/wills/` links on `main` |
| collections | #26 | `fix/scalar-docs-login` | `f33d73a10bceaec7addd99220a5186ba82db3e05` | MERGEABLE / BEHIND | `integration-tests` **FAIL**, `tests-passed` **FAIL**; others pass | Not in the listed pending set; CI failure noted |
| collections | #18 | `feat/same-domain-collections-namespace` | `b15b81e031137453aa0425061562780dfca21b3c` | MERGEABLE / BEHIND | `integration-tests` **FAIL**, `tests-passed` **FAIL**; others pass | Not in the listed pending set; CI failure noted |

CI details: platform/studio/static/design-system each run a single main job
(platform: design-system pin check, typecheck, unit, build, wrangler dry-run;
studio: typecheck, unit, build, wrangler dry-run; static: format:check,
lint:css, typecheck, unit, build; design-system: format:check, lint:css,
build, tests, manifest/checksum check). Collections runs a risk-classified
matrix; `tests-passed` is the required aggregate and currently fails because
`integration-tests` fails on both open PRs.

## 3. Implementation stream state (platform + studio)

Platform worktrees (all branches based on `origin/main` `a430c66`, **0 commits
ahead**, nothing pushed to origin at audit time):

| Stream | Platform worktree / branch | Studio worktree / branch | HEAD state |
|---|---|---|---|
| A Phase 5 | `phase5-editorial-layout-20270101` / `feat/phase5-editorial-layout` | `phase5-editorial-layout-studio-20270101` / `feat/phase5-editorial-layout` | platform `a430c66`; studio `536449bb` |
| B Phase 6 | `phase6-references-genealogy-20270101` / `feat/phase6-references-genealogy` | `phase6-references-genealogy-studio-20270101` / `feat/phase6-references-genealogy` | same base |
| C Phase 7 | `phase7-collab-history-20270101` / `feat/phase7-collab-history` | `phase7-collab-history-studio-20270101` / `feat/phase7-collab-history` | same base |
| D Phase 8 | `phase8-publishing-export-20270101` / `feat/phase8-publishing-export` | `phase8-publishing-export-studio-20270101` / `feat/phase8-publishing-export` | same base |
| E Phase 1–2 / AI removal | `p12-release-20270101` / `fix/remove-phase9-ai-controls` | read-only | same base |

No remote branches exist yet for `feat/phase5..8` or
`fix/remove-phase9-ai-controls`. Phase 10 full regression is blocked on
final heads from these streams (expected, prep-time baseline).

## 4. Platform editor ribbon baseline (`main` = `a430c66`)

From `src/editor/ribbon-inventory.ts` and `src/editor/format.test.ts`:

- Inventory rows: **108**; unique `data-act` IDs: **107** (one duplicate
  `block-quote` row in Home > Styles and Home > Paragraph).
- `soon = false` (real) rows: 64; unique real acts (`REAL_RIBBON_ACTS`): **63**.
- `soon = true` (unavailable) rows: 44; unique soon acts (`SOON_RIBBON_ACTS`):
  **44**.
- `src/editor/format.test.ts` asserts 108 / 63 / 44 and the 16 Phase 4
  promoted controls.
- Unavailable controls render with `data-soon="true"`, `disabled`,
  `aria-disabled`, reason text `SOON_TEXT = "Not available yet — planned for
  a later phase."`; clicking shows that toast.

### 4.1 Remaining Phase 9 / AI controls on `main` (must be removed)

All 6 are currently `soon = true` (disabled/unavailable with the generic
reason) — **removal required**, not merely disabling:

| Control | Tab / group | Label | Locations (platform `main`) |
|---|---|---|---|
| `ai-assist` | Insert > Smart | AI assist | `src/editor/ribbon-inventory.ts:86`; `render.ts:356`; `editor-script.ts:3343`; `icons.ts` (`ai`); `tools/e2e-editor-format.mjs:257`; `tools/e2e-editor.mjs` count |
| `dictate` | Insert > Smart | Dictate | `ribbon-inventory.ts:87`; `render.ts:356`; `editor-script.ts:3344`; `icons.ts` (`mic`) |
| `ai-review` | Review > Proofing | AI review | `ribbon-inventory.ts:124`; `render.ts:431`; `editor-script.ts:3362`; `icons.ts` (`ai`) |
| `transcribe` | Research > Explain | Transcribe | `ribbon-inventory.ts:157`; `render.ts:486`; `editor-script.ts:3375` |
| `summarise` | Research > Explain | Summarise | `ribbon-inventory.ts:158`; `render.ts:487`; `editor-script.ts:3376`; `icons.ts` (`ai`) |
| `fact-check` | Research > Trust | Fact check | `ribbon-inventory.ts:159`; `render.ts:491`; `editor-script.ts:3377` |

Expected post-removal inventory: 102 rows, 63 unique real acts, 38 unique soon
acts (unless Stream B/A also promote controls in their scope; QA must verify
the final inventory, tests, E2E and evidence counts agree, never hard-code
the old numbers). The `Smart` ribbon group becomes empty and must be removed;
orphan `ai`/`mic` icons must be cleaned up if unused elsewhere.

E2E baseline inconsistencies to watch:

- `tools/e2e-editor.mjs` on `main` still has `SOON_COUNT = 60` and hard-coded
  `https://127.0.0.1:8788`; PR #45 updates it to the 44 disabled unavailable
  controls and allows `RIG_ORIGIN`. Stream E must reconcile the count again
  after AI removal (expected 38) and avoid a conflict between #45 and E.
- `tools/e2e-editor-format.mjs` clicks `[data-soon="true"][data-act="ai-assist"]`
  and asserts `soon.length >= 44` — must be updated to assert AI absence and
  the post-removal count.
- `src/editor/editor-script.test.ts` references `SOON_TEXT`; check any AI act
  list assertions.

Other repos: no editor AI controls found in studio, static-page or
collections (static article prose contains the word “transcribed” as content,
not UI controls; collections/studio have no AI endpoints/controls).

### 4.2 Deferred Phase 6 items to watch

`date-check` (“Date check”, Research > Genealogy tools, `soon=true`) and
`transcribe` overlap with deferred converters / transcription workspace.
Per approved scope, Manual Transcription workspace, Historical Date Converter
and Regnal Year Converter are deferred with no fake controls; QA verifies no
enabled/placeholder/disabled control pretends to deliver them (in particular
`transcribe` must be removed as AI; `date-check` needs a coordinator decision
— remove or honestly out of scope, not fake-enabled).

## 5. Design-system pin and release baseline

- Platform `design-system.lock.json` and collections lock: design system
  version `1.0.0`, manifest SHA-256
  `0e0eedca6e288217ce1212f4b820b6b1fc3abb3bac959a206d0b54767b9776cd`,
  sourceRef
  `1.0.0+tree.a84aca5f91bd8f964653c32af6755f2ac662044197bf04b805151ceb1e9b2e21`.
- Platform CI and `docs/design-system-pin.md` verify against the immutable
  PR #1 commit URL:
  `https://raw.githubusercontent.com/essex-family-research/essexfr-design-system/2d772dba86dac0b93a123f2c0e770260beea6d7c/dist/manifest.json`.
  The doc says to switch to the `v1.0.0` tag URL as release follow-up.
- No `v1.0.0` tag or GitHub release exists yet (`git ls-remote --tags` empty;
  `gh release list` empty).
- Canonical design-system scripts: `npm run verify` =
  `format:check && lint:css && test && check` (build + generator check).
- `docs/phase-one-validation-report.md` (2026-12-26): Phase 1 **preview-ready,
  NOT released**; release (`release-research-publishing-foundation`) is a
  separate owner-approved change.
- Static-page `main` reference worktree at audit had no design-system lock or
  generated artifacts; PR #14 adds Phase 2 shared chrome/pin docs. Its
  `AGENTS.md` still references `openspec/design-system.md` rather than a
  v1.0.0 pin — verify after Phase 1–2 lands (ES-1/ES-2).

## 6. Deployment / preview configuration baseline

| Repo | Preview Worker config | Deploy path | Production route/domain? |
|---|---|---|---|
| essexfr-platform | `wrangler.preview.jsonc`: `essexfr-platform-preview`, `workers_dev: true` | Preview workflow on merge to `main` (`wrangler.preview.jsonc` only), `/health` 200 smoke | No routes/custom domain |
| editorial-studio | `wrangler.preview.jsonc`: `editorial-studio-preview`, `workers_dev: true` | Preview workflow on merge to `main`, `/health` smoke | No routes/custom domain |
| static-page | `wrangler.preview.jsonc`: `static-page-preview`, route `preview.essexfr.org` (`custom_domain: true`) | Preview workflow on merge to `main`; smoke allows Access 302/200 | Existing preview-only custom domain; no production route |
| collections | No `wrangler.preview.jsonc` / `wrangler.*` file found | Cloudflare Workers Builds after owner merge to `main`; production verification/rollback scripts | Production deploy path; Phase 10 QA local + CI only |
| essexfr-design-system | n/a (library/generated artifacts) | No Worker deploy | n/a |

Workflow audit notes: platform/studio preview workflows use only
`wrangler.preview.jsonc`; neither records the source commit SHA in deployment
metadata (UDS-11 traceability gap to check before merge). Collections
workflows follow its AGENTS.md risk-classified matrix with stable
`tests-passed` aggregate.

## 7. Studio DB test baseline

- `pnpm test:db` = `vitest run tests/database --no-file-parallelism --testTimeout=60000`.
- `tests/database/helpers.ts` connects only when `DATABASE_URL` is set and
  non-empty; without it DB suites skip (so CI unit runs skip them). DSN is
  never logged/thrown by helpers.
- A code-level guard for the approved dev compute prefix
  `ep-soft-cherry-bfms3110` was not found in studio `scripts/` or `tests/`
  during this audit (the prefix appears in the coordination contract and in
  platform OpenSpec). QA must verify the host manually before running DB
  tests and report this gap.
- 23 database test files exist (admin, discovery, editor, publishing,
  privileges, revocation, wall, etc.).

## 8. Discover shared-first baseline

- Contract: `docs/discover-query-contract.md` (`discover-query-contract/1`),
  studio companion PR #24 already merged on studio `main`
  (`fc4e5619e76581d2639430af60330d541bae5cad`) with QA PASS on
  `889d8e758b5ee291c25b2120be09c088d5a3e61d`.
- Open follow-ups: studio PR #26 (`461af01eacbe…`) and platform PR #44
  (`bf270c3af176…`) both green individually; cross-repo integration (member
  page-1 shared-first ordering, null `publishedAt`, cursor/total/facets, guest
  privacy) must be verified together with real two-worker E2E on Neon dev.
- Platform Discover mock E2E: `node tools/e2e-discover.mjs --mode=mock`
  (default ports 8787/8791; engines chromium/firefox/webkit; integration mode
  refuses without safe env config).

## 9. Summary of baseline gaps for owner/coordinator attention

1. Streams A–E had not yet produced commits/pushed branches at audit time.
2. 6 AI/Phase 9 controls still present on platform `main` (disabled `soon`);
   removal + count reconciliation pending (Stream E, plus tests/E2E/icons).
3. Collections PR #18 and #26 have failing `integration-tests` /
   `tests-passed` (MERGEABLE/BEHIND).
4. No canonical `v1.0.0` tag/release; PR #1 open; release verification rules
   required before tag/pin switch.
5. Studio DB tests not in CI and no code-level Neon dev host guard found.
6. Platform/studio CI lack dedicated formatter/linter scripts (QG-1 wording).
7. Firefox browser availability on QA host must be confirmed or recorded
   BLOCKED.
8. OpenSpec QG-9 “optional Phase 9” wording vs owner abolition decision — sync
   by coordinator.

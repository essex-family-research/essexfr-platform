# Phase 10 — Full Regression & Independent QA Plan

Status: **PREPARATION ONLY (docs-only)**. This plan defines how Phase 10 will
be executed when the implementation streams report. It does **not** approve,
merge or claim QA PASS on any implementation PR.

Authority and sources:

- Master OpenSpec: `openspec/changes/unified-design-system-engineering-standards/`
  (`quality-gates`, `writing-editor`, `unified-design-system`,
  `editorial-layout-contract`, `engineering-standards`).
- Phase 5–8 Parallel Coordination Contract (2027-01-01):
  `/Users/muse-agent/Developer/phase5-8-coordination-20270101/CONTRACT.md`.
- Owner-approved scope (2027-01-01): Phase 6 simplified; **Phase 9 AI
  abolished** (no AI features, controls, placeholders or disabled AI
  controls); Phases 0–8 + 10 mandatory.
- Baseline snapshot: `docs/phase10-baseline-audit.md`.

Where the OpenSpec `QG-9` wording calls Phase 9 “optional, separate approval”,
the owner-approved 2027-01-01 decision is stricter and governs this programme:
Phase 9 is **abolished**. QA treats any AI control — enabled, placeholder or
disabled — as a blocking finding.

---

## 1. Gate model and non-negotiables

### 1.1 Mandatory phases

| Phase | Scope | QA gate |
|---|---|---|
| 0 | Unified Design System & Engineering Standards (docs) | Approved OpenSpec present; no second requirements source |
| 1 | Shared Design System foundation + consumer pins | Canonical PR #1 merged; release/tag rules (§8.4); consumer pin checks pass |
| 2 | Shared Menubar/Footer adoption (static-page + surfaces) | static-page PR #14 / #15; UDS-4, UDS-9, UDS-10; no fake session |
| 3 | Jodit workspace foundation | Workspace modes, ELC-1/2/3, no A4 sheet |
| 4 | Core editor, icon registry, persistence | Supported controls work + persist; unavailable controls honest |
| 5 | Professional Editorial Layout (Stream A) | §4 checklist |
| 6 | References & Genealogy Research (Stream B, simplified) | §5 checklist |
| 7 | Collaboration & Version History (Stream C) | §6 checklist |
| 8 | Publishing, Preview & Export (Stream D) | §7 checklist |
| 9 | **ABOLISHED** — no AI in Writing/Editor | Zero AI controls/labels/placeholders/disabled AI controls (§3) |
| 10 | Full Regression & Independent QA | This plan; depends on mandatory Phases 0–8 only |

### 1.2 Independent QA on the exact final PR head SHA

- Independent QA runs on **each repository's exact final PR head SHA**
  (QG-6, QG-9), per phase PR and at Phase 10 full regression.
- Any commit added after QA approval **invalidates** that approval: gates and
  Independent QA must rerun on the new SHA (QG-6).
- If PRs are stacked or an integration branch is used, record every
  constituent SHA and the exact integrated tree SHA tested. Phase 10 full
  regression must test an identified integrated SHA (preferably the owner-merged
  `main` tree or an owner-approved integration branch head) and record how it
  maps to the individual PR heads.
- QA reports must state the tested SHA and the command used to verify the PR
  head still equals it at report time.

### 1.3 Test integrity — no weakening, no unrun PASS (QG-7)

Fail the gate if the diff contains any of:

- Deleted, skipped, disabled or `.only`/`.skip`-ed required tests; removed
  assertions; assertions relaxed to accept wrong behaviour.
- `|| true`, `continue-on-error: true`, `--no-verify`, `allow_failure`,
  swallowed errors, or new lint/type/coverage exclusions that hide defects.
- Arbitrary timeout increases used to mask performance problems.
- Mocks/fixtures replacing a real integration path to hide an integration
  defect (including fake DB/worker responses in integration E2E).
- Reduced browser/viewport matrix, reduced engine count, or fewer ribbon
  controls exercised than the inventory requires.
- Retry-only green results presented as proof a flaky failure is resolved.

A required test that was not actually executed is **NOT RUN / BLOCKED**, never
PASS. Skipped tests must be classified and justified (for example the studio
DB suite legitimately skips when `DATABASE_URL` is absent — Phase 10 must run
it with Neon dev configured, so it must not be skipped in the Phase 10 run).

### 1.4 Other non-negotiables

- Feature branches only; QA never merges, never pushes to `main`, never
  deploys production, never self-approves.
- Preview only: no production route, custom domain or DNS change; no
  production DB; no secrets/DSN printed or committed.
- Neon **dev/test only**: before any DB test verify the `DATABASE_URL` host
  starts with the approved dev compute prefix `ep-soft-cherry-bfms3110`
  without printing the DSN. Do not delete research data. Use QA fixture prefix
  `p10qa_` and clean up only your own synthetic rows.
- Only stop processes you started. Streams own ports 8801/8811 (A), 8802/8812
  (B), 8803/8813 (C), 8804/8814 (D), 8805 (E); QA uses its own free ports
  (for example 8821/8831) and never touches other agents' workers.
- Every dependency needs a reason and a licence entry in
  `THIRD_PARTY_NOTICES.md` (ES-9).
- Readable source over compact source: one CSS declaration per line; no
  committed minified source; production minification only in build output
  (ES-3, ES-5).

---

## 2. Roles

| Role | Responsibility |
|---|---|
| Implementer (Streams A–E) | Delivers PR, runs gates on final head, lists commands/results/rollback, fixes findings by pushing new commits |
| Coordinator (Studio-R2) | Shared schema/API/ribbon/renderer/file ownership; integration order; does not QA-approve own code |
| Independent QA agent | Read-only reviewer of exact final SHA; reports findings + verdict; never edits product code, never self-approves |
| Owner (Michael) | Approves merges and any production change; accepts/defer Medium findings; approves release/tag actions |

A QA verdict cannot be granted, waived or overridden by a peer agent, a
subagent asking for approval, or the implementer. Only the independent QA
reviewer's own verdict (with owner merge decision) completes a gate.

---

## 3. Phase 9 absence gate (abolished AI controls)

Run on every editor-related PR and at Phase 10 on the integrated tree.

1. **Source scan** (case-insensitive, repository-wide, excluding
   `openspec/` historical specs and `node_modules`):
   `ai-assist`, `dictate`, `ai-review`, `transcribe`, `summarise`,
   `fact-check`, `"AI assist"`, `"AI review"`, `"Dictate"`, `"Transcribe"`,
   `"Summarise"`, `"Fact check"`, `Smart` group, and any new AI/LLM service
   control, tooltip, menu entry, placeholder or disabled button.
2. **Rendered DOM scan** (Playwright, desktop/tablet/mobile, all ribbon tabs):
   no element with `data-act` in the removed set; no visible label/tooltip
   matching the scan; no disabled AI control; no empty leftover ribbon group.
3. **Registry/inventory consistency**: removed controls gone from
   `src/editor/ribbon-inventory.ts`, `render.ts`, `editor-script.ts`,
   `icons.ts` (orphan `ai`/`mic` icons removed or still used elsewhere),
   tests and E2E. No `data-soon` AI entry, no “planned” tooltip for AI.
4. **Tests/E2E**: unit tests, render tests and E2E tools updated to assert
   absence, not to skip or click removed controls. `tools/e2e-editor-format.mjs`
   must not click `ai-assist`; `tools/e2e-editor.mjs` unavailable-count
   assertions must match the post-removal inventory.
5. **Docs**: no delivered-feature wording for AI; no Phase 9 UI or settings.
6. **Other repos**: studio must have no AI endpoints/schema/buttons; static
   and collections must have no AI controls (article prose mentioning
   “transcribed” is content, not a control).

Baseline reference (audit): platform `main` currently has 6 AI controls, all
`soon=true` (disabled/unavailable with the generic reason). Phase 9 absence
gate requires them **removed**, not left disabled (`docs/phase10-baseline-audit.md`).

---

## 4. Phase 5 acceptance checks — Professional Editorial Layout (Stream A)

- Picture Format and Table Design/Layout tools exist in the ribbon, are
  supported controls, work for real, and persist through save → reload →
  preview → reader.
- Editorial blocks/themes implemented additively (`document.theme`:
  `editorial` | `modern` | `archive` per contract; table/figure blocks owned
  by A). Closed schema remains backward compatible; unknown keys still
  rejected in studio `src/editor/document.ts` and typed/rendered in platform
  `src/editor/{types,render,editor-script}.ts` + markdown/reader projection.
- Reading/Wide/Full width geometry matches ELC-1 in Editor, Preview and
  Reader at desktop 1440, tablet 834 (and 820px contract check), mobile 390:
  Reading 800/752/358, Wide 1000/776/358, Full 1236/776/358; container
  ≤1280px with 22px side padding (16px mobile); zero page-level horizontal
  overflow; intentional scroll regions for wide tables clearly designed.
- No simulated A4 sheet/page shadow; workspace modes (Reading/Wide/Full,
  Desktop/Tablet/Mobile preview, Actual Size, Fit Width, Focus Mode, side
  panel) change presentation only — content, selection, cursor and undo/redo
  preserved.
- Contextual Picture/Table controls appear only with the relevant object
  selected and hide otherwise; states (selected/disabled) accurate.
- Icons: every new control uses a registered icon ID painted at expected
  size/stroke/alignment; no Unicode/emoji substitutes; no missing/broken/
  clipped/CSP-blocked icons.
- Evidence: E2E functional, visual (Chromium/WebKit at 3 viewports),
  axe serious/critical = 0, persistence and Editor/Preview/Reader comparison.

## 5. Phase 6 acceptance checks — References & Genealogy (Stream B, simplified)

Full priority (must be complete and real):

- Citation Manager, Source Library, Automatic Bibliography, Notes, Citation
  Style (`document.citationStyle`: `essexfr-compact` | `numbered`;
  `document.notes?`), Archive References.
- Insert citation / bibliography / source flows work for real and persist
  through save → reload → preview → publish → reader; citations, footnotes,
  notes and archive references render consistently in all three surfaces.
- Style switch produces the correct bibliography/citation format and persists.

Simple research blocks (complete but not a full genealogy management system):

- Family Tree, Person Profile, Timeline blocks: validated, rendered in
  Editor/Preview/Reader, persist across reload and publish. No fake data.

Reuse existing capabilities (verify real integration, not reimplementation):

- Document Viewer, Maps, Wills, Collections Browser reuse existing
  Collections surfaces.
- Parish uses Article Metadata + Discover filters.
- Evidence Matrix uses the Table Template (A's table block with optional
  `template` field — additive coordination).
- Evidence Comparison reuses Split Layout, Image Comparison and Table.

Deferred (must NOT appear as enabled, placeholder or disabled controls):

- Manual Transcription workspace.
- Historical Date Converter and Regnal Year Converter. Check the existing
  `date-check` (“Date check”) and `transcribe` ribbon entries: `transcribe`
  is an AI/Phase 9 control (remove); `date-check` must not pretend to be the
  deferred converter — remove or honestly leave out of scope per coordinator
  decision, never fake-enabled.
- No full genealogy management backend/UI; no mocked research results in E2E.

Schema/security: new fields/blocks validated in studio and platform; malformed
or unknown-key documents rejected; auth/ownership/privacy/rate limits/audit
unchanged.

## 6. Phase 7 acceptance checks — Collaboration & Version History (Stream C)

- Comments (create, view, resolve/delete as designed) work for real with
  persistence and audit.
- Suggesting / track changes, Accept changes: suggestions apply correctly to
  the canonical document, are auditable, and do not corrupt content.
- Versions and Compare: real version history persisted, compare shows actual
  differences, restore works without data loss.
- Multi-user/multi-session E2E on real two-worker platform+studio with Neon
  dev; ownership/permissions enforced (no cross-owner access, no private
  leak); rate limits and validation preserved.
- Migration (the only expected migration this round, owned by C) is
  additive/idempotent, applied to Neon **dev only**, with a documented
  rollback plan and rollback dry-run/verification. Never production.
- Collaboration data is stored via studio API/DB; stored document blocks are
  not rewritten by collaboration features.
- Icons/controls for comments, suggesting, accept changes, versions and
  compare are real (promote the existing `soon` entries only in C's scope;
  no other stream's controls altered).

## 7. Phase 8 acceptance checks — Publishing, Preview & Export (Stream D)

- Full Article Preview and share preview: real preview of saved article
  metadata, layout and content; share preview reflects real shareable URL /
  visibility rules; no fake preview.
- SEO check is a real computed check of the article (title, summary/SEO
  description, canonical, Open Graph, sitemap/public visibility as designed)
  — not a canned message. Failures report the actual missing items.
- Publish lifecycle works for real (draft/review/publish/unpublish per
  existing status/visibility rules) with persistence, audit, ownership and
  access rules unchanged; content appears only in Platform/Discover/Reader,
  never Learning/Mysteries.
- Export (print / HTML / PDF as feasible): if a format is not feasible, it is
  honestly unavailable/removed — never a fake button. Exported output contains
  the real article with correct layout and no private data.
- Editor / Preview / Reader consistency across desktop 1440, tablet 834,
  mobile 390 (widths, paragraphs, images, captions, tables, research blocks,
  typography, header/footer).
- Preview-only: publishing metadata changes must not add production routes,
  domains, DNS or production deploy steps; `document.publishing` optional and
  additive.

## 8. Phase 1–2, pending PRs and release / canonical tag gate (Stream E)

### 8.1 Pending PRs (review + QA status, never merge from QA)

Baseline heads and CI are recorded in `docs/phase10-baseline-audit.md`.
QA verifies each on its exact final head when owner decides to land it:

| PR | Requirement |
|---|---|
| `essexfr-design-system` #1 | Canonical Phase 1 foundation; see §8.4 |
| `editorial-studio` #26 | Companion to platform #44 (Discover shared-first); see §8.2 |
| `essexfr-platform` #44 | Discover shared-first contract + mock/E2E regression; see §8.2 |
| `essexfr-platform` #45 | Live E2E aligns with Phase 4 unavailable controls (44 disabled) and `RIG_ORIGIN`; must not conflict with E's AI removal count changes |
| `static-page` #14 | Phase 2 shared Menubar/Footer adoption (§8.3) |
| `static-page` #15 | Same-domain `/maps/` and `/wills/` homepage links (PR #12 follow-up, UDS-9) |
| `collections` #18, #26 | Open with failing `integration-tests` / `tests-passed` at baseline; owner/implementer must resolve before any merge; not part of the listed pending set |

### 8.2 Discover shared-first contract (platform #44 + studio #26)

Verify the cross-repo contract end-to-end, not just per-repo CI:

- Contract doc `docs/discover-query-contract.md` matches both implementations.
- Member `GET /api/discover` uncursored first page includes items shared with
  the session (shared-with-me items have `publishedAt: null` and must not be
  pushed past page 1 by `published_at DESC NULLS LAST`); guest
  `GET /api/public/discover` contains public items only and never reads or
  forwards cookies.
- Cursor, total, facet counts and ordering remain contract-correct with mixed
  shared + public items; shared card displays “Shared with you” and tolerates
  null date; no private/shared item leaks to guest or other session.
- Real two-worker integration E2E: platform Worker + studio Worker + Neon dev
  with synthetic corpus (`node tools/e2e-discover.mjs --mode=integration`
  with safe env config; refuses before writes without it). Per-repo CI alone
  is not sufficient evidence of the cross-repo integration.
- Platform PR #44 mock/E2E scenarios and studio PR #26 DB tests
  (`tests/database/member-discover.test.ts`,
  `tests/database/discover-contract.test.ts`) pass on their exact heads, and
  the pair is tested together.

### 8.3 Phase 2 shared chrome (static-page #14, #15)

- Shared Menubar/Footer on all listed user-facing pages (Home, Library,
  Learning, Mysteries, Maps, Wills, Platform, Discover, My Research,
  Writing/Editor, Article Preview, Platform Article Reader); Admin/internal
  excluded.
- One canonical navigation config; PR #12 relative `/maps/` and `/wills/`
  targets preserved and tested (UDS-9); PR #15 ported to `main`.
- Real session state in Menubar (no fake login), real sign-out, env-correct
  URLs; no auth/session/cookie/DNS/route change without owner approval
  (UDS-10); Platform sidebar compatibility verified.
- static-page gates: `format:check`, `lint:css`, `typecheck`, `test`,
  `build`, `test:e2e` (Playwright desktop/tablet/mobile), visual verification
  at 1440×900 / 820×1180 / 390×844, Lighthouse if claimed.
- Phase 1–2 non-owner-gated gaps completed by E: README / Human Maintenance
  Guide / release verification checklist (ES-12, UDS-7); report owner actions
  needed (e.g. Phase 1 release change; pin updates to tag URL).

### 8.4 Canonical design-system merge and `v1.0.0` tag verification rules

The design-system pin currently references commit `2d772dba86dac0b93a123f2c0e770260beea6d7c`
(PR #1 head) and **no release tag exists yet** (baseline audit).

Before any `v1.0.0` tag or consumer pin switch:

1. Owner merges canonical PR #1 to `main` (QA never merges).
2. Read the **actual merge commit** (`gh pr view 1 --json state,mergedAt,mergeCommit`),
   not the PR head SHA. Fetch it and verify the checked-out source tree.
3. Recompute and verify at the merge commit: `dist/manifest.json` version
   `1.0.0`, `sourceRef` tree hash, manifest SHA-256, every artifact checksum,
   `npm run verify` (format:check, lint:css, test, check) passing.
4. Compare against consumer lock expectations (platform/collections:
   designSystemVersion `1.0.0`, manifestSha256
   `0e0eedca6e288217ce1212f4b820b6b1fc3abb3bac959a206d0b54767b9776cd`,
   sourceRef `1.0.0+tree.a84aca5f91bd8f964653c32af6755f2ac662044197bf04b805151ceb1e9b2e21`).
   If the merge commit tree differs (squash/rebase/main moved), regenerate
   and re-verify — never assume equality with the PR head.
5. Only after verification, create the immutable `v1.0.0` tag/release pointing
   at the verified commit (owner action; annotated/release tag; never move or
   recreate a published tag).
6. Then switch consumer CI/official-manifest URLs from the commit URL to
   `https://raw.githubusercontent.com/essex-family-research/essexfr-design-system/v1.0.0/dist/manifest.json`
   in dedicated, owner-approved consumer PRs; verify `design-system:check`
   passes in each consumer; rollback = revert the pin PR.
7. Confirm `git ls-remote --tags` and the GitHub release/tag both resolve to
   the verified commit before claiming the release exists.

Phase 1 status baseline: `docs/phase-one-validation-report.md` says Phase 1 is
**preview-ready, NOT released**; release
(`release-research-publishing-foundation`) is a separate owner-approved change.

### 8.5 Deployment workflow check before merge

For every PR and at Phase 10, inspect `.github/workflows/*` and Wrangler
configs in the diff:

- Preview workflows deploy **only** `wrangler.preview.jsonc`; no production
  route, custom domain, DNS or route change; no production credentials in PR
  workflows.
- Baseline preview configs: platform `essexfr-platform-preview` (`workers_dev`
  only), studio `editorial-studio-preview` (`workers_dev` only), static
  `static-page-preview` (existing preview-only custom domain
  `preview.essexfr.org`); collections has no preview Worker config (production
  deploy via Cloudflare Workers Builds after owner merge; Phase 10 QA is local
  + CI only for collections).
- Preview smoke checks `/health` → 200; no production deploy job exists in
  PR-triggered workflows (`pull_request_target` must not run untrusted PR
  code).
- Deployment-to-commit traceability (UDS-11): future workflows must record the
  source commit SHA in deployment metadata or a machine-readable deploy
  identifier. If metadata lacks a SHA, QA labels any commit linkage as
  **inferred** from timestamp/workflow, never as directly verified.
- `wrangler.preview.jsonc` must not gain a production route or custom domain
  without owner approval.

---

## 9. Full-regression matrix per repository

Run in each repository on the exact tested SHA (clean worktree/detached
checkout for Independent QA). Record command, exit code, counts and artifact
paths. Use `--frozen-lockfile` / `npm ci` as appropriate.

### 9.1 `essexfr-platform`

| Gate | Command | Pass criteria |
|---|---|---|
| Install | `pnpm install --frozen-lockfile` | exit 0 |
| Design-system pin | `node scripts/check-design-system.mjs --official-manifest <pinned manifest URL>` (current commit URL; tag URL after release) | exit 0, checksums match |
| Typecheck | `pnpm typecheck` | exit 0 |
| Unit | `pnpm test` (`vitest run`) | all PASS, 0 failed/skipped-unjustified |
| Build | `pnpm build` | exit 0 |
| Bundle dry-run | `pnpm exec wrangler deploy --dry-run --config wrangler.preview.jsonc` | exit 0, preview config only |
| Editor workspace E2E | `node tools/e2e-editor-workspace.mjs` | self-contained Chromium; ELC modes, no A4, no overflow, state preserved |
| Editor format E2E | `node tools/e2e-editor-format.mjs` | real Jodit commands, canonical autosave, icons, axe serious/critical = 0, unavailable controls honest, **no AI controls** |
| Editor live E2E | `node tools/e2e-editor.mjs` with `RIG_ORIGIN` (own port), `RIG_RECIPIENT_ID`, two engines, synthetic accounts provisioned outside script (Neon dev) | all tabs, supported controls work + persist, unavailable controls disabled with reason; counts match inventory |
| Discover mock E2E | `node tools/e2e-discover.mjs --mode=mock --engines=chromium,webkit` (add `firefox` where host supports) | 37 scenarios PASS; visual regression baselines reviewed; exit 0 |
| Discover integration E2E | `node tools/e2e-discover.mjs --mode=integration` with safe env config (real platform + studio Workers + Neon dev corpus) | exit 0, contract cross-repo verified |
| Security/regression | existing unit suites (CSP, sanitisation, auth, ownership, schema validation, public/private boundaries) | all PASS |
| Source standards | readable source check (one CSS declaration per line on touched files; no minified CSS; no new deps without notices) | review recorded |

Note: platform `package.json` has no separate `format`/`lint` scripts at
baseline (QG-1 formatting/lint check gap recorded in baseline audit; do not
add new violations; report gap).

### 9.2 `editorial-studio`

| Gate | Command | Pass criteria |
|---|---|---|
| Install | `pnpm install --frozen-lockfile` | exit 0 |
| Typecheck | `pnpm typecheck` | exit 0 |
| Unit | `pnpm test` (`vitest run`) | all PASS; DB tests skip only when `DATABASE_URL` absent |
| Build | `pnpm build` | exit 0 |
| Bundle dry-run | `pnpm exec wrangler deploy --dry-run --config wrangler.preview.jsonc` | exit 0, preview config only |
| DB integration (Neon **dev** only) | `pnpm test:db` (`vitest run tests/database --no-file-parallelism --testTimeout=60000`) with `DATABASE_URL` on approved dev host | all PASS, none skipped; verify host prefix `ep-soft-cherry-bfms3110` before running without printing DSN; use `p10qa_` fixtures; teardown test passes |
| Migration (if Phase 7) | apply on Neon dev; verify additive/idempotent + rollback plan exercised | no data loss; rollback documented and verified on dev |
| Discover companion E2E (PR #26 / Discover) | studio Discover E2E script added by PR #26 (`scripts/discover-e2e.mjs`) plus DB tests `tests/database/member-discover.test.ts`, `tests/database/discover-contract.test.ts` | all PASS on exact head |
| Security/regression | existing unit suites (auth, ownership, validation, rate limits, audit, schema) | all PASS |

Baseline note: studio CI does not run DB tests; Phase 10 must run them
explicitly on Neon dev. A code-level host guard for the dev prefix was not
found in scripts/tests during the baseline audit — QA must check the host
manually (without logging the DSN) and report this gap.

### 9.3 `static-page`

| Gate | Command | Pass criteria |
|---|---|---|
| Install | `pnpm install --frozen-lockfile` | exit 0 |
| Formatting | `pnpm format:check` | exit 0 |
| CSS lint | `pnpm lint:css` | exit 0 (no new suppressions) |
| Typecheck | `pnpm typecheck` | exit 0 |
| Unit | `pnpm test` | all PASS |
| Build | `pnpm build` | exit 0 |
| E2E | `pnpm test:e2e` (Playwright; Chromium/WebKit where configured) | all PASS; desktop 1440×900, tablet 820×1180, mobile 390×844; zero pixel diff for formatting-only work |
| Lighthouse (if claimed) | `pnpm test:lighthouse` | measured result recorded, no regression claim without Before/After |
| Design-system consistency | shared Menubar/Footer present on listed pages; canonical nav; PR #12 relative `/maps/` `/wills/` preserved | DOM + screenshot evidence |

### 9.4 `collections`

| Gate | Command | Pass criteria |
|---|---|---|
| Install | `npm ci` | exit 0 |
| Design-system pin | `npm run design-system:check` | exit 0 |
| Typecheck | `npm run typecheck` (`astro check`) | exit 0 |
| Unit | `npm run test:unit` | all PASS |
| Integration | `npm run test:integration` | all PASS (baseline failing on PR #18/#26 — must be fixed before merge) |
| E2E | `npm run test:e2e` | all PASS |
| Visual QA | CI `visual-qa` job / local Playwright | PASS; desktop/tablet/mobile |
| Build | `npm run build` | exit 0 |
| Bundle | `npm run bundle:validate` (`cf deploy --prebuilt --dry-run`) | exit 0 |
| OpenSpec | `npm run openspec:validate` | exit 0 |
| Policy | `npm run ci:policy` | exit 0 |
| CI aggregate | `CI / tests-passed` | PASS; required tests ran (PASS not NOT REQUIRED for affected scope) |
| Security | CI `security-audit`, `security-review`, `rollback-readiness` | PASS |

Collections has no preview Worker config in baseline; do not attempt preview
deployment. Follow its AGENTS.md: never modify other repos, never deploy
production, never run destructive rollback.

### 9.5 `essexfr-design-system` (canonical)

| Gate | Command | Pass criteria |
|---|---|---|
| Install | `npm ci --ignore-scripts` | exit 0 |
| Formatting | `npm run format:check` | exit 0 |
| CSS lint | `npm run lint:css` | exit 0 |
| Build | `npm run build` | exit 0 |
| Tests | `node --test build/tests/*.test.js` (or `npm test`) | all PASS |
| Canonical drift/manifest/checksum | `npm run check` | exit 0 |
| Full verify | `npm run verify` | exit 0 |
| Independent build / rollback / determinism | included in tests (`independent-build`, `rollback`, `generator-determinism`, `drift`, `version-checksum`) | all PASS |

After owner merge: execute the `v1.0.0` verification procedure in §8.4 before
any tag or consumer pin switch.

---

## 10. Cross-app browser, viewport, accessibility and consistency matrix

Applies to all user-facing surfaces: Home, Library, Learning, Mysteries, Maps,
Wills, Platform `/wall` + `/blog` + `/community` (Discover), My Research,
Writing/Editor, Article Preview, Platform Article Reader, shared chrome.

### 10.1 Browsers and viewports

- **Browsers**: Chromium and WebKit mandatory on every run; Firefox per QG-4
  wherever the host can launch it. If Firefox cannot launch on the QA host,
  record **BLOCKED** with the exact error and never report it as PASS or
  silently skip (baseline notes a host Firefox cache permission issue in
  Discover testing docs).
- **Viewports**: desktop 1440×900, tablet 834×1112, mobile 390×844. Also
  measure the ELC-1 tablet contract at 820px (752/776 limits) and confirm
  desktop/mobile limits (800/358, 1000/358, 1236/358; container ≤1280, 22px
  padding, 16px mobile); 360px optional for Discover overflow checks.

### 10.2 Per-page checks (every page × viewport × engine)

- **Accessibility**: axe-core (tags wcag2a/wcag2aa/wcag21a/wcag21aa/wcag22aa)
  serious + critical = **0**; keyboard operation, visible focus, accessible
  names, tooltips, landmarks, state semantics (`aria-expanded`, current,
  selected), 44px tap targets on mobile.
- **Console/network**: 0 unexpected JS errors, 0 uncaught page errors, 0
  unexpected failed HTTP requests (4xx/5xx); expected 401/403/404 for
  unauthorised/private/denied cases are verified intentionally and recorded.
- **Overflow**: page-level horizontal overflow = 0 at all three viewports;
  no clipped/off-viewport interactive elements; intentional scroll regions
  documented.
- **Shared chrome**: Menubar/Footer consistent; real session state (signed
  in / guest), real sign-out, environment-correct URLs; no fake login; no
  duplicate Menubar implementation.
- **Visual regression**: compare approved baselines; update only with
  documented reason and manual review (QG-4).
- **No production writes**: tests use synthetic Platform articles only;
  never write Learning/Mysteries content.

### 10.3 Icons

- Every rendered control references a valid registered icon ID; automated
  registry check passes; no missing/broken/clipped/CSP-blocked icons; painted
  size/stroke/alignment verified via DOM + rendered dimensions + computed
  styles + screenshot (not SVG presence alone); no emoji/Unicode glyph
  substitutes; no icon-caused layout shift.

### 10.4 Editor ribbon verification

- Every ribbon tab opens; tabs/groups/controls match `ribbon-inventory.ts`
  and the approved post-removal inventory; tooltips/accessible names correct;
  dropdowns open/close; contextual Picture/Table tabs match selection;
  active/selected state reflects editor/selection state (e.g. Bold inside
  bold text).
- Every supported control works for real and its effect persists across
  save → reload → preview → reader.
- Every unavailable/deferred control is either removed or visibly disabled
  with the honest reason; no placeholder-enabled control; no AI control of
  any kind.
- Record counts in the QA report after screening: total rows, real controls,
  unavailable controls, removed controls, AI controls (must be 0).

### 10.5 Editor / Preview / Reader consistency

- Same saved article viewed in Writing/Editor, Article Preview and Platform
  Article Reader at the same viewport and width mode matches the Editorial
  Layout Contract (ELC-1/ELC-2) within contract tolerance: paragraph/image/
  gallery/table/research-block geometry, fonts, colours, spacing, no
  element exceeding allowed container/width and no page overflow.
- Workspace mode switching preserves content, saved layout, selection, cursor
  and undo/redo history.
- Learning/Mysteries remain read-only references; no content sync pipeline
  from Platform to static-page.

---

## 11. Phase 10 full-regression sequence

1. Confirm all mandatory phase PRs have their own Independent QA approval on
   their exact final head SHA (QG-9); confirm Stream E removed AI controls.
2. Confirm owner merges (or approves integration branch). Record integrated
   tree SHA and mapping to constituent PR heads.
3. For each of the five repositories, run the §9 matrix on the exact
   integrated SHA; record evidence.
4. Run cross-app browser/viewport/axe/icon/consistency matrix (§10) on the
   real preview surfaces or local two-worker rig (Neon dev).
5. Run Discover shared-first integration E2E (§8.2) and Phase 5–8 functional
   E2E (persistence, collaboration, publishing, export).
6. Verify Phase 9 absence (§3) across all repos and rendered surfaces.
7. Verify deployment workflow check (§8.5), preview-only, pin/release status
   (§8.4).
8. Independent QA reviewer (independent of all implementation code) compiles
   findings, assigns severity, issues verdict on the exact tested SHA.
9. Fix cycle: Critical/High findings → fix on branch → new SHA → rerun all
   affected + full gates + QA. No post-QA commits.
10. Report to owner; owner approves merge/release. No production deploy
    without explicit owner approval.

---

## 12. Evidence requirements

For every gate and every PR, record:

- Repository, PR number, branch, **exact tested head SHA** (full 40-hex), base
  SHA, tested at timestamp (UTC), tester (independent QA identity).
- Exact command line and **exit code** for every gate; environment (Node/pnpm
  or npm versions, browser engine + version, viewport, worker origins/ports,
  Neon dev branch note — never the DSN or secrets).
- Test totals: PASS / FAIL / SKIPPED / NOT RUN / BLOCKED / FLAKY per suite,
  and counts of exercised ribbon controls/tabs/icons.
- CI run URL(s) and confirmation that CI ran on the exact tested SHA
  (`gh pr checks <n>`, `gh run list --commit <sha>`).
- Screenshots/traces for visual, responsive, axe, Editor/Preview/Reader
  comparison; workspace measurements (widths/padding/overflow) per viewport.
- Bundle/build sizes; Before/After measurements for any claimed performance
  change (ES-8).
- Findings list with severity, file:line, reproduction/evidence; verdict.
- Screenshots/logs stored under `docs/evidence/phase10/<repo>/pr-<n>-<sha8>/`
  (or equivalent artifact path outside git if large; link recorded in PR
  comment). Never commit secrets, DSNs, cookies or tokens; scrub logs.
- QA report posted as a PR comment (and, for Phase 10, a summary report),
  containing all fields required by QG-6: tested head SHA, button counts after
  screening, working buttons, icons checked/broken, remaining placeholders,
  test totals, build/visual/a11y/security results, QA verdict,
  screenshots/traces, Before/After evidence, workspace measurements and
  Editor/Preview/Reader comparison.
- Honest reporting: BLOCKED when environment prevents a required check (with
  root cause and what would unblock it); never write PASS for unrun tests;
  retries do not erase flakes (record flake and rerun the suite).

Suggested QA report comment template:

```markdown
## Independent QA — <repo> PR #<n>

- Tested head SHA: `<40-hex>` (base `<sha>`), verified unchanged at report time: yes/no
- CI on exact SHA: <run urls>, all required jobs PASS/skipped?
- Commands + exit codes: ...
- Tests: PASS n / FAIL n / SKIPPED n / NOT RUN n / BLOCKED n / FLAKY n
- Ribbon after screening: total n, real n, unavailable n, removed n, AI 0
- Icons: checked n, broken 0
- Build/bundle: ...
- Visual / axe (serious+critical=0) / overflow / console+HTTP errors: ...
- Workspace measurements (1440/834/390): ...
- Editor/Preview/Reader comparison: ...
- Before/After performance (if claimed): ...
- Findings: [severity] description (file:line, evidence)
- Verdict: PASS | PASS WITH FINDINGS | FAIL
```

---

## 13. Independent QA procedure (read-only reviewer)

1. **Independence check**: reviewer did not author or implement the PR or its
   commits and is not the coordinator who wrote the code. No peer/subagent can
   grant approval or waive a finding.
2. **Pin the exact head**: `gh pr view <n> --repo <r> --json
   headRefOid,headRefName,baseRefName,state,mergeable,url`; confirm OPEN and
   not merged; record full SHA.
3. **Review the diff** vs base: `gh pr diff <n>` or fetch
   `refs/pull/<n>/head` into a separate QA branch/worktree and run
   `git diff <base>...<head>`. Check: file ownership per CONTRACT, additive
   shared-file edits, new modules for new responsibilities, no cross-stream
   edits, no removed Phase 4 controls/tests, dependency justifications and
   `THIRD_PARTY_NOTICES.md`, schema compatibility, docs updated.
4. **Check CI on exact head**: `gh pr checks <n>` and `gh run list --commit
   <head>`; every required job PASS (not skipped/cancelled/older SHA). If the
   latest CI ran on an older SHA, treat as missing and rerun.
5. **Rerun targeted suites where feasible** on the exact SHA with QA's own
   ports/fixtures, Neon dev only, without modifying product code. Record
   commands/exit codes. Run at least the repo's typecheck/unit/build and the
   affected E2E/DB/browser suites.
6. **Test-weakening audit** of the diff (see §1.3).
7. **AI/Phase-9 absence** (§3) and **placeholder honesty** checks.
8. **Quality review** (QG-6): functionality, visuals, icons, states,
   persistence, responsive, a11y, security, readability (ES-3), architecture
   (ES-4), modules, dependencies (ES-9), duplication, CSS/tokens (ES-5),
   types/errors (ES-7), performance/bundle with Before/After if claimed
   (ES-8), docs (ES-12), test quality and coverage of acceptance criteria.
9. **Post report** as a PR comment (read-only; QA does not push commits and
   does not use GitHub “Approve” as a substitute for owner approval).
10. **Post-QA lock**: after a PASS verdict, re-verify the PR head is still the
    tested SHA. Any new commit invalidates the verdict → rerun gates + QA.
11. **Handoff**: report to owner/coordinator; owner decides merge. QA never
    merges, never pushes to `main`, never deploys.

### 13.1 Findings severity and verdict

| Severity | Examples | Blocking |
|---|---|---|
| Critical | Security/privacy/ownership breach, private data leak, data loss, AI/Phase-9 control present, fake-enabled control, mandatory gate failing, weakened test | Yes → FAIL |
| High | Required feature broken or not persisted, missing/incorrect icon on supported control, a11y serious/critical violation, Editor/Preview/Reader mismatch beyond contract, missing mandatory evidence, placeholder presented as complete | Yes → FAIL |
| Medium | Edge-case defect, incomplete reason text, doc/code mismatch, minor inconsistency, coverage gap | Fix or explicit owner acceptance recorded |
| Low / Nit | Cosmetic, naming, maintainability suggestion | Advisory |

Verdicts:

- **PASS** — all mandatory gates pass on the exact tested SHA; zero
  Critical/High/Medium open findings; evidence complete; AI absent.
- **PASS WITH FINDINGS** — zero Critical/High; Medium/Low findings listed
  with owner acceptance/deferral recorded; gates all pass. (Never used to
  waive a failing mandatory gate.)
- **FAIL** — any Critical/High finding, failed/missing mandatory gate,
  weakened test, unverified claim, or SHA mismatch. Returns to implementer;
  new SHA requires full rerun.

---

## 14. Mapping to Quality Gates

| Requirement | Plan coverage |
|---|---|
| QG-1 mandatory phase/full-regression gates | §1, §9, §11 |
| QG-2 ribbon and icon E2E | §3, §10.3, §10.4 |
| QG-3 functional E2E coverage | §4–§8, §9, §10.4 |
| QG-4 visual regression & cross-app consistency | §9 (static/collections/platform E2E), §10 |
| QG-5 accessibility and security regression | §9 (security suites), §10.2, §13.1 |
| QG-6 Independent QA on exact final SHA | §1.2, §12, §13 |
| QG-7 no test weakening / honest reporting | §1.3, §12, §13 |
| QG-8 Definition of Done | §11, §13.1 |
| QG-9 per-phase QA & dependencies | §1.1, §1.2; Phase 9 absence stricter per owner scope |

---

## 15. Known baseline blockers / owner actions (from baseline audit)

See `docs/phase10-baseline-audit.md` for full detail and SHAs.

1. **Implementation streams not yet committed**: platform worktrees
   `feat/phase5-editorial-layout`, `feat/phase6-references-genealogy`,
   `feat/phase7-collab-history`, `feat/phase8-publishing-export`,
   `fix/remove-phase9-ai-controls` were all at `origin/main` `a430c66` with 0
   commits ahead and no remote branches at audit time. Phase 10 cannot start
   full regression until streams report final heads.
2. **AI controls still on platform `main`**: 6 Phase 9 controls
   (`ai-assist`, `dictate`, `ai-review`, `transcribe`, `summarise`,
   `fact-check`) rendered as disabled `soon` controls; Stream E must remove
   them (inventory, render, script, icons, tests, E2E, docs) and update
   counts (baseline inventory 108 rows; 63 unique real acts; 44 unique soon
   acts; expect 102 rows/38 soon after removal — reconcile all assertions and
   PR #45 / E2E counts).
3. **Collections PR #18 / #26 failing CI** (`integration-tests`,
   `tests-passed`), both MERGEABLE/BEHIND. Not in the listed pending PR set
   but present; owner/implementer must resolve before any merge.
4. **Canonical design-system release not created**: PR #1 open
   (`2d772dba…`), no `v1.0.0` tag/release yet; platform CI manifest URL still
   points at the commit SHA. Owner merge + §8.4 verification required before
   any tag/pin switch.
5. **Studio DB tests absent from CI** and no code-level Neon dev host guard
   found in baseline scripts/tests: QA must verify `DATABASE_URL` host
   manually (never print DSN) and run `pnpm test:db` on Neon dev.
6. **Formatting/lint gate gap**: platform and studio `package.json`/CI have no
   formatter/linter scripts (QG-1 lists formatting check and lint); record as
   a standards gap for owner/coordinator; do not introduce new violations.
7. **Browser matrix**: Chromium + WebKit mandatory; Firefox availability on
   the QA host must be verified; if unavailable, record BLOCKED (never silent
   skip).
8. **OpenSpec wording vs owner scope**: QG-9 says Phase 9 optional; owner
   decision abolishes Phase 9. Coordinator should record/sync the OpenSpec
   wording; QA applies the stricter abolition gate.
9. **Static-page baseline pin**: static-page `main` at audit had no
   design-system lock/generated artifacts yet (PR #14 adds the pin/docs);
   verify pin and canonical tag URL after Phase 1–2 merge.
10. **No preview Worker for collections**: collections QA runs local + CI;
    never attempt preview or production deploy.

# Tasks

Status: planning draft. Tasks 2–7 are blocked until task 1.4 records Michael's approval of the six proposed defaults and both backend owners accept the frozen contract. S = one focused session; M = two or three focused sessions. Paths are exclusive write ownership, not assertions that files already exist.

## 1. Contract freeze and inventory (integration owner; prerequisite)

- [ ] 1.1 [S] Inventory v26 in `docs/admin-mockup-inventory.md`, classify each element as visual/product/simulation, enumerate tooltip instances by rendered state and breakpoints; verify against HTML/CSS/JS and screenshots at 1440/700/390/360px.
- [ ] 1.2 [M] Publish typed v1 request/response/error schemas and fixtures for platform, `editorial-studio` and collections under this master OpenSpec change; verify both backend owners sign off the same revision and contract tests consume fixtures.
- [ ] 1.3 [S] Resolve the six gates in `design.md` §4a plus guest metadata, first Admin bootstrap, exports and Muse token scope with Michael; verify a written decision and owner for each, with no `pending` field in the frozen contract.
- [ ] 1.4 [S] Record Michael's contract approval and collections/editorial-studio acceptance in the planning evidence; verify exact commit IDs and contract version are recorded before assigning code lanes.

## 2. Shell/sidebar lane (`essexfr-platform` only)

- [ ] 2.1 [S] Adapt `src/dashboard/shell.ts`, `shell-css.ts`, `shell-script.ts` and `types.ts` to the frozen Admin nav and v26 sidebar states; verify Discover, My research, Write and profile destinations still work in shared-sidebar tests.
- [ ] 2.2 [M] Build `src/admin/console/*` frame, Overview and shared tooltip/drawer/dialog/toast primitives against frozen DTOs; verify no sample values or success toast before server confirmation.
- [ ] 2.3 [S] Check keyboard, focus, reduced motion and responsive screenshots for shell and Admin frame, and update inventory evidence; verify 1440/700/390/360px without horizontal overflow.

## 3. Wills/Maps lane (platform UI; collections team owns backend in separate repo)

- [ ] 3.1 [S] Build typed platform client and shared list in `src/admin/catalogue/*` against frozen collections fixtures; verify search/filter/pagination/status and error-state tests with no local authoritative copy.
- [ ] 3.2 [M] Build Wills and Maps drawers with the exact field sets in `admin-catalogue/spec.md`, private upload state and draft/publish flows; verify save/reload, 409, 413, 429 and partial-upload behavior against contract tests.
- [ ] 3.3 [S] Add catalogue CSV/JSON export controls and guest-metadata boundary checks in catalogue tests; verify exports use real authorized records and guests cannot read drafts/files.
- [ ] 3.4 [M] Collections team implements its own Admin API, protected media and Maps page in the collections repo; verify its contract suite, rights, revoke/cache and upload fixtures pass before platform integration.

## 4. Blog/review lane (platform UI; `editorial-studio` owns backend)

- [ ] 4.1 [S] Build typed Blog/review client and list UI in `src/admin/publishing/*`; verify real pagination, review count consistency, loading/unavailable and 409 states against fixtures.
- [ ] 4.2 [M] Build article drawer limited to Title, Summary, Category, Featured and two thumbnails, plus publish/unpublish/delete confirmation; verify persistence and Discover projection tests.
- [ ] 4.3 [M] Build review decisions and auto-publish switches from frozen policy, with Edit first opening the target editor; verify Muse-origin self-approval is rejected by backend contract tests.
- [ ] 4.4 [S] Add Blog/review CSV/JSON export UI and lane screenshot/inventory evidence; verify exports work while Muse is idle and no fake cards ship.
- [ ] 4.5 [M] `editorial-studio` team implements Blog/review/auto-publish/activity routes, migration and audit in its repo; verify eligibility pass/hold, scope, revocation, stale presence and export tests.

## 5. Admin access/rights lane (platform UI; `editorial-studio` owns backend)

- [ ] 5.1 [S] Build access list and invite UI in `src/admin/access/*` from real DTOs; verify Admin/Editor display only, pending/revoked/error states and Editor denial.
- [ ] 5.2 [M] Build grant edit/revoke interactions for humans and Muse; verify server-side revocation, no self-change, retained MEMBER access and no optimistic success.
- [ ] 5.3 [M] `editorial-studio` team implements overlay grants, invite lifecycle and service-actor scopes in its repo; verify unauthorized requests, Muse self-action denial, replay/expiry and audit tests.
- [ ] 5.4 [M] Prepare separate OWNER→Admin compatibility and real-first-Admin bootstrap plan in master OpenSpec; verify non-production backfill, dual-read, rollback and synthetic-account exclusion evidence before any production action.

## 6. Integration lane (exclusive common-file owner)

- [ ] 6.1 [M] Wire frozen routes/proxies in `src/app.ts` and shared exports only after lane PRs are ready; verify same-origin session, CSRF, backend authorization and no direct browser service credential.
- [ ] 6.2 [M] Run cross-repo contract and end-to-end preview flows, including unavailable backend, conflict, revocation, publish/hold, export and Muse idle; verify evidence references exact revisions.
- [ ] 6.3 [M] Compare every inventory item and screenshots at 1440/700/390/360px across Admin, Discover, My research and Write; verify keyboard/focus, reduced motion, no overflow and no unresolved acceptance row.
- [ ] 6.4 [S] Run `pnpm typecheck`, `pnpm test`, `pnpm build` before any push; verify results and any limitations in the Vietnamese handoff report. Keep preview configuration without production route/domain.

## Workflow follow-up

- Michael reviews the frozen contract and integrated preview before assigning small models or approving a merge/production change.
- Archive this change only after the implementation and review requirements are satisfied.

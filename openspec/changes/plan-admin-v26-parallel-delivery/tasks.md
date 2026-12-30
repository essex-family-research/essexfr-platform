# Tasks

Status: planning draft. Michael approved the six defaults in design §4a. Tasks 2–6 remain blocked until task 1.4 records backend-owner acceptance of the frozen contract. S = one focused session; M = two or three focused sessions. Paths name the owning repo and area; backend teams may refine their exact filenames locally without changing master requirements.

## 1. Contract freeze and inventory (integration owner; prerequisite)

- [ ] 1.1 [S] Inventory v26 in `docs/admin-mockup-inventory.md`, classify each element as visual/product/simulation, enumerate tooltip instances by rendered state and breakpoints; verify against HTML/CSS/JS and screenshots at 1440/700/390/360px.
- [ ] 1.2 [M] Publish typed v1 request/response/error schemas and fixtures for platform, `editorial-studio` and collections under this master OpenSpec change; verify both backend owners sign off the same revision and contract tests consume fixtures.
- [x] 1.3 [S] Record Michael's approval of all six defaults in `design.md` §4a and his guest metadata clarification; verify the decisions appear in design and `admin-catalogue/spec.md`. Bootstrap, export and Muse scope remain as stated in specs, subject to final contract approval.
- [ ] 1.4 [S] Record Michael's final contract approval and collections/editorial-studio acceptance in the planning evidence; verify exact commit IDs and contract version are recorded before assigning code lanes.

## 2. Shell/sidebar lane (`essexfr-platform` only)

- [ ] 2.1 [S] Adapt `src/dashboard/shell.ts`, `shell-css.ts`, `shell-script.ts` and `types.ts` to the frozen Admin nav and v26 sidebar states; verify Discover, My research, Write and profile destinations still work in shared-sidebar tests.
- [ ] 2.2 [M] Build `src/admin/console/*` frame, Overview and shared tooltip/drawer/dialog/toast primitives against frozen DTOs; verify no sample values or success toast before server confirmation.
- [ ] 2.3 [S] Check keyboard, focus, reduced motion and responsive screenshots for shell and Admin frame, and update inventory evidence; verify 1440/700/390/360px without horizontal overflow.

## 3. Wills/Maps lane (platform UI; collections team owns backend in separate repo)

- [ ] 3.1 [S] Build typed platform client and shared list in `src/admin/catalogue/*` against frozen collections fixtures; verify search/filter/pagination/status and error-state tests with no local authoritative copy.
- [ ] 3.2 [M] Build Wills and Maps drawers with the exact field sets in `admin-catalogue/spec.md`, private upload state and draft/publish flows; verify save/reload, 409, 413, 429 and partial-upload behavior against contract tests.
- [ ] 3.3 [S] Add catalogue CSV/JSON export controls and guest-metadata boundary checks in catalogue tests; verify exports use real authorized records, guests see published metadata, View/Download are unavailable, and drafts/files stay protected.
- [ ] 3.4 [S] Collections repo `src/lib/wills/contracts.ts` and new maps/admin contract modules: implement frozen DTO, validation and error shapes; verify shared contract fixtures pass.
- [ ] 3.5 [M] Collections repo `src/lib/wills/server/*` and new maps server modules: implement versioned list/search/filter and guest-published-metadata reads; verify pagination, hidden drafts and direct file denial tests.
- [ ] 3.6 [M] Collections repo `src/pages/api/admin/wills/*` and `src/pages/api/admin/maps/*`: implement authorized create/update/status/soft-delete with version checks; verify 401/403/409 and audit/rollback tests.
- [ ] 3.7 [M] Collections repo private media/API modules: implement staged upload, checksum completion, limits, retry and partial cleanup; verify 413/429, private-before-complete and orphan cleanup fixtures.
- [ ] 3.8 [S] Collections repo `src/pages/maps.astro` and related UI: deliver Maps catalogue against real API; verify guest metadata is visible while View/Download are unavailable and member access works.
- [ ] 3.9 [S] Collections repo export/API tests: deliver CSV/JSON and revoke/cache checks; verify authoritative rows export without file bytes and unpublished files cannot be read.

## 4. Blog/review lane (platform UI; `editorial-studio` owns backend)

- [ ] 4.1 [S] Build typed Blog/review client and list UI in `src/admin/publishing/*`; verify real pagination, review count consistency, loading/unavailable and 409 states against fixtures.
- [ ] 4.2 [M] Build article drawer limited to Title, Summary, Category, Featured and two thumbnails, plus publish/unpublish/delete confirmation; verify persistence and Discover projection tests.
- [ ] 4.3 [M] Build review decisions and auto-publish switches from frozen policy, with Edit first opening the target editor; verify Muse-origin self-approval is rejected by backend contract tests.
- [ ] 4.4 [S] Add Blog/review CSV/JSON export UI and lane screenshot/inventory evidence; verify exports work while Muse is idle and no fake cards ship.
- [ ] 4.5 [S] `editorial-studio` repo `src/research/*` and migration area: define Blog/review/auto-publish DTOs, status transitions and audit schema from frozen fixtures; verify migration up/down on a dev database.
- [ ] 4.6 [M] `editorial-studio` repo Blog Admin routes: implement list, metadata edit, publish/unpublish and soft-delete; verify Title/Summary/Category/Featured/two thumbnails persist and Discover projection revokes correctly.
- [ ] 4.7 [M] `editorial-studio` repo review routes: implement paginated held items and idempotent approve/reject; verify conflict, evidence, audit and Muse self-approval denial tests.
- [ ] 4.8 [M] `editorial-studio` repo publishing policy: implement durable per-category switches and eligibility pass/hold, with narrow Muse scope; verify off/unknown/conflict routes to review and draft-only token cannot auto-publish.
- [ ] 4.9 [S] `editorial-studio` repo activity API: emit accepted-work events and derive 5-minute Muse presence without keepalive; verify active/idle/unknown and last-activity tests.
- [ ] 4.10 [S] `editorial-studio` repo export API: deliver authorized Blog/review CSV/JSON; verify no file bytes, credentials or hidden source text and output works while Muse is idle.

## 5. Admin access/rights lane (platform UI; `editorial-studio` owns backend)

- [ ] 5.1 [S] Build access list and invite UI in `src/admin/access/*` from real DTOs; verify Admin/Editor display only, pending/revoked/error states and Editor denial.
- [ ] 5.2 [M] Build grant edit/revoke interactions for humans and Muse; verify server-side revocation, no self-change, retained MEMBER access and no optimistic success.
- [ ] 5.3 [M] `editorial-studio` repo `db/migrations/*` and `src/wall/session.ts`: add management-grant overlay with MEMBER retained; verify migration up/down and OWNER dual-read tests on dev data.
- [ ] 5.4 [S] `editorial-studio` repo `src/wall/*` access API: expose Admin/Editor grant DTO and enforce server-side role matrix; verify MEMBER and Editor forbidden cases.
- [ ] 5.5 [M] `editorial-studio` repo invite API/email flow: implement expiring single-use link, email verification, member linking and pending revoke; verify replay/expiry/delivery failure tests.
- [ ] 5.6 [S] `editorial-studio` repo grant mutation API: implement human and Muse edit/revoke with audit; verify immediate denial after revoke, retained MEMBER account and no self-change.
- [ ] 5.7 [S] `editorial-studio` repo `src/research/routes.ts` token checks: provision separate narrow Muse auto-publish capability; verify existing draft token remains draft-only and revoked grant blocks use.
- [ ] 5.8 [M] Prepare separate OWNER→Admin compatibility and real-first-Admin bootstrap plan in master OpenSpec, grounded in `editorial-studio/scripts/owner-bootstrap.mjs`; verify non-production backfill, dual-read, rollback and synthetic-account exclusion evidence before any production action.

## 6. Integration lane (exclusive common-file owner)

- [ ] 6.1 [M] Wire frozen routes/proxies in `src/app.ts` and shared exports only after lane PRs are ready; verify same-origin session, CSRF, backend authorization and no direct browser service credential.
- [ ] 6.2 [M] Run cross-repo contract and end-to-end preview flows, including unavailable backend, conflict, revocation, publish/hold, export and Muse idle; verify evidence references exact revisions.
- [ ] 6.3 [M] Compare every inventory item and screenshots at 1440/700/390/360px across Admin, Discover, My research and Write; verify keyboard/focus, reduced motion, no overflow and no unresolved acceptance row.
- [ ] 6.4 [S] Run `pnpm typecheck`, `pnpm test`, `pnpm build` before any push; verify results and any limitations in the Vietnamese handoff report. Keep preview configuration without production route/domain.

## Workflow follow-up

- Michael reviews the frozen contract and integrated preview before assigning small models or approving a merge/production change.
- Archive this change only after the implementation and review requirements are satisfied.

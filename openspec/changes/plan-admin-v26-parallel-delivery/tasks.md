# Tasks

Contract v1 frozen at platform `d070aa4` on 2026-12-29 (collections SIGN-OFF `f98700e`, studio SIGN-OFF `d070aa4`, Michael approved task 1.5). S = one focused session; M = two or three. Every task owns the named path for its duration; any additional common file needs the integrator. Dependencies are explicit. Code tasks 2–6 cannot be assigned before 1.5. Studio migration numbers 0025–0031 are **tentative reservations**, not assigned files: check studio HEAD and rebase the sequence before assigning any migration owner. No two concurrent tasks edit one file. Studio `src/app.ts` and `src/editor/routes.ts` belong only to integration task 6.1; platform `src/app.ts` only to 6.2.

## 1. Master contract and freeze gate (platform OpenSpec owner)

- [x] 1.1 [S] Inventory v26 in `docs/admin-mockup-inventory.md` by visual/product/simulation, responsive states and rendered tooltip instances; verify HTML/CSS/JS and 1440/700/390/360px screenshots.
- [x] 1.2 [M] Complete synthetic fixture cases under this change for all required IDs and route groups, including success, error and competing-update patterns; verify JSON parsing, unique IDs, required-ID coverage and response envelopes locally. Backend conformance remains task 1.5.
- [x] 1.3 [S] Compare studio and collections HEAD with design v1, including existing public Wills routes, SQL OWNER checks, migration numbering and media limits; verify a written diff/reconciliation record in this change. Evidence: collections SIGN-OFF `f98700e` and studio SIGN-OFF `d070aa4` against this design (2026-12-29).
- [x] 1.4 [S] Record Michael's six approved defaults and guest published-metadata rule; verify design §4a and catalogue spec contain them.
- [x] 1.5 [S] Freeze only after editorial-studio and collections confirm the **same platform commit plus complete fixture set** and Michael approves the supplemented v1; verify all three acknowledgements, commit IDs and no unresolved contract mismatch. Until then assign no code lane. Done 2026-12-29: frozen at `d070aa4`; collections SIGN-OFF `f98700e`, studio SIGN-OFF `d070aa4`, Michael approved.

## 2. Platform shell and UI (after 1.5)

- [x] 2.1 [M; owns platform `src/dashboard/shell.ts`, `shell-css.ts`, `shell-script.ts`, `types.ts`; depends 1.5] Render shared v26 sidebar and effective grant without changing Discover/My research/Write/profile behavior; verify existing shared-sidebar tests and desktop/mobile screenshots.
- [x] 2.2 [M; owns platform `src/admin/console/*`; depends 2.1] Implement Overview, shared dialog/drawer/tooltip/toast components from real v1 DTOs; verify count null/unavailable, Muse IDLE/UNKNOWN and no false success.
- [x] 2.3 [M; owns platform `src/admin/catalogue/*`; depends 1.5] Implement one Wills/Maps list, exact drawers, upload states and export controls; verify v1 fixtures, stale 409, oversized 413, visible guest View/Download controls that invite Community sign-in or registration and return to the exact record, and Maps blurred preview versus placeholder without guest zoom.
- [x] 2.4 [M; owns platform `src/admin/publishing/*`; depends 1.5] Implement Blog six-field working-copy editor, review and switches with actual server responses; verify pending live edits, Edit first, Admin-only switch and same-key retries.
- [x] 2.5 [M; owns platform `src/admin/access/*`; depends 1.5] Implement grants/invites and Muse row; verify Admin/Editor-only UI, revoked/expired states and no optimistic success.

## 3. Collections backend and Maps page (collections repo; after 1.5)

- [ ] 3.1 [S; owns collections `src/lib/admin/contracts.ts`; depends 1.5] Implement v1 DTO/validator/error mapping and consume shared fixtures; verify 400/422/409/413/429/503 shapes.
- [ ] 3.2 [M; owns collections `src/lib/admin/records.ts`; depends 3.1] Implement versioned Wills/Maps repository and status/tombstone transitions; verify stale If-Match, same-key replay, guest hidden drafts and revocation tests.
- [ ] 3.3 [M; owns collections `src/lib/admin/uploads.ts`; depends 3.1] Implement private staged upload/complete, checksum and expiry cleanup; verify 25 MiB/file, 100 MiB/record, 413, 429, idempotent retry and no partial public file.
- [ ] 3.4 [S; owns collections `src/lib/admin/eligibility.ts`; depends 3.2,3.3] Evaluate versioned Wills/Maps PASS/HOLD for studio and recheck on publish; verify policy-version mismatch, stale/expired verdict and unavailable → hold.
- [ ] 3.5 [M; owns collections `src/pages/api/admin/wills/*`; depends 3.1,3.2,3.3,3.4] Wire Wills CRUD/status/uploads/export endpoints; verify contract suite including manager assertion and direct file denial.
- [ ] 3.6 [M; owns collections `src/pages/api/admin/maps/*`; depends 3.1,3.2,3.3,3.4] Wire Maps CRUD/status/uploads/export endpoints; verify contract suite, rights and revoke/cache behavior.
- [ ] 3.7 [S; owns collections public Wills/Maps list and detail metadata route files, excluding `src/pages/api/public/maps/[id]/blurred-preview.ts`; depends 3.2] Reconcile existing public Wills routes and add published metadata read without file URLs; verify guests see metadata and direct View/Download file requests deny them.
- [ ] 3.8 [M; owns collections `src/pages/maps.astro` and Maps page style/client; depends 3.7,3.11] Build Maps page with real public DTOs; verify guest/member screenshots, visible View/Download sign-in return to the exact Map, eligible blurred preview click without zoom, and rights-unknown placeholder.
- [ ] 3.9 [S; owns collections Admin route registration only; depends 3.5,3.6,3.7,3.11] Integrate disjoint route files and run collections contract/CI gates; verify same master fixture revision and no overlapping route.
- [ ] 3.10 [M; owns collections `src/lib/admin/operations.ts` and `src/pages/api/admin/operations/*`; depends 3.1,3.2] Persist studio review operation ID and expose POST/GET lookup with same-ID replay; verify applied-then-timeout, 503 ambiguity, payload mismatch 409 and no double transition. This protocol needs collections signoff before task 1.5.
- [ ] 3.11 [M; owns collections `src/lib/admin/blurred-preview.ts` and `src/pages/api/public/maps/[id]/blurred-preview.ts`; depends 3.2] Generate an approximately 320px strongly blurred Map derivative on the server only with evidenced public display rights; serve it from a separate public route with no original URL or recoverable detail, return 404/no bytes for uncertain rights, and verify original file routes still deny guests using shared fixtures.

## 4. Studio Blog/review/policy backend (editorial-studio repo; after 1.5)

- [ ] 4.1 [S; owns studio `src/admin/v1-contract.ts`; depends 1.5] Implement DTO/validation/error/idempotency utilities and consume shared studio fixtures; verify current 422 semantics and ETag/Retry-After mapping.
- [ ] 4.2 [M; owns studio new migration `0027_admin_blog_metadata.*.sql`; depends 5.1,5.2] Add Featured and second card image fields through working/revision/public SQL projection without editing applied 0023; verify up/down, 40-character publish checklist, gallery canonicalization and immutable revision tests on dev DB.
- [ ] 4.3 [S; owns studio new migration `0029_admin_held_queue.*.sql`; depends 5.3] Add held-item state/version/target/origin distinct from `editorial.review`; verify unique decision and concurrent lock tests on dev DB.
- [ ] 4.4 [S; owns studio new migration `0030_admin_policy_activity.*.sql`; depends 4.3] Add durable switches and accepted-work activity timestamps; verify up/down and no fake heartbeat.
- [ ] 4.5 [M; owns studio `src/admin/article-store.ts`; depends 4.1,4.2,5.3] Implement six-field working-copy update, new immutable revision and public transition; verify short draft summary saves, publish below 40 returns 422 checklist, live edits stay private and unpublish revokes.
- [ ] 4.6 [M; owns studio `src/admin/article-routes.ts`; depends 4.5,5.5] Expose list/get/patch/publish/unpublish/soft-delete; verify 422 checklist details, 409 versions, scoped authorization and success envelope.
- [ ] 4.7 [M; owns studio `src/admin/review-store.ts`; depends 4.1,4.3,5.3,5.5] Implement studio-local held claim/decision state and durable operation ID without cross-repo atomic claim; verify OPEN→PROCESSING/UNCERTAIN, version conflict and Muse self-approval denial.
- [ ] 4.8 [S; owns studio `src/admin/review-routes.ts`; depends 4.7,4.11] Expose held list/get/approve/reject; verify safe evidence, editorTarget, 202/503 uncertainty and no false APPROVED.
- [ ] 4.9 [M; owns studio `src/admin/policy.ts` and token seam `src/research/routes.ts`; depends 4.4,5.4,5.5] Implement Blog eligibility, three switches, narrow Muse auto-publish scope and collections verdict orchestration in one owner lane; verify off/unknown/503/expired verdict hold and draft-only token denied.
- [ ] 4.10 [S; owns studio `src/admin/activity-routes.ts`; depends 4.4,5.5] Expose real audit activity and 5-minute Muse WORKING/IDLE/UNKNOWN; verify stale/telemetry-failure tests without polling.
- [ ] 4.11 [M; owns studio `src/admin/review-reconcile.ts`; depends 4.7,3.10] Call collections operations POST/GET with one durable ID, bounded retry and uncertain-state recovery; verify applied-then-503 and no duplicate publication or false target-unchanged claim.
- [ ] 4.12 [S; owns studio `src/admin/exports.ts`; depends 4.5,4.7,5.3] Implement Blog/review CSV/JSON exports; verify exact columns, row bounds, formula escaping, no hidden source/file/credential and Editor authorization.

## 5. Studio grants/invite/audit backend (editorial-studio repo; after 1.5)

- [ ] 5.1 [S; owns studio new migration `0025_admin_grants_actor.*.sql`; depends 1.5] Add separate human/Muse grant and actor identity, retaining MEMBER/OWNER role rows; verify up/down, unique active grant and no synthetic account on dev DB.
- [ ] 5.2 [S; owns studio new migration `0026_admin_invites.*.sql`; depends 5.1] Add hashed single-use 72-hour invites and pending email uniqueness; verify expiry/replay/revoke and down migration on dev DB.
- [ ] 5.3 [M; owns studio new migration `0028_admin_authorization.*.sql` and `src/admin/grant-store.ts`; depends 5.1,4.2] Implement scoped management dual-read for Admin/Editor and legacy OWNER in new SQL/TS authorizers, without editing 0023 or broadening legacy self-owned article access; verify new Admin succeeds on management routes and foreign author IDs remain denied on old routes.
- [ ] 5.4 [M; owns studio `src/admin/grant-routes.ts`; depends 5.3,5.5] Expose access/grant edit/revoke and internal current-grant authorize endpoint with binding signature, fixed AdminAction, nonce and per-request grant check; verify 401/403/replay/503, immediate revoke, last Admin protection and MEMBER retention.
- [ ] 5.5 [S; owns studio new migration `0031_admin_audit_outcome.*.sql`; depends 4.4] Add audit actor kind and outcome, preserve append-only history; verify USER/MUSE success/denied rows and no token/body leakage on dev DB.
- [ ] 5.6 [M; owns studio `src/admin/invites.ts`; depends 5.2,5.3,5.5] Implement invite/revoke/accept and changed-email verification state; verify duplicate email, delivery failure leaves no active invite, existing MEMBER linking and one-time consumption.
- [ ] 5.7 [M; owns studio `src/wall/session.ts` and new `src/admin/authorization.ts`; depends 5.3] Add scoped management dual-read without broadening `resolveOwner`; inspect `owner.ts`, `setup.ts`, `profile.ts`, research/editor routes as read-only inputs; verify self-owned, owner-global and new Admin route matrices separately, including SQL denial of foreign author IDs.
- [ ] 5.9 [M; owns studio `tests/database/admin-compatibility.test.ts`; depends 5.3,5.7] On a non-production database test dual-read, proposed backfill, OWNER self-route isolation, new Admin authorization, deny and rollback; save redacted evidence. Do not bootstrap a real account or touch production.
- [ ] 5.8 [S; owns master OpenSpec compatibility artifact only; depends 5.9] Record OWNER→Admin plan using 5.9's separate dev evidence and an explicit rollback; state that Michael's verified MEMBER row in the current database is **chưa kiểm chứng** and `owner-bootstrap.mjs` alone does not create MEMBER/Admin. Real bootstrap and cutover each require separate approval.

## 6. Integration and verification (single integrator per repo; after lane outputs)

- [ ] 6.6 [M; owns studio `src/discovery/discover.ts`, `src/public/routes.ts` and their tests; depends 4.2,4.5] Integrate Featured-first Discover ordering and canonical cover/second-image projection for both public read paths; verify absent/reordered cover, one-image fallback and stable tie breaks with actual projection fixtures.
- [ ] 6.1 [M; owns studio `src/app.ts` and `src/editor/routes.ts` registration/compatibility only; depends 4.6,4.8,4.9,4.10,4.12,5.4,5.6,5.7,6.6] Register Admin routes and finish OWNER route inventory; verify legacy owner/member/editor behavior and contract fixtures. No earlier task edits either file.
- [x] 6.2 [S; owns platform `src/app.ts` and Admin proxy; depends 2.1–2.5,3.9,6.1] Wire same-origin routes to each owner, preserving 422/ETag/Retry-After and no browser service secret; verify proxy tests. Done on feat/admin-v26-ui: /admin page + studio/collections proxy (assertion config ADMIN_ASSERTION_HMAC_SECRET required, else truthful 503); cross-repo preview flows remain 6.3.
- [ ] 6.3 [M; owns integration evidence in this change; depends 6.2] Run cross-repo preview flows for permissions, 409, 413, 429, 503, held decisions, public projection, export and Muse presence; verify exact commits and fixture IDs.
- [ ] 6.4 [M; owns integration screenshots/inventory; depends 6.2] Compare all v26 inventory rows at 1440/700/390/360px across Admin, Discover, My research and Write; verify focus, reduced motion, no overflow and no unresolved row.
- [ ] 6.5 [S; owns platform handoff report; depends 6.3,6.4] Run `pnpm typecheck`, `pnpm test`, `pnpm build` before any implementation push; report real results and limitations, keeping preview config free of production routes/domains.

## Workflow follow-up

- Michael separately approves production migration, first real Admin bootstrap/grant change, enabling switches, deploy and merge.
- Archive after implementation and review requirements are satisfied.

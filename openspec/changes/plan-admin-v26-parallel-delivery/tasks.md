# Tasks

Planning only. The v1 contract is not frozen. S = one focused session; M = two or three. Every task owns the named path for its duration; any additional common file needs the integrator. Dependencies are explicit. Code tasks 2–6 cannot be assigned before 1.5. Migration numbers below are reservations after studio 0024 as inspected; integration must confirm HEAD has not taken them before assignment.

## 1. Master contract and freeze gate (platform OpenSpec owner)

- [ ] 1.1 [S] Inventory v26 in `docs/admin-mockup-inventory.md` by visual/product/simulation, responsive states and rendered tooltip instances; verify HTML/CSS/JS and 1440/700/390/360px screenshots.
- [ ] 1.2 [S] Complete fixture JSON under this change for every ID in design Contract v1, using the two checked-in sample fixture files as shape; verify JSON parses and each declared endpoint has success, authorization/validation and conflict cases.
- [ ] 1.3 [S] Compare studio and collections HEAD with design v1, including existing public Wills routes, SQL OWNER checks, migration numbering and media limits; verify a written diff/reconciliation record in this change.
- [x] 1.4 [S] Record Michael's six approved defaults and guest published-metadata rule; verify design §4a and catalogue spec contain them.
- [ ] 1.5 [S] Freeze only after editorial-studio and collections confirm the **same platform commit plus complete fixture set** and Michael approves the supplemented v1; verify all three acknowledgements, commit IDs and no unresolved contract mismatch. Until then assign no code lane.

## 2. Platform shell and UI (after 1.5)

- [ ] 2.1 [M; owns platform `src/dashboard/shell.ts`, `shell-css.ts`, `shell-script.ts`, `types.ts`; depends 1.5] Render shared v26 sidebar and effective grant without changing Discover/My research/Write/profile behavior; verify existing shared-sidebar tests and desktop/mobile screenshots.
- [ ] 2.2 [M; owns platform `src/admin/console/*`; depends 2.1] Implement Overview, shared dialog/drawer/tooltip/toast components from real v1 DTOs; verify count null/unavailable, Muse IDLE/UNKNOWN and no false success.
- [ ] 2.3 [M; owns platform `src/admin/catalogue/*`; depends 1.5] Implement one Wills/Maps list, exact drawers, upload states and export controls; verify v1 fixtures, stale 409, oversized 413, guest metadata with disabled View/Download.
- [ ] 2.4 [M; owns platform `src/admin/publishing/*`; depends 1.5] Implement Blog six-field working-copy editor, review and switches with actual server responses; verify pending live edits, Edit first, Admin-only switch and same-key retries.
- [ ] 2.5 [M; owns platform `src/admin/access/*`; depends 1.5] Implement grants/invites and Muse row; verify Admin/Editor-only UI, revoked/expired states and no optimistic success.

## 3. Collections backend and Maps page (collections repo; after 1.5)

- [ ] 3.1 [S; owns collections `src/lib/admin/contracts.ts`; depends 1.5] Implement v1 DTO/validator/error mapping and consume shared fixtures; verify 400/422/409/413/429/503 shapes.
- [ ] 3.2 [M; owns collections `src/lib/admin/records.ts`; depends 3.1] Implement versioned Wills/Maps repository and status/tombstone transitions; verify stale If-Match, same-key replay, guest hidden drafts and revocation tests.
- [ ] 3.3 [M; owns collections `src/lib/admin/uploads.ts`; depends 3.1] Implement private staged upload/complete, checksum and expiry cleanup; verify 25 MiB/file, 100 MiB/record, 413, 429, idempotent retry and no partial public file.
- [ ] 3.4 [S; owns collections `src/lib/admin/eligibility.ts`; depends 3.2,3.3] Evaluate versioned Wills/Maps PASS/HOLD for studio and recheck on publish; verify policy-version mismatch, stale/expired verdict and unavailable → hold.
- [ ] 3.5 [M; owns collections `src/pages/api/admin/wills/*`; depends 3.1,3.2,3.3,3.4] Wire Wills CRUD/status/uploads/export endpoints; verify contract suite including manager assertion and direct file denial.
- [ ] 3.6 [M; owns collections `src/pages/api/admin/maps/*`; depends 3.1,3.2,3.3,3.4] Wire Maps CRUD/status/uploads/export endpoints; verify contract suite, rights and revoke/cache behavior.
- [ ] 3.7 [S; owns collections `src/pages/api/public/{wills,maps}/*`; depends 3.2] Reconcile existing public Wills routes and add published metadata read without file access; verify guests see metadata but View/Download endpoints deny them.
- [ ] 3.8 [M; owns collections `src/pages/maps.astro` and Maps page style/client; depends 3.7] Build Maps page with real public DTOs; verify guest/member screenshots and disabled guest View/Download.
- [ ] 3.9 [S; owns collections Admin route registration only; depends 3.5,3.6,3.7] Integrate disjoint route files and run collections contract/CI gates; verify same master fixture revision and no overlapping route.

## 4. Studio Blog/review/policy backend (editorial-studio repo; after 1.5)

- [ ] 4.1 [S; owns studio `src/admin/v1-contract.ts`; depends 1.5] Implement DTO/validation/error/idempotency utilities and consume shared studio fixtures; verify current 422 semantics and ETag/Retry-After mapping.
- [ ] 4.2 [S; owns studio new migration `0027_admin_blog_metadata.*.sql`; depends 5.1,5.2] Add Featured and second card image fields through working/revision/projection without editing applied 0023; verify up/down and immutable revision tests on dev DB.
- [ ] 4.3 [S; owns studio new migration `0029_admin_held_queue.*.sql`; depends 5.3] Add held-item state/version/target/origin distinct from `editorial.review`; verify unique decision and concurrent lock tests on dev DB.
- [ ] 4.4 [S; owns studio new migration `0030_admin_policy_activity.*.sql`; depends 4.3] Add durable switches and accepted-work activity timestamps; verify up/down and no fake heartbeat.
- [ ] 4.5 [M; owns studio `src/admin/article-store.ts`; depends 4.1,4.2,5.3] Implement six-field working-copy update and revision/projection transition; verify live edits stay private, explicit publish updates Discover and unpublish revokes.
- [ ] 4.6 [S; owns studio `src/admin/article-routes.ts`; depends 4.5,5.5] Expose list/get/patch/publish/unpublish/soft-delete; verify 422 metadata, 409 versions, scoped authorization and safe export columns.
- [ ] 4.7 [M; owns studio `src/admin/review-store.ts`; depends 4.1,4.3,5.3,5.5] Implement held-item atomic decision/reconciliation, including collections 503; verify one decision, idempotent replay, version conflict and Muse self-approval denial.
- [ ] 4.8 [S; owns studio `src/admin/review-routes.ts`; depends 4.7] Expose held list/get/approve/reject and review export; verify safe evidence, editorTarget and no hidden source export.
- [ ] 4.9 [M; owns studio `src/admin/policy.ts` and token seam `src/research/routes.ts`; depends 4.4,5.4,5.5] Implement Blog eligibility, three switches, narrow Muse auto-publish scope and collections verdict orchestration in one owner lane; verify off/unknown/503/expired verdict hold and draft-only token denied.
- [ ] 4.10 [S; owns studio `src/admin/activity-routes.ts`; depends 4.4,5.5] Expose real audit activity and 5-minute Muse WORKING/IDLE/UNKNOWN; verify stale/telemetry-failure tests without polling.

## 5. Studio grants/invite/audit backend (editorial-studio repo; after 1.5)

- [ ] 5.1 [S; owns studio new migration `0025_admin_grants_actor.*.sql`; depends 1.5] Add separate human/Muse grant and actor identity, retaining MEMBER/OWNER role rows; verify up/down, unique active grant and no synthetic account on dev DB.
- [ ] 5.2 [S; owns studio new migration `0026_admin_invites.*.sql`; depends 5.1] Add hashed single-use 72-hour invites and pending email uniqueness; verify expiry/replay/revoke and down migration on dev DB.
- [ ] 5.3 [M; owns studio new migration `0028_admin_authorization.*.sql` and `src/admin/grant-store.ts`; depends 5.1,4.2] Dual-read Admin/Editor and legacy OWNER across new SQL and TS, without editing 0023; verify actual SQL permits new Admin and denies MEMBER/Editor where required.
- [ ] 5.4 [S; owns studio `src/admin/grant-routes.ts`; depends 5.3,5.5] Expose access/grant edit/revoke and internal current-grant authorize endpoint; verify collections 503 when studio is down, Muse self-change denied, last Admin protected and MEMBER retained on revoke.
- [ ] 5.5 [S; owns studio new migration `0031_admin_audit_outcome.*.sql`; depends 4.4] Add audit actor kind and outcome, preserve append-only history; verify USER/MUSE success/denied rows and no token/body leakage on dev DB.
- [ ] 5.6 [M; owns studio `src/admin/invites.ts`; depends 5.2,5.3,5.5] Implement invite/revoke/accept and changed-email verification state; verify duplicate email, delivery failure leaves no active invite, existing MEMBER linking and one-time consumption.
- [ ] 5.7 [S; owns studio `src/wall/session.ts`, `owner.ts`, `setup.ts`, `profile.ts` compatibility seam; depends 5.3] Dual-read effective grant without changing the MEMBER base; verify OWNER and new Admin behavior plus rollback tests.
- [ ] 5.8 [M; owns master OpenSpec compatibility artifact only; depends 5.3,5.7] Plan real first Admin linking Michael's verified MEMBER account and OWNER cutover/rollback; verify full TS/SQL inventory, dev backfill and no claim that existing `owner-bootstrap.mjs` creates MEMBER/Admin. Real bootstrap is a separate approval gate.

## 6. Integration and verification (single integrator per repo; after lane outputs)

- [ ] 6.1 [S; owns studio `src/app.ts` and `src/editor/routes.ts` registration/compatibility only; depends 4.6,4.8,4.9,4.10,5.4,5.6,5.7] Register Admin routes and finish OWNER SQL/TS inventory; verify public/member/editor regressions and contract fixtures.
- [ ] 6.2 [S; owns platform `src/app.ts` and Admin proxy; depends 2.1–2.5,3.9,6.1] Wire same-origin routes to each owner, preserving 422/ETag/Retry-After and no browser service secret; verify proxy tests.
- [ ] 6.3 [M; owns integration evidence in this change; depends 6.2] Run cross-repo preview flows for permissions, 409, 413, 429, 503, held decisions, public projection, export and Muse presence; verify exact commits and fixture IDs.
- [ ] 6.4 [M; owns integration screenshots/inventory; depends 6.2] Compare all v26 inventory rows at 1440/700/390/360px across Admin, Discover, My research and Write; verify focus, reduced motion, no overflow and no unresolved row.
- [ ] 6.5 [S; owns platform handoff report; depends 6.3,6.4] Run `pnpm typecheck`, `pnpm test`, `pnpm build` before any implementation push; report real results and limitations, keeping preview config free of production routes/domains.

## Workflow follow-up

- Michael separately approves production migration, first real Admin bootstrap/grant change, enabling switches, deploy and merge.
- Archive after implementation and review requirements are satisfied.

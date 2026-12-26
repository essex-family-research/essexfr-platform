# add-invite-code-signup — tasks

Traceability: Task → Requirement (spec) → Test → Evidence. Evidence paths are
in `~/Developer/invite-code-2026-12-26/`.

## 1. Foundation

- [ ] T1.1 Drift check on fresh clones + baseline gates (typecheck/test/build, DB tests, migrate status) → `progress-invite-code.md`, `evidence/baseline-*.log`.
- [ ] T1.2 OpenSpec change `add-invite-code-signup` written; `openspec validate add-invite-code-signup --strict` green → `platform/openspec/changes/add-invite-code-signup/`.
- [ ] T1.3 Short plan + DeepSeek V4 Pro independent cross-check (security focus); fix CRITICAL/HIGH/MEDIUM or record disagreement → `plan/plan.md`, `cross-check/`.
- [ ] T1.4 Feature branches `feat/add-invite-code-signup` (platform) / `feat/invite-code-signup-backend` (studio).

## 2. editorial-studio migration `0010_signup_invite`

- [ ] T2.1 `0010_signup_invite.up.sql`: `chk_author_role` += MEMBER; `author_details` consent columns; `identity.signup_invite`; functions `consume_rate_limit`, `create_signup_invite`, `revoke_signup_invite`, `redeem_signup_invite`; least-privilege grants → INVITE-R1, INVITE-R2, INVITE-R3, INVITE-R4.
- [ ] T2.2 `0010_signup_invite.down.sql`: guarded revert → INVITE-R1.
- [ ] T2.3 Apply on Neon dev (`db:migrate up`), verify `down --steps 1` and re-apply `up`, record ledger proof → `evidence/migration-*.log`.
- [ ] T2.4 Static/teardown/privileges tests updated (EXPECTED_VERSIONS + 0010, required table/function, DOWN_FILES, ledger 8, table count 38, grants matrix) → INVITE-R1.
- [ ] T2.5 `docs/database.md`: 0010 + numbering note (remaining V50-03 → 0020; 0008/0009 untouched).

## 3. editorial-studio Worker

- [ ] T3.1 `src/invite/code.ts`: generate/normalise/hash + terms version; unit tests → INVITE-R1, INVITE-R7.
- [ ] T3.2 `src/env.ts` `PUBLIC_SIGNUP_MODE` / `inviteSignupEnabled`; `wrangler.preview.jsonc` var `invite` → INVITE-R2.
- [ ] T3.3 `src/wall/invite-signup.ts` + route `POST /api/wall/invite-signup` (flag, validation, rate limit, scrypt hash, atomic redeem, generic 403, 429, 503) → INVITE-R2, INVITE-R3, INVITE-R4.
- [ ] T3.4 `src/wall/session.ts` + route `GET /api/wall/session`; owner-only endpoints unchanged → INVITE-R5.
- [ ] T3.5 `scripts/invite-admin.mjs` create/revoke/list with mode-600 output; operator docs → INVITE-R7.
- [ ] T3.6 Unit tests (`src/invite/code.test.ts`, `src/index.test.ts`) → INVITE-R1, INVITE-R2, INVITE-R4, INVITE-R7.

## 4. essexfr-platform Worker

- [ ] T4.1 `src/wall/backend.ts`: `inviteSignUp`, `fetchSession` (replace `signUp`) → INVITE-R2, INVITE-R5, INVITE-R6.
- [ ] T4.2 `src/wall/auth-pages.ts`: `SIGNUP_REJECTED_ERROR`, `SIGNUP_CREATED_NOTICE` → INVITE-R6.
- [ ] T4.3 `src/app.ts`: `handleSignUp` mapping (201→303 created notice, 400/403→generic 403, 429, fail-closed 503), address never forwarded → INVITE-R6.
- [ ] T4.4 Member landing: `handleWall` / `handleLogin` member redirect, `GET /wall/member`, `renderMemberHomePage` → INVITE-R5.
- [ ] T4.5 Tests: rewrite sign-up block in `src/wall/auth-routes.test.ts`; member landing/redirect tests; update `auth-pages.test.ts` constants → INVITE-R5, INVITE-R6.

## 5. Local gates

- [ ] T5.1 studio typecheck/test/build/dry-run; platform typecheck/test/build/dry-run → `evidence/*gates*.log`.
- [ ] T5.2 studio DB tests on Neon dev (`pnpm test:db`): invite lifecycle, double-use race, generic rejection matrix, MEMBER boundary, raw-POST bypass, rate-limit atomicity → `evidence/studio-dbtest-full.log`.
- [ ] T5.3 Local E2E + Playwright (Step 2/3, success state, sign-in after signup, member landing, reuse fails generic, mobile) → `evidence/shots/`, `evidence/playwright-report-local.json`.
- [ ] T5.4 `openspec validate add-invite-code-signup --strict`.

## 6. PRs, CI, independent QA

- [ ] T6.1 One PR per repo (Muse AI commits, feature branches) → PR links.
- [ ] T6.2 CI green on exact heads (max 3 repair iterations/PR).
- [ ] T6.3 GLM-5.3-Flash independent QA on exact head SHAs incl. end-to-end (synthetic invite → sign-up UI → sign-in → MEMBER boundary → reuse generic → cleanup); fix + re-QA if PASS WITH FIXES.

## 7. Merge, preview smoke, Michael's invite

- [ ] T7.1 Auto-merge (CI green + QA PASS exact SHA), verify preview deploys → merge commits, deploy runs.
- [ ] T7.2 Preview smoke: `/wall/signup` 200 3 steps, invalid code generic failure, `/wall/login` 200, `/wall` anon 302 login, `/community` 200, noindex/no-store; screenshots on preview → evidence.
- [ ] T7.3 Create ONE real invite for Michael (unbound, ≥7 days, single-use) on preview/Neon dev, verify hash-only/unused/unexpired, write `INVITE-CODE-FOR-MICHAEL.txt` mode 600 → INVITE-R7.
- [ ] T7.4 Final cleanup of synthetic accounts/invites/rate-limit rows; `EVIDENCE-PACKET.md` + `DONE` with `INVITE_CODE:` line.

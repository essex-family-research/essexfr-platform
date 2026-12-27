# Tasks — add-email-verification-signup (pivot from add-invite-code-signup)

## 1. OpenSpec + cross-check
- [ ] T1.1 Replace `add-invite-code-signup` with `add-email-verification-signup` (proposal/design/tasks/spec); record D3 supersession → `openspec validate add-email-verification-signup --strict`.
- [ ] T1.2 DeepSeek V4 Pro cross-check of the pivot design (security focus: code entropy/hash/expiry/attempts, enumeration, pending-account abuse, resend abuse/cost, secret handling, MEMBER boundary) → `cross-check/deepseek-crosscheck-pivot.md`; fix CRITICAL/HIGH/MEDIUM.

## 2. Database (editorial-studio, Neon dev only)
- [ ] T2.1 Roll back the unmerged invite `0010_signup_invite` on Neon dev (`down --steps 1`), rename/edit to `0010_email_verified_signup.{up,down}.sql` (no invite objects; username column/index; `identity.signup_verification`; functions; grants; guarded down), re-apply on dev.
- [ ] T2.2 Update `docs/database.md` §16 and static/teardown/privileges/reconciliation tests for the new table/functions and ledger name.

## 3. Studio Worker (editorial-studio)
- [ ] T3.1 `src/signup/code.ts` (CSPRNG 6-digit, salt, HMAC pepper via HKDF(BETTER_AUTH_SECRET), normalise, constant-time hex compare) + unit tests.
- [ ] T3.2 `src/signup/email.ts` (Resend send, plain-text Essex Family Research template, loopback-only `RESEND_API_URL` test seam, failure mapping, no logging of code) + unit tests.
- [ ] T3.3 `src/wall/email-signup.ts` (start / resend / verify flows, DB rate limits per IP + email hash, truthful no-secret + Resend failure handling, generic responses, username 409) + `src/env.ts` (`emailSignupEnabled`, `resendConfigured`, `signupEmailConfigured`), `src/app.ts` routes (`/api/wall/signup/{start,resend,verify}`, auth-config `signupEmail`), `src/wall/session.ts` (MEMBER requires `emailVerified`).
- [ ] T3.4 Delete invite modules/CLI/routes (`src/invite/*`, `src/wall/invite-signup.ts`, `scripts/invite-admin.mjs`, `scripts/invite-code.mjs`); update `wrangler.preview.jsonc` var `PUBLIC_SIGNUP_MODE=verified`.
- [ ] T3.5 `tests/database/email-signup.test.ts`: schema, lifecycle (expiry, attempts, resend cooldown/cap, re-registration, username uniqueness), fake-Resend E2E (start → captured code → verify → sign-in → `/wall/member` → MEMBER boundary), wrong/expired/unknown generic matrix, existing email generic + nothing sent, username taken 409, no-secret mode, Resend failure, race/double-verify, rate limits, raw Better Auth blocked, flag closed, binding only, audit PII-free, cleanup.

## 4. Platform Worker (essexfr-platform)
- [ ] T4.1 `src/wall/auth-pages.ts`: remove Invite field/copy; Step 1 = Full Name, Username, Email, Password, Re-enter Password; `renderVerifyEmailPage` (Step 2: 6-digit code, Phone, Address, Resend with cooldown, expiry wording; Step 3: Terms + Community Rules; Create account; inline errors; no-JS native forms); update `/wall/member` copy (email verified; phone/address not stored); truthful unavailable strings.
- [ ] T4.2 `src/wall/signup-script.ts`: Step-1 inline validation script; `VERIFY_SCRIPT` (Step 2 → Step 3 nav, inline validation, terms gate, resend countdown, dialog); update hashes and tests.
- [ ] T4.3 `src/wall/backend.ts` + `src/app.ts`: `startSignup`, `resendSignupCode`, `verifySignup`; `fetchAuthConfig` `signupEmail`; routes `POST /wall/signup` → verify screen / truthful errors; `POST /wall/signup/verify`, `POST /wall/signup/resend`; GET fallbacks; keep `/wall/member` + redirects.
- [ ] T4.4 `src/shell/nav.ts` + `shell.ts`: footer link `Join with an invitation` → `Create account`; remove invitation wording comments; update tests.
- [ ] T4.5 Tests: `auth-pages.test.ts`, `auth-routes.test.ts`, `signup-script.test.ts`, shell/nav tests — invite-free markup, verify screen, route matrix (generic matrix, username 409, no echo, phone/address never forwarded, fail closed, CSRF, legacy 404), footer label.

## 5. Local gates + local E2E
- [ ] T5.1 Studio: `pnpm typecheck`, `pnpm test`, `pnpm build`, dry-run; DB suite on Neon dev (`pnpm test:db`) green.
- [ ] T5.2 Platform: `pnpm typecheck`, `pnpm test`, `pnpm build`, dry-run; `openspec validate add-email-verification-signup --strict`.
- [ ] T5.3 Local E2E with fake Resend capture (wrangler dev studio :8799 + platform :8789, isolated registry): full 3 steps → code screen → wrong code generic → correct code → sign-in → `/wall/member`; resend cooldown; no-secret mode truthful error; screenshots desktop/tablet/mobile incl. code screen; viewport measurement matrix; axe 0; ≥44px targets; cleanup synthetic rows.
- [ ] T5.4 Invite-remnant grep of final code/UI + DB check (`signup_invite` gone, residue cleaned).

## 6. PRs, QA, merge, preview
- [ ] T6.1 Commit on existing branches, push, rename PR titles/bodies (#9 studio, #14 platform), CI green (max 3 repairs/PR).
- [ ] T6.2 GLM-5.3-Flash independent QA on exact head SHAs (code + visual, fake-Resend E2E, no-secret); fix + re-QA if PASS WITH FIXES; CUA Safari attempt recorded plainly.
- [ ] T6.3 CI green + QA PASS exact SHA → auto-merge; verify preview deploy; preview smoke (no secret: `/wall/signup` 200 no Invite field, submit → truthful unavailable error + nothing activated, `/wall/login` 200, `/wall` anon 302, `/community` 200, noindex/no-store); preview screenshots.
- [ ] T6.4 `EVIDENCE-PACKET.md` + `DONE` (or `BLOCKER.md` + `DONE`): what is done, what waits on Michael's Resend secret, ONE exact secret instruction, Address/consent storage status, PRs/SHAs/CI/QA/merge commits, tests, screenshots, viewport table, unverified items, token/cost, deviations.

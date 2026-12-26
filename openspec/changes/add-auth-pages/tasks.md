# add-auth-pages — tasks

Traceability: Task → Requirement (spec) → Test → Evidence. Evidence paths are
in `~/Developer/auth-pages-2026-12-26/`.

## 1. Foundation

- [ ] T1.1 Verify remote mains, fresh clones, drift, baseline gates → `progress-auth-pages.md`, `evidence/*baseline*.log`.
- [ ] T1.2 OpenSpec change `add-auth-pages` written; `openspec validate add-auth-pages --strict` green → `platform/openspec/changes/add-auth-pages/`.
- [ ] T1.3 Short plan + DeepSeek V4 Pro independent cross-check (auth surface); fix CRITICAL/HIGH/MEDIUM → `plan/plan.md`, `cross-check/`.
- [ ] T1.4 Feature branches `feat/add-auth-pages` (platform) / `feat/auth-pages-backend` (studio).
- [ ] T1.5 Presence-only config check: `editorial-studio-preview` bindings (names only) show no `RESEND_API_KEY` / `AUTH_EMAIL_FROM` → `EVIDENCE-PACKET.md`.
- [ ] T1.6 Existing-asset survey: `essex-media` public-media candidates, HTTP 200 + dimensions, choice recorded → `EVIDENCE-PACKET.md`, `evidence/assets/`.

## 2. editorial-studio backend (no migration)

- [ ] T2.1 `src/env.ts`: `passwordResetEmailConfigured(env)` → AUTH-R5 · `src/index.test.ts`.
- [ ] T2.2 `src/app.ts`: `GET /api/wall/auth-config`; guard `POST /api/auth/request-password-reset` → 503 `email_not_configured` while unconfigured → AUTH-R5 · studio unit + DB test.
- [ ] T2.3 Studio tests: unit (capability boolean, guard before DB/no token) + DB integration (sign-up disabled → 400 + row counts unchanged; reset unconfigured → 503 + verification rows unchanged; auth-config) → AUTH-R3, AUTH-R5 · `pnpm test`, `pnpm test:db` logs.

## 3. essexfr-platform auth pages

- [ ] T3.1 `src/shell/script-hash.ts`: `imgPublicMedia` option on `v50Csp`/`cspHeaderHashes`; default byte-identical → AUTH-R6 · `src/shell/script.test.ts`.
- [ ] T3.2 `src/wall/auth-pages.ts`: `AUTH_CSS`, icons, card renderer, `renderSignInPage`, `renderSignUpPage`, `renderForgotPasswordPage` → AUTH-R1, AUTH-R3, AUTH-R4, AUTH-R6 · `src/wall/auth-pages.test.ts`.
- [ ] T3.3 `src/wall/pages.ts`: `renderLoginPage` v50 → new page, legacy branch untouched → AUTH-R1, AUTH-R7 · golden tests unchanged.
- [ ] T3.4 `src/wall/backend.ts`: `signIn({rememberMe})`, `signUp`, `requestPasswordReset`, `fetchAuthConfig` → AUTH-R2, AUTH-R3, AUTH-R4.
- [ ] T3.5 `src/app.ts`: `authHeaders(mode)`, `rememberMe`, `handleSignUp`, `handleForgot`, v50-only routes → AUTH-R2, AUTH-R3, AUTH-R4, AUTH-R6.
- [ ] T3.6 Tests: new `src/wall/auth-pages.test.ts` + route tests (`src/wall/auth-routes.test.ts`); deliberate update of the old "no registration link" assertion in `src/wall/wall.test.ts` (v50 now links the invite-only sign-up page; legacy assertion kept) → AUTH-R1…R7.
- [ ] T3.7 Playwright loop 1440/834/390 screenshots of sign-in, sign-up, forgot vs references; iterate until layout matches (allowed deviations only) → `evidence/shots/`, `evidence/playwright-report-local.json`.
- [ ] T3.8 Local E2E on wrangler dev (platform + studio binding → Neon dev): synthetic owner sign-in success → `/wall` 200, sign-out, wrong password generic error, forgot honest state, sign-up attempt creates nothing (row counts unchanged) → `evidence/e2e/`.

## 4. CI, QA, merge

- [ ] T4.1 Studio PR (one PR, Muse AI commits) + CI green; platform PR + CI green; max 3 repair iterations → `plan/pr-body-*.md`.
- [ ] T4.2 GLM-5.3-Flash independent QA on exact head SHAs (code + visual vs references, desktop/tablet/mobile, burger, error states, invite-only proof, enumeration check) → `evidence/qa/glm-qa-report.md`.
- [ ] T4.3 QA PASS on exact SHA + CI green ⇒ auto-merge studio first, then platform → `EVIDENCE-PACKET.md`.

## 5. Post-merge preview

- [ ] T5.1 Verify preview deploys (studio then platform); smoke on deployed preview: login 200 new design, signup 200 invite-only, forgot honest state, `/wall` anon 302 → `/wall/login`, `/community` 200, noindex/no-store, images 200 → `evidence/preview-smoke.log`.
- [ ] T5.2 Playwright on deployed preview: sign-in + sign-up desktop + mobile screenshots, synthetic sign-in success + wrong-password error captured; synthetic sign-up attempt creates no account; cleanup (sign-out, verify DB counts) → `evidence/preview/`.
- [ ] T5.3 CUA Driver Safari desktop attempt (record plainly); WebKit via Playwright if it runs.
- [ ] T5.4 `EVIDENCE-PACKET.md` + `DONE`; final `progress-auth-pages.md`.

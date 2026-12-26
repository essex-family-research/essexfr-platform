# signup-three-steps — tasks

Traceability: Task → Requirement (spec) → Test → Evidence. Evidence paths are
in `~/Developer/signup-3steps-2026-12-26/`.

## 1. Foundation

- [ ] T1.1 Verify remote mains, reuse/verify clones, drift, baseline gates → `progress-signup-3steps.md`, `evidence/platform-baseline-*.log`.
- [ ] T1.2 OpenSpec change `signup-three-steps` written; `openspec validate signup-three-steps --strict` green → `platform/openspec/changes/signup-three-steps/`.
- [ ] T1.3 Short plan + DeepSeek V4 Pro independent cross-check; fix CRITICAL/HIGH/MEDIUM or record disagreement → `plan/plan.md`, `cross-check/`.
- [ ] T1.4 Feature branch `feat/signup-three-steps` (platform only).
- [ ] T1.5 Address-storage inspection of studio schema (no column → no migration, no storage) → `EVIDENCE-PACKET.md`.

## 2. Implementation (essexfr-platform, v50 mode only)

- [ ] T2.1 `src/wall/community-rules.ts`: verbatim text, parser, dialog renderer → SIGNUP-R3 · `src/wall/community-rules.test.ts`.
- [ ] T2.2 `src/wall/signup-script.ts`: `SIGNUP_SCRIPT` + `SIGNUP_SCRIPT_HASH` → SIGNUP-R2, SIGNUP-R5 · `src/wall/signup-script.test.ts`, `src/shell/script.test.ts`.
- [ ] T2.3 `src/wall/auth-pages.ts`: 3-step markup, exact sentence, inline errors, dialog, viewport-fit `AUTH_CSS`, forgot single-message fix → SIGNUP-R1, SIGNUP-R3, AUTHFIT-R1, FORGOT-R1 · `src/wall/auth-pages.test.ts`.
- [ ] T2.4 `src/shell/shell.ts` + `src/shell/nav.ts`: `bodyClass` option, footer `Join with an invitation` → `/wall/signup`, omitted signed-in → SHELL-R1 · `src/shell/nav.test.ts`, `src/shell/shell.test.ts`.
- [ ] T2.5 `src/app.ts`: `signupHeaders(mode)` two-hash CSP, `handleSignUp` full server-side validation before backend call, forgot single alert → SIGNUP-R4, SIGNUP-R5, FORGOT-R1 · `src/wall/auth-routes.test.ts`.
- [ ] T2.6 Update affected unit tests deliberately (auth-pages CSS values, signup route CSP, forgot single notice, nav allowlist/footer, legacy untouched) → all suites green.

## 3. Verification loop

- [ ] T3.1 Local E2E (wrangler dev platform + studio binding, Neon dev): Playwright Chromium click-through all 3 steps, Back/Continue, per-step errors, mismatch, dynamic name + XSS probe, checkbox gating, dialog open/close (button + Esc + focus), footer link, forgot single message, raw-POST bypass attempts, invite-only proof (no account, sign-in fails generically) → `evidence/playwright-signup.mjs`, `evidence/playwright-report-local.json`.
- [ ] T3.2 Viewport measurement table + screenshots for login, signup Step 1/2/3, forgot at 1440×900, 1280×700, 820×1180, 768×1024, 390×700, 360×640 (card w×h, viewport, button bottom, overflow, axe) → `evidence/viewport-table.json`, `evidence/shots/`.
- [ ] T3.3 Verbatim Community Rules diff (normalised DOM text vs `Community_Rules.txt`) → report.
- [ ] T3.4 Independent GLM-5.3-Flash QA on exact head SHA (code + visual + measurements + raw-POST + invite-only + verbatim diff) → `evidence/qa/glm-qa-report.md`.
- [ ] T3.5 CUA Driver Safari desktop attempt (record plainly if screen-locked); WebKit via Playwright if it runs.

## 4. CI, QA, merge

- [ ] T4.1 ONE PR (platform), commits authored Muse AI, CI green, max 3 repair iterations → `plan/pr-body-platform.md`.
- [ ] T4.2 CI green + QA PASS on exact head SHA ⇒ auto-merge → `EVIDENCE-PACKET.md`.

## 5. Post-merge preview

- [ ] T5.1 Verify preview deploy; smoke on deployed preview: `/wall/signup` 200 3-step, full click-through + modal on preview, final submit → honest 403 no account, footer `Join with an invitation` → `/wall/signup`, forgot POST single message, `/wall` anon 302 → login, `/community` 200, noindex/no-store, images 200 → `evidence/preview-smoke.log`.
- [ ] T5.2 Playwright on deployed preview: Step 1/2/3 + modal desktop + mobile + viewport measurement table → `evidence/preview/`.
- [ ] T5.3 `EVIDENCE-PACKET.md` + `DONE`; final `progress-signup-3steps.md`.

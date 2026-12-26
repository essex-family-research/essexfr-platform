# add-auth-pages — proposal

Status: planned for implementation on feature branches
`feat/add-auth-pages` of `essexfr-platform` (main baseline `2b207c9`) and
`feat/auth-pages-backend` of `editorial-studio` (main baseline `9555beb`).
No database migration, no new secret, no new dependency, no production route.
Master OpenSpec lives only in `essexfr-platform` (both repos' `AGENTS.md`); the
tiny editorial-studio side follows the Phase 1/V50-02 precedent and has no
second OpenSpec change.

## Why

Michael sent two reference images (`create-account-reference.png`,
`welcome-back-reference.png`) and asked for the sign-in / sign-up pages in that
design for Essex Family Research, on top of V50-02. Today `/wall/login` is the
Phase 1 functional form (`renderLoginPage`: "Owner sign in", no footer link, no
forgot-password path) and there is no sign-up or forgot-password page at all.
Two approved constraints shape the truthful behaviour:

- **D3 — invite-only beta, NO public registration.** A sign-up page must exist
  and look like the reference, but it must never create an account; there is no
  invite system yet (that is V50-03 — out of scope here). The honest closed
  state is the deliverable.
- **D7 — Resend/Turnstile secrets come from Michael at V50-03.** The preview
  `editorial-studio-preview` Worker has no `RESEND_API_KEY` / `AUTH_EMAIL_FROM`
  today (presence checked by secret/config names only, 2026-12-26), so a
  password-reset email cannot actually be sent. The forgot-password page must
  say so honestly and must never claim an email was sent.

## What changes

- **essexfr-platform — auth pages in the approved reference design (v50 mode)**
  - `/wall/login` (GET/POST) redesigned: v50 public-context shell (the ONE
    shared shell component; menubar + burger unchanged), blurred neutral
    backdrop, one rounded card split into a left photographic panel and a right
    white form panel. `Remember me` is wired to the Better Auth sign-in
    `rememberMe` flag (checked = persistent 12 h cookie, unchecked = browser
    session cookie). Generic error, rate-limit message and the `?setup=ok`
    notice preserved. `V50_SHELL=off` legacy output stays byte-identical.
  - `/wall/signup` (GET/POST) new: `Create account` reference layout plus an
    honest invite-only notice and an `Invite code` field; decorative three
    segment progress bar (step 1 only); `Continue` posts server-side, creates
    nothing, stores/logs neither password nor invite code, is rate-limited by
    Better Auth's DB limiter, answers an honest invite-only message (403) and
    never reveals whether an email exists.
  - `/wall/forgot` (GET/POST) new: same design language, email field + submit.
    Honest unavailable state while reset email is not configured (no "email
    sent" claim, no call to the reset endpoint, no token created). When
    `RESEND_API_KEY` + `AUTH_EMAIL_FROM` are present the form is wired to
    Better Auth `request-password-reset` through the backend binding with an
    enumeration-safe 200 message. A reset-password landing page is out of scope
    until the email path is live.
  - Auth-page CSP keeps the single shell-script hash and extends `img-src` with
    the existing public-media origin `https://public-media.essexfr.org` for the
    left-panel photos only. `Google` / `Passkey` / the "or" divider are hidden
    entirely (no dead buttons).
- **editorial-studio — minimal backend support (no migration)**
  - `GET /api/wall/auth-config` → `{ passwordResetEmail: boolean }` derived
    from presence of `RESEND_API_KEY` and `AUTH_EMAIL_FROM` only (never
    values).
  - Guard in front of Better Auth: `POST /api/auth/request-password-reset`
    answers `503 {error:{code:"email_not_configured"}}` without invoking Better
    Auth (so no verification token is created and no Resend call is attempted)
    while email is unconfigured; when configured the request passes through to
    Better Auth with its existing DB rate limit (3 / 5 min).

## Out of scope

V50-03 or any later change, the invite/member system, public registration,
opening sign-up, email verification, Google/Passkey/SSO, a reset-password
landing page, creating the real owner account, new secrets, Resend/Turnstile,
R2 object changes, database migrations, workflow/branch-protection changes,
production/DNS.

## Rollback

`V50_SHELL=off` restores the Phase 1 legacy login, setup and deny pages
byte-for-byte and removes `/wall/signup` + `/wall/forgot` (Phase 1 JSON 404).
The studio guard/endpoint is additive; reverting its commit restores the
previous studio behaviour.

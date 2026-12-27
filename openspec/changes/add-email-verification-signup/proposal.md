# add-email-verification-signup — proposal (PIVOT: replaces add-invite-code-signup)

Status: implementation on the existing feature branches/PRs
`essexfr-platform` PR #14 branch `feat/add-invite-code-signup` (main baseline
`5c6199a`) and `editorial-studio` PR #9 branch `feat/invite-code-signup-backend`
(main baseline `f7502dc`); PR titles/bodies are renamed to match this change
(branch names are kept as-is; no duplicate PRs). One database migration
(`0010_email_verified_signup`, revised IN PLACE on the Neon dev branch only —
the previous `0010_signup_invite` was applied on dev only, never merged and
never reached production) and its down file. No new dependency, no production
route, no secret committed. Master OpenSpec lives only in `essexfr-platform`.

## Why

Michael CHANGED his decision (2026-12-26, `brief-email-verification.md`):
there is **no invite code anymore**. Registration is open to anyone who
verifies their email with a **6-digit code sent by Resend**. The invite
direction is deleted completely (no dead code, no invitation wording). The
same brief fixes the **new sign-up step order**:

- **Step 1:** Full Name, **Username**, **Email**, Password, Re-enter Password.
  Submitting Step 1 sends the verification code to the Step 1 email.
- **Step 2:** verification code (entered here), **Phone number**, **Address**,
  `Resend code` with cooldown and clear expiry wording.
- **Step 3:** Terms of Service checkbox (exact sentence with dynamic full
  name) + Community Rules link/modal verbatim; final `Create account` submit.
  The account activates only after the correct code AND the Terms tick.

**D3 supersession.** D3 ("invite-only beta, no public registration") is
SUPERSEDED: public registration is open through the email-verified path only.
Every other approved guardrail (D2, D4–D15, generic responses, least
privilege, no production changes, MEMBER boundary, Terms sentence and
Community Rules verbatim, Google/Passkey hidden) is unchanged.

The stopped invite work is reused, not restarted wholesale: MEMBER role,
member creation (Better Auth user/account rows, ACTIVE author, role, auth
link, Terms consent), `/wall/member` landing + platform redirects, the DB
rate-limit function `identity.consume_rate_limit`, generic-response patterns,
the auth card design/CSS/tokens and the viewport-fit matrix from PR #13 and
the `/wall/session` role probe. The invite table, invite functions, invite
CLI, invite field and invite copy are removed.

## What changes

- **editorial-studio — migration `0010_email_verified_signup` (Neon dev only)**
  - `identity.author_role.role` CHECK gains `MEMBER` (reused).
  - `identity.author_details` gains Terms consent `terms_accepted_at` +
    `terms_version` (reused; **Address and Phone number are NOT stored** —
    validated only, never forwarded, stated plainly in the UI and evidence).
  - `identity."user"` gains nullable `username` (`^[a-z0-9_]{3,30}$` CHECK,
    case-insensitive `UNIQUE INDEX ON (lower(username)) WHERE username IS NOT
    NULL`); existing owner row keeps NULL.
  - `identity.consume_rate_limit(key, window_ms, limit)` (reused).
  - `identity.signup_verification` — pending registrations: normalised
    `email`, `username`, `display_name`, `password_hash` (Better Auth scrypt
    `salt:key` computed in the Worker — plaintext password never stored),
    per-code random `code_salt` (32 hex), `code_hash` (64 hex HMAC-SHA256),
    `status` (`PENDING|CONSUMED|INVALIDATED|CANCELLED`), `attempts` (0..5),
    `resend_count` (0..3), `expires_at` (now()+10 min), `last_sent_at`,
    `created_at`, `consumed_at`, plus `token_hash` (SHA-256 of the
    per-registration pending token returned once by start and required at
    verify — cross-check pivot F1); partial unique indexes on `email` and on
    `username` where `status='PENDING'`. Terms consent is recorded at
    activation from the final Step-3 submit. A LIVE pending row is never
    overwritten by a different password.
  - SECURITY DEFINER functions (empty `search_path`, schema-qualified,
    PUBLIC revoked): `create_signup_verification`,
    `signup_verification_live_password_hash`, `signup_verification_challenge`,
    `verify_signup_code`, `refresh_signup_verification`,
    `cancel_signup_verification`; `purge` runs inside create. `app_backend`
    gets EXECUTE on those + `consume_rate_limit` only — **no direct DML** on
    the table; `app_backup` SELECT; `app_public_read` nothing.
  - `identity.signup_invite` and all invite functions are GONE (revised 0010
    in place: down on dev → edit → re-apply). Down file guarded by
    `CANNOT_ROLLBACK_0010_WITH_MEMBERS`.
- **editorial-studio — Worker**
  - `src/signup/code.ts`: CSPRNG 6-digit code (rejection sampling, no modulo
    bias), 128-bit random per-code salt, `code_hash = HMAC-SHA256(
    HKDF(BETTER_AUTH_SECRET, "essexfr-signup-code:v1"), salt + ":" + email +
    ":" + code)`, constant-time hex comparison, normalisation.
  - `src/signup/email.ts`: Resend send from `AUTH_EMAIL_FROM` (essexfr.org)
    with `RESEND_API_KEY`; plain-text Essex Family Research email, code
    prominent, 10-minute expiry, "if you didn't request this, ignore" line;
    no tracking pixels/marketing; test seam `RESEND_API_URL` honoured only for
    loopback hosts; errors are generic and never logged with the code.
  - `POST /api/wall/signup/start` (internal binding only): flag
    `PUBLIC_SIGNUP_MODE=verified` (anything else = closed), validation
    (`{name, username, email, password}`), DB rate limits per IP + per email
    hash, scrypt hash, CSPRNG code, one SQL call to store the pending
    registration, then Resend send. Without `RESEND_API_KEY`/`AUTH_EMAIL_FROM`
    → 503 `email_not_configured`, nothing stored, nothing sent, no claim a
    code was sent. Resend failure → pending row cancelled + 503
    `email_send_failed`. Existing account email → the same generic 202 with
    nothing sent. Taken username → 409 `username_unavailable` (single generic
    wording). Success 202 `{ok:true}`.
  - `POST /api/wall/signup/resend`: rate limits, new code, SQL cooldown
    (≥60 s) + max 3 resends per registration; generic 202 regardless of
    whether a pending row exists / cooldown is active / cap reached.
  - `POST /api/wall/signup/verify`: body `{email, code, termsAccepted:true}`
    (account cannot activate without the Terms tick); rate limits per IP +
    per email hash, server-side hash lookup (challenge), HMAC in the Worker,
    constant-time compare, ONE SQL transaction that enforces expiry + attempts
    (≤5, then invalidated) and on a match activates the account (Better Auth
    user with `emailVerified=true` + username, credential account, ACTIVE
    MEMBER author, role, auth link, Terms consent at activation, audit
    `member.signup`). Every miss is the same 403 `code_rejected`; a username
    claimed between Step 1 and activation is 409 `username_unavailable`. No
    session is created here.
  - `GET /api/wall/session` → `{role: OWNER|MEMBER, displayName}`; MEMBER now
    also requires `emailVerified=true`. Owner-only endpoints stay OWNER-only.
  - Old invite modules, CLI (`scripts/invite-admin.mjs`, `invite-code.mjs`)
    and routes are deleted.
- **essexfr-platform — Worker**
  - `/wall/signup` Step 1 (PR #13 design/responsive kept): Full Name,
    **Username** (new), **Email**, Password, Re-enter Password, `Continue`.
    No Invite code field anywhere. Submitting Step 1 calls studio start, which
    sends the verification code and returns the verify screen — the code is
    sent when the user moves to Step 2 (Email lives in Step 1; one action,
    works with and without JavaScript).
  - Verification screen (`renderVerifyEmailPage`, "Verify your email"):
    Step 2 — 6-digit code field (`inputmode="numeric"`,
    `autocomplete="one-time-code"`, `maxlength="6"`), **Phone number**,
    **Address**, `Resend code` with 60 s cooldown, clear 10-minute expiry
    wording, "Use a different email" link; Step 3 — Terms of Service checkbox
    with the exact sentence and dynamic full name + Community Rules modal
    verbatim; `Create account` final submit (account activates only after
    correct code AND Terms tick). Inline errors, no-JS fallback (Step 2 +
    Step 3 visible, native POST forms, server-side cooldown), same auth
    card/design tokens and viewport-fit matrix.
  - `POST /wall/signup` forwards `{name, username, email, password}` (phone,
    address, re-enter password never forwarded); 202 → verification screen;
    409 → Step-1 page with generic username-unavailable message; 429 →
    rate-limit alert; 503 `email_not_configured` → truthful "Email
    verification is not available yet…" error (nothing sent, nothing saved);
    503 `email_send_failed` → truthful "could not be sent" error; 403 closed →
    generic unavailable; anything unexpected → 503 deny page.
  - `POST /wall/signup/verify` → 303 `/wall/login?created=1` ("Account
    created. Sign in with your email and password.") on success; generic 403
    re-render on any rejection; 409/429 preserved.
  - `POST /wall/signup/resend` → re-renders the verification screen with a
    generic "if a code is pending…" notice.
  - `GET /wall/signup` probes `/api/wall/auth-config` (`signupEmail`) and
    shows an honest "email verification is not available yet" notice when
    unconfigured (same pattern as `/wall/forgot`).
  - Shell footer About link `Join with an invitation` becomes `Create account`
    → `/wall/signup` (still omitted on signed-in app pages). No invitation
    wording anywhere user-visible.
  - `/wall/member` landing reused; its copy now states the email address is
    verified and that phone number/address are not stored yet.

## Out of scope

The rest of V50-03: community schema foundation, member profile / privacy /
settings / directory / social, account delete/export, Turnstile,
password-reset email delivery, owner invite-management, storing the postal
Address or Phone number, a Terms of Service document, real account creation
for Michael, production routing/DNS, Neon production migration, creating a
Resend account or key, real email delivery proof (waits on Michael's secret).

## Rollback

- `PUBLIC_SIGNUP_MODE=closed` on the studio preview Worker: start/resend/verify
  answer 403 `signup_closed`; existing accounts keep working.
- Revert the platform PR (sign-up back to the honest unavailable/closed state;
  `/wall/member` disappears; footer label reverts).
- `db-migrate down --steps 1` reverts 0010 only while no MEMBER author exists
  (`CANNOT_ROLLBACK_0010_WITH_MEMBERS` otherwise), then re-apply the previous
  migration if the invite direction were ever restored (it is deleted).

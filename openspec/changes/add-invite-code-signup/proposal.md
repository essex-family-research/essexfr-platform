# add-invite-code-signup — proposal

Status: planned for implementation on feature branches
`feat/add-invite-code-signup` of `essexfr-platform` (main baseline `5c6199a`)
and `feat/invite-code-signup-backend` of `editorial-studio` (main baseline
`f7502dc`). One database migration (`0010_signup_invite`) applied on the Neon
dev branch only. No new secret, no new dependency, no production route.
Master OpenSpec lives only in `essexfr-platform` (both repos' `AGENTS.md`).

## Why

Michael asked for a **real invite code** first: the rest of V50-03 (member
identity, privacy, settings, profile, delete/export, Resend email verification,
Turnstile) comes later. Today `/wall/signup` is a real 3-step form, but every
valid submit gets the honest 403 "Account not created…" because Better Auth
runs `disableSignUp: true` and no invite system exists. Decision D3 stays:
invite-only beta, **no public registration**.

## What changes

- **editorial-studio — migration `0010_signup_invite` (Neon dev only)**
  - `identity.signup_invite` per the V50-03 design: `invite_id`, `code_hash`
    (64 hex SHA-256 of the canonical code with a domain-separation prefix —
    plaintext never stored), optional bound `email`, `created_by`, `expires_at`,
    `used_by`, `used_at`, `revoked_at`, `created_at`; unique `code_hash`.
  - `identity.author_role.role` CHECK gains `MEMBER`.
  - `identity.author_details` gains Terms consent `terms_accepted_at` +
    `terms_version` (the Step-3 agreement). **Address is not stored.**
  - `identity.consume_rate_limit(key, window_ms, limit)` atomic DB limiter on
    the existing `identity."rateLimit"` table;
    `identity.create_signup_invite` / `identity.revoke_signup_invite`
    (operator); `identity.redeem_signup_invite` — one transaction that
    atomically reserves the invite (`UPDATE … WHERE used_at IS NULL AND
    revoked_at IS NULL AND expires_at > now() AND (email IS NULL OR email =
    $email)`), inserts the Better Auth credential user/account rows (password
    hashed in the Worker with Better Auth's own `hashPassword`), the ACTIVE
    MEMBER author, role, auth link, consent and audit event. Duplicate email
    rolls the whole transaction back (invite NOT consumed); concurrent redeems
    yield exactly one account. Least-privilege grants.
- **editorial-studio — Worker**
  - `POST /api/wall/invite-signup` (internal binding only): flag
    `PUBLIC_SIGNUP_MODE=invite` (anything else = closed), input validation, DB
    rate limit 5/min per `cf-connecting-ip`, scrypt hash, atomic redeem;
    identical generic 403 `signup_rejected` for wrong/expired/used/revoked/
    email-mismatched codes and duplicate email; 429 rate limit; 503 fail-closed.
    Raw Better Auth `POST /api/auth/sign-up/email` stays `disableSignUp: true`
    and fails.
  - `GET /api/wall/session` → `{role: OWNER|MEMBER, displayName}`; owner-only
    endpoints (`/api/wall/me|summary|articles`, `/api/research/*`) stay
    OWNER-only.
  - Operator CLI `scripts/invite-admin.mjs` (create / revoke / list) — prints
    the code once or writes it to a mode-600 file; only the hash reaches the DB.
- **essexfr-platform — Worker**
  - `POST /wall/signup` (3-step markup unchanged) forwards `{name, email,
    password, inviteCode, termsAccepted:true}` to `/api/wall/invite-signup`
    through the service binding (address/re-enter password never forwarded).
    Success → 303 `/wall/login?created=1` with the notice "Account created.
    Sign in with your email and password."; every rejection → the same 403
    generic message; 429 preserved; 5xx/unexpected → 503 deny page.
  - Member-safe landing: `/wall` and `/wall/login` (signed-in member) redirect
    to `/wall/member` — a truthful page (name, account ready, what exists now,
    what is not built yet, sign out); MEMBER never receives owner data.

## Out of scope

The rest of V50-03: community schema foundation tables, member profile/privacy
settings/directory/social, account delete/export, Resend email verification,
Turnstile, password-reset email, owner invite-management UI/API
(`POST /api/me/invites`), public registration (`PUBLIC_SIGNUP_MODE=open` is
not implemented and is treated as closed), Google/Passkey, storing the postal
Address, a Terms of Service document, real owner account creation, production
routing/DNS, Neon production migration, new secrets.

## Rollback

- `PUBLIC_SIGNUP_MODE=closed` on the studio preview Worker: invite endpoint
  answers 403 `signup_closed`; existing accounts keep working.
- Revert the platform PR (sign-up flow back to the closed 403; `/wall/member`
  disappears).
- `db-migrate down --steps 1` reverts 0010 only while no MEMBER author exists
  (the down file refuses with `CANNOT_ROLLBACK_0010_WITH_MEMBERS` otherwise).

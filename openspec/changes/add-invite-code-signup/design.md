# add-invite-code-signup — design

Date: 2026-12-26 · Coordinator: DeepSeek V4.1 Flash (Workflow v3)
Inputs: `brief.md` (treated as spec), `DECISIONS-v50-approved.md` (D3, D7),
V50-03 section of `openspec-plan.md` + `api-and-data-design.md` (registration
modes, 0010 schema/functions, `identity.consume_rate_limit`,
`identity.signup_invite`), code on main (platform `5c6199a`, studio `f7502dc`).

## 1. Surfaces and routes

| Route | Method | Where | Purpose |
|---|---|---|---|
| `/wall/signup` | GET/HEAD | platform v50 | Unchanged 3-step form; legacy → JSON 404 |
| `/wall/signup` | POST | platform v50 | Real invite-gated sign-up; 303 → `/wall/login?created=1` on success |
| `/wall/login` | GET | platform | `?created=1` notice; signed-in MEMBER → 302 `/wall/member` |
| `/wall` | GET | platform | OWNER unchanged; MEMBER → 302 `/wall/member`; anonymous → 302 `/wall/login` |
| `/wall/member` | GET/HEAD | platform v50 | Member-safe landing (truthful; no V50-03 settings/profile) |
| `/api/wall/invite-signup` | POST | studio (internal secret) | Rate limit → hash → atomic redeem |
| `/api/wall/session` | GET | studio (internal secret) | `{role: OWNER\|MEMBER, displayName}` |

Unchanged: `/wall/logout`, `/wall/setup`, `/wall/articles*`, `/wall/import`,
`/wall/media/*`, `/api/wall/me|summary|articles|auth-config|setup`,
`/api/research/*`, `/api/auth/*`, `/community*`, `/blog*`, `/media/*`, `/`.

## 2. Migration numbering

Repo ledger (applied on Neon dev): `0001…0007`. V50-04 (`0008`) and V50-05
(`0009`) are still pending (no branch/PR) → they keep their reserved numbers.
This change takes V50-03's reserved `0010` for the minimal invite slice:
`0010_signup_invite.{up,down}.sql`. The remaining V50-03 work (community
schema foundation and the rest) continues in
`0020_community_identity_privacy.{up,down}.sql` (next free after the highest
reserved `0019`) and must be applied before V50-06 (`0011`) ships; the runner
applies pending versions in ascending version order across gaps.

## 3. Data model (`0010_signup_invite`)

`identity.signup_invite` (per V50-03 design):

| Column | Type / constraint |
|---|---|
| `invite_id` | uuid PK default `gen_random_uuid()` |
| `code_hash` | text NOT NULL UNIQUE, `^[0-9a-f]{64}$` |
| `email` | text NULL, normalised lower, ≤254, contains `@` (optional binding) |
| `created_by` | uuid NOT NULL FK `identity.author` ON DELETE RESTRICT |
| `expires_at` | timestamptz NOT NULL, `> created_at` |
| `used_by` | uuid NULL FK `identity.author` ON DELETE SET NULL |
| `used_at` | timestamptz NULL |
| `revoked_at` | timestamptz NULL |
| `created_at` | timestamptz NOT NULL DEFAULT now() |

CHECK `(used_by IS NULL OR used_at IS NOT NULL)`.

`identity.author_role.chk_author_role`: `('OWNER','EDITOR')` →
`('OWNER','EDITOR','MEMBER')`.
`identity.author_details` += `terms_accepted_at timestamptz NULL`,
`terms_version text NULL` (paired-null check, version ≤60 chars).
**Address is not stored**: no design column, personal data without a
retention/export/delete design; the platform validates and drops it (never
forwarded, logged or echoed). Address storage/handling and the ToS
document/versioning remain V50-03.

### Invite code format and hashing
- Generated: `EFR-XXXXX-XXXXX-XXXXX-XXXXX` — prefix `EFR` + 20 chars of
  Crockford base32 (`0-9A-HJKMNP-TV-Z`, 100 bits from `crypto.getRandomValues`
  with rejection sampling).
- Canonical: uppercase, whitespace and hyphens stripped; shape
  `^EFR[0-9A-HJKMNP-TV-Z]{20}$`.
- `code_hash = SHA-256 hex("essexfr-signup-invite:v1:" + canonical)`.
  Plaintext never reaches the database, logs, git, PRs or screenshots.

### Functions (SECURITY DEFINER, `SET search_path = ''`, schema-qualified)
- `identity.consume_rate_limit(p_key text, p_window_ms bigint, p_limit integer) → boolean`:
  single `INSERT … ON CONFLICT (key) DO UPDATE` on `identity."rateLimit"`
  (`lastRequest` epoch ms like Better Auth, fixed window reset to 1, count
  increments; returns `count <= limit`). Range-checked.
- `identity.create_signup_invite(p_code_hash, p_email, p_created_by, p_expires_at) → uuid`:
  validates hash/email/expiry; creator must be ACTIVE OWNER/EDITOR; audit
  `invite.created` (`email_bound`, `expires_at` only).
- `identity.revoke_signup_invite(p_invite_id, p_actor_author_id) → boolean`:
  OWNER/EDITOR; sets `revoked_at` once; audit `invite.revoked`.
- `identity.redeem_signup_invite(p_code_hash, p_email, p_display_name, p_auth_user_id, p_password_hash, p_terms_version) → uuid`:
  1. shape checks (hash/email/name/user id/password hash `^[0-9a-f]{32}:[0-9a-f]{128}$`/terms version) else `SIGNUP_NOT_ACCEPTED`;
  2. atomic reservation `UPDATE identity.signup_invite SET used_at = now()
     WHERE code_hash=$1 AND used_at IS NULL AND revoked_at IS NULL AND
     expires_at > now() AND (email IS NULL OR email = $2) RETURNING invite_id`;
     0 rows → `SIGNUP_NOT_ACCEPTED` (nothing consumed);
  3. `INSERT identity."user"` (`emailVerified=false`); duplicate email
     (`unique_violation`) → `SIGNUP_NOT_ACCEPTED`, aborting the statement so
     the reservation is rolled back too (invite NOT consumed, no account);
  4. `INSERT identity.author` (ACTIVE, `display_name` = Full Name),
     `identity.author_role` (`MEMBER`), `identity.author_details`
     (`terms_accepted_at=now()`, `terms_version`), `identity.author_auth_link`
     (`credential`, user id), `identity."account"` (`credential`, accountId =
     user id, password = Better Auth hash), `UPDATE invite SET used_by`;
  5. audit `member.signup` with `actor_author_id` NULL (same pattern as
     `owner.credential_set`: the actor is the new member, recorded as
     `entity_id` and in metadata `author_id`, `invite_id`, `role`; no
     email/code). Keeping the append-only audit FK off the new author is what
     lets synthetic/dev accounts be erased again — production authors are
     retained as soft-deleted rows per V50-03 AC-03.4; returns `author_id`.

The whole function is one SQL statement = one transaction; a raised exception
rolls back every step.

### Grants
`REVOKE ALL … FROM PUBLIC` on table + functions. `app_backend`: EXECUTE on
`consume_rate_limit` and `redeem_signup_invite` only; no direct DML on
`identity.signup_invite`. `app_public_read`: nothing in identity.
`app_backup`: SELECT on `identity.signup_invite`. `app_migration`: owner
(operator CLI `SET LOCAL ROLE app_migration`).

### Down
Refuses while any `MEMBER` role row exists (`CANNOT_ROLLBACK_0010_WITH_MEMBERS`,
SQLSTATE 55000); drops functions/table/columns; restores `chk_author_role`.

## 4. Account creation through Better Auth

`createAuth(env)` keeps `disableSignUp: !allowOwnerSetup`; the invite path
never creates an `allowOwnerSetup`/sign-up-enabled instance. Raw
`POST /api/auth/sign-up/email` therefore still answers 400
`EMAIL_PASSWORD_SIGN_UP_DISABLED` and writes nothing.

The studio endpoint computes the password hash with `hashPassword` imported
from `better-auth/crypto` (same pinned 1.7.32 function Better Auth sign-in
verifies with: scrypt N=16384, r=16, p=1, dkLen=64, `salt:key` hex) and
`identity.redeem_signup_invite` writes the Better Auth tables
(`identity."user"`, `identity."account"`) in the same transaction as the
invite, author, role, link and consent. `autoSignIn: false` → no session is
created by sign-up; the member signs in at `/wall/login` through the existing
Better Auth handler. `requireEmailVerification: false` → the not-yet-verified
email can sign in (V50-03 adds Resend verification and flips this).

Why not `auth.api.signUpEmail` + compensation (owner-setup pattern)? The Neon
HTTP driver has no interactive transaction: with `autoSignIn:false` Better Auth
returns a synthetic 200 for an existing email, a crash can leave an orphan
auth user or consume the invite without an account, and the reservation is not
in the same transaction as account creation. One SQL function removes all of
those windows.

## 5. Studio endpoint `POST /api/wall/invite-signup`

1. internal secret already checked (direct public request → 404);
2. `inviteSignupEnabled(env)`: `PUBLIC_SIGNUP_MODE` trimmed lowercase `invite`
   only; `closed`/`open`/unset → 403 `signup_closed` (open NOT implemented, D3);
3. JSON body ≤8 KiB; validate `name` (1..100), `email` (syntax, ≤254 → lower),
   `password` (12..128), `inviteCode` (normalises to canonical shape),
   `termsAccepted === true` → else 400 `signup_failed`;
4. rate limit key `auth:signup:ip:<cf-connecting-ip|unknown>`, 60 000 ms, 5 →
   false = 429 `rate_limited` (DB error → 503);
5. `hashPassword(password)` runs before the invite lookup so every
   non-rate-limited attempt does the same scrypt work (no timing hint about
   code validity);
6. `SELECT identity.redeem_signup_invite($1..$6)`:
   - error containing `SIGNUP_NOT_ACCEPTED` → 403 `signup_rejected`;
   - any other error → 503 `unavailable` (fail closed);
   - success → 201 `{ok:true}`.
7. No request value is logged or echoed; responses contain fixed codes only.

## 6. Studio `GET /api/wall/session`

`resolveSessionIdentity`: Better Auth `getSession` → no user = anonymous.
Linked `identity.author` via `author_auth_link` (`credential`, user id):
- ACTIVE + `MEMBER` role (and not OWNER) → `{role:"MEMBER", displayName}` —
  `emailVerified` is NOT required yet (documented until V50-03);
- ACTIVE + `OWNER` role + `emailVerified === true` → `{role:"OWNER", displayName}`
  (mirrors `resolveOwner`);
- anything else → 403 forbidden; failures → 503 unavailable.
Owner-only endpoints keep `resolveOwner` (OWNER + verified email only) → a
MEMBER gets 403 on `/api/wall/me|summary|articles` and `/api/research/*`.

## 7. Platform `/wall/signup` and member landing

- `handleSignUp` POST: same-origin and validation unchanged (DOM order; 400
  alerts; zero backend calls on invalid input). Backend call body is exactly
  `{name, email, password, inviteCode, termsAccepted: true}` — address,
  `passwordConfirm` and the raw checkbox value are never forwarded.
  - 201 + `{ok:true}` → 303 `Location: /wall/login?created=1` (no cookie relayed);
  - 429 → 429 re-render `SIGNUP_RATE_LIMIT_ERROR`;
  - 400/403 → 403 re-render `SIGNUP_REJECTED_ERROR` (identical for every
    rejection: wrong/expired/used/revoked/mismatched code, duplicate email);
  - anything else (5xx, 404, malformed 2xx, thrown binding) → 503 deny page.
- `GET /wall/login?created=1` → notice `SIGNUP_CREATED_NOTICE`.
- `handleWall`: OWNER path unchanged (single `checkSession` call); when
  `checkSession` is forbidden, `fetchSession` MEMBER → 302 `/wall/member`;
  otherwise 403 deny. Anonymous → 302 `/wall/login`; unavailable → 503.
- `GET /wall/member` (v50 only): `fetchSession` → MEMBER renders
  `renderMemberHomePage` (public shell, `privateHeaders(mode)`): displays the
  member's own display name, "Your member account is ready", what works today
  (signed in, Discover `/community`, sign out via POST `/wall/logout`), and the
  truthful limits (member profile/settings/partner directory come in a later
  update; email verification is not available yet so the email is not
  verified; the personal research wall is for the site owner). OWNER → 302
  `/wall`; anonymous → 302 `/wall/login`; forbidden → 403; unavailable → 503.
- Legacy `V50_SHELL=off`: `/wall/signup`, `/wall/member` stay JSON 404; legacy
  login golden unchanged.

## 8. Threat notes

- **Enumeration**: one 403 body/status for every invite and duplicate-email
  state; scrypt always runs; invite validity is never revealed in the
  response. Residual: a holder of a valid unused invite can infer that an
  email is already registered because the invite stays unused after a generic
  failure (required by "invite NOT consumed on failure"); accepted for beta,
  recorded.
- **Double use**: single-statement `UPDATE … WHERE used_at IS NULL` under the
  row lock; exactly one concurrent caller wins (tested with parallel calls).
- **Plaintext code**: generated in the operator CLI, returned once to the
  caller or written to a mode-600 file; only `code_hash` is stored. Not in
  git/PR/logs/screenshots.
- **Privilege boundary**: MEMBER never satisfies `resolveOwner`; owner-only
  APIs 403; `/wall` redirects MEMBER to `/wall/member` without fetching owner
  data; `app_backend` has no direct DML on `signup_invite`.
- **CSRF**: platform same-origin `Origin` check on `/wall/signup`; the studio
  endpoint is binding-only (internal secret) and the platform is the only
  caller.
- **Fail closed**: DB/auth errors → 503, no account, invite not consumed.
- **Secrets/logging**: no new secret; request bodies (password, invite code,
  address) never logged or echoed; audit metadata carries no email/code.
- **Email verification gap**: new MEMBERs have `emailVerified=false` until
  V50-03 (Resend); sign-in is allowed by `requireEmailVerification:false`;
  recorded as an accepted V50-03 risk. No Turnstile yet (D7/V50-03); rate
  limit 5/min/IP + 100-bit single-use codes.

## 9. Rollback

`PUBLIC_SIGNUP_MODE=closed` disables the endpoint immediately; platform PR
revert restores the previous closed 403; `0010` down only before real members
exist.

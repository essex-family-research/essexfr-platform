# invite code sign-up (minimal V50-03 slice)

## ADDED Requirements

### Requirement: Invite codes are stored only as hashes in identity.signup_invite [INVITE-R1]
The `editorial-studio` migration `0010_signup_invite` SHALL create `identity.signup_invite` with `invite_id`, unique `code_hash` matching `^[0-9a-f]{64}$`, optional bound `email`, `created_by`, `expires_at`, `used_by`, `used_at`, `revoked_at`, `created_at`; SHALL add `MEMBER` to `identity.author_role`; SHALL add `terms_accepted_at` + `terms_version` to `identity.author_details`; SHALL NOT add an address column. Plaintext invite codes SHALL never be stored in the database.

#### Scenario: Schema and ledger
- **WHEN** the migration is applied to the Neon dev branch
- **THEN** `identity.signup_invite` exists with the listed columns, the unique `code_hash` constraint and the 64-hex CHECK, `chk_author_role` accepts `OWNER`, `EDITOR`, `MEMBER`, `identity.author_details` has the two consent columns, and no address column exists anywhere

#### Scenario: Hash-only storage
- **WHEN** an invite is created through the operator CLI or the database function
- **THEN** the row stores only `code_hash = sha256("essexfr-signup-invite:v1:" + canonical)` and the plaintext code is returned once to the caller or written to a mode-600 file

#### Scenario: Least-privilege grants
- **WHEN** privileges are inspected
- **THEN** `app_backend` has EXECUTE on `identity.redeem_signup_invite` and `identity.consume_rate_limit` but no table privilege on `identity.signup_invite` and no EXECUTE on create/revoke; `app_public_read` has no privilege or EXECUTE in identity; `app_backup` has SELECT on the table; PUBLIC has none

#### Scenario: Down migration is guarded
- **WHEN** `0010_signup_invite.down.sql` runs
- **THEN** it reverts the table, functions, consent columns and `chk_author_role`, and raises `CANNOT_ROLLBACK_0010_WITH_MEMBERS` instead while any MEMBER role row exists

### Requirement: Sign-up creates a MEMBER account only with a valid invite [INVITE-R2]
`POST /api/wall/invite-signup` on the studio Worker SHALL accept an invite code, verify it server-side (valid, unused, unrevoked, unexpired, email matches when bound) and create a Better Auth credential account plus an ACTIVE `MEMBER` author, role, auth link and consent record in ONE database transaction that also marks the invite used. It SHALL only run when `PUBLIC_SIGNUP_MODE=invite`. Raw Better Auth sign-up without the invite-gated path SHALL still fail.

#### Scenario: Valid invite creates a member
- **WHEN** a syntactically valid invite code (unbound or bound to the submitted email), unused, unrevoked and unexpired is submitted with a valid name, email, password and `termsAccepted:true`
- **THEN** the studio answers 201 `{ok:true}`, the invite has `used_at` and `used_by` set to the new author, the author is ACTIVE with role `MEMBER` (not OWNER/EDITOR), the Better Auth user/account rows exist with `emailVerified=false`, `author_auth_link` links the credential user, `author_details` records `terms_accepted_at` and `terms_version`, an audit `member.signup` event exists (actor NULL, entity_id + metadata `author_id`/`invite_id`/`role`, no email or code), and no session cookie is issued

#### Scenario: Member can sign in afterwards
- **WHEN** the new member signs in at `/wall/login` with email and password
- **THEN** Better Auth verifies the stored scrypt hash and returns 200 with a session; the platform relays the cookie and redirects to `/wall`, which redirects the MEMBER to `/wall/member`

#### Scenario: Raw Better Auth sign-up stays closed
- **WHEN** `POST /api/auth/sign-up/email` is called directly or with an `inviteCode` field
- **THEN** Better Auth answers 400 `EMAIL_PASSWORD_SIGN_UP_DISABLED`, no user/account/author row is created and no invite is consumed

#### Scenario: Signup flag gates the endpoint
- **WHEN** `PUBLIC_SIGNUP_MODE` is not `invite` (unset, `closed` or `open`)
- **THEN** `POST /api/wall/invite-signup` answers 403 `signup_closed` and creates or consumes nothing

#### Scenario: Binding-only endpoint
- **WHEN** `/api/wall/invite-signup` is called without the internal secret or with a wrong secret
- **THEN** the studio answers 404 like any other `/api/*` request and does nothing; non-POST answers 405

### Requirement: Single-use is atomic under concurrency [INVITE-R3]
Redeeming an invite SHALL be an atomic single-statement reservation inside the account-creation transaction so concurrent submissions with the same code yield exactly one account and one used invite.

#### Scenario: Concurrent redeems of one code
- **WHEN** many concurrent requests (HTTP endpoint or SQL function) redeem the same valid code for different emails
- **THEN** exactly one succeeds (201), every other answers the generic 403 `signup_rejected`, exactly one user, one account and one MEMBER author exist, and the invite is used once

#### Scenario: Failure does not consume the invite
- **WHEN** a redeem fails for duplicate email or any other reason
- **THEN** the transaction rolls back: no user, account, author, role, link or consent row exists and the invite remains unused

### Requirement: Rejections are generic, rate limited and fail closed [INVITE-R4]
Wrong, expired, used, revoked and email-mismatched codes and duplicate email SHALL all produce the same status and body. The endpoint SHALL be rate limited through `identity.consume_rate_limit` (5 per 60 s per `cf-connecting-ip`) and SHALL fail closed on backend errors. No request value SHALL be logged or echoed.

#### Scenario: Identical rejection matrix
- **WHEN** the endpoint receives a wrong code, an expired code, a used code, a revoked code, a bound-email mismatch or a duplicate email with an otherwise valid invite
- **THEN** every case returns the identical status 403 and byte-identical JSON body and writes no account, session or auth rows; the invite is not consumed in any failure case

#### Scenario: Rate limit
- **WHEN** more than 5 sign-up attempts arrive within 60 seconds from the same client IP
- **THEN** the excess attempts answer 429 with no database invite access; `identity.consume_rate_limit` is atomic under parallel calls (exactly `p_limit` parallel calls succeed)

#### Scenario: Fail closed
- **WHEN** the database or auth layer throws an unexpected error
- **THEN** the endpoint answers 503 `unavailable`, creates nothing and leaves the invite unused

### Requirement: MEMBER is confined to the member-safe landing [INVITE-R5]
A MEMBER session SHALL NOT reach owner-only research functions. `GET /api/wall/session` SHALL report the role; `/api/wall/me`, `/api/wall/summary`, `/api/wall/articles`, `/api/research/*` SHALL stay OWNER-only (403 for MEMBER); the platform SHALL redirect a signed-in MEMBER from `/wall` (and `/wall/login`) to `/wall/member`, which SHALL render a truthful member-safe landing without fetching owner data.

#### Scenario: Member boundary
- **WHEN** a signed-in MEMBER calls owner-only studio endpoints
- **THEN** `/api/wall/me`, `/api/wall/summary`, `/api/wall/articles` and `/api/research/articles/<id>` answer 403/404 and never return owner data; `/api/wall/session` answers 200 `{role:"MEMBER", displayName}`

#### Scenario: Member landing
- **WHEN** a signed-in MEMBER requests `/wall` or `/wall/member`
- **THEN** `/wall` answers 302 to `/wall/member` and `/wall/member` returns 200 with the member's display name, the statement that the account is ready, what exists today (Discover `/community`, sign out), and that profile/settings/directory, email verification and the owner research wall are not available to members; OWNER still gets the owner dashboard; anonymous gets 302 `/wall/login`; legacy mode keeps `/wall/member` as JSON 404

#### Scenario: Owner unchanged
- **WHEN** an OWNER with a verified email signs in
- **THEN** `/wall` still renders the owner dashboard with the same backend calls as before, and non-OWNER/non-MEMBER accounts keep the 403 deny page

### Requirement: Platform sign-up keeps the 3-step flow and never echoes or stores the address [INVITE-R6]
`POST /wall/signup` SHALL keep the 3-step form and server-side validation, forward only `{name, email, password, inviteCode, termsAccepted:true}` to `/api/wall/invite-signup`, map success to 303 `/wall/login?created=1` with the notice `Account created. Sign in with your email and password.`, map every rejection to the same 403 generic message, keep 429, and fail closed with 503 otherwise. Address SHALL be validated only and never forwarded, stored, logged or echoed.

#### Scenario: Success
- **WHEN** the backend answers 201 `{ok:true}`
- **THEN** the platform answers 303 with `Location: /wall/login?created=1`, relays no cookie, and `GET /wall/login?created=1` shows the status notice `Account created. Sign in with your email and password.`

#### Scenario: Generic failure
- **WHEN** the backend answers 400 or 403 for any reason
- **THEN** the platform answers 403 with the identical alert `Account not created. The invite code or email could not be accepted. No account was created and nothing you entered was saved.` and the HTML contains none of the submitted name, address, invite code, email or password

#### Scenario: Fail closed and rate limit
- **WHEN** the backend answers 429, 5xx, 404, a malformed 2xx or throws
- **THEN** 429 renders `Too many attempts. Wait a minute and try again.` (429) and every other case renders the 503 unavailable deny page, relays no cookie and claims no account creation

#### Scenario: Address never leaves the platform
- **WHEN** the valid form is posted
- **THEN** the backend JSON body has exactly `name`, `email`, `password`, `inviteCode` and `termsAccepted:true`; it contains no address value, no `address` key, no `passwordConfirm` and no raw checkbox value

### Requirement: Invites are created by operator tooling and the code stays secret [INVITE-R7]
`editorial-studio` SHALL provide an operator CLI (`scripts/invite-admin.mjs`) to create, revoke and list invites through the migration functions; creation SHALL require an ACTIVE OWNER/EDITOR author as `created_by`, support an optional bound email and expiry days, print the code once or write it to a mode-600 output file. Real invite codes SHALL never appear in git, PRs, logs or screenshots; QA SHALL use its own synthetic invites.

#### Scenario: Create and verify
- **WHEN** the operator creates an invite with `--out-file` and a 7+ day expiry
- **THEN** the output file is mode 600 with the single plaintext code, the database row has only the matching `code_hash`, `used_at`/`used_by`/`revoked_at` are NULL, `expires_at` is in the future, and the file content is never printed to logs

#### Scenario: Expired, revoked and bound invites
- **WHEN** an invite past `expires_at`, a revoked invite, or a bound invite with a different email is redeemed
- **THEN** it is rejected generically and stays unconsumed by that failure

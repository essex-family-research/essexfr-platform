# email verification sign-up (minimal V50-03 slice; supersedes add-invite-code-signup)

## ADDED Requirements

### Requirement: Pending registrations live in identity.signup_verification with hash-only codes [EMAILVER-R1]
Migration `0010_email_verified_signup` SHALL create `identity.signup_verification` (hash-only pending registrations with partial unique pending indexes on email and username), keep the `MEMBER` role and Terms consent columns, add a case-insensitively unique nullable `username` to `identity."user"`, add no address or phone column, and contain no invite object.

#### Scenario: Schema and ledger after revision
- **WHEN** the migration is applied to the Neon dev branch after rolling back the unmerged invite 0010
- **THEN** `identity.signup_verification` exists with the listed columns, checks, the pending-email and pending-username partial unique indexes and the 64-hex `code_hash` / 32-hex `code_salt` checks; `chk_author_role` accepts `OWNER`, `EDITOR`, `MEMBER`; `identity.author_details` has `terms_accepted_at` and `terms_version`; `identity."user"` has a nullable `username` with a `lower(username)` unique index; no address or phone column exists; `identity.signup_invite` and the invite functions do not exist in the catalog

#### Scenario: Username uniqueness is case-insensitive
- **WHEN** two users (or a user and a pending registration) claim usernames that differ only by letter case
- **THEN** the database rejects the second claim (username is normalised to lowercase and the unique index is on `lower(username)`)

#### Scenario: Hash-only storage
- **WHEN** a pending registration is created
- **THEN** the row stores only `code_salt`, `code_hash = HMAC-SHA256(K, salt + ":" + email + ":" + code)` with `K` derived from `BETTER_AUTH_SECRET`, and `token_hash = SHA-256(pending token)`; the plaintext 6-digit code, the plaintext pending token and the plaintext password are never written to the database, audit metadata, logs or responses (the password is stored only as the Better Auth scrypt hash)

#### Scenario: Least-privilege grants
- **WHEN** privileges are inspected
- **THEN** `app_backend` has EXECUTE on `identity.consume_rate_limit`, `identity.create_signup_verification`, `identity.signup_verification_live_password_hash`, `identity.signup_verification_challenge`, `identity.verify_signup_code`, `identity.refresh_signup_verification` and `identity.cancel_signup_verification`, and NO SELECT/INSERT/UPDATE/DELETE on `identity.signup_verification`; `app_public_read` has nothing in identity; `app_backup` has SELECT on the table only; PUBLIC has none

#### Scenario: Down migration is guarded
- **WHEN** `0010_email_verified_signup.down.sql` runs
- **THEN** it raises `CANNOT_ROLLBACK_0010_WITH_MEMBERS` while any MEMBER role row exists, and otherwise drops the functions and table, drops the username column/index, drops the consent columns and restores `chk_author_role` to `OWNER|EDITOR`

### Requirement: Verification codes are CSPRNG-generated and short-lived [EMAILVER-R2]
The studio SHALL generate 6 decimal digits with a CSPRNG (uniform, rejection sampled), SHALL expire each code 10 minutes after it was sent (DB `now() + 600 s`), SHALL make each code single-use, and SHALL invalidate a code after at most 5 wrong attempts, checked atomically in the database.

#### Scenario: Code format and entropy
- **WHEN** `generateVerificationCode()` is called repeatedly
- **THEN** every result matches `^[0-9]{6}$`, is produced only from `crypto.getRandomValues` with rejection sampling, and generated codes vary (no fixed/derived values)

#### Scenario: Expiry
- **WHEN** a code is verified after `expires_at` has passed
- **THEN** the database function marks the row `INVALIDATED` and returns `REJECTED`; the endpoint answers the same generic 403 as a wrong code; nothing is activated

#### Scenario: Attempts
- **WHEN** five wrong codes are submitted for the same pending email
- **THEN** each of the first five answers the generic 403 and the fifth sets `attempts = 5` and `status = 'INVALIDATED'`; the correct code submitted afterwards also answers the generic 403 and activates nothing

#### Scenario: Single use
- **WHEN** a correct code is verified twice
- **THEN** the first call consumes the pending row (`status='CONSUMED'`) and activates the account; the second answers the generic 403 and creates nothing

### Requirement: Resends are rate limited and replace the code [EMAILVER-R2b]
A resend SHALL be allowed at most once per 60 seconds per pending registration and at most 3 times per pending registration; when accepted it SHALL replace the salt and code hash, reset attempts and extend expiry by 10 minutes. Expired pending registrations SHALL NOT block re-registration.

#### Scenario: Resend cooldown and cap
- **WHEN** a resend is requested within 60 seconds of the last send, or after 3 resends, or when the pending row is expired/exhausted/absent
- **THEN** `identity.refresh_signup_verification` updates no row, no email is sent, and the endpoint still answers the same generic 202 `{ok:true}`

#### Scenario: Resend replaces the code
- **WHEN** a resend is accepted after the cooldown
- **THEN** the row receives a new salt and hash, `attempts` resets to 0, `resend_count` increments, `expires_at` is now + 10 minutes, the old code no longer verifies, and the new code verifies

#### Scenario: Expired pending email can register again
- **WHEN** a pending registration has expired and a new registration is submitted for the same email
- **THEN** the pending row is overwritten with the new details, salt, hash and expiry, and the new code activates the account

### Requirement: Rate limits apply per email and per IP [EMAILVER-R2c]
Start, resend and verify SHALL consume DB-backed fixed-window limits through `identity.consume_rate_limit` keyed by client IP and by a SHA-256 hash of the email, before any email-existence or code lookup, and SHALL answer 429 `rate_limited` identically for every email.

#### Scenario: Limits exceeded
- **WHEN** limits are exceeded for start (5 per 60 s per IP, 5 per 15 min per email hash), resend (10 per 15 min per IP plus the email bucket) or verify (10 per 60 s per IP, 15 per 15 min per email hash)
- **THEN** the endpoint answers 429 `rate_limited` before any email-existence or code lookup, identically for every email; no email is sent; limiter failure fails closed with 503

### Requirement: Starting registration (Step 1 → Step 2) sends a code via Resend [EMAILVER-R3]
`POST /api/wall/signup/start` SHALL run only with `PUBLIC_SIGNUP_MODE=verified` and the internal binding secret, accept `{name, username, email, password}`, store the pending registration, and send the 6-digit code through the Resend API from `AUTH_EMAIL_FROM` using `RESEND_API_KEY` as a plain Essex Family Research email. A taken username SHALL answer 409 `username_unavailable` with one generic message.

#### Scenario: Happy path with fake Resend
- **WHEN** a valid Step-1 registration is submitted and the Resend endpoint is a local capture with both secrets present
- **THEN** the studio answers 202 `{ok:true, pendingToken}` (64 hex), one pending row exists (`status='PENDING'`, `attempts=0`, `resend_count=0`, `expires_at = created_at + 10 min`, `token_hash = SHA-256(pendingToken)`, no Better Auth user exists yet), exactly one captured Resend request exists with `from = AUTH_EMAIL_FROM`, the recipient email, the Essex Family Research subject and plain-text body containing the 6-digit code, 10-minute expiry wording, the "ignore" line and no HTML/tracking

#### Scenario: A live pending row is not overwritten by a different password
- **WHEN** a pending registration is live (unexpired) for an email and another start is submitted for the same email with a different password
- **THEN** the studio answers the same 202 body shape with a random dummy `pendingToken`, sends no email, leaves the pending row unchanged (same username, password hash, code hash, token hash), and the dummy token cannot activate the row (generic 403); a start with the SAME password replaces the live row (new code, token, username; attempts/resend count reset) and sends a new email

#### Scenario: Existing account email is indistinguishable
- **WHEN** a registration is submitted for an email that already has a Better Auth user
- **THEN** the studio answers the same 202 `{ok:true}` as for a new email, sends no email, writes no pending row and creates nothing

#### Scenario: Taken username
- **WHEN** a registration is submitted with a username already used by an existing user or another pending registration (any letter case)
- **THEN** the studio answers 409 `username_unavailable`, writes no pending row and sends no email; the platform shows one generic message ("That username is not available. Try a different one.") without saying why

#### Scenario: Flag closed and binding only
- **WHEN** `PUBLIC_SIGNUP_MODE` is not `verified`, the request lacks the internal secret, or the method is not POST
- **THEN** the endpoint answers 403 `signup_closed`, 404 or 405 respectively and does nothing

### Requirement: Without the Resend secret nothing is sent, stored or claimed [EMAILVER-R3b]
When `RESEND_API_KEY` or `AUTH_EMAIL_FROM` is missing or blank, start and resend SHALL answer 503 `email_not_configured` before any rate-limit row, pending-row write or Resend call, and SHALL never claim that a code was sent. Resend API failures SHALL cancel the pending row and answer 503 `email_send_failed`.

#### Scenario: No secret configured
- **WHEN** `RESEND_API_KEY` or `AUTH_EMAIL_FROM` is missing/blank
- **THEN** the studio answers 503 `email_not_configured` before any rate limit, pending-row write or Resend call; the platform re-renders `/wall/signup` Step 1 with the truthful "Email verification is not available yet…" error at 503; no user/account/author/pending row exists and no email was attempted

#### Scenario: Resend API failure
- **WHEN** the Resend endpoint answers non-2xx, times out or is unreachable
- **THEN** the pending row is cancelled (`status='CANCELLED'`), the studio answers 503 `email_send_failed` with a fixed generic body, no code is logged or echoed, and nothing is activated

### Requirement: Entering the correct code and ticking Terms activates a MEMBER account atomically [EMAILVER-R4]
`POST /api/wall/signup/verify` SHALL require `termsAccepted: true` and the pending token issued by start, verify the 6-digit code server-side (HMAC recomputed in the Worker, constant-time hex compare, authoritative check in one SQL transaction) and only then activate the account: Better Auth user with `emailVerified=true` and the pending username, credential account, ACTIVE `MEMBER` author, role, auth link, Terms consent and audit event.

#### Scenario: Correct code with Terms activates
- **WHEN** the captured correct code is submitted for the pending email with `termsAccepted: true` and the pending token returned by start
- **THEN** the studio answers 200 `{ok:true}` with no cookie; the pending row is `CONSUMED` with `consumed_at`; the Better Auth user exists with `emailVerified=true` and `username`; the credential account password matches Better Auth's scrypt format and verifies at sign-in; the author is ACTIVE with role `MEMBER` only; `author_details` has `terms_accepted_at` and `terms_version` and no address; an audit `member.signup` event exists with actor NULL and metadata `{author_id, verification_id, role}` and no email/code/username

#### Scenario: Terms not ticked
- **WHEN** the correct code is submitted without `termsAccepted: true`
- **THEN** the studio answers 400 `signup_failed` and activates nothing (the pending row stays `PENDING`, no user/account/author exists)

#### Scenario: Pending token missing or wrong
- **WHEN** the correct code is submitted with a missing, malformed or wrong pending token (e.g. a dummy token returned for an existing email, or a code taken from an email nobody in this browser requested)
- **THEN** the studio answers 400 (missing/malformed) or the same generic 403 `code_rejected` (wrong token, counted as an attempt) and activates nothing; only the token issued by the start that created the row activates it

#### Scenario: Email registered mid-flow
- **WHEN** the pending email is registered by another flow between start and verify
- **THEN** the studio answers the generic 403 and the pending row is set to `INVALIDATED`

#### Scenario: Double verify and concurrent verify
- **WHEN** the same correct code is submitted twice, concurrently or sequentially
- **THEN** exactly one call answers 200 and the other(s) answer the generic 403; exactly one user, account, author and role row exist

#### Scenario: Username claimed before activation
- **WHEN** the pending username is claimed by another registration before the correct code is verified
- **THEN** the studio answers 409 `username_unavailable`, nothing is activated, and the pending row remains `PENDING`

#### Scenario: Member signs in and lands on /wall/member
- **WHEN** the activated member signs in at `/wall/login` and visits `/wall`, `/wall/login`, `/wall/articles/new` and `/wall/import`
- **THEN** sign-in succeeds and lands on `/wall/member` (no email shown); `/wall` and `/wall/login` redirect to `/wall/member`; the owner-only routes answer 403 deny with no owner data; the member session is refused by `/api/wall/me`, `/api/wall/summary`, `/api/wall/articles`

#### Scenario: Raw Better Auth sign-up stays closed
- **WHEN** `POST /api/auth/sign-up/email` is called directly (with or without extra fields)
- **THEN** Better Auth answers 400 `EMAIL_PASSWORD_SIGN_UP_DISABLED` and creates nothing

### Requirement: Resending a code is generic and rate limited [EMAILVER-R5]
`POST /api/wall/signup/resend` SHALL require the flag, binding secret, auth config and Resend config, SHALL consume the IP and email-hash rate limits, SHALL send a fresh code only when `identity.refresh_signup_verification` updated the row, and SHALL answer 202 `{ok:true}` identically whether or not a pending row exists.

#### Scenario: Resend for a pending email
- **WHEN** a resend is requested more than 60 seconds after the last send and resends remain
- **THEN** the row is updated, a second captured email contains a new code, the old code is rejected and the new code activates the account

#### Scenario: Generic answer for unknown or existing email
- **WHEN** a resend is requested for an email with no pending registration or an already-registered email
- **THEN** the studio answers 202 `{ok:true}` with no email sent and no row written, identical in status and body to the pending-email case

### Requirement: Responses are enumeration-safe and never echo secrets or input [EMAILVER-R6]
Existing vs new email, wrong vs expired vs exhausted code and unknown email SHALL produce identical status codes and response bodies at each endpoint. No password, code, display name or email SHALL be echoed, logged or stored in audit metadata; the platform SHALL map every verify rejection to one generic message.

#### Scenario: Generic matrices
- **WHEN** start is called for a new email vs an existing email, and verify is called with a wrong code, an expired code, an exhausted code, or an unknown email
- **THEN** start answers the same 202 body in both cases; verify answers the same 403 body in every case; the platform renders the same generic error message; no submitted code or password appears in any response

#### Scenario: Audit and logs are PII-free
- **WHEN** audit rows and Worker responses from start, resend, verify, activation and failure paths are inspected
- **THEN** audit `member.signup` metadata contains only `author_id`, `verification_id` and `role`; no audit event contains the code, password, email or username; the Resend failure path returns a fixed code only

### Requirement: Sign-up UI follows the new step order with email verification [EMAILVER-R7]
`/wall/signup` SHALL keep the PR #13 auth card design and tokens and follow the order fixed by Michael on 2026-12-26: Step 1 Full Name, Username, Email, Password, Re-enter Password; Step 2 verification code, Phone number, Address; Step 3 Terms checkbox with the exact sentence and Community Rules. No Invite code field or invitation wording SHALL exist. The account activates only after the correct code AND the Terms tick.

#### Scenario: Step 1 fields in the new order, no invite field
- **WHEN** `/wall/signup` is inspected in HTML and in the browser
- **THEN** Step 1 (progress "Step 1 of 3") contains, in order: Full Name, Username, Email, Password, Re-enter Password, and a `Continue` submit; there is no `inviteCode` input, no "Invite code" label and no invitation wording; the form posts natively to `POST /wall/signup`

#### Scenario: Step 1 submit sends the code and shows the verification screen
- **WHEN** a valid Step 1 is submitted while email verification is configured
- **THEN** the studio start endpoint is called (which sends the code to the Step 1 email via Resend) and the response is the verification screen (title "Verify your email", progress "Step 2 of 3") with a single 6-digit numeric code field (`inputmode="numeric"`, `autocomplete="one-time-code"`, `maxlength="6"`), Phone number, Address, a `Resend code` control with a 60 s cooldown, expiry wording mentioning 10 minutes, a "Use a different email" link, and no password, phone or address echoed back

#### Scenario: Step 2 and Step 3 final submit
- **WHEN** Step 2 is complete and the user continues to Step 3
- **THEN** Step 3 shows ONE required checkbox with the exact agreement sentence containing the dynamic full name, the Community Rules trigger and the verbatim rules dialog, and a `Create account` submit that posts `{email, code, termsAccepted}` to `/wall/signup/verify`; the account activates only when the code is correct and the box is ticked

#### Scenario: Wrong code inline error
- **WHEN** a wrong 6-digit code is submitted
- **THEN** the verification screen is re-rendered at 403 with the same generic alert, the code is not echoed, and the user can retry or resend

#### Scenario: No-JS fallback
- **WHEN** JavaScript is disabled
- **THEN** Step 1 posts natively to `/wall/signup`; the verification screen shows Step 2 and Step 3 together in flow (including the Community Rules text) and its `Resend code` and `Create account` forms post natively to `/wall/signup/resend` and `/wall/signup/verify`; server-side validation, cooldown/cap and messages apply; no control is hidden or dead

### Requirement: Auth card fits the viewport at every screen size [EMAILVER-R7b]
Step 1, the verification screen Step 2 and Step 3 SHALL fit 1440×900, 1280×700, 820×1180, 768×1024, 390×700 and 360×640: card inside the viewport, primary button visible at scrollY 0, no horizontal overflow, axe 0 violations, interactive targets ≥ 44 px.

#### Scenario: Viewport fit measured
- **WHEN** Step 1 and the verification screen Steps 2–3 are loaded at 1440×900, 1280×700, 820×1180, 768×1024, 390×700 and 360×640
- **THEN** card top ≥ 0, card bottom ≤ viewport height, primary button bottom ≤ viewport height at scrollY 0, `scrollWidth ≤ viewport width`, axe reports 0 violations and interactive targets are ≥ 44 px

### Requirement: Without the Resend secret the app is truthful everywhere [EMAILVER-R8]
When `RESEND_API_KEY` or `AUTH_EMAIL_FROM` is absent, `GET /wall/signup` SHALL show an honest "email verification is not available yet" notice and `POST /wall/signup` SHALL re-render Step 1 at 503 with a truthful error stating no account was created and nothing was saved; no code shall be claimed sent.

#### Scenario: No-secret sign-up attempt
- **WHEN** a valid Step 1 is submitted while the studio has no Resend secrets
- **THEN** the platform answers 503 with "Email verification is not available yet. No account was created and nothing you entered was saved. Please try again later."; no verification screen is shown; no email is attempted; no user, account, author or pending row exists

#### Scenario: GET notice
- **WHEN** `GET /wall/signup` is requested while unconfigured
- **THEN** the page renders Step 1 and shows the unavailable notice as `role="status"`; when configured the notice is absent

### Requirement: Member landing and MEMBER boundary are preserved [EMAILVER-R9]
`/wall/member` SHALL remain a truthful member-safe landing (display name only, no email, no owner data, sign-out form, Community link), SHALL now state that the account email address is verified and that phone number/address are not stored yet, and OWNER/editorial behaviour SHALL be unchanged. `/wall/member` SHALL remain v50-only.

#### Scenario: Member landing after activation
- **WHEN** an activated member views `/wall/member`
- **THEN** the page is 200, shows the member's display name, states that the email address is verified, does not contain the email address, phone or address, and offers sign out; OWNER visiting `/wall/member` is redirected to `/wall`; anonymous visitors are redirected to `/wall/login`; with `V50_SHELL=off` the route is a JSON 404

### Requirement: The invite direction is deleted completely [EMAILVER-R10]
The final merged code and UI SHALL contain no invite table, invite rows, invite functions, invite CLI/scripts, Invite code field, "Join with an invitation" or other invitation wording. The shell footer About link SHALL read `Create account` → `/wall/signup` on public pages and stay omitted on signed-in app pages.

#### Scenario: Grep clean
- **WHEN** both repositories' tracked source, tests, SQL and docs are grepped for `signup_invite`, `inviteCode`, `Invite code`, `invitation`, `invite-admin`, `invite-signup` and `invite` (excluding the verbatim Community Rules word "invite" and historical records listed in the evidence)
- **THEN** no invite sign-up code, UI text, SQL object or CLI remains

#### Scenario: Database clean
- **WHEN** the Neon dev branch is inspected after the migration revision
- **THEN** `identity.signup_invite` does not exist, no invite rows exist, no invite functions exist, and no synthetic member/invite test residue remains

#### Scenario: Footer label
- **WHEN** any public v50 page renders while signed out
- **THEN** the footer About column ends with `<li><a href="/wall/signup">Create account</a></li>` and contains no "Join with an invitation" or `Create free account` link; signed-in app pages omit it

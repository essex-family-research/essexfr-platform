# add-email-verification-signup — design

PIVOT from `add-invite-code-signup` (brief `brief-email-verification.md`,
2026-12-26). Reuses the stopped invite work where the brief says so; deletes
the invite direction completely.

## 1. Decision record (D3 supersession)

- Michael's decision of 2026-12-26 supersedes **D3** (invite-only beta, no
  public registration): registration is **open to anyone who verifies their
  email with a 6-digit code sent by Resend**. Recorded in the evidence packet
  (this section + proposal).
- Unchanged guardrails: D2, D4–D15; no production/DNS/cutover; no Neon
  production branch; no paid services/new dependencies; no credentials in
  chat/logs/git; generic enumeration-safe responses; MEMBER boundary; Terms
  sentence exact; Community Rules verbatim; Google/Passkey hidden.
- Reused from the invite slice: MEMBER role, consent columns, member creation
  (Better Auth user/account + ACTIVE MEMBER author + role + link + audit),
  `/wall/member` landing + redirects, `identity.consume_rate_limit`, the
  `/api/wall/session` role probe, generic-response patterns, PR #13 auth card
  design/CSS/tokens and the viewport-fit measurement matrix.
- Deleted: `identity.signup_invite`, `create/revoke/redeem_signup_invite`,
  `src/invite/*`, `src/wall/invite-signup.ts`, `scripts/invite-admin.mjs`,
  `scripts/invite-code.mjs`, the Invite code field, invite copy and the
  "Join with an invitation" footer label.

## 2. Database — migration `0010_email_verified_signup` (revised in place)

Numbering unchanged: the repo ledger has 0001…0007; V50-04=0008 and V50-05=0009
stay reserved/pending; this V50-03 slice is 0010; remaining V50-03 is planned
as 0020 (next free after the highest reserved 0019, applied before V50-06=0011
ships). 0010 was applied ONLY on Neon dev and never merged → the old
`0010_signup_invite` is rolled back on dev (`down --steps 1` — already done),
the file is renamed/edited and re-applied; recorded in the evidence packet.

### 2.1 Reused objects

- `chk_author_role` CHECK gains `MEMBER` (`OWNER|EDITOR|MEMBER`).
- `identity.author_details` += `terms_accepted_at timestamptz NULL`,
  `terms_version text NULL` with paired-null and length checks. **No address
  or phone column** — the Step-2 Phone number and Address are validated in
  the platform only (and in the browser) and are never forwarded, logged or
  stored (stated plainly in the UI hint, the member landing, the spec and the
  evidence; storing them safely with consent remains a V50-03 privacy
  decision).
- `identity.consume_rate_limit(p_key, p_window_ms, p_limit) → boolean`:
  single-statement atomic fixed-window upsert on `identity."rateLimit"`
  (same function proven by the invite slice).

### 2.2 Username on the Better Auth user row

- `identity."user"` += `username text NULL` with
  `chk_auth_user_username CHECK (username IS NULL OR username ~ '^[a-z0-9_]{3,30}$')`
  and `CREATE UNIQUE INDEX uq_auth_user_username_lower ON identity."user" (lower(username)) WHERE username IS NOT NULL`.
  Case-insensitive uniqueness in the database; stored lowercase. Existing
  owner rows keep NULL. The column is not configured as a Better Auth
  additional field: sign-in looks users up by email/credential account and is
  unaffected (verified by DB test sign-in).

### 2.3 `identity.signup_verification` (pending registration; hash only)

| column | type / constraint |
| --- | --- |
| `verification_id` | uuid PK default `gen_random_uuid()` |
| `email` | `text NOT NULL`, normalised (`= lower(btrim(email))`, ≤254, `position('@')>1`, no whitespace) |
| `username` | `text NOT NULL`, `~ '^[a-z0-9_]{3,30}$'` |
| `display_name` | `text NOT NULL`, `btrim <> ''`, ≤100 |
| `password_hash` | `text NOT NULL`, `^[0-9a-f]{32}:[0-9a-f]{128}$` (Better Auth scrypt `salt:key`; plaintext password never stored) |
| `terms_version` | `text NOT NULL`, `btrim <> ''`, ≤60 |
| `code_salt` | `text NOT NULL`, `^[0-9a-f]{32}$` (128-bit random per code) |
| `code_hash` | `text NOT NULL`, `^[0-9a-f]{64}$` (HMAC-SHA256, see §3) |
| `token_hash` | `text NOT NULL`, `^[0-9a-f]{64}$` (SHA-256 of the per-registration pending token, see §3) |
| `status` | `text NOT NULL DEFAULT 'PENDING'`, IN (`PENDING`,`CONSUMED`,`INVALIDATED`,`CANCELLED`) |
| `attempts` | `integer NOT NULL DEFAULT 0`, CHECK `0..5` |
| `resend_count` | `integer NOT NULL DEFAULT 0`, CHECK `0..3` |
| `expires_at` | `timestamptz NOT NULL`, CHECK `expires_at > created_at` |
| `last_sent_at` | `timestamptz NOT NULL DEFAULT now()` |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` |
| `consumed_at` | `timestamptz NULL`, CHECK `(status='CONSUMED') = (consumed_at IS NOT NULL)` |

Indexes:
- `uq_signup_verification_pending_email ON identity.signup_verification (email) WHERE status = 'PENDING'` — at most ONE pending registration per email.
- `uq_signup_verification_pending_username ON identity.signup_verification (username) WHERE status = 'PENDING'` — a username claimed by another pending registration is not free.
- `idx_signup_verification_status_expiry ON identity.signup_verification (status, expires_at)` — purge.

Rows in non-PENDING states accumulate only for the purge window (1 day).

### 2.4 SECURITY DEFINER functions (owner `app_migration`, `SET search_path = ''`)

1. `identity.create_signup_verification(p_email, p_username, p_display_name, p_password_hash, p_terms_version, p_code_salt, p_code_hash, p_ttl_seconds integer, p_token_hash text, p_replace_live boolean) → text`
   - Shape checks (all patterns above, TTL 60..600, email has no whitespace) →
     invalid raises `INVALID_SIGNUP_VERIFICATION_INPUT` (22023).
   - Computes `v_expires_at := now() + make_interval(secs => p_ttl_seconds)` in the DB.
   - Opportunistic purge: deletes rows with `expires_at < now() - interval '1 day'`.
   - If `EXISTS (SELECT 1 FROM identity."user" WHERE lower(email) = v_email)` →
     returns `'EMAIL_TAKEN'` (nothing written). Checked **before** the username
     check so a taken email never reveals username state.
   - If `EXISTS (identity."user" lower(username) = v_username)` OR
     `EXISTS (signup_verification PENDING username = v_username AND email <> v_email)`
     → returns `'USERNAME_TAKEN'` (nothing written).
   - **Live-row rule (cross-check pivot F1):** a LIVE (unexpired) PENDING row
     for the email is only replaced when `p_replace_live IS TRUE` — the Worker
     sets it only after `verifyPassword(submitted, row.password_hash)`
     succeeded (the same registrant fixing a detail). Otherwise the INSERT …
     `ON CONFLICT (email) WHERE status='PENDING' DO UPDATE … WHERE
     expires_at <= now()` updates nothing and the function returns
     `'PENDING_EXISTS'` (nothing written, no email sent). An EXPIRED pending
     row is always replaced, so a pending email never blocks re-registration
     after expiry.
   - Replacement (expired row, or live row with `p_replace_live = TRUE`) sets
     username/name/password_hash/terms/salt/hash/token_hash, `attempts=0`,
     `resend_count=0`, `status='PENDING'`, `expires_at`, `last_sent_at=now()`,
     `created_at=now()`, `consumed_at=NULL` → `'CREATED'`. A
     `unique_violation` on the pending username index (concurrent claim) is
     caught in a nested block and returns `'USERNAME_TAKEN'`.
2. `identity.signup_verification_live_password_hash(p_email) → text` — the
   scrypt password hash of the email's live (unexpired) PENDING row, or NULL.
   Used only by the Worker to decide `p_replace_live` (not a new exposure
   class: `app_backend` already has SELECT on `identity."account".password`).
3. `identity.signup_verification_challenge(p_email) → TABLE(code_salt text, code_hash text)`
   - Returns salt + stored hash for the email's `PENDING`, unexpired,
     `attempts < 5` row (zero rows otherwise). Never returns the password
     hash, display name or username.
4. `identity.verify_signup_code(p_email, p_candidate_hash, p_matched boolean, p_auth_user_id, p_token_hash text) → text` (`'ACTIVATED'` | `'REJECTED'` | `'USERNAME_TAKEN'`)
   - Shape checks → `'REJECTED'`.
   - `SELECT … FROM identity.signup_verification WHERE email = v_email AND status = 'PENDING' FOR UPDATE` (row lock serialises concurrent verifies). No row → `'REJECTED'`.
   - Expired → set `status='INVALIDATED'`; return `'REJECTED'`.
   - `attempts >= 5` → set `status='INVALIDATED'`; return `'REJECTED'`.
   - Hash or token mismatch (`v_row.code_hash <> p_candidate_hash` OR
     `p_matched IS NOT TRUE` OR `v_row.token_hash <> p_token_hash`) →
     `attempts = attempts + 1`, and when `attempts + 1 >= 5` set
     `status='INVALIDATED'`; return `'REJECTED'`. (Commits attempt bookkeeping.)
     The pending token was issued only to the browser that created the row, so
     a code read from somebody else's inbox cannot activate a row created by
     an attacker (F1).
   - Match → insert the Better Auth user (`emailVerified = true`, `username` from the row) inside a nested `BEGIN … EXCEPTION WHEN unique_violation`:
     - constraint `uq_auth_user_username_lower` → return `'USERNAME_TAKEN'` (pending row unchanged; the user can start again with another username);
     - any other unique violation (e.g. the email was registered between start and verify) → set the pending row `status='INVALIDATED'` (cross-check pivot F3) and return `'REJECTED'`.
     Then insert ACTIVE author, `author_role MEMBER`, `author_details (terms_accepted_at=now(), terms_version)` from the row, `author_auth_link ('credential', auth_user_id)`, `identity."account"` (credential, `accountId = auth_user_id`, scrypt `password_hash` from the row), update the pending row `status='CONSUMED', consumed_at=now()`, and insert `audit.event` (`member.signup`, `actor_author_id NULL`, `entity_type='identity.author'`, `entity_id=author_id`, metadata `{author_id, verification_id, role:'MEMBER'}` — no email/code/username). Return `'ACTIVATED'`.
   - One SQL statement ⇒ one transaction: activation and consumption commit together or not at all.
5. `identity.refresh_signup_verification(p_email, p_code_salt, p_code_hash, p_ttl_seconds integer, p_cooldown_seconds integer) → text` (`'UPDATED'` | `'NOT_UPDATED'`)
   - Shape checks (salt/hash shapes, TTL 60..600, cooldown 30..3600).
   - `UPDATE … SET code_salt, code_hash, attempts = 0, resend_count = resend_count + 1, expires_at = now() + ttl, last_sent_at = now() WHERE email = v_email AND status='PENDING' AND expires_at > now() AND attempts < 5 AND resend_count < 3 AND last_sent_at + cooldown <= now() RETURNING verification_id`.
   - No row updated → `'NOT_UPDATED'` (no pending row, cooldown active, resend cap reached, expired or exhausted).
6. `identity.cancel_signup_verification(p_email, p_code_hash) → boolean`
   - `UPDATE … SET status='CANCELLED' WHERE email = v_email AND status='PENDING' AND code_hash = p_code_hash`. Used only when the Resend send fails (so a code nobody received is not left valid).

Grants: `REVOKE ALL` from PUBLIC on the table and every function;
`GRANT EXECUTE` to `app_backend` on `consume_rate_limit`,
`create_signup_verification`, `signup_verification_live_password_hash`,
`signup_verification_challenge`, `verify_signup_code`,
`refresh_signup_verification`, `cancel_signup_verification`; **no table DML**
for `app_backend` on `identity.signup_verification`; `GRANT SELECT` on the
table to `app_backup`; nothing for `app_public_read`.

Down file: refuses (`CANNOT_ROLLBACK_0010_WITH_MEMBERS`) while any MEMBER
role row exists; otherwise drops the functions (including
`signup_verification_live_password_hash`) and the table, drops the
username index/column/check from `identity."user"`, drops the consent columns
and restores `chk_author_role` to `OWNER|EDITOR`.

## 3. Code generation, hashing and comparison

- **Generation:** 6 decimal digits from `crypto.getRandomValues` with
  rejection sampling (`uint32 < floor(2^32 / 1_000_000) * 1_000_000`, then
  `% 1_000_000`, zero-padded) — uniform over 10^6 codes, no modulo bias. CSPRNG
  only; never derived from time/random().
- **Storage:** per-code 128-bit random salt (`code_salt`, 32 hex) + keyed hash
  `code_hash = hex(HMAC-SHA256(K, code_salt + ":" + email + ":" + code))`
  where `K = HKDF-SHA256(ikm = BETTER_AUTH_SECRET, salt = "essexfr-signup-code:v1",
  info = "email-verification-code-hmac")`. `BETTER_AUTH_SECRET` already exists
  in the studio Worker (≥32 chars) — no new secret for the pepper. DB-leak-only
  brute force of a 6-digit code is infeasible without `BETTER_AUTH_SECRET`
  (10^6 × HMAC; salt prevents precomputed tables/cross-row equality). Rotating
  `BETTER_AUTH_SECRET` invalidates pending codes (acceptable, 10-minute TTL).
- **Comparison:** the Worker fetches `(code_salt, code_hash)` through
  `signup_verification_challenge`, recomputes the HMAC and compares the two
  64-hex digests with a constant-time XOR-accumulate helper
  (`constantTimeEqualHex`). The SQL function independently requires
  `code_hash = p_candidate_hash AND p_matched IS TRUE`. For an email with no
  pending row the Worker still performs a dummy HMAC over a random salt and
  calls the SQL function, so the code path does not short-circuit on row
  existence.
- **Pending token (cross-check pivot F1):** `start` also generates a 256-bit
  random token (`generatePendingToken()`, 64 hex) and stores only its SHA-256
  (`token_hash`). The raw token is returned once in the `start` 202 body to
  the platform, which writes it escaped into the verification form's hidden
  `pending` input; `verify` must present it and the SQL function requires
  `token_hash = sha256(token)` in addition to the code hash. The token is
  per-registration (kept across resends) and is never derived from the email,
  code or password. For `'EMAIL_TAKEN'` and `'PENDING_EXISTS'` the Worker
  returns a fresh random DUMMY token in the same body shape, so existing
  emails, live rows owned by someone else and new emails are indistinguishable
  while a dummy token can never activate any row.
- The plaintext code exists only in the Worker's request-scoped memory and the
  Resend request body; it is never logged, stored, echoed in HTML/JSON or put
  in audit metadata. Error paths carry fixed codes only.

## 4. Lifecycle constants

| constant | value |
| --- | --- |
| `SIGNUP_CODE_TTL_SECONDS` | 600 (10 min) |
| `MAX_VERIFY_ATTEMPTS` | 5 (then row `INVALIDATED`) |
| `RESEND_COOLDOWN_SECONDS` | 60 |
| `MAX_RESENDS_PER_REGISTRATION` | 3 |

DB-backed rate limits (`identity.consume_rate_limit`, fail-closed → 503):

| action | key | window | limit |
| --- | --- | --- | --- |
| start | `auth:signup:register:ip:<cf-connecting-ip\|unknown>` | 60 s | 5 |
| start + resend | `auth:signup:email:<sha256hex(email)>` | 15 min | 5 |
| resend | `auth:signup:resend:ip:<ip>` | 15 min | 10 |
| verify | `auth:signup:verify:ip:<ip>` | 60 s | 10 |
| verify | `auth:signup:verify:email:<sha256hex(email)>` | 15 min | 15 |

Email keys are hashed so the `identity."rateLimit"` table never holds raw
emails. All limit checks run before any email-existence or code lookup, so a
429 is identical for every email.

## 5. Studio endpoints (internal binding only; `/api/*` secret check unchanged)

Flag: `PUBLIC_SIGNUP_MODE=verified` (trimmed, case-insensitive) enables
start/resend/verify; unset/`closed`/anything else → 403 `signup_closed`.
Rollback = `closed`. Requires `isAuthConfigured(env)`.

### 5.1 `POST /api/wall/signup/start`
Body `{name, username, email, password}` (validation: name 1..100, username
3..30 `[a-z0-9_]` after trim+lowercase, email syntax ≤254, password 12..128).
The Terms tick is NOT part of this step (Step 3 comes later).
1. flag, auth config, **email config**: `RESEND_API_KEY` + `AUTH_EMAIL_FROM`
   must be non-blank (presence check only). Missing → **503 `email_not_configured`**;
   nothing written, nothing sent, no rate-limit row, no claim a code was sent.
2. Rate limits: register-by-IP then email-hash.
3. `hashPassword(password)` (Better Auth scrypt — always before any email
   lookup), CSPRNG code + salt + HMAC, `crypto.randomUUID()` auth user id.
4. `signup_verification_live_password_hash(email)` → if a live pending row
   exists, `verifyPassword(password, liveHash)` decides `replaceLive` (true
   only for the same registrant; a wrong password leaves the row untouched).
   Generate pending token + `token_hash`, CSPRNG code + salt + HMAC.
5. `identity.create_signup_verification(email, username, name, passwordHash,
   termsVersion, salt, codeHash, TTL, tokenHash, replaceLive)`:
   - `'CREATED'` → send email via Resend. Send ok → 202
     `{ok:true, pendingToken}` (the real token). Send fails
     (network/timeout/non-2xx) → `cancel_signup_verification(email, hash)`,
     503 `email_send_failed` (generic; no code or Resend body in logs/response).
   - `'EMAIL_TAKEN'` or `'PENDING_EXISTS'` (a live pending row owned by
     someone with a different password) → 202 `{ok:true, pendingToken: <random
     dummy>}` with **nothing sent and nothing written** — identical status and
     body shape to the created case (enumeration-safe; residual timing
     difference noted in the cross-check).
   - `'USERNAME_TAKEN'` → 409 `username_unavailable` (single generic wording:
     the platform says "That username is not available. Try a different one."
     — it never says whether the username exists or is reserved; usernames
     must be checkable to be usable, recorded as the accepted enumeration
     trade-off; email existence is never revealed).
6. Unexpected DB error → 503 `unavailable`. 400 `signup_failed` for bad shape.

### 5.2 `POST /api/wall/signup/resend`
Body `{email}`. Flag, auth config, email config (503 `email_not_configured`),
rate limits (resend-by-IP + email-hash), new CSPRNG code/salt/HMAC (TTL 600,
cooldown 60), `refresh_signup_verification`.
- `'UPDATED'` → send email; ok → 202; send failure → cancel (by new hash) + 503 `email_send_failed`.
- `'NOT_UPDATED'` → 202 `{ok:true}` (no send) — identical status/body for
  unknown email, already-registered email, cooldown, cap reached, expired.
Old code becomes invalid as soon as a resend updates the row.

### 5.3 `POST /api/wall/signup/verify`
Body `{email, code, termsAccepted, pendingToken}` — the final Step-3 submit.
`code` normalised (trim, strip spaces/hyphens, exactly 6 digits, else 400
`signup_failed`); `termsAccepted` MUST be `true` (else 400 `signup_failed`:
the account cannot activate without the Terms tick); `pendingToken` must be
64 lowercase hex (else 400 `signup_failed`). Flag, auth config, rate limits
(verify-by-IP + verify-by-email-hash). `signup_verification_challenge(email)`
→ compute candidate HMAC → `constantTimeEqualHex` → `verify_signup_code(email,
candidate, matched, crypto.randomUUID(), sha256(pendingToken))`. A wrong or
dummy token counts as a failed attempt (same generic 403) and can never
activate a row.
- `'ACTIVATED'` → 200 `{ok:true}` (no session, no cookie).
- `'REJECTED'` (no pending row, expired, attempts exhausted, wrong code,
  duplicate email) → **403 `code_rejected`** — one status and body.
- `'USERNAME_TAKEN'` (username claimed between Step 1 and activation) → 409 `username_unavailable`.
- 429 `rate_limited`; 503 `unavailable` on infra errors.

### 5.4 Capability probe
`GET /api/wall/auth-config` returns `{passwordResetEmail, signupEmail}` where
`signupEmail = resendConfigured(env) && emailSignupEnabled(env)` (booleans
only).

## 6. Resend email

- Endpoint `https://api.resend.com/emails` (override `RESEND_API_URL` is
  honoured ONLY when it parses as `http(s)` on `127.0.0.1`, `localhost` or
  `[::1]`; any other value is ignored → default). This is the local
  fake-Resend capture seam; never set in preview/production.
- Headers `Authorization: Bearer <RESEND_API_KEY>`, `Content-Type: application/json`;
  body `{from: AUTH_EMAIL_FROM, to:[email], subject: "Your Essex Family Research verification code", text}`. 8 s timeout (`AbortSignal.timeout`).
- Plain-text body (no HTML, no images, no tracking pixels, no marketing, no
  links other than the site name):
  ```
  Essex Family Research

  Your verification code is:

      123456

  Enter this code on the Create account page to finish creating your account.
  The code expires in 10 minutes.

  If you did not request this code, you can ignore this email. No account will
  be created without it.

  Essex Family Research
  essexfr.org
  ```
- Success = HTTP 2xx. Any other status, network error or timeout = send
  failure (generic to the user; the response body is never logged or
  returned; the code is never logged).
- Secret handling: `RESEND_API_KEY` and `AUTH_EMAIL_FROM` are read by name
  only; the presence check never returns or logs values; no secret is in git,
  `.dev.vars` for the fake run uses a clearly fake local value, and Michael
  supplies the real key directly to the Worker.

## 7. Platform UI

### 7.1 New step order (Michael, 2026-12-26) — design/responsive kept from PR #13
- **`GET /wall/signup` renders Step 1 only** (progress "Step 1 of 3", first
  segment active): Full Name, **Username**, **Email**, Password (+ hint),
  Re-enter Password, `Continue` submit. No Invite code field anywhere. When
  `signupEmail` is false a truthful `role="status"` notice is shown
  (`SIGNUP_EMAIL_UNAVAILABLE_NOTICE`).
  The form posts natively to `POST /wall/signup` (works with and without
  JavaScript). Client script `SIGNUP_SCRIPT` only adds inline validation for
  the five fields; no step navigation, no dialog, no timers.
- **`POST /wall/signup`** = moving from Step 1 to Step 2: it validates locally
  (name, username format, email, password, match), calls studio
  `POST /api/wall/signup/start` (which stores the pending registration and
  sends the 6-digit code to the Step 1 email via Resend), and on 202 renders
  the **verification screen** ("Verify your email") — the code is sent at the
  moment the user moves to Step 2.
- **Verification screen (`renderVerifyEmailPage`)** — title "Verify your
  email", subtitle "Enter the 6-digit code sent to <email>." (email escaped;
  it is the address the user just typed), same auth card/background
  photo/headline/lead/tokens as `/wall/signup` (`AUTH_MEDIA.signUp`), progress
  "Step 2 of 3". One form posting to `/wall/signup/verify` with hidden
  `email`, `name` (only feeds the Step-3 sentence; never forwarded to the
  studio on verify) and `pending` (the per-registration token returned by
  start, or a dummy for the generic existing/pending cases; forwarded on
  verify only). The resend form keeps the same hidden `pending` value.
  - **Step 2** (`section.auth-step[data-step="2"]`, active):
    - notice (`SIGNUP_VERIFY_NOTICE`): "If that email address can be
      registered, a 6-digit code has been sent to it. The code expires 10
      minutes after it is sent."
    - code field `id="signup-code" name="code"` `inputmode="numeric"`
      `autocomplete="one-time-code"` `maxlength="6"` `pattern="[0-9]{6}"`,
      hint "Enter the 6 digits from the email. The code expires 10 minutes
      after it is sent.", error slot.
    - **Phone number** field `id="signup-phone" name="phone"` type `tel`
      `autocomplete="tel"` `maxlength="40"`, error slot.
    - **Address** field `id="signup-address" name="address"`
      `autocomplete="street-address"` `maxlength="200"`, error slot; hint
      "Phone number and address are not saved yet; member profiles come in a
      later update."
    - actions: `Resend code` submit button (`formaction="/wall/signup/resend"`
      `formnovalidate`; JS disables it for 60 s after render with a
      "Resend code (60s)" countdown from `data-resend-cooldown="60"`) and
      `Continue` (`data-step-next`, Step 2 → Step 3, JS only).
  - **Step 3** (`section.auth-step[data-step="3"]`): Terms of Service checkbox
    with the exact sentence and the dynamic full name (server-rendered into
    `<span data-terms-name>`; the name comes from the Step-1 hidden field —
    never re-read from user input into HTML, always escaped), Community Rules
    link + verbatim `<dialog>` modal, `Back` (JS only) and `Create account`
    final submit (`data-verify-submit`). Account activates only after the
    correct code AND the Terms tick (final submit).
  - Link `Use a different email` → `/wall/signup`.
  - Errors: generic `SIGNUP_CODE_REJECTED_ERROR` ("That code was not accepted.
    Check the 6 digits or request a new code. Codes expire 10 minutes after
    they are sent."), rate limit, truthful email-send/unavailable messages,
    username unavailable — shown as the top `role="alert"` summary (and inline
    by JS); never echoing the code, phone or address.
  - Resend notice (generic, `role="status"`): "If a verification code is
    pending for that email, a new code has been sent. Codes can be sent at
    most once every 60 seconds, up to 3 times."
  - **No-JS fallback**: the verification screen is plain HTML — both Step 2
    and Step 3 are visible (the existing `<noscript><style>` makes
    `.auth-step` visible and lays the Community Rules dialog out in flow);
    native `required`/`pattern` validation applies; `Resend code` posts
    natively to `/wall/signup/resend` and `Create account` posts natively to
    `/wall/signup/verify` (server-side cooldown/cap and messages). With JS
    (`VERIFY_SCRIPT`, own CSP hash) only Step 2 is shown first, `Continue`
    reveals Step 3, inline errors, the terms gate, the dialog and the resend
    countdown are added. `Continue`/`Back` are never shown as dead buttons
    without JS.
- **Viewport fit**: same `AUTH_CSS` card rules; measured at 1440×900,
  1280×700, 820×1180, 768×1024, 390×700, 360×640 for Step 1, the verify
  screen Step 2 and Step 3 — card top ≥ 0, card bottom ≤ viewport height,
  primary button bottom ≤ viewport height at scrollY 0, no horizontal
  overflow, axe 0, targets ≥ 44 px.

### 7.2 Platform routes and wording
| route | behavior |
| --- | --- |
| `GET /wall/signup` | probe `auth-config` (`signupEmail`); false → honest `SIGNUP_EMAIL_UNAVAILABLE_NOTICE` notice; renders Step 1 |
| `POST /wall/signup` | local validation (name, username, email, password, match) → studio start `{name, username, email, password}`. 202 → verification screen 200. 409 → Step-1 page 409 `SIGNUP_USERNAME_UNAVAILABLE_ERROR`. 429 → Step-1 page 429 `SIGNUP_RATE_LIMIT_ERROR`. 503 `email_not_configured` → Step-1 page 503 `SIGNUP_EMAIL_UNAVAILABLE_ERROR` ("Email verification is not available yet. No account was created and nothing you entered was saved. Please try again later."). 503 `email_send_failed` → Step-1 page 503 `SIGNUP_EMAIL_FAILED_ERROR`. 403 → Step-1 page 403 `SIGNUP_UNAVAILABLE_ERROR`. 400 → Step-1 page 400 `SIGNUP_FIELDS_ERROR`. else → deny 503 |
| `POST /wall/signup/verify` | same-origin + form; local check: email syntax, 6-digit code (`SIGNUP_CODE_ERROR`), phone (`SIGNUP_PHONE_ERROR`), address (`SIGNUP_ADDRESS_ERROR`), terms ticked (`SIGNUP_TERMS_ERROR`) → 400 re-render; a missing/malformed `pending` token → 403 generic (no backend call). Studio verify `{email, code, termsAccepted:true, pendingToken}`: 200 `{ok:true}` → 303 `/wall/login?created=1`; 400/403 → verification screen 403 `SIGNUP_CODE_REJECTED_ERROR`; 409 → verification screen 409 `SIGNUP_USERNAME_UNAVAILABLE_VERIFY_ERROR`; 429 → verification screen 429 `SIGNUP_RATE_LIMIT_ERROR`; else → deny 503 |
| `POST /wall/signup/resend` | same-origin + form; email syntax (400). Studio resend `{email}`: 202 → verification screen 200 with `SIGNUP_RESEND_NOTICE`; 429 → verification screen 429; 503 `email_not_configured`/`email_send_failed` → verification screen 503 with the truthful alert; else → deny 503 |
| `GET /wall/signup/verify`, `GET /wall/signup/resend` | 302 → `/wall/signup` (v50); other methods 405 |
| `GET /wall/member` | unchanged; copy now states the email address is verified and that phone number/address are not stored yet |

Only `{name, username, email, password}` leave the platform on start;
`{email}` on resend; `{email, code, termsAccepted:true, pendingToken}` on
verify. Phone, address, re-enter password and `name`-on-verify never leave the
platform; cookies never forwarded; nothing echoed or logged.

## 8. Security analysis (feeds the V4 Pro cross-check)

- **Entropy:** 10^6 uniform per code; 5 attempts per code; per-IP and
  per-email-hash rate limits; 10-minute TTL → online guessing chance per code
  ≤ 5×10^-6 before invalidation. No rate-limit bypass via email case/space
  (email normalised before hashing).
- **Hash storage:** HMAC with a secret pepper derived from
  `BETTER_AUTH_SECRET` + per-code salt; DB row alone is not brute-forceable;
  plaintext code never persisted.
- **Expiry:** computed in the DB (`now() + ttl`), checked in SQL under the row
  lock; expired rows are invalidated on an attempt and purged opportunistically
  (1-day retention).
- **Attempts:** incremented atomically in SQL; 5th wrong attempt invalidates.
  Concurrent guesses serialise on `SELECT … FOR UPDATE`.
- **Resend abuse/cost:** 60 s cooldown per pending row, 3 resends per
  registration, 5 sends per 15 min per email hash, 10 resends per 15 min per
  IP, 5 starts per 60 s per IP. Every Resend call requires a DB row that was
  actually updated/created; existing-email and rate-limited calls send
  nothing.
- **Pending-account abuse (cross-check pivot F1 fixed):** pending rows cannot
  sign in (no Better Auth user or account exists until activation); password
  stored only as scrypt hash; display name ≤100; one pending row per email and
  per username via partial unique indexes. A LIVE pending row is never
  overwritten by a different password (generic 202, dummy token, nothing sent)
  and activation requires the per-registration pending token that only the
  browser which created the row received — so neither overwriting a victim's
  row nor using a code sent to a victim's inbox by an attacker-started
  registration can create an account with attacker-chosen credentials. An
  EXPIRED pending row is always replaced, so expiry never traps an email.
  Residual (recorded): an attacker who knows an email can start a pending row
  for it first, which sends one code email to that address and makes a
  legitimate registration with a different password a no-op until the row
  expires (≤10 minutes) or is invalidated after 5 failed attempts — a
  bounded, rate-limited sign-up nuisance, not an account takeover. Username
  collision between start and activation returns `USERNAME_TAKEN` without
  consuming/altering the pending row; an email registered mid-flow
  invalidates the pending row.
- **Enumeration:** start/resend answer identical 202 for existing, new and
  cooldown/unknown emails; verify answers identical 403 for wrong, expired,
  exhausted code and unknown/existing email; 429 identical everywhere; no
  input echoed. Username availability is a 409 single generic message (must be
  checkable for usable UX — accepted and recorded); email existence is never
  revealed by it (email-taken is checked first and answers 202). Residual:
  response time differs slightly when a real Resend call happens (documented;
  "as far as feasible").
- **Secret handling:** presence-only checks; no secret values read back or
  logged; `RESEND_API_URL` loopback-only override; no secret in git.
- **MEMBER boundary:** MEMBER requires ACTIVE author + MEMBER role + verified
  email; owner-only endpoints keep `resolveOwner`; no owner data fetched in
  member landing.
- **Raw Better Auth sign-up:** `disableSignUp: !allowOwnerSetup` unchanged →
  `POST /api/auth/sign-up/email` 400; only the verified path creates members.

## 9. Testing plan

- Studio unit: code generation uniformity/digit format, salt, HMAC
  determinism/domain separation, normalisation, constant-time compare, email
  builder/content, Resend request shape via mocked `fetch`, loopback override
  rules, failure handling, env flags.
- Studio DB integration on Neon dev (`tests/database/email-signup.test.ts`):
  schema/constraints/grants; full HTTP flow with fake Resend capture (start →
  captured code → verify → sign-in → MEMBER boundary); wrong code generic;
  5 attempts → invalidated; expiry; resend cooldown/cap; re-registration after
  expiry; existing email generic and nothing sent; username taken 409 +
  case-insensitive uniqueness; no-secret mode 503 and nothing written; Resend
  failure cancels pending; double-verify/race (SQL + HTTP); rate limits; raw
  Better Auth sign-up blocked; flag closed; binding only; audit metadata
  PII-free; synthetic cleanup.
- Platform unit: pages (Step 1 fields no invite field, verify screen markup,
  verify Step 2 + Step 3 fields, no-JS forms, CSP hashes, canonical
  messages), routes matrix (start/verify/resend mappings, generic responses,
  username 409, no echo, phone/address never forwarded, fail closed, CSRF,
  legacy 404, member landing, footer label, no invitation wording).
- Playwright local E2E with fake Resend capture: full 3 steps → code screen →
  wrong code generic → correct code → sign-in → `/wall/member`; resend
  cooldown; no-secret mode truthful error; screenshots desktop/tablet/mobile;
  viewport measurement matrix incl. code screen; axe 0; ≥44 px targets.
- Independent GLM-5.3-Flash QA on exact head SHAs; CI green → auto-merge;
  preview smoke (no secret: `/wall/signup` 200 no Invite field, submit →
  truthful unavailable error, nothing activated; `/wall/login` 200; `/wall`
  anon 302; `/community` 200; noindex/no-store).

## 10. Unverified until Michael supplies the secret

Real Resend delivery from `essexfr.org`, real inbox receipt, and Resend-side
domain/API-key behaviour cannot be proven by the team. Proof today uses a
local fake Resend endpoint that captures the exact request and code. One
exact instruction for Michael is in the evidence packet.

## 11. Cross-check resolution (DeepSeek V4 Pro pivot review, PASS WITH FIXES)

- **F1 (MEDIUM, live pending row overwrite/hijack) — FIXED**: live rows are
  never replaced without the same password, and activation requires the
  per-registration pending token (see §2.3 `token_hash`, §2.4, §3, §5.1,
  §5.3, §8); regression test in `email-signup.test.ts`.
- **F3 (LOW, email registered mid-flow left the row PENDING) — FIXED**:
  `verify_signup_code` sets `INVALIDATED` on the email-duplicate branch.
- **F2 (LOW, timing difference between EMAIL_TAKEN and CREATED) — ACCEPTED and
  recorded**: equalising the Resend network call is not required by the brief
  ("as far as feasible"); the response body is identical and the residual is
  documented. The same applies to the PENDING_EXISTS no-op path.
- **F4/F5/F6 (INFO) — noted, no change**: email rate-limit keys are unsalted
  SHA-256 (brief-mandated hashing, same pattern as existing code); the
  case-insensitive email check is stricter than the column unique constraint
  (all writers lowercase); the purge DELETE is a tiny-table scan.

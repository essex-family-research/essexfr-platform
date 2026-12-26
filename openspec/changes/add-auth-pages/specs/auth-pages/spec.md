# auth pages (sign-in / sign-up / forgot password)

## ADDED Requirements

### Requirement: Sign-in page is redesigned in v50 mode inside the shared shell [AUTH-R1]
In v50 mode `GET /wall/login` SHALL render the approved reference design inside the ONE shared v50 shell (public context, no sidebar) via `renderShellPage`: one rounded card with a left photographic panel and a right form panel. With `V50_SHELL=off` the legacy login output SHALL stay byte-identical to the Phase 1 golden.

#### Scenario: v50 sign-in page structure
- **WHEN** an anonymous visitor requests `GET /wall/login` in v50 mode
- **THEN** the page returns 200 with the public-context shell (no `<aside>`), the `<h1>` `Welcome back`, the subtitle `Welcome back! Please enter your details.`, labelled `Email` and `Password` inputs (autocomplete `email`, `current-password`), a `Remember me` checkbox checked by default, a `Forgot password` link to `/wall/forgot`, a `Sign in` submit button and the footer link `Sign up` to `/wall/signup`

#### Scenario: Left panel copy and photo
- **WHEN** the sign-in page renders
- **THEN** the left panel shows the eyebrows `ESSEX FAMILY RESEARCH` and `COMMUNITY` in white, the headline `Your research, together.`, the description `Return to your documents, research partners and private rooms — exactly where you left them.`, and the existing public-media photo `mysteries2.jpg`

#### Scenario: Hidden reference providers
- **WHEN** any auth page HTML is rendered
- **THEN** it contains no `Google`, `Passkey`, `Apple` or "or" divider control, and no inline script other than the shell script

#### Scenario: Owner setup notice survives the redesign
- **WHEN** the visitor follows `GET /wall/login?setup=ok` in v50 mode
- **THEN** the page shows the status notice `Password saved. Sign in with your email and password.` inside the new card

#### Scenario: Legacy rollback is byte-stable
- **WHEN** `V50_SHELL` is `off` / `false` / `0`
- **THEN** `/wall/login`, `/wall/login?setup=ok` and the setup/deny pages match the Phase 1 golden hashes and `legacyCsp()` exactly

### Requirement: Sign-in honours Remember me and keeps generic errors and rate limits [AUTH-R2]
`POST /wall/login` SHALL keep the same-origin checks and the server-side Better Auth sign-in through the backend binding, adding `rememberMe` from the checkbox. Wrong password and unknown email SHALL give one generic 401; rate limiting SHALL stay 429. Success SHALL answer 303 to `/wall` relaying backend cookies host-only.

#### Scenario: Remember me forwarded truthfully
- **WHEN** the form is posted with `rememberMe=on` or without it
- **THEN** the backend sign-in JSON body carries `rememberMe: true` or `rememberMe: false` respectively, and the backend `Set-Cookie` headers are relayed unchanged except host-only Domain stripping

#### Scenario: Better Auth rememberMe semantics
- **WHEN** Better Auth receives `rememberMe: true`
- **THEN** the session cookie is persistent (`Max-Age` = 12 h `expiresIn`) and the session expires in 12 h; with `rememberMe: false` the cookie is a browser-session cookie and the server expiry is 1 day

#### Scenario: Generic failure and rate limit
- **WHEN** the backend answers 401/400 or 429 to a sign-in attempt
- **THEN** the platform answers 401 with a `role="alert"` summary `Sign-in failed. Email or password was not accepted.` or 429 with `Sign-in failed. Too many sign-in attempts. Wait a minute and try again.`, without echoing the submitted email

#### Scenario: Cross-origin post rejected
- **WHEN** a `POST /wall/login` has no `Origin` or a foreign `Origin`
- **THEN** the platform answers 403 and makes no backend call

### Requirement: Sign-up page is invite-only and truthful [AUTH-R3]
In v50 mode `GET /wall/signup` SHALL render the create-account reference layout with an invite-only notice and an `Invite code` field. `POST /wall/signup` SHALL create no account, store or log no password or invite code, be rate-limited and never reveal whether an email exists. With `V50_SHELL=off` both methods SHALL answer the Phase 1 JSON 404.

#### Scenario: v50 sign-up page structure
- **WHEN** an anonymous visitor requests `GET /wall/signup` in v50 mode
- **THEN** the page returns 200 with the title `Create account`, subtitle `Three short steps. Private by default.`, a decorative three-segment progress bar with only the first segment active (`aria-label` `Step 1 of 3`, no step links), the notice `Essex Family Research is invite-only while we beta test. If you have an invitation, enter your invite code.`, fields `Invite code`, `Your name`, `Email`, `Create password` (autocomplete `off`, `name`, `email`, `new-password`), the `Continue` button and the footer `Already have an account? Sign in`

#### Scenario: Left panel copy and photo
- **WHEN** the sign-up page renders
- **THEN** the left panel shows the headline `Start with one surname.`, the description `Create a private research home, find people researching near your families, and preserve the evidence that matters.`, and the existing public-media photo `blog-card-1280.webp`

#### Scenario: Closed sign-up answers honestly
- **WHEN** a visitor submits the sign-up form with any name, email, password and invite code in v50 mode
- **THEN** the platform calls `POST /api/auth/sign-up/email` with only `{name, email, password}`, the backend (with `disableSignUp: true`) rejects it, and the platform answers 403 with a `role="alert"` summary starting `Account not created.` that states Essex Family Research is invite-only, that no account was created and that nothing entered was saved

#### Scenario: Identical answer for every email
- **WHEN** two sign-up attempts use different email addresses (existing and non-existing)
- **THEN** the status and response body are identical

#### Scenario: Rate limit preserved
- **WHEN** the backend answers 429 to the sign-up call (Better Auth DB limiter, 5/min per IP)
- **THEN** the platform answers 429 with `Too many attempts. Wait a minute and try again.`

#### Scenario: Fail closed on unexpected success
- **WHEN** the backend unexpectedly answers 2xx (even with `Set-Cookie`)
- **THEN** the platform answers the 503 unavailable deny page, relays no cookie and claims no account creation

#### Scenario: Secrets of the attempt are not echoed or persisted
- **WHEN** the sign-up form is submitted
- **THEN** the response HTML contains neither the password nor the invite code, no backend request carries the invite code, no session cookie is relayed, and no account, session or credential row is created

#### Scenario: Cross-origin and legacy
- **WHEN** `POST /wall/signup` lacks a same origin, or `/wall/signup` is requested with `V50_SHELL=off`
- **THEN** the platform answers 403 without a backend call, or the Phase 1 JSON 404 respectively

### Requirement: Forgot-password page states the email truth and wires reset only when configured [AUTH-R4]
In v50 mode `GET /wall/forgot` SHALL render the forgot-password page in the same design language and report honestly whether reset email is available (studio `GET /api/wall/auth-config`). `POST /wall/forgot` SHALL call Better Auth `request-password-reset` only when email is configured. With `V50_SHELL=off` both SHALL answer the Phase 1 JSON 404.

#### Scenario: Unavailable state on preview
- **WHEN** `RESEND_API_KEY` and `AUTH_EMAIL_FROM` are absent on the studio Worker and a visitor opens `/wall/forgot` and submits an email
- **THEN** GET returns 200 with title `Forgot password`, an email field, `Send reset link` button, footer link to `/wall/login`, and a `role="status"` notice `Password reset email is not available yet. Nothing has been sent. Please contact the site owner to reset your password.`; POST returns 503 with the same honest message as a `role="alert"` summary, makes no call to `/api/auth/request-password-reset`, and the HTML contains no claim that an email was sent

#### Scenario: Configured path (mocked, not live on preview)
- **WHEN** `passwordResetEmail` is true and a syntactically valid email is submitted
- **THEN** the platform calls `POST /api/auth/request-password-reset` with `{email, redirectTo}` and a same-origin `Origin`, maps 200 to the enumeration-safe `If an account exists for that email, a reset link is on its way.`, 429 to the rate-limit message, 5xx to `The reset email could not be sent right now. Nothing has been sent. Try again later.` (503), and answers 400 for an invalid email without calling the backend

#### Scenario: One message for existing and unknown emails
- **WHEN** the configured path receives a 200 for an existing email and for an unknown email
- **THEN** both responses have identical status and body (only input syntax errors differ)

#### Scenario: Capability unavailable
- **WHEN** the auth-config binding call fails or the backend is not configured
- **THEN** the platform fails closed with the 503 unavailable deny page and makes no reset call

#### Scenario: Cross-origin and legacy
- **WHEN** `POST /wall/forgot` lacks a same origin, or `/wall/forgot` is requested with `V50_SHELL=off`
- **THEN** the platform answers 403 without a backend call, or the Phase 1 JSON 404 respectively

### Requirement: Studio exposes the capability boolean and guards the reset endpoint [AUTH-R5]
The studio Worker SHALL expose `GET /api/wall/auth-config` returning `{passwordResetEmail: boolean}` from presence of `RESEND_API_KEY` and `AUTH_EMAIL_FROM` only, and SHALL answer `POST /api/auth/request-password-reset` with `503 {error:{code:"email_not_configured"}}` before Better Auth runs while email is unconfigured.

#### Scenario: Capability boolean without secrets
- **WHEN** `GET /api/wall/auth-config` is called through the binding
- **THEN** the response is `{passwordResetEmail:false}` when either variable is missing or blank and `{passwordResetEmail:true}` when both are present; non-GET answers 405; a request without the internal secret answers 404 like any `/api/*`; no value is ever returned or logged

#### Scenario: Guard prevents token creation and email attempts
- **WHEN** `POST /api/auth/request-password-reset` is called for an existing email while email is unconfigured
- **THEN** the studio answers 503 `email_not_configured` with no verification row written and no outbound email call (unguarded, Better Auth would write an orphan `reset-password:<token>` verification row and still answer 200 while implying an email was sent — cross-check F1)

#### Scenario: Configured request passes through
- **WHEN** both variables are present and `POST /api/auth/request-password-reset` is called
- **THEN** the request reaches Better Auth unchanged, including its DB rate limit of 3 requests per 5 minutes

### Requirement: Auth pages keep private headers, narrow CSP and existing public-media images [AUTH-R6]
Every auth page SHALL be private, `no-store`, `noindex` and served with a CSP whose `script-src` lists only the shell-script hash. On auth pages only, `img-src` SHALL be `'self' https://public-media.essexfr.org`; left-panel photos SHALL reference existing public-media objects by URL with a recorded source, never copied or moved.

#### Scenario: Headers and CSP
- **WHEN** `GET /wall/login`, `/wall/signup` or `/wall/forgot` is served in v50 mode, success or error re-render
- **THEN** the response carries `Cache-Control: private, no-store`, `Vary: Cookie`, `X-Robots-Tag: noindex, nofollow`, the robots meta, a single shell-hash CSP with the public-media image origin, and the page contains no second inline script

#### Scenario: Other routes unchanged
- **WHEN** `/community`, `/blog`, `/wall` or legacy-mode pages are served
- **THEN** their CSP (`img-src 'self'`) and headers are byte-identical to V50-02

#### Scenario: Images load from the existing public origin
- **WHEN** the pages render on preview
- **THEN** both images resolve HTTP 200 from `public-media.essexfr.org`, render with non-zero natural size and need no R2 write

### Requirement: Auth pages are token-only, responsive and accessible without JavaScript [AUTH-R7]
`AUTH_CSS` SHALL use design tokens only (no hex/rgb/named colours, no cream, no keyframes) and draw no divider lines beyond the labelled input borders. At 1440, 834 and 390 the pages SHALL have no horizontal overflow, a stacked banner-and-form layout below 900px, visible focus, ≥ 44px tap targets and 0 axe violations.

#### Scenario: CSS hygiene
- **WHEN** `AUTH_CSS` is scanned
- **THEN** it has no colour literals and no `--colors-cream`; the only `border` declarations are the input border rules; no `@keyframes`/`animation`; transitions only; balanced braces; radius 32px card, burgundy gradient pill button, white eyebrow colour token

#### Scenario: Responsive and accessible
- **WHEN** the three pages are rendered at 1440×900, 834×1112 and 390×844
- **THEN** there is no horizontal overflow, interactive targets are ≥ 44px, the mobile burger menu opens and closes, the photo panel becomes a top banner below 900px, and axe reports 0 violations in default and error states

### Requirement: Scope, traceability and rollback [AUTH-R8]
The change SHALL stay in scope: no V50-03 work, invite/member system, public registration, new secret, database migration, new dependency, or workflow/setting change. Existing tests SHALL stay intact except deliberate recorded updates, and every requirement SHALL map to tasks, tests and evidence.

#### Scenario: No out-of-scope surface
- **WHEN** the diffs are inspected
- **THEN** there is no invite table or endpoint, no enabled sign-up path, no reset landing page, no migration, no new dependency and no workflow change

#### Scenario: Traceability
- **WHEN** `tasks.md` is read with `EVIDENCE-PACKET.md`
- **THEN** each of AUTH-R1…AUTH-R8 names its tasks, tests and evidence artifacts

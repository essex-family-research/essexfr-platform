# add-auth-pages — design

Date: 2026-12-26 · Coordinator: DeepSeek V4.1 Flash (Workflow v3)
Inputs: `brief.md` + `reference/create-account-reference.png` +
`reference/welcome-back-reference.png` (treated as spec), V50-02 code on main
(platform `2b207c9`, studio `9555beb`), `DECISIONS-v50-approved.md` (D3, D7).

## 1. Surfaces and routes

| Route | Method | Mode | Purpose |
|---|---|---|---|
| `/wall/login` | GET/HEAD | v50 | Redesigned sign-in page; legacy mode byte-identical Phase 1 |
| `/wall/login` | POST | both | Existing server-side sign-in (+ `rememberMe`) |
| `/wall/signup` | GET/HEAD, POST | v50 only | Invite-only create-account page; honest closed state; legacy → JSON 404 |
| `/wall/forgot` | GET/HEAD, POST | v50 only | Forgot-password page; honest unavailable state; legacy → JSON 404 |

Unchanged: `/wall`, `/wall/logout`, `/wall/setup`, `/wall/articles*`,
`/wall/import`, `/wall/media/*`, `/community*`, `/blog*`, `/media/*`, `/`.
`/wall/setup` keeps the existing page in both modes; `/wall/login?setup=ok`
renders the preserved notice ("Password saved. Sign in with your email and
password.") inside the new card.

## 2. Module layout (platform)

- `src/wall/auth-pages.ts` (new): `AUTH_CSS`, `AUTH_MEDIA`, `AUTH_PUBLIC_MEDIA_ORIGIN`,
  `renderSignInPage`, `renderSignUpPage`, `renderForgotPasswordPage`, shared
  icons (Lucide-style stroke SVG, `aria-hidden`), shared card renderer.
  Renders through `renderShellPage({ context: "public", active: "community",
  currentPath, owner: null, extraCss: AUTH_CSS })` — the ONE shared shell, no
  second header, no extra inline script.
- `src/wall/pages.ts`: `renderLoginPage(options, mode)` keeps the exact legacy
  branch (`mode === "legacy"`, untouched bytes) and delegates `v50` to
  `renderSignInPage`. `renderSetupPage` / `renderDenyPage` untouched.
- `src/wall/backend.ts`: `signIn` gains `rememberMe: boolean` in the JSON body;
  new `signUp`, `requestPasswordReset`, `fetchAuthConfig` binding calls.
- `src/shell/script-hash.ts`: `v50Csp(extraHashes, { connectSelf, imgPublicMedia })`
  — when `imgPublicMedia` is true the header carries
  `img-src 'self' https://public-media.essexfr.org`; the default call stays
  byte-identical to V50-01/V50-02.
- `src/app.ts`: `authHeaders(mode)` (private headers + auth-page CSP),
  `handleSignUp`, `handleForgot`, `rememberMe` in `handleLogin`, route wiring
  in `handleRequest` (`wallPath === "/wall/signup" | "/wall/forgot"` only when
  `mode === "v50"`).

## 3. Visual design (from the two reference images)

Both pages: page background = soft blurred neutral backdrop derived from the
panel photo (blurred `<img>`, `aria-hidden`, covered by a translucent neutral
`--colors-tile` veil — never cream/yellow); one `.auth-card` (`max-width:
1200px`, `border-radius: 32px`, `overflow: hidden`, `--shadows-raised`) split
on wide viewports into a left photographic panel (~53%) and a right white form
panel (~47%). No border/divider lines outside the labelled input borders
(the "or" divider is gone with Google/Passkey). Burgundy `var(--colors-accent)`
is the only accent; every colour is a design token / `color-mix` /
`transparent` / `currentColor`.

- **Left panel** (`.auth-media`): photo `object-fit: cover`, bottom-up dark
  gradient (`color-mix(in srgb, var(--colors-title) …)` to `transparent`) for
  legibility; top-left eyebrow `ESSEX FAMILY RESEARCH` (white, uppercase,
  letter-spaced); bottom-left eyebrow `COMMUNITY` (white — NOT red), large
  white headline, short white description.
  - Sign-in / forgot: headline `Your research, together.` · description
    `Return to your documents, research partners and private rooms — exactly
    where you left them.` · photo `blog-card-1280.webp` (dark desk
    scene of someone writing in a notebook with a coffee cup, 1280×853).
  - Sign-up: headline `Start with one surname.` · description `Create a
    private research home, find people researching near your families, and
    preserve the evidence that matters.` · photo `wills2.jpg` ("This Indenture"
    antique handwritten ledger, 640×427 — closest to the reference ledger).
- **Right panel** (`.auth-panel`): generous padding (`clamp(28px, 4vw, 56px)`
  by `clamp(24px, 4.5vw, 64px)`); large bold `<h1>`; gray subtitle; labelled
  inputs (min-height 58px, radius 14px, 1px light border, 17px text, burgundy
  icon inside left: user / mail / lock / key); full-width burgundy gradient
  pill button with centred label and arrow `→` at the right edge; centred
  footer line with burgundy link. Larger type for older researchers (body
  text ≥ 17px).
- **Sign-in**: title `Welcome back`; subtitle `Welcome back! Please enter your
  details.`; fields `Email` / `Password`; row `Remember me` checkbox (left,
  checked by default, `accent-color` burgundy) + `Forgot password` link
  (right); button `Sign in`; footer `Don't have an account? Sign up`.
- **Sign-up**: title `Create account`; subtitle `Three short steps. Private by
  default.`; three-segment progress bar (first burgundy, rest light gray,
  `role="img" aria-label="Step 1 of 3"`, decorative only — no step
  navigation); invite-only notice; fields `Invite code` / `Your name` /
  `Email` / `Create password` (hint "Use at least 12 characters."); button
  `Continue`; footer `Already have an account? Sign in`.
- **Forgot**: title `Forgot password`; subtitle `Enter your email to request a
  link to choose a new password.`; email field; button `Send reset link`;
  footer `Remembered your password? Sign in`; honest unavailable notice when
  reset email is not configured.
- **Hidden entirely** (recorded for Michael): `Google`, `Passkey`, the "or"
  divider, the reference's mail/bell/avatar icons and the old
  Maps/Wills/Learning/Mysteries menubar (we keep the approved v50 menubar from
  the shared shell).

## 4. Responsive

- `< 900px` (mobile 390 and tablet 834): single column — the photographic
  panel becomes a shorter top banner (eyebrows + headline + description still
  readable, scaled proportionally; `min-height: clamp(240px, 38vw, 340px)`),
  form below full-width inside the same rounded card; card margins 16–24px;
  no horizontal overflow; all interactive targets ≥ 44px.
- `≥ 900px`: two halves. Max card width 1200px so 1024–1440 screens breathe;
  at 1440 the card is ~1200×~760 with a ~636px photo panel.

## 5. Functional flows (truthful state)

### 5.1 Sign-in (existing Better Auth path + rememberMe)
`POST /wall/login` (same-origin required → 403; form ≤ 8 KiB; email trimmed +
lowercased ≤ 254; password 1–128) → `POST /api/auth/sign-in/email` body
`{ email, password, rememberMe }`, `rememberMe = form.get("rememberMe") ===
"on"` (checkbox `name="rememberMe" value="on"`, checked by default; a raw POST
that omits the field therefore sends `false` — a deliberate, more-conservative
change from Better Auth's omitted-field default of true for non-form clients). Better Auth
honours it: `rememberMe: true` → persistent signed cookie with `Max-Age` =
`expiresIn` (12 h) and DB session expiry 12 h; `rememberMe: false` → session
cookie (no `Max-Age`) and DB session expiry 1 day. 200 → 303 `/wall` with all
backend `Set-Cookie` relayed host-only (existing relay). 401/400 → 401 page
with `Sign-in failed. Email or password was not accepted.` 429 → 429
`Sign-in failed. Too many sign-in attempts. Wait a minute and try again.`
503/throw → deny page 503. The submitted email is never echoed into HTML.

### 5.2 Sign-up (invite-only, closed)
`GET /wall/signup` → 200 page (invite-only notice visible, no session call).
`POST /wall/signup` (same-origin → 403; form ≤ 8 KiB; backend required):
builds `{ name, email, password }` only — the `inviteCode` field is never
forwarded, logged or stored — and calls `POST /api/auth/sign-up/email` on the
studio Worker through the binding (server-side `createAuth(env)` has
`disableSignUp: true`, so Better Auth's DB-backed rate limiter (5/min per
`cf-connecting-ip`) runs and the handler throws
`EMAIL_PASSWORD_SIGN_UP_DISABLED` before any validation or write).
Response mapping: `429` → 429 page `Too many attempts. Wait a minute and try
again.`; any other `4xx` → **403** page with `role="alert"`
`Account not created. Essex Family Research is invite-only while we beta test.
No account was created and nothing you entered was saved. The site owner sets
up accounts for invited researchers.` (malformed form → 400 `Enter your name,
email and password, then try again.`); any `2xx` → fail closed: deny page 503,
no cookie relayed, no success claim; other/throw → deny 503. No error path
echoes the email, name, password or invite code.

### 5.3 Forgot password (honest state)
Studio `GET /api/wall/auth-config` → `{ passwordResetEmail: boolean }`
(`Boolean(RESEND_API_KEY?.trim() && AUTH_EMAIL_FROM?.trim())`; names only).
`GET /wall/forgot`: backend required; fetches auth-config (null → deny 503).
`passwordResetEmail === false` → 200 page with `role="status"` notice
`Password reset email is not available yet. Nothing has been sent. Please
contact the site owner to reset your password.`; the form is still shown (for
design completeness) and POST re-renders the same honest message as
`role="alert"` with status **503**, **without** calling
`/api/auth/request-password-reset`. Studio additionally guards that endpoint:
`POST /api/auth/request-password-reset` while unconfigured → `503
{error:{code:"email_not_configured"}}` before Better Auth is invoked (no
verification token, no Resend call). Rationale (cross-check F1, verified in
Better Auth 1.7.32): unguarded, an existing email would create an orphan
`reset-password:<token>` verification row and then still return 200 —
`runInBackgroundOrAwait` swallows the `EMAIL_NOT_CONFIGURED` throw — i.e. no
500/enumeration difference, but a false "reset link is on its way" claim and a
row leak per attempt.
`passwordResetEmail === true`: local email check (`Enter a valid email
address.` 400) → `POST /api/auth/request-password-reset` `{ email, redirectTo:
<origin>/wall/reset-password }` → 200 →
`If an account exists for that email, a reset link is on its way.` (same for
existing and unknown emails); 429 → `Too many reset requests. Wait a few
minutes and try again.` (429); 400 → invalid email (400); other/throw → page
with `The reset email could not be sent right now. Nothing has been sent. Try
again later.` (503). Known limitation (cross-check F5, for V50-03): Better
Auth's `runInBackgroundOrAwait` also swallows `sendResetPassword` failures, so
a Resend outage would still yield 200 and a "reset link is on its way" page —
to be addressed when email is enabled. The landing page `/wall/reset-password`
is out of scope while email is unconfigured (recorded in the evidence packet).

## 6. Studio backend (editorial-studio, no migration, no new secret)

- `src/env.ts`: `passwordResetEmailConfigured(env)` — trimmed non-empty
  `RESEND_API_KEY` and `AUTH_EMAIL_FROM`, boolean only, never values.
- `src/app.ts`: `GET /api/wall/auth-config` (internal secret required like
  every `/api/*`; non-GET → 405) → `200 { passwordResetEmail }`; guard in
  `handleAuthRoute` before `createAuth(env)` for `POST
  /api/auth/request-password-reset` when `!passwordResetEmailConfigured(env)`
  → `503 { error: { code: "email_not_configured", message: "Password reset
  email is not available yet." } }`. Configured → unchanged Better Auth
  handler (DB rate limit `/request-password-reset` 3 / 5 min already set).
- Deployment order: studio PR merges and preview-deploys first; the platform
  handles a missing auth-config endpoint fail-closed (503/deny; shows the
  honest unavailable state), so no hard ordering break is possible.

## 7. Headers, CSP, caching

All three auth pages (GET and every error re-render) use `authHeaders(mode)`:
`Cache-Control: private, no-store`, `Vary: Cookie`, `Pragma: no-cache`,
`X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`,
`X-Robots-Tag: noindex, nofollow` + `<meta name="robots" content="noindex,
nofollow">`. v50 CSP: `default-src 'none'; style-src 'unsafe-inline';
script-src 'sha256-<SHELL_SCRIPT_HASH>'; img-src 'self'
https://public-media.essexfr.org; form-action 'self'; base-uri 'none';
frame-ancestors 'none'` — one inline script only (the shell script); no new
script, no hash change. Legacy mode keeps `legacyCsp()` byte-identical.
303 redirects keep `privateHeaders(mode)`.

## 8. Images (existing assets only, no R2 mutation)

Existing public EssexFR site imagery in the `essex-media` R2 bucket, served by
its existing custom domain `https://public-media.essexfr.org` (read-only
reference; nothing copied or moved):

| Use | URL | Bucket key | Source |
|---|---|---|---|
| Sign-up left panel | `https://public-media.essexfr.org/media/astro-public/home/wills2.jpg` | `media/astro-public/home/wills2.jpg` (640×427, 55 521 B) | Existing EssexFR home "Wills" image: "This Indenture" antique handwritten ledger — closest to the create-account reference (old ledger/archive document) |
| Sign-in + forgot left panel | `https://public-media.essexfr.org/media/astro-public/home/blog-card-1280.webp` | `media/astro-public/home/blog-card-1280.webp` (1280×853, 22 432 B) | Existing EssexFR home "blog" card: dark desk scene, someone writing in a notebook beside a coffee cup (real photo, highest resolution available) — closest usable match to the welcome-back reference (desk + handwritten notebook) |

Both returned HTTP 200 `image/jpeg` / `image/webp` on 2026-12-26 (re-verified after a visual contact-sheet review; the first survey had mislabelled two candidates). No watermark,
no invented credit. No suitable larger alternative exists in the repos or the
V50 buckets (`essexfr-research-public-assets` is empty; private-media holds
only V50-02 synthetic residue) — recorded in the evidence packet. The panel
has a dark token fallback background if the image fails to load.

## 9. Accessibility and no-JS

- Pure HTML/CSS forms (`method="post"`, no client script); the shell script is
  the only inline script. Enter submits; no fake step navigation.
- One `<h1>` per page (form title); left-panel headline is a styled `<p>`;
  decorative images `alt=""`; icons `aria-hidden="true" focusable="false"`.
- Labels bound with `for`/`id`; autocomplete `email`, `current-password`,
  `new-password`, `name`; invite code `autocomplete="off"`; password hint via
  `aria-describedby`; checkbox with visible label + screen-reader hint.
- Errors/notices are page-level `role="alert"` / `role="status"` summaries
  above the form (announced on load after a server round-trip).
- Global `:focus-visible` accent outline kept on inputs, links, checkbox and
  button (button adds the on-accent inset ring); tap targets ≥ 44px
  (checkbox label, links, button 60px, inputs 58px). Contrast: ink/title/gray
  tokens on white; white on burgundy gradient (accent `#8b071c` vs white
  ≥ 7:1); white text over photo sits on the dark bottom gradient.
- Reduced motion: transitions only; no keyframes; `prefers-reduced-motion`
  rule from `designCss()` neutralises transitions.

## 10. Threat notes (high-risk auth surface)

| Threat | Mitigation | Test / evidence |
|---|---|---|
| User enumeration on sign-in | One generic 401 message for wrong password and unknown email (Better Auth returns the same error); no echo of the email | platform route test; preview synthetic wrong-password capture |
| User enumeration on sign-up | Registration disabled before any email lookup; same 403 invite-only body for every input; rate-limit response only differs by 429 | platform route tests (different emails → identical body), studio DB test (sign-up → 400, 0 rows) |
| User enumeration on forgot | Unconfigured: one message for every email, no reset call. Configured: Better Auth's identical 200 message; local syntax 400 is input-only | platform route tests with mocked backend (existing vs unknown identical 200 body) |
| Brute force / abuse | Better Auth DB rate limiter: sign-in 5/min, sign-up 5/min, request-password-reset 3/5 min per `cf-connecting-ip` (platform forwards the header); 429 messages preserved | existing tests + preview/local 429 check |
| Invite-only enforcement must be server-side | Studio `createAuth(env)` has `disableSignUp: true` for every normal instance (`allowOwnerSetup` only in owner setup); platform maps any 4xx to 403 and never relays cookies; any unexpected 2xx is fail-closed 503 | studio DB test (sign-up → 400 + identity row counts unchanged); platform test (backend 200 + Set-Cookie → 503, no cookie) |
| Password handling | Password only in the HTTPS form body → service-binding JSON to Better Auth (logger disabled); never logged, echoed, put in HTML, query strings or URLs; sign-up path hits `disableSignUp` before any hashing/storage; invite code never forwarded | route tests assert body/HTML contain no password/invite code; code review |
| CSRF | Same-origin `Origin` check on every auth POST before any backend call (403) | route tests (missing/foreign origin → 403, 0 backend calls) |
| Clickjacking / XSS | `frame-ancestors 'none'`, CSP single hash, `default-src 'none'`, every dynamic string escaped (`escapeHtml`/`escapeAttr`), no `innerHTML` | CSP tests; render XSS tests |
| Token / email side effects while unconfigured | Studio guard returns `503 email_not_configured` before Better Auth; no verification row, no Resend call (unguarded, Better Auth would write an orphan token row and still answer 200 while implying an email was sent) | studio unit test + DB test (verification row count unchanged) |
| Secret exposure | Capability endpoint returns a boolean derived from presence only; evidence checks Worker bindings by name only | unit test; evidence packet |
| Open redirect | No redirect target from user input; 303 targets are fixed (`/wall`, `/wall/login`) | route tests |
| Body-size DoS | `readForm` 8 KiB cap | existing helper; test too-large body |

## 11. Requirements → scenarios → tasks → tests → evidence

Spec requirements AUTH-R1…AUTH-R8 live in `specs/auth-pages/spec.md`;
`tasks.md` maps each requirement to its task IDs, tests and evidence paths.

# signup-three-steps — design

Date: 2026-12-26 · Coordinator: DeepSeek V4.1 Flash (Workflow v3)
Inputs: `brief.md` incl. Supplement 1 and Supplement 2, `Community_Rules.txt`
(verbatim), `reference/create-account-reference.png`, PR #12 code on main
(`db1c274`), `DECISIONS-v50-approved.md` (D3, D7), auth-pages QA Q3/Q4.

## 1. Surfaces and routes

| Route | Method | Mode | Change |
|---|---|---|---|
| `/wall/signup` | GET/HEAD | v50 | Real 3-step form (one `<form>`), new signup script hash in CSP (`v50Csp([SIGNUP_SCRIPT_HASH], { imgPublicMedia: true })`) |
| `/wall/signup` | POST | v50 | Server-side validation of all 3 steps before any backend call; valid → today's invite-only path unchanged |
| `/wall/login`, `/wall/forgot` | GET/POST | v50 | Viewport-fit CSS only (login CSP unchanged: single shell hash). Forgot POST unavailable → message shown once |
| Footer (all v50 pages) | — | v50 | About link `Join with an invitation` → `/wall/signup`; omitted when signed in (`context === "app" && owner != null`) |
| `V50_SHELL=off` (legacy) | all | legacy | Byte-identical (golden fixtures untouched; legacy footer untouched; signup/forgot remain JSON 404) |

## 2. Module layout (platform)

- `src/wall/auth-pages.ts` (modified): `AUTH_CSS` reworked for viewport fit +
  new step/terms/dialog/error/back styles (tokens only, no borders beyond the
  labelled input borders, no keyframes); `renderSignUpPage` renders the
  3-step form; `renderAuthDocument` passes `bodyClass: "auth-shell"` to
  `renderShellPage`; forgot single-message fix; new canonical message
  constants.
- `src/wall/community-rules.ts` (new): `COMMUNITY_RULES_TEXT` (verbatim copy of
  `Community_Rules.txt`), `parseCommunityRules()` → title, updated line,
  intro, 11 sections with ordered blocks (paragraph / bullet list / numbered
  list), `renderCommunityRulesDialog()` → `<dialog>` with fixed header
  (title + close button) and scrollable `.rules-dialog-body`.
- `src/wall/signup-script.ts` (new): `SIGNUP_SCRIPT` (vanilla ES5 string, no
  backticks/`${}`) + `SIGNUP_SCRIPT_HASH` (base64 SHA-256, pinned by test).
- `src/shell/shell.ts` (modified): `ShellPageOptions.bodyClass?: string`
  (only appended when non-empty → all other pages byte-identical);
  `renderFooterElement(options)` drops the `Join with an invitation` item when
  `context === "app" && owner != null`.
- `src/shell/nav.ts` (modified): `SIGNUP_HREF = "/wall/signup"`,
  `FOOTER_ABOUT_LINKS` last item `{ label: "Join with an invitation", href:
  SIGNUP_HREF }`, `SIGNUP_HREF` added to `INTERNAL_ALLOWLIST`. `ACCOUNT_HREF`
  stays a verified external constant (still in `EXTERNAL_ALLOWLIST`, no longer
  rendered by the v50 shell).
- `src/app.ts` (modified): `handleSignUp` validates all fields + terms before
  any backend call; `signupHeaders(mode)` for `/wall/signup` (two hashes +
  public-media img-src); forgot unavailable POST passes only the alert.
  `authHeaders(mode)` for login/forgot stays exactly as today.

## 3. Sign-up form structure (HTML)

```
<form class="auth-form auth-signup" method="post" action="/wall/signup" data-signup-steps autocomplete="on">
  <div class="auth-progress" role="progressbar" aria-label="Step 1 of 3" aria-valuemin="1" aria-valuemax="3" aria-valuenow="1">3 × seg</div>
  <p class="auth-sr-only" aria-live="polite" data-step-status></p>
  <section class="auth-step is-active" data-step="1"> Full Name, Address, Continue(type=button data-step-next)
  <section class="auth-step" data-step="2"> invite notice, Invite code, Email, Password+hint, Re-enter Password, [Back][Continue]
  <section class="auth-step" data-step="3"> terms checkbox + exact sentence, Community Rules link, [Back][Create account submit], <dialog>…</dialog>
</form>
<p class="auth-footer">Already have an account? Sign in</p>
```

Field names: `name` (Full Name), `address` (Address), `inviteCode`, `email`,
`password`, `passwordConfirm` (Re-enter Password), `termsAccepted` (`value="on"`).
Autocomplete: `name`, `street-address`, `off`, `email`, `new-password`,
`new-password`. All required. Every field has `<label for>` and an inline error
paragraph `<p class="auth-error" id="…-error" role="alert" hidden></p>`; inputs
carry `aria-describedby` pointing at their error id (password: hint + error),
`aria-invalid` set/cleared by the script.

Exact Step 3 sentence (constant `SIGNUP_TERMS_*`):
`By checking this box, I, ` + `<span data-terms-name>your full name</span>` +
`, agree to the Terms of Service and Community Rules. I understand that Archive
Materials are for my personal research only, and that I must not post
pornographic material, advertising, or material copied from subscription
services, books or archives. Content that breaches the Terms may be removed
without prior notice.`
`your full name` is the fallback shown before a name is typed. "Terms of
Service" is plain text (no document/link invented); only `Community Rules` is
a link (`<a class="auth-link auth-rules-trigger" href="#community-rules"
data-rules-open aria-haspopup="dialog" aria-controls="community-rules">`) below
the sentence.

## 4. Client script (`SIGNUP_SCRIPT`) — progressive enhancement

- Runs only when `[data-signup-steps]` exists. The server renders all three
  steps WITHOUT `hidden` so the no-JS fallback shows every step; on init the
  script sets `form.noValidate = true` (HTML `required` would block submission
  from hidden steps), sets `data-enhanced="true"` on the form, hides steps
  2–3 (`hidden` attribute + CSS `[data-enhanced="true"] .auth-step` rule),
  disables the `Create account` submit until the checkbox is checked.
- `showStep(n)`: toggles `hidden`/`.is-active`, toggles `.is-active` on the
  first `n` progress segments, sets progress `aria-label` `Step n of 3` and
  `aria-valuenow` `n` (progressbar 1..3), writes
  `Step n of 3` into the polite live region, focuses the first field of the
  new step (step 3: the checkbox).
- Step validation (Continue / final submit; first invalid focused, all errors
  shown, `aria-invalid="true"`):
  - Step 1: name trimmed non-empty (`Enter your full name.`), address trimmed
    non-empty (`Enter your address.`).
  - Step 2: invite trimmed non-empty (`Enter your invite code.`); email
    non-empty and `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` (`Enter a valid email
    address.`); password ≥ 12 chars (`Use a password of at least 12
    characters.`); re-enter equals password (`The two passwords do not
    match.`).
  - Step 3: checkbox checked (`Select the box to agree to the Terms of Service
    and Community Rules.`); submit button is `disabled` while unchecked.
- Errors clear on `input` of the affected field. `Back` never clears values.
- Dynamic name: `input` on `#signup-name` → `textContent` of
  `[data-terms-name]` = trimmed value or fallback (never `innerHTML`).
- Dialog: click on trigger → `preventDefault()` + `dialog.showModal()` (focus
  the close button); `cancel` (Esc) is native; `close` → focus returns to the
  trigger; click on the dialog element itself (backdrop) closes it. Close
  button `type="button"` (inside the form, must not submit), `aria-label`
  `Close Community Rules`. Fallback when `showModal` is missing: set `open`
  attribute and focus close button.
- No `innerHTML`, `eval`, `Function`, `localStorage`, `sessionStorage`,
  `document.cookie`, `fetch`, `XMLHttpRequest`, timers.
- **No-JS fallback**: by default only `.auth-step.is-active` is displayed
  (`display: none` otherwise) so the pre-enhancement layout never lays out
  Steps 2–3 (this also avoids a WebKit stale grid-row height observed when
  the hidden steps/dialog were laid out before the script ran). A
  `<noscript><style>` block in `<head>` (`SIGNUP_NOSCRIPT_CSS`, applied ONLY
  when scripting is disabled) shows all three steps, hides the JS-only
  `Continue`/`Back` controls, shows the Community Rules `<dialog>` in flow
  below the trigger, and hides its close button; the final `Create account`
  submit posts all fields with native HTML validation (`required`,
  `type=email`, `minlength=12`). Best-effort partial-CSP fallback: if JS is
  enabled but the signup script is blocked, the trigger anchor opens the
  dialog via `.rules-dialog:target`; only Step 1 is reachable in that state
  (the shared shell itself is CSP-hash script based).

## 5. Community Rules dialog

- Content is generated from `COMMUNITY_RULES_TEXT`, a byte-for-byte copy of
  the supplied `Community_Rules.txt`; parser keeps paragraph / section
  structure: title, `Last updated: Dec 26, 2026`, intro, `<h3>` per section
  `1.`…`11.`, `<p>` paragraphs, `<ul>` for the `-` lists (§2, §3, §8), `<ol>`
  for the numbered list (§11). All text escaped with `escapeHtml`. No summary,
  no rewording, no invented clauses.
- `<dialog id="community-rules" class="rules-dialog" aria-labelledby=
  "community-rules-title">`: header row (`<h2>Community Rules</h2>` + close
  button, fixed, never scrolls) and `.rules-dialog-body` (the only scrolling
  region; `overflow-y: auto; overscroll-behavior: contain; tabindex="0"`).
- Fit: `width: min(720px, calc(100vw - 24px))`; `max-height: calc(100dvh -
  24px)`; `max-width: calc(100vw - 24px)`; margin auto → centred by the top
  layer; the page card behind does not change size. On 360×640 the dialog is
  ≤ 336×616 with the header (title + 44px close button) pinned and the body
  scrolling internally.

## 6. Server-side validation (`POST /wall/signup`, v50 only)

Order (first failure wins, HTTP 400, `role="alert"` at the top of the panel —
outside the steps — same auth-page CSP/headers, no backend call):

| Check | Message constant | Text |
|---|---|---|
| body not a form / > 8 KiB | `SIGNUP_FIELDS_ERROR` | Enter your full name, address, invite code, email and password, then try again. |
| name trimmed empty or > 100 | `SIGNUP_NAME_ERROR` | Enter your full name. |
| address trimmed empty or > 200 | `SIGNUP_ADDRESS_ERROR` | Enter your address. |
| invite code trimmed empty or > 64 | `SIGNUP_INVITE_ERROR` | Enter your invite code. |
| email fails syntax or > 254 | `EMAIL_INVALID_ERROR` | Enter a valid email address. |
| password length < 12 or > 128 | `SIGNUP_PASSWORD_ERROR` | Use a password of at least 12 characters. |
| `passwordConfirm !== password` | `SIGNUP_PASSWORD_MATCH_ERROR` | The two passwords do not match. |
| `termsAccepted !== "on"` | `SIGNUP_TERMS_ERROR` | Select the box to agree to the Terms of Service and Community Rules. |

The client script embeds the same strings (test asserts equality). On success
the payload is `{ name (trimmed, ≤100), email (trimmed, lowercased, ≤254),
password }` — identical to PR #12. Address, invite code, re-enter password and
terms flag are never forwarded; nothing is logged; nothing is stored.

## 7. Threat notes (auth = high-risk)

- **Enumeration**: every valid submission gives the same 403 body/status for
  existing and fresh emails (PR #12 property kept); validation errors depend
  only on the submitted values' shape, never on whether an account exists; no
  backend call on validation failure so the DB rate limiter is not consumed by
  malformed requests, and the closed backend remains rate-limited for valid
  ones.
- **Rate limit**: valid-looking attempts still reach
  `POST /api/auth/sign-up/email` and retain Better Auth's DB limiter (429
  preserved). Local validation short-circuits before any network call (cheap,
  stateless, no writes).
- **Raw-POST bypass**: server validates every step's fields + terms itself;
  omitting terms/re-enter/address/invite, mismatched passwords, short password
  or bad email all return 400 with no backend call and no account creation.
  Client-side `disabled` is UX only, never the control.
- **PII**: password, re-enter password, invite code, address (and name/email)
  are never logged, never written to any storage, never forwarded to the
  backend (except name/email/password as today), and never echoed in error
  pages or success/closed pages. Error pages re-render the empty form.
- **XSS / dynamic name**: the client writes the typed name with `textContent`
  only; the server never interpolates user input into HTML. A name such as
  `<img src=x onerror=alert(1)>` is escaped in any HTML context and rendered
  literally in the terms text.
- **CSP**: `script-src 'sha256-<shell>' 'sha256-<signup>'` on `/wall/signup`
  only (login/forgot keep the single shell hash; other routes unchanged); no
  `unsafe-inline` for scripts; no `connect-src` added; `form-action 'self'`.
  Signup script hash pinned by unit test computing SHA-256 of `SIGNUP_SCRIPT`.
- **CSRF / same-origin**: unchanged `isSameOriginPost` check before validation;
  cross-origin POST → 403, no backend call.
- **Dialog / focus**: native `<dialog>` + `showModal` (inert background, Esc
  closes natively), explicit focus to close button, focus restored to the
  trigger on `close`, close button `aria-label`, content scrollable by keyboard
  (`tabindex="0"`), no focus trap bugs (native), no `aria-hidden` on focused
  content.
- **No storage**: no localStorage/sessionStorage/cookies in the script; form
  values stay in DOM memory only.
- **Rollback**: legacy mode untouched — `/wall/signup` and `/wall/forgot` stay
  v50-only (Phase 1 JSON 404 with `V50_SHELL=off`), legacy login/deny golden
  fixtures byte-identical, legacy footer untouched.
- **Footer signed-in truth**: `Join with an invitation` is omitted when
  `context === "app" && owner != null` (a signed-in member is not invited to
  join); anon/public pages show it. Recorded limitation (cross-check F5):
  public-context pages resolve no session, so a signed-in member viewing a
  public page such as `/blog` still sees the link; app-context pages
  (`/community`, `/wall`, …) omit it when an owner is present.

## 8. Viewport fit and responsive design (Supplements 1 & 2)

All three auth pages get `body.auth-shell` and a compact auth-only shell variant
(inside `AUTH_CSS`, which is only emitted on auth pages):

- **Shell on auth pages**: header inner padding 6px (mobile and desktop; pill
  items stay 44px); `.app`/`.app-main` `min-height: 100dvh`; `main#main`
  `display: flex; flex: 1 1 auto; min-height: 0`; `.auth-page` is a flex
  container that centres `.auth-frame` in the space below the header;
  `.auth-page` padding ≤ 12px. The full shared footer remains below the card
  (exactly as in the reference; the page may scroll down to it, but no scroll
  is needed to see the card or the primary button).
- **Two layouts**: `≥ 900px` two halves (grid `1.12fr / 1fr`, no forced
  `min-height: 640px`, the card hugs its content); `< 900px` stacked, photo
  banner on top. On short mobile (`≤599px` and `≤760px` tall) the stacked
  photo panel is dropped entirely and the same photo remains as the blurred
  page backdrop (recorded deviation, cross-check F6) so the card + primary
  button fit 390×700 and 360×640 with readable type.
- **Height-aware compaction** (CSS variables avoided; explicit media queries):
  - desktop base (≥900px, any height): panel padding `clamp(18px,3vh,34px)`
    `clamp(28px,3.6vw,48px)` `clamp(16px,2.6vh,28px)`, title
    `clamp(2rem, 2.8vw, 2.6rem)`, inputs 50px, form/step gaps 10px, notice
    1rem padding 10/12;
  - `@media (min-width: 900px) and (max-height: 860px)` (1280×700, 1440×850):
    panel padding 16/28/14, title 1.75rem, subtitle 0.9375rem mb 8, notice
    font 0.875rem padding 8/10 mb 8, field gap 3, label 0.9375rem, inputs 46px,
    form gap 7, hint 0.8125rem lh 1.3, buttons 46px, footer 0.9375rem mt 6.
    The breakpoint is 860px (cross-check F1) so no 781–900px dead zone exists:
    the base 900+ sizing is already compact enough to fit 1440×900 and any
    height above 860px.
  - stacked `600–899px`: photo banner `min-height: clamp(120px, 20dvh, 260px)`
    and compact panel typography;
  - mobile base (≤ 599px): card margin 12px, panel padding 14px 14px 12px,
    title 1.45rem, subtitle 0.9375rem, inputs 46px, form gap 8, media banner
    compact (`min-height: clamp(84px, 14dvh, 240px)`, lead 0.9rem);
  - `@media (max-width: 599px) and (max-height: 760px)` (390×700, 360×640):
    slim banner — hide the stacked media panel entirely so the same photo
    remains as the blurred page backdrop behind the card (card = form panel
    only); panel padding 12, title 1.35rem, subtitle 0.9375rem, progress mb 8,
    notice 0.8125rem padding 8/10 mb 8, label 0.9375rem, inputs 44px, hint
    0.8125rem, footer 0.875rem; footer line 0.875rem.
- Readable type is kept (inputs/labels ≥ 15px; body ≥ 13–14px only for hints
  and compact notices), tap targets ≥ 44px (inputs 44–50px, buttons 46–52px,
  links/checkbox rows ≥ 44px).
- **Tall viewports** (1440×900, 820×1180, 768×1024): no cramped look — base
  paddings/types apply; the card is vertically centred under the header and is
  never taller than the viewport.
- **Dialog**: see §5.

Exact numbers are iterated against Playwright measurements (card rect, button
rect, scrollWidth/scrollHeight, axe) at 1440×900, 1280×700, 820×1180, 768×1024,
390×700, 360×640 for login, signup Step 1/2/3 and forgot.

## 9. Footer fix and forgot fix

- `nav.ts`: `SIGNUP_HREF`; `FOOTER_ABOUT_LINKS[3] = { label: "Join with an
  invitation", href: SIGNUP_HREF }`; `INTERNAL_ALLOWLIST` += `/wall/signup`.
  `shell.ts` `renderFooterElement(options)` uses `footerAboutLinks(options)`.
  Deliberate test updates: `nav.test.ts` (INTERNAL_ALLOWLIST list),
  `nav.test.ts`/`shell.test.ts` footer link derivation already uses the nav
  constants; new tests for the label/href and signed-in omission.
- `auth-pages.ts` `renderForgotPasswordPage`: when `emailAvailable` is false
  and `error === FORGOT_UNAVAILABLE_MESSAGE`, render only the alert (no
  `role="status"` duplicate). GET unchanged (`role="status"` once). Other
  errors alongside the unavailable notice still render status + alert.

## 10. Address storage status

No member address column exists in the studio schema (`identity."user"`:
name/email/image; `identity.author_details`: biography, avatar_media_key).
This change adds NO migration and stores NO address (nor terms acceptance):
while sign-up is closed no account is created, so storing would create orphan
PII. V50-03 must add (via an approved OpenSpec change + dev-branch migration)
an address column on `identity.author_details` (e.g. `address text NULL` with a
length check) and consent fields (terms version + accepted-at timestamp),
written only when an account is actually created after invite validation.

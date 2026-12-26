# signup three steps + Community Rules + viewport fit

## ADDED Requirements

### Requirement: Sign-up is a real three-step form in the shared v50 shell [SIGNUP-R1]
In v50 mode `GET /wall/signup` SHALL render ONE `<form method="post" action="/wall/signup">` inside the shared public-context v50 shell with three ordered steps (Step 1 identity, Step 2 invitation/email/passwords, Step 3 agreement checkbox + `Community Rules` trigger), all fields required, Google/Passkey hidden, and no invented Terms of Service document or link.

#### Scenario: Page structure and copy
- **WHEN** an anonymous visitor requests `GET /wall/signup` in v50 mode
- **THEN** the page returns 200 with title `Create account`, subtitle `Three short steps. Private by default.`, left headline `Start with one surname.` and its existing description, the existing sign-up photo, progress bar `aria-label="Step 1 of 3"` with the first segment active, the three steps in order (Step 1 `.is-active`; CSS displays only `.auth-step.is-active`, the script adds `data-enhanced="true"` and keeps only the current step active, while without JS a `<noscript><style>` block in the head shows all three steps and the Community Rules dialog in flow), the `Continue` buttons on Steps 1–2, `Back` on Steps 2–3, the final submit button labelled `Create account`, and the footer `Already have an account? Sign in`

#### Scenario: Step 1 fields
- **WHEN** Step 1 is rendered
- **THEN** it contains labelled required inputs `Full Name` (`name="name"`, `autocomplete="name"`) and `Address` (`name="address"`, `autocomplete="street-address"`) and a `Continue` button

#### Scenario: Step 2 fields and notice
- **WHEN** Step 2 is rendered
- **THEN** it keeps the invite-only notice `Essex Family Research is invite-only while we beta test. If you have an invitation, enter your invite code.` and contains labelled required inputs `Invite code` (`autocomplete="off"`), `Email` (`autocomplete="email"`), `Password` (`autocomplete="new-password"`, `minlength="12"`, hint `Use at least 12 characters. A long passphrase is easiest to remember.`) and `Re-enter Password` (`autocomplete="new-password"`), with `Back` and `Continue` buttons

#### Scenario: Step 3 sentence is exact
- **WHEN** the Step 3 agreement text is normalised (whitespace collapsed)
- **THEN** it equals `By checking this box, I, your full name, agree to the Terms of Service and Community Rules. I understand that Archive Materials are for my personal research only, and that I must not post pornographic material, advertising, or material copied from subscription services, books or archives. Content that breaches the Terms may be removed without prior notice.` with the name placeholder wrapped in a `data-terms-name` span, `termsAccepted` is a required checkbox, and `Community Rules` is the only link/button beside it

#### Scenario: Error slots
- **WHEN** the sign-up form is rendered
- **THEN** every input has `aria-describedby` pointing at an inline error element with `role="alert"` and `hidden`

### Requirement: Client-side step navigation, validation and dynamic name [SIGNUP-R2]
`/wall/signup` SHALL load one inline signup script after the shell script that validates each step before Continue, preserves values on Back, updates the progress state (`Step X of 3`), writes the typed full name into the Step 3 sentence with `textContent`, gates the final submit on the terms checkbox, and stores nothing in localStorage, sessionStorage or cookies.

#### Scenario: Continue blocks invalid steps
- **WHEN** the visitor presses `Continue` on an empty Step 1 or Step 2
- **THEN** the step does not advance, inline `role="alert"` errors are shown, `aria-invalid="true"` is set and focus moves to the first invalid field

#### Scenario: Per-field messages
- **WHEN** validation fails for the full name, address, invite code, email, password length or re-enter mismatch
- **THEN** the messages are respectively `Enter your full name.`, `Enter your address.`, `Enter your invite code.`, `Enter a valid email address.`, `Use a password of at least 12 characters.` and `The two passwords do not match.`

#### Scenario: Back preserves values
- **WHEN** the visitor fills Step 1 and Step 2, advances to Step 3 and presses `Back`
- **THEN** the previous step is shown with all entered values preserved

#### Scenario: Dynamic name is live and escaped
- **WHEN** the visitor types a name containing HTML metacharacters (e.g. `<img src=x onerror=alert(1)>`) in Step 1
- **THEN** the Step 3 sentence shows that exact text as text (no element is injected) and clearing the field restores the fallback `your full name`

#### Scenario: Terms checkbox gates submit
- **WHEN** Step 3 is shown with the checkbox unchecked
- **THEN** the `Create account` button is disabled; checking the box enables it; unchecking disables it again

#### Scenario: Progress reflects the step
- **WHEN** the visitor moves between steps
- **THEN** segments 1..n are active for Step n and the progress (`role="progressbar"`, `aria-valuemin="1"`, `aria-valuemax="3"`) has `aria-valuenow` = n and `aria-label` reading `Step 1 of 3`, `Step 2 of 3` or `Step 3 of 3`

#### Scenario: No-JS fallback
- **WHEN** scripting is disabled (no-JS)
- **THEN** all three steps are visible in order via the `<noscript><style>` block, Continue/Back controls are not shown, the final `Create account` submit is enabled, native HTML validation applies, and the Community Rules text is visible in-flow below the trigger

### Requirement: Community Rules modal shows the full verbatim text accessibly [SIGNUP-R3]
The Step 3 `Community Rules` trigger SHALL open a native `<dialog>` modal containing the FULL VERBATIM text of `Community_Rules.txt` (title, updated line, intro, sections 1–11) with the same section and list structure, a close button top-right with `aria-label`, Esc to close, focus in/out, and only the inner content region scrolling.

#### Scenario: Open and close
- **WHEN** the visitor activates `Community Rules` on Step 3
- **THEN** the dialog opens as a modal centred inside the viewport, focus moves to the close button, and activating the close button or pressing Esc closes it and returns focus to the trigger

#### Scenario: Dialog geometry at every size
- **WHEN** the modal is open at 1440×900, 1280×700, 820×1180, 768×1024, 390×700 or 360×640
- **THEN** the dialog bounding box is fully inside the viewport, the close button is inside the viewport at the top-right when opened and after scrolling the body to the bottom, no horizontal overflow exists, and the dialog body scrolls internally while the main card behind is unchanged

#### Scenario: Verbatim content
- **WHEN** the dialog's text is compared with `Community_Rules.txt` after whitespace normalisation
- **THEN** they are identical: all 11 section headings, every paragraph, the 3-item list of section 2, the 5-item list of section 3, the 7-item list of section 8 and the 3-item numbered list of section 11, rendered as `ul`/`ol` list elements where the source has lists

#### Scenario: No-JS readable
- **WHEN** the script does not run
- **THEN** the Community Rules text is displayed in-flow on the page and readable without JavaScript

### Requirement: Server-side validation rejects incomplete or inconsistent raw posts [SIGNUP-R4]
`POST /wall/signup` SHALL validate every step's fields and the terms checkbox itself before any backend call; each failure SHALL return HTTP 400 with a clear `role="alert"` message at the top of the panel, create nothing, make no backend call, and never echo submitted values.

#### Scenario: Missing or invalid fields
- **WHEN** a raw POST omits the terms checkbox, address, invite code, re-enter password or full name, or sends a mismatched re-enter password, a password shorter than 12 characters or a malformed email
- **THEN** the platform answers 400 with the matching alert (`Select the box to agree to the Terms of Service and Community Rules.`, `Enter your address.`, `Enter your invite code.`, `The two passwords do not match.`, `Enter your full name.`, `Use a password of at least 12 characters.`, `Enter a valid email address.`), makes zero backend calls and the HTML contains none of the submitted values
- **WHEN** a raw POST has a non-form content type, an array-style field name, or a body larger than 8 KiB
- **THEN** the platform answers 400 with `Enter your full name, address, invite code, email and password, then try again.`, makes zero backend calls and echoes nothing

#### Scenario: Alert is outside the steps
- **WHEN** any validation error page is rendered
- **THEN** the `role="alert"` summary appears above the progress bar, outside every step element, so it is visible without any step being active

#### Scenario: Valid submission keeps invite-only behaviour
- **WHEN** a raw POST contains every valid field including `termsAccepted=on`
- **THEN** the platform calls `POST /api/auth/sign-up/email` with only `{name, email, password}` (address, invite code, re-enter password and terms flag excluded), maps backend 4xx to the identical 403 honest invite-only page for every email, 429 to 429, and unexpected 2xx/5xx/throw to the 503 deny page with no cookie relayed

### Requirement: Strict CSP, no storage, noindex and legacy rollback [SIGNUP-R5]
`/wall/signup` SHALL send private no-store headers, noindex, and a CSP whose `script-src` lists exactly the shell hash and the signup script hash (never `unsafe-inline`) with the public-media `img-src`; login/forgot/other routes keep their CSP byte-identical and legacy mode stays byte-stable.

#### Scenario: Signup CSP
- **WHEN** any v50 `/wall/signup` response that renders the sign-up form HTML (200 GET/HEAD, 400 validation, 403 closed, 429 rate limited) is returned
- **THEN** its CSP equals `v50Csp([SIGNUP_SCRIPT_HASH], { imgPublicMedia: true })`, the body contains exactly two inline scripts (shell + signup) and no `unsafe-inline` script source; non-HTML/deny responses (405 JSON, 403 CSRF deny, 503 unavailable/fail-closed) keep their existing single-hash/JSON headers

#### Scenario: Other routes unchanged
- **WHEN** `/wall/login`, `/wall/forgot`, `/community`, `/wall`, `/blog` or `/` are requested in v50 mode
- **THEN** their CSP/headers are byte-identical to main `db1c274` (login/forgot single shell hash)

#### Scenario: Legacy rollback
- **WHEN** `V50_SHELL=off`
- **THEN** `/wall/signup` and `/wall/forgot` (GET and POST) return the Phase 1 JSON 404 and legacy golden fixtures stay unchanged

### Requirement: Address is not stored while registration is closed [SIGNUP-R6]
This change SHALL add no migration and SHALL NOT store, log, forward or echo the address or terms acceptance while registration is closed; the evidence packet SHALL state where the address would live and what V50-03 must add.

#### Scenario: Nothing persisted
- **WHEN** a valid sign-up attempt is submitted
- **THEN** the backend body contains no `address`, `inviteCode`, `passwordConfirm` or `termsAccepted`, no response HTML contains the submitted address, and the schema is unchanged

### Requirement: Auth card fits the viewport and stays readable at every screen size [AUTHFIT-R1]
The sign-in, 3-step sign-up and forgot cards SHALL be responsive at every screen size and never larger than the screen: fluid width, height-aware compaction that shrinks spacing, photo and padding before text becomes unreadable, tap targets ≥ 44px, and only the Community Rules dialog's inner region may scroll.

#### Scenario: Measured fit at every size
- **WHEN** each of login, signup Step 1, Step 2, Step 3 and forgot is loaded at 1440×900, 1280×700, 820×1180, 768×1024, 390×700 and 360×640
- **THEN** card top ≥ 0, card bottom ≤ viewport height, card width ≤ viewport width, primary button bottom ≤ viewport height at scrollY 0, `document.documentElement.scrollWidth ≤ viewport width`, and axe reports 0 violations

#### Scenario: Tall viewports not cramped
- **WHEN** the same pages are viewed at 1440×900, 820×1180 and 768×1024
- **THEN** the two-halves layout (≥ 900px) or the stacked photo banner (< 900px) is shown with base typography (inputs/labels ≥ 15px) and the card is not stretched taller than its content

### Requirement: Shell footer link joins with an invitation [SHELL-R1]
The v50 shell footer About link `Create free account` (→ `https://essexfr.org/account`) SHALL become `Join with an invitation` → `/wall/signup` on public and signed-out pages and SHALL be omitted for signed-in app-context pages; the legacy footer stays unchanged.

#### Scenario: Public page footer
- **WHEN** any public-context v50 page renders
- **THEN** its footer contains `<li><a href="/wall/signup">Join with an invitation</a></li>` as the last About item and no `Create free account` link

#### Scenario: Signed-in page footer
- **WHEN** an app-context v50 page renders with an owner
- **THEN** its footer About column omits `Join with an invitation`

### Requirement: Forgot-password POST shows the unavailable message once [FORGOT-R1]
When reset email is unconfigured, `POST /wall/forgot` SHALL show the honest unavailable message exactly once as the `role="alert"` summary, and `GET /wall/forgot` SHALL keep its wording and `role="status"` notice unchanged.

#### Scenario: Single occurrence
- **WHEN** the page HTML of an unavailable `POST /wall/forgot` response is counted
- **THEN** `Password reset email is not available yet. Nothing has been sent. Please contact the site owner to reset your password.` appears exactly once, inside `role="alert"`, with no duplicate `role="status"` copy

#### Scenario: GET unchanged
- **WHEN** `GET /wall/forgot` is requested while unconfigured
- **THEN** the same honest notice appears once as `role="status"` and no alert is shown

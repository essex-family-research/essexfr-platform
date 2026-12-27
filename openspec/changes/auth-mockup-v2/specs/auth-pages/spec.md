# auth pages (sign-in / sign-up / forgot password)

## MODIFIED Requirements

### Requirement: Sign-in page is redesigned in v50 mode inside the shared shell [AUTH-R1]
In v50 mode `GET /wall/login` SHALL render the approved auth mockup
(`mockup-auth.html`) inside the ONE shared v50 shell (public context, no
sidebar) via `renderShellPage`: one rounded card with a left photographic
tower panel (the `ESSEX FAMILY RESEARCH` pill at its top-left) and a right
placeholder-only form panel. With `V50_SHELL=off` the legacy login output
SHALL stay byte-identical to the Phase 1 golden.

#### Scenario: v50 sign-in page structure
- **WHEN** an anonymous visitor requests `GET /wall/login` in v50 mode
- **THEN** the page returns 200 with the public-context shell (no `<aside>`), the `<h1>` `Welcome back`, the subtitle `Sign in to your private research home.`, placeholder-only `Email` and `Password` inputs carrying `aria-label`s (autocomplete `email`, `current-password`, no visible `<label>`), the eye/eye-off toggle on the password field, a `Remember me` checkbox checked by default, a `Forgot password` link to `/wall/forgot`, a solid burgundy `Sign in` pill submit and the footer switch `New here? Create account` to `/wall/signup`

#### Scenario: Left panel copy and photo
- **WHEN** the sign-in page renders
- **THEN** the left panel shows the frosted uppercase pill `ESSEX FAMILY RESEARCH` (no `COMMUNITY` eyebrow), the serif headline `Your research, together.`, the description `Return to your documents, research partners and private rooms — exactly where you left them.`, and the tower image `https://public-media.essexfr.org/media/astro-public/community/strauss-western-signin-unsplash.webp`

#### Scenario: Sign-up page follows the same mockup system
- **WHEN** `GET /wall/signup` or the verification screen renders
- **THEN** the form title and the image headline are both `Create new account`, every Step-1/2 input is placeholder-only with its `aria-label` (placeholders `Full name`, `Username`, `Email`, `Password (at least 12 characters)`, `Re-enter password`, `Enter the 6-digit code`, `Phone number`, `Address`), no username/password hint line is shown, the password field carries the eye toggle, the Steps 2–3 truthful hints and the exact Terms sentence with the live full name stay verbatim, and the Step-3 Terms text sits in the mockup's grey rounded box with the Community Rules trigger below it

#### Scenario: Eye toggle is progressive enhancement only
- **WHEN** `/wall/login` or `/wall/signup` renders with and without JavaScript
- **THEN** the toggle button renders with both Lucide svgs and the `hidden` attribute; its hashed script unhides it and flips `type`, `aria-label` (`Show password` / `Hide password`) and `data-shown` (CSS swaps the icons) — with JavaScript off no dead button is shown and no inline handler exists

#### Scenario: Hidden reference providers
- **WHEN** any auth page HTML is rendered
- **THEN** it contains no `Google`, `Passkey`, `Apple` or "or" divider control, and only the allowed inline scripts (shell everywhere; + `EYE_SCRIPT` on `/wall/login`, + `SIGNUP_SCRIPT` on `/wall/signup`, + `VERIFY_SCRIPT` on the verification screen)

#### Scenario: Owner setup notice survives the redesign
- **WHEN** the visitor follows `GET /wall/login?setup=ok` in v50 mode
- **THEN** the page shows the status notice `Password saved. Sign in with your email and password.` inside the new card

#### Scenario: Legacy rollback is byte-stable
- **WHEN** `V50_SHELL` is `off` / `false` / `0`
- **THEN** `/wall/login`, `/wall/login?setup=ok` and the setup/deny pages match the Phase 1 golden hashes and `legacyCsp()` exactly

### Requirement: Auth pages keep private headers, narrow CSP and existing public-media images [AUTH-R6]
Every auth page SHALL be private, `no-store`, `noindex` and served with a CSP whose `script-src` lists the shell-script hash plus, only where the page serves a second inline script, that script's own SHA-256 hash — never `unsafe-inline`. On auth pages only, `img-src` SHALL be `'self' https://public-media.essexfr.org`; the left-panel photo SHALL be the single R2 tower object on the `community/` media prefix, referenced by URL with a recorded source, never bundled, copied or moved.

#### Scenario: Headers and CSP
- **WHEN** `GET /wall/login`, `/wall/signup` or `/wall/forgot` is served in v50 mode, success or error re-render
- **THEN** the response carries `Cache-Control: private, no-store`, `Vary: Cookie`, `X-Robots-Tag: noindex, nofollow`, the robots meta and the public-media image origin; `/wall/login` lists exactly the shell hash + `EYE_SCRIPT_HASH`, `/wall/signup` the shell hash + `SIGNUP_SCRIPT_HASH`, the verification screen the shell hash + `VERIFY_SCRIPT_HASH`, and `/wall/forgot` the single shell hash — each with no second script beyond those

#### Scenario: Other routes unchanged
- **WHEN** `/community`, `/blog`, `/wall` or legacy-mode pages are served
- **THEN** their CSP (`img-src 'self'`) and headers are byte-identical to V50-02

#### Scenario: The tower image loads from the existing public origin
- **WHEN** the pages render on preview
- **THEN** `https://public-media.essexfr.org/media/astro-public/community/strauss-western-signin-unsplash.webp` resolves HTTP 200 `image/webp` with non-zero natural size (verified byte-identical to the workspace copy) and the change performs no R2 write

### Requirement: Auth pages are token-only, responsive and accessible without JavaScript [AUTH-R7]
`AUTH_CSS` SHALL use design tokens only (no hex/rgb/named colours, no cream, no keyframes) and draw no divider lines beyond the input border rules. Burgundy `--colors-accent` SHALL appear only on the primary button and the checkbox. The card SHALL never be taller than the viewport at any size: it is capped with `max-height: calc(100dvh - …)` and the form scrolls INSIDE the panel, with the primary button reachable. At 1440, 834 and 390 the pages SHALL have no horizontal overflow, the mockup split (image wider than form, ~865px card) from 761px and a stacked layout below it, visible focus, ≥ 44px tap targets and 0 axe violations.

#### Scenario: CSS hygiene
- **WHEN** `AUTH_CSS` is scanned
- **THEN** it has no colour literals and no `--colors-cream`; the only `border` declarations are the input border rules and `border: 0` resets; no `@keyframes`/`animation`; transitions only; balanced braces; a 28px-radius desktop card in an 865px frame; one solid `var(--colors-accent)` pill button; the eyebrow colour token `var(--colors-on-accent)`; and every `var(--colors-accent)` use sits on `.auth-submit…` or `.auth-check input`

#### Scenario: Viewport-fit hard rule
- **WHEN** any auth page is laid out at 1440×900, 1280×700, 834×1112, 390×844 or 360×640
- **THEN** the card's height never exceeds the viewport (capped + inner `overflow-y: auto` panel), the primary button is inside the card and reachable, and no element overflows horizontally

#### Scenario: Responsive and accessible
- **WHEN** the three pages are rendered at 1440×900, 834×1112 and 390×844
- **THEN** there is no horizontal overflow, interactive targets are ≥ 44px, the mobile burger menu opens and closes (never replaced by a CTA), the photo panel is a 72px pill strip below 761px and hidden on short mobile, and axe reports 0 violations in default and error states

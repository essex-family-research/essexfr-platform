// Auth pages in the approved reference design (v50 mode only), restyled to the
// APPROVED auth mockup (`mockup-auth.html`, Michael approved 2026-12-26;
// OpenSpec change `auth-mockup-v2`):
//   /wall/login   — Welcome back (sign-in)
//   /wall/signup  — Create new account, Step 1 (Full Name, Username, Email,
//                   Password, Re-enter Password); submitting it sends the
//                   6-digit code and renders the verification screen
//   verification  — rendered by POST /wall/signup (and re-rendered by
//                   /wall/signup/verify and /wall/signup/resend): Step 2
//                   (code, Phone number, Address, Resend code) + Step 3
//                   (Terms + Community Rules, Create account)
//   /wall/forgot  — Forgot password (honest email-unavailable state)
//
// Mockup rules (auth-mockup-v2): placeholder-only inputs (NO visible labels;
// every input keeps its aria-label), minimal text (no username/password hint
// lines), a Lucide eye/eye-off toggle on the password fields (hashed
// EYE_SCRIPT on /wall/login, folded into SIGNUP_SCRIPT for /wall/signup), the
// `ESSEX FAMILY RESEARCH` pill at the top-left of the image column on both
// sign-in and sign-up, sign-up title/headline `Create new account`, the card
// capped near the viewport with the form scrolling INSIDE the panel (Michael's
// hard rule: the auth box is never taller than the viewport), desktop columns
// image ~471px / form ~394px inside a ~865px card, burgundy
// `--colors-accent` ONLY on the primary button and the checkbox, white page
// and card backgrounds.
//
// The left-panel image is the R2 object Michael supplied
// (`essex-media/media/astro-public/community/strauss-western-signin-unsplash.webp`
// → https://public-media.essexfr.org/media/astro-public/community/strauss-western-signin-unsplash.webp),
// referenced by URL only — never bundled, copied or moved (Michael's rule
// 2026-12-26 night; supersedes the old `home/` photo references).
// KEEP unchanged: every piece of real logic — Better Auth sign-in with the
// generic error, Remember me, the anti-enumeration responses, the 3-step
// email-verified sign-up, the exact Terms sentence with the live full name,
// the Community Rules dialog and the forgot-password flow. The verification
// code stays ONE 6-digit `code` input (the server contract; the mockup's
// six-box widget is a declared presentation deviation in the PR).
//
// OpenSpec changes `add-auth-pages` (AUTH-R1…R7), `signup-three-steps`
// (AUTHFIT-R1, FORGOT-R1), `add-email-verification-signup` (EMAILVER-R7/R7b/R8)
// and `auth-mockup-v2` (supersedes their markup/copy scenarios: placeholder
// inputs, pill eyebrow, tower image, single solid burgundy button). Every page
// composes the ONE shared v50 shell through renderShellPage (public context:
// menubar + burger + footer, no sidebar). `/wall/signup` adds the
// progressive-enhancement script `SIGNUP_SCRIPT` (served with its own CSP
// hash) plus the Community Rules `<dialog>`; `/wall/login` adds `EYE_SCRIPT`;
// forgot keeps the single shell-script hash. Colours come from design tokens
// only (burgundy `--colors-accent` is the sole accent and appears only on the
// primary button and the checkbox; no cream, no hex/rgb/named literals); the
// only `border` declarations are the input borders and `border: 0` resets.
// Legacy (V50_SHELL=off) rendering never reaches this module.

import { escapeAttr, escapeHtml } from "../design/components";
import { renderShellPage } from "../shell/shell";
import {
  COMMUNITY_RULES_TITLE,
  renderCommunityRulesDialog,
} from "./community-rules";
import { EYE_SCRIPT, SIGNUP_SCRIPT, VERIFY_SCRIPT } from "./signup-script";

/** Existing public-media custom domain (R2 bucket `essex-media`, read-only reference). */
export const AUTH_PUBLIC_MEDIA_ORIGIN = "https://public-media.essexfr.org";

/**
 * The approved tower image for BOTH panels (auth-mockup-v2): the single R2
 * object Michael supplied, referenced by URL on the community media prefix.
 * Local visual QA serves the workspace copy through Playwright route
 * interception only — nothing is bundled or committed.
 */
export const AUTH_TOWER_IMAGE = `${AUTH_PUBLIC_MEDIA_ORIGIN}/media/astro-public/community/strauss-western-signin-unsplash.webp`;

export const AUTH_MEDIA = {
  signIn: AUTH_TOWER_IMAGE,
  signUp: AUTH_TOWER_IMAGE,
} as const;

// ---------------------------------------------------------------------------
// User-facing copy (canonical; one string per message, never echoes input)
// ---------------------------------------------------------------------------

export const SIGNIN_GENERIC_ERROR = "Sign-in failed. Email or password was not accepted.";
export const SIGNIN_RATE_LIMIT_ERROR =
  "Sign-in failed. Too many sign-in attempts. Wait a minute and try again.";
export const SIGNIN_FIELDS_ERROR = "Sign-in failed. Enter your email and password.";

/** `GET /wall/signup` notice while RESEND_API_KEY / AUTH_EMAIL_FROM are absent. */
export const SIGNUP_EMAIL_UNAVAILABLE_NOTICE =
  "Email verification is not available yet. New accounts cannot be created right now, and nothing you enter will be saved.";
/** POST /wall/signup when the studio answers 503 email_not_configured. */
export const SIGNUP_EMAIL_UNAVAILABLE_ERROR =
  "Email verification is not available yet. No account was created and nothing you entered was saved. Please try again later.";
/** POST /wall/signup or /wall/signup/resend when Resend could not send. */
export const SIGNUP_EMAIL_FAILED_ERROR =
  "The verification email could not be sent right now. No account was created and nothing you entered was saved. Please try again later.";
/** POST /wall/signup when sign-up is closed (403) — no claim of success. */
export const SIGNUP_UNAVAILABLE_ERROR =
  "Account creation is not available right now. No account was created and nothing you entered was saved.";
/** `GET /wall/login?created=1` after a successful verification (no auto sign-in). */
export const SIGNUP_CREATED_NOTICE =
  "Account created. Sign in with your email and password.";
export const SIGNUP_RATE_LIMIT_ERROR = "Too many attempts. Wait a minute and try again.";
export const SIGNUP_FIELDS_ERROR =
  "Enter your full name, username, email and password, then try again.";
export const SIGNUP_NAME_ERROR = "Enter your full name.";
export const SIGNUP_USERNAME_ERROR =
  "Enter a username of 3 to 30 letters, numbers or underscores.";
/** ONE generic wording for every taken username (pending, activated or raced). */
export const SIGNUP_USERNAME_UNAVAILABLE_ERROR =
  "That username is not available. Try a different one.";
export const SIGNUP_USERNAME_UNAVAILABLE_VERIFY_ERROR =
  "That username is not available now. Start again to choose a different username.";
export const SIGNUP_PASSWORD_ERROR = "Use a password of at least 12 characters.";
export const SIGNUP_PASSWORD_MATCH_ERROR = "The two passwords do not match.";

/** Step-2 notice on the verification screen (generic for every email). */
export const SIGNUP_VERIFY_NOTICE =
  "If that email address can be registered, a 6-digit code has been sent to it. The code expires 10 minutes after it is sent.";
export const SIGNUP_CODE_HINT =
  "Enter the 6 digits from the email. The code expires 10 minutes after it is sent.";
export const SIGNUP_CODE_ERROR = "Enter the 6 digits from the email.";
/** ONE generic rejection for wrong, expired, exhausted, unknown or reused codes. */
export const SIGNUP_CODE_REJECTED_ERROR =
  "That code was not accepted. Check the 6 digits or request a new code. Codes expire 10 minutes after they are sent.";
export const SIGNUP_VERIFY_FIELDS_ERROR =
  "Enter the 6-digit code, your phone number and your address, then try again.";
/** Truthful hint: Phone number and Address are stored PRIVATELY with the
 *  account (0020 profile-settings-complete) and never shown publicly. */
export const SIGNUP_PHONE_ADDRESS_HINT =
  "Your phone and address are saved privately with your account — never shown publicly.";
export const SIGNUP_PHONE_ERROR = "Enter a valid phone number.";
export const SIGNUP_ADDRESS_ERROR = "Enter your address.";
export const SIGNUP_TERMS_ERROR =
  "Select the box to agree to the Terms of Service and Community Rules.";
export const SIGNUP_RESEND_NOTICE =
  "If a verification code is pending for that email, a new code has been sent. Codes can be sent at most once every 60 seconds, up to 3 times.";
export const SIGNUP_RESEND_LABEL = "Resend code";
export const SIGNUP_RESEND_COOLDOWN_SECONDS = 60;

/** Exact Step 3 agreement sentence around the dynamic `{User full name}` slot. */
export const SIGNUP_TERMS_PREFIX = "By checking this box, I, ";
export const SIGNUP_TERMS_FALLBACK_NAME = "your full name";
export const SIGNUP_TERMS_SUFFIX =
  ", agree to the Terms of Service and Community Rules. I understand that Archive Materials are for my personal research only, and that I must not post pornographic material, advertising, or material copied from subscription services, books or archives. Content that breaches the Terms may be removed without prior notice.";

export const FORGOT_UNAVAILABLE_MESSAGE =
  "Password reset email is not available yet. Nothing has been sent. Please contact the site owner to reset your password.";
export const FORGOT_SENT_NOTICE = "If an account exists for that email, a reset link is on its way.";
export const FORGOT_RATE_LIMIT_ERROR = "Too many reset requests. Wait a few minutes and try again.";
export const FORGOT_FAILED_ERROR =
  "The reset email could not be sent right now. Nothing has been sent. Try again later.";
export const EMAIL_INVALID_ERROR = "Enter a valid email address.";
export const FORGOT_FIELDS_ERROR = "Enter your email address.";

/** Step-1 client script validation messages (must match SIGNUP_SCRIPT exactly). */
export const SIGNUP_CLIENT_MESSAGES = {
  name: SIGNUP_NAME_ERROR,
  username: SIGNUP_USERNAME_ERROR,
  email: EMAIL_INVALID_ERROR,
  password: SIGNUP_PASSWORD_ERROR,
  confirm: SIGNUP_PASSWORD_MATCH_ERROR,
} as const;

/** Verification-screen client validation messages (must match VERIFY_SCRIPT). */
export const VERIFY_CLIENT_MESSAGES = {
  code: SIGNUP_CODE_ERROR,
  phone: SIGNUP_PHONE_ERROR,
  address: SIGNUP_ADDRESS_ERROR,
  terms: SIGNUP_TERMS_ERROR,
} as const;

/**
 * No-JS fallback for /wall/signup, injected in <head> inside <noscript> so it
 * applies ONLY when scripting is disabled (never at parse time when JS is on).
 * The page still renders all three steps and the final `Create account`
 * submit works natively; the Community Rules dialog is shown in flow so the
 * full text stays readable without JavaScript.
 */
export const SIGNUP_NOSCRIPT_CSS = `<noscript><style>
.auth-signup .auth-step { display: grid; }
.auth-signup .rules-dialog {
  display: block;
  position: static;
  inset: auto;
  width: auto;
  max-width: none;
  max-height: none;
  height: auto;
  margin: 10px 0 0;
  border-radius: 16px;
  background: var(--colors-tile);
  box-shadow: none;
  overflow: visible;
}
.auth-signup .rules-dialog-close { display: none; }
.auth-signup .rules-dialog-body { overflow: visible; padding: 0 14px 14px; }
</style></noscript>`;

const SIGNIN_HEADLINE = "Your research, together.";
const SIGNIN_LEAD =
  "Return to your documents, research partners and private rooms — exactly where you left them.";
/** Mockup: the sign-up image headline and the form title are the SAME text. */
const SIGNUP_HEADLINE = "Create new account";
const SIGNUP_LEAD =
  "Create a private research home, find people researching near your families, and preserve the evidence that matters.";

// ---------------------------------------------------------------------------
// Lucide-style stroke icons (inline SVG, aria-hidden — never glyph characters)
// ---------------------------------------------------------------------------

function svg(paths: string, size = 20): string {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
}

const ICON = {
  alert: svg(
    '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
  ),
  info: svg('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8.01"/>'),
} as const;

/** Lucide eye / eye-off (auth-mockup-v2): BOTH icons render server-side; CSS
 *  swaps them on `[data-shown="true"]`, so the toggle script never writes an
 *  HTML string. */
const ICON_EYE = svg(
  '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  19,
).replace("<svg ", '<svg class="auth-eye" ');
const ICON_EYE_OFF = svg(
  '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/>',
  19,
).replace("<svg ", '<svg class="auth-eye-off" ');

// ---------------------------------------------------------------------------
// AUTH_CSS — token-only, no divider lines except the labelled input borders.
//
// Viewport fit (Supplements 1 & 2): body.auth-shell is a flex column that
// fills 100dvh with a compact auth-only header; .auth-page centres the card
// in the remaining space; the full shared footer stays below the card (the
// page may scroll to the footer, but the card + primary button are inside the
// viewport at scrollY 0). Height-aware media queries shrink spacing / photo /
// padding before text; tap targets stay >= 44px. Only the Community Rules
// dialog's inner body scrolls.
// ---------------------------------------------------------------------------

export const AUTH_CSS = `
body.auth-shell .app,
body.auth-shell .app-main {
  min-height: 100dvh;
}
body.auth-shell .app-main > main {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.auth-page {
  position: relative;
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  /* Page-shell side padding standard (supplement 2026-12-30): 16px <=760,
     22px >=761 — the card keeps its 865px max-width / viewport-fit heights. */
  padding: 14px 16px 22px;
  background: var(--colors-surface);
}
.auth-backdrop {
  position: absolute;
  inset: -48px;
  z-index: 0;
  pointer-events: none;
}
.auth-backdrop-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: blur(44px) saturate(0.55);
  opacity: 0.7;
  transform: scale(1.06);
}
.auth-backdrop::after {
  content: "";
  position: absolute;
  inset: 0;
  background: color-mix(in srgb, var(--colors-surface) 86%, transparent);
}
.auth-frame {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 865px;
  margin: 0 auto;
}
.auth-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  max-height: calc(100dvh - 96px);
  background: var(--colors-surface);
  border-radius: 24px;
  overflow: hidden;
  box-shadow: var(--shadows-raised);
}
.auth-media {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  min-height: 72px;
  padding: 14px;
  overflow: hidden;
  background: var(--colors-title);
  color: var(--colors-on-accent);
}
.auth-media-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 42%;
}
.auth-media-shade {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(
      to bottom,
      color-mix(in srgb, var(--colors-title) 40%, transparent) 0%,
      color-mix(in srgb, var(--colors-title) 12%, transparent) 16%,
      transparent 30%
    ),
    linear-gradient(
      to top,
      color-mix(in srgb, var(--colors-title) 86%, transparent) 0%,
      color-mix(in srgb, var(--colors-title) 50%, transparent) 38%,
      color-mix(in srgb, var(--colors-title) 10%, transparent) 68%,
      transparent 100%
    );
}
.auth-media-top,
.auth-media-body {
  position: relative;
  z-index: 1;
}
.auth-eyebrow {
  display: inline-flex;
  align-self: flex-start;
  margin: 0;
  padding: 7px 13px;
  border-radius: var(--radius-pill);
  background: color-mix(in srgb, var(--colors-title) 36%, transparent);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: var(--colors-on-accent);
  font-family: var(--fonts-sans);
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  line-height: 1.3;
  white-space: nowrap;
}
.auth-media-body {
  display: none;
}
.auth-headline {
  margin: 0 0 8px;
  color: var(--colors-on-accent);
  font-family: var(--fonts-serif);
  font-size: 30px;
  line-height: 1.15;
  font-weight: 600;
  max-width: 14ch;
}
.auth-lead {
  margin: 0;
  color: color-mix(in srgb, var(--colors-on-accent) 88%, transparent);
  font-size: 0.9375rem;
  line-height: 1.45;
  max-width: 40ch;
}
.auth-panel {
  min-width: 0;
  min-height: 0;
  max-height: calc(100dvh - 168px);
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  padding: 22px 22px 20px;
  background: var(--colors-surface);
}
.auth-title {
  margin: 0 0 6px;
  color: var(--colors-title);
  font-size: 27px;
  line-height: 1.12;
  font-weight: 700;
  letter-spacing: -0.02em;
}
.auth-subtitle {
  margin: 0 0 14px;
  color: var(--colors-gray);
  font-size: 0.96875rem;
  line-height: 1.45;
}
.auth-alert,
.auth-notice {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0 0 12px;
  padding: 10px 12px;
  border-radius: 12px;
  font-size: 0.9375rem;
  line-height: 1.4;
  color: var(--colors-ink);
}
.auth-alert {
  background: color-mix(in srgb, var(--colors-title) 6%, var(--colors-surface));
}
.auth-notice {
  background: var(--colors-tile);
}
.auth-step .auth-notice {
  margin: 0;
}
.auth-alert-icon {
  flex: none;
  display: inline-flex;
  margin-top: 2px;
  color: var(--colors-title);
}
.auth-progress {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  margin: 0;
}
.auth-progress-seg {
  display: block;
  height: 4px;
  border-radius: var(--radius-pill);
  background: color-mix(in srgb, var(--colors-gray) 22%, var(--colors-surface));
}
.auth-progress-seg.is-active {
  background: var(--colors-ink);
}
.auth-form {
  display: grid;
  gap: 14px;
  margin: 22px 0 0;
}
.auth-step {
  display: none;
  gap: 14px;
  min-width: 0;
}
.auth-step.is-active {
  display: grid;
}
.auth-field {
  display: grid;
  gap: 6px;
  min-width: 0;
}
.auth-control {
  position: relative;
}
.auth-control input {
  display: block;
  width: 100%;
  min-height: 48px;
  padding: 12px 16px;
  border: 1.5px solid color-mix(in srgb, var(--colors-gray) 36%, var(--colors-surface));
  border-radius: 14px;
  background: var(--colors-bg);
  color: var(--colors-ink);
  font-family: var(--fonts-sans);
  font-size: 1rem;
  line-height: 1.3;
  transition:
    border-color var(--motion-durations-fast) var(--motion-easing-standard),
    box-shadow var(--motion-durations-fast) var(--motion-easing-standard);
}
.auth-control input::placeholder {
  color: var(--colors-gray);
  opacity: 1;
}
.auth-control input:hover {
  border-color: color-mix(in srgb, var(--colors-gray) 60%, var(--colors-surface));
}
.auth-control input:focus-visible {
  border-color: var(--colors-gray);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--colors-title) 6%, transparent);
  background: var(--colors-surface);
  outline: none;
}
.auth-control input[aria-invalid="true"] {
  border-color: var(--colors-title);
}
.auth-pw {
  position: relative;
  display: block;
}
.auth-pw input {
  padding-right: 56px;
}
.auth-pw-toggle {
  position: absolute;
  right: 4px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  min-height: 44px;
  padding: 8px;
  border: 0;
  border-radius: var(--radius-pill);
  background: none;
  color: var(--colors-gray);
  cursor: pointer;
  transition: color var(--motion-durations-fast) var(--motion-easing-standard);
}
.auth-pw-toggle:hover {
  color: var(--colors-title);
}
.auth-pw-toggle:focus-visible {
  outline: 2px solid var(--colors-title);
  outline-offset: 2px;
}
.auth-pw-toggle svg {
  width: 19px;
  height: 19px;
  display: block;
}
.auth-pw-toggle .auth-eye-off {
  display: none;
}
.auth-pw-toggle[data-shown="true"] .auth-eye {
  display: none;
}
.auth-pw-toggle[data-shown="true"] .auth-eye-off {
  display: block;
}
.auth-hint {
  margin: 0;
  color: var(--colors-gray);
  font-size: 0.78125rem;
  line-height: 1.4;
}
.auth-error {
  margin: 0;
  color: var(--colors-title);
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1.35;
}
.auth-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 2px 14px;
  font-size: 0.875rem;
}
.auth-check {
  display: inline-flex;
  align-items: flex-start;
  gap: 10px;
  min-height: 44px;
  font-size: 0.875rem;
  line-height: 1.45;
  color: var(--colors-ink);
  cursor: pointer;
}
.auth-check input {
  flex: none;
  width: 20px;
  height: 20px;
  margin: 1px 0 0;
  accent-color: var(--colors-accent);
  cursor: pointer;
}
.auth-terms {
  background: var(--colors-tile);
  border-radius: 16px;
  padding: 16px;
  font-size: 0.84375rem;
  line-height: 1.55;
  color: var(--colors-ink);
}
.auth-terms .auth-check {
  font-size: 0.84375rem;
}
.auth-terms-check {
  align-items: flex-start;
  min-height: 44px;
  gap: 10px;
}
.auth-terms-check input {
  margin-top: 2px;
}
.auth-terms-text {
  display: block;
  min-width: 0;
  overflow-wrap: anywhere;
}
.auth-terms-rules {
  margin: 4px 0 0;
  text-align: left;
}
.auth-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--colors-ink);
  font-size: 0.875rem;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
  transition: color var(--motion-durations-fast) var(--motion-easing-standard);
}
.auth-link:hover {
  color: var(--colors-title);
}
.auth-link:focus-visible {
  outline: 2px solid var(--colors-title);
  outline-offset: 2px;
}
.auth-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}
.auth-actions .auth-submit {
  flex: 1 1 100%;
}
.auth-back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 52px;
  padding: 13px 22px;
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--colors-tile);
  color: var(--colors-ink);
  font-family: var(--fonts-sans);
  font-size: 0.9375rem;
  font-weight: 600;
  cursor: pointer;
  transition:
    color var(--motion-durations-fast) var(--motion-easing-standard),
    filter var(--motion-durations-fast) var(--motion-easing-standard);
}
.auth-back:hover {
  color: var(--colors-title);
}
.auth-back:focus-visible {
  outline: 2px solid var(--colors-title);
  outline-offset: 3px;
}
.auth-back:disabled,
.auth-back:disabled:hover {
  opacity: 0.55;
  cursor: not-allowed;
}
.auth-submit {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 52px;
  padding: 13px 24px;
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--colors-accent);
  color: var(--colors-on-accent);
  font-family: var(--fonts-sans);
  font-size: 1rem;
  font-weight: 600;
  text-align: center;
  cursor: pointer;
  transition:
    transform var(--motion-durations-base) var(--motion-easing-standard),
    box-shadow var(--motion-durations-base) var(--motion-easing-standard),
    opacity var(--motion-durations-base) var(--motion-easing-standard);
}
.auth-submit:hover {
  transform: translateY(-1px);
  box-shadow: 0 10px 24px color-mix(in srgb, var(--colors-accent) 28%, transparent);
}
.auth-submit:disabled,
.auth-submit:disabled:hover {
  opacity: 0.38;
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}
.auth-submit:focus-visible {
  outline: 2px solid var(--colors-title);
  outline-offset: 3px;
}
.auth-link-row {
  margin: 8px 0 0;
  text-align: center;
}
.auth-footer {
  margin: 12px 0 0;
  text-align: center;
  color: var(--colors-gray);
  font-size: 0.90625rem;
  line-height: 1.45;
}
.auth-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* ---- 3-step progressive enhancement ---- */

.auth-signup [data-step-next],
.auth-signup [data-step-prev] {
  display: none;
}
.auth-signup[data-enhanced="true"] .auth-submit[data-step-next] {
  display: flex;
}
.auth-signup[data-enhanced="true"] .auth-back[data-step-prev] {
  display: inline-flex;
}
.auth-signup[data-enhanced="true"] .auth-actions {
  display: grid;
  grid-template-columns: minmax(0, auto) minmax(0, 1fr);
  align-items: stretch;
}
.auth-signup[data-enhanced="true"] .auth-actions--single {
  grid-template-columns: minmax(0, 1fr);
}
.auth-signup[data-enhanced="true"] .auth-actions .auth-submit {
  flex: none;
}

/* ---- Community Rules dialog (native <dialog>; only the body scrolls) ---- */

.rules-dialog {
  width: min(720px, calc(100vw - 24px));
  max-width: calc(100vw - 24px);
  max-height: calc(100dvh - 24px);
  margin: auto;
  padding: 0;
  border: 0;
  border-radius: 20px;
  background: var(--colors-surface);
  color: var(--colors-ink);
  box-shadow: var(--shadows-raised);
  overflow: hidden;
}
.rules-dialog[open] {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  height: fit-content;
  z-index: 100;
}
.rules-dialog::backdrop {
  background: color-mix(in srgb, var(--colors-title) 55%, transparent);
}
.rules-dialog-head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 12px 8px 18px;
  background: var(--colors-surface);
}
.rules-dialog-title {
  margin: 0;
  color: var(--colors-title);
  font-family: var(--fonts-sans);
  font-size: 1.375rem;
  line-height: 1.2;
}
.rules-dialog-close {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--colors-tile);
  color: var(--colors-ink);
  cursor: pointer;
  transition: color var(--motion-durations-fast) var(--motion-easing-standard);
}
.rules-dialog-close:hover {
  color: var(--colors-title);
}
.rules-dialog-close:focus-visible {
  outline: 2px solid var(--colors-title);
  outline-offset: 2px;
}
.rules-dialog-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 14px 18px 20px;
  color: var(--colors-ink);
  font-size: 1rem;
  line-height: 1.7;
  overflow-wrap: break-word;
}
.rules-dialog-body:focus-visible {
  outline: 2px solid var(--colors-title);
  outline-offset: -2px;
}
.rules-updated {
  margin: 0 0 4px;
  color: var(--colors-gray);
  font-size: 0.9375rem;
}
.rules-intro {
  margin: 0 0 18px;
}
.rules-section {
  margin: 0 0 20px;
}
.rules-section > :last-child {
  margin-bottom: 0;
}
.rules-heading {
  margin: 0 0 8px;
  color: var(--colors-title);
  font-family: var(--fonts-sans);
  font-size: 1.125rem;
  font-weight: 700;
  line-height: 1.35;
}
.rules-p {
  margin: 0 0 10px;
}
.rules-list {
  list-style: none;
  margin: 0 0 10px;
  padding: 0;
  display: grid;
  gap: 6px;
}
/* Hanging indent: the marker lives in a fixed-width right-aligned box, so
   wrapped lines of long list items line up with the text after the marker
   instead of falling back to the left edge under the marker. */
.rules-list li {
  padding-left: 1.9em;
  text-indent: -1.9em;
}
.rules-marker {
  display: inline-block;
  box-sizing: content-box;
  width: 1.5em;
  padding-right: 0.4em;
  text-align: right;
  color: var(--colors-gray);
  font-weight: 700;
}

/* The step controls that need JavaScript are never shown as dead buttons
   while the form is not enhanced; the no-JS in-flow rules dialog itself is
   enabled by the <noscript><style> block in the head (SIGNUP_NOSCRIPT_CSS),
   so with JavaScript enabled the dialog is never laid out in flow at parse
   time (avoids a WebKit stale grid-row height and any flash of full text). */
.auth-signup:not([data-enhanced="true"]) .rules-dialog-close {
  display: none;
}
/* Best-effort fallback if JavaScript is enabled but the signup script is
   blocked (e.g. a misbehaving extension): the trigger anchor targets the
   dialog, which opens as a fixed overlay via :target. */
.rules-dialog:target {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  height: fit-content;
}

@media (min-width: 600px) {
  .auth-page {
    padding: 14px 16px 22px;
  }
  .auth-panel {
    padding: 26px 32px 26px;
  }
}

/* Desktop card from the mockup's 760px split: image column wider than the
   form column (image ~471px / form ~394px inside the 865px card at 1440). */
@media (min-width: 761px) {
  .auth-page {
    padding: clamp(10px, 2vh, 20px) 22px;
  }
  .auth-card {
    grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.92fr);
    border-radius: 28px;
    max-height: calc(100dvh - 88px);
  }
  .auth-media {
    justify-content: space-between;
    min-height: min(420px, calc(100dvh - 88px));
    padding: 20px 24px 28px;
  }
  .auth-media-img {
    object-position: 50% 45%;
  }
  .auth-media-body {
    display: block;
  }
  .auth-headline {
    font-size: 30px;
  }
  .auth-panel {
    max-height: calc(100dvh - 88px);
    padding: 34px 40px 30px;
  }
  .auth-title {
    font-size: 32px;
    margin-bottom: 8px;
  }
  .auth-subtitle {
    margin-bottom: 16px;
  }
}

/* Low laptop and mid-height windows (<= 860px tall, e.g. 1280x700): compact
   spacing, inputs, notice and buttons so the whole card stays in view. */
@media (min-width: 761px) and (max-height: 860px) {
  .auth-page {
    padding: 8px 22px;
  }
  .auth-media {
    min-height: min(360px, calc(100dvh - 88px));
    padding: 16px 24px 22px;
  }
  .auth-headline {
    font-size: 26px;
    margin-bottom: 6px;
  }
  .auth-lead {
    font-size: 0.875rem;
  }
  .auth-panel {
    padding: 20px 32px 18px;
  }
  .auth-title {
    font-size: 27px;
    margin-bottom: 4px;
  }
  .auth-subtitle {
    font-size: 0.9375rem;
    margin-bottom: 10px;
  }
  .auth-alert,
  .auth-notice {
    font-size: 0.875rem;
    padding: 8px 10px;
    margin-bottom: 8px;
  }
  .auth-form {
    gap: 10px;
    margin-top: 16px;
  }
  .auth-step {
    gap: 10px;
  }
  .auth-field {
    gap: 4px;
  }
  .auth-control input {
    min-height: 46px;
    padding: 9px 14px;
  }
  .auth-hint,
  .auth-error {
    font-size: 0.75rem;
    line-height: 1.3;
  }
  .auth-submit,
  .auth-back {
    min-height: 46px;
    padding-top: 10px;
    padding-bottom: 10px;
  }
  .auth-link {
    font-size: 0.875rem;
  }
  .auth-link-row {
    margin-top: 4px;
  }
  .auth-footer {
    margin-top: 6px;
    font-size: 0.875rem;
  }
  .auth-signup[data-enhanced="true"] .auth-actions {
    gap: 8px;
  }
}

/* Stacked tablet portrait (600-760px, e.g. 768x1024 window chrome): a tighter
   vertical rhythm so the 5-field Step 1 keeps the card inside the viewport. */
@media (min-width: 600px) and (max-width: 760px) and (max-height: 1100px) {
  .auth-page {
    padding: 10px 16px 14px;
  }
  .auth-panel {
    padding: 20px 24px 18px;
  }
  .auth-title {
    font-size: 27px;
    margin-bottom: 4px;
  }
  .auth-subtitle {
    font-size: 0.9375rem;
    margin-bottom: 8px;
  }
  .auth-form,
  .auth-step {
    gap: 10px;
  }
  .auth-field {
    gap: 4px;
  }
  .auth-control input {
    min-height: 46px;
  }
  .auth-hint,
  .auth-error {
    font-size: 0.75rem;
    line-height: 1.3;
  }
  .auth-submit,
  .auth-back {
    min-height: 48px;
    padding-top: 11px;
    padding-bottom: 11px;
  }
  .auth-link-row {
    margin-top: 4px;
  }
  .auth-footer {
    margin-top: 8px;
  }
}

/* Short mobile (390x700, 360x640): drop the photo strip (the same photo stays
   as the blurred page backdrop); the card is the form only. */
@media (max-width: 599px) and (max-height: 760px) {
  .auth-media {
    display: none;
  }
  .auth-page {
    padding: 4px 16px 6px;
  }
  .auth-card {
    border-radius: 18px;
    max-height: calc(100dvh - 72px);
  }
  .auth-panel {
    max-height: calc(100dvh - 72px);
    padding: 8px 12px 8px;
  }
  .auth-title {
    font-size: 22px;
    margin-bottom: 1px;
  }
  .auth-subtitle {
    font-size: 0.875rem;
    line-height: 1.3;
    margin-bottom: 3px;
  }
  .auth-alert,
  .auth-notice {
    font-size: 0.75rem;
    line-height: 1.35;
    padding: 5px 8px;
    margin-bottom: 4px;
    border-radius: 11px;
  }
  .auth-form {
    gap: 6px;
    margin-top: 12px;
  }
  .auth-step {
    gap: 6px;
  }
  .auth-field {
    gap: 3px;
  }
  .auth-control input {
    min-height: 44px;
    padding: 8px 12px;
    border-radius: 11px;
  }
  .auth-pw input {
    padding-right: 50px;
  }
  .auth-hint,
  .auth-error {
    font-size: 0.6875rem;
    line-height: 1.25;
  }
  .auth-check {
    font-size: 0.8125rem;
    line-height: 1.35;
  }
  .auth-submit,
  .auth-back {
    min-height: 44px;
    font-size: 0.9375rem;
    padding-top: 10px;
    padding-bottom: 10px;
  }
  /* Keep the primary label on one line when it shares the row with the
     Resend-code button at 360-390 px (QA Q1): a compact resend pill leaves
     room for "Continue". */
  .auth-verify[data-enhanced="true"] .auth-actions .auth-back {
    padding: 6px 10px;
    font-size: 0.875rem;
  }
  .auth-link {
    font-size: 0.875rem;
  }
  .auth-link-row {
    margin-top: 4px;
  }
  .auth-terms {
    padding: 12px;
    border-radius: 14px;
  }
  .auth-terms-rules {
    margin-top: 0;
  }
  .auth-footer {
    margin-top: 4px;
    font-size: 0.8125rem;
  }
  .auth-signup[data-enhanced="true"] .auth-actions {
    gap: 5px;
  }
  .rules-dialog {
    width: calc(100vw - 16px);
    max-width: calc(100vw - 16px);
    max-height: calc(100dvh - 16px);
  }
  .rules-dialog-head {
    padding: 10px 8px 6px 14px;
  }
  .rules-dialog-title {
    font-size: 1.2rem;
  }
  .rules-dialog-body {
    padding: 12px 14px 16px;
    font-size: 0.9375rem;
    line-height: 1.65;
  }
}
`;

// ---------------------------------------------------------------------------
// Shared building blocks
// ---------------------------------------------------------------------------

function alertBox(text: string): string {
  return `<div class="auth-alert" role="alert"><span class="auth-alert-icon" aria-hidden="true">${ICON.alert}</span><span>${escapeHtml(text)}</span></div>`;
}

function statusBox(text: string): string {
  return `<p class="auth-notice" role="status"><span class="auth-alert-icon" aria-hidden="true">${ICON.info}</span><span>${escapeHtml(text)}</span></p>`;
}

function noticeBlock(text: string): string {
  return `<p class="auth-notice"><span class="auth-alert-icon" aria-hidden="true">${ICON.info}</span><span>${escapeHtml(text)}</span></p>`;
}

/** Mockup `.primary`: one solid burgundy pill, centred label, no arrow cells. */
function submitButton(label: string, extra = ""): string {
  return `<button class="auth-submit" type="submit"${extra}>${escapeHtml(label)}</button>`;
}

function nextButton(label: string, step: number): string {
  return `<button class="auth-submit" type="button" data-step-next data-next-step="${step}">${escapeHtml(label)}</button>`;
}

function backButton(): string {
  return `<button class="auth-back" type="button" data-step-prev>Back</button>`;
}

/**
 * Resend-code control: a submit button targeting /wall/signup/resend with
 * formnovalidate, so it works without JavaScript; VERIFY_SCRIPT disables it
 * for the 60 s cooldown and shows the countdown in the label.
 */
function resendButton(): string {
  return `<button class="auth-back auth-resend" type="submit" formaction="/wall/signup/resend" formnovalidate data-resend-button><span data-resend-label>${escapeHtml(SIGNUP_RESEND_LABEL)}</span></button>`;
}

/**
 * Placeholder-only field (auth-mockup-v2): NO visible label — the `label`
 * option becomes the input's aria-label, so screen readers keep the name.
 * `pwToggle` adds the Lucide eye/eye-off button (rendered `hidden`; the hashed
 * toggle script unhides it, so no-JS never shows a dead button).
 */
function field(options: {
  id: string;
  name: string;
  label: string;
  type: "text" | "email" | "password" | "tel";
  autocomplete: string;
  placeholder: string;
  maxlength: number;
  minlength?: number;
  required?: boolean;
  spellcheck?: boolean;
  describedBy?: string;
  errorSlot?: boolean;
  hint?: { id: string; text: string };
  inputmode?: "text" | "email" | "numeric" | "tel";
  pattern?: string;
  autocapitalize?: "none";
  pwToggle?: boolean;
}): string {
  const required = options.required === false ? "" : " required";
  const minlength = options.minlength !== undefined ? ` minlength="${options.minlength}"` : "";
  const spellcheck = options.spellcheck === false ? ' spellcheck="false"' : "";
  const pattern = options.pattern !== undefined ? ` pattern="${escapeAttr(options.pattern)}"` : "";
  const autocapitalize = options.autocapitalize === "none" ? ' autocapitalize="none"' : "";
  const errorId = `${options.id}-error`;
  const described = [
    options.hint ? options.hint.id : options.describedBy ?? "",
    options.errorSlot === true ? errorId : "",
  ]
    .filter((value) => value !== "")
    .join(" ");
  const describedBy = described !== "" ? ` aria-describedby="${escapeAttr(described)}"` : "";
  const inputmodeValue =
    options.inputmode ?? (options.type === "email" ? "email" : options.type === "tel" ? "tel" : undefined);
  const inputmode = inputmodeValue !== undefined ? ` inputmode="${inputmodeValue}"` : "";
  const hint =
    options.hint !== undefined
      ? `\n          <p class="auth-hint" id="${escapeAttr(options.hint.id)}">${escapeHtml(options.hint.text)}</p>`
      : "";
  const error =
    options.errorSlot === true
      ? `\n          <p class="auth-error" id="${escapeAttr(errorId)}" role="alert" hidden></p>`
      : "";
  const input = `<input id="${escapeAttr(options.id)}" name="${escapeAttr(options.name)}" type="${options.type}" autocomplete="${escapeAttr(
    options.autocomplete,
  )}" aria-label="${escapeAttr(options.label)}" placeholder="${escapeAttr(options.placeholder)}"${required}${minlength} maxlength="${options.maxlength}"${pattern}${autocapitalize}${spellcheck}${describedBy}${inputmode}>`;
  const control =
    options.pwToggle === true
      ? `<div class="auth-control auth-pw">
          ${input}
          <button type="button" class="auth-pw-toggle" data-pw-toggle="${escapeAttr(
            options.id,
          )}" aria-label="Show password" hidden>${ICON_EYE}${ICON_EYE_OFF}</button>
        </div>`
      : `<div class="auth-control">${input}</div>`;
  return `<div class="auth-field">
        ${control}${hint}${error}
      </div>`;
}

function renderAuthDocument(options: {
  title: string;
  subtitle: string;
  currentPath: string;
  media: string;
  headline: string;
  lead: string;
  alerts: string;
  body: string;
  extraScript?: string;
  headExtra?: string;
}): string {
  const main = `<section class="auth-page">
  <div class="auth-backdrop" aria-hidden="true"><img class="auth-backdrop-img" src="${escapeAttr(options.media)}" alt=""></div>
  <div class="auth-frame">
    <div class="auth-card">
      <div class="auth-media">
        <img class="auth-media-img" src="${escapeAttr(options.media)}" alt="" decoding="async">
        <div class="auth-media-shade" aria-hidden="true"></div>
        <div class="auth-media-top"><p class="auth-eyebrow">Essex Family Research</p></div>
        <div class="auth-media-body">
          <p class="auth-headline">${escapeHtml(options.headline)}</p>
          <p class="auth-lead">${escapeHtml(options.lead)}</p>
        </div>
      </div>
      <div class="auth-panel">
        <h1 class="auth-title">${escapeHtml(options.title)}</h1>
        <p class="auth-subtitle">${escapeHtml(options.subtitle)}</p>
        ${options.alerts}
        ${options.body}
      </div>
    </div>
  </div>
</section>`;
  return renderShellPage({
    title: options.title,
    context: "public",
    active: "community",
    currentPath: options.currentPath,
    owner: null,
    bodyClass: "auth-shell",
    main,
    extraCss: AUTH_CSS,
    extraScript: options.extraScript,
    headExtra: options.headExtra,
  });
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------

/** `/wall/login` — Welcome back (sign-in). */
export function renderSignInPage(
  options: { error?: string; notice?: string; returnTo?: string } = {},
): string {
  const notice = options.notice ? statusBox(options.notice) : "";
  const error = options.error ? alertBox(options.error) : "";
  // Wills companion: caller passes ONLY the validated "/wills/" returnTo
  // (flag-gated in app.ts); absent => byte-identical sign-in form.
  const returnToField = options.returnTo
    ? `<input type="hidden" name="returnTo" value="${escapeAttr(options.returnTo)}">`
    : "";
  const body = `<form class="auth-form" method="post" action="/wall/login" autocomplete="on">${returnToField}
        ${field({
          id: "login-email",
          name: "email",
          label: "Email",
          type: "email",
          autocomplete: "email",
          placeholder: "Email",
          maxlength: 254,
          spellcheck: false,
        })}
        ${field({
          id: "login-password",
          name: "password",
          label: "Password",
          type: "password",
          autocomplete: "current-password",
          placeholder: "Password",
          maxlength: 128,
          pwToggle: true,
        })}
        <div class="auth-row">
          <label class="auth-check" for="login-remember"><input id="login-remember" type="checkbox" name="rememberMe" value="on" checked aria-describedby="login-remember-hint"><span>Remember me</span></label>
          <a class="auth-link" href="/wall/forgot">Forgot password</a>
        </div>
        <p class="auth-sr-only" id="login-remember-hint">Stay signed in on this device for up to 12 hours. If unchecked, you are signed out when you close the browser.</p>
        ${submitButton("Sign in")}
      </form>
      <p class="auth-footer">New here? <a class="auth-link" href="/wall/signup">Create account</a></p>`;
  return renderAuthDocument({
    title: "Welcome back",
    subtitle: "Sign in to your private research home.",
    currentPath: "/wall/login",
    media: AUTH_MEDIA.signIn,
    headline: SIGNIN_HEADLINE,
    lead: SIGNIN_LEAD,
    alerts: `${notice}${error}`,
    body,
    extraScript: EYE_SCRIPT,
  });
}

/** `/wall/signup` — Create new account, Step 1 of the email-verified flow. */
export function renderSignUpPage(options: { error?: string; emailUnavailable?: boolean } = {}): string {
  const notice = options.emailUnavailable === true ? statusBox(SIGNUP_EMAIL_UNAVAILABLE_NOTICE) : "";
  const error = options.error ? alertBox(options.error) : "";
  const step1 = `<section class="auth-step is-active" data-step="1">
        ${field({
          id: "signup-name",
          name: "name",
          label: "Full Name",
          type: "text",
          autocomplete: "name",
          placeholder: "Full name",
          maxlength: 100,
          errorSlot: true,
        })}
        ${field({
          id: "signup-username",
          name: "username",
          label: "Username",
          type: "text",
          autocomplete: "username",
          placeholder: "Username",
          maxlength: 30,
          minlength: 3,
          spellcheck: false,
          autocapitalize: "none",
          inputmode: "text",
          pattern: "[A-Za-z0-9_]{3,30}",
          errorSlot: true,
        })}
        ${field({
          id: "signup-email",
          name: "email",
          label: "Email",
          type: "email",
          autocomplete: "email",
          placeholder: "Email",
          maxlength: 254,
          spellcheck: false,
          errorSlot: true,
        })}
        ${field({
          id: "signup-password",
          name: "password",
          label: "Password, at least 12 characters",
          type: "password",
          autocomplete: "new-password",
          placeholder: "Password (at least 12 characters)",
          maxlength: 128,
          minlength: 12,
          errorSlot: true,
          pwToggle: true,
        })}
        ${field({
          id: "signup-password-confirm",
          name: "passwordConfirm",
          label: "Re-enter password",
          type: "password",
          autocomplete: "new-password",
          placeholder: "Re-enter password",
          maxlength: 128,
          errorSlot: true,
        })}
        <div class="auth-actions auth-actions--single">${submitButton("Continue")}</div>
      </section>`;
  const body = `<form class="auth-form auth-signup" method="post" action="/wall/signup" autocomplete="on" data-signup-form>
        <div class="auth-progress" role="progressbar" aria-label="Step 1 of 3" aria-valuemin="1" aria-valuemax="3" aria-valuenow="1"><span class="auth-progress-seg is-active"></span><span class="auth-progress-seg"></span><span class="auth-progress-seg"></span></div>
        ${step1}
      </form>
      <p class="auth-footer">Already have an account? <a class="auth-link" href="/wall/login">Sign in</a></p>`;
  return renderAuthDocument({
    title: "Create new account",
    subtitle: "Three short steps. Private by default.",
    currentPath: "/wall/signup",
    media: AUTH_MEDIA.signUp,
    headline: SIGNUP_HEADLINE,
    lead: SIGNUP_LEAD,
    alerts: `${notice}${error}`,
    body,
    extraScript: SIGNUP_SCRIPT,
  });
}

/**
 * Verification screen — Step 2 (verification code, Phone number, Address,
 * Resend code) + Step 3 (Terms of Service checkbox with the exact sentence
 * and the dynamic full name, Community Rules modal, Create account). Rendered
 * as the response of POST /wall/signup and re-rendered by
 * POST /wall/signup/verify and /wall/signup/resend.
 *
 * `email`, `name` and `pendingToken` are the values the user's own start
 * returned (the token is a per-registration secret or a random dummy); they
 * are written escaped into hidden inputs only — never into prose.
 */
export function renderVerifyEmailPage(options: {
  email: string;
  name: string;
  pendingToken: string;
  notice?: string;
  resendNotice?: string;
  error?: string;
}): string {
  const displayName = options.name.trim() === "" ? SIGNUP_TERMS_FALLBACK_NAME : options.name.trim();
  const alerts = `${options.notice ? statusBox(options.notice) : ""}${options.resendNotice ? statusBox(options.resendNotice) : ""}${options.error ? alertBox(options.error) : ""}`;
  const rulesDialog = renderCommunityRulesDialog();
  const step2 = `<section class="auth-step is-active" data-step="2">
        ${noticeBlock(SIGNUP_VERIFY_NOTICE)}
        ${field({
          id: "signup-code",
          name: "code",
          label: "Verification code",
          type: "text",
          autocomplete: "one-time-code",
          placeholder: "Enter the 6-digit code",
          maxlength: 6,
          minlength: 6,
          spellcheck: false,
          autocapitalize: "none",
          inputmode: "numeric",
          pattern: "[0-9]{6}",
          errorSlot: true,
          hint: { id: "signup-code-hint", text: SIGNUP_CODE_HINT },
        })}
        ${field({
          id: "signup-phone",
          name: "phone",
          label: "Phone number",
          type: "tel",
          autocomplete: "tel",
          placeholder: "Phone number",
          maxlength: 40,
          errorSlot: true,
        })}
        ${field({
          id: "signup-address",
          name: "address",
          label: "Address",
          type: "text",
          autocomplete: "street-address",
          placeholder: "Address",
          maxlength: 200,
          errorSlot: true,
          hint: { id: "signup-phone-address-hint", text: SIGNUP_PHONE_ADDRESS_HINT },
        })}
        <div class="auth-actions">${resendButton()}${nextButton("Continue", 2)}</div>
      </section>`;
  const step3 = `<section class="auth-step" data-step="3">
        <div class="auth-terms">
          <label class="auth-check auth-terms-check" for="signup-terms">
            <input id="signup-terms" type="checkbox" name="termsAccepted" value="on" required aria-describedby="signup-terms-error">
            <span class="auth-terms-text">${escapeHtml(SIGNUP_TERMS_PREFIX)}<span data-terms-name>${escapeHtml(displayName)}</span>${escapeHtml(SIGNUP_TERMS_SUFFIX)}</span>
          </label>
        </div>
        <p class="auth-error" id="signup-terms-error" role="alert" hidden></p>
        <p class="auth-terms-rules"><a class="auth-link auth-rules-trigger" href="#community-rules" data-rules-open aria-haspopup="dialog" aria-controls="community-rules">${escapeHtml(COMMUNITY_RULES_TITLE)}</a></p>
        ${rulesDialog}
        <div class="auth-actions">${backButton()}${submitButton("Create account", ' data-verify-submit')}</div>
      </section>`;
  const body = `<form class="auth-form auth-signup auth-verify" method="post" action="/wall/signup/verify" autocomplete="on" data-verify-form data-resend-cooldown="${SIGNUP_RESEND_COOLDOWN_SECONDS}">
        <div class="auth-progress" role="progressbar" aria-label="Step 2 of 3" aria-valuemin="1" aria-valuemax="3" aria-valuenow="2"><span class="auth-progress-seg is-active"></span><span class="auth-progress-seg is-active"></span><span class="auth-progress-seg"></span></div>
        <p class="auth-sr-only" aria-live="polite" data-step-status></p>
        <input type="hidden" name="email" value="${escapeAttr(options.email)}">
        <input type="hidden" name="name" value="${escapeAttr(options.name)}">
        <input type="hidden" name="pending" value="${escapeAttr(options.pendingToken)}">
        ${step2}
        ${step3}
      </form>
      <p class="auth-link-row"><a class="auth-link" href="/wall/signup">Use a different email</a></p>
      <p class="auth-footer">Already have an account? <a class="auth-link" href="/wall/login">Sign in</a></p>`;
  return renderAuthDocument({
    title: "Verify your email",
    subtitle: `Enter the 6-digit code sent to ${options.email}.`,
    currentPath: "/wall/signup",
    media: AUTH_MEDIA.signUp,
    headline: SIGNUP_HEADLINE,
    lead: SIGNUP_LEAD,
    alerts,
    body,
    extraScript: VERIFY_SCRIPT,
    headExtra: SIGNUP_NOSCRIPT_CSS,
  });
}

/** `/wall/forgot` — Forgot password (honest about whether reset email exists). */
export function renderForgotPasswordPage(options: {
  emailAvailable: boolean;
  error?: string;
  notice?: string;
}): string {
  // Q3 fix: an unavailable POST re-render shows the honest message ONCE (as
  // the role="alert" summary) — no duplicate role="status" copy. GET is
  // unchanged (single role="status"); other errors still show status + alert.
  const unavailableError =
    !options.emailAvailable && options.error === FORGOT_UNAVAILABLE_MESSAGE;
  const status = unavailableError
    ? ""
    : !options.emailAvailable
      ? statusBox(FORGOT_UNAVAILABLE_MESSAGE)
      : options.notice
        ? statusBox(options.notice)
        : "";
  const error = options.error ? alertBox(options.error) : "";
  const body = `<form class="auth-form" method="post" action="/wall/forgot" autocomplete="on">
        ${field({
          id: "forgot-email",
          name: "email",
          label: "Email",
          type: "email",
          autocomplete: "email",
          placeholder: "Email",
          maxlength: 254,
          spellcheck: false,
        })}
        ${submitButton("Send reset link")}
      </form>
      <p class="auth-footer">Remembered your password? <a class="auth-link" href="/wall/login">Sign in</a></p>`;
  return renderAuthDocument({
    title: "Forgot password",
    subtitle: "Enter your email to request a link to choose a new password.",
    currentPath: "/wall/forgot",
    media: AUTH_MEDIA.signIn,
    headline: SIGNIN_HEADLINE,
    lead: SIGNIN_LEAD,
    alerts: `${status}${error}`,
    body,
  });
}

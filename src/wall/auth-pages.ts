// Auth pages in the approved reference design (v50 mode only):
//   /wall/login   — Welcome back (sign-in)
//   /wall/signup  — Create account (real 3-step flow, invite-only, closed state)
//   /wall/forgot  — Forgot password (honest email-unavailable state)
//
// OpenSpec changes `add-auth-pages` (AUTH-R1…R7) and `signup-three-steps`
// (SIGNUP-R1…R6, AUTHFIT-R1, FORGOT-R1). Every page composes the ONE shared
// v50 shell through renderShellPage (public context: menubar + burger +
// footer, no sidebar). `/wall/signup` adds the progressive-enhancement script
// `SIGNUP_SCRIPT` (served with its own CSP hash) plus the Community Rules
// `<dialog>`; login and forgot keep the single shell-script hash. Colours come
// from design tokens only (burgundy `--colors-accent` is the sole accent; no
// cream, no hex/rgb/named literals); the only `border` declarations are the
// labelled input borders and `border: 0` resets. The left-panel photos are
// existing EssexFR public-media objects referenced by URL (never copied or
// moved); the backdrop is the same photo blurred behind a neutral veil. Legacy
// (V50_SHELL=off) rendering never reaches this module.

import { escapeAttr, escapeHtml } from "../design/components";
import { renderShellPage } from "../shell/shell";
import {
  COMMUNITY_RULES_TITLE,
  renderCommunityRulesDialog,
} from "./community-rules";
import { SIGNUP_SCRIPT } from "./signup-script";

/** Existing public-media custom domain (R2 bucket `essex-media`, read-only reference). */
export const AUTH_PUBLIC_MEDIA_ORIGIN = "https://public-media.essexfr.org";

/**
 * Left-panel photos from existing EssexFR public-media assets (recorded in the
 * evidence packet): the desk/journal scene for sign-in + forgot and the
 * antique handwritten indenture ledger for sign-up.
 */
export const AUTH_MEDIA = {
  signIn: `${AUTH_PUBLIC_MEDIA_ORIGIN}/media/astro-public/home/blog-card-1280.webp`,
  signUp: `${AUTH_PUBLIC_MEDIA_ORIGIN}/media/astro-public/home/wills2.jpg`,
} as const;

// ---------------------------------------------------------------------------
// User-facing copy (canonical; one string per message, never echoes input)
// ---------------------------------------------------------------------------

export const SIGNIN_GENERIC_ERROR = "Sign-in failed. Email or password was not accepted.";
export const SIGNIN_RATE_LIMIT_ERROR =
  "Sign-in failed. Too many sign-in attempts. Wait a minute and try again.";
export const SIGNIN_FIELDS_ERROR = "Sign-in failed. Enter your email and password.";

export const SIGNUP_INVITE_NOTICE =
  "Essex Family Research is invite-only while we beta test. If you have an invitation, enter your invite code.";
/**
 * ONE generic rejection (add-invite-code-signup SIGNUP-R5): wrong, expired,
 * used, revoked and email-mismatched invite codes and a duplicate email all
 * produce this identical message — never which part failed or whether the
 * email exists.
 */
export const SIGNUP_REJECTED_ERROR =
  "Account not created. The invite code or email could not be accepted. No account was created and nothing you entered was saved.";
/** `GET /wall/login?created=1` after a successful sign-up (no auto sign-in). */
export const SIGNUP_CREATED_NOTICE =
  "Account created. Sign in with your email and password.";
export const SIGNUP_RATE_LIMIT_ERROR = "Too many attempts. Wait a minute and try again.";
export const SIGNUP_FIELDS_ERROR =
  "Enter your full name, address, invite code, email and password, then try again.";
export const SIGNUP_NAME_ERROR = "Enter your full name.";
export const SIGNUP_ADDRESS_ERROR = "Enter your address.";
export const SIGNUP_INVITE_ERROR = "Enter your invite code.";
export const SIGNUP_PASSWORD_ERROR = "Use a password of at least 12 characters.";
export const SIGNUP_PASSWORD_MATCH_ERROR = "The two passwords do not match.";
export const SIGNUP_TERMS_ERROR =
  "Select the box to agree to the Terms of Service and Community Rules.";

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

/** Client script validation messages (must match signup-script.ts exactly). */
export const SIGNUP_CLIENT_MESSAGES = {
  name: SIGNUP_NAME_ERROR,
  address: SIGNUP_ADDRESS_ERROR,
  invite: SIGNUP_INVITE_ERROR,
  email: EMAIL_INVALID_ERROR,
  password: SIGNUP_PASSWORD_ERROR,
  confirm: SIGNUP_PASSWORD_MATCH_ERROR,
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
const SIGNUP_HEADLINE = "Start with one surname.";
const SIGNUP_LEAD =
  "Create a private research home, find people researching near your families, and preserve the evidence that matters.";

// ---------------------------------------------------------------------------
// Lucide-style stroke icons (inline SVG, aria-hidden — never glyph characters)
// ---------------------------------------------------------------------------

function svg(paths: string, size = 20): string {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
}

const ICON = {
  mail: svg(
    '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  ),
  lock: svg(
    '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  ),
  user: svg(
    '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  ),
  mapPin: svg(
    '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  ),
  ticket: svg(
    '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>',
  ),
  arrowRight: svg('<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>', 22),
  alert: svg(
    '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
  ),
  info: svg('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>'),
} as const;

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
body.auth-shell .site-header-inner {
  padding-top: 6px;
  padding-bottom: 6px;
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
  padding: 10px 12px 18px;
  background: var(--colors-tile);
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
  opacity: 0.85;
  transform: scale(1.06);
}
.auth-backdrop::after {
  content: "";
  position: absolute;
  inset: 0;
  background: color-mix(in srgb, var(--colors-tile) 74%, transparent);
}
.auth-frame {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
}
.auth-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  background: var(--colors-surface);
  border-radius: 26px;
  overflow: hidden;
  box-shadow: var(--shadows-raised);
}
.auth-media {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 10px;
  min-height: clamp(84px, 14dvh, 220px);
  padding: 14px 16px 16px;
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
  margin: 0;
  color: var(--colors-on-accent);
  font-family: var(--fonts-sans);
  font-size: 0.8125rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  line-height: 1.3;
}
.auth-media-body .auth-eyebrow {
  margin: 0 0 6px;
}
.auth-headline {
  margin: 0 0 6px;
  color: var(--colors-on-accent);
  font-family: var(--fonts-sans);
  font-size: clamp(1.45rem, 6vw, 2.1rem);
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -0.02em;
  max-width: 14ch;
}
.auth-lead {
  margin: 0;
  color: var(--colors-on-accent);
  font-size: 0.9375rem;
  line-height: 1.4;
  max-width: 40ch;
}
.auth-panel {
  min-width: 0;
  padding: 18px 16px 18px;
  background: var(--colors-surface);
}
.auth-title {
  margin: 0 0 4px;
  color: var(--colors-title);
  font-size: clamp(1.7rem, 6vw, 2.1rem);
  line-height: 1.08;
  letter-spacing: -0.02em;
}
.auth-subtitle {
  margin: 0 0 12px;
  color: var(--colors-gray);
  font-size: 1rem;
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
  background: color-mix(in srgb, var(--colors-accent) 9%, var(--colors-surface));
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
  color: var(--colors-accent);
}
.auth-progress {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
}
.auth-progress-seg {
  display: block;
  height: 5px;
  border-radius: var(--radius-pill);
  background: color-mix(in srgb, var(--colors-gray) 22%, var(--colors-surface));
}
.auth-progress-seg.is-active {
  background: var(--colors-accent);
}
.auth-form {
  display: grid;
  gap: 10px;
  margin: 0;
}
.auth-step {
  display: none;
  gap: 10px;
  min-width: 0;
}
.auth-step.is-active {
  display: grid;
}
.auth-field {
  display: grid;
  gap: 5px;
  min-width: 0;
}
.auth-field label {
  font-size: 1.0625rem;
  font-weight: 600;
  line-height: 1.2;
  color: var(--colors-title);
}
.auth-control {
  position: relative;
}
.auth-icon {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  color: var(--colors-accent);
  pointer-events: none;
}
.auth-control input {
  display: block;
  width: 100%;
  min-height: 50px;
  padding: 10px 12px 10px 44px;
  border: 1px solid color-mix(in srgb, var(--colors-gray) 36%, var(--colors-surface));
  border-radius: 12px;
  background: var(--colors-surface);
  color: var(--colors-ink);
  font-family: var(--fonts-sans);
  font-size: 1.0625rem;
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
  border-color: var(--colors-accent);
  outline: 2px solid var(--colors-accent);
  outline-offset: 2px;
}
.auth-control input[aria-invalid="true"] {
  border-color: var(--colors-accent);
}
.auth-hint {
  margin: 0;
  color: var(--colors-gray);
  font-size: 0.875rem;
  line-height: 1.35;
}
.auth-error {
  margin: 0;
  color: color-mix(in srgb, var(--colors-accent) 84%, var(--colors-title));
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.35;
}
.auth-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 2px 16px;
}
.auth-check {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  font-size: 1.0625rem;
  line-height: 1.45;
  color: var(--colors-ink);
  cursor: pointer;
}
.auth-check input {
  flex: none;
  width: 22px;
  height: 22px;
  margin: 0;
  accent-color: var(--colors-accent);
  cursor: pointer;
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
}
.auth-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--colors-accent);
  font-size: 1.0625rem;
  font-weight: 700;
  text-decoration: none;
  transition: color var(--motion-durations-fast) var(--motion-easing-standard);
}
.auth-link:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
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
  min-height: 56px;
  padding: 6px 18px;
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--colors-tile);
  color: var(--colors-accent);
  font-family: var(--fonts-sans);
  font-size: 1.0625rem;
  font-weight: 700;
  cursor: pointer;
  transition:
    color var(--motion-durations-fast) var(--motion-easing-standard),
    filter var(--motion-durations-fast) var(--motion-easing-standard);
}
.auth-back:hover {
  color: var(--colors-title);
}
.auth-back:focus-visible {
  outline: 2px solid var(--colors-accent);
  outline-offset: 3px;
}
.auth-submit {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) 44px;
  align-items: center;
  width: 100%;
  min-height: 56px;
  padding: 6px 8px;
  border: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(
    135deg,
    color-mix(in srgb, var(--colors-accent) 84%, var(--colors-surface)) 0%,
    var(--colors-accent) 52%,
    color-mix(in srgb, var(--colors-accent) 80%, var(--colors-title)) 100%
  );
  color: var(--colors-on-accent);
  font-family: var(--fonts-sans);
  font-size: 1.0625rem;
  font-weight: 700;
  letter-spacing: 0.01em;
  cursor: pointer;
  box-shadow: 0 14px 30px color-mix(in srgb, var(--colors-accent) 26%, transparent);
  transition:
    filter var(--motion-durations-fast) var(--motion-easing-standard),
    box-shadow var(--motion-durations-fast) var(--motion-easing-standard);
}
.auth-submit:hover {
  filter: brightness(1.08);
}
.auth-submit:active {
  filter: brightness(0.94);
}
.auth-submit:disabled,
.auth-submit:disabled:hover,
.auth-submit:disabled:active {
  filter: none;
  opacity: 0.55;
  cursor: not-allowed;
}
.auth-submit:focus-visible {
  outline: 2px solid var(--colors-accent);
  outline-offset: 3px;
  box-shadow:
    inset 0 0 0 2px var(--colors-on-accent),
    0 14px 30px color-mix(in srgb, var(--colors-accent) 26%, transparent);
}
.auth-submit-label {
  text-align: center;
}
.auth-submit-arrow {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: var(--radius-pill);
  background: color-mix(in srgb, var(--colors-on-accent) 16%, transparent);
}
.auth-footer {
  margin: 12px 0 0;
  text-align: center;
  color: var(--colors-gray);
  font-size: 0.9375rem;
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
  display: grid;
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
  color: var(--colors-accent);
  cursor: pointer;
  transition: color var(--motion-durations-fast) var(--motion-easing-standard);
}
.rules-dialog-close:hover {
  color: var(--colors-title);
}
.rules-dialog-close:focus-visible {
  outline: 2px solid var(--colors-accent);
  outline-offset: 2px;
}
.rules-dialog-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 0 18px 18px;
  color: var(--colors-ink);
  font-size: 1rem;
  line-height: 1.55;
  overflow-wrap: break-word;
}
.rules-dialog-body:focus-visible {
  outline: 2px solid var(--colors-accent);
  outline-offset: -2px;
}
.rules-updated {
  margin: 0 0 8px;
  color: var(--colors-gray);
  font-size: 0.9375rem;
}
.rules-intro {
  margin: 0 0 14px;
}
.rules-section {
  margin: 0 0 14px;
}
.rules-heading {
  margin: 0 0 6px;
  color: var(--colors-title);
  font-family: var(--fonts-sans);
  font-size: 1.0625rem;
  line-height: 1.3;
}
.rules-p {
  margin: 0 0 8px;
}
.rules-list {
  list-style: none;
  margin: 0 0 8px;
  padding: 0;
  display: grid;
  gap: 4px;
}
.rules-marker {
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
  .auth-card {
    border-radius: 32px;
  }
  .auth-media {
    min-height: clamp(110px, 17dvh, 240px);
    padding: 18px 24px 20px;
  }
  .auth-headline {
    font-size: clamp(1.7rem, 4.2vw, 2.4rem);
    margin-bottom: 8px;
  }
  .auth-lead {
    font-size: 1rem;
  }
  .auth-panel {
    padding: 20px 28px 20px;
  }
  .auth-title {
    font-size: clamp(1.9rem, 3.4vw, 2.3rem);
    margin-bottom: 6px;
  }
  .auth-subtitle {
    font-size: 1.0625rem;
    margin-bottom: 14px;
  }
  .auth-alert,
  .auth-notice {
    font-size: 1rem;
    padding: 12px 14px;
    margin-bottom: 14px;
  }
  .auth-progress {
    margin-bottom: 0;
  }
  .auth-form {
    gap: 10px;
  }
  .auth-step {
    gap: 10px;
  }
  .auth-field {
    gap: 5px;
  }
  .auth-control input {
    min-height: 50px;
  }
  .auth-submit,
  .auth-back {
    min-height: 54px;
  }
  .auth-footer {
    margin-top: 14px;
  }
  .auth-signup[data-enhanced="true"] .auth-actions {
    gap: 10px;
  }
}

@media (min-width: 900px) {
  .auth-page {
    padding: clamp(8px, 1.6vh, 18px) clamp(20px, 3vw, 40px);
  }
  .auth-card {
    grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr);
  }
  .auth-media {
    min-height: 100%;
    gap: 16px;
    padding: clamp(20px, 3vh, 36px) clamp(28px, 3.6vw, 44px);
  }
  .auth-media-img {
    object-position: 50% 45%;
  }
  .auth-headline {
    font-size: clamp(2rem, 3.6vw, 3.1rem);
    max-width: 11ch;
    margin-bottom: 10px;
  }
  .auth-lead {
    font-size: clamp(1rem, 1.3vw, 1.125rem);
    max-width: 34ch;
    line-height: 1.45;
  }
  .auth-panel {
    padding: clamp(18px, 3vh, 34px) clamp(28px, 3.6vw, 48px) clamp(16px, 2.6vh, 28px);
  }
  .auth-title {
    font-size: clamp(2rem, 2.8vw, 2.6rem);
    margin-bottom: 4px;
  }
  .auth-subtitle {
    font-size: 1.0625rem;
    margin-bottom: 10px;
  }
  .auth-alert,
  .auth-notice {
    font-size: 1rem;
    padding: 10px 12px;
    margin-bottom: 10px;
  }
  .auth-progress {
    margin-bottom: 0;
  }
  .auth-form {
    gap: 10px;
  }
  .auth-step {
    gap: 10px;
  }
  .auth-field {
    gap: 4px;
  }
  .auth-control input {
    min-height: 50px;
  }
  .auth-hint {
    font-size: 0.875rem;
    line-height: 1.3;
  }
  .auth-submit,
  .auth-back {
    min-height: 54px;
  }
  .auth-footer {
    margin-top: 10px;
  }
}

/* Low laptop and mid-height windows (<= 860px tall, e.g. 1280x700,
   1440x850): compact spacing, inputs, notice and buttons. */
@media (min-width: 900px) and (max-height: 860px) {
  .auth-page {
    padding: 10px clamp(16px, 2.4vw, 32px);
  }
  .auth-media {
    gap: 10px;
    padding: 18px 32px;
  }
  .auth-headline {
    font-size: 1.75rem;
    margin-bottom: 8px;
  }
  .auth-lead {
    font-size: 0.9375rem;
  }
  .auth-panel {
    padding: 16px 28px 14px;
  }
  .auth-title {
    font-size: 1.75rem;
    margin-bottom: 4px;
  }
  .auth-subtitle {
    font-size: 0.9375rem;
    margin-bottom: 8px;
  }
  .auth-alert,
  .auth-notice {
    font-size: 0.875rem;
    padding: 8px 10px;
    margin-bottom: 8px;
  }
  .auth-progress {
    margin-bottom: 0;
  }
  .auth-form {
    gap: 7px;
  }
  .auth-step {
    gap: 7px;
  }
  .auth-field {
    gap: 3px;
  }
  .auth-field label {
    font-size: 0.9375rem;
  }
  .auth-control input {
    min-height: 46px;
    padding: 8px 12px 8px 44px;
  }
  .auth-hint,
  .auth-error {
    font-size: 0.8125rem;
    line-height: 1.3;
  }
  .auth-submit,
  .auth-back {
    min-height: 46px;
    font-size: 1rem;
  }
  .auth-submit {
    padding: 1px 6px;
  }
  .auth-link {
    font-size: 1rem;
  }
  .auth-footer {
    margin-top: 6px;
    font-size: 0.9375rem;
  }
  .auth-signup[data-enhanced="true"] .auth-actions {
    gap: 8px;
  }
}

/* Short mobile (390x700, 360x640): drop the stacked photo panel (the same
   photo stays as the blurred page backdrop); the card is the form only. */
@media (max-width: 599px) and (max-height: 760px) {
  .auth-media {
    display: none;
  }
  .auth-page {
    padding: 6px 10px 10px;
  }
  .auth-card {
    border-radius: 22px;
  }
  .auth-panel {
    padding: 10px 12px 10px;
  }
  .auth-title {
    font-size: 1.3rem;
    margin-bottom: 1px;
  }
  .auth-subtitle {
    font-size: 0.9375rem;
    line-height: 1.35;
    margin-bottom: 4px;
  }
  .auth-alert,
  .auth-notice {
    font-size: 0.8125rem;
    line-height: 1.35;
    padding: 6px 10px;
    margin-bottom: 6px;
    border-radius: 11px;
  }
  .auth-progress {
    margin-bottom: 0;
  }
  .auth-form {
    gap: 5px;
  }
  .auth-step {
    gap: 5px;
  }
  .auth-field {
    gap: 2px;
  }
  .auth-control input {
    min-height: 44px;
    padding: 8px 10px 8px 42px;
    border-radius: 11px;
  }
  .auth-icon {
    left: 13px;
  }
  .auth-hint,
  .auth-error {
    font-size: 0.8125rem;
    line-height: 1.3;
  }
  .auth-submit,
  .auth-back {
    min-height: 46px;
    font-size: 1rem;
  }
  .auth-submit {
    padding: 1px 4px;
  }
  .auth-link {
    font-size: 1rem;
  }
  .auth-terms-rules {
    margin-top: 2px;
  }
  .auth-footer {
    margin-top: 6px;
    font-size: 0.875rem;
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
    padding: 0 14px 14px;
    font-size: 0.9375rem;
    line-height: 1.5;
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

function submitButton(label: string, extra = ""): string {
  return `<button class="auth-submit" type="submit"${extra}><span class="auth-submit-spacer" aria-hidden="true"></span><span class="auth-submit-label">${escapeHtml(label)}</span><span class="auth-submit-arrow" aria-hidden="true">${ICON.arrowRight}</span></button>`;
}

function nextButton(label: string, step: number): string {
  return `<button class="auth-submit" type="button" data-step-next data-next-step="${step}"><span class="auth-submit-spacer" aria-hidden="true"></span><span class="auth-submit-label">${escapeHtml(label)}</span><span class="auth-submit-arrow" aria-hidden="true">${ICON.arrowRight}</span></button>`;
}

function backButton(): string {
  return `<button class="auth-back" type="button" data-step-prev>Back</button>`;
}

function field(options: {
  id: string;
  name: string;
  label: string;
  type: "text" | "email" | "password";
  autocomplete: string;
  placeholder: string;
  icon: keyof typeof ICON;
  maxlength: number;
  minlength?: number;
  required?: boolean;
  spellcheck?: boolean;
  describedBy?: string;
  errorSlot?: boolean;
  hint?: { id: string; text: string };
}): string {
  const required = options.required === false ? "" : " required";
  const minlength = options.minlength !== undefined ? ` minlength="${options.minlength}"` : "";
  const spellcheck = options.spellcheck === false ? ' spellcheck="false"' : "";
  const errorId = `${options.id}-error`;
  const described = [
    options.hint ? options.hint.id : options.describedBy ?? "",
    options.errorSlot === true ? errorId : "",
  ]
    .filter((value) => value !== "")
    .join(" ");
  const describedBy = described !== "" ? ` aria-describedby="${escapeAttr(described)}"` : "";
  const inputmode = options.type === "email" ? ' inputmode="email"' : "";
  const hint =
    options.hint !== undefined
      ? `\n          <p class="auth-hint" id="${escapeAttr(options.hint.id)}">${escapeHtml(options.hint.text)}</p>`
      : "";
  const error =
    options.errorSlot === true
      ? `\n          <p class="auth-error" id="${escapeAttr(errorId)}" role="alert" hidden></p>`
      : "";
  return `<div class="auth-field">
        <label for="${escapeAttr(options.id)}">${escapeHtml(options.label)}</label>
        <div class="auth-control">
          <span class="auth-icon" aria-hidden="true">${ICON[options.icon]}</span>
          <input id="${escapeAttr(options.id)}" name="${escapeAttr(options.name)}" type="${options.type}" autocomplete="${escapeAttr(
            options.autocomplete,
          )}" placeholder="${escapeAttr(options.placeholder)}"${required}${minlength} maxlength="${options.maxlength}"${spellcheck}${describedBy}${inputmode}>
        </div>${hint}${error}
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
          <p class="auth-eyebrow">Community</p>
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
  options: { error?: string; notice?: string } = {},
): string {
  const notice = options.notice ? statusBox(options.notice) : "";
  const error = options.error ? alertBox(options.error) : "";
  const body = `<form class="auth-form" method="post" action="/wall/login" autocomplete="on">
        ${field({
          id: "login-email",
          name: "email",
          label: "Email",
          type: "email",
          autocomplete: "email",
          placeholder: "Enter your email",
          icon: "mail",
          maxlength: 254,
          spellcheck: false,
        })}
        ${field({
          id: "login-password",
          name: "password",
          label: "Password",
          type: "password",
          autocomplete: "current-password",
          placeholder: "Enter your password",
          icon: "lock",
          maxlength: 128,
        })}
        <div class="auth-row">
          <label class="auth-check" for="login-remember"><input id="login-remember" type="checkbox" name="rememberMe" value="on" checked aria-describedby="login-remember-hint"><span>Remember me</span></label>
          <a class="auth-link" href="/wall/forgot">Forgot password</a>
        </div>
        <p class="auth-sr-only" id="login-remember-hint">Stay signed in on this device for up to 12 hours. If unchecked, you are signed out when you close the browser.</p>
        ${submitButton("Sign in")}
      </form>
      <p class="auth-footer">Don't have an account? <a class="auth-link" href="/wall/signup">Sign up</a></p>`;
  return renderAuthDocument({
    title: "Welcome back",
    subtitle: "Welcome back! Please enter your details.",
    currentPath: "/wall/login",
    media: AUTH_MEDIA.signIn,
    headline: SIGNIN_HEADLINE,
    lead: SIGNIN_LEAD,
    alerts: `${notice}${error}`,
    body,
  });
}

/** `/wall/signup` — Create account (real 3-step flow, invite-only closed state). */
export function renderSignUpPage(options: { error?: string } = {}): string {
  const error = options.error ? alertBox(options.error) : "";
  const terms = `<p class="auth-sr-only" aria-live="polite" data-step-status></p>`;
  const rulesDialog = renderCommunityRulesDialog();
  const step1 = `<section class="auth-step is-active" data-step="1">
        ${field({
          id: "signup-name",
          name: "name",
          label: "Full Name",
          type: "text",
          autocomplete: "name",
          placeholder: "Enter your full name",
          icon: "user",
          maxlength: 100,
          errorSlot: true,
        })}
        ${field({
          id: "signup-address",
          name: "address",
          label: "Address",
          type: "text",
          autocomplete: "street-address",
          placeholder: "Enter your address",
          icon: "mapPin",
          maxlength: 200,
          errorSlot: true,
        })}
        <div class="auth-actions auth-actions--single">${nextButton("Continue", 1)}</div>
      </section>`;
  const step2 = `<section class="auth-step" data-step="2">
        ${noticeBlock(SIGNUP_INVITE_NOTICE)}
        ${field({
          id: "signup-invite",
          name: "inviteCode",
          label: "Invite code",
          type: "text",
          autocomplete: "off",
          placeholder: "Enter your invite code",
          icon: "ticket",
          maxlength: 64,
          spellcheck: false,
          errorSlot: true,
        })}
        ${field({
          id: "signup-email",
          name: "email",
          label: "Email",
          type: "email",
          autocomplete: "email",
          placeholder: "Enter your email",
          icon: "mail",
          maxlength: 254,
          spellcheck: false,
          errorSlot: true,
        })}
        ${field({
          id: "signup-password",
          name: "password",
          label: "Password",
          type: "password",
          autocomplete: "new-password",
          placeholder: "Create a password",
          icon: "lock",
          maxlength: 128,
          minlength: 12,
          errorSlot: true,
          hint: {
            id: "signup-password-hint",
            text: "Use at least 12 characters. A long passphrase is easiest to remember.",
          },
        })}
        ${field({
          id: "signup-password-confirm",
          name: "passwordConfirm",
          label: "Re-enter Password",
          type: "password",
          autocomplete: "new-password",
          placeholder: "Re-enter your password",
          icon: "lock",
          maxlength: 128,
          errorSlot: true,
        })}
        <div class="auth-actions">${backButton()}${nextButton("Continue", 2)}</div>
      </section>`;
  const step3 = `<section class="auth-step" data-step="3">
        <label class="auth-check auth-terms-check" for="signup-terms">
          <input id="signup-terms" type="checkbox" name="termsAccepted" value="on" required aria-describedby="signup-terms-error">
          <span class="auth-terms-text">${escapeHtml(SIGNUP_TERMS_PREFIX)}<span data-terms-name>${escapeHtml(SIGNUP_TERMS_FALLBACK_NAME)}</span>${escapeHtml(SIGNUP_TERMS_SUFFIX)}</span>
        </label>
        <p class="auth-error" id="signup-terms-error" role="alert" hidden></p>
        <p class="auth-terms-rules"><a class="auth-link auth-rules-trigger" href="#community-rules" data-rules-open aria-haspopup="dialog" aria-controls="community-rules">${escapeHtml(COMMUNITY_RULES_TITLE)}</a></p>
        ${rulesDialog}
        <div class="auth-actions">${backButton()}${submitButton("Create account", ' data-signup-submit')}</div>
      </section>`;
  const body = `<form class="auth-form auth-signup" method="post" action="/wall/signup" autocomplete="on" data-signup-steps>
        <div class="auth-progress" role="progressbar" aria-label="Step 1 of 3" aria-valuemin="1" aria-valuemax="3" aria-valuenow="1"><span class="auth-progress-seg is-active"></span><span class="auth-progress-seg"></span><span class="auth-progress-seg"></span></div>
        ${terms}
        ${step1}
        ${step2}
        ${step3}
      </form>
      <p class="auth-footer">Already have an account? <a class="auth-link" href="/wall/login">Sign in</a></p>`;
  return renderAuthDocument({
    title: "Create account",
    subtitle: "Three short steps. Private by default.",
    currentPath: "/wall/signup",
    media: AUTH_MEDIA.signUp,
    headline: SIGNUP_HEADLINE,
    lead: SIGNUP_LEAD,
    alerts: error,
    body,
    extraScript: SIGNUP_SCRIPT,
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
          placeholder: "Enter your email",
          icon: "mail",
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

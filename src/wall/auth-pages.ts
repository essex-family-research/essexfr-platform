// Auth pages in the approved reference design (v50 mode only):
//   /wall/login   — Welcome back (sign-in)
//   /wall/signup  — Create account (invite-only, closed state)
//   /wall/forgot  — Forgot password (honest email-unavailable state)
//
// OpenSpec change `add-auth-pages` (AUTH-R1, AUTH-R3, AUTH-R4, AUTH-R6, AUTH-R7).
// Every page composes the ONE shared v50 shell through renderShellPage (public
// context: menubar + burger + footer, no sidebar) and adds no script of its
// own — pure HTML/CSS forms (method="post"), so the CSP keeps the single
// shell-script hash. Colours come from design tokens only (burgundy
// `--colors-accent` is the sole accent; no cream, no hex/rgb/named literals);
// the only `border` declarations are the labelled input borders. The
// left-panel photos are existing EssexFR public-media objects referenced by
// URL (never copied or moved); the backdrop is the same photo blurred behind a
// neutral veil. Legacy (V50_SHELL=off) rendering never reaches this module.

import { escapeAttr, escapeHtml } from "../design/components";
import { renderShellPage } from "../shell/shell";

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
export const SIGNUP_CLOSED_ERROR =
  "Account not created. Essex Family Research is invite-only while we beta test. No account was created and nothing you entered was saved. The site owner sets up accounts for invited researchers.";
export const SIGNUP_RATE_LIMIT_ERROR = "Too many attempts. Wait a minute and try again.";
export const SIGNUP_FIELDS_ERROR = "Enter your name, email and password, then try again.";

export const FORGOT_UNAVAILABLE_MESSAGE =
  "Password reset email is not available yet. Nothing has been sent. Please contact the site owner to reset your password.";
export const FORGOT_SENT_NOTICE = "If an account exists for that email, a reset link is on its way.";
export const FORGOT_RATE_LIMIT_ERROR = "Too many reset requests. Wait a few minutes and try again.";
export const FORGOT_FAILED_ERROR =
  "The reset email could not be sent right now. Nothing has been sent. Try again later.";
export const EMAIL_INVALID_ERROR = "Enter a valid email address.";
export const FORGOT_FIELDS_ERROR = "Enter your email address.";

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
// AUTH_CSS — token-only, no divider lines except the labelled input borders
// ---------------------------------------------------------------------------

export const AUTH_CSS = `
.auth-page {
  position: relative;
  overflow: hidden;
  padding: 16px 16px 40px;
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
  max-width: 1200px;
  margin: 0 auto;
}
.auth-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  background: var(--colors-surface);
  border-radius: 32px;
  overflow: hidden;
  box-shadow: var(--shadows-raised);
}
.auth-media {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 18px;
  min-height: clamp(260px, 58vw, 360px);
  padding: 22px 22px 24px;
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
  font-size: 0.9375rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  line-height: 1.3;
}
.auth-media-body .auth-eyebrow {
  margin: 0 0 12px;
}
.auth-headline {
  margin: 0 0 14px;
  color: var(--colors-on-accent);
  font-family: var(--fonts-sans);
  font-size: clamp(1.9rem, 7.4vw, 2.6rem);
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -0.02em;
  max-width: 12ch;
}
.auth-lead {
  margin: 0;
  color: var(--colors-on-accent);
  font-size: 1.0625rem;
  line-height: 1.5;
  max-width: 38ch;
}
.auth-panel {
  min-width: 0;
  padding: 28px 22px 30px;
  background: var(--colors-surface);
}
.auth-title {
  margin: 0 0 10px;
  color: var(--colors-title);
  font-size: clamp(2rem, 6vw, 2.4rem);
  line-height: 1.08;
  letter-spacing: -0.02em;
}
.auth-subtitle {
  margin: 0 0 22px;
  color: var(--colors-gray);
  font-size: 1.125rem;
  line-height: 1.5;
}
.auth-alert,
.auth-notice {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: 0 0 18px;
  padding: 14px 16px;
  border-radius: 14px;
  font-size: 1.0625rem;
  line-height: 1.45;
  color: var(--colors-ink);
}
.auth-alert {
  background: color-mix(in srgb, var(--colors-accent) 9%, var(--colors-surface));
}
.auth-notice {
  background: var(--colors-tile);
}
.auth-alert-icon {
  flex: none;
  display: inline-flex;
  margin-top: 3px;
  color: var(--colors-accent);
}
.auth-progress {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin: 0 0 22px;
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
  gap: 18px;
  margin: 0;
}
.auth-field {
  display: grid;
  gap: 8px;
}
.auth-field label {
  font-size: 1.0625rem;
  font-weight: 600;
  color: var(--colors-title);
}
.auth-control {
  position: relative;
}
.auth-icon {
  position: absolute;
  left: 18px;
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  color: var(--colors-accent);
  pointer-events: none;
}
.auth-control input {
  display: block;
  width: 100%;
  min-height: 58px;
  padding: 12px 16px 12px 50px;
  border: 1px solid color-mix(in srgb, var(--colors-gray) 36%, var(--colors-surface));
  border-radius: 14px;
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
.auth-hint {
  margin: 0;
  color: var(--colors-gray);
  font-size: 0.9375rem;
  line-height: 1.45;
}
.auth-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 16px;
}
.auth-check {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  font-size: 1.0625rem;
  color: var(--colors-ink);
  cursor: pointer;
}
.auth-check input {
  width: 22px;
  height: 22px;
  margin: 0;
  accent-color: var(--colors-accent);
  cursor: pointer;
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
.auth-submit {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) 44px;
  align-items: center;
  width: 100%;
  min-height: 60px;
  padding: 8px 10px;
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
  font-size: 1.125rem;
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
  margin: 22px 0 0;
  text-align: center;
  color: var(--colors-gray);
  font-size: 1.0625rem;
  line-height: 1.5;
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
@media (min-width: 600px) {
  .auth-page {
    padding: 24px var(--spacing-gutter) 48px;
  }
  .auth-media {
    padding: 28px 32px 30px;
  }
  .auth-lead {
    font-size: 1.125rem;
  }
  .auth-panel {
    padding: 36px 36px 40px;
  }
}
@media (min-width: 900px) {
  .auth-page {
    padding: clamp(24px, 3vw, 48px) var(--spacing-gutter) clamp(48px, 6vw, 88px);
  }
  .auth-card {
    grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr);
    min-height: 640px;
  }
  .auth-media {
    min-height: 100%;
    gap: 24px;
    padding: 44px 48px 48px;
  }
  .auth-media-img {
    object-position: 50% 45%;
  }
  .auth-headline {
    font-size: clamp(2.4rem, 4.2vw, 3.6rem);
    max-width: 11ch;
  }
  .auth-lead {
    font-size: 1.1875rem;
    max-width: 34ch;
  }
  .auth-panel {
    padding: clamp(40px, 4.4vw, 64px) clamp(32px, 4.4vw, 60px) clamp(36px, 4vw, 52px);
  }
  .auth-title {
    font-size: clamp(2.3rem, 3.4vw, 2.9rem);
  }
  .auth-subtitle {
    font-size: 1.1875rem;
    margin-bottom: 26px;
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

function submitButton(label: string): string {
  return `<button class="auth-submit" type="submit"><span class="auth-submit-spacer" aria-hidden="true"></span><span class="auth-submit-label">${escapeHtml(label)}</span><span class="auth-submit-arrow" aria-hidden="true">${ICON.arrowRight}</span></button>`;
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
}): string {
  const required = options.required === false ? "" : " required";
  const minlength = options.minlength !== undefined ? ` minlength="${options.minlength}"` : "";
  const spellcheck = options.spellcheck === false ? ' spellcheck="false"' : "";
  const describedBy = options.describedBy ? ` aria-describedby="${escapeAttr(options.describedBy)}"` : "";
  const inputmode = options.type === "email" ? ' inputmode="email"' : "";
  return `<div class="auth-field">
        <label for="${escapeAttr(options.id)}">${escapeHtml(options.label)}</label>
        <div class="auth-control">
          <span class="auth-icon" aria-hidden="true">${ICON[options.icon]}</span>
          <input id="${escapeAttr(options.id)}" name="${escapeAttr(options.name)}" type="${options.type}" autocomplete="${escapeAttr(
            options.autocomplete,
          )}" placeholder="${escapeAttr(options.placeholder)}"${required}${minlength} maxlength="${options.maxlength}"${spellcheck}${describedBy}${inputmode}>
        </div>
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
    main,
    extraCss: AUTH_CSS,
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

/** `/wall/signup` — Create account (invite-only, honest closed state). */
export function renderSignUpPage(options: { error?: string } = {}): string {
  const error = options.error ? alertBox(options.error) : "";
  const body = `<div class="auth-progress" role="img" aria-label="Step 1 of 3"><span class="auth-progress-seg is-active"></span><span class="auth-progress-seg"></span><span class="auth-progress-seg"></span></div>
      ${noticeBlock(SIGNUP_INVITE_NOTICE)}
      <form class="auth-form" method="post" action="/wall/signup" autocomplete="on">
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
        })}
        ${field({
          id: "signup-name",
          name: "name",
          label: "Your name",
          type: "text",
          autocomplete: "name",
          placeholder: "Enter your name",
          icon: "user",
          maxlength: 100,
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
        })}
        ${field({
          id: "signup-password",
          name: "password",
          label: "Create password",
          type: "password",
          autocomplete: "new-password",
          placeholder: "Create a password",
          icon: "lock",
          maxlength: 128,
          minlength: 12,
          describedBy: "signup-password-hint",
        })}
        <p class="auth-hint" id="signup-password-hint">Use at least 12 characters. A long passphrase is easiest to remember.</p>
        ${submitButton("Continue")}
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
  });
}

/** `/wall/forgot` — Forgot password (honest about whether reset email exists). */
export function renderForgotPasswordPage(options: {
  emailAvailable: boolean;
  error?: string;
  notice?: string;
}): string {
  const status = !options.emailAvailable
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

// Panel C-2 — Email (dashboard-shell-profile, brief C). Server-rendered HTML
// for the `?section=email` card, translated from Michael's mockup
// (mockup/App.tsx `section === "email"`) onto the REAL flows already wired in
// src/app.ts + src/wall/profile-pages.ts:
//   POST /wall/profile/email/start     (emailNew + password) -> 6-digit code
//   POST /wall/profile/email/verify    (emailNew + pendingToken + code)
//   POST /wall/profile/email/resend    (emailNew + pendingToken + password)
//   POST /wall/profile/notifications   (checkbox researchNotifications,
//                                        route wired by the integrator)
// The green "Current email" card is the mockup's truthful state banner; the
// notifications switch follows the mockup's 51x31 toggle exactly.

import { escapeAttr, escapeHtml } from "../design/components";
import type { ProfileSnapshot } from "./types";

// The shared styles/script/hash for the C panels live in photo-panel.ts; they
// are re-exported here so the integrator can import from any C module.
export { PANELS_C_CSS, PANELS_C_SCRIPT, PANELS_C_SCRIPT_HASH } from "./photo-panel";

const CHECK_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 6 9 17l-5-5"/></svg>';
const ALERT_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';

function errorBanner(error: string | null): string {
  if (!error) return "";
  return `<p class="pc-error" role="alert">${ALERT_SVG} <span>${escapeHtml(error)}</span></p>`;
}

export interface EmailPanelOptions {
  error?: string | null;
  /** Opaque token from a 202 /email/start — renders the code form when set. */
  pendingToken?: string | null;
  /** The address the code was sent to (shown in the pending hint). */
  pendingEmail?: string | null;
}

export function renderEmailPanel(p: ProfileSnapshot, opts?: EmailPanelOptions): string {
  const error = opts?.error ?? null;
  const pendingToken = opts?.pendingToken ?? null;
  const pendingEmail = opts?.pendingEmail ?? null;

  const current = `<p class="pc-email-current" role="status">${CHECK_SVG} Current email: <strong>${escapeHtml(
    p.email,
  )}</strong></p>`;

  const pending =
    pendingToken !== null
      ? `<div class="pc-pending">
        <div>
          <h3 class="pc-pending-title">Enter the 6-digit code</h3>
          <p class="pc-hint" style="margin-top:6px;">Sent to <strong>${escapeHtml(
            pendingEmail ?? p.email,
          )}</strong>. It expires 10 minutes after it is sent.</p>
        </div>
        <form class="pc-form" method="post" action="/wall/profile/email/verify">
          <input type="hidden" name="emailNew" value="${escapeAttr(pendingEmail ?? p.email)}">
          <input type="hidden" name="pendingToken" value="${escapeAttr(pendingToken)}">
          <div class="pc-field">
            <label class="pc-label" for="pc-email-code">Verification code</label>
            <input class="pc-input pc-code" id="pc-email-code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="6-digit code" required>
          </div>
          <div class="pc-actions">
            <button class="pc-btn pc-btn--primary" type="submit">Confirm new email</button>
          </div>
        </form>
        <form class="pc-form" method="post" action="/wall/profile/email/resend">
          <input type="hidden" name="emailNew" value="${escapeAttr(pendingEmail ?? p.email)}">
          <input type="hidden" name="pendingToken" value="${escapeAttr(pendingToken)}">
          <div class="pc-field">
            <label class="pc-label" for="pc-resend-password">Current password</label>
            <input class="pc-input" id="pc-resend-password" name="password" type="password" autocomplete="current-password" maxlength="128" required>
          </div>
          <div class="pc-actions">
            <button class="pc-btn pc-btn--secondary" type="submit">Resend the code</button>
          </div>
        </form>
      </div>`
      : `<form class="pc-form" method="post" action="/wall/profile/email/start">
        <div class="pc-field">
          <label class="pc-label" for="pc-email-new">Change to a new email</label>
          <input class="pc-input" id="pc-email-new" name="emailNew" type="email" autocomplete="email" maxlength="254" placeholder="you@example.com" required>
        </div>
        <div class="pc-field">
          <label class="pc-label" for="pc-email-password">Current password</label>
          <input class="pc-input" id="pc-email-password" name="password" type="password" autocomplete="current-password" maxlength="128" required>
          <p class="pc-hint">We send a 6-digit code to the new address first — enter it to finish the change. Your current password confirms it is you.</p>
        </div>
        <div class="pc-actions">
          <button class="pc-btn pc-btn--primary" type="submit">Send verification code</button>
        </div>
      </form>`;

  const notifications = `<form class="pc-toggle-form" data-pc-toggle-form method="post" action="/wall/profile/notifications">
      <div class="pc-toggle-row">
        <div class="pc-toggle-text">
          <label class="pc-toggle-label" for="pc-research-notifications">Research notifications</label>
          <p class="pc-toggle-desc" id="pc-research-notifications-desc">Get an email when new records match a family line you follow.</p>
        </div>
        <span class="pc-switch">
          <input id="pc-research-notifications" data-pc-toggle type="checkbox" role="switch" name="researchNotifications" value="on"${
            p.researchNotifications ? " checked" : ""
          } aria-describedby="pc-research-notifications-desc">
          <span class="pc-switch-track" aria-hidden="true"><span class="pc-switch-thumb"></span></span>
        </span>
      </div>
      <button class="pc-btn pc-btn--primary pc-toggle-fallback" type="submit" data-pc-toggle-fallback>Save notification settings</button>
    </form>`;

  return `<div>
      <h2 class="pc-h2">Email</h2>
      <p class="pc-lede">Used to sign in and to hear about research you follow. Changing it needs your current password and a 6-digit code sent to the new address.</p>
      ${errorBanner(error)}
      ${current}
      ${pending}
      ${notifications}
    </div>`;
}

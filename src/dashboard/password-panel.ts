// Panel C-3 — Password (dashboard-shell-profile, brief C). Server-rendered
// HTML for the `?section=password` card: current/new/confirm fields posting
// to the REAL route already wired in src/app.ts
// (POST /wall/profile/password, fields currentPassword / newPassword /
// passwordConfirm / revokeOtherSessions), plus the mockup's 5-bar strength
// meter, eye toggle, "Both entries match" confirmation and the
// revoke-other-sessions checkbox (ticked by default, matching the existing
// profile page). Behaviour lives in PANELS_C_SCRIPT (photo-panel.ts).

import { escapeHtml } from "../design/components";

// The shared styles/script/hash for the C panels live in photo-panel.ts; they
// are re-exported here so the integrator can import from any C module.
export {
  PANELS_C_CSS,
  PANELS_C_SCRIPT,
  PANELS_C_SCRIPT_HASH,
} from "./photo-panel";

const EYE_SVG =
  '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF_SVG =
  '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M17.9 17.9A10.4 10.4 0 0 1 12 19c-6.5 0-10-7-10-7a18 18 0 0 1 5.1-5.9"/><path d="M9.9 4.2A10.6 10.6 0 0 1 12 4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.2 3.2"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';
const CHECK_SVG =
  '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 6 9 17l-5-5"/></svg>';
const ALERT_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';

function eyeToggle(inputId: string): string {
  return `<button class="pc-eye" type="button" data-pc-eye data-shown="false" aria-label="Show password" aria-controls="${inputId}"><span class="pc-eye-on">${EYE_SVG}</span><span class="pc-eye-off">${EYE_OFF_SVG}</span></button>`;
}

export function renderPasswordPanel(opts?: { error?: string | null }): string {
  const error = opts?.error ?? null;
  const errorHtml = error
    ? `<p class="pc-error" role="alert">${ALERT_SVG} <span>${escapeHtml(error)}</span></p>`
    : "";

  const bars = [0, 1, 2, 3, 4]
    .map(
      (i) => `<span class="pc-bar" data-pc-bar data-bar-index="${i}"></span>`,
    )
    .join("");

  return `<div>
      <h2 class="pc-h2">Password</h2>
      <p class="pc-lede">Choose a long password just for this site — don't reuse one from elsewhere.</p>
      ${errorHtml}
      <form class="pc-form" method="post" action="/wall/profile/password">
        <div class="pc-field">
          <label class="pc-label" for="pc-pw-current">Current password</label>
          <div class="pc-input-wrap">
            <input class="pc-input" id="pc-pw-current" name="currentPassword" type="password" data-pc-pw autocomplete="current-password" maxlength="128" required>
            ${eyeToggle("pc-pw-current")}
          </div>
        </div>
        <div class="pc-field">
          <label class="pc-label" for="pc-pw-next">New password</label>
          <div class="pc-input-wrap">
            <input class="pc-input" id="pc-pw-next" name="newPassword" type="password" data-pc-pw autocomplete="new-password" minlength="12" maxlength="128" required>
            ${eyeToggle("pc-pw-next")}
          </div>
          <div class="pc-meter" data-pc-meter>
            <div class="pc-meter-bars" aria-hidden="true">${bars}</div>
            <span class="pc-meter-label" data-pc-meter-label aria-live="polite">Not entered</span>
          </div>
        </div>
        <div class="pc-field">
          <label class="pc-label" for="pc-pw-confirm">Confirm new password</label>
          <div class="pc-input-wrap">
            <input class="pc-input" id="pc-pw-confirm" name="passwordConfirm" type="password" data-pc-pw autocomplete="new-password" minlength="12" maxlength="128" required>
            ${eyeToggle("pc-pw-confirm")}
          </div>
          <p class="pc-match" data-pc-match hidden>${CHECK_SVG} Both entries match</p>
        </div>
        <label class="pc-check">
          <input type="checkbox" name="revokeOtherSessions" value="on" checked>
          Sign out all other devices
        </label>
        <div class="pc-actions">
          <button class="pc-btn pc-btn--primary" type="submit">Change password</button>
        </div>
      </form>
    </div>`;
}

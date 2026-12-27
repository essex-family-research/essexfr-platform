// Panel D-2 — Delete account (dashboard-shell-profile, brief D). Server-
// rendered HTML for the `?section=delete` card, translated from Michael's
// mockup (mockup/App.tsx `section === "delete"`) onto the REAL flows already
// wired in src/app.ts:
//   POST /wall/profile/delete          (password + confirm = username)
//   POST /wall/profile/delete/cancel   (inside the 14-day grace window)
//
// Truthful consequences only (contract): 14-day grace, signing back in and
// cancelling restores everything, published articles stay online credited to
// "Deleted researcher", drafts/private notes go with the account. With JS the
// member types their username to enable the next button, then gets the mockup's
// "Are you sure?" card with the current-password field; without JS the confirm
// card is already visible and submits username + password in one request — no
// dead buttons either way. While a deletion is pending
// (p.deletionRequestedAt) the panel shows the scheduled state + due date and a
// real cancel form instead of the request form.

import { escapeAttr, escapeHtml } from "../design/components";
import type { ProfileSnapshot } from "./types";

// The shared styles/script/hash for the D panels live in privacy-panel.ts;
// re-exported here so the integrator can import from either D module.
export { PANELS_D_CSS, PANELS_D_SCRIPT, PANELS_D_SCRIPT_HASH } from "./privacy-panel";

function svg(path: string, size = 16): string {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
}

const ALERT_SVG = svg(
  '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
);

export interface DeletePanelOptions {
  error?: string | null;
}

/** `2027-01-10` from an ISO timestamp — stable, locale-independent. */
function dueDateText(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return date.toISOString().slice(0, 10);
}

export function renderDeletePanel(p: ProfileSnapshot, opts?: DeletePanelOptions): string {
  const error = opts?.error ?? null;
  const errorBanner = error
    ? `<p class="pd-error" role="alert">${ALERT_SVG} <span>${escapeHtml(error)}</span></p>`
    : "";
  const heading = `<h2 class="pd-h2 pd-h2--danger">Delete account</h2>`;
  const lede = `<p class="pd-lede">Deleting your account is deliberate and explained plainly: you get 14 days to change your mind, signing back in cancels it, and published articles stay online credited to &ldquo;Deleted researcher&rdquo;. Drafts and private notes are removed with your account.</p>`;

  if (p.deletionRequestedAt !== null) {
    const dueText = dueDateText(p.deletionDueAt);
    return `<div>
      ${heading}
      <p class="pd-lede">Your account is scheduled for deletion. Nothing has been removed yet — everything keeps working until the date below.</p>
      ${errorBanner}
      <div class="pd-pending" role="status">
        <p class="pd-pending-flag">${ALERT_SVG} Deletion scheduled — you have 14 days to change your mind.</p>
        <p class="pd-pending-body">Scheduled for deletion on <strong>${escapeHtml(dueText)}</strong>. Sign back in any time before that date and cancel — your account is restored exactly as it was. After the grace period your email, phone number, address, photo and biography are permanently removed and your account is signed out everywhere; published articles stay online, credited to &ldquo;Deleted researcher&rdquo;.</p>
        <form method="post" action="/wall/profile/delete/cancel">
          <div class="pd-actions">
            <button class="pd-btn pd-btn--primary" type="submit">Keep my account</button>
          </div>
        </form>
      </div>
    </div>`;
  }

  // Accounts without a username (pre-donation OWNER rows) can only confirm
  // with the literal "DELETE", which identity.request_account_deletion also
  // accepts — the gate must offer exactly what the server will take, so the
  // JS wizard can never dead-end on an empty expected value.
  const username = (p.username ?? "").trim();
  const usernameLabel = username !== "" ? username : "DELETE";
  const confirmField = `<div class="pd-field">
            <label class="pd-label" for="pd-delete-confirm">Type <span class="pd-username">${escapeHtml(
              usernameLabel,
            )}</span> to confirm</label>
            <input class="pd-input" id="pd-delete-confirm" name="confirm" type="text" value="" placeholder="${escapeAttr(
              usernameLabel,
            )}" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60" required>
          </div>`;

  // One <form> wraps both steps: without JS the username field (step0) and
  // the password card (step1) are both visible and post username + password
  // together; with JS the script hides step1 until the username matches.
  return `<div data-pd-delete-form data-pd-username="${escapeAttr(usernameLabel)}">
      ${heading}
      ${lede}
      ${errorBanner}
      <form class="pd-form pd-delete-form" method="post" action="/wall/profile/delete">
        <div data-pd-step0>
          ${confirmField}
          <div class="pd-actions">
            <button class="pd-btn pd-btn--primary" type="button" data-pd-next hidden>Delete my account</button>
          </div>
        </div>
        <div class="pd-confirm" data-pd-step1>
          <p class="pd-confirm-title">${ALERT_SVG} Are you sure?</p>
          <p class="pd-confirm-lede">Account <strong>${escapeHtml(
            usernameLabel,
          )}</strong> will be scheduled for permanent deletion after the 14-day grace period. Enter your current password to confirm — this is the last step.</p>
          <div class="pd-field" style="margin-top:16px;">
            <label class="pd-label" for="pd-delete-password">Current password</label>
            <input class="pd-input" id="pd-delete-password" name="password" type="password" autocomplete="current-password" maxlength="128" required>
          </div>
          <div class="pd-actions">
            <button class="pd-btn pd-btn--primary" type="submit">Yes, delete my account</button>
            <a class="pd-btn pd-btn--secondary" href="/wall/profile?section=delete">Keep my account</a>
          </div>
        </div>
      </form>
    </div>`;
}

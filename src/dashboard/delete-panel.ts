// Delete account section of the dashboard Profile & settings page (brief D,
// mockup section === "delete", 2026-12-27).
//
// Truthful copy, per contract: 14-day grace period, signing in again during
// the window cancels the deletion, published articles stay online credited to
// "Deleted researcher". The flow mirrors the mockup's two steps (type the
// username -> "Are you sure?") with two contract additions: the current
// password is required, and the form posts password + confirm(=username) to
// /wall/profile/delete (the studio re-validates both).
//
// No-JavaScript: both steps render visible and every visible control works
// (the wizard buttons are server-rendered hidden and only revealed by
// PANELS_D_SCRIPT, so there is never a dead button). Inside the grace window
// the panel switches to the pending state with the due date and a cancel
// form posting to /wall/profile/delete/cancel.

import type { ProfileSnapshot } from "./types";
import { escapeAttr, escapeHtml } from "../design/components";

/**
 * Progressive-enhancement script for the D panels (CSP sha256 hash below,
 * recomputed by panels-d.test.ts):
 *   * delete gate — reveal the wizard "next" button, keep it disabled until
 *     the typed text exactly matches the account username, then step 0 -> 1
 *     (focus the password) and "Keep my account" back to 0;
 *   * privacy — keep the public/private status line in sync with the toggle
 *     while the form still saves only on submit (works without JS).
 */
export const PANELS_D_SCRIPT = `(function () {
  var panel = document.querySelector("[data-delete-panel]");
  if (panel) {
    var username = panel.getAttribute("data-username") || "";
    var step0 = panel.querySelector('[data-d-step="0"]');
    var step1 = panel.querySelector('[data-d-step="1"]');
    var input = panel.querySelector("[data-delete-input]");
    var next = panel.querySelector("[data-delete-next]");
    var back = panel.querySelector("[data-delete-back]");
    if (step0 && step1 && input && next) {
      next.hidden = false;
      if (back) back.hidden = false;
      step1.hidden = true;
      var sync = function () {
        next.disabled = username === "" || input.value.trim() !== username;
      };
      input.addEventListener("input", sync);
      sync();
      next.addEventListener("click", function () {
        if (next.disabled) return;
        step0.hidden = true;
        step1.hidden = false;
        var pw = step1.querySelector('input[name="password"]');
        if (pw) pw.focus();
      });
      if (back) {
        back.addEventListener("click", function () {
          step1.hidden = true;
          step0.hidden = false;
          input.focus();
        });
      }
    }
  }
  var toggle = document.querySelector("[data-privacy-toggle]");
  var status = document.querySelector("[data-privacy-status]");
  if (toggle && status) {
    var syncStatus = function () {
      status.textContent = toggle.checked
        ? "Your profile is public to the Essex Family Research community."
        : "Your profile is private \\u2014 only you can see it.";
    };
    toggle.addEventListener("change", syncStatus);
    syncStatus();
  }
})();
`;

/** sha256(base64) of PANELS_D_SCRIPT — test recomputes it (script-hash.ts pattern). */
export const PANELS_D_SCRIPT_HASH = "x7CRbebJ3r6Xl4y8APFdVDIpN3Ivpbu7kMx4X4vtj2I=";

const TRIANGLE_SVG =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/>' +
  '<path d="M12 9v4"/><path d="M12 17h.01"/></svg>';

/** Grace-window due date, e.g. "2 January 2027" (UTC — the ISO value is exact). */
function formatDueDate(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return date.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return iso;
  }
}

/**
 * Delete panel. Pending deletion (deletionRequestedAt) shows the scheduled
 * state + cancel form; otherwise the two-step mockup flow with the password
 * re-auth the studio requires.
 */
export function renderDeletePanel(
  p: ProfileSnapshot,
  opts?: { error?: string | null },
): string {
  const error = opts?.error ?? null;
  const errorHtml = error
    ? `<p class="pd-error" role="alert">${escapeHtml(error)}</p>`
    : "";
  const username = (p.username ?? "").trim();
  // The studio accepts the typed username (or the literal DELETE when the
  // account has none) — the gate mirrors exactly what the server will accept.
  const gateName = username !== "" ? username : "DELETE";

  if (p.deletionRequestedAt) {
    const due = formatDueDate(p.deletionDueAt ?? p.deletionRequestedAt);
    return `<div class="pd-panel" data-delete-panel-pending>
  <h2 class="pd-h2 pd-h2--danger">Delete account</h2>
  <p class="pd-lede">Your profile, saved research and drafts will be permanently deleted after a 14-day grace period. Signing in again during those 14 days cancels the deletion. Published articles stay online, credited to &ldquo;Deleted researcher&rdquo;.</p>
  ${errorHtml}
  <div class="pd-pending" role="status">
    <p class="pd-confirm-title">${TRIANGLE_SVG} Deletion scheduled</p>
    <p class="pd-confirm-lede">Your account is scheduled for deletion on <strong class="pd-meta">${escapeHtml(due)}</strong>. Until then everything works as usual and nothing has been removed yet.</p>
    <ul class="pd-facts">
      <li>Sign back in before that date and cancel &mdash; your account is restored exactly as it was.</li>
      <li>After the grace period your email, phone number, address, photo and biography are permanently removed and you are signed out everywhere.</li>
      <li>Published articles stay online, credited to &ldquo;Deleted researcher&rdquo;.</li>
    </ul>
    <form class="pd-form pd-form--flush" method="post" action="/wall/profile/delete/cancel">
      <div class="pd-actions pd-actions--flush">
        <button class="pd-btn pd-btn--primary" type="submit">Keep my account</button>
      </div>
    </form>
  </div>
</div>`;
  }

  return `<div class="pd-panel" data-delete-panel data-username="${escapeAttr(gateName)}">
  <h2 class="pd-h2 pd-h2--danger">Delete account</h2>
  <p class="pd-lede">Your profile, saved research and drafts will be permanently deleted after a 14-day grace period. Signing in again during those 14 days cancels the deletion. Published articles stay online, credited to &ldquo;Deleted researcher&rdquo;.</p>
  ${errorHtml}
  <form class="pd-form" method="post" action="/wall/profile/delete" data-delete-form>
    <div class="pd-gate pd-step" data-d-step="0">
      <label class="pd-field-label" for="pd-delete-confirm">Type <span class="pd-username">${escapeHtml(gateName)}</span> to confirm</label>
      <input class="pd-input" id="pd-delete-confirm" name="confirm" type="text" value="" placeholder="${escapeAttr(gateName)}" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="60" data-delete-input>
      <div class="pd-actions pd-actions--tight">
        <button class="pd-btn pd-btn--primary" type="button" data-delete-next hidden disabled>Delete my account</button>
      </div>
    </div>
    <div class="pd-confirm-card pd-step" data-d-step="1">
      <p class="pd-confirm-title">${TRIANGLE_SVG} Are you sure?</p>
      <p class="pd-confirm-lede">Account <span class="pd-username">@${escapeHtml(gateName)}</span> will be scheduled for permanent deletion &mdash; 14 days to change your mind, then it cannot be undone.</p>
      <div class="pd-pw-row">
        <label class="pd-field-label" for="pd-delete-password">Current password</label>
        <input class="pd-input" id="pd-delete-password" name="password" type="password" value="" autocomplete="current-password" required>
      </div>
      <div class="pd-confirm-actions">
        <button class="pd-btn pd-btn--primary" type="submit">Yes, delete my account</button>
        <button class="pd-btn pd-btn--ghost" type="button" data-delete-back hidden>Keep my account</button>
      </div>
    </div>
  </form>
</div>`;
}

// Re-exported so the integrator can pull every D export from either file.
export { PANELS_D_CSS } from "./privacy-panel";

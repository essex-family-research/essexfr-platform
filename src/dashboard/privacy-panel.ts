// Privacy section of the dashboard Profile & settings page (brief D,
// mockup section === "privacy", 2026-12-27).
//
// Truthful scope, per contract: ONLY the real "Public profile" toggle
// (discoverable, default OFF — decision D12) posts to /wall/profile/privacy.
// The mockup's "Show name in the community", "Allow messages" and "Show
// research activity" toggles have NO backend today, so they are deliberately
// omitted rather than rendered as fake switches (contract: no fake toggles).
// The panel works without JavaScript (checkbox + explicit save button); the
// shared PANELS_D_SCRIPT only keeps the status line in sync as you toggle.
//
// PANELS_D_CSS styles both this panel and delete-panel.ts (class prefix pd-).

import type { ProfileSnapshot } from "./types";
import { escapeHtml } from "../design/components";

export const PANELS_D_CSS = `
/* Dashboard D panels — Privacy + Delete account (mockup palette only). */
.pd-panel { color: #1d1d1f; }
.pd-h2 { margin: 0; font-size: 20px; font-weight: 600; letter-spacing: -0.01em; }
.pd-h2--danger { color: #7f1028; }
.pd-lede { margin: 6px 0 0; max-width: 36em; font-size: 14px; line-height: 1.6; color: #6e6e73; }
.pd-form { margin-top: 24px; }
.pd-form--flush { margin-top: 16px; }
.pd-field-label { display: block; margin-bottom: 6px; font-size: 14px; font-weight: 500; color: #1d1d1f; }
.pd-input {
  width: 100%; box-sizing: border-box;
  border: 1px solid #c7c7cc; border-radius: 12px; background: #fff;
  padding: 12px 16px; font-size: 15px; color: #1d1d1f; outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.pd-input::placeholder { color: #b0b0b8; }
.pd-input:hover { border-color: #aeaeb2; }
.pd-input:focus { border-color: #7f1028; box-shadow: 0 0 0 4px #f7e8ec; }
.pd-actions {
  display: flex; flex-wrap: wrap; align-items: center; gap: 12px;
  margin-top: 24px; padding-top: 20px; border-top: 1px solid #e4e4e9;
}
.pd-actions--tight { margin-top: 16px; padding-top: 0; border-top: 0; }
.pd-actions--flush { margin-top: 16px; padding-top: 0; border-top: 0; }
.pd-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  border: 0; border-radius: 999px; cursor: pointer; font: inherit;
  font-size: 14px; font-weight: 600; padding: 12px 24px;
  transition: background 0.15s, transform 0.1s, box-shadow 0.15s;
}
.pd-btn--primary { background: #7f1028; color: #fff; }
.pd-btn--primary:hover { background: #5c0a1d; }
.pd-btn--primary:active { transform: scale(0.98); }
.pd-btn--primary:disabled { cursor: not-allowed; opacity: 0.35; }
.pd-btn--primary:focus-visible { outline: none; box-shadow: 0 0 0 4px #f7e8ec; }
.pd-btn--ghost {
  background: #fff; color: #1d1d1f; font-weight: 500;
  box-shadow: inset 0 0 0 1px #e4e4e9;
}
.pd-btn--ghost:hover { box-shadow: inset 0 0 0 1px #c7c7cc; }
.pd-btn--ghost:focus-visible { outline: none; box-shadow: 0 0 0 4px #f7e8ec; }

/* Toggle row (mockup Toggle: 51x31 track, 27px knob, green when on). */
.pd-toggle-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 16px 0; }
.pd-toggle-row:first-child { padding-top: 0; }
.pd-toggle-text { min-width: 0; }
.pd-toggle-label { margin: 0; font-size: 15px; font-weight: 500; color: #1d1d1f; }
.pd-toggle-desc { margin: 2px 0 0; font-size: 14px; line-height: 1.5; color: #6e6e73; }
.pd-switch { position: relative; display: inline-block; flex: 0 0 auto; margin-top: 2px; }
.pd-switch input {
  position: absolute; inset: 0; width: 51px; height: 31px; margin: 0;
  opacity: 0; cursor: pointer; z-index: 1;
}
.pd-switch-track {
  position: relative; display: block; width: 51px; height: 31px;
  border-radius: 999px; background: #e9e9ee; transition: background 0.2s;
}
.pd-switch-knob {
  position: absolute; top: 2px; left: 2px; width: 27px; height: 27px;
  border-radius: 50%; background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25); transition: left 0.2s;
}
.pd-switch input:checked + .pd-switch-track { background: #34c759; }
.pd-switch input:checked + .pd-switch-track .pd-switch-knob { left: 22px; }
.pd-switch input:focus-visible + .pd-switch-track { box-shadow: 0 0 0 4px #f7e8ec; }

/* Notes, banners. */
.pd-note {
  display: flex; align-items: flex-start; gap: 8px; margin-top: 16px;
  padding: 12px 16px; border-radius: 16px; background: #f5f5f7;
  font-size: 14px; line-height: 1.55; color: #6e6e73;
}
.pd-note svg { flex: 0 0 auto; margin-top: 2px; color: #7f1028; }
.pd-error {
  display: flex; align-items: flex-start; gap: 8px; margin-top: 16px;
  padding: 12px 16px; border-radius: 12px; background: #f7e8ec;
  font-size: 14px; font-weight: 500; line-height: 1.5; color: #7f1028;
}

/* Delete account. */
.pd-username { color: #7f1028; font-weight: 600; overflow-wrap: anywhere; }
.pd-gate { max-width: 28rem; margin-top: 24px; }
.pd-confirm-card {
  margin-top: 24px; max-width: 32rem; box-sizing: border-box;
  border: 1px solid #eccdd4; border-radius: 16px; background: #fdf3f4; padding: 20px;
}
.pd-confirm-title {
  display: flex; align-items: center; gap: 8px; margin: 0;
  font-size: 14px; font-weight: 700; color: #7f1028;
}
.pd-confirm-lede { margin: 6px 0 0; font-size: 14px; line-height: 1.55; color: #6e6e73; }
.pd-pw-row { margin-top: 16px; }
.pd-confirm-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
.pd-pending {
  margin-top: 24px; max-width: 36rem; box-sizing: border-box;
  border: 1px solid #eccdd4; border-radius: 16px; background: #fdf3f4; padding: 20px;
}
.pd-meta { color: #1d1d1f; font-weight: 600; overflow-wrap: anywhere; }
.pd-facts { margin: 12px 0 0; padding-left: 18px; font-size: 14px; line-height: 1.6; color: #6e6e73; }
.pd-facts li { margin: 4px 0; }
.pd-step[hidden], .pd-btn[hidden] { display: none; }
`;

const SHIELD_SVG =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>' +
  '<path d="m9 12 2 2 4-4"/></svg>';

const PUBLIC_STATUS =
  "Your profile is public to the Essex Family Research community.";
const PRIVATE_STATUS = "Your profile is private \u2014 only you can see it.";

/**
 * Privacy panel: the one real toggle (discoverable), its status line and the
 * ShieldCheck reassurance card. Form posts same-origin; the studio validates
 * server-side again (fixed codes).
 */
export function renderPrivacyPanel(
  p: ProfileSnapshot,
  opts?: { error?: string | null },
): string {
  const error = opts?.error ?? null;
  const on = p.discoverable === true;
  const errorHtml = error
    ? `<p class="pd-error" role="alert">${escapeHtml(error)}</p>`
    : "";
  return `<div class="pd-panel" data-privacy-panel>
  <h2 class="pd-h2">Privacy</h2>
  <p class="pd-lede" data-privacy-status role="status">${on ? PUBLIC_STATUS : PRIVATE_STATUS}</p>
  ${errorHtml}
  <form class="pd-form" method="post" action="/wall/profile/privacy">
    <div class="pd-toggle-row">
      <div class="pd-toggle-text">
        <p class="pd-toggle-label">Public profile</p>
        <p class="pd-toggle-desc">Anyone in the community can see your name, photo and about text.</p>
      </div>
      <label class="pd-switch">
        <input type="checkbox" role="switch" name="discoverable" value="on" aria-label="Public profile" data-privacy-toggle${on ? " checked" : ""}>
        <span class="pd-switch-track" aria-hidden="true"><span class="pd-switch-knob"></span></span>
      </label>
    </div>
    <div class="pd-actions">
      <button class="pd-btn pd-btn--primary" type="submit">Save privacy choice</button>
    </div>
  </form>
  <p class="pd-note">${SHIELD_SVG}<span>Phone number and address are never shown publicly, whatever you choose here.</span></p>
</div>`;
}

// Re-exported so the integrator can pull every D export from either file.
export { PANELS_D_SCRIPT, PANELS_D_SCRIPT_HASH } from "./delete-panel";

// Panel D-1 — Privacy (dashboard-shell-profile, brief D). Server-rendered HTML
// for the `?section=privacy` card, translated from Michael's mockup
// (mockup/App.tsx `section === "privacy"`) onto the REAL flow already wired in
// src/app.ts: POST /wall/profile/privacy (checkbox name="discoverable").
//
// Contract (brief D): ONLY the one real "Public profile" toggle (discoverable,
// default OFF per D12) + the mockup's truthful public/private status line +
// the ShieldCheck card about phone/address. The mockup's other three switches
// ("Show name in the community", "Allow messages", "Show research activity")
// have NO backend — per the contract they are omitted rather than faked.
//
// The shared PANELS_D_CSS / PANELS_D_SCRIPT / PANELS_D_SCRIPT_HASH for both D
// panels live here; delete-panel.ts re-exports them so the integrator can
// import from either module. Everything the member sees is escaped
// (escapeHtml/escapeAttr); the panel only renders behind the session gate.

import { escapeAttr, escapeHtml } from "../design/components";
import type { ProfileSnapshot } from "./types";

// ---------------------------------------------------------------------------
// Shared styles + script (privacy switch submit, delete two-step confirm) —
// one CSP hash for the D card set
// ---------------------------------------------------------------------------

export const PANELS_D_CSS = `
.pd-h2 { margin: 0; font-size: 1.25rem; font-weight: 600; letter-spacing: -0.01em; line-height: 1.3; color: var(--ink, #1d1d1f); }
.pd-h2--danger { color: var(--wine, #7f1028); }
.pd-lede { margin: 6px 0 0; max-width: 56ch; font-size: 0.875rem; line-height: 1.6; color: var(--muted, #6e6e73); }
.pd-error { display: flex; gap: 8px; align-items: flex-start; margin: 16px 0 0; padding: 12px 16px; border-radius: 12px; background: var(--wine-soft, #f7e8ec); color: var(--wine, #7f1028); font-size: 0.875rem; font-weight: 500; line-height: 1.5; overflow-wrap: anywhere; }
.pd-error svg { flex: none; margin-top: 2px; }
.pd-form { display: grid; gap: 20px; max-width: 448px; margin-top: 24px; }
.pd-field { display: grid; gap: 6px; min-width: 0; }
.pd-label { display: block; font-size: 0.875rem; font-weight: 500; color: var(--ink, #1d1d1f); }
.pd-label .pd-username { color: var(--wine, #7f1028); font-weight: 600; overflow-wrap: anywhere; }
.pd-input { width: 100%; box-sizing: border-box; border: 1px solid #c7c7cc; border-radius: 12px; background: #ffffff; padding: 12px 16px; font: inherit; font-size: 0.9375rem; color: var(--ink, #1d1d1f); transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease; }
.pd-input::placeholder { color: #b0b0b8; }
.pd-input:hover { border-color: #aeaeb2; }
.pd-input:focus { outline: none; border-color: var(--wine, #7f1028); background: #ffffff; box-shadow: 0 0 0 4px var(--wine-soft, #f7e8ec); }
.pd-hint { margin: 0; font-size: 0.75rem; line-height: 1.5; color: var(--muted, #6e6e73); }
.pd-actions { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin-top: 4px; }
.pd-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; border: 0; border-radius: 999px; padding: 12px 24px; font: inherit; font-size: 0.875rem; font-weight: 600; cursor: pointer; transition: background-color 0.15s ease, box-shadow 0.15s ease, transform 0.1s ease, opacity 0.15s ease; }
.pd-btn--primary { background: var(--wine, #7f1028); color: #ffffff; }
.pd-btn--primary:hover { background: var(--wine-deep, #5c0a1d); }
.pd-btn--primary:active { transform: scale(0.98); }
.pd-btn--primary:disabled { opacity: 0.35; cursor: not-allowed; transform: none; }
.pd-btn--secondary { background: #ffffff; color: var(--ink, #1d1d1f); box-shadow: inset 0 0 0 1px var(--line, #e4e4e9); }
.pd-btn--secondary:hover { box-shadow: inset 0 0 0 1px #c7c7cc; }
.pd-btn--secondary:active { transform: scale(0.98); }
.pd-btn[hidden] { display: none; }
.pd-toggle-form { margin-top: 8px; }
.pd-toggle-row { display: flex; gap: 16px; align-items: flex-start; justify-content: space-between; padding: 16px 0; border-top: 1px solid var(--line, #e4e4e9); }
.pd-toggle-text { min-width: 0; }
.pd-toggle-label { display: block; margin: 0; font-size: 0.9375rem; font-weight: 500; color: var(--ink, #1d1d1f); }
.pd-toggle-desc { margin: 2px 0 0; font-size: 0.875rem; line-height: 1.5; color: var(--muted, #6e6e73); }
.pd-switch { position: relative; flex: none; display: inline-block; width: 51px; height: 31px; margin-top: 2px; cursor: pointer; }
.pd-switch input { position: absolute; left: 0; top: 0; width: 100%; height: 100%; margin: 0; opacity: 0; z-index: 1; cursor: pointer; }
.pd-switch-track { position: absolute; inset: 0; border-radius: 999px; background: #e9e9ee; transition: background-color 0.2s ease; pointer-events: none; }
.pd-switch-thumb { position: absolute; top: 2px; left: 2px; width: 27px; height: 27px; border-radius: 50%; background: #ffffff; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2); transition: transform 0.2s ease; }
.pd-switch input:checked + .pd-switch-track { background: var(--green, #34c759); }
.pd-switch input:checked + .pd-switch-track .pd-switch-thumb { transform: translateX(20px); }
.pd-switch input:focus-visible + .pd-switch-track { outline: 2px solid var(--wine, #7f1028); outline-offset: 2px; }
.pd-toggle-fallback { margin-top: 8px; }
.pd-shield { display: flex; gap: 10px; align-items: flex-start; margin-top: 16px; padding: 12px 16px; border-radius: 16px; background: var(--field, #f5f5f7); font-size: 0.875rem; line-height: 1.5; color: var(--muted, #6e6e73); }
.pd-shield svg { flex: none; margin-top: 2px; color: var(--wine, #7f1028); }
.pd-confirm { max-width: 512px; margin-top: 24px; padding: 20px; border: 1px solid #eccdd4; border-radius: 16px; background: #fdf3f4; }
.pd-confirm-title { display: flex; gap: 8px; align-items: center; margin: 0; font-size: 0.875rem; font-weight: 700; color: var(--wine, #7f1028); }
.pd-confirm-title svg { flex: none; }
.pd-confirm-lede { margin: 6px 0 0; font-size: 0.875rem; line-height: 1.6; color: var(--muted, #6e6e73); }
.pd-confirm-lede strong { color: var(--ink, #1d1d1f); font-weight: 600; overflow-wrap: anywhere; }
.pd-confirm .pd-form { margin-top: 16px; max-width: none; }
.pd-confirm[hidden] { display: none; }
.pd-pending { max-width: 560px; margin-top: 24px; padding: 20px; border: 1px solid #eccdd4; border-radius: 16px; background: #fdf3f4; }
.pd-pending-flag { display: flex; gap: 8px; align-items: center; margin: 0; font-size: 0.875rem; font-weight: 700; color: var(--wine, #7f1028); }
.pd-pending-flag svg { flex: none; }
.pd-pending-body { margin: 8px 0 0; font-size: 0.875rem; line-height: 1.6; color: var(--muted, #6e6e73); }
.pd-pending-body strong { color: var(--ink, #1d1d1f); font-weight: 700; overflow-wrap: anywhere; }
.pd-pending .pd-actions { margin-top: 16px; }
.pd-consequences { margin: 12px 0 0; padding-left: 20px; font-size: 0.875rem; line-height: 1.7; color: var(--muted, #6e6e73); }
.pd-consequences strong { color: var(--ink, #1d1d1f); font-weight: 600; }
`;

export const PANELS_D_SCRIPT = `(function () {
  /* 1. Privacy: the Public profile switch submits its form immediately; the
     explicit Save button is the no-JavaScript fallback and hides once this
     script runs. */
  var toggleForm = document.querySelector("[data-pd-toggle-form]");
  if (toggleForm) {
    var toggle = toggleForm.querySelector("[data-pd-toggle]");
    var fallback = toggleForm.querySelector("[data-pd-toggle-fallback]");
    if (fallback) fallback.hidden = true;
    if (toggle) {
      toggle.addEventListener("change", function () {
        toggleForm.submit();
      });
    }
  }

  /* 2. Delete account: with JS the flow is two steps — type the username
     exactly to enable the next button, then the "Are you sure?" card with the
     current password appears. Without JS the confirm card (password + submit)
     is rendered visible and posts username + password in one go, so nothing
     is ever a dead end. */
  var delForm = document.querySelector("[data-pd-delete-form]");
  if (delForm) {
    var step0 = delForm.querySelector("[data-pd-step0]");
    var step1 = delForm.querySelector("[data-pd-step1]");
    var confirmInput = document.getElementById("pd-delete-confirm");
    var nextBtn = delForm.querySelector("[data-pd-next]");
    var expected = delForm.getAttribute("data-pd-username") || "";
    if (step1) step1.hidden = true;
    if (nextBtn) nextBtn.hidden = false;
    var sync = function () {
      if (nextBtn && confirmInput) {
        nextBtn.disabled = !(expected !== "" && confirmInput.value === expected);
      }
    };
    if (confirmInput) confirmInput.addEventListener("input", sync);
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        if (nextBtn.disabled || !step0 || !step1) return;
        step0.hidden = true;
        step1.hidden = false;
        var pw = step1.querySelector("input[name=password]");
        if (pw) pw.focus();
      });
    }
    /* Enter in the username field would otherwise trigger implicit form
       submission and trip the required password field while it is still
       hidden (an invisible validation error). Block submits until step 1. */
    delForm.addEventListener("submit", function (event) {
      if (step1 && step1.hidden) event.preventDefault();
    });
    sync();
  }
})();
`;

/** Base64 SHA-256 of PANELS_D_SCRIPT — recomputed by panels-d.test.ts. */
export const PANELS_D_SCRIPT_HASH = "YWwXRYEmXVoHe95+1e3f0r2Q2iiYpyo9raodXnMHSDI=";

// ---------------------------------------------------------------------------
// Small helpers (Lucide-style stroke SVG, consistent with photo-panel.ts)
// ---------------------------------------------------------------------------

function svg(path: string, size = 18): string {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
}

const ALERT_SVG = svg(
  '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  16,
);
const SHIELD_SVG = svg('<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>', 16);

function errorBanner(error: string | null): string {
  if (!error) return "";
  return `<p class="pd-error" role="alert">${ALERT_SVG} <span>${escapeHtml(error)}</span></p>`;
}

export interface PrivacyPanelOptions {
  error?: string | null;
}

// ---------------------------------------------------------------------------
// renderPrivacyPanel — the ONE real toggle (discoverable, D12 default OFF)
// ---------------------------------------------------------------------------

export function renderPrivacyPanel(p: ProfileSnapshot, opts?: PrivacyPanelOptions): string {
  const error = opts?.error ?? null;
  const status = p.discoverable
    ? "Your profile is public to the Essex Family Research community."
    : "Your profile is private — only you can see it.";

  return `<div>
      <h2 class="pd-h2">Privacy</h2>
      <p class="pd-lede">${escapeHtml(status)}</p>
      ${errorBanner(error)}
      <form class="pd-toggle-form" data-pd-toggle-form method="post" action="/wall/profile/privacy">
        <div class="pd-toggle-row">
          <div class="pd-toggle-text">
            <label class="pd-toggle-label" for="pd-public-profile">Public profile</label>
            <p class="pd-toggle-desc" id="pd-public-profile-desc">Anyone in the community can see your name, photo and about text.</p>
          </div>
          <span class="pd-switch">
            <input id="pd-public-profile" data-pd-toggle type="checkbox" role="switch" name="discoverable" value="on"${
              p.discoverable ? " checked" : ""
            } aria-describedby="pd-public-profile-desc">
            <span class="pd-switch-track" aria-hidden="true"><span class="pd-switch-thumb"></span></span>
          </span>
        </div>
        <button class="pd-btn pd-btn--primary pd-toggle-fallback" type="submit" data-pd-toggle-fallback>Save privacy choice</button>
      </form>
      <p class="pd-shield">${SHIELD_SVG} <span>Phone number and address are never shown publicly, whatever you choose here.</span></p>
    </div>`;
}

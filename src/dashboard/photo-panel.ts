// Panel C-1 — Photo (dashboard-shell-profile, brief C). Server-rendered HTML
// for the `?section=photo` card, translated 1:1 from Michael's mockup
// (mockup/App.tsx `section === "photo"`) but with the REAL upload flow the
// mockup marks as unavailable: multipart POST /wall/profile/avatar
// (file name="avatar"), Remove photo via formaction
// /wall/profile/avatar/delete, and the 4 initials colours posting
// avatarTheme to /wall/profile/avatar-theme (route wired by the integrator).
// The shared PANELS_C_CSS / PANELS_C_SCRIPT / PANELS_C_SCRIPT_HASH for all
// three C panels live here; email-panel.ts and password-panel.ts re-export
// them so the integrator can import from any of the three modules.
//
// Everything the member sees is escaped (escapeHtml/escapeAttr); the panel
// only ever renders behind the session gate with private no-store caching.

import { escapeAttr, escapeHtml } from "../design/components";
import {
  AVATAR_THEMES,
  initialsOf,
  type AvatarTheme,
  type ProfileSnapshot,
} from "./types";

// ---------------------------------------------------------------------------
// Shared styles + script (photo preview/convert, notifications toggle submit,
// password eye + strength meter + match note) — one CSP hash for the card set
// ---------------------------------------------------------------------------

export const PANELS_C_CSS = `
.pc-h2 { margin: 0; font-size: 1.25rem; font-weight: 600; letter-spacing: -0.01em; line-height: 1.3; color: var(--ink, #1d1d1f); }
.pc-lede { margin: 6px 0 0; max-width: 56ch; font-size: 0.875rem; line-height: 1.6; color: var(--muted, #6e6e73); }
.pc-error { display: flex; gap: 8px; align-items: flex-start; margin: 16px 0 0; padding: 12px 16px; border-radius: 12px; background: var(--wine-soft, #f7e8ec); color: var(--wine, #7f1028); font-size: 0.875rem; font-weight: 500; line-height: 1.5; overflow-wrap: anywhere; }
.pc-error svg { flex: none; margin-top: 2px; }
.pc-form { display: grid; gap: 20px; max-width: 448px; margin-top: 24px; }
.pc-field { display: grid; gap: 6px; min-width: 0; }
.pc-label { display: block; font-size: 0.875rem; font-weight: 500; color: var(--ink, #1d1d1f); }
.pc-input { width: 100%; box-sizing: border-box; border: 1px solid #c7c7cc; border-radius: 12px; background: #ffffff; padding: 12px 16px; font: inherit; font-size: 0.9375rem; color: var(--ink, #1d1d1f); transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease; }
.pc-input::placeholder { color: #b0b0b8; }
.pc-input:hover { border-color: #aeaeb2; }
.pc-input:focus { outline: none; border-color: var(--wine, #7f1028); background: #ffffff; box-shadow: 0 0 0 4px var(--wine-soft, #f7e8ec); }
.pc-hint { margin: 0; font-size: 0.75rem; line-height: 1.5; color: var(--muted, #6e6e73); }
.pc-hint--error { color: var(--wine, #7f1028); font-weight: 600; }
.pc-hint--error[hidden] { display: none; }
.pc-actions { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin-top: 4px; }
.pc-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; border: 0; border-radius: 999px; padding: 12px 24px; font: inherit; font-size: 0.875rem; font-weight: 600; cursor: pointer; transition: background-color 0.15s ease, box-shadow 0.15s ease, transform 0.1s ease, opacity 0.15s ease; }
.pc-btn--primary { background: var(--wine, #7f1028); color: #ffffff; }
.pc-btn--primary:hover { background: var(--wine-deep, #5c0a1d); }
.pc-btn--primary:active { transform: scale(0.98); }
.pc-btn--primary:disabled { opacity: 0.35; cursor: not-allowed; transform: none; }
.pc-btn--secondary { background: #ffffff; color: var(--ink, #1d1d1f); box-shadow: inset 0 0 0 1px var(--line, #e4e4e9); }
.pc-btn--secondary:hover { box-shadow: inset 0 0 0 1px #c7c7cc; }
.pc-btn--secondary:active { transform: scale(0.98); }
.pc-photo-row { display: flex; flex-wrap: wrap; gap: 24px; align-items: center; margin-top: 28px; }
.pc-avatar { position: relative; flex: none; width: 128px; height: 128px; border-radius: 50%; display: flex; align-items: center; justify-content: center; overflow: hidden; font-size: 3rem; font-weight: 600; line-height: 1; }
.pc-avatar img { display: block; width: 100%; height: 100%; object-fit: cover; }
.pc-avatar img[hidden], .pc-avatar-initials[hidden] { display: none; }
.pc-photo-side { display: grid; gap: 10px; min-width: min(100%, 320px); }
.pc-file { max-width: 100%; font-size: 0.8125rem; color: var(--muted, #6e6e73); }
.pc-file::file-selector-button { margin-right: 12px; border: 0; border-radius: 999px; background: var(--field, #f5f5f7); color: var(--ink, #1d1d1f); padding: 8px 16px; font: inherit; font-size: 0.8125rem; font-weight: 600; cursor: pointer; transition: background-color 0.15s ease; }
.pc-file::file-selector-button:hover { background: var(--line, #e4e4e9); }
.pc-btn-row { display: flex; flex-wrap: wrap; gap: 10px; }
.pc-theme-form { margin-top: 28px; padding-top: 24px; border-top: 1px solid var(--line, #e4e4e9); }
.pc-theme-title { display: block; margin: 0; font-size: 0.875rem; font-weight: 500; color: var(--ink, #1d1d1f); }
.pc-theme-row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
.pc-theme-pill { display: inline-flex; align-items: center; gap: 10px; border: 0; border-radius: 999px; background: transparent; padding: 6px 16px 6px 6px; font: inherit; font-size: 0.875rem; font-weight: 500; color: var(--ink, #1d1d1f); cursor: pointer; box-shadow: inset 0 0 0 1px var(--line, #e4e4e9); transition: box-shadow 0.15s ease, background-color 0.15s ease; }
.pc-theme-pill:hover { box-shadow: inset 0 0 0 1px #c7c7cc; }
.pc-theme-pill.is-selected { background: var(--field, #f5f5f7); box-shadow: inset 0 0 0 1px var(--wine, #7f1028); }
.pc-theme-dot { display: flex; align-items: center; justify-content: center; flex: none; width: 32px; height: 32px; border-radius: 50%; font-size: 0.75rem; font-weight: 700; }
.pc-theme-check { flex: none; color: var(--wine, #7f1028); }
.pc-theme-check[hidden] { display: none; }
.pc-email-current { display: flex; flex-wrap: wrap; gap: 8px; align-items: baseline; margin: 20px 0 0; padding: 12px 16px; border-radius: 16px; background: #eaf7ee; color: #1f6b35; font-size: 0.875rem; font-weight: 500; }
.pc-email-current svg { flex: none; align-self: center; }
.pc-email-current strong { font-weight: 700; overflow-wrap: anywhere; }
.pc-pending { display: grid; gap: 14px; margin-top: 24px; padding: 18px; border-radius: 12px; background: var(--field, #f5f5f7); max-width: 448px; }
.pc-pending-title { margin: 0; font-size: 1.0625rem; font-weight: 600; color: var(--ink, #1d1d1f); }
.pc-pending .pc-form { margin-top: 0; max-width: none; }
.pc-pending .pc-hint strong { font-weight: 700; overflow-wrap: anywhere; }
.pc-code { max-width: 220px; letter-spacing: 0.25em; }
.pc-toggle-form { margin-top: 24px; max-width: 448px; }
.pc-toggle-row { display: flex; gap: 16px; align-items: flex-start; justify-content: space-between; padding: 16px 0; border-top: 1px solid var(--line, #e4e4e9); }
.pc-toggle-text { min-width: 0; }
.pc-toggle-label { display: block; margin: 0; font-size: 0.9375rem; font-weight: 500; color: var(--ink, #1d1d1f); }
.pc-toggle-desc { margin: 2px 0 0; font-size: 0.875rem; line-height: 1.5; color: var(--muted, #6e6e73); }
.pc-switch { position: relative; flex: none; display: inline-block; width: 51px; height: 31px; margin-top: 2px; cursor: pointer; }
.pc-switch input { position: absolute; left: 0; top: 0; width: 100%; height: 100%; margin: 0; opacity: 0; z-index: 1; cursor: pointer; }
.pc-switch-track { position: absolute; inset: 0; border-radius: 999px; background: #e9e9ee; transition: background-color 0.2s ease; pointer-events: none; }
.pc-switch-thumb { position: absolute; top: 2px; left: 2px; width: 27px; height: 27px; border-radius: 50%; background: #ffffff; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2); transition: transform 0.2s ease; }
.pc-switch input:checked + .pc-switch-track { background: var(--green, #34c759); }
.pc-switch input:checked + .pc-switch-track .pc-switch-thumb { transform: translateX(20px); }
.pc-switch input:focus-visible + .pc-switch-track { outline: 2px solid var(--wine, #7f1028); outline-offset: 2px; }
.pc-toggle-fallback { margin-top: 8px; }
.pc-input-wrap { position: relative; display: flex; align-items: center; }
.pc-input-wrap .pc-input { padding-right: 48px; }
.pc-eye { position: absolute; right: 6px; display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; border: 0; border-radius: 50%; background: transparent; color: var(--muted, #6e6e73); cursor: pointer; transition: color 0.15s ease, background-color 0.15s ease; }
.pc-eye:hover { background: var(--field, #f5f5f7); color: var(--ink, #1d1d1f); }
.pc-eye .pc-eye-off { display: none; }
.pc-eye[data-shown="true"] .pc-eye-on { display: none; }
.pc-eye[data-shown="true"] .pc-eye-off { display: inline-flex; }
.pc-meter { display: flex; align-items: center; gap: 8px; }
.pc-meter-bars { display: flex; flex: 1; gap: 4px; }
.pc-bar { flex: 1; height: 6px; border-radius: 999px; background: #ececf0; transition: background-color 0.2s ease; }
.pc-meter-label { flex: none; min-width: 74px; text-align: right; font-size: 0.75rem; font-weight: 500; color: var(--muted, #6e6e73); }
.pc-match { display: flex; gap: 6px; align-items: center; margin: 0; font-size: 0.75rem; font-weight: 600; color: #1f6b35; }
.pc-match[hidden] { display: none; }
.pc-check { display: flex; gap: 10px; align-items: center; min-height: 44px; font-size: 0.9375rem; color: var(--ink, #1d1d1f); cursor: pointer; }
.pc-check input { flex: none; width: 20px; height: 20px; margin: 0; accent-color: var(--wine, #7f1028); cursor: pointer; }
`;

export const PANELS_C_SCRIPT = `(function () {
  /* 1. Photo: private in-browser <=512px WebP re-encode (PNG fallback on
     WebKit) — strips EXIF, matches the platform's webp/png magic-byte gate —
     plus a live preview before Save photo. */
  var fileInput = document.getElementById("pc-avatar-file");
  var preview = document.querySelector("[data-pc-avatar-img]");
  var initials = document.querySelector("[data-pc-avatar-initials]");
  var avatarError = document.querySelector("[data-pc-avatar-error]");
  var avatarStatus = document.querySelector("[data-pc-avatar-status]");
  var photoForm = document.querySelector("[data-pc-photo-form]");
  var saveBtn = document.querySelector("[data-pc-photo-save]");
  var showError = function (message) {
    if (!avatarError) return;
    avatarError.textContent = message;
    avatarError.removeAttribute("hidden");
  };
  var syncSave = function () {
    if (saveBtn && fileInput) saveBtn.disabled = !(fileInput.files && fileInput.files.length > 0);
  };
  if (fileInput) {
    if (saveBtn) {
      fileInput.addEventListener("change", syncSave);
      syncSave();
    }
    fileInput.addEventListener("change", function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (avatarError) avatarError.setAttribute("hidden", "");
      if (!/^image\\/(jpeg|png|webp)$/.test(file.type)) {
        fileInput.value = "";
        syncSave();
        showError("Please choose a JPEG, PNG or WebP photo.");
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        fileInput.value = "";
        syncSave();
        showError("That photo is too large. Please choose one under 8 MB.");
        return;
      }
      var finish = function (blob) {
        if (!blob) {
          showError("That photo could not be converted. Please try another.");
          return;
        }
        var transfer = new DataTransfer();
        var isWebp = blob.type === "image/webp";
        var realType = isWebp ? "image/webp" : (blob.type || "image/png");
        transfer.items.add(new File([blob], isWebp ? "avatar.webp" : "avatar.png", { type: realType }));
        fileInput.files = transfer.files;
        syncSave();
        var reader = new FileReader();
        reader.onload = function () {
          if (preview) {
            preview.src = String(reader.result);
            preview.hidden = false;
          }
          if (initials) initials.hidden = true;
        };
        reader.readAsDataURL(blob);
        if (avatarStatus) {
          avatarStatus.textContent = "Ready — converted privately to a " + blob.size + " byte image (nothing uploaded yet — press Save photo).";
        }
      };
      createImageBitmap(file).then(function (bitmap) {
        var scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
        var width = Math.max(1, Math.round(bitmap.width * scale));
        var height = Math.max(1, Math.round(bitmap.height * scale));
        var canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        var context = canvas.getContext("2d");
        if (!context) throw new Error("no-2d-context");
        context.drawImage(bitmap, 0, 0, width, height);
        if (bitmap.close) bitmap.close();
        canvas.toBlob(finish, "image/webp", 0.86);
      }).catch(function () {
        showError("That photo could not be read. Please try another.");
      });
    });
    if (photoForm) {
      photoForm.addEventListener("submit", function (event) {
        if (!("submitter" in event)) return;
        var submitter = event.submitter;
        // Remove photo posts to a different action — never block it.
        if (submitter && submitter.getAttribute && submitter.getAttribute("formaction")) return;
        if (!(fileInput.files && fileInput.files.length > 0)) {
          event.preventDefault();
          showError("Choose a photo first, then press Save photo.");
        }
      });
    }
  }

  /* 2. Research notifications: the switch submits its form immediately; the
     explicit Save button is the no-JavaScript fallback and hides once this
     script runs. */
  var toggleForm = document.querySelector("[data-pc-toggle-form]");
  if (toggleForm) {
    var toggle = toggleForm.querySelector("[data-pc-toggle]");
    var fallback = toggleForm.querySelector("[data-pc-toggle-fallback]");
    if (fallback) fallback.hidden = true;
    if (toggle) {
      toggle.addEventListener("change", function () {
        toggleForm.submit();
      });
    }
  }

  /* 3. Password: one eye toggle for all three fields, the mockup's 5-bar
     strength meter, and the "Both entries match" confirmation. */
  var pwFields = document.querySelectorAll("[data-pc-pw]");
  var eyeBtn = document.querySelector("[data-pc-eye]");
  if (eyeBtn) {
    var shown = false;
    eyeBtn.addEventListener("click", function () {
      shown = !shown;
      Array.prototype.forEach.call(pwFields, function (input) {
        input.type = shown ? "text" : "password";
      });
      eyeBtn.setAttribute("data-shown", shown ? "true" : "false");
      eyeBtn.setAttribute("aria-label", shown ? "Hide password" : "Show password");
    });
  }
  var meter = document.querySelector("[data-pc-meter]");
  var nextInput = document.getElementById("pc-pw-next");
  var confirmInput = document.getElementById("pc-pw-confirm");
  var matchNote = document.querySelector("[data-pc-match]");
  var labels = ["Not entered", "Weak", "Fair", "Good", "Strong", "Very strong"];
  if (meter && nextInput) {
    var bars = meter.querySelectorAll("[data-pc-bar]");
    var meterLabel = meter.querySelector("[data-pc-meter-label]");
    var updateMeter = function () {
      var value = nextInput.value;
      var score = 0;
      if (value.length >= 8) score++;
      if (value.length >= 12) score++;
      if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score++;
      if (/\\d/.test(value)) score++;
      if (/[^a-zA-Z0-9]/.test(value)) score++;
      var color = score <= 2 ? "#ff3b30" : (score === 3 ? "#ff9500" : "#34c759");
      Array.prototype.forEach.call(bars, function (bar, index) {
        bar.style.background = index < score ? color : "#ececf0";
      });
      if (meterLabel) meterLabel.textContent = labels[score];
    };
    nextInput.addEventListener("input", updateMeter);
    updateMeter();
  }
  if (nextInput && confirmInput && matchNote) {
    var updateMatch = function () {
      matchNote.hidden = !(confirmInput.value !== "" && confirmInput.value === nextInput.value);
    };
    nextInput.addEventListener("input", updateMatch);
    confirmInput.addEventListener("input", updateMatch);
    updateMatch();
  }
})();
`;

/** Base64 SHA-256 of PANELS_C_SCRIPT — recomputed by panels-c.test.ts. */
export const PANELS_C_SCRIPT_HASH = "XYhcuPqLOu2nugQvkhLVcIAGE/GLpnhLOrDm4ddGiGY=";

// ---------------------------------------------------------------------------
// Small helpers (Lucide-style stroke SVG, consistent with profile-pages.ts)
// ---------------------------------------------------------------------------

function svg(path: string, size = 18): string {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
}

const CHECK_SVG = svg('<path d="M20 6 9 17l-5-5"/>', 16);
const ALERT_SVG = svg(
  '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  16,
);

function errorBanner(error: string | null): string {
  if (!error) return "";
  return `<p class="pc-error" role="alert">${ALERT_SVG} <span>${escapeHtml(error)}</span></p>`;
}

const THEME_ORDER: AvatarTheme[] = ["wine", "forest", "bronze", "plum"];

// ---------------------------------------------------------------------------
// renderPhotoPanel — avatar 128px + upload + Remove + 4-colour theme pills
// ---------------------------------------------------------------------------

export function renderPhotoPanel(p: ProfileSnapshot, opts?: { error?: string | null }): string {
  const error = opts?.error ?? null;
  const theme = AVATAR_THEMES[p.avatarTheme];
  const initials = escapeHtml(initialsOf(p.displayName));
  const hasPhoto = p.avatarUrl !== null;

  const image = hasPhoto
    ? `<img src="${escapeAttr(p.avatarUrl ?? "")}" alt="Your profile photo" width="128" height="128" data-pc-avatar-img>`
    : `<img alt="" width="128" height="128" data-pc-avatar-img hidden>`;

  const avatar = `<div class="pc-avatar" style="background:${escapeAttr(theme.bg)};color:${escapeAttr(
    theme.fg,
  )};box-shadow:0 0 0 2px var(--surface, #ffffff), 0 0 0 4px ${escapeAttr(theme.ring)}">
      ${image}
      <span class="pc-avatar-initials" data-pc-avatar-initials${hasPhoto ? " hidden" : ""}>${initials}</span>
    </div>`;

  const pills = THEME_ORDER.map((id) => {
    const t = AVATAR_THEMES[id];
    const selected = p.avatarTheme === id;
    return `<button class="pc-theme-pill${selected ? " is-selected" : ""}" type="submit" name="avatarTheme" value="${id}" aria-pressed="${selected ? "true" : "false"}">
          <span class="pc-theme-dot" style="background:${escapeAttr(t.bg)};color:${escapeAttr(t.fg)}" aria-hidden="true">${initials}</span>
          ${escapeHtml(t.label)}
          <span class="pc-theme-check"${selected ? "" : " hidden"} aria-hidden="true">${CHECK_SVG}</span>
        </button>`;
  }).join("\n          ");

  return `<div>
      <h2 class="pc-h2">Photo</h2>
      <p class="pc-lede">Add a photo of you — or pick a colour for the initials shown until you do. Changes save only when you press the button.</p>
      ${errorBanner(error)}
      <form class="pc-photo-form" data-pc-photo-form method="post" action="/wall/profile/avatar" enctype="multipart/form-data">
        <div class="pc-photo-row">
          ${avatar}
          <div class="pc-photo-side">
            <label class="pc-label" for="pc-avatar-file">Choose a new photo</label>
            <input class="pc-file" id="pc-avatar-file" name="avatar" type="file" accept="image/jpeg,image/png,image/webp">
            <p class="pc-hint" data-pc-avatar-status role="status">JPEG, PNG or WebP up to 8 MB — your browser converts it privately to a small image before anything is sent, which also removes hidden photo data (location).</p>
            <p class="pc-hint pc-hint--error" data-pc-avatar-error role="alert" hidden></p>
            <div class="pc-btn-row">
              <button class="pc-btn pc-btn--primary" type="submit" data-pc-photo-save>Save photo</button>
              ${
                hasPhoto
                  ? `<button class="pc-btn pc-btn--secondary" type="submit" formaction="/wall/profile/avatar/delete">Remove photo</button>`
                  : ""
              }
            </div>
          </div>
        </div>
      </form>
      <form class="pc-theme-form" method="post" action="/wall/profile/avatar-theme">
        <span class="pc-theme-title" id="pc-theme-title">Initial colour</span>
        <div class="pc-theme-row" role="group" aria-labelledby="pc-theme-title">
          ${pills}
        </div>
        <p class="pc-hint" style="margin-top:12px;">Picking a colour saves it immediately. The colour shows until you save a photo.</p>
      </form>
    </div>`;
}

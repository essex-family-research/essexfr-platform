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
.pc-btn--secondary { border: 1px solid #c7c7cc; background: #ffffff; color: var(--ink, #1d1d1f); }
.pc-btn--secondary:hover { border-color: #aeaeb2; background: var(--field, #f5f5f7); }
.pc-btn--secondary:active { transform: scale(0.98); }
.pc-photo-row { display: flex; flex-wrap: wrap; gap: 24px; align-items: center; margin-top: 28px; }
.pc-avatar-wrap { position: relative; flex: none; width: 128px; height: 128px; }
.pc-avatar { position: relative; flex: none; width: 128px; height: 128px; border-radius: 50%; display: flex; align-items: center; justify-content: center; overflow: hidden; font-size: 3rem; font-weight: 600; line-height: 1; }
.pc-avatar img { display: block; width: 100%; height: 100%; object-fit: cover; }
.pc-avatar img[hidden], .pc-avatar-initials[hidden] { display: none; }
.pc-edit-btn { position: absolute; left: 6px; bottom: 4px; z-index: 2; display: inline-flex; align-items: center; gap: 6px; border: 1px solid #c7c7cc; border-radius: 10px; background: #ffffff; color: var(--ink, #1d1d1f); padding: 6px 12px; font: inherit; font-size: 0.8125rem; font-weight: 600; line-height: 1; cursor: pointer; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.16); transition: background-color 0.15s ease, border-color 0.15s ease; }
.pc-edit-btn:hover { background: var(--field, #f5f5f7); border-color: #aeaeb2; }
.pc-edit-btn:focus-visible { outline: 2px solid var(--wine, #7f1028); outline-offset: 2px; }
.pc-edit-btn svg { flex: none; }
.pc-edit-menu { position: absolute; top: calc(100% + 10px); left: 0; z-index: 30; display: grid; gap: 2px; min-width: 224px; max-width: min(280px, calc(100vw - 88px)); padding: 6px; border-radius: 14px; background: var(--surface, #ffffff); box-shadow: 0 0 0 1px var(--line, #e4e4e9), 0 16px 40px -10px rgba(0, 0, 0, 0.3); }
.pc-edit-menu[hidden] { display: none; }
.pc-edit-item { display: flex; align-items: center; gap: 10px; width: 100%; box-sizing: border-box; border: 0; border-radius: 10px; background: transparent; padding: 10px; font: inherit; text-align: left; color: var(--ink, #1d1d1f); cursor: pointer; transition: background-color 0.15s ease; }
.pc-edit-item:hover:not(:disabled) { background: var(--field, #f5f5f7); }
.pc-edit-item:focus-visible { outline: 2px solid var(--wine, #7f1028); outline-offset: 2px; }
.pc-edit-item:disabled { opacity: 0.45; cursor: not-allowed; }
.pc-edit-item > svg { flex: none; color: var(--muted, #6e6e73); }
.pc-edit-item-text { display: grid; gap: 1px; min-width: 0; }
.pc-edit-item-label { font-size: 0.8125rem; font-weight: 600; line-height: 1.35; }
.pc-edit-item-sub { font-size: 0.6875rem; line-height: 1.35; color: var(--muted, #6e6e73); }
.pc-photo-side { display: grid; gap: 10px; justify-items: start; min-width: min(100%, 320px); }
.pc-btn--sm { min-height: 36px; padding: 8px 16px; font-size: 0.8125rem; }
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
.pf-photo-modal { position: fixed; inset: 0; z-index: 100; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(0, 0, 0, 0.4); }
.pf-photo-modal[hidden] { display: none; }
.pf-photo-dialog { position: relative; box-sizing: border-box; width: 100%; max-width: 560px; max-height: calc(100vh - 32px); overflow-y: auto; border-radius: 24px; background: var(--surface, #ffffff); padding: 28px; box-shadow: 0 24px 60px -12px rgba(0, 0, 0, 0.35); }
@media (min-width: 640px) {
  .pf-photo-dialog { padding: 32px; }
}
.pf-photo-dialog .pc-h2 { padding-right: 44px; }
.pf-photo-close { position: absolute; top: 16px; right: 16px; display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; border-radius: 50%; background: transparent; color: var(--muted, #6e6e73); text-decoration: none; transition: background-color 0.15s ease, color 0.15s ease; }
.pf-photo-close:hover { background: var(--field, #f5f5f7); color: var(--ink, #1d1d1f); }
.pf-photo-close:focus-visible { outline: 2px solid var(--wine, #7f1028); outline-offset: 2px; }
`;

export const PANELS_C_SCRIPT = `(function () {
  /* 1. Photo: the Edit button on the avatar opens a menu with the saved
     R2 avatar or a local file picker. Choosing a JPEG/PNG/WebP file in the
     OS dialog is converted in-browser to a <=512px image (private, strips
     EXIF) and submitted immediately to /wall/profile/avatar. */
  var fileInput = document.getElementById("pc-avatar-file");
  var preview = document.querySelector("[data-pc-avatar-img]");
  var initials = document.querySelector("[data-pc-avatar-initials]");
  var avatarError = document.querySelector("[data-pc-avatar-error]");
  var photoForm = document.querySelector("[data-pc-photo-form]");
  var avatarBox = document.querySelector("[data-pc-avatar-saved]");
  var editToggle = document.querySelector("[data-pc-edit-toggle]");
  var editMenu = document.querySelector("[data-pc-edit-menu]");
  var useSaved = document.querySelector("[data-pc-use-saved]");
  var chooseFile = document.querySelector("[data-pc-choose-file]");
  var showError = function (message) {
    if (!avatarError) return;
    avatarError.textContent = message;
    avatarError.removeAttribute("hidden");
  };
  var closeEditMenu = function () {
    if (editMenu) editMenu.setAttribute("hidden", "");
    if (editToggle) editToggle.setAttribute("aria-expanded", "false");
  };
  if (editToggle && editMenu) {
    editToggle.addEventListener("click", function (event) {
      if (event) event.stopPropagation();
      if (!editMenu.hasAttribute("hidden")) {
        closeEditMenu();
      } else {
        editMenu.removeAttribute("hidden");
        editToggle.setAttribute("aria-expanded", "true");
        if (useSaved && !useSaved.disabled) useSaved.focus();
        else if (chooseFile) chooseFile.focus();
      }
    });
    document.addEventListener("click", function (event) {
      if (editMenu.hasAttribute("hidden")) return;
      if (editMenu.contains(event.target) || editToggle.contains(event.target)) return;
      closeEditMenu();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !editMenu.hasAttribute("hidden")) closeEditMenu();
    });
    if (useSaved) {
      useSaved.addEventListener("click", function () {
        var src = avatarBox ? avatarBox.getAttribute("data-pc-avatar-saved") : "";
        if (!src) return;
        if (avatarError) avatarError.setAttribute("hidden", "");
        if (fileInput) fileInput.value = "";
        if (preview) {
          preview.src = src;
          preview.hidden = false;
        }
        if (initials) initials.hidden = true;
        closeEditMenu();
      });
    }
    if (chooseFile && fileInput) {
      chooseFile.addEventListener("click", function () {
        closeEditMenu();
        fileInput.click();
      });
    }
  }
  var photoModal = document.querySelector("[data-pf-photo-modal]");
  var photoTriggers = document.querySelectorAll("[data-pf-photo-trigger]");
  var photoClose = document.querySelector("[data-pf-photo-close]");
  if (photoModal) {
    var openPhoto = function (event) {
      if (event) event.preventDefault();
      photoModal.removeAttribute("hidden");
      if (photoClose && photoClose.focus) photoClose.focus();
    };
    var closePhoto = function (event) {
      if (event) event.preventDefault();
      closeEditMenu();
      photoModal.setAttribute("hidden", "");
    };
    Array.prototype.forEach.call(photoTriggers, function (trigger) {
      trigger.addEventListener("click", openPhoto);
    });
    if (photoClose) photoClose.addEventListener("click", closePhoto);
    photoModal.addEventListener("click", function (event) {
      if (event.target === photoModal) closePhoto(event);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape" || photoModal.hasAttribute("hidden")) return;
      if (editMenu && !editMenu.hasAttribute("hidden")) return;
      closePhoto(event);
    });
  }
  if (fileInput) {
    fileInput.addEventListener("change", function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (avatarError) avatarError.setAttribute("hidden", "");
      if (!/^image\\/(jpeg|png|webp)$/.test(file.type)) {
        fileInput.value = "";
        showError("Please choose a JPEG, PNG or WebP photo.");
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        fileInput.value = "";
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
        var reader = new FileReader();
        reader.onload = function () {
          if (preview) {
            preview.src = String(reader.result);
            preview.hidden = false;
          }
          if (initials) initials.hidden = true;
          if (photoForm) photoForm.submit();
        };
        reader.onerror = function () {
          showError("That photo could not be converted. Please try another.");
        };
        reader.readAsDataURL(blob);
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

  /* 3. Password: each field's eye shows or hides just that field, the
     mockup's 5-bar strength meter, and the "Both entries match"
     confirmation. */
  var eyeBtns = document.querySelectorAll("[data-pc-eye]");
  Array.prototype.forEach.call(eyeBtns, function (eyeBtn) {
    var targetId = eyeBtn.getAttribute("aria-controls");
    var target = targetId ? document.getElementById(targetId) : null;
    if (!target) return;
    eyeBtn.addEventListener("click", function () {
      var reveal = target.type === "password";
      target.type = reveal ? "text" : "password";
      eyeBtn.setAttribute("data-shown", reveal ? "true" : "false");
      eyeBtn.setAttribute("aria-label", reveal ? "Hide password" : "Show password");
    });
  });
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
export const PANELS_C_SCRIPT_HASH =
  "SmR4X3fNwPHjO/5I1S7JvQ9T0ru4iVKg0SQR+a+eOBk=";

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
const X_PATH = '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>';
const PENCIL_PATH =
  '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>';
const IMAGE_PATH =
  '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>';
const UPLOAD_PATH =
  '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>';

// ---------------------------------------------------------------------------
// renderPhotoPanel — avatar 128px + upload + Remove + 4-colour theme pills
// ---------------------------------------------------------------------------

export function renderPhotoPanel(
  p: ProfileSnapshot,
  opts?: { error?: string | null },
): string {
  const error = opts?.error ?? null;
  const theme = AVATAR_THEMES[p.avatarTheme];
  const initials = escapeHtml(initialsOf(p.displayName));
  const hasPhoto = p.avatarUrl !== null;
  const savedSrc = p.avatarUrl ?? "";

  const image = hasPhoto
    ? `<img src="${escapeAttr(p.avatarUrl ?? "")}" alt="Your profile photo" width="128" height="128" data-pc-avatar-img>`
    : `<img alt="" width="128" height="128" data-pc-avatar-img hidden>`;

  const avatar = `<div class="pc-avatar-wrap">
      <div class="pc-avatar" data-pc-avatar-saved="${escapeAttr(savedSrc)}" style="background:${escapeAttr(theme.bg)};color:${escapeAttr(
        theme.fg,
      )};box-shadow:0 0 0 2px var(--surface, #ffffff), 0 0 0 4px ${escapeAttr(theme.ring)}">
        ${image}
        <span class="pc-avatar-initials" data-pc-avatar-initials${hasPhoto ? " hidden" : ""}>${initials}</span>
      </div>
      <button class="pc-edit-btn" type="button" data-pc-edit-toggle aria-haspopup="menu" aria-expanded="false" aria-controls="pc-edit-menu">${svg(PENCIL_PATH, 14)}Edit</button>
      <div class="pc-edit-menu" id="pc-edit-menu" role="menu" aria-label="Change profile photo" data-pc-edit-menu hidden>
        <button class="pc-edit-item" type="button" role="menuitem" data-pc-use-saved${hasPhoto ? "" : " disabled"} aria-disabled="${hasPhoto ? "false" : "true"}">
          ${svg(IMAGE_PATH, 16)}
          <span class="pc-edit-item-text">
            <span class="pc-edit-item-label">Use saved avatar</span>
            <span class="pc-edit-item-sub">${hasPhoto ? "Stored in R2" : "No saved avatar yet"}</span>
          </span>
        </button>
        <button class="pc-edit-item" type="button" role="menuitem" data-pc-choose-file>
          ${svg(UPLOAD_PATH, 16)}
          <span class="pc-edit-item-text">
            <span class="pc-edit-item-label">Choose from computer</span>
            <span class="pc-edit-item-sub">JPEG, PNG or WebP up to 8 MB</span>
          </span>
        </button>
      </div>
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
      <h2 class="pc-h2" id="pc-photo-title">Photo</h2>
      ${errorBanner(error)}
      <form class="pc-photo-form" data-pc-photo-form method="post" action="/wall/profile/avatar" enctype="multipart/form-data">
        <input id="pc-avatar-file" name="avatar" type="file" accept="image/jpeg,image/png,image/webp" hidden>
        <div class="pc-photo-row">
          ${avatar}
          <div class="pc-photo-side">
            <p class="pc-hint pc-hint--error" data-pc-avatar-error role="alert" hidden></p>
            ${
              hasPhoto
                ? `<button class="pc-btn pc-btn--secondary pc-btn--sm" type="submit" formaction="/wall/profile/avatar/delete">Remove photo</button>`
                : ""
            }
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

// ---------------------------------------------------------------------------
// renderPhotoDialog — the centred popover opened by the summary camera button
// ---------------------------------------------------------------------------

export function renderPhotoDialog(
  p: ProfileSnapshot,
  opts?: { open?: boolean; error?: string | null },
): string {
  const open = opts?.open === true;
  return `<div class="pf-photo-modal" data-pf-photo-modal${open ? "" : " hidden"}>
      <div class="pf-photo-dialog" role="dialog" aria-modal="true" aria-labelledby="pc-photo-title">
        <a class="pf-photo-close" href="?section=profile" aria-label="Close" title="Close" data-pf-photo-close>${svg(X_PATH, 18)}</a>
        ${renderPhotoPanel(p, { error: opts?.error ?? null })}
      </div>
    </div>`;
}

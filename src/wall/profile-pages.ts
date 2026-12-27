// `/wall/profile` — the Profile & Settings page (brief "Hoàn thiện trang
// Profile/Settings", OpenSpec profile-settings-complete).
//
// One long page with anchor sections (the easiest pattern on mobile — no tab
// state, works without JavaScript): Profile / Avatar / Email / Password /
// Privacy / Delete account (a visually separate danger card at the end).
// Burgundy is the only accent; separation is background + whitespace only
// (zero divider lines); cards are soft and rounded; type and tap targets are
// large for older researchers.
//
// Every form posts same-origin to its own /wall/profile/* route (PRG with
// ?notice= / ?error= codes); the studio validates server-side again. The one
// inline script (PROFILE_SCRIPT, its own CSP hash beside the shell hash)
// handles: avatar preview + in-browser ≤512 px WebP re-encode (drops EXIF),
// password eye toggles + strength meter, delete-confirm gating, and turning
// the ?notice banner into a toast. Nothing here talks to the network.

import { escapeAttr, escapeHtml } from "../design/components";
import { renderShellPage, type ShellMode, type ShellOwner } from "../shell/shell";
import { monogram } from "../shell/nav";
import type { ProfileData } from "./backend";

// ---------------------------------------------------------------------------
// Canonical copy (tests pin these strings)
// ---------------------------------------------------------------------------

export const PROFILE_TITLE = "Profile & settings";

export const PROFILE_NOTICES: Record<string, { title: string; body: string }> = {
  "profile-saved": { title: "Profile saved", body: "Your details are up to date." },
  "avatar-saved": { title: "Photo updated", body: "Your new picture is saved." },
  "avatar-removed": { title: "Photo removed", body: "Your initials show instead." },
  "password-updated": {
    title: "Password changed",
    body: "Other devices were signed out.",
  },
  // State-aware twin of the notice above: only truthful when the member left
  // "Sign out all other devices" ticked — the unticked path deliberately
  // keeps sibling sessions (revokeOtherSessions:false), so it gets its own
  // honest copy (QA verdict note 1).
  "password-updated-kept": {
    title: "Password changed",
    body: "Your other devices stay signed in.",
  },
  "email-updated": {
    title: "Email updated",
    body: "Sign in with your new email address from now on.",
  },
  "email-code-sent": {
    title: "Verification code sent",
    body: "Check the new email address for a 6-digit code.",
  },
  "privacy-saved": { title: "Privacy updated", body: "Your discoverability setting is saved." },
  "avatar-theme-saved": {
    title: "Colour saved",
    body: "Your initials now use the colour you picked.",
  },
  "notifications-saved": {
    title: "Notification setting saved",
    body: "Your research notification preference is up to date.",
  },
  "deletion-requested": {
    title: "Deletion scheduled",
    body: "You can cancel any time by signing in during the grace period.",
  },
  "deletion-cancelled": {
    title: "Deletion cancelled",
    body: "Your account stays active.",
  },
};

export const PROFILE_ERRORS: Record<string, string> = {
  "username-unavailable": "That username is already taken. Please choose another.",
  "invalid-input": "Please check the highlighted fields and try again.",
  "rate-limited": "Too many attempts. Please wait a minute and try again.",
  "password-invalid": "That password is not correct.",
  "password-same": "Choose a new password you have not used here before.",
  "password-mismatch": "The two new passwords do not match.",
  "email-code-rejected": "That code is not correct or has expired.",
  "email-unavailable": "Email delivery is not available right now.",
  "email-send-failed": "The code could not be sent. Please try again.",
  "confirm-mismatch": "Type your username exactly (or DELETE) to confirm.",
  "media-invalid": "Please choose a JPEG, PNG or WebP photo — it is converted privately in your browser.",
  "too-large": "That photo is too large. Please choose one under 8 MB.",
  "unavailable": "Something went wrong on our side. Please try again.",
};

export function profileNoticeText(code: string | null): string | null {
  if (!code) return null;
  return PROFILE_NOTICES[code] ? code : null;
}

export function profileErrorText(code: string | null): string | null {
  if (!code) return null;
  return PROFILE_ERRORS[code] ?? PROFILE_ERRORS.unavailable;
}

// ---------------------------------------------------------------------------
// Icons (Lucide-style stroke SVG, consistent with the shell)
// ---------------------------------------------------------------------------

function svg(path: string, size = 18): string {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
}

const CAMERA_SVG = svg(
  '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3.5"/>',
  20,
);
const TRASH_SVG = svg(
  '<path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>',
  18,
);
const MAIL_SVG = svg(
  '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  20,
);
const KEY_SVG = svg(
  '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 8.3-8.3"/><path d="m17 6 3 3"/><path d="m14 9 3 3"/>',
  20,
);
const SHIELD_SVG = svg(
  '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  20,
);
const USER_SVG = svg('<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>', 20);
const ALERT_SVG = svg(
  '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  20,
);
const EYE_SVG = svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>', 20);
const EYE_OFF_SVG = svg(
  '<path d="M17.9 17.9A10.4 10.4 0 0 1 12 19c-6.5 0-10-7-10-7a18 18 0 0 1 5.1-5.9"/><path d="M9.9 4.2A10.6 10.6 0 0 1 12 4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.2 3.2"/><line x1="2" y1="2" x2="22" y2="22"/>',
  20,
);

// ---------------------------------------------------------------------------
// Styles (token-only; no colour literals; no dividers; no cream/yellow)
// ---------------------------------------------------------------------------

export const PROFILE_CSS = `
.pf-hero { padding-top: clamp(32px, 5vw, 56px); }
.pf-layout { display: grid; gap: 22px; margin-top: 26px; }
.pf-jump { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 6px; padding: 0; list-style: none; }
.pf-jump a { display: inline-flex; align-items: center; min-height: 44px; padding: 8px 18px; border-radius: var(--radius-pill); background: var(--colors-tile); color: var(--colors-ink); text-decoration: none; font-weight: 600; font-size: var(--type-small); transition: background-color var(--motion-durations-fast) var(--motion-easing-standard), color var(--motion-durations-fast) var(--motion-easing-standard), transform var(--motion-durations-fast) var(--motion-easing-standard); }
.pf-jump a:hover { background: var(--colors-surface); color: var(--colors-accent); transform: translateY(-1px); }
.pf-card { background: var(--colors-surface); border-radius: var(--radius-card); padding: clamp(20px, 4vw, 30px); box-shadow: var(--shadows-card); scroll-margin-top: 24px; transition: transform var(--motion-durations-fast) var(--motion-easing-standard); }
.pf-card:hover { transform: translateY(-1px); }
.pf-card h2 { display: flex; align-items: center; gap: 10px; margin: 0 0 6px; font-size: clamp(1.3rem, 2.4vw, 1.6rem); }
.pf-card h2 svg { color: var(--colors-accent); flex: none; }
.pf-card .pf-lede { margin: 0 0 20px; color: var(--colors-gray); font-size: 1.0625rem; line-height: 1.55; max-width: 62ch; }
.pf-form { display: grid; gap: 18px; max-width: 560px; }
.pf-form-wide { max-width: 720px; }
.pf-field { display: grid; gap: 7px; }
.pf-field label { font-weight: 600; color: var(--colors-title); font-size: 1.0625rem; }
.pf-field input, .pf-field textarea { width: 100%; min-height: 50px; padding: 13px 16px; border: 0; border-radius: var(--radius-control); background: var(--colors-tile); color: var(--colors-ink); font: inherit; font-size: 1.0625rem; transition: background-color var(--motion-durations-fast) var(--motion-easing-standard); }
.pf-field textarea { min-height: 120px; resize: vertical; line-height: 1.55; }
.pf-field input:focus-visible, .pf-field textarea:focus-visible { outline: 2px solid var(--colors-accent); outline-offset: 2px; background: var(--colors-surface); }
.pf-hint { margin: 0; color: var(--colors-gray); font-size: var(--type-small); line-height: 1.5; }
.pf-private { display: flex; gap: 8px; align-items: flex-start; background: var(--colors-tile); border-radius: var(--radius-control); padding: 12px 16px; color: var(--colors-ink); font-size: var(--type-small); line-height: 1.55; }
.pf-private svg { flex: none; color: var(--colors-accent); margin-top: 1px; }
.pf-actions { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin-top: 4px; }
.pf-actions .btn { min-height: 48px; }
.pf-btn-row { display: flex; flex-wrap: wrap; gap: 10px; }
.pf-btn-row .btn { gap: 8px; }
.pf-check { display: flex; gap: 10px; align-items: center; min-height: 44px; font-size: 1.0625rem; color: var(--colors-ink); cursor: pointer; }
.pf-check input { flex: none; width: 22px; height: 22px; margin: 0; cursor: pointer; }
.pf-form input[type="checkbox"] { accent-color: var(--colors-accent); }
.pf-switch { position: relative; display: flex; gap: 12px; align-items: center; min-height: 44px; font-size: 1.0625rem; color: var(--colors-ink); cursor: pointer; }
.pf-switch input { position: absolute; left: 0; top: 50%; transform: translateY(-50%); width: 48px; height: 28px; margin: 0; opacity: 0; z-index: 1; cursor: pointer; }
.pf-switch-track { flex: none; position: relative; width: 48px; height: 28px; border-radius: var(--radius-pill); background: var(--colors-tile); transition: background-color var(--motion-durations-fast) var(--motion-easing-standard); }
.pf-switch-thumb { position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: var(--radius-pill); background: var(--colors-surface); box-shadow: var(--shadows-card); transition: transform var(--motion-durations-fast) var(--motion-easing-standard); }
.pf-switch input:checked + .pf-switch-track { background: var(--colors-accent); }
.pf-switch input:checked + .pf-switch-track .pf-switch-thumb { transform: translateX(20px); }
.pf-switch input:focus-visible + .pf-switch-track { outline: 2px solid var(--colors-accent); outline-offset: 2px; }
.pf-input-wrap { position: relative; display: flex; align-items: center; }
.pf-input-wrap input { padding-right: 56px; }
.pf-eye { position: absolute; right: 6px; display: inline-flex; align-items: center; justify-content: center; width: 42px; height: 42px; border: 0; border-radius: var(--radius-pill); background: transparent; color: var(--colors-gray); cursor: pointer; transition: color var(--motion-durations-fast) var(--motion-easing-standard); }
.pf-eye:hover { color: var(--colors-accent); }
.pf-eye .pf-eye-off { display: none; }
.pf-eye[data-shown="true"] .pf-eye-on { display: none; }
.pf-eye[data-shown="true"] .pf-eye-off { display: inline-flex; }
.pf-meter { display: grid; gap: 6px; }
.pf-meter-track { height: 8px; border-radius: var(--radius-pill); background: var(--colors-tile); overflow: hidden; }
.pf-meter-fill { height: 100%; width: 0%; border-radius: var(--radius-pill); background: var(--colors-accent); transition: width var(--motion-durations-fast) var(--motion-easing-standard); }
.pf-meter-text { font-size: var(--type-small); color: var(--colors-gray); }
.pf-avatar-block { display: flex; flex-wrap: wrap; gap: 22px; align-items: center; }
.pf-avatar { position: relative; width: 132px; height: 132px; flex: none; border-radius: var(--radius-pill); background: var(--colors-tile); color: var(--colors-accent); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 2.4rem; overflow: hidden; }
.pf-avatar img { width: 100%; height: 100%; object-fit: cover; border-radius: var(--radius-pill); }
.pf-avatar .pf-avatar-initials { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; }
.pf-avatar-input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; height: 100%; }
.pf-avatar-input:focus-visible { opacity: 1; outline: 2px solid var(--colors-accent); outline-offset: 4px; }
.pf-avatar-camera { position: absolute; right: 4px; bottom: 4px; display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; border-radius: var(--radius-pill); background: var(--colors-accent); color: var(--colors-on-accent); pointer-events: none; box-shadow: var(--shadows-card); }
.pf-avatar-side { display: grid; gap: 10px; min-width: min(100%, 260px); }
.pf-email-current { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: baseline; background: var(--colors-tile); border-radius: var(--radius-control); padding: 14px 18px; margin: 0 0 18px; }
.pf-email-current strong { overflow-wrap: anywhere; }
.pf-pending { background: var(--colors-tile); border-radius: var(--radius-control); padding: 18px; display: grid; gap: 14px; }
.pf-pending h3 { margin: 0; font-size: 1.125rem; }
.pf-danger { background: var(--colors-tile); border-radius: var(--radius-card); padding: clamp(20px, 4vw, 30px); scroll-margin-top: 24px; }
.pf-danger h2 { display: flex; align-items: center; gap: 10px; margin: 0 0 6px; font-size: clamp(1.3rem, 2.4vw, 1.6rem); color: var(--colors-accent); }
.pf-danger .pf-lede { margin: 0 0 18px; color: var(--colors-ink); font-size: 1.0625rem; line-height: 1.6; max-width: 66ch; }
.pf-danger ul.pf-consequences { margin: 0 0 20px; padding-left: 22px; display: grid; gap: 8px; max-width: 560px; color: var(--colors-ink); font-size: 1.0625rem; line-height: 1.55; }
.pf-danger-card { background: var(--colors-surface); border-radius: var(--radius-control); padding: 20px; display: grid; gap: 16px; max-width: 560px; box-shadow: var(--shadows-card); }
.pf-banner { display: flex; gap: 10px; align-items: flex-start; background: var(--colors-tile); color: var(--colors-ink); border-radius: var(--radius-control); padding: 14px 18px; margin: 0 0 22px; font-size: 1.0625rem; line-height: 1.5; }
.pf-banner svg { flex: none; color: var(--colors-accent); margin-top: 2px; }
.pf-banner strong { color: var(--colors-accent); }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.pf-pending-flag { display: inline-flex; gap: 8px; align-items: center; background: var(--colors-tile); color: var(--colors-accent); border-radius: var(--radius-pill); padding: 8px 16px; font-weight: 600; font-size: var(--type-small); margin: 0 0 18px; }
.pf-delete-status { font-weight: 600; color: var(--colors-accent); }
@media (min-width: 720px) {
  .pf-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
}
/* Desktop polish: one calm centred content column (mobile/tablet keep the
   full-width layout), and the H1 scaled down ~24% against the cards. */
@media (min-width: 1024px) {
  .pf-hero .wrap { max-width: 800px; }
  .pf-hero h1 { font-size: calc(var(--type-h1) * 0.76); }
}
`;

// ---------------------------------------------------------------------------
// The one inline script (CSP hash pinned by profile-route.test.ts)
// ---------------------------------------------------------------------------

export const PROFILE_SCRIPT = `(function () {
  /* 1. ?notice banner -> shell toast (click the hidden trigger the shell
     listens for); the banner stays for no-JS readers, hidden once toasted. */
  var banner = document.querySelector("[data-notice-banner]");
  var toast = document.querySelector("[data-notice-toast]");
  if (banner && toast) {
    toast.click();
    banner.setAttribute("hidden", "");
  }

  /* 2. Password eye toggles */
  Array.prototype.forEach.call(document.querySelectorAll("[data-pf-eye]"), function (btn) {
    btn.addEventListener("click", function () {
      var input = document.getElementById(btn.getAttribute("data-pf-eye"));
      if (!input) return;
      var shown = input.type === "text";
      input.type = shown ? "password" : "text";
      btn.setAttribute("data-shown", shown ? "false" : "true");
      btn.setAttribute("aria-label", shown ? "Show password" : "Hide password");
    });
  });

  /* 3. New-password strength meter (length + variety; honest, simple) */
  var meter = document.querySelector("[data-pf-meter]");
  if (meter) {
    var fill = meter.querySelector("[data-pf-meter-fill]");
    var text = meter.querySelector("[data-pf-meter-text]");
    var field = document.getElementById("pf-new-password");
    var scoreOf = function (value) {
      if (value.length === 0) return [0, "At least 12 characters."];
      if (value.length < 12) return [1, "Too short — use 12 or more characters."];
      var variety = 0;
      if (/[a-z]/.test(value)) variety += 1;
      if (/[A-Z]/.test(value)) variety += 1;
      if (/[0-9]/.test(value)) variety += 1;
      if (/[^a-zA-Z0-9]/.test(value)) variety += 1;
      if (value.length >= 16 && variety >= 3) return [4, "Strong password."];
      if (variety >= 3 || (value.length >= 16 && variety >= 2)) return [3, "Good password."];
      return [2, "Fair — add another word or a number or a symbol."];
    };
    if (field && fill && text) {
      var update = function () {
        var score = scoreOf(field.value);
        fill.style.width = (score[0] * 25) + "%";
        text.textContent = score[1];
      };
      field.addEventListener("input", update);
      update();
    }
  }

  /* 4. Delete-account confirm gate (server re-validates; this is guidance) */
  var confirmField = document.getElementById("pf-delete-confirm");
  if (confirmField) {
    var expected = (confirmField.getAttribute("data-confirm-username") || "").toLowerCase();
    var deleteForm = confirmField.form;
    var apply = function () {
      var value = confirmField.value.trim().toLowerCase();
      var ok = value !== "" && (value === expected || value === "delete");
      confirmField.setCustomValidity(ok ? "" : "Type your username or DELETE to confirm.");
      return ok;
    };
    confirmField.addEventListener("input", apply);
    if (deleteForm) {
      deleteForm.addEventListener("submit", function (event) {
        if (!apply()) {
          event.preventDefault();
          confirmField.reportValidity();
        }
      });
    }
  }

  /* 5. Avatar: preview + private in-browser conversion to a <=512 px WebP
     (canvas re-encode strips EXIF by construction). The resized file replaces
     the input's files, so the multipart POST carries only the WebP. */
  var fileInput = document.getElementById("pf-avatar-file");
  var preview = document.querySelector("[data-pf-avatar-preview]");
  var initials = document.querySelector("[data-pf-avatar-initials]");
  var avatarStatus = document.querySelector("[data-pf-avatar-status]");
  var avatarError = document.querySelector("[data-pf-avatar-error]");
  if (fileInput && preview) {
    fileInput.addEventListener("change", function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (avatarError) avatarError.setAttribute("hidden", "");
      if (!/^image\\/(jpeg|png|webp)$/.test(file.type)) {
        fileInput.value = "";
        if (avatarError) {
          avatarError.textContent = "Please choose a JPEG, PNG or WebP photo.";
          avatarError.removeAttribute("hidden");
        }
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        fileInput.value = "";
        if (avatarError) {
          avatarError.textContent = "That photo is too large. Please choose one under 8 MB.";
          avatarError.removeAttribute("hidden");
        }
        return;
      }
      var finish = function (blob) {
        if (!blob) {
          if (avatarError) {
            avatarError.textContent = "That photo could not be converted. Please try another.";
            avatarError.removeAttribute("hidden");
          }
          return;
        }
        var transfer = new DataTransfer();
        // WebKit/Safari cannot encode WebP from a canvas: toBlob falls back to
        // PNG. Label the blob with its REAL type — the servers verify magic
        // bytes against the declared type, and both formats are EXIF-free.
        var isWebp = blob.type === "image/webp";
        var realType = isWebp ? "image/webp" : (blob.type || "image/png");
        transfer.items.add(new File([blob], isWebp ? "avatar.webp" : "avatar.png", { type: realType }));
        fileInput.files = transfer.files;
        var reader = new FileReader();
        reader.onload = function () {
          preview.src = String(reader.result);
          preview.hidden = false;
          if (initials) initials.hidden = true;
        };
        reader.readAsDataURL(blob);
        if (avatarStatus) {
          avatarStatus.textContent = "Ready — converted privately to a " + blob.size + " byte image (nothing was uploaded yet).";
        }
      };
      var convert = function () {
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
          if (avatarError) {
            avatarError.textContent = "That photo could not be read. Please try another.";
            avatarError.removeAttribute("hidden");
          }
        });
      };
      convert();
    });
  }
})();
`;

/**
 * Base64 SHA-256 of PROFILE_SCRIPT — recomputed and pinned by
 * profile-route.test.ts (same convention as SIGNUP/VERIFY/EYE hashes).
 */
export const PROFILE_SCRIPT_HASH = "LCtID9yXDCBeZSDvJui01SKQPwflL4AwU/0lpFjE/Dg=";

// ---------------------------------------------------------------------------
// Page renderer
// ---------------------------------------------------------------------------

export interface ProfilePageOptions {
  mode: ShellMode;
  owner: ShellOwner;
  notice?: string | null;
  error?: string | null;
  /** Rendered after a successful email-change start (202): inline code form. */
  emailPending?: { emailNew: string; pendingToken: string; resendNotice?: string | null } | null;
  /** Values the member just typed, replayed after a failed POST (never passwords). */
  draft?: Partial<ProfileData>;
}

function field(options: {
  id: string;
  name: string;
  label: string;
  type?: string;
  value?: string;
  placeholder?: string;
  autocomplete?: string;
  inputmode?: string;
  maxlength?: string;
  hint?: string;
  required?: boolean;
  extra?: string;
}): string {
  const hintId = options.hint ? `${options.id}-hint` : "";
  return `<div class="pf-field">
      <label for="${escapeAttr(options.id)}">${escapeHtml(options.label)}</label>
      <input id="${escapeAttr(options.id)}" name="${escapeAttr(options.name)}" type="${escapeAttr(
        options.type ?? "text",
      )}" value="${escapeAttr(options.value ?? "")}" placeholder="${escapeAttr(
        options.placeholder ?? options.label,
      )}"${options.autocomplete ? ` autocomplete="${escapeAttr(options.autocomplete)}"` : ""}${
        options.inputmode ? ` inputmode="${escapeAttr(options.inputmode)}"` : ""
      }${options.maxlength ? ` maxlength="${escapeAttr(options.maxlength)}"` : ""}${
        hintId ? ` aria-describedby="${escapeAttr(hintId)}"` : ""
      }${options.required ? " required" : ""}${options.extra ?? ""}>
      ${hintId ? `<p class="pf-hint" id="${escapeAttr(hintId)}">${escapeHtml(options.hint ?? "")}</p>` : ""}
    </div>`;
}

function passwordField(options: {
  id: string;
  name: string;
  label: string;
  autocomplete: string;
  hint?: string;
  withMeter?: boolean;
}): string {
  const hintId = options.hint ? `${options.id}-hint` : "";
  const meter = options.withMeter
    ? `<div class="pf-meter" data-pf-meter>
        <div class="pf-meter-track"><div class="pf-meter-fill" data-pf-meter-fill></div></div>
        <p class="pf-meter-text" data-pf-meter-text aria-live="polite">At least 12 characters.</p>
      </div>`
    : "";
  return `<div class="pf-field">
      <label for="${escapeAttr(options.id)}">${escapeHtml(options.label)}</label>
      <div class="pf-input-wrap">
        <input id="${escapeAttr(options.id)}" name="${escapeAttr(options.name)}" type="password" placeholder="${escapeAttr(
          options.label,
        )}" autocomplete="${escapeAttr(options.autocomplete)}" minlength="12" maxlength="128"${
          hintId ? ` aria-describedby="${escapeAttr(hintId)}"` : ""
        } required>
        <button class="pf-eye" type="button" data-pf-eye="${escapeAttr(options.id)}" data-shown="false" aria-label="Show password" aria-controls="${escapeAttr(
          options.id,
        )}"><span class="pf-eye-on">${EYE_SVG}</span><span class="pf-eye-off">${EYE_OFF_SVG}</span></button>
      </div>
      ${hintId ? `<p class="pf-hint" id="${escapeAttr(hintId)}">${escapeHtml(options.hint ?? "")}</p>` : ""}
      ${meter}
    </div>`;
}

function banner(kind: "notice" | "error", title: string, body: string): string {
  const isNotice = kind === "notice";
  const icon = isNotice ? "" : ALERT_SVG;
  return `<div class="pf-banner" role="${isNotice ? "status" : "alert"}"${
    isNotice ? " data-notice-banner" : ""
  }>${icon} <p style="margin:0;"><strong>${escapeHtml(title)}</strong> ${escapeHtml(body)}</p></div>`;
}

function avatarSection(profile: ProfileData, ownerName: string): string {
  const current = profile.hasAvatar && profile.avatarUrl
    ? `<img src="${escapeAttr(profile.avatarUrl)}" alt="Your current profile photo" width="132" height="132" data-pf-avatar-preview>`
    : `<img alt="Your current profile photo" width="132" height="132" data-pf-avatar-preview hidden>`;
  const initialsMarkup = profile.hasAvatar
    ? ""
    : `<span class="pf-avatar-initials" data-pf-avatar-initials>${escapeHtml(monogram(ownerName))}</span>`;
  return `<section class="pf-card" id="avatar" aria-labelledby="pf-avatar-heading">
      <h2 id="pf-avatar-heading">${CAMERA_SVG} Photo</h2>
      <p class="pf-lede">Add a friendly photo of you. It shows in your sidebar and, only if you turn discoverability on, on public pages.</p>
      <form method="post" action="/wall/profile/avatar" enctype="multipart/form-data">
      <div class="pf-avatar-block">
        <div class="pf-avatar">${current}${initialsMarkup}
          <span class="pf-avatar-camera" aria-hidden="true">${CAMERA_SVG}</span>
          <input class="pf-avatar-input" id="pf-avatar-file" name="avatar" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose a new profile photo">
        </div>
        <div class="pf-avatar-side">
          <p class="pf-hint" data-pf-avatar-status role="status">Pick a JPEG, PNG or WebP — your browser converts it privately to a small image before anything is sent, which also removes hidden photo data (location).</p>
          <p class="pf-hint" style="color: var(--colors-accent);" data-pf-avatar-error role="alert" hidden></p>
          <div class="pf-btn-row">
            <button class="btn btn--primary" type="submit">${CAMERA_SVG} Save photo</button>
            ${
              profile.hasAvatar
                ? `<button class="btn btn--secondary" type="submit" formaction="/wall/profile/avatar/delete">Remove photo</button>`
                : ""
            }
          </div>
        </div>
      </div>
      </form>
    </section>`;
}

/**
 * The whole page (one document, anchor sections). `profile` is the caller's
 * OWN private snapshot — this HTML is only ever rendered behind the session
 * gate with `Cache-Control: private, no-store`.
 */
export function renderProfilePage(profileIn: ProfileData, options: ProfilePageOptions): string {
  const profile: ProfileData = { ...profileIn, ...(options.draft ?? {}) };
  const { mode, owner } = options;
  const notice = profileNoticeText(options.notice ?? null);
  const errorText = profileErrorText(options.error ?? null);
  const noticeEntry = notice ? PROFILE_NOTICES[notice] : null;

  const banners: string[] = [];
  if (errorText) banners.push(banner("error", "That didn’t work.", errorText));
  if (noticeEntry) {
    banners.push(banner("notice", noticeEntry.title, noticeEntry.body));
  }

  const pending = options.emailPending ?? null;
  const deletionPending = profile.deletionRequestedAt !== null;
  const dueText = profile.deletionDueAt
    ? new Date(profile.deletionDueAt).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "14 days from now";

  const jumpNav = `<nav aria-label="Settings sections"><ul class="pf-jump">
      <li><a href="#profile">Profile</a></li>
      <li><a href="#avatar">Photo</a></li>
      <li><a href="#email">Email</a></li>
      <li><a href="#password">Password</a></li>
      <li><a href="#privacy">Privacy</a></li>
      <li><a href="#delete-account">Delete account</a></li>
    </ul></nav>`;

  const profileCard = `<section class="pf-card" id="profile" aria-labelledby="pf-profile-heading">
      <h2 id="pf-profile-heading">${USER_SVG} Profile</h2>
      <p class="pf-lede">Your name and handle as they appear around the site. Phone number and address are for your account only — never shown publicly.</p>
      <form class="pf-form" method="post" action="/wall/profile">
        ${field({ id: "pf-display-name", name: "displayName", label: "Full name", value: profile.displayName, autocomplete: "name", maxlength: "100", required: true })}
        ${field({
          id: "pf-username",
          name: "username",
          label: "Username",
          value: profile.username ?? "",
          autocomplete: "username",
          maxlength: "30",
          hint: "3–30 letters, numbers or underscores. Used to confirm account deletion, so don’t change it lightly.",
          required: true,
          extra: ' pattern="[A-Za-z0-9_]{3,30}"',
        })}
        <div class="pf-two">
          ${field({ id: "pf-phone", name: "phone", label: "Phone number", type: "tel", value: profile.phone ?? "", autocomplete: "tel", maxlength: "40", placeholder: "+1 555 010 0100" })}
          ${field({ id: "pf-address", name: "address", label: "Address", value: profile.address ?? "", autocomplete: "street-address", maxlength: "200", placeholder: "Street, town, county" })}
        </div>
        <div class="pf-field">
          <label for="pf-biography">About you</label>
          <textarea id="pf-biography" name="biography" maxlength="4000" placeholder="A sentence or two about the families and places you research.">${escapeHtml(profile.biography ?? "")}</textarea>
        </div>
        <p class="pf-private">${SHIELD_SVG}<span>Private by design: your phone number, address and email are never shown publicly and never appear in search. You can change or clear them any time.</span></p>
        <div class="pf-actions"><button class="btn btn--primary" type="submit">Save profile</button></div>
      </form>
    </section>`;

  const avatarCard = avatarSection(profile, profile.displayName);

  const emailCard = `<section class="pf-card" id="email" aria-labelledby="pf-email-heading">
      <h2 id="pf-email-heading">${MAIL_SVG} Email</h2>
      <p class="pf-lede">Changing your email needs your current password and a 6-digit code sent to the new address. We tell the old address when the change is done.</p>
      <p class="pf-email-current">Sign-in email: <strong>${escapeHtml(profile.email)}</strong></p>
      ${
        pending
          ? `<form class="pf-form pf-pending" method="post" action="/wall/profile/email/verify">
          <h3>Enter the 6-digit code</h3>
          <p class="pf-hint">Sent to ${escapeHtml(pending.emailNew)}. It expires 10 minutes after it is sent.</p>
          <input type="hidden" name="emailNew" value="${escapeAttr(pending.emailNew)}">
          <input type="hidden" name="pendingToken" value="${escapeAttr(pending.pendingToken)}">
          ${field({ id: "pf-email-code", name: "code", label: "Verification code", inputmode: "numeric", autocomplete: "one-time-code", maxlength: "6", placeholder: "6-digit code", required: true, extra: ' pattern="[0-9]{6}"' })}
          <div class="pf-actions">
            <button class="btn btn--primary" type="submit">Confirm new email</button>
          </div>
        </form>
        <form class="pf-form" method="post" action="/wall/profile/email/resend" style="margin-top:14px;">
          <input type="hidden" name="emailNew" value="${escapeAttr(pending.emailNew)}">
          <input type="hidden" name="pendingToken" value="${escapeAttr(pending.pendingToken)}">
          ${passwordField({ id: "pf-resend-password", name: "password", label: "Current password", autocomplete: "current-password" })}
          <div class="pf-actions"><button class="btn btn--secondary" type="submit">Resend the code</button></div>
          ${pending.resendNotice ? `<p class="pf-hint" role="status">${escapeHtml(pending.resendNotice)}</p>` : ""}
        </form>`
          : `<form class="pf-form" method="post" action="/wall/profile/email/start">
          ${field({ id: "pf-email-new", name: "emailNew", label: "New email address", type: "email", autocomplete: "email", maxlength: "254", placeholder: "you@example.com", required: true })}
          ${passwordField({ id: "pf-email-password", name: "password", label: "Current password", autocomplete: "current-password" })}
          <div class="pf-actions"><button class="btn btn--primary" type="submit">Send code</button></div>
        </form>`
      }
    </section>`;

  const passwordCard = `<section class="pf-card" id="password" aria-labelledby="pf-password-heading">
      <h2 id="pf-password-heading">${KEY_SVG} Password</h2>
      <p class="pf-lede">Confirm your current password, then choose a new one of at least 12 characters. Other signed-in devices are only signed out if you tick the box below.</p>
      <form class="pf-form" method="post" action="/wall/profile/password">
        ${passwordField({ id: "pf-current-password", name: "currentPassword", label: "Current password", autocomplete: "current-password" })}
        ${passwordField({ id: "pf-new-password", name: "newPassword", label: "New password", autocomplete: "new-password", withMeter: true })}
        ${passwordField({ id: "pf-confirm-password", name: "passwordConfirm", label: "Confirm new password", autocomplete: "new-password" })}
        <label class="pf-check">
          <input type="checkbox" name="revokeOtherSessions" value="on" checked>
          Sign out all other devices
        </label>
        <div class="pf-actions"><button class="btn btn--primary" type="submit">Change password</button></div>
      </form>
    </section>`;

  const privacyCard = `<section class="pf-card" id="privacy" aria-labelledby="pf-privacy-heading">
      <h2 id="pf-privacy-heading">${SHIELD_SVG} Privacy</h2>
      <p class="pf-lede">Your profile is private by default. Nothing about you is public unless you turn this on.</p>
      <form class="pf-form" method="post" action="/wall/profile/privacy">
        <div class="pf-private">
          <span aria-hidden="true">${SHIELD_SVG}</span>
          <span><strong>Make my profile discoverable</strong><br>Off (recommended): your profile stays out of public pages and search — only you can see these details. On: your name and photo may appear on public pages that introduce researchers.</span>
        </div>
        <label class="pf-switch">
          <input type="checkbox" name="discoverable" value="on"${profile.discoverable ? " checked" : ""}>
          <span class="pf-switch-track" aria-hidden="true"><span class="pf-switch-thumb"></span></span>
          <span>Show my profile on public pages (discoverable)</span>
        </label>
        <div class="pf-actions"><button class="btn btn--primary" type="submit">Save privacy choice</button></div>
      </form>
    </section>`;

  const dangerCard = deletionPending
    ? `<section class="pf-danger" id="delete-account" aria-labelledby="pf-delete-heading">
        <h2 id="pf-delete-heading">${ALERT_SVG} Delete account</h2>
        <p class="pf-pending-flag" role="status">${ALERT_SVG} Deletion scheduled — you have 14 days to change your mind.</p>
        <p class="pf-lede">This account is scheduled for deletion on <strong>${escapeHtml(dueText)}</strong>. Until then everything works as usual and nothing has been removed yet.</p>
        <ul class="pf-consequences">
          <li>Sign back in any time before that date and cancel — your account is restored exactly as it was.</li>
          <li>After the grace period your email, phone number, address, photo and biography are permanently removed and your account is signed out everywhere.</li>
          <li>Published articles stay online, credited to “Deleted researcher”.</li>
        </ul>
        <div class="pf-danger-card">
          <form class="pf-form" method="post" action="/wall/profile/delete/cancel">
            <div class="pf-actions"><button class="btn btn--primary" type="submit">Keep my account</button></div>
          </form>
        </div>
      </section>`
    : `<section class="pf-danger" id="delete-account" aria-labelledby="pf-delete-heading">
        <h2 id="pf-delete-heading">${ALERT_SVG} Delete account</h2>
        <p class="pf-lede">We’re sorry to see you go. Deleting your account is deliberate, reversible for 14 days, and explained plainly here — no surprises.</p>
        <ul class="pf-consequences">
          <li><strong>Now → 14 days:</strong> everything keeps working. Sign back in any time and cancel — nothing is removed yet.</li>
          <li><strong>After 14 days:</strong> your email, phone number, address, photo and biography are permanently deleted, your account is signed out everywhere, and you can’t sign in again.</li>
          <li><strong>Published research:</strong> your published articles stay online for the community, credited to “Deleted researcher” — your personal details are gone.</li>
          <li><strong>Drafts and private notes:</strong> removed with your account.</li>
        </ul>
        <form class="pf-danger-card" method="post" action="/wall/profile/delete">
          ${passwordField({ id: "pf-delete-password", name: "password", label: "Current password", autocomplete: "current-password" })}
          ${field({
            id: "pf-delete-confirm",
            name: "confirm",
            label: "Type your username to confirm",
            value: "",
            autocomplete: "off",
            maxlength: "60",
            hint: profile.username
              ? `Type ${profile.username} (or DELETE) exactly — this cannot be undone after the grace period.`
              : "Type DELETE exactly — this cannot be undone after the grace period.",
            required: true,
            extra: ` data-confirm-username="${escapeAttr(profile.username ?? "")}"`,
          })}
          <div class="pf-actions"><button class="btn btn--primary" type="submit">Schedule deletion</button></div>
        </form>
      </section>`;

  const toastTrigger = noticeEntry
    ? `<button type="button" hidden data-notice-toast data-toast-demo="success" data-toast-title="${escapeAttr(
        noticeEntry.title,
      )}" data-toast-body="${escapeAttr(noticeEntry.body)}"></button>`
    : "";

  const main = `<section class="page-section section--surface pf-hero">
  <div class="wrap">
    <p class="kicker">Your account</p>
    <h1>${escapeHtml(PROFILE_TITLE)}</h1>
    <p class="hero-sub">Everything about your account in one place — your details, photo, sign-in and privacy. Changes save only when you press the button on each card.</p>
    ${banners.join("\n")}
    ${jumpNav}
    <div class="pf-layout">
      ${profileCard}
      ${avatarCard}
      ${emailCard}
      ${passwordCard}
      ${privacyCard}
      ${dangerCard}
    </div>
  </div>
</section>
${toastTrigger}`;

  return renderShellPage({
    title: PROFILE_TITLE,
    context: "app",
    active: "community",
    currentPath: "/wall/profile",
    owner,
    main,
    extraCss: PROFILE_CSS,
    extraScript: PROFILE_SCRIPT,
  });
}

// Brief B — the Profile panel (?section=profile, the default section).
//
// One white 24px card holding a real same-origin form: POST /wall/profile
// with the field names the studio already validates
// (displayName/username/phone/address/biography). Section switching is a
// plain link (?section=...), so everything here works without JavaScript;
// PROFILE_SCRIPT only improves the experience: unsaved-changes dot in the
// heading, live completeness ring, username green-check + focus tooltip and
// the About character counter. Undo is a plain `type="reset"` — the browser
// restores the server-rendered (last saved) values by itself.
//
// Input styling is Michael's mockup: 12px radius, #c7c7cc border, 12/16
// padding, wine focus border + 4px wine-soft ring (see PROFILE_CSS in
// ./profile-summary.ts).

import { escapeAttr, escapeHtml } from "../design/components";
import { pfIcon, PF_ICONS, USERNAME_RE } from "./profile-summary";
import type { ProfileSnapshot } from "./types";

// ---------------------------------------------------------------------------
// The inline script (its SHA-256 is pinned by profile-panel.test.ts; the
// integrator adds PROFILE_SCRIPT_HASH to the page CSP next to the shell hash)
// ---------------------------------------------------------------------------

export const PROFILE_SCRIPT = `(function () {
  var form = document.querySelector("[data-pf-form]");
  var unsaved = document.querySelector("[data-pf-unsaved]");
  var ring = document.querySelector("[data-pf-ring]");
  var about = document.getElementById("pf-biography");
  var count = document.querySelector("[data-pf-count]");
  var username = document.getElementById("pf-username");
  var check = document.querySelector("[data-pf-username-check]");
  var tip = document.querySelector("[data-pf-username-tip]");
  var USER_RE = /^[a-zA-Z0-9_]{3,30}$/;
  var RING_C = 2 * Math.PI * 30;

  function fieldValue(id) {
    var el = document.getElementById(id);
    return el ? el.value : "";
  }

  /* Same six checks as the server's profileCompleteness (email comes from a
     data attribute because it is not a form field). */
  function completeness() {
    var checks = [
      fieldValue("pf-display-name").trim().length > 0,
      USER_RE.test(fieldValue("pf-username")),
      fieldValue("pf-phone").trim().length >= 8,
      fieldValue("pf-address").trim().length > 0,
      fieldValue("pf-biography").trim().length > 0,
      ring !== null && ring.getAttribute("data-pf-has-email") === "true"
    ];
    var passed = 0;
    for (var i = 0; i < checks.length; i++) {
      if (checks[i]) passed++;
    }
    return Math.round((passed / checks.length) * 100);
  }

  function updateRing() {
    /* BUG-1: the five inputs completeness() reads exist only inside the
       Profile panel ([data-pf-form]); this same script is embedded on all six
       ?section= pages, so on photo/email/password/privacy/delete every lookup
       would return "" and score 1/6 (email alone) — clobbering the
       server-rendered %. Without the profile form there is nothing live to
       read, so keep exactly what the server rendered. */
    if (!ring || !form) return;
    var pct = completeness();
    var arc = ring.querySelector("[data-pf-ring-arc]");
    var label = ring.querySelector("[data-pf-ring-label]");
    if (arc) arc.style.strokeDashoffset = String(RING_C - (RING_C * pct) / 100);
    if (label) label.textContent = pct + "%";
  }

  function updateUsername() {
    if (!username) return;
    var ok = USER_RE.test(username.value);
    if (check) {
      if (ok) check.removeAttribute("hidden");
      else check.setAttribute("hidden", "");
    }
  }

  function updateCount() {
    if (!about || !count) return;
    count.textContent = about.value.length + "/280";
  }

  function updateDirty() {
    if (!form || !unsaved) return;
    var dirty = false;
    var fields = form.querySelectorAll("input[name], textarea[name]");
    Array.prototype.forEach.call(fields, function (el) {
      if (el.type === "checkbox" || el.type === "hidden") return;
      if (el.value !== el.defaultValue) dirty = true;
    });
    if (dirty) unsaved.removeAttribute("hidden");
    else unsaved.setAttribute("hidden", "");
  }

  function updateAll() {
    updateDirty();
    updateUsername();
    updateCount();
    updateRing();
  }

  /* Username tooltip: hidden by default (aria-describedby keeps the text
     available to screen readers), shown on focus; the native title
     attribute that covers the no-JS case is removed once we take over. */
  if (username) {
    username.removeAttribute("title");
    if (tip) {
      username.addEventListener("focus", function () {
        tip.removeAttribute("hidden");
      });
      username.addEventListener("blur", function () {
        tip.setAttribute("hidden", "");
      });
    }
  }

  if (form) {
    form.addEventListener("input", updateAll);
    form.addEventListener("reset", function () {
      setTimeout(updateAll, 0);
    });
  }
  updateAll();
})();
`;

/**
 * Base64 SHA-256 of PROFILE_SCRIPT — recomputed with node:crypto in
 * profile-panel.test.ts (same convention as PROFILE_SCRIPT_HASH in
 * profile-pages.ts), so drift between the constant and the script fails the
 * suite.
 */
export const PROFILE_SCRIPT_HASH = "+KFEHwZEzS2Uo7Obdo5Kb44NVxggnkBUyRpEgT1ohOo=";

// ---------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------

function textInput(options: {
  id: string;
  name: string;
  label: string;
  value: string;
  placeholder?: string;
  autocomplete?: string;
  inputmode?: string;
  maxlength: number;
  type?: string;
  required?: boolean;
  pattern?: string;
  extra?: string;
}): string {
  return `<div class="pf-field">
      <label for="${escapeAttr(options.id)}">${escapeHtml(options.label)}</label>
      <input class="pf-input" id="${escapeAttr(options.id)}" value="${escapeAttr(
        options.value,
      )}" name="${escapeAttr(options.name)}" type="${escapeAttr(options.type ?? "text")}"${
        options.placeholder ? ` placeholder="${escapeAttr(options.placeholder)}"` : ""
      }${options.autocomplete ? ` autocomplete="${escapeAttr(options.autocomplete)}"` : ""}${
        options.inputmode ? ` inputmode="${escapeAttr(options.inputmode)}"` : ""
      } maxlength="${options.maxlength}"${options.required ? " required" : ""}${
        options.pattern ? ` pattern="${escapeAttr(options.pattern)}"` : ""
      }${options.extra ?? ""}>
    </div>`;
}

export function renderProfilePanel(
  p: ProfileSnapshot,
  opts?: { error?: string | null },
): string {
  const error = opts?.error ?? null;
  const username = p.username ?? "";
  const usernameValid = USERNAME_RE.test(username);
  const about = p.biography ?? "";
  const tipText =
    "3–30 letters, numbers or underscores. Also used to confirm account deletion, so don’t change it lightly.";

  const usernameField = `<div class="pf-field">
      <label for="pf-username">Username</label>
      <div class="pf-user-wrap">
        <span class="pf-at" aria-hidden="true">@</span>
        <input class="pf-input" id="pf-username" value="${escapeAttr(
          username,
        )}" name="username" type="text" autocomplete="username" maxlength="30" pattern="[A-Za-z0-9_]{3,30}" required title="${escapeAttr(
          tipText,
        )}" data-pf-username>
        <span class="pf-user-check" data-pf-username-check${usernameValid ? "" : " hidden"}>${pfIcon(
          PF_ICONS.check,
          17,
        )}</span>
        <div class="pf-user-tip" id="pf-username-tip" role="tooltip" data-pf-username-tip hidden>${escapeHtml(
          tipText,
        )}</div>
      </div>
    </div>`;

  return `<section class="pf-card pf-panel" aria-labelledby="pf-panel-heading">
      <h2 id="pf-panel-heading">Profile</h2>
      <p class="pf-panel-lede">Your name and handle as they appear around the site. Phone number and address are for your account only — never shown publicly.</p>
      <form class="pf-form" method="post" action="/wall/profile" data-pf-form>
        <div class="pf-grid">
          ${textInput({
            id: "pf-display-name",
            name: "displayName",
            label: "Full name",
            value: p.displayName,
            autocomplete: "name",
            maxlength: 100,
            required: true,
          })}
          ${usernameField}
          ${textInput({
            id: "pf-phone",
            name: "phone",
            label: "Phone number",
            value: p.phone ?? "",
            placeholder: "No phone number added",
            autocomplete: "tel",
            inputmode: "tel",
            maxlength: 40,
            type: "tel",
          })}
          ${textInput({
            id: "pf-address",
            name: "address",
            label: "Address",
            value: p.address ?? "",
            placeholder: "No address added",
            autocomplete: "street-address",
            maxlength: 200,
          })}
        </div>
        <div class="pf-field">
          <label for="pf-biography">About you</label>
          <textarea class="pf-input" id="pf-biography" name="biography" rows="4" maxlength="280" placeholder="Which family line are you researching, and where…" data-pf-about>${escapeHtml(
            about,
          )}</textarea>
          <p class="pf-count" data-pf-count>${about.length}/280</p>
        </div>
        ${
          error
            ? `<p class="pf-error" role="alert">${pfIcon(PF_ICONS.alert, 16)}${escapeHtml(
                error,
              )}</p>`
            : ""
        }
        <div class="pf-actions">
          <button class="pf-btn-primary" type="submit">Save changes</button>
          <button class="pf-btn-ghost" type="reset" data-pf-undo>${pfIcon(
            PF_ICONS.rotateCcw,
            15,
          )}Undo</button>
        </div>
      </form>
    </section>`;
}

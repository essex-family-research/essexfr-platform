// Client script for the 3-step /wall/signup form (OpenSpec signup-three-steps
// SIGNUP-R2, SIGNUP-R3, SIGNUP-R5).
//
// Progressive enhancement only: the server-rendered form works without
// JavaScript (all three steps visible, native HTML validation, final
// `Create account` submit, Community Rules dialog content in flow). This
// script adds step navigation, per-step validation, the live dynamic name,
// terms gating and the native <dialog> modal.
//
// Hygiene (pinned by signup-script.test.ts and shell/script.test.ts):
// - ES5 syntax, vanilla DOM APIs only, no backticks / template interpolation
//   inside the script body;
// - user input is written with textContent ONLY (never innerHTML);
// - no eval/Function, no storage (localStorage/sessionStorage/cookies), no
//   network, no timers, no console calls;
// - served on /wall/signup only, allowed by its own CSP SHA-256 hash
//   (SIGNUP_SCRIPT_HASH) beside the shell hash — never 'unsafe-inline'.
//
// Validation messages are the canonical constants in auth-pages.ts; the test
// suite asserts exact equality so client and server never drift.

export const SIGNUP_SCRIPT = `(function () {
  var form = document.querySelector("[data-signup-steps]");
  if (!form) return;
  var MESSAGES = {
    name: "Enter your full name.",
    address: "Enter your address.",
    invite: "Enter your invite code.",
    email: "Enter a valid email address.",
    password: "Use a password of at least 12 characters.",
    confirm: "The two passwords do not match.",
    terms: "Select the box to agree to the Terms of Service and Community Rules."
  };
  var EMAIL_RE = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
  var progress = form.querySelector(".auth-progress");
  var status = form.querySelector("[data-step-status]");
  var steps = form.querySelectorAll("[data-step]");
  var nextButtons = form.querySelectorAll("[data-step-next]");
  var prevButtons = form.querySelectorAll("[data-step-prev]");
  var submitButton = form.querySelector('button[type="submit"]');
  var nameInput = form.querySelector("#signup-name");
  var nameSlot = form.querySelector("[data-terms-name]");
  var termsInput = form.querySelector("#signup-terms");
  var dialog = form.querySelector("[data-rules-dialog]");
  var triggers = form.querySelectorAll("[data-rules-open]");
  var current = 1;
  var i;

  function byId(id) {
    return form.querySelector("#" + id);
  }
  function trim(value) {
    return String(value).replace(/^\\s+|\\s+$/g, "");
  }
  function errorFor(input) {
    return form.querySelector("#" + input.id + "-error");
  }
  function fieldMessage(input) {
    if (!input) return "";
    var value = input.value;
    if (input.id === "signup-name") return trim(value) === "" ? MESSAGES.name : "";
    if (input.id === "signup-address") return trim(value) === "" ? MESSAGES.address : "";
    if (input.id === "signup-invite") return trim(value) === "" ? MESSAGES.invite : "";
    if (input.id === "signup-email") return EMAIL_RE.test(trim(value)) ? "" : MESSAGES.email;
    if (input.id === "signup-password") return value.length < 12 ? MESSAGES.password : "";
    if (input.id === "signup-password-confirm") {
      var pwd = byId("signup-password");
      return value !== (pwd ? pwd.value : "") ? MESSAGES.confirm : "";
    }
    if (input.id === "signup-terms") return input.checked ? "" : MESSAGES.terms;
    return "";
  }
  function applyField(input) {
    if (!input) return "";
    var message = fieldMessage(input);
    var error = errorFor(input);
    if (error) {
      error.textContent = message;
      error.hidden = message === "";
    }
    if (message === "") {
      input.removeAttribute("aria-invalid");
    } else {
      input.setAttribute("aria-invalid", "true");
    }
    return message;
  }
  function clearField(input) {
    var error = errorFor(input);
    if (error) {
      error.textContent = "";
      error.hidden = true;
    }
    input.removeAttribute("aria-invalid");
  }
  function fieldsOf(step) {
    if (!step) return [];
    return step.querySelectorAll("input");
  }
  function validateStep(stepNumber) {
    var step = form.querySelector('[data-step="' + stepNumber + '"]');
    var inputs = fieldsOf(step);
    var firstInvalid = null;
    for (var j = 0; j < inputs.length; j++) {
      if (applyField(inputs[j]) !== "" && firstInvalid === null) firstInvalid = inputs[j];
    }
    return firstInvalid;
  }
  function updateName() {
    if (!nameInput || !nameSlot) return;
    var value = trim(nameInput.value);
    nameSlot.textContent = value === "" ? "your full name" : value;
  }
  function updateTermsGate() {
    if (termsInput && submitButton) submitButton.disabled = !termsInput.checked;
  }
  function segments() {
    return form.querySelectorAll(".auth-progress-seg");
  }
  function showStep(stepNumber, moveFocus) {
    current = stepNumber;
    var j;
    for (j = 0; j < steps.length; j++) {
      var step = steps[j];
      var active = step.getAttribute("data-step") === String(stepNumber);
      if (active) {
        step.classList.add("is-active");
        step.removeAttribute("hidden");
      } else {
        step.classList.remove("is-active");
        step.setAttribute("hidden", "");
      }
    }
    var segs = segments();
    for (j = 0; j < segs.length; j++) {
      if (j < stepNumber) segs[j].classList.add("is-active");
      else segs[j].classList.remove("is-active");
    }
    if (progress) {
      progress.setAttribute("aria-label", "Step " + stepNumber + " of 3");
      progress.setAttribute("aria-valuenow", String(stepNumber));
    }
    if (status) status.textContent = "Step " + stepNumber + " of 3";
    if (moveFocus) {
      var stepEl = form.querySelector('[data-step="' + stepNumber + '"]');
      var focusTarget = stepEl ? stepEl.querySelector("input, button") : null;
      if (focusTarget) focusTarget.focus();
    }
  }

  form.noValidate = true;
  form.setAttribute("data-enhanced", "true");
  if (nameSlot && !nameSlot.textContent) nameSlot.textContent = "your full name";
  updateName();
  updateTermsGate();
  showStep(1, false);

  for (i = 0; i < nextButtons.length; i++) {
    nextButtons[i].addEventListener("click", function () {
      var invalid = validateStep(current);
      if (invalid) {
        invalid.focus();
        return;
      }
      if (current < 3) showStep(current + 1, true);
    });
  }
  for (i = 0; i < prevButtons.length; i++) {
    prevButtons[i].addEventListener("click", function () {
      if (current > 1) showStep(current - 1, true);
    });
  }
  var inputs = form.querySelectorAll("input");
  for (i = 0; i < inputs.length; i++) {
    inputs[i].addEventListener("input", function (event) {
      var input = event.target;
      var error = errorFor(input);
      if (error && !error.hidden) applyField(input);
      if (input === nameInput) updateName();
      if (input && input.id === "signup-password") {
        var confirm = byId("signup-password-confirm");
        var confirmError = confirm ? errorFor(confirm) : null;
        if (confirm && confirmError && !confirmError.hidden) applyField(confirm);
      }
    });
    inputs[i].addEventListener("change", function (event) {
      var input = event.target;
      if (input === termsInput) {
        updateTermsGate();
        var error = errorFor(input);
        if (error && !error.hidden) applyField(input);
      }
    });
  }
  form.addEventListener("submit", function (event) {
    if (current < 3) {
      event.preventDefault();
      var stepBad = validateStep(current);
      if (stepBad) stepBad.focus();
      else showStep(current + 1, true);
      return;
    }
    var firstBadStep = 0;
    var firstBadInput = null;
    var s;
    for (s = 1; s <= 3; s++) {
      var bad = validateStep(s);
      if (bad && firstBadStep === 0) {
        firstBadStep = s;
        firstBadInput = bad;
      }
    }
    if (firstBadStep !== 0) {
      event.preventDefault();
      if (firstBadStep !== current) showStep(firstBadStep, false);
      if (firstBadInput) firstBadInput.focus();
      return;
    }
    if (termsInput && !termsInput.checked) {
      event.preventDefault();
      applyField(termsInput);
      termsInput.focus();
    }
  });

  if (dialog) {
    var closeButton = dialog.querySelector("[data-rules-close]");
    var openDialog = function (event) {
      if (event) event.preventDefault();
      if (typeof dialog.showModal === "function") {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
      if (closeButton) closeButton.focus();
    };
    var closeDialog = function () {
      if (typeof dialog.close === "function") {
        if (dialog.open) dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    };
    for (i = 0; i < triggers.length; i++) {
      triggers[i].addEventListener("click", openDialog);
    }
    if (closeButton) closeButton.addEventListener("click", closeDialog);
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) closeDialog();
    });
    dialog.addEventListener("close", function () {
      if (triggers.length > 0) triggers[0].focus();
    });
  }
})();`;

/** Base64 SHA-256 of SIGNUP_SCRIPT (pinned by signup-script.test.ts). */
export const SIGNUP_SCRIPT_HASH = "MoTUfSFrB7+vtlxM2hkGuGItI9cXgWmjA3v+Qwp8dkI=";

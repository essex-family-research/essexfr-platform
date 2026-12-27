// Client scripts for the email-verified sign-up pages (OpenSpec
// add-email-verification-signup EMAILVER-R7; supersedes the invite-era
// 3-step script from signup-three-steps).
//
// Progressive enhancement only. Both pages work without JavaScript:
//   SIGNUP_SCRIPT (/wall/signup, Step 1) — native form POST to /wall/signup;
//     the script only adds inline per-field validation before submit.
//   VERIFY_SCRIPT (verification screen, Step 2 + Step 3) — native POSTs to
//     /wall/signup/verify and /wall/signup/resend with both steps visible and
//     the Community Rules dialog in flow; the script adds Step 2 → Step 3
//     navigation, inline errors, the terms gate, the native <dialog> modal
//     and the 60 s Resend-code countdown.
//
// Hygiene (pinned by signup-script.test.ts and shell/script.test.ts):
// - ES5 syntax, vanilla DOM APIs only, no backticks / template interpolation
//   inside the script bodies;
// - user input is written with textContent ONLY (never innerHTML);
// - no eval/Function, no storage (localStorage/sessionStorage/cookies), no
//   network, no console calls;
// - SIGNUP_SCRIPT has no timers at all; VERIFY_SCRIPT has exactly ONE
//   setInterval (the Resend-code cooldown countdown) and no setTimeout;
// - each script is served with its own CSP SHA-256 hash (SIGNUP_SCRIPT_HASH /
//   VERIFY_SCRIPT_HASH / EYE_SCRIPT_HASH) beside the shell hash — never
//   'unsafe-inline'.
//
// auth-mockup-v2: the Lucide eye/eye-off password toggle. The button renders
// BOTH svgs server-side and the script only flips `type`, `aria-label` and the
// `data-shown` attribute (CSS swaps the icons) — so no innerHTML anywhere.
// SIGNUP_SCRIPT carries the toggle for the Step-1 password field;
// EYE_SCRIPT is the same wiring standalone for /wall/login (its own hash);
// /wall/forgot has no password field and keeps the single shell hash;
// the verification screen has no password field either.

export const SIGNUP_SCRIPT = `(function () {
  var form = document.querySelector("[data-signup-form]");
  if (!form) return;
  var MESSAGES = {
    name: "Enter your full name.",
    username: "Enter a username of 3 to 30 letters, numbers or underscores.",
    email: "Enter a valid email address.",
    password: "Use a password of at least 12 characters.",
    confirm: "The two passwords do not match."
  };
  var EMAIL_RE = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
  var USERNAME_RE = /^[A-Za-z0-9_]{3,30}$/;
  var inputs = form.querySelectorAll("input");
  var i;

  function trim(value) {
    return String(value).replace(/^\\s+|\\s+$/g, "");
  }
  function byId(id) {
    return form.querySelector("#" + id);
  }
  function errorFor(input) {
    return form.querySelector("#" + input.id + "-error");
  }
  function fieldMessage(input) {
    if (!input) return "";
    var value = input.value;
    if (input.id === "signup-name") return trim(value) === "" ? MESSAGES.name : "";
    if (input.id === "signup-username") return USERNAME_RE.test(trim(value)) ? "" : MESSAGES.username;
    if (input.id === "signup-email") return EMAIL_RE.test(trim(value)) ? "" : MESSAGES.email;
    if (input.id === "signup-password") return value.length < 12 ? MESSAGES.password : "";
    if (input.id === "signup-password-confirm") {
      var pwd = byId("signup-password");
      return value !== (pwd ? pwd.value : "") ? MESSAGES.confirm : "";
    }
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
  function validateAll() {
    var firstInvalid = null;
    for (var j = 0; j < inputs.length; j++) {
      if (applyField(inputs[j]) !== "" && firstInvalid === null) firstInvalid = inputs[j];
    }
    return firstInvalid;
  }

  form.noValidate = true;
  form.setAttribute("data-enhanced", "true");

  for (i = 0; i < inputs.length; i++) {
    inputs[i].addEventListener("input", function (event) {
      var input = event.target;
      var error = errorFor(input);
      if (error && !error.hidden) applyField(input);
      if (input && input.id === "signup-password") {
        var confirm = byId("signup-password-confirm");
        var confirmError = confirm ? errorFor(confirm) : null;
        if (confirm && confirmError && !confirmError.hidden) applyField(confirm);
      }
    });
  }
  form.addEventListener("submit", function (event) {
    var invalid = validateAll();
    if (invalid) {
      event.preventDefault();
      invalid.focus();
    }
  });

  var toggles = form.querySelectorAll("[data-pw-toggle]");
  for (i = 0; i < toggles.length; i++) {
    (function (button) {
      button.removeAttribute("hidden");
      button.addEventListener("click", function () {
        var input = document.getElementById(button.getAttribute("data-pw-toggle"));
        if (!input) return;
        var show = input.type === "password";
        input.type = show ? "text" : "password";
        if (show) button.setAttribute("data-shown", "true");
        else button.removeAttribute("data-shown");
        button.setAttribute("aria-label", show ? "Hide password" : "Show password");
      });
    })(toggles[i]);
  }
})();`;

export const VERIFY_SCRIPT = `(function () {
  var form = document.querySelector("[data-verify-form]");
  if (!form) return;
  var MESSAGES = {
    code: "Enter the 6 digits from the email.",
    phone: "Enter a valid phone number.",
    address: "Enter your address.",
    terms: "Select the box to agree to the Terms of Service and Community Rules."
  };
  var CODE_RE = /^[0-9]{6}$/;
  var PHONE_RE = /^[0-9+()\\-.\\s]{5,40}$/;
  var progress = form.querySelector(".auth-progress");
  var status = form.querySelector("[data-step-status]");
  var steps = form.querySelectorAll("[data-step]");
  var nextButtons = form.querySelectorAll("[data-step-next]");
  var prevButtons = form.querySelectorAll("[data-step-prev]");
  var submitButton = form.querySelector("[data-verify-submit]");
  var termsInput = form.querySelector("#signup-terms");
  var resendButton = form.querySelector("[data-resend-button]");
  var resendLabel = form.querySelector("[data-resend-label]");
  var dialog = form.querySelector("[data-rules-dialog]");
  var triggers = form.querySelectorAll("[data-rules-open]");
  var current = 2;
  var resendClicked = false;
  var i;

  function trim(value) {
    return String(value).replace(/^\\s+|\\s+$/g, "");
  }
  function errorFor(input) {
    return form.querySelector("#" + input.id + "-error");
  }
  function fieldMessage(input) {
    if (!input) return "";
    var value = input.value;
    if (input.id === "signup-code") return CODE_RE.test(trim(value).replace(/[\\s-]+/g, "")) ? "" : MESSAGES.code;
    if (input.id === "signup-phone") {
      var text = trim(value);
      var digits = text.replace(/[^0-9]/g, "");
      return PHONE_RE.test(text) && digits.length >= 5 && digits.length <= 20 ? "" : MESSAGES.phone;
    }
    if (input.id === "signup-address") return trim(value) === "" ? MESSAGES.address : "";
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
  updateTermsGate();
  showStep(2, false);

  var rawCooldown = parseInt(form.getAttribute("data-resend-cooldown") || "0", 10);
  if (resendButton && resendLabel && rawCooldown > 0) {
    var remaining = rawCooldown;
    var paint = function () {
      resendLabel.textContent = "Resend code (" + remaining + "s)";
    };
    resendButton.disabled = true;
    paint();
    var timer = setInterval(function () {
      remaining = remaining - 1;
      if (remaining <= 0) {
        clearInterval(timer);
        resendButton.disabled = false;
        resendLabel.textContent = "Resend code";
        return;
      }
      paint();
    }, 1000);
  }
  if (resendButton) {
    resendButton.addEventListener("click", function () {
      resendClicked = true;
    });
  }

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
      if (current > 2) showStep(current - 1, true);
    });
  }
  var inputs = form.querySelectorAll("input");
  for (i = 0; i < inputs.length; i++) {
    inputs[i].addEventListener("input", function (event) {
      var input = event.target;
      var error = errorFor(input);
      if (error && !error.hidden) applyField(input);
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
    if (resendClicked) {
      resendClicked = false;
      return;
    }
    if (current < 3) {
      event.preventDefault();
      var stepBad = validateStep(current);
      if (stepBad) stepBad.focus();
      else showStep(current + 1, true);
      return;
    }
    var firstBadInput = null;
    var s;
    for (s = 2; s <= 3; s++) {
      var bad = validateStep(s);
      if (bad && firstBadInput === null) firstBadInput = bad;
    }
    if (firstBadInput) {
      event.preventDefault();
      if (firstBadInput.closest && firstBadInput.closest('[data-step="2"]') && current !== 2) showStep(2, false);
      firstBadInput.focus();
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

/**
 * Password visibility toggle for /wall/login (auth-mockup-v2): one hashed
 * inline script beside the shell hash. Same hygiene rules as above; no
 * timers, no HTML strings, ES5 only.
 */
export const EYE_SCRIPT = `(function () {
  var buttons = document.querySelectorAll("[data-pw-toggle]");
  var i;
  for (i = 0; i < buttons.length; i++) {
    (function (button) {
      button.removeAttribute("hidden");
      button.addEventListener("click", function () {
        var input = document.getElementById(button.getAttribute("data-pw-toggle"));
        if (!input) return;
        var show = input.type === "password";
        input.type = show ? "text" : "password";
        if (show) button.setAttribute("data-shown", "true");
        else button.removeAttribute("data-shown");
        button.setAttribute("aria-label", show ? "Hide password" : "Show password");
      });
    })(buttons[i]);
  }
})();`;

/** Base64 SHA-256 of SIGNUP_SCRIPT (pinned by signup-script.test.ts). */
export const SIGNUP_SCRIPT_HASH = "5KBS+34n3drYaN16AiUzDcyycZebTfgBljw7Gj/qdDI=";

/** Base64 SHA-256 of VERIFY_SCRIPT (pinned by signup-script.test.ts). */
export const VERIFY_SCRIPT_HASH = "2u7DInft4iRGWXHJEOIgOQ7tuU+Pnut4uRpC5ewFKls=";

/** Base64 SHA-256 of EYE_SCRIPT (pinned by signup-script.test.ts). */
export const EYE_SCRIPT_HASH = "NBOpOJ3XX3hJv2jCEp5KFeGJnk+gS/NmSe81MLnPkOk=";

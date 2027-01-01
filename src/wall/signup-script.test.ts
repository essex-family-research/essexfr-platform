// SIGNUP_SCRIPT / VERIFY_SCRIPT invariants: pinned CSP hashes, canonical
// validation messages, forbidden-token hygiene and progressive-enhancement
// markers (OpenSpec add-email-verification-signup EMAILVER-R7/R7b).

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { SIGNUP_CLIENT_MESSAGES, VERIFY_CLIENT_MESSAGES } from "./auth-pages";
import { MENUBAR_SCRIPT_HASH } from "../shell/menubar-script";
import {
  EYE_SCRIPT,
  EYE_SCRIPT_HASH,
  SIGNUP_SCRIPT,
  SIGNUP_SCRIPT_HASH,
  VERIFY_SCRIPT,
  VERIFY_SCRIPT_HASH,
} from "./signup-script";

function sha256Base64(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("base64");
}

describe("signup/verify script hashes and CSP", () => {
  it("pins SIGNUP_SCRIPT_HASH, VERIFY_SCRIPT_HASH and EYE_SCRIPT_HASH to the base64 SHA-256 of each exact script", () => {
    expect(sha256Base64(SIGNUP_SCRIPT)).toBe(SIGNUP_SCRIPT_HASH);
    expect(sha256Base64(VERIFY_SCRIPT)).toBe(VERIFY_SCRIPT_HASH);
    expect(sha256Base64(EYE_SCRIPT)).toBe(EYE_SCRIPT_HASH);
    expect(SIGNUP_SCRIPT_HASH).toMatch(/^[A-Za-z0-9+/]{43}=$/);
    expect(VERIFY_SCRIPT_HASH).toMatch(/^[A-Za-z0-9+/]{43}=$/);
    expect(EYE_SCRIPT_HASH).toMatch(/^[A-Za-z0-9+/]{43}=$/);
    expect(SIGNUP_SCRIPT_HASH).not.toBe(VERIFY_SCRIPT_HASH);
    expect(EYE_SCRIPT_HASH).not.toBe(SIGNUP_SCRIPT_HASH);
    expect(EYE_SCRIPT_HASH).not.toBe(VERIFY_SCRIPT_HASH);
  });

  it("each script is served with its own hash beside the shell + menubar hashes (never unsafe-inline)", async () => {
    const { v50Csp, SHELL_SCRIPT_HASH } = await import("../shell/script-hash");
    for (const hash of [SIGNUP_SCRIPT_HASH, VERIFY_SCRIPT_HASH, EYE_SCRIPT_HASH]) {
      const csp = v50Csp([hash], { imgPublicMedia: true });
      expect(csp).toContain(`script-src 'sha256-${SHELL_SCRIPT_HASH}' 'sha256-${MENUBAR_SCRIPT_HASH}' 'sha256-${hash}'`);
      expect(csp.match(/sha256-/g)).toHaveLength(3);
      expect(csp).toContain("img-src 'self' https://public-media.essexfr.org");
      expect(csp.split("script-src")[1]?.split(";")[0] ?? "").not.toContain("unsafe-inline");
      expect(csp).not.toContain("connect-src");
    }
  });
});

describe("signup/verify script hygiene", () => {
  const forbidden: RegExp[] = [
    /innerHTML/,
    /outerHTML/,
    /insertAdjacentHTML/,
    /document\.write/,
    /(^|[^A-Za-z0-9_$])eval([^A-Za-z0-9_$]|$)/,
    /new Function/,
    /\bFunction\s*\(/,
    /localStorage/,
    /sessionStorage/,
    /document\.cookie/,
    /fetch\s*\(/,
    /XMLHttpRequest/,
    /WebSocket/,
    /sendBeacon/,
    /requestAnimationFrame/,
    /console\./,
    /<\/script>/,
    /\$\{/,
    /`/,
  ];

  it("all three scripts contain no forbidden tokens (no HTML injection, storage, network, console)", () => {
    for (const [name, script] of [
      ["SIGNUP_SCRIPT", SIGNUP_SCRIPT],
      ["VERIFY_SCRIPT", VERIFY_SCRIPT],
      ["EYE_SCRIPT", EYE_SCRIPT],
    ] as const) {
      for (const pattern of forbidden) {
        expect(script, `${name} forbidden pattern ${pattern}`).not.toMatch(pattern);
      }
    }
  });

  it("SIGNUP_SCRIPT has no timers at all; VERIFY_SCRIPT has exactly one setInterval (the resend countdown) and no setTimeout", () => {
    expect(SIGNUP_SCRIPT).not.toContain("setTimeout");
    expect(SIGNUP_SCRIPT).not.toContain("setInterval");
    expect(SIGNUP_SCRIPT).not.toContain("clearInterval");
    expect(VERIFY_SCRIPT).not.toContain("setTimeout");
    expect((VERIFY_SCRIPT.match(/setInterval\(/g) ?? []).length).toBe(1);
    expect((VERIFY_SCRIPT.match(/clearInterval\(/g) ?? []).length).toBe(1);
  });

  it("all three are plain ES5-style scripts (no arrow functions, let/const, classes, optional chaining)", () => {
    for (const [name, script] of [
      ["SIGNUP_SCRIPT", SIGNUP_SCRIPT],
      ["VERIFY_SCRIPT", VERIFY_SCRIPT],
      ["EYE_SCRIPT", EYE_SCRIPT],
    ] as const) {
      expect(script, name).not.toMatch(/=>/);
      expect(script, name).not.toMatch(/\b(const|let)\s/);
      expect(script, name).not.toMatch(/\bclass\s/);
      expect(script, name).not.toMatch(/\?\./);
    }
  });

  it("writes only through textContent (never HTML strings)", () => {
    expect(SIGNUP_SCRIPT).toContain("textContent");
    expect(VERIFY_SCRIPT).toContain("textContent");
  });
});

describe("eye toggle (auth-mockup-v2) in SIGNUP_SCRIPT and EYE_SCRIPT", () => {
  it("both wire [data-pw-toggle]: flip type, aria-label and data-shown — no innerHTML, no timers", () => {
    for (const [name, script] of [
      ["SIGNUP_SCRIPT", SIGNUP_SCRIPT],
      ["EYE_SCRIPT", EYE_SCRIPT],
    ] as const) {
      expect(script, name).toContain('querySelectorAll("[data-pw-toggle]")');
      expect(script, name).toContain('button.getAttribute("data-pw-toggle")');
      expect(script, name).toContain('input.type = show ? "text" : "password"');
      expect(script, name).toContain('button.setAttribute("data-shown", "true")');
      expect(script, name).toContain('button.removeAttribute("data-shown")');
      expect(script, name).toContain('button.setAttribute("aria-label", show ? "Hide password" : "Show password")');
      expect(script, name).toContain('button.removeAttribute("hidden")');
      expect(script, name).not.toContain("innerHTML");
      expect(script, name).not.toContain("setTimeout");
      expect(script, name).not.toContain("setInterval");
    }
  });

  it("SIGNUP_SCRIPT still targets the signup form and carries no dialog/step logic", () => {
    expect(SIGNUP_SCRIPT).toContain('document.querySelector("[data-signup-form]")');
    expect(SIGNUP_SCRIPT).not.toContain("showModal");
    expect(EYE_SCRIPT).toContain('document.querySelectorAll("[data-pw-toggle]")');
    expect(EYE_SCRIPT).not.toContain("data-signup-form");
  });
});

describe("SIGNUP_SCRIPT behaviour markers (Step 1)", () => {
  it("embeds the exact canonical Step-1 validation messages (client/server parity)", () => {
    for (const [key, message] of Object.entries(SIGNUP_CLIENT_MESSAGES)) {
      expect(message.length, key).toBeGreaterThan(5);
      expect(SIGNUP_SCRIPT, key).toContain(JSON.stringify(message).slice(1, -1));
    }
  });

  it("implements inline validation before the native POST (no step navigation, no dialog, no name slot)", () => {
    expect(SIGNUP_SCRIPT).toContain('document.querySelector("[data-signup-form]")');
    expect(SIGNUP_SCRIPT).toContain("form.noValidate = true");
    expect(SIGNUP_SCRIPT).toContain('form.setAttribute("data-enhanced", "true")');
    expect(SIGNUP_SCRIPT).toContain('setAttribute("aria-invalid", "true")');
    expect(SIGNUP_SCRIPT).toContain("event.preventDefault()");
    expect(SIGNUP_SCRIPT).toContain("invalid.focus()");
    expect(SIGNUP_SCRIPT).not.toContain("showModal");
    expect(SIGNUP_SCRIPT).not.toContain("data-step-next");
    expect(SIGNUP_SCRIPT).not.toContain("[data-terms-name]");
  });

  it("keeps the email and username syntax rules identical to the server", () => {
    expect(SIGNUP_SCRIPT).toContain("/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/");
    expect(SIGNUP_SCRIPT).toContain("/^[A-Za-z0-9_]{3,30}$/");
  });
});

describe("VERIFY_SCRIPT behaviour markers (Step 2 + Step 3)", () => {
  it("embeds the exact canonical verification validation messages (client/server parity)", () => {
    for (const [key, message] of Object.entries(VERIFY_CLIENT_MESSAGES)) {
      expect(message.length, key).toBeGreaterThan(5);
      expect(VERIFY_SCRIPT, key).toContain(JSON.stringify(message).slice(1, -1));
    }
  });

  it("implements Step 2 → Step 3 navigation, validation, terms gating, progress and the dialog", () => {
    expect(VERIFY_SCRIPT).toContain('document.querySelector("[data-verify-form]")');
    expect(VERIFY_SCRIPT).toContain("form.noValidate = true");
    expect(VERIFY_SCRIPT).toContain('form.setAttribute("data-enhanced", "true")');
    expect(VERIFY_SCRIPT).toContain('"aria-label", "Step " + stepNumber + " of 3"');
    expect(VERIFY_SCRIPT).toContain('"aria-valuenow", String(stepNumber)');
    expect(VERIFY_SCRIPT).toContain('setAttribute("aria-invalid", "true")');
    expect(VERIFY_SCRIPT).toContain("submitButton.disabled = !termsInput.checked");
    expect(VERIFY_SCRIPT).toContain("showModal");
    expect(VERIFY_SCRIPT).toContain("dialog.close()");
    expect(VERIFY_SCRIPT).toContain('addEventListener("close"');
    expect(VERIFY_SCRIPT).toContain("triggers[0].focus()");
    expect(VERIFY_SCRIPT).toContain("event.preventDefault()");
    expect(VERIFY_SCRIPT).toContain('event.target === dialog');
    expect(VERIFY_SCRIPT).toContain("showStep(2, false)");
    expect(VERIFY_SCRIPT).toContain("showStep(current + 1, true)");
    expect(VERIFY_SCRIPT).toContain("showStep(current - 1, true)");
  });

  it("implements the 60 s Resend-code cooldown countdown and lets the resend POST pass through natively", () => {
    expect(VERIFY_SCRIPT).toContain('form.getAttribute("data-resend-cooldown")');
    expect(VERIFY_SCRIPT).toContain('resendLabel.textContent = "Resend code (" + remaining + "s)"');
    expect(VERIFY_SCRIPT).toContain('resendLabel.textContent = "Resend code"');
    expect(VERIFY_SCRIPT).toContain("resendButton.disabled = true");
    expect(VERIFY_SCRIPT).toContain("resendButton.disabled = false");
    expect(VERIFY_SCRIPT).toContain("resendClicked = true");
    expect(VERIFY_SCRIPT).toContain("if (resendClicked)");
  });

  it("keeps the code and phone syntax rules identical to the server", () => {
    expect(VERIFY_SCRIPT).toContain("/^[0-9]{6}$/");
    expect(VERIFY_SCRIPT).toContain("/^[0-9+()\\-.\\s]{5,40}$/");
    expect(VERIFY_SCRIPT).toContain("digits.length >= 5 && digits.length <= 20");
  });
});

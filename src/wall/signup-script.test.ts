// SIGNUP_SCRIPT invariants: pinned CSP hash, canonical validation messages,
// forbidden-token hygiene and progressive-enhancement markers
// (OpenSpec signup-three-steps SIGNUP-R2, SIGNUP-R5).

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { SIGNUP_CLIENT_MESSAGES } from "./auth-pages";
import { SIGNUP_SCRIPT, SIGNUP_SCRIPT_HASH } from "./signup-script";

function sha256Base64(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("base64");
}

describe("signup script hash and CSP", () => {
  it("pins SIGNUP_SCRIPT_HASH to the base64 SHA-256 of the exact script", () => {
    expect(sha256Base64(SIGNUP_SCRIPT)).toBe(SIGNUP_SCRIPT_HASH);
    expect(SIGNUP_SCRIPT_HASH).toBe("MoTUfSFrB7+vtlxM2hkGuGItI9cXgWmjA3v+Qwp8dkI=");
  });

  it("is served in its own hash beside the shell hash (never unsafe-inline)", async () => {
    const { v50Csp, SHELL_SCRIPT_HASH } = await import("../shell/script-hash");
    const csp = v50Csp([SIGNUP_SCRIPT_HASH], { imgPublicMedia: true });
    expect(csp).toContain(
      `script-src 'sha256-${SHELL_SCRIPT_HASH}' 'sha256-${SIGNUP_SCRIPT_HASH}'`,
    );
    expect(csp.match(/sha256-/g)).toHaveLength(2);
    expect(csp).toContain("img-src 'self' https://public-media.essexfr.org");
    expect(csp.split("script-src")[1]?.split(";")[0] ?? "").not.toContain("unsafe-inline");
    expect(csp).not.toContain("connect-src");
  });
});

describe("signup script hygiene", () => {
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
    /setTimeout/,
    /setInterval/,
    /requestAnimationFrame/,
    /console\./,
    /<\/script>/,
    /\$\{/,
    /`/,
  ];

  it("contains no forbidden tokens (no HTML injection, storage, network, timers, console)", () => {
    for (const pattern of forbidden) {
      expect(SIGNUP_SCRIPT, `forbidden pattern ${pattern}`).not.toMatch(pattern);
    }
  });

  it("writes the dynamic name with textContent only", () => {
    expect(SIGNUP_SCRIPT).toContain('nameSlot.textContent =');
    expect(SIGNUP_SCRIPT).toContain('[data-terms-name]');
    expect(SIGNUP_SCRIPT).toContain('"your full name"');
    expect(SIGNUP_SCRIPT).toContain("textContent");
  });

  it("is plain ES5-style script (no arrow functions, let/const, classes, optional chaining)", () => {
    expect(SIGNUP_SCRIPT).not.toMatch(/=>/);
    expect(SIGNUP_SCRIPT).not.toMatch(/\b(const|let)\s/);
    expect(SIGNUP_SCRIPT).not.toMatch(/\bclass\s/);
    expect(SIGNUP_SCRIPT).not.toMatch(/\?\./);
  });
});

describe("signup script behaviour markers", () => {
  it("embeds the exact canonical validation messages (client/server parity)", () => {
    for (const [key, message] of Object.entries(SIGNUP_CLIENT_MESSAGES)) {
      expect(message.length, key).toBeGreaterThan(5);
      expect(SIGNUP_SCRIPT, key).toContain(JSON.stringify(message).slice(1, -1));
    }
  });

  it("implements step navigation, validation, terms gating, progress and the dialog", () => {
    expect(SIGNUP_SCRIPT).toContain("form.noValidate = true");
    expect(SIGNUP_SCRIPT).toContain('form.setAttribute("data-enhanced", "true")');
    expect(SIGNUP_SCRIPT).toContain('"aria-label", "Step " + stepNumber + " of 3"');
    expect(SIGNUP_SCRIPT).toContain('"aria-valuenow", String(stepNumber)');
    expect(SIGNUP_SCRIPT).toContain('setAttribute("aria-invalid", "true")');
    expect(SIGNUP_SCRIPT).toContain("submitButton.disabled = !termsInput.checked");
    expect(SIGNUP_SCRIPT).toContain("showModal");
    expect(SIGNUP_SCRIPT).toContain("dialog.close()");
    expect(SIGNUP_SCRIPT).toContain('addEventListener("close"');
    expect(SIGNUP_SCRIPT).toContain("triggers[0].focus()");
    expect(SIGNUP_SCRIPT).toContain("event.preventDefault()");
    expect(SIGNUP_SCRIPT).toContain('event.target === dialog');
  });

  it("keeps the email syntax rule identical to the server", () => {
    expect(SIGNUP_SCRIPT).toContain("/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/");
  });
});

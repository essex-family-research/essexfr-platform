/**
 * MENUBAR_SCRIPT invariants: CSP hash pin, ES5-only syntax, forbidden-token
 * hygiene (same list as the shell script contract), no timers, and the
 * required behaviour markers of the v11 menubar (hover/click mega, burger,
 * body.mb-open blur class, aria-expanded sync, Escape/outside close).
 */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MENUBAR_SCRIPT, MENUBAR_SCRIPT_HASH } from "./menubar-script";
import { cspHeaderHashes, SHELL_SCRIPT_HASH, v50Csp } from "./script-hash";

function sha256Base64(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("base64");
}

describe("MENUBAR_SCRIPT hash and CSP", () => {
  it("pins MENUBAR_SCRIPT_HASH to the base64 SHA-256 of the exact script", () => {
    expect(sha256Base64(MENUBAR_SCRIPT)).toBe(MENUBAR_SCRIPT_HASH);
  });

  it("v50Csp always lists the shell hash then the menubar hash", () => {
    expect(v50Csp()).toBe(
      cspHeaderHashes([SHELL_SCRIPT_HASH, MENUBAR_SCRIPT_HASH]),
    );
    expect(v50Csp().match(/sha256-/g)).toHaveLength(2);
  });
});

describe("MENUBAR_SCRIPT hygiene", () => {
  const forbidden: RegExp[] = [
    /setInterval/,
    /setTimeout/,
    /(^|[^A-Za-z0-9_$])eval([^A-Za-z0-9_$]|$)/,
    /innerHTML/,
    /outerHTML/,
    /insertAdjacentHTML/,
    /fetch\s*\(/,
    /XMLHttpRequest/,
    /location\.hash/,
    /hashchange/,
    /localStorage/,
    /sessionStorage/,
    /requestAnimationFrame/,
    /console\./,
    /<\/script>/,
  ];

  it("contains no forbidden tokens", () => {
    for (const pattern of forbidden) {
      expect(MENUBAR_SCRIPT, `forbidden pattern ${pattern}`).not.toMatch(pattern);
    }
  });

  it("is ES5-only (var/function, no arrows, const, let or backticks)", () => {
    expect(MENUBAR_SCRIPT).not.toMatch(/=>/);
    expect(MENUBAR_SCRIPT).not.toMatch(/\bconst\s/);
    expect(MENUBAR_SCRIPT).not.toMatch(/\blet\s/);
    expect(MENUBAR_SCRIPT).not.toMatch(/`/);
  });

  it("carries no fake-alert, mock notification or sample-person content", () => {
    for (const token of ["New match", "Strong match", "Patricia", "researchers found", "notifications", "bell", "badge", "Benjamin"]) {
      expect(MENUBAR_SCRIPT, `token ${token}`).not.toContain(token);
    }
  });
});

describe("MENUBAR_SCRIPT behaviour markers", () => {
  const markers = [
    'getElementById("mb-top")',
    "[data-mb-menu]",
    "[data-mb-panel]",
    "[data-mb-burger]",
    'getElementById("mb-panel")',
    'classList.add("mb-open")',
    'classList.remove("mb-open")',
    'setAttribute("aria-expanded"',
    '"(hover: hover)"',
    "Escape",
    "focusout",
    "mouseleave",
    "closeMegas",
    "closeBurger",
    "DESKTOP_MIN_WIDTH = 768",
    "addEventListener",
  ];

  it("mentions every marker the v11 contract requires", () => {
    for (const marker of markers) {
      expect(MENUBAR_SCRIPT, `marker ${marker}`).toContain(marker);
    }
  });

  it("wires nothing before the header exists (safe on pages without a menubar)", () => {
    expect(MENUBAR_SCRIPT).toContain('if (!header) return;');
  });
});

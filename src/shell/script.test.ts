/**
 * SHELL_SCRIPT invariants (contract §shell-script.ts / §script-hash.ts):
 * CSP hash equality, exact header strings, forbidden-token hygiene, allowed
 * setTimeout delay only (5200 toast auto-hide; menubar behaviour is owned by
 * the canonical MENUBAR_SCRIPT), required behaviour markers and no
 * fake-alert content.
 *
 * This suite depends only on shell-script.ts + script-hash.ts, so it runs in
 * the W1b worktree before nav.ts / overlays.ts / shell-css.ts (W1a) land.
 */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MENUBAR_SCRIPT, MENUBAR_SCRIPT_HASH } from "./menubar-script";
import { SHELL_SCRIPT } from "./shell-script";
import {
  cspHeader,
  cspHeaderHashes,
  legacyCsp,
  LEGACY_CSP_HASH,
  SHELL_SCRIPT_HASH,
  v50Csp,
} from "./script-hash";

function sha256Base64(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("base64");
}

describe("script hash and CSP", () => {
  it("pins SHELL_SCRIPT_HASH to the base64 SHA-256 of the exact script", () => {
    expect(sha256Base64(SHELL_SCRIPT)).toBe(SHELL_SCRIPT_HASH);
  });

  it("pins MENUBAR_SCRIPT_HASH to the base64 SHA-256 of the exact menubar script", () => {
    expect(sha256Base64(MENUBAR_SCRIPT)).toBe(MENUBAR_SCRIPT_HASH);
  });

  it("keeps the frozen Phase 1 legacy hash", () => {
    expect(LEGACY_CSP_HASH).toBe("LuVRGmJs5/sUJqUt/rgc0ypG8BOORAkgtJ1VCzMgi28=");
  });

  it("builds the exact CSP header", () => {
    expect(cspHeader("abc123")).toBe(
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-abc123'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    );
  });

  it("v50Csp and legacyCsp use their respective hashes", () => {
    expect(v50Csp()).toBe(cspHeaderHashes([SHELL_SCRIPT_HASH, MENUBAR_SCRIPT_HASH]));
    expect(legacyCsp()).toBe(cspHeader(LEGACY_CSP_HASH));
    expect(v50Csp()).toContain(
      `script-src 'sha256-${SHELL_SCRIPT_HASH}' 'sha256-${MENUBAR_SCRIPT_HASH}'`,
    );
    expect(legacyCsp()).toContain(`script-src 'sha256-${LEGACY_CSP_HASH}'`);
    expect(v50Csp()).not.toContain(LEGACY_CSP_HASH);
  });

  it("pins GUEST_SCRIPT_HASH to the base64 SHA-256 of GUEST_SCRIPT (the ONE Discover client script)", async () => {
    // discover-sync: GUEST_SCRIPT serves guest AND signed-in /community
    // (the old burgundy DISCOVER_SCRIPT is gone).
    const { GUEST_SCRIPT, GUEST_SCRIPT_HASH } = await import("../community/guest-script");
    expect(sha256Base64(GUEST_SCRIPT)).toBe(GUEST_SCRIPT_HASH);
  });

  it("v50Csp([hash]) lists shell + menubar + extra hashes while v50Csp() stays base two-hash", async () => {
    const { GUEST_SCRIPT_HASH } = await import("../community/guest-script");
    const three = v50Csp([GUEST_SCRIPT_HASH]);
    expect(three).toBe(
      cspHeaderHashes([SHELL_SCRIPT_HASH, MENUBAR_SCRIPT_HASH, GUEST_SCRIPT_HASH]),
    );
    expect(three).toContain(
      `script-src 'sha256-${SHELL_SCRIPT_HASH}' 'sha256-${MENUBAR_SCRIPT_HASH}' 'sha256-${GUEST_SCRIPT_HASH}'`,
    );
    expect(three.split("script-src")[1]?.match(/sha256-/g)).toHaveLength(3);
    // The no-arg form is byte-identical to the shell + menubar header.
    expect(v50Csp()).toBe(cspHeaderHashes([SHELL_SCRIPT_HASH, MENUBAR_SCRIPT_HASH]));
    expect(v50Csp().split("script-src")[1]?.match(/sha256-/g)).toHaveLength(2);
    expect(v50Csp()).not.toContain(GUEST_SCRIPT_HASH);
  });

  it("signup-three-steps: signup script hash lists beside the shell hash on /wall/signup only", async () => {
    const { SIGNUP_SCRIPT, SIGNUP_SCRIPT_HASH } = await import("../wall/signup-script");
    expect(sha256Base64(SIGNUP_SCRIPT)).toBe(SIGNUP_SCRIPT_HASH);
    const signup = v50Csp([SIGNUP_SCRIPT_HASH], { imgPublicMedia: true });
    expect(signup).toBe(
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-" +
        SHELL_SCRIPT_HASH +
        "' 'sha256-" +
        MENUBAR_SCRIPT_HASH +
        "' 'sha256-" +
        SIGNUP_SCRIPT_HASH +
        "'; img-src 'self' https://public-media.essexfr.org; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    );
    expect(signup.match(/sha256-/g)).toHaveLength(3);
    expect(signup.split("script-src")[1]?.split(";")[0] ?? "").not.toContain("unsafe-inline");
    // defaults and the login/forgot auth CSP stay shell + menubar two-hash
    expect(v50Csp()).toBe(cspHeaderHashes([SHELL_SCRIPT_HASH, MENUBAR_SCRIPT_HASH]));
    expect(v50Csp([], { imgPublicMedia: true }).match(/sha256-/g)).toHaveLength(2);
  });

  it("add-auth-pages: imgPublicMedia widens img-src on auth pages only; defaults stay byte-identical", () => {
    const auth = v50Csp([], { imgPublicMedia: true });
    expect(auth).toBe(
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-" +
        SHELL_SCRIPT_HASH +
        "' 'sha256-" +
        MENUBAR_SCRIPT_HASH +
        "'; img-src 'self' https://public-media.essexfr.org; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    );
    // shell + menubar hashes only, no connect-src, no other change
    expect(auth.match(/sha256-/g)).toHaveLength(2);
    expect(auth).not.toContain("connect-src");
    expect(auth).not.toContain("unsafe-inline' ;");
    // the option is opt-in: every existing form is unchanged
    expect(v50Csp()).toBe(cspHeaderHashes([SHELL_SCRIPT_HASH, MENUBAR_SCRIPT_HASH]));
    expect(v50Csp()).not.toContain("public-media.essexfr.org");
    expect(v50Csp([], { connectSelf: true })).not.toContain("public-media.essexfr.org");
    expect(legacyCsp()).not.toContain("public-media.essexfr.org");
    expect(cspHeader("abc123")).toContain("; img-src 'self'; ");
    expect(cspHeaderHashes(["abc123"], { imgPublicMedia: true })).toContain(
      "; img-src 'self' https://public-media.essexfr.org; ",
    );
  });
});

describe("script hygiene", () => {
  const forbidden: RegExp[] = [
    /setInterval/,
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
      expect(SHELL_SCRIPT, `forbidden pattern ${pattern}`).not.toMatch(pattern);
    }
  });

  it("uses setTimeout only for the 5200 ms toast auto-hide", () => {
    const calls = [...SHELL_SCRIPT.matchAll(/setTimeout\(([^)]*)\)/g)].map(
      (match) => match[1],
    );
    // Every setTimeout call must be the simple `fn, <literal delay>` shape so
    // the delay audit below sees them all (no nested parens in the call).
    expect(calls).toHaveLength((SHELL_SCRIPT.match(/setTimeout\(/g) ?? []).length);
    expect(calls.length).toBeGreaterThan(0);
    const delays = calls.map((args) => {
      const match = /^\s*[A-Za-z_$][\w$]*\s*,\s*(\d+)\s*$/.exec(args);
      expect(match, `unexpected setTimeout call: setTimeout(${args})`).not.toBeNull();
      return Number(match?.[1]);
    });
    expect(new Set(delays)).toEqual(new Set([5200]));
  });

  it("is ES5-only (var/function, no arrows, const, let or backticks)", () => {
    expect(SHELL_SCRIPT).not.toMatch(/=>/);
    expect(SHELL_SCRIPT).not.toMatch(/\bconst\s/);
    expect(SHELL_SCRIPT).not.toMatch(/\blet\s/);
    expect(SHELL_SCRIPT).not.toMatch(/`/);
  });

  it("carries no fake-alert or mock notification content", () => {
    for (const token of [
      "New match",
      "Strong match",
      "Patricia",
      "researchers found",
      "notifications",
      "bell",
      "badge",
    ]) {
      expect(SHELL_SCRIPT, `token ${token}`).not.toContain(token);
    }
  });
});

describe("required behaviour markers", () => {
  const markers = [
    "data-menu-root",
    "data-toast-region",
    "data-toast-demo",
    "data-menu-toggle",
    '[role="menu"]',
    '[role="menuitem"]',
    "Escape",
    "ArrowDown",
    "ArrowUp",
    "Home",
    "End",
    "aria-expanded",
    "5200",
    "Dismiss",
    ".focus()",
    "closeAllMenus",
    "textContent",
    "createElementNS",
  ];

  it("mentions every marker the contract requires", () => {
    for (const marker of markers) {
      expect(SHELL_SCRIPT, `marker ${marker}`).toContain(marker);
    }
  });

  it("wires only the platform dropdown + toast sections and builds toasts without HTML strings", () => {
    expect(SHELL_SCRIPT).toContain("wireMenus()");
    expect(SHELL_SCRIPT).toContain("wireToast()");
    // menubar/mobile-panel behaviour is owned by the canonical MENUBAR_SCRIPT
    expect(SHELL_SCRIPT).not.toContain("wireBurger");
    expect(SHELL_SCRIPT).not.toContain("wireMega");
    expect(SHELL_SCRIPT).not.toContain("data-mega-button");
    expect(SHELL_SCRIPT).not.toContain("mobile-menu");
    // Toast DOM is built with createElement + textContent only.
    expect(SHELL_SCRIPT).toContain('setAttribute("aria-label", "Dismiss")');
    expect(SHELL_SCRIPT).toContain('type", "button"');
    expect(SHELL_SCRIPT).not.toMatch(/\.innerHTML|outerHTML|insertAdjacent/);
  });
});

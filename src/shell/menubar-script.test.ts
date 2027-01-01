/**
 * MENUBAR_SCRIPT contract: the platform inlines the canonical Shared Design
 * System behaviour (pinned `menubar-behaviour.mjs` via the Worker adapter) —
 * CSP hash pin, hygiene, and the canonical interaction markers (hover/click
 * menus, outside click, Escape returning focus, inert closed panels, mobile
 * panel, `menu-open` page-behind hook, real-session hook). No platform-local
 * second menubar script exists.
 */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { menubarScript } from "../generated/design-system/adapters/worker.mjs";
import { MENUBAR_SCRIPT, MENUBAR_SCRIPT_HASH } from "./menubar-script";
import { cspHeaderHashes, SHELL_SCRIPT_HASH, v50Csp } from "./script-hash";

function sha256Base64(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("base64");
}

describe("MENUBAR_SCRIPT is the canonical generated behaviour", () => {
  it("re-exports the pinned canonical script verbatim", () => {
    expect(MENUBAR_SCRIPT).toBe(menubarScript);
    expect(MENUBAR_SCRIPT).toContain("document.querySelector('[data-menubar]')");
  });

  it("pins MENUBAR_SCRIPT_HASH to the base64 SHA-256 of the exact script", () => {
    expect(sha256Base64(MENUBAR_SCRIPT)).toBe(MENUBAR_SCRIPT_HASH);
  });

  it("the platform no longer ships a local menubar behaviour implementation", () => {
    const source = readFileSync("src/shell/menubar-script.ts", "utf8");
    expect(source).toContain("../generated/design-system/adapters/worker.mjs");
    expect(source).toContain("menubarScript");
    // the retired local script's selectors/classes are gone
    for (const legacy of ["mb-top", "data-mb-menu", "mb-open", "mb-panel", "closeMegas"]) {
      expect(source, legacy).not.toContain(legacy);
    }
  });

  it("v50Csp lists the shell hash then the canonical menubar hash", () => {
    expect(v50Csp()).toBe(cspHeaderHashes([SHELL_SCRIPT_HASH, MENUBAR_SCRIPT_HASH]));
    expect(v50Csp().match(/sha256-/g)).toHaveLength(2);
  });
});

describe("MENUBAR_SCRIPT hygiene", () => {
  const forbidden: RegExp[] = [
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

  it("carries no fake-alert, mock notification or sample-person content", () => {
    for (const token of [
      "New match",
      "Strong match",
      "Patricia",
      "researchers found",
      "Benjamin Wood",
      "bjmw123",
    ]) {
      expect(MENUBAR_SCRIPT, `token ${token}`).not.toContain(token);
    }
  });
});

describe("MENUBAR_SCRIPT canonical behaviour markers", () => {
  const markers = [
    "document.querySelector('[data-menubar]')",
    "document.getElementById('mega-' + name)",
    "header.querySelector('[data-menu=\"' + name + '\"]')",
    "removeAttribute('inert')",
    "setAttribute('inert', '')",
    "aria-expanded",
    "matchMedia('(hover: hover)')",
    "Escape",
    "e.preventDefault()",
    "t.focus()",
    "document.body.classList.add('menu-open')",
    "document.body.classList.remove('menu-open')",
    "essexfr:session",
    "MutationObserver",
    "data-menubar-session",
    "applySession",
    "closeAll",
    "openMenu",
    "resize",
  ];

  it("mentions every marker the canonical interaction contract requires", () => {
    for (const marker of markers) {
      expect(MENUBAR_SCRIPT, `marker ${marker}`).toContain(marker);
    }
  });

  it("wires nothing before the header exists and never fakes a session probe", () => {
    expect(MENUBAR_SCRIPT).toContain("if (!header) return");
    expect(MENUBAR_SCRIPT).not.toMatch(/fetch\s*\(/);
    expect(MENUBAR_SCRIPT).toContain("sessionFromAttribute");
  });

  it("keeps the hover/click toggle contract: mobile panel is click-only, other menus open on hover", () => {
    expect(MENUBAR_SCRIPT).toContain("if (name === 'mobile') return");
    expect(MENUBAR_SCRIPT).toContain("btn.addEventListener('mouseenter'");
    expect(MENUBAR_SCRIPT).toContain("btn.addEventListener('click'");
    expect(MENUBAR_SCRIPT).toContain("openName === name");
  });
});

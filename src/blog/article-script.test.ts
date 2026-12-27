// BLOG_SCRIPT invariants (blog article popovers + related rotation,
// brief §2/§3/§4): the shipped hash must be the base64 SHA-256 of the exact
// script bytes, and the script must stay inside the same hygiene envelope as
// GUEST_SCRIPT (no HTML injection sinks, no eval, no storage, no fetch, no
// console) — the article route serves it via v50Csp([BLOG_SCRIPT_HASH]).

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { BLOG_SCRIPT, BLOG_SCRIPT_HASH } from "./article-script";

function sha256Base64(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("base64");
}

describe("blog script hash", () => {
  it("pins BLOG_SCRIPT_HASH to the base64 SHA-256 of the exact script", () => {
    expect(sha256Base64(BLOG_SCRIPT)).toBe(BLOG_SCRIPT_HASH);
    expect(BLOG_SCRIPT_HASH.length).toBe(44);
  });

  it("is a plain template literal body: no backslashes, backticks or template placeholders", () => {
    expect(BLOG_SCRIPT).not.toContain("\\");
    expect(BLOG_SCRIPT).not.toContain("`");
    expect(BLOG_SCRIPT).not.toContain("${");
  });
});

describe("blog script hygiene", () => {
  const forbidden: ReadonlyArray<[string, RegExp]> = [
    ["innerHTML", /innerHTML/],
    ["outerHTML", /outerHTML/],
    ["insertAdjacentHTML", /insertAdjacentHTML/],
    ["document.write", /document\.write/],
    ["eval", /(^|[^A-Za-z0-9_$])eval([^A-Za-z0-9_$]|$)/],
    ["Function(", /(^|[^A-Za-z0-9_$])Function\s*\(/],
    ["XMLHttpRequest", /XMLHttpRequest/],
    ["fetch", /(^|[^A-Za-z0-9_.])fetch\s*\(/],
    ["location.hash", /location\.hash/],
    ["hashchange", /hashchange/],
    ["console.", /console\./],
    ["localStorage", /localStorage/],
    ["sessionStorage", /sessionStorage/],
    ["document.cookie", /document\.cookie/],
    ["closing script tag", /<\/script>/],
    ["template interpolation", /\$\{/],
    ["unsafe-inline", /unsafe-inline/],
  ];

  it("contains no forbidden tokens", () => {
    for (const [label, pattern] of forbidden) {
      expect(BLOG_SCRIPT, `forbidden pattern ${label}`).not.toMatch(pattern);
    }
  });

  it("marks <html> with js before DOMContentLoaded and drops it if init throws", () => {
    const jsIndex = BLOG_SCRIPT.indexOf('root.className = root.className ? root.className + " js" : "js"');
    const readyIndex = BLOG_SCRIPT.indexOf("ready(function () {");
    expect(jsIndex).toBeGreaterThan(0);
    expect(jsIndex).toBeLessThan(readyIndex);
    expect(BLOG_SCRIPT).toContain('.replace(" js ", " ")');
  });

  it("wires figure popovers, term popovers and related rotation", () => {
    expect(BLOG_SCRIPT).toContain('querySelectorAll(".fig")');
    expect(BLOG_SCRIPT).toContain('querySelectorAll(".tm")');
    expect(BLOG_SCRIPT).toContain('querySelector("[data-related]")');
    expect(BLOG_SCRIPT).toContain('removeAttribute("hidden")');
    expect(BLOG_SCRIPT).toContain('setAttribute("aria-expanded", "true")');
    expect(BLOG_SCRIPT).toContain('event.key !== "Escape"');
    expect(BLOG_SCRIPT).toContain('"(hover: hover) and (pointer: fine)"');
    expect(BLOG_SCRIPT).toContain('"(prefers-reduced-motion: reduce)"');
    expect(BLOG_SCRIPT).toContain("document.hidden");
  });

  it("uses the agreed timers only: 300 ms term-leave grace, 5 s related step", () => {
    // Named delay constants (no stray literal delays elsewhere).
    expect(BLOG_SCRIPT).toContain("var TERM_GRACE = 300;");
    expect(BLOG_SCRIPT).toContain("}, TERM_GRACE);");
    expect(BLOG_SCRIPT).toContain("var STEP_MS = 5000;");
    expect(BLOG_SCRIPT).toContain("}, STEP_MS);");
    // The focusout flush runs on the next tick (0 ms).
    expect(BLOG_SCRIPT).toContain("}, 0);");
    // The rotation interval uses the named constant (no magic numbers).
    expect([...BLOG_SCRIPT.matchAll(/setInterval\s*\([^,]+,\s*(\d+)\s*\)/g)]).toEqual([]);
    expect(BLOG_SCRIPT).toContain("clearInterval");
    expect(BLOG_SCRIPT).toContain("clearTimeout");
  });

  it("pauses the related rotation on hover, touch and hidden tab", () => {
    expect(BLOG_SCRIPT).toContain('addEventListener("mouseenter", function () {');
    expect(BLOG_SCRIPT).toContain('addEventListener("mouseleave", function () {');
    expect(BLOG_SCRIPT).toContain('"touchstart"');
    expect(BLOG_SCRIPT).toContain("visibilitychange");
    // Exactly one visibilitychange listener in this script.
    expect([...BLOG_SCRIPT.matchAll(/addEventListener\("visibilitychange"/g)].length).toBe(1);
  });
});

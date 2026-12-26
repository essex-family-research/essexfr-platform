// DISCOVER_SCRIPT invariants (V50-02 design §4.5 directives): the shipped
// hash must be the base64 SHA-256 of the exact script bytes, and the script
// must stay inside the agreed hygiene envelope (no HTML injection sinks, no
// timers other than the 250 ms search debounce, one storage key, fetch only
// against the public discover proxy).

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { DISCOVER_SCRIPT, DISCOVER_SCRIPT_HASH } from "./discover-script";

function sha256Base64(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("base64");
}

describe("discover script hash", () => {
  it("pins DISCOVER_SCRIPT_HASH to the base64 SHA-256 of the exact script", () => {
    expect(sha256Base64(DISCOVER_SCRIPT)).toBe(DISCOVER_SCRIPT_HASH);
  });
});

describe("discover script hygiene (V502-R13)", () => {
  const forbidden: ReadonlyArray<[string, RegExp]> = [
    ["innerHTML", /innerHTML/],
    ["outerHTML", /outerHTML/],
    ["insertAdjacentHTML", /insertAdjacentHTML/],
    ["eval", /(^|[^A-Za-z0-9_$])eval([^A-Za-z0-9_$]|$)/],
    ["Function(", /(^|[^A-Za-z0-9_$])Function\s*\(/],
    ["setInterval", /setInterval/],
    ["requestAnimationFrame", /requestAnimationFrame/],
    ["XMLHttpRequest", /XMLHttpRequest/],
    ["location.hash", /location\.hash/],
    ["hashchange", /hashchange/],
    ["console.", /console\./],
    ["closing script tag", /<\/script>/],
    ["template interpolation", /\$\{/],
  ];

  it("contains no forbidden tokens", () => {
    for (const [label, pattern] of forbidden) {
      expect(DISCOVER_SCRIPT, `forbidden pattern ${label}`).not.toMatch(pattern);
    }
  });

  it("uses only the 250 ms debounce delay", () => {
    const delays = [...DISCOVER_SCRIPT.matchAll(/setTimeout\s*\([^,]+,\s*(\d+)/g)].map(
      (match) => Number(match[1]),
    );
    expect(delays.length).toBeGreaterThan(0);
    expect([...new Set(delays)]).toEqual([250]);
  });

  it("fetches only the public discover proxy with the in-flight abort signal", () => {
    const urls = [...DISCOVER_SCRIPT.matchAll(/fetch\s*\(\s*"([^"]*)"/g)].map((match) => match[1]);
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) expect(url.startsWith("/api/public/discover")).toBe(true);
    expect(DISCOVER_SCRIPT).toContain("AbortController");
    expect(DISCOVER_SCRIPT).toContain("signal");
    expect(DISCOVER_SCRIPT).toContain('credentials: "omit"');
  });

  it("persists only the view preference key", () => {
    expect(DISCOVER_SCRIPT).toContain('var VIEW_KEY = "essexfr.discover.view"');
    expect(DISCOVER_SCRIPT).toContain("window.localStorage.getItem(VIEW_KEY)");
    expect(DISCOVER_SCRIPT).toContain("window.localStorage.setItem(VIEW_KEY");
    // Every storage call goes through VIEW_KEY — no other key ever appears.
    const calls = [...DISCOVER_SCRIPT.matchAll(/localStorage\.\w+\(([^,)]*)/g)].map((match) =>
      match[1].trim(),
    );
    expect(calls.length).toBeGreaterThan(0);
    expect([...new Set(calls)]).toEqual(["VIEW_KEY"]);
    expect(DISCOVER_SCRIPT).not.toMatch(/sessionStorage/);
  });

  it("is one strict-mode IIFE with the expected behaviour markers", () => {
    expect(DISCOVER_SCRIPT.startsWith("(function () {")).toBe(true);
    expect(DISCOVER_SCRIPT).toContain('"use strict"');
    expect(DISCOVER_SCRIPT).toContain("history.replaceState");
    expect(DISCOVER_SCRIPT).toContain("aria-busy");
    expect(DISCOVER_SCRIPT).toContain("preventDefault");
  });
});

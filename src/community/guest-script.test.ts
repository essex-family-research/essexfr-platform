// GUEST_SCRIPT invariants (guest Discover /community, approved mockup
// 2026-12-26): the shipped hash must be the base64 SHA-256 of the exact
// script bytes, and the script must stay inside the agreed hygiene envelope
// (no HTML injection sinks, no eval, fetch only against the public discover
// proxy; storage limited to the ONE grid/list view key — brief gridlist
// 2026-12-28). The approved mockup explicitly asks for the typing-loop
// placeholder, IntersectionObserver scroll reveal and the 3.6 s slideshow
// interval — those three are allowed here and pinned below.

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { GUEST_SCRIPT, GUEST_SCRIPT_HASH } from "./guest-script";

function sha256Base64(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("base64");
}

describe("guest script hash", () => {
  it("pins GUEST_SCRIPT_HASH to the base64 SHA-256 of the exact script", () => {
    expect(sha256Base64(GUEST_SCRIPT)).toBe(GUEST_SCRIPT_HASH);
    expect(GUEST_SCRIPT_HASH.length).toBe(44);
  });

  it("is a plain template literal body: no backslashes, backticks or template placeholders", () => {
    expect(GUEST_SCRIPT).not.toContain("\\");
    expect(GUEST_SCRIPT).not.toContain("`");
    expect(GUEST_SCRIPT).not.toContain("${");
  });
});

describe("guest script hygiene", () => {
  const forbidden: ReadonlyArray<[string, RegExp]> = [
    ["innerHTML", /innerHTML/],
    ["outerHTML", /outerHTML/],
    ["insertAdjacentHTML", /insertAdjacentHTML/],
    ["document.write", /document\.write/],
    ["eval", /(^|[^A-Za-z0-9_$])eval([^A-Za-z0-9_$]|$)/],
    ["Function(", /(^|[^A-Za-z0-9_$])Function\s*\(/],
    ["XMLHttpRequest", /XMLHttpRequest/],
    ["location.hash", /location\.hash/],
    ["hashchange", /hashchange/],
    ["console.", /console\./],
    ["sessionStorage", /sessionStorage/],
    ["document.cookie", /document\.cookie/],
    ["closing script tag", /<\/script>/],
    ["template interpolation", /\$\{/],
    ["unsafe-inline", /unsafe-inline/],
  ];

  it("contains no forbidden tokens", () => {
    for (const [label, pattern] of forbidden) {
      expect(GUEST_SCRIPT, `forbidden pattern ${label}`).not.toMatch(pattern);
    }
  });

  // brief gridlist 2026-12-28: the pre-sync Discover remembered the view
  // choice in localStorage under `essexfr.discover.view` (no cookie) — the
  // restored toggle uses that exact mechanism, scoped to that one key, so
  // reloads keep grid/list for guests AND signed-in members.
  it("remembers the grid/list view in localStorage under the pre-sync key, and that key only", () => {
    expect(GUEST_SCRIPT).toContain('var VIEW_KEY = "essexfr.discover.view"');
    expect(GUEST_SCRIPT).toContain("window.localStorage.getItem(VIEW_KEY)");
    expect(GUEST_SCRIPT).toContain("window.localStorage.setItem(VIEW_KEY, view)");
    // Restoring the stored mode on load = what makes reload persistence real.
    expect(GUEST_SCRIPT).toContain("applyView(readStoredView())");
    // Exactly the two storage calls above — nothing else is ever read/written.
    const storageCalls = [...GUEST_SCRIPT.matchAll(/localStorage\.(\w+)\(([^)]*)\)/g)].map(
      (match) => `${match[1]}(${match[2]})`,
    );
    expect(storageCalls.sort()).toEqual(["getItem(VIEW_KEY)", "setItem(VIEW_KEY, view)"]);
    // Only "list" is stored/compared as a literal; "grid" is the default.
    expect(GUEST_SCRIPT).toContain('window.localStorage.getItem(VIEW_KEY) === "list" ? "list" : "grid"');
    // Cookies/session storage stay forbidden (the toggle is client-only).
    expect(GUEST_SCRIPT).not.toContain("document.cookie");
    // The toggle swaps the mode class + aria-pressed on BOTH buttons.
    expect(GUEST_SCRIPT).toContain('results.classList.add("g-view-" + view)');
    expect(GUEST_SCRIPT).toContain('buttons[i].setAttribute(\n        "aria-pressed"');
  });

  it("uses only the mockup timers: 3.6 s slideshow interval, 250 ms search debounce and the typing-loop delays", () => {
    const intervals = [...GUEST_SCRIPT.matchAll(/setInterval\s*\([^,]+,\s*(\d+)\s*\)/g)].map((match) =>
      Number(match[1]),
    );
    expect([...new Set(intervals)]).toEqual([3600]);
    // Literal setTimeout delays: only the 250 ms search debounce (the typing
    // loop schedules with its computed `wait`).
    const literals = [...GUEST_SCRIPT.matchAll(/setTimeout\s*\([^,]+,\s*(\d+)\s*\)/g)].map((match) =>
      Number(match[1]),
    );
    expect([...new Set(literals)]).toEqual([250]);
    // Typing loop delays, verbatim from the mockup: 32 (delete) / 68 (type),
    // 1700 ms hold, 420 ms between hints.
    expect(GUEST_SCRIPT).toContain("var wait = del ? 32 : 68;");
    expect(GUEST_SCRIPT).toContain("wait = 1700;");
    expect(GUEST_SCRIPT).toContain("wait = 420;");
    expect(GUEST_SCRIPT).toContain("setTimeout(tick, wait)");
    expect(GUEST_SCRIPT).toContain("clearTimeout");
    expect(GUEST_SCRIPT).toContain("clearInterval");
  });

  it("fetches only the shared /api/discover proxy with the in-flight abort signal and same-origin credentials", () => {
    const urls = [...GUEST_SCRIPT.matchAll(/fetch\s*\(\s*"([^"]*)"/g)].map((match) => match[1]);
    expect(urls.length).toBe(2); // search + load more
    // discover-sync: ONE path for both audiences — the same-origin proxy
    // rewrites cookie-less requests to /api/public/discover (guests get the
    // exact public feed) and forwards the session cookie for signed-in
    // readers so live search also returns shared-with-me cards.
    for (const url of urls) expect(url.startsWith("/api/discover?")).toBe(true);
    expect(GUEST_SCRIPT).toContain("AbortController");
    expect(GUEST_SCRIPT).toContain("signal");
    expect(GUEST_SCRIPT).toContain('credentials: "same-origin"');
    expect(GUEST_SCRIPT).not.toContain('credentials: "omit"');
    expect(GUEST_SCRIPT).not.toContain("/api/public/discover");
  });

  it("is one strict-mode IIFE that marks <html> with js before DOMContentLoaded", () => {
    expect(GUEST_SCRIPT.startsWith("(function () {")).toBe(true);
    expect(GUEST_SCRIPT).toContain('"use strict"');
    const jsIndex = GUEST_SCRIPT.indexOf('root.className = root.className ? root.className + " js" : "js"');
    const readyIndex = GUEST_SCRIPT.indexOf("ready(function () {");
    expect(jsIndex).toBeGreaterThan(0);
    expect(jsIndex).toBeLessThan(readyIndex);
    // If init throws, the hidden state is dropped so content stays visible.
    expect(GUEST_SCRIPT).toContain('.replace(" js ", " ")');
  });

  it("implements the mockup behaviours: typing hints, scroll reveal, slideshow, live search", () => {
    // typing-loop placeholder suggestions and cursor (mockup hints, verbatim)
    expect(GUEST_SCRIPT).toContain('"Surname — “Wood”"');
    expect(GUEST_SCRIPT).toContain('"Parish — “Thorndon”"');
    expect(GUEST_SCRIPT).toContain('"Keyword — “wills 1650”"');
    expect(GUEST_SCRIPT).toContain('"Record — “tithe map”"');
    expect(GUEST_SCRIPT).toContain('var PLACEHOLDER = "Surname or parish";');
    expect(GUEST_SCRIPT).toContain("matchMedia(\"(prefers-reduced-motion: reduce)\")");
    // scroll reveal
    expect(GUEST_SCRIPT).toContain("new IntersectionObserver(");
    expect(GUEST_SCRIPT).toContain("{ threshold: 0.12 }");
    expect(GUEST_SCRIPT).toContain('classList.add("in")');
    expect(GUEST_SCRIPT).toContain("(i % 3) * 90");
    // slideshow pause / advance controls (2026-12-27 polish: touch pauses
    // only briefly and the card auto-resumes; hover pauses + resumes;
    // ONE document-level visibilitychange listener for every card)
    expect(GUEST_SCRIPT).toContain('addEventListener("mouseenter", function () {');
    expect(GUEST_SCRIPT).toContain('addEventListener("mouseleave", function () {');
    expect(GUEST_SCRIPT).toContain('addEventListener(\n      "touchstart"');
    expect(GUEST_SCRIPT).toContain("document.hidden");
    expect(GUEST_SCRIPT).toContain("slideControllers");
    expect(GUEST_SCRIPT).toContain("touchPause = false;");
    expect(GUEST_SCRIPT).toContain("var wait = SLIDE_RESUME;");
    expect(GUEST_SCRIPT).toContain("var stagger = (slideControllers.length % 3) * SLIDE_STAGGER;");
    // Exactly one visibilitychange listener (registered once for all cards).
    expect([...GUEST_SCRIPT.matchAll(/addEventListener\("visibilitychange"/g)].length).toBe(2); // typing loop + slideshow registry
    // live search
    expect(GUEST_SCRIPT).toContain("setTimeout(runSearch, 250)");
    expect(GUEST_SCRIPT).toContain("history.replaceState");
    expect(GUEST_SCRIPT).toContain("preventDefault");
    expect(GUEST_SCRIPT).toContain("aria-busy");
    expect(GUEST_SCRIPT).toContain('setAttribute("role", "alert")');
  });

  it("only builds cards from real API fields and never embeds sample articles or counts", () => {
    // Card image srcs go through mediaSrc(): approved community WebP ids are
    // served same-origin at /media/community/<file>, all others keep the
    // unchanged "/media/" + id gateway. Card links moved to /community/:slug.
    expect(GUEST_SCRIPT).toContain("mediaSrc(images[i])");
    expect(GUEST_SCRIPT).toContain('"/community/" + item.slug');
    expect(GUEST_SCRIPT).toContain('"· " + minutes + " min read"');
    expect(GUEST_SCRIPT).toContain('label + " · Featured"');
    // No mockup sample titles, names or social-proof copy.
    expect(GUEST_SCRIPT).not.toMatch(/Researcher name|seventeenth-century Essex will|Blacksmiths of the Chelmer/);
    expect(GUEST_SCRIPT).not.toMatch(/\bhearts?\b|\blikes\b|\bcomments?\b|appreciat/i);
  });
});

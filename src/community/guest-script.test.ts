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
import { guestCardTag } from "./guest";
import type { DiscoverItem } from "../discovery/api";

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

/* ------------------------------------------------------------------ */
/* Runtime-rendered card tag + JS empty state (qa-verdict BUG-1/BUG-2) */
/* ------------------------------------------------------------------ */

/**
 * Lift a function VERBATIM out of the shipped CSP-pinned script string and
 * run it against tiny stubs — the exact source that ships, not a re-write,
 * so these tests fail if the behaviour inside GUEST_SCRIPT drifts.
 */
function lift<T>(signature: string, endMarker: string, deps: Record<string, unknown>, includeEndMarker = false): T {
  const start = GUEST_SCRIPT.indexOf(signature);
  expect(start).toBeGreaterThanOrEqual(0);
  const end = GUEST_SCRIPT.indexOf(endMarker, start + signature.length);
  expect(end).toBeGreaterThan(start);
  const source = GUEST_SCRIPT.slice(start, includeEndMarker ? end + endMarker.length : end);
  const name = signature.trim().replace(/^function\s+/, "").split("(")[0].trim();
  const names = Object.keys(deps);
  const factory = new Function(...names, `${source}\nreturn ${name};`) as (...args: unknown[]) => T;
  return factory(...names.map((dep) => deps[dep]));
}

interface LiftedNode {
  tag: string;
  className: string;
  textContent: string | null;
  attrs: Record<string, string>;
  children: LiftedNode[];
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  appendChild(child: LiftedNode): LiftedNode;
}

function node(tag: string): LiftedNode {
  const created: LiftedNode = {
    tag,
    className: "",
    textContent: null,
    attrs: {},
    children: [],
    getAttribute(name: string) {
      return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null;
    },
    setAttribute(name: string, value: string) {
      this.attrs[name] = value;
    },
    appendChild(child: LiftedNode) {
      this.children.push(child);
      return child;
    },
  };
  return created;
}

/** Run the shipped showEmpty(isFiltered) on a results container with the given flag. */
function showEmptyOn(member: boolean, isFiltered: boolean): LiftedNode {
  const results = node("div");
  results.attrs["data-member"] = member ? "true" : "false";
  const showEmpty = lift<(filtered: boolean) => void>(
    "    function showEmpty(isFiltered) {",
    "    function errorCopy",
    {
      el: (tag: string, className: string, text: string | null) => {
        const created = node(tag);
        created.className = className ?? "";
        if (text !== null && text !== undefined) created.textContent = text;
        return created;
      },
      document: { createElement: (tag: string) => node(tag) },
      results,
      removeByClass: () => {},
    },
  );
  showEmpty(isFiltered);
  const box = results.children.find((child) => child.className === "g-empty");
  expect(box, "showEmpty must append a .g-empty box").toBeTruthy();
  return box as LiftedNode;
}

function runtimeItem(overrides: Partial<DiscoverItem> = {}): DiscoverItem {
  return {
    articleId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    slug: "synthetic-runtime-card",
    title: "Synthetic runtime card",
    excerpt: null,
    coverMediaId: null,
    author: { displayName: "Synthetic Owner", initials: "SO" },
    facets: [{ kind: "SURNAME", slug: "synthetic-surname", label: "Synthetic Surname" }],
    publishedAt: "2026-12-26T09:30:00.000Z",
    updatedAt: "2026-12-26T09:30:00.000Z",
    ...overrides,
  };
}

describe("dynamic card tag — cardNode must keep the Shared with you label (qa BUG-1)", () => {
  const cardTagText = lift<(item: unknown, featured: boolean) => string>(
    "function cardTagText(item, featured) {",
    "\n  }",
    {},
    true,
  );
  const sharedBy = { displayName: "Synthetic Sharer", initials: "SS" };

  it("wires cardNode through cardTagText (the facet-only tag expression is gone)", () => {
    expect(GUEST_SCRIPT).toContain("var tagText = cardTagText(item, featured);");
    expect(GUEST_SCRIPT).not.toContain('featured ? (label ? label + " · Featured" : "Featured") : label');
  });

  it("produces the exact required labels for shared and public cards in every combination", () => {
    const sharedFacet = runtimeItem({ sharedBy });
    const sharedNoFacet = runtimeItem({ sharedBy, facets: [] });
    const publicFacet = runtimeItem();
    const publicNoFacet = runtimeItem({ facets: [] });
    // Shared cards LEAD with "Shared with you · <sharer>" (+ facet + Featured).
    expect(cardTagText(sharedFacet, true)).toBe("Shared with you · Synthetic Sharer · Synthetic Surname · Featured");
    expect(cardTagText(sharedFacet, false)).toBe("Shared with you · Synthetic Sharer · Synthetic Surname");
    expect(cardTagText(sharedNoFacet, true)).toBe("Shared with you · Synthetic Sharer · Featured");
    expect(cardTagText(sharedNoFacet, false)).toBe("Shared with you · Synthetic Sharer");
    // Public cards keep the facet/Featured labels and never the shared one.
    expect(cardTagText(publicFacet, true)).toBe("Synthetic Surname · Featured");
    expect(cardTagText(publicFacet, false)).toBe("Synthetic Surname");
    expect(cardTagText(publicNoFacet, true)).toBe("Featured");
    expect(cardTagText(publicNoFacet, false)).toBe("");
    for (const item of [publicFacet, publicNoFacet]) {
      expect(cardTagText(item, true)).not.toContain("Shared with you");
      expect(cardTagText(item, false)).not.toContain("Shared with you");
    }
  });

  it("matches the server guestCardTag byte-for-byte on the same item (one renderer, one rule)", () => {
    const cases: ReadonlyArray<[DiscoverItem, boolean]> = [
      [runtimeItem({ sharedBy }), true],
      [runtimeItem({ sharedBy }), false],
      [runtimeItem({ sharedBy, facets: [] }), true],
      [runtimeItem({ sharedBy, facets: [] }), false],
      [runtimeItem(), true],
      [runtimeItem(), false],
      [runtimeItem({ facets: [] }), true],
      [runtimeItem({ facets: [] }), false],
      [runtimeItem({ sharedBy, facets: [{ kind: "THEME", slug: "synthetic-theme", label: "" }] }), true],
    ];
    for (const [item, featured] of cases) {
      expect(cardTagText(item, featured), `${item.slug} featured=${featured}`).toBe(
        guestCardTag(item, featured),
      );
    }
  });
});

describe("JS empty state honours data-member (qa BUG-2)", () => {
  it("adds NO Create account CTA when the results container is marked member", () => {
    const box = showEmptyOn(true, false);
    const anchors = box.children.filter((child) => child.tag === "a");
    expect(anchors).toHaveLength(0);
    const rendered = JSON.stringify(box);
    expect(rendered).not.toContain("Create account");
    expect(rendered).not.toContain("/wall/signup");
    // Same honest copy as the server-rendered member state, minus the CTA.
    expect(box.children.map((child) => child.tag)).toEqual(["h3", "p"]);
    expect(box.children[0].textContent).toBe("Public research is just getting started.");
  });

  it("keeps the guest Create account CTA when the container is NOT marked member", () => {
    const box = showEmptyOn(false, false);
    const anchors = box.children.filter((child) => child.tag === "a");
    expect(anchors).toHaveLength(1);
    expect(anchors[0].attrs["href"]).toBe("/wall/signup");
    expect(anchors[0].textContent).toBe("Create account");
    expect(anchors[0].className).toBe("btn");
  });

  it("keeps the filtered state's Show Latest reset link for BOTH audiences", () => {
    for (const member of [true, false]) {
      const box = showEmptyOn(member, true);
      const anchors = box.children.filter((child) => child.tag === "a");
      expect(anchors, `member=${member}`).toHaveLength(1);
      expect(anchors[0].attrs["href"]).toBe("/community");
      expect(anchors[0].textContent).toBe("Show Latest");
      expect(JSON.stringify(box)).not.toContain("/wall/signup");
    }
  });
});

/* ------------------------------------------------------------------ */
/* Module split + overlay controller hooks (tasks 1.2 / 1.4)           */
/* ------------------------------------------------------------------ */

/** Lift a top-level function out of the shipped script and close over the
 *  named globals (window/document/helpers) as parameters. */
function liftWithParams(
  signature: string,
  endMarker: string,
  params: string[],
): (...scope: unknown[]) => (...args: unknown[]) => unknown {
  const start = GUEST_SCRIPT.indexOf(signature);
  expect(start).toBeGreaterThanOrEqual(0);
  const end = GUEST_SCRIPT.indexOf(endMarker, start + signature.length);
  expect(end).toBeGreaterThan(start);
  const source = GUEST_SCRIPT.slice(start, end + endMarker.length);
  const name = signature.trim().replace(/^function\s+/, "").split("(")[0].trim();
  const factory = new Function(...params, `${source}\nreturn ${name};`) as (
    ...scope: unknown[]
  ) => (...args: unknown[]) => unknown;
  return (...scope: unknown[]) => factory(...scope);
}

describe("guest script module split and overlay controller", () => {
  it("carries the single-writer OWNER headers for every lane", () => {
    expect(GUEST_SCRIPT).toContain("// OWNER: Agent 1 — Core & Navigation");
    expect(GUEST_SCRIPT).toContain("// OWNER: Agent 2 — Search, Filters & Sort");
    expect(GUEST_SCRIPT).toContain("// OWNER: Agent 3 — Cards, Grid/List & Accessibility");
  });

  it("boots every lane initialiser guarded by typeof", () => {
    expect(GUEST_SCRIPT).toContain('if (typeof initPickers === "function")');
    expect(GUEST_SCRIPT).toContain('if (typeof initFiltersUI === "function")');
    expect(GUEST_SCRIPT).toContain('if (typeof initSort === "function")');
    expect(GUEST_SCRIPT).toContain('if (typeof initResultsUI === "function")');
    expect(GUEST_SCRIPT).toContain('if (typeof initCards === "function")');
    expect(GUEST_SCRIPT).toContain('if (typeof initReveal === "function")');
    expect(GUEST_SCRIPT).toContain('if (typeof initSlideshow === "function")');
    expect(GUEST_SCRIPT).toContain("initOverlays();");
    expect(GUEST_SCRIPT).toContain("function initSlideshow() {");
    expect(GUEST_SCRIPT).toContain("function initReveal() {");
    expect(GUEST_SCRIPT).toContain("function initTyping() {");
  });

  it("declares the frozen client interface for Agent 2", () => {
    expect(GUEST_SCRIPT).toContain("function commitCriteria(nextCriteria, opts) {");
    expect(GUEST_SCRIPT).toContain("function currentCriteria() {");
    expect(GUEST_SCRIPT).toContain("function retrySearch() {");
    expect(GUEST_SCRIPT).toContain("function renderResultsUI(payload) {");
    expect(GUEST_SCRIPT).toContain("renderResultsUI({ status: 200, body: result.body, replaceList: true })");
    expect(GUEST_SCRIPT).toContain("renderResultsUI({ status: 200, body: result.body, replaceList: false })");
  });

  it("uses native Popover when available and honours the forced-fallback test hook", () => {
    const liftPopover = liftWithParams(
      "  function overlayPopoverAvailable() {",
      "\n  }",
      ["window", "HTMLElement"],
    );
    const run = (win: Record<string, unknown>, he: unknown): boolean => {
      const fn = liftPopover(win, he) as () => boolean;
      return fn();
    };
    const withPopover = { showPopover: () => {}, hidePopover: () => {} };
    expect(run({}, { prototype: withPopover })).toBe(true);
    expect(run({}, { prototype: {} })).toBe(false);
    expect(run({ __discoverForceOverlayFallback: true }, { prototype: withPopover })).toBe(false);
  });

  it("clamps and flips the fixed overlay position inside the viewport", () => {
    const liftPosition = liftWithParams(
      "  function overlayPosition(trigger, panel) {",
      "\n  }",
      ["window", "document", "overlayIsMobileSheet", "overlayClearPosition"],
    );
    const makeWin = (w: number, h: number) => ({
      innerWidth: w,
      innerHeight: h,
      matchMedia: () => ({ matches: false }),
    });
    const makeDoc = (w: number, h: number) => ({ documentElement: { clientWidth: w, clientHeight: h } });
    const makePanel = (w: number, h: number) => ({
      style: {} as Record<string, string>,
      offsetWidth: w,
      offsetHeight: h,
      getBoundingClientRect: () => ({ width: w, height: h }),
    });
    const overlayIsMobileSheet = () => false;
    const overlayClearPosition = (panel: { style: Record<string, string> }) => {
      panel.style.top = "";
      panel.style.left = "";
      panel.style.right = "";
      panel.style.bottom = "";
      panel.style.width = "";
      panel.style.maxHeight = "";
    };
    const call = (
      win: unknown,
      doc: unknown,
      rect: { left: number; top: number; bottom: number },
      panel: { style: Record<string, string> },
    ) => {
      const position = liftPosition(win, doc, overlayIsMobileSheet, overlayClearPosition) as (
        trigger: unknown,
        target: unknown,
      ) => void;
      position({ getBoundingClientRect: () => rect }, panel);
    };

    // Near the right edge: clamp left to viewport - margin - width.
    const rightPanel = makePanel(250, 200);
    call(makeWin(390, 800), makeDoc(390, 800), { left: 360, top: 40, bottom: 72 }, rightPanel);
    expect(rightPanel.style.left).toBe("132px");
    expect(rightPanel.style.top).toBe("80px");

    // Not enough room below: flip above the trigger.
    const flipPanel = makePanel(200, 200);
    call(makeWin(1440, 800), makeDoc(1440, 800), { left: 100, top: 668, bottom: 700 }, flipPanel);
    expect(flipPanel.style.top).toBe("460px");
    expect(flipPanel.style.left).toBe("100px");

    // Too tall for either side: clamp to viewport and cap max-height.
    const tallPanel = makePanel(200, 900);
    call(makeWin(1440, 800), makeDoc(1440, 800), { left: 100, top: 300, bottom: 332 }, tallPanel);
    expect(tallPanel.style.top).toBe("8px");
    expect(tallPanel.style.maxHeight).toBe("784px");
  });

  it("clears inline coordinates on the mobile bottom-sheet path", () => {
    const liftPosition = liftWithParams(
      "  function overlayPosition(trigger, panel) {",
      "\n  }",
      ["window", "document", "overlayIsMobileSheet", "overlayClearPosition"],
    );
    const cleared: string[] = [];
    const panel = { style: { top: "40px", left: "10px" } as Record<string, string> };
    const position = liftPosition(
      { innerWidth: 360, innerHeight: 800 },
      { documentElement: { clientWidth: 360, clientHeight: 800 } },
      () => true,
      (target: { style: Record<string, string> }) => {
        cleared.push("cleared");
        target.style.top = "";
        target.style.left = "";
      },
    ) as (trigger: unknown, target: unknown) => void;
    position({ getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 0 }) }, panel);
    expect(cleared).toEqual(["cleared"]);
    expect(panel.style.top).toBe("");
    expect(panel.style.left).toBe("");
  });
});

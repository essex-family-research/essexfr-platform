// Runtime card script — tasks 4.1–4.6: truthful `item.featured === true`
// (never index 0), real metadata (canonical facet order, en-GB <time>,
// shared label), slideshow pause/play control, DOM APIs only and script
// hygiene. Functions are lifted VERBATIM out of the shipped GUEST_SCRIPT.

import { describe, expect, it } from "vitest";
import { guestCardTag, guestPublishedDate } from "./cards";
import { GUEST_SCRIPT } from "./guest-script";
import { CARDS_SCRIPT } from "./script/cards";
import { REVEAL_SCRIPT } from "./script/reveal";
import { SLIDESHOW_SCRIPT } from "./script/slideshow";
import type { DiscoverItem } from "../discovery/api";

const COVER_ID = "22222222-2222-4222-8222-222222222222";
const SECOND_ID = "33333333-3333-4333-8333-333333333333";
const THIRD_ID = "44444444-4444-4444-8444-444444444444";

/* ------------------------------------------------------------------ */
/* Lift helpers + tiny DOM stub                                        */
/* ------------------------------------------------------------------ */

function liftFn<T>(signature: string, endMarker: string, deps: Record<string, unknown>): T {
  const start = GUEST_SCRIPT.indexOf(signature);
  expect(start, `signature ${signature}`).toBeGreaterThanOrEqual(0);
  const end = GUEST_SCRIPT.indexOf(endMarker, start + signature.length);
  expect(end, `end marker for ${signature}`).toBeGreaterThan(start);
  const source = GUEST_SCRIPT.slice(start, end + endMarker.length);
  const name = signature.trim().replace(/^function\s+/, "").split("(")[0].trim();
  const names = Object.keys(deps);
  const factory = new Function(...names, `${source}\nreturn ${name};`) as (...args: unknown[]) => T;
  return factory(...names.map((name) => deps[name]));
}

interface StubNode {
  tag: string;
  className: string;
  textContent: string | null;
  attrs: Record<string, string>;
  children: StubNode[];
  classList: { add(name: string): void; remove(name: string): void };
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  appendChild(child: StubNode): StubNode;
}

function mkNode(tag: string): StubNode {
  return {
    tag,
    className: "",
    textContent: null,
    attrs: {},
    children: [],
    classList: { add() {}, remove() {} },
    getAttribute(name: string) {
      return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null;
    },
    setAttribute(name: string, value: string) {
      this.attrs[name] = String(value);
    },
    appendChild(child: StubNode) {
      this.children.push(child);
      return child;
    },
  };
}

function stubEl(tag: string, className: string, text: string | null): StubNode {
  const node = mkNode(tag);
  if (className) node.className = className;
  if (text !== null && text !== undefined) node.textContent = text;
  return node;
}

const stubDocument = {
  createElement: (tag: string) => mkNode(tag),
  createTextNode: (text: string) => {
    const node = mkNode("#text");
    node.textContent = text;
    return node;
  },
};

const FACET_ORDER = ["SURNAME", "PARISH", "RECORD_TYPE", "PERIOD", "THEME"];
const FACET_KIND_LABEL: Record<string, string> = {
  SURNAME: "Surname",
  PARISH: "Parish",
  RECORD_TYPE: "Record type",
  PERIOD: "Period",
  THEME: "Theme",
};
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WEBP_FILE = {};

const orderedFacets = liftFn<(item: unknown) => Array<{ kind: string; slug: string; label: string }>>(
  "  function orderedFacets(item) {",
  "\n  }",
  { FACET_ORDER, FACET_KIND_LABEL },
);
const cardPublishedAt = liftFn<(item: unknown) => { iso: string; label: string } | null>(
  "  function cardPublishedAt(item) {",
  "\n  }",
  {},
);
const cardTagText = liftFn<(item: unknown, featured: boolean) => string>(
  "function cardTagText(item, featured) {",
  "\n  }",
  {},
);
const imagesOf = liftFn<(item: unknown) => string[]>("  function imagesOf(item) {", "\n  }", {
  UUID_RE,
  MAX_IMAGES: 4,
});
const mediaSrc = liftFn<(id: string) => string>("  function mediaSrc(id) {", "\n  }", { WEBP_FILE });
const cardNode = liftFn<(item: unknown, index: number) => StubNode>(
  "  function cardNode(item, index) {",
  "\n  }",
  {
    el: stubEl,
    document: stubDocument,
    imagesOf,
    cardTagText,
    orderedFacets,
    cardPublishedAt,
    FACET_KIND_LABEL,
    mediaSrc,
  },
);

function walk(node: StubNode, visit: (node: StubNode) => void): void {
  visit(node);
  for (const child of node.children) walk(child, visit);
}

function findAll(node: StubNode, predicate: (node: StubNode) => boolean): StubNode[] {
  const out: StubNode[] = [];
  walk(node, (current) => {
    if (predicate(current)) out.push(current);
  });
  return out;
}

function byClass(node: StubNode, className: string): StubNode[] {
  return findAll(node, (current) => current.className.split(/\s+/).includes(className));
}

function byTag(node: StubNode, tag: string): StubNode[] {
  return findAll(node, (current) => current.tag === tag);
}

function runtimeItem(overrides: Partial<DiscoverItem> = {}): DiscoverItem {
  return {
    articleId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    slug: "synthetic-runtime-card",
    title: "Synthetic runtime card",
    excerpt: "A synthetic runtime excerpt.",
    coverMediaId: COVER_ID,
    mediaIds: [COVER_ID],
    readingMinutes: 6,
    author: { displayName: "Synthetic Owner", initials: "SO" },
    facets: [{ kind: "RECORD_TYPE", slug: "wills", label: "Wills" }],
    publishedAt: "2026-12-30T09:00:00.000Z",
    updatedAt: "2026-12-30T09:00:00.000Z",
    ...overrides,
  };
}

/* ------------------------------------------------------------------ */
/* 4.2 Truthful featured in the runtime builder                        */
/* ------------------------------------------------------------------ */

describe("runtime cardNode — item.featured === true, never index 0", () => {
  it("uses item.featured and never an index check in the shipped source", () => {
    expect(CARDS_SCRIPT).toContain("var featured = item && item.featured === true;");
    expect(CARDS_SCRIPT).not.toMatch(/index\s*===\s*0/);
    expect(GUEST_SCRIPT).not.toContain("var featured = index === 0;");
  });

  it("marks featured only when the API says so, regardless of position", () => {
    const first = cardNode(runtimeItem(), 0);
    expect(first.getAttribute("data-featured")).toBe("false");
    expect(first.className.split(" ")).not.toContain("feat");
    expect(byClass(first, "tag")).toHaveLength(1);
    expect(byClass(first, "tag")[0].textContent).toBe("Wills");

    const later = cardNode(runtimeItem({ featured: true }), 7);
    expect(later.getAttribute("data-featured")).toBe("true");
    expect(later.className.split(" ")).toContain("feat");
    expect(byClass(later, "tag")[0].textContent).toBe("Wills · Featured");

    const explicitFalse = cardNode(runtimeItem({ featured: false }), 0);
    expect(explicitFalse.getAttribute("data-featured")).toBe("false");
    expect(explicitFalse.className.split(" ")).not.toContain("feat");
  });

  it("matches the server guestCardTag on shared + featured items", () => {
    const shared = runtimeItem({
      featured: true,
      sharedBy: { displayName: "Synthetic Sharer", initials: "SS" },
    });
    expect(cardTagText(shared, true)).toBe(guestCardTag(shared, true));
    expect(cardTagText(shared, true)).toBe(
      "Shared with you · Synthetic Sharer · Wills · Featured",
    );
    expect(byClass(cardNode(shared, 3), "tag")[0].textContent).toBe(
      "Shared with you · Synthetic Sharer · Wills · Featured",
    );
  });
});

/* ------------------------------------------------------------------ */
/* 4.1 / 4.3 Markup + metadata                                         */
/* ------------------------------------------------------------------ */

describe("runtime cardNode — stretched link and real metadata", () => {
  it("builds one stretched title anchor with data hooks and no nested interactive elements", () => {
    const card = cardNode(runtimeItem(), 0);
    expect(card.tag).toBe("article");
    expect(card.className).toBe("card rv");
    expect(card.getAttribute("data-article-slug")).toBe("synthetic-runtime-card");
    expect(card.getAttribute("data-featured")).toBe("false");
    expect(card.getAttribute("tabindex")).toBe("-1");
    const anchors = byTag(card, "a");
    expect(anchors).toHaveLength(1);
    expect(anchors[0].getAttribute("href")).toBe("/community/synthetic-runtime-card");
    expect(anchors[0].getAttribute("data-discover-card-link")).toBe("");
    expect(anchors[0].textContent).toBe("Synthetic runtime card");
    expect(anchors[0].children).toHaveLength(0);
    // The anchor lives inside <h3> inside .bd.
    const headings = byTag(card, "h3");
    expect(headings).toHaveLength(1);
    expect(headings[0].children[0]).toBe(anchors[0]);
    expect(byClass(card, "meta")[0].children.some((child) => child.tag === "a")).toBe(false);
    expect(card.children.some((child) => child.tag === "a")).toBe(false);
  });

  it("renders real metadata: author, reading time, en-GB <time> and canonical facets", () => {
    const item = runtimeItem({
      facets: [
        { kind: "THEME", slug: "land-tax", label: "Land tax" },
        { kind: "PERIOD", slug: "1700s", label: "1700s" },
        { kind: "RECORD_TYPE", slug: "wills", label: "Wills" },
        { kind: "PARISH", slug: "thorndon", label: "Thorndon" },
        { kind: "SURNAME", slug: "wood", label: "Wood" },
      ],
    });
    const card = cardNode(item, 0);

    const meta = byClass(card, "meta")[0];
    expect(meta.children.map((child) => child.tag)).toEqual(["span", "b", "span", "time"]);
    expect(meta.children[0].className).toBe("av");
    expect(meta.children[0].getAttribute("aria-hidden")).toBe("true");
    expect(meta.children[0].textContent).toBe("SO");
    expect(meta.children[1].textContent).toBe("Synthetic Owner");
    expect(meta.children[2].textContent).toBe("· 6 min read");
    expect(meta.children[3].getAttribute("datetime")).toBe("2026-12-30T09:00:00.000Z");
    expect(meta.children[3].textContent).toBe("30 Dec 2026");

    const list = byClass(card, "card-facets")[0];
    expect(list.tag).toBe("ul");
    expect(list.children.map((li) => `${li.getAttribute("data-facet-kind")}:${li.getAttribute("data-facet-slug")}`)).toEqual([
      "SURNAME:wood",
      "PARISH:thorndon",
      "RECORD_TYPE:wills",
      "PERIOD:1700s",
      "THEME:land-tax",
    ]);
    for (const li of list.children) {
      expect(li.tag).toBe("li");
      expect(li.children[0].className).toBe("facet-kind-sr");
      expect(li.children[0].textContent?.endsWith(":")).toBe(true);
      expect(li.children[1].tag).toBe("#text");
      expect(li.children[1].textContent?.startsWith(" ")).toBe(true);
    }
    expect(list.children[0].children[0].textContent).toBe("Surname:");
    expect(list.children[0].children[1].textContent).toBe(" Wood");
  });

  it("omits absent metadata instead of inventing placeholders", () => {
    const bare = cardNode(
      runtimeItem({
        excerpt: null,
        facets: [],
        mediaIds: [],
        coverMediaId: null,
        readingMinutes: undefined,
        publishedAt: null as unknown as string,
      }),
      0,
    );
    expect(byTag(bare, "p")).toHaveLength(0);
    expect(byTag(bare, "img")).toHaveLength(0);
    expect(byTag(bare, "time")).toHaveLength(0);
    expect(byClass(bare, "card-facets")).toHaveLength(0);
    expect(byClass(bare, "scrim")).toHaveLength(1);
    const meta = byClass(bare, "meta")[0];
    expect(meta.children.map((child) => child.tag)).toEqual(["span", "b"]);
    expect(JSON.stringify(bare)).not.toContain("min read");
    expect(JSON.stringify(bare)).not.toContain("Invalid");
  });

  it("drops empty/whitespace/unknown facets and invalid dates", () => {
    const item = runtimeItem({
      facets: [
        { kind: "PARISH", slug: "empty", label: "  " },
        { kind: "BANANA", slug: "nope", label: "Not a facet" },
        { kind: "THEME", slug: "wills", label: "Wills" },
      ],
      publishedAt: "not-a-date",
    });
    expect(orderedFacets(item)).toEqual([{ kind: "THEME", slug: "wills", label: "Wills" }]);
    expect(cardPublishedAt(item)).toBeNull();
    expect(guestPublishedDate(item)).toBeNull();
    const card = cardNode(item, 0);
    expect(byTag(card, "time")).toHaveLength(0);
    expect(byClass(card, "card-facets")[0].children).toHaveLength(1);
  });

  it("formats dates identically to the server helper", () => {
    for (const publishedAt of [
      "2026-12-30T09:00:00.000Z",
      "2025-01-05T12:00:00.000Z",
      "2024-07-04T08:30:00.000Z",
    ]) {
      const item = runtimeItem({ publishedAt });
      expect(cardPublishedAt(item), publishedAt).toEqual(guestPublishedDate(item));
    }
    expect(cardPublishedAt(runtimeItem({ publishedAt: "2026-12-30T09:00:00.000Z" }))?.label).toBe(
      "30 Dec 2026",
    );
    // Early-morning UTC must format in UTC (not the browser's local zone).
    expect(cardPublishedAt(runtimeItem({ publishedAt: "2026-10-01T02:00:00.000Z" }))?.label).toBe(
      "1 Oct 2026",
    );
    for (const publishedAt of [null, "", "not-a-date"]) {
      expect(cardPublishedAt(runtimeItem({ publishedAt: publishedAt as unknown as string }))).toBeNull();
    }
  });
});

/* ------------------------------------------------------------------ */
/* 4.5 Slideshow pause/play control                                    */
/* ------------------------------------------------------------------ */

describe("runtime cardNode — slideshow pause/play control", () => {
  it("adds the toggle only for 2+ images, as a sibling of the anchor", () => {
    const slide = cardNode(runtimeItem({ mediaIds: [COVER_ID, SECOND_ID] }), 0);
    expect(slide.className).toBe("card slide rv");
    expect(byClass(slide, "dots")).toHaveLength(1);
    const toggles = findAll(
      slide,
      (node) => node.getAttribute("data-discover-slideshow-toggle") !== null,
    );
    expect(toggles).toHaveLength(1);
    const toggle = toggles[0];
    expect(toggle.tag).toBe("button");
    expect(toggle.className).toBe("card-slide-toggle");
    expect(toggle.getAttribute("type")).toBe("button");
    expect(toggle.getAttribute("aria-label")).toBe("Pause slideshow");
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    expect(toggle.children).toHaveLength(1);
    expect(toggle.children[0].className).toBe("slide-toggle-icon");
    expect(toggle.children[0].getAttribute("aria-hidden")).toBe("true");
    // Sibling of the title anchor, never nested inside it.
    const anchor = byTag(slide, "a")[0];
    expect(findAll(anchor, (node) => node.tag === "button")).toHaveLength(0);
    expect(slide.children[slide.children.length - 1]).toBe(toggle);
  });

  it("adds no toggle or dots for single-image and cover-less cards", () => {
    for (const item of [
      runtimeItem({ mediaIds: [COVER_ID] }),
      runtimeItem({ mediaIds: undefined, coverMediaId: COVER_ID }),
      runtimeItem({ mediaIds: [], coverMediaId: null }),
    ]) {
      const card = cardNode(item, 0);
      expect(card.className).not.toContain("slide");
      expect(byClass(card, "dots")).toHaveLength(0);
      expect(byClass(card, "card-slide-toggle")).toHaveLength(0);
    }
  });

  it("handles 2–4 real image ids and keeps the media markup order", () => {
    const card = cardNode(runtimeItem({ mediaIds: [COVER_ID, SECOND_ID, THIRD_ID] }), 0);
    const media = byClass(card, "media")[0];
    expect(media.children.map((child) => (child.tag === "img" ? "img" : child.className || child.tag))).toEqual([
      "img",
      "img",
      "img",
      "scrim",
      "dots",
    ]);
    expect(byClass(card, "dots")[0].children).toHaveLength(3);
    expect(media.children[0].className).toBe("on");
    expect(media.children[1].getAttribute("loading")).toBe("eager");
    expect(media.children[2].getAttribute("loading")).toBe("lazy");
  });
});

/* ------------------------------------------------------------------ */
/* 4.5 / 4.6 Slideshow + reveal script contract                       */
/* ------------------------------------------------------------------ */

describe("slideshow and reveal script contracts", () => {
  it("slideshow wires pause/play, hover, focus-within, hidden tab and reduced motion", () => {
    for (const token of [
      "data-discover-slideshow-toggle",
      "Pause slideshow",
      "Play slideshow",
      "Next slide",
      "aria-pressed",
      "userPaused",
      'addEventListener("focusin"',
      'addEventListener("focusout"',
      'addEventListener("mouseenter"',
      'addEventListener("mouseleave"',
      'addEventListener("visibilitychange"',
      "document.hidden",
      "reducedMotion",
      "touchPause = false;",
      "var wait = SLIDE_RESUME;",
      "setInterval(",
      "}, 3600);",
      "clearInterval(timer)",
    ]) {
      expect(SLIDESHOW_SCRIPT, token).toContain(token);
    }
    // Reduced motion never autoplays: canPlay requires !reducedMotion and the
    // control switches to manual advance.
    expect(SLIDESHOW_SCRIPT).toContain("!reducedMotion &&");
    expect(SLIDESHOW_SCRIPT).toContain('setAttribute("data-slide-manual", "true")');
    expect(SLIDESHOW_SCRIPT).toContain("if (reducedMotion) {");
    // User pause is respected on tab return/resume.
    expect(SLIDESHOW_SCRIPT).toContain("!userPaused");
    // Hidden tab pauses every controller; returning resumes only what can play.
    expect(SLIDESHOW_SCRIPT).toContain("slideControllers[i].pause();");
    expect(SLIDESHOW_SCRIPT).toContain("slideControllers[i].resume();");
  });

  it("reveal never changes opacity and keeps IntersectionObserver + stagger", () => {
    expect(REVEAL_SCRIPT).toContain("new IntersectionObserver(");
    expect(REVEAL_SCRIPT).toContain("{ threshold: 0.12 }");
    expect(REVEAL_SCRIPT).toContain('classList.add("in")');
    expect(REVEAL_SCRIPT).toContain("(i % 3) * 90");
    expect(REVEAL_SCRIPT).not.toMatch(/opacity/i);
    expect(REVEAL_SCRIPT).not.toContain("style.opacity");
  });

  it("cards/slideshow/reveal modules are DOM-API-only and hygiene-clean", () => {
    const forbidden: ReadonlyArray<[string, RegExp]> = [
      ["innerHTML", /innerHTML/],
      ["outerHTML", /outerHTML/],
      ["insertAdjacentHTML", /insertAdjacentHTML/],
      ["document.write", /document\.write/],
      ["eval", /(^|[^A-Za-z0-9_$])eval([^A-Za-z0-9_$]|$)/],
      ["Function(", /(^|[^A-Za-z0-9_$])Function\s*\(/],
      ["XMLHttpRequest", /XMLHttpRequest/],
      ["console.", /console\./],
      ["document.cookie", /document\.cookie/],
      ["closing script tag", /<\/script>/],
      ["template interpolation", /\$\{/],
      ["unsafe-inline", /unsafe-inline/],
    ];
    for (const [name, source] of [
      ["CARDS_SCRIPT", CARDS_SCRIPT],
      ["SLIDESHOW_SCRIPT", SLIDESHOW_SCRIPT],
      ["REVEAL_SCRIPT", REVEAL_SCRIPT],
    ] as const) {
      for (const [label, pattern] of forbidden) {
        expect(source, `${name}: ${label}`).not.toMatch(pattern);
      }
      expect(source, `${name}: backslash`).not.toContain("\\");
      expect(source, `${name}: backtick`).not.toContain("`");
      expect(source, `${name}: colour literal`).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
    }
    // Runtime cards never build HTML strings.
    expect(CARDS_SCRIPT).not.toContain("createElement(\"div\")");
    expect(CARDS_SCRIPT).toContain("document.createElement(\"time\")");
    expect(CARDS_SCRIPT).toContain("document.createTextNode(");
  });
});

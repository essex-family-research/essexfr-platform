import { describe, expect, it } from "vitest";

import { SHELL_CSS } from "./shell-css";

/** Contract border scan: flags `border:` and `border-top/right/bottom/left/width/style/color:`
 *  at a declaration boundary while allowing `border-radius:`. */
const BORDER_DECLARATION =
  /(^|[;\s{])border(?:-(?:top|right|bottom|left|width|style|color))?\s*:/;

const HEX_LITERAL = /#[0-9a-fA-F]{3,8}/;
const FUNCTION_COLOUR = /\b(?:rgb|rgba|hsl|hsla)\s*\(/i;
const NAMED_COLOUR =
  /(?<![-\w])(?:white|black|red|blue|green|gray|grey|orange|purple|yellow|pink|brown|silver|maroon|navy|teal|olive|lime|aqua|fuchsia|crimson|gold|beige|ivory|salmon|tan|wheat|azure|lavender|indigo|violet|cyan|magenta|coral|khaki|bronze)(?![\w-])/i;

describe("SHELL_CSS colour hygiene", () => {
  it("has no hex colour literals", () => {
    expect(SHELL_CSS).not.toMatch(HEX_LITERAL);
  });

  it("has no rgb/hsl colour functions", () => {
    expect(SHELL_CSS).not.toMatch(FUNCTION_COLOUR);
  });

  it("has no named colour literals", () => {
    expect(SHELL_CSS).not.toMatch(NAMED_COLOUR);
  });

  it("references only token variables for colour", () => {
    expect(SHELL_CSS).toContain("var(--colors-accent)");
    expect(SHELL_CSS).toContain("var(--colors-on-accent)");
    const declaredVars = SHELL_CSS.match(/var\(--[\w-]+\)/g) ?? [];
    expect(declaredVars.length).toBeGreaterThan(40);
    for (const variable of declaredVars) {
      expect(variable).toMatch(/^var\(--(?:colors|spacing|radius|shadows|motion|type|fonts)-/);
    }
  });
});

describe("SHELL_CSS divider and motion hygiene", () => {
  it("draws no border or divider line: only UA-reset `border: 0` and the existing secondary-button outline", () => {
    // Walk every declaration block; border declarations are allowed only as
    // (a) `border: 0` resets that remove the browser's default <button> frame
    // or (b) the existing design-system secondary-button outline on
    // `button.btn--secondary` (same allowance as the design primitives).
    const offenders: string[] = [];
    const nonZero: string[] = [];
    const blockPattern = /([^{}]+)\{([^{}]*)\}/g;
    let match = blockPattern.exec(SHELL_CSS);
    while (match !== null) {
      const selector = match[1].trim();
      for (const raw of match[2].split(";")) {
        const decl = raw.trim();
        if (!BORDER_DECLARATION.test(decl)) continue;
        if (/^border\s*:\s*0$/.test(decl)) continue;
        if (selector.includes("button.btn--secondary") && decl === "border: 2px solid var(--colors-accent)") {
          nonZero.push(`${selector} { ${decl} }`);
          continue;
        }
        offenders.push(`${selector} { ${decl} }`);
      }
      match = blockPattern.exec(SHELL_CSS);
    }
    expect(offenders).toEqual([]);
    expect(nonZero).toEqual(["button.btn--secondary { border: 2px solid var(--colors-accent) }"]);
  });

  it("has no keyframes or animation declarations", () => {
    expect(SHELL_CSS).not.toContain("@keyframes");
    expect(SHELL_CSS).not.toMatch(/(^|[;\s{])animation\s*:/);
    expect(SHELL_CSS).not.toMatch(/(^|[;\s{])animation-name\s*:/);
  });

  it("is transition-only motion", () => {
    expect(SHELL_CSS).toContain("transition:");
    expect(SHELL_CSS.match(/transition:/g)?.length ?? 0).toBeGreaterThan(8);
  });

  it("has balanced braces", () => {
    const open = (SHELL_CSS.match(/\{/g) ?? []).length;
    const close = (SHELL_CSS.match(/\}/g) ?? []).length;
    expect(open).toBe(close);
    expect(open).toBeGreaterThan(20);
  });
});

describe("SHELL_CSS required structure", () => {
  it("hides hidden elements unconditionally", () => {
    expect(SHELL_CSS).toContain("[hidden]");
    expect(SHELL_CSS).toContain("display: none !important");
  });

  it("declares the 768px breakpoint that flips pill, burger, brand, sidebar and mobile menu", () => {
    expect(SHELL_CSS).toContain("@media (min-width: 768px)");
    const desktopQueries = SHELL_CSS.split("@media").slice(1);
    const atLeast768 = desktopQueries.filter((q) => q.startsWith(" (min-width: 768px)"));
    expect(atLeast768.length).toBeGreaterThanOrEqual(2);
    const block = SHELL_CSS.slice(SHELL_CSS.indexOf("@media (min-width: 768px)"));
    // pill shown, burger hidden, sidebar shown, mobile menu hidden at >= 768px
    expect(block).toMatch(/\.pill-nav\s*\{[^}]*display: block/);
    expect(block).toMatch(/\.burger\s*\{[^}]*display: none/);
    expect(block).toMatch(/\.sidebar\s*\{[^}]*display: flex/);
    expect(block).toMatch(/\.mobile-menu\s*\{[^}]*display: none/);
    // app context hides the header brand at >= 768px (public keeps it)
    expect(block).toMatch(/\.site--app \.site-header-brand\s*\{[^}]*display: none/);
    // base (below 768px): pill hidden, burger + brand shown, sidebar hidden
    const base = SHELL_CSS.slice(0, SHELL_CSS.indexOf("@media"));
    expect(base).toMatch(/\.pill-nav\s*\{[^}]*display: none/);
    expect(base).toMatch(/\.burger\s*\{[^}]*display: inline-flex/);
    expect(base).toMatch(/\.sidebar\s*\{[^}]*display: none/);
    expect(base).not.toMatch(/\.site-header-brand\s*\{[^}]*display: none/);
  });

  it("toggles mobile menu visibility through .mobile-menu--open", () => {
    expect(SHELL_CSS).toMatch(/\.mobile-menu\s*\{[^}]*visibility: hidden/);
    expect(SHELL_CSS).toMatch(/\.mobile-menu\.mobile-menu--open\s*\{[^}]*visibility: visible/);
  });

  it("declares the 1119px sidebar breakpoint at 220px", () => {
    expect(SHELL_CSS).toContain("max-width: 1119px");
    expect(SHELL_CSS).toMatch(
      /@media \(min-width: 768px\) and \(max-width: 1119px\)\s*\{[^}]*220px minmax\(0, 1fr\)/,
    );
    expect(SHELL_CSS).toContain("250px minmax(0, 1fr)");
  });

  it("frosts the mega blur and panel with backdrop-filter", () => {
    expect(SHELL_CSS).toMatch(/\.mega-blur\s*\{[^}]*backdrop-filter: blur/);
    expect(SHELL_CSS).toMatch(/\.mega-panel\s*\{[^}]*backdrop-filter: blur/);
    expect(SHELL_CSS).toContain("color-mix(in srgb, var(--colors-bg) 94%, transparent)");
    expect(SHELL_CSS).toContain("color-mix(in srgb, var(--colors-tile) 38%, transparent)");
  });

  it("uses overflow-safe grid tracks and min-width", () => {
    expect(SHELL_CSS).toContain("minmax(0, 1fr)");
    expect(SHELL_CSS).toContain("min-width: 0");
    expect(SHELL_CSS.match(/minmax\(0, 1fr\)/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
  });

  it("rings the active burgundy pill with the inset on-accent box-shadow", () => {
    expect(SHELL_CSS).toContain("box-shadow: inset 0 0 0 2px var(--colors-on-accent)");
  });

  it("has the sticky frosted header at z-index 80", () => {
    expect(SHELL_CSS).toMatch(/\.site-header\s*\{[^}]*position: sticky/);
    expect(SHELL_CSS).toMatch(/\.site-header\s*\{[^}]*z-index: 80/);
    expect(SHELL_CSS).toMatch(/\.site-header-inner\s*\{[^}]*max-width: var\(--spacing-wrap\)/);
    expect(SHELL_CSS).toMatch(/\.site-header-inner\s*\{[^}]*grid-template-columns: 1fr auto 1fr/);
  });
});

describe("SHELL_CSS required selectors", () => {
  const selectors = [
    ".app",
    ".app-main",
    ".sidebar",
    ".sidebar-brand",
    ".sidebar-link",
    ".sidebar-link.is-active",
    ".sidebar-profile",
    ".sidebar-signin",
    ".sidebar-section-label",
    ".profile-monogram",
    ".profile-name",
    ".site-header",
    ".site-header-inner",
    ".site-header-brand",
    ".pill-nav",
    ".pill-list",
    ".pill-item",
    ".pill-item.is-active",
    ".pill-chev",
    ".pill-toggle",
    ".mega-blur",
    ".mega-panel",
    ".mega-inner",
    ".mega-col",
    ".mega-col--lead",
    ".mega-label",
    ".mega-link",
    ".mega-sub",
    ".site-footer",
    ".footer-grid",
    ".footer-brand",
    ".footer-brand-link",
    ".footer-heading",
    ".footer-list",
    ".footer-sources",
    ".footer-note",
    ".burger",
    ".burger-open",
    ".burger-close",
    ".mobile-menu",
    ".mobile-menu--open",
    ".mobile-menu-list",
    ".mobile-menu-label",
    ".toast-region",
    ".toast",
    ".toast--success",
    ".toast--error",
    ".toast-icon",
    ".toast-text",
    ".toast-title",
    ".toast-body",
    ".toast-dismiss",
    ".menu-wrap",
    ".menu-toggle",
    ".dropdown-menu",
    ".dropdown-menu a",
  ];

  for (const selector of selectors) {
    it(`includes ${selector}`, () => {
      expect(SHELL_CSS).toContain(selector);
    });
  }

  it("footer collapses to a 2-column grid below 768px", () => {
    expect(SHELL_CSS).toMatch(
      /@media \(max-width: 767px\)\s*\{[^}]*\.footer-grid\s*\{[^}]*grid-template-columns: 1fr 1fr/,
    );
  });

  it("keeps toast region pointer-transparent with interactive children", () => {
    expect(SHELL_CSS).toMatch(/\.toast-region\s*\{[^}]*pointer-events: none/);
    expect(SHELL_CSS).toMatch(/\.toast-region > \*[^}]*pointer-events: auto/);
    expect(SHELL_CSS).toMatch(/\.toast-region\s*\{[^}]*z-index: 90/);
  });

  it("anchors the toast at the bottom above the mobile safe area", () => {
    expect(SHELL_CSS).toMatch(
      /\.toast-region\s*\{[^}]*bottom: calc\(16px \+ env\(safe-area-inset-bottom, 0px\)\)/,
    );
  });

  it("truncates the sidebar profile name to one ellipsised line (polish round)", () => {
    expect(SHELL_CSS).toMatch(/\.profile-name\s*\{[^}]*white-space: nowrap/);
    expect(SHELL_CSS).toMatch(/\.profile-name\s*\{[^}]*text-overflow: ellipsis/);
    expect(SHELL_CSS).not.toMatch(/\.profile-name\s*\{[^}]*overflow-wrap: anywhere/);
  });

  it("keeps the burger 44x44 with both icons toggled by aria-expanded", () => {
    expect(SHELL_CSS).toMatch(/\.burger\s*\{[^}]*width: 44px/);
    expect(SHELL_CSS).toMatch(/\.burger\s*\{[^}]*height: 44px/);
    expect(SHELL_CSS).toMatch(/\.burger\[aria-expanded="true"\] \.burger-open\s*\{[^}]*display: none/);
    expect(SHELL_CSS).toMatch(/\.burger\[aria-expanded="false"\] \.burger-close\s*\{[^}]*display: none/);
  });

  it("rotates chevrons when their toggle is expanded", () => {
    expect(SHELL_CSS).toMatch(
      /\.pill-toggle\[aria-expanded="true"\] \.pill-chev\s*\{[^}]*transform: rotate\(180deg\)/,
    );
    expect(SHELL_CSS).toMatch(
      /\.menu-toggle\[aria-expanded="true"\] \.menu-chev\s*\{[^}]*transform: rotate\(180deg\)/,
    );
  });

  it("loads no external asset", () => {
    expect(SHELL_CSS).not.toContain("@import");
    expect(SHELL_CSS).not.toContain("url(");
    expect(SHELL_CSS).not.toContain("@font-face");
  });
});

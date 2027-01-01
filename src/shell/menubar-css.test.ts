/**
 * Chrome stylesheet contract: the platform ships the pinned canonical
 * menubar.css / footer.css / tokens.json artifacts and only appends the
 * platform layout integration rules. Proves token parity with the generated
 * tokens.css, canonical selector ownership, and the platform offsets that keep
 * sidebar/dashboard/discover layouts working under the fixed 52px bar.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { footerCss, menubarCss } from "../generated/design-system/adapters/worker.mjs";
import {
  FOOTER_CSS,
  MENUBAR_CSS,
  PLATFORM_MENUBAR_CSS,
  TOKENS_CSS,
} from "./menubar-css";

const TOKENS_FILE = readFileSync("src/generated/design-system/tokens.css", "utf8");

function cssVarsDefined(css: string): Map<string, string> {
  const vars = new Map<string, string>();
  for (const match of css.matchAll(/(--efr-[a-z0-9-]+):\s*([^;]+);/g)) {
    vars.set(match[1] ?? "", (match[2] ?? "").trim());
  }
  return vars;
}

describe("canonical artifact ownership", () => {
  it("MENUBAR_CSS is the canonical menubar.css followed by the platform integration rules", () => {
    expect(MENUBAR_CSS.startsWith(menubarCss)).toBe(true);
    expect(MENUBAR_CSS).toBe(`${menubarCss}\n\n${PLATFORM_MENUBAR_CSS}`);
    // canonical shared sheet carries the approved v11 selectors
    for (const selector of [
      ".site-header {",
      ".site-header .bar {",
      ".site-header .barInner {",
      ".site-header .brand {",
      ".site-header .account {",
      ".site-header .avatarBtn {",
      ".site-header .burger {",
      ".site-header .mega {",
      ".site-header .megaInner {",
      ".site-header .mm-auth {",
    ]) {
      expect(menubarCss, selector).toContain(selector);
    }
    // canonical values (52px bar via the token)
    expect(menubarCss).toContain("height: var(--efr-menubar-height)");
    expect(menubarCss).toContain("top: var(--efr-menubar-height)");
    // no retired local menubar classes are shipped
    expect(MENUBAR_CSS).not.toMatch(/\.mb-(top|nav|link|mega|burger|panel|signin|cta|avatar)\b/);
  });

  it("FOOTER_CSS is the pinned canonical footer.css (no local site-footer rules)", () => {
    expect(FOOTER_CSS).toBe(footerCss);
    expect(FOOTER_CSS).toContain(".efr-footer {");
    expect(FOOTER_CSS).toContain(".efr-footer .foot-cols {");
    expect(FOOTER_CSS).toContain(".efr-footer .foot-note {");
    expect(MENUBAR_CSS).not.toContain(".site-footer");
  });

  it("TOKENS_CSS emits every canonical tokens.json custom property with exact parity with tokens.css", () => {
    const canonical = cssVarsDefined(TOKENS_FILE);
    const emitted = cssVarsDefined(TOKENS_CSS);
    expect(canonical.size).toBe(64);
    expect(emitted.size).toBe(64);
    for (const [name, value] of canonical) {
      expect(emitted.get(name), name).toBe(value);
    }
    expect(TOKENS_CSS).toContain(":root {");
    expect(TOKENS_CSS).toContain("--efr-menubar-height: 52px;");
    expect(TOKENS_CSS).toContain("--efr-color-accent-hover: #9d1628;");
    expect(TOKENS_CSS).not.toContain("font-family");
  });

  it("every --efr-* variable referenced by the canonical sheets is defined in TOKENS_CSS", () => {
    const defined = new Set(cssVarsDefined(TOKENS_CSS).keys());
    const referenced = new Set<string>();
    for (const match of `${menubarCss}\n${footerCss}`.matchAll(/var\((--efr-[a-z0-9-]+)\)/g)) {
      referenced.add(match[1] ?? "");
    }
    expect(referenced.size).toBeGreaterThan(20);
    for (const name of referenced) {
      expect(defined.has(name), `undefined ${name}`).toBe(true);
    }
  });
});

describe("platform layout integration under the fixed canonical bar", () => {
  it("offsets the body, app shell, sidebar and dashboard chrome below the 52px bar", () => {
    expect(PLATFORM_MENUBAR_CSS).toContain(
      "padding-top: calc(var(--efr-menubar-height) + env(safe-area-inset-top, 0px))",
    );
    expect(PLATFORM_MENUBAR_CSS).toContain(
      ".sidebar {\n  top: calc(var(--efr-menubar-height) + env(safe-area-inset-top, 0px));",
    );
    expect(PLATFORM_MENUBAR_CSS).toContain(
      "height: calc(100vh - var(--efr-menubar-height) - env(safe-area-inset-top, 0px));",
    );
    expect(PLATFORM_MENUBAR_CSS).toContain(".dash-frame {");
    expect(PLATFORM_MENUBAR_CSS).toContain(
      ".dash-side {\n  top: calc(var(--efr-menubar-height) + var(--safe-top, 0px));",
    );
    expect(PLATFORM_MENUBAR_CSS).toContain(
      "body .skip-link:focus {\n  top: calc(var(--efr-menubar-height) + env(safe-area-inset-top, 0px) + 8px);",
    );
  });

  it("keeps the shared page padding standard (22px desktop / 16px <=760)", () => {
    expect(PLATFORM_MENUBAR_CSS).toContain("main:not(.dash-content) > :first-child {\n  padding-top: 22px;");
    expect(PLATFORM_MENUBAR_CSS).toContain("main:not(.dash-content) > :last-child {\n  padding-bottom: 22px;");
    expect(PLATFORM_MENUBAR_CSS).toMatch(
      /@media \(max-width: 760px\) \{[\s\S]*?main:not\(\.dash-content\) > :first-child \{ padding-top: 16px; \}/,
    );
    expect(PLATFORM_MENUBAR_CSS).toMatch(
      /@media \(max-width: 760px\) \{[\s\S]*?\.dash-content \{ padding-top: 16px; padding-bottom: 16px; \}/,
    );
  });

  it("blurs the page behind while the canonical behaviour sets body.menu-open", () => {
    expect(MENUBAR_CSS).toContain("body.menu-open main {");
    expect(PLATFORM_MENUBAR_CSS).toContain("filter: blur(16px) saturate(1.35)");
    expect(PLATFORM_MENUBAR_CSS).toContain("transform: scale(1.04)");
    expect(PLATFORM_MENUBAR_CSS).toContain("overflow-x: clip");
    expect(PLATFORM_MENUBAR_CSS).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("shows the canonical dashboard burger below 1024px on site-header--dash pages only", () => {
    expect(PLATFORM_MENUBAR_CSS).toMatch(
      /@media \(max-width: 1023px\) \{\s*\.site-header--dash \.burger \{ display: flex; \}/,
    );
    // shell/guest pages keep the canonical 760px flip (no dash class rule)
    const tabletBlock = PLATFORM_MENUBAR_CSS.slice(
      PLATFORM_MENUBAR_CSS.indexOf("@media (max-width: 1023px)"),
      PLATFORM_MENUBAR_CSS.indexOf("/* ---- canonical mobile panel"),
    );
    expect(tabletBlock.match(/\.burger/g) ?? []).toHaveLength(1);
  });

  it("re-shows the canonical mobile panel auth links inside an authenticated header", () => {
    // canonical menubar.css hides .signin/.cta anywhere under an authenticated
    // header; the adapter scopes the mobile panel auth block back on.
    expect(menubarCss).toContain(".site-header[data-session-state='authenticated'] .signin");
    expect(PLATFORM_MENUBAR_CSS).toContain(
      ".site-header[data-session-state='authenticated'] .mega .mm-auth .signin",
    );
    expect(PLATFORM_MENUBAR_CSS).toContain(
      ".site-header[data-session-state='authenticated'] .mega .mm-auth .cta",
    );
    expect(PLATFORM_MENUBAR_CSS).toContain("display: inline-block;");
  });

  it("styles the real POST sign-out button inside the canonical account mega", () => {
    expect(PLATFORM_MENUBAR_CSS).toContain(".site-header .site-signout {");
    expect(PLATFORM_MENUBAR_CSS).toContain(".site-header .site-signout-btn {");
    expect(PLATFORM_MENUBAR_CSS).toContain(".site-header button.cta {");
  });

  it("keeps the mobile panel scrollable and loads no external asset", () => {
    expect(PLATFORM_MENUBAR_CSS).toContain("#mega-mobile {");
    expect(PLATFORM_MENUBAR_CSS).toContain("overflow-y: auto;");
    expect(MENUBAR_CSS).not.toMatch(/url\(/);
    expect(FOOTER_CSS).not.toMatch(/url\(/);
    expect(MENUBAR_CSS).not.toContain("@import");
    const opens = (MENUBAR_CSS.match(/\{/g) ?? []).length;
    const closes = (MENUBAR_CSS.match(/\}/g) ?? []).length;
    expect(opens).toBe(closes);
  });
});

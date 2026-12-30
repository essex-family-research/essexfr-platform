/**
 * MENUBAR_CSS contract (src/shell/menubar-css.ts): mockup v11 values (52px
 * fixed frosted bar, 1280/22 container, mega grid, responsive 980/760/480),
 * the #9d1628 red confined to menubar scope, the page-behind blur while any
 * dropdown is open (with prefers-reduced-motion), and the shared page-padding
 * standard (22px desktop / 16px <=760 below the bar; breadcrumb at y=74/68).
 */
import { describe, expect, it } from "vitest";
import { MENUBAR_CSS } from "./menubar-css";
import { MENUBAR_SCRIPT } from "./menubar-script";

function rules(): string[] {
  return MENUBAR_CSS.split("}").map((r) => r.trim()).filter((r) => r !== "");
}

function ruleFor(selector: string): string {
  const found = rules().find((r) => r.includes(selector));
  expect(found, `rule for ${selector}`).toBeDefined();
  return found as string;
}

describe("MENUBAR_CSS — mockup v11 bar", () => {
  it("pins the fixed 52px frosted bar (mockup .top/.bar/.barInner)", () => {
    expect(ruleFor(".mb-top {")).toContain("position: fixed");
    expect(ruleFor(".mb-top {")).toContain("z-index: 100");
    const bar = ruleFor(".mb-bar {");
    expect(bar).toContain("rgba(251, 251, 253, 0.92)");
    expect(bar).toContain("backdrop-filter: saturate(180%) blur(20px)");
    const inner = ruleFor(".mb-bar-inner {");
    expect(inner).toContain("max-width: 1280px");
    expect(inner).toContain("height: 52px");
    expect(inner).toContain("padding: 0 22px");
    expect(inner).toContain("justify-content: space-between");
    expect(inner).toContain("gap: clamp(28px, 5vw, 72px)");
  });

  it("pins the nav, brand and account mockup numbers", () => {
    expect(ruleFor(".mb-nav {")).toContain("max-width: 560px");
    expect(ruleFor(".mb-nav a,\n.mb-nav button")).toContain("font-size: 14px");
    expect(ruleFor(".mb-brand {")).toContain("font-size: 16px");
    expect(ruleFor(".mb-brand {")).toContain("font-weight: 600");
    expect(ruleFor(".mb-logo {")).toContain("width: 36px");
  });

  it("pins the red #9d1628 CTA pill that NEVER wraps to two lines", () => {
    const cta = ruleFor(".mb-cta {");
    expect(cta).toContain("background: #9d1628");
    expect(cta).toContain("border-radius: 999px");
    expect(cta).toContain("white-space: nowrap");
    expect(cta).toContain("font-size: clamp(12px, 3.4vw, 14px)");
    expect(cta).toContain("padding: 9px clamp(12px, 3vw, 18px)");
    expect(ruleFor(".mb-signin {")).toContain("font-size: 14px");
    expect(ruleFor(".mb-signin {")).toContain("white-space: nowrap");
  });

  it("pins the logged-in avatar circle + triangle", () => {
    const avatar = ruleFor(".mb-avatar {");
    expect(avatar).toContain("width: 34px");
    expect(avatar).toContain("border-radius: 50%");
    expect(avatar).toContain("background: #000");
    const tri = ruleFor(".mb-tri {");
    expect(tri).toContain("border-top: 6px solid #000");
  });

  it("keeps the #9d1628 red confined to menubar scope (hover/CTA/focus only)", () => {
    const redRules = rules().filter((r) => r.includes("#9d1628"));
    expect(redRules.length).toBeGreaterThan(0);
    for (const rule of redRules) {
      const selector = rule.split("{")[0];
      expect(
        /\.mb-|body\.mb-open|\.sidebar|\.dash-|body \.skip-link|main/.test(selector),
        `red outside menubar/page scope: ${selector}`,
      ).toBe(true);
      // nav/link hovers and the CTA/focus ring are the only red carriers
      expect(selector).toMatch(/\.mb-nav|\.mb-cta|\.mb-signin|\.mb-panel-link|\.mb-big|\.mb-small|\.mb-top :focus-visible/);
    }
  });
});

describe("MENUBAR_CSS — mega dropdown", () => {
  it("pins the full-width frosted mega at top 52 with the mockup grid", () => {
    const mega = ruleFor(".mb-mega {");
    expect(mega).toContain("position: absolute");
    expect(mega).toContain("left: 0");
    expect(mega).toContain("right: 0");
    expect(mega).toContain("top: 52px");
    expect(mega).toContain("rgba(251, 251, 253, 0.96)");
    expect(mega).toContain("blur(24px)");
    expect(mega).toContain("visibility: hidden");
    const inner = ruleFor(".mb-mega-inner {");
    expect(inner).toContain("max-width: 1280px");
    expect(inner).toContain("padding: 36px 22px 52px");
    expect(inner).toContain("grid-template-columns: 1.15fr 0.85fr 1fr");
    expect(inner).toContain("gap: clamp(28px, 5vw, 56px)");
    expect(ruleFor(".mb-mega.open {")).toContain("opacity: 1");
    expect(ruleFor(".mb-mega.open {")).toContain("visibility: visible");
  });

  it("pins kicker/big/small link typography from the mockup", () => {
    expect(ruleFor(".mb-kicker {")).toContain("font-size: 13px");
    expect(ruleFor(".mb-kicker {")).toContain("color: #6e6e73");
    expect(ruleFor(".mb-big {")).toContain("font-size: 27px");
    expect(ruleFor(".mb-big {")).toContain("font-weight: 600");
    expect(ruleFor(".mb-small {")).toContain("font-size: 15px");
    expect(ruleFor(".mb-small {")).toContain("font-weight: 500");
    expect(ruleFor(".mb-handle {")).toContain("font-size: 15px");
  });
});

describe("MENUBAR_CSS — page-behind blur", () => {
  it("blurs + scales the page content while body.mb-open", () => {
    const open = ruleFor("body.mb-open main {");
    expect(open).toContain("filter: blur(16px) saturate(1.35)");
    expect(open).toContain("transform: scale(1.04)");
    expect(ruleFor("main {")).toContain("transform-origin: 50% 0");
    expect(ruleFor("main {")).toContain("transition: filter 0.35s ease, transform 0.35s ease");
    // clip at BOTH roots so the 1.04 scale never reports horizontal overflow
    expect(ruleFor("body.mb-open,\nhtml.mb-open {")).toContain("overflow-x: clip");
  });

  it("respects prefers-reduced-motion", () => {
    expect(MENUBAR_CSS).toContain("@media (prefers-reduced-motion: reduce)");
    const idx = MENUBAR_CSS.indexOf("@media (prefers-reduced-motion: reduce)");
    const block = MENUBAR_CSS.slice(idx);
    expect(block).toContain("transition: none");
  });

  it("offsets the fixed bar: body padding-top 52 (+ safe area)", () => {
    expect(ruleFor("body {")).toContain("padding-top: calc(52px + env(safe-area-inset-top, 0px))");
  });
});

describe("MENUBAR_CSS — page padding standard (supplement 2026-12-30)", () => {
  it("22px desktop / 16px <=760 top+bottom on the first/last page child", () => {
    const first = ruleFor("main:not(.dash-content) > :first-child {");
    expect(first).toContain("padding-top: 22px");
    const last = ruleFor("main:not(.dash-content) > :last-child {");
    expect(last).toContain("padding-bottom: 22px");
    expect(MENUBAR_CSS).toMatch(
      /@media \(max-width: 760px\) \{[^}]*main:not\(\.dash-content\) > :first-child \{ padding-top: 16px; \}/s,
    );
    const dash = ruleFor(".dash-content {");
    expect(dash).toContain("padding-top: 22px");
    expect(dash).toContain("padding-bottom: 22px");
    // dashboard content top padding (16 on phones) — same media block
    expect(MENUBAR_CSS).toMatch(
      /@media \(max-width: 760px\) \{[\s\S]*?\.dash-content \{ padding-top: 16px; padding-bottom: 16px; \}/,
    );
  });

  it("keeps sidebar/drawer/mobilebar functional under the fixed bar", () => {
    expect(ruleFor(".sidebar {")).toContain("top: calc(52px + env(safe-area-inset-top, 0px))");
    expect(ruleFor(".sidebar {")).toContain("height: calc(100vh - 52px");
    expect(ruleFor(".dash-side {")).toContain("top: calc(52px + var(--safe-top, 0px))");
    expect(ruleFor(".dash-mobilebar {")).toContain("top: calc(52px + var(--safe-top, 0px))");
    expect(ruleFor(".dash-drawer {")).toContain("top: calc(52px + var(--safe-top, 0px))");
    expect(ruleFor("body .skip-link:focus {")).toContain("calc(52px + env(safe-area-inset-top, 0px) + 8px)");
  });
});

describe("MENUBAR_CSS — responsive breakpoints (mockup 980/760/480)", () => {
  it("hides brand text <=980", () => {
    expect(MENUBAR_CSS).toContain("@media (max-width: 980px) {\n  .mb-brand span { display: none; }");
  });

  it("hides nav, shows burger, thins the bar <=760 — megas stay openable", () => {
    const block = MENUBAR_CSS.slice(MENUBAR_CSS.indexOf("@media (max-width: 760px)"));
    expect(block).toContain(".mb-nav { display: none; }");
    expect(block).toContain(".mb-burger { display: inline-flex; }");
    expect(block).toContain(".mb-bar-inner { gap: 12px; padding: 0 16px; }");
    // D1 fix: never display:none the megas — the avatar tap must open a
    // VISIBLE full-width account menu (mockup keeps .mega openable <=760).
    expect(MENUBAR_CSS).not.toContain(".mb-mega { display: none; }");
    expect(MENUBAR_CSS).not.toMatch(/\.mb-mega\s*\{[^}]*display:\s*none/);
  });

  it("collapses .mb-mega-inner to ONE mockup column <=760 (gap 26, pad 28/22/40)", () => {
    const block = MENUBAR_CSS.slice(MENUBAR_CSS.indexOf("@media (max-width: 760px)"));
    expect(block).toContain(
      ".mb-mega-inner { grid-template-columns: 1fr; gap: 26px; padding: 28px 22px 40px; }",
    );
    // side padding stays the mockup's 22px (not the page-shell 16px)
    expect(block).toContain("padding: 28px 22px 40px");
    expect(block).not.toContain("padding: 28px 16px 40px");
  });

  it("shows the dashboard burger below 1024 (single-bar replacement for .dash-mobilebar)", () => {
    expect(MENUBAR_CSS).toContain(
      "@media (max-width: 1023px) {\n  .mb-top--dash .mb-burger { display: inline-flex; }",
    );
    // shell/guest pages keep the mockup flip: no dash class => no burger
    // between 761-1023 (the rule is scoped to .mb-top--dash only)
    const tablet = MENUBAR_CSS.slice(
      MENUBAR_CSS.indexOf("@media (max-width: 1023px)"),
      MENUBAR_CSS.indexOf("@media (max-width: 480px)"),
    );
    expect(tablet.trim().endsWith("}")).toBe(true);
    expect(tablet.match(/\.mb-burger/g) ?? []).toHaveLength(1);
  });

  it("compact brand/logo/actions <=480", () => {
    const block = MENUBAR_CSS.slice(MENUBAR_CSS.indexOf("@media (max-width: 480px)"));
    expect(block).toContain(".mb-logo { width: 32px; height: 32px; }");
    expect(block).toContain(".mb-account { gap: 10px; }");
    expect(block).toContain(".mb-signin { font-size: 13px; }");
    expect(block).toContain(".mb-cta { padding: 8px 12px; }");
  });

  it("burger icon toggles through aria-expanded", () => {
    expect(MENUBAR_CSS).toContain('.mb-burger[aria-expanded="true"] .mb-burger-open { display: none; }');
    expect(MENUBAR_CSS).toContain('.mb-burger[aria-expanded="false"] .mb-burger-close { display: none; }');
  });

  it("gives every bar control a visible focus ring", () => {
    const focus = ruleFor(".mb-top :focus-visible {");
    expect(focus).toContain("outline: 2px solid #9d1628");
    expect(focus).toContain("outline-offset: 2px");
  });

  it("loads no external asset and defines the mobile panel as full-width frosted", () => {
    expect(MENUBAR_CSS).not.toMatch(/url\(/);
    expect(MENUBAR_CSS).not.toMatch(/@import/);
    const mobile = ruleFor(".mb-mobile {");
    expect(mobile).toContain("left: 0");
    expect(mobile).toContain("right: 0");
    expect(mobile).toContain("top: 52px");
    expect(mobile).toContain("rgba(251, 251, 253, 0.96)");
    expect(mobile).toContain("overflow-y: auto");
    expect(ruleFor(".mb-mobile.open {")).toContain("visibility: visible");
  });
});

describe("MENUBAR_CSS — injected alongside the menubar script", () => {
  it("exports non-empty CSS with balanced braces", () => {
    expect(MENUBAR_CSS.length).toBeGreaterThan(2000);
    const opens = (MENUBAR_CSS.match(/\{/g) ?? []).length;
    const closes = (MENUBAR_CSS.match(/\}/g) ?? []).length;
    expect(opens).toBe(closes);
    void MENUBAR_SCRIPT;
  });
});

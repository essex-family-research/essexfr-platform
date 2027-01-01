// Discover design adapter (task 1.3) + colour-literal scan for new Discover
// code: the adapter wraps the approved mockup tokens/icons; new code and CSS
// consume `var(--disc-*)` / `discoverIcon()` and add no raw colour literals.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DISCOVER_ADAPTER_CSS,
  DISCOVER_CSS_VARS,
  DISCOVER_ICON_NAMES,
  DISCOVER_TOKENS,
  discoverIcon,
} from "./design-adapter";
import { GUEST_CSS } from "./guest-css";
import { GUEST_SCRIPT } from "./guest-script";

function readSibling(name: string): string {
  return readFileSync(resolve(process.cwd(), "src/community", name), "utf8");
}

/** Drop comments before scanning so approved colour names in doc comments
 *  (e.g. "Burgundy #8b071c") are not mistaken for code literals. */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
}

describe("Discover design adapter — tokens and CSS custom properties", () => {
  it("exposes the approved neutral tokens (palette, type, radius, spacing, breakpoints)", () => {
    expect(DISCOVER_TOKENS.palette.ink).toBe("#1d1d1f");
    expect(DISCOVER_TOKENS.palette.surface).toBe("#ffffff");
    expect(DISCOVER_TOKENS.palette.band).toBe("#f5f5f7");
    expect(DISCOVER_TOKENS.palette.accent).toBe("#8b071c");
    expect(DISCOVER_TOKENS.type.serif).toContain("Georgia");
    expect(DISCOVER_TOKENS.radius.pill).toBe("980px");
    expect(DISCOVER_TOKENS.radius.card).toBe("28px");
    expect(DISCOVER_TOKENS.radius.panel).toBe("18px");
    expect(DISCOVER_TOKENS.breakpoints.mobile).toBe(760);
    expect(DISCOVER_TOKENS.breakpoints.narrow).toBe(400);
    expect(DISCOVER_TOKENS.breakpoints.listStack).toBe(767);
    expect(DISCOVER_TOKENS.breakpoints.tablet).toBe(880);
    expect(DISCOVER_TOKENS.spacing.gutter).toBe("22px");
  });

  it("publishes every adapter custom property and prepends them to GUEST_CSS", () => {
    expect(DISCOVER_ADAPTER_CSS.startsWith(":root{")).toBe(true);
    for (const name of Object.values(DISCOVER_CSS_VARS)) {
      expect(DISCOVER_ADAPTER_CSS, name).toContain(name + ":");
    }
    expect(GUEST_CSS.startsWith(DISCOVER_ADAPTER_CSS)).toBe(true);
    // Values are the approved mockup values (accent uses rgb(139 7 28) so the
    // legacy pinned test still sees #8b071c only on the .btn rule).
    expect(DISCOVER_ADAPTER_CSS).toContain("--disc-color-ink:#1d1d1f");
    expect(DISCOVER_ADAPTER_CSS).toContain("--disc-color-band:#f5f5f7");
    expect(DISCOVER_ADAPTER_CSS).toContain("--disc-color-accent:rgb(139 7 28)");
    expect(DISCOVER_ADAPTER_CSS).toContain("--disc-radius-panel:18px");
    expect(DISCOVER_ADAPTER_CSS).toContain("--disc-breakpoint-mobile:760px");
    // The adapter itself introduces no second #8b071c literal into GUEST_CSS.
    expect([...GUEST_CSS.matchAll(/#8b071c/gi)]).toHaveLength(1);
  });
});

describe("Discover design adapter — icon lookup", () => {
  it("returns the approved inline SVG icons by neutral name", () => {
    expect(DISCOVER_ICON_NAMES.sort()).toEqual(["burger", "chevron", "grid", "list", "search"]);
    for (const name of DISCOVER_ICON_NAMES) {
      const svg = discoverIcon(name);
      expect(svg, name).toContain("<svg");
      expect(svg, name).toContain('aria-hidden="true"');
      expect(svg, name).toContain('focusable="false"');
      expect(svg, name).toContain('stroke="currentColor"');
    }
    expect(discoverIcon("chevron")).toContain('width="11" height="11"');
    expect(discoverIcon("burger")).toContain('width="22" height="22"');
    expect(discoverIcon("search")).toContain('width="19" height="19"');
    expect(discoverIcon("grid")).toContain('<rect x="3" y="3" width="7" height="7" rx="1"/>');
    expect(discoverIcon("list")).toContain('<line x1="8" y1="6" x2="21" y2="6"/>');
    // Unknown names return empty (never a fallback icon or glyph).
    expect(discoverIcon("not-an-icon")).toBe("");
  });
});

describe("Discover colour-literal scan — new modules consume the adapter", () => {
  // New render/script modules added or populated in tasks 1.2–1.4 must not
  // carry raw colour literals (hex, rgb/rgba, hsl). Pinned legacy CSS rules
  // keep their approved literal output; the adapter owns new values.
  const colourLiteral = /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/;
  const newModules = [
    "filters.ts",
    "results.ts",
    "cards.ts",
    "guest.ts",
    "view.ts",
    "script/overlays.ts",
    "script/dom.ts",
    "script/status.ts",
    "script/criteria.ts",
    "script/history.ts",
    "script/client.ts",
    "script/typing.ts",
    "script/results-ui.ts",
    "script/cards.ts",
    "script/slideshow.ts",
    "script/reveal.ts",
    "script/boot.ts",
  ];

  it("contains no colour literals in the new Discover TS modules", () => {
    for (const name of newModules) {
      const source = stripComments(readSibling(name));
      expect(source, name).not.toMatch(colourLiteral);
    }
  });

  it("styles the new overlay/picker rules only with adapter custom properties", () => {
    const overlayRules = GUEST_CSS.split("\n").filter((line) =>
      /\.g-overlay-panel|\.g-overlays|\.g-themes-fallback/.test(line),
    );
    expect(overlayRules.length).toBeGreaterThanOrEqual(6);
    const joined = overlayRules.join("\n");
    expect(joined).not.toMatch(colourLiteral);
    expect(joined).toContain("var(--disc-color-surface)");
    expect(joined).toContain("var(--disc-color-ink)");
    expect(joined).toContain("var(--disc-shadow-overlay)");
    expect(joined).toContain("var(--disc-radius-panel)");
    // Mobile bottom sheet: fixed, 12px inset, max-height 70dvh, overflow auto.
    expect(joined).toContain("inset:auto 12px 12px 12px");
    expect(joined).toContain("max-height:70dvh");
    expect(joined).toContain("overflow:auto");
    // The overlay controller itself ships no colour literals.
    expect(GUEST_SCRIPT).not.toMatch(colourLiteral);
  });
});

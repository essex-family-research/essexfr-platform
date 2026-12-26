import { describe, expect, it } from "vitest";
import { rootCss, tokens } from "./tokens";

/* ---- WCAG relative luminance / contrast, implemented here ---- */

function srgbToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (match === null) throw new Error(`not a 6-digit hex colour: ${hex}`);
  const value = parseInt(match[1], 16);
  const r = (value >> 16) & 0xff;
  const g = (value >> 8) & 0xff;
  const b = value & 0xff;
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

function hueAndSaturation(hex: string): { hue: number; saturation: number } {
  const value = parseInt(hex.slice(1), 16);
  const r = ((value >> 16) & 0xff) / 255;
  const g = ((value >> 8) & 0xff) / 255;
  const b = (value & 0xff) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let hue = 0;
  if (delta !== 0) {
    if (max === r) hue = 60 * (((g - b) / delta) % 6);
    else if (max === g) hue = 60 * ((b - r) / delta + 2);
    else hue = 60 * ((r - g) / delta + 4);
  }
  if (hue < 0) hue += 360;
  // HSV saturation: stable near white, unlike HSL's.
  const saturation = max === 0 ? 0 : delta / max;
  return { hue, saturation };
}

describe("design tokens", () => {
  it("uses burgundy #8b071c as the sole accent", () => {
    expect(tokens.colors.accent).toBe("#8b071c");
  });

  it("keeps the static type scale exact", () => {
    expect(tokens.type.h1).toBe("clamp(34px, 7vw, 76px)");
    expect(tokens.type.h2).toBe("clamp(27px, 5vw, 56px)");
    expect(tokens.type.sub).toBe("clamp(15.5px, 2.4vw, 23px)");
    expect(tokens.type.kicker).toBe("clamp(13px, 1.6vw, 15px)");
    expect(tokens.type.mobile.h1).toBe("clamp(30px, 8.6vw, 38px)");
    expect(tokens.type.mobile.h2).toBe("clamp(25px, 7vw, 32px)");
    expect(tokens.type.lineHeight.h1).toBe("1.04");
    expect(tokens.type.lineHeight.h2).toBe("1.08");
    expect(tokens.type.letterSpacing.h1).toBe("-0.018em");
  });

  it("emits every token as a :root custom property", () => {
    const css = rootCss();
    expect(css.startsWith(":root {")).toBe(true);
    for (const name of [
      "--colors-accent",
      "--colors-ink",
      "--colors-gray",
      "--colors-bg",
      "--colors-cream",
      "--colors-footer-bg",
      "--colors-footer-text",
      "--colors-footer-muted",
      "--colors-on-accent",
      "--type-h1",
      "--type-h2",
      "--type-sub",
      "--type-kicker",
      "--type-mobile-h1",
      "--type-mobile-h2",
      "--type-line-height-h1",
      "--type-letter-spacing-h1",
      "--spacing-section-pad",
      "--radius-card",
      "--breakpoints-mobile",
    ]) {
      expect(css).toContain(`${name}:`);
    }
    // Colour values travel verbatim from the token set.
    expect(css).toContain(`--colors-accent: ${tokens.colors.accent};`);
    expect(css).toContain(`--type-h1: ${tokens.type.h1};`);
  });

  it("keeps body text contrast at 4.5:1 or more", () => {
    expect(contrastRatio(tokens.colors.ink, tokens.colors.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens.colors.gray, tokens.colors.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(tokens.colors.gray, tokens.colors.tile)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps footer contrast pairs at 4.5:1 or more", () => {
    expect(contrastRatio(tokens.colors.footerText, tokens.colors.footerBg)).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(
      contrastRatio(tokens.colors.footerMuted, tokens.colors.footerBg),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps accent pairs at 4.5:1 or more", () => {
    // Burgundy chip/kicker copy on the cream band.
    expect(contrastRatio(tokens.colors.accent, tokens.colors.cream)).toBeGreaterThanOrEqual(4.5);
    // White on the burgundy fills (primary button, account pill, skip link).
    expect(contrastRatio(tokens.colors.onAccent, tokens.colors.accent)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps focus indicators at 3:1 or more against adjacent colours", () => {
    // Burgundy focus outline on the page background.
    expect(contrastRatio(tokens.colors.accent, tokens.colors.bg)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(tokens.colors.accent, tokens.colors.tile)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(tokens.colors.accent, tokens.colors.cream)).toBeGreaterThanOrEqual(3);
    // White inner ring on the burgundy fills.
    expect(contrastRatio(tokens.colors.onAccent, tokens.colors.accent)).toBeGreaterThanOrEqual(3);
  });

  it("excludes the legacy greys and any second accent", () => {
    const all = JSON.stringify(tokens).toLowerCase();
    expect(all).not.toContain("#86868b");
    expect(all).not.toContain("#6e6e73");
    // Every chromatic colour in the set is burgundy-family (red hue);
    // no blue (or other second) accent exists. Cool neutrals sit at ~0
    // saturation and are not accents.
    for (const value of Object.values(tokens.colors)) {
      const { hue, saturation } = hueAndSaturation(value);
      if (saturation >= 0.2) {
        const redFamily = hue >= 330 || hue <= 20;
        expect(redFamily).toBe(true);
      }
    }
  });
});

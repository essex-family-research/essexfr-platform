/**
 * Design tokens — single source of truth for the editorial design system.
 *
 * Every colour literal in src/design lives in `tokens` below; all other
 * modules reference the emitted CSS custom properties (`var(--...)`) only.
 * Numeric values are emitted as pixel lengths by `rootCss()`.
 */

export interface ColorTokens {
  /** Sole accent colour. Burgundy is the only accent in the system. */
  accent: string;
  /** Body copy. */
  ink: string;
  /** Headline / title copy. */
  title: string;
  /** Quiet secondary copy (breadcrumbs, meta, captions). */
  gray: string;
  /** Default page background. */
  bg: string;
  /** Flat low-saturation section band. */
  tile: string;
  /** Warm cream section band and chip ground. */
  cream: string;
  /** Card / raised surface. */
  surface: string;
  /** Flat low-saturation footer band. */
  footerBg: string;
  /** Primary footer copy — 9.0:1 on footerBg (WCAG contrast, computed). */
  footerText: string;
  /** Muted footer copy — 5.5:1 on footerBg (WCAG contrast, computed). */
  footerMuted: string;
  /** Text/icons on the accent colour. */
  onAccent: string;
  /** Opaque mobile menu panel. */
  menuBg: string;
}

export interface FontTokens {
  sans: string;
  serif: string;
}

export interface TypeTokens {
  /** Exact static scale: clamp(34px, 7vw, 76px). */
  h1: string;
  /** Exact static scale: clamp(27px, 5vw, 56px). */
  h2: string;
  h3: string;
  /** Exact static "sub" role: clamp(15.5px, 2.4vw, 23px). */
  sub: string;
  small: string;
  /** Exact static scale: clamp(13px, 1.6vw, 15px). */
  kicker: string;
  /** Mobile overrides from the static scale (max-width 767px). */
  mobile: {
    h1: string;
    h2: string;
  };
  /** Line heights from the static scale (unitless). */
  lineHeight: {
    h1: string;
    h2: string;
  };
  /** Letter spacing from the static scale (em). */
  letterSpacing: {
    h1: string;
  };
}

export interface SpacingTokens {
  /** One token for equal padding on every section (and the footer). */
  sectionPad: string;
  wrap: number;
  gutter: number;
}

export interface RadiusTokens {
  card: number;
  fig: number;
  control: number;
  pill: number;
}

export interface ShadowTokens {
  card: string;
  raised: string;
}

export interface MotionTokens {
  durations: {
    fast: string;
    base: string;
  };
  easing: {
    standard: string;
    emphasized: string;
  };
}

export interface BreakpointTokens {
  /** First desktop width: menubar shows all items at >= this, burger below it. */
  mobile: number;
  tablet: number;
  desktop: number;
}

export interface DesignTokens {
  colors: ColorTokens;
  fonts: FontTokens;
  type: TypeTokens;
  spacing: SpacingTokens;
  radius: RadiusTokens;
  shadows: ShadowTokens;
  motion: MotionTokens;
  breakpoints: BreakpointTokens;
}

export const tokens: DesignTokens = {
  colors: {
    accent: "#8b071c",
    ink: "#1d1d1f",
    title: "#000000",
    gray: "#5f5f64",
    bg: "#fbfbfd",
    tile: "#f5f5f7",
    cream: "#fdf6f2",
    surface: "#ffffff",
    footerBg: "#eceef1",
    footerText: "#3f3f44",
    footerMuted: "#5f5f64",
    onAccent: "#ffffff",
    menuBg: "#fffdfa",
  },
  fonts: {
    sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    serif: 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif',
  },
  type: {
    h1: "clamp(34px, 7vw, 76px)",
    h2: "clamp(27px, 5vw, 56px)",
    h3: "clamp(21px, 2.4vw, 28px)",
    sub: "clamp(15.5px, 2.4vw, 23px)",
    small: "clamp(13.5px, 1.2vw, 15.5px)",
    kicker: "clamp(13px, 1.6vw, 15px)",
    mobile: {
      h1: "clamp(30px, 8.6vw, 38px)",
      h2: "clamp(25px, 7vw, 32px)",
    },
    lineHeight: {
      h1: "1.04",
      h2: "1.08",
    },
    letterSpacing: {
      h1: "-0.018em",
    },
  },
  spacing: {
    sectionPad: "clamp(64px, 9vw, 110px)",
    // FROZEN for the Phase 1 legacy goldens: the legacy showcase prints live
    // token values byte-exactly (tests/fixtures/phase1-golden.json), so this
    // number must never change. The menubar v11 container (1280px + 22/16px
    // side padding) is a px literal in the v50-only .wrap rule — see
    // src/design/components.ts.
    wrap: 1120,
    gutter: 24,
  },
  radius: {
    card: 18,
    fig: 10,
    control: 12,
    pill: 999,
  },
  shadows: {
    card: "0 2px 8px rgba(29, 29, 31, 0.05), 0 14px 34px rgba(29, 29, 31, 0.07)",
    raised: "0 4px 12px rgba(29, 29, 31, 0.08), 0 18px 44px rgba(29, 29, 31, 0.1)",
  },
  motion: {
    durations: {
      fast: "150ms",
      base: "240ms",
    },
    easing: {
      standard: "cubic-bezier(0.4, 0, 0.2, 1)",
      emphasized: "cubic-bezier(0.22, 1, 0.36, 1)",
    },
  },
  breakpoints: {
    mobile: 768,
    tablet: 960,
    desktop: 1120,
  },
};

/** Numbers become pixel lengths; strings are emitted verbatim. */
export function formatTokenValue(value: string | number): string {
  return typeof value === "number" ? `${value}px` : value;
}

function toKebab(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

function collectVars(prefix: string, value: unknown, out: string[]): void {
  if (typeof value === "string" || typeof value === "number") {
    out.push(`  --${prefix}: ${formatTokenValue(value)};`);
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      collectVars(`${prefix}-${toKebab(key)}`, child, out);
    }
  }
}

/** Emits the whole token tree as `:root` custom properties. */
export function rootCss(): string {
  const lines: string[] = [];
  for (const [group, value] of Object.entries(tokens)) {
    collectVars(toKebab(group), value, lines);
  }
  return `:root {\n${lines.join("\n")}\n}`;
}

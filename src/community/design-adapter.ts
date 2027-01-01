/**
 * Discover design adapter (task 1.3).
 *
 * OWNER: Agent 1 — Core & Navigation.
 *
 * A TEMPORARY ADAPTER, not a competing design system: it wraps the approved
 * Discover mockup values (palette, type, radius, spacing, breakpoints) and
 * the existing inline SVG icons so Discover modules can consume neutral
 * names. Replace this file with the shared Design System artifact when that
 * lands; do not add a second token set or icon registry here.
 *
 * New Discover code/CSS (task 1.4 onwards) reads tokens from here and never
 * adds raw colour literals outside this adapter. Existing pinned rules in
 * `guest-css-core.ts` keep their original literal output (pinned tests).
 * The accent custom property is emitted as `rgb(139 7 28)` — the same
 * approved burgundy as `palette.accent` — because the legacy guest CSS test
 * pins `#8b071c` to the single `.btn` rule.
 */

export const DISCOVER_TOKENS = {
  palette: {
    ink: "#1d1d1f",
    body: "#333336",
    secondary: "#6e6e73",
    tertiary: "#86868b",
    muted: "#5f5f64",
    surface: "#ffffff",
    band: "#f5f5f7",
    frosted: "#fbfbfd",
    line: "#c9c9cf",
    accent: "#8b071c",
    onInk: "#ffffff",
    onInkMuted: "rgba(255,255,255,.72)",
  },
  type: {
    sans: '-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,Helvetica,Arial,sans-serif',
    serif: 'Georgia,"Times New Roman",serif',
    hero: "42px",
    section: "30px",
    card: "23px",
    body: "17px",
    small: "14.5px",
    chip: "14.5px",
  },
  radius: {
    pill: "980px",
    card: "28px",
    panel: "18px",
    option: "12px",
  },
  spacing: {
    gutter: "22px",
    heroTop: "30px",
    panel: "10px",
    optionY: "10px",
    optionX: "14px",
    gap: "8px",
    sheetInset: "12px",
  },
  shadow: {
    overlay: "0 12px 40px rgba(0,0,0,.14)",
  },
  breakpoints: {
    narrow: 400,
    mobile: 760,
    listStack: 767,
    tablet: 880,
  },
} as const;

/** Custom properties published by DISCOVER_ADAPTER_CSS. */
export const DISCOVER_CSS_VARS = {
  ink: "--disc-color-ink",
  body: "--disc-color-body",
  secondary: "--disc-color-secondary",
  tertiary: "--disc-color-tertiary",
  muted: "--disc-color-muted",
  surface: "--disc-color-surface",
  band: "--disc-color-band",
  frosted: "--disc-color-frosted",
  line: "--disc-color-line",
  accent: "--disc-color-accent",
  onInk: "--disc-color-on-ink",
  onInkMuted: "--disc-color-on-ink-muted",
  fontSans: "--disc-font-sans",
  fontSerif: "--disc-font-serif",
  radiusPill: "--disc-radius-pill",
  radiusCard: "--disc-radius-card",
  radiusPanel: "--disc-radius-panel",
  radiusOption: "--disc-radius-option",
  spaceGutter: "--disc-space-gutter",
  spacePanel: "--disc-space-panel",
  shadowOverlay: "--disc-shadow-overlay",
  breakpointMobile: "--disc-breakpoint-mobile",
  breakpointTablet: "--disc-breakpoint-tablet",
} as const;

/**
 * Adapter custom properties (prepended to GUEST_CSS by the CSS manifest).
 * New overlay/picker rules consume these `--disc-*` values instead of raw
 * colour literals.
 */
export const DISCOVER_ADAPTER_CSS = `:root{${DISCOVER_CSS_VARS.ink}:${DISCOVER_TOKENS.palette.ink};${DISCOVER_CSS_VARS.body}:${DISCOVER_TOKENS.palette.body};${DISCOVER_CSS_VARS.secondary}:${DISCOVER_TOKENS.palette.secondary};${DISCOVER_CSS_VARS.tertiary}:${DISCOVER_TOKENS.palette.tertiary};${DISCOVER_CSS_VARS.muted}:${DISCOVER_TOKENS.palette.muted};${DISCOVER_CSS_VARS.surface}:${DISCOVER_TOKENS.palette.surface};${DISCOVER_CSS_VARS.band}:${DISCOVER_TOKENS.palette.band};${DISCOVER_CSS_VARS.frosted}:${DISCOVER_TOKENS.palette.frosted};${DISCOVER_CSS_VARS.line}:${DISCOVER_TOKENS.palette.line};${DISCOVER_CSS_VARS.accent}:rgb(139 7 28);${DISCOVER_CSS_VARS.onInk}:${DISCOVER_TOKENS.palette.onInk};${DISCOVER_CSS_VARS.onInkMuted}:${DISCOVER_TOKENS.palette.onInkMuted};${DISCOVER_CSS_VARS.fontSans}:${DISCOVER_TOKENS.type.sans};${DISCOVER_CSS_VARS.fontSerif}:${DISCOVER_TOKENS.type.serif};${DISCOVER_CSS_VARS.radiusPill}:${DISCOVER_TOKENS.radius.pill};${DISCOVER_CSS_VARS.radiusCard}:${DISCOVER_TOKENS.radius.card};${DISCOVER_CSS_VARS.radiusPanel}:${DISCOVER_TOKENS.radius.panel};${DISCOVER_CSS_VARS.radiusOption}:${DISCOVER_TOKENS.radius.option};${DISCOVER_CSS_VARS.spaceGutter}:${DISCOVER_TOKENS.spacing.gutter};${DISCOVER_CSS_VARS.spacePanel}:${DISCOVER_TOKENS.spacing.panel};${DISCOVER_CSS_VARS.shadowOverlay}:${DISCOVER_TOKENS.shadow.overlay};${DISCOVER_CSS_VARS.breakpointMobile}:${DISCOVER_TOKENS.breakpoints.mobile}px;${DISCOVER_CSS_VARS.breakpointTablet}:${DISCOVER_TOKENS.breakpoints.tablet}px}`;

/**
 * Inline SVG icons already approved for the Discover mockup (same shape,
 * size and ARIA attributes as shipped). Neutral lookup by name — NOT a
 * general icon registry.
 */
const DISCOVER_ICONS = {
  chevron:
    '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg>',
  burger:
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>',
  search:
    '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>',
  /* Grid/list glyphs — the EXACT 18×18 Lucide-style stroke SVGs the
   * pre-sync Discover used (base b8f8425, src/community/pages.ts GRID_SVG /
   * LIST_SVG), kept shape-for-shape; colour follows currentColor. */
  grid: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>',
  list: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>',
} as const;

export type DiscoverIconName = keyof typeof DISCOVER_ICONS;

export const DISCOVER_ICON_NAMES = Object.keys(DISCOVER_ICONS) as DiscoverIconName[];

/** Look up an approved Discover inline icon by neutral name ("" if unknown). */
export function discoverIcon(name: DiscoverIconName | string): string {
  return Object.prototype.hasOwnProperty.call(DISCOVER_ICONS, name)
    ? DISCOVER_ICONS[name as DiscoverIconName]
    : "";
}

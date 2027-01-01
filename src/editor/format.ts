/**
 * Phase 4 — Core Editor formatting vocabulary.
 *
 * Closed token allowlists shared by the editor renderer, the inline client
 * script (injected as a JSON object), the studio working-copy validation and
 * the public markdown renderer. Keeping the vocabulary closed means no
 * author-controlled CSS, font stacks, colours or raw HTML can reach a page,
 * while every supported control still persists its exact formatting.
 */

export const EDITOR_MARKS = [
  "bold",
  "italic",
  "underline",
  "strike",
  "subscript",
  "superscript",
] as const;
export type EditorMark = (typeof EDITOR_MARKS)[number];

export const EDITOR_FONT_FAMILIES = ["georgia", "arial", "times", "courier"] as const;
export type EditorFontFamily = (typeof EDITOR_FONT_FAMILIES)[number];
export const EDITOR_FONT_LABELS: Record<EditorFontFamily, string> = {
  georgia: "Georgia",
  arial: "Arial",
  times: "Times New Roman",
  courier: "Courier New",
};
export const EDITOR_FONT_STACKS: Record<EditorFontFamily, string> = {
  georgia: "Georgia, 'Times New Roman', serif",
  arial: "Arial, Helvetica, sans-serif",
  times: "'Times New Roman', Times, serif",
  courier: "'Courier New', Courier, monospace",
};

export const EDITOR_FONT_SIZES = ["12", "14", "16", "18", "20", "24", "28", "32"] as const;
export type EditorFontSize = (typeof EDITOR_FONT_SIZES)[number];

export const EDITOR_TEXT_COLORS = ["ink", "burgundy", "green", "blue", "ochre", "muted"] as const;
export type EditorTextColor = (typeof EDITOR_TEXT_COLORS)[number];
export const EDITOR_TEXT_COLOR_LABELS: Record<EditorTextColor, string> = {
  ink: "Ink",
  burgundy: "Burgundy",
  green: "Green",
  blue: "Blue",
  ochre: "Ochre",
  muted: "Muted grey",
};
export const EDITOR_TEXT_COLOR_HEX: Record<EditorTextColor, string> = {
  ink: "#1d1d1f",
  burgundy: "#7a1f2b",
  green: "#31572c",
  blue: "#1d4e89",
  ochre: "#8a5a19",
  muted: "#5f6368",
};

export const EDITOR_HIGHLIGHTS = ["yellow", "green", "blue", "pink"] as const;
export type EditorHighlight = (typeof EDITOR_HIGHLIGHTS)[number];
export const EDITOR_HIGHLIGHT_LABELS: Record<EditorHighlight, string> = {
  yellow: "Yellow",
  green: "Green",
  blue: "Blue",
  pink: "Pink",
};
export const EDITOR_HIGHLIGHT_HEX: Record<EditorHighlight, string> = {
  yellow: "#fff3a3",
  green: "#d7f0d1",
  blue: "#d6e8fb",
  pink: "#fbd9e2",
};

export const EDITOR_ALIGNS = ["left", "center", "right", "justify"] as const;
export type EditorAlign = (typeof EDITOR_ALIGNS)[number];

export const EDITOR_INDENTS = [0, 1, 2, 3] as const;
export type EditorIndent = (typeof EDITOR_INDENTS)[number];
export const EDITOR_INDENT_PX = 24;

export const EDITOR_LINE_HEIGHTS = ["1", "1.15", "1.5", "2"] as const;
export type EditorLineHeight = (typeof EDITOR_LINE_HEIGHTS)[number];

/** Optional block-level formatting stored on text and list blocks. */
export interface EditorBlockFormat {
  align?: EditorAlign;
  indent?: EditorIndent;
  lineHeight?: EditorLineHeight;
}

function rgbOf(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgb(${r}, ${g}, ${b})`;
}

/** Token maps injected into EDITOR_SCRIPT in one stable JSON blob. */
export const EDITOR_FORMAT = {
  marks: EDITOR_MARKS,
  fontFamilies: EDITOR_FONT_FAMILIES,
  fontLabels: EDITOR_FONT_LABELS,
  fontStacks: EDITOR_FONT_STACKS,
  fontSizes: EDITOR_FONT_SIZES,
  textColors: EDITOR_TEXT_COLORS,
  colorHex: EDITOR_TEXT_COLOR_HEX,
  highlights: EDITOR_HIGHLIGHTS,
  highlightHex: EDITOR_HIGHLIGHT_HEX,
  aligns: EDITOR_ALIGNS,
  indents: EDITOR_INDENTS,
  indentPx: EDITOR_INDENT_PX,
  lineHeights: EDITOR_LINE_HEIGHTS,
  colorRgb: Object.fromEntries(
    EDITOR_TEXT_COLORS.map((token) => [rgbOf(EDITOR_TEXT_COLOR_HEX[token]), token]),
  ) as Record<string, string>,
  highlightRgb: Object.fromEntries(
    EDITOR_HIGHLIGHTS.map((token) => [rgbOf(EDITOR_HIGHLIGHT_HEX[token]), token]),
  ) as Record<string, string>,
} as const;

/** Canonical marks order inside a run (renderer + serializer). */
export function canonicalMarks(marks: readonly string[] | undefined): EditorMark[] {
  const set = new Set(marks ?? []);
  return EDITOR_MARKS.filter((mark) => set.has(mark));
}

/** CSS value → token helpers (used by studio conversion + tests). */
export function fontFamilyToken(value: string): EditorFontFamily | null {
  const first = value.split(",")[0]?.trim().replace(/^['"]|['"]$/g, "").toLowerCase() ?? "";
  for (const [token, name] of Object.entries(EDITOR_FONT_LABELS)) {
    if (name.toLowerCase() === first) return token as EditorFontFamily;
  }
  return null;
}

export function fontSizeToken(value: string): EditorFontSize | null {
  const match = /^(\d+(?:\.\d+)?)px$/i.exec(value.trim());
  if (!match) return null;
  return (EDITOR_FONT_SIZES as readonly string[]).includes(match[1]) ? (match[1] as EditorFontSize) : null;
}

function cssColorToHex(value: string): string | null {
  const v = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(v)) return v;
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*[\d.]+)?\s*\)$/.exec(v);
  if (!rgb) return null;
  return `#${[rgb[1], rgb[2], rgb[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("")}`;
}

export function colorTokenFromCss(value: string): EditorTextColor | null {
  const hex = cssColorToHex(value);
  if (!hex) return null;
  for (const token of EDITOR_TEXT_COLORS) if (EDITOR_TEXT_COLOR_HEX[token] === hex) return token;
  return null;
}

export function highlightTokenFromCss(value: string): EditorHighlight | null {
  const hex = cssColorToHex(value);
  if (!hex) return null;
  for (const token of EDITOR_HIGHLIGHTS) if (EDITOR_HIGHLIGHT_HEX[token] === hex) return token;
  return null;
}

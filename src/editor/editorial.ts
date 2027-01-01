/**
 * Phase 5 — Professional Editorial Layout vocabulary (closed allowlists) and
 * the parser for the ASCII-only layout markers the studio projects into
 * `bodyMarkdown` (mirrored in `editorial-studio/src/editor/editorial.ts`).
 *
 * Markers (never raw HTML; every rendered value is escaped):
 *   document: {{efr:doc|t=modern;a=ink}}
 *   figure:   {{efr:fig|a=left;s=small;w=off}}
 *   table:    {{efr:table|a=center;h=0;cap=...|H1~H2#C1~C2}}
 *
 * Unknown keys/values are ignored; malformed markers never render as markup —
 * the renderer falls back to escaped plain text. Values stay inside the same
 * closed token allowlists used by the editor controls, studio validation and
 * the markdown renderer.
 */

export const EDITOR_THEMES = ["editorial", "modern", "archive"] as const;
export type EditorTheme = (typeof EDITOR_THEMES)[number];
export const EDITOR_THEME_LABELS: Record<EditorTheme, string> = {
  editorial: "Editorial",
  modern: "Modern",
  archive: "Archive",
};

export const EDITOR_ACCENTS = ["burgundy", "ink", "green", "blue", "ochre"] as const;
export type EditorAccent = (typeof EDITOR_ACCENTS)[number];
export const EDITOR_ACCENT_LABELS: Record<EditorAccent, string> = {
  burgundy: "Burgundy",
  ink: "Ink",
  green: "Green",
  blue: "Blue",
  ochre: "Ochre",
};
export const EDITOR_ACCENT_HEX: Record<EditorAccent, string> = {
  burgundy: "#7a1f2b",
  ink: "#1d1d1f",
  green: "#31572c",
  blue: "#1d4e89",
  ochre: "#8a5a19",
};

export const EDITOR_FIGURE_SIZES = ["small", "medium", "large"] as const;
export type EditorFigureSize = (typeof EDITOR_FIGURE_SIZES)[number];
export const EDITOR_FIGURE_SIZE_LABELS: Record<EditorFigureSize, string> = {
  small: "Small",
  medium: "Medium",
  large: "Large",
};

export const EDITOR_TABLE_ALIGNS = ["left", "center", "full"] as const;
export type EditorTableAlign = (typeof EDITOR_TABLE_ALIGNS)[number];
export const EDITOR_TABLE_ALIGN_LABELS: Record<EditorTableAlign, string> = {
  left: "Left",
  center: "Centre",
  full: "Full width",
};

/** Phase 6 — optional table templates; "standard" is the Phase 5 default. */
export const EDITOR_TABLE_TEMPLATES = ["standard", "evidence-matrix", "evidence-comparison"] as const;
export type EditorTableTemplate = (typeof EDITOR_TABLE_TEMPLATES)[number];
export const EDITOR_TABLE_TEMPLATE_LABELS: Record<EditorTableTemplate, string> = {
  standard: "Standard",
  "evidence-matrix": "Evidence matrix",
  "evidence-comparison": "Evidence comparison",
};
export const DEFAULT_TABLE_TEMPLATE: EditorTableTemplate = "standard";

export const EDITOR_TABLE_LIMITS = {
  rows: 20,
  columns: 6,
  cellChars: 300,
  captionChars: 240,
} as const;

export const DEFAULT_THEME: EditorTheme = "editorial";
export const DEFAULT_ACCENT: EditorAccent = "burgundy";
export const DEFAULT_FIGURE_SIZE: EditorFigureSize = "medium";

export type EditorFigureAlignment = "left" | "right" | "full";

export function isEditorTheme(value: unknown): value is EditorTheme {
  return typeof value === "string" && (EDITOR_THEMES as readonly string[]).includes(value);
}

export function isEditorAccent(value: unknown): value is EditorAccent {
  return typeof value === "string" && (EDITOR_ACCENTS as readonly string[]).includes(value);
}

export function isEditorFigureSize(value: unknown): value is EditorFigureSize {
  return typeof value === "string" && (EDITOR_FIGURE_SIZES as readonly string[]).includes(value);
}

export function isEditorTableAlign(value: unknown): value is EditorTableAlign {
  return typeof value === "string" && (EDITOR_TABLE_ALIGNS as readonly string[]).includes(value);
}

export function isEditorTableTemplate(value: unknown): value is EditorTableTemplate {
  return typeof value === "string" && (EDITOR_TABLE_TEMPLATES as readonly string[]).includes(value);
}

/* ----------------------------------------------------------- marker parsing */

export interface ParsedDocMarker {
  theme?: EditorTheme;
  accent?: EditorAccent;
}

export interface ParsedFigureMarker {
  alignment?: EditorFigureAlignment;
  size?: EditorFigureSize;
  wrap?: boolean;
}

export interface ParsedTableBlock {
  rows: string[][];
  headerRow: boolean;
  caption: string;
  align: EditorTableAlign;
  template?: EditorTableTemplate;
}

const DOC_MARKER_RE = /^\{\{efr:doc\|([^|{}]*)\}\}$/;
const FIGURE_MARKER_RE = /^\{\{efr:fig\|([^|{}]*)\}\}$/;
const TABLE_MARKER_RE = /^\{\{efr:table\|([^\n]*)\}\}$/;

function parseAttrs(attrs: string): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const part of attrs.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 1) continue;
    out.push([part.slice(0, eq).trim(), part.slice(eq + 1).trim()]);
  }
  return out;
}

/** `{{efr:doc|t=modern;a=ink}}` → tokens; null when the line is not a marker. */
export function parseDocMarker(line: string): ParsedDocMarker | null {
  const match = DOC_MARKER_RE.exec(line.trim());
  if (!match) return null;
  const out: ParsedDocMarker = {};
  for (const [key, value] of parseAttrs(match[1])) {
    if (key === "t" && isEditorTheme(value)) out.theme = value;
    else if (key === "a" && isEditorAccent(value)) out.accent = value;
  }
  return out;
}

/** `{{efr:fig|a=left;s=small;w=off}}` → layout tokens; null when not a marker. */
export function parseFigureMarker(line: string): ParsedFigureMarker | null {
  const match = FIGURE_MARKER_RE.exec(line.trim());
  if (!match) return null;
  const out: ParsedFigureMarker = {};
  for (const [key, value] of parseAttrs(match[1])) {
    if (key === "a" && (value === "left" || value === "right" || value === "full")) {
      out.alignment = value;
    } else if (key === "s" && isEditorFigureSize(value)) {
      out.size = value;
    } else if (key === "w") {
      if (value === "off") out.wrap = false;
      else if (value === "on") out.wrap = true;
    }
  }
  return out;
}

/** Split on a delimiter that is not backslash-escaped (linear scan). */
function splitEscaped(text: string, delimiter: string): string[] {
  const out: string[] = [];
  let current = "";
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "\\" && i + 1 < text.length) {
      current += ch + text[i + 1];
      i += 1;
    } else if (ch === delimiter) {
      out.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  out.push(current);
  return out;
}

function unescapeTableText(text: string): string {
  return text.replace(/\\([\\~#|{}])/g, "$1");
}

/**
 * `{{efr:table|attrs|row~row#row~row}}` → validated table; null when the line
 * is not a marker or the structure is malformed/over the closed limits (the
 * caller then renders the line as escaped plain text — never as markup).
 */
export function parseTableMarker(line: string): ParsedTableBlock | null {
  const match = TABLE_MARKER_RE.exec(line.trim());
  if (!match) return null;
  const inner = match[1];
  const bar = inner.indexOf("|");
  const attrText = bar >= 0 ? inner.slice(0, bar) : inner;
  const bodyText = bar >= 0 ? inner.slice(bar + 1) : "";
  let align: EditorTableAlign = "left";
  let headerRow = true;
  let caption = "";
  let template: EditorTableTemplate | undefined;
  for (const [key, value] of parseAttrs(attrText)) {
    if (key === "a") {
      if (value === "center" || value === "full") align = value;
      else if (value !== "left") return null;
    } else if (key === "tpl") {
      if (!isEditorTableTemplate(value)) return null;
      if (value !== DEFAULT_TABLE_TEMPLATE) template = value;
    } else if (key === "h") {
      if (value === "0") headerRow = false;
      else if (value !== "1") return null;
    } else if (key === "cap" && value.length > 0) {
      if (value.length > EDITOR_TABLE_LIMITS.captionChars * 3) return null;
      try {
        caption = decodeURIComponent(value).replace(/\s+/g, " ").trim();
      } catch {
        return null;
      }
      if (caption.length > EDITOR_TABLE_LIMITS.captionChars) return null;
    }
  }
  if (bodyText.length === 0) return null;
  const rawRows = splitEscaped(bodyText, "#");
  if (rawRows.length < 1 || rawRows.length > EDITOR_TABLE_LIMITS.rows) return null;
  let columns = -1;
  const rows: string[][] = [];
  for (const rawRow of rawRows) {
    const cells = splitEscaped(rawRow, "~").map((cell) => unescapeTableText(cell).trim());
    if (columns === -1) columns = cells.length;
    if (cells.length !== columns) return null;
    if (cells.length < 1 || cells.length > EDITOR_TABLE_LIMITS.columns) return null;
    if (cells.some((cell) => cell.length > EDITOR_TABLE_LIMITS.cellChars)) return null;
    rows.push(cells);
  }
  const parsed: ParsedTableBlock = { rows, headerRow, caption, align };
  if (template) parsed.template = template;
  return parsed;
}

/* ------------------------------------------------- literal marker escaping (QA F2) */

/**
 * Studio projection sentinel-escapes literal author text `{{efr` as
 * `{{\uE000efr` so it can never be parsed as a layout marker. The renderer
 * restores it in visible (already escaped) text AFTER marker parsing.
 */
export const LITERAL_EFR_ESCAPE = "{{\uE000efr";

export function restoreLiteralMarkers(text: string): string {
  // Phase 5 F2 form `{{\uE000efr` and the QA F1 run form `{{\uE000` (any
  // literal `{{` in author text) both restore to visible text after marker
  // parsing. Standalone U+E000 sentinels are never produced by the studio.
  return text.split(LITERAL_EFR_ESCAPE).join("{{efr").split("{{\uE000").join("{{");
}

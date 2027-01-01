/**
 * Phase 6 — References & citation style (platform side).
 *
 * One module owns the published-markdown grammar that carries the additive
 * Phase 6 document metadata from the studio projection to the public reader
 * without any DB migration:
 *
 *   {{efr:style|essexfr-compact}}            citation style directive (line)
 *   {{efr:note|N}}                           inline endnote reference (N = 1-based)
 *   {{efr:notes|<percent-encoded JSON>}}     endnotes block (string[] texts)
 *   {{efr:rb|<type>|<percent-encoded JSON>}} simple research block
 *
 * Payloads are percent-encoded JSON so a directive can never contain the
 * `|`, `{` or `}` delimiters the parser splits on. Everything is escaped
 * again at render time; malformed directives degrade to nothing.
 */

export const CITATION_STYLES = ["essexfr-compact", "numbered"] as const;
export type CitationStyle = (typeof CITATION_STYLES)[number];
export const DEFAULT_CITATION_STYLE: CitationStyle = "numbered";

export interface EditorNote {
  id: string;
  text: string;
}

export interface ReferenceSourceLike {
  id?: string;
  label: string;
  citationText?: string;
  url?: string;
  archiveRef?: string;
}

export const STYLE_COMPACT_DIRECTIVE = "{{efr:style|essexfr-compact}}";
export const STYLE_NUMBERED_DIRECTIVE = "{{efr:style|numbered}}";
export const NOTES_DIRECTIVE_RE = /^\{\{efr:notes\|([^|{}]+)\}\}$/;
export const NOTE_REF_RE = /\{\{efr:note\|([0-9]{1,3})\}\}/g;

/** Directive line emitted by the studio conversion for a document style. */
export function citationStyleDirective(style: CitationStyle): string {
  return style === "essexfr-compact" ? STYLE_COMPACT_DIRECTIVE : "";
}

/** Citation style declared by a published body (default: numbered). */
export function citationStyleFromMarkdown(markdown: string): CitationStyle {
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === STYLE_COMPACT_DIRECTIVE) return "essexfr-compact";
    if (line === STYLE_NUMBERED_DIRECTIVE) return "numbered";
  }
  return DEFAULT_CITATION_STYLE;
}

/** In-text marker: numbered `[1]` / EssexFR compact superscript `1`. */
export function citationMarkerText(style: CitationStyle, n: number): string {
  return style === "essexfr-compact" ? String(n) : `[${n}]`;
}

export function encodeDirectivePayload(value: unknown): string {
  return encodeURIComponent(JSON.stringify(value));
}

export function decodeDirectivePayload(raw: string): unknown {
  try {
    return JSON.parse(decodeURIComponent(raw));
  } catch {
    return null;
  }
}

const NOTE_MAX = 50;
const NOTE_TEXT_MAX = 500;
const BAD_CONTROL_RE =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/;

/** Decode an endnotes block payload; invalid entries are dropped. */
export function decodeNotesPayload(raw: string): string[] {
  const value = decodeDirectivePayload(raw);
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (out.length >= NOTE_MAX) break;
    if (typeof item !== "string") continue;
    const text = item.trim();
    if (text.length === 0 || text.length > NOTE_TEXT_MAX) continue;
    if (BAD_CONTROL_RE.test(text) || /[\r\n]/.test(text)) continue;
    out.push(text);
  }
  return out;
}

/* -------------------------------------------------------------------------
 * Deterministic local source checks (the "Verify links" control)
 *
 * There is no external link-checking service, so this is honest local
 * validation of URL shape, archive reference shape and duplicates. Nothing is
 * fetched over the network; the UI labels the result "local check".
 * The editor script ships a parity copy (editor-script.test.ts extracts it
 * and compares it against this function).
 * ---------------------------------------------------------------------- */

export interface SourceCheckResult {
  label: string;
  ok: boolean;
  issues: string[];
}

const RAW_HTML_RE = /<\s*[A-Za-z!/?]/;

export function checkSourcesLocal(sources: readonly ReferenceSourceLike[]): SourceCheckResult[] {
  return sources.map((source, index) => {
    const issues: string[] = [];
    const label = (source.label ?? "").trim();
    const citationText = (source.citationText ?? "").trim();
    const url = (source.url ?? "").trim();
    const archive = (source.archiveRef ?? "").trim();
    if (label === "") issues.push("The source label is missing.");
    if (citationText === "") issues.push("The citation text is missing.");
    if (RAW_HTML_RE.test(label) || RAW_HTML_RE.test(citationText)) {
      issues.push("Text fields must not contain raw HTML.");
    }
    if (url !== "") {
      if (!url.startsWith("https://")) {
        issues.push("The URL must start with https://.");
      } else {
        if (url.length > 2048) issues.push("The URL is longer than 2048 characters.");
        if (/\s/.test(url) || BAD_CONTROL_RE.test(url)) {
          issues.push("The URL contains spaces or control characters.");
        }
        try {
          const parsed = new URL(url);
          if (parsed.protocol !== "https:") issues.push("The URL must use https.");
          if (parsed.username || parsed.password) issues.push("The URL contains credentials.");
        } catch {
          issues.push("The URL is not a valid absolute URL.");
        }
      }
    }
    if (archive !== "") {
      if (archive.length > 500) issues.push("The archive reference is longer than 500 characters.");
      if (/[\r\n]/.test(archive)) issues.push("The archive reference must be a single line.");
      if (BAD_CONTROL_RE.test(archive) || RAW_HTML_RE.test(archive)) {
        issues.push("The archive reference contains unsafe characters.");
      }
      if (!/[A-Za-z0-9]/.test(archive)) issues.push("The archive reference needs at least one letter or digit.");
    }
    if (url === "" && archive === "") issues.push("Add an HTTPS URL or an archive reference.");
    for (let i = 0; i < index; i += 1) {
      const other = sources[i];
      const sameUrl = url !== "" && url === (other.url ?? "").trim();
      const sameArchive =
        archive !== "" && archive.toLowerCase() === (other.archiveRef ?? "").trim().toLowerCase();
      const otherCitation = (other.citationText ?? "").trim().toLowerCase();
      const sameCitation = citationText.toLowerCase() !== "" && citationText.toLowerCase() === otherCitation;
      if (sameUrl || sameArchive || sameCitation) {
        issues.push(`Looks like a duplicate of ${(other.label ?? "").trim() || `source ${i + 1}`}.`);
        break;
      }
    }
    return { label: label || `Source ${index + 1}`, ok: issues.length === 0, issues };
  });
}

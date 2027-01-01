/**
 * Phase 6 — simple research blocks (Family Tree, Person Profile, Timeline)
 * and endnotes rendering shared by the editor SSR and the public markdown
 * reader.
 *
 * Two entry points:
 *   * renderResearchBlockHtml(block, opts) — trusted, fully escaped markup
 *     built from an already validated canonical block (editor) or from a
 *     decoded directive payload (reader);
 *   * parseResearchBlockPayload(type, raw) — strict decode of the
 *     percent-encoded JSON payload carried by `{{efr:rb|type|payload}}`.
 *
 * Every text field is escaped with escapeHtml/escapeAttr. Unknown payload
 * keys are ignored; malformed payloads return null (the directive is dropped).
 */

import { escapeAttr, escapeHtml } from "../design/components";
import { decodeDirectivePayload, type EditorNote } from "./references";

export const RESEARCH_BLOCK_TYPES = ["familyTree", "personProfile", "timeline"] as const;
export type ResearchBlockType = (typeof RESEARCH_BLOCK_TYPES)[number];

export interface FamilyTreePerson {
  name: string;
  relation?: string;
  born?: string;
  died?: string;
}

export interface FamilyTreeBlock {
  type: "familyTree";
  title: string;
  people: FamilyTreePerson[];
}

export interface PersonProfileBlock {
  type: "personProfile";
  name: string;
  relation?: string;
  born?: string;
  died?: string;
  residence?: string;
  note?: string;
  sourceId?: string;
}

export interface TimelineEvent {
  date: string;
  text: string;
}

export interface TimelineBlock {
  type: "timeline";
  title: string;
  events: TimelineEvent[];
}

export type ResearchBlock = FamilyTreeBlock | PersonProfileBlock | TimelineBlock;

export const RESEARCH_BLOCK_LINE_RE =
  /^\{\{efr:rb\|(familyTree|personProfile|timeline)\|([^|{}]+)\}\}$/;

export function isResearchBlockType(value: unknown): value is ResearchBlockType {
  return typeof value === "string" && (RESEARCH_BLOCK_TYPES as readonly string[]).includes(value);
}

export function isResearchBlock(block: { type: unknown }): block is ResearchBlock {
  return isResearchBlockType(block.type);
}

/** Payload stored in data-ed-payload / directive: the block without `type`. */
export function researchBlockPayload(block: ResearchBlock): Record<string, unknown> {
  const payload: Record<string, unknown> = { ...block };
  delete payload.type;
  return payload;
}

/* -------------------------------------------------------------------------
 * Strict decode of directive payloads → canonical block (or null)
 * ---------------------------------------------------------------------- */

const LIMITS = {
  title: 120,
  name: 120,
  relation: 80,
  date: 40,
  residence: 120,
  note: 500,
  people: 20,
  events: 20,
  eventText: 200,
  noteText: 500,
  notes: 50,
} as const;

const BAD_CONTROL_RE =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/;
const RAW_HTML_RE = /<\s*[A-Za-z!/?]/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readLine(value: unknown, max: number, required: boolean): string | null {
  if (value === undefined || value === null) return required ? null : "";
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (required && text.length === 0) return null;
  if (text.length > max) return null;
  if (/[\r\n]/.test(text)) return null;
  if (BAD_CONTROL_RE.test(text) || RAW_HTML_RE.test(text)) return null;
  return text;
}

function readOptional(value: unknown, max: number): { ok: true; value?: string } | { ok: false } {
  if (value === undefined || value === null || value === "") return { ok: true };
  const text = readLine(value, max, false);
  if (text === null) return { ok: false };
  return text === "" ? { ok: true } : { ok: true, value: text };
}

/** Decode and validate a research block directive payload. */
export function parseResearchBlockPayload(type: string, raw: string): ResearchBlock | null {
  if (!isResearchBlockType(type)) return null;
  const payload = decodeDirectivePayload(raw);
  if (!isPlainObject(payload)) return null;
  return validateDecodedBlock(type, payload);
}

function validateDecodedBlock(type: ResearchBlockType, payload: Record<string, unknown>): ResearchBlock | null {
  if (type === "familyTree") {
    const title = readLine(payload.title, LIMITS.title, false);
    if (title === null) return null;
    if (!Array.isArray(payload.people)) return null;
    if (payload.people.length < 1 || payload.people.length > LIMITS.people) return null;
    const people: FamilyTreePerson[] = [];
    for (const item of payload.people) {
      if (!isPlainObject(item)) return null;
      const name = readLine(item.name, LIMITS.name, true);
      if (name === null) return null;
      const relation = readOptional(item.relation, LIMITS.relation);
      const born = readOptional(item.born, LIMITS.date);
      const died = readOptional(item.died, LIMITS.date);
      if (!relation.ok || !born.ok || !died.ok) return null;
      const person: FamilyTreePerson = { name };
      if (relation.value) person.relation = relation.value;
      if (born.value) person.born = born.value;
      if (died.value) person.died = died.value;
      people.push(person);
    }
    return { type: "familyTree", title, people };
  }
  if (type === "personProfile") {
    const name = readLine(payload.name, LIMITS.name, true);
    if (name === null) return null;
    const relation = readOptional(payload.relation, LIMITS.relation);
    const born = readOptional(payload.born, LIMITS.date);
    const died = readOptional(payload.died, LIMITS.date);
    const residence = readOptional(payload.residence, LIMITS.residence);
    const note = readOptional(payload.note, LIMITS.note);
    if (!relation.ok || !born.ok || !died.ok || !residence.ok || !note.ok) return null;
    const block: PersonProfileBlock = { type: "personProfile", name };
    if (relation.value) block.relation = relation.value;
    if (born.value) block.born = born.value;
    if (died.value) block.died = died.value;
    if (residence.value) block.residence = residence.value;
    if (note.value) block.note = note.value;
    if (payload.sourceId !== undefined && payload.sourceId !== null && payload.sourceId !== "") {
      if (typeof payload.sourceId !== "string" || !UUID_RE.test(payload.sourceId)) return null;
      block.sourceId = payload.sourceId.toLowerCase();
    }
    return block;
  }
  const title = readLine(payload.title, LIMITS.title, false);
  if (title === null) return null;
  if (!Array.isArray(payload.events)) return null;
  if (payload.events.length < 1 || payload.events.length > LIMITS.events) return null;
  const events: TimelineEvent[] = [];
  for (const item of payload.events) {
    if (!isPlainObject(item)) return null;
    const date = readLine(item.date, LIMITS.date, true);
    const text = readLine(item.text, LIMITS.eventText, true);
    if (date === null || text === null) return null;
    events.push({ date, text });
  }
  return { type: "timeline", title, events };
}

/* -------------------------------------------------------------------------
 * Renderers (all text escaped; no author HTML can reach the output)
 * ---------------------------------------------------------------------- */

export interface ResearchRenderOptions {
  /** Editor SSR: adds data-ed-research/payload/rb-id, contenteditable=false and Edit/Remove buttons. */
  editor?: boolean;
  /** Stable DOM id used by the editor script to locate the block while editing. */
  blockId?: string;
  /** Optional linked-source label (resolved by the editor SSR from model.sources). */
  sourceLabel?: string;
}

function metaLine(parts: readonly (string | undefined)[]): string[] {
  return parts.filter((part): part is string => typeof part === "string" && part.length > 0);
}

function familyTreeHtml(block: FamilyTreeBlock): string {
  const items = block.people
    .map((person) => {
      const meta = metaLine([
        person.relation,
        person.born ? `b. ${person.born}` : undefined,
        person.died ? `d. ${person.died}` : undefined,
      ]);
      const metaHtml = meta.length
        ? `<span class="rb-meta">${escapeHtml(meta.join(" · "))}</span>`
        : "";
      return `<li><b class="rb-name">${escapeHtml(person.name)}</b>${metaHtml}</li>`;
    })
    .join("");
  return `<ul class="rb-people">${items}</ul>`;
}

function personProfileHtml(block: PersonProfileBlock, sourceLabel?: string): string {
  const facts: Array<[string, string | undefined]> = [
    ["Relation", block.relation],
    ["Born", block.born],
    ["Died", block.died],
    ["Residence", block.residence],
  ];
  const rows = facts
    .filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].length > 0)
    .map(([label, value]) => `<div class="rb-fact"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`)
    .join("");
  const dl = rows ? `<dl class="rb-facts">${rows}</dl>` : "";
  const note = block.note ? `<p class="rb-note">${escapeHtml(block.note)}</p>` : "";
  const source = sourceLabel
    ? `<p class="rb-source">Linked source: ${escapeHtml(sourceLabel)}</p>`
    : "";
  return `${dl}${note}${source}`;
}

function timelineHtml(block: TimelineBlock): string {
  const items = block.events
    .map(
      (event) =>
        `<li><time class="rb-date">${escapeHtml(event.date)}</time><span class="rb-text">${escapeHtml(
          event.text,
        )}</span></li>`,
    )
    .join("");
  return `<ol class="rb-events">${items}</ol>`;
}

const KICKERS: Record<ResearchBlockType, string> = {
  familyTree: "Family tree",
  personProfile: "Person profile",
  timeline: "Timeline",
};

/** Trusted, fully escaped research-block markup for editor and reader. */
export function renderResearchBlockHtml(block: ResearchBlock, opts: ResearchRenderOptions = {}): string {
  const type = block.type;
  const kicker = KICKERS[type];
  let heading: string;
  let body: string;
  if (type === "familyTree") {
    heading = block.title || "Family tree";
    body = familyTreeHtml(block);
  } else if (type === "personProfile") {
    heading = block.name;
    body = personProfileHtml(block, opts.sourceLabel);
  } else {
    heading = block.title || "Timeline";
    body = timelineHtml(block);
  }
  const attrs = opts.editor
    ? ` data-ed-research="${escapeAttr(type)}" data-ed-payload="${escapeAttr(
        JSON.stringify(researchBlockPayload(block)),
      )}" data-ed-rb-id="${escapeAttr(opts.blockId ?? "rb")}" contenteditable="false"`
    : "";
  const label = kicker.toLowerCase();
  const actions = opts.editor
    ? `<div class="rb-actions"><button type="button" class="rb-btn" data-act="edit-research" aria-label="Edit ${escapeAttr(
        label,
      )}" title="Edit ${escapeAttr(label)}">Edit</button><button type="button" class="rb-btn rb-btn--danger" data-act="remove-research" aria-label="Remove ${escapeAttr(
        label,
      )}" title="Remove ${escapeAttr(label)}">Remove</button></div>`
    : "";
  return `<div class="research-block research-${escapeAttr(type)}" data-rb="${escapeAttr(type)}"${attrs}>
<div class="rb-head"><div class="rb-heading"><div class="rb-kicker">${escapeHtml(
    kicker,
  )}</div><h3 class="rb-title">${escapeHtml(heading)}</h3></div>${actions}</div>
${body}
</div>`;
}

/* -------------------------------------------------------------------------
 * Reader notes (endnotes rendered from the {{efr:notes|...}} directive)
 * ---------------------------------------------------------------------- */

export function noteRefHtml(n: number): string {
  return `<sup class="note-ref"><a href="#research-note-${n}">${n}</a></sup>`;
}

export function renderNotesSectionHtml(notes: readonly string[]): string {
  if (notes.length === 0) return "";
  const items = notes
    .map((text, index) => `<li id="research-note-${index + 1}">${escapeHtml(text)}</li>`)
    .join("");
  return `<section class="research-notes" aria-labelledby="research-notes-heading">
<h2 id="research-notes-heading">Notes</h2>
<ol class="research-notes-list">${items}</ol>
</section>`;
}

/** Editor SSR endnotes section (mirrors the script's refreshNotes markup). */
export function renderEditorNotesHtml(notes: readonly EditorNote[]): string {
  if (notes.length === 0) return "";
  const items = notes
    .map((note) => `<li data-ed-note-item="${escapeAttr(note.id)}">${escapeHtml(note.text)}</li>`)
    .join("");
  return `<div class="refs ed-notes" id="ed-notes" data-ed-synthetic="notes" contenteditable="false"><div class="refs-h">Notes</div><ol id="ed-notes-list">${items}</ol></div>`;
}

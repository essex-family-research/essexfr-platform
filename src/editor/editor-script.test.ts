// EDITOR_SCRIPT invariants (V50-04 M4): the pinned CSP hash must be the
// base64 SHA-256 of the exact shipped bytes; the body stays inside the
// SHELL/BLOG hygiene envelope (no HTML sinks, no eval, no storage, no
// sendBeacon, no backslash/backtick/placeholder); autosave obeys the frozen
// client rules (1.5 s debounce, >=2 s gap, If-Match, 409 pause, 429
// Retry-After, keepalive on pagehide/visibilitychange); the engine runs the
// Gate 0 frozen Jodit config; and every data-act renderEditorMain emits has a
// handler — except Version history, which is visibly disabled on purpose.

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { CHECK_LABELS, SOON_TEXT, humanChecklistDetail, renderEditorMain } from "./render";
import { EDITOR_SCRIPT, EDITOR_SCRIPT_HASH } from "./editor-script";
import { REAL_RIBBON_ACTS, SOON_RIBBON_ACTS } from "./ribbon-inventory";
import { EDITOR_TOOLTIPS } from "./tooltips";
import type { EditorModel } from "./types";
import { v50Csp, SHELL_SCRIPT_HASH } from "../shell/script-hash";
import { MENUBAR_SCRIPT_HASH } from "../shell/menubar-script";

function sha256Base64(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("base64");
}

const MINIMAL_MODEL: EditorModel = {
  articleId: "0b8f2a4e-1c3d-4f6a-9b21-7f0a2c5d9e11",
  version: 7,
  savedAt: "2026-12-28T11:40:00.000Z",
  title: "T",
  summary: "",
  seoDescription: "",
  document: { schemaVersion: 1, blocks: [] },
  sources: [],
  images: [],
  terms: [],
  facetIds: [],
  categoryIds: [],
  tags: [],
  coverMediaId: null,
  requestedVisibility: "PRIVATE",
  visibility: "PRIVATE",
  status: "DRAFT",
  checklist: { items: [], passed: 0, total: 11 },
  byline: { authorName: "Michael J", minutesRead: 1 },
  saveState: "saved",
  shareRecipients: [],
  facetOptions: [],
  discoverCardHtml: "",
  hasPendingRevision: false,
  viewerRole: "MEMBER",
};

describe("EDITOR_SCRIPT hash and CSP", () => {
  it("pins EDITOR_SCRIPT_HASH to the base64 SHA-256 of the exact script", () => {
    expect(sha256Base64(EDITOR_SCRIPT)).toBe(EDITOR_SCRIPT_HASH);
    expect(EDITOR_SCRIPT_HASH).toMatch(/^[A-Za-z0-9+/]{43}=$/);
  });

  it("is a plain template literal body: no backslashes, backticks or template placeholders", () => {
    expect(EDITOR_SCRIPT).not.toContain(String.fromCharCode(92));
    expect(EDITOR_SCRIPT).not.toContain(String.fromCharCode(96));
    expect(EDITOR_SCRIPT).not.toContain("${");
  });

  it("serves beside the shell + menubar hashes in the generic v50 CSP without unsafe-inline", () => {
    // Generic v50Csp shape test (base = SHELL + MENUBAR + extras). The editor
    // ROUTE keeps its own editorCsp() — it renders no menubar and never lists
    // the menubar hash (asserted separately in app/editor route tests).
    const csp = v50Csp([EDITOR_SCRIPT_HASH]);
    expect(csp).toContain(
      `script-src 'sha256-${SHELL_SCRIPT_HASH}' 'sha256-${MENUBAR_SCRIPT_HASH}' 'sha256-${EDITOR_SCRIPT_HASH}'`,
    );
    expect(csp.match(/sha256-/g)).toHaveLength(3);
    expect(csp.split("script-src")[1]?.split(";")[0] ?? "").not.toContain("unsafe-inline");
  });

  it("parses as JavaScript with the pinned bytes (node --check equivalent)", () => {
    expect(() => new Function(EDITOR_SCRIPT)).not.toThrow();
  });
});

describe("EDITOR_SCRIPT hygiene", () => {
  const forbidden: ReadonlyArray<[string, RegExp]> = [
    ["innerHTML", /innerHTML/],
    ["outerHTML", /outerHTML/],
    ["insertAdjacentHTML", /insertAdjacentHTML/],
    ["document.write", /document\.write/],
    ["eval", /(^|[^A-Za-z0-9_$])eval([^A-Za-z0-9_$]|$)/],
    ["Function(", /(^|[^A-Za-z0-9_$])Function\s*\(/],
    ["XMLHttpRequest", /XMLHttpRequest/],
    ["WebSocket", /WebSocket/],
    ["sendBeacon", /sendBeacon/],
    ["localStorage", /localStorage/],
    ["sessionStorage", /sessionStorage/],
    ["document.cookie", /document\.cookie/],
    ["console.", /console\./],
    ["location.hash", /location\.hash/],
    ["hashchange", /hashchange/],
    ["closing script tag", /<\/script>/],
    ["template interpolation", /\$\{/],
    ["unsafe-inline", /unsafe-inline/],
    ["dangerouslySetInnerHTML", /dangerouslySetInnerHTML/],
  ];

  it("contains no forbidden tokens (DOM sinks, eval, storage, beacon, console)", () => {
    for (const [label, pattern] of forbidden) {
      expect(EDITOR_SCRIPT, `forbidden pattern ${label}`).not.toMatch(pattern);
    }
  });

  it("uses same-origin fetch as its only network API (connect-src 'self')", () => {
    expect(EDITOR_SCRIPT).toContain("fetch(");
    expect(EDITOR_SCRIPT).not.toMatch(/fetch\s*\(\s*["']https?:/);
  });

  it("boots defensively: guards the root and the hidden state JSON before anything else", () => {
    expect(EDITOR_SCRIPT.indexOf('document.querySelector("[data-ed-root]")')).toBeGreaterThan(0);
    expect(EDITOR_SCRIPT.indexOf('if (!root) return;')).toBeLessThan(EDITOR_SCRIPT.indexOf("JSON.parse"));
    expect(EDITOR_SCRIPT).toContain("DOMContentLoaded");
  });
});

describe("EDITOR_SCRIPT autosave contract (handoff §PUT)", () => {
  it("pins the frozen client timing constants", () => {
    expect(EDITOR_SCRIPT).toContain("var DEBOUNCE_MS = 1500;");
    expect(EDITOR_SCRIPT).toContain("var MIN_GAP_MS = 2000;");
    expect(EDITOR_SCRIPT).toContain("var RETRY_ERROR_MS = 5000;");
  });

  it("PUTs the working copy with mandatory If-Match and the frozen payload subset", () => {
    expect(EDITOR_SCRIPT).toContain('"/working-copy"');
    expect(EDITOR_SCRIPT).toContain('method: "PUT"');
    expect(EDITOR_SCRIPT).toContain('"If-Match": etag()');
    expect(EDITOR_SCRIPT).toContain(`return '"' + state.version + '"';`);
    for (const key of [
      "title",
      "summary",
      "seoDescription",
      "document",
      "sources",
      "images",
      "terms",
      "facetIds",
      "categoryIds",
      "tags",
      "coverMediaId",
    ]) {
      expect(EDITOR_SCRIPT, `payload key ${key}`).toContain(key + ":");
    }
    // requestedVisibility must never ride on a save
    expect(EDITOR_SCRIPT).not.toContain("requestedVisibility: state.requestedVisibility,");
    expect(EDITOR_SCRIPT).toMatch(/payload\(\)[\s\S]*coverMediaId: state\.coverMediaId/);
  });

  it("treats 409 as a paused autosave with reload/copy recovery and local data kept", () => {
    expect(EDITOR_SCRIPT).toContain("if (status === 409)");
    expect(EDITOR_SCRIPT).toContain("enterConflict(data)");
    expect(EDITOR_SCRIPT).toContain('conflictEl.removeAttribute("hidden")');
    expect(EDITOR_SCRIPT).toContain("Reloaded the server copy.");
    expect(EDITOR_SCRIPT).toContain("copyLocalChanges");
    expect(EDITOR_SCRIPT).toContain("navigator.clipboard");
    expect(EDITOR_SCRIPT).toContain("if (conflict) return;");
    // server version travels in the conflict body
    expect(EDITOR_SCRIPT).toContain("data.currentVersion");
  });

  it("obeys a numeric Retry-After on 429 before the next attempt", () => {
    expect(EDITOR_SCRIPT).toContain("if (status === 429)");
    expect(EDITOR_SCRIPT).toContain('res.headers.get("Retry-After")');
    expect(EDITOR_SCRIPT).toContain("rateLimitAt = Date.now() + wait * 1000");
    expect(EDITOR_SCRIPT).toContain('setSaveState("rate-limited")');
    expect(EDITOR_SCRIPT).toContain("saveTimer = window.setTimeout(runSave, rateLimitAt - now)");
  });

  it("keeps local data on 422/4xx, retries only 5xx, and sets Saved on server ack alone", () => {
    expect(EDITOR_SCRIPT).toContain("if (status === 422)");
    expect(EDITOR_SCRIPT).toContain("data.fields");
    expect(EDITOR_SCRIPT).toContain("if (status >= 500)");
    expect(EDITOR_SCRIPT).toContain('setSaveState("saved")');
    expect(EDITOR_SCRIPT).toContain('setSaveState("saving")');
    expect(EDITOR_SCRIPT).toContain('setSaveState("dirty")');
    expect(EDITOR_SCRIPT).toMatch(/status === 200 && data[\s\S]{0,700}setSaveState\("saved"\)/);
  });

  it("flushes with fetch keepalive on pagehide/visibilitychange and never sendBeacon", () => {
    expect(EDITOR_SCRIPT).toContain('window.addEventListener("pagehide", flushKeepalive)');
    expect(EDITOR_SCRIPT).toContain('document.addEventListener("visibilitychange"');
    expect(EDITOR_SCRIPT).toContain("if (document.hidden) flushKeepalive()");
    expect(EDITOR_SCRIPT).toContain("keepalive: keepalive === true");
    expect(EDITOR_SCRIPT).not.toContain("sendBeacon");
  });

  it("serialises the edited document to canonical JSON (schemaVersion 1, block types)", () => {
    expect(EDITOR_SCRIPT).toContain("schemaVersion: 1");
    for (const type of ["paragraph", "heading1", "heading2", "quote", "bulletList", "numberList", "figure"]) {
      expect(EDITOR_SCRIPT, `block type ${type}`).toContain(`"${type}"`);
    }
    // non-https links are dropped at serialise time
    expect(EDITOR_SCRIPT).toContain('href.indexOf("https://") === 0');
  });
});

describe("EDITOR_SCRIPT engine, history and ribbon", () => {
  it("loads the vendored Jodit with the Gate 0 frozen config and suppresses its chrome", () => {
    expect(EDITOR_SCRIPT).toContain('"/editor/vendor/jodit.min.js"');
    expect(EDITOR_SCRIPT).toContain('"/editor/vendor/jodit.min.css"');
    expect(EDITOR_SCRIPT).toContain('sourceEditor: "area"');
    expect(EDITOR_SCRIPT).toContain("beautifyHTML: false");
    expect(EDITOR_SCRIPT).toContain("iframe: false");
    expect(EDITOR_SCRIPT).toContain("toolbar: false");
    expect(EDITOR_SCRIPT).toContain("statusbar: false");
    // no CDN escapes
    expect(EDITOR_SCRIPT).not.toContain("cdnjs");
    expect(EDITOR_SCRIPT).not.toContain("fonts.googleapis");
    // plain contenteditable fallback when the bundle cannot load
    expect(EDITOR_SCRIPT).toContain("window.Jodit");
    expect(EDITOR_SCRIPT).toContain('exec(back ? "undo" : "redo")');
  });

  it("drives undo/redo through the engine history", () => {
    expect(EDITOR_SCRIPT).toContain("editor.history.undo()");
    expect(EDITOR_SCRIPT).toContain("editor.history.redo()");
    expect(EDITOR_SCRIPT).toContain('"undo": actUndo');
    expect(EDITOR_SCRIPT).toContain('"redo": actRedo');
  });

  it("switches nine tabs with roving tabindex and arrow/Home/End keys", () => {
    expect(EDITOR_SCRIPT).toContain('"[role=tab]"');
    expect(EDITOR_SCRIPT).toContain('btn.setAttribute("aria-selected"');
    expect(EDITOR_SCRIPT).toContain("btn.tabIndex = on ? 0 : -1");
    for (const key of ["ArrowRight", "ArrowLeft", "Home", "End"]) {
      expect(EDITOR_SCRIPT, `tab key ${key}`).toContain(`"${key}"`);
    }
    expect(EDITOR_SCRIPT).toContain("ribbonPanels[i].hidden = !on");
    expect(EDITOR_SCRIPT).toContain("data-tab");
  });

  it("counts Unicode whitespace words and recomputes read minutes as max(1, ceil(w/200))", () => {
    expect(EDITOR_SCRIPT).toContain("function countWords(text)");
    expect(EDITOR_SCRIPT).toContain("var WS_CODES = [9, 10, 11, 12, 13, 32, 160,");
    expect(EDITOR_SCRIPT).toContain("String.fromCharCode");
    expect(EDITOR_SCRIPT).toContain("Math.max(1, Math.ceil(words / 200))");
    expect(EDITOR_SCRIPT).toContain('wordsEl.textContent = words + " words"');
    expect(EDITOR_SCRIPT).toContain('" words"');
  });
});

describe("EDITOR_SCRIPT panel features (media, sources, terms, topics, checklist, preview)", () => {
  it("uploads media over multipart POST then collects licence/credit metadata", () => {
    expect(EDITOR_SCRIPT).toContain('MEDIA_API = "/api/editor/media"');
    expect(EDITOR_SCRIPT).toContain('method: "POST"');
    expect(EDITOR_SCRIPT).toContain("new FormData()");
    expect(EDITOR_SCRIPT).toContain('form.append("file", file');
    expect(EDITOR_SCRIPT).toContain('file.type === "image/jpeg"');
    expect(EDITOR_SCRIPT).toContain('file.type === "image/png"');
    expect(EDITOR_SCRIPT).toContain('file.type === "image/webp"');
    expect(EDITOR_SCRIPT).toContain("var MAX_MEDIA_BYTES = 10485760;");
    expect(EDITOR_SCRIPT).toContain('q("ed-image-licence")');
    expect(EDITOR_SCRIPT).toContain("LICENSES.indexOf(licence)");
    expect(EDITOR_SCRIPT).toContain("A source URL is required unless the licence is Own work.");
    expect(EDITOR_SCRIPT).toContain("function insertFigure(mediaId, caption)");
  });

  it("keeps sources, citations and the bibliography in first-use order", () => {
    expect(EDITOR_SCRIPT).toContain("function citationOrderMap()");
    expect(EDITOR_SCRIPT).toContain('q("ed-bibliography")');
    expect(EDITOR_SCRIPT).toContain('setAttribute("data-ed-cite", picked.value)');
    expect(EDITOR_SCRIPT).toContain("refreshCitations()");
    expect(EDITOR_SCRIPT).toContain("Add an HTTPS URL or an archive reference.");
    expect(EDITOR_SCRIPT).toContain("state.sources.length >= 50");
    // removing a source also strips its inline markers
    expect(EDITOR_SCRIPT).toContain('sups[s].getAttribute("data-ed-cite") === id');
  });

  it("supports terms, topics from published facets, and the server checklist", () => {
    expect(EDITOR_SCRIPT).toContain("function wrapTerm(range, id)");
    expect(EDITOR_SCRIPT).toContain('q("ed-dlg-term")');
    expect(EDITOR_SCRIPT).toContain("state.terms.length >= 30");
    expect(EDITOR_SCRIPT).toContain('name = "ed-topic-pick"');
    expect(EDITOR_SCRIPT).toContain("picked.length > 10");
    expect(EDITOR_SCRIPT).toContain("state.facetOptions");
    expect(EDITOR_SCRIPT).toContain("function renderChecklist(checklist)");
    expect(EDITOR_SCRIPT).toContain('q("ed-check-score")');
    // checklist ids + labels mirror render.ts exactly (server stays the source of truth)
    for (const [id, label] of Object.entries(CHECK_LABELS)) {
      expect(EDITOR_SCRIPT, `checklist id ${id}`).toContain(id + ":");
      expect(EDITOR_SCRIPT, `checklist label ${id}`).toContain('"' + label + '"');
    }
    expect(EDITOR_SCRIPT).not.toMatch(/passed\s*[:=]\s*8/);
    expect(EDITOR_SCRIPT).not.toContain("total: 10");
  });

  it("edits the card title/summary and saves the audience dropdown with follower accounts", () => {
    expect(EDITOR_SCRIPT).toContain('var FOLLOWERS_API = "/api/editor/followers"');
    expect(EDITOR_SCRIPT).toContain('"/audience"');
    expect(EDITOR_SCRIPT).toContain("function audienceMode()");
    expect(EDITOR_SCRIPT).toContain("function openAudiencePopover(mode)");
    expect(EDITOR_SCRIPT).toContain("function renderAudienceAccountList(selectedIds)");
    expect(EDITOR_SCRIPT).toContain("function requestAudience(mode, ids)");
    expect(EDITOR_SCRIPT).toContain("JSON.stringify({ mode: mode, recipientIds: ids })");
    expect(EDITOR_SCRIPT).toContain('"audience-save": actAudienceSave');
    expect(EDITOR_SCRIPT).toContain('"audience-cancel": actAudienceCancel');
    expect(EDITOR_SCRIPT).toContain('q("ed-discover-title")');
    expect(EDITOR_SCRIPT).toContain("function applyTitleInput(value, source)");
    expect(EDITOR_SCRIPT).not.toContain('q("ed-h1")');
    expect(EDITOR_SCRIPT).not.toContain('q("ed-dek")');
  });

  it("updates the Discover preview card, visibility intent and the share dialog", () => {
    expect(EDITOR_SCRIPT).toContain("function updateDiscover()");
    expect(EDITOR_SCRIPT).toContain('q("ed-discover-card")');
    expect(EDITOR_SCRIPT).toContain("essexfr.org");
    for (const key of [
      "PRIVATE|PRIVATE",
      "SHARED|SHARED",
      "PUBLIC|PUBLIC",
      "PRIVATE|SHARED",
      "PRIVATE|PUBLIC",
      "SHARED|PRIVATE",
      "SHARED|PUBLIC",
      "PUBLIC|PRIVATE",
      "PUBLIC|SHARED",
    ]) {
      expect(EDITOR_SCRIPT, `visibility copy ${key}`).toContain('"' + key + '"');
    }
    expect(EDITOR_SCRIPT).toContain('"/visibility"');
    expect(EDITOR_SCRIPT).toContain("JSON.stringify({ mode: mode })");
    expect(EDITOR_SCRIPT).toContain('"/shares"');
    expect(EDITOR_SCRIPT).toContain("JSON.stringify({ recipientId: recipientId })");
    expect(EDITOR_SCRIPT).toContain('method: "DELETE"');
    expect(EDITOR_SCRIPT).toContain("UUID_RE.test(value)");
    expect(EDITOR_SCRIPT).toContain('"/submit"');
    expect(EDITOR_SCRIPT).toContain('withSaved(submitArticle)');
  });

  it("manages the mobile checklist disclosure and dialog focus (aria-expanded, focus heading)", () => {
    expect(EDITOR_SCRIPT).toContain('q("ed-check-toggle")');
    expect(EDITOR_SCRIPT).toContain('toggle.setAttribute("aria-expanded", "true")');
    expect(EDITOR_SCRIPT).toContain('toggle.setAttribute("aria-expanded", "false")');
    expect(EDITOR_SCRIPT).toContain("heading.focus()");
    expect(EDITOR_SCRIPT).toContain('q("ed-panel-heading")');
    expect(EDITOR_SCRIPT).toContain("toggle.focus()");
    expect(EDITOR_SCRIPT).toContain('panel.classList.add("is-open")');
    expect(EDITOR_SCRIPT).toContain("showModal");
  });

  it("switches workspace width, preview, focus and panel presentation without re-rendering content", () => {
    expect(EDITOR_SCRIPT).toContain('root.setAttribute("data-width", mode)');
    expect(EDITOR_SCRIPT).toContain('root.setAttribute("data-preview", mode)');
    expect(EDITOR_SCRIPT).toContain('root.setAttribute("data-focus", "on")');
    expect(EDITOR_SCRIPT).toContain('root.removeAttribute("data-panel")');
    expect(EDITOR_SCRIPT).toContain('root.setAttribute("data-panel", "collapsed")');
    expect(EDITOR_SCRIPT).toContain("keepSelection(function");
    expect(EDITOR_SCRIPT).toContain('"width-reading": actWidthReading');
    expect(EDITOR_SCRIPT).toContain('"preview-mobile": actPreviewMobile');
    expect(EDITOR_SCRIPT).toContain('"fit-width": actFitWidth');
    expect(EDITOR_SCRIPT).toContain("function fitWidth()");
    expect(EDITOR_SCRIPT).toContain('key === "Escape" && focusOn');
    expect(EDITOR_SCRIPT).toContain('previewMode = "off"');
    expect(EDITOR_SCRIPT).toContain('root.removeAttribute("data-preview")');
    // Fit Width / Actual Size / focus / panel / reader all preserve selection
    // under the real Jodit engine (keepSelection wraps every presentation change).
    for (const fn of ["toggleReader", "toggleFocusMode", "togglePanel", "fitWidth", "actualSize"]) {
      const start = EDITOR_SCRIPT.indexOf(`function ${fn}()`);
      expect(start, fn).toBeGreaterThan(0);
      expect(EDITOR_SCRIPT.slice(start, start + 1400), fn).toContain("keepSelection(function");
    }
  });

  it("wires zoom 75–150, reader view, find, spelling and Ctrl/Cmd+S", () => {
    expect(EDITOR_SCRIPT).toContain("Math.min(150, Math.max(75");
    expect(EDITOR_SCRIPT).toContain("page.style.zoom");
    expect(EDITOR_SCRIPT).toContain('root.setAttribute("data-reader", "on")');
    expect(EDITOR_SCRIPT).toContain("function findFrom(query)");
    expect(EDITOR_SCRIPT).toContain("function replaceAllText(query, replacement)");
    expect(EDITOR_SCRIPT).toContain("docEl.spellcheck = spellOn");
    expect(EDITOR_SCRIPT).toContain('key === "S"');
    expect(EDITOR_SCRIPT).toContain("manualSave()");
  });
});

describe("EDITOR_SCRIPT covers the render inventory", () => {
  const html = renderEditorMain(MINIMAL_MODEL);
  const ownerHtml = renderEditorMain({
    ...MINIMAL_MODEL,
    status: "PENDING_REVIEW",
    viewerRole: "OWNER",
  });
  const acts = [
    ...[...html.matchAll(/data-act="([a-z0-9-]+)"/g)].map((m) => m[1]),
    ...[...ownerHtml.matchAll(/data-act="([a-z0-9-]+)"/g)].map((m) => m[1]),
  ];

  it("extracts the acts the fragment emits", () => {
    expect(acts.length).toBeGreaterThan(90);
    expect(new Set(acts).size).toBeGreaterThan(90);
    // the whole approved ribbon inventory ships; Phase 9 AI controls are removed
    for (const act of new Set(acts)) {
      if (act === "version-history") continue; // D: visibly disabled, by design
      expect(EDITOR_SCRIPT, `no key ${act}`).toContain(`"${act}":`);
    }
  });

  it("has a handler key for every act except the disabled Version history", () => {
    for (const act of new Set(acts)) {
      if (act === "version-history") continue;
      expect(EDITOR_SCRIPT, `no handler for ${act}`).toContain(`"${act}":`);
    }
    expect(EDITOR_SCRIPT).not.toContain('"version-history":');
    expect(EDITOR_SCRIPT).toContain('actEl.getAttribute("aria-disabled") === "true"');
  });

  it("routes every not-yet-built ribbon control to the honest notice, never to a no-op", () => {
    expect(SOON_RIBBON_ACTS.length).toBe(9);
    for (const act of SOON_RIBBON_ACTS) {
      expect(EDITOR_SCRIPT, `${act} must map to actSoon`).toContain(`"${act}": actSoon`);
    }
    expect(EDITOR_SCRIPT).toContain('var SOON_TEXT = "Not available yet — planned for a later phase.";');
    expect(EDITOR_SCRIPT).toContain(SOON_TEXT);
    expect(EDITOR_SCRIPT).toContain("function actSoon()");
    expect(EDITOR_SCRIPT).toContain('function showToast(msg)');
    expect(EDITOR_SCRIPT).toContain('q("ed-toast")');
    // a real control must never be wired to the notice
    for (const act of REAL_RIBBON_ACTS) {
      expect(EDITOR_SCRIPT, `${act} must stay real`).not.toContain(`"${act}": actSoon`);
    }
  });

  it("emits and wires no Phase 9 AI control at all", () => {
    const removed = ["ai-assist", "dictate", "ai-review", "transcribe", "summarise", "fact-check"];
    for (const act of removed) {
      expect(acts, act).not.toContain(act);
      expect(EDITOR_SCRIPT, act).not.toContain(`"${act}":`);
    }
    for (const label of ["AI assist", "Dictate", "AI review", "Transcribe", "Summarise", "Fact check"]) {
      expect(html, label).not.toContain(`>${label}<`);
      expect(ownerHtml, label).not.toContain(`>${label}<`);
    }
  });

  it("wires the Phase 4 core commands to real handlers (never actSoon)", () => {
    for (const [act, handler] of [
      ["bold", "actBold"],
      ["italic", "actItalic"],
      ["underline", "actUnderline"],
      ["strike", "actStrike"],
      ["subscript", "actSubscript"],
      ["superscript", "actSuperscript"],
      ["paste", "actPaste"],
      ["cut", "actCut"],
      ["copy", "actCopy"],
      ["font-family", "applyFontFamily"],
      ["font-size", "applyFontSize"],
      ["font-color", "actFontColor"],
      ["highlight", "actHighlight"],
      ["color-apply", "actColorApply"],
      ["highlight-apply", "actHighlightApply"],
      ["align-left", "actAlignLeft"],
      ["align-center", "actAlignCenter"],
      ["align-right", "actAlignRight"],
      ["align-justify", "actAlignJustify"],
      ["indent", "actIndent"],
      ["outdent", "actOutdent"],
      ["line-spacing", "applyLineHeight"],
      ["find-replace", "actFindReplace"],
      ["find-replace-all", "actFindReplaceAll"],
    ]) {
      expect(EDITOR_SCRIPT, act).toContain(`"${act}": ${handler}`);
      expect(EDITOR_SCRIPT, act).not.toContain(`"${act}": actSoon`);
    }
    expect(EDITOR_SCRIPT).toContain("function syncToolbarState()");
    expect(EDITOR_SCRIPT).toContain("function cleanTempMarkers()");
    expect(EDITOR_SCRIPT).toContain("function rememberSelection()");
    expect(EDITOR_SCRIPT).toContain("function replaceAllText(query, replacement)");
    expect(EDITOR_SCRIPT).not.toContain("window.find(");
  });

  it("highlights find matches, reports Not found, clears the query and uses Jodit's selection API", () => {
    expect(EDITOR_SCRIPT).toContain('"find-clear": actFindClear');
    expect(EDITOR_SCRIPT).toContain("function syncFindQuery()");
    expect(EDITOR_SCRIPT).toContain("function paintFindHighlights(matches, currentIdx)");
    expect(EDITOR_SCRIPT).toContain('CSS.highlights.set("ed-find-match"');
    expect(EDITOR_SCRIPT).toContain('CSS.highlights.set("ed-find-current"');
    expect(EDITOR_SCRIPT).toContain('setFindStatus("Not found", true)');
    expect(EDITOR_SCRIPT).toContain("editor.selection.selectRange(range, true)");
    expect(EDITOR_SCRIPT).toContain("editor.selection.removeMarkers()");
  });

  it("gives every control a hover tooltip, including buttons created after load", () => {
    for (const act of REAL_RIBBON_ACTS) {
      expect(EDITOR_TOOLTIPS[act], `tooltip for ${act}`).toBeTruthy();
    }
    expect(EDITOR_SCRIPT).toContain("var TOOLTIPS = {");
    expect(EDITOR_SCRIPT).toContain("function tooltipForControl(el)");
    expect(EDITOR_SCRIPT).toContain("function decorateTooltips(scope)");
    expect(EDITOR_SCRIPT).toContain("function watchTooltips()");
    expect(EDITOR_SCRIPT).toContain("decorateTooltips(root)");
    expect(EDITOR_SCRIPT).toContain("new MutationObserver(");
  });

  it("runs Jodit's own list commands and preserves existing line spacing across list toggles", () => {
    expect(EDITOR_SCRIPT).toContain("function actList(cmd)");
    expect(EDITOR_SCRIPT).toContain('function actListBullet() { actList("insertUnorderedList"); }');
    expect(EDITOR_SCRIPT).toContain('function actListNumber() { actList("insertOrderedList"); }');
    expect(EDITOR_SCRIPT).toContain('"list-bullet": actListBullet');
    expect(EDITOR_SCRIPT).toContain('"list-number": actListNumber');
    expect(EDITOR_SCRIPT).toContain("captureBlockFormats()");
    expect(EDITOR_SCRIPT).toContain("restoreBlockFormats(formats)");
    expect(EDITOR_SCRIPT).toContain('docEl.classList.add("ed-doc")');
  });

  it("keeps the device preview mode separate from the Phase 8 article preview mode", () => {
    expect(EDITOR_SCRIPT).toContain('var previewMode = "off";');
    expect(EDITOR_SCRIPT).toContain('var articlePreviewMode = "web";');
    expect(EDITOR_SCRIPT.match(/var previewMode\b/g) ?? []).toHaveLength(1);
    expect(EDITOR_SCRIPT).not.toContain('var previewMode = "web"');
    expect(EDITOR_SCRIPT).toContain("articlePreviewMode === \"print\"");
    expect(EDITOR_SCRIPT).toContain("articlePreviewMode = mode === \"print\"");
  });

  it("wires the Phase 7 Review controls to real collaboration handlers", () => {
    for (const [act, handler] of [
      ["comments", "collabActComments"],
      ["suggesting", "collabActSuggesting"],
      ["accept-changes", "collabActAcceptChanges"],
      ["versions", "collabActVersions"],
      ["compare", "collabActCompare"],
    ]) {
      expect(EDITOR_SCRIPT, act).toContain(`"${act}": ${handler}`);
      expect(EDITOR_SCRIPT, act).not.toContain(`"${act}": actSoon`);
    }
    for (const endpoint of [
      '"/comments"',
      '"/suggestions"',
      '"/versions"',
      '"/compare?a="',
      '"/accept"',
      '"/reject"',
      '"/restore"',
      '"/resolve"',
    ]) {
      expect(EDITOR_SCRIPT).toContain(endpoint);
    }
    expect(EDITOR_SCRIPT).toContain("function collabInit()");
    expect(EDITOR_SCRIPT).toContain("collabInit();");
    for (const act of [
      "comment-add",
      "comment-reply",
      "comment-reply-cancel",
      "comment-reply-submit",
      "comment-resolve",
      "comment-delete",
      "comment-jump",
      "suggest-insert",
      "suggest-delete",
      "suggest-replace",
      "suggestion-accept",
      "suggestion-reject",
      "version-save",
      "version-open",
      "version-restore",
      "compare-run",
    ]) {
      expect(EDITOR_SCRIPT, `missing Phase 7 handler ${act}`).toContain(`"${act}":`);
    }
  });

  it("calls the real approve/publish routes with If-Match for the OWNER strip", () => {
    expect(REAL_RIBBON_ACTS.length).toBe(92);
    expect(EDITOR_SCRIPT).toContain('"owner-approve": actOwnerApprove');
    expect(EDITOR_SCRIPT).toContain('"owner-publish": actOwnerPublish');
    expect(EDITOR_SCRIPT).toContain('ownerAction(action, okMessage)');
    expect(EDITOR_SCRIPT).toContain('state.articleId + "/" + action');
    expect(EDITOR_SCRIPT).toContain('method: "POST"');
    expect(EDITOR_SCRIPT).toContain('headers: { "If-Match": etag() }');
    expect(EDITOR_SCRIPT).toContain('data.code === "article_not_approved"');
    expect(EDITOR_SCRIPT).toContain("Approve the revision first, then publish it.");
    expect(EDITOR_SCRIPT).toContain("function syncOwnerActions()");
    // V50-04 fix round 2 (D3): a resubmit on a PUBLISHED article keeps
    // status = PUBLISHED, so the strip also keys off hasPendingRevision.
    expect(EDITOR_SCRIPT).toContain('state.status === "PENDING_REVIEW" || state.hasPendingRevision === true');
    expect(EDITOR_SCRIPT).toContain('q("ed-owner-actions")');
    expect(EDITOR_SCRIPT).toContain('strip.setAttribute("hidden", "")');
    // two explicit actions: Approve opens/keeps the strip and disables itself,
    // Publish is what closes it (approving no longer publishes — the public
    // projection stays frozen until Publish, so hiding on status alone would
    // strand the Publish button)
    expect(EDITOR_SCRIPT).toContain('ownerReviewOpen = state.viewerRole === "OWNER"');
    expect(EDITOR_SCRIPT).toContain('ownerReviewOpen = true');
    expect(EDITOR_SCRIPT).toContain('ownerReviewOpen = false');
    expect(EDITOR_SCRIPT).toContain("function markOwnerApproved()");
    expect(EDITOR_SCRIPT).toContain('btn.setAttribute("aria-disabled", "true")');
    // a MEMBER page has no strip at all — render.ts never emits it
    expect(html).not.toContain('id="ed-owner-actions"');
    expect(ownerHtml).toContain('id="ed-owner-actions"');
  });

  it("turns checklist details into the same reader sentences as render.ts", () => {
    const start = EDITOR_SCRIPT.indexOf("/* checklist-human:start */");
    const end = EDITOR_SCRIPT.indexOf("/* checklist-human:end */");
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    const source = EDITOR_SCRIPT.slice(start + "/* checklist-human:start */".length, end);
    // eslint-disable-next-line no-new-func -- test-only: runs our own shipped source
    const shipped = new Function(source + "; return humanChecklistDetail;")() as (
      id: string,
      detail: unknown,
    ) => string;
    const cases: Array<[string, string]> = [
      ["title", "length=0"],
      ["title", "length=43"],
      ["summary", "length=18"],
      ["body", "words=0 headings=0"],
      ["body", "words=642 headings=2"],
      ["source", "sources=0 cited=0"],
      ["source", "sources=1 cited=1"],
      ["cover", "missing"],
      ["cover", "present"],
      ["imageMetadata", "images=0"],
      ["seo", "length=0"],
      ["topics", "facets=0 missing=0"],
      ["topics", "facets=3 missing=2"],
      ["secondImage", "images=1"],
      ["subheading", "heading2=0"],
      ["termCoverage", "terms=0"],
      ["termCoverage", "terms=2"],
      ["body", "something new from SQL"],
    ];
    for (const [id, raw] of cases) {
      expect(shipped(id, raw), `${id}: ${raw}`).toBe(humanChecklistDetail(id, raw));
    }
    expect(shipped("title", "length=0")).not.toContain("length=");
    // the shipped copy stays inside the hygiene envelope
    expect(source).not.toContain(String.fromCharCode(92));
    expect(source).not.toContain(String.fromCharCode(96));
    expect(source).not.toContain("${");
  });

  it("routes tabs, acts and visibility intent through one delegated click handler", () => {
    expect(EDITOR_SCRIPT).toContain('root.addEventListener("click", onClick)');
    expect(EDITOR_SCRIPT).toContain('findAttr(event.target, "data-act", root)');
    expect(EDITOR_SCRIPT).toContain('findAttr(event.target, "data-tab", root)');
    expect(EDITOR_SCRIPT).toContain('findAttr(event.target, "data-vis", root)');
    expect(EDITOR_SCRIPT).toContain("function onClick(event)");
  });
});

/* --------------------------------------------------------------------------
 * V50-04 fix round 2 (D1) — conflict reload of a LIST block.
 *
 * `renderBlocks` is what re-draws the server copy when the reader hits
 * "Reload server copy" after a 409. It used to read `block.runs`, which the
 * canonical schema never produces for bulletList/numberList
 * (`{type, items: Run[][]}` — studio/src/editor/document.ts rejects anything
 * else), so a reload painted the list empty and the very next autosave
 * overwrote it. This test runs the SHIPPED function bodies against a minimal
 * DOM: the exact code that ships in the page, no reimplementation.
 * ------------------------------------------------------------------------ */

interface MiniNode {
  nodeType: number;
  tagName: string;
  childNodes: MiniNode[];
  attrs: Record<string, string>;
  /** assigned as a plain property by the shipped code (el.className = "term") */
  className: string;
  data: string;
  parentNode: MiniNode | null;
  readonly firstChild: MiniNode | null;
  textContent: string;
  appendChild<T extends MiniNode>(child: T): T;
  removeChild(child: MiniNode): MiniNode;
  setAttribute(name: string, value: string): void;
  getAttribute(name: string): string | null;
}

function makeNode(nodeType: number, tagName: string, data = ""): MiniNode {
  const node: MiniNode = {
    nodeType,
    // the shipped code compares against UPPER-CASE tags (el.tagName === "UL")
    tagName: tagName.toUpperCase(),
    childNodes: [],
    attrs: {},
    className: "",
    data,
    parentNode: null,
    get firstChild() {
      return this.childNodes.length > 0 ? this.childNodes[0] : null;
    },
    /** DOM semantics: setting textContent replaces every child with one text node. */
    get textContent(): string {
      return node.nodeType === 3
        ? node.data
        : node.childNodes
            .map((child) => (child.nodeType === 3 ? child.data : child.textContent))
            .join("");
    },
    set textContent(value: string) {
      const text = String(value ?? "");
      if (node.nodeType === 3) {
        node.data = text;
        return;
      }
      node.childNodes = [];
      if (text !== "") node.childNodes.push(makeNode(3, "#text", text));
    },
    appendChild<T extends MiniNode>(child: T): T {
      if (child.nodeType === 11) {
        // a DocumentFragment contributes its children, not itself
        for (const grandchild of [...child.childNodes]) node.appendChild(grandchild);
        return child;
      }
      if (child.parentNode) {
        const at = child.parentNode.childNodes.indexOf(child);
        if (at >= 0) child.parentNode.childNodes.splice(at, 1);
      }
      child.parentNode = node;
      node.childNodes.push(child);
      return child;
    },
    removeChild(child: MiniNode): MiniNode {
      const at = node.childNodes.indexOf(child);
      if (at >= 0) node.childNodes.splice(at, 1);
      child.parentNode = null;
      return child;
    },
    setAttribute(name: string, value: string): void {
      node.attrs[name] = String(value);
    },
    getAttribute(name: string): string | null {
      return name in node.attrs ? node.attrs[name] : null;
    },
  };
  return node;
}

const VOID_TAGS = new Set(["br", "img", "input", "hr"]);

function serializeMini(node: MiniNode): string {
  if (node.nodeType === 3) return node.data;
  const attrs =
    (node.className ? ` class="${node.className}"` : "") +
    Object.entries(node.attrs)
      .map(([name, value]) => ` ${name}="${value}"`)
      .join("");
  const tag = node.tagName.toLowerCase();
  const children = node.childNodes.map(serializeMini).join("");
  return VOID_TAGS.has(tag) ? `<${tag}${attrs}>` : `<${tag}${attrs}>${children}</${tag}>`;
}

/** Run the shipped `clearEl` + `buildRuns` + `buildFigure` + `renderBlocks`. */
function reloadServerCopy(blocks: unknown[]): string {
  const clearStart = EDITOR_SCRIPT.indexOf("function clearEl(el)");
  const clearEnd = EDITOR_SCRIPT.indexOf("\n", clearStart);
  const buildStart = EDITOR_SCRIPT.indexOf("function buildRuns(runs) {");
  const buildEnd = EDITOR_SCRIPT.indexOf("/* ---- citations:", buildStart);
  expect(clearStart, "clearEl must ship").toBeGreaterThan(-1);
  expect(clearStart).toBeLessThan(clearEnd);
  expect(buildStart, "buildRuns must ship").toBeGreaterThan(-1);
  expect(buildEnd, "renderBlocks block must end at the citations marker").toBeGreaterThan(
    buildStart,
  );
  const source =
    EDITOR_SCRIPT.slice(clearStart, clearEnd) +
    "\n" +
    EDITOR_SCRIPT.slice(buildStart, buildEnd);

  const docEl = makeNode(1, "div");
  const miniDocument = {
    createElement: (tag: string) => makeNode(1, tag),
    createTextNode: (text: string) => makeNode(3, "#text", String(text ?? "")),
    createDocumentFragment: () => makeNode(11, "#fragment"),
  };
  // eslint-disable-next-line no-new-func -- test-only: runs our own shipped source
  const run = new Function(
    "document",
    "docEl",
    "blocks",
    "var MEDIA_API = '/api/editor/media';\n" +
      "function citationOrderMap() { return {}; }\n" +
      source +
      "\nrenderBlocks(blocks);\nreturn docEl;",
  );
  const root = run(miniDocument, docEl, { schemaVersion: 1, blocks }) as MiniNode;
  return root.childNodes.map(serializeMini).join("");
}

describe("EDITOR_SCRIPT conflict reload renders the canonical document (D1)", () => {
  it("rebuilds bulletList/numberList from `items: Run[][]` instead of crashing or drawing them empty", () => {
    const html = reloadServerCopy([
      { type: "heading1", runs: [{ text: "Lists" }] },
      {
        type: "bulletList",
        items: [
          [
            {
              text: "first",
              marks: ["bold"],
              link: "https://example.org/a",
              termId: "33333333-3333-4333-8333-333333333333",
            },
          ],
          [{ text: "second", marks: ["italic"] }],
        ],
      },
      { type: "numberList", items: [[{ text: "alpha" }], [{ text: "beta" }]] },
      { type: "paragraph", runs: [{ text: "tail" }] },
    ]);

    expect(html).toContain("<h1><span>Lists</span></h1>");
    // the pre-fix behaviour was an EMPTY list (block.runs is undefined) —
    // which the next autosave then persisted, losing the member's items.
    expect(html).toContain("<ul>");
    expect(html).toContain("<li>");
    expect(html).toContain("<strong>first</strong>");
    expect(html).toContain('<a href="https://example.org/a" rel="noopener noreferrer">');
    expect(
      html,
    ).toContain(
      '<span class="term" data-ed-term="33333333-3333-4333-8333-333333333333">' +
        "<strong>first</strong></span>",
    );
    expect(html).toContain("<em>second</em>");
    expect(html).toContain("<ol><li><span>alpha</span></li><li><span>beta</span></li></ol>");
    expect(html).toContain("<p><span>tail</span></p>");
    expect(html).not.toContain("<li><br></li>");
    // exactly two <li> per list — items, never a flat run array
    expect((html.match(/<li>/g) ?? [])).toHaveLength(4);
  });

  it("keeps marks, links and figures intact through the same reload path", () => {
    const html = reloadServerCopy([
      {
        type: "paragraph",
        runs: [{ text: "see", marks: ["underline", "strike"], link: "https://example.org/b" }],
      },
      {
        type: "figure",
        mediaId: "6f5f0000-0000-4000-8000-000000000000",
        caption: "east wing, 1891",
        alignment: "left",
      },
    ]);
    expect(html).toContain('<a href="https://example.org/b" rel="noopener noreferrer">');
    // marks nest in the shipped order: underline outside, strike inside
    expect(html).toContain("<s><u>see</u></s>");
    expect(html).toContain('src="/api/editor/media/6f5f0000-0000-4000-8000-000000000000"');
    expect(html).toContain("<figcaption>east wing, 1891</figcaption>");
    expect(html).toContain('data-ed-align="left"');
  });

  it("renders an empty document as a single empty paragraph, never as an empty list", () => {
    expect(reloadServerCopy([])).toBe("<p><br></p>");
  });
});


describe("EDITOR_SCRIPT Phase 8 publishing (preview, SEO, share preview, export)", () => {
  it("wires the promoted controls to real handlers (never actSoon)", () => {
    for (const [act, handler] of [
      ["web-layout", "actWebLayout"],
      ["print-layout", "actPrintLayout"],
      ["share-preview", "actSharePreview"],
      ["seo-check", "actSeoCheck"],
      ["seo-run", "actSeoRun"],
      ["export", "actExport"],
      ["export-html", "actExportHtml"],
      ["export-md", "actExportMd"],
      ["export-print-view", "actExportPrintView"],
      ["share-settings", "actShareSettings"],
      ["pv-desktop", "actPvDesktop"],
      ["pv-tablet", "actPvTablet"],
      ["pv-mobile", "actPvMobile"],
      ["pv-width-reading", "actPvWidthReading"],
      ["pv-width-wide", "actPvWidthWide"],
      ["pv-width-full", "actPvWidthFull"],
      ["pv-print", "actPvPrint"],
      ["pv-export", "actPvExport"],
      ["pv-refresh", "actPvRefresh"],
      ["pv-close", "actPvClose"],
      ["pv-do-print", "actPvDoPrint"],
    ]) {
      expect(EDITOR_SCRIPT, act).toContain(`"${act}": ${handler}`);
      expect(EDITOR_SCRIPT, act).not.toContain(`"${act}": actSoon`);
    }
  });

  it("renders Article Preview from the server reader pipeline over the unsaved snapshot", () => {
    expect(EDITOR_SCRIPT).toContain('"/preview"');
    expect(EDITOR_SCRIPT).toContain("function refreshPreview(done)");
    expect(EDITOR_SCRIPT).toContain("JSON.stringify(payload())");
    expect(EDITOR_SCRIPT).toContain("function renderPreviewHtml(html)");
    expect(EDITOR_SCRIPT).toContain("new DOMParser().parseFromString");
    // Safe DOM rebuild: allowlisted tags/attrs only, created via DOM APIs.
    expect(EDITOR_SCRIPT).toContain("var PV_TAGS = {");
    expect(EDITOR_SCRIPT).toContain("function copyPvNode(node, parent)");
    expect(EDITOR_SCRIPT).toContain("document.createElement(tag)");
    expect(EDITOR_SCRIPT).toContain("document.createTextNode");
    expect(EDITOR_SCRIPT).toContain('var isReaderButton = tag === "BUTTON";');
    expect(EDITOR_SCRIPT).toContain('if (isReaderButton) tag = "SPAN";');
    expect(EDITOR_SCRIPT).toContain('v.indexOf("https://") === 0 || v.indexOf("http://") === 0');
    expect(EDITOR_SCRIPT).toContain('v.indexOf("/api/editor/media/") === 0');
    // Phase 5 reader markup (tables, theme/accent, picture tokens) is copied
    // through the same allowlist.
    expect(EDITOR_SCRIPT).toContain("TABLE: 1, CAPTION: 1, THEAD: 1, TBODY: 1, TR: 1, TH: 1, TD: 1");
    // Phase 6 notes + research-block markup is copied through the same allowlist.
    expect(EDITOR_SCRIPT).toContain("B: 1, DL: 1, DT: 1, DD: 1, TIME: 1");
    expect(EDITOR_SCRIPT).toContain('"data-efr-template"');
    expect(EDITOR_SCRIPT).toContain('if (v.indexOf("#") === 0 && v.length > 1)');
    expect(EDITOR_SCRIPT).toContain('"data-efr-theme", "data-efr-accent", "data-efr-align", "data-efr-wrap", "data-efr-size"');
    expect(EDITOR_SCRIPT).toContain('"scope"');
    // The preview never re-renders the editable document (selection/undo kept).
    const start = EDITOR_SCRIPT.indexOf("function openArticlePreview(mode, device)");
    const end = EDITOR_SCRIPT.indexOf("function actWebLayout()");
    expect(start).toBeGreaterThan(0);
    const body = EDITOR_SCRIPT.slice(start, end);
    expect(body).toContain("savedRange = saveRange()");
    expect(body).not.toContain("renderBlocks(");
    expect(EDITOR_SCRIPT).toContain("function closeArticlePreview()");
    expect(EDITOR_SCRIPT).toContain("if (savedRange) restoreRange();");
    // Modes and devices drive attributes only.
    expect(EDITOR_SCRIPT).toContain('root.setAttribute("data-preview-open", "on")');
    expect(EDITOR_SCRIPT).toContain('frame.setAttribute("data-pv-device", device)');
    expect(EDITOR_SCRIPT).toContain('article.setAttribute("data-efr-width", width)');
    expect(EDITOR_SCRIPT).toContain('document.body.classList.add("ed-printing")');
  });

  it("uses the real browser print path (no fake PDF generation)", () => {
    expect(EDITOR_SCRIPT).toContain("window.print()");
    expect(EDITOR_SCRIPT).toContain("function actPvDoPrint()");
    expect(EDITOR_SCRIPT).toContain("function actPrintLayout()");
    expect(EDITOR_SCRIPT).not.toContain("jsPDF");
    expect(EDITOR_SCRIPT).not.toContain("pdf-lib");
  });

  it("runs the real SEO check, persists the report in document.publishing.seo and serializes it", () => {
    expect(EDITOR_SCRIPT).toContain('"/seo-check"');
    expect(EDITOR_SCRIPT).toContain("function runSeoCheck(persist, done)");
    expect(EDITOR_SCRIPT).toContain("state.publishing = { seo: data.seo };");
    expect(EDITOR_SCRIPT).toContain("markDirty();");
    expect(EDITOR_SCRIPT).toContain("doc.publishing = { seo: state.publishing.seo };");
    expect(EDITOR_SCRIPT).toContain('q("ed-seo-data")');
    expect(EDITOR_SCRIPT).toContain("function renderSeoReport(report, saved)");
    expect(EDITOR_SCRIPT).toContain('row.setAttribute("data-seo-status"');
    expect(EDITOR_SCRIPT).toContain("seoMarkText");
  });

  it("builds the share preview from the article's real visibility, shares and checklist", () => {
    expect(EDITOR_SCRIPT).toContain("function openSharePreview()");
    expect(EDITOR_SCRIPT).toContain("function shareAudienceText(visibility, live, count)");
    expect(EDITOR_SCRIPT).toContain('visibility === "PUBLIC" && state.status === "PUBLISHED"');
    expect(EDITOR_SCRIPT).toContain("state.requestedVisibility");
    expect(EDITOR_SCRIPT).toContain("state.shareRecipients");
    expect(EDITOR_SCRIPT).toContain("function failingBlockingItems()");
    expect(EDITOR_SCRIPT).toContain("state.checklist");
    expect(EDITOR_SCRIPT).toContain("Not public yet — preview URL");
    expect(EDITOR_SCRIPT).toContain('"/community/"');
  });

  it("downloads real exports (HTML/Markdown) and inlines draft images client-side", () => {
    expect(EDITOR_SCRIPT).toContain('"/export?format="');
    expect(EDITOR_SCRIPT).toContain("function downloadExport(format)");
    expect(EDITOR_SCRIPT).toContain("new Blob([content]");
    expect(EDITOR_SCRIPT).toContain("URL.createObjectURL(blob)");
    expect(EDITOR_SCRIPT).toContain('link.setAttribute("download", filename');
    expect(EDITOR_SCRIPT).toContain("URL.revokeObjectURL(url)");
    expect(EDITOR_SCRIPT).toContain("function inlineExportMedia(html, done)");
    expect(EDITOR_SCRIPT).toContain("reader.readAsDataURL(blob)");
    expect(EDITOR_SCRIPT).toContain("out.split(path).join(reader.result)");
    expect(EDITOR_SCRIPT).toContain("function actExportPrintView()");
  });
});

describe("Phase 6 references & research blocks in EDITOR_SCRIPT", () => {
  it("persists citationStyle and notes additively on the canonical document", () => {
    expect(EDITOR_SCRIPT).toContain("function currentDocument()");
    expect(EDITOR_SCRIPT).toContain("document: currentDocument()");
    expect(EDITOR_SCRIPT).toContain("if (state.citationStyle) doc.citationStyle = state.citationStyle;");
    expect(EDITOR_SCRIPT).toContain("if (state.notes && state.notes.length) doc.notes = state.notes;");
    expect(EDITOR_SCRIPT).toContain("state.notes = state.notes || [];");
    // omitted when absent → Phase 4 documents stay byte-identical
    expect(EDITOR_SCRIPT).not.toContain("doc.citationStyle = state.citationStyle ||");
  });

  it("serialises note markers into run.noteId and rebuilds them from canonical JSON", () => {
    expect(EDITOR_SCRIPT).toContain('child.getAttribute("data-ed-note")');
    expect(EDITOR_SCRIPT).toContain("if (r.noteId) run.noteId = r.noteId;");
    expect(EDITOR_SCRIPT).toContain('nsup.setAttribute("data-ed-note", run.noteId)');
    expect(EDITOR_SCRIPT).toContain("function refreshNotes()");
    expect(EDITOR_SCRIPT).toContain('data-ed-synthetic", "notes"');
  });

  it("switches citation style for real (markers, bibliography class, pressed chips, dirty save)", () => {
    expect(EDITOR_SCRIPT).toContain('"citation-style": actCitationStyle');
    expect(EDITOR_SCRIPT).toContain('"citation-numbering": actCitationNumbering');
    expect(EDITOR_SCRIPT).not.toContain('"citation-style": actSoon');
    expect(EDITOR_SCRIPT).not.toContain('"citation-numbering": actSoon');
    expect(EDITOR_SCRIPT).toContain("function setCitationStyle(style)");
    expect(EDITOR_SCRIPT).toContain('state.citationStyle = style;');
    expect(EDITOR_SCRIPT).toContain("function citationMarker(n)");
    expect(EDITOR_SCRIPT).toContain('list.className = "refs-compact"');
    expect(EDITOR_SCRIPT).toContain("refreshCitationStyleUi()");
  });

  it("implements the Source library search, per-source citation and archive references", () => {
    expect(EDITOR_SCRIPT).toContain("function sourceMatchesQuery(source, query)");
    expect(EDITOR_SCRIPT).toContain('q("ed-source-search")');
    expect(EDITOR_SCRIPT).toContain('"cite-source": actCiteSource');
    expect(EDITOR_SCRIPT).toContain("function insertCitationFor(id)");
    expect(EDITOR_SCRIPT).toContain('"archive-ref": actArchiveRef');
    expect(EDITOR_SCRIPT).toContain('"archive-add": actArchiveAdd');
    expect(EDITOR_SCRIPT).toContain("function refreshArchiveList()");
    expect(EDITOR_SCRIPT).toContain("The archive reference needs at least one letter or digit.");
    expect(EDITOR_SCRIPT).not.toContain('"archive-ref": actSoon');
  });

  it("keeps Verify links a deterministic local check (no fake online verification)", () => {
    expect(EDITOR_SCRIPT).toContain('"verify-links": actVerifyLinks');
    expect(EDITOR_SCRIPT).toContain('"verify-run": actVerifyRun');
    expect(EDITOR_SCRIPT).toContain("function sourceCheckLocal(sources)");
    expect(EDITOR_SCRIPT).toContain("Local checks only; links were not fetched.");
    expect(EDITOR_SCRIPT).not.toContain('"verify-links": actSoon');
    // never fetches a source URL — the only network call stays same-origin save/media
    expect(EDITOR_SCRIPT).not.toMatch(/fetch\s*\(\s*[a-zA-Z.]*url/i);
  });

  it("implements notes (footnote insertion, edit, remove) and keeps the dialog wired", () => {
    expect(EDITOR_SCRIPT).toContain('"footnote": actFootnote');
    expect(EDITOR_SCRIPT).toContain('"add-note": actAddNote');
    expect(EDITOR_SCRIPT).toContain('"edit-note": actEditNote');
    expect(EDITOR_SCRIPT).toContain('"remove-note": actRemoveNote');
    expect(EDITOR_SCRIPT).toContain('"note-save": actNoteSave');
    expect(EDITOR_SCRIPT).toContain("function openNoteDialog(note, attach)");
    expect(EDITOR_SCRIPT).not.toContain('"footnote": actSoon');
  });

  it("inserts, edits, serialises and removes the simple research blocks", () => {
    for (const [act, handler] of [
      ["family-tree", "actFamilyTree"],
      ["timeline", "actTimeline"],
      ["person", "actPerson"],
      ["edit-research", "actEditResearch"],
      ["remove-research", "actRemoveResearch"],
      ["family-tree-save", "actFamilyTreeSave"],
      ["person-save", "actPersonSave"],
      ["timeline-save", "actTimelineSave"],
      ["ft-add-person", "actFtAddPerson"],
      ["ft-remove-person", "actFtRemovePerson"],
      ["tl-add-event", "actTlAddEvent"],
      ["tl-remove-event", "actTlRemoveEvent"],
    ]) {
      expect(EDITOR_SCRIPT, act).toContain(`"${act}": ${handler}`);
    }
    for (const act of ["family-tree", "timeline", "person"]) {
      expect(EDITOR_SCRIPT, act).not.toContain(`"${act}": actSoon`);
    }
    expect(EDITOR_SCRIPT).toContain("function buildResearchElement(block, rbId)");
    expect(EDITOR_SCRIPT).toContain("function saveResearchBlock(type, rbId, payload)");
    expect(EDITOR_SCRIPT).toContain('el.setAttribute("data-ed-payload", JSON.stringify(payload));');
    expect(EDITOR_SCRIPT).toContain('el.getAttribute("data-ed-research")');
    expect(EDITOR_SCRIPT).toContain("function fillResearchElement(el, type, payload)");
    expect(EDITOR_SCRIPT).toContain("function refreshResearchSourceLabels()");
    // deferred controls stay honestly disabled
    for (const act of ["record-image", "place", "date-check"]) {
      expect(EDITOR_SCRIPT, act).toContain(`"${act}": actSoon`);
    }
    // Phase 6 completion: Collections link-outs and the Parish metadata helper
    expect(EDITOR_SCRIPT).toContain('"documents": actOpenCollections');
    expect(EDITOR_SCRIPT).toContain('"map": actOpenCollections');
    expect(EDITOR_SCRIPT).toContain('"historic-map": actOpenCollections');
    expect(EDITOR_SCRIPT).toContain('"parish": actParish');
    expect(EDITOR_SCRIPT).toContain("https://essexfr.org/maps");
    expect(EDITOR_SCRIPT).toContain("https://essexfr.org/wills");
    expect(EDITOR_SCRIPT).toContain('"/community?q=" + encodeURIComponent');
    // Phase 6 table templates
    for (const [act, handler] of [
      ["ctx-table-template-standard", "actTableTemplateStandard"],
      ["ctx-table-template-matrix", "actTableTemplateMatrix"],
      ["ctx-table-template-comparison", "actTableTemplateComparison"],
    ]) {
      expect(EDITOR_SCRIPT, act).toContain(`"${act}": ${handler}`);
    }
    expect(EDITOR_SCRIPT).toContain("Evidence matrix");
    expect(EDITOR_SCRIPT).toContain("Evidence comparison");
    expect(EDITOR_SCRIPT).toContain("function setTableTemplate(template)");
    expect(EDITOR_SCRIPT).toContain('wrap.setAttribute("data-ed-template", template)');
  });

  it("counts and clears person-profile source links when a source is removed", () => {
    expect(EDITOR_SCRIPT).toContain("rbEls[r].getAttribute(\"data-ed-payload\")");
    expect(EDITOR_SCRIPT).toContain("delete rbPayload.sourceId;");
    expect(EDITOR_SCRIPT).toContain("refreshResearchSourceLabels();");
  });
});

describe("Phase 5 editorial layout controls", () => {
  it("wires table, themes, accents, wrap text, captions and contextual tools to real handlers", () => {
    const pairs: Array<[string, string]> = [
      ["table", "actTable"],
      ["theme-editorial", "actThemeEditorial"],
      ["theme-modern", "actThemeModern"],
      ["theme-archive", "actThemeArchive"],
      ["colour-burgundy", "actColourBurgundy"],
      ["colour-ink", "actColourInk"],
      ["colour-green", "actColourGreen"],
      ["colour-blue", "actColourBlue"],
      ["colour-ochre", "actColourOchre"],
      ["wrap-text", "toggleFigureWrap"],
      ["caption-save", "actCaptionSave"],
      ["ctx-figure-left", "actFigureLeftExplicit"],
      ["ctx-figure-right", "actFigureRightExplicit"],
      ["ctx-figure-full", "actFigureFullExplicit"],
      ["ctx-figure-wrap", "toggleFigureWrap"],
      ["ctx-figure-small", "actFigureSmall"],
      ["ctx-figure-medium", "actFigureMedium"],
      ["ctx-figure-large", "actFigureLarge"],
      ["ctx-figure-caption", "actFigureCaption"],
      ["ctx-table-row-add", "actTableAddRow"],
      ["ctx-table-row-delete", "actTableDeleteRow"],
      ["ctx-table-col-add", "actTableAddCol"],
      ["ctx-table-col-delete", "actTableDeleteCol"],
      ["ctx-table-header", "actTableToggleHeader"],
      ["ctx-table-caption", "actTableCaption"],
      ["ctx-table-align-left", "actTableAlignLeft"],
      ["ctx-table-align-center", "actTableAlignCenter"],
      ["ctx-table-align-full", "actTableAlignFull"],
      ["ctx-table-delete", "actTableDelete"],
    ];
    for (const [act, handler] of pairs) {
      expect(EDITOR_SCRIPT, act).toContain(`"${act}": ${handler}`);
      expect(EDITOR_SCRIPT, act).not.toContain(`"${act}": actSoon`);
    }
    for (const fn of [
      "function serializeTable",
      "function buildTable",
      "function applyDocChrome",
      "function updateContextToolbar",
      "function selectTable",
      "function selectFigure",
      "function actTableAddRow",
      "function actTableAddCol",
      "function actTableDeleteRow",
      "function actTableDeleteCol",
      "function actTableToggleHeader",
      "function setTableAlign",
      "function actCaptionSave",
      "function toggleFigureWrap",
      "function setFigureSize",
    ]) {
      expect(EDITOR_SCRIPT).toContain(fn);
    }
    // Paper-layout controls remain outside scope and honestly disabled.
    for (const act of ["margins", "columns", "page-size"]) {
      expect(EDITOR_SCRIPT).toContain(`"${act}": actSoon`);
    }
  });

  it("serialises Phase 5 document theme/accent, figure layout and table blocks canonically", () => {
    expect(EDITOR_SCRIPT).toContain('if (theme !== "editorial") doc.theme = theme;');
    expect(EDITOR_SCRIPT).toContain('if (accent !== "burgundy") doc.accent = accent;');
    expect(EDITOR_SCRIPT).toContain('if (el.getAttribute("data-ed-wrap") === "off") figBlock.wrap = false;');
    expect(EDITOR_SCRIPT).toContain('if (figSize === "small" || figSize === "large") figBlock.size = figSize;');
    expect(EDITOR_SCRIPT).toContain('var block = { type: "table", rows: rows };');
    expect(EDITOR_SCRIPT).toContain("if (!table.tHead) block.headerRow = false;");
    expect(EDITOR_SCRIPT).toContain("if (capText) block.caption = capText;");
    expect(EDITOR_SCRIPT).toContain('if (align !== "left") block.align = align;');
    expect(EDITOR_SCRIPT).toContain('root.setAttribute("data-ed-theme", theme);');
    expect(EDITOR_SCRIPT).toContain('root.setAttribute("data-ed-accent", accent);');
    expect(EDITOR_SCRIPT).toContain('docEl.appendChild(buildTable(block));');
    expect(EDITOR_SCRIPT).toContain("buildFigure(block.mediaId, block.caption, block.alignment, block.wrap, block.size)");
  });
});

describe("Phase 5 QA F1 — raw HTML is blocked client-side without data loss", () => {
  it("ships the raw-HTML guard in caption save, image dialog and the save pre-flight", () => {
    for (const fn of [
      "function looksLikeRawHtml(value)",
      "function documentRawHtmlIssue(doc)",
      "function payloadRawHtmlIssue(p)",
      "function rawHtmlBlockMessage(where)",
    ]) {
      expect(EDITOR_SCRIPT).toContain(fn);
    }
    expect(EDITOR_SCRIPT).toContain("Captions cannot contain raw HTML tags such as <script> or <b>.");
    expect(EDITOR_SCRIPT).toContain("Image details cannot contain raw HTML tags such as <script> or <b>.");
    expect(EDITOR_SCRIPT).toContain("var rawIssue = payloadRawHtmlIssue(body);");
    expect(EDITOR_SCRIPT).toContain('if (b.type === "table")');
    expect(EDITOR_SCRIPT).toContain('if (b.caption && looksLikeRawHtml(b.caption)) return "the table caption";');
    expect(EDITOR_SCRIPT).toContain('if (looksLikeRawHtml(b.rows[r][c])) return "a table cell";');
    expect(EDITOR_SCRIPT).toContain('if (b.caption && looksLikeRawHtml(b.caption)) return "a picture caption";');
    expect(EDITOR_SCRIPT).toContain('setSaveState("error");');
    expect(EDITOR_SCRIPT).toContain("showToast(rawMessage);");
    // The guard runs BEFORE any network request (nothing invalid is sent, the
    // author's local DOM/content is never cleared).
    const doSaveAt = EDITOR_SCRIPT.indexOf("function doSave(keepalive, manual)");
    const guardAt = EDITOR_SCRIPT.indexOf("var rawIssue = payloadRawHtmlIssue(body);", doSaveAt);
    const fetchAt = EDITOR_SCRIPT.indexOf('fetch(API + state.articleId + "/working-copy"', doSaveAt);
    expect(doSaveAt).toBeGreaterThan(0);
    expect(guardAt).toBeGreaterThan(doSaveAt);
    expect(guardAt).toBeLessThan(fetchAt);
    expect(EDITOR_SCRIPT).toContain("dirty = true;");
  });
});

/**
 * V50-04 M4 — `EDITOR_SCRIPT`, the single inline client script of the editor
 * page (design §HTTP client rules, §Complete control inventory, §Shell mobile
 * engine; contract evidence/contract-handoff.md).
 *
 * `EDITOR_SCRIPT_HASH` is the base64 SHA-256 of this exact string;
 * editor-script.test.ts recomputes it with node:crypto so drift between the
 * constant and the script fails the suite. The integrator applies the Gate 0
 * editor CSP (`script-src 'self' 'sha256-<shell>' 'sha256-<EDITOR_SCRIPT>'`,
 * `connect-src 'self'`, `img-src 'self' blob:`) in app.ts.
 *
 * Envelope (same rules as SHELL_SCRIPT/BLOG_SCRIPT): a plain template-literal
 * body with no backslashes, no backticks and no template placeholders in the
 * shipped bytes; vanilla var/function style; DOM built with createElement +
 * textContent only (no innerHTML/insertAdjacentHTML sinks, no eval); network
 * is same-origin `fetch` only (autosave — connect-src 'self'), never
 * sendBeacon; no storage, no console, no hash routing.
 *
 * Behaviour owned here (task-plan row M4, brief m4):
 *  - engine: Jodit from /editor/vendor with the Gate 0 frozen config
 *    (sourceEditor area, beautifyHTML false, iframe false; its own toolbar and
 *    statusbar are suppressed so only the design inventory's controls render);
 *    plain contenteditable execCommand fallback if the vendor bundle fails.
 *  - ribbon: 9 tabs with roving-tabindex arrow/Home/End keys, K handlers for
 *    every data-act renderEditorMain emits (version-history is D — no handler).
 *    The complete mockup v3 inventory is rendered; controls whose behaviour is
 *    not built yet carry data-soon="true" and answer `actSoon` with one honest
 *    notice (SOON_TEXT) instead of doing nothing or faking a result.
 *  - OWNER review: an OWNER opening an article that is waiting for review gets
 *    the real Approve + Publish buttons (POST /approve + /publish, If-Match);
 *    the strip is absent from MEMBER pages and hides itself once published.
 *  - undo/redo through the selected engine history; IME is one unit (engine).
 *  - autosave: 1.5 s debounce, >=2 s between saves, If-Match CAS,
 *    409 pauses autosave + conflict banner (reload/copy keeps local data),
 *    429 obeys numeric Retry-After, fetch keepalive on visibilitychange/
 *    pagehide; server acknowledgement alone sets Saved.
 *  - media: file picker -> licence/credit/alt dialog FIRST -> multipart
 *    POST /api/editor/media with x-media-* attribution headers -> figure
 *    insert; sources/citations/bibliography numbering by first use;
 *    terms, topics (facets), server checklist, Discover preview card,
 *    share/visibility/submit lifecycle, word count + minutes, zoom 75-150,
 *    reader view, mobile checklist disclosure focus management.
 */
import { EDITOR_FORMAT } from "./format";
import { COLLABORATION_SCRIPT } from "./collaboration";
import { EDITOR_ICON_D } from "./icons";
import { EDITOR_TOOLTIPS } from "./tooltips";

export const EDITOR_SCRIPT = `(function () {
  "use strict";

  /* Phase 4 closed formatting vocabulary (injected from format.ts). */
  var FMT = ${JSON.stringify(EDITOR_FORMAT)};

  /* ---- constants (named; the test pins them) ---- */
  var DEBOUNCE_MS = 1500;
  var MIN_GAP_MS = 2000;
  var RETRY_ERROR_MS = 5000;
  var SAVED_TICK_MS = 60000;
  var FLASH_MS = 1200;
  var MAX_MEDIA_BYTES = 10485760;
  /* Phase 5 closed editorial vocabulary (mirrors editorial.ts). */
  var THEMES = ["editorial", "modern", "archive"];
  var ACCENTS = ["burgundy", "ink", "green", "blue", "ochre"];
  var FIGURE_SIZES = ["small", "medium", "large"];
  var TABLE_ALIGNS = ["left", "center", "full"];
  var TABLE_MAX_ROWS = 20;
  var TABLE_MAX_COLS = 6;
  var TABLE_CELL_CHARS = 300;
  var TABLE_CAPTION_CHARS = 240;
  var FIGURE_CAPTION_CHARS = 1000;
  var TABLE_TEMPLATES = ["standard", "evidence-matrix", "evidence-comparison"];
  var TABLE_TEMPLATE_PRESETS = {
    "evidence-matrix": {
      caption: "Evidence matrix",
      rows: [["Claim", "Source", "Evidence", "Assessment"], ["", "", "", ""], ["", "", "", ""]]
    },
    "evidence-comparison": {
      caption: "Evidence comparison",
      rows: [["Item", "Record A", "Record B", "Assessment"], ["", "", "", ""], ["", "", "", ""]]
    }
  };
  var API = "/api/editor/articles/";
  var FOLLOWERS_API = "/api/editor/followers";
  var MEDIA_API = "/api/editor/media";
  var RESEARCH_HREF = "/wall";
  var COLLECTIONS_MAPS_URL = "https://essexfr.org/maps";
  var COLLECTIONS_WILLS_URL = "https://essexfr.org/wills";
  var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var WS_CODES = [9, 10, 11, 12, 13, 32, 160, 5760, 8192, 8193, 8194, 8195, 8196, 8197, 8198, 8199, 8200, 8201, 8202, 8232, 8233, 8239, 8287, 12288];
  var WS = "";
  for (var wi = 0; wi < WS_CODES.length; wi++) WS += String.fromCharCode(WS_CODES[wi]);

  var CHECK_LABELS = {
    title: "Title set (1–120 characters)",
    summary: "Summary written (40–300 characters)",
    body: "Body at least 100 words with a heading",
    source: "At least one cited source",
    cover: "Cover image attached",
    imageMetadata: "Alt, licence and credit on every image",
    seo: "Search description (50–160 characters)",
    topics: "Topics chosen (1–10)",
    secondImage: "Second image with alt text",
    subheading: "Subheading (Heading 2) present",
    termCoverage: "Terms explained"
  };

  /* V50-04 fix round 1 — the honest notice shown by every ribbon control whose
     behaviour is not built yet (render.ts marks them data-soon="true"). */
  var SOON_TEXT = "Not available yet — planned for a later phase.";
  var SOON_MS = 4000;
  var soonTimer = null;
  function showToast(msg) {
    var toast = q("ed-toast");
    if (!toast) { announce(msg); return; }
    toast.textContent = msg;
    toast.removeAttribute("hidden");
    if (soonTimer) window.clearTimeout(soonTimer);
    soonTimer = window.setTimeout(function () {
      toast.setAttribute("hidden", "");
      toast.textContent = "";
    }, SOON_MS);
  }
  function actSoon() { showToast(SOON_TEXT); }

  /* ---- checklist detail: SQL machine string -> a sentence a reader follows.
     Same logic as humanChecklistDetail in render.ts (editor-script.test.ts
     extracts this copy and runs it over render.ts's fixture table); the
     markers let the test pull it back out. Keep this body free of backslash,
     backtick and template placeholders — EDITOR_SCRIPT hygiene gate. ---- */
  /* checklist-human:start */
  function digitsAfter(text, key) {
    var at = text.indexOf(key);
    if (at < 0) return null;
    var end = at + key.length;
    while (end < text.length && text.charCodeAt(end) >= 48 && text.charCodeAt(end) <= 57) end += 1;
    if (end === at + key.length) return null;
    return { value: parseInt(text.slice(at + key.length, end), 10), rest: text.slice(end) };
  }
  function humanChecklistDetail(id, detail) {
    var raw = detail === null || detail === undefined ? "" : String(detail);
    if (raw === "") return raw;
    var a, b;
    switch (id) {
      case "title":
        a = digitsAfter(raw, "length=");
        if (a && a.rest === "") {
          return a.value === 0 ? "No title yet — 1 to 120 characters allowed." : a.value + " of 120 characters.";
        }
        break;
      case "summary":
        a = digitsAfter(raw, "length=");
        if (a && a.rest === "") return a.value + " of 300 characters — 40 or more needed.";
        break;
      case "seo":
        a = digitsAfter(raw, "length=");
        if (a && a.rest === "") return a.value + " of 160 characters — 50 or more needed.";
        break;
      case "body":
        a = digitsAfter(raw, "words=");
        b = a ? digitsAfter(a.rest, "headings=") : null;
        if (a && b && b.rest === "") {
          return a.value + " " + (a.value === 1 ? "word" : "words") + ", " + b.value + " " +
            (b.value === 1 ? "heading" : "headings") + " — 100 words and 1 heading needed.";
        }
        break;
      case "source":
        a = digitsAfter(raw, "sources=");
        b = a ? digitsAfter(a.rest, "cited=") : null;
        if (a && b && b.rest === "") {
          return a.value + " " + (a.value === 1 ? "source" : "sources") + " saved, " +
            b.value + " cited in the text.";
        }
        break;
      case "cover":
        if (raw === "present") return "Your cover image is set."
        if (raw === "missing") return "No cover image attached yet.";
        return raw;
      case "imageMetadata":
        a = digitsAfter(raw, "images=");
        if (a && a.rest === "") {
          return a.value + " " + (a.value === 1 ? "image" : "images") +
            " checked for alt, licence and credit.";
        }
        break;
      case "topics":
        a = digitsAfter(raw, "facets=");
        b = a ? digitsAfter(a.rest, "missing=") : null;
        if (a && b && b.rest === "") {
          if (a.value === 0) return "No topics chosen yet — pick 1 to 10.";
          return a.value + " " + (a.value === 1 ? "topic" : "topics") + " chosen" +
            (b.value === 0 ? "." : " (" + b.value + " no longer published).");
        }
        break;
      case "secondImage":
        a = digitsAfter(raw, "images=");
        if (a && a.rest === "") {
          return a.value + " " + (a.value === 1 ? "image" : "images") +
            " attached — a second one with alt text is suggested.";
        }
        break;
      case "subheading":
        a = digitsAfter(raw, "heading2=");
        if (a && a.rest === "") {
          if (a.value === 0) return "No Heading 2 subheading yet.";
          return a.value + " Heading 2 " + (a.value === 1 ? "subheading" : "subheadings") + ".";
        }
        break;
      case "termCoverage":
        a = digitsAfter(raw, "terms=");
        if (a && a.rest === "") {
          if (a.value === 0) return "No glossary terms explained yet.";
          return a.value + " " + (a.value === 1 ? "term" : "terms") + " explained.";
        }
        break;
    }
    return raw;
  }
  /* checklist-human:end */

  var VIS_TEXT = {
    "PRIVATE|PRIVATE": "Only you can see this article.",
    "SHARED|SHARED": "Shared with the readers you invite.",
    "PUBLIC|PUBLIC": "Public — live on Community Discover.",
    "PRIVATE|SHARED": "Currently shared — a Private request clears the shares in one transaction.",
    "PRIVATE|PUBLIC": "Currently public — a Private request removes it from Discover in one transaction.",
    "SHARED|PRIVATE": "Private — a Shared request needs explicit recipients first.",
    "SHARED|PUBLIC": "Public requested — goes live only after review and publish; sharing stays as it is until then.",
    "PUBLIC|PRIVATE": "Public requested but visibility is Private — only the owner can publish it.",
    "PUBLIC|SHARED": "Public requested but visibility is Shared — only the owner can publish it."
  };

  var LICENSES = ["OWN_WORK", "PUBLIC_DOMAIN", "CC0", "CC_BY_4_0", "CC_BY_SA_4_0", "CC_BY_NC_4_0"];

  /* ---- boot guards ---- */
  var root = document.querySelector("[data-ed-root]");
  if (!root) return;
  function q(id) { return document.getElementById(id); }
  var stateEl = q("ed-state");
  if (!stateEl) return;
  var state;
  try { state = JSON.parse(stateEl.textContent || "{}"); } catch (err) { return; }
  /* Phase 6 references state (rendered into #ed-state by render.ts). */
  state.citationStyle = state.citationStyle || "";
  state.notes = state.notes || [];
  state.shareRecipients = state.shareRecipients || [];
  state.hiddenRecipientIds = state.hiddenRecipientIds || [];
  state.audienceAccounts = state.audienceAccounts || [];

  var docEl = q("ed-doc");
  var savedEl = q("ed-saved");
  var savedTextEl = q("ed-saved-text");
  var autosaveEl = q("ed-autosave");
  var wordsEl = q("ed-words");
  var liveEl = q("ed-live");
  var fileInput = q("ed-file");
  var conflictEl = q("ed-conflict");
  var conflictTextEl = q("ed-conflict-text");

  var editor = null;
  var savedRange = null;
  var currentFigure = null;
  var currentTable = null;
  var currentCell = null;
  var captionKind = "";
  var theme = THEMES.indexOf(state.theme) >= 0 ? state.theme : "editorial";
  var accent = ACCENTS.indexOf(state.accent) >= 0 ? state.accent : "burgundy";
  var conflict = false;
  var saving = false;
  var dirty = false;
  var saveTimer = null;
  var lastSaveAt = 0;
  var rateLimitAt = 0;
  var flushQueued = false;
  var pendingSubmit = false;
  var pendingAction = null;
  var manualAck = false;
  var readerOn = false;
  var widthMode = "reading";
  var previewMode = "off";
  var focusOn = false;
  var panelOpen = true;
  var spellOn = true;
  var zoomPct = 100;
  var tabButtons = [];
  var ribbonPanels = [];
  var sourceQuery = "";
  var noteAttachRange = false;

  /* ---- tiny helpers ---- */
  function sliceOf(list) { return Array.prototype.slice.call(list); }
  function clearEl(el) { while (el && el.firstChild) el.removeChild(el.firstChild); }
  function hasClass(el, name) { return el && (" " + el.className + " ").indexOf(" " + name + " ") !== -1; }
  function addClass(el, name) { if (el && !hasClass(el, name)) el.className = el.className ? el.className + " " + name : name; }
  function removeClass(el, name) {
    if (!el || !hasClass(el, name)) return;
    var parts = (" " + el.className + " ").split(" ");
    var kept = [];
    for (var i = 0; i < parts.length; i++) {
      if (parts[i] && parts[i] !== name) kept.push(parts[i]);
    }
    el.className = kept.join(" ").replace(/^ | $/g, "");
  }
  function findAttr(node, attr, stop) {
    while (node && node !== stop) {
      if (node.nodeType === 1 && node.getAttribute && node.getAttribute(attr) !== null) return node;
      node = node.parentNode;
    }
    return null;
  }
  function findTag(node, tag, stop) {
    while (node && node !== stop) {
      if (node.nodeType === 1 && node.tagName === tag) return node;
      node = node.parentNode;
    }
    return null;
  }
  function announce(msg) { if (liveEl) liveEl.textContent = msg; }
  var ICON_TRASH = ${JSON.stringify(EDITOR_ICON_D.trash)};
  var ICON_EDIT = ${JSON.stringify(EDITOR_ICON_D.edit)};
  var ICON_PLUS = ${JSON.stringify(EDITOR_ICON_D.plus)};
  /* Hover tooltip copy shared with render.ts (see tooltips.ts). */
  var TOOLTIPS = ${JSON.stringify(EDITOR_TOOLTIPS)};
  function svgIcon(d) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
    return svg;
  }
  /* Every control explains itself on hover: a native title attribute filled
     from the shared tooltip map, then aria-label, then the visible text. */
  function tooltipForControl(el) {
    var act = el.getAttribute ? (el.getAttribute("data-act") || "") : "";
    if (act && TOOLTIPS[act]) return TOOLTIPS[act];
    var aria = el.getAttribute ? el.getAttribute("aria-label") : "";
    if (aria) return aria;
    var text = el.textContent ? String(el.textContent).replace(/ +/g, " ").trim() : "";
    return text;
  }
  function decorateTooltips(scope) {
    if (!scope || !scope.querySelectorAll) return;
    var nodes = scope.querySelectorAll("button, a[data-act], select, [role='tab']");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.getAttribute("title")) continue;
      var tip = tooltipForControl(el);
      if (tip) el.setAttribute("title", tip);
    }
  }
  function watchTooltips() {
    if (typeof MutationObserver !== "function") return;
    var obs = new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var rec = records[i];
        if (rec.type !== "childList") continue;
        for (var j = 0; j < rec.addedNodes.length; j++) {
          var node = rec.addedNodes[j];
          if (!node || node.nodeType !== 1) continue;
          if (node.matches && node.matches("button, a[data-act], select, [role='tab']") && !node.getAttribute("title")) {
            var tip = tooltipForControl(node);
            if (tip) node.setAttribute("title", tip);
          }
          decorateTooltips(node);
        }
      }
    });
    obs.observe(root, { childList: true, subtree: true });
  }
  function uuid() {
    if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
    var hex = "0123456789abcdef";
    var out = "";
    for (var i = 0; i < 36; i++) {
      if (i === 4 || i === 9 || i === 14 || i === 19 || i === 24) out += "-";
      out += hex.charAt(Math.floor(Math.random() * 16));
    }
    return out;
  }
  function nowIso() { return new Date().toISOString(); }
  function etag() { return '"' + state.version + '"'; }
  function parseJson(text) { try { return JSON.parse(text); } catch (err) { return null; } }
  function flash(el) {
    if (!el) return;
    el.style.outline = "2px solid #7a1f2b";
    window.setTimeout(function () { el.style.outline = ""; }, FLASH_MS);
  }
  function httpsUrl(value) {
    var v = (value || "").trim();
    return v.indexOf("https://") === 0 ? v : "";
  }
  function citationStyleValue() {
    return state.citationStyle === "essexfr-compact" ? "essexfr-compact" : "numbered";
  }
  function citationMarker(n) {
    return citationStyleValue() === "essexfr-compact" ? String(n) : "[" + n + "]";
  }
  function sourceById(id) {
    for (var i = 0; i < state.sources.length; i++) {
      if (state.sources[i].id === id) return state.sources[i];
    }
    return null;
  }
  function noteById(id) {
    for (var i = 0; i < state.notes.length; i++) {
      if (state.notes[i].id === id) return state.notes[i];
    }
    return null;
  }
  function noteNumber(id) {
    for (var i = 0; i < state.notes.length; i++) {
      if (state.notes[i].id === id) return i + 1;
    }
    return 0;
  }
  function hasNewline(text) {
    return text.indexOf(String.fromCharCode(10)) >= 0 || text.indexOf(String.fromCharCode(13)) >= 0;
  }
  function hasRawHtml(text) {
    if (!text) return false;
    for (var i = 0; i < text.length; i++) {
      if (text.charAt(i) === "<") {
        var j = i + 1;
        while (j < text.length && WS.indexOf(text.charAt(j)) !== -1) j++;
        if (j < text.length) {
          var c = text.charAt(j);
          var code = text.charCodeAt(j);
          if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122) || c === "!" || c === "/" || c === "?") return true;
        }
      }
    }
    return false;
  }

  /* source-check:start */
  function sourceHasControl(text) {
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      if (c < 9 || c === 11 || c === 12 || (c >= 14 && c <= 31) || (c >= 127 && c <= 159) ||
          c === 1564 || c === 8206 || c === 8207 || (c >= 8234 && c <= 8238) || (c >= 8294 && c <= 8297)) {
        return true;
      }
    }
    return false;
  }
  function sourceHasAlnum(text) {
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      if ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122)) return true;
    }
    return false;
  }
  function sourceLooksLikeHtml(text) {
    if (!text) return false;
    for (var i = 0; i < text.length; i++) {
      if (text.charAt(i) === "<") {
        var j = i + 1;
        while (j < text.length && WS.indexOf(text.charAt(j)) !== -1) j++;
        if (j < text.length) {
          var c = text.charAt(j);
          var code = text.charCodeAt(j);
          if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122) || c === "!" || c === "/" || c === "?") return true;
        }
      }
    }
    return false;
  }
  function sourceCheckLocal(sources) {
    var results = [];
    for (var index = 0; index < sources.length; index++) {
      var source = sources[index] || {};
      var issues = [];
      var label = String(source.label || "").trim();
      var citationText = String(source.citationText || "").trim();
      var url = String(source.url || "").trim();
      var archive = String(source.archiveRef || "").trim();
      if (label === "") issues.push("The source label is missing.");
      if (citationText === "") issues.push("The citation text is missing.");
      if (sourceLooksLikeHtml(label) || sourceLooksLikeHtml(citationText)) issues.push("Text fields must not contain raw HTML.");
      if (url !== "") {
        if (url.indexOf("https://") !== 0) {
          issues.push("The URL must start with https://.");
        } else {
          if (url.length > 2048) issues.push("The URL is longer than 2048 characters.");
          var urlSpace = false;
          for (var u = 0; u < url.length; u++) if (WS.indexOf(url.charAt(u)) !== -1) urlSpace = true;
          if (urlSpace || sourceHasControl(url)) issues.push("The URL contains spaces or control characters.");
          try {
            var parsed = new URL(url);
            if (parsed.protocol !== "https:") issues.push("The URL must use https.");
            if (parsed.username || parsed.password) issues.push("The URL contains credentials.");
          } catch (err) {
            issues.push("The URL is not a valid absolute URL.");
          }
        }
      }
      if (archive !== "") {
        if (archive.length > 500) issues.push("The archive reference is longer than 500 characters.");
        if (hasNewline(archive)) issues.push("The archive reference must be a single line.");
        if (sourceHasControl(archive) || sourceLooksLikeHtml(archive)) issues.push("The archive reference contains unsafe characters.");
        if (!sourceHasAlnum(archive)) issues.push("The archive reference needs at least one letter or digit.");
      }
      if (url === "" && archive === "") issues.push("Add an HTTPS URL or an archive reference.");
      for (var i = 0; i < index; i++) {
        var other = sources[i] || {};
        var otherUrl = String(other.url || "").trim();
        var otherArchive = String(other.archiveRef || "").trim();
        var otherCitation = String(other.citationText || "").trim().toLowerCase();
        var sameUrl = url !== "" && url === otherUrl;
        var sameArchive = archive !== "" && archive.toLowerCase() === otherArchive.toLowerCase();
        var sameCitation = citationText.toLowerCase() !== "" && citationText.toLowerCase() === otherCitation;
        if (sameUrl || sameArchive || sameCitation) {
          issues.push("Looks like a duplicate of " + (String(other.label || "").trim() || "source " + (i + 1)) + ".");
          break;
        }
      }
      results.push({ label: label || "Source " + (index + 1), ok: issues.length === 0, issues: issues });
    }
    return results;
  }
  /* source-check:end */

  /* ---- status text (mirrors render.ts savedText/autosaveText) ---- */
  function savedText() {
    var s = state.saveState;
    if (s === "saving") return "Saving…";
    if (s === "dirty") return "Unsaved changes";
    if (s === "conflict") return "Conflict — autosave paused";
    if (s === "rate-limited") return "Rate limited — retrying shortly";
    if (s === "error") return "Not saved";
    var at = Date.parse(state.savedAt);
    if (isNaN(at)) return "Saved";
    var seconds = Math.max(0, Math.floor((Date.now() - at) / 1000));
    if (seconds < 60) return "Saved · just now";
    if (seconds < 3600) return "Saved · " + Math.floor(seconds / 60) + " min ago";
    return "Saved · " + Math.floor(seconds / 3600) + " h ago";
  }
  function autosaveText() {
    var s = state.saveState;
    if (s === "saving") return "Saving to your research library…";
    if (s === "dirty") return "Unsaved changes — autosave pending";
    if (s === "conflict") return "Conflict — your copy is kept locally";
    if (s === "rate-limited") return "Rate limited — retrying automatically";
    if (s === "error") return "Not saved yet";
    return "Autosaved to your research library";
  }
  function setSaveState(next) {
    state.saveState = next;
    if (savedEl) savedEl.setAttribute("data-state", next);
    if (autosaveEl) autosaveEl.setAttribute("data-state", next);
    if (savedTextEl) savedTextEl.textContent = savedText();
    if (autosaveEl) autosaveEl.textContent = autosaveText();
  }
  function updateSavedText() {
    if (state.saveState === "saved" && savedTextEl) savedTextEl.textContent = savedText();
  }

  /* ---- word count + read minutes (max(1, ceil(words / 200))) ---- */
  function countWords(text) {
    if (!text) return 0;
    var words = 0;
    var inWord = false;
    for (var i = 0; i < text.length; i++) {
      var isSpace = WS.indexOf(text.charAt(i)) !== -1;
      if (isSpace) { inWord = false; }
      else if (!inWord) { words++; inWord = true; }
    }
    return words;
  }
  function updateWords() {
    if (!docEl) return;
    var words = countWords(docEl.textContent);
    if (wordsEl) wordsEl.textContent = words + " words";
    var minutes = Math.max(1, Math.ceil(words / 200));
    if (!state.byline) state.byline = { authorName: "", minutesRead: minutes };
    state.byline.minutesRead = minutes;
  }

  /* ---- selection helpers ---- */
  function getSel() { return window.getSelection ? window.getSelection() : null; }
  function selectionInDoc() {
    var s = getSel();
    if (!s || !s.rangeCount) return null;
    var r = s.getRangeAt(0);
    var n = r.commonAncestorContainer;
    if (n.nodeType !== 1) n = n.parentNode;
    return docEl && n && docEl.contains(n) ? r : null;
  }
  function saveRange() { return selectionInDoc(); }
  function restoreRange() {
    var s = getSel();
    if (!s || !savedRange) return false;
    try { s.removeAllRanges(); s.addRange(savedRange); return true; }
    catch (err) { return false; }
  }

  /* ---- engine: Jodit (Gate 0 frozen config) with contenteditable fallback ---- */
  function startEngine() {
    if (!window.Jodit || !docEl) return;
    try {
      editor = window.Jodit.make(docEl, {
        iframe: false,
        sourceEditor: "area",
        beautifyHTML: false,
        toolbar: false,
        statusbar: false,
        showCharsCounter: false,
        showWordsCounter: false,
        showXPathInStatusbar: false,
        autofocus: false,
        askBeforePasteHTML: false,
        askBeforePasteFromWord: false,
        placeholder: ""
      });
      // Jodit moves the content into its OWN visible .jodit-wysiwyg area and
      // hides the source node — selection, serialization and every DOM write
      // (figures, citations, terms, conflict reload) must target that area.
      // Without the engine (bundle missing/blocked) docEl stays #ed-doc.
      var area = editor && editor.editor && editor.editor.nodeType === 1 ? editor.editor : q("ed-doc");
      if (area) {
        docEl = area;
        /* Keep the design's .ed-doc content styles on Jodit's visible area so
           paragraphs, lists and block formats share one spacing contract. */
        if (docEl.classList) docEl.classList.add("ed-doc");
        docEl.addEventListener("input", onDocInput);
        docEl.addEventListener("click", onDocClick);
      }
      if (editor && editor.events) editor.events.on("change", onDocInput);
      updateWords();
      syncToolbarState();
    } catch (err) {
      editor = null;
    }
  }
  function loadEngine() {
    if (window.Jodit) { startEngine(); return; }
    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.type = "text/css";
    link.href = "/editor/vendor/jodit.min.css";
    document.head.appendChild(link);
    var script = document.createElement("script");
    script.src = "/editor/vendor/jodit.min.js";
    script.async = true;
    script.onload = startEngine;
    script.onerror = function () {
      announce("The advanced editing engine could not load — basic editing still works.");
    };
    document.head.appendChild(script);
  }
  function exec(cmd, val) {
    try {
      if (editor) { editor.execCommand(cmd, false, val); return true; }
    } catch (err1) { /* fall through to native */ }
    try { return document.execCommand(cmd, false, val); }
    catch (err2) { return false; }
  }
  function formatBlock(tag) {
    if (editor) exec("formatBlock", tag);
    else exec("formatBlock", "<" + tag + ">");
  }
  function inTag(tagName) {
    var r = selectionInDoc();
    if (!r) return false;
    var n = r.startContainer;
    if (n.nodeType !== 1) n = n.parentNode;
    while (n && n !== docEl) {
      if (n.tagName === tagName) return true;
      n = n.parentNode;
    }
    return false;
  }
  function historyStep(back) {
    if (editor && editor.history) {
      if (back) editor.history.undo();
      else editor.history.redo();
    } else {
      exec(back ? "undo" : "redo");
    }
    onDocInput();
    cleanTempMarkers();
    rememberSelection();
    syncToolbarState();
    announce(back ? "Undone." : "Redone.");
  }

  /* ---- document DOM -> canonical JSON (design §Data) ---- */
  function copyStyle(style) {
    return {
      marks: style.marks.slice(0),
      link: style.link,
      termId: style.termId,
      fontFamily: style.fontFamily,
      fontSize: style.fontSize,
      color: style.color,
      highlight: style.highlight
    };
  }
  function addMark(style, mark) {
    if (style.marks.indexOf(mark) === -1) style.marks.push(mark);
  }
  function firstFamily(value) {
    if (!value) return "";
    var first = String(value).split(",")[0];
    first = first.split("'").join("").split('"').join("").trim().toLowerCase();
    return first;
  }
  function fontFamilyFromCss(value) {
    var first = firstFamily(value);
    if (!first) return null;
    for (var i = 0; i < FMT.fontFamilies.length; i++) {
      var token = FMT.fontFamilies[i];
      if (FMT.fontLabels[token].toLowerCase() === first) return token;
    }
    return null;
  }
  function fontSizeFromCss(value) {
    if (!value) return null;
    var v = String(value).trim().toLowerCase();
    if (v.indexOf("px") < 0) return null;
    var num = parseFloat(v);
    if (isNaN(num)) return null;
    var rounded = String(Math.round(num));
    return FMT.fontSizes.indexOf(rounded) >= 0 ? rounded : null;
  }
  function hex2(n) { var h = n.toString(16); return h.length < 2 ? "0" + h : h; }
  function normColor(value) {
    if (!value) return null;
    var v = String(value).split(" ").join("").toLowerCase();
    if (v === "transparent" || v === "inherit" || v === "initial" || v === "currentcolor") return null;
    if (v.indexOf("#") === 0) {
      if (v.length === 4) v = "#" + v.charAt(1) + v.charAt(1) + v.charAt(2) + v.charAt(2) + v.charAt(3) + v.charAt(3);
      return v.length >= 7 ? v.slice(0, 7) : null;
    }
    if (v.indexOf("rgb") === 0) {
      var open = v.indexOf("("); var close = v.indexOf(")");
      if (open < 0 || close < 0) return null;
      var parts = v.slice(open + 1, close).split(",");
      if (parts.length < 3) return null;
      var r = parseInt(parts[0], 10); var g = parseInt(parts[1], 10); var b = parseInt(parts[2], 10);
      if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
      return "#" + hex2(r) + hex2(g) + hex2(b);
    }
    return null;
  }
  function colorTokenFromCss(value) {
    var hex = normColor(value); if (!hex) return null;
    for (var i = 0; i < FMT.textColors.length; i++) {
      var token = FMT.textColors[i];
      if (FMT.colorHex[token].toLowerCase() === hex) return token;
    }
    return null;
  }
  function highlightTokenFromCss(value) {
    var hex = normColor(value); if (!hex) return null;
    for (var i = 0; i < FMT.highlights.length; i++) {
      var token = FMT.highlights[i];
      if (FMT.highlightHex[token].toLowerCase() === hex) return token;
    }
    return null;
  }
  function applyInlineStyle(style, el) {
    if (!el || !el.style) return;
    var fs = el.style.fontWeight || "";
    if (fs === "bold" || fs === "bolder" || parseInt(fs, 10) >= 600) addMark(style, "bold");
    var fst = el.style.fontStyle || "";
    if (fst === "italic" || fst === "oblique") addMark(style, "italic");
    var deco = (el.style.textDecoration || "") + " " + (el.style.textDecorationLine || "");
    if (deco.indexOf("underline") >= 0) addMark(style, "underline");
    if (deco.indexOf("line-through") >= 0) addMark(style, "strike");
    var va = el.style.verticalAlign || "";
    if (va === "sub") addMark(style, "subscript");
    if (va === "super" || va === "sup") addMark(style, "superscript");
    var ff = fontFamilyFromCss(el.style.fontFamily || el.getAttribute("face") || "");
    if (ff) style.fontFamily = ff;
    var fsz = fontSizeFromCss(el.style.fontSize || "");
    if (fsz) style.fontSize = fsz;
    var col = colorTokenFromCss(el.style.color || "");
    if (col) style.color = col;
    var hl = highlightTokenFromCss(el.style.backgroundColor || "");
    if (hl) style.highlight = hl;
  }
  function collectInline(node, style, out) {
    var child = node.firstChild;
    while (child) {
      if (child.nodeType === 3) {
        var text = child.nodeValue;
        if (text) {
          out.push({
            text: text, marks: style.marks.slice(0), link: style.link, termId: style.termId,
            fontFamily: style.fontFamily, fontSize: style.fontSize, color: style.color, highlight: style.highlight
          });
        }
      } else if (child.nodeType === 1) {
        var tag = child.tagName;
        if (tag === "SUP" && child.getAttribute("data-ed-cite")) {
          var citeId = child.getAttribute("data-ed-cite");
          if (out.length) out[out.length - 1].citationId = citeId;
          else out.push({ text: "", marks: [], link: null, termId: null, citationId: citeId });
        } else if (tag === "SUP" && child.getAttribute("data-ed-note")) {
          var noteRefId = child.getAttribute("data-ed-note");
          if (out.length) out[out.length - 1].noteId = noteRefId;
          else out.push({ text: "", marks: [], link: null, termId: null, noteId: noteRefId });
        } else if (tag === "BR") {
          /* an empty line carries no run */
        } else if (child.getAttribute && (child.getAttribute("data-jodit-placeholder") || child.getAttribute("data-jodit-temp") || child.getAttribute("data-jodit-selection_marker") || (child.id && child.id.indexOf("jodit-selection_marker") === 0))) {
          /* engine placeholder / temporary selection marker, never content */
        } else {
          var next = copyStyle(style);
          if (tag === "STRONG" || tag === "B") addMark(next, "bold");
          else if (tag === "EM" || tag === "I") addMark(next, "italic");
          else if (tag === "U" || tag === "INS") addMark(next, "underline");
          else if (tag === "S" || tag === "STRIKE" || tag === "DEL") addMark(next, "strike");
          else if (tag === "SUB") addMark(next, "subscript");
          else if (tag === "SUP") addMark(next, "superscript");
          if (tag === "SPAN" && child.getAttribute("data-ed-term")) next.termId = child.getAttribute("data-ed-term");
          if (tag === "A") {
            var href = child.getAttribute("href") || "";
            if (href.indexOf("https://") === 0) next.link = href;
          }
          applyInlineStyle(next, child);
          collectInline(child, next, out);
        }
      }
      child = child.nextSibling;
    }
  }
  function runsOf(el) {
    var raw = [];
    collectInline(el, { marks: [], link: null, termId: null, fontFamily: null, fontSize: null, color: null, highlight: null }, raw);
    var runs = [];
    for (var i = 0; i < raw.length; i++) {
      var r = raw[i];
      if (!r.text && !r.citationId && !r.noteId) continue;
      var run = { text: r.text };
      if (r.marks && r.marks.length) {
        var ordered = [];
        for (var mi = 0; mi < FMT.marks.length; mi++) {
          if (r.marks.indexOf(FMT.marks[mi]) !== -1) ordered.push(FMT.marks[mi]);
        }
        run.marks = ordered;
      }
      if (r.link) run.link = r.link;
      if (r.termId) run.termId = r.termId;
      if (r.citationId) run.citationId = r.citationId;
      if (r.noteId) run.noteId = r.noteId;
      if (r.fontFamily) run.fontFamily = r.fontFamily;
      if (r.fontSize) run.fontSize = r.fontSize;
      if (r.color) run.color = r.color;
      if (r.highlight) run.highlight = r.highlight;
      runs.push(run);
    }
    if (!runs.length) runs.push({ text: "" });
    return runs;
  }
  function blockFormatOf(el) {
    var f = {};
    if (!el) return f;
    var ta = (el.style && el.style.textAlign ? el.style.textAlign : el.getAttribute("align")) || "";
    ta = String(ta).toLowerCase();
    if (ta === "center" || ta === "right" || ta === "justify") f.align = ta;
    var ind = el.getAttribute("data-ed-indent");
    var level = ind ? parseInt(ind, 10) : 0;
    if ((!level || isNaN(level)) && el.style && el.style.marginLeft && el.style.marginLeft.indexOf("px") > 0) {
      var px = parseFloat(el.style.marginLeft);
      if (!isNaN(px) && px > 0) level = Math.max(1, Math.min(3, Math.round(px / FMT.indentPx)));
    }
    if (level >= 1 && level <= 3) f.indent = level;
    var lh = el.style ? el.style.lineHeight : "";
    if (lh) {
      var num = parseFloat(lh);
      if (!isNaN(num)) {
        for (var i = 0; i < FMT.lineHeights.length; i++) {
          if (Math.abs(parseFloat(FMT.lineHeights[i]) - num) < 0.02) { f.lineHeight = FMT.lineHeights[i]; break; }
        }
      }
    }
    return f;
  }
  function addBlockFormat(target, el) {
    var f = blockFormatOf(el);
    if (f.align) target.align = f.align;
    if (f.indent) target.indent = f.indent;
    if (f.lineHeight) target.lineHeight = f.lineHeight;
  }
  function eachBlock(parent, visit) {
    var el = parent.firstChild;
    while (el) {
      var next = el.nextSibling;
      if (el.nodeType === 1) {
        var tag = el.tagName;
        if (tag === "P" || tag === "H1" || tag === "H2" || tag === "BLOCKQUOTE" ||
            tag === "UL" || tag === "OL" || tag === "FIGURE" || tag === "TABLE" ||
            (tag === "DIV" && el.getAttribute && el.getAttribute("data-ed-table") !== null) ||
            (el.getAttribute && el.getAttribute("data-ed-research"))) {
          visit(el);
        } else if (el.getAttribute("data-jodit-placeholder") || tag === "BR") {
          /* skip engine chrome */
        } else if (el.querySelector && el.querySelector("p,h1,h2,blockquote,ul,ol,figure,table")) {
          eachBlock(el, visit);
        } else {
          visit(el);
        }
      }
      el = next;
    }
  }
  function cleanCaptionText(value) {
    var raw = String(value || "");
    var out = "";
    var prevSpace = true;
    for (var i = 0; i < raw.length; i++) {
      var code = raw.charCodeAt(i);
      if (code === 32 || code === 9 || code === 10 || code === 13 || code === 160) {
        if (!prevSpace) out += " ";
        prevSpace = true;
      } else { out += raw.charAt(i); prevSpace = false; }
    }
    if (out.length && out.charAt(out.length - 1) === " ") out = out.slice(0, -1);
    return out;
  }
  function cleanCellText(value) {
    var text = cleanCaptionText(value);
    if (text.length > TABLE_CELL_CHARS) text = text.slice(0, TABLE_CELL_CHARS);
    return text;
  }
  /* QA F1: the studio rejects raw-HTML-looking text (a "<" followed by a
     letter, "!", "/" or "?") in every field. Mirror that check client-side so
     an invalid payload is never sent silently: the editor keeps the author
     text untouched and reports an honest "Not saved" message until the tag
     is removed. */
  function looksLikeRawHtml(value) {
    var text = String(value || "");
    for (var i = 0; i < text.length; i++) {
      if (text.charAt(i) !== "<") continue;
      var j = i + 1;
      while (j < text.length) {
        var code = text.charCodeAt(j);
        if (code === 32 || code === 9 || code === 10 || code === 13) { j += 1; continue; }
        break;
      }
      if (j >= text.length) continue;
      var ch = text.charAt(j);
      var c = ch.charCodeAt(0);
      if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || ch === "!" || ch === "/" || ch === "?") return true;
    }
    return false;
  }
  function documentRawHtmlIssue(doc) {
    if (!doc || !doc.blocks) return null;
    for (var i = 0; i < doc.blocks.length; i++) {
      var b = doc.blocks[i];
      if (!b) continue;
      if (b.type === "table") {
        if (b.caption && looksLikeRawHtml(b.caption)) return "the table caption";
        for (var r = 0; r < b.rows.length; r++) {
          for (var c = 0; c < b.rows[r].length; c++) {
            if (looksLikeRawHtml(b.rows[r][c])) return "a table cell";
          }
        }
      } else if (b.type === "figure") {
        if (b.caption && looksLikeRawHtml(b.caption)) return "a picture caption";
      } else if (b.items) {
        for (var li = 0; li < b.items.length; li++) {
          for (var ri = 0; ri < b.items[li].length; ri++) {
            if (looksLikeRawHtml(b.items[li][ri].text)) return "article text";
          }
        }
      } else if (b.runs) {
        for (var k = 0; k < b.runs.length; k++) {
          if (looksLikeRawHtml(b.runs[k].text)) return "article text";
        }
      }
    }
    return null;
  }
  function payloadRawHtmlIssue(p) {
    if (!p) return null;
    var docIssue = documentRawHtmlIssue(p.document);
    if (docIssue) return docIssue;
    if (looksLikeRawHtml(p.title)) return "the title";
    if (looksLikeRawHtml(p.summary)) return "the summary";
    if (looksLikeRawHtml(p.seoDescription)) return "the search description";
    var i;
    for (i = 0; i < p.sources.length; i++) {
      var src = p.sources[i];
      if (looksLikeRawHtml(src.label) || looksLikeRawHtml(src.citationText) || looksLikeRawHtml(src.archiveRef)) return "a source";
    }
    for (i = 0; i < p.terms.length; i++) {
      var term = p.terms[i];
      if (looksLikeRawHtml(term.label) || looksLikeRawHtml(term.definition)) return "a term";
    }
    for (i = 0; i < p.images.length; i++) {
      var img = p.images[i];
      if (looksLikeRawHtml(img.alt) || looksLikeRawHtml(img.title) || looksLikeRawHtml(img.creator) || looksLikeRawHtml(img.credit)) return "image details";
    }
    return null;
  }
  function rawHtmlBlockMessage(where) {
    return "Not saved — " + where + " contains raw HTML tags such as <script> or <b>. Remove the tag from the text and save again.";
  }
  function tableOfElement(el) {
    if (!el) return null;
    if (el.tagName === "TABLE") return el;
    if (el.querySelector) return el.querySelector("table");
    return null;
  }
  function tableAlignOf(table) {
    if (!table) return "left";
    var a = table.getAttribute("data-ed-align");
    if (!a && table.parentNode && table.parentNode.getAttribute) a = table.parentNode.getAttribute("data-ed-align");
    if (a === "center" || a === "full") return a;
    return "left";
  }
  function serializeTable(el) {
    var table = tableOfElement(el);
    if (!table) return null;
    var colCount = 0;
    var i;
    for (i = 0; i < table.rows.length; i++) {
      if (table.rows[i].cells.length > colCount) colCount = table.rows[i].cells.length;
    }
    if (colCount < 1) return null;
    if (colCount > TABLE_MAX_COLS) colCount = TABLE_MAX_COLS;
    var rows = [];
    var rowLimit = table.rows.length > TABLE_MAX_ROWS ? TABLE_MAX_ROWS : table.rows.length;
    for (i = 0; i < rowLimit; i++) {
      var row = [];
      var tr = table.rows[i];
      for (var c = 0; c < colCount; c++) {
        row.push(tr.cells[c] ? cleanCellText(tr.cells[c].textContent) : "");
      }
      rows.push(row);
    }
    if (!rows.length) return null;
    var block = { type: "table", rows: rows };
    if (!table.tHead) block.headerRow = false;
    var cap = table.querySelector("caption");
    var capText = cap ? cleanCaptionText(cap.textContent).slice(0, TABLE_CAPTION_CHARS) : "";
    if (capText) block.caption = capText;
    var align = tableAlignOf(table);
    if (align !== "left") block.align = align;
    var tpl = table.getAttribute("data-ed-template");
    if (!tpl && table.parentNode && table.parentNode.getAttribute) tpl = table.parentNode.getAttribute("data-ed-template");
    if (tpl === "evidence-matrix" || tpl === "evidence-comparison") block.template = tpl;
    return block;
  }
  function serializeDocument() {
    cleanTempMarkers();
    var blocks = [];
    if (docEl) {
      eachBlock(docEl, function (el) {
        var tag = el.tagName;
        if (el.getAttribute && el.getAttribute("data-ed-research")) {
          var rawPayload = el.getAttribute("data-ed-payload");
          var payloadObj = parseJson(rawPayload || "{}");
          if (payloadObj && typeof payloadObj === "object") {
            var rb = { type: el.getAttribute("data-ed-research") };
            for (var rk in payloadObj) {
              if (Object.prototype.hasOwnProperty.call(payloadObj, rk)) rb[rk] = payloadObj[rk];
            }
            blocks.push(rb);
          }
          return;
        }
        if (tag === "FIGURE") {
          var mediaId = el.getAttribute("data-ed-media");
          if (!mediaId) return;
          var capEl = el.querySelector("figcaption");
          var figBlock = {
            type: "figure",
            mediaId: mediaId,
            caption: capEl ? cleanCaptionText(capEl.textContent).slice(0, FIGURE_CAPTION_CHARS) : "",
            alignment: el.getAttribute("data-ed-align") || "right"
          };
          if (el.getAttribute("data-ed-wrap") === "off") figBlock.wrap = false;
          var figSize = el.getAttribute("data-ed-size");
          if (figSize === "small" || figSize === "large") figBlock.size = figSize;
          blocks.push(figBlock);
          return;
        }
        if (tag === "TABLE" || (el.getAttribute && el.getAttribute("data-ed-table") !== null)) {
          var tblBlock = serializeTable(el);
          if (tblBlock) blocks.push(tblBlock);
          return;
        }
        if (tag === "UL" || tag === "OL") {
          var itemRuns = [];
          var itemFormats = [];
          var anyItemFormat = false;
          var li = el.firstElementChild;
          while (li) {
            if (li.tagName === "LI") {
              itemRuns.push(runsOf(li));
              var liFormat = blockFormatOf(li);
              if (liFormat.align || liFormat.indent || liFormat.lineHeight) {
                itemFormats.push(liFormat);
                anyItemFormat = true;
              } else {
                itemFormats.push(null);
              }
            }
            li = li.nextElementSibling;
          }
          if (itemRuns.length) {
            var listBlock = { type: tag === "UL" ? "bulletList" : "numberList", items: itemRuns };
            addBlockFormat(listBlock, el);
            if (anyItemFormat) listBlock.itemFormats = itemFormats;
            blocks.push(listBlock);
          }
          return;
        }
        var type = "paragraph";
        if (tag === "H1") type = "heading1";
        else if (tag === "H2") type = "heading2";
        else if (tag === "BLOCKQUOTE") type = "quote";
        var textBlock = { type: type, runs: runsOf(el) };
        addBlockFormat(textBlock, el);
        blocks.push(textBlock);
      });
    }
    if (!blocks.length) blocks.push({ type: "paragraph", runs: [{ text: "" }] });
    var doc = { schemaVersion: 1, blocks: blocks };
    if (theme !== "editorial") doc.theme = theme;
    if (accent !== "burgundy") doc.accent = accent;
    if (state.publishing && state.publishing.seo) {
      doc.publishing = { seo: state.publishing.seo };
    }
    return doc;
  }

  /* ---- canonical JSON -> DOM (conflict reload re-renders server copy) ---- */
  function buildRuns(runs) {
    var frag = document.createDocumentFragment();
    var order = citationOrderMap();
    for (var i = 0; i < runs.length; i++) {
      var run = runs[i] || {};
      var node = document.createTextNode(run.text || "");
      var marks = run.marks || [];
      if (marks.indexOf("bold") !== -1) { var b = document.createElement("strong"); b.appendChild(node); node = b; }
      if (marks.indexOf("italic") !== -1) { var em = document.createElement("em"); em.appendChild(node); node = em; }
      if (marks.indexOf("underline") !== -1) { var u = document.createElement("u"); u.appendChild(node); node = u; }
      if (marks.indexOf("strike") !== -1) { var s = document.createElement("s"); s.appendChild(node); node = s; }
      if (marks.indexOf("subscript") !== -1) { var subM = document.createElement("sub"); subM.appendChild(node); node = subM; }
      if (marks.indexOf("superscript") !== -1) { var supM = document.createElement("sup"); supM.appendChild(node); node = supM; }
      var css = runStyleCss(run);
      if (css) {
        var styleEl = document.createElement("span");
        styleEl.setAttribute("style", css);
        styleEl.appendChild(node);
        node = styleEl;
      }
      if (run.termId) {
        var span = document.createElement("span");
        span.className = "term";
        span.setAttribute("data-ed-term", run.termId);
        span.appendChild(node);
        node = span;
      }
      var holder = document.createElement("span");
      if (run.link && run.link.indexOf("https://") === 0) {
        var a = document.createElement("a");
        a.setAttribute("href", run.link);
        a.setAttribute("rel", "noopener noreferrer");
        a.appendChild(node);
        holder.appendChild(a);
      } else {
        holder.appendChild(node);
      }
      if (run.citationId) {
        var sup = document.createElement("sup");
        sup.className = "ed-cite";
        sup.setAttribute("data-ed-cite", run.citationId);
        sup.setAttribute("contenteditable", "false");
        sup.textContent = citationMarker(order[run.citationId] || 0);
        holder.appendChild(sup);
      }
      if (run.noteId) {
        var noteNo = noteNumber(run.noteId);
        if (noteNo) {
          var nsup = document.createElement("sup");
          nsup.className = "ed-note";
          nsup.setAttribute("data-ed-note", run.noteId);
          nsup.setAttribute("contenteditable", "false");
          nsup.textContent = String(noteNo);
          holder.appendChild(nsup);
        }
      }
      frag.appendChild(holder);
    }
    if (!frag.firstChild) frag.appendChild(document.createElement("br"));
    return frag;
  }
  function buildFigure(mediaId, caption, align, wrap, size) {
    var fig = document.createElement("figure");
    fig.className = "ed-figure";
    fig.setAttribute("data-ed-media", mediaId);
    fig.setAttribute("data-ed-align", align || "right");
    if (wrap === false) fig.setAttribute("data-ed-wrap", "off");
    if (size === "small" || size === "large") fig.setAttribute("data-ed-size", size);
    fig.setAttribute("contenteditable", "false");
    var img = document.createElement("img");
    img.setAttribute("src", MEDIA_API + "/" + encodeURIComponent(mediaId));
    img.setAttribute("alt", caption || "");
    var cap = document.createElement("figcaption");
    cap.textContent = caption || "";
    fig.appendChild(img);
    fig.appendChild(cap);
    return fig;
  }
  /* ---- Phase 6 simple research blocks (Family Tree, Person Profile, Timeline) ---- */
  function researchPayloadOf(block) {
    var payload = {};
    for (var key in block) {
      if (Object.prototype.hasOwnProperty.call(block, key) && key !== "type" && key !== "__rbId") payload[key] = block[key];
    }
    return payload;
  }
  function rbButton(act, text, label) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rb-btn" + (act === "remove-research" ? " rb-btn--danger" : "");
    btn.setAttribute("data-act", act);
    btn.setAttribute("aria-label", label);
    btn.setAttribute("title", label);
    btn.textContent = text;
    return btn;
  }
  function rbMetaSpan(text) {
    var span = document.createElement("span");
    span.className = "rb-meta";
    span.textContent = text;
    return span;
  }
  function fillResearchElement(el, type, payload) {
    el.className = "research-block research-" + type;
    el.setAttribute("data-rb", type);
    clearEl(el);
    var kickerText = type === "familyTree" ? "Family tree" : type === "personProfile" ? "Person profile" : "Timeline";
    var heading = type === "familyTree" ? (payload.title || "Family tree") : type === "personProfile" ? (payload.name || "Person profile") : (payload.title || "Timeline");
    var head = document.createElement("div");
    head.className = "rb-head";
    var headingWrap = document.createElement("div");
    headingWrap.className = "rb-heading";
    var kicker = document.createElement("div");
    kicker.className = "rb-kicker";
    kicker.textContent = kickerText;
    var h3 = document.createElement("h3");
    h3.className = "rb-title";
    h3.textContent = heading;
    headingWrap.appendChild(kicker);
    headingWrap.appendChild(h3);
    var actions = document.createElement("div");
    actions.className = "rb-actions";
    var label = kickerText.toLowerCase();
    actions.appendChild(rbButton("edit-research", "Edit", "Edit " + label));
    actions.appendChild(rbButton("remove-research", "Remove", "Remove " + label));
    head.appendChild(headingWrap);
    head.appendChild(actions);
    el.appendChild(head);
    if (type === "familyTree") {
      var ul = document.createElement("ul");
      ul.className = "rb-people";
      var people = payload.people || [];
      for (var i = 0; i < people.length; i++) {
        var person = people[i] || {};
        var li = document.createElement("li");
        var nameEl = document.createElement("b");
        nameEl.className = "rb-name";
        nameEl.textContent = person.name || "";
        li.appendChild(nameEl);
        var parts = [];
        if (person.relation) parts.push(person.relation);
        if (person.born) parts.push("b. " + person.born);
        if (person.died) parts.push("d. " + person.died);
        if (parts.length) li.appendChild(rbMetaSpan(parts.join(" · ")));
        ul.appendChild(li);
      }
      el.appendChild(ul);
    } else if (type === "personProfile") {
      var facts = [["Relation", payload.relation], ["Born", payload.born], ["Died", payload.died], ["Residence", payload.residence]];
      var dl = document.createElement("dl");
      dl.className = "rb-facts";
      var factCount = 0;
      for (var f = 0; f < facts.length; f++) {
        if (!facts[f][1]) continue;
        factCount++;
        var row = document.createElement("div");
        row.className = "rb-fact";
        var dt = document.createElement("dt");
        dt.textContent = facts[f][0];
        var dd = document.createElement("dd");
        dd.textContent = facts[f][1];
        row.appendChild(dt);
        row.appendChild(dd);
        dl.appendChild(row);
      }
      if (factCount) el.appendChild(dl);
      if (payload.note) {
        var noteEl = document.createElement("p");
        noteEl.className = "rb-note";
        noteEl.textContent = payload.note;
        el.appendChild(noteEl);
      }
      if (payload.sourceId) {
        var src = sourceById(payload.sourceId);
        if (src) {
          var srcLine = document.createElement("p");
          srcLine.className = "rb-source";
          srcLine.textContent = "Linked source: " + src.label;
          el.appendChild(srcLine);
        }
      }
    } else {
      var ol = document.createElement("ol");
      ol.className = "rb-events";
      var events = payload.events || [];
      for (var e = 0; e < events.length; e++) {
        var ev = events[e] || {};
        var evLi = document.createElement("li");
        var timeEl = document.createElement("time");
        timeEl.className = "rb-date";
        timeEl.textContent = ev.date || "";
        var textSpan = document.createElement("span");
        textSpan.className = "rb-text";
        textSpan.textContent = ev.text || "";
        evLi.appendChild(timeEl);
        evLi.appendChild(textSpan);
        ol.appendChild(evLi);
      }
      el.appendChild(ol);
    }
  }
  function buildResearchElement(block, rbId) {
    var el = document.createElement("div");
    var type = block.type;
    var payload = researchPayloadOf(block);
    el.setAttribute("data-ed-research", type);
    el.setAttribute("data-ed-payload", JSON.stringify(payload));
    el.setAttribute("data-ed-rb-id", rbId || uuid());
    el.setAttribute("contenteditable", "false");
    fillResearchElement(el, type, payload);
    return el;
  }
  function buildTable(block) {
    var rows = block && block.rows && block.rows.length ? block.rows : [[""]];
    var cols = rows[0] ? rows[0].length : 1;
    if (cols < 1) cols = 1;
    if (cols > TABLE_MAX_COLS) cols = TABLE_MAX_COLS;
    var headerRow = !block || block.headerRow !== false;
    var align = block && (block.align === "center" || block.align === "full") ? block.align : "left";
    var wrap = document.createElement("div");
    wrap.className = "ed-table-block";
    wrap.setAttribute("data-ed-table", "");
    wrap.setAttribute("data-ed-align", align);
    if (!headerRow) wrap.setAttribute("data-ed-header", "off");
    var table = document.createElement("table");
    table.className = "ed-table";
    table.setAttribute("data-ed-align", align);
    var template = block && (block.template === "evidence-matrix" || block.template === "evidence-comparison") ? block.template : "";
    if (template) {
      wrap.setAttribute("data-ed-template", template);
      table.setAttribute("data-ed-template", template);
    }
    if (block && block.caption) {
      var caption = document.createElement("caption");
      caption.setAttribute("contenteditable", "true");
      caption.setAttribute("data-ed-table-caption", "");
      caption.textContent = block.caption;
      table.appendChild(caption);
    }
    function addRow(parent, index, tag) {
      var tr = document.createElement("tr");
      for (var c = 0; c < cols; c++) {
        var cell = makeCell(tag);
        cell.textContent = rows[index] && rows[index][c] ? rows[index][c] : "";
        tr.appendChild(cell);
      }
      parent.appendChild(tr);
    }
    if (headerRow) {
      var thead = document.createElement("thead");
      addRow(thead, 0, "th");
      table.appendChild(thead);
    }
    var tbody = document.createElement("tbody");
    var start = headerRow ? 1 : 0;
    for (var r = start; r < rows.length; r++) addRow(tbody, r, "td");
    if (!headerRow && !tbody.firstChild) addRow(tbody, 0, "td");
    table.appendChild(tbody);
    wrap.appendChild(table);
    return wrap;
  }
  function runStyleCss(run) {
    var parts = [];
    if (run.fontFamily && hasKey(FMT.fontStacks, run.fontFamily)) parts.push("font-family:" + FMT.fontStacks[run.fontFamily]);
    if (run.fontSize && FMT.fontSizes.indexOf(String(run.fontSize)) >= 0) parts.push("font-size:" + run.fontSize + "px");
    if (run.color && hasKey(FMT.colorHex, run.color)) parts.push("color:" + FMT.colorHex[run.color]);
    if (run.highlight && hasKey(FMT.highlightHex, run.highlight)) parts.push("background-color:" + FMT.highlightHex[run.highlight]);
    return parts.join(";");
  }
  function applyBlockFormat(el, block) {
    if (!el || !block) return;
    if ((block.align === "center" || block.align === "right" || block.align === "justify") && FMT.aligns.indexOf(block.align) !== -1) el.style.textAlign = block.align;
    var lvl = parseInt(block.indent, 10);
    if (lvl >= 1 && lvl <= 3) {
      el.style.marginLeft = (lvl * FMT.indentPx) + "px";
      el.setAttribute("data-ed-indent", String(lvl));
    }
    if (block.lineHeight) {
      for (var i = 0; i < FMT.lineHeights.length; i++) {
        if (FMT.lineHeights[i] === String(block.lineHeight)) { el.style.lineHeight = String(block.lineHeight); break; }
      }
    }
  }
  function renderBlocks(documentJson) {
    if (!docEl) return;
    clearEl(docEl);
    var blocks = (documentJson && documentJson.blocks) || [];
    if (!blocks.length) {
      var p = document.createElement("p");
      p.appendChild(document.createElement("br"));
      docEl.appendChild(p);
      return;
    }
    for (var i = 0; i < blocks.length; i++) {
      var block = blocks[i];
      if (block.type === "familyTree" || block.type === "personProfile" || block.type === "timeline") {
        docEl.appendChild(buildResearchElement(block, "rb-" + i));
        continue;
      }
      if (block.type === "figure") {
        docEl.appendChild(buildFigure(block.mediaId, block.caption, block.alignment, block.wrap, block.size));
        continue;
      }
      if (block.type === "table") {
        docEl.appendChild(buildTable(block));
        continue;
      }
      var el = null;
      if (block.type === "heading1") el = document.createElement("h1");
      else if (block.type === "heading2") el = document.createElement("h2");
      else if (block.type === "quote") el = document.createElement("blockquote");
      else if (block.type === "bulletList") el = document.createElement("ul");
      else if (block.type === "numberList") el = document.createElement("ol");
      else el = document.createElement("p");
      applyBlockFormat(el, block);
      if (el.tagName === "UL" || el.tagName === "OL") {
        /* canonical list shape is items: Run[][] (D1) — one LI per item */
        var items = block.items || [];
        var itemFormats = block.itemFormats || [];
        for (var j = 0; j < items.length; j++) {
          var li = document.createElement("li");
          if (itemFormats[j]) applyBlockFormat(li, itemFormats[j]);
          li.appendChild(buildRuns(items[j] || []));
          el.appendChild(li);
        }
        if (!el.firstChild) el.appendChild(document.createElement("li")).appendChild(document.createElement("br"));
      } else {
        el.appendChild(buildRuns(block.runs || []));
      }
      docEl.appendChild(el);
    }
  }

  /* ---- citations: first-use numbering + generated bibliography ---- */
  function citationOrderMap() {
    var order = {};
    var seq = 0;
    if (!docEl) return order;
    var sups = docEl.querySelectorAll("sup[data-ed-cite]");
    for (var i = 0; i < sups.length; i++) {
      var id = sups[i].getAttribute("data-ed-cite");
      if (id && !order[id]) { seq++; order[id] = seq; }
    }
    return order;
  }
  function refreshCitationStyleUi() {
    var compact = citationStyleValue() === "essexfr-compact";
    setPressed("citation-style", compact);
    setPressed("citation-numbering", !compact);
    var chips = root.querySelectorAll(".select[data-act]");
    for (var i = 0; i < chips.length; i++) {
      if (chips[i].getAttribute("aria-pressed") === "true") addClass(chips[i], "on");
      else removeClass(chips[i], "on");
    }
  }
  function refreshCitations() {
    if (!docEl) return;
    var order = citationOrderMap();
    var sups = docEl.querySelectorAll("sup[data-ed-cite]");
    for (var i = 0; i < sups.length; i++) {
      var id = sups[i].getAttribute("data-ed-cite");
      sups[i].textContent = citationMarker(order[id] || 0);
    }
    var ids = [];
    for (var key in order) {
      if (order.hasOwnProperty(key)) ids.push(key);
    }
    ids.sort(function (a, b) { return order[a] - order[b]; });
    var bib = q("ed-bibliography");
    if (!ids.length) {
      if (bib && bib.parentNode) bib.parentNode.removeChild(bib);
      refreshCitationStyleUi();
      return;
    }
    if (!bib) {
      bib = document.createElement("div");
      bib.className = "refs";
      bib.id = "ed-bibliography";
      bib.setAttribute("data-ed-synthetic", "bibliography");
      bib.setAttribute("contenteditable", "false");
      var head = document.createElement("div");
      head.className = "refs-h";
      head.textContent = "References";
      var ol = document.createElement("ol");
      ol.id = "ed-bibliography-list";
      bib.appendChild(head);
      bib.appendChild(ol);
      var page = q("ed-page");
      var notesSection = q("ed-notes");
      if (page) {
        if (notesSection && notesSection.parentNode === page) page.insertBefore(bib, notesSection);
        else page.appendChild(bib);
      }
    }
    var compact = citationStyleValue() === "essexfr-compact";
    bib.setAttribute("data-bib-style", compact ? "compact" : "numbered");
    var list = q("ed-bibliography-list");
    if (!list) { refreshCitationStyleUi(); return; }
    if (compact) list.className = "refs-compact";
    else list.removeAttribute("class");
    clearEl(list);
    for (var n = 0; n < ids.length; n++) {
      var source = sourceById(ids[n]);
      if (!source) continue;
      var li = document.createElement("li");
      li.setAttribute("data-ed-bib", source.id);
      li.textContent = (source.citationText || "").trim() || source.label;
      list.appendChild(li);
    }
    refreshCitationStyleUi();
  }

  /* ---- right panel refreshers (built with DOM APIs, escaped by textContent) ---- */
  function sourceMatchesQuery(source, query) {
    if (!query) return true;
    var hay = [source.label, source.citationText, source.url, source.archiveRef].join(" ").toLowerCase();
    return hay.indexOf(query) !== -1;
  }
  function sourceActionButton(act, source, label, text, iconD) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "src-btn" + (text ? " src-btn--cite" : "");
    btn.setAttribute("data-act", act);
    btn.setAttribute("data-source-id", source.id);
    btn.setAttribute("aria-label", label + " " + source.label);
    btn.setAttribute("title", label);
    if (text) btn.textContent = text;
    else btn.appendChild(svgIcon(iconD));
    return btn;
  }
  function refreshSourcesPanel() {
    var list = q("ed-source-list");
    if (!list) return;
    clearEl(list);
    var query = sourceQuery.trim().toLowerCase();
    var order = citationOrderMap();
    if (!state.sources.length) {
      var empty = document.createElement("p");
      empty.className = "panel-empty";
      empty.id = "ed-source-empty";
      empty.textContent = "No sources yet — add one to cite it in the text.";
      list.appendChild(empty);
    } else {
      var shown = 0;
      for (var i = 0; i < state.sources.length; i++) {
        var source = state.sources[i];
        if (!sourceMatchesQuery(source, query)) continue;
        shown++;
        var row = document.createElement("div");
        row.className = "src";
        row.setAttribute("data-source-id", source.id);
        var main = document.createElement("div");
        var label = document.createElement("b");
        label.textContent = source.label;
        var detail = document.createElement("span");
        var text = (source.citationText || "").trim() || source.url || source.archiveRef || "";
        detail.textContent = text + " · " + (order[source.id] ? "cited " + citationMarker(order[source.id]) : "not cited yet");
        main.appendChild(label);
        main.appendChild(detail);
        if (source.archiveRef) {
          var arch = document.createElement("span");
          arch.className = "src-archive";
          arch.textContent = "Archive: " + source.archiveRef;
          main.appendChild(arch);
        }
        var actions = document.createElement("div");
        actions.className = "src-actions";
        actions.appendChild(sourceActionButton("cite-source", source, "Cite source", "Cite", null));
        actions.appendChild(sourceActionButton("edit-source", source, "Edit source", "", ICON_EDIT));
        actions.appendChild(sourceActionButton("remove-source", source, "Remove source", "", ICON_TRASH));
        row.appendChild(main);
        row.appendChild(actions);
        list.appendChild(row);
      }
      if (!shown) {
        var none = document.createElement("p");
        none.className = "panel-empty";
        none.textContent = "No sources match this search.";
        list.appendChild(none);
      }
    }
    var count = q("ed-source-count");
    if (count) {
      var citedCount = 0;
      for (var c = 0; c < state.sources.length; c++) if (order[state.sources[c].id]) citedCount++;
      count.textContent = state.sources.length + (state.sources.length === 1 ? " source" : " sources") + " · " + citedCount + " cited";
    }
  }
  function noteRowEl(note, index) {
    var row = document.createElement("div");
    row.className = "src note-row";
    row.setAttribute("data-note-id", note.id);
    var main = document.createElement("div");
    var b = document.createElement("b");
    b.textContent = "Note " + (index + 1);
    var span = document.createElement("span");
    span.textContent = note.text;
    main.appendChild(b);
    main.appendChild(span);
    var actions = document.createElement("div");
    actions.className = "src-actions";
    var edit = document.createElement("button");
    edit.type = "button";
    edit.className = "src-btn";
    edit.setAttribute("data-act", "edit-note");
    edit.setAttribute("data-note-id", note.id);
    edit.setAttribute("aria-label", "Edit note " + (index + 1));
    edit.setAttribute("title", "Edit note");
    edit.appendChild(svgIcon(ICON_EDIT));
    var remove = document.createElement("button");
    remove.type = "button";
    remove.className = "src-btn";
    remove.setAttribute("data-act", "remove-note");
    remove.setAttribute("data-note-id", note.id);
    remove.setAttribute("aria-label", "Remove note " + (index + 1));
    remove.setAttribute("title", "Remove note");
    remove.appendChild(svgIcon(ICON_TRASH));
    actions.appendChild(edit);
    actions.appendChild(remove);
    row.appendChild(main);
    row.appendChild(actions);
    return row;
  }
  function refreshNotes() {
    if (docEl) {
      var sups = docEl.querySelectorAll("sup[data-ed-note]");
      for (var i = 0; i < sups.length; i++) {
        var nid = sups[i].getAttribute("data-ed-note");
        var num = noteNumber(nid);
        sups[i].textContent = num ? String(num) : "";
      }
    }
    var list = q("ed-note-list");
    if (list) {
      clearEl(list);
      if (!state.notes.length) {
        var empty = document.createElement("p");
        empty.className = "panel-empty";
        empty.id = "ed-note-empty";
        empty.textContent = "No notes yet — add a footnote or a note.";
        list.appendChild(empty);
      } else {
        for (var n = 0; n < state.notes.length; n++) {
          list.appendChild(noteRowEl(state.notes[n], n));
        }
      }
    }
    var page = q("ed-page");
    var section = q("ed-notes");
    if (!state.notes.length) {
      if (section && section.parentNode) section.parentNode.removeChild(section);
      return;
    }
    if (!page) return;
    if (!section) {
      section = document.createElement("div");
      section.className = "refs ed-notes";
      section.id = "ed-notes";
      section.setAttribute("data-ed-synthetic", "notes");
      section.setAttribute("contenteditable", "false");
      var head = document.createElement("div");
      head.className = "refs-h";
      head.textContent = "Notes";
      var ol = document.createElement("ol");
      ol.id = "ed-notes-list";
      section.appendChild(head);
      section.appendChild(ol);
      page.appendChild(section);
    }
    var olEl = q("ed-notes-list");
    if (!olEl) return;
    clearEl(olEl);
    for (var m = 0; m < state.notes.length; m++) {
      var li = document.createElement("li");
      li.setAttribute("data-ed-note-item", state.notes[m].id);
      li.textContent = state.notes[m].text;
      olEl.appendChild(li);
    }
  }
  function refreshTopics() {
    var box = q("ed-topics");
    if (!box) return;
    clearEl(box);
    for (var i = 0; i < state.facetIds.length; i++) {
      var id = state.facetIds[i];
      var label = id;
      for (var f = 0; f < state.facetOptions.length; f++) {
        if (state.facetOptions[f].id === id) { label = state.facetOptions[f].label; break; }
      }
      var tag = document.createElement("span");
      tag.className = "tag";
      tag.setAttribute("data-facet-id", id);
      tag.textContent = label;
      box.appendChild(tag);
    }
    var add = document.createElement("button");
    add.type = "button";
    add.className = "tag tag--add";
    add.setAttribute("data-act", "add-topic");
    add.setAttribute("aria-label", "Add topic");
    add.setAttribute("title", TOOLTIPS["add-topic"] || "Add a topic");
    add.appendChild(svgIcon(ICON_PLUS));
    var addText = document.createElement("span");
    addText.textContent = "Add";
    add.appendChild(addText);
    box.appendChild(add);
  }
  function fillCard(box) {
    if (!box) return;
    clearEl(box);
    if (state.coverMediaId) {
      var img = document.createElement("img");
      img.setAttribute("src", MEDIA_API + "/" + encodeURIComponent(state.coverMediaId));
      img.setAttribute("alt", "");
      box.appendChild(img);
    }
    var wrap = document.createElement("div");
    var title = document.createElement("b");
    title.textContent = state.title || "Untitled article";
    var span = document.createElement("span");
    span.textContent = state.summary + (state.summary ? " · " : "") + "essexfr.org";
    wrap.appendChild(title);
    wrap.appendChild(span);
    if (state.facetIds.length) {
      var topics = [];
      for (var t = 0; t < state.facetIds.length; t++) {
        var label = null;
        for (var f = 0; f < state.facetOptions.length; f++) {
          if (state.facetOptions[f].id === state.facetIds[t]) { label = state.facetOptions[f].label; break; }
        }
        if (label) topics.push(label);
      }
      if (topics.length) {
        var tags = document.createElement("span");
        tags.className = "og-topics";
        tags.textContent = topics.join(", ");
        wrap.appendChild(tags);
      }
    }
    box.appendChild(wrap);
  }
  function updateDiscover() {
    fillCard(q("ed-discover-card"));
    fillCard(q("ed-card-preview"));
  }

  /* ---- server checklist + visibility state ---- */
  function renderChecklist(checklist) {
    var box = q("ed-checklist");
    var score = q("ed-check-score");
    if (score && checklist) score.textContent = checklist.passed + " / " + checklist.total;
    if (!box || !checklist) return;
    clearEl(box);
    if (!checklist.items || !checklist.items.length) {
      var none = document.createElement("p");
      none.className = "panel-empty";
      none.textContent = "Checks appear after the first save.";
      box.appendChild(none);
      return;
    }
    for (var i = 0; i < checklist.items.length; i++) {
      var item = checklist.items[i];
      var row = document.createElement("div");
      row.className = "check" + (item.passed ? "" : " warn");
      row.setAttribute("data-check", item.id);
      if (item.blocking) row.setAttribute("data-blocking", "true");
      var mark = document.createElement("i");
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = item.passed ? "✓" : "!";
      var body = document.createElement("span");
      var sr = document.createElement("span");
      sr.className = "ed-visually-hidden";
      sr.textContent = item.passed ? "Passed: " : "Failed: ";
      body.appendChild(sr);
      body.appendChild(document.createTextNode(CHECK_LABELS[item.id] || item.id));
      var detail = document.createElement("span");
      detail.className = "check-detail";
      detail.textContent = humanChecklistDetail(item.id, item.detail);
      body.appendChild(detail);
      row.appendChild(mark);
      row.appendChild(body);
      box.appendChild(row);
    }
  }
  function audienceMode() {
    if (state.requestedVisibility === "PRIVATE") return "PRIVATE";
    if (state.requestedVisibility === "SHARED") return "ONLY";
    if (state.requestedVisibility === "PUBLIC" && state.hiddenRecipientIds && state.hiddenRecipientIds.length) return "HIDE_FROM";
    return "PUBLIC";
  }
  function renderVisState() {
    var box = q("ed-vis-state");
    if (!box) return;
    clearEl(box);
    var mode = audienceMode();
    var text = "";
    var markChar = "!";
    if (mode === "HIDE_FROM") {
      var hidden = state.hiddenRecipientIds || [];
      var noun = hidden.length === 1 ? "account" : "accounts";
      if (state.visibility === "PUBLIC" && state.status === "PUBLISHED") {
        text = "Public — hidden from " + hidden.length + " selected " + noun + ".";
        markChar = "✓";
      } else {
        text = "Public — hidden from " + hidden.length + " selected " + noun + " once published.";
      }
    } else if (mode === "ONLY") {
      var count = (state.shareRecipients || []).length;
      var noun2 = count === 1 ? "account" : "accounts";
      if (state.visibility === "PUBLIC" && state.status === "PUBLISHED") {
        text = "Only shown to " + count + " selected " + noun2 + " — save to remove it from public Discover.";
      } else if (count > 0) {
        text = "Only shown to " + count + " selected " + noun2 + ".";
        markChar = "✓";
      } else {
        text = "Only show to... — choose at least one account to share with.";
      }
    } else {
      var key = state.requestedVisibility + "|" + state.visibility;
      text = VIS_TEXT[key] || "Currently " + state.visibility + " · requested " + state.requestedVisibility + ".";
      markChar = state.requestedVisibility === state.visibility ? "✓" : "!";
    }
    var mark = document.createElement("i");
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = markChar;
    var span = document.createElement("span");
    span.textContent = text;
    box.appendChild(mark);
    box.appendChild(span);
  }
  function updateSegs() {
    var sel = q("ed-visibility-select");
    if (sel) sel.value = audienceMode();
    root.setAttribute("data-requested-visibility", state.requestedVisibility);
    root.setAttribute("data-visibility", state.visibility);
    root.setAttribute("data-audience-mode", audienceMode());
  }
  function setCounter(el, value, min, max) {
    if (!el) return;
    var n = (value || "").length;
    el.textContent = n + " / " + max;
    if (n > max || (min && n < min)) addClass(el, "is-bad");
    else removeClass(el, "is-bad");
  }
  function updateCounters() {
    setCounter(q("ed-summary-count"), state.summary, 40, 300);
    setCounter(q("ed-seo-count"), state.seoDescription, 50, 160);
  }
  function updateDek() {
    /* The canvas no longer shows a title/subtitle/byline block; title and
       summary live in the title bar and Discover & sharing card. */
  }
  function statusLabelText(status) {
    if (status === "PENDING_REVIEW") return "In review";
    if (status === "PUBLISHED") return "Published";
    if (status === "ARCHIVED") return "Archived";
    return "Draft";
  }
  function updateStatusLabel() {
    root.setAttribute("data-status", state.status);
    var label = q("ed-state-label");
    if (label) label.textContent = statusLabelText(state.status);
    syncOwnerActions();
  }

  /* ---- V50-04 fix round 1: the OWNER review strip (Approve + Publish) ----
     render.ts only emits #ed-owner-actions for an OWNER session, so a MEMBER
     page has nothing to toggle. The strip opens for an article that is waiting
     for review. Approving flips the article to PUBLISHED in the database
     (publishing.approve_revision), but this round's contract is the design's
     TWO explicit actions — Approve then Publish — so the strip stays open
     after Approve (Approve is then disabled as already done) and only closes
     once Publish has run or the page is reloaded on a finished article.
     Both buttons hit the real POST /approve and /publish routes with the same
     If-Match CAS the autosave uses; the studio re-checks the OWNER role. */
  var ownerReviewOpen = false;
  function syncOwnerActions() {
    var strip = q("ed-owner-actions");
    if (!strip) return;
    if (state.viewerRole === "OWNER" && ownerReviewOpen) strip.removeAttribute("hidden");
    else strip.setAttribute("hidden", "");
  }
  function markOwnerApproved() {
    var btn = root.querySelector('[data-act="owner-approve"]');
    if (!btn) return;
    btn.setAttribute("aria-disabled", "true");
    btn.setAttribute("title", "This revision is already approved.");
    addClass(btn, "is-disabled");
  }
  function ownerAction(action, okMessage) {
    withSaved(function () {
      fetch(API + state.articleId + "/" + action, {
        method: "POST",
        credentials: "same-origin",
        headers: { "If-Match": etag() }
      }).then(function (res) {
        res.text().then(function (text) {
          var data = parseJson(text);
          var code = res.status;
          if (code === 200 || code === 201) {
            if (data) {
              if (typeof data.version !== "undefined") {
                state.version = data.version;
                root.setAttribute("data-version", String(state.version));
              }
              if (data.status) state.status = data.status;
              if (data.visibility) state.visibility = data.visibility;
              if (data.requestedVisibility) state.requestedVisibility = data.requestedVisibility;
              if (data.savedAt) state.savedAt = data.savedAt;
            }
            if (action === "approve") {
              ownerReviewOpen = true;
              markOwnerApproved();
            } else {
              ownerReviewOpen = false;
            }
            updateSegs();
            renderVisState();
            updateStatusLabel();
            announce(okMessage);
            return;
          }
          if (code === 409) {
            if (data && data.code === "article_not_approved") {
              announce("Approve the revision first, then publish it.");
              return;
            }
            if (data && typeof data.currentVersion !== "undefined") { enterConflict(data); return; }
            announce("The article changed on the server — reload and try again.");
            return;
          }
          handleLifecycleResponse(res, data, okMessage);
        });
      }, function () {
        announce("Could not reach the review service — check your connection.");
      });
    });
  }
  function actOwnerApprove() { ownerAction("approve", "Revision approved."); }
  function actOwnerPublish() { ownerAction("publish", "Published — the article is live."); }

  /* ---- autosave: debounce 1.5 s, >=2 s gap, If-Match CAS, 409/429/keepalive ---- */
  function currentDocument() {
    var doc = serializeDocument();
    if (state.citationStyle) doc.citationStyle = state.citationStyle;
    if (state.notes && state.notes.length) doc.notes = state.notes;
    return doc;
  }
  function payload() {
    return {
      title: state.title,
      summary: state.summary,
      seoDescription: state.seoDescription,
      document: currentDocument(),
      sources: state.sources,
      images: state.images,
      terms: state.terms,
      facetIds: state.facetIds,
      categoryIds: state.categoryIds,
      tags: state.tags,
      coverMediaId: state.coverMediaId
    };
  }
  function markDirty() {
    dirty = true;
    if (!conflict) setSaveState("dirty");
    scheduleSave();
  }
  function scheduleSave() {
    if (conflict) return;
    if (saveTimer) window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(runSave, DEBOUNCE_MS);
  }
  function runSave() {
    if (conflict) return;
    if (saving) {
      saveTimer = window.setTimeout(runSave, DEBOUNCE_MS);
      return;
    }
    var now = Date.now();
    if (now < rateLimitAt) {
      saveTimer = window.setTimeout(runSave, rateLimitAt - now);
      return;
    }
    if (now - lastSaveAt < MIN_GAP_MS) {
      saveTimer = window.setTimeout(runSave, MIN_GAP_MS - (now - lastSaveAt));
      return;
    }
    doSave(false, false);
  }
  function manualSave() {
    if (saveTimer) { window.clearTimeout(saveTimer); saveTimer = null; }
    if (conflict) { announce("Autosave is paused — resolve the conflict first."); return; }
    if (saving) { announce("Already saving."); return; }
    doSave(false, true);
  }
  function flushKeepalive() {
    if (dirty && !conflict) doSave(true, false);
  }
  function doSave(keepalive, manual) {
    if (conflict) return;
    if (saving) {
      if (keepalive) flushQueued = true;
      return;
    }
    // QA F1: never PUT a payload the studio validator rejects. Keep the
    // author's local content untouched and report an honest Not saved state.
    var body = payload();
    var rawIssue = payloadRawHtmlIssue(body);
    if (rawIssue) {
      if (saveTimer) { window.clearTimeout(saveTimer); saveTimer = null; }
      dirty = true;
      setSaveState("error");
      var rawMessage = rawHtmlBlockMessage(rawIssue);
      showToast(rawMessage);
      announce(rawMessage);
      return;
    }
    saving = true;
    manualAck = manual === true;
    lastSaveAt = Date.now();
    // Snapshot the edit flag at request start: an ack for THIS payload means
    // Saved unless something changed while the request was in flight
    // (markDirty re-sets it). Without this the ack sees dirty=true forever
    // and re-schedules an endless 2 s save loop.
    dirty = false;
    setSaveState("saving");
    fetch(API + state.articleId + "/working-copy", {
      method: "PUT",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "If-Match": etag() },
      body: JSON.stringify(body),
      keepalive: keepalive === true
    }).then(function (res) {
      res.text().then(
        function (text) { onSaveResponse(res, text); },
        function () { onSaveFailure(); }
      );
    }, function () { onSaveFailure(); });
  }
  function finishSaving() {
    saving = false;
    manualAck = false;
    if (flushQueued) {
      flushQueued = false;
      if (!conflict && dirty) doSave(true, false);
    }
  }
  function onSaveResponse(res, text) {
    var data = parseJson(text);
    var status = res.status;
    if (status === 200 && data) {
      state.version = data.version;
      state.savedAt = data.savedAt;
      root.setAttribute("data-version", String(state.version));
      if (data.checklist) renderChecklist(data.checklist);
      var wasManual = manualAck;
      finishSaving();
      if (dirty) {
        setSaveState("dirty");
        scheduleSave();
      } else {
        setSaveState("saved");
        if (wasManual) announce("Saved to your research library.");
      }
      if (pendingAction && !dirty && !conflict) {
        var action = pendingAction;
        pendingAction = null;
        action();
      }
      if (pendingSubmit && !dirty && !conflict) {
        pendingSubmit = false;
        submitArticle();
      }
      return;
    }
    if (status === 409) {
      finishSaving();
      enterConflict(data);
      pendingAction = null;
      pendingSubmit = false;
      return;
    }
    if (status === 429) {
      var wait = parseInt(res.headers.get("Retry-After") || "5", 10);
      if (isNaN(wait) || wait < 0) wait = 5;
      rateLimitAt = Date.now() + wait * 1000;
      finishSaving();
      setSaveState("rate-limited");
      announce("Rate limited — autosave retries in " + wait + " seconds.");
      if (dirty) scheduleSave();
      return;
    }
    if (status === 422) {
      finishSaving();
      setSaveState("error");
      var fields = data && data.fields ? data.fields.join(", ") : "the article content";
      announce("Not saved — the server rejected " + fields + ".");
      return;
    }
    if (status >= 500) {
      finishSaving();
      setSaveState("error");
      announce("Not saved — the server had a problem. Retrying shortly.");
      if (dirty) saveTimer = window.setTimeout(runSave, RETRY_ERROR_MS);
      return;
    }
    /* 401/403/404/413/428/400 and friends: keep local data, no auto-hammer */
    finishSaving();
    setSaveState("error");
    if (status === 401) announce("Your session has expired — sign in again, your text stays on this device.");
    else if (status === 413) announce("Not saved — the article is larger than the server allows.");
    else if (status === 428) announce("Not saved — refresh the page and try again.");
    else announce("Not saved — use Save now to try again.");
    pendingAction = null;
  }
  function onSaveFailure() {
    finishSaving();
    setSaveState("error");
    announce("Not saved — connection problem. Retrying shortly.");
    if (dirty && !conflict) saveTimer = window.setTimeout(runSave, RETRY_ERROR_MS);
  }
  function enterConflict(data) {
    conflict = true;
    saving = false;
    setSaveState("conflict");
    var text = "The server has a newer copy";
    if (data && typeof data.currentVersion !== "undefined" && data.currentVersion !== null) {
      text += " (version " + data.currentVersion + ")";
    }
    text += ". Your changes are kept on this device.";
    if (conflictTextEl) conflictTextEl.textContent = text;
    if (conflictEl) conflictEl.removeAttribute("hidden");
    announce(text);
  }
  function hideConflict() {
    conflict = false;
    if (conflictEl) conflictEl.setAttribute("hidden", "");
  }
  function applyModel(data) {
    if (!data) return;
    state.version = data.version;
    state.savedAt = data.savedAt;
    if (typeof data.slug === "string") state.slug = data.slug;
    state.publishing = data.document && data.document.publishing ? data.document.publishing : null;
    renderSeoReport(state.publishing && state.publishing.seo ? state.publishing.seo : null, true);
    state.title = data.title;
    state.summary = data.summary;
    state.seoDescription = data.seoDescription;
    state.sources = data.sources || [];
    state.images = data.images || [];
    state.terms = data.terms || [];
    state.facetIds = data.facetIds || [];
    state.categoryIds = data.categoryIds || [];
    state.tags = data.tags || [];
    state.coverMediaId = data.coverMediaId || null;
    state.citationStyle = (data.document && data.document.citationStyle) || "";
    state.notes = (data.document && data.document.notes) || [];
    state.requestedVisibility = data.requestedVisibility;
    state.visibility = data.visibility;
    state.status = data.status;
    state.byline = data.byline || state.byline;
    root.setAttribute("data-version", String(state.version));
    var titleInput = q("ed-title");
    if (titleInput) titleInput.value = state.title;
    var cardTitleInput = q("ed-discover-title");
    if (cardTitleInput) cardTitleInput.value = state.title;
    var summaryEl = q("ed-summary");
    if (summaryEl) summaryEl.value = state.summary;
    var seoEl = q("ed-seo");
    if (seoEl) seoEl.value = state.seoDescription;
    if (data.document) {
      theme = THEMES.indexOf(data.document.theme) >= 0 ? data.document.theme : "editorial";
      accent = ACCENTS.indexOf(data.document.accent) >= 0 ? data.document.accent : "burgundy";
      applyDocChrome();
    }
    renderBlocks(data.document);
    currentFigure = null;
    currentTable = null;
    currentCell = null;
    updateContextToolbar();
    refreshCitations();
    refreshSourcesPanel();
    refreshNotes();
    refreshCitationStyleUi();
    refreshTopics();
    if (data.checklist) renderChecklist(data.checklist);
    updateSegs();
    renderVisState();
    updateStatusLabel();
    updateCounters();
    updateDek();
    updateDiscover();
    updateWords();
    dirty = false;
    setSaveState("saved");
  }
  function reloadServerCopy() {
    fetch(API + state.articleId, { credentials: "same-origin", headers: {} }).then(function (res) {
      res.text().then(function (text) {
        var data = parseJson(text);
        if (res.status === 200 && data) {
          applyModel(data);
          hideConflict();
          announce("Reloaded the server copy.");
        } else {
          announce("Could not reload the server copy — copy your changes instead.");
        }
      });
    }, function () {
      announce("Could not reload the server copy — copy your changes instead.");
    });
  }
  function copyLocalChanges() {
    var text = JSON.stringify(payload(), null, 2);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        announce("Your changes were copied to the clipboard.");
      }, function () {
        announce("Copying failed — your text is still on this device.");
      });
    } else {
      announce("Copying is unavailable — your text is still on this device.");
    }
  }

  /* ---- lifecycle: save-then-action chain, submit, visibility, shares ---- */
  function withSaved(action) {
    if (conflict) { announce("Resolve the conflict first."); return; }
    if (saving) { pendingAction = action; return; }
    if (dirty) {
      pendingAction = action;
      if (saveTimer) { window.clearTimeout(saveTimer); saveTimer = null; }
      doSave(false, false);
      return;
    }
    action();
  }
  function submitArticle() {
    fetch(API + state.articleId + "/submit", {
      method: "POST",
      credentials: "same-origin",
      headers: { "If-Match": etag() }
    }).then(function (res) {
      res.text().then(function (text) {
        var data = parseJson(text);
        handleLifecycleResponse(res, data, "Submitted for review.");
      });
    }, function () {
      announce("Could not submit right now — check your connection.");
    });
  }
  function handleLifecycleResponse(res, data, okMessage) {
    var status = res.status;
    if (status === 200 || status === 201) {
      if (data) {
        if (typeof data.version !== "undefined") {
          state.version = data.version;
          root.setAttribute("data-version", String(state.version));
        }
        if (data.status) { state.status = data.status; updateStatusLabel(); }
        if (data.visibility) { state.visibility = data.visibility; updateSegs(); renderVisState(); }
        if (data.requestedVisibility) { state.requestedVisibility = data.requestedVisibility; updateSegs(); renderVisState(); }
        if (data.savedAt) state.savedAt = data.savedAt;
      }
      announce(okMessage);
      return;
    }
    if (status === 409) { enterConflict(data); return; }
    if (status === 403) { announce("This action is not allowed for your role."); return; }
    if (status === 401) { announce("Your session has expired — sign in again."); return; }
    if (status === 422) {
      var fields = data && data.fields ? data.fields.join(", ") : "the article content";
      announce("The server rejected " + fields + ".");
      return;
    }
    if (status === 428 || status === 400) { announce("Refresh the page and try again."); return; }
    if (status === 429) {
      var wait = res.headers.get("Retry-After") || "60";
      announce("Too many requests — try again in " + wait + " seconds.");
      return;
    }
    if (status === 404) { announce("This article is no longer available."); return; }
    announce("That did not work — try again.");
  }
  var audienceDraftMode = "";
  function setAudiencePopoverError(msg) {
    var el = q("ed-vis-popover-error");
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.removeAttribute("hidden");
    } else {
      el.textContent = "";
      el.setAttribute("hidden", "");
    }
  }
  function renderAudienceAccountList(selectedIds) {
    var list = q("ed-vis-account-list");
    if (!list) return;
    clearEl(list);
    var accounts = state.audienceAccounts || [];
    if (!accounts.length) {
      var empty = document.createElement("p");
      empty.className = "panel-empty";
      empty.id = "ed-vis-accounts-empty";
      empty.textContent = "No follower accounts available yet.";
      list.appendChild(empty);
      return;
    }
    for (var i = 0; i < accounts.length; i++) {
      var account = accounts[i] || {};
      var id = String(account.id || "");
      if (!id) continue;
      var label = document.createElement("label");
      label.className = "pick ed-vis-account";
      label.setAttribute("for", "ed-vis-account-" + id);
      var input = document.createElement("input");
      input.type = "checkbox";
      input.id = "ed-vis-account-" + id;
      input.name = "ed-vis-account";
      input.value = id;
      if (selectedIds.indexOf(id) !== -1) input.checked = true;
      var name = document.createElement("span");
      name.textContent = account.displayName || account.username || id;
      label.appendChild(input);
      label.appendChild(name);
      list.appendChild(label);
    }
  }
  function audienceCheckedIds() {
    var list = q("ed-vis-account-list");
    var out = [];
    if (!list) return out;
    var inputs = list.querySelectorAll("input[type=checkbox]");
    for (var i = 0; i < inputs.length; i++) {
      if (inputs[i].checked) out.push(inputs[i].value);
    }
    return out;
  }
  function loadAudienceAccounts() {
    fetch(FOLLOWERS_API, { method: "GET", credentials: "same-origin", headers: {} }).then(function (res) {
      res.text().then(function (text) {
        var data = parseJson(text);
        if (res.status === 200 && data && data.accounts) {
          state.audienceAccounts = data.accounts;
          if (audienceDraftMode) {
            var keep = audienceCheckedIds();
            renderAudienceAccountList(keep);
          }
        }
      });
    }, function () { /* SSR list remains; the popover stays usable */ });
  }
  function openAudiencePopover(mode) {
    audienceDraftMode = mode;
    var popover = q("ed-vis-popover");
    if (!popover) return;
    var title = q("ed-vis-popover-title");
    if (title) title.textContent = mode === "HIDE_FROM" ? "Don't show to..." : "Only show to...";
    var selected = mode === "HIDE_FROM"
      ? (state.hiddenRecipientIds || [])
      : (state.shareRecipients || []).map(function (share) { return share.recipientId; });
    renderAudienceAccountList(selected);
    setAudiencePopoverError("");
    popover.removeAttribute("hidden");
    var sel = q("ed-visibility-select");
    if (sel) sel.setAttribute("aria-expanded", "true");
    if (!state.audienceAccounts || !state.audienceAccounts.length) loadAudienceAccounts();
    var first = popover.querySelector("input[type=checkbox]");
    if (first && first.focus) { try { first.focus(); } catch (err) {} }
  }
  function closeAudiencePopover(resetSelection) {
    audienceDraftMode = "";
    var popover = q("ed-vis-popover");
    if (popover) popover.setAttribute("hidden", "");
    var sel = q("ed-visibility-select");
    if (sel) {
      sel.setAttribute("aria-expanded", "false");
      if (resetSelection !== false) sel.value = audienceMode();
    }
    setAudiencePopoverError("");
  }
  function audienceErrorMessage(status, data) {
    if (data && typeof data.message === "string" && data.message !== "" && (status === 422 || status === 400 || status === 404)) {
      return data.message;
    }
    if (status === 409) return "The article changed on the server — reload and try again.";
    if (status === 429) return "Too many attempts — wait a moment and try again.";
    if (status === 401) return "Your session has expired — sign in again.";
    return "Could not save visibility — try again.";
  }
  function applyAudienceResponse(data) {
    if (data) {
      if (typeof data.version !== "undefined") {
        state.version = data.version;
        root.setAttribute("data-version", String(state.version));
      }
      if (data.requestedVisibility) state.requestedVisibility = data.requestedVisibility;
      if (data.visibility) state.visibility = data.visibility;
      if (data.status) state.status = data.status;
      if (data.excludedIds) state.hiddenRecipientIds = data.excludedIds;
      if (data.allowedIds) {
        var existing = state.shareRecipients || [];
        var next = [];
        for (var i = 0; i < data.allowedIds.length; i++) {
          var id = data.allowedIds[i];
          var found = null;
          for (var j = 0; j < existing.length; j++) {
            if (existing[j].recipientId === id) { found = existing[j]; break; }
          }
          next.push(found || { recipientId: id, revisionId: "", createdAt: "" });
        }
        state.shareRecipients = next;
      }
    }
    updateSegs();
    renderVisState();
    updateStatusLabel();
    refreshShareList();
  }
  function requestAudience(mode, ids) {
    withSaved(function () {
      fetch(API + state.articleId + "/audience", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "If-Match": etag() },
        body: JSON.stringify({ mode: mode, recipientIds: ids })
      }).then(function (res) {
        res.text().then(function (text) {
          var data = parseJson(text);
          if (res.status === 200) {
            applyAudienceResponse(data);
            closeAudiencePopover(false);
            announce(mode === "HIDE_FROM" ? "Visibility saved — hidden from the selected accounts."
              : mode === "ONLY" ? "Visibility saved — only the selected accounts can see it."
              : mode === "PUBLIC" ? "Visibility set to Public."
              : "Visibility set to Private.");
            return;
          }
          if (res.status === 409) {
            handleLifecycleResponse(res, data, "");
            return;
          }
          var msg = audienceErrorMessage(res.status, data);
          if (audienceDraftMode) setAudiencePopoverError(msg);
          else {
            updateSegs();
            renderVisState();
            announce(msg);
          }
        });
      }, function () {
        var msg = "Could not save visibility — check your connection.";
        if (audienceDraftMode) setAudiencePopoverError(msg);
        else {
          updateSegs();
          renderVisState();
          announce(msg);
        }
      });
    });
  }
  function onVisibilitySelectChange(mode) {
    if (mode === "HIDE_FROM" || mode === "ONLY") {
      openAudiencePopover(mode);
      return;
    }
    closeAudiencePopover(false);
    requestAudience(mode, []);
  }
  function actAudienceSave() {
    var mode = audienceDraftMode;
    if (mode !== "HIDE_FROM" && mode !== "ONLY") {
      closeAudiencePopover(false);
      return;
    }
    var ids = audienceCheckedIds();
    if (!ids.length) {
      setAudiencePopoverError("Choose at least one account, or pick Public/Private instead.");
      return;
    }
    setAudiencePopoverError("");
    requestAudience(mode, ids);
  }
  function actAudienceCancel() {
    closeAudiencePopover(true);
  }
  function requestVisibility(mode) {
    withSaved(function () {
      fetch(API + state.articleId + "/visibility", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "If-Match": etag() },
        body: JSON.stringify({ mode: mode })
      }).then(function (res) {
        res.text().then(function (text) {
          var data = parseJson(text);
          if (res.status === 200) {
            state.requestedVisibility = mode;
            updateSegs();
            renderVisState();
            handleLifecycleResponse(res, data, "Visibility set to " + mode + ".");
          } else {
            updateSegs();
            handleLifecycleResponse(res, data, "");
          }
        });
      }, function () {
        updateSegs();
        announce("Could not change visibility — check your connection.");
      });
    });
  }
  function shareAdd(recipientId) {
    withSaved(function () {
      fetch(API + state.articleId + "/shares", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "If-Match": etag() },
        body: JSON.stringify({ recipientId: recipientId })
      }).then(function (res) {
        res.text().then(function (text) {
          var data = parseJson(text);
          if (res.status === 200 || res.status === 201) {
            if (data && data.shares) state.shareRecipients = data.shares;
            else if (data && data.recipientId) {
              state.shareRecipients.push({
                recipientId: data.recipientId,
                revisionId: data.revisionId || "",
                createdAt: data.createdAt || nowIso()
              });
            } else {
              state.shareRecipients.push({ recipientId: recipientId, revisionId: "", createdAt: nowIso() });
            }
            refreshShareList();
            var input = q("ed-share-recipient");
            if (input) input.value = "";
            announce("Shared with " + recipientId + ".");
            return;
          }
          var dlg = q("ed-dlg-share");
          if (res.status === 404) dlgError(dlg, "Recipient not found.");
          else if (res.status === 409) { dlgError(dlg, "The article changed on the server — reload and try again."); enterConflict(data); }
          else if (res.status === 403) dlgError(dlg, "You cannot share this article.");
          else if (res.status === 428) dlgError(dlg, "Refresh the page and try again.");
          else if (res.status === 429) dlgError(dlg, "Too many attempts — wait a minute and try again.");
          else if (res.status === 401) dlgError(dlg, "Your session has expired — sign in again.");
          else dlgError(dlg, "Sharing did not work — try again.");
        });
      }, function () {
        var dlg = q("ed-dlg-share");
        dlgError(dlg, "Sharing did not work — check your connection.");
      });
    });
  }
  function shareRemove(recipientId) {
    withSaved(function () {
      fetch(API + state.articleId + "/shares/" + encodeURIComponent(recipientId), {
        method: "DELETE",
        credentials: "same-origin",
        headers: {}
      }).then(function (res) {
        res.text().then(function (text) {
          var data = parseJson(text);
          if (res.status === 200 || res.status === 204) {
            var kept = [];
            for (var i = 0; i < state.shareRecipients.length; i++) {
              if (state.shareRecipients[i].recipientId !== recipientId) kept.push(state.shareRecipients[i]);
            }
            state.shareRecipients = kept;
            refreshShareList();
            announce("Sharing removed.");
            return;
          }
          var dlg = q("ed-dlg-share");
          if (res.status === 404) dlgError(dlg, "That share no longer exists.");
          else if (res.status === 428) dlgError(dlg, "Refresh the page and try again.");
          else dlgError(dlg, "Could not remove the share — try again.");
        });
      }, function () {
        var dlg = q("ed-dlg-share");
        dlgError(dlg, "Could not remove the share — check your connection.");
      });
    });
  }

  /* ---- dialogs ---- */
  function clearDlgError(dlg) {
    var err = dlg ? dlg.querySelector(".ed-dlg-error") : null;
    if (err) { err.textContent = ""; err.setAttribute("hidden", ""); }
  }
  function dlgError(dlg, msg) {
    var err = dlg ? dlg.querySelector(".ed-dlg-error") : null;
    if (err) { err.textContent = msg; err.removeAttribute("hidden"); }
    announce(msg);
  }
  function openDlg(dlg, keepRange) {
    if (!dlg) return;
    clearDlgError(dlg);
    if (!keepRange) savedRange = saveRange();
    if (dlg.id === "ed-dlg-find") {
      if (!dlg.open) {
        if (dlg.show) dlg.show();
        else dlg.setAttribute("open", "");
      }
    } else if (dlg.showModal) dlg.showModal();
    else dlg.setAttribute("open", "");
    var first = dlg.querySelector("input:not([type=hidden]):not([type=radio]):not([type=checkbox]), textarea, select");
    if (first && first.focus) first.focus();
  }
  function closeDlg(dlg) {
    if (!dlg) return;
    if (dlg.id === "ed-dlg-find") clearFindUi();
    if (dlg.close) dlg.close();
    else dlg.removeAttribute("open");
  }
  function dialogOf(node) { return findTag(node, "DIALOG", root); }

  function radioRow(name, value, title, detail, checked) {
    var label = document.createElement("label");
    label.className = "pick";
    var input = document.createElement("input");
    input.type = "radio";
    input.name = name;
    input.value = value;
    input.checked = checked === true;
    var text = document.createElement("span");
    text.textContent = title + (detail ? " — " + detail : "");
    label.appendChild(input);
    label.appendChild(text);
    return label;
  }
  function openCiteDialog() {
    var list = q("ed-cite-list");
    if (list) {
      clearEl(list);
      if (!state.sources.length) {
        var empty = document.createElement("p");
        empty.className = "panel-empty";
        empty.textContent = "No sources yet — add a source first.";
        list.appendChild(empty);
      } else {
        var order = citationOrderMap();
        for (var i = 0; i < state.sources.length; i++) {
          var s = state.sources[i];
          list.appendChild(radioRow(
            "ed-cite-pick",
            s.id,
            s.label,
            (s.citationText || "").trim() || s.url || s.archiveRef || "",
            false
          ));
        }
        if (order) { /* cited state stays visible in the panel */ }
      }
    }
    openDlg(q("ed-dlg-cite"), false);
  }
  function openCoverDialog() {
    var list = q("ed-cover-list");
    if (list) {
      clearEl(list);
      if (!state.images.length) {
        var empty = document.createElement("p");
        empty.className = "panel-empty";
        empty.textContent = "No images yet — insert a picture first.";
        list.appendChild(empty);
      } else {
        for (var i = 0; i < state.images.length; i++) {
          var img = state.images[i];
          list.appendChild(radioRow(
            "ed-cover-pick",
            img.mediaId,
            img.title || img.alt || img.mediaId,
            img.licence,
            state.coverMediaId === img.mediaId
          ));
        }
      }
    }
    openDlg(q("ed-dlg-cover"), false);
  }
  function openTopicsDialog() {
    var list = q("ed-topic-list");
    if (list) {
      clearEl(list);
      if (!state.facetOptions.length) {
        var empty = document.createElement("p");
        empty.className = "panel-empty";
        empty.textContent = "No published topics are available.";
        list.appendChild(empty);
      } else {
        for (var i = 0; i < state.facetOptions.length; i++) {
          var facet = state.facetOptions[i];
          var label = document.createElement("label");
          label.className = "pick";
          var input = document.createElement("input");
          input.type = "checkbox";
          input.name = "ed-topic-pick";
          input.value = facet.id;
          input.checked = state.facetIds.indexOf(facet.id) !== -1;
          var text = document.createElement("span");
          text.textContent = facet.label;
          label.appendChild(input);
          label.appendChild(text);
          list.appendChild(label);
        }
      }
    }
    openDlg(q("ed-dlg-topics"), false);
  }
  function refreshShareList() {
    var list = q("ed-share-list");
    if (!list) return;
    clearEl(list);
    if (!state.shareRecipients.length) {
      var empty = document.createElement("p");
      empty.className = "panel-empty";
      empty.id = "ed-share-empty";
      empty.textContent = "Not shared yet.";
      list.appendChild(empty);
      return;
    }
    for (var i = 0; i < state.shareRecipients.length; i++) {
      var share = state.shareRecipients[i];
      var row = document.createElement("div");
      row.className = "src";
      row.setAttribute("data-recipient-id", share.recipientId);
      var main = document.createElement("div");
      var who = document.createElement("b");
      who.textContent = share.recipientId;
      var when = document.createElement("span");
      when.textContent = "shared " + share.createdAt;
      main.appendChild(who);
      main.appendChild(when);
      var actions = document.createElement("div");
      actions.className = "src-actions";
      var remove = document.createElement("button");
      remove.type = "button";
      remove.className = "src-btn";
      remove.setAttribute("data-act", "share-remove");
      remove.setAttribute("data-recipient-id", share.recipientId);
      remove.setAttribute("aria-label", "Stop sharing with " + share.recipientId);
      remove.setAttribute("title", "Stop sharing");
      remove.appendChild(svgIcon(ICON_TRASH));
      actions.appendChild(remove);
      row.appendChild(main);
      row.appendChild(actions);
      list.appendChild(row);
    }
  }
  function openShareDialog(keepRange) {
    refreshShareList();
    var input = q("ed-share-recipient");
    if (input) input.value = "";
    openDlg(q("ed-dlg-share"), keepRange === true);
  }
  function openSourceDialog(source) {
    var idEl = q("ed-source-id");
    var labelEl = q("ed-source-label");
    var citeEl = q("ed-source-citation");
    var urlEl = q("ed-source-url");
    var archEl = q("ed-source-archive");
    if (idEl) idEl.value = source ? source.id : "";
    if (labelEl) labelEl.value = source ? source.label : "";
    if (citeEl) citeEl.value = source ? source.citationText : "";
    if (urlEl) urlEl.value = source && source.url ? source.url : "";
    if (archEl) archEl.value = source && source.archiveRef ? source.archiveRef : "";
    openDlg(q("ed-dlg-source"), false);
  }
  function termById(id) {
    for (var i = 0; i < state.terms.length; i++) {
      if (state.terms[i].id === id) return state.terms[i];
    }
    return null;
  }
  function openTermDialog(existingId) {
    var s = getSel();
    var selected = selectionInDoc() ? String(s.toString()).trim().slice(0, 120) : "";
    var term = existingId ? termById(existingId) : null;
    var idEl = q("ed-term-id");
    var labelEl = q("ed-term-label");
    var defEl = q("ed-term-definition");
    var urlEl = q("ed-term-url");
    if (idEl) idEl.value = term ? term.id : "";
    if (labelEl) labelEl.value = term ? term.label : selected;
    if (defEl) defEl.value = term ? term.definition : "";
    if (urlEl) urlEl.value = term && term.sourceUrl ? term.sourceUrl : "";
    openDlg(q("ed-dlg-term"), false);
  }
  function wrapTerm(range, id) {
    var span = document.createElement("span");
    span.className = "term";
    span.setAttribute("data-ed-term", id);
    try {
      range.surroundContents(span);
      return true;
    } catch (err) {
      try {
        var frag = range.extractContents();
        span.appendChild(frag);
        range.insertNode(span);
        return true;
      } catch (err2) {
        announce("Select plain text inside one paragraph to mark the term.");
        return false;
      }
    }
  }
  function imageByMedia(mediaId) {
    for (var i = 0; i < state.images.length; i++) {
      if (state.images[i].mediaId === mediaId) return state.images[i];
    }
    return null;
  }
  function openImageDialog(mediaId, width, height) {
    var img = imageByMedia(mediaId);
    var mediaEl = q("ed-image-media");
    var wEl = q("ed-image-width");
    var hEl = q("ed-image-height");
    if (mediaEl) mediaEl.value = mediaId || "";
    if (wEl) wEl.value = width || (img && img.width) || "";
    if (hEl) hEl.value = height || (img && img.height) || "";
    var preview = q("ed-image-preview");
    var previewImg = q("ed-image-preview-img");
    if (preview && previewImg && mediaId) {
      previewImg.setAttribute("src", MEDIA_API + "/" + encodeURIComponent(mediaId));
      previewImg.setAttribute("alt", "");
      preview.removeAttribute("hidden");
    } else if (preview) {
      preview.setAttribute("hidden", "");
    }
    if (q("ed-image-alt")) q("ed-image-alt").value = img ? img.alt : "";
    if (q("ed-image-title")) q("ed-image-title").value = img ? img.title : "";
    if (q("ed-image-creator")) q("ed-image-creator").value = img ? img.creator : "";
    if (q("ed-image-credit")) q("ed-image-credit").value = img ? img.credit : "";
    if (q("ed-image-licence")) q("ed-image-licence").value = img ? img.licence : "OWN_WORK";
    if (q("ed-image-source")) q("ed-image-source").value = img && img.sourceUrl ? img.sourceUrl : "";
    openDlg(q("ed-dlg-image"), true);
  }

  /* Read + validate the image attribution dialog (design imageMetadata
     blocker: every attached image needs alt, title, creator, credit,
     licence and the https-source rule). Returns null after showing the
     dialog error. */
  function imageDialogValues() {
    var dlg = q("ed-dlg-image");
    var alt = q("ed-image-alt") ? q("ed-image-alt").value.trim() : "";
    var title = q("ed-image-title") ? q("ed-image-title").value.trim() : "";
    var creator = q("ed-image-creator") ? q("ed-image-creator").value.trim() : "";
    var credit = q("ed-image-credit") ? q("ed-image-credit").value.trim() : "";
    var licence = q("ed-image-licence") ? q("ed-image-licence").value : "OWN_WORK";
    var sourceUrl = q("ed-image-source") ? q("ed-image-source").value.trim() : "";
    if (!alt) { dlgError(dlg, "Alt text is required for every image."); return null; }
    if (looksLikeRawHtml(alt) || looksLikeRawHtml(title) || looksLikeRawHtml(creator) || looksLikeRawHtml(credit)) {
      dlgError(dlg, "Image details cannot contain raw HTML tags such as <script> or <b>. Remove the tag and try again.");
      return null;
    }
    if (!title) { dlgError(dlg, "A title is required for every image."); return null; }
    if (!creator) { dlgError(dlg, "A creator is required for every image."); return null; }
    if (!credit) { dlgError(dlg, "A credit line is required for every image."); return null; }
    if (LICENSES.indexOf(licence) === -1) { dlgError(dlg, "Choose one of the allowed licences."); return null; }
    if (licence !== "OWN_WORK" && sourceUrl && sourceUrl.indexOf("https://") !== 0) {
      dlgError(dlg, "The source URL must start with https://.");
      return null;
    }
    if (licence !== "OWN_WORK" && !sourceUrl) {
      dlgError(dlg, "A source URL is required unless the licence is Own work.");
      return null;
    }
    var meta = { alt: alt, title: title, creator: creator, credit: credit, licence: licence };
    if (sourceUrl) meta.sourceUrl = sourceUrl;
    return meta;
  }

  /* Persist the attribution into the working-copy images[] sidecar and
     insert/update the figure block (used after an upload AND when editing
     an existing figure's metadata). */
  function applyImageToArticle(mediaId, meta, width, height) {
    var image = imageByMedia(mediaId);
    if (!image) {
      if (state.images.length >= 30) { announce("This article already has 30 images."); return; }
      image = { mediaId: mediaId, alt: meta.alt, title: meta.title, creator: meta.creator, credit: meta.credit, licence: meta.licence };
      state.images.push(image);
    }
    image.alt = meta.alt;
    image.title = meta.title;
    image.creator = meta.creator;
    image.credit = meta.credit;
    image.licence = meta.licence;
    if (meta.sourceUrl) image.sourceUrl = meta.sourceUrl;
    else delete image.sourceUrl;
    if (!isNaN(parseInt(width, 10)) && parseInt(width, 10) > 0) image.width = parseInt(width, 10);
    if (!isNaN(parseInt(height, 10)) && parseInt(height, 10) > 0) image.height = parseInt(height, 10);
    var editingFigure =
      !!currentFigure &&
      !!docEl &&
      docEl.contains(currentFigure) &&
      currentFigure.getAttribute("data-ed-media") === mediaId;
    if (editingFigure) {
      var cap = currentFigure.querySelector("figcaption");
      if (cap) cap.textContent = meta.title || meta.alt;
      var img = currentFigure.querySelector("img");
      if (img) img.setAttribute("alt", meta.alt);
      markDirty();
      updateDiscover();
    } else {
      insertFigure(mediaId, meta.title || meta.alt);
    }
    refreshTopics();
    markDirty();
    updateDiscover();
    announce("Image details saved.");
  }
  function openOutlineDialog() {
    var list = q("ed-outline-list");
    if (list) {
      clearEl(list);
      var heads = docEl ? docEl.querySelectorAll("h1, h2") : [];
      if (!heads.length) {
        var empty = document.createElement("p");
        empty.className = "panel-empty";
        empty.textContent = "Add headings to build the outline.";
        list.appendChild(empty);
      } else {
        for (var i = 0; i < heads.length; i++) {
          (function (heading) {
            var btn = document.createElement("button");
            btn.type = "button";
            btn.className = "panel-action";
            btn.setAttribute("title", "Go to this heading in the article");
            btn.textContent = (heading.tagName === "H1" ? "H1 · " : "H2 · ") + heading.textContent;
            btn.addEventListener("click", function () {
              heading.scrollIntoView({ block: "center" });
              flash(heading);
            });
            list.appendChild(btn);
          })(heads[i]);
        }
      }
    }
    openDlg(q("ed-dlg-outline"), false);
  }
  function openCardPreviewDialog() {
    fillCard(q("ed-card-preview"));
    openDlg(q("ed-dlg-card"), false);
  }

  /* ---- media upload: metadata dialog FIRST, then multipart POST with the
     x-media-* attribution headers, then figure insert ---- */
  var pendingFile = null;
  function pickPicture() {
    savedRange = saveRange();
    if (fileInput) fileInput.click();
  }
  function uploadMedia(file) {
    announce("Uploading image…");
    var form = new FormData();
    form.append("file", file, file.name || "image");
    var meta = imageDialogValues();
    if (!meta) return; // validation failed inside the dialog
    fetch(MEDIA_API, {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "x-media-alt": meta.alt,
        "x-media-title": meta.title,
        "x-media-creator": meta.creator,
        "x-media-credit": meta.credit,
        "x-media-licence": meta.licence,
        "x-media-source-url": meta.sourceUrl || "",
        "x-media-filename": file.name || "image"
      },
      body: form
    }).then(function (res) {
      res.text().then(function (text) {
        var data = parseJson(text);
        // 409 = this author already uploaded these exact bytes — the server
        // returns the existing mediaId, which is precisely what we need.
        var reuse = res.status === 409 && data && data.code === "duplicate_media" && data.mediaId;
        if ((res.status === 200 || res.status === 201 || reuse) && data && data.mediaId) {
          pendingFile = null;
          closeDlg(q("ed-dlg-image"));
          applyImageToArticle(data.mediaId, meta, data.width, data.height);
          announce(reuse ? "You already uploaded this image — added it to the article." : "Image added to the article.");
          return;
        }
        if (res.status === 413) announce("That image is larger than 10 MiB.");
        else if (res.status === 422) announce("The server rejected that image — check the licence and source URL.");
        else if (res.status === 401) announce("Your session has expired — sign in again.");
        else if (res.status === 429) announce("Upload limit reached — try again later.");
        else announce("Upload failed — try again.");
      });
    }, function () {
      announce("Upload failed — check your connection and try again.");
    });
  }
  function insertFigure(mediaId, caption) {
    if (!docEl) return;
    var fig = buildFigure(mediaId, caption || "", "right");
    var anchor = null;
    if (restoreRange()) {
      var s = getSel();
      var n = s ? s.anchorNode : null;
      if (n && n.nodeType !== 1) n = n.parentNode;
      while (n && n.parentNode && n.parentNode !== docEl) n = n.parentNode;
      if (n && n.parentNode === docEl) anchor = n;
    }
    if (anchor) docEl.insertBefore(fig, anchor.nextSibling);
    else docEl.appendChild(fig);
    currentFigure = fig;
    markDirty();
  }

  /* ---- reader view, workspace modes, zoom, checklist disclosure, overflow menu ---- */
  function setPressed(act, on) {
    var btns = root.querySelectorAll('[data-act="' + act + '"]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute("aria-pressed", on ? "true" : "false");
      if (btns[i].classList && btns[i].classList.contains("style")) btns[i].classList.toggle("on", Boolean(on));
    }
  }
  function keepSelection(fn) {
    var had = selectionInDoc();
    if (had) savedRange = saveRange();
    fn();
    if (had && savedRange) restoreRange();
  }
  function updateWorkspaceLabel() {
    var el = q("ed-workspace-label");
    if (!el) return;
    var width = widthMode === "wide" ? "Wide width" : widthMode === "full" ? "Full width" : "Reading width";
    var preview = previewMode === "desktop" ? "Desktop preview" : previewMode === "tablet" ? "Tablet preview" : previewMode === "mobile" ? "Mobile preview" : "";
    el.textContent = focusOn ? "Focus mode" : (width + (preview ? " · " + preview : ""));
  }
  function setWidthMode(mode) {
    if (mode !== "reading" && mode !== "wide" && mode !== "full") return;
    keepSelection(function () {
      widthMode = mode;
      root.setAttribute("data-width", mode);
    });
    setPressed("width-reading", mode === "reading");
    setPressed("width-wide", mode === "wide");
    setPressed("width-full", mode === "full");
    updateWorkspaceLabel();
    announce(mode === "wide" ? "Wide width." : mode === "full" ? "Full width." : "Reading width.");
  }
  function setPreviewMode(mode) {
    if (mode !== "desktop" && mode !== "tablet" && mode !== "mobile") return;
    if (previewMode === mode) {
      keepSelection(function () {
        previewMode = "off";
        root.removeAttribute("data-preview");
      });
      setPressed("preview-desktop", false);
      setPressed("preview-tablet", false);
      setPressed("preview-mobile", false);
      updateWorkspaceLabel();
      announce("Continuous canvas.");
      return;
    }
    keepSelection(function () {
      previewMode = mode;
      root.setAttribute("data-preview", mode);
    });
    setPressed("preview-desktop", mode === "desktop");
    setPressed("preview-tablet", mode === "tablet");
    setPressed("preview-mobile", mode === "mobile");
    updateWorkspaceLabel();
    announce(mode === "tablet" ? "Tablet preview." : mode === "mobile" ? "Mobile preview." : "Desktop preview.");
  }
  function toggleFocusMode() {
    keepSelection(function () {
      focusOn = !focusOn;
      if (focusOn) root.setAttribute("data-focus", "on");
      else root.removeAttribute("data-focus");
      if (focusOn) {
        var exitBtn = root.querySelector(".ed-focus-exit");
        if (exitBtn && exitBtn.focus) exitBtn.focus();
      } else {
        var btn = root.querySelector('[data-act="focus-mode"]');
        if (btn && btn.focus) btn.focus();
      }
    });
    setPressed("focus-mode", focusOn);
    updateWorkspaceLabel();
    announce(focusOn ? "Focus mode on. Press Escape to exit." : "Focus mode off.");
  }
  function togglePanel() {
    keepSelection(function () {
      panelOpen = !panelOpen;
      var panel = q("ed-panel");
      var toggle = q("ed-check-toggle");
      if (panelOpen) {
        root.removeAttribute("data-panel");
        if (panel) panel.classList.add("is-open");
        if (toggle) toggle.setAttribute("aria-expanded", "true");
      } else {
        root.setAttribute("data-panel", "collapsed");
        if (panel) panel.classList.remove("is-open");
        if (toggle) toggle.setAttribute("aria-expanded", "false");
      }
    });
    setPressed("panel-toggle", panelOpen);
    announce(panelOpen ? "Side panel shown." : "Side panel collapsed.");
  }
  function fitWidth() {
    keepSelection(function () {
      var page = q("ed-page");
      var canvas = q("ed-canvas");
      if (!page || !canvas) return;
      var prev = page.style.zoom;
      page.style.zoom = "1";
      var base = page.offsetWidth || page.getBoundingClientRect().width;
      page.style.zoom = prev;
      if (!base) return;
      var cs = window.getComputedStyle(canvas);
      var avail = canvas.clientWidth - parseFloat(cs.paddingLeft || "0") - parseFloat(cs.paddingRight || "0");
      setZoom(Math.floor(avail / base * 100));
    });
    announce("Fit width at " + zoomPct + "%.");
  }
  function actualSize() {
    keepSelection(function () { setZoom(100); });
    announce("Actual size at 100%.");
  }
  function toggleReader() {
    keepSelection(function () {
      readerOn = !readerOn;
      if (readerOn) root.setAttribute("data-reader", "on");
      else root.removeAttribute("data-reader");
    });
    var btn = root.querySelector(".ed-reading");
    if (btn) btn.setAttribute("aria-pressed", readerOn ? "true" : "false");
    announce(readerOn ? "Reading view on." : "Reading view off.");
  }
  function setZoom(pct) {
    var clamped = Math.min(150, Math.max(75, Math.round(pct / 5) * 5));
    zoomPct = clamped;
    var page = q("ed-page");
    if (page) page.style.zoom = String(zoomPct / 100);
    var value = q("ed-zoom-value");
    if (value) value.textContent = zoomPct + "%";
    var slider = q("ed-zoom");
    if (slider && Number(slider.value) !== zoomPct) slider.value = String(zoomPct);
  }
  function openChecklistPanel(flashCardId) {
    var panel = q("ed-panel");
    var toggle = q("ed-check-toggle");
    var heading = q("ed-panel-heading");
    if (panel) panel.classList.add("is-open");
    if (toggle) toggle.setAttribute("aria-expanded", "true");
    if (flashCardId) flash(q(flashCardId));
    if (heading && heading.focus) heading.focus();
    announce("Publish checklist opened.");
  }
  function toggleDisclosure() {
    var toggle = q("ed-check-toggle");
    var panel = q("ed-panel");
    var heading = q("ed-panel-heading");
    if (!toggle || !panel) return;
    var open = toggle.getAttribute("aria-expanded") === "true";
    if (open) {
      panel.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.focus();
      announce("Publish checklist closed.");
    } else {
      panel.classList.add("is-open");
      toggle.setAttribute("aria-expanded", "true");
      if (heading && heading.focus) heading.focus();
      announce("Publish checklist opened.");
    }
  }
  function closeOverflow() {
    var btn = root.querySelector(".ed-overflow");
    var menu = q("ed-overflow-menu");
    if (btn) btn.setAttribute("aria-expanded", "false");
    if (menu) menu.setAttribute("hidden", "");
  }
  function toggleOverflow(btn) {
    var menu = q("ed-overflow-menu");
    if (!menu) return;
    var open = btn.getAttribute("aria-expanded") === "true";
    if (open) closeOverflow();
    else {
      btn.setAttribute("aria-expanded", "true");
      menu.removeAttribute("hidden");
    }
  }

  /* ---- ribbon tabs (roving tabindex + arrow keys) ---- */
  function collectTabs() {
    var bar = q("ed-tabs");
    var ribbons = q("ribbons");
    tabButtons = bar ? sliceOf(bar.querySelectorAll("[role=tab]")) : [];
    ribbonPanels = ribbons ? sliceOf(ribbons.children) : [];
  }
  function selectTab(id, moveFocus) {
    for (var i = 0; i < tabButtons.length; i++) {
      var btn = tabButtons[i];
      var on = btn.getAttribute("data-tab") === id;
      btn.setAttribute("aria-selected", on ? "true" : "false");
      btn.tabIndex = on ? 0 : -1;
      if (on) addClass(btn, "on");
      else removeClass(btn, "on");
      if (btn.getAttribute("data-tab") === "research") addClass(btn, "research");
      if (ribbonPanels[i]) ribbonPanels[i].hidden = !on;
      if (on && moveFocus && btn.focus) btn.focus();
    }
  }
  function onTabKey(event) {
    var key = event.key;
    if (key !== "ArrowRight" && key !== "ArrowLeft" && key !== "Home" && key !== "End") return;
    var index = 0;
    for (var i = 0; i < tabButtons.length; i++) {
      if (tabButtons[i].getAttribute("aria-selected") === "true") { index = i; break; }
    }
    var next = index;
    if (key === "ArrowRight") next = (index + 1) % tabButtons.length;
    else if (key === "ArrowLeft") next = (index - 1 + tabButtons.length) % tabButtons.length;
    else if (key === "Home") next = 0;
    else if (key === "End") next = tabButtons.length - 1;
    event.preventDefault();
    selectTab(tabButtons[next].getAttribute("data-tab"), true);
  }

  /* ---- input wiring (title, summary, SEO, zoom, file picker) ---- */
  function onDocInput() {
    markDirty();
    updateWords();
  }
  function onDocClick(event) {
    var node = event.target;
    var walk = node;
    while (walk && walk !== docEl) {
      if (walk.nodeType === 1) {
        if (walk.tagName === "SPAN" && walk.getAttribute("data-ed-term")) {
          selectFigure(null);
          openTermDialog(walk.getAttribute("data-ed-term"));
          return;
        }
        if (walk.tagName === "FIGURE") {
          selectFigure(walk);
          return;
        }
        if (walk.tagName === "TD" || walk.tagName === "TH") {
          var tbl = tableOfNode(walk);
          if (tbl) { selectTable(tbl, walk); return; }
        }
        if (walk.tagName === "TABLE") {
          selectTable(walk, cellNodeOf(node) || walk.querySelector("th, td"));
          return;
        }
      }
      walk = walk.parentNode;
    }
    selectFigure(null);
    selectTable(null, null);
  }
  function wireInputs() {
    var titleInput = q("ed-title");
    var cardTitleInput = q("ed-discover-title");
    function applyTitleInput(value, source) {
      state.title = value;
      if (titleInput && source !== titleInput) titleInput.value = value;
      if (cardTitleInput && source !== cardTitleInput) cardTitleInput.value = value;
      markDirty();
      updateDiscover();
    }
    if (titleInput) {
      titleInput.addEventListener("input", function () {
        applyTitleInput(titleInput.value, titleInput);
      });
    }
    if (cardTitleInput) {
      cardTitleInput.addEventListener("input", function () {
        applyTitleInput(cardTitleInput.value, cardTitleInput);
      });
    }
    var summaryEl = q("ed-summary");
    if (summaryEl) {
      summaryEl.addEventListener("input", function () {
        state.summary = summaryEl.value;
        setCounter(q("ed-summary-count"), state.summary, 40, 300);
        markDirty();
        updateDiscover();
      });
    }
    var seoEl = q("ed-seo");
    if (seoEl) {
      seoEl.addEventListener("input", function () {
        state.seoDescription = seoEl.value;
        setCounter(q("ed-seo-count"), state.seoDescription, 50, 160);
        markDirty();
      });
    }
    var slider = q("ed-zoom");
    if (slider) {
      slider.addEventListener("input", function () { setZoom(Number(slider.value)); });
    }
    if (fileInput) {
      fileInput.addEventListener("change", function () {
        var files = fileInput.files;
        if (!files || !files.length) return;
        var file = files[0];
        fileInput.value = "";
        var okType = file.type === "image/jpeg" || file.type === "image/png" || file.type === "image/webp";
        if (!okType) { announce("Please choose a JPEG, PNG or WebP image."); return; }
        if (file.size > MAX_MEDIA_BYTES) { announce("That image is larger than 10 MiB."); return; }
        // Dialog-first: collect alt/title/creator/credit/licence, then the
        // confirm button uploads the file with the x-media-* headers.
        pendingFile = file;
        openImageDialog("", "", "");
        announce("Add the alt text, credit and licence, then save to upload.");
      });
    }
    var toggle = q("ed-check-toggle");
    if (toggle) {
      toggle.addEventListener("click", function (event) {
        event.preventDefault();
        toggleDisclosure();
      });
    }
    var srcSearch = q("ed-source-search");
    if (srcSearch) {
      srcSearch.addEventListener("input", function () {
        sourceQuery = srcSearch.value || "";
        refreshSourcesPanel();
      });
    }
    var findQ = q("ed-find-q");
    if (findQ) {
      findQ.addEventListener("input", function () { syncFindQuery(); });
    }
    var famSel = q("ed-font-family");
    if (famSel) famSel.addEventListener("change", function () { applyFontFamily(famSel.value); });
    var sizeSel = q("ed-font-size");
    if (sizeSel) sizeSel.addEventListener("change", function () { applyFontSize(sizeSel.value); });
    var lhSel = q("ed-line-spacing");
    if (lhSel) lhSel.addEventListener("change", function () { applyLineHeight(lhSel.value); });
    var visSel = q("ed-visibility-select");
    if (visSel) visSel.addEventListener("change", function () { onVisibilitySelectChange(visSel.value); });
  }
  function restoreSavedSelection() {
    var current = selectionInDoc();
    var savedText = "";
    try { savedText = savedRange ? savedRange.toString() : ""; } catch (err) { savedText = ""; }
    if (savedRange && (!current || (current.collapsed && savedText.length > 0))) {
      if (docEl && docEl.focus) { try { docEl.focus(); } catch (err) {} }
      restoreRange();
    }
    return Boolean(selectionInDoc());
  }
  function cleanTempMarkers() {
    if (!docEl) return;
    var nodes = docEl.querySelectorAll('[data-jodit-temp], [data-jodit-selection_marker], [id^="jodit-selection_marker"]');
    for (var i = nodes.length - 1; i >= 0; i--) {
      var n = nodes[i];
      if (n.parentNode) {
        var parent = n.parentNode;
        parent.removeChild(n);
        if (parent.normalize) { try { parent.normalize(); } catch (err) {} }
      }
    }
    var zw = String.fromCharCode(65279);
    var walker = document.createTreeWalker(docEl, NodeFilter.SHOW_TEXT, null, false);
    var t;
    while ((t = walker.nextNode())) {
      if (t.nodeValue && t.nodeValue.indexOf(zw) >= 0) {
        t.nodeValue = t.nodeValue.split(zw).join("");
        if (t.parentNode && t.parentNode.normalize) { try { t.parentNode.normalize(); } catch (err) {} }
      }
    }
  }
  function notifyDocChanged() {
    if (!docEl) return;
    try { docEl.dispatchEvent(new Event("input", { bubbles: true })); }
    catch (err) { onDocInput(); }
    cleanTempMarkers();
  }
  function selectedBlocks() {
    var r = selectionInDoc();
    if (!r || !docEl) return [];
    var all = docEl.querySelectorAll("p,h1,h2,blockquote,ul,ol");
    var out = [];
    for (var i = 0; i < all.length; i++) {
      var b = all[i];
      if (!r.intersectsNode(b)) continue;
      var nested = false;
      var par = b.parentNode;
      while (par && par !== docEl) {
        if (par.nodeType === 1 && (par.tagName === "BLOCKQUOTE" || par.tagName === "UL" || par.tagName === "OL" || par.tagName === "P" || par.tagName === "H1" || par.tagName === "H2")) { nested = true; break; }
        par = par.parentNode;
      }
      if (!nested) out.push(b);
    }
    return out;
  }
  function selectionAncestors() {
    var r = selectionInDoc(); var out = [];
    if (!r) return out;
    var n = r.startContainer;
    if (n.nodeType !== 1) n = n.parentNode;
    while (n && n !== docEl) { out.push(n); n = n.parentNode; }
    return out;
  }
  function selectionHasMark(mark) {
    var chain = selectionAncestors();
    for (var i = 0; i < chain.length; i++) {
      var n = chain[i]; var tag = n.tagName; var st = n.style || {};
      if (mark === "bold" && (tag === "B" || tag === "STRONG" || st.fontWeight === "bold" || st.fontWeight === "600" || st.fontWeight === "700" || st.fontWeight === "800" || st.fontWeight === "900")) return true;
      if (mark === "italic" && (tag === "I" || tag === "EM" || st.fontStyle === "italic" || st.fontStyle === "oblique")) return true;
      if (mark === "underline" && (tag === "U" || tag === "INS" || ((st.textDecoration || "") + " " + (st.textDecorationLine || "")).indexOf("underline") >= 0)) return true;
      if (mark === "strike" && (tag === "S" || tag === "STRIKE" || tag === "DEL" || ((st.textDecoration || "") + " " + (st.textDecorationLine || "")).indexOf("line-through") >= 0)) return true;
      if (mark === "subscript" && (tag === "SUB" || st.verticalAlign === "sub")) return true;
      if (mark === "superscript" && (tag === "SUP" || st.verticalAlign === "super")) return true;
    }
    return false;
  }
  function selectionStyleValue(prop) {
    var chain = selectionAncestors();
    for (var i = 0; i < chain.length; i++) { var st = chain[i].style; if (st && st[prop]) return st[prop]; }
    return "";
  }
  function selectionBlock() {
    var r = selectionInDoc(); if (!r) return null;
    var n = r.startContainer;
    if (n.nodeType !== 1) n = n.parentNode;
    while (n && n !== docEl) {
      if (n.nodeType === 1) {
        if (n.tagName === "LI") {
          var p = n.parentNode;
          while (p && p !== docEl && p.tagName !== "UL" && p.tagName !== "OL") p = p.parentNode;
          if (p && p !== docEl) return p;
        }
        if (n.tagName === "P" || n.tagName === "H1" || n.tagName === "H2" || n.tagName === "BLOCKQUOTE" || n.tagName === "UL" || n.tagName === "OL") return n;
      }
      n = n.parentNode;
    }
    return null;
  }
  function blockAlignOf(block) {
    if (!block) return "left";
    var ta = (block.style && block.style.textAlign ? block.style.textAlign : block.getAttribute("align")) || "";
    ta = String(ta).toLowerCase();
    if (ta === "center" || ta === "right" || ta === "justify") return ta;
    return "left";
  }
  function syncToolbarState() {
    if (!selectionInDoc()) return;
    var marks = ["bold", "italic", "underline", "strike", "subscript", "superscript"];
    for (var i = 0; i < marks.length; i++) setPressed(marks[i], selectionHasMark(marks[i]));
    var block = selectionBlock();
    var align = blockAlignOf(block);
    setPressed("align-left", align === "left");
    setPressed("align-center", align === "center");
    setPressed("align-right", align === "right");
    setPressed("align-justify", align === "justify");
    var inUl = false, inOl = false, inQuote = false, inH1 = false, inH2 = false, inP = false;
    var chain = selectionAncestors();
    for (var c = 0; c < chain.length; c++) {
      var t = chain[c].tagName;
      if (t === "UL") inUl = true;
      else if (t === "OL") inOl = true;
      else if (t === "BLOCKQUOTE") inQuote = true;
      else if (t === "H1") inH1 = true;
      else if (t === "H2") inH2 = true;
      else if (t === "P") inP = true;
    }
    setPressed("list-bullet", inUl);
    setPressed("list-number", inOl);
    setPressed("block-quote", inQuote);
    setPressed("block-h1", inH1);
    setPressed("block-h2", inH2);
    setPressed("block-normal", !inH1 && !inH2 && !inQuote && (inP || block !== null));
    var fam = fontFamilyFromCss(selectionStyleValue("fontFamily"));
    var famSel = q("ed-font-family");
    if (famSel) famSel.value = fam || "";
    var size = fontSizeFromCss(selectionStyleValue("fontSize"));
    var sizeSel = q("ed-font-size");
    if (sizeSel) sizeSel.value = size || "";
    var lh = lineHeightTokenFromEl(block);
    if (!lh && block && (block.tagName === "UL" || block.tagName === "OL")) {
      var lhChain = selectionAncestors();
      for (var lc = 0; lc < lhChain.length; lc++) {
        if (lhChain[lc].tagName === "LI") {
          var liLh = lineHeightTokenFromEl(lhChain[lc]);
          if (liLh) { lh = liLh; break; }
        }
      }
    }
    var lhSel = q("ed-line-spacing");
    if (lhSel) lhSel.value = lh;
    if (currentFigure && docEl && docEl.contains(currentFigure)) {
      setPressed("wrap-text", currentFigure.getAttribute("data-ed-wrap") !== "off");
    }
  }
  function rememberSelection() {
    var r = selectionInDoc();
    if (!r) return;
    var active = document.activeElement;
    var activeInDoc = Boolean(active && docEl && (active === docEl || docEl.contains(active)));
    if (r.collapsed && !activeInDoc) return;
    try { savedRange = r.cloneRange(); } catch (err) { savedRange = r; }
  }
  function selectionAnchorNode() {
    var s = getSel();
    if (!s || !s.anchorNode) return null;
    return s.anchorNode;
  }
  function updateTableSelectionFromCaret() {
    if (!docEl) return;
    var node = selectionAnchorNode();
    if (!node || !docEl.contains(node)) return;
    var tbl = tableOfNode(node);
    if (!tbl) return;
    var cell = cellNodeOf(node) || (tbl === currentTable ? currentCell : tbl.querySelector("th, td"));
    if (tbl !== currentTable) selectTable(tbl, cell);
    else { currentCell = cell || currentCell; updateContextToolbar(); }
  }
  function onSelectionChange() {
    if (!selectionInDoc()) return;
    rememberSelection();
    syncToolbarState();
    updateTableSelectionFromCaret();
  }

  /* ---- action handlers (K controls; version-history is D — no handler) ---- */
  function actSaveNow() { manualSave(); }
  function actBackToResearch(el, event) {
    if (event && (event.ctrlKey || event.metaKey || event.shiftKey || event.button > 0)) return;
    if (event && event.preventDefault) event.preventDefault();
    if (dirty && !conflict) doSave(true, false);
    var href = el && el.getAttribute("data-href") ? el.getAttribute("data-href") : RESEARCH_HREF;
    window.location.assign(href);
  }
  function actUndo() { historyStep(true); }
  function actRedo() { historyStep(false); }
  function finishFormat() {
    onDocInput();
    cleanTempMarkers();
    rememberSelection();
    syncToolbarState();
  }
  function actMark(cmd) {
    restoreSavedSelection();
    exec(cmd);
    finishFormat();
  }
  function actBold() { actMark("bold"); }
  function actItalic() { actMark("italic"); }
  function actUnderline() { actMark("underline"); }
  function actStrike() { actMark("strikeThrough"); }
  function actSubscript() { actMark("subscript"); }
  function actSuperscript() { actMark("superscript"); }
  /* ---- list commands: Jodit's own insertUnorderedList/insertOrderedList,
     guarded so toggling a list never drops the existing line spacing of the
     selected lines. Jodit rebuilds the blocks and discards <p> attributes;
     capture each selected line's line-height token first, then re-apply it to
     the resulting list/items or unwrapped paragraphs. ---- */
  function lineHeightTokenFromEl(el) {
    if (!el || !el.style || !el.style.lineHeight) return "";
    var num = parseFloat(el.style.lineHeight);
    if (isNaN(num)) return "";
    for (var i = 0; i < FMT.lineHeights.length; i++) {
      if (Math.abs(parseFloat(FMT.lineHeights[i]) - num) < 0.02) return FMT.lineHeights[i];
    }
    return "";
  }
  function normalizedBlockText(el) {
    var raw = el && el.textContent ? el.textContent : "";
    var out = "";
    var prevSpace = true;
    for (var i = 0; i < raw.length; i++) {
      var ch = raw.charAt(i);
      if (raw.charCodeAt(i) === 65279) continue;
      if (WS.indexOf(ch) !== -1) {
        if (!prevSpace) { out += " "; prevSpace = true; }
      } else {
        out += ch;
        prevSpace = false;
      }
    }
    if (out.length && out.charAt(out.length - 1) === " ") out = out.slice(0, -1);
    return out;
  }
  function topLevelBlocks() {
    var all = docEl ? docEl.querySelectorAll("p,h1,h2,blockquote,ul,ol") : [];
    var out = [];
    for (var i = 0; i < all.length; i++) {
      var b = all[i];
      var nested = false;
      var par = b.parentNode;
      while (par && par !== docEl) {
        if (par.nodeType === 1 && (par.tagName === "BLOCKQUOTE" || par.tagName === "UL" || par.tagName === "OL" || par.tagName === "P" || par.tagName === "H1" || par.tagName === "H2")) { nested = true; break; }
        par = par.parentNode;
      }
      if (!nested) out.push(b);
    }
    return out;
  }
  function copyBlockFormat(format) {
    var out = {};
    if (!format) return out;
    if (format.align) out.align = format.align;
    if (format.indent) out.indent = format.indent;
    if (format.lineHeight) out.lineHeight = format.lineHeight;
    return out;
  }
  function sameBlockFormat(a, b) {
    return (a.align || "") === (b.align || "") &&
      (Number(a.indent) || 0) === (Number(b.indent) || 0) &&
      (a.lineHeight || "") === (b.lineHeight || "");
  }
  function mergeBlockFormat(base, override) {
    var out = copyBlockFormat(base);
    if (override) {
      if (override.align) out.align = override.align;
      if (override.indent) out.indent = override.indent;
      if (override.lineHeight) out.lineHeight = override.lineHeight;
    }
    return out;
  }
  function clearBlockFormat(el) {
    if (!el) return;
    if (el.style) {
      el.style.removeProperty("text-align");
      el.style.removeProperty("margin-left");
      el.style.removeProperty("line-height");
    }
    if (el.removeAttribute) {
      el.removeAttribute("align");
      el.removeAttribute("data-ed-indent");
    }
  }
  function captureBlockFormats() {
    var r = selectionInDoc();
    var entries = [];
    if (!r || !docEl) return entries;
    var blocks = topLevelBlocks();
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      if (!r.intersectsNode(b)) continue;
      if (b.tagName === "UL" || b.tagName === "OL") {
        var listFormat = copyBlockFormat(blockFormatOf(b));
        var li = b.firstElementChild;
        while (li) {
          if (li.tagName === "LI") {
            entries.push({ text: normalizedBlockText(li), format: mergeBlockFormat(listFormat, blockFormatOf(li)) });
          }
          li = li.nextElementSibling;
        }
      } else {
        entries.push({ text: normalizedBlockText(b), format: copyBlockFormat(blockFormatOf(b)) });
      }
    }
    return entries;
  }
  function restoreBlockFormats(entries) {
    if (!docEl || !entries.length) return;
    var used = [];
    for (var u = 0; u < entries.length; u++) used.push(false);
    var take = function (text) {
      for (var i = 0; i < entries.length; i++) {
        if (!used[i] && entries[i].text === text) { used[i] = true; return entries[i]; }
      }
      return null;
    };
    var restoreBlock = function (block) {
      if (block.tagName === "UL" || block.tagName === "OL") {
        var lis = [];
        var li = block.firstElementChild;
        while (li) {
          if (li.tagName === "LI") lis.push(li);
          li = li.nextElementSibling;
        }
        var matched = false;
        var wanted = [];
        var listFormat = copyBlockFormat(blockFormatOf(block));
        for (var j = 0; j < lis.length; j++) {
          var entry = take(normalizedBlockText(lis[j]));
          if (entry) { matched = true; wanted.push(copyBlockFormat(entry.format)); }
          else wanted.push(mergeBlockFormat(listFormat, blockFormatOf(lis[j])));
        }
        if (!matched) return false;
        var common = wanted.length ? wanted[0] : {};
        var same = true;
        for (var k = 1; k < wanted.length; k++) { if (!sameBlockFormat(wanted[k], common)) { same = false; break; } }
        if (same) {
          clearBlockFormat(block);
          applyBlockFormat(block, common);
          for (var m = 0; m < lis.length; m++) clearBlockFormat(lis[m]);
        } else {
          clearBlockFormat(block);
          for (var n = 0; n < lis.length; n++) {
            clearBlockFormat(lis[n]);
            applyBlockFormat(lis[n], wanted[n]);
          }
        }
        return true;
      }
      var textEntry = take(normalizedBlockText(block));
      if (!textEntry) return false;
      clearBlockFormat(block);
      applyBlockFormat(block, textEntry.format);
      return true;
    };
    var blocks = topLevelBlocks();
    var active = selectionInDoc();
    if (!active) {
      for (var a = 0; a < blocks.length; a++) restoreBlock(blocks[a]);
      return;
    }
    var affected = [];
    var others = [];
    for (var b = 0; b < blocks.length; b++) {
      if (active.intersectsNode(blocks[b])) affected.push(blocks[b]);
      else others.push(blocks[b]);
    }
    var matchedCount = 0;
    for (var c = 0; c < affected.length; c++) {
      if (restoreBlock(affected[c])) matchedCount++;
    }
    if (matchedCount === 0) {
      for (var d = 0; d < others.length; d++) restoreBlock(others[d]);
    }
  }
  function actList(cmd) {
    restoreSavedSelection();
    var formats = captureBlockFormats();
    exec(cmd);
    restoreBlockFormats(formats);
    finishFormat();
  }
  function actListBullet() { actList("insertUnorderedList"); }
  function actListNumber() { actList("insertOrderedList"); }
  function actQuoteToggle() {
    restoreSavedSelection();
    formatBlock(inTag("BLOCKQUOTE") ? "p" : "blockquote");
    finishFormat();
  }
  function actBlockNormal() {
    restoreSavedSelection();
    formatBlock("p");
    finishFormat();
  }
  function actBlockH1() {
    restoreSavedSelection();
    formatBlock("h1");
    finishFormat();
  }
  function actBlockH2() {
    restoreSavedSelection();
    formatBlock("h2");
    finishFormat();
  }
  function hasKey(obj, key) {
    return Boolean(obj) && Object.prototype.hasOwnProperty.call(obj, key);
  }
  function clearInlineProperty(prop) {
    restoreSavedSelection();
    var r = selectionInDoc();
    if (!r || r.collapsed) return false;
    var touched = false;
    var stops = [r.startContainer, r.endContainer];
    for (var n = 0; n < stops.length; n++) {
      var el = stops[n].nodeType === 1 ? stops[n] : stops[n].parentNode;
      while (el && el !== docEl) {
        if (el.style && el.style.getPropertyValue(prop)) {
          el.style.removeProperty(prop);
          touched = true;
          if (!el.getAttribute("style")) el.removeAttribute("style");
        }
        el = el.parentNode;
      }
    }
    var all = docEl ? docEl.querySelectorAll("*") : [];
    for (var i = 0; i < all.length; i++) {
      var e = all[i];
      if (e.style && e.style.getPropertyValue(prop) && r.intersectsNode(e)) {
        e.style.removeProperty(prop);
        touched = true;
        if (!e.getAttribute("style")) e.removeAttribute("style");
      }
    }
    if (touched) {
      notifyDocChanged();
      rememberSelection();
      syncToolbarState();
    }
    return touched;
  }
  function applyFontFamily(value) {
    if (!value) {
      clearInlineProperty("font-family");
      announce("Default font restored.");
      return;
    }
    if (!hasKey(FMT.fontLabels, value)) return;
    restoreSavedSelection();
    exec("fontName", FMT.fontLabels[value]);
    finishFormat();
  }
  function applyFontSize(value) {
    if (!value) {
      clearInlineProperty("font-size");
      announce("Default size restored.");
      return;
    }
    if (FMT.fontSizes.indexOf(String(value)) === -1) return;
    restoreSavedSelection();
    exec("fontSize", String(value));
    finishFormat();
  }
  function applyLineHeight(value) {
    restoreSavedSelection();
    var blocks = selectedBlocks();
    if (!blocks.length) { announce("Place the caret in a paragraph first."); return; }
    for (var i = 0; i < blocks.length; i++) {
      if (value) blocks[i].style.lineHeight = value;
      else blocks[i].style.removeProperty("line-height");
      if (blocks[i].tagName === "UL" || blocks[i].tagName === "OL") {
        var items = blocks[i].querySelectorAll("li");
        for (var j = 0; j < items.length; j++) {
          if (items[j].style) items[j].style.removeProperty("line-height");
        }
      }
    }
    notifyDocChanged();
    rememberSelection();
    syncToolbarState();
    announce(value ? "Line spacing applied." : "Default line spacing.");
  }
  function applyAlign(align) {
    restoreSavedSelection();
    var blocks = selectedBlocks();
    if (!blocks.length) { announce("Place the caret in a paragraph first."); return; }
    for (var i = 0; i < blocks.length; i++) {
      if (align === "left") {
        blocks[i].style.removeProperty("text-align");
        blocks[i].removeAttribute("align");
      } else {
        blocks[i].style.textAlign = align;
      }
    }
    notifyDocChanged();
    rememberSelection();
    syncToolbarState();
    announce(align === "center" ? "Centred." : align === "right" ? "Aligned right." : align === "justify" ? "Justified." : "Aligned left.");
  }
  function actAlignLeft() { applyAlign("left"); }
  function actAlignCenter() { applyAlign("center"); }
  function actAlignRight() { applyAlign("right"); }
  function actAlignJustify() { applyAlign("justify"); }
  function changeIndent(delta) {
    restoreSavedSelection();
    var blocks = selectedBlocks();
    if (!blocks.length) { announce("Place the caret in a paragraph first."); return; }
    for (var i = 0; i < blocks.length; i++) {
      var cur = parseInt(blocks[i].getAttribute("data-ed-indent") || "0", 10);
      if (!cur || isNaN(cur)) {
        var ml = blocks[i].style.marginLeft || "";
        if (ml.indexOf("px") > 0) cur = Math.round(parseFloat(ml) / FMT.indentPx);
        if (isNaN(cur)) cur = 0;
      }
      var next = cur + delta;
      if (next < 0) next = 0;
      if (next > 3) next = 3;
      if (next === 0) {
        blocks[i].style.removeProperty("margin-left");
        blocks[i].removeAttribute("data-ed-indent");
      } else {
        blocks[i].style.marginLeft = (next * FMT.indentPx) + "px";
        blocks[i].setAttribute("data-ed-indent", String(next));
      }
    }
    notifyDocChanged();
    rememberSelection();
    syncToolbarState();
    announce(delta > 0 ? "Indented." : "Outdented.");
  }
  function actIndent() { changeIndent(1); }
  function actOutdent() { changeIndent(-1); }
  function actFontColor() { openDlg(q("ed-dlg-color"), true); }
  function actHighlight() { openDlg(q("ed-dlg-highlight"), true); }
  function actColorApply(el) {
    var dlg = dialogOf(el);
    var token = el.getAttribute("data-token") || "";
    closeDlg(dlg);
    if (!token || !hasKey(FMT.colorHex, token)) {
      clearInlineProperty("color");
      announce("Text colour cleared.");
      return;
    }
    restoreSavedSelection();
    exec("foreColor", FMT.colorHex[token]);
    finishFormat();
    announce("Text colour applied.");
  }
  function actHighlightApply(el) {
    var dlg = dialogOf(el);
    var token = el.getAttribute("data-token") || "";
    closeDlg(dlg);
    if (!token || !hasKey(FMT.highlightHex, token)) {
      clearInlineProperty("background-color");
      announce("Highlight cleared.");
      return;
    }
    restoreSavedSelection();
    exec("backColor", FMT.highlightHex[token]);
    finishFormat();
    announce("Highlight applied.");
  }
  function selectionText() {
    var r = selectionInDoc();
    if (r && r.toString()) return r.toString();
    var active = document.activeElement;
    if (!r && active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) return "";
    if (savedRange) {
      try { var saved = savedRange.toString(); if (saved) return saved; } catch (err) {}
    }
    return r ? r.toString() : "";
  }
  function writeClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return Promise.reject(new Error("clipboard unavailable"));
  }
  function actCopy() {
    var text = selectionText();
    if (!text) { announce("Select the text you want to copy."); return; }
    writeClipboard(text).then(function () { announce("Copied."); }, function () { announce("Clipboard blocked — press Ctrl+C instead."); });
  }
  function actCut() {
    var text = selectionText();
    if (!text) { announce("Select the text you want to cut."); return; }
    writeClipboard(text).then(function () {
      restoreSavedSelection();
      var live = selectionInDoc();
      if (live && !live.collapsed) {
        live.deleteContents();
        notifyDocChanged();
        syncToolbarState();
      }
      announce("Cut.");
    }, function () { announce("Clipboard blocked — press Ctrl+X instead."); });
  }
  function actPaste() {
    if (!navigator.clipboard || !navigator.clipboard.readText) { announce("Press Ctrl+V to paste into the editor."); return; }
    navigator.clipboard.readText().then(function (text) {
      if (!text) return;
      restoreSavedSelection();
      var ok = false;
      try { ok = document.execCommand("insertText", false, text); } catch (err) { ok = false; }
      if (!ok) {
        var live = selectionInDoc();
        if (live) {
          live.deleteContents();
          live.insertNode(document.createTextNode(text));
          live.collapse(false);
        }
      }
      notifyDocChanged();
      syncToolbarState();
      announce("Pasted.");
    }, function () { announce("Allow clipboard access or press Ctrl+V to paste."); });
  }
  function textNodesInDoc() {
    var out = [];
    if (!docEl) return out;
    var walker = document.createTreeWalker(docEl, NodeFilter.SHOW_TEXT, null, false);
    var n;
    while ((n = walker.nextNode())) {
      var skip = false;
      var p = n.parentNode;
      while (p && p !== docEl) {
        if (p.nodeType === 1) {
          if (p.getAttribute && p.getAttribute("contenteditable") === "false") { skip = true; break; }
          if (p.tagName === "FIGURE" || p.tagName === "SCRIPT" || p.tagName === "STYLE") { skip = true; break; }
        }
        p = p.parentNode;
      }
      if (!skip && n.nodeValue && n.nodeValue.length) out.push(n);
    }
    return out;
  }
  function indexOfFolded(text, q, from) {
    var lower = q.toLowerCase();
    var max = text.length - q.length;
    for (var i = from; i <= max; i++) {
      if (text.substr(i, q.length).toLowerCase() === lower) return i;
    }
    return -1;
  }
  var findState = { query: "", matches: [], index: -1 };
  function removeFindHighlights() {
    if (window.CSS && CSS.highlights) {
      try {
        CSS.highlights.delete("ed-find-match");
        CSS.highlights.delete("ed-find-current");
      } catch (err) {}
    }
  }
  function paintFindHighlights(matches, currentIdx) {
    if (!(window.CSS && CSS.highlights && typeof window.Highlight === "function")) return;
    try {
      var all = new window.Highlight();
      var current = null;
      for (var i = 0; i < matches.length; i++) {
        var m = matches[i];
        var range = document.createRange();
        range.setStart(m.node, m.start);
        range.setEnd(m.node, m.end);
        if (i === currentIdx) current = range;
        else all.add(range);
      }
      if (all.size) CSS.highlights.set("ed-find-match", all);
      else CSS.highlights.delete("ed-find-match");
      if (current) {
        var cur = new window.Highlight();
        cur.add(current);
        CSS.highlights.set("ed-find-current", cur);
      } else {
        CSS.highlights.delete("ed-find-current");
      }
    } catch (err) {}
  }
  function setFindStatus(text, miss) {
    var el = q("ed-find-status");
    if (el) {
      el.textContent = text || "";
      if (miss) el.classList.add("is-miss");
      else el.classList.remove("is-miss");
    }
    var dlg = q("ed-dlg-find");
    var clearBtn = dlg ? dlg.querySelector('[data-act="find-clear"]') : null;
    var input = q("ed-find-q");
    if (clearBtn) {
      if (input && input.value) clearBtn.removeAttribute("hidden");
      else clearBtn.setAttribute("hidden", "");
    }
  }
  function clearFindUi() {
    findState = { query: "", matches: [], index: -1 };
    removeFindHighlights();
    setFindStatus("", false);
  }
  function collectMatches(query) {
    var q = String(query || "");
    var out = [];
    if (!q) return out;
    cleanTempMarkers();
    var nodes = textNodesInDoc();
    for (var i = 0; i < nodes.length && out.length < 500; i++) {
      var text = nodes[i].nodeValue;
      var from = 0;
      var idx = indexOfFolded(text, q, from);
      while (idx >= 0 && out.length < 500) {
        out.push({ node: nodes[i], start: idx, end: idx + q.length });
        from = idx + q.length;
        idx = indexOfFolded(text, q, from);
      }
    }
    return out;
  }
  function findMatchIndex(matches, match) {
    for (var i = 0; i < matches.length; i++) {
      if (matches[i].node === match.node && matches[i].start === match.start) return i;
    }
    return -1;
  }
  function syncFindQuery() {
    var dlg = q("ed-dlg-find");
    var input = q("ed-find-q");
    var query = input ? input.value : "";
    if (dlg) clearDlgError(dlg);
    if (!query) {
      clearFindUi();
      return;
    }
    var matches = collectMatches(query);
    findState = { query: query, matches: matches, index: -1 };
    paintFindHighlights(matches, -1);
    if (matches.length) setFindStatus(matches.length + " found", false);
    else setFindStatus("Not found", true);
  }
  function showFindNotFound(dlg) {
    if (dlg) clearDlgError(dlg);
    removeFindHighlights();
    findState.index = -1;
    setFindStatus("Not found", true);
    announce("Not found");
  }
  function findFrom(query) {
    cleanTempMarkers();
    var nodes = textNodesInDoc();
    var q = String(query);
    if (!q) return null;
    var r = selectionInDoc();
    var startNode = null; var startOff = 0; var startIdx = -1;
    if (r) {
      var ec = r.endContainer;
      if (ec && ec.nodeType === 3) { startNode = ec; startOff = r.endOffset; }
    }
    if (startNode) {
      for (var si = 0; si < nodes.length; si++) { if (nodes[si] === startNode) { startIdx = si; break; } }
    }
    var begin = startIdx >= 0 ? startIdx : 0;
    for (var i = begin; i < nodes.length; i++) {
      var text = nodes[i].nodeValue;
      var from = i === startIdx ? startOff : 0;
      var idx = indexOfFolded(text, q, from);
      if (idx >= 0) return { node: nodes[i], start: idx, end: idx + q.length };
    }
    for (var j = 0; j < nodes.length; j++) {
      if (startIdx >= 0 && j > startIdx) break;
      var text2 = nodes[j].nodeValue;
      var limit = j === startIdx ? startOff : text2.length;
      var idx2 = indexOfFolded(text2, q, 0);
      if (idx2 >= 0 && idx2 + q.length <= limit) return { node: nodes[j], start: idx2, end: idx2 + q.length };
    }
    return null;
  }
  function selectMatch(m) {
    var range = document.createRange();
    range.setStart(m.node, m.start);
    range.setEnd(m.node, m.end);
    if (editor && editor.selection && editor.selection.selectRange) {
      try {
        if (editor.selection.removeMarkers) editor.selection.removeMarkers();
        editor.selection.selectRange(range, true);
      } catch (err) {
        var selJ = getSel();
        if (selJ) { selJ.removeAllRanges(); selJ.addRange(range); }
      }
    } else {
      if (docEl && docEl.focus) { try { docEl.focus({ preventScroll: true }); } catch (err0) {} }
      var sel = getSel();
      if (sel) { sel.removeAllRanges(); sel.addRange(range); }
    }
    try { savedRange = range.cloneRange(); } catch (err1) { savedRange = range; }
    var el = m.node.parentNode;
    if (el && el.scrollIntoView) { try { el.scrollIntoView({ block: "nearest" }); } catch (err2) {} }
  }
  function replaceCurrent(query, replacement) {
    var q = String(query).toLowerCase();
    cleanTempMarkers();
    var r = selectionInDoc();
    if (!r || r.collapsed || r.toString().toLowerCase() !== q) {
      var m = findFrom(query);
      if (!m) return false;
      selectMatch(m);
      r = selectionInDoc();
    }
    if (!r) return false;
    r.deleteContents();
    var node = document.createTextNode(replacement);
    r.insertNode(node);
    var after = document.createRange();
    after.setStart(node, replacement.length);
    after.collapse(true);
    var sel = getSel();
    if (sel) { sel.removeAllRanges(); sel.addRange(after); }
    try { savedRange = after.cloneRange(); } catch (err) { savedRange = after; }
    return true;
  }
  function replaceAllText(query, replacement) {
    var q = String(query);
    var qlen = q.length;
    if (!qlen) return 0;
    cleanTempMarkers();
    var nodes = textNodesInDoc();
    var count = 0;
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      var text = node.nodeValue;
      var idx = indexOfFolded(text, q, 0);
      if (idx < 0) continue;
      var out = "";
      var pos = 0;
      while (idx >= 0) {
        out += text.slice(pos, idx) + replacement;
        pos = idx + qlen;
        idx = indexOfFolded(text, q, pos);
        count++;
      }
      out += text.slice(pos);
      node.nodeValue = out;
    }
    return count;
  }
  function actFind() {
    var input = q("ed-find-q");
    if (input) input.value = "";
    var repl = q("ed-find-r");
    if (repl) repl.value = "";
    clearFindUi();
    openDlg(q("ed-dlg-find"), false);
  }
  function actFindClear() {
    var dlg = q("ed-dlg-find");
    var input = q("ed-find-q");
    if (input) {
      input.value = "";
      if (input.focus) input.focus();
    }
    if (dlg) clearDlgError(dlg);
    clearFindUi();
  }
  function actFindNext() {
    var dlg = q("ed-dlg-find");
    var input = q("ed-find-q");
    var query = input ? input.value : "";
    if (!query) { dlgError(dlg, "Type something to find."); return; }
    clearDlgError(dlg);
    var matches = collectMatches(query);
    if (!matches.length) { showFindNotFound(dlg); return; }
    var idx = -1;
    if (findState.query === query && findState.index >= 0 && findState.index < matches.length) {
      idx = findState.index + 1;
      if (idx >= matches.length) idx = 0;
    } else {
      var next = findFrom(query);
      if (next) idx = findMatchIndex(matches, next);
      if (idx < 0) idx = 0;
    }
    var match = matches[idx];
    findState = { query: query, matches: matches, index: idx };
    selectMatch(match);
    paintFindHighlights(matches, idx);
    setFindStatus(matches.length + " found", false);
  }
  function actFindReplace() {
    var dlg = q("ed-dlg-find");
    var input = q("ed-find-q");
    var repl = q("ed-find-r");
    var query = input ? input.value : "";
    var replacement = repl ? repl.value : "";
    if (!query) { dlgError(dlg, "Type something to find."); return; }
    if (!replaceCurrent(query, replacement)) { showFindNotFound(dlg); return; }
    notifyDocChanged();
    syncToolbarState();
    clearDlgError(dlg);
    syncFindQuery();
    announce("Replaced 1 occurrence.");
  }
  function actFindReplaceAll() {
    var dlg = q("ed-dlg-find");
    var input = q("ed-find-q");
    var repl = q("ed-find-r");
    var query = input ? input.value : "";
    var replacement = repl ? repl.value : "";
    if (!query) { dlgError(dlg, "Type something to find."); return; }
    var count = replaceAllText(query, replacement);
    if (count === 0) { showFindNotFound(dlg); return; }
    notifyDocChanged();
    syncToolbarState();
    clearDlgError(dlg);
    syncFindQuery();
    announce("Replaced " + count + " occurrences.");
  }
  function actCheck() { openChecklistPanel(null); }
  function actPictures() { pickPicture(); }
  function actInsertQuote() { formatBlock("blockquote"); onDocInput(); }
  function actInsertLink() {
    var input = q("ed-link-url");
    var r = selectionInDoc();
    var existing = "";
    if (r) {
      var n = r.startContainer;
      if (n.nodeType !== 1) n = n.parentNode;
      var a = findTag(n, "A", docEl);
      if (a) existing = a.getAttribute("href") || "";
    }
    if (input) input.value = existing;
    openDlg(q("ed-dlg-link"), true);
  }
  function actLinkApply() {
    var dlg = q("ed-dlg-link");
    var input = q("ed-link-url");
    var url = input ? input.value.trim() : "";
    if (url && url.indexOf("https://") !== 0) {
      dlgError(dlg, "Links must start with https://.");
      return;
    }
    closeDlg(dlg);
    if (!restoreSavedSelection() || !selectionInDoc() || selectionInDoc().collapsed) {
      announce("Select the text you want to link.");
      return;
    }
    exec("createLink", url);
    finishFormat();
  }
  function actLinkRemove() {
    var dlg = q("ed-dlg-link");
    closeDlg(dlg);
    if (restoreSavedSelection()) {
      exec("unlink");
      finishFormat();
    }
  }
  function applyDocChrome() {
    root.setAttribute("data-ed-theme", theme);
    root.setAttribute("data-ed-accent", accent);
    var i;
    for (i = 0; i < THEMES.length; i++) setPressed("theme-" + THEMES[i], theme === THEMES[i]);
    for (i = 0; i < ACCENTS.length; i++) setPressed("colour-" + ACCENTS[i], accent === ACCENTS[i]);
  }
  function actTheme(next) {
    if (THEMES.indexOf(next) === -1) return;
    theme = next;
    applyDocChrome();
    markDirty();
    announce("Article theme: " + next + ".");
  }
  function actThemeEditorial() { actTheme("editorial"); }
  function actThemeModern() { actTheme("modern"); }
  function actThemeArchive() { actTheme("archive"); }
  function actAccent(next) {
    if (ACCENTS.indexOf(next) === -1) return;
    accent = next;
    applyDocChrome();
    markDirty();
    announce("Accent colour: " + next + ".");
  }
  function actColourBurgundy() { actAccent("burgundy"); }
  function actColourInk() { actAccent("ink"); }
  function actColourGreen() { actAccent("green"); }
  function actColourBlue() { actAccent("blue"); }
  function actColourOchre() { actAccent("ochre"); }

  /* ---- Phase 5: contextual picture + table toolbars and editing ---- */
  function tableOfNode(node) {
    if (!docEl) return null;
    var t = findTag(node, "TABLE", docEl);
    if (t) return t;
    var w = findAttr(node, "data-ed-table", docEl);
    return w ? w.querySelector("table") : null;
  }
  function cellNodeOf(node) {
    if (!docEl) return null;
    var td = findTag(node, "TD", docEl);
    if (td) return td;
    return findTag(node, "TH", docEl);
  }
  function updateContextToolbar() {
    var figBar = q("ed-ctx-figure");
    var tblBar = q("ed-ctx-table");
    var hasFig = Boolean(currentFigure && docEl && docEl.contains(currentFigure));
    var hasTbl = Boolean(currentTable && docEl && docEl.contains(currentTable));
    if (figBar) { if (hasFig) figBar.removeAttribute("hidden"); else figBar.setAttribute("hidden", ""); }
    if (tblBar) { if (hasTbl) tblBar.removeAttribute("hidden"); else tblBar.setAttribute("hidden", ""); }
    if (hasFig) {
      var align = currentFigure.getAttribute("data-ed-align") || "right";
      setPressed("ctx-figure-left", align === "left");
      setPressed("ctx-figure-right", align === "right");
      setPressed("ctx-figure-full", align === "full");
      setPressed("ctx-figure-wrap", currentFigure.getAttribute("data-ed-wrap") !== "off");
      var size = currentFigure.getAttribute("data-ed-size") || "medium";
      setPressed("ctx-figure-small", size === "small");
      setPressed("ctx-figure-medium", size === "medium");
      setPressed("ctx-figure-large", size === "large");
    }
    if (hasTbl) {
      var talign = tableAlignOf(currentTable);
      setPressed("ctx-table-align-left", talign === "left");
      setPressed("ctx-table-align-center", talign === "center");
      setPressed("ctx-table-align-full", talign === "full");
      setPressed("ctx-table-header", Boolean(currentTable.tHead));
      var ttpl = tableTemplateOf(currentTable);
      setPressed("ctx-table-template-standard", ttpl === "standard");
      setPressed("ctx-table-template-matrix", ttpl === "evidence-matrix");
      setPressed("ctx-table-template-comparison", ttpl === "evidence-comparison");
    }
  }
  function selectFigure(fig) {
    if (docEl) {
      var figs = docEl.querySelectorAll("figure");
      for (var i = 0; i < figs.length; i++) removeClass(figs[i], "is-sel");
    }
    currentFigure = fig || null;
    if (fig) addClass(fig, "is-sel");
    if (fig) { currentTable = null; currentCell = null; }
    updateContextToolbar();
  }
  function selectTable(table, cell) {
    if (docEl) {
      var figs = docEl.querySelectorAll("figure");
      for (var i = 0; i < figs.length; i++) removeClass(figs[i], "is-sel");
      var hosts = docEl.querySelectorAll("[data-ed-table], table");
      for (var j = 0; j < hosts.length; j++) removeClass(hosts[j], "is-sel");
    }
    currentFigure = null;
    currentTable = table || null;
    currentCell = cell || (table ? table.querySelector("th, td") : null);
    if (table) {
      addClass(table, "is-sel");
      if (table.parentNode && table.parentNode.getAttribute && table.parentNode.getAttribute("data-ed-table") !== null) addClass(table.parentNode, "is-sel");
    }
    updateContextToolbar();
  }
  function activeFigure() {
    if (currentFigure && docEl && docEl.contains(currentFigure)) return currentFigure;
    announce("Select an image in the article first.");
    return null;
  }
  function activeTable() {
    if (currentTable && docEl && docEl.contains(currentTable)) return currentTable;
    announce("Select a table first.");
    return null;
  }
  function setFigureAlignment(align) {
    var fig = activeFigure();
    if (!fig) return;
    if (align !== "left" && align !== "right" && align !== "full") return;
    fig.setAttribute("data-ed-align", align);
    markDirty();
    updateContextToolbar();
    announce("Image aligned " + align + ".");
  }
  function actFigureAlign(mode) {
    var fig = activeFigure();
    if (!fig) return;
    var align = mode;
    if (mode === "left" || mode === "right") {
      align = fig.getAttribute("data-ed-align") === "left" ? "right" : "left";
    }
    fig.setAttribute("data-ed-align", align);
    markDirty();
    updateContextToolbar();
    announce("Image aligned " + align + ".");
  }
  function actFigureLeft() { actFigureAlign("left"); }
  function actFigureFull() { actFigureAlign("full"); }
  function actFigureLeftExplicit() { setFigureAlignment("left"); }
  function actFigureRightExplicit() { setFigureAlignment("right"); }
  function actFigureFullExplicit() { setFigureAlignment("full"); }
  function toggleFigureWrap() {
    var fig = activeFigure();
    if (!fig) return;
    var off = fig.getAttribute("data-ed-wrap") === "off";
    if (off) fig.removeAttribute("data-ed-wrap");
    else fig.setAttribute("data-ed-wrap", "off");
    markDirty();
    updateContextToolbar();
    announce(off ? "Text wraps around the image." : "Image shown without text wrap.");
  }
  function setFigureSize(size) {
    var fig = activeFigure();
    if (!fig) return;
    if (FIGURE_SIZES.indexOf(size) === -1) return;
    if (size === "medium") fig.removeAttribute("data-ed-size");
    else fig.setAttribute("data-ed-size", size);
    markDirty();
    updateContextToolbar();
    announce("Image size: " + size + ".");
  }
  function actFigureSmall() { setFigureSize("small"); }
  function actFigureMedium() { setFigureSize("medium"); }
  function actFigureLarge() { setFigureSize("large"); }
  function actTable() {
    if (!docEl) return;
    var block = { type: "table", rows: [["", "", ""], ["", "", ""], ["", "", ""]] };
    var wrap = buildTable(block);
    var anchor = null;
    if (restoreRange()) {
      var s = getSel();
      var n = s ? s.anchorNode : null;
      if (n && n.nodeType !== 1) n = n.parentNode;
      while (n && n.parentNode && n.parentNode !== docEl) n = n.parentNode;
      if (n && n.parentNode === docEl) anchor = n;
    }
    if (anchor) docEl.insertBefore(wrap, anchor.nextSibling);
    else docEl.appendChild(wrap);
    var table = wrap.querySelector("table");
    var firstCell = wrap.querySelector("th, td");
    selectTable(table, firstCell);
    markDirty();
    if (firstCell && firstCell.focus) firstCell.focus();
    announce("Table inserted. Edit cells, or use the Table toolbar to add rows and columns.");
  }
  function tableRowsArray(table) {
    var out = [];
    if (!table || !table.rows) return out;
    for (var i = 0; i < table.rows.length; i++) out.push(table.rows[i]);
    return out;
  }
  function tableColCount(table) {
    var rows = tableRowsArray(table);
    var max = 0;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].cells.length > max) max = rows[i].cells.length;
    }
    return max;
  }
  function tableBody(table) {
    var tb = table.tBodies && table.tBodies[0];
    if (!tb) { tb = document.createElement("tbody"); table.appendChild(tb); }
    return tb;
  }
  function cellIndexInRow(cell) {
    if (!cell || !cell.parentNode) return -1;
    var kids = cell.parentNode.children;
    for (var i = 0; i < kids.length; i++) if (kids[i] === cell) return i;
    return -1;
  }
  function actTableAddRow() {
    var table = activeTable();
    if (!table) return;
    if (tableRowsArray(table).length >= TABLE_MAX_ROWS) {
      announce("Tables support up to " + TABLE_MAX_ROWS + " rows.");
      return;
    }
    var cols = tableColCount(table);
    var tbody = tableBody(table);
    var tr = document.createElement("tr");
    for (var c = 0; c < cols; c++) tr.appendChild(makeCell("td"));
    var row = currentCell && table.contains(currentCell) ? currentCell.parentNode : null;
    if (row && row.parentNode === tbody) tbody.insertBefore(tr, row.nextSibling);
    else if (row && table.tHead && table.tHead.contains(row)) {
      if (tbody.firstChild) tbody.insertBefore(tr, tbody.firstChild);
      else tbody.appendChild(tr);
    } else tbody.appendChild(tr);
    var first = tr.cells[0] || null;
    currentTable = table;
    currentCell = first;
    markDirty();
    if (first && first.focus) first.focus();
    updateContextToolbar();
    announce("Row added.");
  }
  function actTableDeleteRow() {
    var table = activeTable();
    if (!table) return;
    var rows = tableRowsArray(table);
    if (rows.length <= 1) { announce("A table needs at least one row."); return; }
    var row = currentCell && table.contains(currentCell) ? currentCell.parentNode : rows[rows.length - 1];
    if (!row || row.tagName !== "TR") return;
    var parent = row.parentNode;
    parent.removeChild(row);
    if (parent && parent.tagName === "THEAD" && parent.rows.length === 0) table.removeChild(parent);
    currentTable = table;
    currentCell = table.querySelector("th, td");
    markDirty();
    updateContextToolbar();
    announce("Row deleted.");
  }
  function actTableAddCol() {
    var table = activeTable();
    if (!table) return;
    var cols = tableColCount(table);
    if (cols >= TABLE_MAX_COLS) {
      announce("Tables support up to " + TABLE_MAX_COLS + " columns.");
      return;
    }
    var index = currentCell && table.contains(currentCell) ? cellIndexInRow(currentCell) : cols - 1;
    if (index < 0) index = cols - 1;
    var rows = tableRowsArray(table);
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var inHead = Boolean(table.tHead && table.tHead.contains(row));
      var cell = makeCell(inHead ? "th" : "td");
      row.insertBefore(cell, row.cells[index + 1] || null);
    }
    var currentRow = currentCell && currentCell.parentNode ? currentCell.parentNode : null;
    if (currentRow && currentRow.cells[index + 1]) currentCell = currentRow.cells[index + 1];
    markDirty();
    updateContextToolbar();
    announce("Column added.");
  }
  function actTableDeleteCol() {
    var table = activeTable();
    if (!table) return;
    var cols = tableColCount(table);
    if (cols <= 1) { announce("A table needs at least one column."); return; }
    var index = currentCell && table.contains(currentCell) ? cellIndexInRow(currentCell) : cols - 1;
    if (index < 0) index = cols - 1;
    var rows = tableRowsArray(table);
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].cells[index]) rows[i].removeChild(rows[i].cells[index]);
    }
    if (!currentCell || !table.contains(currentCell)) currentCell = table.querySelector("th, td");
    markDirty();
    updateContextToolbar();
    announce("Column deleted.");
  }
  function actTableToggleHeader() {
    var table = activeTable();
    if (!table) return;
    if (table.tHead) {
      if (!table.tBodies.length || !table.tBodies[0].rows.length) {
        announce("Add a body row before removing the header row.");
        return;
      }
      var headRow = table.tHead.rows[0];
      if (!headRow) return;
      var tbody = table.tBodies[0];
      var newRow = document.createElement("tr");
      for (var c = 0; c < headRow.cells.length; c++) {
        var td = makeCell("td");
        td.textContent = headRow.cells[c].textContent;
        newRow.appendChild(td);
      }
      tbody.insertBefore(newRow, tbody.firstChild);
      table.removeChild(table.tHead);
      currentCell = newRow.cells[0] || null;
    } else {
      var bodyRows = table.tBodies.length ? table.tBodies[0].rows : table.rows;
      if (!bodyRows.length) return;
      var firstRow = bodyRows[0];
      var thead = document.createElement("thead");
      var headerRow = document.createElement("tr");
      for (var j = 0; j < firstRow.cells.length; j++) {
        var th = makeCell("th");
        th.textContent = firstRow.cells[j].textContent;
        headerRow.appendChild(th);
      }
      thead.appendChild(headerRow);
      table.insertBefore(thead, table.tBodies[0] || null);
      firstRow.parentNode.removeChild(firstRow);
      currentCell = headerRow.cells[0] || null;
    }
    markDirty();
    updateContextToolbar();
    announce(table.tHead ? "Header row on." : "Header row off.");
  }
  function setTableAlign(align) {
    var table = activeTable();
    if (!table) return;
    if (TABLE_ALIGNS.indexOf(align) === -1) return;
    var wrap = table.parentNode && table.parentNode.getAttribute && table.parentNode.getAttribute("data-ed-table") !== null ? table.parentNode : table;
    if (align === "left") {
      table.removeAttribute("data-ed-align");
      if (wrap !== table) wrap.removeAttribute("data-ed-align");
    } else {
      table.setAttribute("data-ed-align", align);
      if (wrap !== table) wrap.setAttribute("data-ed-align", align);
    }
    markDirty();
    updateContextToolbar();
    announce("Table aligned " + align + ".");
  }
  function actTableAlignLeft() { setTableAlign("left"); }
  function actTableAlignCenter() { setTableAlign("center"); }
  function actTableAlignFull() { setTableAlign("full"); }
  /* ---- Phase 6: table templates (Evidence Matrix / Evidence Comparison) ---- */
  function tableTemplateOf(table) {
    if (!table) return "standard";
    var t = table.getAttribute("data-ed-template");
    if (!t && table.parentNode && table.parentNode.getAttribute) t = table.parentNode.getAttribute("data-ed-template");
    if (t === "evidence-matrix" || t === "evidence-comparison") return t;
    return "standard";
  }
  function tableIsEmpty(table) {
    var cells = table.querySelectorAll("th, td");
    for (var i = 0; i < cells.length; i++) {
      if (cleanCellText(cells[i].textContent) !== "") return false;
    }
    return true;
  }
  function rebuildTablePreset(table, template) {
    var preset = TABLE_TEMPLATE_PRESETS[template];
    if (!preset) return;
    var cap = table.querySelector("caption");
    clearEl(table);
    if (cap) table.appendChild(cap);
    else {
      var newCap = document.createElement("caption");
      newCap.setAttribute("contenteditable", "true");
      newCap.setAttribute("data-ed-table-caption", "");
      newCap.textContent = preset.caption;
      table.appendChild(newCap);
    }
    var thead = document.createElement("thead");
    var headTr = document.createElement("tr");
    for (var c = 0; c < preset.rows[0].length; c++) {
      var th = makeCell("th");
      th.textContent = preset.rows[0][c];
      headTr.appendChild(th);
    }
    thead.appendChild(headTr);
    table.appendChild(thead);
    var tbody = document.createElement("tbody");
    for (var r = 1; r < preset.rows.length; r++) {
      var tr = document.createElement("tr");
      for (var k = 0; k < preset.rows[r].length; k++) {
        var td = makeCell("td");
        td.textContent = preset.rows[r][k];
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
  }
  function setTableTemplate(template) {
    if (TABLE_TEMPLATES.indexOf(template) === -1) return;
    var table = activeTable();
    if (!table) { announce("Select a table first."); return; }
    var wrap = table.parentNode && table.parentNode.getAttribute && table.parentNode.getAttribute("data-ed-table") !== null ? table.parentNode : table;
    if (template === "standard") {
      table.removeAttribute("data-ed-template");
      if (wrap !== table) wrap.removeAttribute("data-ed-template");
    } else {
      if (tableTemplateOf(table) !== template && tableIsEmpty(table)) rebuildTablePreset(table, template);
      table.setAttribute("data-ed-template", template);
      if (wrap !== table) wrap.setAttribute("data-ed-template", template);
    }
    markDirty();
    updateContextToolbar();
    var label = template === "evidence-matrix" ? "Evidence matrix" : template === "evidence-comparison" ? "Evidence comparison" : "Standard";
    announce("Table template: " + label + ".");
  }
  function actTableTemplateStandard() { setTableTemplate("standard"); }
  function actTableTemplateMatrix() { setTableTemplate("evidence-matrix"); }
  function actTableTemplateComparison() { setTableTemplate("evidence-comparison"); }
  function actTableDelete() {
    var table = activeTable();
    if (!table) return;
    var wrap = table.parentNode && table.parentNode.getAttribute && table.parentNode.getAttribute("data-ed-table") !== null ? table.parentNode : table;
    var host = wrap.parentNode;
    if (!host) return;
    var next = wrap.nextSibling;
    host.removeChild(wrap);
    var p = document.createElement("p");
    p.appendChild(document.createElement("br"));
    if (next) host.insertBefore(p, next);
    else host.appendChild(p);
    currentTable = null;
    currentCell = null;
    markDirty();
    updateContextToolbar();
    announce("Table deleted.");
  }
  function openCaptionDialog(kind, value) {
    captionKind = kind;
    if (q("ed-caption-kind")) q("ed-caption-kind").value = kind;
    if (q("ed-caption-text")) q("ed-caption-text").value = value || "";
    openDlg(q("ed-dlg-caption"), false);
  }
  function actFigureCaption() {
    var fig = activeFigure();
    if (!fig) return;
    var cap = fig.querySelector("figcaption");
    openCaptionDialog("figure", cap ? cap.textContent : "");
  }
  function actTableCaption() {
    var table = activeTable();
    if (!table) return;
    var cap = table.querySelector("caption");
    openCaptionDialog("table", cap ? cap.textContent : "");
  }
  function actCaptionSave() {
    var dlg = q("ed-dlg-caption");
    var kind = q("ed-caption-kind") ? q("ed-caption-kind").value : captionKind;
    var input = q("ed-caption-text");
    var text = cleanCaptionText(input ? input.value : "");
    if (looksLikeRawHtml(text)) {
      dlgError(dlg, "Captions cannot contain raw HTML tags such as <script> or <b>. Remove the tag and try again.");
      return;
    }
    if (kind === "table") {
      var table = activeTable();
      if (!table) { closeDlg(dlg); return; }
      if (text.length > TABLE_CAPTION_CHARS) {
        dlgError(dlg, "Table captions are limited to " + TABLE_CAPTION_CHARS + " characters.");
        return;
      }
      var cap = table.querySelector("caption");
      if (!text) {
        if (cap && cap.parentNode) cap.parentNode.removeChild(cap);
      } else {
        if (!cap) {
          cap = document.createElement("caption");
          cap.setAttribute("contenteditable", "true");
          cap.setAttribute("data-ed-table-caption", "");
          table.insertBefore(cap, table.firstChild);
        }
        cap.textContent = text;
      }
    } else {
      var fig = activeFigure();
      if (!fig) { closeDlg(dlg); return; }
      if (text.length > FIGURE_CAPTION_CHARS) {
        dlgError(dlg, "Picture captions are limited to " + FIGURE_CAPTION_CHARS + " characters.");
        return;
      }
      var fcap = fig.querySelector("figcaption");
      if (!fcap) { fcap = document.createElement("figcaption"); fig.appendChild(fcap); }
      fcap.textContent = text;
      var img = fig.querySelector("img");
      if (img) img.setAttribute("alt", text || "");
    }
    closeDlg(dlg);
    markDirty();
    updateContextToolbar();
    announce("Caption saved.");
  }
  function makeCell(tag) {
    var cell = document.createElement(tag);
    cell.setAttribute("contenteditable", "true");
    return cell;
  }
  function actCoverImage() { openCoverDialog(); }
  function actCoverSet() {
    var dlg = q("ed-dlg-cover");
    var picked = dlg ? dlg.querySelector("input[name=ed-cover-pick]:checked") : null;
    if (!picked) { dlgError(dlg, "Choose an image first."); return; }
    state.coverMediaId = picked.value;
    markDirty();
    updateDiscover();
    closeDlg(dlg);
    announce("Cover image set.");
  }
  function actCardPreview() { openCardPreviewDialog(); }
  function actReaderView() { toggleReader(); }
  function actWidthReading() { setWidthMode("reading"); }
  function actWidthWide() { setWidthMode("wide"); }
  function actWidthFull() { setWidthMode("full"); }
  function actPreviewDesktop() { setPreviewMode("desktop"); }
  function actPreviewTablet() { setPreviewMode("tablet"); }
  function actPreviewMobile() { setPreviewMode("mobile"); }
  function actFocusMode() { toggleFocusMode(); }
  function actActualSize() { actualSize(); }
  function actFitWidth() { fitWidth(); }
  function actPanelToggle() { togglePanel(); }
  function actInsertCitation() { openCiteDialog(); }
  function actCiteInsert() {
    var dlg = q("ed-dlg-cite");
    var picked = dlg ? dlg.querySelector("input[name=ed-cite-pick]:checked") : null;
    if (!picked) { dlgError(dlg, "Choose a source to cite."); return; }
    if (!restoreRange()) {
      dlgError(dlg, "Click in the article text where the citation belongs.");
      return;
    }
    var range = selectionInDoc();
    if (!range) {
      dlgError(dlg, "Click in the article text where the citation belongs.");
      return;
    }
    var sup = document.createElement("sup");
    sup.className = "ed-cite";
    sup.setAttribute("data-ed-cite", picked.value);
    sup.setAttribute("contenteditable", "false");
    sup.textContent = citationMarker(0);
    range.collapse(false);
    range.insertNode(sup);
    refreshCitations();
    refreshSourcesPanel();
    onDocInput();
    closeDlg(dlg);
    announce("Citation inserted.");
  }
  function insertCitationFor(id) {
    if (!sourceById(id)) { announce("That source no longer exists."); return; }
    if (!restoreRange()) { announce("Click in the article text where the citation belongs."); return; }
    var range = selectionInDoc();
    if (!range) { announce("Click in the article text where the citation belongs."); return; }
    var sup = document.createElement("sup");
    sup.className = "ed-cite";
    sup.setAttribute("data-ed-cite", id);
    sup.setAttribute("contenteditable", "false");
    sup.textContent = citationMarker(0);
    range.collapse(false);
    range.insertNode(sup);
    refreshCitations();
    refreshSourcesPanel();
    onDocInput();
    announce("Citation inserted.");
  }
  function actCiteSource(el) { insertCitationFor(el.getAttribute("data-source-id")); }
  function actFindSource() {
    openChecklistPanel(null);
    var card = q("ed-card-sources");
    if (card && card.scrollIntoView) card.scrollIntoView({ block: "nearest" });
    var input = q("ed-source-search");
    if (input && input.focus) input.focus();
    announce("Search the Source library to find a source.");
  }
  function actBibliography() {
    var bib = q("ed-bibliography");
    if (!bib) {
      announce("No citations yet — insert a citation first.");
      return;
    }
    bib.scrollIntoView({ block: "start" });
    flash(bib);
    announce("References shown at the end of the article.");
  }
  function actSpelling() {
    spellOn = !spellOn;
    if (docEl) docEl.spellcheck = spellOn;
    announce(spellOn ? "Spellcheck on." : "Spellcheck off.");
  }
  function actOutline() { openOutlineDialog(); }
  function actSourcesPanel() {
    openChecklistPanel(null);
    var card = q("ed-card-sources");
    if (card && card.scrollIntoView) card.scrollIntoView({ block: "nearest" });
    var add = card ? card.querySelector("[data-act=add-source]") : null;
    if (add && add.focus) add.focus();
  }
  function setCitationStyle(style) {
    state.citationStyle = style;
    refreshCitations();
    refreshNotes();
    markDirty();
    announce(style === "essexfr-compact" ? "Citation style: EssexFR compact." : "Citation style: Numbered [1] [2] [3].");
  }
  function actCitationStyle() { setCitationStyle("essexfr-compact"); }
  function actCitationNumbering() { setCitationStyle("numbered"); }

  /* ---- Phase 6 notes (footnotes / endnotes) ---- */
  function openNoteDialog(note, attach) {
    noteAttachRange = attach === true;
    if (noteAttachRange) {
      var r = saveRange();
      if (r) savedRange = r;
    }
    if (q("ed-note-id")) q("ed-note-id").value = note ? note.id : "";
    if (q("ed-note-text")) q("ed-note-text").value = note ? note.text : "";
    openDlg(q("ed-dlg-note"), noteAttachRange);
  }
  function actFootnote() { openNoteDialog(null, true); }
  function actAddNote() { openNoteDialog(null, false); }
  function actEditNote(el) {
    var note = noteById(el.getAttribute("data-note-id"));
    if (note) openNoteDialog(note, false);
  }
  function actRemoveNote(el) {
    var id = el.getAttribute("data-note-id");
    var kept = [];
    for (var i = 0; i < state.notes.length; i++) {
      if (state.notes[i].id !== id) kept.push(state.notes[i]);
    }
    state.notes = kept;
    if (docEl) {
      var sups = docEl.querySelectorAll("sup[data-ed-note]");
      for (var s = sups.length - 1; s >= 0; s--) {
        if (sups[s].getAttribute("data-ed-note") === id && sups[s].parentNode) sups[s].parentNode.removeChild(sups[s]);
      }
    }
    refreshNotes();
    markDirty();
    announce("Note removed.");
  }
  function actNoteSave() {
    var dlg = q("ed-dlg-note");
    var id = q("ed-note-id") ? q("ed-note-id").value : "";
    var text = q("ed-note-text") ? q("ed-note-text").value.trim() : "";
    if (!text) { dlgError(dlg, "Write the note text."); return; }
    if (text.length > 500) { dlgError(dlg, "The note is too long (max 500 characters)."); return; }
    if (hasNewline(text)) { dlgError(dlg, "The note must be a single line."); return; }
    if (hasRawHtml(text) || sourceHasControl(text)) { dlgError(dlg, "The note must be plain text (no HTML or control characters)."); return; }
    var existing = id ? noteById(id) : null;
    if (existing) {
      existing.text = text;
      refreshNotes();
      markDirty();
      closeDlg(dlg);
      announce("Note saved.");
      return;
    }
    if (state.notes.length >= 50) { dlgError(dlg, "This article already has 50 notes."); return; }
    var note = { id: uuid(), text: text };
    state.notes.push(note);
    var inserted = false;
    if (noteAttachRange && restoreRange()) {
      var range = selectionInDoc();
      if (range) {
        var sup = document.createElement("sup");
        sup.className = "ed-note";
        sup.setAttribute("data-ed-note", note.id);
        sup.setAttribute("contenteditable", "false");
        sup.textContent = String(noteNumber(note.id));
        range.collapse(false);
        range.insertNode(sup);
        inserted = true;
      }
    }
    noteAttachRange = false;
    refreshNotes();
    markDirty();
    closeDlg(dlg);
    announce(inserted ? "Footnote inserted." : "Note saved.");
  }

  /* ---- Phase 6 archive references + local link check ---- */
  function refreshArchiveList() {
    var list = q("ed-archive-list");
    if (!list) return;
    clearEl(list);
    if (!state.sources.length) {
      var empty = document.createElement("p");
      empty.className = "panel-empty";
      empty.textContent = "No sources yet — add a source first.";
      list.appendChild(empty);
      return;
    }
    for (var i = 0; i < state.sources.length; i++) {
      var source = state.sources[i];
      var row = document.createElement("div");
      row.className = "src archive-row";
      row.setAttribute("data-archive-source", source.id);
      var main = document.createElement("div");
      var b = document.createElement("b");
      b.textContent = source.label;
      var span = document.createElement("span");
      span.textContent = source.archiveRef ? "Archive: " + source.archiveRef : "No archive reference yet.";
      main.appendChild(b);
      main.appendChild(span);
      var actions = document.createElement("div");
      actions.className = "src-actions";
      var edit = document.createElement("button");
      edit.type = "button";
      edit.className = "src-btn";
      edit.setAttribute("data-act", "edit-source");
      edit.setAttribute("data-source-id", source.id);
      edit.setAttribute("aria-label", "Edit archive reference for " + source.label);
      edit.setAttribute("title", "Edit source and archive reference");
      edit.appendChild(svgIcon(ICON_EDIT));
      actions.appendChild(edit);
      row.appendChild(main);
      row.appendChild(actions);
      list.appendChild(row);
    }
  }
  function actArchiveRef() {
    refreshArchiveList();
    openDlg(q("ed-dlg-archive"), false);
  }
  function actArchiveAdd() {
    closeDlg(q("ed-dlg-archive"));
    openSourceDialog(null);
  }
  function refreshVerifyList() {
    var list = q("ed-verify-list");
    var summary = q("ed-verify-summary");
    if (!list) return;
    clearEl(list);
    var results = sourceCheckLocal(state.sources);
    var okCount = 0;
    for (var i = 0; i < results.length; i++) if (results[i].ok) okCount++;
    if (summary) {
      summary.textContent = results.length
        ? results.length + " " + (results.length === 1 ? "source" : "sources") + " checked — " + okCount + " OK, " + (results.length - okCount) + " with issues. Local checks only; links were not fetched."
        : "No sources yet — add a source first.";
    }
    if (!results.length) {
      var empty = document.createElement("p");
      empty.className = "panel-empty";
      empty.textContent = "No sources to check yet.";
      list.appendChild(empty);
      return;
    }
    for (var n = 0; n < results.length; n++) {
      var result = results[n];
      var row = document.createElement("div");
      row.className = "src verify-row" + (result.ok ? " is-ok" : " has-issue");
      var main = document.createElement("div");
      var b = document.createElement("b");
      b.textContent = (result.ok ? "OK · " : "Issue · ") + result.label;
      main.appendChild(b);
      if (!result.ok) {
        for (var k = 0; k < result.issues.length; k++) {
          var issue = document.createElement("span");
          issue.className = "verify-issue";
          issue.textContent = result.issues[k];
          main.appendChild(issue);
        }
      }
      row.appendChild(main);
      list.appendChild(row);
    }
  }
  function actVerifyLinks() {
    refreshVerifyList();
    openDlg(q("ed-dlg-verify"), false);
  }
  function actVerifyRun() {
    refreshVerifyList();
    announce("Link check refreshed.");
  }
  function actZoom100() { setZoom(100); }
  function actZoomIn() { setZoom(zoomPct + 5); }
  function actZoomOut() { setZoom(zoomPct - 5); }
  function actDefineTerm() { openTermDialog(""); }
  function actTermSave() {
    var dlg = q("ed-dlg-term");
    var idEl = q("ed-term-id");
    var labelEl = q("ed-term-label");
    var defEl = q("ed-term-definition");
    var urlEl = q("ed-term-url");
    var label = labelEl ? labelEl.value.trim() : "";
    var definition = defEl ? defEl.value.trim() : "";
    var url = urlEl ? urlEl.value.trim() : "";
    if (!label) { dlgError(dlg, "Give the term a label."); return; }
    if (!definition) { dlgError(dlg, "Write a definition for the term."); return; }
    if (url && url.indexOf("https://") !== 0) {
      dlgError(dlg, "The source URL must start with https://.");
      return;
    }
    var id = idEl ? idEl.value : "";
    var existing = id ? termById(id) : null;
    if (!existing) {
      if (state.terms.length >= 30) { dlgError(dlg, "This article already has 30 terms."); return; }
      id = id || uuid();
      existing = { id: id, label: label, definition: definition };
      state.terms.push(existing);
      if (idEl) idEl.value = id;
    }
    existing.label = label;
    existing.definition = definition;
    if (url) existing.sourceUrl = url;
    else delete existing.sourceUrl;
    if (savedRange && !savedRange.collapsed) wrapTerm(savedRange, existing.id);
    markDirty();
    closeDlg(dlg);
    announce("Term saved.");
  }
  function actImageLicence() {
    if (!currentFigure || !docEl.contains(currentFigure)) {
      announce("Select an image in the article first.");
      return;
    }
    openImageDialog(currentFigure.getAttribute("data-ed-media"), "", "");
  }
  function actImageSave() {
    var dlg = q("ed-dlg-image");
    var mediaId = q("ed-image-media") ? q("ed-image-media").value : "";
    var meta = imageDialogValues();
    if (!meta) return;
    if (mediaId) {
      // Existing image: persist attribution + update/insert the figure.
      var wEl = q("ed-image-width");
      var hEl = q("ed-image-height");
      closeDlg(dlg);
      applyImageToArticle(mediaId, meta, wEl ? wEl.value : "", hEl ? hEl.value : "");
      return;
    }
    // New image: the file has not been uploaded yet — go now (dialog-first).
    if (!pendingFile) {
      dlgError(dlg, "Choose a JPEG, PNG or WebP image first.");
      return;
    }
    uploadMedia(pendingFile);
  }

  function actAddSource() { openSourceDialog(null); }
  function actEditSource(el) {
    var id = el.getAttribute("data-source-id");
    var source = null;
    for (var i = 0; i < state.sources.length; i++) {
      if (state.sources[i].id === id) { source = state.sources[i]; break; }
    }
    if (source) openSourceDialog(source);
  }
  function refreshResearchSourceLabels() {
    if (!docEl) return;
    var els = docEl.querySelectorAll("[data-ed-research]");
    for (var i = 0; i < els.length; i++) {
      var type = els[i].getAttribute("data-ed-research");
      if (type !== "personProfile") continue;
      var payload = parseJson(els[i].getAttribute("data-ed-payload") || "{}");
      if (payload && payload.sourceId) fillResearchElement(els[i], type, payload);
    }
  }
  function actRemoveSource(el) {
    var id = el.getAttribute("data-source-id");
    var kept = [];
    for (var i = 0; i < state.sources.length; i++) {
      if (state.sources[i].id !== id) kept.push(state.sources[i]);
    }
    state.sources = kept;
    if (docEl) {
      var sups = docEl.querySelectorAll("sup[data-ed-cite]");
      for (var s = sups.length - 1; s >= 0; s--) {
        if (sups[s].getAttribute("data-ed-cite") === id && sups[s].parentNode) {
          sups[s].parentNode.removeChild(sups[s]);
        }
      }
      var rbEls = docEl.querySelectorAll("[data-ed-research]");
      for (var r = 0; r < rbEls.length; r++) {
        var rbPayload = parseJson(rbEls[r].getAttribute("data-ed-payload") || "{}");
        if (rbPayload && rbPayload.sourceId === id) {
          delete rbPayload.sourceId;
          rbEls[r].setAttribute("data-ed-payload", JSON.stringify(rbPayload));
          fillResearchElement(rbEls[r], rbEls[r].getAttribute("data-ed-research"), rbPayload);
        }
      }
    }
    refreshCitations();
    refreshSourcesPanel();
    refreshArchiveList();
    refreshNotes();
    markDirty();
    announce("Source removed.");
  }
  function actSourceSave() {
    var dlg = q("ed-dlg-source");
    var id = q("ed-source-id") ? q("ed-source-id").value : "";
    var label = q("ed-source-label") ? q("ed-source-label").value.trim() : "";
    var citation = q("ed-source-citation") ? q("ed-source-citation").value.trim() : "";
    var url = q("ed-source-url") ? q("ed-source-url").value.trim() : "";
    var archive = q("ed-source-archive") ? q("ed-source-archive").value.trim() : "";
    if (!label) { dlgError(dlg, "Give the source a label."); return; }
    if (url && url.indexOf("https://") !== 0) {
      dlgError(dlg, "The URL must start with https://.");
      return;
    }
    if (!url && !archive) {
      dlgError(dlg, "Add an HTTPS URL or an archive reference.");
      return;
    }
    if (archive && !sourceHasAlnum(archive)) {
      dlgError(dlg, "The archive reference needs at least one letter or digit.");
      return;
    }
    if (hasNewline(label) || hasNewline(citation) || hasNewline(archive) || hasNewline(url) ||
        hasRawHtml(label) || hasRawHtml(citation) || hasRawHtml(archive) ||
        sourceHasControl(label) || sourceHasControl(citation) || sourceHasControl(archive)) {
      dlgError(dlg, "Use plain single-line text (no HTML or control characters).");
      return;
    }
    var existing = null;
    for (var i = 0; i < state.sources.length; i++) {
      if (state.sources[i].id === id) { existing = state.sources[i]; break; }
    }
    if (!existing) {
      if (state.sources.length >= 50) { dlgError(dlg, "This article already has 50 sources."); return; }
      existing = { id: id || uuid(), label: label, citationText: citation };
      state.sources.push(existing);
      if (q("ed-source-id")) q("ed-source-id").value = existing.id;
    }
    existing.label = label;
    // citationText is required by the canonical source schema — an empty box
    // falls back to the label (the panel/bibliography already treat it so).
    existing.citationText = citation || label;
    if (url) existing.url = url;
    else delete existing.url;
    if (archive) existing.archiveRef = archive;
    else delete existing.archiveRef;
    refreshSourcesPanel();
    refreshCitations();
    refreshArchiveList();
    refreshResearchSourceLabels();
    refreshNotes();
    markDirty();
    closeDlg(dlg);
    announce("Source saved.");
  }
  function actAddTopic() { openTopicsDialog(); }
  function actTopicsSave() {
    var dlg = q("ed-dlg-topics");
    var picked = [];
    if (dlg) {
      var boxes = dlg.querySelectorAll("input[name=ed-topic-pick]:checked");
      for (var i = 0; i < boxes.length; i++) picked.push(boxes[i].value);
    }
    if (picked.length > 10) { dlgError(dlg, "Choose at most 10 topics."); return; }
    state.facetIds = picked;
    refreshTopics();
    markDirty();
    closeDlg(dlg);
    announce(picked.length + " topics saved.");
  }
  function actShare() { openShareDialog(); }
  function actShareAdd() {
    var dlg = q("ed-dlg-share");
    var input = q("ed-share-recipient");
    var value = input ? input.value.trim() : "";
    if (!UUID_RE.test(value)) {
      dlgError(dlg, "Enter a member UUID such as 00000000-0000-0000-0000-000000000000.");
      return;
    }
    shareAdd(value);
  }
  function actShareRemove(el) {
    var id = el.getAttribute("data-recipient-id");
    if (id) shareRemove(id);
  }
  function actPublish() { withSaved(submitArticle); }
  function actOverflow(el) { toggleOverflow(el); }
  function actDlgClose(el) { closeDlg(dialogOf(el)); }
  function actConflictReload() { reloadServerCopy(); }
  function actConflictCopy() { copyLocalChanges(); }

${COLLABORATION_SCRIPT}
  /* ---- Phase 8: Article preview (reader pipeline), print layout, SEO check, share preview, export ---- */
  var previewOpen = false;
  var articlePreviewMode = "web";
  var previewDevice = "desktop";
  var previewWidth = "reading";
  var previewSeq = 0;
  var PV_TAGS = {
    H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, P: 1, BR: 1, UL: 1, OL: 1, LI: 1,
    BLOCKQUOTE: 1, PRE: 1, CODE: 1, STRONG: 1, EM: 1, U: 1, S: 1, SUB: 1, SUP: 1,
    A: 1, IMG: 1, SECTION: 1, FIGURE: 1, FIGCAPTION: 1, SPAN: 1, DIV: 1, BUTTON: 1,
    TABLE: 1, CAPTION: 1, THEAD: 1, TBODY: 1, TR: 1, TH: 1, TD: 1,
    B: 1, DL: 1, DT: 1, DD: 1, TIME: 1
  };
  var PV_ATTRS = ["id", "class", "href", "src", "alt", "title", "rel", "width", "height", "loading", "referrerpolicy", "aria-label", "aria-labelledby", "role", "hidden", "scope", "data-efr-theme", "data-efr-accent", "data-efr-align", "data-efr-wrap", "data-efr-size", "data-efr-template"];

  function pvHref(value) {
    var v = String(value || "").trim();
    if (v.indexOf("https://") === 0 || v.indexOf("http://") === 0) return v;
    // Phase 6 endnote references are same-document anchors (#research-note-N).
    if (v.indexOf("#") === 0 && v.length > 1) {
      for (var i = 1; i < v.length; i++) {
        var c = v.charCodeAt(i);
        var ok = (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 45 || c === 95;
        if (!ok) return "";
      }
      return v;
    }
    return "";
  }
  function pvSrc(value) {
    var v = String(value || "").trim();
    if (v.indexOf("/api/editor/media/") === 0 || v.indexOf("/media/") === 0) return v;
    return "";
  }
  function copyPvNode(node, parent) {
    if (!node) return;
    if (node.nodeType === 3) {
      parent.appendChild(document.createTextNode(node.nodeValue || ""));
      return;
    }
    if (node.nodeType !== 1) return;
    var tag = node.tagName;
    if (!PV_TAGS[tag]) return;
    var isReaderButton = tag === "BUTTON";
    if (isReaderButton) tag = "SPAN";
    var el = document.createElement(tag);
    for (var i = 0; i < PV_ATTRS.length; i++) {
      var name = PV_ATTRS[i];
      if (!node.hasAttribute || !node.hasAttribute(name)) continue;
      var value = node.getAttribute(name);
      if (name === "href") {
        if (tag !== "A") continue;
        value = pvHref(value);
        if (!value) continue;
      } else if (name === "src") {
        if (tag !== "IMG") continue;
        value = pvSrc(value);
        if (!value) continue;
      } else if (name === "hidden") {
        el.setAttribute("hidden", "");
        continue;
      }
      el.setAttribute(name, value);
    }
    if (isReaderButton) el.setAttribute("aria-hidden", "true");
    var child = node.firstChild;
    while (child) {
      copyPvNode(child, el);
      child = child.nextSibling;
    }
    parent.appendChild(el);
  }
  function renderPreviewHtml(html) {
    var article = q("ed-preview-article");
    if (!article) return;
    clearEl(article);
    var doc = null;
    try { doc = new DOMParser().parseFromString("<div>" + html + "</div>", "text/html"); } catch (err) { doc = null; }
    var holder = doc && doc.body ? doc.body.firstChild : null;
    if (!holder) {
      var empty = document.createElement("p");
      empty.className = "ed-preview-empty";
      empty.textContent = "The preview could not be rendered.";
      article.appendChild(empty);
      return;
    }
    var child = holder.firstChild;
    while (child) {
      copyPvNode(child, article);
      child = child.nextSibling;
    }
  }
  function previewStatusText(msg) {
    var el = q("ed-preview-status");
    if (el) el.textContent = msg;
  }
  function previewErrorMessage(status, data) {
    if (data && typeof data.message === "string" && data.message !== "" && (status === 422 || status === 400)) return data.message;
    if (status === 401) return "Your session has expired — sign in again.";
    if (status === 403) return "You cannot preview this article.";
    if (status === 404) return "This article is no longer available.";
    if (status === 413) return "The draft is too large to preview.";
    if (status === 422) return "The draft could not be rendered — save it and try again.";
    if (status === 429) return "Too many preview requests — wait a moment and try again.";
    return "Could not render the preview — check your connection.";
  }
  function refreshPreview(done) {
    var seq = previewSeq + 1;
    previewSeq = seq;
    previewStatusText("Rendering preview from your current draft…");
    fetch(API + state.articleId + "/preview", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload())
    }).then(function (res) {
      res.text().then(function (text) {
        if (seq !== previewSeq) return;
        var data = parseJson(text);
        if (res.status !== 200 || !data || typeof data.html !== "string") {
          previewStatusText(previewErrorMessage(res.status, data));
          if (done) done(false);
          return;
        }
        renderPreviewHtml(data.html);
        if (data.seo) renderSeoReport(data.seo, false);
        var modeLabel = articlePreviewMode === "print" ? "Print layout" : "Web layout";
        previewStatusText(modeLabel + " · " + (data.authorName || "") + " · " + (data.minutesRead || 1) + " min read · " + (data.wordCount || 0) + " words · includes unsaved edits");
        if (done) done(true);
      }, function () {
        if (seq !== previewSeq) return;
        previewStatusText(previewErrorMessage(0, null));
        if (done) done(false);
      });
    }, function () {
      if (seq !== previewSeq) return;
      previewStatusText(previewErrorMessage(0, null));
      if (done) done(false);
    });
  }
  function setPreviewDevice(device) {
    if (device !== "desktop" && device !== "tablet" && device !== "mobile") return;
    previewDevice = device;
    var frame = q("ed-preview-frame");
    if (frame) frame.setAttribute("data-pv-device", device);
    setPressed("pv-desktop", device === "desktop");
    setPressed("pv-tablet", device === "tablet");
    setPressed("pv-mobile", device === "mobile");
    announce(device === "tablet" ? "Tablet preview width." : device === "mobile" ? "Mobile preview width." : "Desktop preview width.");
  }
  function setPreviewWidth(width) {
    if (width !== "reading" && width !== "wide" && width !== "full") return;
    previewWidth = width;
    var article = q("ed-preview-article");
    if (article) article.setAttribute("data-efr-width", width);
    setPressed("pv-width-reading", width === "reading");
    setPressed("pv-width-wide", width === "wide");
    setPressed("pv-width-full", width === "full");
    announce(width === "wide" ? "Wide article width." : width === "full" ? "Full article width." : "Reading article width.");
  }
  function setArticlePreviewMode(mode) {
    articlePreviewMode = mode === "print" ? "print" : "web";
    root.setAttribute("data-pv-mode", articlePreviewMode);
    var kind = q("ed-preview-kind");
    if (kind) kind.textContent = articlePreviewMode === "print" ? "Print layout" : "Web layout";
    var actions = q("ed-print-actions");
    if (actions) {
      if (articlePreviewMode === "print") actions.removeAttribute("hidden");
      else actions.setAttribute("hidden", "");
    }
    if (articlePreviewMode === "print") document.body.classList.add("ed-printing");
    else document.body.classList.remove("ed-printing");
    setPressed("pv-print", articlePreviewMode === "print");
    var status = q("ed-preview-status");
    if (status && status.textContent && status.textContent.indexOf("Rendering") !== 0) {
      if (articlePreviewMode === "print") previewStatusText("Print layout · choose Print / Save as PDF to print or save a PDF");
    }
  }
  function openArticlePreview(mode, device) {
    savedRange = saveRange();
    previewOpen = true;
    root.setAttribute("data-preview-open", "on");
    var overlay = q("ed-preview");
    if (overlay) overlay.removeAttribute("hidden");
    if (device === "desktop" || device === "tablet" || device === "mobile") previewDevice = device;
    setPreviewDevice(previewDevice);
    setPreviewWidth(previewWidth);
    setArticlePreviewMode(mode === "print" ? "print" : "web");
    var heading = q("ed-preview-title");
    if (heading && heading.focus) heading.focus();
    announce(articlePreviewMode === "print" ? "Print layout opened." : "Article preview opened.");
    refreshPreview();
  }
  function closeArticlePreview() {
    if (!previewOpen) return;
    previewOpen = false;
    document.body.classList.remove("ed-printing");
    var overlay = q("ed-preview");
    if (overlay) overlay.setAttribute("hidden", "");
    root.removeAttribute("data-preview-open");
    root.removeAttribute("data-pv-mode");
    setPressed("pv-print", false);
    if (savedRange) restoreRange();
    var btn = root.querySelector('[data-act="web-layout"]');
    if (btn && btn.focus) btn.focus();
    announce("Back to the editor.");
  }
  function actWebLayout() { openArticlePreview("web", previewDevice); }
  function actPrintLayout() { openArticlePreview("print", previewDevice); }
  function actPvDesktop() { setPreviewDevice("desktop"); }
  function actPvTablet() { setPreviewDevice("tablet"); }
  function actPvMobile() { setPreviewDevice("mobile"); }
  function actPvWidthReading() { setPreviewWidth("reading"); }
  function actPvWidthWide() { setPreviewWidth("wide"); }
  function actPvWidthFull() { setPreviewWidth("full"); }
  function actPvPrint() { setArticlePreviewMode(articlePreviewMode === "print" ? "web" : "print"); }
  function actPvRefresh() { refreshPreview(); }
  function actPvClose() { closeArticlePreview(); }
  function actPvExport() { openExportDialog(true); }
  function actPvDoPrint() {
    refreshPreview(function (ok) {
      if (!ok) return;
      try { window.print(); } catch (err) {
        previewStatusText("Printing is not available in this browser.");
      }
    });
  }

  /* ---- SEO check: server analysis over the current snapshot, persisted on Run check ---- */
  function seoMarkText(status) {
    return status === "pass" ? "✓" : status === "warning" ? "!" : "×";
  }
  function renderSeoReport(report, saved) {
    var box = q("ed-seo-report");
    if (!box) return;
    clearEl(box);
    if (!report || !report.items) {
      var none = document.createElement("p");
      none.className = "panel-empty";
      none.id = "ed-seo-empty";
      none.textContent = "No SEO check saved yet — choose Run check to analyse the current draft.";
      box.appendChild(none);
      return;
    }
    var head = document.createElement("div");
    head.className = "ed-seo-head";
    var meta = document.createElement("p");
    meta.className = "ed-seo-meta";
    meta.textContent = (saved === true ? "Saved check: " : "Checked just now: ") + String(report.checkedAt || "") + " · based on version " + String(report.version);
    var summary = document.createElement("p");
    summary.className = "ed-seo-summary";
    summary.id = "ed-seo-summary";
    summary.textContent = String(report.summary.pass) + " passed · " + String(report.summary.warning) + " warnings · " + String(report.summary.fail) + " failed";
    head.appendChild(meta);
    head.appendChild(summary);
    box.appendChild(head);
    var list = document.createElement("ul");
    list.className = "ed-seo-list";
    list.id = "ed-seo-list";
    for (var i = 0; i < report.items.length; i++) {
      var entry = report.items[i] || {};
      var row = document.createElement("li");
      row.className = "ed-seo-item";
      row.setAttribute("data-seo-id", String(entry.id || ""));
      row.setAttribute("data-seo-status", String(entry.status || "warning"));
      if (entry.blocking === true) row.setAttribute("data-blocking", "true");
      var mark = document.createElement("i");
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = seoMarkText(entry.status);
      var body = document.createElement("span");
      var sr = document.createElement("span");
      sr.className = "ed-visually-hidden";
      sr.textContent = entry.status === "pass" ? "Passed: " : entry.status === "warning" ? "Warning: " : "Failed: ";
      var label = document.createElement("b");
      label.textContent = String(entry.label || entry.id || "");
      var detail = document.createElement("span");
      detail.className = "check-detail";
      detail.textContent = String(entry.detail || "");
      body.appendChild(sr);
      body.appendChild(label);
      body.appendChild(detail);
      row.appendChild(mark);
      row.appendChild(body);
      list.appendChild(row);
    }
    box.appendChild(list);
  }
  function seoErrorMessage(status, data) {
    if (data && typeof data.message === "string" && data.message !== "" && (status === 422 || status === 400)) return data.message;
    if (status === 401) return "Your session has expired — sign in again.";
    if (status === 403) return "You cannot run the SEO check on this article.";
    if (status === 404) return "This article is no longer available.";
    if (status === 429) return "Too many requests — wait a moment and try again.";
    return "The SEO check could not run — check your connection.";
  }
  function runSeoCheck(persist, done) {
    var dlg = q("ed-dlg-seo");
    fetch(API + state.articleId + "/seo-check", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload())
    }).then(function (res) {
      res.text().then(function (text) {
        var data = parseJson(text);
        if (res.status !== 200 || !data || !data.seo) {
          var msg = seoErrorMessage(res.status, data);
          if (dlg) dlgError(dlg, msg);
          announce(msg);
          if (done) done(false);
          return;
        }
        clearDlgError(dlg);
        renderSeoReport(data.seo, persist === true);
        if (persist === true) {
          state.publishing = { seo: data.seo };
          markDirty();
        }
        announce("SEO check complete: " + data.seo.summary.pass + " passed, " + data.seo.summary.warning + " warnings, " + data.seo.summary.fail + " failed.");
        if (done) done(true);
      }, function () {
        var msg = seoErrorMessage(0, null);
        if (dlg) dlgError(dlg, msg);
        announce(msg);
        if (done) done(false);
      });
    }, function () {
      var msg = seoErrorMessage(0, null);
      if (dlg) dlgError(dlg, msg);
      announce(msg);
      if (done) done(false);
    });
  }
  function actSeoCheck() {
    var savedReport = state.publishing && state.publishing.seo ? state.publishing.seo : null;
    renderSeoReport(savedReport, true);
    openDlg(q("ed-dlg-seo"), previewOpen === true);
    runSeoCheck(false, null);
  }
  function actSeoRun() { runSeoCheck(true, null); }

  /* ---- Share preview: what recipients see for the current visibility ---- */
  function addEl(parent, tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = String(text);
    parent.appendChild(el);
    return el;
  }
  function shareAudienceText(visibility, live, count) {
    if (visibility === "PUBLIC") {
      return live
        ? "Public — visible to everyone on Community Discover and at the public article URL."
        : "Public will apply after review and publish — until then only you can see the working copy.";
    }
    if (visibility === "SHARED") {
      return count > 0
        ? "Shared — " + count + (count === 1 ? " invited reader sees" : " invited readers see") + " the pinned revision."
        : "Shared — but no recipients are pinned yet; add at least one reader.";
    }
    return "Private — only you can see this article. Nothing is shown to other people.";
  }
  function shareCoverAlt() {
    var list = state.images || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].mediaId === state.coverMediaId) return list[i].alt || "";
    }
    return "";
  }
  function failingBlockingItems() {
    var out = [];
    var items = state.checklist && state.checklist.items ? state.checklist.items : [];
    for (var i = 0; i < items.length; i++) {
      if (items[i] && items[i].blocking === true && items[i].passed !== true) out.push(items[i]);
    }
    return out;
  }
  function openSharePreview() {
    var box = q("ed-share-preview-body");
    if (box) {
      clearEl(box);
      var visibility = state.visibility || "PRIVATE";
      var requested = state.requestedVisibility || visibility;
      var live = visibility === "PUBLIC" && state.status === "PUBLISHED";
      var recipients = state.shareRecipients || [];
      var hiddenIds = state.hiddenRecipientIds || [];
      var mode = audienceMode();
      var audience = document.createElement("div");
      audience.className = "ed-sp-audience";
      var mark = document.createElement("i");
      mark.setAttribute("aria-hidden", "true");
      var audText = document.createElement("span");
      if (mode === "HIDE_FROM") {
        var hiddenNoun = hiddenIds.length === 1 ? "account" : "accounts";
        mark.textContent = live ? "✓" : "!";
        audText.textContent = live
          ? "Public — visible to everyone except " + hiddenIds.length + " selected " + hiddenNoun + "."
          : "Public — hidden from " + hiddenIds.length + " selected " + hiddenNoun + " once published.";
      } else if (mode === "ONLY") {
        var onlyNoun = recipients.length === 1 ? "account" : "accounts";
        mark.textContent = recipients.length > 0 ? "✓" : "!";
        audText.textContent = recipients.length > 0
          ? "Only shown to " + recipients.length + " selected " + onlyNoun + " — hidden from everyone else."
          : "Only show to... — choose at least one account to share with.";
      } else {
        mark.textContent = visibility === "PRIVATE" ? "!" : "✓";
        audText.textContent = shareAudienceText(visibility, live, recipients.length);
      }
      audience.appendChild(mark);
      audience.appendChild(audText);
      box.appendChild(audience);

      var cardSec = addEl(box, "div", "ed-sp-section");
      addEl(cardSec, "h3", null, mode === "HIDE_FROM" ? "Public card (hidden from selected accounts)" : mode === "ONLY" ? "What selected accounts see" : visibility === "PRIVATE" ? "Private draft card (only you)" : visibility === "SHARED" ? "What invited readers see" : "Public card");
      var card = addEl(cardSec, "div", "ed-sp-card");
      if (state.coverMediaId) {
        var cover = document.createElement("img");
        cover.className = "ed-sp-cover";
        cover.setAttribute("src", MEDIA_API + "/" + encodeURIComponent(state.coverMediaId));
        cover.setAttribute("alt", shareCoverAlt());
        card.appendChild(cover);
      }
      var cardBody = addEl(card, "div", "ed-sp-card-body");
      var tags = state.tags || [];
      if (tags.length) addEl(cardBody, "p", "ed-sp-kicker", tags.slice(0, 2).join(" · "));
      addEl(cardBody, "p", "ed-sp-title", state.title || "Untitled article");
      addEl(cardBody, "p", "ed-sp-summary", state.summary || "No summary yet — add 40–300 characters in Discover & sharing.");
      var author = state.byline && state.byline.authorName ? state.byline.authorName : "";
      addEl(cardBody, "p", "ed-sp-meta", author + " · " + (state.byline && state.byline.minutesRead ? state.byline.minutesRead : 1) + " min read");
      var topics = state.facetIds || [];
      if (topics.length) {
        var chips = addEl(cardBody, "div", "ed-sp-chips");
        for (var t = 0; t < topics.length; t++) {
          var label = topics[t];
          var options = state.facetOptions || [];
          for (var o = 0; o < options.length; o++) {
            if (options[o].id === topics[t]) { label = options[o].label; break; }
          }
          addEl(chips, "span", "ed-sp-chip", label);
        }
      }

      var searchSec = addEl(box, "div", "ed-sp-section");
      addEl(searchSec, "h3", null, "Search result");
      var search = addEl(searchSec, "div", "ed-sp-search");
      addEl(search, "p", "ed-sp-search-url", (live ? "https://www.essexfamilyresearch.org" : "Not public yet — preview URL") + "/community/" + (state.slug || "article"));
      addEl(search, "p", "ed-sp-search-title", state.title || "Untitled article");
      addEl(search, "p", "ed-sp-search-desc", state.seoDescription || state.summary || "No search description yet — add 50–160 characters.");

      if (visibility === "SHARED" || recipients.length) {
        var recSec = addEl(box, "div", "ed-sp-section");
        addEl(recSec, "h3", null, "Invited readers");
        if (!recipients.length) addEl(recSec, "p", "ed-sp-note", "No recipients pinned yet — add one under Share settings.");
        else {
          var recList = addEl(recSec, "ul", "ed-sp-list");
          for (var r = 0; r < recipients.length; r++) {
            var share = recipients[r] || {};
            addEl(recList, "li", null, String(share.recipientId || "") + (share.revisionId ? " — pinned revision " + share.revisionId : ""));
          }
        }
      }

      var readySec = addEl(box, "div", "ed-sp-section");
      addEl(readySec, "h3", null, "Publish readiness");
      var readyList = addEl(readySec, "ul", "ed-sp-ready");
      var failed = failingBlockingItems();
      if (!failed.length) addEl(readyList, "li", "is-pass", "All required checks pass for the last saved copy.");
      else {
        for (var f = 0; f < failed.length; f++) addEl(readyList, "li", "is-fail", CHECK_LABELS[failed[f].id] || failed[f].id);
      }
      if (dirty) addEl(readySec, "p", "ed-sp-note", "You have unsaved edits — save to refresh the checklist.");
      if (state.status === "PENDING_REVIEW") addEl(readySec, "p", "ed-sp-note", "Waiting for Owner review.");
      if (state.status === "PUBLISHED") addEl(readySec, "p", "ed-sp-note", "Published" + (state.hasPendingRevision ? " — a newer revision is waiting for approval." : "."));
      if (state.status === "ARCHIVED") addEl(readySec, "p", "ed-sp-note", "Archived — hidden from readers.");
      if (requested !== visibility) addEl(box, "p", "ed-sp-note", "Requested visibility is " + requested + " but the current visibility is " + visibility + ".");
    }
    openDlg(q("ed-dlg-share-preview"), previewOpen === true);
  }
  function actSharePreview() { openSharePreview(); }
  function actShareSettings() {
    closeDlg(q("ed-dlg-share-preview"));
    openShareDialog(true);
  }

  /* ---- Export: HTML, Markdown, print layout (browser print-to-PDF) ---- */
  function openExportDialog(fromPreview) {
    var statusEl = q("ed-export-status");
    if (statusEl) statusEl.textContent = "";
    openDlg(q("ed-dlg-export"), fromPreview === true);
  }
  function actExport() { openExportDialog(false); }
  function exportErrorMessage(status, data) {
    if (data && typeof data.message === "string" && data.message !== "" && (status === 422 || status === 400)) return data.message;
    if (status === 401) return "Your session has expired — sign in again.";
    if (status === 403) return "You cannot export this article.";
    if (status === 404) return "This article is no longer available.";
    if (status === 413) return "The draft is too large to export.";
    if (status === 429) return "Too many requests — wait a moment and try again.";
    return "Could not export — check your connection.";
  }
  function exportStatus(msg) {
    var el = q("ed-export-status");
    if (el) el.textContent = msg;
    announce(msg);
  }
  function saveExportFile(filename, contentType, content) {
    var blob = new Blob([content], { type: contentType || "application/octet-stream" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", filename || "article.html");
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
  }
  function inlineExportMedia(html, done) {
    var images = state.images || [];
    if (!images.length || !window.FileReader) { done(html); return; }
    var out = html;
    var index = 0;
    var total = 0;
    var MAX_INLINE = 8388608;
    function nextImage() {
      if (index >= images.length || total >= MAX_INLINE) { done(out); return; }
      var image = images[index];
      index += 1;
      var mediaId = image && image.mediaId;
      if (!mediaId) { nextImage(); return; }
      var path = MEDIA_API + "/" + mediaId;
      if (out.indexOf(path) === -1) { nextImage(); return; }
      fetch(path, { credentials: "same-origin", headers: {} }).then(function (res) {
        if (res.status !== 200) { nextImage(); return; }
        res.blob().then(function (blob) {
          if (blob.size > MAX_INLINE || total + blob.size > MAX_INLINE) { nextImage(); return; }
          var reader = new FileReader();
          reader.onload = function () {
            if (typeof reader.result === "string") {
              out = out.split(path).join(reader.result);
              total += blob.size;
            }
            nextImage();
          };
          reader.onerror = function () { nextImage(); };
          reader.readAsDataURL(blob);
        }, function () { nextImage(); });
      }, function () { nextImage(); });
    }
    nextImage();
  }
  function downloadExport(format) {
    exportStatus("Preparing " + (format === "markdown" ? "Markdown" : "HTML") + " export…");
    fetch(API + state.articleId + "/export?format=" + encodeURIComponent(format), {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload())
    }).then(function (res) {
      res.text().then(function (text) {
        var data = parseJson(text);
        if (res.status !== 200 || !data || typeof data.content !== "string") {
          exportStatus(exportErrorMessage(res.status, data));
          return;
        }
        if (format === "markdown") {
          saveExportFile(data.filename, data.contentType, data.content);
          exportStatus("Downloaded " + data.filename + ".");
          return;
        }
        inlineExportMedia(data.content, function (finalHtml) {
          saveExportFile(data.filename, data.contentType, finalHtml);
          exportStatus("Downloaded " + data.filename + ".");
        });
      }, function () { exportStatus(exportErrorMessage(0, null)); });
    }, function () { exportStatus(exportErrorMessage(0, null)); });
  }
  function actExportHtml() { downloadExport("html"); }
  function actExportMd() { downloadExport("markdown"); }
  function actExportPrintView() {
    closeDlg(q("ed-dlg-export"));
    openArticlePreview("print", previewDevice);
  }

  /* ---- Phase 6 simple research blocks: Family Tree, Person Profile, Timeline ---- */
  function rbInput(className, label, maxLength, value) {
    var input = document.createElement("input");
    input.type = "text";
    input.className = "rb-input " + className;
    input.setAttribute("maxlength", String(maxLength));
    input.setAttribute("aria-label", label);
    input.setAttribute("placeholder", label);
    input.setAttribute("autocomplete", "off");
    input.value = value || "";
    return input;
  }
  function rbRemoveRowButton(act) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rb-btn rb-btn--danger";
    btn.setAttribute("data-act", act);
    btn.setAttribute("aria-label", "Remove row");
    btn.setAttribute("title", "Remove row");
    btn.textContent = "Remove";
    return btn;
  }
  function rbTextUnsafe(values) {
    for (var i = 0; i < values.length; i++) {
      var v = values[i] || "";
      if (hasNewline(v) || hasRawHtml(v) || sourceHasControl(v)) return true;
    }
    return false;
  }
  function findResearchElement(rbId) {
    if (!docEl || !rbId) return null;
    var els = docEl.querySelectorAll("[data-ed-rb-id]");
    for (var i = 0; i < els.length; i++) {
      if (els[i].getAttribute("data-ed-rb-id") === rbId) return els[i];
    }
    return null;
  }
  function saveResearchBlock(type, rbId, payload) {
    var block = { type: type };
    for (var k in payload) {
      if (Object.prototype.hasOwnProperty.call(payload, k)) block[k] = payload[k];
    }
    var existing = findResearchElement(rbId);
    if (existing && existing.parentNode) {
      var replacement = buildResearchElement(block, rbId);
      existing.parentNode.replaceChild(replacement, existing);
      markDirty();
      updateWords();
      announce("Research block updated.");
      return true;
    }
    if (!docEl) return false;
    var el = buildResearchElement(block, uuid());
    var inserted = false;
    if (restoreRange()) {
      var sel = getSel();
      var anchor = sel ? sel.anchorNode : null;
      if (anchor && anchor.nodeType !== 1) anchor = anchor.parentNode;
      while (anchor && anchor.parentNode && anchor.parentNode !== docEl) anchor = anchor.parentNode;
      if (anchor && anchor.parentNode === docEl) {
        docEl.insertBefore(el, anchor.nextSibling);
        inserted = true;
      }
    }
    if (!inserted) docEl.appendChild(el);
    markDirty();
    updateWords();
    announce("Research block inserted.");
    return true;
  }
  function ftAddRow(person) {
    var box = q("ed-ft-rows");
    if (!box) return;
    person = person || {};
    var row = document.createElement("div");
    row.className = "ed-rb-row ft-row";
    row.appendChild(rbInput("ft-name", "Name", 120, person.name));
    row.appendChild(rbInput("ft-relation", "Relation", 80, person.relation));
    row.appendChild(rbInput("ft-born", "Born", 40, person.born));
    row.appendChild(rbInput("ft-died", "Died", 40, person.died));
    row.appendChild(rbRemoveRowButton("ft-remove-person"));
    box.appendChild(row);
  }
  function actFtAddPerson() {
    var box = q("ed-ft-rows");
    if (box && box.querySelectorAll(".ft-row").length >= 20) {
      dlgError(q("ed-dlg-family-tree"), "A family tree can have at most 20 people.");
      return;
    }
    ftAddRow(null);
  }
  function actFtRemovePerson(el) {
    var row = el.parentNode;
    if (row && row.parentNode) row.parentNode.removeChild(row);
  }
  function openFamilyTreeDialog(existing) {
    var dlg = q("ed-dlg-family-tree");
    var payload = existing ? existing.payload : null;
    if (q("ed-ft-rb-id")) q("ed-ft-rb-id").value = existing ? existing.rbId : "";
    if (q("ed-ft-title")) q("ed-ft-title").value = payload && payload.title ? payload.title : "";
    var box = q("ed-ft-rows");
    if (box) clearEl(box);
    var people = payload && payload.people && payload.people.length ? payload.people : [{ name: "" }];
    for (var i = 0; i < people.length; i++) ftAddRow(people[i]);
    openDlg(dlg, true);
  }
  function collectFtPeople() {
    var box = q("ed-ft-rows");
    var people = [];
    if (!box) return people;
    var rows = box.querySelectorAll(".ft-row");
    for (var i = 0; i < rows.length; i++) {
      var person = { name: rows[i].querySelector(".ft-name").value.trim() };
      var relation = rows[i].querySelector(".ft-relation").value.trim();
      var born = rows[i].querySelector(".ft-born").value.trim();
      var died = rows[i].querySelector(".ft-died").value.trim();
      if (relation) person.relation = relation;
      if (born) person.born = born;
      if (died) person.died = died;
      people.push(person);
    }
    return people;
  }
  function actFamilyTreeSave() {
    var dlg = q("ed-dlg-family-tree");
    var title = q("ed-ft-title") ? q("ed-ft-title").value.trim() : "";
    var people = collectFtPeople();
    if (title.length > 120) { dlgError(dlg, "The title is too long (max 120 characters)."); return; }
    if (!people.length) { dlgError(dlg, "Add at least one person."); return; }
    if (people.length > 20) { dlgError(dlg, "A family tree can have at most 20 people."); return; }
    var texts = [title];
    for (var i = 0; i < people.length; i++) {
      var p = people[i];
      if (!p.name) { dlgError(dlg, "Give every person a name, or remove the row."); return; }
      if (p.name.length > 120) { dlgError(dlg, "A name is too long (max 120 characters)."); return; }
      if (p.relation && p.relation.length > 80) { dlgError(dlg, "A relation is too long (max 80 characters)."); return; }
      if (p.born && p.born.length > 40) { dlgError(dlg, "A birth date is too long (max 40 characters)."); return; }
      if (p.died && p.died.length > 40) { dlgError(dlg, "A death date is too long (max 40 characters)."); return; }
      texts.push(p.name);
      if (p.relation) texts.push(p.relation);
      if (p.born) texts.push(p.born);
      if (p.died) texts.push(p.died);
    }
    if (rbTextUnsafe(texts)) { dlgError(dlg, "Use plain single-line text (no HTML or control characters)."); return; }
    var payload = { title: title, people: people };
    if (saveResearchBlock("familyTree", q("ed-ft-rb-id") ? q("ed-ft-rb-id").value : "", payload)) closeDlg(dlg);
  }
  function actFamilyTree() { openFamilyTreeDialog(null); }

  function populatePersonSources(selectedId) {
    var sel = q("ed-person-source");
    if (!sel) return;
    clearEl(sel);
    var none = document.createElement("option");
    none.value = "";
    none.textContent = "No linked source";
    sel.appendChild(none);
    for (var i = 0; i < state.sources.length; i++) {
      var opt = document.createElement("option");
      opt.value = state.sources[i].id;
      opt.textContent = state.sources[i].label;
      if (state.sources[i].id === selectedId) opt.selected = true;
      sel.appendChild(opt);
    }
  }
  function openPersonDialog(existing) {
    var dlg = q("ed-dlg-person");
    var payload = existing ? existing.payload : null;
    if (q("ed-person-rb-id")) q("ed-person-rb-id").value = existing ? existing.rbId : "";
    if (q("ed-person-name")) q("ed-person-name").value = payload && payload.name ? payload.name : "";
    if (q("ed-person-relation")) q("ed-person-relation").value = payload && payload.relation ? payload.relation : "";
    if (q("ed-person-born")) q("ed-person-born").value = payload && payload.born ? payload.born : "";
    if (q("ed-person-died")) q("ed-person-died").value = payload && payload.died ? payload.died : "";
    if (q("ed-person-residence")) q("ed-person-residence").value = payload && payload.residence ? payload.residence : "";
    if (q("ed-person-note")) q("ed-person-note").value = payload && payload.note ? payload.note : "";
    populatePersonSources(payload && payload.sourceId ? payload.sourceId : "");
    openDlg(dlg, true);
  }
  function actPersonSave() {
    var dlg = q("ed-dlg-person");
    var name = q("ed-person-name") ? q("ed-person-name").value.trim() : "";
    var relation = q("ed-person-relation") ? q("ed-person-relation").value.trim() : "";
    var born = q("ed-person-born") ? q("ed-person-born").value.trim() : "";
    var died = q("ed-person-died") ? q("ed-person-died").value.trim() : "";
    var residence = q("ed-person-residence") ? q("ed-person-residence").value.trim() : "";
    var note = q("ed-person-note") ? q("ed-person-note").value.trim() : "";
    var sourceId = q("ed-person-source") ? q("ed-person-source").value : "";
    if (!name) { dlgError(dlg, "Give the person a name."); return; }
    if (name.length > 120) { dlgError(dlg, "The name is too long (max 120 characters)."); return; }
    if (relation.length > 80) { dlgError(dlg, "The relation is too long (max 80 characters)."); return; }
    if (born.length > 40 || died.length > 40) { dlgError(dlg, "A date is too long (max 40 characters)."); return; }
    if (residence.length > 120) { dlgError(dlg, "The residence is too long (max 120 characters)."); return; }
    if (note.length > 500) { dlgError(dlg, "The note is too long (max 500 characters)."); return; }
    if (rbTextUnsafe([name, relation, born, died, residence, note])) {
      dlgError(dlg, "Use plain single-line text (no HTML or control characters).");
      return;
    }
    var payload = { name: name };
    if (relation) payload.relation = relation;
    if (born) payload.born = born;
    if (died) payload.died = died;
    if (residence) payload.residence = residence;
    if (note) payload.note = note;
    if (sourceId) payload.sourceId = sourceId;
    if (saveResearchBlock("personProfile", q("ed-person-rb-id") ? q("ed-person-rb-id").value : "", payload)) closeDlg(dlg);
  }
  function actPerson() { openPersonDialog(null); }

  function tlAddRow(event) {
    var box = q("ed-tl-rows");
    if (!box) return;
    event = event || {};
    var row = document.createElement("div");
    row.className = "ed-rb-row tl-row";
    row.appendChild(rbInput("tl-date", "Date", 40, event.date));
    row.appendChild(rbInput("tl-text", "Event", 200, event.text));
    row.appendChild(rbRemoveRowButton("tl-remove-event"));
    box.appendChild(row);
  }
  function actTlAddEvent() {
    var box = q("ed-tl-rows");
    if (box && box.querySelectorAll(".tl-row").length >= 20) {
      dlgError(q("ed-dlg-timeline"), "A timeline can have at most 20 events.");
      return;
    }
    tlAddRow(null);
  }
  function actTlRemoveEvent(el) {
    var row = el.parentNode;
    if (row && row.parentNode) row.parentNode.removeChild(row);
  }
  function openTimelineDialog(existing) {
    var dlg = q("ed-dlg-timeline");
    var payload = existing ? existing.payload : null;
    if (q("ed-tl-rb-id")) q("ed-tl-rb-id").value = existing ? existing.rbId : "";
    if (q("ed-tl-title")) q("ed-tl-title").value = payload && payload.title ? payload.title : "";
    var box = q("ed-tl-rows");
    if (box) clearEl(box);
    var events = payload && payload.events && payload.events.length ? payload.events : [{ date: "", text: "" }];
    for (var i = 0; i < events.length; i++) tlAddRow(events[i]);
    openDlg(dlg, true);
  }
  function actTimelineSave() {
    var dlg = q("ed-dlg-timeline");
    var title = q("ed-tl-title") ? q("ed-tl-title").value.trim() : "";
    if (title.length > 120) { dlgError(dlg, "The title is too long (max 120 characters)."); return; }
    var box = q("ed-tl-rows");
    var rows = box ? box.querySelectorAll(".tl-row") : [];
    if (!rows.length) { dlgError(dlg, "Add at least one event."); return; }
    if (rows.length > 20) { dlgError(dlg, "A timeline can have at most 20 events."); return; }
    var events = [];
    var texts = [title];
    for (var i = 0; i < rows.length; i++) {
      var date = rows[i].querySelector(".tl-date").value.trim();
      var text = rows[i].querySelector(".tl-text").value.trim();
      if (!date) { dlgError(dlg, "Give every event a date."); return; }
      if (!text) { dlgError(dlg, "Give every event a description."); return; }
      if (date.length > 40) { dlgError(dlg, "A date is too long (max 40 characters)."); return; }
      if (text.length > 200) { dlgError(dlg, "An event description is too long (max 200 characters)."); return; }
      texts.push(date);
      texts.push(text);
      events.push({ date: date, text: text });
    }
    if (rbTextUnsafe(texts)) { dlgError(dlg, "Use plain single-line text (no HTML or control characters)."); return; }
    var payload = { title: title, events: events };
    if (saveResearchBlock("timeline", q("ed-tl-rb-id") ? q("ed-tl-rb-id").value : "", payload)) closeDlg(dlg);
  }
  function actTimeline() { openTimelineDialog(null); }

  function researchHolder(el) {
    var node = el;
    while (node && node !== root) {
      if (node.nodeType === 1 && node.getAttribute && node.getAttribute("data-ed-research")) return node;
      node = node.parentNode;
    }
    return null;
  }
  function openResearchEditor(holder) {
    if (!holder) return;
    var type = holder.getAttribute("data-ed-research");
    var rbId = holder.getAttribute("data-ed-rb-id") || "";
    var payload = parseJson(holder.getAttribute("data-ed-payload") || "{}") || {};
    var existing = { rbId: rbId, payload: payload };
    if (type === "familyTree") openFamilyTreeDialog(existing);
    else if (type === "personProfile") openPersonDialog(existing);
    else if (type === "timeline") openTimelineDialog(existing);
  }
  function actEditResearch(el) { openResearchEditor(researchHolder(el)); }
  function actRemoveResearch(el) {
    var holder = researchHolder(el);
    if (holder && holder.parentNode) {
      holder.parentNode.removeChild(holder);
      markDirty();
      updateWords();
      announce("Research block removed.");
    }
  }

  /* ---- Phase 6: Collections link-outs + Parish metadata/Discover helper ---- */
  function actOpenCollections(el, event) {
    var href = el && el.getAttribute ? el.getAttribute("href") : "";
    if (!href) return;
    if (event && event.preventDefault) event.preventDefault();
    var win = window.open(href, "_blank", "noopener,noreferrer");
    if (win && win.focus) { try { win.focus(); } catch (err) {} }
    var label = el.getAttribute("data-collection-label") || "Collections";
    announce("Opening " + label + " from Collections in a new tab.");
  }
  function parishRow(parent, label, value) {
    var row = document.createElement("div");
    row.className = "src parish-row";
    var main = document.createElement("div");
    var b = document.createElement("b");
    b.textContent = label;
    var span = document.createElement("span");
    span.textContent = value;
    main.appendChild(b);
    main.appendChild(span);
    row.appendChild(main);
    parent.appendChild(row);
  }
  function parishLink(parent, label, href) {
    var a = document.createElement("a");
    a.className = "panel-action parish-link";
    a.setAttribute("href", href);
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", "noopener noreferrer");
    a.textContent = label;
    parent.appendChild(a);
  }
  function actParish() {
    var meta = q("ed-parish-meta");
    var links = q("ed-parish-links");
    var topics = [];
    for (var i = 0; i < state.facetIds.length; i++) {
      var fid = state.facetIds[i];
      var flabel = fid;
      for (var f = 0; f < state.facetOptions.length; f++) {
        if (state.facetOptions[f].id === fid) { flabel = state.facetOptions[f].label; break; }
      }
      if (topics.indexOf(flabel) === -1) topics.push(flabel);
    }
    if (meta) {
      clearEl(meta);
      parishRow(meta, "Title", state.title || "Untitled article");
      parishRow(meta, "Summary", state.summary || "No summary yet — add one in Discover & sharing.");
      parishRow(meta, "Topics", topics.length ? topics.join(", ") : "No topics chosen yet.");
      parishRow(meta, "Tags", state.tags.length ? state.tags.join(", ") : "No tags yet.");
    }
    if (links) {
      clearEl(links);
      parishLink(links, "Open Discover research", "/community");
      var queries = [];
      for (var t = 0; t < state.tags.length && queries.length < 3; t++) {
        var qt = String(state.tags[t] || "").trim().slice(0, 100);
        if (qt && queries.indexOf(qt) === -1) queries.push(qt);
      }
      for (var p = 0; p < topics.length && queries.length < 3; p++) {
        var pt = String(topics[p] || "").trim().slice(0, 100);
        if (pt && queries.indexOf(pt) === -1) queries.push(pt);
      }
      for (var k = 0; k < queries.length; k++) {
        parishLink(links, "Discover: " + queries[k], "/community?q=" + encodeURIComponent(queries[k]));
      }
      parishLink(links, "Open Collections Maps", COLLECTIONS_MAPS_URL);
      parishLink(links, "Open Collections Wills records", COLLECTIONS_WILLS_URL);
    }
    openDlg(q("ed-dlg-parish"), false);
    announce("Parish research: article metadata and Discover filters.");
  }

  /* ---- the K inventory: every data-act renderEditorMain emits ---- */
  var ACTS = {
    /* OWNER review strip (V50-04 fix round 1) — real routes, If-Match CAS */
    "owner-approve": actOwnerApprove,
    "owner-publish": actOwnerPublish,
    "save-now": actSaveNow,
    "back-to-research": actBackToResearch,
    "undo": actUndo,
    "redo": actRedo,
    "bold": actBold,
    "italic": actItalic,
    "underline": actUnderline,
    "strike": actStrike,
    "subscript": actSubscript,
    "superscript": actSuperscript,
    "paste": actPaste,
    "cut": actCut,
    "copy": actCopy,
    "font-family": applyFontFamily,
    "font-size": applyFontSize,
    "font-color": actFontColor,
    "highlight": actHighlight,
    "color-apply": actColorApply,
    "highlight-apply": actHighlightApply,
    "align-left": actAlignLeft,
    "align-center": actAlignCenter,
    "align-right": actAlignRight,
    "align-justify": actAlignJustify,
    "indent": actIndent,
    "outdent": actOutdent,
    "line-spacing": applyLineHeight,
    "list-bullet": actListBullet,
    "list-number": actListNumber,
    "block-quote": actQuoteToggle,
    "block-normal": actBlockNormal,
    "block-h1": actBlockH1,
    "block-h2": actBlockH2,
    "find": actFind,
    "find-next": actFindNext,
    "find-clear": actFindClear,
    "find-replace": actFindReplace,
    "find-replace-all": actFindReplaceAll,
    "check": actCheck,
    "checklist": actCheck,
    "accessibility": actCheck,
    "seo-check": actSeoCheck,
    "seo-run": actSeoRun,
    "export": actExport,
    "export-html": actExportHtml,
    "export-md": actExportMd,
    "export-print-view": actExportPrintView,
    "share-preview": actSharePreview,
    "share-settings": actShareSettings,
    "web-layout": actWebLayout,
    "print-layout": actPrintLayout,
    "pv-desktop": actPvDesktop,
    "pv-tablet": actPvTablet,
    "pv-mobile": actPvMobile,
    "pv-width-reading": actPvWidthReading,
    "pv-width-wide": actPvWidthWide,
    "pv-width-full": actPvWidthFull,
    "pv-print": actPvPrint,
    "pv-export": actPvExport,
    "pv-refresh": actPvRefresh,
    "pv-close": actPvClose,
    "pv-do-print": actPvDoPrint,
    "pictures": actPictures,
    "insert-quote": actInsertQuote,
    "insert-link": actInsertLink,
    "link-apply": actLinkApply,
    "link-remove": actLinkRemove,
    "theme-editorial": actThemeEditorial,
    "theme-modern": actThemeModern,
    "theme-archive": actThemeArchive,
    "colour-burgundy": actColourBurgundy,
    "colour-ink": actColourInk,
    "colour-green": actColourGreen,
    "colour-blue": actColourBlue,
    "colour-ochre": actColourOchre,
    "table": actTable,
    "wrap-text": toggleFigureWrap,
    "caption-save": actCaptionSave,
    "ctx-figure-left": actFigureLeftExplicit,
    "ctx-figure-right": actFigureRightExplicit,
    "ctx-figure-full": actFigureFullExplicit,
    "ctx-figure-wrap": toggleFigureWrap,
    "ctx-figure-small": actFigureSmall,
    "ctx-figure-medium": actFigureMedium,
    "ctx-figure-large": actFigureLarge,
    "ctx-figure-caption": actFigureCaption,
    "ctx-table-row-add": actTableAddRow,
    "ctx-table-row-delete": actTableDeleteRow,
    "ctx-table-col-add": actTableAddCol,
    "ctx-table-col-delete": actTableDeleteCol,
    "ctx-table-header": actTableToggleHeader,
    "ctx-table-caption": actTableCaption,
    "ctx-table-align-left": actTableAlignLeft,
    "ctx-table-align-center": actTableAlignCenter,
    "ctx-table-align-full": actTableAlignFull,
    "ctx-table-delete": actTableDelete,
    "ctx-table-template-standard": actTableTemplateStandard,
    "ctx-table-template-matrix": actTableTemplateMatrix,
    "ctx-table-template-comparison": actTableTemplateComparison,
    "cover-image": actCoverImage,
    "cover-set": actCoverSet,
    "card-preview": actCardPreview,
    "discover-card": actCardPreview,
    "figure-left": actFigureLeft,
    "figure-full": actFigureFull,
    "reader-view": actReaderView,
    "reading": actReaderView,
    "width-reading": actWidthReading,
    "width-wide": actWidthWide,
    "width-full": actWidthFull,
    "preview-desktop": actPreviewDesktop,
    "preview-tablet": actPreviewTablet,
    "preview-mobile": actPreviewMobile,
    "focus-mode": actFocusMode,
    "actual-size": actActualSize,
    "fit-width": actFitWidth,
    "panel-toggle": actPanelToggle,
    "insert-citation": actInsertCitation,
    "cite-insert": actCiteInsert,
    "cite-source": actCiteSource,
    "find-source": actFindSource,
    "add-source": actAddSource,
    "edit-source": actEditSource,
    "remove-source": actRemoveSource,
    "source-save": actSourceSave,
    "citation-style": actCitationStyle,
    "citation-numbering": actCitationNumbering,
    "bibliography": actBibliography,
    "footnote": actFootnote,
    "add-note": actAddNote,
    "edit-note": actEditNote,
    "remove-note": actRemoveNote,
    "note-save": actNoteSave,
    "archive-ref": actArchiveRef,
    "archive-add": actArchiveAdd,
    "verify-links": actVerifyLinks,
    "verify-run": actVerifyRun,
    "family-tree": actFamilyTree,
    "timeline": actTimeline,
    "person": actPerson,
    "edit-research": actEditResearch,
    "remove-research": actRemoveResearch,
    "ft-add-person": actFtAddPerson,
    "ft-remove-person": actFtRemovePerson,
    "family-tree-save": actFamilyTreeSave,
    "person-save": actPersonSave,
    "tl-add-event": actTlAddEvent,
    "tl-remove-event": actTlRemoveEvent,
    "timeline-save": actTimelineSave,
    "spelling": actSpelling,
    "outline": actOutline,
    "sources-panel": actSourcesPanel,
    "zoom-100": actZoom100,
    "zoom-in": actZoomIn,
    "zoom-out": actZoomOut,
    "define-term": actDefineTerm,
    "term-save": actTermSave,
    "image-licence": actImageLicence,
    "image-save": actImageSave,
    "add-topic": actAddTopic,
    "topics-save": actTopicsSave,
    "share": actShare,
    "share-add": actShareAdd,
    "share-remove": actShareRemove,
    "publish": actPublish,
    "audience-save": actAudienceSave,
    "audience-cancel": actAudienceCancel,
    "overflow": actOverflow,
    "dlg-close": actDlgClose,
    "conflict-reload": actConflictReload,
    "conflict-copy": actConflictCopy,
    /* Ribbon controls restored from the mockup whose behaviour is not built
       yet (data-soon="true"): visible, focusable, and honest about it — they
       answer SOON_TEXT instead of sitting dead or faking a result. The full
       per-button list is evidence/button-inventory.md. */
    "documents": actOpenCollections,
    "map": actOpenCollections,
    "parish": actParish,
    "historic-map": actOpenCollections,
    "place": actSoon,
    "margins": actSoon,
    "columns": actSoon,
    "page-size": actSoon,
    "record-image": actSoon,
    "readability": actSoon,
    "comments": collabActComments,
    "suggesting": collabActSuggesting,
    "accept-changes": collabActAcceptChanges,
    "versions": collabActVersions,
    "compare": collabActCompare,
    "comment-add": collabActCommentAdd,
    "comment-reply": collabActCommentReply,
    "comment-reply-cancel": collabActCommentReplyCancel,
    "comment-reply-submit": collabActCommentReplySubmit,
    "comment-resolve": collabActCommentResolve,
    "comment-delete": collabActCommentDelete,
    "comment-jump": collabActCommentJump,
    "suggest-insert": collabActSuggestInsert,
    "suggest-delete": collabActSuggestDelete,
    "suggest-replace": collabActSuggestReplace,
    "suggestion-accept": collabActSuggestionAccept,
    "suggestion-reject": collabActSuggestionReject,
    "version-save": collabActVersionSave,
    "version-open": collabActVersionOpen,
    "version-restore": collabActVersionRestore,
    "compare-run": collabActCompareRun,
    "fit-page": actSoon,
    "date-check": actSoon,
    "duplicate-check": actSoon,
  };

  /* ---- one delegated click router (tabs, data-act, visibility, disabled D) ---- */
  function onClick(event) {
    var tab = findAttr(event.target, "data-tab", root);
    if (tab) {
      selectTab(tab.getAttribute("data-tab"), false);
      return;
    }
    var actEl = findAttr(event.target, "data-act", root);
    if (actEl) {
      if (actEl.getAttribute("aria-disabled") === "true") {
        event.preventDefault();
        return;
      }
      if (actEl.tagName === "SELECT") return;
      var act = actEl.getAttribute("data-act");
      var handler = ACTS[act];
      if (handler) {
        closeOverflow();
        handler(actEl, event);
      }
      return;
    }
    var vis = findAttr(event.target, "data-vis", root);
    if (vis) {
      requestVisibility(vis.getAttribute("data-vis"));
      return;
    }
  }

  /* ---- boot ---- */
  function onRootMouseDown(event) {
    var actEl = findAttr(event.target, "data-act", root);
    if (!actEl) return;
    var p = actEl;
    while (p && p !== root) {
      if (p.nodeType === 1 && p.tagName === "DIALOG") return;
      p = p.parentNode;
    }
    if (actEl.tagName === "SELECT") { rememberSelection(); return; }
    if (event.preventDefault) event.preventDefault();
  }
  function init() {
    collectTabs();
    root.addEventListener("click", onClick);
    root.addEventListener("mousedown", onRootMouseDown);
    var tabsBar = q("ed-tabs");
    if (tabsBar) tabsBar.addEventListener("keydown", onTabKey);
    if (docEl) {
      docEl.addEventListener("input", onDocInput);
      docEl.addEventListener("click", onDocClick);
    }
    wireInputs();
    document.addEventListener("selectionchange", onSelectionChange);
    window.addEventListener("pagehide", flushKeepalive);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) flushKeepalive();
    });
    document.addEventListener("keydown", function (event) {
      var key = event.key;
      if ((event.ctrlKey || event.metaKey) && (key === "s" || key === "S")) {
        event.preventDefault();
        manualSave();
        return;
      }
      if (key === "Escape" && focusOn) { toggleFocusMode(); return; }
      if (key === "Escape" && previewOpen) {
        var openDialog = root.querySelector("dialog[open]");
        if (!openDialog) closeArticlePreview();
        return;
      }
      if (key === "Escape") closeOverflow();
    });
    document.addEventListener("click", function (event) {
      var menu = q("ed-overflow-menu");
      var btn = root.querySelector(".ed-overflow");
      if (!menu || menu.hasAttribute("hidden")) return;
      if (menu.contains(event.target) || (btn && btn.contains(event.target))) return;
      closeOverflow();
    });
    decorateTooltips(root);
    watchTooltips();
    window.setInterval(updateSavedText, SAVED_TICK_MS);
    setSaveState(state.saveState || "saved");
    applyDocChrome();
    updateContextToolbar();
    var seoDataEl = q("ed-seo-data");
    if (seoDataEl) {
      var initialSeo = parseJson(seoDataEl.textContent || "");
      if (initialSeo) state.publishing = { seo: initialSeo };
    }
    renderSeoReport(state.publishing && state.publishing.seo ? state.publishing.seo : null, true);
    ownerReviewOpen = state.viewerRole === "OWNER" &&
      (state.status === "PENDING_REVIEW" || state.hasPendingRevision === true) &&
      state.status !== "ARCHIVED";
    syncOwnerActions();
    updateWords();
    updateCounters();
    updateDek();
    updateWorkspaceLabel();
    refreshShareList();
    collabInit();
    refreshCitationStyleUi();
    refreshSourcesPanel();
    refreshNotes();
    loadEngine();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
`;

export const EDITOR_SCRIPT_HASH = "hMXiPp/cqRwPnjX3OjbiS/3m3PtSdiBvMsNdzUOYoLE=";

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
export const EDITOR_SCRIPT = `(function () {
  "use strict";

  /* ---- constants (named; the test pins them) ---- */
  var DEBOUNCE_MS = 1500;
  var MIN_GAP_MS = 2000;
  var RETRY_ERROR_MS = 5000;
  var SAVED_TICK_MS = 60000;
  var FLASH_MS = 1200;
  var MAX_MEDIA_BYTES = 10485760;
  var API = "/api/editor/articles/";
  var MEDIA_API = "/api/editor/media";
  var RESEARCH_HREF = "/wall";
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
  var SOON_TEXT = "This feature will be completed in the next step.";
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

  var docEl = q("ed-doc");
  var savedEl = q("ed-saved");
  var savedTextEl = q("ed-saved-text");
  var autosaveEl = q("ed-autosave");
  var wordsEl = q("ed-words");
  var minutesEl = q("ed-minutes");
  var liveEl = q("ed-live");
  var fileInput = q("ed-file");
  var conflictEl = q("ed-conflict");
  var conflictTextEl = q("ed-conflict-text");

  var editor = null;
  var savedRange = null;
  var currentFigure = null;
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
  var ICON_TRASH = "M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6";
  var ICON_EDIT = "M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z";
  var ICON_PLUS = "M12 5v14M5 12h14";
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
    if (minutesEl) minutesEl.textContent = String(minutes);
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
        docEl.addEventListener("input", onDocInput);
        docEl.addEventListener("click", onDocClick);
      }
      if (editor && editor.events) editor.events.on("change", onDocInput);
      updateWords();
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
    announce(back ? "Undone." : "Redone.");
  }

  /* ---- document DOM -> canonical JSON (design §Data) ---- */
  function copyStyle(style) {
    return { marks: style.marks.slice(0), link: style.link, termId: style.termId };
  }
  function collectInline(node, style, out) {
    var child = node.firstChild;
    while (child) {
      if (child.nodeType === 3) {
        var text = child.nodeValue;
        if (text) out.push({ text: text, marks: style.marks.slice(0), link: style.link, termId: style.termId });
      } else if (child.nodeType === 1) {
        var tag = child.tagName;
        if (tag === "SUP" && child.getAttribute("data-ed-cite")) {
          var citeId = child.getAttribute("data-ed-cite");
          if (out.length) out[out.length - 1].citationId = citeId;
          else out.push({ text: "", marks: [], link: null, termId: null, citationId: citeId });
        } else if (tag === "BR") {
          /* an empty line carries no run */
        } else if (tag === "STRONG" || tag === "B") {
          var stB = copyStyle(style);
          if (stB.marks.indexOf("bold") === -1) stB.marks.push("bold");
          collectInline(child, stB, out);
        } else if (tag === "EM" || tag === "I") {
          var stI = copyStyle(style);
          if (stI.marks.indexOf("italic") === -1) stI.marks.push("italic");
          collectInline(child, stI, out);
        } else if (tag === "U") {
          var stU = copyStyle(style);
          if (stU.marks.indexOf("underline") === -1) stU.marks.push("underline");
          collectInline(child, stU, out);
        } else if (tag === "S" || tag === "STRIKE" || tag === "DEL") {
          var stS = copyStyle(style);
          if (stS.marks.indexOf("strike") === -1) stS.marks.push("strike");
          collectInline(child, stS, out);
        } else if (tag === "A") {
          var href = child.getAttribute("href") || "";
          var stA = copyStyle(style);
          if (href.indexOf("https://") === 0) stA.link = href;
          collectInline(child, stA, out);
        } else if (tag === "SPAN" && child.getAttribute("data-ed-term")) {
          var stT = copyStyle(style);
          stT.termId = child.getAttribute("data-ed-term");
          collectInline(child, stT, out);
        } else if (child.getAttribute("data-jodit-placeholder")) {
          /* engine placeholder, never content */
        } else {
          collectInline(child, style, out);
        }
      }
      child = child.nextSibling;
    }
  }
  function runsOf(el) {
    var raw = [];
    collectInline(el, { marks: [], link: null, termId: null }, raw);
    var runs = [];
    for (var i = 0; i < raw.length; i++) {
      var r = raw[i];
      if (!r.text && !r.citationId) continue;
      var run = { text: r.text };
      if (r.marks && r.marks.length) run.marks = r.marks;
      if (r.link) run.link = r.link;
      if (r.termId) run.termId = r.termId;
      if (r.citationId) run.citationId = r.citationId;
      runs.push(run);
    }
    if (!runs.length) runs.push({ text: "" });
    return runs;
  }
  function eachBlock(parent, visit) {
    var el = parent.firstChild;
    while (el) {
      var next = el.nextSibling;
      if (el.nodeType === 1) {
        var tag = el.tagName;
        if (tag === "P" || tag === "H1" || tag === "H2" || tag === "BLOCKQUOTE" ||
            tag === "UL" || tag === "OL" || tag === "FIGURE") {
          visit(el);
        } else if (el.getAttribute("data-jodit-placeholder") || tag === "BR") {
          /* skip engine chrome */
        } else if (el.querySelector && el.querySelector("p,h1,h2,blockquote,ul,ol,figure")) {
          eachBlock(el, visit);
        } else {
          visit(el);
        }
      }
      el = next;
    }
  }
  function serializeDocument() {
    var blocks = [];
    if (docEl) {
      eachBlock(docEl, function (el) {
        var tag = el.tagName;
        if (tag === "FIGURE") {
          var mediaId = el.getAttribute("data-ed-media");
          if (!mediaId) return;
          var capEl = el.querySelector("figcaption");
          blocks.push({
            type: "figure",
            mediaId: mediaId,
            caption: capEl ? capEl.textContent : "",
            alignment: el.getAttribute("data-ed-align") || "right"
          });
          return;
        }
        if (tag === "UL" || tag === "OL") {
          var itemRuns = [];
          var li = el.firstElementChild;
          while (li) {
            if (li.tagName === "LI") itemRuns.push(runsOf(li));
            li = li.nextElementSibling;
          }
          if (itemRuns.length) {
            blocks.push({ type: tag === "UL" ? "bulletList" : "numberList", items: itemRuns });
          }
          return;
        }
        var type = "paragraph";
        if (tag === "H1") type = "heading1";
        else if (tag === "H2") type = "heading2";
        else if (tag === "BLOCKQUOTE") type = "quote";
        blocks.push({ type: type, runs: runsOf(el) });
      });
    }
    if (!blocks.length) blocks.push({ type: "paragraph", runs: [{ text: "" }] });
    return { schemaVersion: 1, blocks: blocks };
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
        sup.textContent = "[" + (order[run.citationId] || 0) + "]";
        holder.appendChild(sup);
      }
      frag.appendChild(holder);
    }
    if (!frag.firstChild) frag.appendChild(document.createElement("br"));
    return frag;
  }
  function buildFigure(mediaId, caption, align) {
    var fig = document.createElement("figure");
    fig.className = "ed-figure";
    fig.setAttribute("data-ed-media", mediaId);
    fig.setAttribute("data-ed-align", align || "right");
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
      if (block.type === "figure") {
        docEl.appendChild(buildFigure(block.mediaId, block.caption, block.alignment));
        continue;
      }
      var el = null;
      if (block.type === "heading1") el = document.createElement("h1");
      else if (block.type === "heading2") el = document.createElement("h2");
      else if (block.type === "quote") el = document.createElement("blockquote");
      else if (block.type === "bulletList") el = document.createElement("ul");
      else if (block.type === "numberList") el = document.createElement("ol");
      else el = document.createElement("p");
      if (el.tagName === "UL" || el.tagName === "OL") {
        /* canonical list shape is items: Run[][] (D1) — one LI per item */
        var items = block.items || [];
        for (var j = 0; j < items.length; j++) {
          var li = document.createElement("li");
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
  function refreshCitations() {
    if (!docEl) return;
    var order = citationOrderMap();
    var sups = docEl.querySelectorAll("sup[data-ed-cite]");
    for (var i = 0; i < sups.length; i++) {
      var id = sups[i].getAttribute("data-ed-cite");
      sups[i].textContent = "[" + (order[id] || 0) + "]";
    }
    var ids = [];
    for (var key in order) {
      if (order.hasOwnProperty(key)) ids.push(key);
    }
    ids.sort(function (a, b) { return order[a] - order[b]; });
    var bib = q("ed-bibliography");
    if (!ids.length) {
      if (bib && bib.parentNode) bib.parentNode.removeChild(bib);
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
      if (page) page.appendChild(bib);
    }
    var list = q("ed-bibliography-list");
    if (!list) return;
    clearEl(list);
    for (var n = 0; n < ids.length; n++) {
      var source = null;
      for (var s = 0; s < state.sources.length; s++) {
        if (state.sources[s].id === ids[n]) { source = state.sources[s]; break; }
      }
      if (!source) continue;
      var li = document.createElement("li");
      li.setAttribute("data-ed-bib", source.id);
      li.textContent = (source.citationText || "").trim() || source.label;
      list.appendChild(li);
    }
  }

  /* ---- right panel refreshers (built with DOM APIs, escaped by textContent) ---- */
  function refreshSourcesPanel() {
    var list = q("ed-source-list");
    if (!list) return;
    clearEl(list);
    if (!state.sources.length) {
      var empty = document.createElement("p");
      empty.className = "panel-empty";
      empty.id = "ed-source-empty";
      empty.textContent = "No sources yet — add one to cite it in the text.";
      list.appendChild(empty);
      return;
    }
    var order = citationOrderMap();
    for (var i = 0; i < state.sources.length; i++) {
      var source = state.sources[i];
      var row = document.createElement("div");
      row.className = "src";
      row.setAttribute("data-source-id", source.id);
      var main = document.createElement("div");
      var label = document.createElement("b");
      label.textContent = source.label;
      var detail = document.createElement("span");
      var text = (source.citationText || "").trim() || source.url || source.archiveRef || "";
      detail.textContent = text + " · " + (order[source.id] ? "cited [" + order[source.id] + "]" : "not cited yet");
      main.appendChild(label);
      main.appendChild(detail);
      var actions = document.createElement("div");
      actions.className = "src-actions";
      var edit = document.createElement("button");
      edit.type = "button";
      edit.className = "src-btn";
      edit.setAttribute("data-act", "edit-source");
      edit.setAttribute("data-source-id", source.id);
      edit.setAttribute("aria-label", "Edit source " + source.label);
      edit.setAttribute("title", "Edit source");
      edit.appendChild(svgIcon(ICON_EDIT));
      var remove = document.createElement("button");
      remove.type = "button";
      remove.className = "src-btn";
      remove.setAttribute("data-act", "remove-source");
      remove.setAttribute("data-source-id", source.id);
      remove.setAttribute("aria-label", "Remove source " + source.label);
      remove.setAttribute("title", "Remove source");
      remove.appendChild(svgIcon(ICON_TRASH));
      actions.appendChild(edit);
      actions.appendChild(remove);
      row.appendChild(main);
      row.appendChild(actions);
      list.appendChild(row);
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
  function renderVisState() {
    var box = q("ed-vis-state");
    if (!box) return;
    clearEl(box);
    var key = state.requestedVisibility + "|" + state.visibility;
    var text = VIS_TEXT[key] || "Currently " + state.visibility + " · requested " + state.requestedVisibility + ".";
    var mark = document.createElement("i");
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = state.requestedVisibility === state.visibility ? "✓" : "!";
    var span = document.createElement("span");
    span.textContent = text;
    box.appendChild(mark);
    box.appendChild(span);
  }
  function updateSegs() {
    var btns = root.querySelectorAll("[data-vis]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute("aria-pressed", btns[i].getAttribute("data-vis") === state.requestedVisibility ? "true" : "false");
    }
    root.setAttribute("data-requested-visibility", state.requestedVisibility);
    root.setAttribute("data-visibility", state.visibility);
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
    var dek = q("ed-dek");
    if (!dek) return;
    clearEl(dek);
    if (state.summary) {
      dek.appendChild(document.createTextNode(state.summary));
    } else {
      var hint = document.createElement("span");
      hint.className = "ed-dek-empty";
      hint.textContent = "Add a 40–300 character summary in Discover & sharing.";
      dek.appendChild(hint);
    }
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
  function payload() {
    return {
      title: state.title,
      summary: state.summary,
      seoDescription: state.seoDescription,
      document: serializeDocument(),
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
      body: JSON.stringify(payload()),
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
    state.requestedVisibility = data.requestedVisibility;
    state.visibility = data.visibility;
    state.status = data.status;
    state.byline = data.byline || state.byline;
    root.setAttribute("data-version", String(state.version));
    var titleInput = q("ed-title");
    if (titleInput) titleInput.value = state.title;
    var h1 = q("ed-h1");
    if (h1) h1.textContent = state.title || "Untitled article";
    var summaryEl = q("ed-summary");
    if (summaryEl) summaryEl.value = state.summary;
    var seoEl = q("ed-seo");
    if (seoEl) seoEl.value = state.seoDescription;
    renderBlocks(data.document);
    refreshCitations();
    refreshSourcesPanel();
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
    if (dlg.showModal) dlg.showModal();
    else dlg.setAttribute("open", "");
    var first = dlg.querySelector("input:not([type=hidden]):not([type=radio]):not([type=checkbox]), textarea, select");
    if (first && first.focus) first.focus();
  }
  function closeDlg(dlg) {
    if (!dlg) return;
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
  function openShareDialog() {
    refreshShareList();
    var input = q("ed-share-recipient");
    if (input) input.value = "";
    openDlg(q("ed-dlg-share"), false);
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
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute("aria-pressed", on ? "true" : "false");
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
          currentFigure = null;
          openTermDialog(walk.getAttribute("data-ed-term"));
          return;
        }
        if (walk.tagName === "FIGURE") {
          var figs = docEl.querySelectorAll("figure");
          for (var i = 0; i < figs.length; i++) removeClass(figs[i], "is-sel");
          addClass(walk, "is-sel");
          currentFigure = walk;
          return;
        }
      }
      walk = walk.parentNode;
    }
    currentFigure = null;
    var all = docEl.querySelectorAll("figure");
    for (var j = 0; j < all.length; j++) removeClass(all[j], "is-sel");
  }
  function wireInputs() {
    var titleInput = q("ed-title");
    if (titleInput) {
      titleInput.addEventListener("input", function () {
        state.title = titleInput.value;
        var h1 = q("ed-h1");
        if (h1) h1.textContent = state.title || "Untitled article";
        markDirty();
        updateDiscover();
      });
    }
    var summaryEl = q("ed-summary");
    if (summaryEl) {
      summaryEl.addEventListener("input", function () {
        state.summary = summaryEl.value;
        setCounter(q("ed-summary-count"), state.summary, 40, 300);
        updateDek();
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
  }
  function onSelectionChange() {
    if (!selectionInDoc()) return;
    var pairs = [["bold", "bold"], ["italic", "italic"], ["underline", "underline"], ["strike", "strike"]];
    for (var i = 0; i < pairs.length; i++) {
      var on = false;
      try { on = document.queryCommandState(pairs[i][1]); } catch (err) { on = false; }
      var btns = root.querySelectorAll('[data-act="' + pairs[i][0] + '"]');
      for (var b = 0; b < btns.length; b++) btns[b].setAttribute("aria-pressed", on ? "true" : "false");
    }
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
  function actBold() { exec("bold"); onDocInput(); }
  function actItalic() { exec("italic"); onDocInput(); }
  function actUnderline() { exec("underline"); onDocInput(); }
  function actStrike() { exec("strikeThrough"); onDocInput(); }
  function actListBullet() { exec("insertUnorderedList"); onDocInput(); }
  function actListNumber() { exec("insertOrderedList"); onDocInput(); }
  function actQuoteToggle() {
    formatBlock(inTag("BLOCKQUOTE") ? "p" : "blockquote");
    onDocInput();
  }
  function actBlockNormal() { formatBlock("p"); onDocInput(); }
  function actBlockH1() { formatBlock("h1"); onDocInput(); }
  function actBlockH2() { formatBlock("h2"); onDocInput(); }
  function actFind() {
    var input = q("ed-find-q");
    if (input) input.value = "";
    openDlg(q("ed-dlg-find"), false);
  }
  function actFindNext() {
    var dlg = q("ed-dlg-find");
    var input = q("ed-find-q");
    var query = input ? input.value : "";
    if (!query) { dlgError(dlg, "Type something to find."); return; }
    if (typeof window.find !== "function") {
      dlgError(dlg, "This browser has no built-in find — use the browser find bar.");
      return;
    }
    var found = window.find(query, false, false, true, false, true, false);
    if (!found) dlgError(dlg, "Not found in this article.");
    else clearDlgError(dlg);
  }
  function actCheck() { openChecklistPanel(null); }
  function actCheckQuality() { openChecklistPanel("ed-card-quality"); }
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
    if (!restoreRange()) {
      dlgError(dlg, "Select the text you want to link.");
      return;
    }
    if (!selectionInDoc() || selectionInDoc().collapsed) {
      dlgError(dlg, "Select the text you want to link.");
      return;
    }
    exec("createLink", url);
    onDocInput();
    closeDlg(dlg);
  }
  function actLinkRemove() {
    var dlg = q("ed-dlg-link");
    if (restoreRange()) {
      exec("unlink");
      onDocInput();
    }
    closeDlg(dlg);
  }
  function actThemeEditorial() {
    announce("The Editorial theme is fixed in this release.");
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
  function actFigureAlign(mode) {
    if (!currentFigure || !docEl.contains(currentFigure)) {
      announce("Select an image in the article first.");
      return;
    }
    var align = mode;
    if (mode === "left" || mode === "right") {
      align = currentFigure.getAttribute("data-ed-align") === "left" ? "right" : "left";
    }
    currentFigure.setAttribute("data-ed-align", align);
    markDirty();
    announce("Image aligned " + align + ".");
  }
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
    sup.textContent = "[0]";
    range.collapse(false);
    range.insertNode(sup);
    refreshCitations();
    onDocInput();
    closeDlg(dlg);
    announce("Citation inserted.");
  }
  function actFindSource() { openSourceDialog(null); }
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
  function actRemoveSource(el) {
    var id = el.getAttribute("data-source-id");
    var kept = [];
    for (var i = 0; i < state.sources.length; i++) {
      if (state.sources[i].id !== id) kept.push(state.sources[i]);
    }
    state.sources = kept;
    if (docEl) {
      var sups = docEl.querySelectorAll("sup[data-ed-cite]");
      for (var s = 0; s < sups.length; s++) {
        if (sups[s].getAttribute("data-ed-cite") === id && sups[s].parentNode) {
          sups[s].parentNode.removeChild(sups[s]);
        }
      }
    }
    refreshCitations();
    refreshSourcesPanel();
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
    "list-bullet": actListBullet,
    "list-number": actListNumber,
    "block-quote": actQuoteToggle,
    "block-normal": actBlockNormal,
    "block-h1": actBlockH1,
    "block-h2": actBlockH2,
    "find": actFind,
    "find-next": actFindNext,
    "check": actCheck,
    "checklist": actCheck,
    "accessibility": actCheck,
    "seo-check": actCheckQuality,
    "pictures": actPictures,
    "insert-quote": actInsertQuote,
    "insert-link": actInsertLink,
    "link-apply": actLinkApply,
    "link-remove": actLinkRemove,
    "theme-editorial": actThemeEditorial,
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
    "find-source": actFindSource,
    "add-source": actAddSource,
    "edit-source": actEditSource,
    "remove-source": actRemoveSource,
    "source-save": actSourceSave,
    "bibliography": actBibliography,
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
    "overflow": actOverflow,
    "dlg-close": actDlgClose,
    "conflict-reload": actConflictReload,
    "conflict-copy": actConflictCopy,
    /* Ribbon controls restored from the mockup whose behaviour is not built
       yet (data-soon="true"): visible, focusable, and honest about it — they
       answer SOON_TEXT instead of sitting dead or faking a result. The full
       per-button list is evidence/button-inventory.md. */
    "paste": actSoon,
    "cut": actSoon,
    "copy": actSoon,
    "font-family": actSoon,
    "font-size": actSoon,
    "subscript": actSoon,
    "superscript": actSoon,
    "font-color": actSoon,
    "highlight": actSoon,
    "align-left": actSoon,
    "align-center": actSoon,
    "align-right": actSoon,
    "align-justify": actSoon,
    "outdent": actSoon,
    "indent": actSoon,
    "line-spacing": actSoon,
    "documents": actSoon,
    "map": actSoon,
    "family-tree": actSoon,
    "timeline": actSoon,
    "place": actSoon,
    "table": actSoon,
    "footnote": actSoon,
    "ai-assist": actSoon,
    "dictate": actSoon,
    "theme-modern": actSoon,
    "theme-archive": actSoon,
    "colour-burgundy": actSoon,
    "colour-ink": actSoon,
    "colour-green": actSoon,
    "colour-blue": actSoon,
    "colour-ochre": actSoon,
    "margins": actSoon,
    "columns": actSoon,
    "page-size": actSoon,
    "wrap-text": actSoon,
    "citation-style": actSoon,
    "citation-numbering": actSoon,
    "record-image": actSoon,
    "archive-ref": actSoon,
    "verify-links": actSoon,
    "readability": actSoon,
    "ai-review": actSoon,
    "comments": actSoon,
    "suggesting": actSoon,
    "accept-changes": actSoon,
    "versions": actSoon,
    "compare": actSoon,
    "print-layout": actSoon,
    "web-layout": actSoon,
    "fit-page": actSoon,
    "person": actSoon,
    "parish": actSoon,
    "date-check": actSoon,
    "historic-map": actSoon,
    "transcribe": actSoon,
    "summarise": actSoon,
    "fact-check": actSoon,
    "duplicate-check": actSoon,
    "share-preview": actSoon
  };

  function actFigureLeft() { actFigureAlign("left"); }
  function actFigureFull() { actFigureAlign("full"); }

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
  function init() {
    collectTabs();
    root.addEventListener("click", onClick);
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
      if (key === "Escape") closeOverflow();
    });
    document.addEventListener("click", function (event) {
      var menu = q("ed-overflow-menu");
      var btn = root.querySelector(".ed-overflow");
      if (!menu || menu.hasAttribute("hidden")) return;
      if (menu.contains(event.target) || (btn && btn.contains(event.target))) return;
      closeOverflow();
    });
    window.setInterval(updateSavedText, SAVED_TICK_MS);
    setSaveState(state.saveState || "saved");
    ownerReviewOpen = state.viewerRole === "OWNER" &&
      (state.status === "PENDING_REVIEW" || state.hasPendingRevision === true) &&
      state.status !== "ARCHIVED";
    syncOwnerActions();
    updateWords();
    updateCounters();
    updateDek();
    updateWorkspaceLabel();
    refreshShareList();
    loadEngine();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
`;

export const EDITOR_SCRIPT_HASH = "k1iggouhiEZzVB3xw4HRXMS4EP/tran6rc2ucC6BKFQ=";
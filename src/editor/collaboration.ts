/**
 * Phase 7 — Collaboration & Version History (platform UI).
 *
 * New responsibility module (the shared render.ts / editor-script.ts /
 * editor-css.ts files only import from here additively):
 *   - collaborationDialogsHtml(): the four real dialogs — Comments,
 *     Suggesting & changes, Version history, Compare. Every string below is a
 *     static label; all server data is inserted by the client script with
 *     textContent (never innerHTML).
 *   - collaborationPanelCard(): the right-panel Review card with open comment
 *     / pending suggestion counts.
 *   - COLLABORATION_CSS: scoped styles appended to EDITOR_CSS (every selector
 *     starts with `.ed-root`).
 *   - COLLABORATION_SCRIPT: ES5 client code injected inside EDITOR_SCRIPT's
 *     IIFE. Same hygiene rules as EDITOR_SCRIPT: no backslash, no backtick, no
 *     template placeholder in the shipped bytes; no innerHTML; same-origin
 *     fetch only; all dynamic text via textContent.
 *
 * Endpoints used (all proxied by the platform to the studio backend):
 *   GET/POST   /api/editor/articles/:id/comments
 *   POST       /api/editor/articles/:id/comments/:commentId/resolve
 *   DELETE     /api/editor/articles/:id/comments/:commentId
 *   GET/POST   /api/editor/articles/:id/suggestions
 *   POST       /api/editor/articles/:id/suggestions/:suggestionId/accept|reject
 *   GET/POST   /api/editor/articles/:id/versions
 *   GET        /api/editor/articles/:id/versions/:versionId
 *   POST       /api/editor/articles/:id/versions/:versionId/restore
 *   GET        /api/editor/articles/:id/compare?a=…&b=…
 */

export function collaborationPanelCard(): string {
  return `<div class="card" id="ed-card-collaboration">
   <h3>Review</h3>
   <p class="ed-collab-panel-line"><button type="button" class="panel-action" data-act="comments" title="Open comments"><span>Comments</span><span class="ed-collab-count" id="ed-collab-comment-count">–</span></button></p>
   <p class="ed-collab-panel-line"><button type="button" class="panel-action" data-act="accept-changes" title="Review suggested changes"><span>Changes</span><span class="ed-collab-count" id="ed-collab-suggestion-count">–</span></button></p>
   <p class="panel-empty ed-collab-panel-note">Comment on a selection, switch on Suggesting to propose edits, or open Versions to view, compare and restore saved snapshots.</p>
  </div>`;
}

export function collaborationDialogsHtml(): string {
  return `<dialog class="ed-dlg ed-collab-dlg" id="ed-dlg-comments" aria-labelledby="ed-dlg-comments-h">
 <h2 id="ed-dlg-comments-h">Comments</h2>
 <p class="ed-collab-hint">Comments stay attached to this article. Select text in the article before opening Comments to anchor a new comment to that selection.</p>
 <div class="ed-collab-anchor" id="ed-comment-anchor" hidden><span>Selection:</span> <b id="ed-comment-anchor-quote"></b></div>
 <div class="ed-collab-list" id="ed-comment-list" aria-live="polite"></div>
 <div class="field"><label for="ed-comment-body">Add a comment</label><textarea id="ed-comment-body" rows="3" maxlength="2000" placeholder="Write a comment for the author or reviewer"></textarea></div>
 <div class="ed-collab-reply" id="ed-comment-reply-form" hidden>
  <div class="ed-collab-reply-head"><b id="ed-comment-reply-who">Reply to thread</b><button type="button" class="ed-collab-action" data-act="comment-reply-cancel" title="Cancel the reply">Cancel reply</button></div>
  <div class="field"><label for="ed-comment-reply-body">Your reply</label><textarea id="ed-comment-reply-body" rows="2" maxlength="2000"></textarea></div>
  <div class="ed-collab-actions"><button type="button" class="panel-action ed-collab-action" data-act="comment-reply-submit" title="Post the reply">Post reply</button></div>
 </div>
 <p class="ed-dlg-error" id="ed-dlg-comments-error" role="alert" hidden></p>
 <div class="ed-dlg-actions"><button type="button" class="panel-action ed-collab-action" data-act="comment-add" title="Post a new comment">Post comment</button><button type="button" data-act="dlg-close" title="Close this dialog without saving">Close</button></div>
</dialog>
<dialog class="ed-dlg ed-collab-dlg" id="ed-dlg-changes" aria-labelledby="ed-dlg-changes-h">
 <h2 id="ed-dlg-changes-h">Suggesting &amp; changes</h2>
 <p class="ed-collab-hint">Suggesting mode records insertions, deletions and replacements as suggestions instead of editing the draft directly. Accepting a suggestion changes the working copy and saves it; rejecting leaves the draft untouched.</p>
 <div class="ed-collab-section">
  <h3>Propose a change</h3>
  <div class="ed-collab-anchor" id="ed-suggest-selection" hidden><span>Selected text:</span> <b id="ed-suggest-selection-quote"></b></div>
  <div class="field"><span class="field-label" id="ed-suggest-blocks-label">Or choose a paragraph to change as a whole</span><div class="ed-collab-blocks" id="ed-suggest-blocks" role="radiogroup" aria-labelledby="ed-suggest-blocks-label"></div></div>
  <div class="field"><label for="ed-suggest-text">Proposed text</label><textarea id="ed-suggest-text" rows="2" maxlength="2000" placeholder="Text to insert or to use as the replacement"></textarea></div>
  <div class="ed-collab-actions"><button type="button" class="panel-action ed-collab-action" data-act="suggest-replace" title="Suggest replacing the selected text">Suggest replacement</button><button type="button" class="panel-action ed-collab-action" data-act="suggest-delete" title="Suggest deleting the selected text">Suggest deletion</button><button type="button" class="panel-action ed-collab-action" data-act="suggest-insert" title="Suggest inserting the new text">Suggest insertion</button></div>
 </div>
 <div class="ed-collab-section">
  <h3>Suggestions</h3>
  <div class="ed-collab-list" id="ed-suggestion-list" aria-live="polite"></div>
 </div>
 <p class="ed-dlg-error" id="ed-dlg-changes-error" role="alert" hidden></p>
 <div class="ed-dlg-actions"><button type="button" data-act="dlg-close" title="Close this dialog without saving">Close</button></div>
</dialog>
<dialog class="ed-dlg ed-collab-dlg" id="ed-dlg-versions" aria-labelledby="ed-dlg-versions-h">
 <h2 id="ed-dlg-versions-h">Version history</h2>
 <p class="ed-collab-hint">Saved snapshots can be viewed, compared or restored into the working copy. Restoring first saves a backup snapshot of the current draft. Older revisions without a snapshot stay readable only.</p>
 <div class="ed-collab-save">
  <div class="field"><label for="ed-version-label">Snapshot label</label><input type="text" id="ed-version-label" maxlength="120" autocomplete="off" placeholder="e.g. Before restructuring"></div>
  <button type="button" class="panel-action ed-collab-action" data-act="version-save" title="Save a version snapshot">Save snapshot</button>
 </div>
 <div class="ed-collab-list" id="ed-version-list" aria-live="polite"></div>
 <div class="ed-collab-view" id="ed-version-view" hidden></div>
 <p class="ed-dlg-error" id="ed-dlg-versions-error" role="alert" hidden></p>
 <div class="ed-dlg-actions"><button type="button" data-act="dlg-close" title="Close this dialog without saving">Close</button></div>
</dialog>
<dialog class="ed-dlg ed-collab-dlg" id="ed-dlg-compare" aria-labelledby="ed-dlg-compare-h">
 <h2 id="ed-dlg-compare-h">Compare versions</h2>
 <p class="ed-collab-hint">Compare two saved versions, or a version against the current working copy. Removed lines are shown with a minus and added lines with a plus.</p>
 <div class="ed-collab-compare-pick">
  <div class="field"><label for="ed-compare-a">Base</label><select id="ed-compare-a" title="Choose the base version"></select></div>
  <div class="field"><label for="ed-compare-b">Compare with</label><select id="ed-compare-b" title="Choose the version to compare against"></select></div>
  <button type="button" class="panel-action ed-collab-action" data-act="compare-run" title="Compare the selected versions">Compare</button>
 </div>
 <div class="ed-collab-diff" id="ed-compare-result" aria-live="polite"></div>
 <p class="ed-dlg-error" id="ed-dlg-compare-error" role="alert" hidden></p>
 <div class="ed-dlg-actions"><button type="button" data-act="dlg-close" title="Close this dialog without saving">Close</button></div>
</dialog>`;
}

export const COLLABORATION_CSS = `
/* ---- Phase 7: collaboration & version history ---- */
.ed-root .ed-collab-dlg { width: min(680px, calc(100vw - 32px)); max-width: 680px; }
.ed-root .ed-collab-hint { font-size: 13px; line-height: 1.45; color: #5a5550; margin: 0 0 12px; }
.ed-root .ed-collab-section { border-top: 1px solid #e7e1d8; padding-top: 12px; margin-top: 12px; }
.ed-root .ed-collab-section h3 { font-size: 14px; margin: 0 0 8px; }
.ed-root .ed-collab-anchor { background: #f6f1e8; border-left: 3px solid #7a1f2b; padding: 6px 10px; margin: 0 0 10px; font-size: 13px; border-radius: 2px; overflow-wrap: anywhere; }
.ed-root .ed-collab-anchor span { color: #6a625a; margin-right: 6px; }
.ed-root .ed-collab-list { display: flex; flex-direction: column; gap: 10px; margin: 10px 0; max-height: 320px; overflow-y: auto; }
.ed-root .ed-comment { border: 1px solid #e7e1d8; border-radius: 4px; padding: 10px 12px; background: #fdfbf7; }
.ed-root .ed-comment.is-resolved { opacity: 0.78; background: #f4f4f1; }
.ed-root .ed-comment-reply { margin: 8px 0 0 18px; border-left: 3px solid #d8d0c4; background: #faf7f1; }
.ed-root .ed-comment-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 4px; }
.ed-root .ed-comment-body { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 14px; line-height: 1.5; }
.ed-root .ed-comment-quote { margin: 4px 0 6px; padding: 2px 0 2px 10px; border-left: 2px solid #b79b6c; font-style: italic; color: #5a5550; }
.ed-root .ed-comment-actions, .ed-root .ed-collab-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.ed-root .ed-collab-reply { border: 1px dashed #d8d0c4; border-radius: 4px; padding: 10px; margin: 8px 0; background: #fbf8f2; }
.ed-root .ed-collab-reply-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 6px; }
.ed-root .ed-collab-action { font: inherit; font-size: 13px; min-height: 34px; padding: 6px 12px; border: 1px solid #cfc6b8; border-radius: 4px; background: #fff; color: #2b2622; cursor: pointer; }
.ed-root .ed-collab-action:hover { background: #f6f1e8; }
.ed-root .ed-collab-action[disabled] { opacity: 0.55; cursor: not-allowed; }
.ed-root .ed-collab-action--primary { background: #7a1f2b; border-color: #7a1f2b; color: #fff; }
.ed-root .ed-collab-action--primary:hover { background: #641822; }
.ed-root .ed-collab-save { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px; margin-bottom: 10px; }
.ed-root .ed-collab-save .field { flex: 1 1 240px; margin: 0; }
.ed-root .ed-collab-blocks { display: flex; flex-direction: column; gap: 4px; max-height: 150px; overflow-y: auto; border: 1px solid #e7e1d8; border-radius: 4px; padding: 6px; }
.ed-root .ed-suggest-block { display: flex; gap: 8px; align-items: flex-start; font-size: 13px; line-height: 1.35; }
.ed-root .ed-suggest-block span { overflow-wrap: anywhere; }
.ed-root .ed-suggest-row, .ed-root .ed-version-row { border: 1px solid #e7e1d8; border-radius: 4px; padding: 8px 10px; background: #fdfbf7; display: flex; flex-direction: column; gap: 6px; }
.ed-root .ed-version-row { flex-direction: row; flex-wrap: wrap; align-items: center; justify-content: space-between; }
.ed-root .ed-version-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1 1 220px; }
.ed-root .ed-suggest-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.ed-root .ed-suggest-text { display: flex; flex-direction: column; gap: 4px; font-size: 14px; overflow-wrap: anywhere; }
.ed-root .ed-suggest-add { background: #e8f3e6; color: #1f4d1a; padding: 2px 6px; border-radius: 3px; white-space: pre-wrap; }
.ed-root .ed-suggest-del { background: #f8e4e4; color: #7a1f1f; text-decoration: line-through; padding: 2px 6px; border-radius: 3px; white-space: pre-wrap; }
.ed-root .ed-chip { display: inline-block; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; padding: 2px 7px; border-radius: 10px; background: #efe9de; color: #5a4a36; }
.ed-root .ed-chip--resolved { background: #e3efe3; color: #1f4d1a; }
.ed-root .ed-chip--readonly { background: #eee; color: #555; }
.ed-root .ed-chip--insert { background: #e8f3e6; color: #1f4d1a; }
.ed-root .ed-chip--delete { background: #f8e4e4; color: #7a1f1f; }
.ed-root .ed-chip--replace { background: #f6efd9; color: #6b4d12; }
.ed-root .ed-meta { font-size: 12px; color: #6a625a; }
.ed-root .ed-collab-view { border-top: 1px solid #e7e1d8; margin-top: 12px; padding-top: 10px; max-height: 280px; overflow-y: auto; }
.ed-root .ed-version-view-head { display: flex; flex-wrap: wrap; gap: 8px; align-items: baseline; margin-bottom: 6px; }
.ed-root .ed-version-note { font-size: 12px; color: #6a625a; margin: 0 0 8px; }
.ed-root .ed-version-view h3 { font-size: 17px; margin: 8px 0; }
.ed-root .ed-version-summary { font-style: italic; color: #5a5550; margin: 0 0 8px; }
.ed-root .ed-version-line { font-size: 14px; line-height: 1.5; margin: 0 0 6px; white-space: pre-wrap; }
.ed-root .ed-version-view h4 { font-size: 16px; margin: 10px 0 6px; }
.ed-root .ed-version-view h5 { font-size: 15px; margin: 8px 0 6px; }
.ed-root .ed-version-pre { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 13px; background: #faf7f1; padding: 8px; border-radius: 4px; }
.ed-root .ed-collab-compare-pick { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end; }
.ed-root .ed-collab-compare-pick .field { flex: 1 1 200px; margin: 0; }
.ed-root .ed-collab-diff { margin-top: 12px; max-height: 300px; overflow: auto; border: 1px solid #e7e1d8; border-radius: 4px; }
.ed-root .ed-diff-summary { position: sticky; top: 0; background: #f6f1e8; padding: 6px 10px; font-size: 12px; color: #5a4a36; border-bottom: 1px solid #e7e1d8; }
.ed-root .ed-diff-lines { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.5; }
.ed-root .ed-diff-line { padding: 1px 10px; white-space: pre-wrap; overflow-wrap: anywhere; }
.ed-root .ed-diff-added { background: #e8f3e6; color: #1f4d1a; }
.ed-root .ed-diff-removed { background: #f8e4e4; color: #7a1f1f; }
.ed-root .ed-diff-same { color: #3a3530; }
.ed-root .ed-collab-panel-line { margin: 0 0 6px; }
.ed-root .ed-collab-panel-line .panel-action { width: 100%; justify-content: space-between; }
.ed-root .ed-collab-count { font-weight: 600; color: #7a1f2b; }
.ed-root .ed-collab-panel-note { margin: 6px 0 0; }
.ed-root .ed-has-suggestion { box-shadow: inset 3px 0 0 #b7791f; padding-left: 8px; }
.ed-root .ed-has-comment { box-shadow: inset 3px 0 0 #2f6b8a; padding-left: 8px; }
.ed-root .ed-has-suggestion.ed-has-comment { box-shadow: inset 3px 0 0 #b7791f, inset 6px 0 0 #2f6b8a; padding-left: 10px; }
.ed-root[data-suggesting="true"] .ed-doc { background: #fbf8f2; outline: 2px dashed #b7791f; outline-offset: 4px; }
@media (max-width: 900px), (pointer: coarse) {
  .ed-root .ed-collab-action { min-height: 44px; }
  .ed-root .ed-collab-dlg { width: calc(100vw - 24px); }
}
`;

export const COLLABORATION_SCRIPT = `
  /* ---- Phase 7: collaboration & version history ---- */
  var collabComments = [];
  var collabSuggestions = [];
  var collabVersions = [];
  var collabCommentsCaps = { canEdit: false, canModerate: false };
  var collabSuggestCaps = { canEdit: false, canModerate: false };
  var collabVersionsCaps = { canEdit: false, canModerate: false };
  var collabReplyTo = null;
  var collabSelection = null;
  var collabSuggestingOn = false;
  var collabBusy = false;

  function collabMsg(data, fallback) {
    if (data && typeof data.message === "string" && data.message) return data.message;
    return fallback || "Something went wrong. Try again.";
  }
  function collabRetryMsg(r, fallback) {
    var wait = r && r.headers ? r.headers.get("Retry-After") : null;
    if (wait) return "Too many requests — try again in " + wait + " seconds.";
    return collabMsg(r ? r.data : null, fallback);
  }
  function collabSend(path, method, body, withIfMatch) {
    var headers = {};
    var opts = { method: method, credentials: "same-origin", headers: headers };
    if (withIfMatch) headers["If-Match"] = etag();
    if (body !== null && body !== undefined) {
      headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(body);
    }
    return fetch(API + state.articleId + path, opts).then(function (res) {
      return res.text().then(function (text) {
        return { status: res.status, data: parseJson(text), headers: res.headers };
      });
    }, function () {
      return { status: 0, data: null, headers: null };
    });
  }
  function collabRun(fn) {
    if (collabBusy) return;
    withSaved(function () {
      collabBusy = true;
      fn(function () { collabBusy = false; });
    });
  }
  function collabWhen(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return d.toLocaleString();
  }
  function collabEl(tag, className, text) {
    var e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined && text !== null) e.textContent = String(text);
    return e;
  }
  function collabButton(act, label, extraClass) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "ed-collab-action" + (extraClass ? " " + extraClass : "");
    b.setAttribute("data-act", act);
    b.setAttribute("title", (typeof TOOLTIPS !== "undefined" && TOOLTIPS[act]) ? TOOLTIPS[act] : label);
    b.textContent = label;
    return b;
  }
  function collabSetCount(id, value) {
    var el = q(id);
    if (el) el.textContent = String(value);
  }
  function collabPlainFromRuns(runs) {
    var out = "";
    for (var i = 0; i < runs.length; i++) out += runs[i].text || "";
    return out;
  }

  /* ---- block markers: pending suggestions + open comment anchors ---- */
  function collabBlockElements() {
    var out = [];
    if (!docEl) return out;
    eachBlock(docEl, function (el) {
      var tag = el.tagName;
      if (tag === "FIGURE") {
        if (el.getAttribute("data-ed-media")) out.push(el);
        return;
      }
      if (tag === "UL" || tag === "OL") {
        if (el.firstElementChild) out.push(el);
        return;
      }
      out.push(el);
    });
    return out;
  }
  function collabMarkBlocks() {
    if (!docEl) return;
    var els = collabBlockElements();
    for (var i = 0; i < els.length; i++) {
      removeClass(els[i], "ed-has-suggestion");
      removeClass(els[i], "ed-has-comment");
      els[i].removeAttribute("data-ed-suggestion");
      els[i].removeAttribute("data-ed-comment");
    }
    for (var s = 0; s < collabSuggestions.length; s++) {
      var sug = collabSuggestions[s];
      if (sug.status !== "PENDING") continue;
      var sel = els[sug.blockIndex];
      if (sel) {
        addClass(sel, "ed-has-suggestion");
        sel.setAttribute("data-ed-suggestion", sug.kind);
      }
    }
    for (var c = 0; c < collabComments.length; c++) {
      var note = collabComments[c];
      if (note.parentId || note.status !== "OPEN") continue;
      if (!note.anchor || typeof note.anchor.blockIndex !== "number") continue;
      var cel = els[note.anchor.blockIndex];
      if (cel) {
        addClass(cel, "ed-has-comment");
        if (!cel.getAttribute("data-ed-comment")) cel.setAttribute("data-ed-comment", note.commentId);
      }
    }
  }

  /* ---- counters (right panel card) + initial load ---- */
  function collabFetchComments() {
    return collabSend("/comments", "GET").then(function (r) {
      if (r.status === 200 && r.data && r.data.comments) {
        collabComments = r.data.comments;
        collabCommentsCaps = r.data.capabilities || collabCommentsCaps;
        var open = 0;
        for (var i = 0; i < collabComments.length; i++) {
          if (!collabComments[i].parentId && collabComments[i].status === "OPEN") open += 1;
        }
        collabSetCount("ed-collab-comment-count", open);
        collabMarkBlocks();
        return true;
      }
      return false;
    });
  }
  function collabFetchSuggestions() {
    return collabSend("/suggestions", "GET").then(function (r) {
      if (r.status === 200 && r.data && r.data.suggestions) {
        collabSuggestions = r.data.suggestions;
        collabSuggestCaps = r.data.capabilities || collabSuggestCaps;
        var pending = 0;
        for (var i = 0; i < collabSuggestions.length; i++) {
          if (collabSuggestions[i].status === "PENDING") pending += 1;
        }
        collabSetCount("ed-collab-suggestion-count", pending);
        collabMarkBlocks();
        return true;
      }
      return false;
    });
  }
  function collabRefreshCounts() {
    collabFetchComments().then(function (ok) { if (!ok) collabSetCount("ed-collab-comment-count", "!"); });
    collabFetchSuggestions().then(function (ok) { if (!ok) collabSetCount("ed-collab-suggestion-count", "!"); });
  }
  function collabInit() {
    if (state.articleId) collabRefreshCounts();
  }

  /* ---- selection -> canonical block anchor ---- */
  function collabBlockForRange(range) {
    if (!range || !docEl) return null;
    var n = range.startContainer;
    if (n && n.nodeType !== 1) n = n.parentNode;
    while (n && n !== docEl) {
      var t = n.tagName;
      if (t === "LI") {
        var p = n.parentNode;
        while (p && p !== docEl && p.tagName !== "UL" && p.tagName !== "OL") p = p.parentNode;
        return p && p !== docEl ? p : null;
      }
      if (t === "P" || t === "H1" || t === "H2" || t === "BLOCKQUOTE" || t === "UL" || t === "OL") return n;
      n = n.parentNode;
    }
    return null;
  }
  function collabCaptureSelection() {
    collabSelection = null;
    if (!docEl) return;
    var sel = getSel();
    var range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
    // Clicking a ribbon tab can drop the live selection before the control is
    // pressed; fall back to the range rememberSelection() kept on the last
    // selectionchange inside the document.
    if (!range || !docEl.contains(range.commonAncestorContainer)) {
      if (savedRange && docEl.contains(savedRange.commonAncestorContainer)) range = savedRange;
      else return;
    }
    var selected = range.toString() || "";
    var block = collabBlockForRange(range);
    if (!block) return;
    var tag = block.tagName;
    if (!(tag === "P" || tag === "H1" || tag === "H2" || tag === "BLOCKQUOTE")) return;
    var blocks = collabBlockElements();
    var index = -1;
    for (var i = 0; i < blocks.length; i++) {
      if (blocks[i] === block) { index = i; break; }
    }
    if (index < 0) return;
    var start = collabOffsetInBlock(block, range.startContainer, range.startOffset);
    var end = collabOffsetInBlock(block, range.endContainer, range.endOffset);
    if (end < start) { var tmp = start; start = end; end = tmp; }
    var plain = collabPlainFromRuns(runsOf(block));
    if (end > plain.length) end = plain.length;
    if (start > plain.length) start = plain.length;
    var slice = plain.slice(start, end);
    if (slice !== selected) {
      if (selected.trim() && slice.trim() === selected.trim()) selected = slice;
      else return;
    }
    collabSelection = { blockIndex: index, start: start, end: end, quote: selected };
  }
  function collabSkipNode(node, stop) {
    var p = node.parentNode;
    while (p && p !== stop) {
      if (p.nodeType === 1) {
        if (p.getAttribute && p.getAttribute("contenteditable") === "false") return true;
        if (p.tagName === "SUP" && p.getAttribute("data-ed-cite")) return true;
        if (p.tagName === "FIGURE" || p.tagName === "SCRIPT" || p.tagName === "STYLE") return true;
        if (p.getAttribute && (p.getAttribute("data-jodit-placeholder") || p.getAttribute("data-jodit-temp"))) return true;
      }
      p = p.parentNode;
    }
    return false;
  }
  function collabOffsetInBlock(blockEl, container, offset) {
    var total = 0;
    var walker = document.createTreeWalker(blockEl, NodeFilter.SHOW_TEXT, null, false);
    var n;
    while ((n = walker.nextNode())) {
      if (collabSkipNode(n, blockEl)) continue;
      var len = n.nodeValue ? n.nodeValue.length : 0;
      if (!len) continue;
      if (n === container) return total + Math.min(offset, len);
      var range = document.createRange();
      range.setStart(n, 0);
      range.setEnd(n, len);
      var cmp = range.comparePoint(container, offset);
      if (cmp < 0) return total;
      if (cmp === 0) return total + len;
      total += len;
    }
    return total;
  }
  function collabRenderSelection() {
    var quote = collabSelection && collabSelection.quote ? collabSelection.quote : "";
    var shortQuote = quote.length > 120 ? quote.slice(0, 120) + "…" : quote;
    var sbox = q("ed-suggest-selection");
    var squote = q("ed-suggest-selection-quote");
    if (sbox && squote) {
      squote.textContent = shortQuote;
      if (shortQuote) sbox.removeAttribute("hidden");
      else sbox.setAttribute("hidden", "");
    }
    var cbox = q("ed-comment-anchor");
    var cquote = q("ed-comment-anchor-quote");
    if (cbox && cquote) {
      cquote.textContent = shortQuote;
      if (shortQuote) cbox.removeAttribute("hidden");
      else cbox.setAttribute("hidden", "");
    }
  }

  /* ---- comments ---- */
  function collabRenderComments() {
    var list = q("ed-comment-list");
    if (!list) return;
    clearEl(list);
    var order = [];
    var byRoot = {};
    for (var i = 0; i < collabComments.length; i++) {
      var n = collabComments[i];
      if (!n.parentId) { byRoot[n.commentId] = { root: n, replies: [] }; order.push(n.commentId); }
    }
    for (var j = 0; j < collabComments.length; j++) {
      var r = collabComments[j];
      if (r.parentId && byRoot[r.parentId]) byRoot[r.parentId].replies.push(r);
    }
    if (!order.length) {
      list.appendChild(collabEl("p", "panel-empty", "No comments yet. Add the first comment below."));
      return;
    }
    for (var k = 0; k < order.length; k++) {
      list.appendChild(collabCommentNode(byRoot[order[k]].root, byRoot[order[k]].replies));
    }
  }
  function collabCommentNode(root, replies) {
    var wrap = collabEl("div", "ed-comment" + (root.status === "RESOLVED" ? " is-resolved" : ""));
    wrap.setAttribute("data-comment-id", root.commentId);
    var head = collabEl("div", "ed-comment-head");
    head.appendChild(collabEl("b", "", root.authorName || "Member"));
    head.appendChild(collabEl("span", "ed-meta", collabWhen(root.createdAt)));
    if (root.status === "RESOLVED") head.appendChild(collabEl("span", "ed-chip ed-chip--resolved", "resolved"));
    if (root.anchor && root.anchor.quote) {
      var jump = collabButton("comment-jump", "Jump to text");
      jump.setAttribute("data-comment-id", root.commentId);
      head.appendChild(jump);
    }
    wrap.appendChild(head);
    if (root.anchor && root.anchor.quote) {
      wrap.appendChild(collabEl("blockquote", "ed-comment-quote", root.anchor.quote));
    }
    wrap.appendChild(collabEl("div", "ed-comment-body", root.body));
    var actions = collabEl("div", "ed-comment-actions");
    if (root.status !== "RESOLVED") {
      var reply = collabButton("comment-reply", "Reply");
      reply.setAttribute("data-comment-id", root.commentId);
      actions.appendChild(reply);
    }
    var resolveBtn = collabButton("comment-resolve", root.status === "RESOLVED" ? "Reopen" : "Resolve");
    resolveBtn.setAttribute("data-comment-id", root.commentId);
    resolveBtn.setAttribute("data-resolved", root.status === "RESOLVED" ? "false" : "true");
    actions.appendChild(resolveBtn);
    var del = collabButton("comment-delete", "Delete");
    del.setAttribute("data-comment-id", root.commentId);
    actions.appendChild(del);
    wrap.appendChild(actions);
    for (var i = 0; i < replies.length; i++) {
      var rep = replies[i];
      var rwrap = collabEl("div", "ed-comment ed-comment-reply");
      rwrap.setAttribute("data-comment-id", rep.commentId);
      var rhead = collabEl("div", "ed-comment-head");
      rhead.appendChild(collabEl("b", "", rep.authorName || "Member"));
      rhead.appendChild(collabEl("span", "ed-meta", collabWhen(rep.createdAt)));
      rwrap.appendChild(rhead);
      rwrap.appendChild(collabEl("div", "ed-comment-body", rep.body));
      var ract = collabEl("div", "ed-comment-actions");
      var rdel = collabButton("comment-delete", "Delete");
      rdel.setAttribute("data-comment-id", rep.commentId);
      ract.appendChild(rdel);
      rwrap.appendChild(ract);
      wrap.appendChild(rwrap);
    }
    return wrap;
  }
  function collabLoadComments() {
    return collabFetchComments().then(function (ok) {
      if (ok) collabRenderComments();
      else dlgError(q("ed-dlg-comments"), "Could not load comments.");
      return ok;
    });
  }
  function collabActComments() {
    collabCaptureSelection();
    collabRenderSelection();
    openDlg(q("ed-dlg-comments"), false);
    collabLoadComments();
  }
  function collabActCommentAdd() {
    var dlg = q("ed-dlg-comments");
    var bodyEl = q("ed-comment-body");
    var text = bodyEl ? bodyEl.value.trim() : "";
    if (!text) { dlgError(dlg, "Write a comment first."); return; }
    var payload = { body: text };
    if (collabSelection && collabSelection.quote) {
      payload.anchor = {
        blockIndex: collabSelection.blockIndex,
        start: collabSelection.start,
        end: collabSelection.end,
        quote: collabSelection.quote
      };
    }
    collabRun(function (done) {
      collabSend("/comments", "POST", payload, false).then(function (r) {
        done();
        if (r.status === 201 && r.data && r.data.comment) {
          if (bodyEl) bodyEl.value = "";
          collabSelection = null;
          collabRenderSelection();
          clearDlgError(dlg);
          collabLoadComments();
          announce("Comment added.");
        } else if (r.status === 0) {
          dlgError(dlg, "Could not add the comment — check your connection.");
        } else if (r.status === 429) {
          dlgError(dlg, collabRetryMsg(r, "Rate limited."));
        } else {
          dlgError(dlg, collabMsg(r.data, "Could not add the comment."));
        }
      });
    });
  }
  function collabActCommentReply(el) {
    var id = el.getAttribute("data-comment-id");
    if (!id) return;
    collabReplyTo = id;
    var ta = q("ed-comment-reply-body");
    var form = q("ed-comment-reply-form");
    var who = q("ed-comment-reply-who");
    if (ta) ta.value = "";
    for (var i = 0; i < collabComments.length; i++) {
      if (collabComments[i].commentId === id && who) {
        who.textContent = "Replying to " + (collabComments[i].authorName || "comment");
      }
    }
    if (form) form.removeAttribute("hidden");
    if (ta && ta.focus) ta.focus();
  }
  function collabActCommentReplyCancel() {
    collabReplyTo = null;
    var form = q("ed-comment-reply-form");
    if (form) form.setAttribute("hidden", "");
  }
  function collabActCommentReplySubmit() {
    var dlg = q("ed-dlg-comments");
    var ta = q("ed-comment-reply-body");
    var text = ta ? ta.value.trim() : "";
    if (!collabReplyTo) { dlgError(dlg, "Choose a comment to reply to."); return; }
    if (!text) { dlgError(dlg, "Write a reply first."); return; }
    var parentId = collabReplyTo;
    collabRun(function (done) {
      collabSend("/comments", "POST", { body: text, parentId: parentId }, false).then(function (r) {
        done();
        if (r.status === 201) {
          if (ta) ta.value = "";
          collabActCommentReplyCancel();
          clearDlgError(dlg);
          collabLoadComments();
          announce("Reply added.");
        } else if (r.status === 0) {
          dlgError(dlg, "Could not add the reply — check your connection.");
        } else if (r.status === 429) {
          dlgError(dlg, collabRetryMsg(r, "Rate limited."));
        } else {
          dlgError(dlg, collabMsg(r.data, "Could not add the reply."));
        }
      });
    });
  }
  function collabActCommentResolve(el) {
    var id = el.getAttribute("data-comment-id");
    if (!id) return;
    var resolved = el.getAttribute("data-resolved") === "true";
    var dlg = q("ed-dlg-comments");
    collabSend("/comments/" + encodeURIComponent(id) + "/resolve", "POST", { resolved: resolved }, false).then(function (r) {
      if (r.status === 200) {
        clearDlgError(dlg);
        collabLoadComments();
        announce(resolved ? "Comment thread resolved." : "Comment thread reopened.");
      } else if (r.status === 0) {
        dlgError(dlg, "Could not update the comment — check your connection.");
      } else {
        dlgError(dlg, collabMsg(r.data, "Could not update the comment."));
      }
    });
  }
  function collabActCommentDelete(el) {
    var id = el.getAttribute("data-comment-id");
    if (!id) return;
    var dlg = q("ed-dlg-comments");
    collabSend("/comments/" + encodeURIComponent(id), "DELETE", null, false).then(function (r) {
      if (r.status === 200) {
        clearDlgError(dlg);
        collabLoadComments();
        announce("Comment deleted.");
      } else if (r.status === 0) {
        dlgError(dlg, "Could not delete the comment — check your connection.");
      } else {
        dlgError(dlg, collabMsg(r.data, "Could not delete the comment."));
      }
    });
  }
  function collabActCommentJump(el) {
    var id = el.getAttribute("data-comment-id");
    var quote = "";
    for (var i = 0; i < collabComments.length; i++) {
      if (collabComments[i].commentId === id && collabComments[i].anchor) {
        quote = collabComments[i].anchor.quote || "";
      }
    }
    if (!quote) { announce("This comment has no anchored text."); return; }
    var match = findFrom(quote);
    if (!match) { showToast("Anchor text not found in the current draft."); return; }
    selectMatch(match);
    flash(match.node.parentNode);
    announce("Jumped to the anchored text.");
  }

  /* ---- suggesting / track changes ---- */
  function collabSetSuggesting(on) {
    collabSuggestingOn = Boolean(on);
    root.setAttribute("data-suggesting", collabSuggestingOn ? "true" : "false");
    setPressed("suggesting", collabSuggestingOn);
    if (docEl) docEl.setAttribute("contenteditable", collabSuggestingOn ? "false" : "true");
    announce(collabSuggestingOn
      ? "Suggesting mode on — the draft is read-only while you propose changes."
      : "Suggesting mode off — editing restored.");
  }
  function collabRenderBlocks() {
    var box = q("ed-suggest-blocks");
    if (!box) return;
    clearEl(box);
    var doc = serializeDocument();
    var blocks = doc.blocks || [];
    var count = 0;
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      if (!b.runs) continue;
      var text = collabPlainFromRuns(b.runs);
      var label = document.createElement("label");
      label.className = "pick ed-suggest-block";
      var input = document.createElement("input");
      input.type = "radio";
      input.name = "ed-suggest-block";
      input.value = String(i);
      if (collabSelection && collabSelection.blockIndex === i) input.checked = true;
      else if (count === 0 && !collabSelection) input.checked = true;
      var span = document.createElement("span");
      var typeName = b.type === "heading1" ? "Heading 1" : b.type === "heading2" ? "Heading 2" : b.type === "quote" ? "Quote" : "Paragraph";
      var excerpt = text.length > 70 ? text.slice(0, 70) + "…" : text;
      span.textContent = typeName + " · " + (excerpt || "(empty)");
      label.appendChild(input);
      label.appendChild(span);
      box.appendChild(label);
      count += 1;
    }
    if (count === 0) box.appendChild(collabEl("p", "panel-empty", "Add a paragraph before suggesting changes."));
  }
  function collabOpenChanges() {
    collabCaptureSelection();
    collabRenderSelection();
    collabRenderBlocks();
    var dlg = q("ed-dlg-changes");
    openDlg(dlg, false);
    collabFetchSuggestions().then(function (ok) {
      if (ok) collabRenderSuggestions();
      else dlgError(dlg, "Could not load suggestions.");
    });
  }
  function collabActSuggesting() {
    if (collabSuggestingOn) {
      collabSetSuggesting(false);
      var dlg = q("ed-dlg-changes");
      if (dlg) closeDlg(dlg);
      return;
    }
    collabSetSuggesting(true);
    collabOpenChanges();
  }
  function collabActAcceptChanges() { collabOpenChanges(); }
  function collabLoadSuggestions() {
    return collabFetchSuggestions().then(function (ok) {
      if (ok) collabRenderSuggestions();
      return ok;
    });
  }
  function collabRenderSuggestions() {
    var list = q("ed-suggestion-list");
    if (!list) return;
    clearEl(list);
    var total = collabSuggestions.length;
    var pending = 0;
    for (var i = 0; i < total; i++) {
      var sug = collabSuggestions[i];
      var row = collabEl("div", "ed-suggest-row");
      row.setAttribute("data-suggestion-id", sug.suggestionId);
      var head = collabEl("div", "ed-suggest-head");
      head.appendChild(collabEl("span", "ed-chip ed-chip--" + String(sug.kind), sug.kind));
      head.appendChild(collabEl("span", "ed-chip", String(sug.status).toLowerCase()));
      head.appendChild(collabEl("span", "ed-meta", "Block " + (sug.blockIndex + 1) + " · " + (sug.authorName || "Reviewer") + " · " + collabWhen(sug.createdAt)));
      row.appendChild(head);
      var body = collabEl("div", "ed-suggest-text");
      if (sug.kind === "insert") {
        body.appendChild(collabEl("span", "ed-suggest-add", "+ " + sug.proposedText));
      } else if (sug.kind === "delete") {
        body.appendChild(collabEl("span", "ed-suggest-del", "- " + sug.originalText));
      } else {
        body.appendChild(collabEl("span", "ed-suggest-del", "- " + sug.originalText));
        body.appendChild(collabEl("span", "ed-suggest-add", "+ " + sug.proposedText));
      }
      row.appendChild(body);
      if (sug.status === "PENDING") {
        pending += 1;
        var acts = collabEl("div", "ed-collab-actions");
        var accept = collabButton("suggestion-accept", "Accept", "ed-collab-action--primary");
        accept.setAttribute("data-suggestion-id", sug.suggestionId);
        if (!collabSuggestCaps.canEdit) {
          accept.disabled = true;
          accept.setAttribute("aria-disabled", "true");
          accept.setAttribute("title", "Only the article's author can accept changes.");
        }
        var reject = collabButton("suggestion-reject", "Reject");
        reject.setAttribute("data-suggestion-id", sug.suggestionId);
        acts.appendChild(accept);
        acts.appendChild(reject);
        row.appendChild(acts);
      } else {
        row.appendChild(collabEl("div", "ed-meta", "Decided by " + (sug.decidedByName || "reviewer") + (sug.decidedAt ? " · " + collabWhen(sug.decidedAt) : "")));
      }
      list.appendChild(row);
    }
    if (total === 0) {
      list.appendChild(collabEl("p", "panel-empty", "No suggestions yet. In Suggesting mode, propose a change on a selection or a paragraph."));
    } else if (pending === 0) {
      list.appendChild(collabEl("p", "panel-empty", "No pending suggestions."));
    }
  }
  function collabAnchorFor(kind, proposed) {
    var doc = serializeDocument();
    var blocks = doc.blocks || [];
    var box = q("ed-suggest-blocks");
    var checked = box ? box.querySelector("input:checked") : null;
    var chosen = checked ? parseInt(checked.value, 10) : -1;
    var useSelection = collabSelection && (chosen < 0 || chosen === collabSelection.blockIndex);
    if (useSelection) {
      var b = blocks[collabSelection.blockIndex];
      if (!b || !b.runs) return null;
      var plain = collabPlainFromRuns(b.runs);
      if (collabSelection.end > plain.length) return null;
      if (plain.slice(collabSelection.start, collabSelection.end) !== collabSelection.quote) return null;
      var s = collabSelection.start;
      var e = collabSelection.end;
      if (kind === "insert") {
        return { kind: "insert", blockIndex: collabSelection.blockIndex, start: e, end: e, originalText: "", proposedText: proposed };
      }
      if (e <= s) return null;
      return {
        kind: kind,
        blockIndex: collabSelection.blockIndex,
        start: s,
        end: e,
        originalText: collabSelection.quote,
        proposedText: kind === "delete" ? "" : proposed
      };
    }
    if (chosen < 0 || chosen >= blocks.length) return null;
    var blk = blocks[chosen];
    if (!blk || !blk.runs) return null;
    var txt = collabPlainFromRuns(blk.runs);
    if (kind === "insert") {
      return { kind: "insert", blockIndex: chosen, start: txt.length, end: txt.length, originalText: "", proposedText: proposed };
    }
    if (!txt || !txt.trim()) return null;
    return {
      kind: kind,
      blockIndex: chosen,
      start: 0,
      end: txt.length,
      originalText: txt,
      proposedText: kind === "delete" ? "" : proposed
    };
  }
  function collabSubmitSuggestion(kind) {
    var dlg = q("ed-dlg-changes");
    var textEl = q("ed-suggest-text");
    var proposed = textEl ? textEl.value : "";
    if (kind !== "delete" && proposed.trim() === "") {
      dlgError(dlg, kind === "replace" ? "Type the replacement text first." : "Type the text to insert first.");
      return;
    }
    var input = collabAnchorFor(kind, proposed);
    if (!input) {
      dlgError(dlg, kind === "insert"
        ? "Select text or choose a paragraph to insert into first."
        : "Select text in the article, or choose a paragraph in the list, first.");
      return;
    }
    collabRun(function (done) {
      collabSend("/suggestions", "POST", input, false).then(function (r) {
        done();
        if (r.status === 201) {
          if (textEl) textEl.value = "";
          clearDlgError(dlg);
          collabLoadSuggestions();
          collabFetchComments();
          announce("Suggestion added.");
        } else if (r.status === 0) {
          dlgError(dlg, "Could not add the suggestion — check your connection.");
        } else if (r.status === 429) {
          dlgError(dlg, collabRetryMsg(r, "Rate limited."));
        } else {
          dlgError(dlg, collabMsg(r.data, "Could not add the suggestion."));
        }
      });
    });
  }
  function collabActSuggestInsert() { collabSubmitSuggestion("insert"); }
  function collabActSuggestDelete() { collabSubmitSuggestion("delete"); }
  function collabActSuggestReplace() { collabSubmitSuggestion("replace"); }
  function collabActSuggestionAccept(el) {
    var id = el.getAttribute("data-suggestion-id");
    if (!id) return;
    var dlg = q("ed-dlg-changes");
    if (el.disabled || el.getAttribute("aria-disabled") === "true") {
      dlgError(dlg, "Only the article's author can accept changes.");
      return;
    }
    collabRun(function (done) {
      collabSend("/suggestions/" + encodeURIComponent(id) + "/accept", "POST", null, true).then(function (r) {
        done();
        if (r.status === 200 && r.data) {
          applyModel(r.data);
          clearDlgError(dlg);
          collabLoadSuggestions();
          announce("Suggestion accepted and saved.");
        } else if (r.status === 409 && r.data && (r.data.code === "conflict" || typeof r.data.currentVersion !== "undefined")) {
          enterConflict(r.data);
          dlgError(dlg, "The article changed elsewhere. Reload the server copy, then try again.");
        } else if (r.status === 0) {
          dlgError(dlg, "Could not accept the suggestion — check your connection.");
        } else if (r.status === 429) {
          dlgError(dlg, collabRetryMsg(r, "Rate limited."));
        } else {
          dlgError(dlg, collabMsg(r.data, "Could not accept the suggestion."));
        }
      });
    });
  }
  function collabActSuggestionReject(el) {
    var id = el.getAttribute("data-suggestion-id");
    if (!id) return;
    var dlg = q("ed-dlg-changes");
    collabSend("/suggestions/" + encodeURIComponent(id) + "/reject", "POST", null, false).then(function (r) {
      if (r.status === 200) {
        clearDlgError(dlg);
        collabLoadSuggestions();
        announce("Suggestion rejected.");
      } else if (r.status === 0) {
        dlgError(dlg, "Could not reject the suggestion — check your connection.");
      } else {
        dlgError(dlg, collabMsg(r.data, "Could not reject the suggestion."));
      }
    });
  }

  /* ---- version history ---- */
  function collabFetchVersions() {
    return collabSend("/versions", "GET").then(function (r) {
      if (r.status === 200 && r.data && r.data.entries) {
        collabVersions = r.data.entries;
        collabVersionsCaps = r.data.capabilities || collabVersionsCaps;
        return true;
      }
      return false;
    });
  }
  function collabFindVersion(id) {
    for (var i = 0; i < collabVersions.length; i++) {
      if (collabVersions[i].id === id) return collabVersions[i];
    }
    return null;
  }
  function collabRenderVersions() {
    var list = q("ed-version-list");
    if (!list) return;
    clearEl(list);
    if (!collabVersions.length) {
      list.appendChild(collabEl("p", "panel-empty", "No saved versions yet. Save a snapshot to start the history."));
      return;
    }
    for (var i = 0; i < collabVersions.length; i++) {
      var entry = collabVersions[i];
      var row = collabEl("div", "ed-version-row");
      row.setAttribute("data-version-id", entry.id);
      var main = collabEl("div", "ed-version-main");
      main.appendChild(collabEl("b", "", entry.label || "Version"));
      main.appendChild(collabEl("span", "ed-meta", (entry.title || "Untitled") + " · " + collabWhen(entry.createdAt) + " · " + (entry.createdByName || "")));
      row.appendChild(main);
      var chipLabel = entry.hasSnapshot ? "snapshot" : "read-only revision";
      if (entry.hasSnapshot && entry.origin === "SUBMITTED") chipLabel = "submit snapshot";
      else if (entry.hasSnapshot && entry.origin === "RESTORE_BACKUP") chipLabel = "backup";
      row.appendChild(collabEl("span", "ed-chip" + (entry.hasSnapshot ? "" : " ed-chip--readonly"), chipLabel));
      var actions = collabEl("div", "ed-collab-actions");
      var openBtn = collabButton("version-open", "View");
      openBtn.setAttribute("data-version-id", entry.id);
      actions.appendChild(openBtn);
      if (entry.hasSnapshot) {
        var restoreBtn = collabButton("version-restore", "Restore");
        restoreBtn.setAttribute("data-version-id", entry.id);
        if (!collabVersionsCaps.canEdit) {
          restoreBtn.disabled = true;
          restoreBtn.setAttribute("aria-disabled", "true");
          restoreBtn.setAttribute("title", "Only the article's author can restore versions.");
        }
        actions.appendChild(restoreBtn);
      }
      row.appendChild(actions);
      list.appendChild(row);
    }
  }
  function collabLoadVersions() {
    return collabFetchVersions().then(function (ok) {
      if (ok) collabRenderVersions();
      else dlgError(q("ed-dlg-versions"), "Could not load version history.");
      return ok;
    });
  }
  function collabActVersions() {
    openDlg(q("ed-dlg-versions"), false);
    var view = q("ed-version-view");
    if (view) { view.setAttribute("hidden", ""); clearEl(view); }
    collabLoadVersions();
  }
  function collabVersionView(entry, data) {
    var view = q("ed-version-view");
    if (!view || !data) return;
    clearEl(view);
    view.removeAttribute("hidden");
    var head = collabEl("div", "ed-version-view-head");
    head.appendChild(collabEl("b", "", entry ? entry.label : (data.label || "Version")));
    head.appendChild(collabEl("span", "ed-meta", collabWhen(data.createdAt) + " · " + (data.createdByName || "")));
    view.appendChild(head);
    if (data.kind === "REVISION") {
      view.appendChild(collabEl("p", "ed-version-note", "Read-only revision — this older revision has no working-copy snapshot, so it cannot be restored. Compare it or copy text from here."));
      view.appendChild(collabEl("h3", "", data.title || "Untitled"));
      view.appendChild(collabEl("pre", "ed-version-pre", data.bodyMarkdown || ""));
      return;
    }
    var snap = data.snapshot || {};
    view.appendChild(collabEl("h3", "", snap.title || "Untitled"));
    if (snap.summary) view.appendChild(collabEl("p", "ed-version-summary", snap.summary));
    var blocks = (snap.document && snap.document.blocks) || [];
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      if (!b) continue;
      if (b.type === "figure") {
        view.appendChild(collabEl("p", "ed-version-line", "[Image: " + (b.caption || "") + "]"));
        continue;
      }
      if (b.items) {
        for (var j = 0; j < b.items.length; j++) {
          var itemText = "";
          for (var r = 0; r < b.items[j].length; r++) itemText += b.items[j][r].text || "";
          view.appendChild(collabEl("p", "ed-version-line", (b.type === "bulletList" ? "• " : (j + 1) + ". ") + itemText));
        }
        continue;
      }
      var text = "";
      var runs = b.runs || [];
      for (var k = 0; k < runs.length; k++) text += runs[k].text || "";
      var tagName = b.type === "heading1" ? "h4" : b.type === "heading2" ? "h5" : "p";
      view.appendChild(collabEl(tagName, "ed-version-line", text || "(empty paragraph)"));
    }
    if (view.scrollIntoView) { try { view.scrollIntoView({ block: "nearest" }); } catch (err) {} }
  }
  function collabActVersionOpen(el) {
    var id = el.getAttribute("data-version-id");
    if (!id) return;
    var dlg = q("ed-dlg-versions");
    var entry = collabFindVersion(id);
    collabSend("/versions/" + encodeURIComponent(id), "GET", null, false).then(function (r) {
      if (r.status === 200 && r.data) {
        clearDlgError(dlg);
        collabVersionView(entry, r.data);
        announce("Opened version read-only.");
      } else if (r.status === 0) {
        dlgError(dlg, "Could not open the version — check your connection.");
      } else {
        dlgError(dlg, collabMsg(r.data, "Could not open the version."));
      }
    });
  }
  function collabActVersionSave() {
    var dlg = q("ed-dlg-versions");
    var labelEl = q("ed-version-label");
    var label = labelEl ? labelEl.value.trim() : "";
    collabRun(function (done) {
      collabSend("/versions", "POST", { label: label }, true).then(function (r) {
        done();
        if (r.status === 201 && r.data && r.data.version) {
          if (labelEl) labelEl.value = "";
          clearDlgError(dlg);
          collabLoadVersions();
          announce("Snapshot saved.");
        } else if (r.status === 409 && r.data && (r.data.code === "conflict" || typeof r.data.currentVersion !== "undefined")) {
          enterConflict(r.data);
          dlgError(dlg, "The article changed elsewhere. Reload the server copy, then try again.");
        } else if (r.status === 0) {
          dlgError(dlg, "Could not save the snapshot — check your connection.");
        } else if (r.status === 429) {
          dlgError(dlg, collabRetryMsg(r, "Rate limited."));
        } else {
          dlgError(dlg, collabMsg(r.data, "Could not save the snapshot."));
        }
      });
    });
  }
  function collabActVersionRestore(el) {
    var id = el.getAttribute("data-version-id");
    if (!id) return;
    var dlg = q("ed-dlg-versions");
    if (el.disabled || el.getAttribute("aria-disabled") === "true") {
      dlgError(dlg, "Only the article's author can restore versions.");
      return;
    }
    if (el.getAttribute("data-confirm") !== "1") {
      el.setAttribute("data-confirm", "1");
      el.textContent = "Confirm restore";
      announce("Click Restore again to restore this version. The current draft is saved as a backup snapshot first.");
      return;
    }
    collabRun(function (done) {
      collabSend("/versions/" + encodeURIComponent(id) + "/restore", "POST", null, true).then(function (r) {
        done();
        el.removeAttribute("data-confirm");
        el.textContent = "Restore";
        if (r.status === 200 && r.data) {
          applyModel(r.data);
          clearDlgError(dlg);
          collabLoadVersions();
          collabRefreshCounts();
          announce("Version restored. The previous draft was saved as a backup snapshot.");
        } else if (r.status === 409 && r.data && (r.data.code === "conflict" || typeof r.data.currentVersion !== "undefined")) {
          enterConflict(r.data);
          dlgError(dlg, "The article changed elsewhere. Reload the server copy, then try again.");
        } else if (r.status === 0) {
          dlgError(dlg, "Could not restore the version — check your connection.");
        } else if (r.status === 429) {
          dlgError(dlg, collabRetryMsg(r, "Rate limited."));
        } else {
          dlgError(dlg, collabMsg(r.data, "Could not restore the version."));
        }
      });
    });
  }

  /* ---- compare ---- */
  function collabPopulateCompareSelects() {
    var aSel = q("ed-compare-a");
    var bSel = q("ed-compare-b");
    if (!aSel || !bSel) return;
    clearEl(aSel);
    clearEl(bSel);
    var wa = document.createElement("option");
    wa.value = "working";
    wa.textContent = "Current working copy";
    aSel.appendChild(wa);
    var wb = document.createElement("option");
    wb.value = "working";
    wb.textContent = "Current working copy";
    bSel.appendChild(wb);
    for (var i = 0; i < collabVersions.length; i++) {
      var entry = collabVersions[i];
      var label = collabWhen(entry.createdAt) + " · " + (entry.label || "Version") + (entry.hasSnapshot ? "" : " (read-only)");
      var oa = document.createElement("option");
      oa.value = entry.id;
      oa.textContent = label;
      aSel.appendChild(oa);
      var ob = document.createElement("option");
      ob.value = entry.id;
      ob.textContent = label;
      bSel.appendChild(ob);
    }
    bSel.value = "working";
    if (collabVersions.length > 0) aSel.value = collabVersions[0].id;
    else aSel.value = "working";
  }
  function collabActCompare() {
    var dlg = q("ed-dlg-compare");
    openDlg(dlg, false);
    var box = q("ed-compare-result");
    if (box) clearEl(box);
    collabFetchVersions().then(function (ok) {
      if (ok) collabPopulateCompareSelects();
      else dlgError(dlg, "Could not load versions to compare.");
    });
  }
  function collabRenderDiff(data) {
    var box = q("ed-compare-result");
    if (!box) return;
    clearEl(box);
    var sum = data.summary || {};
    var aLabel = data.a && data.a.label ? data.a.label : "Base";
    var bLabel = data.b && data.b.label ? data.b.label : "Compare";
    box.appendChild(collabEl("div", "ed-diff-summary", aLabel + " → " + bLabel + " · +" + (sum.added || 0) + " added · -" + (sum.removed || 0) + " removed"));
    var lines = data.lines || [];
    if (!lines.length) {
      box.appendChild(collabEl("p", "panel-empty", "Nothing to compare."));
      return;
    }
    var changed = 0;
    for (var i = 0; i < lines.length; i++) if (lines[i].type !== "same") changed += 1;
    if (changed === 0) box.appendChild(collabEl("p", "panel-empty", "The two texts are identical."));
    var pre = collabEl("div", "ed-diff-lines");
    for (var j = 0; j < lines.length; j++) {
      var l = lines[j];
      var prefix = l.type === "added" ? "+ " : l.type === "removed" ? "- " : "  ";
      var shown = l.text === "" ? " " : l.text;
      pre.appendChild(collabEl("div", "ed-diff-line ed-diff-" + l.type, prefix + shown));
    }
    box.appendChild(pre);
  }
  function collabActCompareRun() {
    var dlg = q("ed-dlg-compare");
    var aSel = q("ed-compare-a");
    var bSel = q("ed-compare-b");
    var a = aSel ? aSel.value : "";
    var b = bSel ? bSel.value : "working";
    if (!a) { dlgError(dlg, "Choose a base version."); return; }
    if (a === b) { dlgError(dlg, "Choose two different versions to compare."); return; }
    var box = q("ed-compare-result");
    if (box) clearEl(box);
    collabSend("/compare?a=" + encodeURIComponent(a) + "&b=" + encodeURIComponent(b), "GET", null, false).then(function (r) {
      if (r.status === 200 && r.data) {
        clearDlgError(dlg);
        collabRenderDiff(r.data);
        announce("Comparison ready.");
      } else if (r.status === 0) {
        dlgError(dlg, "Could not compare versions — check your connection.");
      } else {
        dlgError(dlg, collabMsg(r.data, "Could not compare versions."));
      }
    });
  }
`;

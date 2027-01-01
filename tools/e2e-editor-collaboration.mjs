#!/usr/bin/env node
/**
 * Phase 7 — Collaboration & Version History browser E2E (real Chromium).
 *
 * Renders the real `renderEditorMain` fragment with the shipped EDITOR_CSS +
 * EDITOR_SCRIPT (bundled from the same TS modules the Worker ships) and
 * drives the real Review controls in Chromium against a stateful in-process
 * API simulator on 127.0.0.1 (default assigned port 8803; override with
 * E2E_PORT=<port>).
 * The simulator answers in the platform-proxied (flat) response shape:
 * `{data}` unwrapped, `{error}` flattened — exactly what the browser sees
 * behind handleEditorProxy.
 *
 * Covered journeys:
 *   1. Comments: anchored comment on a text selection, reply, resolve/reopen,
 *      delete cascade, block markers + panel counter.
 *   2. Suggesting / track changes: selecting text and toggling Suggesting
 *      makes the draft read-only and records a replacement suggestion;
 *      a whole-paragraph deletion suggestion from the block chooser is
 *      rejected; accepting the replacement mutates + saves the document
 *      (If-Match sent), updates the canvas and marks the block; toggling
 *      Suggesting off restores editing.
 *   3. Version history: save a labelled snapshot (If-Match), view a snapshot
 *      read-only, view a legacy revision read-only (no Restore button),
 *      two-step restore with backup snapshot + canvas refresh.
 *   4. Compare: pick two entries and render a safe line diff.
 *   5. Safe rendering: hostile `<img onerror>` / `<script>` text stored in a
 *      snapshot title/body is shown literally via textContent — never parsed
 *      as HTML (window.__xss stays undefined).
 *   6. OWNER reviewer page: Accept and Restore are disabled with honest
 *      author-only reasons while Compare still works.
 *
 * Not covered here: the real two-Worker deployment (covered by the studio
 * real-DB integration suite `tests/database/editor-collaboration-db.test.ts`
 * against Neon dev with the actual SECURITY DEFINER functions).
 *
 * Run: node tools/e2e-editor-collaboration.mjs
 */
import assert from "node:assert/strict";
import http from "node:http";
import { chromium } from "playwright";
import { build } from "../node_modules/.pnpm/node_modules/esbuild/lib/main.js";

const PORT = Number(process.env.E2E_PORT || 8803);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error(`E2E_PORT must be a valid TCP port (got ${process.env.E2E_PORT}); default is 8803`);
}

const bundled = await build({
  stdin: {
    contents: `export { renderEditorMain } from "./src/editor/render.ts";
export { EDITOR_CSS } from "./src/editor/editor-css.ts";
export { EDITOR_SCRIPT } from "./src/editor/editor-script.ts";`,
    resolveDir: process.cwd(),
    loader: "ts",
  },
  bundle: true,
  format: "esm",
  platform: "node",
  write: false,
  logLevel: "silent",
});
const built = await import(
  "data:text/javascript;base64," + Buffer.from(bundled.outputFiles[0].text).toString("base64")
);
const { renderEditorMain, EDITOR_CSS, EDITOR_SCRIPT } = built;

/* ------------------------------------------------------------------ fixtures */

const ARTICLE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const MEMBER_ID = "11111111-1111-4111-8111-111111111111";
const OWNER_ID = "44444444-4444-4444-8444-444444444444";
const V_INITIAL = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const V_MARKUP = "99999999-9999-4999-8999-999999999999";
const R_LEGACY = "88888888-8888-4888-8888-888888888888";

const initialBlocks = () => ({
  schemaVersion: 1,
  blocks: [
    { type: "heading1", runs: [{ text: "Intro" }] },
    { type: "paragraph", runs: [{ text: "The parish register records a burial." }] },
  ],
});

const markupBlocks = () => ({
  schemaVersion: 1,
  blocks: [
    { type: "heading1", runs: [{ text: "<b>Unsafe heading</b>" }] },
    {
      type: "paragraph",
      runs: [{ text: '<img src=x onerror="window.__xss=1"> and <script>window.__xss=2</script>' }],
    },
  ],
});

const state = {
  version: 1,
  savedAt: "2027-01-01T10:00:00.000Z",
  title: "Essex at war",
  summary: "A summary that comfortably clears the forty character minimum.",
  seoDescription: "An SEO description long enough to pass the fifty character minimum rule.",
  document: initialBlocks(),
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
  comments: [],
  suggestions: [],
  requests: [],
  snapshots: {},
  entries: [],
};

function editableSnapshot() {
  return {
    title: state.title,
    summary: state.summary,
    seoDescription: state.seoDescription,
    document: JSON.parse(JSON.stringify(state.document)),
    sources: state.sources,
    images: state.images,
    terms: state.terms,
    facetIds: state.facetIds,
    categoryIds: state.categoryIds,
    tags: state.tags,
    coverMediaId: state.coverMediaId,
  };
}

// Initial snapshot (the original document) + read-only legacy revision +
// a hostile-markup snapshot for the safe-rendering assertion.
state.snapshots[V_INITIAL] = editableSnapshot();
state.entries.push({
  id: V_INITIAL,
  kind: "SNAPSHOT",
  versionNo: 1,
  label: "Initial snapshot",
  origin: "MANUAL",
  sourceRevisionId: null,
  title: "Essex at war",
  createdBy: MEMBER_ID,
  createdByName: "Member One",
  createdAt: "2027-01-01T09:00:00.000Z",
  hasSnapshot: true,
});
state.entries.push({
  id: R_LEGACY,
  kind: "REVISION",
  revisionNo: 1,
  label: "Revision 1",
  revisionId: R_LEGACY,
  title: "Essex at war",
  createdBy: MEMBER_ID,
  createdByName: "Member One",
  createdAt: "2026-12-31T09:00:00.000Z",
  hasSnapshot: false,
});
state.snapshots[V_MARKUP] = {
  ...editableSnapshot(),
  title: '<img src=x onerror="window.__xss=3"> Markup sample',
  document: markupBlocks(),
};
state.entries.push({
  id: V_MARKUP,
  kind: "SNAPSHOT",
  versionNo: 2,
  label: "Markup <b>bold</b> sample",
  origin: "MANUAL",
  sourceRevisionId: null,
  title: '<img src=x onerror="window.__xss=3"> Markup sample',
  createdBy: OWNER_ID,
  createdByName: "<i>Reviewer</i>",
  createdAt: "2026-12-31T12:00:00.000Z",
  hasSnapshot: true,
});

const checklist = () => ({ items: [], passed: true, total: 11 });

function dto(extra = {}) {
  return {
    articleId: ARTICLE,
    version: state.version,
    savedAt: state.savedAt,
    title: state.title,
    summary: state.summary,
    seoDescription: state.seoDescription,
    document: state.document,
    sources: state.sources,
    images: state.images,
    terms: state.terms,
    facetIds: state.facetIds,
    categoryIds: state.categoryIds,
    tags: state.tags,
    coverMediaId: state.coverMediaId,
    requestedVisibility: state.requestedVisibility,
    visibility: state.visibility,
    status: state.status,
    checklist: checklist(),
    byline: { authorName: "Member One", minutesRead: 1 },
    hasPendingRevision: false,
    ...extra,
  };
}

function capabilitiesFor(owner) {
  return owner ? { canEdit: false, canModerate: true } : { canEdit: true, canModerate: true };
}

function plainOfBlock(block) {
  return (block.runs || []).map((r) => r.text).join("");
}

function applySuggestionToState(sug) {
  const block = state.document.blocks[sug.blockIndex];
  if (!block) return false;
  const plain = plainOfBlock(block);
  if (sug.end > plain.length) return false;
  if (plain.slice(sug.start, sug.end) !== sug.originalText) return false;
  const inserted = sug.kind === "delete" ? "" : sug.proposedText;
  const nextText = plain.slice(0, sug.start) + inserted + plain.slice(sug.end);
  block.runs = [{ text: nextText }];
  return true;
}

function compareTexts(ref) {
  if (ref === "working") {
    return {
      meta: { id: "working", kind: "WORKING", label: "Current working copy", title: state.title, createdAt: state.savedAt },
      lines: ["Title: " + state.title, ...state.document.blocks.map((b) => plainOfBlock(b))],
    };
  }
  const entry = state.entries.find((e) => e.id === ref);
  if (!entry) return null;
  if (entry.kind === "REVISION") {
    return {
      meta: { id: ref, kind: "REVISION", label: entry.label, title: entry.title, createdAt: entry.createdAt },
      lines: ["Title: " + entry.title, "# Intro", "The parish register records a burial."],
    };
  }
  const snap = state.snapshots[ref];
  return {
    meta: { id: ref, kind: "SNAPSHOT", label: entry.label, title: snap.title, createdAt: entry.createdAt },
    lines: ["Title: " + snap.title, ...snap.document.blocks.map((b) => plainOfBlock(b))],
  };
}

/* ------------------------------------------------------------ mock server */

function readBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      if (!raw) return resolve(null);
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve(null);
      }
    });
  });
}

function send(res, status, obj, headers = {}) {
  const body = obj === null ? "" : JSON.stringify(obj);
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers });
  res.end(body);
}

function isOwner(req) {
  return (req.headers.cookie || "").includes("viewer=owner");
}

function modelFor(viewerRole) {
  return {
    articleId: ARTICLE,
    version: state.version,
    savedAt: state.savedAt,
    title: state.title,
    summary: state.summary,
    seoDescription: state.seoDescription,
    document: state.document,
    sources: state.sources,
    images: state.images,
    terms: state.terms,
    facetIds: state.facetIds,
    categoryIds: state.categoryIds,
    tags: state.tags,
    coverMediaId: state.coverMediaId,
    requestedVisibility: state.requestedVisibility,
    visibility: state.visibility,
    status: state.status,
    checklist: checklist(),
    byline: { authorName: "Member One", minutesRead: 1 },
    hasPendingRevision: false,
    saveState: "saved",
    shareRecipients: [],
    facetOptions: [],
    discoverCardHtml: "",
    viewerRole,
  };
}

function pageHtml(viewerRole) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Phase 7 collaboration E2E</title><meta name="viewport" content="width=device-width, initial-scale=1"><style>${EDITOR_CSS}</style></head><body><main id="main">${renderEditorMain(modelFor(viewerRole))}</main><script>${EDITOR_SCRIPT}</script></body></html>`;
}

let markupIdCounter = 0;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const path = url.pathname;
  if (req.method === "GET" && path === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Set-Cookie": "viewer=member; Path=/" });
    return res.end(pageHtml("MEMBER"));
  }
  if (req.method === "GET" && path === "/owner") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Set-Cookie": "viewer=owner; Path=/" });
    return res.end(pageHtml("OWNER"));
  }
  if (path === "/favicon.ico") {
    res.writeHead(204);
    return res.end();
  }
  if (path.startsWith("/editor/vendor/")) {
    // No Jodit bundle in this rig: the editor falls back to contenteditable.
    res.writeHead(200, { "Content-Type": path.endsWith(".css") ? "text/css" : "application/javascript" });
    return res.end("");
  }
  const method = req.method;
  const base = `/api/editor/articles/${ARTICLE}`;
  if (!path.startsWith(base)) {
    console.error("UNHANDLED", method, path);
    return send(res, 404, { code: "not_found", message: "Not found." });
  }
  const rest = path.slice(base.length);
  const owner = isOwner(req);
  const caps = capabilitiesFor(owner);
  const body = method === "GET" || method === "DELETE" ? null : await readBody(req);
  const ifMatch = req.headers["if-match"] || null;
  state.requests.push({ method, path: rest + (url.search || ""), ifMatch, body });

  // comments
  if (rest === "/comments" && method === "GET") {
    return send(res, 200, { comments: state.comments, capabilities: caps });
  }
  if (rest === "/comments" && method === "POST") {
    const now = "2027-01-01T10:0" + Math.min(9, state.comments.length) + ":00.000Z";
    const comment = {
      commentId: "c0000000-0000-4000-8000-" + String(state.comments.length + 1).padStart(12, "0"),
      articleId: ARTICLE,
      authorId: owner ? OWNER_ID : MEMBER_ID,
      authorName: owner ? "The Owner" : "Member One",
      parentId: body.parentId || null,
      body: String(body.body || "").trim(),
      anchor: body.anchor || null,
      status: "OPEN",
      createdAt: now,
      updatedAt: now,
      resolvedAt: null,
      resolvedBy: null,
      resolvedByName: "",
    };
    state.comments.push(comment);
    return send(res, 201, { comment, capabilities: caps });
  }
  let m = /^\/comments\/([^/]+)\/resolve$/.exec(rest);
  if (m && method === "POST") {
    const c = state.comments.find((x) => x.commentId === m[1]);
    if (!c) return send(res, 404, { code: "not_found", message: "Comment not found." });
    if (c.parentId) return send(res, 422, { code: "invalid_input", message: "Resolve the thread, not a reply." });
    const resolved = body && typeof body.resolved === "boolean" ? body.resolved : true;
    c.status = resolved ? "RESOLVED" : "OPEN";
    c.resolvedAt = resolved ? "2027-01-01T10:10:00.000Z" : null;
    c.resolvedBy = resolved ? (owner ? OWNER_ID : MEMBER_ID) : null;
    c.resolvedByName = resolved ? (owner ? "The Owner" : "Member One") : "";
    return send(res, 200, { comment: c, capabilities: caps });
  }
  m = /^\/comments\/([^/]+)$/.exec(rest);
  if (m && method === "DELETE") {
    const idx = state.comments.findIndex((x) => x.commentId === m[1]);
    if (idx < 0) return send(res, 404, { code: "not_found", message: "Comment not found." });
    const replies = state.comments.filter((x) => x.parentId === m[1]).length;
    state.comments = state.comments.filter((x) => x.commentId !== m[1] && x.parentId !== m[1]);
    return send(res, 200, { commentId: m[1], articleId: ARTICLE, removed: true, deletedCount: 1 + replies, capabilities: caps });
  }
  // suggestions
  if (rest === "/suggestions" && method === "GET") {
    return send(res, 200, { suggestions: state.suggestions, capabilities: caps });
  }
  if (rest === "/suggestions" && method === "POST") {
    const sug = {
      suggestionId: "b0000000-0000-4000-8000-" + String(state.suggestions.length + 1).padStart(12, "0"),
      articleId: ARTICLE,
      authorId: owner ? OWNER_ID : MEMBER_ID,
      authorName: owner ? "The Owner" : "Member One",
      kind: body.kind,
      blockIndex: body.blockIndex,
      start: body.start,
      end: body.end,
      originalText: body.originalText,
      proposedText: body.proposedText,
      status: "PENDING",
      createdAt: "2027-01-01T10:20:00.000Z",
      decidedAt: null,
      decidedBy: null,
      decidedByName: "",
    };
    state.suggestions.push(sug);
    return send(res, 201, { suggestion: sug, capabilities: caps });
  }
  m = /^\/suggestions\/([^/]+)\/(accept|reject)$/.exec(rest);
  if (m && method === "POST") {
    const sug = state.suggestions.find((x) => x.suggestionId === m[1]);
    if (!sug) return send(res, 404, { code: "not_found", message: "Suggestion not found." });
    if (m[2] === "accept") {
      if (owner) return send(res, 403, { code: "forbidden", message: "Only the article's author can accept changes." });
      if (sug.status !== "PENDING") return send(res, 409, { code: "suggestion_decided", message: "This suggestion has already been decided." });
      if (ifMatch !== '"' + state.version + '"') {
        return send(res, 409, { code: "conflict", message: "The article changed since it was loaded; reload and retry.", currentVersion: state.version, savedAt: state.savedAt });
      }
      if (!applySuggestionToState(sug)) return send(res, 409, { code: "suggestion_stale", message: "The article text changed since this suggestion was made." });
      state.version += 1;
      state.savedAt = "2027-01-01T10:30:00.000Z";
      sug.status = "ACCEPTED";
      sug.decidedAt = state.savedAt;
      sug.decidedBy = MEMBER_ID;
      sug.decidedByName = "Member One";
      return send(res, 200, dto({ suggestion: sug, capabilities: caps }), { ETag: '"' + state.version + '"' });
    }
    if (sug.status !== "PENDING") return send(res, 409, { code: "suggestion_decided", message: "This suggestion has already been decided." });
    sug.status = "REJECTED";
    sug.decidedAt = "2027-01-01T10:31:00.000Z";
    sug.decidedBy = owner ? OWNER_ID : MEMBER_ID;
    sug.decidedByName = owner ? "The Owner" : "Member One";
    return send(res, 200, { suggestion: sug, version: state.version, capabilities: caps });
  }
  // versions
  if (rest === "/versions" && method === "GET") {
    return send(res, 200, { articleId: ARTICLE, workingVersion: state.version, entries: state.entries, capabilities: caps });
  }
  if (rest === "/versions" && method === "POST") {
    if (ifMatch !== '"' + state.version + '"') {
      return send(res, 409, { code: "conflict", message: "The article changed since it was loaded; reload and retry.", currentVersion: state.version, savedAt: state.savedAt });
    }
    markupIdCounter += 1;
    const id = "70000000-0000-4000-8000-" + String(markupIdCounter).padStart(12, "0");
    const versionNo = state.entries.filter((e) => e.kind === "SNAPSHOT").length + 1;
    const label = (body && body.label ? String(body.label).trim() : "") || "Snapshot " + versionNo;
    state.snapshots[id] = editableSnapshot();
    const entry = {
      id,
      kind: "SNAPSHOT",
      versionNo,
      label,
      origin: "MANUAL",
      sourceRevisionId: null,
      title: state.title,
      createdBy: MEMBER_ID,
      createdByName: "Member One",
      createdAt: "2027-01-01T10:40:00.000Z",
      hasSnapshot: true,
    };
    state.entries.unshift(entry);
    return send(res, 201, { version: { ...entry, workingVersion: state.version }, capabilities: caps });
  }
  m = /^\/versions\/([^/]+)\/restore$/.exec(rest);
  if (m && method === "POST") {
    if (owner) return send(res, 403, { code: "forbidden", message: "Only the article's author can restore versions." });
    const entry = state.entries.find((e) => e.id === m[1]);
    if (!entry) return send(res, 404, { code: "not_found", message: "Version not found." });
    if (entry.kind === "REVISION" || !state.snapshots[m[1]]) {
      return send(res, 409, { code: "version_has_no_snapshot", message: "This revision has no working-copy snapshot and cannot be restored. Open it read-only instead." });
    }
    if (ifMatch !== '"' + state.version + '"') {
      return send(res, 409, { code: "conflict", message: "The article changed since it was loaded; reload and retry.", currentVersion: state.version, savedAt: state.savedAt });
    }
    markupIdCounter += 1;
    const backupId = "70000000-0000-4000-8000-" + String(markupIdCounter).padStart(12, "0");
    const backupNo = state.entries.filter((e) => e.kind === "SNAPSHOT").length + 1;
    state.snapshots[backupId] = editableSnapshot();
    state.entries.unshift({
      id: backupId,
      kind: "SNAPSHOT",
      versionNo: backupNo,
      label: "Before restore of version " + (entry.versionNo || 1),
      origin: "RESTORE_BACKUP",
      sourceRevisionId: null,
      title: state.title,
      createdBy: MEMBER_ID,
      createdByName: "Member One",
      createdAt: "2027-01-01T10:45:00.000Z",
      hasSnapshot: true,
    });
    const snap = state.snapshots[m[1]];
    state.title = snap.title;
    state.summary = snap.summary;
    state.seoDescription = snap.seoDescription;
    state.document = JSON.parse(JSON.stringify(snap.document));
    state.sources = JSON.parse(JSON.stringify(snap.sources || []));
    state.version += 1;
    state.savedAt = "2027-01-01T10:46:00.000Z";
    return send(
      res,
      200,
      dto({ restoredFrom: m[1], backupVersionId: backupId, backupVersionNo: backupNo, capabilities: caps }),
      { ETag: '"' + state.version + '"' },
    );
  }
  m = /^\/versions\/([^/]+)$/.exec(rest);
  if (m && method === "GET") {
    const entry = state.entries.find((e) => e.id === m[1]);
    if (!entry) return send(res, 404, { code: "not_found", message: "Version not found." });
    if (entry.kind === "REVISION") {
      return send(res, 200, {
        kind: "REVISION",
        revisionId: entry.id,
        articleId: ARTICLE,
        revisionNo: entry.revisionNo,
        label: entry.label,
        title: entry.title,
        bodyMarkdown: "# Intro\n\nThe parish register records a burial.",
        excerpt: state.summary,
        seoDescription: "",
        contentHash: "a".repeat(64),
        createdBy: entry.createdBy,
        createdByName: entry.createdByName,
        createdAt: entry.createdAt,
        hasSnapshot: false,
        versionId: null,
        capabilities: caps,
      });
    }
    return send(res, 200, {
      kind: "SNAPSHOT",
      versionId: entry.id,
      articleId: ARTICLE,
      versionNo: entry.versionNo,
      label: entry.label,
      origin: entry.origin,
      sourceRevisionId: entry.sourceRevisionId,
      snapshot: state.snapshots[entry.id],
      createdBy: entry.createdBy,
      createdByName: entry.createdByName,
      createdAt: entry.createdAt,
      hasSnapshot: true,
      capabilities: caps,
    });
  }
  if (rest === "/compare" && method === "GET") {
    const a = compareTexts(url.searchParams.get("a") || "");
    const b = compareTexts(url.searchParams.get("b") || "working");
    if (!a || !b) return send(res, 404, { code: "not_found", message: "Version not found." });
    const aSet = new Set(a.lines);
    const bSet = new Set(b.lines);
    const lines = [];
    let added = 0;
    let removed = 0;
    let unchanged = 0;
    for (const text of a.lines) {
      if (bSet.has(text)) {
        lines.push({ type: "same", text });
        unchanged += 1;
      } else {
        lines.push({ type: "removed", text });
        removed += 1;
      }
    }
    for (const text of b.lines) {
      if (!aSet.has(text)) {
        lines.push({ type: "added", text });
        added += 1;
      }
    }
    return send(res, 200, {
      a: a.meta,
      b: b.meta,
      lines,
      summary: { added, removed, unchanged },
      capabilities: caps,
    });
  }
  if (rest === "/working-copy" && method === "PUT") {
    state.title = body.title;
    state.summary = body.summary;
    state.seoDescription = body.seoDescription;
    state.document = body.document;
    state.version += 1;
    state.savedAt = "2027-01-01T10:50:00.000Z";
    return send(res, 200, { version: state.version, savedAt: state.savedAt, checklist: checklist() }, { ETag: '"' + state.version + '"' });
  }
  if (rest === "" && method === "GET") {
    return send(res, 200, dto({ capabilities: caps }));
  }
  return send(res, 404, { code: "not_found", message: "Not found." });
});

await new Promise((resolve) => server.listen(PORT, "127.0.0.1", resolve));

/* ------------------------------------------------------------------ browser */

const browser = await chromium.launch();
const pageErrors = [];
const consoleErrors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on("pageerror", (err) => pageErrors.push(String(err)));
page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});

const origin = `http://127.0.0.1:${PORT}`;
const requestsSince = (from) => state.requests.slice(from);
const lastRequest = () => state.requests[state.requests.length - 1];

async function selectText(blockIndex, start, end) {
  await page.evaluate(
    ({ blockIndex, start, end }) => {
      const doc = document.getElementById("ed-doc");
      const el = Array.from(doc.children)[blockIndex];
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false);
      let node;
      let pos = 0;
      let startNode = null;
      let endNode = null;
      let startOff = 0;
      let endOff = 0;
      while ((node = walker.nextNode())) {
        const len = node.nodeValue.length;
        if (!startNode && start >= pos && start <= pos + len) {
          startNode = node;
          startOff = start - pos;
        }
        if (!endNode && end >= pos && end <= pos + len) {
          endNode = node;
          endOff = end - pos;
        }
        pos += len;
      }
      const range = document.createRange();
      range.setStart(startNode, startOff);
      range.setEnd(endNode, endOff);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    },
    { blockIndex, start, end },
  );
}

try {
  await page.goto(origin + "/");
  await page.waitForFunction(() => {
    const el = document.getElementById("ed-collab-comment-count");
    return el && el.textContent === "0";
  });
  assert.equal(await page.locator("#ed-collab-suggestion-count").textContent(), "0");

  /* ---- 1. comments ---- */
  await selectText(1, 4, 19); // "parish register" (before switching tabs)
  await page.click('#ed-tab-review');
  await page.click('#ed-ribbon-review [data-act="comments"]');
  await page.waitForSelector("#ed-dlg-comments[open]");
  await page.waitForFunction(() => {
    const q = document.getElementById("ed-comment-anchor-quote");
    return q && q.textContent === "parish register";
  });
  await page.fill("#ed-comment-body", "Please verify the register date.");
  let mark = state.requests.length;
  await page.click('#ed-dlg-comments [data-act="comment-add"]');
  await page.waitForFunction(() => document.querySelectorAll("#ed-comment-list .ed-comment").length === 1);
  const commentReq = requestsSince(mark).find((r) => r.method === "POST" && r.path === "/comments");
  assert.deepEqual(commentReq.body, {
    body: "Please verify the register date.",
    anchor: { blockIndex: 1, start: 4, end: 19, quote: "parish register" },
  });
  await page.waitForFunction(() => document.getElementById("ed-collab-comment-count").textContent === "1");
  assert.ok(
    await page.evaluate(() => Array.from(document.getElementById("ed-doc").children)[1].className.includes("ed-has-comment")),
    "anchored block gets the comment marker",
  );

  // reply
  await page.click('#ed-comment-list [data-act="comment-reply"]');
  await page.waitForSelector("#ed-comment-reply-form:not([hidden])");
  await page.fill("#ed-comment-reply-body", "Checked the original folio.");
  await page.click('#ed-dlg-comments [data-act="comment-reply-submit"]');
  await page.waitForFunction(() => document.querySelectorAll("#ed-comment-list .ed-comment").length === 2);
  assert.ok((await page.locator("#ed-comment-list .ed-comment-reply").textContent()).includes("Checked the original folio."));

  // resolve -> count 0, marker cleared; reopen -> 1
  await page.click('#ed-comment-list [data-act="comment-resolve"]');
  await page.waitForFunction(() => document.getElementById("ed-collab-comment-count").textContent === "0");
  assert.equal(
    await page.evaluate(() => Array.from(document.getElementById("ed-doc").children)[1].className.includes("ed-has-comment")),
    false,
  );
  await page.click('#ed-comment-list [data-act="comment-resolve"]'); // Reopen
  await page.waitForFunction(() => document.getElementById("ed-collab-comment-count").textContent === "1");

  // delete root -> replies cascade, empty state
  await page.click('#ed-comment-list [data-act="comment-delete"]');
  await page.waitForFunction(() => document.getElementById("ed-comment-list").textContent.includes("No comments yet"));
  assert.equal(state.comments.length, 0);
  await page.click('#ed-dlg-comments [data-act="dlg-close"]');

  /* ---- 2. suggesting / track changes ---- */
  await selectText(1, 20, 37); // "records a burial."
  await page.click('#ed-ribbon-review [data-act="suggesting"]');
  await page.waitForSelector("#ed-dlg-changes[open]");
  assert.equal(await page.getAttribute("[data-ed-root]", "data-suggesting"), "true");
  assert.equal(await page.getAttribute("#ed-doc", "contenteditable"), "false");
  await page.waitForFunction(() => {
    const q = document.getElementById("ed-suggest-selection-quote");
    return q && q.textContent === "records a burial.";
  });
  await page.fill("#ed-suggest-text", "notes a burial.");
  mark = state.requests.length;
  await page.click('#ed-dlg-changes [data-act="suggest-replace"]');
  await page.waitForFunction(() => document.querySelectorAll("#ed-suggestion-list .ed-suggest-row").length === 1);
  const replaceReq = requestsSince(mark).find((r) => r.method === "POST" && r.path === "/suggestions");
  assert.deepEqual(replaceReq.body, {
    kind: "replace",
    blockIndex: 1,
    start: 20,
    end: 37,
    originalText: "records a burial.",
    proposedText: "notes a burial.",
  });
  await page.waitForFunction(() => document.getElementById("ed-collab-suggestion-count").textContent === "1");
  assert.ok(
    await page.evaluate(() => Array.from(document.getElementById("ed-doc").children)[1].className.includes("ed-has-suggestion")),
    "suggested block gets the suggestion marker",
  );

  // whole-paragraph deletion suggestion on block 0 via the block chooser
  await page.evaluate(() => {
    const radios = Array.from(document.querySelectorAll('#ed-suggest-blocks input[type="radio"]'));
    const target = radios.find((r) => r.value === "0");
    target.checked = true;
  });
  mark = state.requests.length;
  await page.click('#ed-dlg-changes [data-act="suggest-delete"]');
  await page.waitForFunction(() => document.querySelectorAll("#ed-suggestion-list .ed-suggest-row").length === 2);
  const deleteReq = requestsSince(mark).find((r) => r.method === "POST" && r.path === "/suggestions");
  assert.deepEqual(deleteReq.body, {
    kind: "delete",
    blockIndex: 0,
    start: 0,
    end: 5,
    originalText: "Intro",
    proposedText: "",
  });
  await page.waitForFunction(() => document.getElementById("ed-collab-suggestion-count").textContent === "2");

  // accept the replacement (first pending row), If-Match = "1"
  mark = state.requests.length;
  await page.click('#ed-suggestion-list .ed-suggest-row [data-act="suggestion-accept"]');
  await page.waitForFunction(() => document.getElementById("ed-doc").textContent.includes("The parish register notes a burial."));
  const acceptReq = requestsSince(mark).find((r) => r.method === "POST" && /\/accept$/.test(r.path));
  assert.equal(acceptReq.ifMatch, '"1"');
  assert.equal(await page.getAttribute("[data-ed-root]", "data-version"), "2");
  await page.waitForFunction(() => document.getElementById("ed-collab-suggestion-count").textContent === "1");
  assert.ok(
    await page.evaluate(() => document.querySelector("#ed-suggestion-list").textContent.includes("accepted")),
    "accepted status shown in the list",
  );

  // reject the remaining delete suggestion
  mark = state.requests.length;
  await page.click('#ed-suggestion-list .ed-suggest-row [data-act="suggestion-reject"]');
  await page.waitForFunction(() => document.getElementById("ed-collab-suggestion-count").textContent === "0");
  const rejectReq = requestsSince(mark).find((r) => r.method === "POST" && /\/reject$/.test(r.path));
  assert.ok(rejectReq);
  assert.equal(await page.locator("#ed-doc h1").textContent(), "Intro");
  assert.equal(
    await page.evaluate(() => Array.from(document.getElementById("ed-doc").children)[0].className.includes("ed-has-suggestion")),
    false,
  );

  // close the modal dialog, then toggle Suggesting off -> editable again
  await page.click('#ed-dlg-changes [data-act="dlg-close"]');
  await page.click('#ed-ribbon-review [data-act="suggesting"]');
  assert.equal(await page.getAttribute("[data-ed-root]", "data-suggesting"), "false");
  assert.equal(await page.getAttribute("#ed-doc", "contenteditable"), "true");

  /* ---- 3. version history ---- */
  await page.click('.qat [data-act="versions"]'); // the promoted title-bar History button
  await page.waitForSelector("#ed-dlg-versions[open]");
  await page.waitForFunction(() => document.querySelectorAll("#ed-version-list .ed-version-row").length === 3);
  await page.fill("#ed-version-label", "After edits");
  mark = state.requests.length;
  await page.click('#ed-dlg-versions [data-act="version-save"]');
  await page.waitForFunction(() => document.querySelectorAll("#ed-version-list .ed-version-row").length === 4);
  const saveVersionReq = requestsSince(mark).find((r) => r.method === "POST" && r.path === "/versions");
  assert.equal(saveVersionReq.ifMatch, '"2"');
  assert.deepEqual(saveVersionReq.body, { label: "After edits" });
  assert.ok((await page.locator("#ed-version-list").textContent()).includes("After edits"));

  // view the initial snapshot read-only
  await page.click(`#ed-version-list [data-version-id="${V_INITIAL}"] [data-act="version-open"]`);
  await page.waitForSelector("#ed-version-view:not([hidden])");
  await page.waitForFunction(
    (id) => {
      const view = document.getElementById("ed-version-view");
      return view.textContent.includes("The parish register records a burial.") && view.getAttribute("data-view") !== id;
    },
    V_INITIAL,
  );
  assert.ok((await page.locator("#ed-version-view").textContent()).includes("Essex at war"));

  // legacy revision: read-only view, no Restore button on its row
  assert.equal(await page.locator(`#ed-version-list [data-version-id="${R_LEGACY}"] [data-act="version-restore"]`).count(), 0);
  await page.click(`#ed-version-list [data-version-id="${R_LEGACY}"] [data-act="version-open"]`);
  await page.waitForFunction(() => document.getElementById("ed-version-view").textContent.includes("Read-only revision"));
  assert.ok((await page.locator("#ed-version-view").textContent()).includes("The parish register records a burial."));

  // hostile markup snapshot: rendered as literal text, never HTML
  await page.click(`#ed-version-list [data-version-id="${V_MARKUP}"] [data-act="version-open"]`);
  await page.waitForFunction(() => document.getElementById("ed-version-view").textContent.includes("Unsafe heading"));
  const viewSafety = await page.evaluate(() => {
    const view = document.getElementById("ed-version-view");
    return {
      imgs: view.querySelectorAll("img").length,
      scripts: view.querySelectorAll("script").length,
      bold: view.querySelectorAll("b").length,
      text: view.textContent,
      xss: typeof window.__xss,
    };
  });
  assert.equal(viewSafety.imgs, 0);
  assert.equal(viewSafety.scripts, 0);
  // The only <b> is the view header's own label element; hostile markup stays text.
  assert.equal(viewSafety.bold, 1);
  assert.equal(viewSafety.xss, "undefined");
  assert.ok(viewSafety.text.includes("<b>Unsafe heading</b>"));
  assert.ok(viewSafety.text.includes('<img src=x onerror="window.__xss=1">'));

  // restore the initial snapshot (two-step confirm), If-Match = "2"
  const restoreBtn = page.locator(`#ed-version-list [data-version-id="${V_INITIAL}"] [data-act="version-restore"]`);
  await restoreBtn.click();
  assert.equal(await restoreBtn.textContent(), "Confirm restore");
  mark = state.requests.length;
  await restoreBtn.click();
  await page.waitForFunction(() => document.getElementById("ed-doc").textContent.includes("The parish register records a burial."));
  const restoreReq = requestsSince(mark).find((r) => r.method === "POST" && /\/restore$/.test(r.path));
  assert.equal(restoreReq.ifMatch, '"2"');
  assert.equal(await page.getAttribute("[data-ed-root]", "data-version"), "3");
  await page.waitForFunction(() => {
    const list = document.getElementById("ed-version-list");
    return list && list.textContent.includes("Before restore of version 1");
  });
  await page.click('#ed-dlg-versions [data-act="dlg-close"]');

  /* ---- 4. compare ---- */
  await page.click('#ed-ribbon-review [data-act="compare"]');
  await page.waitForSelector("#ed-dlg-compare[open]");
  await page.waitForFunction(() => document.querySelectorAll("#ed-compare-a option").length >= 4);
  const afterEditsEntry = state.entries.find((e) => e.label === "After edits");
  await page.selectOption("#ed-compare-a", afterEditsEntry.id);
  await page.selectOption("#ed-compare-b", "working");
  mark = state.requests.length;
  await page.click('#ed-dlg-compare [data-act="compare-run"]');
  await page.waitForFunction(() => document.querySelectorAll("#ed-compare-result .ed-diff-line").length > 0);
  const compareReq = requestsSince(mark).find((r) => r.method === "GET" && r.path.startsWith("/compare"));
  assert.ok(compareReq.path.includes("a=" + afterEditsEntry.id));
  assert.ok(compareReq.path.includes("b=working"));
  assert.ok((await page.locator("#ed-compare-result .ed-diff-removed").textContent()).includes("The parish register notes a burial."));
  assert.ok((await page.locator("#ed-compare-result .ed-diff-added").textContent()).includes("The parish register records a burial."));
  assert.ok((await page.locator("#ed-compare-result .ed-diff-summary").textContent()).includes("1 added"));
  await page.click('#ed-dlg-compare [data-act="dlg-close"]');

  /* ---- 5. OWNER reviewer page: author-only controls disabled honestly ---- */
  await page.goto(origin + "/owner");
  await page.waitForFunction(() => document.getElementById("ed-collab-comment-count").textContent === "0");
  await page.click('#ed-tab-review');
  await page.click('#ed-ribbon-review [data-act="accept-changes"]');
  await page.waitForSelector("#ed-dlg-changes[open]");
  await page.waitForFunction(() => document.querySelectorAll("#ed-suggestion-list .ed-suggest-row").length >= 2);
  // An OWNER reviewer CAN propose (canModerate) but cannot accept (author only).
  await page.fill("#ed-suggest-text", " Owner addition.");
  await page.click('#ed-dlg-changes [data-act="suggest-insert"]');
  await page.waitForFunction(() => document.querySelectorAll('#ed-suggestion-list [data-act="suggestion-accept"]').length === 1);
  const disabledAccept = await page.evaluate(() => {
    const btn = document.querySelector('#ed-suggestion-list [data-act="suggestion-accept"]');
    return { disabled: btn.disabled, title: btn.getAttribute("title"), label: btn.textContent };
  });
  assert.equal(disabledAccept.disabled, true);
  assert.ok(disabledAccept.title.includes("Only the article's author can accept changes."));
  await page.click('#ed-dlg-changes [data-act="dlg-close"]');
  await page.click('#ed-ribbon-review [data-act="versions"]');
  await page.waitForSelector("#ed-dlg-versions[open]");
  await page.waitForFunction(() => document.querySelectorAll("#ed-version-list [data-act='version-restore']").length > 0);
  const restoreState = await page.evaluate(() => {
    const btn = document.querySelector('#ed-version-list [data-act="version-restore"]');
    return { disabled: btn.disabled, title: btn.getAttribute("title") };
  });
  assert.equal(restoreState.disabled, true);
  assert.ok(restoreState.title.includes("Only the article's author can restore versions."));
  // Compare still works for the OWNER reviewer.
  await page.click('#ed-dlg-versions [data-act="dlg-close"]');
  await page.click('#ed-ribbon-review [data-act="compare"]');
  await page.waitForSelector("#ed-dlg-compare[open]");
  await page.waitForFunction(() => document.querySelectorAll("#ed-compare-a option").length >= 4);
  await page.selectOption("#ed-compare-a", V_INITIAL);
  await page.selectOption("#ed-compare-b", "working");
  await page.click('#ed-dlg-compare [data-act="compare-run"]');
  await page.waitForFunction(() => document.getElementById("ed-compare-result").textContent.includes("The two texts are identical."));

  /* ---- safety + console gates ---- */
  const xss = await page.evaluate(() => typeof window.__xss);
  assert.equal(xss, "undefined", "no injected script executed");
  const pageHtmlAfter = await page.content();
  assert.ok(!pageHtmlAfter.includes("<script>window.__xss=2</script>"), "hostile snapshot markup never becomes live HTML");
  assert.deepEqual(pageErrors, [], "no page errors");
  assert.deepEqual(consoleErrors, [], "no console errors");

  console.log(
    JSON.stringify(
      {
        status: "PASS",
        port: PORT,
        journeys: [
          "comments: anchored create/reply/resolve/reopen/delete + markers + counter",
          "suggesting: read-only mode, selection replace suggestion, block-chooser delete suggestion, accept mutates + saves (If-Match), reject, toggle off",
          "versions: save snapshot (If-Match), read-only snapshot + legacy revision views, two-step restore with backup, If-Match",
          "compare: select two entries, safe diff with added/removed",
          "safe rendering: hostile markup stays literal text, window.__xss undefined",
          "OWNER reviewer: accept/restore disabled with author-only reasons, compare works",
        ],
        requestsObserved: state.requests.length,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

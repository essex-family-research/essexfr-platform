/**
 * V50-04 M4 — `renderEditorMain(model)` (design §Complete control inventory,
 * §Shell mobile engine, mockup `write-editor-mockup-v3.html`).
 *
 * Produces the `<main>` fragment the integrator wraps with
 * `renderDashboardContent`. The markup follows the approved mockup's title
 * bar / 9 tabs / ribbon / canvas / right panel / status bar, but every button
 * is decided by the design inventory, never by the mockup picture:
 *
 *   K  → rendered enabled with a real `data-act` handler in EDITOR_SCRIPT
 *   D  → rendered `aria-disabled` with a reason tooltip (Version history)
 *   C  → not rendered at all (no decorative enabled buttons)
 *
 * The sidebar, W logo and title-bar avatar are absent by design (M3 owns the
 * one shared shell). All model strings pass through escapeHtml/escapeAttr;
 * `discoverCardHtml` is the integrator's trusted SSR card fragment and is
 * inserted verbatim.
 */

import { escapeAttr, escapeHtml } from "../design/components";
import { initialsOf } from "../dashboard/types";
import { WALL_HREF } from "../shell/nav";
import {
  EDITOR_LICENCES,
  type EditorBlock,
  type EditorChecklistItem,
  type EditorFacetOption,
  type EditorImage,
  type EditorModel,
  type EditorRun,
  type EditorSaveState,
  type EditorShareRecipient,
  type EditorSource,
  type EditorStatus,
  type EditorVisibility,
} from "./types";

/* ------------------------------------------------------------------ icons */

/** Feather-style paths, same vocabulary as the mockup icon set. */
const ICONS: Record<string, string> = {
  img: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-4.5-4.5L6 21"/>',
  link:
    '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  quote:
    '<path d="M10 11H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v7a4 4 0 0 1-4 4M20 11h-4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v7a4 4 0 0 1-4 4"/>',
  check:
    '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  num: '<path d="M10 6h11M10 12h11M10 18h11M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>',
  doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h6"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
  back: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 3"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  users:
    '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9"/>',
  globe:
    '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash:
    '<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>',
  edit: '<path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>',
};

function iconSvg(name: string): string {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name] ?? ""}</svg>`;
}

/* ------------------------------------------------------------------ tabs */

interface RibbonTab {
  id: string;
  label: string;
}

/** Exactly the mockup's nine tabs; Research keeps the burgundy treatment. */
const RIBBON_TABS: readonly RibbonTab[] = [
  { id: "file", label: "File" },
  { id: "home", label: "Home" },
  { id: "insert", label: "Insert" },
  { id: "design", label: "Design" },
  { id: "layout", label: "Layout" },
  { id: "refs", label: "References" },
  { id: "review", label: "Review" },
  { id: "view", label: "View" },
  { id: "research", label: "Research" },
];

/* --------------------------------------------------------- ribbon builders */

function group(label: string, inner: string): string {
  return `<div class="group"><div class="grow">${inner}</div><div class="glabel">${escapeHtml(label)}</div></div>`;
}

/** K control, large mockup tile. */
function big(act: string, icon: string, label: string): string {
  return `<button type="button" class="big" data-act="${escapeAttr(act)}">${iconSvg(icon)}<span>${escapeHtml(label)}</span></button>`;
}

/** K control, small icon/letter button (with an accessible name). */
function sm(act: string, innerHtml: string, label: string, pressed?: boolean): string {
  return `<button type="button" class="sm" data-act="${escapeAttr(act)}" aria-label="${escapeAttr(label)}" title="${escapeAttr(label)}"${
    pressed === undefined ? "" : ` aria-pressed="${pressed ? "true" : "false"}"`
  }>${innerHtml}</button>`;
}

/** Small button that also shows its text (mockup's inline Find/Check rows). */
function smWide(act: string, icon: string, label: string): string {
  return `<button type="button" class="sm sm--wide" data-act="${escapeAttr(act)}">${iconSvg(
    icon,
  )}<span>${escapeHtml(label)}</span></button>`;
}

/** Style tile (Styles group / Editorial theme). */
function styleTile(act: string, title: string, sub: string, opts: { on?: boolean; sample?: string } = {}): string {
  return `<button type="button" class="style${opts.on ? " on" : ""}" data-act="${escapeAttr(
    act,
  )}" aria-pressed="${opts.on ? "true" : "false"}"><b${opts.sample ? ` style="${opts.sample}"` : ""}>${escapeHtml(
    title,
  )}</b><span>${escapeHtml(sub)}</span></button>`;
}

/**
 * Ribbon content per tab — K controls only. Cut (C) mockup controls are
 * absent: Clipboard (native), subscript/super/colour/highlight, alignment/
 * indent/line-spacing, Documents/Map/Family tree/Timeline/Place/Table,
 * Footnote, AI assist/Dictate, Modern/Archive themes, colour swatches,
 * Margins/Columns/Page size/Wrap text, citation style selects, Record image/
 * Archive ref/Verify links, Readability/AI review/collaboration/Versions/
 * Compare, Print/Web layout/Fit page, Person/Parish/Date check/Historic map,
 * Transcribe/Summarise/Fact check/Duplicate check, Share preview.
 */
function ribbonFor(tabId: string): string {
  switch (tabId) {
    case "file":
      return (
        group(
          "File",
          big("save-now", "save", "Save now") +
            `<a class="big" href="${escapeAttr(WALL_HREF)}" data-act="back-to-research" data-href="${escapeAttr(
              WALL_HREF,
            )}">${iconSvg("back")}<span>Back to My research</span></a>`,
        )
      );
    case "home":
      return (
        group(
          "Font",
          `<div class="rows"><div class="row-inline">${sm("bold", "<b>B</b>", "Bold")}${sm(
            "italic",
            "<i>I</i>",
            "Italic",
          )}${sm("underline", "<u>U</u>", "Underline")}${sm("strike", "<s>S</s>", "Strikethrough")}</div></div>`,
        ) +
        group(
          "Paragraph",
          `<div class="rows"><div class="row-inline">${sm(
            "list-bullet",
            iconSvg("list"),
            "Bulleted list",
          )}${sm("list-number", iconSvg("num"), "Numbered list")}</div><div class="row-inline">${sm(
            "block-quote",
            iconSvg("quote"),
            "Quote",
          )}</div></div>`,
        ) +
        group(
          "Styles",
          `<div class="styles">${styleTile("block-normal", "Normal", "Body text", {
            on: true,
            sample: "font-size:15px",
          })}${styleTile("block-h1", "Heading 1", "Section", { sample: "font-size:19px" })}${styleTile(
            "block-h2",
            "Heading 2",
            "Subsection",
            { sample: "font-size:16px;color:#7a1f2b" },
          )}${styleTile("block-quote", "Quote", "Pull quote", { sample: "font-style:italic" })}</div>`,
        ) +
        group("Editing", `<div class="rows"><div class="row-inline">${smWide("find", "search", "Find")}${smWide(
          "check",
          "check",
          "Check",
        )}</div></div>`)
      );
    case "insert":
      return (
        group("Media", big("pictures", "img", "Pictures")) +
        group("Text", big("insert-quote", "quote", "Quote") + big("insert-link", "link", "Link"))
      );
    case "design":
      return (
        group(
          "Article theme",
          `<div class="styles">${styleTile("theme-editorial", "Editorial", "Serif · burgundy", { on: true })}</div>`,
        ) +
        group("Cover", big("cover-image", "img", "Cover image") + big("card-preview", "eye", "Card preview"))
      );
    case "layout":
      return (
        group("Images", big("figure-left", "img", "Left / right") + big("figure-full", "img", "Full width")) +
        group("Reading", big("reader-view", "eye", "Reader view") + big("accessibility", "check", "Accessibility"))
      );
    case "refs":
      return (
        group(
          "Citations",
          big("insert-citation", "book", "Insert citation") +
            big("find-source", "search", "Find source") +
            big("bibliography", "doc", "Bibliography"),
        )
      );
    case "review":
      return group("Proofing", big("spelling", "check", "Spelling"));
    case "view":
      return (
        group("Views", big("reading", "eye", "Reading")) +
        group(
          "Panels",
          big("outline", "list", "Outline") + big("sources-panel", "search", "Sources") + big("checklist", "check", "Checklist"),
        ) +
        group("Zoom", big("zoom-100", "search", "100%"))
      );
    case "research":
      return (
        group("Explain", big("define-term", "book", "Define term")) +
        group("Trust", big("image-licence", "img", "Image licence")) +
        group("Publish", big("discover-card", "eye", "Discover card") + big("seo-check", "check", "SEO check"))
      );
    default:
      return "";
  }
}

/* ------------------------------------------------------------ title / tabs */

function titleBar(model: EditorModel): string {
  return `<header class="titlebar">
 <label class="ed-visually-hidden" for="ed-title">Document name</label>
 <input class="docname" id="ed-title" type="text" maxlength="120" value="${escapeAttr(model.title)}" autocomplete="off" spellcheck="false">
 <div class="saved" id="ed-saved" data-state="${escapeAttr(model.saveState)}"><i aria-hidden="true"></i><span id="ed-saved-text">${escapeHtml(
   savedText(model.saveState, model.savedAt),
 )}</span></div>
 <nav class="qat" aria-label="Quick actions">
  <button type="button" class="qat-btn" data-act="undo" aria-label="Undo" title="Undo">${iconSvg("undo")}</button>
  <button type="button" class="qat-btn" data-act="redo" aria-label="Redo" title="Redo">${iconSvg("redo")}</button>
  <button type="button" class="qat-btn is-disabled" data-act="version-history" aria-disabled="true" aria-label="Version history" title="Version history arrives in a later change — not available yet">${iconSvg(
    "history",
  )}</button>
 </nav>
 <div class="spacer"></div>
 <button type="button" class="share" data-act="share">Share</button><button type="button" class="publish" data-act="publish">Publish</button>
 <button type="button" class="ed-overflow" data-act="overflow" aria-haspopup="menu" aria-expanded="false" aria-controls="ed-overflow-menu" aria-label="More actions">${iconSvg(
   "more",
 )}</button>
 <div class="ed-menu" id="ed-overflow-menu" role="menu" aria-label="More actions" hidden><button type="button" role="menuitem" data-act="share">Share</button><button type="button" role="menuitem" data-act="publish">Publish</button></div>
</header>`;
}

function tabsHtml(): string {
  const buttons = RIBBON_TABS.map((tab, index) => {
    const on = index === 1; // Home active on load, exactly like the mockup
    return `<button type="button" role="tab" id="ed-tab-${escapeAttr(tab.id)}" data-tab="${escapeAttr(
      tab.id,
    )}" aria-controls="ed-ribbon-${escapeAttr(tab.id)}" aria-selected="${on ? "true" : "false"}" tabindex="${
      on ? "0" : "-1"
    }"${on ? ' class="on"' : ""}${tab.id === "research" && !on ? ' class="research"' : ""}>${escapeHtml(tab.label)}</button>`;
  }).join("");
  const panels = RIBBON_TABS.map((tab, index) => {
    const hidden = index === 1 ? "" : " hidden";
    return `<div class="ribbon" role="tabpanel" id="ed-ribbon-${escapeAttr(tab.id)}" aria-labelledby="ed-tab-${escapeAttr(
      tab.id,
    )}" tabindex="0"${hidden}>${ribbonFor(tab.id)}</div>`;
  }).join("");
  return `<nav class="tabs" id="ed-tabs" role="tablist" aria-label="Editor ribbon tabs">${buttons}</nav>
<div class="ribbons" id="ribbons">${panels}</div>`;
}

/* ------------------------------------------------------------- checklist */

const CHECK_LABELS: Record<string, string> = {
  title: "Title set (1–120 characters)",
  summary: "Summary written (40–300 characters)",
  body: "Body at least 100 words with a heading",
  source: "At least one cited source",
  cover: "Cover image attached",
  imageMetadata: "Alt, licence and credit on every image",
  seo: "Search description (50–160 characters)",
  topics: "Topics chosen (1–10)",
  secondImage: "Second image with a caption",
  subheading: "Subheading (Heading 2) present",
  termCoverage: "Terms explained",
};

function checklistItemHtml(item: EditorChecklistItem): string {
  const label = CHECK_LABELS[item.id] ?? item.id;
  return `<div class="check${item.passed ? "" : " warn"}" data-check="${escapeAttr(item.id)}"${
    item.blocking ? ' data-blocking="true"' : ""
  }><i aria-hidden="true">${item.passed ? "✓" : "!"}</i><span><span class="ed-visually-hidden">${
    item.passed ? "Passed: " : "Failed: "
  }</span>${escapeHtml(label)}<span class="check-detail">${escapeHtml(item.detail)}</span></span></div>`;
}

/* ------------------------------------------------------------- sidecar: sources */

function citationOrder(blocks: readonly EditorBlock[]): Map<string, number> {
  const order = new Map<string, number>();
  for (const block of blocks) {
    if (block.type === "figure") continue;
    for (const run of block.runs) {
      if (run.citationId && !order.has(run.citationId)) {
        order.set(run.citationId, order.size + 1);
      }
    }
  }
  return order;
}

function bibliographyHtml(model: EditorModel, order: Map<string, number>): string {
  const items = [...order.entries()]
    .sort((a, b) => a[1] - b[1])
    .map(([sourceId]) => {
      const source = model.sources.find((s) => s.id === sourceId);
      if (!source) return "";
      const text = source.citationText.trim() || source.label;
      return `<li data-ed-bib="${escapeAttr(source.id)}">${escapeHtml(text)}</li>`;
    })
    .join("");
  if (!items) return "";
  return `<div class="refs" id="ed-bibliography" data-ed-synthetic="bibliography" contenteditable="false"><div class="refs-h">References</div><ol id="ed-bibliography-list">${items}</ol></div>`;
}

/* ------------------------------------------------------------- document */

function isHttps(url: string | undefined): url is string {
  return typeof url === "string" && /^https:\/\/\S+$/i.test(url.trim());
}

function inlineRuns(runs: readonly EditorRun[], order: Map<string, number>): string {
  return runs
    .map((run) => {
      let html = escapeHtml(run.text);
      const marks = run.marks ?? [];
      if (marks.includes("bold")) html = `<strong>${html}</strong>`;
      if (marks.includes("italic")) html = `<em>${html}</em>`;
      if (marks.includes("underline")) html = `<u>${html}</u>`;
      if (marks.includes("strike")) html = `<s>${html}</s>`;
      if (run.termId) {
        html = `<span class="term" data-ed-term="${escapeAttr(run.termId)}">${html}</span>`;
      }
      if (isHttps(run.link)) {
        html = `<a href="${escapeAttr(run.link.trim())}" rel="noopener noreferrer">${html}</a>`;
      }
      if (run.citationId) {
        const n = order.get(run.citationId) ?? 0;
        html += `<sup class="ed-cite" data-ed-cite="${escapeAttr(run.citationId)}" contenteditable="false">[${n}]</sup>`;
      }
      return html;
    })
    .join("");
}

function blockHtml(block: EditorBlock, order: Map<string, number>): string {
  if (block.type === "figure") {
    const src = `/api/editor/media/${encodeURIComponent(block.mediaId)}`;
    return `<figure class="ed-figure" data-ed-media="${escapeAttr(block.mediaId)}" data-ed-align="${escapeAttr(
      block.alignment,
    )}" contenteditable="false"><img src="${escapeAttr(src)}" alt="${escapeAttr(block.caption)}"><figcaption>${escapeHtml(
      block.caption,
    )}</figcaption></figure>`;
  }
  const inner = inlineRuns(block.runs, order) || "<br>";
  switch (block.type) {
    case "heading1":
      return `<h1>${inner}</h1>`;
    case "heading2":
      return `<h2>${inner}</h2>`;
    case "quote":
      return `<blockquote>${inner}</blockquote>`;
    case "bulletList":
      return `<ul>${block.runs.map((run) => `<li>${inlineRuns([run], order) || "<br>"}</li>`).join("")}</ul>`;
    case "numberList":
      return `<ol>${block.runs.map((run) => `<li>${inlineRuns([run], order) || "<br>"}</li>`).join("")}</ol>`;
    case "paragraph":
    default:
      return `<p>${inner}</p>`;
  }
}

function documentHtml(model: EditorModel, order: Map<string, number>): string {
  const blocks = model.document.blocks.map((block) => blockHtml(block, order)).join("\n");
  return blocks || "<p><br></p>";
}

/* ---------------------------------------------------------------- panel */

const VIS_TEXT: Record<string, string> = {
  "PRIVATE|PRIVATE": "Only you can see this article.",
  "SHARED|SHARED": "Shared with the readers you invite.",
  "PUBLIC|PUBLIC": "Public — live on Community Discover.",
  "PRIVATE|SHARED": "Currently shared — a Private request clears the shares in one transaction.",
  "PRIVATE|PUBLIC": "Currently public — a Private request removes it from Discover in one transaction.",
  "SHARED|PRIVATE": "Private — a Shared request needs explicit recipients first.",
  "SHARED|PUBLIC": "Public requested — goes live only after review and publish; sharing stays as it is until then.",
  "PUBLIC|PRIVATE": "Public requested but visibility is Private — only the owner can publish it.",
  "PUBLIC|SHARED": "Public requested but visibility is Shared — only the owner can publish it.",
};

function visibilityStateHtml(model: EditorModel): string {
  const key = `${model.requestedVisibility}|${model.visibility}`;
  const text = VIS_TEXT[key] ?? `Currently ${model.visibility} · requested ${model.requestedVisibility}.`;
  return `<i aria-hidden="true">${model.requestedVisibility === model.visibility ? "✓" : "!"}</i><span>${escapeHtml(
    text,
  )}</span>`;
}

function sourceRowHtml(source: EditorSource, order: Map<string, number>): string {
  const n = order.get(source.id);
  const detail = source.citationText.trim() || (source.url ? source.url : source.archiveRef ?? "");
  const cited = n === undefined ? "not cited yet" : `cited [${n}]`;
  return `<div class="src" data-source-id="${escapeAttr(source.id)}"><div><b>${escapeHtml(
    source.label,
  )}</b><span>${escapeHtml(detail)} · ${cited}</span></div><div class="src-actions"><button type="button" class="src-btn" data-act="edit-source" data-source-id="${escapeAttr(
    source.id,
  )}" aria-label="Edit source ${escapeAttr(source.label)}" title="Edit source">${iconSvg(
    "edit",
  )}</button><button type="button" class="src-btn" data-act="remove-source" data-source-id="${escapeAttr(
    source.id,
  )}" aria-label="Remove source ${escapeAttr(source.label)}" title="Remove source">${iconSvg("trash")}</button></div></div>`;
}

function topicsHtml(model: EditorModel): string {
  const tags = model.facetIds
    .map((id) => {
      const option = model.facetOptions.find((f) => f.id === id);
      return `<span class="tag" data-facet-id="${escapeAttr(id)}">${escapeHtml(option?.label ?? id)}</span>`;
    })
    .join("");
  return `${tags}<button type="button" class="tag tag--add" data-act="add-topic">${iconSvg("plus")}<span>Add</span></button>`;
}

function discoverCardHtml(model: EditorModel): string {
  if (model.discoverCardHtml.trim()) return model.discoverCardHtml;
  const cover = model.coverMediaId
    ? `<img src="${escapeAttr(`/api/editor/media/${encodeURIComponent(model.coverMediaId)}`)}" alt="">`
    : "";
  return `${cover}<div><b>${escapeHtml(model.title || "Untitled article")}</b><span>${escapeHtml(
    model.summary,
  )}${model.summary ? " · " : ""}essexfr.org</span></div>`;
}

function checklistToggleHtml(): string {
  return `<button type="button" class="ed-check-toggle" id="ed-check-toggle" aria-expanded="false" aria-controls="ed-panel"><span>Publish checklist</span><span class="ed-check-toggle-mark" aria-hidden="true">+</span></button>`;
}

function panelHtml(model: EditorModel, order: Map<string, number>): string {
  const sources = model.sources.length
    ? model.sources.map((s) => sourceRowHtml(s, order)).join("")
    : `<p class="panel-empty" id="ed-source-empty">No sources yet — add one to cite it in the text.</p>`;
  const vis = (mode: EditorVisibility): string =>
    `<button type="button" class="seg-btn" data-vis="${mode}" aria-pressed="${
      model.requestedVisibility === mode ? "true" : "false"
    }">${mode === "PRIVATE" ? "Private" : mode === "SHARED" ? "Shared" : "Public"}</button>`;
  return `${checklistToggleHtml()}
<aside class="panel" id="ed-panel" aria-label="Publish checklist and article settings">
  <h2 class="panel-title" id="ed-panel-heading" tabindex="-1">Publish checklist</h2>
  <div class="sub">Everything a professional research article needs, checked as you write.</div>
  <div class="card" id="ed-card-visibility">
   <h3>Visibility</h3>
   <div class="seg" role="group" aria-label="Requested visibility">${vis("PRIVATE")}${vis("SHARED")}${vis(
     "PUBLIC",
   )}</div>
   <div class="check ed-vis-state" id="ed-vis-state">${visibilityStateHtml(model)}</div>
  </div>
  <div class="card" id="ed-card-quality">
   <h3>Article quality <span id="ed-check-score">${model.checklist.passed} / ${model.checklist.total}</span></h3>
   <div id="ed-checklist">${
     model.checklist.items.length
       ? model.checklist.items.map(checklistItemHtml).join("")
       : `<p class="panel-empty">Checks appear after the first save.</p>`
   }</div>
  </div>
  <div class="card" id="ed-card-sources">
   <h3>Sources in this article</h3>
   <div id="ed-source-list">${sources}</div>
   <button type="button" class="panel-action" data-act="add-source">${iconSvg("plus")}<span>Add source</span></button>
  </div>
  <div class="card" id="ed-card-discover">
   <h3>Discover &amp; sharing</h3>
   <div class="og" id="ed-discover-card">${discoverCardHtml(model)}</div>
   <div class="field"><label for="ed-summary">Summary (card text)</label><textarea id="ed-summary" rows="3" maxlength="300">${escapeHtml(
     model.summary,
   )}</textarea><div class="counter" id="ed-summary-count" aria-live="polite"></div></div>
   <div class="field"><label for="ed-seo">Search description</label><textarea id="ed-seo" rows="2" maxlength="160">${escapeHtml(
     model.seoDescription,
   )}</textarea><div class="counter" id="ed-seo-count" aria-live="polite"></div></div>
   <div class="field"><span class="field-label" id="ed-topics-label">Topics</span><div class="tags" id="ed-topics" role="group" aria-labelledby="ed-topics-label">${topicsHtml(
     model,
   )}</div></div>
  </div>
</aside>`;
}

/* ---------------------------------------------------------------- canvas */

function statusLabel(status: EditorStatus): string {
  switch (status) {
    case "PENDING_REVIEW":
      return "In review";
    case "PUBLISHED":
      return "Published";
    case "ARCHIVED":
      return "Archived";
    case "DRAFT":
    default:
      return "Draft";
  }
}

function canvasHtml(model: EditorModel, order: Map<string, number>): string {
  const kicker = model.tags.length
    ? `<div class="kicker">${escapeHtml(model.tags.slice(0, 2).join(" · "))}</div>`
    : "";
  const summary = model.summary
    ? escapeHtml(model.summary)
    : `<span class="ed-dek-empty">Add a 40–300 character summary in Discover &amp; sharing.</span>`;
  return `<main class="canvas" id="ed-canvas">
   <article class="page" id="ed-page">
    ${kicker}
    <h1 id="ed-h1">${escapeHtml(model.title || "Untitled article")}</h1>
    <div class="dek" id="ed-dek">${summary}</div>
    <div class="byline"><div class="avatar" aria-hidden="true">${escapeHtml(
      initialsOf(model.byline.authorName),
    )}</div><div><b>${escapeHtml(model.byline.authorName)}</b> · <span id="ed-minutes">${Math.max(
      1,
      Math.trunc(model.byline.minutesRead) || 1,
    )}</span> min read · <span id="ed-state-label">${escapeHtml(statusLabel(model.status))}</span></div></div>
    <div class="ed-doc" id="ed-doc" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true" aria-label="Article body">${documentHtml(
      model,
      order,
    )}</div>
    ${bibliographyHtml(model, order)}
   </article>
  </main>`;
}

/* ------------------------------------------------------------ status bar */

function savedText(state: EditorSaveState, savedAt: string): string {
  switch (state) {
    case "saving":
      return "Saving…";
    case "dirty":
      return "Unsaved changes";
    case "conflict":
      return "Conflict — autosave paused";
    case "rate-limited":
      return "Rate limited — retrying shortly";
    case "error":
      return "Not saved";
    case "saved":
    default: {
      const at = Date.parse(savedAt);
      if (Number.isNaN(at)) return "Saved";
      const seconds = Math.max(0, Math.floor((Date.now() - at) / 1000));
      if (seconds < 60) return "Saved · just now";
      if (seconds < 3600) return `Saved · ${Math.floor(seconds / 60)} min ago`;
      return `Saved · ${Math.floor(seconds / 3600)} h ago`;
    }
  }
}

function autosaveText(state: EditorSaveState): string {
  switch (state) {
    case "saving":
      return "Saving to your research library…";
    case "dirty":
      return "Unsaved changes — autosave pending";
    case "conflict":
      return "Conflict — your copy is kept locally";
    case "rate-limited":
      return "Rate limited — retrying automatically";
    case "error":
      return "Not saved yet";
    case "saved":
    default:
      return "Autosaved to your research library";
  }
}

function statusBarHtml(model: EditorModel): string {
  return `<footer class="status">
 <span class="ed-words" id="ed-words">— words</span>
 <span class="ed-autosave" id="ed-autosave" data-state="${escapeAttr(model.saveState)}">${escapeHtml(
   autosaveText(model.saveState),
 )}</span>
 <div class="spacer"></div>
 <button type="button" class="ed-reading" data-act="reader-view" aria-pressed="false">Reading view</button>
 <div class="zoom">
  <button type="button" class="zoom-btn" data-act="zoom-out" aria-label="Zoom out">−</button>
  <input type="range" class="zbar" id="ed-zoom" min="75" max="150" step="5" value="100" aria-label="Canvas zoom">
  <button type="button" class="zoom-btn" data-act="zoom-in" aria-label="Zoom in">+</button>
  <span class="zoom-value" id="ed-zoom-value">100%</span>
 </div>
</footer>`;
}

/* ------------------------------------------------------------ conflict + dialogs */

function conflictHtml(): string {
  return `<div class="ed-conflict" id="ed-conflict" role="alert" hidden>
 <p id="ed-conflict-text">The server has a newer copy. Your changes are kept on this device.</p>
 <div class="ed-conflict-actions"><button type="button" data-act="conflict-reload">Reload server copy</button><button type="button" data-act="conflict-copy">Copy my changes</button></div>
</div>`;
}

function dlg(id: string, title: string, body: string, actions: string): string {
  return `<dialog class="ed-dlg" id="${escapeAttr(id)}" aria-labelledby="${escapeAttr(id)}-h"><h2 id="${escapeAttr(
    id,
  )}-h">${escapeHtml(title)}</h2>${body}<p class="ed-dlg-error" id="${escapeAttr(
    id,
  )}-error" role="alert" hidden></p><div class="ed-dlg-actions">${actions}</div></dialog>`;
}

function field(id: string, label: string, control: string, hint?: string): string {
  return `<div class="field"><label for="${escapeAttr(id)}">${escapeHtml(label)}</label>${control}${
    hint ? `<div class="counter">${escapeHtml(hint)}</div>` : ""
  }</div>`;
}

function licenceOptions(selected?: string): string {
  return EDITOR_LICENCES.map(
    (licence) =>
      `<option value="${licence}"${licence === selected ? " selected" : ""}>${licence
        .split("_")
        .join(" ")
        .toLowerCase()}</option>`,
  ).join("");
}

function dialogsHtml(model: EditorModel): string {
  const closeBtn = `<button type="button" data-act="dlg-close">Cancel</button>`;
  return (
    dlg(
      "ed-dlg-link",
      "Insert link",
      field("ed-link-url", "HTTPS URL", `<input id="ed-link-url" type="url" placeholder="https://" autocomplete="off">`),
      `<button type="button" data-act="link-apply">Apply</button><button type="button" data-act="link-remove">Remove link</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-find",
      "Find in article",
      field("ed-find-q", "Find", `<input id="ed-find-q" type="search" autocomplete="off">`),
      `<button type="button" data-act="find-next">Find next</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-source",
      "Source",
      `<input type="hidden" id="ed-source-id" value="">` +
        field("ed-source-label", "Label", `<input id="ed-source-label" type="text" maxlength="160" autocomplete="off">`) +
        field(
          "ed-source-citation",
          "Citation text",
          `<input id="ed-source-citation" type="text" maxlength="300" autocomplete="off">`,
          "How the reference reads in the bibliography",
        ) +
        field("ed-source-url", "HTTPS URL", `<input id="ed-source-url" type="url" placeholder="https://" autocomplete="off">`) +
        field(
          "ed-source-archive",
          "Archive reference",
          `<input id="ed-source-archive" type="text" maxlength="160" autocomplete="off">`,
          "HTTPS URL or archive reference required",
        ),
      `<button type="button" data-act="source-save">Save source</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-term",
      "Define term",
      `<input type="hidden" id="ed-term-id" value="">` +
        field("ed-term-label", "Term", `<input id="ed-term-label" type="text" maxlength="120" autocomplete="off">`) +
        field(
          "ed-term-definition",
          "Definition",
          `<textarea id="ed-term-definition" rows="3" maxlength="500"></textarea>`,
        ) +
        field("ed-term-url", "Source (HTTPS)", `<input id="ed-term-url" type="url" placeholder="https://" autocomplete="off">`),
      `<button type="button" data-act="term-save">Save term</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-image",
      "Image details",
      `<input type="hidden" id="ed-image-media" value=""><input type="hidden" id="ed-image-width" value=""><input type="hidden" id="ed-image-height" value="">` +
        `<div class="ed-dlg-preview" id="ed-image-preview" hidden><img id="ed-image-preview-img" alt=""></div>` +
        field("ed-image-alt", "Alt text", `<input id="ed-image-alt" type="text" maxlength="300" autocomplete="off">`) +
        field("ed-image-title", "Title", `<input id="ed-image-title" type="text" maxlength="160" autocomplete="off">`) +
        field("ed-image-creator", "Creator", `<input id="ed-image-creator" type="text" maxlength="160" autocomplete="off">`) +
        field("ed-image-credit", "Credit", `<input id="ed-image-credit" type="text" maxlength="160" autocomplete="off">`) +
        field(
          "ed-image-licence",
          "Licence",
          `<select id="ed-image-licence">${licenceOptions("OWN_WORK")}</select>`,
          "Required for every image",
        ) +
        field(
          "ed-image-source",
          "Source (HTTPS)",
          `<input id="ed-image-source" type="url" placeholder="https://" autocomplete="off">`,
          "Required unless the licence is Own work",
        ),
      `<button type="button" data-act="image-save">Save details</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-cite",
      "Insert citation",
      `<div class="ed-dlg-list" id="ed-cite-list" role="radiogroup" aria-label="Sources"><p class="panel-empty">No sources yet — add a source first.</p></div>`,
      `<button type="button" data-act="cite-insert">Insert citation</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-cover",
      "Cover image",
      `<div class="ed-dlg-list" id="ed-cover-list" role="radiogroup" aria-label="Uploaded images"><p class="panel-empty">No images yet — insert a picture first.</p></div>`,
      `<button type="button" data-act="cover-set">Set cover</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-topics",
      "Topics",
      `<div class="ed-dlg-list" id="ed-topic-list"><p class="panel-empty">No published topics are available.</p></div>`,
      `<button type="button" data-act="topics-save">Save topics</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-share",
      "Share this article",
      `<div class="ed-dlg-list" id="ed-share-list">${
        model.shareRecipients.length
          ? model.shareRecipients.map(shareRowHtml).join("")
          : `<p class="panel-empty" id="ed-share-empty">Not shared yet.</p>`
      }</div>` +
        field(
          "ed-share-recipient",
          "Recipient member ID (UUID)",
          `<input id="ed-share-recipient" type="text" placeholder="00000000-0000-0000-0000-000000000000" autocomplete="off">`,
          "Sharing pins the current reviewed revision",
        ),
      `<button type="button" data-act="share-add">Share</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-card",
      "Discover card preview",
      `<div class="og" id="ed-card-preview">${discoverCardHtml(model)}</div>`,
      closeBtn,
    ) +
    dlg(
      "ed-dlg-outline",
      "Outline",
      `<div class="ed-dlg-list" id="ed-outline-list"><p class="panel-empty">Add headings to build the outline.</p></div>`,
      closeBtn,
    )
  );
}

function shareRowHtml(share: EditorShareRecipient): string {
  return `<div class="src" data-recipient-id="${escapeAttr(share.recipientId)}"><div><b>${escapeAttr(
    share.recipientId,
  )}</b><span>shared ${escapeHtml(share.createdAt)}</span></div><div class="src-actions"><button type="button" class="src-btn" data-act="share-remove" data-recipient-id="${escapeAttr(
    share.recipientId,
  )}" aria-label="Stop sharing with ${escapeAttr(share.recipientId)}" title="Stop sharing">${iconSvg(
    "trash",
  )}</button></div></div>`;
}

/* ------------------------------------------------------------ entry point */

export function renderEditorMain(model: EditorModel): string {
  const order = citationOrder(model.document.blocks);
  const state = {
    articleId: model.articleId,
    version: model.version,
    savedAt: model.savedAt,
    status: model.status,
    title: model.title,
    summary: model.summary,
    seoDescription: model.seoDescription,
    sources: model.sources,
    images: model.images,
    terms: model.terms,
    facetIds: model.facetIds,
    categoryIds: model.categoryIds,
    tags: model.tags,
    coverMediaId: model.coverMediaId,
    requestedVisibility: model.requestedVisibility,
    visibility: model.visibility,
    saveState: model.saveState,
    shareRecipients: model.shareRecipients,
    facetOptions: model.facetOptions,
    byline: model.byline,
  };
  return `<div class="ed-root" data-ed-root data-article-id="${escapeAttr(model.articleId)}" data-version="${escapeAttr(
    String(model.version),
  )}" data-status="${escapeAttr(model.status)}" data-requested-visibility="${escapeAttr(
    model.requestedVisibility,
  )}" data-visibility="${escapeAttr(model.visibility)}">
${titleBar(model)}
${tabsHtml()}
${conflictHtml()}
<div class="work">
 ${canvasHtml(model, order)}
 ${panelHtml(model, order)}
</div>
${statusBarHtml(model)}
${dialogsHtml(model)}
<div class="ed-live ed-visually-hidden" id="ed-live" role="status" aria-live="polite"></div>
<input type="file" id="ed-file" class="ed-visually-hidden" accept="image/jpeg,image/png,image/webp" tabindex="-1" aria-hidden="true">
<div id="ed-state" hidden>${escapeHtml(JSON.stringify(state))}</div>
</div>`;
}

/** Exported for tests: first-use citation numbering must match the script. */
export { citationOrder, savedText, autosaveText, statusLabel, CHECK_LABELS };
export type { EditorFacetOption, EditorImage };

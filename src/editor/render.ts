/**
 * V50-04 M4 — `renderEditorMain(model)` (design §Complete control inventory,
 * §Shell mobile engine, mockup `write-editor-mockup-v3.html`).
 *
 * Produces the editor fragment the integrator wraps with
 * `renderDashboardContent` (the shell owns the page's one `<main>`; the canvas
 * below is a plain `<div>` — see canvasHtml). The markup follows the approved mockup's title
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

/** Public content links (existing Collections Maps/Wills routes). */
const MAPS_HREF = "https://essexfr.org/maps";
const WILLS_HREF = "https://essexfr.org/wills";
import {
  EDITOR_ALIGNS,
  EDITOR_FONT_FAMILIES,
  EDITOR_FONT_LABELS,
  EDITOR_FONT_SIZES,
  EDITOR_HIGHLIGHT_HEX,
  EDITOR_HIGHLIGHT_LABELS,
  EDITOR_HIGHLIGHTS,
  EDITOR_FONT_STACKS,
  EDITOR_INDENT_PX,
  EDITOR_LINE_HEIGHTS,
  EDITOR_TEXT_COLOR_HEX,
  EDITOR_TEXT_COLOR_LABELS,
  EDITOR_TEXT_COLORS,
  type EditorBlockFormat,
  type EditorLineHeight,
} from "./format";
import { collaborationDialogsHtml, collaborationPanelCard } from "./collaboration";
import { editorIconSvg } from "./icons";
import { editorTooltip } from "./tooltips";
import {
  citationMarkerText,
  DEFAULT_CITATION_STYLE,
  type CitationStyle,
  type EditorNote,
} from "./references";
import {
  isResearchBlock,
  renderEditorNotesHtml,
  renderResearchBlockHtml,
} from "./research-blocks";
import {
  DEFAULT_ACCENT,
  DEFAULT_THEME,
  EDITOR_ACCENTS,
  EDITOR_ACCENT_HEX,
  EDITOR_ACCENT_LABELS,
  EDITOR_FIGURE_SIZES,
  EDITOR_FIGURE_SIZE_LABELS,
  EDITOR_THEMES,
  EDITOR_THEME_LABELS,
  EDITOR_TABLE_ALIGN_LABELS,
  EDITOR_TABLE_ALIGNS,
  EDITOR_TABLE_TEMPLATE_LABELS,
  EDITOR_TABLE_TEMPLATES,
  type EditorAccent,
  type EditorTheme,
} from "./editorial";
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
  type EditorTableBlock,
  type EditorVisibility,
  type SeoCheckItem,
  type SeoCheckReport,
} from "./types";

/* ------------------------------------------------------------------ icons */

// Phase 4: every editor icon comes from the named registry rendered through
// the shared design-system safe SVG renderer (src/editor/icons.ts). Unknown
// ids throw at render time, so a typo cannot ship a blank or substitute icon.
function iconSvg(name: string): string {
  return editorIconSvg(name);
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

/**
 * V50-04 fix round 1 (Michael 13:19 MST — "keep every button exactly as the
 * mockup, finish the incomplete parts later"): every control the mockup draws
 * is rendered, in its original tab and group. Controls whose behaviour is not
 * built yet are marked `data-soon="true"` and answer one honest notice instead
 * of sitting dead or faking a result. The notice copy is English because the
 * whole editor surface ships in English (Michael's quoted wording:
 * "Tính năng này sẽ được hoàn thiện ở bước tiếp theo").
 */
/** Clear reason attached to every unsupported control (WE-3). */
const UNAVAILABLE_REASON = "Not available yet — planned for a later phase.";
/** Back-compat export used by older tests/docs; same honest reason. */
const SOON_TEXT = UNAVAILABLE_REASON;
const unavailableTitle = (label: string, reason: string = UNAVAILABLE_REASON): string =>
  `${label} — ${reason}`;

/**
 * Phase 5 honest reasons for controls that stay disabled because they are
 * outside the approved Editorial Layout contract (no fixed paper sheet).
 */
const PAGE_LAYOUT_REASONS: Record<string, string> = {
  margins:
    "The continuous Editorial Layout canvas uses the contract reading width (Reading, Wide, Full), not adjustable page margins.",
  columns:
    "Articles use one reading column on the Editorial Layout canvas; multi-column page layout is not part of this release.",
  "page-size":
    "There is no fixed A4 page sheet — the editor uses the continuous Editorial Layout canvas.",
};

/** Hover tooltip attribute for a control (title text is never empty). */
function tipAttr(act: string, fallback: string): string {
  return ` title="${escapeAttr(editorTooltip(act, fallback))}"`;
}

/** Large mockup tile. */
function big(act: string, icon: string, label: string, soon?: boolean, reason?: string): string {
  const extra = soon
    ? ` disabled aria-disabled="true" data-soon="true" title="${escapeAttr(unavailableTitle(label, reason))}"`
    : tipAttr(act, label);
  return `<button type="button" class="big${soon ? " is-unavailable" : ""}" data-button-id="${escapeAttr(
    act,
  )}" data-act="${escapeAttr(act)}"${extra}>${iconSvg(icon)}<span>${escapeHtml(label)}</span></button>`;
}

/**
 * Phase 6 — external Collections link rendered as a real anchor (the existing
 * Collections apps stay the single implementation; the editor only links out).
 */
function bigLink(act: string, icon: string, label: string, href: string, title: string): string {
  return `<a class="big" href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer" data-button-id="${escapeAttr(
    act,
  )}" data-act="${escapeAttr(act)}" data-collection-label="${escapeAttr(label)}" title="${escapeAttr(
    title,
  )}">${iconSvg(icon)}<span>${escapeHtml(label)}</span></a>`;
}

/** Large two-state workspace control (width/preview/focus/panel). */
function bigToggle(act: string, icon: string, label: string, pressed: boolean): string {
  return `<button type="button" class="big" data-button-id="${escapeAttr(act)}" data-act="${escapeAttr(
    act,
  )}" aria-pressed="${pressed ? "true" : "false"}"${tipAttr(act, label)}>${iconSvg(icon)}<span>${escapeHtml(
    label,
  )}</span></button>`;
}

/** Small icon/letter button (with an accessible name). */
function sm(act: string, innerHtml: string, label: string, pressed?: boolean, soon?: boolean): string {
  const extra = soon
    ? ` disabled aria-disabled="true" data-soon="true" title="${escapeAttr(unavailableTitle(label))}"`
    : tipAttr(act, label);
  return `<button type="button" class="sm${soon ? " is-unavailable" : ""}" data-button-id="${escapeAttr(
    act,
  )}" data-act="${escapeAttr(act)}" aria-label="${escapeAttr(label)}"${extra}${
    pressed === undefined ? "" : ` aria-pressed="${pressed ? "true" : "false"}"`
  }>${innerHtml}</button>`;
}

/** Small button that also shows its text (mockup's inline Find/Check rows). */
function smWide(act: string, icon: string, label: string, soon?: boolean): string {
  const extra = soon
    ? ` disabled aria-disabled="true" data-soon="true" title="${escapeAttr(unavailableTitle(label))}"`
    : tipAttr(act, label);
  return `<button type="button" class="sm sm--wide${soon ? " is-unavailable" : ""}" data-button-id="${escapeAttr(
    act,
  )}" data-act="${escapeAttr(act)}"${extra}>${iconSvg(icon)}<span>${escapeHtml(label)}</span></button>`;
}

/** Style tile (Styles group / Editorial theme). */
function styleTile(act: string, title: string, sub: string, opts: { on?: boolean; sample?: string; soon?: boolean } = {}): string {
  const extra = opts.soon
    ? ` disabled aria-disabled="true" data-soon="true" title="${escapeAttr(unavailableTitle(`${title} — ${sub}`))}"`
    : tipAttr(act, `${title} — ${sub}`);
  return `<button type="button" class="style${opts.on ? " on" : ""}${opts.soon ? " is-unavailable" : ""}" data-button-id="${escapeAttr(
    act,
  )}" data-act="${escapeAttr(act)}" aria-pressed="${opts.on ? "true" : "false"}"${extra}><b${
    opts.sample ? ` style="${opts.sample}"` : ""
  }>${escapeHtml(title)}</b><span>${escapeHtml(sub)}</span></button>`;
}

/**
 * Mockup `.select` chip. `soon = true` renders it visibly disabled with its
 * reason; `soon = false` renders a real two-state style control whose
 * `aria-pressed` reflects the persisted citation style.
 */
function selectChip(act: string, label: string, soon = true, pressed?: boolean): string {
  if (!soon) {
    const pressedAttr = pressed === undefined ? "" : ` aria-pressed="${pressed ? "true" : "false"}"`;
    const cls = pressed === true ? "select on" : "select";
    return `<button type="button" class="${cls}" data-button-id="${escapeAttr(act)}" data-act="${escapeAttr(
      act,
    )}" aria-label="${escapeAttr(label)}" title="${escapeAttr(label)}"${pressedAttr}><span>${escapeHtml(
      label,
    )}</span></button>`;
  }
  return `<button type="button" class="select is-unavailable" data-button-id="${escapeAttr(
    act,
  )}" data-act="${escapeAttr(act)}" aria-label="${escapeAttr(label)}" title="${escapeAttr(
    unavailableTitle(label),
  )}" disabled aria-disabled="true" data-soon="true"><span>${escapeHtml(label)}</span></button>`;
}

/** Real native selects for the Phase 4 Font/Paragraph controls. */
function fontFamilySelect(): string {
  const options = [
    `<option value="">Default font</option>`,
    ...EDITOR_FONT_FAMILIES.map(
      (token) => `<option value="${token}">${escapeHtml(EDITOR_FONT_LABELS[token])}</option>`,
    ),
  ].join("");
  return `<select class="select ed-select" id="ed-font-family" data-button-id="font-family" data-act="font-family" aria-label="Font family"${tipAttr("font-family", "Font family")}>${options}</select>`;
}

function fontSizeSelect(): string {
  const options = [
    `<option value="">Default size</option>`,
    ...EDITOR_FONT_SIZES.map((size) => `<option value="${size}">${escapeHtml(size)} px</option>`),
  ].join("");
  return `<select class="select ed-select" id="ed-font-size" data-button-id="font-size" data-act="font-size" aria-label="Font size"${tipAttr("font-size", "Font size")}>${options}</select>`;
}

function lineHeightSelect(): string {
  const labels: Record<EditorLineHeight, string> = { "1": "1.0", "1.15": "1.15", "1.5": "1.5", "2": "2.0" };
  const options = [
    `<option value="">Default spacing</option>`,
    ...EDITOR_LINE_HEIGHTS.map(
      (value) => `<option value="${value}">${escapeHtml(labels[value])}</option>`,
    ),
  ].join("");
  return `<select class="select ed-select" id="ed-line-spacing" data-button-id="line-spacing" data-act="line-spacing" aria-label="Line spacing"${tipAttr("line-spacing", "Line spacing")}>${options}</select>`;
}

/** Phase 5: real accent colour swatch (editor-local accent persisted on the document). */
function swatch(act: string, hex: string, name: string, chosen: boolean): string {
  return `<button type="button" class="swatch" data-button-id="${escapeAttr(
    act,
  )}" data-act="${escapeAttr(act)}" aria-label="${escapeAttr(`Accent colour ${name}`)}" title="${escapeAttr(
    `Accent colour ${name}`,
  )}" aria-pressed="${chosen ? "true" : "false"}" style="background:${escapeAttr(hex)}${
    chosen ? ";box-shadow:0 0 0 2px #fff,0 0 0 4px #1d1d1f" : ""
  }"></button>`;
}

/** Palette buttons inside the Phase 4 Text colour / Highlight dialogs. */
function paletteButtons(
  act: string,
  tokens: readonly string[],
  labels: Record<string, string>,
  hex: Record<string, string>,
): string {
  const clearTip = act === "highlight-apply" ? "Remove the highlight" : "Use the default text colour";
  return (
    `<button type="button" class="palette-clear" data-act="${escapeAttr(act)}" data-token="" title="${escapeAttr(
      clearTip,
    )}">Default</button>` +
    tokens
      .map(
        (token) =>
          `<button type="button" class="palette-opt" data-act="${escapeAttr(act)}" data-token="${escapeAttr(
            token,
          )}" aria-label="${escapeAttr(labels[token])}" title="${escapeAttr(labels[token])}"><span class="palette-chip" style="background:${escapeAttr(
            hex[token],
          )}"></span><span>${escapeHtml(labels[token])}</span></button>`,
      )
      .join("")
  );
}

/**
 * Ribbon content per tab — the complete mockup v3 inventory minus the
 * eliminated Phase 9 AI controls, in the mockup's own tabs and groups
 * (Michael 13:19 MST: "keep every button exactly as the mockup, finish the
 * incomplete parts later"; 2027-01-01: no AI button, placeholder or disabled
 * AI control remains).
 *
 * Two kinds of control, told apart by `data-soon`:
 *   - real  → `data-act` has a working handler in EDITOR_SCRIPT (Jodit exec,
 *              dialog, panel, zoom, lifecycle…);
 *   - soon  → `data-soon="true"` and the same `data-act` maps to `actSoon`,
 *              which shows the honest notice SOON_TEXT. Never silent, never a
 *              fake result.
 * The exact per-button classification lives in evidence/button-inventory.md.
 *
 * The mockup's File tab carries no ribbon (its tab button is inert), so the
 * platform keeps its own two real File actions.
 */
function ribbonFor(
  tabId: string,
  chrome: { theme: EditorTheme; accent: EditorAccent; citationStyle: CitationStyle } = {
    theme: DEFAULT_THEME,
    accent: DEFAULT_ACCENT,
    citationStyle: DEFAULT_CITATION_STYLE,
  },
): string {
  const theme = chrome.theme;
  const accent = chrome.accent;
  const citationStyle = chrome.citationStyle;
  switch (tabId) {
    case "file":
      return (
        group(
          "File",
          big("save-now", "save", "Save now") +
            `<a class="big" href="${escapeAttr(WALL_HREF)}" data-act="back-to-research" data-href="${escapeAttr(
              WALL_HREF,
            )}"${tipAttr("back-to-research", "Back to My research")}>${iconSvg("back")}<span>Back to My research</span></a>`,
        )
      );
    case "home":
      return (
        group(
          "Clipboard",
          big("paste", "paste", "Paste") +
            `<div class="rows"><div class="row-inline">${smWide("cut", "cut", "Cut")}${smWide(
              "copy",
              "copy",
              "Copy",
            )}</div></div>`,
        ) +
        group(
          "Font",
          `<div class="rows"><div class="row-inline">${fontFamilySelect()}${fontSizeSelect()}</div><div class="row-inline">${sm(
            "bold",
            "<b>B</b>",
            "Bold",
            false,
          )}${sm("italic", "<i>I</i>", "Italic", false)}${sm("underline", "<u>U</u>", "Underline", false)}${sm(
            "strike",
            "<s>S</s>",
            "Strikethrough",
            false,
          )}${sm("subscript", iconSvg("subscript"), "Subscript x2", false)}${sm("superscript", iconSvg("superscript"), "Superscript x2", false)}${sm("font-color", iconSvg("text-color"), "Text colour", false)}${sm(
            "highlight",
            iconSvg("highlight"),
            "Highlight",
            false,
          )}</div></div>`,
        ) +
        group(
          "Paragraph",
          `<div class="rows"><div class="row-inline">${sm("align-left", iconSvg("align-left"), "Align left", false)}${sm(
            "align-center",
            iconSvg("align-center"),
            "Align centre",
            false,
          )}${sm("align-right", iconSvg("align-right"), "Align right", false)}${sm(
            "align-justify",
            iconSvg("align-justify"),
            "Justify",
            false,
          )}${sm("list-bullet", iconSvg("list"), "Bulleted list", false)}${sm(
            "list-number",
            iconSvg("num"),
            "Numbered list",
            false,
          )}</div><div class="row-inline">${sm("outdent", iconSvg("outdent"), "Decrease indent")}${sm(
            "indent",
            iconSvg("indent"),
            "Increase indent",
          )}${lineHeightSelect()}${sm("block-quote", iconSvg("quote"), "Quote", false)}</div></div>`,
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
        group(
          "Editing",
          `<div class="rows"><div class="row-inline">${smWide("find", "search", "Find")}${smWide(
            "check",
            "check",
            "Check",
          )}</div></div>`,
        )
      );
    case "insert":
      return (
        group(
          "Media",
          big("pictures", "img", "Pictures") +
            bigLink(
              "documents",
              "doc",
              "Documents",
              WILLS_HREF,
              "Documents — open the existing Collections Wills document viewer in a new tab",
            ) +
            bigLink("map", "map", "Map", MAPS_HREF, "Map — open the existing Collections Maps app in a new tab"),
        ) +
        group(
          "Research blocks",
          big("family-tree", "tree", "Family tree") +
            big("timeline", "cal", "Timeline") +
            big("place", "pin", "Place", true) +
            big("table", "table", "Table"),
        ) +
        group(
          "Text",
          big("insert-quote", "quote", "Quote") +
            big("insert-link", "link", "Link") +
            big("footnote", "book", "Footnote"),
        )
      );
    case "design":
      return (
        group(
          "Article theme",
          `<div class="styles">${EDITOR_THEMES.map((token) =>
            styleTile(
              `theme-${token}`,
              EDITOR_THEME_LABELS[token],
              token === "editorial" ? "Serif · burgundy" : token === "modern" ? "Sans · black" : "Classic record",
              { on: theme === token },
            ),
          ).join("")}</div>`,
        ) +
        group("Cover", big("cover-image", "img", "Cover image") + big("card-preview", "eye", "Card preview")) +
        group(
          "Colours",
          `<div class="swatches">${EDITOR_ACCENTS.map((token) =>
            swatch(
              `colour-${token}`,
              EDITOR_ACCENT_HEX[token],
              EDITOR_ACCENT_LABELS[token],
              accent === token,
            ),
          ).join("")}</div>`,
        )
      );
    case "layout":
      return (
        group(
          "Page",
          big("margins", "doc", "Margins", true, PAGE_LAYOUT_REASONS.margins) +
            big("columns", "doc", "Columns", true, PAGE_LAYOUT_REASONS.columns) +
            big("page-size", "doc", "Page size", true, PAGE_LAYOUT_REASONS["page-size"]),
        ) +
        group(
          "Images",
          bigToggle("wrap-text", "img", "Wrap text", true) +
            big("figure-left", "img", "Left / right") +
            big("figure-full", "img", "Full width"),
        ) +
        group("Reading", big("reader-view", "eye", "Reader view") + big("accessibility", "check", "Accessibility"))
      );
    case "refs":
      return (
        group(
          "Citations",
          big("insert-citation", "book", "Insert citation") +
            big("find-source", "search", "Find source") +
            big("bibliography", "doc", "Bibliography"),
        ) +
        group(
          "Style",
          `<div class="rows"><div class="row-inline">${selectChip(
            "citation-style",
            "EssexFR compact",
            false,
            citationStyle === "essexfr-compact",
          )}${selectChip(
            "citation-numbering",
            "Numbered [1] [2] [3]",
            false,
            citationStyle !== "essexfr-compact",
          )}</div></div>`,
        ) +
        group(
          "Evidence",
          big("record-image", "img", "Record image", true) +
            big("archive-ref", "pin", "Archive ref") +
            big("verify-links", "check", "Verify links"),
        )
      );
    case "review":
      return (
        group(
          "Proofing",
          big("spelling", "check", "Spelling") + big("readability", "search", "Readability", true),
        ) +
        group(
          "Collaboration",
          big("comments", "doc", "Comments") +
            big("suggesting", "eye", "Suggesting") +
            big("accept-changes", "check", "Accept changes"),
        ) +
        group("History", big("versions", "doc", "Versions") + big("compare", "doc", "Compare"))
      );
    case "view":
      return (
        group(
          "Width",
          bigToggle("width-reading", "doc", "Reading width", true) +
            bigToggle("width-wide", "doc", "Wide width", false) +
            bigToggle("width-full", "doc", "Full width", false),
        ) +
        group(
          "Preview",
          bigToggle("preview-desktop", "doc", "Desktop preview", false) +
            bigToggle("preview-tablet", "doc", "Tablet preview", false) +
            bigToggle("preview-mobile", "doc", "Mobile preview", false),
        ) +
        group(
          "Workspace",
          bigToggle("focus-mode", "eye", "Focus mode", false) +
            big("actual-size", "search", "Actual size") +
            big("fit-width", "eye", "Fit width") +
            bigToggle("panel-toggle", "list", "Side panel", true),
        ) +
        group(
          "Views",
          big("reading", "eye", "Reading") +
            big("print-layout", "doc", "Print layout") +
            big("web-layout", "doc", "Web layout"),
        ) +
        group(
          "Panels",
          big("outline", "list", "Outline") + big("sources-panel", "search", "Sources") + big("checklist", "check", "Checklist"),
        ) +
        group("Zoom", big("zoom-100", "search", "100%") + big("fit-page", "eye", "Fit page", true))
      );
    case "research":
      return (
        group(
          "Genealogy tools",
          big("person", "tree", "Person") +
            big("parish", "pin", "Parish") +
            big("date-check", "cal", "Date check", true) +
            bigLink(
              "historic-map",
              "map",
              "Historic map",
              MAPS_HREF,
              "Historic map — open the existing Collections Maps app in a new tab",
            ),
        ) +
        group("Explain", big("define-term", "book", "Define term")) +
        group(
          "Trust",
          big("duplicate-check", "search", "Duplicate check", true) +
            big("image-licence", "img", "Image licence"),
        ) +
        group(
          "Publish",
          big("discover-card", "eye", "Discover card") +
            big("share-preview", "link", "Share preview") +
            big("seo-check", "check", "SEO check"),
        )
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
  <button type="button" class="qat-btn" data-act="versions" aria-label="Version history" title="Version history">${iconSvg(
    "history",
  )}</button>
 </nav>
 <div class="spacer"></div>
 <button type="button" class="share" data-act="export"${tipAttr("export", "Export")}>Export</button><button type="button" class="share" data-act="share"${tipAttr(
   "share",
   "Share",
 )}>Share</button><button type="button" class="publish" data-act="publish"${tipAttr("publish", "Publish")}>Publish</button>
 <button type="button" class="ed-overflow" data-act="overflow" aria-haspopup="menu" aria-expanded="false" aria-controls="ed-overflow-menu" aria-label="More actions"${tipAttr(
   "overflow",
   "More actions",
 )}>${iconSvg("more")}</button>
 <div class="ed-menu" id="ed-overflow-menu" role="menu" aria-label="More actions" hidden><button type="button" role="menuitem" data-act="export"${tipAttr(
   "export",
   "Export",
 )}>Export</button><button type="button" role="menuitem" data-act="share"${tipAttr(
   "share",
   "Share",
 )}>Share</button><button type="button" role="menuitem" data-act="publish"${tipAttr("publish", "Publish")}>Publish</button></div>
</header>`;
}

function tabsHtml(model: EditorModel): string {
  const chrome = {
    theme: (model.document.theme ?? DEFAULT_THEME) as EditorTheme,
    accent: (model.document.accent ?? DEFAULT_ACCENT) as EditorAccent,
    citationStyle: model.document.citationStyle ?? DEFAULT_CITATION_STYLE,
  };
  const buttons = RIBBON_TABS.map((tab, index) => {
    const on = index === 1; // Home active on load, exactly like the mockup
    return `<button type="button" role="tab" id="ed-tab-${escapeAttr(tab.id)}" data-tab="${escapeAttr(
      tab.id,
    )}" title="${escapeAttr(`Show the ${tab.label} ribbon`)}" aria-controls="ed-ribbon-${escapeAttr(
      tab.id,
    )}" aria-selected="${on ? "true" : "false"}" tabindex="${
      on ? "0" : "-1"
    }"${on ? ' class="on"' : ""}${tab.id === "research" && !on ? ' class="research"' : ""}>${escapeHtml(tab.label)}</button>`;
  }).join("");
  const panels = RIBBON_TABS.map((tab, index) => {
    const hidden = index === 1 ? "" : " hidden";
    return `<div class="ribbon" role="tabpanel" id="ed-ribbon-${escapeAttr(tab.id)}" aria-labelledby="ed-tab-${escapeAttr(
      tab.id,
    )}" tabindex="0"${hidden}>${ribbonFor(tab.id, chrome)}</div>`;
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
  // V50-04 fix round 2 (D9): the SQL check is `images >= 2` AND the SECOND
  // IMAGE's alt text is non-empty (0023…up.sql), so the reader-facing label
  // says alt text, not "caption" — the label and the rule now agree.
  secondImage: "Second image with alt text",
  subheading: "Subheading (Heading 2) present",
  termCoverage: "Terms explained",
};

/**
 * The SQL checklist (`editorial._editor_checklist`, migration 0023) reports a
 * machine detail — `length=0`, `words=0 headings=0`, `facets=0 missing=0`…
 * V50-04 fix round 1: the reader sees a sentence instead. The raw value stays
 * the fallback for anything this table does not recognise, so a new SQL detail
 * can never render blank.
 *
 * This exact function is duplicated inside EDITOR_SCRIPT (the client re-renders
 * the checklist straight from save/submit/GET responses); `editor-script.test.ts`
 * extracts the shipped copy and asserts it answers identically to this one.
 * Keep both bodies byte-for-byte in step — and keep the script copy free of
 * backslashes, backticks and `${` (EDITOR_SCRIPT hygiene gate).
 */
function digitsAfter(text: string, key: string): { value: number; rest: string } | null {
  const at = text.indexOf(key);
  if (at < 0) return null;
  let end = at + key.length;
  while (end < text.length && text.charCodeAt(end) >= 48 && text.charCodeAt(end) <= 57) end += 1;
  if (end === at + key.length) return null;
  return { value: parseInt(text.slice(at + key.length, end), 10), rest: text.slice(end) };
}

function humanChecklistDetail(id: string, detail: unknown): string {
  const raw = detail === null || detail === undefined ? "" : String(detail);
  if (raw === "") return raw;
  let a: { value: number; rest: string } | null;
  let b: { value: number; rest: string } | null;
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
        return (
          a.value +
          " " +
          (a.value === 1 ? "word" : "words") +
          ", " +
          b.value +
          " " +
          (b.value === 1 ? "heading" : "headings") +
          " — 100 words and 1 heading needed."
        );
      }
      break;
    case "source":
      a = digitsAfter(raw, "sources=");
      b = a ? digitsAfter(a.rest, "cited=") : null;
      if (a && b && b.rest === "") {
        return (
          a.value +
          " " +
          (a.value === 1 ? "source" : "sources") +
          " saved, " +
          b.value +
          " cited in the text."
        );
      }
      break;
    case "cover":
      if (raw === "present") return "Your cover image is set."
      if (raw === "missing") return "No cover image attached yet.";
      return raw;
    case "imageMetadata":
      a = digitsAfter(raw, "images=");
      if (a && a.rest === "") {
        return (
          a.value + " " + (a.value === 1 ? "image" : "images") + " checked for alt, licence and credit."
        );
      }
      break;
    case "topics":
      a = digitsAfter(raw, "facets=");
      b = a ? digitsAfter(a.rest, "missing=") : null;
      if (a && b && b.rest === "") {
        if (a.value === 0) return "No topics chosen yet — pick 1 to 10.";
        return (
          a.value +
          " " +
          (a.value === 1 ? "topic" : "topics") +
          " chosen" +
          (b.value === 0 ? "." : " (" + b.value + " no longer published).")
        );
      }
      break;
    case "secondImage":
      a = digitsAfter(raw, "images=");
      if (a && a.rest === "") {
        return (
          a.value +
          " " +
          (a.value === 1 ? "image" : "images") +
          " attached — a second one with alt text is suggested."
        );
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

function checklistItemHtml(item: EditorChecklistItem): string {
  const label = CHECK_LABELS[item.id] ?? item.id;
  return `<div class="check${item.passed ? "" : " warn"}" data-check="${escapeAttr(item.id)}"${
    item.blocking ? ' data-blocking="true"' : ""
  }><i aria-hidden="true">${item.passed ? "✓" : "!"}</i><span><span class="ed-visually-hidden">${
    item.passed ? "Passed: " : "Failed: "
  }</span>${escapeHtml(label)}<span class="check-detail">${escapeHtml(
    humanChecklistDetail(item.id, item.detail),
  )}</span></span></div>`;
}

/* ------------------------------------------------------------- sidecar: sources */

/** Every run in a block, list blocks included (`items: Run[][]`, D1). */
function blockRuns(block: EditorBlock): readonly EditorRun[] {
  if ("runs" in block) return block.runs;
  if ("items" in block) return block.items.flat();
  return [];
}

function citationOrder(blocks: readonly EditorBlock[]): Map<string, number> {
  const order = new Map<string, number>();
  for (const block of blocks) {
    for (const run of blockRuns(block)) {
      if (run.citationId && !order.has(run.citationId)) {
        order.set(run.citationId, order.size + 1);
      }
    }
  }
  return order;
}

/** Phase 6 render context: citation order, note numbers, style, source labels. */
interface RenderRefs {
  order: Map<string, number>;
  notes: Map<string, number>;
  style: CitationStyle;
  sourceLabels: Map<string, string>;
}

function refsFor(model: EditorModel): RenderRefs {
  const notes = model.document.notes ?? [];
  return {
    order: citationOrder(model.document.blocks),
    notes: new Map(notes.map((note, index) => [note.id, index + 1])),
    style: model.document.citationStyle ?? DEFAULT_CITATION_STYLE,
    sourceLabels: new Map(model.sources.map((source) => [source.id, source.label])),
  };
}

function bibliographyHtml(model: EditorModel, refs: RenderRefs): string {
  const items = [...refs.order.entries()]
    .sort((a, b) => a[1] - b[1])
    .map(([sourceId]) => {
      const source = model.sources.find((s) => s.id === sourceId);
      if (!source) return "";
      const text = source.citationText.trim() || source.label;
      return `<li data-ed-bib="${escapeAttr(source.id)}">${escapeHtml(text)}</li>`;
    })
    .join("");
  if (!items) return "";
  const compact = refs.style === "essexfr-compact";
  return `<div class="refs" id="ed-bibliography" data-ed-synthetic="bibliography" data-bib-style="${
    compact ? "compact" : "numbered"
  }" contenteditable="false"><div class="refs-h">References</div><ol id="ed-bibliography-list"${
    compact ? ' class="refs-compact"' : ""
  }>${items}</ol></div>`;
}

/* ------------------------------------------------------------- document */

function isHttps(url: string | undefined): url is string {
  return typeof url === "string" && /^https:\/\/\S+$/i.test(url.trim());
}

function runStyleAttr(run: EditorRun): string {
  const parts: string[] = [];
  if (run.fontFamily && (EDITOR_FONT_FAMILIES as readonly string[]).includes(run.fontFamily))
    parts.push(`font-family:${EDITOR_FONT_STACKS[run.fontFamily]}`);
  if (run.fontSize && (EDITOR_FONT_SIZES as readonly string[]).includes(run.fontSize))
    parts.push(`font-size:${run.fontSize}px`);
  if (run.color && (EDITOR_TEXT_COLORS as readonly string[]).includes(run.color))
    parts.push(`color:${EDITOR_TEXT_COLOR_HEX[run.color]}`);
  if (run.highlight && (EDITOR_HIGHLIGHTS as readonly string[]).includes(run.highlight))
    parts.push(`background-color:${EDITOR_HIGHLIGHT_HEX[run.highlight]}`);
  return parts.length > 0 ? ` style="${escapeAttr(parts.join(";"))}"` : "";
}

function blockStyleAttr(block: EditorBlockFormat): string {
  const parts: string[] = [];
  if (block.align && block.align !== "left" && (EDITOR_ALIGNS as readonly string[]).includes(block.align))
    parts.push(`text-align:${block.align}`);
  if (block.indent && [1, 2, 3].includes(block.indent)) parts.push(`margin-left:${block.indent * EDITOR_INDENT_PX}px`);
  if (block.lineHeight && (EDITOR_LINE_HEIGHTS as readonly string[]).includes(block.lineHeight))
    parts.push(`line-height:${block.lineHeight}`);
  return parts.length > 0 ? ` style="${escapeAttr(parts.join(";"))}"` : "";
}

function inlineRuns(runs: readonly EditorRun[], refs: RenderRefs): string {
  return runs
    .map((run) => {
      let html = escapeHtml(run.text);
      const marks = run.marks ?? [];
      if (marks.includes("bold")) html = `<strong>${html}</strong>`;
      if (marks.includes("italic")) html = `<em>${html}</em>`;
      if (marks.includes("underline")) html = `<u>${html}</u>`;
      if (marks.includes("strike")) html = `<s>${html}</s>`;
      if (marks.includes("subscript")) html = `<sub>${html}</sub>`;
      if (marks.includes("superscript")) html = `<sup>${html}</sup>`;
      const style = runStyleAttr(run);
      if (style) html = `<span${style}>${html}</span>`;
      if (run.termId) {
        html = `<span class="term" data-ed-term="${escapeAttr(run.termId)}">${html}</span>`;
      }
      if (isHttps(run.link)) {
        html = `<a href="${escapeAttr(run.link.trim())}" rel="noopener noreferrer">${html}</a>`;
      }
      if (run.citationId) {
        const n = refs.order.get(run.citationId) ?? 0;
        html += `<sup class="ed-cite" data-ed-cite="${escapeAttr(run.citationId)}" contenteditable="false">${escapeHtml(
          citationMarkerText(refs.style, n),
        )}</sup>`;
      }
      if (run.noteId) {
        const noteNumber = refs.notes.get(run.noteId);
        if (noteNumber !== undefined) {
          html += `<sup class="ed-note" data-ed-note="${escapeAttr(run.noteId)}" contenteditable="false">${noteNumber}</sup>`;
        }
      }
      return html;
    })
    .join("");
}

/** Phase 5: escaped editorial table block with editable cells/caption. */
function tableHtml(block: EditorTableBlock): string {
  const rows = block.rows;
  const headerRow = block.headerRow !== false;
  const align = block.align ?? "left";
  const template = block.template ?? "standard";
  const cellHtml = (tag: "th" | "td", text: string): string =>
    `<${tag} contenteditable="true">${escapeHtml(text)}</${tag}>`;
  const rowHtml = (row: string[], tag: "th" | "td"): string =>
    `<tr>${row.map((cell) => cellHtml(tag, cell)).join("")}</tr>`;
  const caption = block.caption
    ? `<caption contenteditable="true" data-ed-table-caption>${escapeHtml(block.caption)}</caption>`
    : "";
  const head = headerRow && rows.length > 0 ? `<thead>${rowHtml(rows[0], "th")}</thead>` : "";
  const bodyRows = headerRow ? rows.slice(1) : rows;
  const body = `<tbody>${bodyRows.map((row) => rowHtml(row, "td")).join("")}</tbody>`;
  const templateAttr = template !== "standard" ? ` data-ed-template="${escapeAttr(template)}"` : "";
  return `<div class="ed-table-block" data-ed-table data-ed-align="${escapeAttr(align)}"${templateAttr}${
    headerRow ? "" : ' data-ed-header="off"'
  }><table class="ed-table" data-ed-align="${escapeAttr(align)}"${templateAttr}>${caption}${head}${body}</table></div>`;
}

function blockHtml(block: EditorBlock, refs: RenderRefs, index: number): string {
  if (isResearchBlock(block)) {
    const sourceLabel =
      block.type === "personProfile" && block.sourceId ? refs.sourceLabels.get(block.sourceId) : undefined;
    return renderResearchBlockHtml(block, { editor: true, blockId: `rb-${index}`, sourceLabel });
  }
  if (block.type === "figure") {
    const src = `/api/editor/media/${encodeURIComponent(block.mediaId)}`;
    const wrapAttr = block.wrap === false ? ' data-ed-wrap="off"' : "";
    const sizeAttr = block.size && block.size !== "medium" ? ` data-ed-size="${escapeAttr(block.size)}"` : "";
    return `<figure class="ed-figure" data-ed-media="${escapeAttr(block.mediaId)}" data-ed-align="${escapeAttr(
      block.alignment,
    )}"${wrapAttr}${sizeAttr} contenteditable="false"><img src="${escapeAttr(src)}" alt="${escapeAttr(
      block.caption,
    )}"><figcaption>${escapeHtml(block.caption)}</figcaption></figure>`;
  }
  if (block.type === "table") {
    return tableHtml(block);
  }
  const blockStyle = blockStyleAttr(block);
  // Lists carry `items: Run[][]` — one <li> per item (canonical schema, D1).
  // Optional itemFormats keep mixed per-line formatting (line spacing/align/indent).
  if ("items" in block) {
    const tag = block.type === "bulletList" ? "ul" : "ol";
    const formats = block.itemFormats ?? [];
    const items = block.items
      .map((item, index) => {
        const itemFormat = formats[index];
        const liStyle = itemFormat ? blockStyleAttr(itemFormat) : "";
        return `<li${liStyle}>${inlineRuns(item, refs) || "<br>"}</li>`;
      })
      .join("");
    return `<${tag}${blockStyle}>${items || `<li><br></li>`}</${tag}>`;
  }
  if (!("runs" in block)) return "<p><br></p>";
  const inner = inlineRuns(block.runs, refs) || "<br>";
  switch (block.type) {
    case "heading1":
      return `<h1${blockStyle}>${inner}</h1>`;
    case "heading2":
      return `<h2${blockStyle}>${inner}</h2>`;
    case "quote":
      return `<blockquote${blockStyle}>${inner}</blockquote>`;
    case "paragraph":
    default:
      return `<p${blockStyle}>${inner}</p>`;
  }
}

function documentHtml(model: EditorModel, refs: RenderRefs): string {
  const blocks = model.document.blocks.map((block, index) => blockHtml(block, refs, index)).join("\n");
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

export type EditorAudienceMode = "PUBLIC" | "PRIVATE" | "HIDE_FROM" | "ONLY";

/** UI audience mode derived from canonical visibility intent + exclusion list. */
export function audienceModeOf(
  requestedVisibility: string,
  hiddenRecipientIds: readonly string[] | undefined,
): EditorAudienceMode {
  if (requestedVisibility === "PRIVATE") return "PRIVATE";
  if (requestedVisibility === "SHARED") return "ONLY";
  if (requestedVisibility === "PUBLIC" && (hiddenRecipientIds?.length ?? 0) > 0) return "HIDE_FROM";
  return "PUBLIC";
}

function visibilityStateText(model: EditorModel): string {
  const hiddenCount = (model.hiddenRecipientIds ?? []).length;
  const mode = audienceModeOf(model.requestedVisibility, model.hiddenRecipientIds);
  if (mode === "HIDE_FROM") {
    const noun = hiddenCount === 1 ? "account" : "accounts";
    return model.visibility === "PUBLIC" && model.status === "PUBLISHED"
      ? `Public — hidden from ${hiddenCount} selected ${noun}.`
      : `Public — hidden from ${hiddenCount} selected ${noun} once published.`;
  }
  if (mode === "ONLY") {
    const count = model.shareRecipients.length;
    const noun = count === 1 ? "account" : "accounts";
    if (model.visibility === "PUBLIC" && model.status === "PUBLISHED") {
      return `Only shown to ${count} selected ${noun} — save to remove it from public Discover.`;
    }
    return count > 0
      ? `Only shown to ${count} selected ${noun}.`
      : "Only show to... — choose at least one account to share with.";
  }
  const key = `${model.requestedVisibility}|${model.visibility}`;
  return VIS_TEXT[key] ?? `Currently ${model.visibility} · requested ${model.requestedVisibility}.`;
}

function visibilityStateHtml(model: EditorModel): string {
  return `<i aria-hidden="true">${model.requestedVisibility === model.visibility ? "✓" : "!"}</i><span>${escapeHtml(
    visibilityStateText(model),
  )}</span>`;
}

const VISIBILITY_OPTIONS: ReadonlyArray<[EditorAudienceMode, string]> = [
  ["PUBLIC", "Public"],
  ["PRIVATE", "Private"],
  ["HIDE_FROM", "Don't show to..."],
  ["ONLY", "Only show to..."],
];

function visibilitySelectHtml(model: EditorModel, mode: EditorAudienceMode): string {
  const options = VISIBILITY_OPTIONS.map(
    ([value, label]) =>
      `<option value="${escapeAttr(value)}"${value === mode ? " selected" : ""}>${escapeHtml(label)}</option>`,
  ).join("");
  return `<label class="ed-visually-hidden" for="ed-visibility-select">Visibility</label><select class="select ed-select" id="ed-visibility-select" data-button-id="visibility-select" data-act="visibility-select" aria-label="Visibility"${tipAttr(
    "visibility-select",
    "Visibility",
  )} aria-controls="ed-vis-popover" aria-expanded="false">${options}</select>`;
}

function audienceAccountsHtml(model: EditorModel, mode: EditorAudienceMode): string {
  const accounts = model.audienceAccounts ?? [];
  if (accounts.length === 0) {
    return `<p class="panel-empty" id="ed-vis-accounts-empty">No follower accounts available yet.</p>`;
  }
  const chosen = new Set<string>(
    mode === "HIDE_FROM"
      ? (model.hiddenRecipientIds ?? [])
      : mode === "ONLY"
        ? model.shareRecipients.map((share) => share.recipientId)
        : [],
  );
  return accounts
    .map((account) => {
      const inputId = `ed-vis-account-${account.id}`;
      return `<label class="pick ed-vis-account" for="${escapeAttr(inputId)}"><input type="checkbox" id="${escapeAttr(
        inputId,
      )}" name="ed-vis-account" value="${escapeAttr(account.id)}"${
        chosen.has(account.id) ? " checked" : ""
      }><span>${escapeHtml(account.displayName)}</span></label>`;
    })
    .join("");
}

function visibilityCardHtml(model: EditorModel): string {
  const mode = audienceModeOf(model.requestedVisibility, model.hiddenRecipientIds);
  const popoverTitle =
    mode === "HIDE_FROM"
      ? "Don't show to..."
      : mode === "ONLY"
        ? "Only show to..."
        : "Choose accounts";
  return `<div class="card" id="ed-card-visibility">
   <h3>Visibility</h3>
   <div class="ed-vis-picker" id="ed-visibility-picker">
    ${visibilitySelectHtml(model, mode)}
    <div class="ed-vis-popover" id="ed-vis-popover" role="dialog" aria-modal="false" aria-labelledby="ed-vis-popover-title" hidden>
     <b class="ed-vis-popover-title" id="ed-vis-popover-title">${escapeHtml(popoverTitle)}</b>
     <p class="ed-vis-popover-note">Tick the follower accounts for this article, then choose Save.</p>
     <div class="ed-vis-popover-list" id="ed-vis-account-list" role="group" aria-label="Follower accounts">${audienceAccountsHtml(
       model,
       mode,
     )}</div>
     <p class="ed-vis-popover-error" id="ed-vis-popover-error" role="alert" hidden></p>
     <div class="ed-vis-popover-actions"><button type="button" class="panel-action" data-act="audience-save"${tipAttr(
       "audience-save",
       "Save",
     )}>Save</button><button type="button" class="panel-action" data-act="audience-cancel"${tipAttr(
       "audience-cancel",
       "Cancel",
     )}>Cancel</button></div>
    </div>
   </div>
   <div class="check ed-vis-state" id="ed-vis-state">${visibilityStateHtml(model)}</div>
  </div>`;
}

function sourceRowHtml(source: EditorSource, refs: RenderRefs): string {
  const n = refs.order.get(source.id);
  const detail = source.citationText.trim() || (source.url ? source.url : source.archiveRef ?? "");
  const cited = n === undefined ? "not cited yet" : `cited ${citationMarkerText(refs.style, n)}`;
  const archive = source.archiveRef
    ? `<span class="src-archive">Archive: ${escapeHtml(source.archiveRef)}</span>`
    : "";
  return `<div class="src" data-source-id="${escapeAttr(source.id)}"><div><b>${escapeHtml(
    source.label,
  )}</b><span>${escapeHtml(detail)} · ${cited}</span>${archive}</div><div class="src-actions"><button type="button" class="src-btn src-btn--cite" data-act="cite-source" data-source-id="${escapeAttr(
    source.id,
  )}" aria-label="Cite source ${escapeAttr(source.label)}" title="Cite source">Cite</button><button type="button" class="src-btn" data-act="edit-source" data-source-id="${escapeAttr(
    source.id,
  )}" aria-label="Edit source ${escapeAttr(source.label)}" title="Edit source">${iconSvg(
    "edit",
  )}</button><button type="button" class="src-btn" data-act="remove-source" data-source-id="${escapeAttr(
    source.id,
  )}" aria-label="Remove source ${escapeAttr(source.label)}" title="Remove source">${iconSvg("trash")}</button></div></div>`;
}

function noteRowHtml(note: EditorNote, index: number): string {
  return `<div class="src note-row" data-note-id="${escapeAttr(note.id)}"><div><b>Note ${index + 1}</b><span>${escapeHtml(
    note.text,
  )}</span></div><div class="src-actions"><button type="button" class="src-btn" data-act="edit-note" data-note-id="${escapeAttr(
    note.id,
  )}" aria-label="Edit note ${index + 1}" title="Edit note">${iconSvg(
    "edit",
  )}</button><button type="button" class="src-btn" data-act="remove-note" data-note-id="${escapeAttr(
    note.id,
  )}" aria-label="Remove note ${index + 1}" title="Remove note">${iconSvg("trash")}</button></div></div>`;
}

function topicsHtml(model: EditorModel): string {
  const tags = model.facetIds
    .map((id) => {
      const option = model.facetOptions.find((f) => f.id === id);
      return `<span class="tag" data-facet-id="${escapeAttr(id)}">${escapeHtml(option?.label ?? id)}</span>`;
    })
    .join("");
  return `${tags}<button type="button" class="tag tag--add" data-act="add-topic"${tipAttr(
    "add-topic",
    "Add topic",
  )}>${iconSvg("plus")}<span>Add</span></button>`;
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
  return `<button type="button" class="ed-check-toggle" id="ed-check-toggle" aria-expanded="false" aria-controls="ed-panel" title="Show or hide the publish checklist"><span>Publish checklist</span><span class="ed-check-toggle-mark" aria-hidden="true">+</span></button>`;
}

function panelHtml(model: EditorModel, refs: RenderRefs): string {
  const sources = model.sources.length
    ? model.sources.map((s) => sourceRowHtml(s, refs)).join("")
    : `<p class="panel-empty" id="ed-source-empty">No sources yet — add one to cite it in the text.</p>`;
  const citedCount = model.sources.filter((s) => refs.order.has(s.id)).length;
  const notes = model.document.notes ?? [];
  const noteRows = notes.length
    ? notes.map((note, index) => noteRowHtml(note, index)).join("")
    : `<p class="panel-empty" id="ed-note-empty">No notes yet — add a footnote or a note.</p>`;
  return `${checklistToggleHtml()}
<aside class="panel" id="ed-panel" aria-label="Publish checklist and article settings">
  <h2 class="panel-title" id="ed-panel-heading" tabindex="-1">Publish checklist</h2>
  <div class="sub">Everything a professional research article needs, checked as you write.</div>
  ${visibilityCardHtml(model)}
  <div class="card" id="ed-card-quality">
   <h3>Article quality <span id="ed-check-score">${model.checklist.passed} / ${model.checklist.total}</span></h3>
   <div id="ed-checklist">${
     model.checklist.items.length
       ? model.checklist.items.map(checklistItemHtml).join("")
       : `<p class="panel-empty">Checks appear after the first save.</p>`
   }</div>
  </div>
  <div class="card" id="ed-card-sources">
   <h3>Source library</h3>
   <div class="field src-find"><label class="ed-visually-hidden" for="ed-source-search">Find a source</label><input id="ed-source-search" type="search" placeholder="Find a source…" autocomplete="off"><div class="counter" id="ed-source-count" aria-live="polite">${model.sources.length} ${
     model.sources.length === 1 ? "source" : "sources"
   } · ${citedCount} cited</div></div>
   <div id="ed-source-list">${sources}</div>
   <button type="button" class="panel-action" data-act="add-source"${tipAttr(
     "add-source",
     "Add source",
   )}>${iconSvg("plus")}<span>Add source</span></button>
  </div>
  <div class="card" id="ed-card-notes">
   <h3>Notes</h3>
   <div id="ed-note-list">${noteRows}</div>
   <button type="button" class="panel-action" data-act="add-note"${tipAttr(
     "add-note",
     "Add note",
   )}>${iconSvg("plus")}<span>Add note</span></button>
  </div>
  <div class="card" id="ed-card-discover">
   <h3>Discover &amp; sharing</h3>
   <div class="og" id="ed-discover-card">${discoverCardHtml(model)}</div>
   <div class="field"><label for="ed-discover-title">Title (card text)</label><input id="ed-discover-title" type="text" maxlength="120" value="${escapeAttr(
     model.title,
   )}" autocomplete="off" spellcheck="false"></div>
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
  ${collaborationPanelCard()}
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

/**
 * Phase 5 contextual toolbars: rendered hidden and revealed by the client
 * script only while a picture or table is selected (WE-4). They live outside
 * the editable `.ed-doc` so using them never edits article text.
 */
function contextToolbarsHtml(): string {
  const figSizes = EDITOR_FIGURE_SIZES.map(
    (size) =>
      `<button type="button" data-act="ctx-figure-${size}" aria-pressed="${
        size === "medium" ? "true" : "false"
      }" aria-label="Picture size ${escapeAttr(EDITOR_FIGURE_SIZE_LABELS[size])}"${tipAttr(
        `ctx-figure-${size}`,
        `Picture size ${EDITOR_FIGURE_SIZE_LABELS[size]}`,
      )}>${escapeHtml(EDITOR_FIGURE_SIZE_LABELS[size])}</button>`,
  ).join("");
  const tableAligns = EDITOR_TABLE_ALIGNS.map(
    (align) =>
      `<button type="button" data-act="ctx-table-align-${align}" aria-pressed="${
        align === "left" ? "true" : "false"
      }" aria-label="Table aligned ${escapeAttr(EDITOR_TABLE_ALIGN_LABELS[align])}"${tipAttr(
        `ctx-table-align-${align}`,
        `Table aligned ${EDITOR_TABLE_ALIGN_LABELS[align]}`,
      )}>${escapeHtml(EDITOR_TABLE_ALIGN_LABELS[align])}</button>`,
  ).join("");
  const tableTemplates = EDITOR_TABLE_TEMPLATES.map((template) => {
    const suffix = template === "standard" ? "standard" : template === "evidence-matrix" ? "matrix" : "comparison";
    return `<button type="button" data-act="ctx-table-template-${suffix}" aria-pressed="${
      template === "standard" ? "true" : "false"
    }" aria-label="Table template ${escapeAttr(EDITOR_TABLE_TEMPLATE_LABELS[template])}"${tipAttr(
      `ctx-table-template-${suffix}`,
      `Table template ${EDITOR_TABLE_TEMPLATE_LABELS[template]}`,
    )}>${escapeHtml(EDITOR_TABLE_TEMPLATE_LABELS[template])}</button>`;
  }).join("");
  return `<div class="ed-ctx" id="ed-ctx-figure" role="toolbar" aria-label="Picture layout" hidden>
 <span class="ed-ctx-label">Picture</span>
 <button type="button" data-act="ctx-figure-left" aria-pressed="false"${tipAttr("ctx-figure-left", "Left")}>Left</button>
 <button type="button" data-act="ctx-figure-right" aria-pressed="false"${tipAttr("ctx-figure-right", "Right")}>Right</button>
 <button type="button" data-act="ctx-figure-full" aria-pressed="false"${tipAttr("ctx-figure-full", "Full width")}>Full width</button>
 <button type="button" data-act="ctx-figure-wrap" aria-pressed="true"${tipAttr("ctx-figure-wrap", "Wrap text")}>Wrap text</button>
 ${figSizes}
 <button type="button" data-act="ctx-figure-caption"${tipAttr("ctx-figure-caption", "Caption")}>Caption</button>
</div>
<div class="ed-ctx" id="ed-ctx-table" role="toolbar" aria-label="Table tools" hidden>
 <span class="ed-ctx-label">Table</span>
 <button type="button" data-act="ctx-table-row-add"${tipAttr("ctx-table-row-add", "Add row")}>Add row</button>
 <button type="button" data-act="ctx-table-row-delete"${tipAttr("ctx-table-row-delete", "Delete row")}>Delete row</button>
 <button type="button" data-act="ctx-table-col-add"${tipAttr("ctx-table-col-add", "Add column")}>Add column</button>
 <button type="button" data-act="ctx-table-col-delete"${tipAttr("ctx-table-col-delete", "Delete column")}>Delete column</button>
 <button type="button" data-act="ctx-table-header" aria-pressed="true"${tipAttr("ctx-table-header", "Header row")}>Header row</button>
 <button type="button" data-act="ctx-table-caption"${tipAttr("ctx-table-caption", "Caption")}>Caption</button>
 ${tableAligns}
 <span class="ed-ctx-label">Template</span>
 ${tableTemplates}
 <button type="button" data-act="ctx-table-delete"${tipAttr("ctx-table-delete", "Delete table")}>Delete table</button>
</div>`;
}

function canvasHtml(model: EditorModel, refs: RenderRefs): string {
  const kicker = model.tags.length
    ? `<div class="kicker">${escapeHtml(model.tags.slice(0, 2).join(" · "))}</div>`
    : "";
  // The article title, subtitle and byline are edited in Discover & sharing
  // (card title/summary) and the title bar; the writing surface stays clean.
  // V50-04 fix round 2 (D5): this used to be a second top-level <main>, nested
  // inside the dashboard shell's `<main id="main">`, which produced three axe
  // landmark violations (landmark-main-is-top-level / -no-duplicate-main /
  // -unique) on every editor page. The shell owns the one page landmark; the
  // canvas is a plain container.
  return `<div class="canvas" id="ed-canvas">
   ${contextToolbarsHtml()}
   <article class="page" id="ed-page">
    ${kicker}
    <div class="ed-doc" id="ed-doc" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true" aria-label="Article body">${documentHtml(
      model,
      refs,
    )}</div>
    ${bibliographyHtml(model, refs)}
    ${renderEditorNotesHtml(model.document.notes ?? [])}
   </article>
  </div>`;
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
 <span class="ed-workspace" id="ed-workspace-label">Reading width</span>
 <div class="spacer"></div>
 <button type="button" class="ed-reading" data-act="reader-view" aria-pressed="false"${tipAttr(
   "reader-view",
   "Reading view",
 )}>Reading view</button>
 <div class="zoom">
  <button type="button" class="zoom-btn" data-act="zoom-out" aria-label="Zoom out"${tipAttr(
    "zoom-out",
    "Zoom out",
  )}>−</button>
  <input type="range" class="zbar" id="ed-zoom" min="75" max="150" step="5" value="100" aria-label="Canvas zoom" title="Canvas zoom">
  <button type="button" class="zoom-btn" data-act="zoom-in" aria-label="Zoom in"${tipAttr("zoom-in", "Zoom in")}>+</button>
  <span class="zoom-value" id="ed-zoom-value">100%</span>
 </div>
</footer>`;
}

/* ------------------------------------------------------------ conflict + dialogs */

function conflictHtml(): string {
  return `<div class="ed-conflict" id="ed-conflict" role="alert" hidden>
 <p id="ed-conflict-text">The server has a newer copy. Your changes are kept on this device.</p>
 <div class="ed-conflict-actions"><button type="button" data-act="conflict-reload"${tipAttr(
   "conflict-reload",
   "Reload server copy",
 )}>Reload server copy</button><button type="button" data-act="conflict-copy"${tipAttr(
   "conflict-copy",
   "Copy my changes",
 )}>Copy my changes</button></div>
</div>`;
}

/**
 * V50-04 fix round 1 (task 3): the OWNER opening an article that is waiting
 * for review gets the two real lifecycle buttons in the editor —
 * `POST /api/editor/articles/:id/{approve,publish}` with If-Match, the routes
 * the integrator already exercised through the API. A MEMBER session never
 * receives this markup at all (server-side the routes answer 403/404 anyway),
 * and the strip hides itself again as soon as the status leaves
 * PENDING_REVIEW. `viewerRole` comes from `fetchSession`, not from the frozen
 * DTO, so it can never be spoofed by the article payload.
 */
function ownerReviewHtml(model: EditorModel): string {
  if (model.viewerRole !== "OWNER") return "";
  // V50-04 fix round 2 (D3): a member's resubmit on an already-PUBLISHED
  // article keeps `status = PUBLISHED` (0023 editor_submit_revision), so
  // keying the strip on status alone left the OWNER with no way to approve the
  // new revision from the editor. `hasPendingRevision` says a revision is
  // waiting; ARCHIVED never can be (approve answers 409).
  const pendingNew =
    model.hasPendingRevision && model.status !== "ARCHIVED" && model.status !== "PENDING_REVIEW";
  const visible =
    model.status === "ARCHIVED" ? false : model.status === "PENDING_REVIEW" || model.hasPendingRevision;
  const note = pendingNew
    ? "You are reviewing this article as Owner — a new revision is waiting for approval."
    : "You are reviewing this article as Owner — it is waiting for review.";
  return `<div class="ed-review" id="ed-owner-actions" role="group" aria-label="Owner review"${
    visible ? "" : " hidden"
  }>
 <p class="ed-review-note">${escapeHtml(note)}</p>
 <div class="ed-review-actions"><button type="button" class="ed-review-btn" data-act="owner-approve"${tipAttr(
   "owner-approve",
   "Approve",
 )}>Approve</button><button type="button" class="ed-review-btn ed-review-btn--go" data-act="owner-publish"${tipAttr(
   "owner-publish",
   "Publish",
 )}>Publish</button></div>
</div>`;
}

/** Visible, polite notice used by the not-yet-built ribbon controls. */
function toastHtml(): string {
  return `<div class="ed-toast" id="ed-toast" role="status" aria-live="polite" hidden></div>`;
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

/* ------------------------------------------------ Phase 8: preview/SEO/export markup */

function seoMark(status: SeoCheckItem["status"]): string {
  return status === "pass" ? "✓" : status === "warning" ? "!" : "×";
}

function seoItemHtml(item: SeoCheckItem): string {
  const sr = item.status === "pass" ? "Passed: " : item.status === "warning" ? "Warning: " : "Failed: ";
  return `<li class="ed-seo-item" data-seo-id="${escapeAttr(item.id)}" data-seo-status="${escapeAttr(item.status)}"${
    item.blocking ? ' data-blocking="true"' : ""
  }><i aria-hidden="true">${seoMark(item.status)}</i><span><span class="ed-visually-hidden">${sr}</span><b>${escapeHtml(
    item.label,
  )}</b><span class="check-detail">${escapeHtml(item.detail)}</span></span></li>`;
}

/** Deterministic SEO report markup (server-rendered initial + mirrors the client). */
export function seoReportHtml(report: SeoCheckReport | null | undefined): string {
  if (!report) {
    return `<p class="panel-empty" id="ed-seo-empty">No SEO check saved yet — choose “Run check” to analyse the current draft.</p>`;
  }
  const summary = `${report.summary.pass} passed · ${report.summary.warning} warnings · ${report.summary.fail} failed`;
  return `<div class="ed-seo-head"><p class="ed-seo-meta">Last check: <time datetime="${escapeAttr(
    report.checkedAt,
  )}">${escapeHtml(report.checkedAt)}</time> · based on version ${escapeHtml(String(report.version))}</p><p class="ed-seo-summary" id="ed-seo-summary">${escapeHtml(
    summary,
  )}</p></div><ul class="ed-seo-list" id="ed-seo-list">${report.items.map(seoItemHtml).join("")}</ul>`;
}

/** Full Article Preview overlay (web layout + print layout modes). */
export function previewHtml(): string {
  return `<section class="ed-preview" id="ed-preview" aria-labelledby="ed-preview-title" hidden>
 <div class="ed-preview-bar">
  <h2 class="ed-preview-heading" id="ed-preview-title" tabindex="-1">Article preview</h2>
  <span class="ed-preview-tag" id="ed-preview-kind">Web layout</span>
  <div class="seg ed-preview-device" role="group" aria-label="Preview viewport">
   <button type="button" class="seg-btn" data-act="pv-desktop" aria-pressed="true"${tipAttr("pv-desktop", "Desktop")}>Desktop</button>
   <button type="button" class="seg-btn" data-act="pv-tablet" aria-pressed="false"${tipAttr("pv-tablet", "Tablet")}>Tablet</button>
   <button type="button" class="seg-btn" data-act="pv-mobile" aria-pressed="false"${tipAttr("pv-mobile", "Mobile")}>Mobile</button>
  </div>
  <div class="seg ed-preview-width" role="group" aria-label="Article width">
   <button type="button" class="seg-btn" data-act="pv-width-reading" aria-pressed="true"${tipAttr(
     "pv-width-reading",
     "Reading",
   )}>Reading</button>
   <button type="button" class="seg-btn" data-act="pv-width-wide" aria-pressed="false"${tipAttr(
     "pv-width-wide",
     "Wide",
   )}>Wide</button>
   <button type="button" class="seg-btn" data-act="pv-width-full" aria-pressed="false"${tipAttr(
     "pv-width-full",
     "Full",
   )}>Full</button>
  </div>
  <div class="ed-preview-actions">
   <button type="button" class="ed-preview-btn" data-act="pv-print" aria-pressed="false"${tipAttr(
     "pv-print",
     "Print layout",
   )}>Print layout</button>
   <button type="button" class="ed-preview-btn" data-act="pv-export"${tipAttr("pv-export", "Export")}>Export</button>
   <button type="button" class="ed-preview-btn" data-act="pv-refresh"${tipAttr("pv-refresh", "Refresh")}>Refresh</button>
   <button type="button" class="ed-preview-btn" data-act="pv-close"${tipAttr("pv-close", "Back to editor")}>Back to editor</button>
  </div>
 </div>
 <p class="ed-preview-status" id="ed-preview-status" role="status" aria-live="polite">Preview</p>
 <div class="ed-preview-stage" id="ed-preview-stage">
  <div class="ed-preview-frame" id="ed-preview-frame" data-pv-device="desktop">
   <article class="blog-article efr-article ed-preview-article" id="ed-preview-article" data-efr-width="reading">
    <p class="ed-preview-empty" id="ed-preview-empty">Open the preview to render your current draft through the reader.</p>
   </article>
  </div>
 </div>
 <div class="ed-print-actions" id="ed-print-actions" hidden>
  <button type="button" class="ed-preview-btn ed-preview-btn--go" data-act="pv-do-print"${tipAttr(
    "pv-do-print",
    "Print / Save as PDF",
  )}>Print / Save as PDF</button>
  <span class="ed-print-note">Uses your browser's print dialog — choose “Save as PDF” to create a PDF.</span>
 </div>
</section>`;
}

function dialogsHtml(model: EditorModel): string {
  const closeBtn = `<button type="button" data-act="dlg-close"${tipAttr("dlg-close", "Cancel")}>Cancel</button>`;
  return (
    dlg(
      "ed-dlg-link",
      "Insert link",
      field("ed-link-url", "HTTPS URL", `<input id="ed-link-url" type="url" placeholder="https://" autocomplete="off">`),
      `<button type="button" data-act="link-apply"${tipAttr("link-apply", "Apply")}>Apply</button><button type="button" data-act="link-remove"${tipAttr(
        "link-remove",
        "Remove link",
      )}>Remove link</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-find",
      "Find and replace",
      field(
        "ed-find-q",
        "Find",
        `<div class="ed-find-input"><input id="ed-find-q" type="search" autocomplete="off"><button type="button" class="ed-find-clear" data-act="find-clear" aria-label="Clear search"${tipAttr(
          "find-clear",
          "Clear search",
        )} hidden>${iconSvg("close")}</button></div>` +
          `<div class="counter ed-find-status" id="ed-find-status" aria-live="polite"></div>`,
      ) +
        field("ed-find-r", "Replace with", `<input id="ed-find-r" type="text" autocomplete="off">`),
      `<button type="button" data-act="find-next"${tipAttr("find-next", "Find next")}>Find next</button><button type="button" data-act="find-replace"${tipAttr(
        "find-replace",
        "Replace",
      )}>Replace</button><button type="button" data-act="find-replace-all"${tipAttr(
        "find-replace-all",
        "Replace all",
      )}>Replace all</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-color",
      "Text colour",
      `<div class="palette" id="ed-color-palette">${paletteButtons(
        "color-apply",
        EDITOR_TEXT_COLORS,
        EDITOR_TEXT_COLOR_LABELS,
        EDITOR_TEXT_COLOR_HEX,
      )}</div>`,
      closeBtn,
    ) +
    dlg(
      "ed-dlg-highlight",
      "Highlight",
      `<div class="palette" id="ed-highlight-palette">${paletteButtons(
        "highlight-apply",
        EDITOR_HIGHLIGHTS,
        EDITOR_HIGHLIGHT_LABELS,
        EDITOR_HIGHLIGHT_HEX,
      )}</div>`,
      closeBtn,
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
      `<button type="button" data-act="source-save"${tipAttr("source-save", "Save source")}>Save source</button>${closeBtn}`,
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
      `<button type="button" data-act="term-save"${tipAttr("term-save", "Save term")}>Save term</button>${closeBtn}`,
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
          `<select id="ed-image-licence" title="Choose the image licence">${licenceOptions("OWN_WORK")}</select>`,
          "Required for every image",
        ) +
        field(
          "ed-image-source",
          "Source (HTTPS)",
          `<input id="ed-image-source" type="url" placeholder="https://" autocomplete="off">`,
          "Required unless the licence is Own work",
        ),
      `<button type="button" data-act="image-save"${tipAttr("image-save", "Save details")}>Save details</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-cite",
      "Insert citation",
      `<div class="ed-dlg-list" id="ed-cite-list" role="radiogroup" aria-label="Sources"><p class="panel-empty">No sources yet — add a source first.</p></div>`,
      `<button type="button" data-act="cite-insert"${tipAttr("cite-insert", "Insert citation")}>Insert citation</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-cover",
      "Cover image",
      `<div class="ed-dlg-list" id="ed-cover-list" role="radiogroup" aria-label="Uploaded images"><p class="panel-empty">No images yet — insert a picture first.</p></div>`,
      `<button type="button" data-act="cover-set"${tipAttr("cover-set", "Set cover")}>Set cover</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-topics",
      "Topics",
      `<div class="ed-dlg-list" id="ed-topic-list"><p class="panel-empty">No published topics are available.</p></div>`,
      `<button type="button" data-act="topics-save"${tipAttr("topics-save", "Save topics")}>Save topics</button>${closeBtn}`,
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
      `<button type="button" data-act="share-add"${tipAttr("share-add", "Share")}>Share</button>${closeBtn}`,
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
    ) +
    dlg(
      "ed-dlg-note",
      "Footnote",
      `<input type="hidden" id="ed-note-id" value="">` +
        field(
          "ed-note-text",
          "Note text",
          `<input id="ed-note-text" type="text" maxlength="500" autocomplete="off">`,
          "Shown as an endnote at the end of the article",
        ),
      `<button type="button" data-act="note-save"${tipAttr("note-save", "Save note")}>Save note</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-archive",
      "Archive references",
      `<div class="ed-dlg-list" id="ed-archive-list" role="list"><p class="panel-empty">No sources yet — add a source first.</p></div>`,
      `<button type="button" data-act="archive-add"${tipAttr("archive-add", "Add archive source")}>Add archive source</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-verify",
      "Link check (local)",
      `<p class="panel-note" id="ed-verify-summary" role="status"></p>` +
        `<div class="ed-dlg-list" id="ed-verify-list"></div>` +
        `<p class="counter">Checked locally in this browser: URL format, archive references and duplicates. Links were not fetched — no online availability check was performed.</p>`,
      `<button type="button" data-act="verify-run"${tipAttr("verify-run", "Re-check")}>Re-check</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-parish",
      "Parish research",
      `<p class="panel-note">Parish research uses this article's metadata and the existing Discover filters — no separate parish database is built.</p>` +
        `<div class="ed-dlg-list" id="ed-parish-meta"></div>` +
        `<div class="ed-dlg-list" id="ed-parish-links"></div>`,
      closeBtn,
    ) +
    dlg(
      "ed-dlg-family-tree",
      "Family tree",
      `<input type="hidden" id="ed-ft-rb-id" value="">` +
        field("ed-ft-title", "Title", `<input id="ed-ft-title" type="text" maxlength="120" autocomplete="off">`) +
        `<div class="ed-rb-rows" id="ed-ft-rows"></div>` +
        `<button type="button" class="panel-action" data-act="ft-add-person"${tipAttr("ft-add-person", "Add person")}>Add person</button>`,
      `<button type="button" data-act="family-tree-save"${tipAttr("family-tree-save", "Save family tree")}>Save family tree</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-person",
      "Person profile",
      `<input type="hidden" id="ed-person-rb-id" value="">` +
        field("ed-person-name", "Name", `<input id="ed-person-name" type="text" maxlength="120" autocomplete="off">`) +
        field("ed-person-relation", "Relation or occupation", `<input id="ed-person-relation" type="text" maxlength="80" autocomplete="off">`) +
        field("ed-person-born", "Born", `<input id="ed-person-born" type="text" maxlength="40" autocomplete="off">`) +
        field("ed-person-died", "Died", `<input id="ed-person-died" type="text" maxlength="40" autocomplete="off">`) +
        field("ed-person-residence", "Residence", `<input id="ed-person-residence" type="text" maxlength="120" autocomplete="off">`) +
        field("ed-person-note", "Note", `<input id="ed-person-note" type="text" maxlength="500" autocomplete="off">`) +
        field(
          "ed-person-source",
          "Linked source",
          `<select id="ed-person-source" title="Link this person to a source"><option value="">No linked source</option></select>`,
          "Links this profile to a source in the Source library",
        ),
      `<button type="button" data-act="person-save"${tipAttr("person-save", "Save person profile")}>Save person profile</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-timeline",
      "Timeline",
      `<input type="hidden" id="ed-tl-rb-id" value="">` +
        field("ed-tl-title", "Title", `<input id="ed-tl-title" type="text" maxlength="120" autocomplete="off">`) +
        `<div class="ed-rb-rows" id="ed-tl-rows"></div>` +
        `<button type="button" class="panel-action" data-act="tl-add-event"${tipAttr("tl-add-event", "Add event")}>Add event</button>`,
      `<button type="button" data-act="timeline-save"${tipAttr("timeline-save", "Save timeline")}>Save timeline</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-caption",
      "Caption",
      `<input type="hidden" id="ed-caption-kind" value="">` +
        field(
          "ed-caption-text",
          "Caption",
          `<input id="ed-caption-text" type="text" maxlength="1000" autocomplete="off">`,
          "Short plain-text caption shown with the picture or table",
        ),
      `<button type="button" data-act="caption-save"${tipAttr("caption-save", "Save caption")}>Save caption</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-share-preview",
      "Share preview",
      `<div class="ed-share-preview" id="ed-share-preview-body"><p class="panel-empty">Open to see what recipients will see.</p></div>`,
      `<button type="button" data-act="share-settings"${tipAttr("share-settings", "Share settings")}>Share settings</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-seo",
      "SEO check",
      `<div class="ed-seo" id="ed-seo-report">${seoReportHtml(model.document.publishing?.seo)}</div>`,
      `<button type="button" data-act="seo-run"${tipAttr("seo-run", "Run check")}>Run check</button>${closeBtn}`,
    ) +
    dlg(
      "ed-dlg-export",
      "Export article",
      `<p class="ed-dlg-note">Exports use your current draft, including unsaved edits, in the same rendering as the reader.</p>` +
        `<div class="ed-export-list">` +
        `<button type="button" class="panel-action" data-act="export-html"${tipAttr(
          "export-html",
          "HTML document",
        )}><b>HTML document (.html)</b><span>Standalone, print-ready and script-free.</span></button>` +
        `<button type="button" class="panel-action" data-act="export-md"${tipAttr(
          "export-md",
          "Markdown",
        )}><b>Markdown (.md)</b><span>Title, summary, byline, body markdown and sources.</span></button>` +
        `<button type="button" class="panel-action" data-act="export-print-view"${tipAttr(
          "export-print-view",
          "Print layout / Save as PDF",
        )}><b>Print layout / Save as PDF</b><span>Preview the print page, then print or save a PDF with your browser.</span></button>` +
        `</div>` +
        `<p class="ed-dlg-note" id="ed-export-status" role="status" aria-live="polite"></p>`,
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
  const refs = refsFor(model);
  const theme = (model.document.theme ?? DEFAULT_THEME) as EditorTheme;
  const accent = (model.document.accent ?? DEFAULT_ACCENT) as EditorAccent;
  const state = {
    theme,
    accent,
    articleId: model.articleId,
    slug: model.slug ?? "",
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
    hiddenRecipientIds: model.hiddenRecipientIds ?? [],
    audienceAccounts: model.audienceAccounts ?? [],
    facetOptions: model.facetOptions,
    byline: model.byline,
    hasPendingRevision: model.hasPendingRevision,
    viewerRole: model.viewerRole,
    citationStyle: model.document.citationStyle ?? "",
    notes: model.document.notes ?? [],
  };
  return `<div class="ed-root" data-ed-root data-article-id="${escapeAttr(model.articleId)}" data-version="${escapeAttr(
    String(model.version),
  )}" data-status="${escapeAttr(model.status)}" data-requested-visibility="${escapeAttr(
    model.requestedVisibility,
  )}" data-visibility="${escapeAttr(model.visibility)}" data-viewer-role="${escapeAttr(model.viewerRole)}" data-width="reading" data-ed-theme="${escapeAttr(theme)}" data-ed-accent="${escapeAttr(accent)}">
${titleBar(model)}
${tabsHtml(model)}
${conflictHtml()}
${ownerReviewHtml(model)}
<div class="work">
 ${canvasHtml(model, refs)}
 ${panelHtml(model, refs)}
</div>
<button type="button" class="ed-focus-exit" data-act="focus-mode" aria-pressed="false"${tipAttr(
  "focus-mode",
  "Exit focus mode",
)}>Exit focus mode</button>
${statusBarHtml(model)}
${previewHtml()}
${dialogsHtml(model)}
${collaborationDialogsHtml()}
${toastHtml()}
<div class="ed-live ed-visually-hidden" id="ed-live" role="status" aria-live="polite"></div>
<div id="ed-seo-data" hidden>${escapeHtml(JSON.stringify(model.document.publishing?.seo ?? null))}</div>
<input type="file" id="ed-file" class="ed-visually-hidden" accept="image/jpeg,image/png,image/webp" tabindex="-1" aria-hidden="true">
<div id="ed-state" hidden>${escapeHtml(JSON.stringify(state))}</div>
</div>`;
}

/** Exported for tests: first-use citation numbering must match the script. */
export {
  citationOrder,
  savedText,
  autosaveText,
  statusLabel,
  CHECK_LABELS,
  humanChecklistDetail,
  SOON_TEXT,
};
export type { EditorFacetOption, EditorImage };

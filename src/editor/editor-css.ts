/**
 * V50-04 M4 — `EDITOR_CSS` (mockup `write-editor-mockup-v3.html`, design
 * §Shell, mobile, engine and rollout).
 *
 * Every selector is scoped under `.ed-root` so the mockup's app chrome never
 * leaks into the dashboard shell (the fragment is injected into
 * `renderDashboardContent` alongside SHELL_CSS/designCss). Breakpoints:
 * 1440 full layout · ≤1100 right panel becomes the checklist disclosure below
 * the canvas (834 + 390 behaviour) · ≤1000 Share/Publish move into the labelled
 * overflow menu · ≥44px touch targets on coarse pointers and ≤900 · ribbon and
 * tabs always scroll horizontally without page overflow.
 */
import { COLLABORATION_CSS } from "./collaboration";


export const EDITOR_CSS = `[hidden] { display: none !important; }

.ed-root {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: #e9eaee;
  color: #1d1d1f;
  font-family: -apple-system, "Segoe UI", Inter, Roboto, sans-serif;
  --burgundy: #7a1f2b;
  /* Editorial Layout Contract v1 (shared canonical tokens; values synced by
     editor-css.test.ts against src/generated/design-system/editorial.css). */
  --efr-editorial-container: 1280px;
  --efr-editorial-padding: 22px;
  --efr-article-reading: 800px;
  --efr-article-wide: 1000px;
  --efr-article-full: 1236px;
  --efr-workspace-width: var(--efr-article-reading);
  --efr-preview-limit: 1280px;
}
@media (max-width: 1023px) {
  .ed-root { min-height: calc(100vh - 68px); min-height: calc(100dvh - 68px); }
}
.ed-root * { box-sizing: border-box; }
.ed-root button { border: 0; background: none; cursor: pointer; color: inherit; font: inherit; }
.ed-root a.big { color: inherit; text-decoration: none; }
.ed-root svg { width: 18px; height: 18px; stroke: currentColor; fill: none; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; flex: none; }
.ed-root .spacer { flex: 1; }
.ed-root .ed-visually-hidden {
  position: absolute !important; width: 1px; height: 1px; margin: -1px;
  padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0;
}

/* ---- title bar ---- */
.ed-root .titlebar {
  height: 46px; background: #fbfbfd; display: flex; align-items: center; gap: 14px;
  padding: 0 14px; border-bottom: 1px solid #e3e3e8; position: relative; z-index: 6;
}
.ed-root .docname {
  font-weight: 650; font-size: 14px; border: 0; background: none; color: inherit;
  font-family: inherit; min-width: 0; width: 260px; padding: 6px 4px; border-radius: 6px;
}
.ed-root .docname:hover { background: #eeeef2; }
.ed-root .docname:focus-visible { outline: 2px solid var(--burgundy); outline-offset: 1px; }
.ed-root .saved { color: #6e6e73; font-size: 12.5px; display: flex; gap: 5px; align-items: center; white-space: nowrap; }
.ed-root .saved i { width: 7px; height: 7px; border-radius: 50%; background: #30a14e; display: block; }
.ed-root .saved[data-state="dirty"] i, .ed-root .saved[data-state="saving"] i { background: #b25e09; }
.ed-root .saved[data-state="conflict"] i, .ed-root .saved[data-state="error"] i { background: #c0392b; }
.ed-root .saved[data-state="rate-limited"] i { background: #8a5a19; }
.ed-root .qat { display: flex; gap: 2px; margin-left: 8px; }
.ed-root .qat-btn { width: 34px; height: 34px; border-radius: 7px; display: grid; place-items: center; color: #3a3a3c; }
.ed-root .qat-btn:hover { background: #eeeef2; }
.ed-root .qat-btn:focus-visible { outline: 2px solid var(--burgundy); outline-offset: 1px; }
.ed-root .qat-btn.is-disabled { color: #a8a8ad; cursor: not-allowed; }
.ed-root .share {
  border: 1px solid #d8d8de; border-radius: 999px; padding: 7px 16px; font-weight: 600;
  font-size: 13px; background: #fff;
}
.ed-root .share:hover { border-color: var(--burgundy); color: var(--burgundy); }
.ed-root .publish { background: #1d1d1f; color: #fff; border-radius: 999px; padding: 8px 20px; font-weight: 650; font-size: 13px; }
.ed-root .publish:hover { background: var(--burgundy); }
.ed-root .share:focus-visible, .ed-root .publish:focus-visible { outline: 2px solid var(--burgundy); outline-offset: 2px; }
.ed-root .ed-overflow { display: none; width: 34px; height: 34px; border-radius: 8px; place-items: center; }
.ed-root .ed-overflow[aria-expanded="true"] { background: #eeeef2; }
.ed-root .ed-menu {
  position: absolute; top: 44px; right: 12px; background: #fff; border: 1px solid #e3e3e8;
  border-radius: 12px; box-shadow: 0 12px 34px rgba(0, 0, 0, .16); padding: 6px; min-width: 168px; z-index: 20;
}
.ed-root .ed-menu button { display: block; width: 100%; text-align: left; padding: 10px 12px; border-radius: 9px; font-size: 14px; }
.ed-root .ed-menu button:hover { background: #f5f5f7; }
@media (max-width: 1000px) {
  .ed-root .share, .ed-root .publish { display: none; }
  .ed-root .ed-overflow { display: grid; }
}
@media (max-width: 900px) {
  .ed-root .saved { display: none; }
  .ed-root .docname { max-width: 46vw; text-overflow: ellipsis; }
}

/* ---- ribbon tabs ---- */
.ed-root .tabs {
  background: #fbfbfd; display: flex; gap: 2px; padding: 0 14px; border-bottom: 1px solid #e3e3e8;
  overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch; flex: none;
}
.ed-root .tabs::-webkit-scrollbar { display: none; }
.ed-root .tabs [role="tab"] {
  padding: 8px 14px; font-size: 13.5px; color: #3a3a3c; border-bottom: 2.5px solid transparent; white-space: nowrap;
}
.ed-root .tabs [role="tab"].on { color: #1d1d1f; font-weight: 650; border-color: var(--burgundy); }
.ed-root .tabs [role="tab"].research { color: var(--burgundy); font-weight: 650; }
.ed-root .tabs [role="tab"]:focus-visible { outline: 2px solid var(--burgundy); outline-offset: -2px; }
.ed-root .ribbons { flex: none; }
.ed-root .ribbon {
  background: #f5f5f7; border-bottom: 1px solid #e3e3e8; padding: 8px 14px 4px; display: flex; gap: 0;
  overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch; min-height: 96px;
}
.ed-root .ribbon::-webkit-scrollbar { display: none; }
.ed-root .ribbon:focus-visible { outline: 2px solid var(--burgundy); outline-offset: -2px; }
.ed-root .group { display: flex; flex-direction: column; padding: 0 12px; border-right: 1px solid #dedee4; flex: none; }
.ed-root .group:first-child { padding-left: 2px; }
.ed-root .group:last-child { border-right: 0; }
.ed-root .grow { display: flex; gap: 2px; align-items: flex-start; flex: 1; }
.ed-root .glabel { text-align: center; font-size: 11px; color: #6e6e73; padding: 4px 0 5px; }
.ed-root .big {
  display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 6px 8px; border-radius: 8px;
  font-size: 11.5px; min-width: 52px; text-align: center;
}
.ed-root .big:hover, .ed-root .sm:hover { background: #e8e8ed; }
.ed-root .big:disabled, .ed-root .sm:disabled, .ed-root .style:disabled,
.ed-root .select:disabled, .ed-root .swatch:disabled { opacity: .42; cursor: not-allowed; }
.ed-root .big:disabled:hover, .ed-root .sm:disabled:hover, .ed-root .select:disabled:hover { background: transparent; }
.ed-root .big:focus-visible, .ed-root .sm:focus-visible, .ed-root .style:focus-visible,
.ed-root .select:focus-visible, .ed-root .swatch:focus-visible, .ed-root .ed-review-btn:focus-visible {
  outline: 2px solid var(--burgundy); outline-offset: 1px;
}
.ed-root .big svg { width: 22px; height: 22px; }
.ed-root .sm { min-width: 30px; height: 28px; border-radius: 6px; display: inline-grid; place-items: center; font-size: 13px; padding: 0 6px; }
.ed-root .sm[aria-pressed="true"] { background: #e3d5d8; color: var(--burgundy); }
.ed-root .sm--wide { display: inline-flex; gap: 6px; padding: 0 8px; width: auto; }
/* Font row: the two mockup letter-A buttons carry their own colour, so they
   need their own box model inside the 28px grid cell. */
.ed-root .sm .sm-a { display: inline-block; line-height: 1; }
.ed-root .sm .sm-a--ink { color: var(--burgundy); font-weight: 700; }
.ed-root .sm .sm-a--mark { background: #fde68a; padding: 0 3px; }
.ed-root .rows { display: flex; flex-direction: column; gap: 2px; }
.ed-root .row-inline { display: flex; gap: 2px; flex-wrap: wrap; }
/* Mockup select chip (font family/size, citation style) as a button. */
.ed-root .select {
  display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 8px;
  border: 1px solid #d8d8de; background: #fff; border-radius: 6px; font-size: 13px;
  color: #1d1d1f; white-space: nowrap;
}
.ed-root .select:hover { border-color: var(--burgundy); }
.ed-root select.ed-select { font: inherit; font-size: 12.5px; max-width: 132px; text-overflow: ellipsis; }
.ed-root .styles { display: flex; gap: 6px; flex-wrap: wrap; }
/* Style tile: sized by its content so "Heading 1" is never ellipsised to
   "Headi…", and the sub-label stays inside the card instead of colliding with
   the group label underneath (QA note from Muse Spark, V50-04 fix round 1). */
.ed-root .style {
  width: auto; min-width: 98px; height: auto; min-height: 56px;
  background: #fff; border: 1px solid #dedee4; border-radius: 8px;
  padding: 7px 9px; text-align: left; overflow: hidden;
  display: flex; flex-direction: column; justify-content: center; gap: 1px;
}
.ed-root .style:hover { border-color: var(--burgundy); }
.ed-root .style b {
  display: block; font-family: Georgia, serif; line-height: 1.25;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.ed-root .style span {
  display: block; font-size: 10.5px; line-height: 1.3; color: #6e6e73;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.ed-root .style.on { border-color: var(--burgundy); box-shadow: inset 0 0 0 1px var(--burgundy); }
/* Design → Colours: the five mockup swatches (icon-free, so the accessible
   name lives on aria-label). */
.ed-root .swatches { display: flex; gap: 6px; padding-top: 8px; }
.ed-root .swatch { width: 30px; height: 30px; border-radius: 50%; border: 1px solid rgba(0, 0, 0, .12); }

/* ---- conflict banner ---- */
.ed-root .ed-conflict {
  background: #fdf0e2; border-bottom: 1px solid #f0d9b8; padding: 10px 16px; display: flex; gap: 12px;
  align-items: center; flex-wrap: wrap; font-size: 13.5px; color: #6b4a12;
}
.ed-root .ed-conflict p { margin: 0; }
.ed-root .ed-conflict-actions { display: flex; gap: 8px; }
.ed-root .ed-conflict-actions button {
  background: #fff; border: 1px solid #d8b06a; border-radius: 999px; padding: 7px 14px; font-weight: 600; font-size: 13px;
}
.ed-root .ed-conflict-actions button:hover { border-color: var(--burgundy); color: var(--burgundy); }

/* ---- OWNER review strip (Approve + Publish on an article in review) ---- */
.ed-root .ed-review {
  background: #f4ecef; border-bottom: 1px solid #e6d5da; padding: 10px 16px;
  display: flex; gap: 14px; align-items: center; flex-wrap: wrap;
}
.ed-root .ed-review-note { margin: 0; font-size: 13px; color: #4a2a30; }
.ed-root .ed-review-actions { display: flex; gap: 8px; }
.ed-root .ed-review-btn {
  border: 1px solid var(--burgundy); background: #fff; color: var(--burgundy);
  border-radius: 999px; padding: 7px 16px; font-weight: 600; font-size: 13px;
}
.ed-root .ed-review-btn:hover { background: var(--burgundy); color: #fff; }
.ed-root .ed-review-btn--go { background: var(--burgundy); color: #fff; }
.ed-root .ed-review-btn--go:hover { background: #5f1722; }
/* Approve is disabled once the revision is approved — Publish stays live. */
.ed-root .ed-review-btn.is-disabled,
.ed-root .ed-review-btn[aria-disabled="true"] {
  background: #f0e7ea; border-color: #cfa9b2; color: #7c6167; cursor: default;
}
.ed-root .ed-review-btn.is-disabled:hover { background: #f0e7ea; color: #7c6167; }

/* ---- honest notice for ribbon controls that are not built yet ---- */
.ed-root .ed-toast {
  position: fixed; left: 50%; bottom: 54px; transform: translateX(-50%);
  z-index: 40; max-width: min(560px, 92vw); text-align: center;
  background: #1d1d1f; color: #fff; border-radius: 999px;
  padding: 10px 18px; font-size: 13.5px; line-height: 1.4;
  box-shadow: 0 10px 30px rgba(0, 0, 0, .24);
}

/* ---- workspace ---- */
.ed-root .work { flex: 1 1 auto; display: flex; min-height: 0; align-items: stretch; }
.ed-root .canvas {
  flex: 1 1 auto; overflow: auto; padding: 30px var(--efr-editorial-padding) 60px; min-width: 0;
  background: #fff;
}
/* ELC-3: continuous canvas, never an A4 paper sheet (no page-sized shadow,
   fixed paper width, rounded sheet edge or min-height). The article width
   follows the active contract mode: Reading / Wide / Full, capped by the
   active preview viewport. */
.ed-root .page {
  width: min(var(--efr-workspace-width), var(--efr-preview-limit), 100%);
  max-width: none; margin: 0 auto; background: transparent; border-radius: 0; box-shadow: none;
  padding: 0; min-height: 0;
}
.ed-root[data-width="wide"] { --efr-workspace-width: var(--efr-article-wide); }
.ed-root[data-width="full"] { --efr-workspace-width: var(--efr-article-full); }
.ed-root[data-preview="desktop"] {
  --efr-preview-limit: 1236px;
  --efr-article-reading: 800px;
  --efr-article-wide: 1000px;
  --efr-article-full: 1236px;
  --efr-editorial-padding: 22px;
}
.ed-root[data-preview="tablet"] {
  --efr-preview-limit: 776px;
  --efr-article-reading: 752px;
  --efr-article-wide: 776px;
  --efr-article-full: 776px;
  --efr-editorial-padding: 22px;
}
.ed-root[data-preview="mobile"] {
  --efr-preview-limit: 358px;
  --efr-article-reading: 358px;
  --efr-article-wide: 358px;
  --efr-article-full: 358px;
  --efr-editorial-padding: 16px;
}
/* Preview frame is an outline (no inner padding/border), so the previewed
   article keeps the contract measure (mobile 358, tablet 752/776). */
.ed-root[data-preview="desktop"] .page,
.ed-root[data-preview="tablet"] .page,
.ed-root[data-preview="mobile"] .page {
  outline: 1px solid #e3e3e8; outline-offset: 12px; background: transparent;
}
.ed-root .kicker { color: var(--burgundy); font-size: 12px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; }
.ed-root .page h1, .ed-root .ed-doc h1 {
  font-family: Georgia, serif; font-size: 40px; line-height: 1.14; margin: 12px 0 14px; font-weight: 600;
}
.ed-root .dek { font-size: 18px; color: #515154; line-height: 1.5; }
.ed-root .ed-dek-empty { color: #6e6e73; font-style: italic; font-size: 15px; }
.ed-root .byline { display: flex; gap: 10px; align-items: center; margin: 22px 0 26px; color: #6e6e73; font-size: 13.5px; }
.ed-root .byline .avatar {
  width: 34px; height: 34px; border-radius: 50%; background: var(--burgundy); color: #fff; display: grid;
  place-items: center; font-size: 12px; font-weight: 700;
}
.ed-root .byline b { color: #1d1d1f; }
/* Jodit's empty-state placeholder ships #a5a5a5 (2.46:1) — keep it at the
   palette's accessible grey (axe colour-contrast gate). */
.ed-root .jodit-wysiwyg [data-ref="placeholder"] { color: #6e6e73 !important; }
/* Jodit boxes its workplace (.jodit-container 1px #dadada + a workplace border
   + 8px on .jodit-wysiwyg). On the design's continuous white page that reads as
   an empty grey rectangle around a fresh article and insets the body ~9px from
   the headline above it (Muse Spark, V50-04 fix round 1). Drop the chrome;
   the !important flags are required because jodit.min.css is appended to
   <head> at runtime, i.e. AFTER this sheet. */
.ed-root .jodit-container,
.ed-root .jodit-container:not(.jodit_inline) {
  border: 0 !important; background: transparent !important; border-radius: 0 !important;
}
.ed-root .jodit-container .jodit-workplace { border: 0 !important; background: transparent !important; }
.ed-root .jodit-wysiwyg { padding: 0 !important; }
.ed-root .ed-doc { outline: none; }
.ed-root .ed-doc:focus-visible { outline: none; }
.ed-root .page p, .ed-root .ed-doc p { font-family: Georgia, serif; font-size: 17.5px; line-height: 1.72; margin-bottom: 18px; color: #242426; }
.ed-root .ed-doc h2 { font-family: Georgia, serif; font-size: 25px; margin: 30px 0 12px; }
.ed-root .ed-doc ul, .ed-root .ed-doc ol { font-family: Georgia, serif; font-size: 17.5px; line-height: 1.72; color: #242426; margin: 0 0 18px; padding-left: 26px; }
.ed-root .ed-doc blockquote {
  font-family: Georgia, serif; font-size: 17.5px; font-style: italic; line-height: 1.7; color: #3a3a3c;
  border-left: 3px solid var(--burgundy); margin: 0 0 18px; padding: 4px 0 4px 18px;
}
.ed-root .ed-doc a { color: var(--burgundy); }
.ed-root .term { border-bottom: 2px dotted var(--burgundy); cursor: pointer; }
.ed-root sup.ed-cite, .ed-root .ed-doc sup { color: var(--burgundy); font-size: 12px; }
.ed-root .ed-doc figure.ed-figure, .ed-root .ed-doc figure { float: right; width: 46%; margin: 4px 0 18px 26px; }
.ed-root .ed-doc figure[data-ed-align="left"] { float: left; width: 46%; margin: 4px 26px 18px 0; }
.ed-root .ed-doc figure[data-ed-align="full"] { float: none; width: 100%; margin: 0 0 18px; }
.ed-root .ed-doc figure img { width: 100%; border-radius: 14px; display: block; }
.ed-root .ed-doc figure.is-sel { outline: 2px solid var(--burgundy); outline-offset: 3px; }
.ed-root .ed-doc figcaption { font-size: 12px; color: #6e6e73; margin-top: 8px; line-height: 1.45; font-family: -apple-system, "Segoe UI", Inter, sans-serif; }
.ed-root .refs { clear: both; border-top: 1px solid #e3e3e8; margin-top: 34px; padding-top: 18px; }
.ed-root .refs-h { font-size: 14px; letter-spacing: .1em; text-transform: uppercase; margin-bottom: 10px; font-weight: 650; }
.ed-root .refs li { font-size: 13.5px; color: #515154; margin: 0 0 6px 18px; line-height: 1.5; }
/* Phase 6 — citation markers, notes and EssexFR compact bibliography. */
.ed-root .ed-cite, .ed-root .ed-note { color: var(--burgundy); font-weight: 700; font-size: .72em; letter-spacing: .02em; cursor: default; }
.ed-root .ed-note { margin-left: 1px; }
.ed-root .refs-compact { padding-left: 1.2em; }
.ed-root .refs-compact li { font-size: 13px; margin: 0 0 4px 6px; }
.ed-root .refs.ed-notes { border-top: 1px dashed #e3e3e8; }
.ed-root .select[aria-pressed="true"], .ed-root .select.on { border-color: var(--burgundy); color: var(--burgundy); background: #fff; font-weight: 650; }
/* Phase 6 — simple research blocks in the editor canvas (dialog-edited,
   contenteditable=false; Edit/Remove act through the delegated router). */
.ed-root .research-block { background: #fbfbfd; border: 1px solid #e3e3e8; border-radius: 12px; padding: 14px 16px; margin: 16px 0; }
.ed-root .research-block .rb-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 8px; }
.ed-root .research-block .rb-heading { min-width: 0; }
.ed-root .research-block .rb-kicker { font-size: 10.5px; font-weight: 700; letter-spacing: .09em; text-transform: uppercase; color: var(--burgundy); }
.ed-root .research-block .rb-title { font-family: Georgia, 'Times New Roman', serif; font-size: 20px; line-height: 1.25; margin: 2px 0 0; color: #1d1d1f; }
.ed-root .research-block .rb-actions { display: flex; gap: 6px; flex: none; }
.ed-root .rb-btn { border: 1px solid #d8d8de; border-radius: 999px; padding: 4px 11px; font-size: 12px; font-weight: 600; background: #fff; color: #3a3a3c; }
.ed-root .rb-btn:hover { border-color: var(--burgundy); color: var(--burgundy); }
.ed-root .rb-btn:focus-visible { outline: 2px solid var(--burgundy); outline-offset: 1px; }
.ed-root .rb-btn--danger:hover { border-color: #b3261e; color: #b3261e; }
.ed-root .research-block .rb-people, .ed-root .research-block .rb-events { margin: 0; padding-left: 1.2em; }
.ed-root .research-block .rb-people li, .ed-root .research-block .rb-events li { margin: 0 0 6px; font-size: 14px; line-height: 1.45; overflow-wrap: anywhere; }
.ed-root .research-block .rb-name { display: block; }
.ed-root .research-block .rb-meta, .ed-root .research-block .rb-note, .ed-root .research-block .rb-source { display: block; font-size: 12.5px; color: #6e6e73; margin: 2px 0 0; }
.ed-root .research-block .rb-facts { display: grid; grid-template-columns: max-content 1fr; gap: 3px 14px; margin: 0 0 6px; }
.ed-root .research-block .rb-fact { display: contents; }
.ed-root .research-block .rb-fact dt { font-size: 12.5px; font-weight: 650; color: #3a3a3c; }
.ed-root .research-block .rb-fact dd { margin: 0; font-size: 14px; overflow-wrap: anywhere; }
.ed-root .research-block .rb-events { list-style: none; padding-left: 0; }
.ed-root .research-block .rb-events li { display: grid; grid-template-columns: minmax(56px, auto) 1fr; gap: 10px; }
.ed-root .research-block .rb-date { font-weight: 650; color: var(--burgundy); }
/* Phase 6 — Source library search, notes and archive/link-check rows. */
.ed-root .src-find input { width: 100%; border: 1px solid #d8d8de; border-radius: 8px; padding: 7px 9px; font: inherit; font-size: 12.5px; background: #fff; }
.ed-root .src-find input:focus-visible { outline: 2px solid var(--burgundy); outline-offset: 1px; }
.ed-root .src-archive { display: block; font-size: 12px; color: var(--burgundy); overflow-wrap: anywhere; }
.ed-root .src-btn--cite { width: auto; padding: 0 8px; font-size: 11.5px; font-weight: 650; color: var(--burgundy); }
.ed-root .note-row b { color: var(--burgundy); }
.ed-root .panel-note { font-size: 12.5px; color: #3a3a3c; margin: 0 0 8px; }
.ed-root .verify-row .verify-issue { display: block; font-size: 12px; color: #b3261e; overflow-wrap: anywhere; }
.ed-root .verify-row.is-ok b { color: #1f7a3d; }
.ed-root .ed-rb-rows { display: flex; flex-direction: column; gap: 8px; margin-bottom: 10px; max-height: 42vh; overflow: auto; }
.ed-root .ed-rb-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)) auto; gap: 6px; align-items: center; }
.ed-root .ed-rb-row.tl-row { grid-template-columns: 110px 1fr auto; }
.ed-root .rb-input { width: 100%; min-width: 0; border: 1px solid #d8d8de; border-radius: 7px; padding: 6px 8px; font: inherit; font-size: 13px; }
.ed-root .rb-input:focus-visible { outline: 2px solid var(--burgundy); outline-offset: 1px; }
@media (max-width: 640px) {
  .ed-root .ed-rb-row { grid-template-columns: 1fr 1fr; }
  .ed-root .ed-rb-row.tl-row { grid-template-columns: 1fr; }
  .ed-root .research-block .rb-head { flex-direction: column; }
  .ed-root .research-block .rb-facts { grid-template-columns: 1fr; }
  .ed-root .research-block .rb-events li { grid-template-columns: 1fr; gap: 2px; }
}

/* ---- right panel ---- */
.ed-root .panel {
  width: 308px; flex: 0 0 308px; background: #fbfbfd; border-left: 1px solid #e3e3e8; overflow: auto;
  padding: 18px; max-height: 100%;
}
.ed-root .panel-title { font-size: 15px; margin-bottom: 4px; font-weight: 650; }
.ed-root .panel-title:focus-visible { outline: 2px solid var(--burgundy); outline-offset: 2px; }
.ed-root .panel .sub { font-size: 12.5px; color: #6e6e73; margin-bottom: 16px; line-height: 1.45; }
.ed-root .card { border: 1px solid #e3e3e8; border-radius: 14px; padding: 14px; margin-bottom: 12px; background: #fff; }
.ed-root .card h3 { font-size: 13px; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center; gap: 8px; font-weight: 650; }
.ed-root .card h3 span { color: #1a7f37; font-size: 12px; }
.ed-root .check { display: flex; gap: 9px; font-size: 13px; padding: 5px 0; color: #3a3a3c; align-items: flex-start; line-height: 1.4; }
.ed-root .check i {
  width: 17px; height: 17px; border-radius: 50%; background: #e7f4ec; color: #1e7a3c; display: grid; place-items: center;
  font-size: 11px; flex: none; font-style: normal;
}
.ed-root .check.warn i { background: #fdf0e2; color: #b25e09; }
.ed-root .check-detail { display: block; color: #6e6e73; font-size: 11.5px; }
.ed-root .seg { display: flex; background: #eeeef2; border-radius: 10px; padding: 3px; gap: 3px; }
.ed-root .seg-btn { flex: 1; padding: 7px 0; border-radius: 8px; font-size: 12.5px; font-weight: 600; color: #515154; }
.ed-root .seg-btn[aria-pressed="true"] { background: #fff; color: #1d1d1f; box-shadow: 0 1px 4px rgba(0, 0, 0, .12); }
.ed-root .seg-btn:focus-visible { outline: 2px solid var(--burgundy); outline-offset: 1px; }
.ed-root .field { margin-bottom: 11px; }
.ed-root .field label, .ed-root .field .field-label {
  font-size: 11.5px; font-weight: 650; color: #6e6e73; display: block; margin-bottom: 5px;
  text-transform: uppercase; letter-spacing: .06em;
}
.ed-root .field input, .ed-root .field textarea, .ed-root .field select {
  width: 100%; border: 1px solid #dedee4; border-radius: 9px; padding: 9px 11px; font-size: 13px; line-height: 1.45;
  background: #fff; color: inherit; font-family: inherit; resize: vertical;
}
.ed-root .field input:focus-visible, .ed-root .field textarea:focus-visible, .ed-root .field select:focus-visible {
  outline: 2px solid var(--burgundy); outline-offset: 1px;
}
.ed-root .counter { font-size: 11.5px; color: #6e6e73; margin-top: 4px; }
.ed-root .counter.is-bad { color: #b25e09; }
.ed-root .tags { display: flex; flex-wrap: wrap; gap: 6px; }
.ed-root .tag {
  background: #f0e6e8; color: var(--burgundy); border-radius: 999px; padding: 5px 11px; font-size: 12px; font-weight: 600;
  display: inline-flex; align-items: center; gap: 4px;
}
.ed-root .tag--add { border: 1px dashed #c9a2ab; background: #fff; cursor: pointer; }
.ed-root .tag--add:hover { border-style: solid; }
.ed-root .tag--add svg { width: 13px; height: 13px; }
.ed-root .src { display: flex; gap: 10px; padding: 8px 0; border-bottom: 1px solid #f0f0f3; font-size: 12.5px; line-height: 1.4; align-items: flex-start; }
.ed-root .src:last-child { border-bottom: 0; }
.ed-root .src b { display: block; font-size: 13px; }
.ed-root .src span { color: #6e6e73; overflow-wrap: anywhere; }
.ed-root .src > div:first-child { min-width: 0; flex: 1; }
.ed-root .src-actions { display: flex; gap: 2px; flex: none; }
.ed-root .src-btn { width: 30px; height: 30px; border-radius: 6px; display: grid; place-items: center; color: #6e6e73; }
.ed-root .src-btn:hover { background: #f0f0f3; color: var(--burgundy); }
.ed-root .src-btn:focus-visible { outline: 2px solid var(--burgundy); outline-offset: 1px; }
.ed-root .src-btn svg { width: 15px; height: 15px; }
.ed-root .panel-action {
  margin-top: 10px; display: inline-flex; gap: 6px; align-items: center; border: 1px solid #d8d8de; background: #fff;
  border-radius: 999px; padding: 7px 14px; font-size: 12.5px; font-weight: 600;
}
.ed-root .panel-action:hover { border-color: var(--burgundy); color: var(--burgundy); }
.ed-root .panel-action:focus-visible { outline: 2px solid var(--burgundy); outline-offset: 1px; }
.ed-root .panel-action svg { width: 14px; height: 14px; }
.ed-root .panel-empty { font-size: 12.5px; color: #6e6e73; margin: 4px 0 8px; }
.ed-root .ed-vis-picker { position: relative; }
.ed-root .ed-vis-picker .ed-select { width: 100%; max-width: none; height: 36px; }
.ed-root .ed-vis-popover { margin-top: 8px; border: 1px solid #d8d8de; border-radius: 12px; background: #fff; padding: 12px; box-shadow: 0 8px 24px rgba(29, 29, 31, .12); }
.ed-root .ed-vis-popover-title { display: block; font-size: 13px; margin-bottom: 4px; }
.ed-root .ed-vis-popover-note { font-size: 11.5px; color: #6e6e73; margin: 0 0 8px; line-height: 1.4; }
.ed-root .ed-vis-popover-list { max-height: 220px; overflow: auto; border-top: 1px solid #f0f0f3; border-bottom: 1px solid #f0f0f3; margin-bottom: 8px; }
.ed-root .ed-vis-popover-list label.pick { display: flex; gap: 8px; align-items: flex-start; font-size: 13px; padding: 7px 4px; border-bottom: 1px solid #f0f0f3; cursor: pointer; line-height: 1.4; }
.ed-root .ed-vis-popover-list label.pick:last-child { border-bottom: 0; }
.ed-root .ed-vis-popover-list label.pick:focus-within { outline: 2px solid var(--burgundy); outline-offset: 1px; border-radius: 6px; }
.ed-root .ed-vis-popover-list input[type="checkbox"] { margin-top: 2px; accent-color: var(--burgundy); }
.ed-root .ed-vis-popover-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.ed-root .ed-vis-popover-actions .panel-action { margin-top: 0; }
.ed-root .ed-vis-popover-error { color: #b3261e; font-size: 12px; margin: 0 0 8px; }
.ed-root .og { border: 1px solid #e3e3e8; border-radius: 12px; overflow: hidden; }
.ed-root .og img { width: 100%; height: 118px; object-fit: cover; display: block; }
.ed-root .og div { padding: 10px 12px; }
.ed-root .og b { font-size: 13.5px; display: block; line-height: 1.35; }
.ed-root .og span { font-size: 12px; color: #6e6e73; line-height: 1.4; display: block; margin-top: 3px; overflow-wrap: anywhere; }

/* ---- checklist disclosure (mobile / narrow) ---- */
.ed-root .ed-check-toggle {
  display: none; width: 100%; align-items: center; justify-content: space-between; gap: 10px; text-align: left;
  background: #fbfbfd; border-top: 1px solid #e3e3e8; border-bottom: 1px solid #e3e3e8; padding: 14px 16px;
  font-size: 14.5px; font-weight: 650;
}
.ed-root .ed-check-toggle:focus-visible { outline: 2px solid var(--burgundy); outline-offset: -2px; }
.ed-root .ed-check-toggle-mark { color: var(--burgundy); font-size: 18px; line-height: 1; }
.ed-root .ed-check-toggle[aria-expanded="true"] .ed-check-toggle-mark { transform: rotate(45deg); }

/* ---- status bar ---- */
.ed-root .status {
  height: 32px; background: #fbfbfd; border-top: 1px solid #e3e3e8; display: flex; align-items: center; gap: 18px;
  padding: 0 14px; font-size: 12px; color: #6e6e73; flex: none;
  overflow: hidden;
}
.ed-root .status .spacer { flex: 1; }
.ed-root .ed-reading { font-size: 12px; color: #6e6e73; padding: 4px 8px; border-radius: 6px; }
.ed-root .ed-reading[aria-pressed="true"] { color: var(--burgundy); font-weight: 650; background: #f0e6e8; }
.ed-root .ed-reading:hover { background: #eeeef2; }
.ed-root .zoom { display: flex; align-items: center; gap: 8px; }
.ed-root .zoom-btn { width: 26px; height: 26px; border-radius: 6px; display: grid; place-items: center; font-size: 15px; }
.ed-root .zoom-btn:hover { background: #eeeef2; }
.ed-root .zbar { width: 90px; accent-color: #1d1d1f; }
.ed-root .zoom-value { min-width: 40px; text-align: right; }

/* ---- dialogs ---- */
.ed-root .ed-dlg {
  border: 0; border-radius: 16px; padding: 18px; width: min(440px, 92vw); max-height: 86vh; overflow: auto;
  box-shadow: 0 24px 60px rgba(0, 0, 0, .28); color: #1d1d1f; background: #fff;
}
.ed-root .ed-dlg::backdrop { background: rgba(20, 20, 23, .45); }
/* Find and replace stays modeless so matches can be selected/replaced in the
   document while the panel is open (inert modal content cannot hold a range). */
.ed-root #ed-dlg-find[open] { position: fixed; right: 22px; bottom: 22px; margin: 0; z-index: 60; }
.ed-root .ed-dlg h2 { font-size: 16px; margin-bottom: 12px; font-weight: 650; }
.ed-root .ed-dlg-error { color: #b3261e; font-size: 12.5px; margin: 6px 0; }
.ed-root .ed-find-input { position: relative; }
.ed-root .ed-find-input input { padding-right: 36px; }
.ed-root .ed-find-input input::-webkit-search-cancel-button { -webkit-appearance: none; appearance: none; display: none; }
.ed-root .ed-find-clear {
  position: absolute; right: 6px; top: 50%; transform: translateY(-50%);
  width: 26px; height: 26px; border: 0; border-radius: 50%; padding: 0; background: transparent;
  display: grid; place-items: center; color: #6e6e73; cursor: pointer;
}
.ed-root .ed-find-clear:hover { background: #eeeef2; color: #1d1d1f; }
.ed-root .ed-find-clear:focus-visible { outline: 2px solid var(--burgundy); outline-offset: 1px; }
.ed-root .ed-find-clear svg { width: 14px; height: 14px; }
.ed-root .ed-find-status { min-height: 16px; }
.ed-root .ed-find-status.is-miss { color: #b3261e; }
.ed-root ::highlight(ed-find-match) { background-color: #fde68a; color: #1d1d1f; }
.ed-root ::highlight(ed-find-current) { background-color: #f59e0b; color: #1d1d1f; }
.ed-root .ed-dlg-actions { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; margin-top: 14px; }
.ed-root .ed-dlg-actions button {
  border: 1px solid #d8d8de; background: #fff; border-radius: 999px; padding: 8px 16px; font-size: 13px; font-weight: 600;
}
.ed-root .ed-dlg-actions button:hover { border-color: var(--burgundy); color: var(--burgundy); }
.ed-root .ed-dlg-actions button:focus-visible { outline: 2px solid var(--burgundy); outline-offset: 1px; }
.ed-root .ed-dlg-list { max-height: 40vh; overflow: auto; margin-bottom: 8px; }
.ed-root .ed-dlg-preview { margin-bottom: 10px; }
.ed-root .ed-dlg-preview img { width: 100%; border-radius: 10px; display: block; }
.ed-root .ed-dlg-list label.pick {
  display: flex; gap: 8px; align-items: flex-start; font-size: 13px; padding: 7px 4px; border-bottom: 1px solid #f0f0f3;
  cursor: pointer; line-height: 1.4;
}
.ed-root .ed-dlg-list label.pick:focus-within { outline: 2px solid var(--burgundy); outline-offset: 1px; border-radius: 6px; }
.ed-root .palette { display: flex; flex-wrap: wrap; gap: 8px; }
.ed-root .palette-opt, .ed-root .palette-clear {
  display: inline-flex; align-items: center; gap: 6px; border: 1px solid #d8d8de; background: #fff;
  border-radius: 8px; padding: 6px 10px; font-size: 13px; color: #1d1d1f;
}
.ed-root .palette-opt:hover, .ed-root .palette-clear:hover { border-color: var(--burgundy); color: var(--burgundy); }
.ed-root .palette-opt:focus-visible, .ed-root .palette-clear:focus-visible { outline: 2px solid var(--burgundy); outline-offset: 1px; }
.ed-root .palette-chip { width: 16px; height: 16px; border-radius: 4px; border: 1px solid rgba(0, 0, 0, .15); display: inline-block; }

/* ---- reader view / focus mode / collapsible side panel ---- */
.ed-root[data-reader="on"] .tabs,
.ed-root[data-reader="on"] .ribbons,
.ed-root[data-reader="on"] .panel,
.ed-root[data-reader="on"] .ed-check-toggle { display: none !important; }
.ed-root[data-reader="on"] .work { justify-content: center; }
.ed-root[data-focus="on"] .titlebar,
.ed-root[data-focus="on"] .tabs,
.ed-root[data-focus="on"] .ribbons,
.ed-root[data-focus="on"] .panel,
.ed-root[data-focus="on"] .ed-check-toggle,
.ed-root[data-focus="on"] .status { display: none !important; }
.ed-root[data-focus="on"] .work { justify-content: center; }
.ed-root[data-focus="on"] .canvas { padding-top: 40px; }
.ed-root[data-panel="collapsed"] .panel,
.ed-root[data-panel="collapsed"] .ed-check-toggle { display: none !important; }
.ed-root .ed-focus-exit {
  display: none; position: fixed; top: 12px; right: 16px; z-index: 30;
  border: 1px solid #d8d8de; background: #fff; border-radius: 999px; padding: 8px 14px;
  font-size: 13px; font-weight: 600; box-shadow: 0 4px 14px rgba(0, 0, 0, .12);
}
.ed-root[data-focus="on"] .ed-focus-exit { display: inline-flex; align-items: center; }
.ed-root .ed-focus-exit:hover { border-color: var(--burgundy); color: var(--burgundy); }
.ed-root .ed-focus-exit:focus-visible { outline: 2px solid var(--burgundy); outline-offset: 2px; }

/* ---- narrow: panel becomes the checklist disclosure below the canvas ---- */
@media (max-width: 1100px) {
  .ed-root .work { flex-direction: column; }
  .ed-root .ed-check-toggle { display: flex; order: 2; }
  .ed-root .panel {
    order: 3; width: auto; flex: none; border-left: 0; border-top: 1px solid #e3e3e8; max-height: none; overflow: visible;
    display: none; padding: 16px;
  }
  .ed-root .panel.is-open { display: block; }
  .ed-root .page h1, .ed-root .ed-doc h1 { font-size: 30px; }
  .ed-root .ed-doc figure, .ed-root .ed-doc figure[data-ed-align="left"] { float: none; width: 100%; margin: 0 0 18px; }
  .ed-root .canvas { padding: 20px var(--efr-editorial-padding) 40px; }
  .ed-root .status { gap: 12px; }
  .ed-root .ed-words { white-space: nowrap; }
}

/* Contract responsive limits: tablet 752/776/776 and mobile 358 at 16px
   padding; widths stay responsive limits capped by the available canvas. */
@media (min-width: 761px) and (max-width: 999px) {
  .ed-root {
    --efr-editorial-padding: 22px;
    --efr-article-reading: 752px;
    --efr-article-wide: 776px;
    --efr-article-full: 776px;
  }
}
@media (max-width: 760px) {
  .ed-root {
    --efr-editorial-padding: 16px;
    --efr-article-reading: 358px;
    --efr-article-wide: 358px;
    --efr-article-full: 358px;
  }
}

/* Compact status at phone width (design 390 row: words + save + zoom, no
   horizontal page overflow): the zoom slider is the widest element — the
   +/- buttons and the percentage stay — and the autosave line ellipsises. */
@media (max-width: 480px) {
  .ed-root .status { gap: 8px; }
  .ed-root .ed-autosave { min-width: 0; flex: 0 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ed-root .zbar { display: none; }
}


/* ---- Phase 5: editorial theme + accent (editor-local, persisted on the document) ---- */
.ed-root[data-ed-accent="ink"] { --burgundy: #1d1d1f; --efr-doc-accent: #1d1d1f; }
.ed-root[data-ed-accent="green"] { --burgundy: #31572c; --efr-doc-accent: #31572c; }
.ed-root[data-ed-accent="blue"] { --burgundy: #1d4e89; --efr-doc-accent: #1d4e89; }
.ed-root[data-ed-accent="ochre"] { --burgundy: #8a5a19; --efr-doc-accent: #8a5a19; }
.ed-root[data-ed-theme="modern"] .page h1, .ed-root[data-ed-theme="modern"] .ed-doc h1 { font-family: -apple-system, "Segoe UI", Inter, Roboto, sans-serif; letter-spacing: -0.02em; }
.ed-root[data-ed-theme="modern"] .page p, .ed-root[data-ed-theme="modern"] .ed-doc p { font-family: -apple-system, "Segoe UI", Inter, Roboto, sans-serif; line-height: 1.62; }
.ed-root[data-ed-theme="modern"] .ed-doc h2, .ed-root[data-ed-theme="modern"] .ed-doc ul, .ed-root[data-ed-theme="modern"] .ed-doc ol, .ed-root[data-ed-theme="modern"] .ed-doc blockquote { font-family: -apple-system, "Segoe UI", Inter, Roboto, sans-serif; }
.ed-root[data-ed-theme="modern"] .page ul, .ed-root[data-ed-theme="modern"] .page ol, .ed-root[data-ed-theme="modern"] .ed-doc ul, .ed-root[data-ed-theme="modern"] .ed-doc ol { line-height: 1.62; }
.ed-root[data-ed-theme="modern"] .ed-doc blockquote { font-style: normal; }
.ed-root[data-ed-theme="modern"] .kicker { letter-spacing: .08em; }
.ed-root[data-ed-theme="modern"] .ed-doc .ed-table { font-family: -apple-system, "Segoe UI", Inter, Roboto, sans-serif; }
.ed-root[data-ed-theme="archive"] .page p, .ed-root[data-ed-theme="archive"] .ed-doc p { line-height: 1.66; }
.ed-root[data-ed-theme="archive"] .page ul, .ed-root[data-ed-theme="archive"] .page ol, .ed-root[data-ed-theme="archive"] .ed-doc ul, .ed-root[data-ed-theme="archive"] .ed-doc ol { line-height: 1.66; }
.ed-root[data-ed-theme="archive"] .ed-doc h2 { font-weight: 500; }
.ed-root[data-ed-theme="archive"] .ed-doc blockquote { border-left: 2px double var(--burgundy); font-style: italic; }
.ed-root[data-ed-theme="archive"] .ed-doc figure img { border-radius: 2px; }
.ed-root[data-ed-theme="archive"] .ed-doc .ed-table th, .ed-root[data-ed-theme="archive"] .ed-doc .ed-table td { border-color: #b8b0a2; }

/* ---- Phase 5: picture layout (alignment / wrap / size) ---- */
.ed-root .ed-doc figure[data-ed-size="small"] { width: 33%; }
.ed-root .ed-doc figure[data-ed-size="large"] { width: 62%; }
.ed-root .ed-doc figure[data-ed-wrap="off"] { float: none; margin-left: auto; margin-right: auto; width: 72%; }
.ed-root .ed-doc figure[data-ed-wrap="off"][data-ed-align="left"] { margin-left: 0; margin-right: auto; }
.ed-root .ed-doc figure[data-ed-wrap="off"][data-ed-align="right"] { margin-right: 0; margin-left: auto; }
.ed-root .ed-doc figure[data-ed-align="full"], .ed-root .ed-doc figure[data-ed-align="full"][data-ed-size] { float: none; width: 100%; margin: 0 0 18px; }

/* ---- Phase 5: editorial table block (designed overflow region on narrow canvases) ---- */
.ed-root .ed-table-block { margin: 0 0 20px; max-width: 100%; overflow-x: auto; }
.ed-root .ed-table-block[data-ed-align="center"] { margin-left: auto; margin-right: auto; width: fit-content; }
.ed-root .ed-table-block[data-ed-align="full"] { width: 100%; }
.ed-root .ed-table-block.is-sel { outline: 2px solid var(--burgundy); outline-offset: 3px; }
.ed-root .ed-table { width: 100%; border-collapse: collapse; font-family: Georgia, serif; font-size: 15px; line-height: 1.45; background: #fff; }
.ed-root .ed-table caption { caption-side: top; text-align: left; padding: 0 0 6px; font-family: -apple-system, "Segoe UI", Inter, sans-serif; font-size: 12px; color: #6e6e73; }
.ed-root .ed-table th, .ed-root .ed-table td { border: 1px solid #d8d8de; padding: 8px 10px; text-align: left; vertical-align: top; min-width: 48px; min-height: 30px; }
.ed-root .ed-table th { background: #f5f5f7; font-family: -apple-system, "Segoe UI", Inter, sans-serif; font-weight: 650; color: #1d1d1f; }
/* Phase 6 — table templates (Evidence Matrix / Evidence Comparison). */
.ed-root .ed-table[data-ed-template="evidence-matrix"] th { background: #f3ece7; }
.ed-root .ed-table[data-ed-template="evidence-matrix"] td:first-child { font-weight: 650; color: #1d1d1f; }
.ed-root .ed-table[data-ed-template="evidence-comparison"] th { background: #f3ece7; }
.ed-root .ed-table[data-ed-template="evidence-comparison"] td:nth-child(2), .ed-root .ed-table[data-ed-template="evidence-comparison"] td:nth-child(3) { min-width: 110px; }
.ed-root .ed-table-block[data-ed-template="evidence-comparison"] { border-left: 3px solid var(--burgundy); padding-left: 2px; }
.ed-root .parish-link { display: inline-flex; align-items: center; min-height: 36px; text-decoration: none; }
.ed-root .ed-table th:focus-visible, .ed-root .ed-table td:focus-visible, .ed-root .ed-table caption:focus-visible { outline: 2px solid var(--burgundy); outline-offset: -2px; }

/* ---- Phase 5: contextual picture/table toolbars (shown only on selection) ---- */
.ed-root .ed-ctx { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0 auto 16px; max-width: 100%; padding: 6px 8px; background: #fbfbfd; border: 1px solid #e3e3e8; border-radius: 10px; position: sticky; top: 0; z-index: 4; }
.ed-root .ed-ctx[hidden] { display: none !important; }
.ed-root .ed-ctx-label { font-size: 11.5px; font-weight: 650; color: #6e6e73; text-transform: uppercase; letter-spacing: .06em; padding: 0 4px; }
.ed-root .ed-ctx button { border: 1px solid #d8d8de; background: #fff; border-radius: 7px; padding: 6px 10px; font-size: 12.5px; font-weight: 600; color: #1d1d1f; min-height: 32px; }
.ed-root .ed-ctx button:hover { border-color: var(--burgundy); color: var(--burgundy); }
.ed-root .ed-ctx button[aria-pressed="true"] { background: #e3d5d8; border-color: var(--burgundy); color: var(--burgundy); }
.ed-root .ed-ctx button:focus-visible { outline: 2px solid var(--burgundy); outline-offset: 1px; }

/* ---- touch targets: coarse pointers and phones/tablets ---- */
@media (max-width: 900px), (pointer: coarse) {
  .ed-root .qat-btn { width: 44px; height: 44px; }
  .ed-root .ed-overflow { width: 44px; height: 44px; }
  .ed-root .tabs [role="tab"] { min-height: 44px; padding: 12px 14px; }
  .ed-root .big { min-width: 60px; min-height: 44px; padding: 8px; }
  .ed-root .sm { min-width: 44px; height: 44px; }
  .ed-root .sm--wide { min-height: 44px; }
  .ed-root .style { min-height: 56px; min-width: 98px; }
  .ed-root .select { min-height: 44px; }
  .ed-root .swatch { width: 44px; height: 44px; }
  .ed-root .palette-opt, .ed-root .palette-clear { min-height: 44px; }
  .ed-root #ed-dlg-find[open] { right: 16px; bottom: 16px; }
  .ed-root .ed-review-btn { min-height: 44px; }
  .ed-root .seg-btn { min-height: 44px; }
  .ed-root .src-btn { width: 44px; height: 44px; }
  .ed-root .panel-action { min-height: 44px; }
  .ed-root .ed-menu button { min-height: 44px; }
  .ed-root .zoom-btn { width: 44px; height: 44px; }
  .ed-root .ed-reading { min-height: 44px; }
  .ed-root .ed-focus-exit { min-height: 44px; }
  .ed-root .ed-ctx button { min-height: 44px; }
  .ed-root .ed-conflict-actions button { min-height: 44px; }
  .ed-root .docname { width: auto; flex: 1 1 auto; min-width: 0; }
  .ed-root .titlebar { gap: 8px; }
}
${COLLABORATION_CSS}

/* ---- Phase 8: Article preview, print layout, SEO, share preview, export ---- */
.ed-root[data-preview-open="on"] .titlebar,
.ed-root[data-preview-open="on"] .tabs,
.ed-root[data-preview-open="on"] .ribbons,
.ed-root[data-preview-open="on"] .work,
.ed-root[data-preview-open="on"] .status,
.ed-root[data-preview-open="on"] .ed-focus-exit,
.ed-root[data-preview-open="on"] .ed-review,
.ed-root[data-preview-open="on"] .ed-conflict { display: none !important; }
.ed-root .ed-preview {
  position: fixed; inset: 0; z-index: 60; display: flex; flex-direction: column;
  background: #e9eaee; overflow: hidden; color: #1d1d1f;
}
.ed-root .ed-preview-bar {
  display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 10px 16px;
  background: #fbfbfd; border-bottom: 1px solid #e3e3e8; flex: none;
}
.ed-root .ed-preview-heading { font-size: 15px; margin: 0; font-weight: 650; }
.ed-root .ed-preview-heading:focus-visible { outline: 2px solid var(--burgundy); outline-offset: 2px; }
.ed-root .ed-preview-tag {
  font-size: 11.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase;
  color: var(--burgundy); background: #f4ecef; border-radius: 999px; padding: 4px 10px;
}
.ed-root .ed-preview-bar .seg { flex: none; }
.ed-root .ed-preview-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-left: auto; }
.ed-root .ed-preview-btn {
  border: 1px solid #d8d8de; background: #fff; border-radius: 999px; padding: 8px 14px;
  font-size: 13px; font-weight: 600; color: #1d1d1f;
}
.ed-root .ed-preview-btn:hover { border-color: var(--burgundy); color: var(--burgundy); }
.ed-root .ed-preview-btn:focus-visible { outline: 2px solid var(--burgundy); outline-offset: 2px; }
.ed-root .ed-preview-btn[aria-pressed="true"] { background: var(--burgundy); border-color: var(--burgundy); color: #fff; }
.ed-root .ed-preview-btn--go { background: var(--burgundy); border-color: var(--burgundy); color: #fff; }
.ed-root .ed-preview-btn--go:hover { background: #5f1722; color: #fff; }
.ed-root .ed-preview-btn:disabled, .ed-root .ed-preview-btn[aria-disabled="true"] { opacity: .55; cursor: default; }
.ed-root .ed-preview-status {
  margin: 0; padding: 6px 16px; font-size: 12.5px; color: #6e6e73;
  background: #fbfbfd; border-bottom: 1px solid #e3e3e8; flex: none;
}
/* No horizontal stage padding: at a given viewport the simulated device frame
   spans the viewport exactly like the reader's .wrap container (so 1440
   desktop Reading 800, 820 tablet Reading 752 and 390 mobile 358 match the
   Platform Article Reader and the editor canvas at the SAME viewport). */
.ed-root .ed-preview-stage { flex: 1 1 auto; overflow: auto; padding: 24px 0 48px; display: flex; justify-content: center; align-items: flex-start; }
.ed-root .ed-preview-frame {
  box-sizing: border-box; width: 100%; max-width: var(--efr-editorial-container);
  --efr-preview-pad: var(--efr-editorial-padding);
  --efr-pv-reading: var(--efr-article-reading);
  --efr-pv-wide: var(--efr-article-wide);
  --efr-pv-full: var(--efr-article-full);
  padding: 30px var(--efr-preview-pad) 48px; background: #fff; border-radius: 12px;
  box-shadow: 0 8px 26px rgba(0, 0, 0, .08);
}
.ed-root .ed-preview-frame[data-pv-device="tablet"] {
  max-width: 820px; --efr-preview-pad: 22px;
  --efr-pv-reading: 752px; --efr-pv-wide: 776px; --efr-pv-full: 776px;
}
.ed-root .ed-preview-frame[data-pv-device="mobile"] {
  max-width: 390px; --efr-preview-pad: 16px;
  --efr-pv-reading: 358px; --efr-pv-wide: 358px; --efr-pv-full: 358px;
  padding: 22px var(--efr-preview-pad) 32px;
}
/* Editorial Layout Contract v1 responsive limits apply to the simulated
   frames too when the real viewport is narrower than the device frame. */
@media (min-width: 761px) and (max-width: 999px) {
  .ed-root .ed-preview-frame[data-pv-device="desktop"] { --efr-pv-reading: 752px; --efr-pv-wide: 776px; --efr-pv-full: 776px; }
}
@media (max-width: 760px) {
  .ed-root .ed-preview-frame[data-pv-device="desktop"],
  .ed-root .ed-preview-frame[data-pv-device="tablet"] { --efr-pv-reading: 358px; --efr-pv-wide: 358px; --efr-pv-full: 358px; }
}
.ed-root .ed-preview-article { width: min(var(--efr-pv-reading), 100%); margin: 0 auto; max-width: none; }
.ed-root .ed-preview-article[data-efr-width="wide"] { width: min(var(--efr-pv-wide), 100%); }
.ed-root .ed-preview-article[data-efr-width="full"] { width: min(var(--efr-pv-full), 100%); }
.ed-root .ed-preview-empty { color: #6e6e73; font-size: 14px; text-align: center; padding: 40px 0; }
.ed-root .ed-preview-article h1 {
  font-family: Georgia, serif; font-size: clamp(34px, 4.2vw, 52px); line-height: 1.08;
  letter-spacing: -0.015em; max-width: 24ch;
  margin: 0 0 14px; font-weight: 600; color: #1d1d1f; overflow-wrap: anywhere;
}
.ed-root .ed-preview-article .blog-article-meta {
  display: flex; flex-wrap: wrap; gap: 8px 18px; color: #6e6e73; font-size: 13.5px; margin: 0 0 14px;
}
.ed-root .ed-preview-article .standfirst {
  margin: 0 0 22px; max-width: 62ch; font-size: clamp(18px, 2vw, 20px); line-height: 1.5; color: #3f3f44;
}
.ed-root .ed-preview-article .blog-body {
  font-family: Georgia, serif; font-size: clamp(18px, 1.6vw, 19px); line-height: 1.68; max-width: 70ch;
  color: #242426; overflow-wrap: anywhere;
}
.ed-root .ed-preview-article .blog-body h2 { font-family: Georgia, serif; font-size: clamp(24px, 4vw, 38px); line-height: 1.22; margin: 32px 0 12px; clear: both; }
.ed-root .ed-preview-article .blog-body h3 { font-size: clamp(20px, 2.6vw, 28px); margin: 28px 0 10px; clear: both; }
.ed-root .ed-preview-article .blog-body h4 { font-size: 1.15rem; margin: 22px 0 8px; }
.ed-root .ed-preview-article .blog-body p { margin: 0 0 1.2em; }
.ed-root .ed-preview-article .blog-body a { color: #1d4e89; text-decoration: underline; }
.ed-root .ed-preview-article .blog-body blockquote {
  margin: 18px 0; padding: 12px 20px; background: #f5f5f7; border-left: 3px solid var(--burgundy); font-style: italic;
}
.ed-root .ed-preview-article .blog-body pre { background: #f5f5f7; padding: 14px 16px; border-radius: 8px; overflow-x: auto; }
.ed-root .ed-preview-article .blog-body code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.92em; }
.ed-root .ed-preview-article .blog-body img { max-width: 100%; height: auto; border-radius: 10px; }
.ed-root .ed-preview-article .blog-body sup.refn { color: var(--burgundy); font-size: 0.72em; font-weight: 700; }
.ed-root .ed-preview-article .blog-body::after { content: ""; display: table; clear: both; }
.ed-root .ed-preview-article .blog-body .fig { position: relative; margin: 18px 0 20px; }
.ed-root .ed-preview-article .blog-body .fig--left { float: left; width: min(43%, 330px); margin: 8px 26px 16px 0; }
.ed-root .ed-preview-article .blog-body .fig--right { float: right; width: min(43%, 330px); margin: 8px 0 16px 26px; }
.ed-root .ed-preview-article .blog-body .fig--wide { clear: both; width: min(78%, 590px); margin: 24px auto; }
.ed-root .ed-preview-article .blog-body .fig-btn { display: block; width: 100%; padding: 0; border: 0; background: none; font: inherit; color: inherit; border-radius: 10px; overflow: hidden; }
.ed-root .ed-preview-article .blog-body .fig-btn img { display: block; width: 100%; height: auto; }
.ed-root .ed-preview-article .blog-body .fig-title {
  display: block; margin-top: 8px; font-family: -apple-system, "Segoe UI", Inter, sans-serif;
  font-size: 13px; line-height: 1.4; color: #6e6e73;
}
.ed-root .ed-preview-article .blog-body .fig-pop[hidden] { display: none !important; }
.ed-root .ed-preview-article .blog-body .fig-pop { display: block; margin-top: 10px; font-family: -apple-system, "Segoe UI", Inter, sans-serif; font-size: 13px; line-height: 1.5; color: #515154; }
.ed-root .ed-preview-article .blog-body .fig-kicker { display: block; font-size: 11px; font-weight: 700; letter-spacing: .08em; color: var(--burgundy); }
.ed-root .ed-preview-article .blog-body .fig-h { display: block; font-family: Georgia, serif; font-size: 17px; font-weight: 600; margin-top: 3px; }
.ed-root .ed-preview-article .blog-body .fig-d, .ed-root .ed-preview-article .blog-body .fig-src { display: block; margin-top: 5px; }
.ed-root .ed-preview-article .blog-body .fig-src a { color: var(--burgundy); }
/* Phase 6 parity: compact bibliography, endnote refs/notes section, simple
   research blocks and evidence table templates — mirrored from the reader. */
.ed-root .ed-preview-article .blog-citations--compact { padding-left: 1.2em; font-size: 0.92em; }
.ed-root .ed-preview-article .blog-citations--compact li { margin-bottom: 6px; }
.ed-root .ed-preview-article .blog-body sup.refn--compact { letter-spacing: 0; }
.ed-root .ed-preview-article .blog-body .note-ref a { color: var(--burgundy); text-decoration: none; font-weight: 700; }
.ed-root .ed-preview-article .blog-body .note-ref a:hover { text-decoration: underline; }
.ed-root .ed-preview-article .blog-body .research-notes { margin-top: 28px; }
.ed-root .ed-preview-article .blog-body .research-notes h2 { font-family: Georgia, serif; font-size: clamp(20px, 2.4vw, 24px); margin: 0 0 8px; }
.ed-root .ed-preview-article .blog-body .research-notes-list { padding-left: 1.4em; margin: 0; }
.ed-root .ed-preview-article .blog-body .research-notes-list li { margin-bottom: 8px; overflow-wrap: anywhere; }
.ed-root .ed-preview-article .blog-body .research-block { clear: both; background: #fff; border: 1px solid #ececf0; border-radius: 14px; padding: 16px 18px; margin: 22px 0; }
.ed-root .ed-preview-article .blog-body .research-block .rb-kicker { font-family: -apple-system, "Segoe UI", Inter, sans-serif; font-size: 11.5px; font-weight: 700; letter-spacing: 0.09em; text-transform: uppercase; color: var(--burgundy); }
.ed-root .ed-preview-article .blog-body .research-block .rb-title { font-family: Georgia, serif; font-size: clamp(19px, 2.2vw, 23px); margin: 2px 0 10px; color: #1d1d1f; }
.ed-root .ed-preview-article .blog-body .research-block .rb-people,
.ed-root .ed-preview-article .blog-body .research-block .rb-events { margin: 0; padding-left: 1.2em; }
.ed-root .ed-preview-article .blog-body .research-block .rb-people li,
.ed-root .ed-preview-article .blog-body .research-block .rb-events li { margin-bottom: 8px; overflow-wrap: anywhere; }
.ed-root .ed-preview-article .blog-body .research-block .rb-name { display: block; }
.ed-root .ed-preview-article .blog-body .research-block .rb-meta,
.ed-root .ed-preview-article .blog-body .research-block .rb-source,
.ed-root .ed-preview-article .blog-body .research-block .rb-note { display: block; font-family: -apple-system, "Segoe UI", Inter, sans-serif; font-size: 0.9em; color: #6e6e73; margin-top: 2px; }
.ed-root .ed-preview-article .blog-body .research-block .rb-facts { margin: 0 0 8px; display: grid; grid-template-columns: max-content 1fr; gap: 4px 14px; }
.ed-root .ed-preview-article .blog-body .research-block .rb-fact { display: contents; }
.ed-root .ed-preview-article .blog-body .research-block .rb-fact dt { font-weight: 600; color: #1d1d1f; }
.ed-root .ed-preview-article .blog-body .research-block .rb-fact dd { margin: 0; }
.ed-root .ed-preview-article .blog-body .research-block .rb-events { list-style: none; padding-left: 0; }
.ed-root .ed-preview-article .blog-body .research-block .rb-events li { display: grid; grid-template-columns: minmax(64px, auto) 1fr; gap: 10px; }
.ed-root .ed-preview-article .blog-body .research-block .rb-date { font-weight: 650; color: var(--burgundy); }
.ed-root .ed-preview-article .blog-body .efr-table--evidence-matrix th { background: #f5f5f7; }
.ed-root .ed-preview-article .blog-body .efr-table--evidence-matrix td:first-child { font-weight: 600; color: #1d1d1f; }
.ed-root .ed-preview-article .blog-body .efr-table--evidence-comparison th { background: #f5f5f7; }
.ed-root .ed-preview-article .blog-body .efr-table--evidence-comparison td:nth-child(2),
.ed-root .ed-preview-article .blog-body .efr-table--evidence-comparison td:nth-child(3) { min-width: 120px; }
.ed-root .ed-preview-article .blog-body .efr-table-scroll--evidence-comparison { border-left: 3px solid var(--burgundy); padding-left: 2px; }
.ed-root .ed-preview-article .blog-section-card { background: #fff; border: 1px solid #ececf0; border-radius: 18px; padding: 24px; box-shadow: 0 2px 8px rgba(29, 29, 31, .05), 0 14px 34px rgba(29, 29, 31, .07); margin-top: 32px; }
.ed-root .ed-preview-article .blog-section-card h2 { font-family: Georgia, serif; font-size: clamp(21px, 2.4vw, 28px); letter-spacing: 0; text-transform: none; margin: 0 0 12px; }
.ed-root .ed-preview-article .blog-citations { padding-left: 1.4em; margin: 0; }
.ed-root .ed-preview-article .blog-citations li { margin-bottom: 8px; font-size: 13.5px; color: #515154; overflow-wrap: anywhere; }
.ed-root .ed-preview-article .blog-citations a { color: var(--burgundy); }
.ed-root .ed-preview-frame[data-pv-device="mobile"] .research-block .rb-facts { grid-template-columns: 1fr; }
.ed-root .ed-preview-frame[data-pv-device="mobile"] .research-block .rb-events li { grid-template-columns: 1fr; gap: 2px; }
.ed-root .ed-preview-frame[data-pv-device="mobile"] .blog-body .fig--left,
.ed-root .ed-preview-frame[data-pv-device="mobile"] .blog-body .fig--right,
.ed-root .ed-preview-frame[data-pv-device="mobile"] .blog-body .fig--wide,
.ed-root .ed-preview-frame[data-pv-device="mobile"] .blog-body .fig--full,
.ed-root .ed-preview-frame[data-pv-device="mobile"] .blog-body .fig[data-efr-align],
.ed-root .ed-preview-frame[data-pv-device="mobile"] .blog-body .fig[data-efr-wrap="off"],
.ed-root .ed-preview-frame[data-pv-device="mobile"] .blog-body .fig[data-efr-size] { float: none; width: 100%; margin: 18px 0; }
/* Phase 5 parity in Article Preview: editorial tables (designed horizontal
   scroll region), explicit picture layout tokens, document theme + accent —
   mirrored from the Platform Article Reader's Phase 5 CSS. */
.ed-root .ed-preview-article .blog-body .efr-table-scroll { width: 100%; margin: 24px 0; overflow-x: auto; -webkit-overflow-scrolling: touch; }
.ed-root .ed-preview-article .blog-body .efr-table-scroll[data-efr-align="center"] { width: fit-content; max-width: 100%; margin-left: auto; margin-right: auto; }
.ed-root .ed-preview-article .blog-body .efr-table-scroll[data-efr-align="full"] { width: 100%; }
.ed-root .ed-preview-article .blog-body .efr-table { width: 100%; border-collapse: collapse; font-family: -apple-system, "Segoe UI", Inter, Roboto, sans-serif; font-size: 15px; line-height: 1.45; }
.ed-root .ed-preview-article .blog-body .efr-table caption { caption-side: top; text-align: left; padding: 0 0 8px; font-family: -apple-system, "Segoe UI", Inter, Roboto, sans-serif; font-size: 13px; color: #6e6e73; }
.ed-root .ed-preview-article .blog-body .efr-table th, .ed-root .ed-preview-article .blog-body .efr-table td { padding: 10px 12px; border-bottom: 1px solid #f5f5f7; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
.ed-root .ed-preview-article .blog-body .efr-table th { color: #1d1d1f; font-weight: 600; background: #f5f5f7; }
.ed-root .ed-preview-article .blog-body .fig--full { clear: both; float: none; width: 100%; margin: 24px 0; }
.ed-root .ed-preview-article .blog-body .fig[data-efr-align="left"] { float: left; }
.ed-root .ed-preview-article .blog-body .fig[data-efr-align="right"] { float: right; }
.ed-root .ed-preview-article .blog-body .fig[data-efr-align="full"] { float: none; clear: both; width: 100%; margin: 24px 0; }
.ed-root .ed-preview-article .blog-body .fig[data-efr-size="small"] { width: min(33%, 260px); }
.ed-root .ed-preview-article .blog-body .fig[data-efr-size="large"] { width: min(62%, 480px); }
.ed-root .ed-preview-article .blog-body .fig[data-efr-align="full"][data-efr-size] { width: 100%; }
.ed-root .ed-preview-article .blog-body .fig[data-efr-wrap="off"] { float: none; margin-left: auto; margin-right: auto; width: min(72%, 560px); }
.ed-root .ed-preview-article .blog-body .fig[data-efr-wrap="off"][data-efr-align="left"] { margin-left: 0; margin-right: auto; }
.ed-root .ed-preview-article .blog-body .fig[data-efr-wrap="off"][data-efr-align="right"] { margin-right: 0; margin-left: auto; }
.ed-root .ed-preview-article .blog-body .fig[data-efr-wrap="off"][data-efr-align="full"] { width: 100%; margin-left: 0; margin-right: 0; }
.ed-root .ed-preview-article .blog-body .efr-doc { --efr-doc-accent: var(--burgundy); }
.ed-root .ed-preview-article .blog-body .efr-doc[data-efr-accent="burgundy"] { --efr-doc-accent: #7a1f2b; }
.ed-root .ed-preview-article .blog-body .efr-doc[data-efr-accent="ink"] { --efr-doc-accent: #1d1d1f; }
.ed-root .ed-preview-article .blog-body .efr-doc[data-efr-accent="green"] { --efr-doc-accent: #31572c; }
.ed-root .ed-preview-article .blog-body .efr-doc[data-efr-accent="blue"] { --efr-doc-accent: #1d4e89; }
.ed-root .ed-preview-article .blog-body .efr-doc[data-efr-accent="ochre"] { --efr-doc-accent: #8a5a19; }
.ed-root .ed-preview-article .blog-body .efr-doc sup.refn, .ed-root .ed-preview-article .blog-body .efr-doc .fig-kicker, .ed-root .ed-preview-article .blog-body .efr-doc .fig-src a { color: var(--efr-doc-accent); }
.ed-root .ed-preview-article .blog-body .efr-doc blockquote { border-left: 3px solid var(--efr-doc-accent); }
.ed-root .ed-preview-article .blog-body .efr-doc[data-efr-theme="modern"] p, .ed-root .ed-preview-article .blog-body .efr-doc[data-efr-theme="modern"] li { font-family: -apple-system, "Segoe UI", Inter, Roboto, sans-serif; line-height: 1.62; }
.ed-root .ed-preview-article .blog-body .efr-doc[data-efr-theme="modern"] h2, .ed-root .ed-preview-article .blog-body .efr-doc[data-efr-theme="modern"] h3 { font-family: -apple-system, "Segoe UI", Inter, Roboto, sans-serif; letter-spacing: -0.015em; }
.ed-root .ed-preview-article .blog-body .efr-doc[data-efr-theme="modern"] blockquote { font-style: normal; background: #f5f5f7; border-left: 0; border-radius: 8px; }
.ed-root .ed-preview-article .blog-body .efr-doc[data-efr-theme="archive"] p, .ed-root .ed-preview-article .blog-body .efr-doc[data-efr-theme="archive"] li { font-family: Georgia, serif; line-height: 1.66; }
.ed-root .ed-preview-article .blog-body .efr-doc[data-efr-theme="archive"] blockquote { background: none; border-left: 2px double var(--efr-doc-accent); border-radius: 0; font-style: italic; }
.ed-root .ed-preview-article .blog-body .efr-doc[data-efr-theme="archive"] .efr-table th, .ed-root .ed-preview-article .blog-body .efr-doc[data-efr-theme="archive"] .efr-table td { border: 1px solid #b8b0a2; }
.ed-root[data-pv-mode="print"] .ed-preview-device,
.ed-root[data-pv-mode="print"] .ed-preview-width { display: none !important; }
/* ELC-3: print layout preview keeps the same continuous responsive reading
   frame as web preview — no simulated A4 sheet, fixed 794px page, wide paper
   padding or paper shadow. Actual printing is governed by @media print. */
.ed-root[data-pv-mode="print"] .ed-preview-frame {
  max-width: var(--efr-editorial-container);
  padding: 30px var(--efr-preview-pad) 48px;
  box-shadow: none;
}
.ed-root .ed-print-actions {
  display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 10px 16px;
  background: #fbfbfd; border-top: 1px solid #e3e3e8; flex: none;
}
.ed-root .ed-print-note { font-size: 12.5px; color: #6e6e73; }

/* ---- Phase 8 dialogs: SEO check, share preview, export ---- */
.ed-root #ed-dlg-seo, .ed-root #ed-dlg-share-preview, .ed-root #ed-dlg-export { width: min(540px, 94vw); }
.ed-root .ed-dlg-note { font-size: 13px; color: #515154; line-height: 1.5; margin: 0 0 12px; }
.ed-root .ed-export-list { display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px; }
.ed-root .ed-export-list .panel-action {
  display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left;
  margin-top: 0; padding: 12px 14px; border: 1px solid #e3e3e8; border-radius: 10px; background: #fff; width: 100%;
}
.ed-root .ed-export-list .panel-action:hover { border-color: var(--burgundy); }
.ed-root .ed-export-list .panel-action b { font-size: 13.5px; color: #1d1d1f; }
.ed-root .ed-export-list .panel-action span { font-size: 12px; color: #6e6e73; font-weight: 400; }
.ed-root .ed-export-list .panel-action:focus-visible { outline: 2px solid var(--burgundy); outline-offset: 1px; }
.ed-root .ed-seo-head { margin-bottom: 10px; }
.ed-root .ed-seo-meta { font-size: 12px; color: #6e6e73; margin: 0 0 4px; }
.ed-root .ed-seo-summary { font-size: 13.5px; font-weight: 650; margin: 0; }
.ed-root .ed-seo-list { list-style: none; margin: 0; padding: 0; }
.ed-root .ed-seo-item { display: flex; gap: 9px; align-items: flex-start; padding: 7px 0; border-bottom: 1px solid #f0f0f3; font-size: 13px; line-height: 1.4; }
.ed-root .ed-seo-item:last-child { border-bottom: 0; }
.ed-root .ed-seo-item i {
  width: 19px; height: 19px; border-radius: 50%; display: grid; place-items: center;
  font-size: 11px; font-style: normal; flex: none; margin-top: 1px;
  background: #e7f4ec; color: #1e7a3c;
}
.ed-root .ed-seo-item[data-seo-status="warning"] i { background: #fdf0e2; color: #b25e09; }
.ed-root .ed-seo-item[data-seo-status="fail"] i { background: #fdeaea; color: #b3261e; }
.ed-root .ed-seo-item span > b { display: block; font-weight: 600; }
.ed-root .ed-seo-item[data-blocking="true"] span > b::after {
  content: "Required"; font-size: 10.5px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase;
  color: #b3261e; margin-left: 6px;
}
.ed-root .ed-share-preview { display: flex; flex-direction: column; gap: 14px; }
.ed-root .ed-sp-section h3 { font-size: 11.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #6e6e73; margin: 0 0 6px; }
.ed-root .ed-sp-audience { display: flex; gap: 8px; align-items: flex-start; font-size: 13px; line-height: 1.45; background: #fbfbfd; border: 1px solid #e3e3e8; border-radius: 10px; padding: 10px 12px; }
.ed-root .ed-sp-audience i { font-style: normal; font-weight: 700; color: var(--burgundy); }
.ed-root .ed-sp-card { border: 1px solid #e3e3e8; border-radius: 12px; overflow: hidden; background: #fff; }
.ed-root .ed-sp-cover { width: 100%; height: 140px; object-fit: cover; display: block; }
.ed-root .ed-sp-card-body { padding: 12px 14px; }
.ed-root .ed-sp-kicker { font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--burgundy); margin: 0 0 4px; }
.ed-root .ed-sp-title { font-size: 17px; line-height: 1.3; margin: 0 0 6px; font-weight: 650; overflow-wrap: anywhere; }
.ed-root .ed-sp-summary { font-size: 13px; line-height: 1.5; color: #515154; margin: 0 0 8px; overflow-wrap: anywhere; }
.ed-root .ed-sp-meta { font-size: 12px; color: #6e6e73; margin: 0; }
.ed-root .ed-sp-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.ed-root .ed-sp-chip { display: inline-block; border-radius: 999px; background: #f5f5f7; padding: 3px 9px; font-size: 11.5px; color: #3a3a3c; }
.ed-root .ed-sp-search { border: 1px solid #e3e3e8; border-radius: 10px; padding: 10px 12px; background: #fff; }
.ed-root .ed-sp-search-url { font-size: 12px; color: #1a7f37; margin: 0 0 3px; overflow-wrap: anywhere; }
.ed-root .ed-sp-search-title { font-size: 15px; color: #1d4e89; margin: 0 0 3px; line-height: 1.3; overflow-wrap: anywhere; }
.ed-root .ed-sp-search-desc { font-size: 12.5px; color: #515154; margin: 0; line-height: 1.45; overflow-wrap: anywhere; }
.ed-root .ed-sp-list { margin: 0; padding-left: 1.2em; font-size: 12.5px; color: #515154; }
.ed-root .ed-sp-list li { margin-bottom: 4px; overflow-wrap: anywhere; }
.ed-root .ed-sp-ready { margin: 0; padding-left: 1.2em; font-size: 12.5px; color: #515154; }
.ed-root .ed-sp-ready li { margin-bottom: 4px; }
.ed-root .ed-sp-ready li.is-fail { color: #b3261e; }
.ed-root .ed-sp-ready li.is-pass { color: #1e7a3c; }
.ed-root .ed-sp-note { font-size: 12px; color: #6e6e73; margin: 0; }

@media (max-width: 760px) {
  .ed-root .ed-preview-article .blog-body .research-block .rb-facts { grid-template-columns: 1fr; }
  .ed-root .ed-preview-article .blog-body .research-block .rb-events li { grid-template-columns: 1fr; gap: 2px; }
  .ed-root .ed-preview-frame { padding: 22px 16px 32px; }
  .ed-root .ed-preview-actions { margin-left: 0; }
  .ed-root .ed-preview-article .blog-body .fig--left,
  .ed-root .ed-preview-article .blog-body .fig--right,
  .ed-root .ed-preview-article .blog-body .fig--wide,
  .ed-root .ed-preview-article .blog-body .fig--full,
  .ed-root .ed-preview-article .blog-body .fig[data-efr-align],
  .ed-root .ed-preview-article .blog-body .fig[data-efr-wrap="off"],
  .ed-root .ed-preview-article .blog-body .fig[data-efr-size] { float: none; width: 100%; margin: 18px 0; }
}
@media (max-width: 900px), (pointer: coarse) {
  .ed-root .ed-preview-btn { min-height: 44px; }
}
`;

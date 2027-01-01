# Design — Phase 3 Jodit Workspace Foundation

- `src/editor/editor-css.ts` declares the shared ELC-1 custom properties scoped
  under `.ed-root` and mirrors the token values checked against the pinned
  `src/generated/design-system/editorial.css` by `editor-css.test.ts`.
- `.page` becomes a transparent, shadow-free, unrounded, zero-min-height
  column whose width is
  `min(var(--efr-workspace-width), var(--efr-preview-limit), 100%)`. The
  continuous `.canvas` owns the white surface and contract side padding.
- Root attributes hold presentation state: `data-width`,
  `data-preview`, `data-focus` and `data-panel="collapsed"`. No mode handler
  calls the document serializer/renderer.
- New View-ribbon controls use `big`/`bigToggle` and `data-act` handlers in
  `EDITOR_SCRIPT`: width modes, preview modes, `focus-mode`, `actual-size`,
  `fit-width` and `panel-toggle`. The ribbon inventory and hashes are updated.
- `keepSelection()` restores the editor selection range around presentation
  changes; zoom remains the existing 75–150% canvas zoom; Fit Width computes a
  bounded zoom from available canvas width.
- `tools/e2e-editor-workspace.mjs` renders the real fragment with the shipped
  CSS/script in Chromium and checks desktop/tablet/mobile widths, preview,
  focus/Escape, panel, selection/content preservation, no overflow and axe.

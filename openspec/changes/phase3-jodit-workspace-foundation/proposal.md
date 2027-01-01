# Phase 3 — Jodit Workspace Foundation

## Why

The Writing/Editor still renders the article inside a fixed 820px white sheet
with rounded corners, a page shadow and page padding, and exposes no real
Reading/Wide/Full widths, preview viewports, Actual Size, Fit Width, Focus Mode
or collapsible side panel. Editorial Layout Contract v1 (ELC-3) requires the
workspace itself to follow the contract and never simulate an A4 sheet.

## Scope

- Apply the canonical Editorial Layout Contract v1 width tokens to the editor
  workspace: Reading 800px / Wide 1000px / Full 1236px on desktop, 752/776/776
  on tablet and 358px on mobile, capped by the available canvas (`min(..., 100%)`).
- Replace the simulated paper sheet with a continuous canvas (no page shadow,
  fixed paper width, rounded sheet edge or page min-height).
- Add real workspace controls in the View ribbon: Reading/Wide/Full width,
  Desktop/Tablet/Mobile preview, Actual Size, Fit Width, Focus Mode and a
  collapsible side panel.
- Switching workspace modes changes presentation only: article content, saved
  layout, selection/caret and undo/redo history are not rewritten.
- Keep all existing editor controls, keyboard navigation, focus visibility,
  touch targets and the not-yet-built honest notice (`data-soon`) intact.

## Boundaries

Platform-only. No schema, API, persistence, auth, database, DNS/routing,
production deployment, Learning/Mysteries content or generated design-system
artifact change. No AI tools. Shared Menubar/Footer and Discover-owned files
are untouched.

## Dependencies

Phase 1 shared layout contract tokens/artifacts (platform pin branch
`chore/phase1-design-system-pin`) and the existing Jodit editor foundation.

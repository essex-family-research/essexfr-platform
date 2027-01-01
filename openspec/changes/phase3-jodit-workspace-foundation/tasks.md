# Tasks — Phase 3: Jodit Workspace Foundation

- [x] 1.1 Add ELC-1 width/padding tokens under `.ed-root` and responsive tablet/mobile token overrides; sync test against the pinned canonical `editorial.css`.
- [x] 1.2 Replace the A4-like `.page` sheet with a continuous `.canvas` and contract width modes (Reading/Wide/Full) capped by preview and available width.
- [x] 1.3 Add real View-ribbon controls and script handlers for width modes, preview viewports, Actual Size, Fit Width, Focus Mode (with Escape/exit control) and collapsible side panel; preserve selection/content across switches.
- [x] 1.4 Update ribbon inventory, editor script CSP hash, CSS/markup/script tests and count assertions; verify typecheck and unit suite pass.
- [x] 1.5 Add and run focused Chromium workspace E2E (`node tools/e2e-editor-workspace.mjs`) with the real vendored Jodit engine: 1440/820/390 geometry, preview/toggle-off, focus/Escape, panel, content/selection preservation across every mode (including Fit Width/Actual Size), no horizontal overflow, axe serious/critical = 0.
- [ ] 1.6 Run the full live two-worker editor E2E (`tools/e2e-editor.mjs`) and Independent QA on the exact final PR head SHA before phase acceptance/merge.

# Tasks — Phase 4: Core Editor, Icon System, Persistence

- [x] 1.1 Add closed formatting vocabulary (marks, font families/sizes, colours, highlights, align, indent, line-height) in platform and studio; extend canonical document types and studio validation with backward-compatible optional fields.
- [x] 1.2 Build the named editor icon registry with shared design-system safe SVG rendering/validation; replace inline icon HTML strings and remove Unicode substitute glyphs; verify all icons render with geometry.
- [x] 1.3 Promote 16 Home ribbon controls to real handlers (clipboard, marks, fonts, colours, alignment, indent, line spacing, find/replace); convert unsupported controls to visibly disabled with a reason; update inventory counts and accessible names.
- [x] 1.4 Implement selection management (range preservation across toolbar/select/dialog, toolbar state sync, temp-marker cleanup), real find/replace, block formatting, clipboard with plain-text paste, and undo/redo integration.
- [x] 1.5 Implement DOM ↔ canonical token serialization and render for extended formatting in SSR, conflict reload and editor script.
- [x] 1.6 Extend studio conversion with ASCII-only formatting markers and platform markdown renderer with allowlisted token/block parsing while keeping raw HTML escaped and legacy output unchanged.
- [x] 1.7 Add platform unit tests (format/icons/inventory/script/render/markdown) and studio unit tests (document validation/conversion); run `pnpm typecheck`, `pnpm test`, `pnpm build` in both repos.
- [x] 1.8 Run focused Chromium E2E with real Jodit (`tools/e2e-editor-format.mjs`): real formatting controls, copy/paste/cut, find/replace, undo/redo, canonical autosave payload, reload, disabled controls, icons, overflow 390/834/1440, axe serious/critical = 0; keep Phase 3 workspace E2E green.
- [ ] 1.9 Run the updated full live two-worker editor E2E and Independent QA on the exact final PR head SHA before phase acceptance/merge.

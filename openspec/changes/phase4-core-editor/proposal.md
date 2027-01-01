# Phase 4 — Core Editor, Icon System, Persistence

## Why

Phase 3 established the contract-driven Writing/Editor workspace, but the core
Word-like editing controls were still displayed as enabled placeholders that
answered a notice, icons were inline HTML strings rather than the named SVG
registry, and the canonical document schema could not persist font/paragraph
formatting. WE-3/WE-4/WE-5 require every visible control to do real work,
registered icons and accurate selected states, and formatting that survives
save → reload → submit → public reader.

## Scope

- Real core editing controls: clipboard (paste/cut/copy), bold/italic/
  underline/strike/subscript/superscript, font family and size, text colour and
  highlight palettes, alignment, indent/outdent, line spacing, block styles,
  lists, quote, find/replace, undo/redo, autosave persistence.
- Selection management: selection/caret preserved across toolbar, selects and
  dialogs; toolbar state mirrors marks, blocks, lists, fonts and colours.
- Unsupported controls stay in their Word-like ribbon positions but are
  visibly disabled with a clear reason (no placeholder-enabled buttons; AI
  controls remain disabled before Phase 9 approval).
- Named editor icon registry rendered through the shared design-system safe
  SVG renderer (`generated/design-system/icons.mjs`), with geometry/source/
  licence metadata and tests.
- Backward-compatible canonical formatting tokens (platform + studio) and
  safe ASCII-only markdown projection extensions rendered by the public
  markdown renderer without raw HTML/CSS.

## Boundaries

Platform + studio editor validation/conversion only. No database migration or
schema table/column change, no production database change, no auth/session/
DNS/routing/production deploy change, no Discover-owned files, no AI tools.
Shared Menubar/Footer and Collections are untouched.

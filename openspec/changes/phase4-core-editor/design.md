# Design — Phase 4 Core Editor, Icon System, Persistence

- **Formatting vocabulary**: closed allowlists in platform
  `src/editor/format.ts` and studio `src/editor/format.ts` — marks (bold,
  italic, underline, strike, subscript, superscript), font families
  (georgia/arial/times/courier), font sizes (12–32 px), text colours, highlight
  colours, alignment (left/center/right/justify), indent 0–3 (24 px steps) and
  line spacing (1/1.15/1.5/2). Tokens are injected into `EDITOR_SCRIPT` as one
  JSON object; CSS/HTML never accepts author-controlled values.
- **Icons**: `src/editor/icons.ts` is the named editor icon registry validated
  by the shared `validateIconRegistry` and rendered via `renderIconFromRegistry`;
  the client script receives the three single-path icon `d` values from the
  same registry. No inline icon HTML strings or Unicode/emoji substitutes.
- **Ribbon**: Phase 4 promotes 16 controls to real handlers (REAL 63 / 44
  unavailable); every control has `data-button-id`, accessible name/tooltip,
  accurate `aria-pressed` state; unsupported controls carry `disabled`,
  `aria-disabled="true"`, `data-soon="true"` and a reason title. Native
  `<select>` controls cover font family, font size and line spacing.
- **Client behaviour**: Jodit native commands for marks/fonts/colours/block
  styles/lists; block align/indent/line-height via selected-block DOM updates
  dispatched as input so Jodit history keeps undo/redo; toolbar mousedown keeps
  editor selection; saved range restored around dialogs; temp Jodit selection
  markers removed before serialization; find/replace is a modeless panel using
  text-node ranges; clipboard uses the async Clipboard API with plain-text
  insert and honest failure announcements.
- **Serialization/render**: DOM inline styles/tags normalize to canonical
  tokens; canonical runs/blocks render to inline styles/tags in both SSR and
  conflict reload. Old documents without new fields serialize identically.
- **Studio + public renderer**: studio validates the extended closed schema and
  projects extended formatting as ASCII-only markers
  `{{efr|m=u,s;ff=...;c=...;hl=...|escaped text}}` and
  `{{efr:b|a=...;i=...;lh=...}}`; platform `renderMarkdown` parses these tokens
  against the same allowlists, keeps text escaped, strips unknown values and
  keeps legacy markdown output byte-identical when no marker is present.
- **Verification**: unit tests (platform editor/format/icons/markdown; studio
  document/conversion), focused Chromium E2E with real Jodit
  (`tools/e2e-editor-format.mjs`) covering real controls, selection/copy/paste,
  find/replace, undo/redo, canonical autosave payload, reload, overflow at
  390/834/1440 and axe serious/critical = 0, plus Phase 3 workspace E2E.

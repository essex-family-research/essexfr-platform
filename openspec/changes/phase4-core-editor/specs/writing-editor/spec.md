## ADDED Requirements

### Requirement: Real core editing commands [WE-8]
Writing/Editor SHALL execute real editing commands for clipboard, marks,
font family/size, text colour/highlight, alignment, indent/outdent, line
spacing, block styles, lists, quote, find/replace and undo/redo, preserving
selection across toolbar, select and dialog interactions and persisting the
result. Unsupported controls MUST be visibly disabled with a clear reason and
MUST NOT be presented as complete placeholders.

#### Scenario: Apply formatting and persist
- **WHEN** the author applies marks, font/colour/paragraph formatting, lists or block styles and saves
- **THEN** the editor reflects the effect, the toolbar selected state matches the selection, and the canonical autosave payload contains the formatting tokens

#### Scenario: Find and replace
- **WHEN** the author opens Find and replaces one or all matches
- **THEN** the document text changes and the next save persists it

#### Scenario: Unsupported control
- **WHEN** a control requires a later phase or unavailable service
- **THEN** it is disabled with a visible reason, cannot mutate the document and AI controls are not enabled before Phase 9 approval

### Requirement: Editor icon registry [WE-9]
Every editor control SHALL render a named registered SVG icon through the
shared design-system safe renderer with consistent geometry, accessible name,
tooltip and accurate selected/disabled state; no empty, unregistered or
Unicode/emoji substitute icons.

#### Scenario: Selection changes mark state
- **WHEN** the caret or selection enters bold or styled text
- **THEN** the matching controls expose the selected state accurately

### Requirement: Canonical formatting schema and persistence [WE-10]
The canonical document schema SHALL persist supported run formatting (marks,
font family/size, text colour, highlight) and block formatting (align, indent,
line spacing) using closed token allowlists, validate at studio API boundaries,
remain backward compatible with existing documents, and reject unknown tokens
and raw HTML.

#### Scenario: Reload formatting
- **WHEN** a formatted document is saved, reloaded in the editor, submitted and converted
- **THEN** marks, styles and block formatting reproduce without loss and invalid tokens are rejected

### Requirement: Public renderer compatibility [WE-11]
The public markdown renderer SHALL safely render supported formatting emitted
by studio conversion using validated ASCII-only markers, keep raw HTML escaped,
ignore unknown attributes/values and leave legacy markdown output unchanged.

#### Scenario: Formatting reaches the reader
- **WHEN** a formatted document is projected and rendered by the public renderer
- **THEN** the output contains only allowlisted tags/styles, escaped text and no raw HTML or author CSS

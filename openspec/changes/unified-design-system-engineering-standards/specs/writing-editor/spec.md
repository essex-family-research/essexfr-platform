# Writing / Editor

## Purpose

Define the durable product and architecture contract for the Platform
Writing/Editor across its phased delivery while preserving Jodit, persistence
integrity, security boundaries and human maintainability.

## ADDED Requirements

### Requirement: Platform-only publishing scope [WE-1]
Writing/Editor SHALL manage and publish only Research Platform articles that
appear in My Research, Discover, Article Preview and Platform Article Reader
under existing access rules. It MUST NOT create, edit, delete or publish
Learning or Mysteries content, and MUST NOT provide a content-sync pipeline
from Platform to static-page.

#### Scenario: Editor writes article
- **WHEN** an author saves or publishes from Writing/Editor
- **THEN** the content is stored and projected only in the Platform surfaces
  and never written to Learning or Mysteries content

### Requirement: Jodit retained with incremental modular architecture [WE-2]
Editor SHALL keep Jodit and prefer native commands/plugins over custom
reimplementations. Code SHALL be organised by responsibility areas (ribbon,
command/icon registries, init, selection, serialization, validation,
persistence, layout, workspace, research, references, collaboration, preview,
publishing) without wholesale rewrite solely to reduce file size. Each
refactor MUST carry regression tests preserving prior behaviour; one control's
logic MUST NOT be scattered across unrelated files.

#### Scenario: Refactoring a responsibility area
- **WHEN** a responsibility area is extracted or reorganised
- **THEN** regression tests for its existing commands, persistence and
  accessibility behaviour pass before and after the change

### Requirement: Complete ribbon control registry [WE-3]
Every ribbon control SHALL have a stable button ID, label, tab, group, icon ID,
command/handler, enabled/selected state, accessible name, tooltip and test
criteria in one consistent registry/inventory. Supported controls MUST perform
their real function and persist results. Unsupported controls MUST be removed
or visibly disabled with a clear reason, never presented as complete
placeholders. AI controls MUST NOT be enabled before Phase 9 approval.

#### Scenario: Supported button clicked
- **WHEN** a user activates a supported ribbon control
- **THEN** the corresponding editor command executes and its effect is
  reflected in the editor content and persisted across save/reload where
  applicable

#### Scenario: Unsupported control screened
- **WHEN** a control requires an unavailable service or is outside approved
  scope
- **THEN** it is removed or visibly disabled with a reason, never left as a
  fake or placeholder-enabled tool

### Requirement: Icon and interaction-state accuracy [WE-4]
Every editor control SHALL display a valid registered icon (or approved
typographic mark) with consistent size, stroke and alignment. Button states
(default, hover, focus, active, selected, disabled, loading where applicable)
MUST reflect editor/selection state, including mark state such as Bold inside
bold text. Icon-only controls MUST have tooltips and accessible names.
Contextual Picture/Table controls SHALL appear only when the relevant object is
selected.

#### Scenario: Selection changes mark state
- **WHEN** the caret or selection enters bold text
- **THEN** the Bold control reflects its active/selected state accurately

#### Scenario: Contextual controls appear
- **WHEN** a user selects a picture or table in the editor
- **THEN** the corresponding contextual format/layout controls appear, and
  they are hidden when that selection no longer applies

### Requirement: Durable document schema and persistence [WE-5]
Supported content/formatting MUST serialise to the canonical schema, validate
at API boundaries and survive create → edit → autosave → save → reload →
preview → publish → reader without losing paragraphs, images, formatting,
captions, citations, footnotes, research blocks or metadata or leaking private
data. Schema changes SHALL be validated in studio and platform, stay backward
compatible or have approved migration/rollback, and preserve auth, ownership,
rate limits, audit and sanitisation.

#### Scenario: Reload after editing
- **WHEN** an author edits formatted text, an image caption, a citation or a
  research block, saves and reloads the editor
- **THEN** the reloaded document reproduces the saved structure and formatting
  without loss or unexpected layout changes

#### Scenario: Malicious or malformed document
- **WHEN** a working-copy document contains unknown keys, raw HTML, unsafe
  URLs or malformed blocks
- **THEN** server validation rejects it with an explicit error and it is never
  rendered

### Requirement: Phased delivery and quality gates [WE-6]
Writing/Editor delivery SHALL follow Phases 3–10: Workspace; Core Editor, Icon,
Persistence; Editorial Layout, Picture/Table; References, Genealogy;
Collaboration, Version History; Publishing, Preview, Export; AI (optional,
separate approval, non-blocking); Full Regression, Independent QA (depends on
mandatory Phases 0–8, not Phase 9). Each phase MUST define acceptance criteria,
pass quality gates and Independent QA on its final PR head SHA. Formatting/debt
PRs MAY run in parallel.

#### Scenario: Phase completion
- **WHEN** a phase is proposed for completion
- **THEN** its acceptance criteria and required quality gates pass on the
  exact final PR head SHA before merge or deployment approval

#### Scenario: AI tools before approval
- **WHEN** a change attempts to enable AI, transcription, fact-check or other
  external-service editor tools before Phase 9 approval
- **THEN** the change is out of scope and must not ship as enabled functionality

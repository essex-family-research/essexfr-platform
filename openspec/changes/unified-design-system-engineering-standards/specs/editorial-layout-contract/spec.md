# Editorial Layout Contract

## Purpose

Define one versioned responsive article layout shared by the Learning,
Mysteries, Platform Article Reader, Article Preview and Writing/Editor surfaces
so the same viewport produces consistent reading geometry without coupling
content pipelines.

## ADDED Requirements

### Requirement: Versioned layout contract dimensions [ELC-1]
The Editorial Layout Contract SHALL be versioned and define the desktop
article container as at most 1280px wide with 22px side padding (16px on
mobile; tablet also uses 22px side padding). Article width limits SHALL be:
Reading 800px (desktop 1440) / 752px (tablet 820) / 358px (mobile 390); Wide
1000px / 776px / 358px; Full 1236px / 776px / 358px. These values are
responsive limits, not fixed sizes, and MUST be represented by shared tokens
rather than duplicated hard-coded literals.

#### Scenario: Desktop reading layout
- **WHEN** an article renders at a 1440px desktop viewport in Reading width
- **THEN** its article container is at most 1280px with 22px side padding and
  the reading measure is limited to 800px

#### Scenario: Tablet and mobile limits
- **WHEN** an article renders at 820px tablet or 390px mobile viewport
- **THEN** the corresponding 752/776px (tablet) or 358px (mobile) limits and
  padding rules apply without horizontal page overflow

### Requirement: Shared across editorial surfaces [ELC-2]
The Editorial Layout Contract SHALL apply consistently to Learning articles,
Mysteries articles, the Platform Article Reader, Article Preview and
Writing/Editor. At the same viewport, paragraphs, images, galleries, tables
and research blocks in Writing/Editor, Article Preview and Platform Article
Reader MUST produce consistent geometry and MUST NOT exceed the allotted
container/width limits.

#### Scenario: Editor, preview and reader comparison
- **WHEN** the same saved article is viewed in Writing/Editor, Article Preview
  and Platform Article Reader at the same viewport and width mode
- **THEN** paragraph and image geometry matches within the layout contract
  tolerance and no element overflows its allowed container

### Requirement: Writing/Editor workspace reflects the contract [ELC-3]
Writing/Editor MUST use the Editorial Layout Contract as its workspace
geometry and MUST NOT simulate an A4 paper sheet. The workspace SHALL provide
Reading Width, Wide Width, Full Width, Desktop Preview, Tablet Preview, Mobile
Preview, Actual Size, Fit Width, Focus Mode and collapsible side panels.
Switching a workspace view mode MUST NOT modify article content, saved layout,
selection, cursor position or undo/redo history.

#### Scenario: Switch width or preview mode
- **WHEN** the author switches between Reading, Wide, Full, preview viewports,
  Actual Size, Fit Width or Focus Mode
- **THEN** only the viewport/workspace presentation changes while content,
  selection, cursor and undo/redo history are preserved

#### Scenario: No A4 sheet
- **WHEN** Writing/Editor renders the article canvas
- **THEN** it does not draw a simulated paper page with page-sized shadow or
  paper dimensions, and its content width follows the active contract mode

### Requirement: Content and publishing scope boundaries [ELC-4]
Applying the Editorial Layout Contract MUST NOT change existing Learning or
Mysteries content, paragraphs, images, captions, citations or sources, nor
create a content-synchronisation pipeline from Platform into static-page.
Writing/Editor SHALL create, edit and publish only Research Platform articles
shown in My Research, Discover, Article Preview and Platform Article Reader
per existing access rules; it MUST NOT create, edit, delete or publish
Learning or Mysteries content.

#### Scenario: Platform article published from editor
- **WHEN** a member publishes a Platform article from Writing/Editor
- **THEN** it appears only through the Platform surfaces and never writes to
  Learning or Mysteries content

### Requirement: Responsive and accessible article geometry [ELC-5]
Contract rules SHALL guarantee no unintended horizontal overflow on Desktop,
Tablet and Mobile, including paragraphs, images, galleries, tables and
research blocks; intentional scroll regions MUST be explicitly designed.
Article layout MUST preserve accessible reading order, contrast, focus
visibility and responsive behaviour across supported viewports.

#### Scenario: Long table or gallery on mobile
- **WHEN** an article contains a wide table, gallery or research block at
  390px mobile viewport
- **THEN** the block fits the contract width or uses an explicitly designed
  scroll region without causing page-level horizontal overflow

### Requirement: Target contract versus current CSS baseline [ELC-6]
The target dimensions in ELC-1 SHALL remain the contract even where current
static-page CSS differs. Current CSS sizes MUST be documented as migration
baseline, not as the target standard. Bringing Learning or Mysteries CSS to the
target contract SHALL require an approved change with visual QA and MUST NOT
change existing content, images, captions, citations or research sources.

#### Scenario: Layout migration compared with target
- **WHEN** a layout migration PR changes Learning or Mysteries CSS
- **THEN** it compares current CSS sizes (e.g. Learning 760px prose/960px
  features, no Reading/Wide/Full modes) against ELC-1 targets, proves visual
  regression results and leaves all research content untouched

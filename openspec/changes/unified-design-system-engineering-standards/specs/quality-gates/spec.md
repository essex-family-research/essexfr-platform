# Quality Gates

## Purpose

Define the non-negotiable verification, visual-regression, accessibility,
security and Independent QA gates that every phase and final delivery of the
Essex Family Research ecosystem must pass.

## ADDED Requirements

### Requirement: Mandatory phase and full-regression gates [QG-1]
After each implementation phase, all relevant required tests SHALL run; after
the approved scope is complete, the full regression suite MUST run. The gate
set includes formatting check, lint, TypeScript type check, unit tests,
integration tests, E2E tests, visual regression tests, accessibility tests,
security regression tests, production build and Independent QA. Every required
test MUST pass.

#### Scenario: Phase completion
- **WHEN** an implementation phase is declared complete
- **THEN** its required gates pass on the exact PR head SHA and the results
  are recorded, or the phase is reported BLOCKED with evidence

#### Scenario: Failed gate
- **WHEN** a required test fails
- **THEN** the root cause is fixed or the test is corrected only with evidence
  it was wrong, then the failing test, related regression tests and the full
  required suite are rerun

### Requirement: Ribbon and icon E2E verification [QG-2]
E2E SHALL confirm every ribbon tab opens, supported controls and icons render,
no icon is missing or has broken SVG, tooltips show correct content, dropdowns
open and close, contextual tabs match selected objects, active/disabled states
reflect editor state, removed controls no longer appear and no placeholder is
shown as complete. Checks MUST combine DOM, rendered dimensions, computed
styles and screenshots, not SVG presence alone.

#### Scenario: Ribbon icon rendered
- **WHEN** the ribbon is inspected on Desktop, Tablet and Mobile viewports
- **THEN** every rendered control has its registered icon painted at the
  expected size/stroke/alignment with no missing, broken, clipped or
  CSP-blocked icon

#### Scenario: Removed control
- **WHEN** a control is removed or disabled by screening
- **THEN** E2E confirms it no longer appears as an enabled tool, or is visibly
  disabled with the documented reason

### Requirement: Functional E2E coverage [QG-3]
E2E tests SHALL verify actual outcomes for implemented features (core editing,
editorial layout, workspace modes, persistence through publish/reader, and
implemented research/collaboration tools), not only button clicks. Tests MUST
use Platform articles in a test/staging environment, MUST NOT write content to
Learning or Mysteries, and MUST NOT use fake data to stand in for unimplemented
features.

#### Scenario: Editing command verified
- **WHEN** an E2E test activates an implemented editing command
- **THEN** it asserts the actual resulting editor content/state, and where
  applicable persists and reloads to prove durability

#### Scenario: Unimplemented research tool
- **WHEN** a research or collaboration feature is not implemented
- **THEN** it is not represented by mocked data or fake results in E2E

### Requirement: Visual regression and cross-application consistency [QG-4]
Visual regression SHALL run on Chromium, Firefox and WebKit across desktop,
tablet and mobile viewports, checking header/nav, typography, icons, buttons,
spacing, article container/width, images, captions, tables and responsive
behaviour. Cross-app consistency SHALL compare Learning, Mysteries, Editor,
Preview and Reader; the 21 Learning articles MAY be read-only references
without import or edits. Baselines MUST update only with a documented reason
and manual review.

#### Scenario: Visual regression mismatch
- **WHEN** a change alters rendered UI compared with an approved baseline
- **THEN** the diff is reviewed visually and the baseline is updated only when
  the change is intended and approved

#### Scenario: Workspace measurement
- **WHEN** the editor workspace is measured on Desktop, Tablet and Mobile
- **THEN** reading/wide/full widths and padding match the Editorial Layout
  Contract and page-level horizontal overflow is zero

### Requirement: Accessibility and security regression [QG-5]
Every phase SHALL pass accessibility checks (including automated axe checks on
Desktop/Tablet/Mobile, keyboard operation, visible focus, accessible names,
tooltips, landmarks and state semantics) and security regression checks
confirming authentication, authorisation, validation, sanitisation, SQL safety,
privacy boundaries, audit and rate limiting are preserved.

#### Scenario: Accessibility violation introduced
- **WHEN** a UI change introduces a serious or critical accessibility
  violation
- **THEN** the accessibility gate fails and blocks completion

#### Scenario: Security boundary regression
- **WHEN** a change affects an API, persistence or publishing path
- **THEN** security regression tests prove ownership, validation and privacy
  boundaries remain enforced

### Requirement: Independent QA on exact final SHA [QG-6]
Independent QA SHALL be performed by an agent independent of the implementer
on each repository's exact final PR head SHA. If source changes after QA,
gates and QA MUST rerun on the new SHA. QA SHALL verify functionality, visuals,
icons, states, persistence, responsive/a11y/security, code readability,
architecture, modules, dependencies, duplication, CSS, types, errors,
performance, bundle size, docs and test quality; significant performance
changes require measured Before/After evidence.

#### Scenario: Code changed after QA
- **WHEN** a commit is added after Independent QA approval
- **THEN** the prior QA approval is invalid and gates plus Independent QA rerun
  on the new head SHA

#### Scenario: QA report
- **WHEN** Independent QA finishes
- **THEN** the report records the tested PR head SHA, button counts after
  screening, working buttons, icons checked/broken, remaining placeholders,
  test totals PASS/FAIL/SKIPPED/FLAKY/BLOCKED, build/visual/a11y/security
  results, QA verdict, screenshots/traces, Before/After evidence, workspace
  measurements and Editor/Preview/Reader comparison

### Requirement: No test weakening and honest reporting [QG-7]
Required tests MUST NOT be deleted, skipped, disabled, weakened, replaced by
mocks to hide integration defects, or given arbitrary timeout increases to hide
performance problems. Assertions MUST NOT be changed to accept incorrect
behaviour. Results MUST NOT be reported as PASS unless the test actually ran
and passed. A successful retry alone MUST NOT be treated as proof a flaky
failure is resolved.

#### Scenario: Suppressing a failing test
- **WHEN** a change skips or weakens a required test to obtain a green result
- **THEN** the gate fails as an unapproved skipped/weakened test

### Requirement: Definition of Done [QG-8]
A feature SHALL be complete only when icons display correctly, controls sit in
the correct ribbon position, function works for real, states are accurate, data
saves/restores fully, responsive layout works, Editor/Preview/Reader are
consistent, no regression exists, all required tests pass on the final commit
and Independent QA approves the exact final PR head SHA. No merge, production
deploy or production migration SHALL occur without explicit owner approval.

#### Scenario: Feature completion review
- **WHEN** a feature is proposed as done
- **THEN** every Definition of Done condition is evidenced on the final head
  SHA before approval

### Requirement: Per-phase Independent QA and phase dependencies [QG-9]
Independent QA SHALL be performed after every implementation phase on that
phase's exact final PR head SHA, not only at Phase 10. Phase 10 full regression
SHALL depend on all mandatory approved phases (Phases 0–8) and MUST NOT be
blocked by optional Phase 9 AI Tools. Phase 9 remains optional with separate
approval and MUST NOT block manual research features.

#### Scenario: Phase completion QA
- **WHEN** any implementation phase completes
- **THEN** Independent QA verifies its exact final PR head SHA before the phase
  is accepted

#### Scenario: Optional Phase 9 AI Tools
- **WHEN** Phase 9 AI Tools is not approved or deferred
- **THEN** Phases 0–8, manual research features and Phase 10 full regression
  still proceed without being blocked

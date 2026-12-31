# Unified Design System

## Purpose

Define one versioned, generator-backed design system that keeps the Essex
Family Research applications visually consistent while remaining independently
buildable, deployable and rollbackable.

## ADDED Requirements

### Requirement: Generated artifacts with version check [UDS-1]
Shared Design System SHALL use the **Generated Artifacts + Version Check**
architecture, with no monorepo, private registry requirement or runtime
dependency between Workers. Readable source and generator SHALL produce design
tokens, typography, Editorial Layout Contract, shared Menubar/Footer, nav
config, SVG icon registry, component styles, responsive rules and a maintenance
guide. Artifacts MUST carry version, source reference, generator version,
SHA-256 checksums and update instructions.

#### Scenario: Consumer adopts a design-system version
- **WHEN** a repository adopts a generated design-system release
- **THEN** it pins the exact version and checksums in a lock/manifest file and
  uses the generated artifacts without adding a runtime dependency on another
  Worker

#### Scenario: Artifact metadata present
- **WHEN** a generated artifact is inspected
- **THEN** it identifies its version, source reference, generator version,
  checksum and regeneration instructions

### Requirement: Generated artifacts are not hand-edited [UDS-2]
Consumer repositories MUST NOT edit generated design-system artifacts manually.
CI drift detection SHALL fail when checked-in artifacts do not match the pinned
manifest checksums or when the canonical generator output differs from the
committed generated artifacts.

#### Scenario: Manual edit in consumer repository
- **WHEN** a consumer modifies a generated artifact without regenerating it
  from the canonical source
- **THEN** CI drift detection fails with the mismatched file and checksum

#### Scenario: Canonical source changed without regeneration
- **WHEN** the design-system source changes but its generated artifacts are not
  regenerated and committed
- **THEN** canonical CI fails and reports the drift

### Requirement: Versioning and independent lifecycle [UDS-3]
The Shared Design System SHALL use explicit semantic versions. Each consumer
repository MUST be able to build, test, deploy and roll back independently by
updating or reverting its pinned version and generated artifacts. No single
design-system change SHALL automatically change multiple deployed Workers at
once.

#### Scenario: Roll back one application
- **WHEN** a design-system upgrade causes a regression in one repository
- **THEN** that repository can revert to its previous pinned version and
  deployed artifacts while other repositories remain unchanged

#### Scenario: Breaking design change
- **WHEN** a token, component or layout change alters existing visual output
- **THEN** the design-system version reflects the change and consumers adopt it
  through separate reviewed PRs

### Requirement: Shared Menubar and Footer [UDS-4]
Static-page Menubar v11 and existing Footer SHALL be the initial canonical
design (no competing version). Shared Menubar/Footer SHALL be used on all
user-facing pages: Home, Library, Learning, Mysteries, Maps, Wills, Platform,
Discover, My Research, Writing/Editor, Article Preview, Platform Article
Reader; only Admin/internal pages are excluded. Reuse Menubar v11
markup/CSS/behaviour and extract Footer from `Base.astro`; thin adapters MUST
NOT redefine navigation, markup, CSS or behaviour.

#### Scenario: Menu item changed
- **WHEN** a developer adds, removes or reorders a navigation item
- **THEN** the change is made once in the canonical navigation configuration,
  artifacts are regenerated and each consumer updates its pinned version

#### Scenario: Page uses shared chrome
- **WHEN** a user opens any listed user-facing page
- **THEN** it renders the shared Menubar and Footer with consistent navigation
  and interaction behaviour

### Requirement: SVG icon registry [UDS-5]
Shared Design System SHALL define a named SVG icon registry with consistent
dimensions, stroke, proportions, spacing, alignment and neutral colour. Each
tool SHALL reference a valid named icon ID, not an uncontrolled fallback; emoji
and Unicode glyphs MUST NOT substitute for icons. Missing, broken, clipped,
wrong-purpose, invisible-state, load-failed, 404, CSP-blocked icons or
icon-caused layout shift are unacceptable on Desktop, Tablet or Mobile.

#### Scenario: Tool with icon
- **WHEN** any ribbon, quick-access, contextual, title-bar, status-bar, panel,
  menu, dialog, research, preview, share or publish tool is rendered
- **THEN** it displays its registered icon and exposes an accessible name and
  tooltip where icon-only

#### Scenario: Icon registration error
- **WHEN** a tool references an unknown or invalid icon ID
- **THEN** automated icon checks fail rather than silently rendering a
  fallback

### Requirement: Shared component styles and visual consistency [UDS-6]
Design system SHALL define shared tokens/styles for typography, fonts, palette,
spacing, radii, icons, buttons, dropdowns, dialogs, tooltips, navigation,
header, footer, article container, paragraph width, images, captions, tables,
blockquotes, citations, breakpoints and accessibility. Style SHALL be minimal,
modern, professional and neutral without adding red, yellow or decoration.
Consistent design MUST NOT require identical layouts or content sync.

#### Scenario: New component style
- **WHEN** a shared component style is needed by two or more applications
- **THEN** its canonical definition belongs to the Shared Design System and is
  delivered through generated artifacts

### Requirement: Consumer integration and maintenance guide [UDS-7]
Each consumer repository SHALL document its pinned design-system version,
generated-artifact locations, regeneration/update process and rollback process.
The Shared Design System MUST include a Human Maintenance Guide explaining how
to change colours, fonts, container dimensions, Reading/Wide/Full widths, menu
items, Footer, icons and shared component styles, including source file
references, regeneration commands and tests to run.

#### Scenario: Developer updates a design token
- **WHEN** a developer follows the maintenance guide to change a token
- **THEN** the guide identifies the canonical source file, regeneration command,
  affected artifacts, consumer update steps and required visual/E2E tests

### Requirement: Reference source traceability [UDS-8]
The canonical initial design source SHALL be traced in OpenSpec to its official
repository URL, verified source branch and commit SHA, reference files,
deployment status, reusable components, adjustments and differences between
main, feature branches and the deployed version. Only a verified official ref
SHALL be used; an old clone or unverified branch MUST NOT be canonical.

#### Scenario: Adopting shared Menubar and Footer
- **WHEN** shared Menubar/Footer is extracted from static-page
- **THEN** the change records repository URL, source branch, commit SHA,
  reference files, deployment status and main/branch/deployed differences

#### Scenario: Unverified clone or branch
- **WHEN** a candidate source comes from an old clone or unverified branch
- **THEN** it is rejected as the canonical design source

### Requirement: Single navigation configuration and PR #12 preservation [UDS-9]
Shared Menubar, Footer and page navigation SHALL use one canonical navigation
configuration source that generates all consumer navigation. Menu additions,
removals and reorderings MUST be made once in that source and propagated via
regenerated artifacts. PR #12's relative `/maps/` and `/wills/` navigation
changes (including their tests) SHALL be preserved when implementing the
shared navigation configuration and MUST NOT be lost or reverted silently.

#### Scenario: PR #12 navigation changes adopted
- **WHEN** shared navigation configuration is implemented from the verified
  static-page baseline
- **THEN** the relative `/maps/` and `/wills/` targets from PR #12 are
  represented and tested, not overwritten by the older absolute URLs

#### Scenario: Menu item edited
- **WHEN** a developer adds, removes or reorders a menu item
- **THEN** only the canonical navigation configuration is edited and each
  consumer regenerates/updates its pinned artifacts

### Requirement: Authentication and navigation integration criteria [UDS-10]
Shared Menubar integration SHALL NOT use fake login state and MUST NOT change
authentication, session, cookie domain, DNS or Cloudflare Routes without
explicit approval. Known current issues — incomplete session hook, guest
default, Sign Out targeting Sign In, preview-domain Community/Auth URLs and
Shared Menubar/Platform sidebar compatibility — SHALL each have explicit
acceptance criteria in the implementation phase where they are addressed.

#### Scenario: Session state shown in shared Menubar
- **WHEN** shared Menubar renders for a signed-in or guest user
- **THEN** it reflects the real session from the existing auth system, with
  real sign-out and environment-correct URLs, never a fabricated state

#### Scenario: Platform sidebar compatibility
- **WHEN** shared Menubar/Footer is introduced on Platform pages using the
  dashboard sidebar
- **THEN** the approved implementation phase verifies layout compatibility,
  accessibility and navigation without a second Menubar implementation

### Requirement: Deployment source traceability [UDS-11]
Deployment-to-commit linkage SHALL distinguish directly verified evidence from
inference. A deployment linked to a commit only by timestamp and workflow
trigger MUST NOT be described as absolutely verified. Future deployment
workflows MUST record the source commit SHA in deployment metadata or another
machine-readable deploy identifier so verification and rollback can confirm the
exact deployed commit.

#### Scenario: Deployment commit verified
- **WHEN** a future preview or production deployment is inspected
- **THEN** its source commit SHA is retrievable from deployment metadata or a
  machine-readable deployment identifier and matches the workflow commit

#### Scenario: Inference-only linkage
- **WHEN** deployment metadata lacks a Git SHA
- **THEN** the documentation labels any commit linkage as inferred from
  timestamp/workflow, not direct verification

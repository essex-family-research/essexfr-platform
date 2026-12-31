# Design System Foundation

## Purpose

Define the canonical readable source, tokens, editorial layout styles,
deterministic generator, versioning/checksums, CI drift detection, consumer
pinning and human maintenance documentation for the Essex Family Research
Shared Design System.

## ADDED Requirements

### Requirement: Canonical source and repository decision [DSF-1]
The Shared Design System SHALL have one readable canonical source repository
with a documented concrete structure. A separate repository
`essexfr-family-research/essexfr-design-system` MAY be created only after owner
approval of this plan; the approved fallback is
`essexfr-platform/design-system/`. The solution MUST NOT use a monorepo, a
Cloudflare Worker, a runtime dependency between Workers or a private npm
registry requirement.

#### Scenario: Repository decision approved
- **WHEN** implementation starts after owner approval
- **THEN** the canonical source is created at the approved location with the
  documented directory structure and no new Worker or runtime dependency

#### Scenario: Repository decision not approved
- **WHEN** the separate repository is not approved
- **THEN** the same source/generator/artifact structure is implemented in the
  documented fallback without changing the design-system contract

### Requirement: Design tokens and typography [DSF-2]
The source SHALL define canonical tokens for colour, typography, spacing,
border radius and responsive breakpoints sourced from the verified static-page
baseline, using one burgundy accent and neutral palette with no new red, yellow
or decorative colours. Tokens MUST be readable source, validated for required
names/values, and emitted as readable CSS custom properties plus
machine-readable JSON.

#### Scenario: Token validation
- **WHEN** token tests run
- **THEN** required colour/typography/spacing/radius/breakpoint groups exist,
  values are valid, and the palette remains the approved neutral/burgundy set

#### Scenario: Existing baseline preserved
- **WHEN** canonical tokens are compared with the verified static-page values
- **THEN** the approved values are preserved or a documented divergence is
  recorded for later owner-approved visual migration

### Requirement: Editorial layout contract styles [DSF-3]
The design system SHALL generate shared editorial CSS implementing contract
v1: container max 1280px, side padding 22px on desktop/tablet and 16px on
mobile, breakpoints mobile ≤760px and desktop ≥1000px, and responsive maximum
widths Reading 800/752/358, Wide 1000/776/358, Full 1236/776/358 (desktop
1440/tablet 820/mobile 390). Widths MUST be responsive limits, not fixed sizes.
Current static-page CSS values remain migration baseline, not the target.

#### Scenario: Contract values generated
- **WHEN** editorial CSS is generated
- **THEN** it exposes the container, padding, breakpoint and Reading/Wide/Full
  values for all three viewport tiers without horizontal overflow rules

### Requirement: Deterministic artifact generator [DSF-4]
A simple, human-readable artifact generator SHALL produce all generated
output from the readable source. The same source inputs, version, source
reference and generator version MUST produce byte-identical output across
repeated runs and machines. Generated source artifacts MUST be readable
formatted CSS, JavaScript/TypeScript/JSON/Markdown, not minified.

#### Scenario: Repeated generation
- **WHEN** the generator runs twice from the same inputs in separate clean
  temporary directories
- **THEN** every generated file and checksum is byte-identical

#### Scenario: Human edits generator
- **WHEN** a developer changes a token or template and runs the documented
  generate command
- **THEN** output updates deterministically and the documented check/test
  commands verify the change

### Requirement: Artifact metadata and SHA-256 checksums [DSF-5]
Every generated artifact and the manifest SHALL carry the design-system
version, source reference, generator version, SHA-256 checksums and
regeneration/update instructions. The manifest MUST list every artifact with
its checksum and layout-contract version; checksums MUST match the exact
committed bytes.

#### Scenario: Manifest verification
- **WHEN** the manifest and artifacts are validated
- **THEN** every listed file exists, its SHA-256 matches the manifest, and
  version/source/generator metadata agree across artifacts and manifest

### Requirement: Versioning and release strategy [DSF-6]
The design system SHALL use explicit semantic versions and immutable release
tags. Breaking token/layout/renderer changes MUST increment major, additive
changes minor and fixes patch. Consumers SHALL pin an exact version and
checksum set, and MAY update or roll back independently through separate PRs.

#### Scenario: Consumer pin update
- **WHEN** a consumer adopts a new design-system release
- **THEN** its lock file records the exact version/source/checksums and its
  generated artifacts match that release

#### Scenario: Rollback
- **WHEN** a consumer rolls back to a previous release
- **THEN** reverting its pinned artifacts and lock file restores the previous
  valid state without changing other consumers

### Requirement: CI drift detection [DSF-7]
Canonical CI SHALL fail when generated `dist/` differs from generator output,
when artifacts/manifest are missing or invalid, or when versions mismatch.
Consumer CI SHALL fail when a generated artifact is manually edited, missing,
invalid, or mismatched against the consumer lock file, without requiring runtime
access to the design-system repository.

#### Scenario: Manual artifact edit in consumer
- **WHEN** a generated file in a consumer is edited by hand
- **THEN** consumer CI fails with the file and checksum mismatch

#### Scenario: Stale canonical dist
- **WHEN** canonical source changes without regenerating committed artifacts
- **THEN** canonical CI fails and reports the drift

### Requirement: Consumer integration and independent lifecycle [DSF-8]
Consumer repositories SHALL check in pinned generated artifacts under a
generated directory plus a lock/manifest file and local verification script.
Consumer code MUST NOT edit generated files manually. Each consumer MUST remain
able to build, test, deploy and roll back independently with no runtime
dependency on the design system. Phase 1 MUST NOT wire generated UI into
website pages or change visual output.

#### Scenario: Consumer builds independently
- **WHEN** a consumer builds after adopting a pinned artifact set
- **THEN** its existing typecheck, test and build commands succeed using only
  its repository content and no design-system runtime service

#### Scenario: Phase 1 no UI change
- **WHEN** Phase 1 consumer PRs are reviewed
- **THEN** they add pins/checks/docs only and no website page renders newly
  generated UI or changes visual appearance

### Requirement: Human Maintenance Guide [DSF-9]
The canonical repository SHALL include a mandatory Human Maintenance Guide
naming source files, update steps and tests for changing colours, fonts,
container size, Reading/Wide/Full widths, menu items, Footer, icons, Jodit
ribbon buttons, editor commands, editorial blocks, validation, E2E tests,
approved visual baselines, and building/deploying/rolling back each Worker. It
MUST describe only implemented behaviour as delivered and mark later-phase
procedures honestly as pending.

#### Scenario: Developer follows guide
- **WHEN** a developer performs a documented Phase 1 maintenance task
- **THEN** the guide identifies the exact source file, command and tests, and
  the documented command works as written

### Requirement: Engineering Standards publication and pins [DSF-10]
The canonical source SHALL publish the approved Engineering Standards document
and version manifest as generated read-only artifacts with SHA-256 checksums.
All four repositories SHALL reference the same pinned standards version from
`AGENTS.md`, OpenSpec configuration, developer documentation and CI; CI MUST
fail on missing/stale pins. No repository may maintain an independently edited
copy.

#### Scenario: Standards pin mismatch
- **WHEN** a repository's standards pin or generated copy does not match the
  canonical manifest
- **THEN** its CI fails with a clear version/checksum diagnostic

### Requirement: Security and dependency boundaries [DSF-11]
Phase 1 MUST NOT add runtime dependencies, a framework, a Cloudflare Worker,
secrets in artifacts/fixtures/docs, or changes to authentication, database,
DNS, routing or production deployment. Shared renderers MUST escape session,
label and URL inputs. Formatting/lint/build tooling dependencies MUST be
minimal and licence-recorded.

#### Scenario: Unsafe input rendered
- **WHEN** a shared renderer receives session/label text containing HTML
  metacharacters
- **THEN** the output escapes it and no script or attribute injection occurs

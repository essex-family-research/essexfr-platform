# Engineering Standards

## Purpose

Define the durable, versioned engineering quality standard for every Essex
Family Research repository so code stays readable, maintainable, secure,
measurably performant and editable by humans over many years.

## ADDED Requirements

### Requirement: Versioned single source of standards [ES-1]
The ecosystem SHALL maintain one canonical Engineering Standards document with
an explicit semantic version and machine-readable metadata in the master
OpenSpec repository. The four repositories (`static-page`, `collections`,
`essexfr-platform`, `editorial-studio`) MUST reference one pinned standards
version and SHALL NOT maintain independent diverging copies. When the Shared
Design System is established, the canonical ownership location SHALL be
evaluated and recorded.

#### Scenario: Consumer references the canonical version
- **WHEN** a repository adopts the Engineering Standards
- **THEN** its `AGENTS.md`, OpenSpec configuration, developer documentation and
  CI configuration reference the same canonical version identifier

#### Scenario: Standards change
- **WHEN** a standards requirement is changed
- **THEN** the version is incremented and the change is reviewed through
  OpenSpec and owner approval before consumers update their pinned version

### Requirement: Standards governance and references [ES-2]
The Engineering Standards SHALL be referenced from `AGENTS.md`, OpenSpec
configuration, developer documentation and CI quality gates in every
repository. CI MUST fail when the pinned standards version is missing or
mismatched, and MUST prevent new violations of enabled rules.

#### Scenario: Missing or stale standards pin
- **WHEN** a repository removes its standards pin or pins a version that does
  not match the canonical manifest
- **THEN** its CI quality gate fails with a clear diagnostic

#### Scenario: New violation introduced
- **WHEN** a pull request introduces a formatting or lint violation covered by
  the enabled standard
- **THEN** CI fails and blocks merge until the violation is fixed

### Requirement: Readable source code over compact source [ES-3]
Readable Source Code — Optimized Production Build: source MUST be human-readable
— one CSS declaration per line, readable TypeScript/JavaScript/Astro/SQL, clear
names, explicit errors, no dead code, unused imports, hidden side effects,
circular dependencies or excessive nesting. Source CSS MUST NOT be committed
minified or compressed; minification and bundle optimisation SHALL occur only
in production builds.

#### Scenario: Minified source CSS found
- **WHEN** a repository contains committed source CSS written as compressed
  one-line rules
- **THEN** it is classified as a formatting/maintainability violation and
  scheduled in a formatting-only PR

#### Scenario: Production build output
- **WHEN** a repository builds for production
- **THEN** its build tooling may minify CSS and JavaScript without changing
  the readable source files

### Requirement: Simple architecture and minimal abstraction [ES-4]
Solutions SHALL prefer simple, stable, maintainable designs (KISS, DRY, YAGNI,
separation of concerns) and MUST NOT add abstractions, wrappers, adapters,
custom frameworks or design patterns without demonstrated need. Existing
platform capabilities (Astro, Jodit, TypeScript, Cloudflare, browser APIs) MUST
be reused before writing custom replacements or adding dependencies. Modules
SHALL have clear responsibility boundaries without mechanical over-splitting.

#### Scenario: New abstraction proposed
- **WHEN** a change introduces a wrapper, adapter or framework layer
- **THEN** the proposal states the concrete problem it solves and why native
  or existing project solutions are insufficient

### Requirement: CSS maintainability and design-token use [ES-5]
CSS MUST keep readable formatting, semantic class names, responsibility-based
sections and shared CSS custom properties for shared colours, typography,
spacing, container/reading/wide/full widths, radii and shadows. Arbitrary
`!important`, overly complex selectors and unnecessary inline CSS MUST be
avoided. Projects MUST NOT migrate CSS frameworks for restructuring or
hand-copy/duplicate shared design-system CSS outside generated, checksummed
design-system artifacts.

#### Scenario: Shared colour changed
- **WHEN** a shared palette value changes in the canonical design system
- **THEN** consumers receive it through generated artifacts rather than
  hand-edited duplicated values

### Requirement: Formatting, linting and editor configuration [ES-6]
Each repository SHALL store non-duplicated formatting and lint configuration
appropriate to its stack (Prettier, Stylelint, ESLint or existing tooling,
EditorConfig, suitable TypeScript strictness) and compatible with common
editors. Formatting-only changes MUST be separate from functional PRs. Legacy
violations MUST be classified and recorded, and NOT hidden by disabling lint
rules repo-wide.

#### Scenario: Legacy lint debt
- **WHEN** a repository has pre-existing lint findings
- **THEN** the findings are recorded with severity classification and handled
  in small follow-up PRs while CI prevents new violations

#### Scenario: Feature PR contains formatting churn
- **WHEN** a functional PR mixes repository-wide reformatting with behaviour
  changes
- **THEN** it is rejected or split so the formatting change is reviewable in
  isolation

### Requirement: TypeScript and JavaScript reliability [ES-7]
TypeScript SHALL use explicit types and strict settings where supported.
Code MUST avoid unnecessary `any` and type assertions that mask errors, MUST
validate untrusted input at API boundaries, MUST use explicit async/await and
intentional error handling (no swallowed empty catches), and MUST remove event
listeners and resources when no longer used. Browser-native and platform-native
APIs SHALL be preferred where adequate.

#### Scenario: Untrusted request payload
- **WHEN** a Worker receives input from an API boundary
- **THEN** the input is validated before use and invalid input returns an
  explicit error rather than being silently coerced

### Requirement: Performance measured before optimisation [ES-8]
Each repository SHALL establish an appropriate performance baseline before
optimisation, selected from Worker bundle size, HTML/CSS/JS transfer size,
Worker CPU time, network request count, rendering/Core Web Vitals, database
query count/performance, editor initialisation time and editor interaction
latency. Claims of performance improvement MUST include Before/After evidence
for the relevant metric(s). Optimisation MUST NOT trade away readability for
unproven negligible gains.

#### Scenario: Performance improvement claimed
- **WHEN** a change claims a performance improvement
- **THEN** the PR reports the measured baseline, the measured result and the
  measurement method

#### Scenario: Optimisation without measurement
- **WHEN** a change has no Before/After metric for a performance claim
- **THEN** the claim is not accepted as verified improvement

### Requirement: Dependency management [ES-9]
Every new dependency MUST be justified by the problem it solves, existing
project/native alternatives considered, bundle size, security, licence,
maintenance status, Cloudflare compatibility and current/long-term cost.
Dependencies SHALL be minimal, paid services require explicit owner approval,
and licence entries MUST be recorded in each repository's third-party notices.
A dependency MUST NOT be added for a capability easily solved with existing
HTML, CSS or TypeScript.

#### Scenario: New library proposed
- **WHEN** a change adds a new library
- **THEN** the PR records the justification, considered alternatives and the
  licence notice entry before merge

### Requirement: Security and reliability boundaries preserved [ES-10]
Engineering changes MUST preserve authentication, authorisation, input
validation, HTML sanitisation, SQL safety, privacy boundaries, audit
requirements, rate limiting and document schema validation. Secrets MUST NOT
appear in source code, generated artifacts, test fixtures or documentation.
Schema changes MUST define backward compatibility and a rollback strategy.

#### Scenario: Refactor touching validation
- **WHEN** a refactor modifies a validation, persistence or authorisation path
- **THEN** regression tests prove the security boundary behaviour is unchanged

### Requirement: Technical debt control [ES-11]
Technical debt SHALL be classified as functional, security, performance,
maintainability or formatting-only, with immediate versus deferred treatment,
and recorded in OpenSpec or a repository backlog. Pull requests MUST NOT expand
scope into repo-wide refactoring; refactors MUST state a goal and include
regression tests. Existing debt MUST NOT become an unnecessary blocker for
Writing/Editor phases unless it is a functional, security or release-blocking
defect.

#### Scenario: Debt discovered during a feature
- **WHEN** a developer finds unrelated legacy debt while implementing a small
  feature
- **THEN** the debt is recorded in the backlog instead of being bundled into
  the feature PR

### Requirement: Human-maintainable documentation [ES-12]
Documentation MUST explain architecture, setup, build/test/deploy/rollback,
design-system/menubar/footer/icon/editor updates, schema, API contracts,
migrations and key decisions. Comments SHALL explain why; docs MUST update with
implementation and NOT describe unimplemented features as delivered. A Human
Maintenance Guide SHALL cover the approved maintenance tasks with source files,
steps and tests.

#### Scenario: Maintenance guide task performed
- **WHEN** a developer follows one of the guide's procedures
- **THEN** the guide names the source file(s), update procedure and test
  command needed, and the documented command works as written

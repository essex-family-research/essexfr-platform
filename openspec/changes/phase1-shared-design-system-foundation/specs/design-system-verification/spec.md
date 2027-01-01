# Design System Verification

## Purpose

Define the mandatory Phase 1 tests, CI quality gates and Independent QA
verification that prove the Shared Design System foundation is deterministic,
versioned, checksum-verified, drift-detected, safe and independently consumable.

## ADDED Requirements

### Requirement: Required Phase 1 test matrix [DSV-1]
Phase 1 SHALL include automated tests for design token validation,
deterministic artifact generation, version validation, SHA-256 checksum
validation, drift detection, SVG icon validity, editorial CSS validity,
responsive width contract values, consumer integration, independent build and
rollback compatibility. Menubar/Footer parity and safe rendering MUST also be
covered. Tests MUST exercise the real generated artifacts and check scripts,
not reimplementations.

#### Scenario: Required test coverage
- **WHEN** Phase 1 test suite runs
- **THEN** every required test area exists and passes against the real
  source/generator/artifacts/lock-file workflow

#### Scenario: Negative validation
- **WHEN** tests tamper with an artifact, checksum, version or lock file
- **THEN** validation/drift checks fail as expected

### Requirement: Independent build and consumer integration tests [DSV-2]
Tests SHALL prove each consumer can verify and build with its pinned generated
artifacts and local check script without runtime access to the design-system
repository, and that a rollback to a previous pinned artifact set remains
valid. Consumer tests MUST NOT require a design-system service or network call.

#### Scenario: Consumer build without design-system repo
- **WHEN** a consumer test/build runs from its repository content only
- **THEN** artifact verification and the consumer build succeed independently

#### Scenario: Rollback compatibility
- **WHEN** a consumer fixture is reverted to a previous valid lock/artifact set
- **THEN** verification succeeds and the independent build remains valid

### Requirement: Quality gates and no test weakening [DSV-3]
Phase 1 CI SHALL run the relevant formatting check, lint, typecheck (where
applicable), unit/validation tests, generator drift check, canonical build and
consumer independent checks. Required tests MUST NOT be deleted, skipped,
disabled, weakened or mocked to hide integration failures, and timeouts MUST
NOT be increased to hide performance defects.

#### Scenario: Drift or failing test
- **WHEN** a required check fails
- **THEN** CI blocks merge until the root cause is fixed and the failing,
  related and full required suites pass

#### Scenario: Weakened test detected
- **WHEN** a required test is skipped or its assertion loosened without cause
- **THEN** the gate fails and the change is rejected

### Requirement: Independent QA and owner approval [DSV-4]
Independent QA by an agent separate from the implementer SHALL verify the exact
final PR head SHA of each Phase 1 repository and include readability,
architecture simplicity, dependency use, CSS/JS readability, security,
determinism, checksum/version/drift correctness and test quality. Nothing may
be merged or deployed to production without explicit owner approval; Phase 1
MUST NOT change authentication, database, DNS, routing or production
deployment.

#### Scenario: Phase 1 completion
- **WHEN** Phase 1 implementation is proposed as complete
- **THEN** Independent QA reports PASS on the exact final head SHAs and owner
  approval is recorded before merge

#### Scenario: Code changed after QA
- **WHEN** a commit is added after Independent QA
- **THEN** gates and Independent QA rerun on the new final SHA

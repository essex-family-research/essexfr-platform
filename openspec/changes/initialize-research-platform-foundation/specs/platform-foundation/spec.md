# Platform foundation

## ADDED Requirements

### Requirement: Runnable foundation in both repositories
Each repository SHALL build, typecheck, and test from a clean checkout
with pnpm, and SHALL expose a preview Worker shell with `/health` and a
noindex `/` page.

#### Scenario: Clean checkout gates
- **WHEN** CI runs on a pull request into `main`
- **THEN** install (frozen lockfile), typecheck, unit tests, and build
  all pass without any secret

### Requirement: Preview-only deployment
Merging into `main` SHALL deploy only the preview Worker on workers.dev.
No workflow or config SHALL reference a production route or custom domain.

#### Scenario: Merge deploys preview
- **WHEN** Michael merges a PR into `main`
- **THEN** preview-deploy runs, deploys `<repo>-preview`, and smoke-tests
  `/health` with HTTP 200

#### Scenario: No production surface
- **WHEN** the repository is inspected
- **THEN** `wrangler.preview.jsonc` contains no routes/custom domains and
  no production deploy workflow exists

### Requirement: Cross-check fixes recorded
The Master OpenSpec SHALL record the five MEDIUM fixes from independent
cross-check: minimum threat model, public/private media split, Neon egress
+ media-gateway cost lines, write/deploy blocker register, and the
security test matrix plus licence audit, each owned by a named later change.

#### Scenario: Later change inherits requirements
- **WHEN** a later Phase 1 change is proposed
- **THEN** it references the threat-model row, media group, cost line,
  blocker, and test-matrix rows it implements

### Requirement: Licence inventory
Each repository SHALL maintain `THIRD_PARTY_NOTICES.md` listing direct
dependencies with purpose and licence, regenerated on dependency changes.

#### Scenario: Dependency added
- **WHEN** a dependency is added or upgraded
- **THEN** the notices file and lockfile are updated in the same PR

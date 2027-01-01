# Proposal — Phase 1: Shared Design System Foundation

Status: Phase 1 implemented on feature-branch PRs under owner authorization;
see `tasks.md` for verification status. Owner merge approval and the immutable
release tag remain pending. The original planning turn authorized this
proposal, design, specifications, repository / generator / versioning / CI /
consumer-integration strategies, test matrix, acceptance criteria and rollback
strategy; no merge, production deploy, UI adoption, schema, auth, DNS or
routing change is included.

Baseline: Phase 0 merged into `essexfr-platform` `main`
(`929263c88baf6fdaeee4b61ac6b5aaf1305e1fd0`, PR #36); its approved specs and
design in `openspec/changes/unified-design-system-engineering-standards/` are
the governing source of requirements. Official design reference remains
`https://github.com/essex-family-research/static-page.git` at `origin/main`
`aeb0e311a3691b4e5d02a67fd65e62eabe8a406c` (with PR #12 navigation changes
recorded separately and preserved).

## Why

Phase 0 defined the architecture and standards but produced no implementation.
Writing/Editor phases, Shared Menubar/Footer adoption and cross-application
visual consistency all depend on one readable, versioned, deterministic design
system source with generated artifacts and CI drift detection. Phase 1 builds
that foundation from the verified static-page design (tokens, typography, shell
and editorial primitives, Menubar v11, Footer) instead of redesigning it,
without changing any website UI yet.

## What Changes

- Establish the **Shared Design System canonical source foundation** using
  **Generated Artifacts + Version Check**: readable source for design tokens,
  typography, colour, spacing, radius, responsive breakpoints, Editorial Layout
  Contract v1, shared editorial CSS primitives, SVG icon registry, single
  navigation configuration, shared Menubar/Footer renderers/CSS/behaviour, thin
  Astro and Worker SSR adapters, deterministic generator, manifest,
  versioning, SHA-256 checksums, CI drift detection and Human Maintenance
  Guide.
- **Evaluate and present a concrete plan for a separate official repository
  `essexfr-family-research/essexfr-design-system`** (source + generator + tests
  + committed generated `dist/` + docs + CI, no Worker, no runtime dependency,
  no monorepo, no private npm registry). No repository is created until the
  owner approves this plan; Phase 0 D2's location
  (`essexfr-platform/design-system/`) is the documented fallback if a separate
  repository is not approved.
- Seed tokens, typography, palette, spacing, radii, breakpoints and editorial
  primitives from the verified static-page baseline; keep Editorial Layout
  Contract targets 800/1000/1236 – 752/776/776 – 358, container 1280, padding
  22/22/16. Current static-page CSS values remain migration baseline, not the
  target.
- Prepare shared Menubar v11 and Footer renderers, shared navigation
  configuration (seeded from static-page v11 with PR #12 relative `/maps/`
  `/wills/` changes preserved), shared CSS/icons and thin Astro/Worker SSR
  adapters for Phase 2 adoption. No competing Menubar/Footer is designed and
  no website UI changes occur in Phase 1.
- Integrate generated artifacts into consumer repositories through pinned
  generated directories plus lock/manifest files and local CI drift checks
  (no UI wiring/visual change). `static-page`, `collections` and
  `essexfr-platform` receive UI artifacts/checks; `editorial-studio` receives
  the Engineering Standards reference/pin and check (no UI artifacts).
- Establish deterministic generation, version/checksum validation, consumer
  pinning/update/rollback workflow, test matrix, CI gates and Independent QA
  requirements.
- Explicit non-goals: no Jodit advanced tools, no database migration, no
  authentication/session/cookie/DNS/routing change, no production deploy, no
  merge without owner approval, no Learning/Mysteries content changes, no
  Cloudflare Worker for the design system, no runtime dependency between
  Workers.

## Capabilities

### New Capabilities

- `design-system-foundation`: canonical readable source/repository layout,
  design tokens (typography, colour, spacing, radius, breakpoints),
  Editorial Layout Contract styles, deterministic artifact generator,
  versioning, source/version metadata, SHA-256 checksums, manifest, CI drift
  detection, consumer pin/update/rollback workflow and Human Maintenance Guide.
- `shared-design-system-icons`: shared SVG icon registry schema, validation,
  rendering helper and initial icon set with consistent size/stroke/accessibility
  rules and no Unicode/emoji substitutes.
- `shared-navigation-chrome`: one shared navigation configuration, shared
  Menubar v11 and Footer renderers/CSS/behaviour, thin Astro and Worker SSR
  adapters, reuse of static-page v11/Footer, PR #12 navigation preservation,
  auth/session input boundary without fake login, and no Phase 1 UI change.
- `design-system-verification`: mandatory Phase 1 verification — token,
  deterministic generation, version, checksum, drift, SVG icon, editorial CSS,
  responsive layout contract, consumer integration, independent build, rollback
  compatibility and Menubar/Footer parity tests plus quality gates and
  Independent QA on the exact final PR head SHA.

### Modified Capabilities

None. Phase 1 implements foundation capabilities; it does not change the
approved Phase 0 capability requirements.

## Impact

- Planning only in this change: `essexfr-platform`
  `openspec/changes/phase1-shared-design-system-foundation/`.
- After owner approval, implementation creates the canonical design-system
  repository (recommended `essexfr-design-system`) or documented fallback, plus
  separate small PRs in `static-page`, `collections`, `essexfr-platform` and
  `editorial-studio` for generated artifact pins, lock files and CI checks.
- No website UI, content, authentication, database, DNS, routing or
  Worker runtime/deployment model changes in Phase 1; each repository remains
  independently buildable, testable, deployable and rollbackable.

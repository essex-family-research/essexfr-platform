# Proposal — Phase 0: Unified Design System & Engineering Standards

Status: Phase 0 planning only — specifications, architecture, plan and acceptance
criteria. No implementation, UI change, source refactor, migration, routing
change, merge or deploy is authorised by this change.

## Why

The Essex Family Research ecosystem has grown across four independent
repositories (`static-page`, `collections`, `essexfr-platform`,
`editorial-studio`) with duplicated token layers, three separate menubar
implementations, divergent CSS tooling and a Writing/Editor whose 98-control
Word-style ribbon currently contains 60 placeholder controls while its
persistence schema supports only a small subset of the required formatting and
document blocks. The approved corrective documents (Unified Design System,
Editorial Layout Contract, Shared Menubar/Footer, Technical Standards, Icon
System and E2E Quality Gates) require one durable, versioned standard for
design, editorial layout and engineering quality before any editor feature
phases are built.

This Phase 0 change consolidates every requirement and correction into one
governing OpenSpec change. It records the decisions, conflict resolutions,
dependency graph, phased delivery plan, PR plan, risks and acceptance criteria
so that later changes across all repositories share one source of truth and
each Worker can still build, deploy and roll back independently.

## What Changes

- Verify and record the official `static-page` reference source (repository
  URL, branch, commit SHA, reference files, Cloudflare preview deployment
  status, reusable components, adjustments and main/branch/deployed
  differences) before treating its Menubar/Footer/tokens/layout as canonical.
- Establish versioned **Engineering Standards** for all four repositories,
  referenced from each `AGENTS.md`, `openspec/config.yaml`, developer
  documentation and CI quality gates; no four independently maintained copies.
- Establish the **Shared Design System** contract using **Generated Artifacts +
  Version Check** (no monorepo, no private package registry required, no
  runtime dependency between Workers): readable source, design tokens,
  Editorial Layout Contract, shared Menubar/Footer, navigation configuration,
  SVG icon registry, shared component styles, responsive rules, generator,
  version metadata, source reference, SHA-256 checksums, CI drift detection
  and Human Maintenance Guide.
- Adopt static-page's Menubar/Footer — leveraging the in-flight Menubar v11 —
  as the initial canonical design. One official source; thin Astro and Worker
  SSR adapters; applied to every user-facing page except Admin/internal
  administration.
- Freeze **Editorial Layout Contract v1**: desktop container 1280px with 22px
  side padding (16px mobile); Reading/Wide/Full widths 800/1000/1236 (desktop
  1440), 752/776/776 (tablet 820), 358/358/358 (mobile 390). Applied to
  Learning, Mysteries, Writing/Editor, Article Preview and Platform Article
  Reader. Writing/Editor stops imitating A4 paper. No Learning/Mysteries content
  changes and no content pipeline from Platform into static-page.
- Define **Writing/Editor architecture and phased roadmap** (Phases 3–10):
  keep Jodit, prefer native commands/plugins, refactor incrementally by
  responsibility with regression tests, give every ribbon control an ID, icon,
  command, state, accessible name and test criterion, keep Platform-only
  publishing scope and preserve all security/validation boundaries.
- Define **Quality Gates** for every phase and full regression: formatting,
  lint, typecheck, unit/integration/E2E/visual/a11y/security tests, production
  build and Independent QA on the exact final PR head SHA of each repository.
- Record **formatting/tooling baseline plans** and a technical-debt
  classification (functional, security, performance, maintainability,
  formatting-only) with separate small PRs; existing 452 Stylelint findings are
  not a Phase 0 blocker and must not be hidden by repo-wide rule disabling.
- Establish **performance baselines** per repository and a **Human Maintenance
  Guide** deliverable plan covering the 14 required maintenance tasks.
- Record verified vs inferred deployment traceability (Cloudflare version
  linked to `main` `aeb0e31` by timestamp/workflow, not by Git SHA in metadata)
  and propose future source-commit-SHA deployment metadata.
- Define explicit Phase 2 acceptance criteria for Authentication & Navigation
  issues (session hook, guest default, real Sign Out, environment URLs,
  Platform sidebar compatibility) with no fake login and no auth/DNS/routing
  change without approval.
- Guarantee Independent QA after every implementation phase; Phase 10 depends
  on all mandatory approved phases (0–8); Phase 9 AI Tools are optional and do
  not block manual research features.
- No new repository, no UI edits, no refactors, no database migration, no auth,
  DNS or routing change, no PR merge and no production deploy in Phase 0.

## Capabilities

### New Capabilities

- `engineering-standards`: durable versioned engineering rules for code quality,
  CSS readability, formatting/lint tooling, TypeScript, performance
  measurement, dependency management, documentation, security and technical
  debt control across all four repositories.
- `unified-design-system`: versioned generated-artifact design system with
  single-source tokens, shared Menubar/Footer/navigation, SVG icon registry,
  component styles, checksums, drift detection and independent per-Worker
  build/deploy/rollback.
- `editorial-layout-contract`: versioned responsive article container,
  Reading/Wide/Full widths and padding shared by Learning, Mysteries,
  Writing/Editor, Article Preview and Platform Article Reader.
- `writing-editor`: Platform-only publishing scope, Jodit-based architecture,
  incremental modular refactor, complete control/icon inventory, persistence
  and security boundaries, and phased roadmap through collaboration, publishing
  and separately-approved AI tools.
- `quality-gates`: mandatory per-phase and full-regression verification
  including icon checks, functional E2E, visual regression, accessibility,
  security regression, production build and Independent QA.

### Modified Capabilities

None. The delivered V50-04 `write-editor-v3` change remains the historical
baseline; this Phase 0 change records superseding requirements for future
phases without reopening or modifying its archived implementation.

## Impact

- Documentation and OpenSpec only in this change: platform
  `openspec/changes/unified-design-system-engineering-standards/`.
- Future implementation phases touch `essexfr-platform`, `static-page`,
  `collections` and `editorial-studio` through separate, independently
  rollbackable PRs and (for static-page/collections UI or design-system
  adoption) separate OpenSpec changes with owner approval.
- Existing platform content, Learning/Mysteries content, authentication, API
  contracts, database schema, DNS, routing and all Worker deployment models
  remain unchanged in Phase 0.
- Conflict resolution rule: where older requirements conflict with the latest
  corrections (Unified Design System, Shared Design System/Generated Artifacts,
  Editorial Layout Contract, Engineering Standards, Icon System/E2E Quality
  Gates), the latest correction governs. Explicit resolutions are recorded in
  `design.md`.

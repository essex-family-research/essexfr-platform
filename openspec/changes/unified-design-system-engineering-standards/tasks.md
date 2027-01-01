# Tasks — Phase 0: Unified Design System & Engineering Standards

Phase 0 is documentation/specification only. No implementation, UI, code
refactor, schema/migration, auth/DNS/routing change, repository creation,
merge or deployment is tracked here; those belong to later phases and changes.

## 1. Change proposal and scope

- [x] 1.1 Create the Phase 0 OpenSpec change in `essexfr-platform` with proposal covering why, consolidated changes, five capabilities and impact; verify `proposal.md` exists and lists no code implementation.
- [x] 1.2 Record conflict-resolution decisions in `design.md` (latest corrections govern; V50-04 historical baseline; Phase 9 AI optional/separately approved; generated artifacts chosen; Menubar v11 basis; palette/layout divergences deferred with approval; verified static-page source and Platform sidebar coexistence); verify decisions D1–D12 are present.

## 2. Capability specifications

- [x] 2.1 Write `specs/engineering-standards/spec.md` with versioned single-source governance, references in AGENTS/OpenSpec/docs/CI, readability, CSS, tooling, TypeScript, performance, dependency, security, technical-debt and human-maintenance requirements; verify every requirement has at least one WHEN/THEN scenario.
- [x] 2.2 Write `specs/unified-design-system/spec.md` with Generated Artifacts + Version Check, non-hand-edited artifacts, versioning/independent lifecycle, shared Menubar/Footer, SVG icon registry, shared component styles and maintenance guide; verify every requirement has at least one WHEN/THEN scenario.
- [x] 2.3 Write `specs/editorial-layout-contract/spec.md` with exact dimensions/padding table, shared surfaces, Writing/Editor workspace/modes/no-A4, content boundaries and responsive/accessibility rules; verify every requirement has at least one WHEN/THEN scenario.
- [x] 2.4 Write `specs/writing-editor/spec.md` with Platform-only scope, Jodit incremental architecture, complete ribbon/control/icon registry, accurate interaction states, persistence/schema/security and phased roadmap; verify every requirement has at least one WHEN/THEN scenario.
- [x] 2.5 Write `specs/quality-gates/spec.md` with per-phase/full-regression gates, ribbon/icon E2E, functional E2E, visual regression/cross-app consistency, accessibility/security, Independent QA on exact final SHA, no test weakening and Definition of Done; verify every requirement has at least one WHEN/THEN scenario.

## 3. Architecture, plan and risks

- [x] 3.1 Document design decisions (canonical standards location/pins, design-system source/generator/artifacts/checksums, Menubar/Footer/nav adapters, layout contract v1 and breakpoints, icon registry, editor phased roadmap, per-repo tooling, performance baselines, Human Maintenance Guide) in `design.md`; verify decisions are implementable without creating a new repository or runtime Worker dependency.
- [x] 3.2 Document dependency graph across Phases 0–10 plus parallel non-blocking formatting/technical-debt work; verify graph covers every approved phase and records dependencies.
- [x] 3.3 Document PR plan with per-repo scope, dependencies, gates and rollback; verify each PR is independently buildable/deployable/rollbackable and preview-only.
- [x] 3.4 Document Phase 0 acceptance criteria and risks/trade-offs with mitigations; verify acceptance criteria include documentation-only boundary and owner review before Phase 1.

## 4. Static-page reference verification

- [x] 4.1 Verify static-page remote URL and fetch latest refs with `git fetch origin --prune` without checkout, merge, reset or overwriting local uncommitted work; verify remote matches `https://github.com/essex-family-research/static-page.git` and local worktrees stay untouched.
- [x] 4.2 Compare `origin/main`, `origin/feat/menubar-v11`, PR #12 branch and deployed version; verify canonical source is `origin/main` `aeb0e311a3691b4e5d02a67fd65e62eabe8a406c` and record main/branch/deployed differences in `design.md`.
- [x] 4.3 Check Cloudflare Worker deployments via API; verify `static-page-preview` version 29 (`1cc12983-134f-4700-a35b-f7bb1d0718fe`, deployment `e95a428b-509f-48a5-92ba-e5ec8d91c411`, created 19:19:36Z) and no production static-page Worker exists; record direct metadata vs inferred commit linkage separately and propose future source-SHA deployment mechanism in `design.md`.
- [x] 4.4 Read Menubar, Footer/Base layout, global CSS tokens/typography, Learning layout, Mysteries layout, 21 Learning articles data and tooling at `origin/main`; record reference files, reusable components and required adjustments in `design.md`.
- [x] 4.5 Compare verified static-page actuals with Editorial Layout Contract and Engineering Standards; update `design.md`/spec references and conflict resolutions (layout gaps, Menubar embedded CSS/tooling gap, token/font/shadow divergence, session/preview URL adaptation, Platform sidebar coexistence); verify OpenSpec validates strictly.

## 5. Final Phase 0 confirmations and pre-PR checks

- [x] 5.1 Confirm design source baseline (`origin/main` `aeb0e31`), Menubar v11/Footer reuse, PR #12 navigation-change preservation, verified-vs-inferred deployment traceability plus future source-SHA mechanism, full shared Menubar/Footer page list, Authentication & Navigation acceptance criteria, current-vs-target layout distinction, Engineering Standards principles, Independent QA per phase, Phase 10 dependency on all mandatory phases and optional non-blocking Phase 9 AI; verify all are recorded in specs/design.
- [x] 5.2 Run `openspec validate unified-design-system-engineering-standards --strict`, inspect `git status` and `git diff`/file list; verify only Phase 0 OpenSpec change files exist and no implementation change is present.
- [x] 5.3 Run an Independent Documentation Review by a separate agent covering requirement completeness, cross-spec contradictions, source traceability, design-system architecture, shared Menubar/Footer, Editorial Layout Contract, Engineering Standards, Writing/Editor scope, dependency graph, acceptance criteria, security boundaries, versioning/rollback and quality gates; verify any findings are resolved or recorded.
- [x] 5.4 Resolve Independent Documentation Review nits (ES-5 generated-artifact wording, Phase 9 graph placement, requirement ID ordering, deployment inference qualifiers) and verify independent re-review PASS.

## 6. Validation and handoff

- [x] 6.1 Re-run `openspec validate unified-design-system-engineering-standards --strict` after review fixes; verify it passes with no errors.
- [x] 6.2 Verify the change branch contains only files under `openspec/changes/unified-design-system-engineering-standards/` (no implementation, config, UI, schema or migration edits); verify with `git status --short` and `git diff --stat origin/main`.
- [x] 6.3 Commit Phase 0 docs, push branch `docs/phase0-unified-design-system`, open a documentation Pull Request for review, and present proposal, dependency graph, acceptance criteria, PR plan, risks and Independent Documentation Review result to the owner; verify no merge/deploy is performed before owner approval.

## Workflow follow-up

- Owner reviews and approves Phase 0 documents before Phase 1 begins.
- After approval, archive this change when the project's review requirements are satisfied; do not archive before owner approval.
- Phase 1+ work is delivered through separate OpenSpec changes/PRs per repository; static-page and collections UI/design-system changes require their own OpenSpec change and owner approval.
- Earlier "Phần I–V" detailed control specifications must be supplied or captured before Phase 3–8 implementation without contradicting this Phase 0 contract.

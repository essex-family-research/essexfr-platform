# Establish research database — topology decision and contract

## Why

Michael proposed three Neon Projects from day one (`essexfr-public`,
`essexfr-community`, `essexfr-editorial`) on Neon Free, modular monolith,
two repositories, R2 media, standard PostgreSQL for a later Hetzner
Docker/Dokploy self-host exit. He asked for the proposal to be checked under
Workflow v3: adopt it if sound; if only conditionally sound or unsound,
replace it with the correct design, apply that to OpenSpec, and state what
was rejected and why. No real database may be created yet.

GPT-6 Sol evaluated independently (2026-12-25); DeepSeek V4 Pro cross-checked
independently: **PASS WITH FIXES** (5 MEDIUM, 4 LOW, no CRITICAL/HIGH). The
coordinator re-verified the Neon Free limits against the official Neon docs
on 2026-12-25/26 (see design.md); two cross-check findings (F1, F9) were
resolved against those docs in Sol's favour — the statements in question are
verified, not assumptions.

## Decision

**NOT OK as proposed. Adopt option C:** one Neon project in Phase 1, one
PostgreSQL database, schemas per module (`identity`, `editorial`,
`publishing`, `public_read`, `audit`), a public read-model projection and an
inert transactional outbox in the same database, with measured thresholds and
a written split procedure. The first future split, when measurements justify
it, is the public read model into its own project (option D); editorial and
identity stay together until a real need separates them. Three projects
(option A) remain a possible end state, reached by measurement — not a
starting topology.

What is rejected, and why, is listed point by point in design.md §2. In
short: three projects are three transaction domains; Phase 1 (public blog,
owner-only Personal Wall, Muse submitting PRIVATE DRAFT/PENDING_REVIEW) has
no community workload yet, so the split buys quota that cannot be pooled and
pays for it with cross-project sync, duplicated identity/taxonomy/citations,
eventual-consistency revocation windows, and three sets of
migrations/secrets/backup/monitoring. "Split when a real need arises"
contradicts splitting on day one. "Automatic backup" does not exist on Neon
Free.

## What changes

- This change records the decision, the verified Neon Free limits with
  sources, the schema/module boundaries, source-of-truth rules, the
  projection/outbox contract, revocation rules, role/connection discipline,
  measurable split thresholds, the Free-tier backup/monitoring plan, the
  self-host exit conditions, and acceptance scenarios.
- `docs/architecture.md` summarises the topology and points here; README
  status is updated. Master OpenSpec stays in `essexfr-platform`;
  `editorial-studio` remains the single owner of schema/migrations and is not
  edited by this change (no second source of requirements).
- Implementation tasks (provisioning, migrations, roles, backup job) are
  listed in tasks.md as gated future work. This PR creates no Neon project,
  account, bucket, secret, or paid service.

## Non-goals

- No Neon/R2 resource creation, no database code or migration in this PR.
- No social/community tables, public signup, queue/dispatcher, webhook
  consumer, or R2 HTML snapshot in Phase 1.
- No production route, DNS, or paid tier. Provisioning the one Phase 1 Neon
  project still needs Michael's explicit approval at implementation time
  (blocker B7 from the foundation change).
- No merge without Michael's approval; preview deploy runs only after he
  merges.

## Impact

- Affected: `essexfr-platform` documentation/OpenSpec only.
- `editorial-studio`, the existing site (essexfr.org), and static-page
  preview are untouched.

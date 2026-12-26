# Establish research database — topology decision and contract

## Why

Michael proposed three Neon Projects from day one (`essexfr-public`,
`essexfr-community`, `essexfr-editorial`) on Neon Free, modular monolith,
two repositories, R2 media, standard PostgreSQL for a later Hetzner
Docker/Dokploy self-host exit. He asked for the proposal to be checked under
Workflow v3: adopt it if sound; if only conditionally sound or unsound,
replace it with the correct design, apply that to OpenSpec, and state what
was rejected and why. No real database was to be created during the
evaluation; the single Phase 1 Neon project was later created manually by
Michael (see Decision).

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

Michael approved option C on 2026-12-25 and manually created the single
Phase 1 Neon project, which this change now records as the approved project:
name `essexfr-platform`, Project ID `late-band-72193016`, Organisation ID
`org-broad-bread-41363774`, AWS US West 2 (Oregon), PostgreSQL 18,
PostgreSQL only, Free plan, default branch `production` (usage 0 at
screenshot time). These IDs are identifiers for the record, not credentials;
connection strings and secret values are never recorded. This change touches
no Neon resource — no writes, schema changes, or experimental workloads.
Agents must not touch the `production` branch — future experiments use a
child/dev branch or local PostgreSQL. Any future production-branch work
(scheduled read-only backup dump/usage capture, production
benchmark/stress, or anything else) needs Michael's explicit approval in
the implementation change and is not authorised by this change. No second
project, plan upgrade, Neon Managed Auth, or additional backend service; no
MCP/API-key connection in this change.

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
  self-host exit conditions, and acceptance scenarios. The recorded scope
  expands to cover the resource budget (hard/operating targets), the
  performance budget, the benchmark/capacity method, backup/DR with an
  RPO/RTO decision gate, the scaling order with approval gates, the priority
  order, and a Phase 1 vs future/gated table (design.md §10–§15).
- `docs/architecture.md` summarises the project, budgets, priorities, and
  guardrails and points here; README status is updated. Master OpenSpec
  stays in `essexfr-platform`; `editorial-studio` remains the single owner of
  schema/migrations and is not edited by this change (no second source of
  requirements).
- Implementation tasks (migrations, roles, backup job, monitoring,
  measurements, benchmarks) are listed in tasks.md as gated future work.
  This documentation PR creates and connects nothing — no Neon project,
  account, bucket, secret, MCP/API-key wiring, or paid service. Michael
  already created the one Neon project manually (Decision); no database
  implementation or connection exists yet.

## Non-goals

- No Neon/R2 resource creation or connection, no database code or migration
  in this PR — documentation/OpenSpec only.
- No social/community tables, public signup, queue/dispatcher, or webhook
  consumer in Phase 1. No static-copy storage mechanism is assumed: edge
  cache vs snapshot/object storage (including R2 HTML snapshots) is an
  implementation decision gated by benchmark + revocation proof (design.md
  §5).
- No second Neon project, plan upgrade, Neon Managed Auth, or additional
  managed backend service; no MCP/API-key connection in this change. The
  existing project is used as-is: agents never touch its `production` branch
  (experiments on a child/dev branch or local PostgreSQL), and no
  production-branch work is authorised here — even future scheduled
  read-only backup dump/usage capture needs Michael's explicit approval in
  the implementation change.
- No production route, DNS, or paid tier. Any paid upgrade or production
  architecture change needs Michael's explicit approval.
- No merge without Michael's approval; preview deploy runs only after he
  merges.

## Impact

- Affected: `essexfr-platform` documentation/OpenSpec only (README,
  `docs/architecture.md`, this change). No code, workflow, or package file is
  touched.
- `editorial-studio`, the existing site (essexfr.org), and static-page
  preview are untouched; the Neon project is untouched — no implementation,
  connection, measurement, backup, monitoring, or benchmark exists yet.

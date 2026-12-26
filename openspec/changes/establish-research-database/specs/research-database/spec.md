# Research database

## ADDED Requirements

### Requirement: One Neon project in Phase 1, schemas per module
Phase 1 SHALL use one Neon project and one PostgreSQL database with schemas
`identity`, `editorial`, `publishing`, `public_read`, and `audit`. It SHALL
NOT create separate public/community/editorial projects, community/social
tables, a queue/dispatcher, or an R2 HTML snapshot. A module SHALL move to
its own project only when the measured split thresholds in design.md §7 are
met and Michael approves; the public read model splits first.

#### Scenario: Proposal for a second project without measurements
- **WHEN** a change proposes a separate Neon project before any §7 threshold
  is met
- **THEN** the change is rejected or explicitly re-approved by Michael under
  the structural-isolation condition in design.md §6

#### Scenario: Split threshold met
- **WHEN** investigation triggers persist after optimisation and a §7 split
  decision condition holds for the stated duration
- **THEN** the split follows the §7 procedure, including outbox replay,
  reconciliation, and revocation-during-split tests

### Requirement: Single source of truth per entity
Identity SHALL live in `identity` (immutable UUID `author_id`, FK-referenced); articles, revisions, taxonomy, and citations SHALL be canonical in `editorial`/`publishing`; `public_read` SHALL be a same-transaction projection of published+public+approved versions only, never containing raw notes/AI memory. Status SHALL be independent of visibility, default PRIVATE DRAFT, Muse submissions idempotent and approval-gated (design.md §5).

#### Scenario: Duplicate Muse submission
- **WHEN** the same `external_submission_id` and content hash are submitted
  twice
- **THEN** exactly one draft exists and both calls return the same result;
  the same key with a different hash is a conflict

#### Scenario: Private content in public surfaces
- **WHEN** an article is draft or private
- **THEN** public API, SSR, sitemap, OG, search index, CDN, and R2 URLs expose
  neither the article nor its unapproved citations

### Requirement: Inert transactional outbox
Publish and revoke SHALL write `publishing.outbox_event` rows in the same
transaction, unique on `(aggregate_id, version, event_type)`. Phase 1 SHALL
NOT run a dispatcher, queue, or webhook consumer. Future consumers SHALL be
idempotent by version, reject stale events, and reconcile against canonical
state; request-path dual-write and `LISTEN`/`NOTIFY` as a durable queue are
prohibited.

#### Scenario: Out-of-order or duplicate event replay
- **WHEN** events are replayed duplicated or out of order, including a revoke
  issued during a split backfill
- **THEN** the projection never re-publishes a revoked article and
  reconciliation reports zero drift before cutover

### Requirement: Revocation is fail-closed
Public→Private SHALL update visibility and hide the `public_read` pointer in one transaction. The gateway SHALL check current permission per response and deny on error; private responses SHALL be `no-store` with no public R2 URL; purge/invalidation SHALL be verified before success is reported (design.md §5).

#### Scenario: Revoke while CDN purge lags
- **WHEN** an article becomes private and purge has not completed
- **THEN** anonymous requests through the gateway are denied immediately and
  success is reported only after purge/invalidation verification

### Requirement: Least-privilege roles and connection discipline
Separate migration/backend/public-read-only roles SHALL enforce least privilege with default `PUBLIC` grants revoked; no DSN SHALL reach the browser and each Worker holds only its own secret. Requests SHALL use pooled connections without session `search_path`; migrations, dumps, replication, and session work SHALL use direct connections (design.md §5).

#### Scenario: Public role privilege test
- **WHEN** the public role queries `identity`, `editorial`, or `audit`
- **THEN** access is denied, while filtered `public_read` views succeed, and
  pooled requests leak no `search_path` or RLS context between requests

### Requirement: Backup and monitoring that work on Neon Free
Backup SHALL be scheduled encrypted `pg_dump` to private R2 with manifest/checksum, separately held key, measured egress/Actions minutes, and monthly restore drills — not Neon scheduled backups, which Free lacks. Usage SHALL be captured daily with 70/85/95% alerts (design.md §8).

#### Scenario: Restore drill
- **WHEN** the monthly drill restores the latest backup
- **THEN** FK/count/hash samples, role-based public/private reads, pointers,
  and media references verify, and actual RTO is recorded

#### Scenario: Quota approach
- **WHEN** run-rate usage crosses 70%, 85%, or 95% of CU-hours, storage, or
  egress
- **THEN** the designated alert channel is notified and non-essential jobs
  stop at 95% before compute suspension

### Requirement: Standard PostgreSQL, self-host ready
Schema, constraints, migrations, roles, and RLS SHALL use standard
PostgreSQL, tested on self-hosted PostgreSQL of the same major version.
Neon-specific services (Auth, Data API, Realtime, Functions, branching,
PITR API) SHALL NOT be depended on without a replacement plan. The self-host
exit SHALL state its runtime path explicitly (backend on Dokploy/Hetzner
with TCP, Hyperdrive, or TCP proxy), because Workers have no direct outbound
TCP and the Neon serverless driver is HTTP/WebSocket.

#### Scenario: Exit rehearsal
- **WHEN** migrations and a backup restore run against self-hosted PostgreSQL
- **THEN** they succeed without Neon APIs, and the chosen runtime-TCP path is
  documented with its lock-in cost

### Requirement: Single migration owner, no second requirements source
Master OpenSpec, API contract, and acceptance SHALL live in
`essexfr-platform`; `editorial-studio` SHALL own all schema/migrations and
the backend. No repository other than `editorial-studio` SHALL run DDL.
Preview/pre-production branches SHALL contain synthetic data only.

#### Scenario: Cross-repo change
- **WHEN** a database change is implemented
- **THEN** its contract and acceptance are recorded here, migrations land in
  `editorial-studio` in deploy order (compatible migration, frontend,
  cleanup), and forward/rollback are tested on a synthetic database

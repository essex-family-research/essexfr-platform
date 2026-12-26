# Research database

## ADDED Requirements

### Requirement: One Neon project in Phase 1, schemas per module
Phase 1 SHALL use one Neon project and one PostgreSQL database with schemas
`identity`, `editorial`, `publishing`, `public_read`, and `audit`. It SHALL
NOT create separate public/community/editorial projects, community/social
tables, or a queue/dispatcher.

#### Scenario: Phase 1 topology
- **WHEN** Phase 1 is provisioned or extended
- **THEN** one Neon project and one PostgreSQL database hold the `identity`,
  `editorial`, `publishing`, `public_read`, and `audit` schemas, and no
  separate public/community/editorial projects, community/social tables, or
  queue/dispatcher exist

### Requirement: Static-copy mechanism is not fixed early
The static-copy storage/regeneration mechanism (edge cache vs snapshot/object
storage, including R2 HTML snapshots) SHALL NOT be fixed before benchmark and
revocation proof — it is an implementation decision (design.md §5).

#### Scenario: Mechanism fixed prematurely
- **WHEN** a change fixes the static-copy storage or regeneration mechanism
  before benchmark and revocation proof
- **THEN** the change is rejected and the mechanism (including R2 HTML
  snapshots) stays an open implementation decision (design.md §5)

### Requirement: A module splits only at measured thresholds
A module SHALL move to its own Neon project only when the measured split
thresholds in design.md §7 are met and Michael approves; the public read
model splits first.

#### Scenario: Proposal for a second project without measurements
- **WHEN** a change proposes a separate Neon project before any §7 threshold
  is met
- **THEN** the change is rejected or explicitly re-approved by Michael under
  the structural-isolation condition in design.md §6

#### Scenario: Split threshold met
- **WHEN** after §13 steps 1–3 the public workload is >50% of CU-hours/egress
  and editorial/Personal Wall DB query p95 >100 ms or dynamic/API p95
  >500 ms holds for two consecutive weeks (or another §7 split decision
  condition holds)
- **THEN** the split follows the §7 procedure, including outbox replay,
  reconciliation, and revocation-during-split tests

### Requirement: Approved Neon project only
Phase 1 SHALL use only the Neon project `essexfr-platform` (Project ID
`late-band-72193016`, Organisation ID `org-broad-bread-41363774`, AWS US
West 2 (Oregon), PostgreSQL 18, PostgreSQL only, Free plan, default branch
`production`), created manually by Michael on 2026-12-25.

#### Scenario: Only the approved project is used
- **WHEN** Phase 1 needs a Neon database
- **THEN** it is the recorded `essexfr-platform` project (PostgreSQL 18,
  PostgreSQL only, Free plan, default branch `production`) and no other
  project is created or used

### Requirement: Agents do not touch the production branch
This change does not touch the Neon `production` branch — no writes, schema
changes, or experimental workloads. Agents SHALL NOT touch it; experiments
SHALL use a child/dev branch or local PostgreSQL. Any future
production-branch work (scheduled read-only backup dump, usage capture,
production benchmark/stress, or otherwise) requires Michael's explicit
approval in the implementation change; this change authorises no such
exception.

#### Scenario: Production branch protection
- **WHEN** a task or experiment would modify the `production` branch or run
  workloads against it
- **THEN** it is redirected to a child/dev branch or local PostgreSQL and
  `production` is left untouched

#### Scenario: Future production-branch exception
- **WHEN** a future implementation needs production-branch work (scheduled
  read-only backup dump/usage capture, production benchmark/stress, or
  other access)
- **THEN** Michael's explicit approval is recorded in that implementation
  change before the work runs; until then it runs on a child/dev branch or
  local PostgreSQL, and this change grants no such exception

### Requirement: Unapproved Neon and managed-service changes
No second Neon project, plan upgrade, Neon Managed Auth, or additional
managed backend service SHALL be introduced without Michael's explicit
approval, and no MCP/API-key connection SHALL be made by this change.

#### Scenario: Unapproved project or plan change
- **WHEN** a change proposes another Neon project, a plan upgrade, Neon
  Managed Auth, or another managed backend service
- **THEN** the change is rejected until Michael explicitly approves it

#### Scenario: Unapproved MCP or API-key connection
- **WHEN** a change would connect to Neon or another managed backend service
  over MCP or an API key
- **THEN** the change is rejected until Michael explicitly approves the
  connection in that change

### Requirement: Identifiers, not credentials
Project/organisation IDs are identifiers, not credentials; connection strings
and secret values SHALL NOT be recorded (design.md §5, §17).

#### Scenario: No secrets in the record
- **WHEN** documentation, code, or logs record Neon project or organisation
  details
- **THEN** only identifiers appear and connection strings or secret values
  are absent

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
idempotent by version, reject stale events, retry with backoff and a DLQ,
and reconcile against canonical state; request-path dual-write and
`LISTEN`/`NOTIFY` as a durable queue are prohibited.

#### Scenario: Out-of-order or duplicate event replay
- **WHEN** events are replayed duplicated or out of order, including a revoke
  issued during a split backfill
- **THEN** the projection never re-publishes a revoked article and
  reconciliation reports zero drift before cutover

### Requirement: Revocation is fail-closed
Public→Private SHALL update visibility and hide the `public_read` pointer in
one transaction; purge/invalidation SHALL be verified before revocation
success is reported.

#### Scenario: Revoke while CDN purge lags
- **WHEN** an article becomes private and purge has not completed
- **THEN** anonymous requests through the gateway are denied immediately and
  success is reported only after purge/invalidation verification

### Requirement: Revocation covers every derived copy
Revocation SHALL fully handle the database projection, the Cloudflare CDN
cache, static content, and media access; private content SHALL NOT continue
to exist or be served from a public copy. Media decided permanently public
keeps the stated caveat: third-party/CDN copies cannot be recalled absolutely
(design.md §5).

#### Scenario: Private content in a public copy
- **WHEN** content becomes private and a derived copy exists (projection,
  CDN-cached page, static content, or media object)
- **THEN** every derived copy is removed or hidden and re-tested anonymously,
  and content whose copies cannot be reliably recalled was classified
  permanently public at publication time

### Requirement: The gateway denies on error
The gateway SHALL check current permission per response for revocable content
and media and deny on error; private responses SHALL be `no-store` with no
public R2 URL (design.md §5).

#### Scenario: Permission check fails
- **WHEN** the gateway cannot verify current permission for revocable content
  or media on a response
- **THEN** the response is denied, and private responses are `no-store` with
  no public R2 URL

### Requirement: Least-privilege roles and connection discipline
Separate migration/backend/public-read-only roles SHALL enforce least privilege with default `PUBLIC` grants revoked; no DSN SHALL reach the browser and each Worker holds only its own secret. Requests SHALL use pooled connections without session `search_path`; migrations, dumps, replication, and session work SHALL use direct connections (design.md §5).

#### Scenario: Public role privilege test
- **WHEN** the public role queries `identity`, `editorial`, or `audit`
- **THEN** access is denied, while filtered `public_read` views succeed, and
  pooled requests leak no `search_path` or RLS context between requests

### Requirement: Backup and disaster recovery on Neon Free
Backup SHALL be automated encrypted `pg_dump` to a private R2 prefix with
manifest and checksum — not Neon scheduled backups, which Free lacks. The
key SHALL be held separately, with rotation and a recovery drill. The dump
is production-branch work, gated by Agents do not touch the production
branch.

#### Scenario: Encrypted dump with manifest
- **WHEN** a backup job completes
- **THEN** an encrypted `pg_dump` with manifest and checksum lands in the
  private R2 prefix, its key is held separately from the R2 access keys, and
  no Neon scheduled backup is relied on

#### Scenario: Failed backup job
- **WHEN** a backup job fails or produces an incomplete dump or manifest
- **THEN** an alert fires to the designated channel and the run is recorded
  as a failure, never counted as a backup

#### Scenario: Media outside the database backup
- **WHEN** a database backup or restore runs
- **THEN** R2 media is excluded from it; private media has its own
  inventory, versioning, and backup, and object references are reconciled
  against database state

### Requirement: A backup counts only after a verified restore
Monthly restore drills SHALL run in an isolated environment and verify data,
schemas, extensions, roles, and permissions; a backup SHALL NOT be counted as
successful until a restore has verified it.

#### Scenario: Restore drill
- **WHEN** the monthly drill restores the latest backup in an isolated
  environment
- **THEN** data, schemas, extensions, roles, and permissions verify (FK/count/
  hash samples, role-based public/private reads, pointers, media references,
  grants) and actual restore time is recorded

#### Scenario: Backup not restore-verified
- **WHEN** a backup job succeeded but no restore drill has verified it
- **THEN** the backup is not counted as successful

### Requirement: RPO and RTO values are set by Michael
Explicit RPO and RTO values SHALL be set by Michael as a decision and
acceptance gate and measured thereafter; this record does not invent them.

#### Scenario: RPO/RTO decision gate
- **WHEN** backup/recovery work is accepted
- **THEN** RPO and RTO values chosen by Michael are recorded and supported by
  measured dump cadence and restore times; unmeasured RPO/RTO claims are not
  accepted

### Requirement: Backup cost and retention gates
Backup egress and GitHub Actions minutes SHALL be measured, and retention
SHALL fit the storage/egress budget under Michael's approval gates without
weakening required backup coverage; usage capture, end-of-period forecast,
and 70/85/95% alerts SHALL run alongside backup/DR (usage-alert scenarios
under Usage capture, forecast, and alerts; design.md §8, §10).

#### Scenario: Retention or cost exceeds budget
- **WHEN** backup cadence, retention, or job placement would exceed the
  storage/egress budget or the included GitHub Actions minutes
- **THEN** measured dump egress and Actions minutes are cited and Michael
  approves the response before it proceeds: a plan change is preferred over
  dropping backup coverage (design.md §8), and fitted retention SHALL NOT
  silently weaken required coverage

### Requirement: Standard PostgreSQL, self-host ready
Schema, constraints, migrations, roles, and RLS SHALL use standard
PostgreSQL, tested on self-hosted PostgreSQL of the same major version.
Neon-specific services (Auth, Data API, Realtime, Functions, branching,
PITR API) SHALL NOT be used without a replacement plan. The self-host exit
SHALL state its runtime path (backend on Dokploy/Hetzner with TCP,
Hyperdrive, or TCP proxy): Workers lack outbound TCP; the serverless driver
is HTTP/WebSocket.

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

### Requirement: Resource budget
Phase 1 SHALL operate within hard targets of 100 CU-hours/month compute,
1 GB storage, and 5 GB/month egress, with operating targets of ≤70
CU-hours/month, ≤0.7 GB, and ≤3.5 GB/month, for a planning workload of about
2,000 visitors/month and a Neon $0/month goal if feasible — not at any cost
(design.md §10).

#### Scenario: Backup and maintenance count toward the budget
- **WHEN** compute and egress usage is accounted
- **THEN** backup, migrations, and maintenance runs count toward compute and
  egress alongside application traffic

### Requirement: Compute stays small and may sleep
Compute SHALL start at 0.25 CU minimum with autoscaling only on real need;
scale-to-zero and pooling SHALL be preserved, and no polling, keep-alive, or
health check SHALL keep the database awake. Background work (Muse, outbox
writes, auth, audit, jobs) SHALL be event-driven and batched.

#### Scenario: Work that keeps compute awake
- **WHEN** a proposed job, health check, or integration would poll
  continuously or keep the database awake
- **THEN** it is redesigned event-driven/batched or rejected

### Requirement: Media in R2, structured data in PostgreSQL
Media SHALL live in R2 and PostgreSQL SHALL hold structured data and metadata
only; retention SHALL be defined for AI memory/embeddings, logs, and
revisions, and dev/CI/testing SHALL prefer local PostgreSQL.

#### Scenario: Retention before storage grows
- **WHEN** AI memory/embeddings, logs, or article revisions accumulate
- **THEN** a retention policy is defined before they grow storage toward the
  operating target

#### Scenario: Local database for development
- **WHEN** a developer, CI job, or test needs a database
- **THEN** local PostgreSQL is preferred over Neon

### Requirement: Usage capture, forecast, and alerts
Usage (CU-hours, storage, egress) SHALL be captured with an end-of-period
forecast, and 70/85/95% alerts SHALL fire with run-rate and forecast to the
designated channel (design.md §8, §10). Production-branch access for
capture is gated by Agents do not touch the production branch.

#### Scenario: Usage forecast crosses the operating target
- **WHEN** run-rate or end-of-period forecast crosses 70%, 85%, or 95% of
  CU-hours, storage, or egress
- **THEN** the designated channel is alerted with run-rate and forecast, and
  at 95% non-essential jobs stop before compute suspension

### Requirement: Budget goals never weaken required measures
Operating targets and the Neon $0/month goal SHALL NOT justify reducing
necessary security, integrity, or performance measures (design.md §10, §14).

#### Scenario: Operating target versus a required measure
- **WHEN** meeting an operating budget target would require weakening a
  security, integrity, or performance measure
- **THEN** the measure is kept and the budget action moves up the design.md
  §13 order, or Michael approves the cost (design.md §14)

### Requirement: Performance budget
Public surfaces SHALL meet these targets: blog TTFB on cache hit ≤200 ms,
LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1, DB query p95 warm ≤50 ms, API request p95
warm ≤300 ms, public content cache hit rate ≥95%, animations/transitions
aiming 60 FPS.

#### Scenario: Target measured on its surface
- **WHEN** a listed target is measured under normal load
- **THEN** its stated value and conditions apply (blog TTFB on cache hit,
  DB/API p95 warm, vitals, cache hit rate, animation frame rate) and a miss
  is recorded against that target

### Requirement: Static-first public blog rendering
Public blog published articles and listings SHALL be static-first —
prerendered at publish/update time (or an equivalently cacheable HTML output)
and served through the Cloudflare CDN without waking the database on cache
hits.

#### Scenario: Cache hit never wakes the database
- **WHEN** a published article or listing is requested and the CDN serves a
  cache hit
- **THEN** the prerendered (or equivalently cacheable) HTML is served and the
  database is not woken

### Requirement: Dynamic paths serve from Postgres and leak nothing
The owner-only Personal Wall and dynamic/personalized/API/search-discovery
paths SHALL be SSR/API from Postgres as needed, with private responses
`no-store`; caches SHALL NOT leak private or per-user data (design.md §5,
§15).

#### Scenario: Cache leaking private data
- **WHEN** a cache serves private or per-user data to an unauthorised request
- **THEN** the test fails and the leak is fixed before release

### Requirement: AI work never holds database resources
AI work SHALL be asynchronous with queues, concurrency limits, and
backpressure, and SHALL NEVER hold a database connection or transaction while
waiting for AI.

#### Scenario: Waiting on an AI response
- **WHEN** an AI job waits for a model response
- **THEN** it holds no database connection or transaction and uses queues,
  concurrency limits, and backpressure

### Requirement: Performance results state their conditions
Every reported result SHALL state device, network, region, request type, and
workload, with cold and warm reported separately and Core Web Vitals judged
at p75 once enough real-user data exists; measured results SHALL be reported
separately from theory and forecasts. Measurement includes concurrent Muse
research/processing/publishing load (design.md §11).

#### Scenario: Performance report
- **WHEN** a performance result is reported
- **THEN** it states device, network, region, request type, workload, and
  cold/warm state, and separates measured results from forecasts

### Requirement: Performance targets are not split triggers
The §7 split-investigation thresholds (p95 DB >100 ms, dynamic request
>500 ms) are distinct from the performance targets, and missing a target
SHALL NOT by itself trigger a split investigation or decision (design.md §7,
§11).

#### Scenario: A missed target alone opens no split investigation
- **WHEN** a performance target is missed but no §7 threshold is crossed for
  its stated duration
- **THEN** it is fixed through the design.md §13 steps and no split
  investigation or decision is opened

### Requirement: Benchmark evidence before capacity claims
Capacity claims SHALL be backed by benchmark evidence from simulated 2,000,
10,000, and 50,000 visitors/month workloads including peak traffic and
concurrency, Muse working concurrently with users, cold start after
scale-to-zero, and backup/publishing workflows (design.md §12).

#### Scenario: Capacity claim without benchmark evidence
- **WHEN** a change claims a capacity level for 2,000, 10,000, or 50,000
  visitors/month
- **THEN** it cites benchmark evidence covering the required workload
  scenarios or the claim is rejected

### Requirement: Benchmark runs define the workload
Visitors/month alone SHALL NOT count as a defined workload: runs SHALL state
request rate, concurrency, cache hit rate, read/write ratio, query
complexity, and database active time.

#### Scenario: Workload stated per run
- **WHEN** a benchmark run is defined
- **THEN** it states request rate, concurrency, cache hit rate, read/write
  ratio, query complexity, and database active time — visitors/month alone is
  not accepted as the workload

### Requirement: Benchmark reports list the full metric set
Each benchmark run SHALL report p50/p95/p99 latency, throughput, error rate,
compute utilisation and projected CU-hours, storage growth, egress, cache hit
rate, cold-start latency, projected infrastructure cost, and bottlenecks with
the optimisations applied.

#### Scenario: Incomplete benchmark report
- **WHEN** a benchmark result is reported
- **THEN** every listed metric is present, including the bottlenecks found
  with the optimisations applied, or the report cannot back a claim

### Requirement: Benchmarks prefer local and test environments
Benchmarks SHALL prefer local/test environments; no stress test SHALL run on
the Neon `production` branch or consume significant Free quota without
Michael's explicit approval in the implementation change (production
benchmark/stress is a gated exception — see Agents do not touch the
production branch).

#### Scenario: Benchmark environment
- **WHEN** a benchmark is planned
- **THEN** it runs in a local/test environment first; any run touching the
  Neon `production` branch or significant Free quota has Michael's prior
  explicit approval in the implementation change

### Requirement: Free-plan claims need evidence
Free-plan sufficiency SHALL NOT be claimed without suitable evidence, and
measured results SHALL be separated from forecasts and assumptions (design.md
§12).

#### Scenario: Free-plan claim without evidence
- **WHEN** a change claims Free is sufficient or insufficient
- **THEN** it cites measured results and labelled forecasts from benchmark
  runs, or the claim is rejected

### Requirement: Scaling order and approval gates
Scaling actions SHALL follow design.md §13 order: (1) optimise queries,
indexes, caching, application architecture; (2) optimise background jobs,
Muse processing, resource use; (3) evaluate Neon Launch cost/benefit; (4)
consider splitting `public_read` to a second project; (5) split
community/editorial only when real data proves the need; (6) evaluate Hetzner
self-host.

#### Scenario: Skipping the order
- **WHEN** a change proposes a split or paid upgrade while earlier order
  steps are untried
- **THEN** the change is rejected or reworked to try the earlier steps first

### Requirement: A resource increase alone does not start a split
A resource increase alone SHALL NOT auto-start a split; splits SHALL meet the
§7 decision conditions, follow the §7 procedure, and have consistency,
privacy revocation, synchronisation, failure recovery, and rollback resolved
first (design.md §7).

#### Scenario: Resource increase without split conditions
- **WHEN** usage or load rises without the §7 decision conditions being met
- **THEN** the design.md §13 order is followed and no split starts
  automatically

### Requirement: Michael approves paid or structural changes
Any paid upgrade, new project, or production architecture change SHALL have
Michael's explicit approval (design.md §7, §13).

#### Scenario: Split without approval
- **WHEN** a split investigation concludes that a split is warranted
- **THEN** the split proceeds only with Michael's explicit approval and the
  full §7 procedure

### Requirement: Priority order for conflicts
Conflicts SHALL be resolved in this order and the decision recorded:
Security & Privacy > Data Integrity & Consistency > Reliability &
Recoverability > Performance & UX > Maintainability & Simplicity > Cost
Efficiency. Cost goals never weaken required measures — that rule is
stated under Budget goals never weaken required measures (design.md §14).

#### Scenario: Conflict resolved in priority order
- **WHEN** two requirements, targets, or budget actions conflict
- **THEN** the higher-priority item wins per the design.md §14 order and the
  decision is recorded

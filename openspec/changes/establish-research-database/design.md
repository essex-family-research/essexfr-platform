# Design — research database topology (decision record, 2026-12-25)

Evaluation: GPT-6 Sol (independent), cross-check DeepSeek V4 Pro
(PASS WITH FIXES, 5 MEDIUM + 4 LOW). Fixes F2–F8 are applied below; F1 and F9
were re-checked by the coordinator against the official Neon docs and the
original statements stand as verified facts (§3). All traffic/cost figures
are stated assumptions, not measurements.

## 1. Verdict

**NOT OK with three Neon projects from day one. Option C:** one Neon project
in Phase 1, PostgreSQL schemas per module, public read-model projection +
inert outbox in the same database, split later only at measured thresholds
(§7). Option B (one project, schemas, no split contract) scores marginally
higher for the MVP alone; C is chosen because Michael's long-term scaling
requirement needs the boundary, versioning, and split procedure written down
before data exists, at near-zero runtime cost.

Michael's proposal is right about module boundaries, managed-first, and
PostgreSQL portability. It is wrong about when a boundary must become a
separate database.

## 2. Rejected and kept

Rejected:

1. **Three projects in Phase 1.** Publish flows editorial → public and needs
   author identity. Three databases cannot share FK, JOIN, or one
   transaction; identity, taxonomy, citations, and article state would be
   replicated with reconciliation. Phase 1 has no community workload
   (owner-only wall, no public signup, no social graph), so
   editorial↔community would separate two things that are not yet distinct
   workloads.
2. **`essexfr-community` as the mandatory auth home from day one.** Owner
   auth lives in the `identity` schema of the same database (provider chosen
   after the existing-identity audit). Public/editorial need a stable
   `author_id`, not reads of auth tables. Moving identity later is a
   deliberate migration (sessions, key rotation, auth-outage behaviour), not
   a day-one default.
3. **"Automatic backup" as a Free benefit.** Free has PITR ≤6 hours / ≤1 GB
   change history and one manual snapshot; scheduled backups are paid-only.
   Real backup = scheduled `pg_dump` to private R2 plus restore drills (§8).
4. **3 × quota = 3 × capacity.** 100 CU-hours, 1 GB storage, 5 GB egress are
   per project and cannot be pooled for one query or table. Replication and
   sync consume quota, including egress from the source project; when one
   project exhausts CU-hours or egress its compute suspends and the
   publish/serve chain breaks while the other two still have quota. This is
   quota arbitrage paid for with consistency cost; it only helps when the
   three workloads are genuinely independent.
5. **Cloudflare cache/pooling/scale-to-zero as a DB-cost cure.** Cache cuts
   reads on hit; it does not solve mutations, revocation, or sync. PgBouncer
   cuts connection pressure, not wake-ups. Scale-to-zero is per compute.
   Cache purge and sitemap/search removal are operating protocols, not CDN
   defaults.
6. **editorial → community → public sync as the default path.** Article
   source of truth is singular. If projects split later, one-way events from
   canonical editorial to a public projection suffice; community is never on
   the publish path. Any multi-database publish needs outbox, idempotent
   consumers, monotonic versions, DLQ/replay, and a safe revocation path.

Kept: modular monolith; two repositories; Master OpenSpec in
`essexfr-platform`; schema/migration ownership in `editorial-studio`;
public-assets vs private-media R2 split by revocability; least privilege;
usage monitoring; standard PostgreSQL; measured thresholds before splitting;
event-driven design only once an independent consumer exists (no
queue/webhook for in-database transactions in Phase 1).

## 3. Neon Free limits — verified 2026-12-25/26

Sources: [Neon plans](https://neon.com/docs/introduction/plans) (page updated
2026-12-23; crawled 2026-12-26) and
[Connection pooling](https://neon.com/docs/connect/connection-pooling)
(updated 2026-12-22). Re-verify before implementation and scale decisions;
limits change.

| Limit (Free, $0) | Value |
|---|---|
| Projects | 100 |
| Branches | 10/project (extra branches not available) |
| Compute | 100 CU-hours/project/month (per project, not account); 0.25 CU = 1 GB RAM |
| Autoscaling | up to 2 CU (8 GB RAM) |
| Scale to zero | after 5 min idle; cannot be disabled on Free; suspended computes accrue no CU-hours |
| Storage | 1 GB/project, 20 GB account total; at cap, writes needing space fail, deletes still work |
| Public network transfer (egress) | 5 GB/project/month, shared by Postgres, Object Storage, and Functions in that project; no account-wide egress total |
| Egress/CU exhaustion | that project's compute suspends until next period or upgrade; egress exhaustion returns HTTP 402; `pg_dump` also fails (SQLSTATE 53000) when CU/egress is exhausted |
| Monitoring retention | 1 day |
| Instant restore (PITR) | ≤6 hours, ≤1 GB change history/project |
| Snapshots | 1 manual; scheduled backups not on Free |
| Spending notifications | not on Free (Launch+) |
| Protected branches | not on Free (Launch+) |
| Logical replication egress | counts toward public network transfer, including replication to other Neon databases |

Pooling: PgBouncer transaction mode; `max_client_conn=10000`,
`default_pool_size=0.9 × max_connections`, `query_wait_timeout=120s`,
`max_prepared_statements=1000` (protocol-level). `max_connections` by compute
size: 0.25 CU → 112, 1 CU → 450, 2 CU → 901; pool size per user/database is
therefore ≈101/405/811 — 112/450/901 are `max_connections`, not pool size.
Pooled connections do not support session `SET`/`RESET` (including
`search_path`), `LISTEN`/`NOTIFY`, `WITH HOLD CURSOR`, SQL-level
`PREPARE`/`DEALLOCATE`, temp tables, or session advisory locks. Direct
connections are for migrations, `pg_dump`/`pg_restore`, logical replication,
`LISTEN`/`NOTIFY`, and session state.

## 4. Options compared

Scores 1 (poor) – 5 (good), Phase 1 context. Scalability includes operating
the path, not just quota ceilings; lock-in includes migration complexity.

| Option | Cost | Simplicity | Consistency | Privacy | Scalability | Lock-in | Total/30 |
|---|---:|---:|---:|---:|---:|---:|---:|
| A: 3 projects now | 2 | 1 | 1 | 2 | 3 | 2 | 11 |
| B: 1 project, schemas | 5 | 5 | 5 | 4 | 3 | 5 | 27 |
| C: B + split contract (chosen) | 4 | 4 | 5 | 4 | 5 | 4 | 26 |
| D: 2 projects (public read separate) | 3 | 3 | 3 | 4 | 4 | 3 | 20 |

D is the first split state (§7), not a day-one topology: it adds a sync
pipeline while Phase 1 traffic is owner-only. Privacy 4 for B/C is
config-enforced (roles/grants/RLS, separate Worker secrets, deny tests), not
structural. D/A become worth it when the public read path must be unable to
touch private data even if grants/RLS are misconfigured or a public Worker
secret leaks, or when public-read load dominates — exactly the §7 triggers.
Three projects do separate compute/quota/credentials/migration blast radius,
but same Org/account keeps shared admin/billing risk, and one Worker holding
all three DSNs reopens all three on compromise; A only improves security if
principals, secrets, deploy access, and call paths are truly separate and
verified.

Idle/wake arithmetic (assumptions, not measurements): minimum compute
0.25 CU; each wake runs a short operation then idles 5 minutes before
suspending; 30 days/month.
`CU-hours/month = projects awake × wake cycles/day × minutes/cycle × 30/60 × 0.25`.

| Assumption | A, all 3 awake | A, only public awake (reads) | B/C, 1 project |
|---|---:|---:|---:|
| 20 cycles/day × 5 min | 37.5 total (12.5/project) | 12.5 | 12.5 |
| 100 cycles/day × 5 min, non-overlapping | 187.5 total (62.5/project) | 62.5 | 62.5 |
| Continuous 24h × 30d at 0.25 CU | 540 total (180/project) | 180 | 180 |

Public pageviews touch only the public read model, so A's extra idle cost
materialises mainly on write/sync paths; the 100-cycle row is a ceiling under
the non-overlap assumption (cycles <5 min apart keep compute running
continuously). Continuous running exceeds 100 CU-hours/project in every
option — scale-to-zero plus CDN caching is what makes Free viable, and
keepalive/polling must not defeat it. Each preview branch has its own compute
when running; three projects need three matching branches for one
cross-domain preview.

Egress illustration (assumptions): 10 pageviews/MAU/month, 20% CDN miss,
50 KB DB transfer per miss → 500/2k/10k MAU ≈ 50/200/1,000 MB/month before
auth, API, sync, and backup. At 100% miss and 100 KB/miss, 10k MAU ≈ 10 GB,
over the 5 GB Free allowance; splitting projects does not raise the public
project's own egress ceiling. MAU alone proves no bottleneck: at 500 MAU,
A fails on sync/backup/ops before quota; at 2k, watch egress, hit rate, auth
queries, p95; at 10k, egress/CU-hours/p95 may bind first depending on payload
and hit rate, with A adding lag/replay on top. Measure bytes, queries, and
compute; distinguish Neon egress from Cloudflare/R2 transfer.

## 5. Recommended architecture (Phase 1)

One Neon project — the one Michael created manually on 2026-12-25 after
approving option C:

| Fact | Value |
|---|---|
| Name | `essexfr-platform` |
| Project ID | `late-band-72193016` |
| Organisation ID | `org-broad-bread-41363774` |
| Region | AWS US West 2 (Oregon) |
| Engine | PostgreSQL 18, PostgreSQL only |
| Plan | Free |
| Default branch | `production` (usage 0 at screenshot time) |

These IDs are identifiers Michael supplied for the record, not credentials;
connection strings and secret values are never recorded. Guardrails: this
change touches no Neon resource — no writes, schema changes, or
experimental workloads. Agents must not touch the `production` branch —
experiments use a child/dev branch or local PostgreSQL. Future
production-branch work — the scheduled read-only backup dump and usage
capture of §8, production benchmark/stress of §12, or anything else — is
not authorised here and runs only with Michael's explicit approval in the
implementation change. Do not create another project, upgrade the plan, or
enable Neon Managed Auth or additional backend services. No MCP/API-key
connection in this change; nothing here connects to the project.

One PostgreSQL database, schemas `identity`, `editorial`, `publishing`,
`public_read`, `audit` (`audit` may merge into `editorial` while small).
No `community`/social tables yet. No binary media in Postgres (R2).

| Data | Source of truth | Consumers / relations |
|---|---|---|
| Owner/author identity, sessions, roles | `identity`, after existing-auth audit and provider choice | Immutable UUID `author_id` referenced by FK; public display name is an approved projection; email/session never copied out |
| Article, status/visibility, revisions, review, public version pointer | `editorial` + `publishing`, one transaction for approval/pointer | Status DRAFT/PENDING_REVIEW/PUBLISHED/ARCHIVED independent of PRIVATE/PUBLIC; default PRIVATE DRAFT; public reads only the approved, visible version |
| Taxonomy (categories/tags) | `editorial` canonical ID/slug | `public_read` receives only published taxonomy linked to public articles |
| Sources/citations/footnotes, verification | `editorial` canonical, FK to revision | Public projection holds only citations approved for the public version; raw notes/AI memory never leave |
| Public read model | `public_read` is a projection, never an authority | Created/updated in the same transaction as the public pointer; allowlisted tables/views contain only published + public + approved versions |

Public API uses a role with `SELECT` only on filtered `public_read`
views/tables — no `SELECT` on `editorial` or `identity`. The database
boundary enforces `visibility='PUBLIC'`, `status='PUBLISHED'`, and a valid
approved version. SEO/sitemap/search/OG read only the projection.

Rendering (one Phase 1 model): public blog published articles and listings
are static-first — prerendered at publish/update time (or an equivalently
cacheable HTML output) and served through the Cloudflare CDN, targeting
cache-hit rate and TTFB and never waking the database on a cache hit. The
owner-only Personal Wall and all dynamic/personalized/API/search-discovery
paths are SSR/API from Postgres as needed, with private responses
`Cache-Control: no-store`. How static copies are stored and regenerated —
edge cache vs snapshot/object storage — is an implementation decision gated
by benchmark + revocation proof; no mechanism (including R2 HTML snapshots)
is assumed here. Whichever mechanism is chosen, revocation must purge/remove
every static copy and fail closed.

Muse submissions: scoped token (`draft:create`/`review:submit` only), server
assigns owner identity, `external_submission_id` + content hash unique, retry
returns the same result, same key with different hash conflicts, no
auto-publish. One transaction stores revision, sources/citations, audit, and
dedupe record. AI memory/private notes never enter the public projection.

Outbox (inert in Phase 1): `publishing.outbox_event` written in the same
transaction as publish/revoke, unique `(aggregate_id, version, event_type)`,
with event ID and created/processed timestamps. No dispatcher, queue, or
webhook until a real consumer exists (external search index or a split
project). Future consumers upsert/delete idempotently by version, reject
stale events, retry with backoff + DLQ, and reconcile projection against
canonical state. No request-path dual-write. `LISTEN`/`NOTIFY` is never a
durable queue. The outbox and the schema/domain boundaries are what make a
later split possible; Phase 1 itself is a modular monolith in two
repositories — no distributed architecture and no microservices.

Revocation: Public→Private locks/checks the article and, in one transaction,
updates visibility and removes/hides the `public_read` pointer. Gateway/API
checks current permission before every response for revocable content/media;
database error means deny. Private responses are `Cache-Control: no-store`;
private media has no public R2 URL. Cached public HTML/assets are purged by
key/URL, sitemap/search invalidated, and anonymous access re-tested before
success is reported. If purge/search invalidation fails, state stays
"revocation pending" and the gateway blocks immediately. Media that may
become private must go through the permission-checking gateway;
CDN-cacheable public-assets are only for media decided permanently public,
accepting that third-party/CDN copies cannot be recalled absolutely.
Revocation must fully handle every derived copy: the database projection,
the Cloudflare CDN cache, static content (rendered pages and their stored
copies, whatever the storage/regeneration mechanism), and media access. Private content must not continue to exist or be served from
a public copy; content whose copies cannot be reliably recalled is decided
permanently public at publication time (caveat above). This policy is
settled before first publish.

Roles and connections: separate migration role (DDL, direct DSN, protected CI
only), backend role (DML per schema), public read-only role (projection
only). Revoke default `PUBLIC` grants; explicit schema grants; RLS when
multi-user arrives. No DB DSN in the browser; the public frontend calls the
backend API and holds no editorial/identity secret; each Worker holds only
the secret it needs (separate secret for public read). App requests use the
pooled DSN; migrations, `pg_dump`/restore, logical replication,
`LISTEN`/`NOTIFY`, and session advisory locks use direct. Never
`SET search_path` on pooled connections — schema-qualify SQL and ORM mappings.
Per-request RLS context uses `SET LOCAL` / `set_config(..., true)` inside the
transaction only.

Repository ownership: Master OpenSpec, API contract, and acceptance in
`essexfr-platform`; `editorial-studio` owns all SQL/Drizzle migrations,
synthetic seed, backend, and schema version. One sequential migration
pipeline; never DDL from both repos. Deploy order: backward-compatible
backend migration, then frontend, then cleanup migration. Preview branches
hold synthetic data only, never production private data; Free has no
protected branches, so branch discipline is procedural.

## 6. What would flip the decision

- To D on day one: Michael requires structural isolation — public read path
  unable to touch private data even under grant/RLS misconfiguration or a
  leaked public Worker secret.
- To A on day one: community exists early **and** editorial/community need
  separate failure domains/credentials **and** the sync/lag cost is accepted.
  No current basis.
- Otherwise C stands, and D/A are reached through §7 measurements.

## 7. Split thresholds and procedure

p95 means the 95th percentile of per-query / per-request latency, measured
warm under normal load over the stated window, with cold starts excluded and
reported separately.

Investigation triggers (7 consecutive days; investigate, do not auto-split —
query/cache optimisation or a paid tier may be cheaper and safer):

- Run-rate ≥70% of 100 CU-hours/month, ≥70% of 1 GB storage (plus
  growth/day and 30-day forecast; storage is a hard cap), or ≥70% of 5 GB
  egress. Alarm at 85%; at 95% stop non-essential jobs and prepare
  upgrade/load-shed before 100%.
- p95 DB query >100 ms or p95 dynamic request >500 ms under normal load,
  after excluding cold starts and checking indexes/cache. These are
  split-investigation triggers only — deliberately looser than the
  performance budget targets in §11 (DB query p95 warm ≤50 ms, API p95 warm
  ≤300 ms), which are product goals pursued through §13 steps 1–2. Missing a
  §11 target is not by itself a split trigger; crossing these §7 thresholds
  for the stated duration is what opens a split investigation. Both sets are
  to be recalibrated from measurements.
- Pool pressure: p95 pool wait/queue time rising, active connections ≥80% of
  `default_pool_size` (≈101 at 0.25 CU — a likely first bottleneck before
  CU/egress), or any `query_wait_timeout` (120 s) hits. First response is
  larger compute/query optimisation, not splitting.
- Cold-start count/TTFB, error rate, preview-branch compute, and
  GitHub Actions minutes (§8) tracked alongside.

Split decision (distinct from the investigation triggers above — a trigger
opens an investigation, never decides a split): after the §13 optimisation
steps 1–3 have been tried and did not resolve the pressure, a split is
decided when the public workload is >50% of CU-hours/egress **and**
editorial/Personal Wall latency has crossed the looser §7 investigation
thresholds above — DB query p95 >100 ms or dynamic/API request p95 >500 ms,
warm, under normal load — for two consecutive weeks; or, independently of
that pair, one of the other stated conditions: a real compliance requirement
to separate data/credentials; independent teams with separate migration
cadence; or a Michael-approved separate failure domain. Missing the §11
targets (DB query p95 warm ≤50 ms, API p95 warm ≤300 ms) alone is neither a
split investigation trigger nor a split decision. Split the public read
model first (→ D); editorial source and identity stay together. If 1 GB
storage is the only binding limit, archiving or a paid tier may beat
splitting.

Procedure: (1) freeze contract IDs/versions and roles; (2) create destination
project with projection-only schema and least-privilege role; (3) backfill
via filtered `pg_dump`/`pg_restore` or consistent-snapshot export over direct
connections; (4) enable outbox replay from the source transaction log by
cursor/version, compare counts/hashes and lag; (5) canary reads on the
destination with safe fallback; (6) cut over reads only after replay has
applied every event up to the cutover marker and reconciliation proves
projection ⊆ currently-published set; (7) rollback is reading from source
again, keeping replay until stable. Revocation during split: every revoke in
the backfill+replay window is captured as a delete/hide event; an article
published before the snapshot and revoked before replay catches up must
never be served from the destination (explicit acceptance test). Logical
replication may replace backfill+outbox only after compatibility, slots/WAL,
privileges, filtering, and quota are verified on the actual plan — not
assumed on Free. Avoid request-path dual-write (partial success). Splitting
identity/write authority needs a write-freeze window or its own migration
protocol with stated RPO/RTO, so two sources of truth never coexist.
Backfill/replication egress counts against the source project's allowance,
including Neon→Neon logical replication (§3).

## 8. Backup, DR, and monitoring on Neon Free

Everything in §8 is future implementation: its scheduled read-only
`production`-branch access (backup dump, usage capture) requires Michael's
explicit approval in the implementation change (§5 guardrails) and is not
authorised by this change.

Backup: daily scheduled GitHub Actions job (and before migrations) runs
`pg_dump` custom format over a direct connection, encrypts before upload
(`age` symmetric; key stored separately from R2 access keys, with rotation
and key-recovery drill in acceptance), and uploads to a private R2
bucket/prefix with a manifest (timestamp, migration version, bytes, SHA-256,
dump version). Proposed retention: daily 14 days + weekly 8 weeks + monthly
6 months, fitted to the storage/egress budget (§10) and adjusted to data
sensitivity, R2 cost, and the RPO Michael accepts (daily dump ⇒ RPO up to
~24 h; PITR 6 h is a complement, not a substitute), with Michael's approval
gates on any change.
Job permissions: read-only DB role, write only the backup prefix, secrets in
a protected Actions environment, never log DSN or dump contents. GitHub
Actions is chosen because `pg_dump` needs a binary, a direct connection, and
file streaming; a Cloudflare Cron Worker is not the default for full-DB
dumps. Cost line: private-repo Actions minutes (backup job est. 2–5 min/day
≈ 60–150 min/month, plus CI per PR; the account's included minutes must be
verified — if exceeded, Michael approves a plan change or the job moves).
Egress: every byte Neon → runner counts toward the 5 GB allowance, so dump
size × cadence is measured and budgeted; a 1 GB/day dump would exceed Free
egress on its own. If required backup cadence breaks Free quotas, upgrade the
plan instead of dropping backup. R2 backup is outside Neon but inside the
same Cloudflare account (account-level risk remains); consider an independent
copy as data value grows. Database backup excludes R2 media: private-media
needs its own inventory/versioning/backup and object-reference reconciliation.

Restore drill monthly, in an isolated environment: `pg_restore` into
isolated PostgreSQL, then verify data, schemas, extensions, roles, and
permissions — FK/count/hash samples, role-based public/private reads,
pointers and media references, grants/role assignments. Record actual
restore time. RPO and RTO are explicit decisions for Michael, not values
this record may invent: the dump cadence implies RPO up to ~24 h and PITR
covers ≤6 h as a complement; measured dump cadence and restore times feed
the values Michael sets, and setting them is a decision and acceptance gate
(§17). Failed backup jobs alert; a backup is not successful until a restore
has verified it.

Monitoring: Free has 1-day metric retention and no spending notifications, so
usage (CU-hours, storage, egress per project) is captured at least daily into
a private time series (R2/artifact/telemetry) with run-rate calculation and
alerts at 70/85/95% to a channel Michael chooses. Whether the Neon API
exposes automatable usage figures with suitable permissions is **unverified**
— verify at implementation; until then daily console check + logged evidence
is the interim procedure and a release blocker, not an assumed alert.
Synthetic `/health`, public smoke, and private-deny checks run alongside;
p95 comes from Worker logs/analytics as configured. Bot traffic, rate limits,
backup jobs, preview branches, and Actions minutes are all on the operating
dashboard. Cost-amplification controls (rate/upload/AI caps) come from the
foundation threat model.

## 9. Self-host exit (Hetzner Docker/Dokploy)

Keep schemas, FK/CHECK constraints, SQL migrations, common JSONB/indexes, and
standard PostgreSQL roles/RLS; test migrations and restore on self-hosted
PostgreSQL of the same major version. Isolate Neon DSN/branching/API/metrics/
scale-to-zero in deploy/ops adapters, never in the domain model. Do not depend
on Neon Auth, Data API, Realtime, Functions, proprietary extensions, or the
PITR API without a replacement plan. The Neon serverless driver is HTTP/
WebSocket for edge runtimes; self-hosted PostgreSQL is TCP, and Cloudflare
Workers have no direct outbound TCP — so the exit path must be explicit:
(a) move the `editorial-studio` backend off Workers to Dokploy Docker on
Hetzner (has TCP), or (b) Hyperdrive (still a Cloudflare managed dependency,
counted in lock-in), or (c) a TCP tunnel/proxy. Wrapping the driver behind a
repository interface is necessary but not sufficient; the runtime-TCP
condition is part of the requirement. R2 remains a separate dependency;
media access goes through an S3-compatible adapter with revocation/cache
behaviour verified. Self-host only when managed cost, Free/Launch limits,
SLA/compliance, or control needs exceed real operating cost: PostgreSQL
backup/WAL, patching, HA, TLS, monitoring, restore, secret rotation, on-call.
One clearly-schematised database migrates far more easily than three.

## 10. Resource budget (Phase 1)

Planning workload: about 2,000 visitors/month. Goal: Neon $0/month if
feasible — not at any cost (§14 puts cost last in conflicts). Nothing in
this budget is measured yet; these are targets to operate within.

| Resource | Hard target (Free cap, §3) | Operating target | Alert |
|---|---|---|---|
| Compute | 100 CU-hours/month | ≤70 CU-hours/month | 70/85/95% |
| Storage | 1 GB | ≤0.7 GB | 70/85/95% |
| Egress | 5 GB/month | ≤3.5 GB/month | 70/85/95% |

Hard targets are the Neon Free ceilings and the budget ceiling; operating
targets leave headroom for backup, migrations, maintenance, and one-off
recovery work — all of which count toward compute and egress, not just
application traffic. The 70% operating targets (and the $0 goal) must never
justify reducing necessary security, integrity, or performance measures
(§14).

Levers — Phase 1 mandatory:

- Minimum compute 0.25 CU; autoscaling only when a real workload needs it.
  Scale-to-zero and connection pooling stay enabled (§3).
- Public blog published articles/listings are static-first (prerendered at
  publish/update time or an equivalently cacheable HTML output) and served
  through the Cloudflare CDN — cache hits never wake the database; no
  continuous polling, keep-alive, or health check may keep the database
  awake (§4).
- Muse work, outbox writes, auth, audit, and background jobs are
  event-driven and batched — no scheduled polling loops.
- Media in R2; PostgreSQL holds structured data and metadata only.
- Retention policies for AI memory/embeddings, logs, and article revisions
  are defined before those features grow storage, fitted to the 0.7 GB
  operating target.
- Local PostgreSQL for dev/CI/testing wherever possible; Neon is not a test
  fixture.
- Backup, migrations, and maintenance runs are budgeted as workload (§8),
  not free operations.

Future/gated: raising compute above 0.25 CU on measured need, a paid plan
(§13 step 3), retention changes that trade recall for budget — each needs
Michael's approval where it costs money or changes production.

Monitoring and forecast: usage (CU-hours, storage, egress per project) is
captured at least daily (§8) and projected to the end of the period;
alerts fire at 70/85/95% per resource with run-rate and forecast, to the
channel Michael chooses.

## 11. Performance budget and measurement method

Targets (to be validated by measurement — none measured yet):

| Target | Value |
|---|---|
| Public blog TTFB, CDN cache hit | ≤200 ms |
| LCP | ≤2.5 s |
| INP | ≤200 ms |
| CLS | ≤0.1 |
| DB query p95, warm | ≤50 ms |
| API request p95, warm | ≤300 ms |
| Public content cache hit rate | ≥95% |
| Animations/transitions | aim 60 FPS |

Measurement conditions must be stated with every result: device, network,
region, request type, and workload. Core Web Vitals are judged at p75 once
enough real-user data exists; lab numbers are labelled as lab numbers.

Engineering rules — Phase 1 mandatory:

- Optimise SQL, indexes, pagination, and pooling; avoid N+1 queries; reduce
  round trips and queries per request.
- AI workload runs asynchronously through queues, concurrency limits, and
  backpressure; never hold a database connection or transaction while
  waiting for AI. This is AI job scheduling — the transactional outbox stays
  inert in Phase 1 with no dispatcher (§5).
- Test cold (after scale-to-zero) and warm separately; report both.
- Run concurrent workload while Muse researches, processes, and publishes.
- Caches must never leak private or per-user data (acceptance §16.4).
- Report measured performance, not theory; forecasts and assumptions are
  labelled as such.

Relationship to the §7 triggers: the §7 p95 thresholds (DB >100 ms, dynamic
request >500 ms) are split-investigation triggers, deliberately looser than
these product targets. Missing a §11 target is a performance problem to fix
through §13 steps 1–2; crossing a §7 trigger for its stated duration is what
opens a scaling/split investigation, and the §7 split decision additionally
requires the §7 decision conditions (public workload share plus sustained
crossing of the looser §7 p95 thresholds). The two sets must not be
conflated.

## 12. Benchmark and capacity method

Capacity claims need evidence. Scenarios to simulate: 2,000 visitors/month
(Phase 1 planning load), 10,000 (growth), 50,000 (long-term); peak traffic
and concurrent requests; Muse researching/processing/publishing while users
browse; cold start after scale-to-zero; backup and publishing workflows.

Visitors/month alone is not a workload: every run must state request rate,
concurrency, cache hit rate, read/write ratio, query complexity, and
database active time.

Report per run: p50/p95/p99 latency, throughput, error rate, compute
utilisation and projected CU-hours, storage growth, egress, cache hit rate,
cold-start latency, projected infrastructure cost, and the bottlenecks
found with the optimisations applied.

Rules: prefer local/test environments; no stress test on the Neon
`production` branch and no significant Free quota consumption without
Michael's explicit approval in the implementation change (production
benchmark/stress is a §5 exception, not granted here). Free-plan
sufficiency is not claimed without suitable
evidence. Measured results and forecasts/assumptions are reported separately
(§4 marks which is which today — all assumptions).

## 13. Scaling order and approval gates

When a budget or threshold is threatened, act in this order:

1. Optimise queries, indexes, caching, and application architecture.
2. Optimise background jobs, Muse processing, and resource use.
3. Evaluate Neon Launch cost/benefit (paid — Michael approves).
4. Consider splitting `public_read` into a second project for workload,
   performance, and fault isolation (→ option D via the §7 procedure).
5. Split community/editorial only when real data proves the need (→ option A
   as an end state, not a default).
6. Evaluate Hetzner self-host (§9).

Rules: a resource increase alone never auto-starts a split — the §7 decision
conditions and Michael's approval still apply; conversely the §7 thresholds
do not force a split when steps 1–3 resolve the pressure. Before any split,
consistency, privacy revocation, synchronisation, failure recovery, and
rollback must be resolved (§7 procedure, including the revocation-during-split
test). Any paid upgrade, new project, or production architecture change
needs Michael's explicit approval.

## 14. Priorities and principles

Conflict order (highest first): Security & Privacy > Data Integrity &
Consistency > Reliability & Recoverability > Performance & UX >
Maintainability & Simplicity > Cost Efficiency. Conflicts are resolved in
this order and the decision is recorded.

Core principles: Managed First; Self-hostable by Design; Modular Monolith
First; Single Source of Truth; Event-driven Architecture; Database
Portability; Performance by Design; Security by Design; Minimal
Maintenance; Evidence-based Scaling.

Goal: a modern, fast, safe, stable, maintainable, scalable platform at
reasonable cost — not $0 at any price. The 70% operating targets and the $0
goal never justify reducing necessary security, integrity, or performance.

## 15. Phase 1 (mandatory) vs future (gated)

| Area | Phase 1 — mandatory | Future — gated (evidence/approval first) |
|---|---|---|
| Neon project | The existing `essexfr-platform` project only; `production` branch untouched by agents | Second project (option D), further splits (option A) via §7/§13 |
| Production branch | Untouched in this change: no writes, schema changes, or experimental workloads; no backup/usage/benchmark access | Scheduled read-only backup dump/usage capture, production benchmark/stress, or any other production-branch work — only with Michael's explicit approval in the implementation change (§5) |
| Plan | Free | Neon Launch evaluation (§13 step 3) or higher, Michael approves |
| Database | One database; schemas `identity`/`editorial`/`publishing`/`public_read`/`audit`; native FK/JOIN/ACID; least privilege per schema | Logical split at measured thresholds only |
| Outbox | Inert rows in publish/revoke transactions | Dispatcher/consumers when a real consumer exists |
| Rendering — public blog | Static-first published articles/listings (prerendered at publish/update time or an equivalently cacheable HTML output) served through the Cloudflare CDN; cache hits never wake the database | Static-copy storage/regeneration mechanism (edge cache vs snapshot/object storage) chosen at implementation, gated by benchmark + revocation proof |
| Rendering — Personal Wall / dynamic | SSR/API from Postgres as needed for the owner-only Wall and dynamic/personalized/API/search-discovery paths; private responses `no-store` | — |
| Community | None (no social/signup tables) | Community module when a real workload exists |
| Auth | Existing-identity audit, then a chosen provider in `identity` | Provider migration is a deliberate change; no Neon Managed Auth |
| Media | R2 public-assets vs private-media split by revocability | Independent backup copy as data value grows |
| Dev/CI | Local PostgreSQL preferred | — |
| AI workload | Async, batched, backpressured, retention-defined | Growth of AI memory/embedding retention, measured |
| Self-host | Portability rules held (§9) | Hetzner evaluation (§13 step 6) |
| Connections | No MCP/API-key wiring in this change | Wiring is separately approved implementation work |

Roadmap (small): Phase 1 — this decision record plus the gated implementation
tasks in tasks.md — delivers the research database foundation for the public
blog and the owner-only Personal Wall with Muse drafting. Later phases
(community features, public-read project split, self-host evaluation) start
only from measured need and Michael's approval, in the §13 order. The two
repositories stay as they are: `essexfr-platform` (Master OpenSpec, API
contract, acceptance) and `editorial-studio` (schema/migrations, backend).

## 16. Acceptance scenarios

1. Constraints: invalid status/visibility, orphan citation, duplicate slug
   in scope, duplicate `external_submission_id` rejected; author/article/
   revision FKs enforced. Synthetic seed only.
2. Privileges: public role reads exactly `public_read`, denied on `identity`,
   `editorial`, `audit`; backend role has no DDL; migration role exists only
   in the pipeline. Pooled connections leak no `search_path`/RLS context
   between requests.
3. Publish: Muse submission lands PRIVATE DRAFT/PENDING_REVIEW; only
   Michael's approval creates a public pointer; retry with same key creates
   no duplicate; same key/different hash conflicts; crash mid-transaction
   leaves nothing half-published.
4. Private leak: anonymous/public API, SSR, sitemap, OG, search index, CDN,
   and R2 URLs expose no draft/private content or unapproved citations —
   tested via deep link, alternate slug, and cache hit.
5. Revocation: Public→Private blocks at the gateway even while purge/index
   lags; private responses `no-store`; purge/invalidation plus anonymous
   re-test; DB/R2 error denies. Third-party copy limits stated.
6. Projection/outbox: duplicate/out-of-order/retried events never re-publish
   a revoked article; reconciliation detects drift and replay repairs it;
   Phase 1 same-database pointer+projection update is atomic. Revoke during
   a split backfill is never served from the destination (§7).
7. Backup/DR: manifest/checksum present, encryption-key recovery works,
   restore drill passes data, schema, extension, role, and permission tests,
   job failure alerts, dump egress/Actions minutes measured; the job's
   `production`-branch access is approved in its implementation change (§5);
   RPO/RTO values set by Michael as a decision gate and informed by measured
   dump cadence and restore time; a backup counts as successful only once
   restore-verified.
8. Quota/perf: simulated 70/85/95% usage and stale telemetry alert the right
   person; CU, egress, storage, cold-start TTFB, p95, and pool wait measured
   on preview; no 500/2k/10k MAU capacity claim from MAU alone.
9. Migration/cross-repo: `editorial-studio` migrations run sequentially with
   forward/rollback tested on synthetic DB; platform uses only supported API
   contract versions; preview branches contain no sensitive data and are not
   assumed protected on Free.
10. Resource budget: run-rate and end-of-period forecast alerts fire to the
    designated channel at 70/85/95% of CU-hours, storage, and egress; no
    polling/keep-alive/health check defeats scale-to-zero; backup, migration,
    and maintenance runs appear in the accounting; no security, integrity, or
    performance control is weakened to hit the 70% operating target.
11. Performance budget: a reported result states device, network, region,
    request type, workload, and cold/warm state; concurrent Muse load is
    included; caches leak no private or per-user data; measured results and
    forecasts are separated.
12. Benchmark evidence: 2k/10k/50k runs report the full §12 metric set from
    local/test environments; any run on the Neon `production` branch or with
    significant Free quota consumption has Michael's prior explicit approval
    in the implementation change (§5); no Free-sufficiency claim stands
    without evidence.
13. Scaling order/approval: a change that proposes a split or paid upgrade
    while earlier §13 steps are untried is rejected or reworked; a resource
    increase alone does not trigger a split; any paid upgrade, new project,
    or production architecture change carries Michael's explicit approval.
14. Priority order: a conflict is resolved in the §14 order and the decision
    is recorded (e.g. a security control is kept even when it costs budget).
15. Approved-project guardrail: proposals to create another Neon project,
    upgrade the plan, enable Neon Managed Auth or additional backend
    services, or touch the `production` branch are rejected without
    Michael's explicit approval; future production-branch work (backup dump,
    usage capture, production benchmarks) needs his explicit approval in
    the implementation change — this change grants no such exception;
    experiments run on a child/dev branch or local PostgreSQL;
    documentation records identifiers only, never connection strings or
    secret values.

## 17. Decisions for Michael / open items

Closed 2026-12-25: Michael approved option C (one project in Phase 1) and
manually created the single Phase 1 Neon project — name `essexfr-platform`,
Project ID `late-band-72193016`, Organisation ID
`org-broad-bread-41363774`, AWS US West 2 (Oregon), PostgreSQL 18,
PostgreSQL only, Free plan, default branch `production` (usage 0 at
screenshot time). These IDs are identifiers for the record, not credentials;
connection strings and secret values are never recorded. Agents do not touch
the `production` branch; experiments use a child/dev branch or local
PostgreSQL. This change authorises no production-branch work: future
scheduled read-only backup dump/usage capture, production benchmark/stress,
or any other production-branch work needs his explicit approval in the
implementation change. No second project, plan upgrade, Neon Managed Auth,
or additional backend service without his explicit approval; no MCP/API-key
connection in this change.

Still open for Michael:

- Explicit RPO and RTO values — a decision and acceptance gate (§8). This
  record does not invent them; measured dump cadence and restore times
  inform the choice.
- Auth provider/reuse after existing-identity audit; which articles/media are
  revocable (public-assets cannot guarantee recall of every copy).
- Encryption-key custody; retention vs egress/sensitivity (§8/§10).

Unverified: Neon usage API for alerting; logical replication workflow on
the actual plan; route ownership and Worker secret separation; GitHub
Actions included minutes on the current account plan; Cloudflare/GitHub
prices/quotas at implementation time. No latency/traffic/cache-hit/egress
measurements exist yet — the §7 thresholds are design triggers, and the
§10–§12 budgets and targets are plans to validate, not results.

# Tasks — establish-research-database

Decision/spec tasks (this PR — documentation/OpenSpec only):

- [x] GPT-6 Sol independent evaluation of the 3-project proposal
      (verdict: NOT OK as-is; option C).
- [x] DeepSeek V4 Pro independent cross-check (PASS WITH FIXES, 5 MEDIUM +
      4 LOW; fixes applied in design.md, F1/F9 resolved against official
      Neon docs).
- [x] Verify Neon Free limits + pooling from official docs with sources and
      dates (design.md §3).
- [x] Record decision, rejected points, comparison, thresholds, backup/
      monitoring plan, self-host conditions, acceptance (design.md, spec).
- [x] Michael approved option C (2026-12-25) and manually created the single
      Phase 1 Neon project `essexfr-platform` (Free, AWS US West 2 (Oregon),
      PostgreSQL 18, PostgreSQL only, default branch `production`; Project
      ID `late-band-72193016`, Organisation ID `org-broad-bread-41363774`;
      usage 0 at screenshot time). Recorded as the approved project
      (design.md §5/§17, spec).
- [x] Record resource budget, performance budget, benchmark/capacity method,
      scaling order with approval gates, priority order, and Phase 1 vs
      future/gated table (design.md §10–§15; spec).
- [ ] Michael reviews and merges this PR (merge gate). Merging approves the
      documentation/contract only — it provisions and connects nothing.

Implementation tasks (gated; each needs its stated approval; none in this
PR. This PR authorises no Neon `production`-branch work and no MCP/API-key
connection — not even the read-only backup dump or usage capture below.
Scheduled backup/usage access, production benchmark/stress, or any other
production-branch work runs only with Michael's explicit approval in the
implementation change; until then work runs on a child/dev branch or local
PostgreSQL.)

- [x] Project provisioning — done differently than planned: Michael created
      the one Phase 1 project manually. Standing guardrails: no second
      project, plan upgrade, Neon Managed Auth, or additional managed
      backend service without Michael's explicit approval; any paid tier
      still needs his approval if Free proves insufficient.
- [ ] Michael sets explicit RPO and RTO values (decision/acceptance gate,
      design.md §8/§17); measured dump cadence and restore times inform the
      choice — do not invent values.
- [ ] Audit existing identity; choose auth provider/reuse for `identity`
      schema (blocker B4).
- [ ] `editorial-studio`: migrations for `identity`/`editorial`/`publishing`/
      `public_read`/`audit`, constraints, synthetic seed; forward/rollback
      tested on local PostgreSQL (preferred for dev/CI) and a synthetic
      child/dev branch.
- [ ] Roles/grants (migration/backend/public-read), pooled vs direct DSN
      handling, schema-qualified SQL; privilege and pool-context tests
      (acceptance §16.2).
- [ ] Projection + inert outbox in publish/revoke transactions; idempotency,
      private-leak, and revocation tests, including static content and media
      copies (acceptance §16.3–16.6).
- [ ] Backup job: automated encrypted `pg_dump` to private R2 + manifest,
      key custody/rotation, retention fitted to the storage/egress budget
      without weakening required coverage (a plan change is preferred over
      dropping backup coverage — design.md §8), egress + Actions-minutes
      budget, failure alert; R2 media excluded (private media: own
      inventory/versioning/backup + reference reconciliation); first restore
      drill in an isolated environment verifying data/schemas/extensions/
      roles/permissions, with measured RTO input (acceptance §16.7). A
      backup counts only once restore-verified. The scheduled dump is
      production-branch work — run only with Michael's explicit approval in
      this implementation change (design.md §5).
- [ ] Usage capture + end-of-period forecast + 70/85/95% alerts per resource
      (design.md §10); verify whether Neon usage API is automatable, else
      daily console procedure (release blocker until resolved). Production-
      branch access for capture needs Michael's explicit approval in this
      implementation change.
- [ ] Performance measurements per design.md §11: cold vs warm, DB query p95,
      API p95, TTFB/LCP/INP/CLS, cache hit rate, concurrent Muse load,
      cache-leak tests; report measured vs forecast separately.
- [ ] Benchmark runs per design.md §12: 2k/10k/50k visitors/month scenarios
      on local/test environments first (no stress test on the Neon
      `production` branch or significant Free quota without Michael's
      explicit approval in the implementation change); report the full
      metric set; recalibrate both the §7
      investigation thresholds and §11 performance targets from data.
- [ ] Self-host rehearsal: migrations + restore on same-major PostgreSQL;
      document runtime-TCP exit path (acceptance §16.9 / spec).

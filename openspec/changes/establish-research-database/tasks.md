# Tasks — establish-research-database

Decision/spec tasks (this PR):

- [x] GPT-6 Sol independent evaluation of the 3-project proposal
      (verdict: NOT OK as-is; option C).
- [x] DeepSeek V4 Pro independent cross-check (PASS WITH FIXES, 5 MEDIUM +
      4 LOW; fixes applied in design.md, F1/F9 resolved against official
      Neon docs).
- [x] Verify Neon Free limits + pooling from official docs with sources and
      dates (design.md §3).
- [x] Record decision, rejected points, comparison, thresholds, backup/
      monitoring plan, self-host conditions, acceptance (design.md, spec).
- [ ] Michael reviews and merges this PR (merge gate). Merging approves the
      topology/contract only — it does not provision anything.

Implementation tasks (gated; each needs its stated approval, none in this PR):

- [ ] Michael approves provisioning the single Phase 1 Neon project
      (name/region/account) and any paid tier if Free proves insufficient
      (blocker B7). No project is created before this.
- [ ] Audit existing identity; choose auth provider/reuse for `identity`
      schema (blocker B4).
- [ ] `editorial-studio`: migrations for `identity`/`editorial`/`publishing`/
      `public_read`/`audit`, constraints, synthetic seed; forward/rollback
      tested on local PostgreSQL and a synthetic Neon branch.
- [ ] Roles/grants (migration/backend/public-read), pooled vs direct DSN
      handling, schema-qualified SQL; privilege and pool-context tests
      (acceptance §10.2).
- [ ] Projection + inert outbox in publish/revoke transactions; idempotency,
      private-leak, and revocation tests (acceptance §10.3–10.6).
- [ ] Backup job: encrypted daily `pg_dump` to private R2 + manifest,
      key custody/rotation, egress + Actions-minutes budget, failure alert;
      first restore drill with measured RTO/RPO (acceptance §10.7).
- [ ] Usage capture + 70/85/95% alerts; verify whether Neon usage API is
      automatable, else daily console procedure (release blocker until
      resolved).
- [ ] Preview measurements: CU-hours, egress, storage growth, cold-start
      TTFB, p95 query/request, pool wait; recalibrate §7 thresholds from data.
- [ ] Self-host rehearsal: migrations + restore on same-major PostgreSQL;
      document runtime-TCP exit path (acceptance §10.9 / spec).

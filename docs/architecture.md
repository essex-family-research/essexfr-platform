# Architecture — EssexFR Research Platform

Master OpenSpec in this repository is the single source of requirements;
this file is a summary that points to the owning change. Backend, schema,
and migrations live in `editorial-studio`.

## Shape (Phase 1)

- `essexfr-platform`: Research Web (public blog + owner-only Personal Wall),
  Master OpenSpec, API contract, acceptance.
- `editorial-studio`: core backend Worker (modular monolith), Publishing
  API, all PostgreSQL schema/migrations.
- Media in R2, split by revocability: public-assets (CDN-cacheable,
  permanently public only) vs private-media (authorized gateway, no public
  URL). No binary media in Postgres.

## Database topology — decided 2026-12-25

One Neon project in Phase 1 (not three), one PostgreSQL database, schemas
per module: `identity`, `editorial`, `publishing`, `public_read` (projection,
never an authority), `audit`. Publish/revoke update the projection and an
inert transactional outbox in the same transaction; no queue/dispatcher until
a real consumer exists. A module moves to its own Neon project only at
measured thresholds — public read model first. Backup on Neon Free is
scheduled encrypted `pg_dump` to private R2 with restore drills (Neon Free
has no scheduled backups); usage is captured daily with 70/85/95% alerts
(Free has no spending notifications and 1-day monitoring retention).

Full decision record, rejected alternatives, verified Neon Free limits,
split thresholds/procedure, backup/monitoring plan, self-host exit
conditions, and acceptance scenarios:
`openspec/changes/establish-research-database/` (proposal, design, tasks,
specs/research-database).

Nothing here provisions a resource: creating the Neon project, buckets, or
any paid service still needs Michael's explicit approval at implementation
time.

# EssexFR Research Platform

Public Research Blog and Personal Wall for Essex Family Research.

## Status

Foundation merged (OpenSpec change `initialize-research-platform-foundation`).
Database topology decided 2026-12-25: option C — one Neon project in Phase 1
with schemas per module (see `docs/architecture.md` and OpenSpec change
`establish-research-database`). Michael approved option C and manually
created the Neon project `essexfr-platform` (Free plan, AWS US West 2
(Oregon), PostgreSQL 18, PostgreSQL only, default branch `production`;
Project ID `late-band-72193016`, Organisation ID
`org-broad-bread-41363774` — identifiers for the record, not credentials).
The documentation PR recording this decision is pending Michael's merge.

There is still no database implementation or connection: no schemas,
migrations, roles, application code, backup job, monitoring, measurements,
or benchmarks exist yet, and R2 buckets are not created. This repository
contains a minimal TypeScript Worker preview shell, CI, preview-deploy
automation, and documentation. Phase 1 features (blog, wall, publishing
API) land in later, separately approved changes.

Guardrails: this change touches no Neon resource — no writes, schema
changes, or experimental workloads. Agents must not touch the Neon project's
`production` branch — experiments use a child/dev branch or local
PostgreSQL. Any future production-branch work (scheduled read-only backup
dump or usage capture, production benchmark/stress, or anything else) is not
authorised here and needs Michael's explicit approval in the implementation
change. Do not create another Neon project, upgrade the plan, enable Neon
Managed Auth or other additional backend services, or record connection
strings/secret values without Michael's explicit approval.

## Commands

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm build
pnpm exec wrangler deploy --dry-run --config wrangler.preview.jsonc
```

## Deployment

- Pull requests into `main` run CI (typecheck, tests, build; no secrets).
- Merging into `main` deploys the **preview** Worker
  (`essexfr-platform-preview` on workers.dev) via GitHub Actions.
- There is no production deploy workflow. Production routing/DNS requires
  Michael's explicit approval in a later change.

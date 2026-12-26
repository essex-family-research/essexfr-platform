# EssexFR Research Platform

Public Research Blog and Personal Wall for Essex Family Research.

## Status

Foundation merged (OpenSpec change `initialize-research-platform-foundation`).
Database topology decided 2026-12-25: one Neon project in Phase 1 with
schemas per module — see `docs/architecture.md` and OpenSpec change
`establish-research-database`. This repository currently contains a minimal
TypeScript Worker preview shell, CI, and preview-deploy automation. Phase 1
features (blog, wall, database, publishing API) land in later, separately
approved changes; no Neon/R2 resource exists yet.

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

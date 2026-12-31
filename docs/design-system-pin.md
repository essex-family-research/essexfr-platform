# Shared Design System pin (Phase 1)

This repository pins the Essex Family Research Shared Design System and
Engineering Standards v1.0.0 as generated artifacts. Phase 1 adds pins/checks
and documentation only; **no Editor/Pages/Wall UI or visual output is switched
to shared Menubar/Footer or editorial CSS**. Visual adoption and real
auth/session integration are Phase 2+ with owner approval.

## Pinned release

- Canonical source: https://github.com/essex-family-research/essexfr-design-system
- Design System version: `1.0.0`
- Engineering Standards version: `1.0.0`
- Source reference: `1.0.0+tree.ea5e426a552ae4bb37aa2114e4ff737316870f86c420f96e067c643b12a5017c`
- Manifest SHA-256: `fd7dd64908442d86cc1b08891849b218014bce10d1d03ed215281da6f51eca00`
- Lock file: `design-system.lock.json`
- Generated artifacts: `src/generated/design-system/` (do not edit by hand)
- Local verifier: `scripts/check-design-system.mjs` (copied from canonical source)

## Commands

```bash
node scripts/check-design-system.mjs
# CI trusted verification against the official manifest:
node scripts/check-design-system.mjs \
  --official-manifest https://raw.githubusercontent.com/essex-family-research/essexfr-design-system/b2d2907ba7089553148bb8fc3145822b63000773/dist/manifest.json
```

CI runs the official-manifest check before typecheck, unit tests, build and
Wrangler dry-run. The URL uses the immutable canonical Phase 1 commit until the
owner merges and creates release tag `v1.0.0`; switch to the tag URL as part of
the release follow-up. The check is CI-only and not a runtime/build dependency.

## Updating and rollback

Updates happen only through a dedicated consumer PR using
`npm run export:pin -- --consumer ../platform` in the canonical repository.
Never hand-edit generated files or the lock. Rollback = revert the pin PR (or
restore the previous generated directory, check script and lock) and rerun the
check and existing gates. See `docs/consumer-integration.md` in the canonical
repository.

## Boundaries

- Writing/Editor still publishes only Platform, Discover and My Research
  articles; that scope is unchanged.
- No Jodit button/command, database migration, auth/session/cookie, DNS,
  routing, Worker-to-Worker dependency or production deploy change.
- Master OpenSpec remains `essex-family-research/essexfr-platform` `openspec/`.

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
- Source reference: `1.0.0+tree.d32e2bbd8466a3529b29b6ac3f8e28a30de8172da61436d155b1c8c6b94e46f4`
- Manifest SHA-256: `41b45998a6b4a494218cf16a197bf3abcfd25b745e44d3a4a696d9ccbc4a4855`
- Lock file: `design-system.lock.json`
- Generated artifacts: `src/generated/design-system/` (do not edit by hand)
- Local verifier: `scripts/check-design-system.mjs` (copied from canonical source)

## Commands

```bash
node scripts/check-design-system.mjs
# CI trusted verification against the official manifest:
node scripts/check-design-system.mjs \
  --official-manifest https://raw.githubusercontent.com/essex-family-research/essexfr-design-system/c582cea31c11f645e5640ef507a19ac0890dddb0/dist/manifest.json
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

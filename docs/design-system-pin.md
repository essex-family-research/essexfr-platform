# Shared Design System pin (Phase 1) + Phase 2 platform chrome adoption

This repository pins the Essex Family Research Shared Design System and
Engineering Standards v1.0.0 as generated artifacts. Phase 1 added
pins/checks and documentation only. Phase 2 adopts the canonical Menubar,
Footer, navigation config, behaviour and tokens on the platform shell through
a thin adapter (see "Phase 2 platform chrome adoption" below); the Editor
page and the frozen Phase 1 rollback document (`V50_SHELL=off`) are unchanged.

## Pinned release

- Canonical source: https://github.com/essex-family-research/essexfr-design-system
- Design System version: `1.0.0`
- Engineering Standards version: `1.0.0`
- Source reference: `1.0.0+tree.a84aca5f91bd8f964653c32af6755f2ac662044197bf04b805151ceb1e9b2e21`
- Manifest SHA-256: `0e0eedca6e288217ce1212f4b820b6b1fc3abb3bac959a206d0b54767b9776cd`
- Lock file: `design-system.lock.json`
- Generated artifacts: `src/generated/design-system/` (do not edit by hand)
- Local verifier: `scripts/check-design-system.mjs` (copied from canonical source)

## Commands

```bash
node scripts/check-design-system.mjs
# CI trusted verification against the official manifest:
node scripts/check-design-system.mjs \
  --official-manifest https://raw.githubusercontent.com/essex-family-research/essexfr-design-system/2d772dba86dac0b93a123f2c0e770260beea6d7c/dist/manifest.json
```

CI runs the official-manifest check before typecheck, unit tests, build and
Wrangler dry-run. The URL uses the immutable canonical Phase 1 commit until the
owner merges and creates release tag `v1.0.0`; switch to the tag URL as part of
the release follow-up. The check is CI-only and not a runtime/build dependency.


## Release verification and tag follow-up

Canonical PR
[`essexfr-design-system#1`](https://github.com/essex-family-research/essexfr-design-system/pull/1)
merged on 2027-01-01 as commit
`b6bf8731b48ebf70ee8bd993dc486efc23bb9669` (tree
`e464bf98296737e486316de3f1f6edb8b4ef6eef`); the PR records Independent QA
PASS on exact PR head `2d772dba86dac0b93a123f2c0e770260beea6d7c`.

Read-only verification against the merged commit (2027-01-01):

- Source-tree SHA-256
  `a84aca5f91bd8f964653c32af6755f2ac662044197bf04b805151ceb1e9b2e21`
  matches `dist/manifest.json` `sourceTreeSha256` and this repository's
  `design-system.lock.json`.
- `dist/manifest.json` SHA-256
  `0e0eedca6e288217ce1212f4b820b6b1fc3abb3bac959a206d0b54767b9776cd` and
  `dist/engineering-standards.manifest.json` SHA-256
  `fb15b94f48d3c36e96f241cebd7201eec7e71d243343698d8ae3483593eee007`
  match the lock; all 16 manifest-listed artifacts match their recorded
  SHA-256 and byte counts.
- No `v1.0.0` tag exists yet. Creating the immutable tag and GitHub Release
  is owner-gated; the CI official-manifest URL stays on the immutable
  pre-release commit SHA until then.

Post-merge owner steps (canonical `docs/versioning-and-release.md`):

1. Verify the actual merge commit, source-tree SHA and artifact checksums
   (above); do not assume the PR head SHA `2d772db…` is the release commit.
2. Owner creates the immutable tag `v1.0.0` on
   `b6bf8731b48ebf70ee8bd993dc486efc23bb9669` and pushes it; never move or
   delete it.
3. Publish the GitHub Release with `dist/manifest.json`,
   `dist/engineering-standards.manifest.json` and the source commit
   reference.
4. Confirm the raw tag URLs serve manifest SHA-256 `0e0eedca…` and standards
   manifest SHA-256 `fb15b94f…`.
5. Consumer follow-up PR: switch the `--official-manifest` URL in
   `.github/workflows/ci.yml` and the command above from commit SHA
   `2d772dba…` to the `v1.0.0` tag URL; rerun `pnpm design-system:check`
   and CI. The immutable commit SHA URL remains valid before the tag exists.

## Updating and rollback

Updates happen only through a dedicated consumer PR using
`npm run export:pin -- --consumer ../platform` in the canonical repository.
Never hand-edit generated files or the lock. Rollback = revert the pin PR (or
restore the previous generated directory, check script and lock) and rerun the
check and existing gates. See `docs/consumer-integration.md` in the canonical
repository.

## Phase 2 platform chrome adoption

The platform no longer ships its own Menubar/Footer markup, navigation data,
CSS or behaviour. The canonical generated artifacts are consumed directly:

- `src/shell/menubar.ts` is the thin adapter over
  `generated/design-system/menubar.mjs` + `footer.mjs` + `icons.mjs`. It
  supplies only platform wiring: real guest/member session state (name +
  @handle, never a fake login), environment-aware URLs (platform routes stay
  same-origin; public content links resolve to `https://essexfr.org`), the
  platform current/aria semantics, Notifications → `/wall/profile?section=email`,
  Profile → `/wall/profile`, Sign Out as a real same-origin POST form to
  `/wall/logout`, the canonical mobile panel's sidebar destinations
  (Discover / My research / Write / Settings + grant-gated Admin), and the
  dashboard burger breakpoint hook (`site-header--dash`).
- `src/shell/menubar-css.ts` exports the canonical `menubar.css`, `footer.css`
  and the canonical `tokens.json` custom properties, followed by a small
  platform layout-integration sheet (fixed-bar offsets for sidebar/dashboard
  sheets, page padding standard, `body.menu-open` page-behind blur, mobile
  auth visibility inside the authenticated header, POST sign-out button).
- `src/shell/menubar-script.ts` re-exports the canonical `menubar-behaviour.mjs`
  with its CSP hash; `SHELL_SCRIPT` keeps only the platform generic dropdown
  and toast behaviour (the retired burger/mega code is removed).
- The canonical menubar brand assets (`/wood-logo-144.webp`,
  `/wood-logo-288.webp`, copied byte-identical from the static-page repository)
  are added under `public/` with cache headers; `/logo-wood.svg` is the shared
  Footer brand mark.
- `src/shell/nav.ts` keeps only platform-owned routes, sidebar slots,
  `/community` routes and the monogram helper; the duplicate Menubar/Footer
  navigation data is removed. `SHELL_CSS` no longer carries Footer rules; the
  guest Discover sheet no longer carries its own footer rules.
- `src/shell/legacy.ts` stays frozen for the byte-exact `V50_SHELL=off`
  rollback proof; `/editor/*` still renders `menubar: false` with no menubar
  CSS/markup/script and its CSP unchanged.

Verification: `node tools/e2e-chrome.mjs` starts the local preview Worker on
127.0.0.1:8806 and drives Playwright across desktop/tablet/mobile (canonical
markup, logo loading, hover/click/Escape/inert, `menu-open` blur, real-session
hook, mobile panel, `/community` guest route). No generated artifact or lock
file is edited in Phase 2.

## Boundaries

- Writing/Editor still publishes only Platform, Discover and My Research
  articles; that scope is unchanged.
- No Jodit button/command, database migration, auth/session/cookie, DNS,
  routing, Worker-to-Worker dependency or production deploy change.
- Master OpenSpec remains `essex-family-research/essexfr-platform` `openspec/`.

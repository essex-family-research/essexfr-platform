# Design — Phase 1: Shared Design System Foundation

## Context

Phase 0 is approved and merged into `essexfr-platform` `main` at
`929263c88baf6fdaeee4b61ac6b5aaf1305e1fd0` (PR #36). Its requirements in
`openspec/changes/unified-design-system-engineering-standards/` govern Phase 1.
The official design reference remains `static-page` at
`https://github.com/essex-family-research/static-page.git`, `origin/main`
`aeb0e311a3691b4e5d02a67fd65e62eabe8a406c`, with Menubar v11 and the existing
Footer as initial canonical design and PR #12's relative `/maps/` `/wills/`
navigation changes preserved.

Phase 0 already surveyed the four repositories; Phase 1 does not repeat that
survey. Existing facts reused: static-page tokens/shell/typography in
`src/styles/global.css`, Menubar v11 in `src/components/Menubar.astro` (markup,
compact embedded CSS, inline behaviour, dormant session hook, preview auth
URLs), Footer markup in `src/layouts/Base.astro`, 21 Learning articles data,
Learning/Mysteries current CSS sizes (760/752/960, no Reading/Wide/Full modes),
platform tokens in `src/design/tokens.ts` (`--colors-*`, 1120 wrap, 768/960/1120
breakpoints), platform/static-page/collections have Playwright E2E and CI;
collections `maps.css` formatting debt is tracked separately and is not part of
Phase 1. Phase 1 changes no website UI.

## Goals / Non-Goals

**Goals:**

- One readable canonical Design System source with tokens, typography, colours,
  spacing, radii, breakpoints, Editorial Layout Contract styles, SVG icons,
  single navigation configuration and shared Menubar v11/Footer renderers.
- Deterministic generator producing readable artifacts with version, source
  reference, generator version and SHA-256 checksum manifest.
- Versioning, consumer pin/lock workflow, CI drift detection, update and
  rollback; each consumer builds/tests/deploys independently with no runtime
  dependency.
- Phase 2-ready Astro and Worker SSR adapters for shared Menubar/Footer; reuse
  existing static-page implementation, no competing version.
- Mandatory Human Maintenance Guide and Engineering Standards publication/pins.
- Complete test matrix, quality gates and Independent QA.

**Non-Goals (Phase 1):**

- No website UI change/adoption of Menubar/Footer/editorial styles (Phase 2+).
- No Jodit editing features, schema/DB migration, auth/session/cookie/DNS/
  routing change, Cloudflare Worker for the design system, production deploy or
  merge without owner approval.
- No new icon library dependency and no full Jodit ribbon icon migration
  (Phase 4).
- No Learning/Mysteries content/image/caption/citation/source changes.
- No repository creation before owner approves the repository plan below.

## Repository evaluation and concrete plan

### Options evaluated

| Option | Assessment |
|---|---|
| **A. Separate repository `essex-family-research/essexfr-design-system` (recommended, requires owner approval before creation)** | Clear ownership for a system shared by four repos; independent version tags/release/CI; keeps application Worker repos focused; generated artifacts copied/pinned into consumers; no runtime/Worker dependency; no monorepo; no private registry needed. Cost: one repository/CI/branch-protection setup and cross-repo sync PRs. |
| B. Directory `essexfr-platform/design-system/` (Phase 0 D2 fallback) | No new repo/permissions; artifacts and generator live beside the platform Worker docs/OpenSpec. Cost: design system release/tagging entangled with platform releases; less natural ownership for static-page/collections. Same structure/generator if used. |
| C. Monorepo | Rejected by Phase 0 (breaks independent repos/CI/deploy). |
| D. npm package / private registry | Rejected: registry infrastructure and build coupling not needed; Generated Artifacts + Version Check approved. |
| E. Copy CSS by hand | Rejected: current drift (three token schemes, blue Wills palette, three icon sets). |

**Recommendation:** Option A — create
`https://github.com/essex-family-research/essexfr-design-system` after owner
approval (public repo, default branch `main`, feature branches only, CI without
secrets). If not approved, use Option B with the identical layout below. This
is a location decision only; Phase 0 `unified-design-system` requirements are
unchanged. No repository is created in this planning turn.

### Proposed repository structure

```
essexfr-design-system/
  README.md
  AGENTS.md                      # Engineering Standards pin/reference only
  THIRD_PARTY_NOTICES.md         # dev tooling licences (if any)
  package.json                   # type: module; scripts; devDependencies only
  tsconfig.json                  # strict TS for source/generator/tests
  .editorconfig
  .prettierrc.json
  stylelint.config.mjs
  docs/
    architecture.md
    layout-contract.md           # contract v1 values, current-vs-target note
    versioning-and-release.md
    consumer-integration.md
    human-maintenance-guide.md   # mandatory deliverable
    engineering-standards.md     # canonical approved standards + version header
  src/
    version.ts                   # design-system + layout-contract versions
    tokens/
      colors.ts
      typography.ts
      spacing.ts
      radii.ts
      breakpoints.ts
      shadows.ts
      index.ts                   # validates + exports canonical token tree
    layout/
      contract.ts                # Reading/Wide/Full + container/padding
      editorial.css              # readable source CSS template
    icons/
      registry.ts                # named SVG data + validation metadata
      render.ts                  # safe SVG string renderer
    navigation/
      config.ts                  # single source; seeded from static-page v11 + PR #12
      model.ts                   # render context + escaping helpers
    menubar/
      render.ts                  # shared Menubar v11 renderer
      menubar.css                # readable source CSS (from Menubar.astro v11)
      behaviour.ts               # shared interaction script source
    footer/
      render.ts                  # shared Footer renderer (from Base.astro)
      footer.css
    adapters/
      astro.ts                   # thin context/CSS/script helper (no Astro dep)
      worker.ts                  # thin Worker SSR helper (no framework dep)
    standards/
      manifest.ts                # standards version metadata
    generator/
      generate.ts                # CLI entry: generate / --check
      manifest.ts
      checksum.ts
      source-tree.ts
      writers.ts
    consumer/
      check-design-system.ts     # generated/copied verifier template (local only)
  tests/
    tokens.test.ts
    generator-determinism.test.ts
    version-checksum.test.ts
    drift.test.ts
    icons.test.ts
    editorial-css.test.ts
    layout-contract.test.ts
    navigation.test.ts
    menubar-footer.test.ts
    consumer-integration.test.ts
    independent-build.test.ts
    rollback.test.ts
    standards.test.ts
  dist/                          # committed generated artifacts for current version
    manifest.json
    tokens.css
    tokens.json
    editorial.css
    icons.json
    icons.mjs
    navigation.json
    menubar.css
    menubar.mjs
    menubar-behaviour.mjs
    footer.css
    footer.mjs
    adapters/astro.mjs
    adapters/worker.mjs
    engineering-standards.md
    engineering-standards.manifest.json
  .github/workflows/ci.yml
```

The design-system repo is not a Worker and has no runtime service. It may be
public or private; consumers only need checked-in artifacts at runtime. No
package is published to npm.

## Decisions

### D1. Source language and tooling — simple readable TypeScript

- Source, generator and tests are readable TypeScript (`strict: true`) compiled
  by `tsc` to an ignored `build/` directory and executed with Node 22; tests
  use Node's built-in `node:test` runner. No framework/transpiler runtime
  dependency and no runtime `dependencies` at all.
- Dev-only tooling: `typescript`, `prettier`, `stylelint`,
  `stylelint-config-standard`, `@types/node` (versions pinned; licence entries
  in `THIRD_PARTY_NOTICES.md`). No ESLint unless Phase 1 evidence shows native
  `tsc` strict + Prettier leaves a real gap; no duplicate tools.
- Source CSS lives in readable `.css` files formatted one declaration per line
  (Prettier/Stylelint). The generator only inlines token values/headers; it
  never minifies. Production minification remains consumer build tooling.
- Rationale: matches Engineering Standards/TS ecosystem, keeps generator
  human-readable and testable without a framework; a developer edits a token or
  CSS/TS file and runs documented commands.

### D2. Canonical tokens (sourced from verified static-page baseline)

Colour tokens (canonical CSS names `--efr-*`; values from static-page
`global.css`; existing semantic tokens from platform `tokens.ts` where needed):

| Canonical token | Value | Source |
|---|---|---|
| `--efr-color-accent` | `#8b071c` | static `--red` |
| `--efr-color-accent-bright` | `#a81735` | static `--red-bright` |
| `--efr-color-ink` | `#1d1d1f` | static/platform |
| `--efr-color-title` | `#000000` | static `--title` |
| `--efr-color-gray` | `#5f5f64` | static/platform |
| `--efr-color-bg` | `#fbfbfd` | static/platform |
| `--efr-color-tile` | `#f5f5f7` | static/platform |
| `--efr-color-cream` | `#fdf6f2` | static/platform |
| `--efr-color-blue` | `#0066cc` | static inline-link blue |
| `--efr-color-surface` | `#ffffff` | platform |
| `--efr-color-footer-bg` | `#eceef1` | platform |
| `--efr-color-footer-text` | `#3f3f44` | platform |
| `--efr-color-footer-muted` | `#5f5f64` | platform |
| `--efr-color-on-accent` | `#ffffff` | platform |
| `--efr-color-menu-bg` | `#fffdfa` | platform |
| `--efr-color-article-body` | `#333338` | static `.article-body` (semantic token preserving current article text; no new decorative colour) |

Typography: sans `-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif`;
serif `ui-serif, Georgia, Cambria, "Times New Roman", serif`; h1
`clamp(34px, 7vw, 76px)`; h2 `clamp(27px, 5vw, 56px)`; h3 `clamp(21px, 2.4vw, 28px)`;
body/sub `clamp(15.5px, 2.4vw, 23px)`; small `clamp(13.5px, 1.2vw, 15.5px)`;
kicker `clamp(13px, 1.6vw, 15px)`; mobile h1/h2 `clamp(30px, 8.6vw, 38px)` /
`clamp(25px, 7vw, 32px)`; h1 line-height 1.04, h2 1.08, h1 letter-spacing
`-0.018em`; article body 19px / 1.68 serif, lede 21px.
Spacing: section-pad `clamp(64px, 9vw, 110px)`, shell-max `1280px`, shell-pad
`22px`, shell-pad-sm `16px`, shell-top/bottom `22px`, menubar height `52px`.
Radius: card `18px`, figure `10px`, control `12px`, pill `999px`.
Shadows: card `0 18px 38px rgba(60, 30, 20, 0.12)` (static baseline; platform
subtle two-layer shadow is recorded divergence for owner-approved migration,
not silently changed); divider `1px solid rgba(29, 29, 31, 0.08)`.
Breakpoints: mobile `≤760px`, tablet `761–999px`, desktop `≥1000px` (contract
v1; platform 768/960/1120 migration is Phase 2+).
Excluded from Phase 1 canonical palette: Wills blue `#0071e3`/green `#248a3d`
and editor `#7a1f2b`; recorded divergences for Phase 2/3 owner-approved visual
migration. No new red/yellow/decorative colours are introduced.

### D3. Editorial Layout Contract styles

- `src/layout/contract.ts` holds contract v1 values: container max 1280px;
  padding 22px desktop/tablet, 16px mobile; breakpoints mobile ≤760, tablet
  761–999, desktop ≥1000; Reading 800/752/358; Wide 1000/776/358; Full
  1236/776/358 (desktop 1440/tablet 820/mobile 390).
- Generated `editorial.css` exposes semantic variables (`--efr-editorial-container`,
  `--efr-editorial-padding`, `--efr-article-reading`, `--efr-article-wide`,
  `--efr-article-full`) and readable classes/attributes for a future
  `.efr-article` container with width modes (`data-efr-width="reading|wide|full"`)
  using responsive `min()`/`max-width` limits, never fixed widths, plus media
  queries at 760/1000px. Shared editorial typography/figure/table/blockquote/
  citation primitives derive only from canonical tokens.
- Phase 1 does NOT apply this CSS to consumer pages; Learning/Mysteries current
  CSS (760/752/960; no modes) remains unchanged. `docs/layout-contract.md`
  records target vs current baseline and Phase 2 adoption plan.

### D4. Icon registry

- Source `src/icons/registry.ts` holds a data-only record keyed by stable
  kebab-case ID: `{ id, paths, source }` with fixed 24×24 viewBox, stroke 1.7,
  round caps/joins, `currentColor`; sizes come from CSS tokens (18px default,
  22px ribbon tiles). Paths already present in static-page/editor are reused
  when semantically correct; no new icon library dependency.
- Phase 1 initial icons cover shared chrome needs: account/avatar, SVG
  menu/burger replacement (replacing `&#9776;` in the shared renderer), close,
  list/TOC icons and shared navigation/reader controls; full Jodit ribbon icon
  migration remains Phase 4. Icons registry is extensible for later phases.
- Validation rejects malformed XML/paths, script/event attributes, external
  URIs, duplicate/bad IDs, wrong viewBox/stroke and substitute Unicode/emoji
  glyphs (intentional typographic marks such as B/I/U/S may be registered mark
  controls later). `renderIcon(id)` returns escaped safe SVG with `aria-hidden`
  and `focusable="false"`; owning controls supply accessible names/tooltips.
- Generator emits `icons.json` and `icons.mjs` (render helper) with metadata and
  checksums.

### D5. Shared navigation, Menubar v11, Footer and adapters

- `src/navigation/config.ts` is the single source of truth seeded from
  static-page `origin/main` v11 Menubar/Footer: main nav (Home, Collections
  mega, Learning, Mysteries mega, Community), account/guest/mobile structures,
  Footer brand/Explore/About/Sources/note, and link metadata. PR #12 relative
  `/maps/` and `/wills/` targets (including Parishes and How to read a will
  targets) are encoded in config and covered by tests; older absolute URLs on
  `main` are not reintroduced.
- Environment-dependent values (Community/auth/profile/sign-out URLs and real
  session state) are supplied by consumer render context, not hardcoded in the
  shared renderer. Preview `workers.dev` URLs from static-page are reference
  data only and MUST NOT be shipped as production defaults.
- `src/menubar/render.ts` + `menubar.css` + `behaviour.ts` reuse the approved
  Menubar v11 markup structure/classes/ARIA/behaviour (hover/click, outside
  click, Escape focus return, `inert`, mobile panel, page-behind hook) with CSS
  formatted readably in the canonical repo. No redesigned or competing Menubar
  is created. `src/footer/render.ts` + `footer.css` extract the Footer from
  `Base.astro`; duplicate hidden `.foot-links` is not carried forward.
- Render model (framework-agnostic):
  `{ pathname, session: { state: "guest" | "authenticated", name?, handle? },
    auth: { signInUrl, signUpUrl, profileUrl, communityUrl, signOutUrl? },
    labels? }` plus optional `active` resolution from pathname. Renderers escape
  all text/attributes and accept only relative or `https:` URLs; unsafe schemes
  are rejected.
- Thin adapters: `adapters/astro.ts` exports `{ menubarCss, menubarScript,
  renderMenubar(model), renderFooter(model) }` helpers for a tiny Astro wrapper
  (no Astro dependency in core); `adapters/worker.ts` exports the same HTML/CSS/
  script helpers for Worker SSR string injection. Both adapters produce
  equivalent output for the same model and MUST NOT redefine navigation,
  markup, CSS or behaviour. No runtime dependency between Workers.
- Phase 1 delivers renderers/artifacts/tests only; no consumer page is switched
  to shared chrome. Phase 2 handles static-page/collections/platform adoption,
  real auth/session integration, sign-out and Platform sidebar compatibility
  according to Phase 0 acceptance criteria. Phase 1 does not change auth.

### D6. Deterministic generator and source reference

- Generator pipeline: load strict TS source (tokens/config/icons/layout/nav) →
  validate source → compute deterministic `sourceTreeSha256` from sorted source
  input paths + exact bytes → render readable artifact strings (tokens.css,
  tokens.json, editorial.css, icons.json/mjs, navigation.json, menubar/footer
  CSS/JS/HTML renderers, adapters, standards doc/manifest) → normalize LF
  newlines/sorted keys → write to `dist/` or compare (`--check`).
- Determinism rules: no timestamps, no random IDs, no OS-dependent paths, no
  absolute paths in output, sorted JSON keys/artifact listing, stable
  formatting. `sourceRef` is deterministic: `version` + `sourceTreeSha256`
  (release tag `vX.Y.Z` maps to the git commit in the repo). Artifacts do not
  embed the release commit SHA (which would break byte determinism); the
  manifest records `version`, `sourceRef`, `sourceTreeSha256`,
  `generatorVersion`, `layoutContractVersion`, per-artifact `sha256`, and
  regeneration/update instructions. Release tag/commit traceability comes from
  `git tag vX.Y.Z`/GitHub Release.
- Commands: `npm run build` (tsc), `npm run generate`, `npm run check`
  (regenerate to temp and compare with `dist/`), `npm test` (node:test on
  compiled tests), `npm run format:check`, `npm run lint:css`.
- `dist/` is committed. `--check` fails if generated bytes differ, manifest
  version/checksum mismatches, or files are missing/extra.

### D7. Manifest, checksums, consumer lock file

- `dist/manifest.json` shape:
  `{ schemaVersion: 1, version, sourceRef, sourceTreeSha256, generatorVersion,
     layoutContractVersion, instructions,
     artifacts: [{ path, sha256, bytes }] }` with sorted paths; manifest does
  not self-hash.
- Artifact header (first lines, appropriate comment syntax):
  version, artifact name, layout contract version (where applicable), source
  reference (`version` + tree hash), generator version and instruction to
  regenerate; not the artifact's own checksum (stored in manifest).
- Consumer generated layout (UI consumers):
  `src/generated/design-system/<artifact...>` plus `design-system.lock.json`:
  `{ schemaVersion: 1, version, sourceRef, sourceTreeSha256, generatorVersion,
     layoutContractVersion, manifestSha256, artifacts: [{ path, sha256 }] }`.
  Consumers also carry a small local verification script
  `scripts/check-design-system.mjs` (copied/generated from canonical template)
  that checks existence, headers, version match, manifest/lock checksum match,
  and no unexpected edits. It never contacts the design-system repo at runtime.
- `editorial-studio` receives the Engineering Standards pin/artifact only; no
  UI design artifacts.

### D8. Versioning, release, update and rollback

- Semantic versioning: `MAJOR` for breaking token/layout/markup/renderer
  changes, `MINOR` for additive tokens/icons/nav/components, `PATCH` for
  fixes; layout contract itself has its own version (v1.0.0). Release tags
  `vX.Y.Z` are immutable. `CHANGELOG.md` documents changes and consumer actions.
- Update workflow: canonical source change → tests/check → version bump →
  regenerate `dist/` → PR/merge in design-system repo (owner approval) → tag
  release → separate consumer PR per repo copies pinned artifacts, updates
  lock file, runs consumer check/tests → preview deploy (existing workflows
  only; no design-system secrets).
- Rollback: revert consumer lock/generated artifacts PR (or redeploy previous
  commit) to previous valid release; canonical repo unchanged; no runtime
  service/data migration involved. Independent rollback per repository.

### D9. CI strategy

- Canonical repo CI (no secrets): install (locked devDependencies), build
  TypeScript, `format:check`, `lint:css`, `npm test`, `npm run check` (drift
  detection against committed `dist/`), verify manifest/checksums/version. PR
  branch protection; no deploy workflow and no Worker.
- Consumer CI additions (separate PR per repo): run local
  `design-system:check` (or equivalent Node script) after install; verifies
  lock/artifacts/versions/checksums; existing typecheck/test/build gates stay.
  Standards pin check: verify generated standards artifact + pin version/hash
  match; AGENTS/OpenSpec/docs reference pinned version.
- Cross-repo freshness is explicit: consumers pin versions intentionally; the
  canonical repo provides a documented audit command/script that compares
  consumer lock files when repositories are checked out locally (optional, not
  a runtime dependency). Missing/invalid/mismatched local artifacts and stale
  canonical `dist/` always fail CI.
- All Phase 1 PRs require Independent QA on exact final head SHA; no merge or
  production deploy without owner approval.

### D10. Consumer integration strategy (Phase 1: pins/checks only, no UI wiring)

| Repository | Phase 1 generated content | CI addition | UI change |
|---|---|---|---|
| `static-page` | design-system artifacts + lock + local check script + standards pin | `design-system:check` + standards pin check | None |
| `collections` | design-system artifacts + lock + local check script + standards pin | same | None; `maps.css` formatting debt stays separate |
| `essexfr-platform` | design-system artifacts + lock + local check script + standards pin | same | None; Editor/Pages not switched |
| `editorial-studio` | Engineering Standards generated artifact + pin + check script only | standards pin check | None (backend has no UI) |

Each consumer PR is independent and rollbackable; no cross-repo runtime or
build dependency. `AGENTS.md`, `openspec/config.yaml` context and developer
docs reference the pinned standards/design-system version. The canonical repo
also stores the read-only `engineering-standards.md` and manifest; consumers
receive generated copies with version/checksum headers.

### D11. Human Maintenance Guide

`docs/human-maintenance-guide.md` in the canonical repo is mandatory and must
be usable without an AI agent. It covers, with exact source file, commands and
tests: change a colour; change a font; change article container size; change
Reading/Wide/Full widths; add/edit/remove a menu item; edit Footer; add/
replace an icon; regenerate/check artifacts; update a consumer pin; rollback a
consumer; build/deploy/rollback each Worker. Jodit ribbon button/command,
editorial block, validation, E2E and visual-baseline procedures are documented
when those phases exist, and the guide marks them honestly as pending Phase 4+
rather than describing unimplemented features as delivered.

## Test matrix

| Area | Test / verification | Key cases |
|---|---|---|
| Token validation | `tests/tokens.test.ts` | required groups, approved values/palette, valid hex/type/radius/breakpoints, no Wills blue/editor accent in canonical set |
| Deterministic generation | `tests/generator-determinism.test.ts` | two clean runs byte-identical; sorted output; no timestamps/paths; fixed sourceTreeSha256 |
| Version validation | `tests/version-checksum.test.ts` | semver, package/manifest/artifact version agreement, layout contract version, invalid version fails |
| Checksum validation | `tests/version-checksum.test.ts` | manifest sha256 matches bytes; tamper/missing/extra fails |
| Drift detection | `tests/drift.test.ts` | canonical `--check` fails on modified `dist/`; consumer check fails on manual edit/missing/version mismatch |
| SVG icon validity | `tests/icons.test.ts` | valid paths/viewBox/stroke, no scripts/events/external URLs, unique IDs, no glyph substitutes, renderer escaping |
| Editorial CSS validity | `tests/editorial-css.test.ts` | readable CSS parses, Stylelint passes, required variables/rules present, not minified |
| Responsive width contract | `tests/layout-contract.test.ts` | 1280/22/16 container, 800/1000/1236, 752/776/776, 358, 760/1000 breakpoints, responsive limits |
| Navigation/Menubar/Footer | `tests/navigation.test.ts`, `tests/menubar-footer.test.ts` | single config, PR #12 `/maps/` `/wills/`, v11 markup/classes/ARIA/behaviour hooks, Footer structure/no hidden duplicate, adapter parity, escaping |
| Consumer integration | `tests/consumer-integration.test.ts` + fixture consumer | lock/manifest/artifacts check passes; tamper/missing/version mismatch fails |
| Independent build | `tests/independent-build.test.ts` + consumer typecheck/test/build | no access to design-system repo or runtime service required |
| Rollback compatibility | `tests/rollback.test.ts` | previous valid lock/artifact fixture passes verification/build |
| Standards publication | `tests/standards.test.ts` | canonical manifest/version; consumer pin mismatch fails; single source |

Commands: canonical `npm run build && npm test && npm run check && npm run
format:check && npm run lint:css`; consumer `npm run design-system:check` plus
existing `typecheck`, tests and build. No test may be deleted, skipped or
weakened.

## Acceptance Criteria — Phase 1

Phase 1 implementation is accepted when:

1. Owner approves this Phase 1 plan and the canonical repository choice
   (recommended `essexfr-design-system`; fallback documented).
2. Canonical source exists at the approved location with the documented readable
   structure; no Worker/monorepo/runtime dependency/private npm requirement.
3. Canonical tokens/typography/colour/spacing/radius/breakpoints and Editorial
   Layout Contract v1 CSS are generated from readable source and validated.
4. Generator is deterministic (byte-identical repeated output), human-readable
   and produces manifest/artifacts with version, sourceRef, sourceTreeSha256,
   generatorVersion, layoutContractVersion, SHA-256 checksums and instructions.
5. Canonical CI drift check fails on stale/modified/missing artifacts or version
   mismatch; consumer CI check fails on manual artifact edits/missing/version
   mismatch; consumer pin/lock and rollback workflow are documented and tested.
6. Shared icon registry validates and renders safe SVG; initial set covers
   shared chrome; no Unicode/emoji substitute icons in generated/shared chrome.
7. Shared navigation config (single source, PR #12 links preserved), Menubar v11
   and Footer renderers/CSS/behaviour and Astro/Worker SSR adapters are ready
   with parity/safety tests; no competing Menubar/Footer and no Phase 1 UI
   change.
8. Engineering Standards canonical doc/manifest and generated pins exist in all
   four repositories with references in AGENTS/OpenSpec/docs/CI.
9. Human Maintenance Guide is complete for implemented Phase 1 tasks and honest
   about later-phase procedures.
10. Required test matrix and quality gates pass (format, lint, typecheck,
    tests, canonical check/build, consumer independent checks/build) on final
    PR head SHAs; Independent QA passes on exact final SHAs; no test weakening.
11. No Jodit advanced tool, database migration, auth/session/cookie/DNS/routing
    change, production deploy or merge occurred without owner approval;
    Learning/Mysteries content unchanged.

## Implementation PR plan

Small, independently reviewable PRs (each with tests + Independent QA):

- PR 1: canonical repo scaffold + Engineering Standards doc/manifest + tooling.
- PR 2: tokens/typography/colour/spacing/radius/breakpoints + validation tests.
- PR 3: editorial layout contract CSS + tests.
- PR 4: icon registry + renderer + initial icons + tests.
- PR 5: navigation config + Menubar v11/Footer renderers/CSS/behaviour +
  Astro/Worker adapters + parity/security tests.
- PR 6: deterministic generator + manifest/checksum/version + `dist/` +
  drift/determinism/rollback tests + canonical CI + release docs.
- PR 7: Human Maintenance Guide.
- PR 8–11 (one per consumer): generated artifact pin/lock/check script + CI +
  AGENTS/OpenSpec/docs references; no UI wiring.
- PR 12: canonical repo integration verification + full regression evidence.
No single PR spans multiple repositories' deployment; no production deploy.

## Rollback Strategy

- Phase 1 adds no runtime/schema/auth/DNS/routing change; rollback of a consumer
  PR reverts lock/artifacts/check-script/CI/docs to the previous state and the
  repo rebuilds/deploys independently.
- Canonical design-system releases are immutable tags; a faulty release is
  superseded by a new patch/minor/major tag, never rewritten. Consumers pin
  exact versions and can stay/revert independently.
- Generator/source changes are reverted in the canonical repo; committed
  `dist/` is regenerated deterministically. No database or content rollback is
  needed.
- If the separate repository approach is abandoned before adoption, the same
  source/artifacts can move to the documented fallback location without
  consumer runtime impact.

## Risks / Trade-offs

- **New repository creation approval/permissions** → planning presents concrete
  plan; creation is an explicit approval gate; fallback location keeps same
  structure.
- **Cross-repo drift / consumers forgetting updates** → lock + checksum +
  local CI check; optional audit script; explicit per-repo update PRs.
- **Determinism broken by timestamps/paths/commit SHA in artifacts** → no
  timestamps/absolute paths/commit SHA in artifacts; sourceTreeSha256 + release
  tag; determinism tests.
- **Extracting Menubar v11/Footer from Astro/inline CSS/JS risks behaviour or
  markup drift** → shared source reuses exact structure/behaviour, parity tests,
  no UI switch in Phase 1; auth/visual adoption verified in Phase 2.
- **Auth/session or preview URL leakage into shared chrome** → model injection
  + escaping + placeholder/reference data rules; no fake auth; Phase 2 AC.
- **CSS conflicts/global selector pollution** → shared CSS scoped/namespaced,
  no consumer application in Phase 1, readable source linted.
- **Scope creep into editor/UI/auth** → explicit non-goals, PR plan, acceptance
  criteria; Phase 1 no UI wiring.
- **Tooling dependencies/overhead** → devDependencies only, minimal justified
  set, licence notice, no runtime deps.
- **Source reference cannot contain own commit SHA deterministically** →
  content-addressed sourceTreeSha256 + release tag mapping; commit SHA recorded
  in release metadata/docs.

## Open Questions

None blocking. The repository location (`essexfr-design-system` recommended vs
fallback `essexfr-platform/design-system/`) is an explicit owner decision gate
before implementation; both use the same structure and generator. Tooling
evaluation can confirm Prettier/Stylelint config details during implementation
without changing this design.

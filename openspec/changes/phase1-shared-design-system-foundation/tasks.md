# Tasks — Phase 1: Shared Design System Foundation

Status: implementation complete and verified against the Phase 1 PR head SHAs.
Remaining unchecked: 8.2 (collections pin check/build/unit/e2e pass; CI
`security-audit`/trusted Independent QA pending separate PR #20 and reviewer
approval), 10.4 and 11.2 (owner approval/merge and immutable release tag
pending). See the PR reports for exact SHAs, checksums and Independent QA
results.

## 1. Repository decision and scaffold

- [x] 1.1 Obtain owner approval for the canonical repository location (`essexfr-design-system` separate repo or documented fallback) and verify no repository/Worker is created before approval.
- [x] 1.2 Create the approved canonical source repository structure, `AGENTS.md` standards pin, `THIRD_PARTY_NOTICES.md`, `tsconfig.json`, `.editorconfig`, `.prettierrc.json`, `stylelint.config.mjs` and `package.json` scripts; verify `npm install --ignore-scripts` then `npm run build`, `npm run format:check`, `npm run lint:css` run in an empty-skeleton state and only dev dependencies are present.
- [x] 1.3 Add `docs/architecture.md`, `docs/layout-contract.md`, `docs/versioning-and-release.md` and `docs/consumer-integration.md` outlining source structure, commands and workflows; verify documented commands match `package.json`.

## 2. Design tokens and typography

- [x] 2.1 Implement readable token sources for colour, typography, spacing, radius, shadows and breakpoints using the approved static-page baseline plus documented semantic tokens; verify `tests/tokens.test.ts` validates required names/values, approved palette and no excluded Wills/editor accent colours.
- [x] 2.2 Implement token validation and CSS/JSON emission helpers; verify invalid/missing token fixtures fail validation and valid output is readable CSS custom properties + sorted JSON.
- [x] 2.3 Document baseline values and recorded divergences (platform shadow/font/breakpoint, Wills palette, editor accent) in `docs/layout-contract.md`/tokens docs; verify documentation names current vs target values without changing consumer UI.

## 3. Editorial layout contract styles

- [x] 3.1 Implement `src/layout/contract.ts` for container 1280, padding 22/22/16, breakpoints 760/1000 and Reading/Wide/Full 800/1000/1236, 752/776/776, 358; verify `tests/layout-contract.test.ts` asserts every tier, responsive limits and contract version.
- [x] 3.2 Implement readable `src/layout/editorial.css` source with semantic variables, `.efr-article`/width-mode classes and responsive media queries derived from tokens; verify CSS parses, Stylelint passes, tests confirm required variables/rules and no minification.
- [x] 3.3 Record Phase 2 adoption mapping and current static-page CSS gaps in `docs/layout-contract.md`; verify no consumer page imports or applies generated editorial CSS in Phase 1.

## 4. SVG icon registry

- [x] 4.1 Implement readable `src/icons/registry.ts` seed with named initial shared-chrome icons reusing existing paths where appropriate and safe `renderIcon` helper; verify `tests/icons.test.ts` validates SVG syntax/viewBox/stroke/IDs, rejects scripts/events/external URLs/glyph substitutes and escapes rendered output.
- [x] 4.2 Generate deterministic `icons.json` and `icons.mjs` artifacts and include them in the manifest; verify renderer works in a Node fixture and manifest checksums match.
- [x] 4.3 Document icon registration and replacement procedure (including SVG menu/burger replacement for Menubar) in the maintenance guide; verify the documented example passes validation tests.

## 5. Shared navigation, Menubar v11, Footer and adapters

- [x] 5.1 Implement `src/navigation/config.ts` as the single source seeded from verified static-page v11 Menubar/Footer and PR #12 relative `/maps/` `/wills/` links; verify `tests/navigation.test.ts` checks groups/labels/targets, PR #12 links and config-only menu edits.
- [x] 5.2 Implement shared Menubar v11 renderer, readable CSS and behaviour module preserving static-page markup/classes/ARIA/hover-click/Escape/inert/mobile/page-behind contract; verify `tests/menubar-footer.test.ts` parity/focus/behaviour contract and no competing renderer.
- [x] 5.3 Extract shared Footer renderer/CSS from `Base.astro` structure without duplicate hidden `.foot-links`; verify tests compare structure/links/columns/note and canonical config use.
- [x] 5.4 Implement thin Astro and Worker SSR adapters plus rendered HTML escaping/URL safety; verify same model produces equivalent output across adapters and malicious session/label/URL fixtures are escaped or rejected.
- [x] 5.5 Verify Phase 1 does not switch live consumer pages to shared chrome, does not fake login/session state and leaves auth/session/cookie/DNS/routing untouched.

## 6. Deterministic generator, manifest and versioning

- [x] 6.1 Implement generator pipeline (`load → validate → sourceTreeSha256 → render → normalize → write/check`) with no timestamps/absolute paths/commit SHA in artifacts and with `generate`/`--check` commands; verify `tests/generator-determinism.test.ts` produces byte-identical output in two clean runs.
- [x] 6.2 Implement manifest + artifact headers with version, sourceRef, sourceTreeSha256, generatorVersion, layoutContractVersion, SHA-256 checksums and update instructions; verify `tests/version-checksum.test.ts` detects tampering/missing/extra/version mismatch.
- [x] 6.3 Add canonical `dist/` generation, `CHANGELOG.md`, release/tag workflow and rollback/update docs; verify `npm run check` passes on clean `dist/` and fails on a modified/stale fixture.
- [x] 6.4 Implement consumer lock-file format and local `check-design-system.mjs` template/verification; verify fixture consumer passes valid lock/artifacts and fails manual edit/missing/version mismatch without network access.

## 7. Engineering Standards publication and pins

- [x] 7.1 Publish canonical approved Engineering Standards doc + version manifest as generated artifacts with checksum/header; verify `tests/standards.test.ts` validates version/checksum and mismatch failure.
- [x] 7.2 Prepare per-consumer standards pins/references for `static-page`, `collections`, `essexfr-platform`, `editorial-studio` (AGENTS/OpenSpec config/docs/CI check) in separate PRs; verify each pin check fails on mismatch and no independent standards copy exists. — All four consumer PRs are open and pin source tree `a84aca5f...`; merge pending owner approval.

## 8. Consumer integration (pins/checks only, no UI change)

- [x] 8.1 Add generated design-system artifacts, `design-system.lock.json` and local check script to `static-page` in a dedicated PR; verify `design-system:check` + existing typecheck/test/build pass and no page UI/CSS is wired to shared artifacts.
- [ ] 8.2 Add generated artifacts/lock/check script to `collections` in a dedicated PR; verify check + existing gates pass, `maps.css` formatting debt remains separate and no UI changes. — Pin/lock/check added and local check/build/unit/e2e pass; CI `security-audit` is blocked by pre-existing high `ws` advisories (separate PR #20) and trusted Independent QA review is pending.
- [x] 8.3 Add generated artifacts/lock/check script to `essexfr-platform` in a dedicated PR; verify check + typecheck/test/build pass and Editor/Pages remain visually unchanged.
- [x] 8.4 Add standards-only generated artifact/pin/check to `editorial-studio` in a dedicated PR; verify check + typecheck/test/build pass.
- [x] 8.5 Add the local check commands to each consumer CI; verify a CI-equivalent run fails on a tampered artifact fixture and passes on the committed pin. — Added to all four consumer CI workflows; canonical tamper fixtures and consumer local checks pass (collections overall CI remains blocked by separate security/QA gates).

## 9. Human Maintenance Guide

- [x] 9.1 Write `docs/human-maintenance-guide.md` covering colour, font, container/width, menu, Footer, icon, regenerate/check, consumer pin update/rollback and Worker build/deploy/rollback, with exact files/commands/tests; verify a developer dry-run of each implemented Phase 1 procedure succeeds and later-phase Jodit/block/validation tasks are marked pending honestly.

## 10. CI, verification and quality gates

- [x] 10.1 Add canonical CI (format, lint, build, `node --test`, generator `--check`, manifest/checksum/version/drift validation) without secrets; verify it fails on a deliberate stale-dist/tamper branch and passes on the clean branch.
- [x] 10.2 Complete and run the design test matrix (tokens, determinism, version, checksum, drift, icons, editorial CSS, width contract, navigation/Menubar/Footer, consumer integration, independent build, rollback, standards); verify all required tests pass and negative fixtures fail as expected.
- [x] 10.3 Run consumer independent build/check verification in each repository; verify each builds/tests with only its own repository and pinned artifacts (no design-system runtime/network dependency).
- [ ] 10.4 Run full Phase 1 quality gates on final PR head SHAs and obtain Independent QA PASS from a separate agent; verify no test deleted/skipped/weakened, no unresolved regression and owner approval recorded before any merge. — QA PASS recorded; owner approval/merge pending.

## 11. Rollback and release readiness

- [x] 11.1 Implement/verify rollback fixture test (revert consumer to previous valid lock/artifacts, check + build pass) and document canonical tag/release/consumer rollback steps; verify rollback test passes without touching other repos/Workers.
- [ ] 11.2 Confirm no production deploy, database migration, auth/session/cookie/DNS/routing change, Learning/Mysteries content edit, or Phase 1 UI change occurred; verify with repository diffs and owner approval record. — repository diff audit complete; owner approval record pending.

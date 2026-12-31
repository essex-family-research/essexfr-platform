# Design — Phase 0: Unified Design System & Engineering Standards

## Context

See `proposal.md` for motivation. This design describes the current state that
constrains the approach, the decisions that govern Phases 0–10, and the
verification/rollback strategy for later implementation changes. Phase 0
implements no code, UI, schema, migration, authentication, DNS or routing
change.

Current state observed on 2026-12-31 (baseline references only):

- `essexfr-platform` (Worker SSR, TS strict): tokens in
  `src/design/tokens.ts` (`--colors-*`), `--spacing-wrap: 1120px`, breakpoints
  768/960/1120, blog article `760px` / `70ch`, editor `.ed-page` `820px` with a
  paper-like white sheet/shadow and `--burgundy: #7a1f2b`; CSS is embedded in
  TS template strings across shell/dashboard/editor/blog; no Prettier/ESLint/
  Stylelint/EditorConfig; `EDITOR_SCRIPT` is ~2,600 lines in one template string;
  98 ribbon controls = 38 real (37 unique acts) + 60 `data-soon` placeholders.
- `static-page` (Astro; official reference verified 2026-12-31 at `origin/main`
  `aeb0e311a3691b4e5d02a67fd65e62eabe8a406c`): tokens in
  `src/styles/global.css` (`--red: #8b071c`, `--ink: #1d1d1f`, etc.), v11 shell
  `1280px` / `22px` (`16px` ≤760px), Learning article reading `760px` desktop /
  `752px` below 1000px, feature figures `960px`; Menubar v11 merged and
  deployed as preview Worker version 29; Prettier + Stylelint + EditorConfig +
  `.zed` + CI gates, but Prettier/Stylelint scan only `src/styles/**/*.css`
  and `Menubar.astro` embedded CSS is still compact one-line; CSS audit records
  452 Stylelint findings, 340 colour literals and fragmented breakpoints; 21
  Learning articles live in `src/data/learning/articles.json`. Full reference
  verification is recorded in `## Static-page reference verification` below.
- `collections` (Astro): `wills.css` uses a blue accent (`#0071e3`) and green,
  `64rem` container; `maps.css` is committed minified one-line source and
  `1200px` container (v11 branch moves it to 1280/22); no Prettier/Stylelint/
  EditorConfig; risk-adaptive CI with OpenSpec validation, E2E, visual QA,
  security and Independent QA.
- `editorial-studio` (Worker API): strict TS, vitest (incl. DB suite), CI
  typecheck/test/build/dry-run; no Prettier/ESLint/EditorConfig; no UI design
  system.
- In-flight Menubar v11 work exists in `static-page`, `collections` and
  `essexfr-platform` branches/PRs. Phase 0 does not compete with it.
- Master OpenSpec lives in `essexfr-platform/openspec/`. Repository `AGENTS.md`
  files require feature branches, preview-only Worker configuration, no
  secrets, and owner approval for merges and production changes.

## Static-page reference verification (2026-12-31)

### Official repository, remote and safe fetch

- Repository URL: `https://github.com/essex-family-research/static-page.git`.
- The Mac mini clone's `origin` remote matches that URL (fetch/push).
- `git fetch origin --prune` was run; it updated remote-tracking refs only.
  No checkout/merge/reset was performed and no local uncommitted changes were
  overwritten (the local `feat/menubar-v11` worktree remained at `c710093`,
  clean; local `main` remained at `9095a6f`, untouched and behind).

### Verified refs and canonical source decision

| Ref | Commit SHA | Committed | Status / content |
|---|---|---|---|
| `origin/main` | `aeb0e311a3691b4e5d02a67fd65e62eabe8a406c` | 2026-12-31T12:19:08-07:00 | **Canonical reference.** Merge PR #11 (`feat/menubar-v11`) containing Menubar v11, CSS formatting/Stylelint baseline/audit, Learning floating TOC |
| `origin/feat/menubar-v11` | `c4404f00f267092db2207da34bfea416c9c8706c` | 2026-12-31T12:22:05-07:00 | Ahead 1 / behind 1 vs `main`; adds PR #12 same-domain `/maps/` `/wills/` hrefs (9 files, links/tests/OpenSpec only; no visual design change). Merged into this branch, not into `main` |
| `feat/same-domain-maps-wills-links` (PR #12 head) | `71bf2e98dd6726a7fc34ac95a7467df3dd124fd3` | merged 2026-12-31T19:22:05Z | Merged into `feat/menubar-v11`; remote branch deleted/pruned |
| local worktree `feat/menubar-v11` | `c710093fa58c9bc2b24f9434057276e97f3d985b` | 2026-12-31T12:18:11-07:00 | Behind `origin/main`; kept untouched; not used as canonical |

**Source branch/SHA used by Phase 0:** `main` at
`aeb0e311a3691b4e5d02a67fd65e62eabe8a406c` (inferred to match the deployed
preview build by timestamp/workflow — not directly verified by Git SHA in
deployment metadata). PR #12's relative link change is recorded as a pending
adjustment; it is not part of the canonical design reference until merged into
`main`.

### Cloudflare deployment status

- Cloudflare API access verified the account's Worker scripts:
  `static-page-preview`, `collections`, `editorial-studio-preview`,
  `essexfr-platform-preview`. There is no production `static-page` Worker
  script in the account.
- `static-page-preview` latest deployment:
  `e95a428b-509f-48a5-92ba-e5ec8d91c411`, version 29
  (`1cc12983-134f-4700-a35b-f7bb1d0718fe`), created
  `2026-12-31T19:19:36Z` (12:19:36 MST) — 28 seconds after the `origin/main`
  merge commit (`12:19:08 MST`). `.github/workflows/preview-deploy.yml`
  triggers only on pushes to `main`.
- **Directly verified:** Cloudflare API returns `static-page-preview` version
  29 created `2026-12-31T19:19:36Z`, deployment `e95a428b-509f-48a5-92ba-e5ec8d91c411`;
  `.github/workflows/preview-deploy.yml` triggers only on pushes to `main`; the
  Worker version metadata contains no Git SHA annotation; no production
  static-page Worker script exists in the account.
- **Inferred, not directly verified:** the deployed build corresponds to
  `origin/main` `aeb0e311a3691b4e5d02a67fd65e62eabe8a406c` because the
  deployment was created 28 seconds after that merge and the workflow triggers
  only on `main`. This linkage is **not absolute verification** by Git SHA in
  deployment metadata. `preview.essexfr.org` returned HTTP 302 (Cloudflare
  Access), so HTML could not be fetched directly.
- `origin/feat/menubar-v11` `c4404f0` (merged 12:22:05 MST) is **not**
  deployed and is **not** on `main`.

#### Deployment traceability & future source-SHA mechanism

- Verified vs inferred status MUST be stated separately in OpenSpec and review
  reports; timestamp/workflow linkage MUST NOT be presented as direct SHA proof.
- Proposed mechanism for future deployments (implemented in Phase 1/2
  deployment-pipeline work, without changing DNS, routes, auth or production
  permissions): the deploy workflow embeds `github.sha` in a machine-readable
  Worker version/deployment annotation or message (e.g. Wrangler version
  metadata/annotation) **and** emits a deployment manifest artifact recording
  commit SHA, workflow run ID, version ID and timestamp; a verification script
  compares the recorded SHA against Cloudflare deployment/version metadata (or a
  same-origin health/version endpoint exposing the build SHA) before/after
  deploy. Rollback selects the recorded version/SHA pair.
- Until that mechanism exists, deployment-to-commit claims remain explicitly
  "inferred from timestamp + workflow trigger" and are not direct verification.

### Reference source files read at `origin/main` `aeb0e31`

| File | Reference content |
|---|---|
| `src/components/Menubar.astro` | Menubar v11 markup, compact `<style is:global>` CSS, inline JS (hover/click/Escape/inert/focus), dormant session hook, preview COMMUNITY/AUTH URLs |
| `src/layouts/Base.astro` | Imports Menubar, footer markup (no separate Footer component), duplicate hidden `.foot-links` nav, inline reveal/figure scripts |
| `src/styles/global.css` | Design tokens, v11 shell 1280/22/16, typography, footer CSS, ArticleToc CSS, responsive rules |
| `src/styles/learning.css` | Learning editorial layout (reading measure, side/feature figures, typography) |
| `src/styles/mysteries.css` | Mysteries layout scoped under `.mysteries-page` |
| `src/styles/home.css` | Homepage styles (visual reference only) |
| `src/data/learning/articles.json` | 21 Learning articles (read-only visual reference; content untouched) |
| `src/components/ArticleToc.astro` | Floating article TOC component added in `c710093` |
| `src/components/ArticleFigure.astro`, `References.astro`, `ArticleCard.astro`, `Breadcrumb.astro`, `SourceNote.astro` | Shared editorial components/primitives |
| `openspec/design-system.md`, `docs/css-architecture-audit.md`, `stylelint.config.mjs`, `.prettierrc.json`, `.editorconfig`, `package.json`, `tests/e2e/menubar.spec.ts` | Design principles, CSS audit, tooling and QA references |

### Components reused directly (not redesigned)

- Menubar v11 markup, CSS, interaction behaviour (hover/click, outside click,
  Escape returns focus, `inert` closed panels, page-behind blur) and the
  documented session hook pattern (`data-menubar-session` attribute or
  `essexfr:session` CustomEvent).
- Footer markup/CSS structure and link columns (to be extracted into one shared
  Footer component rather than redesigned).
- Design tokens/typography/shell values from `global.css`: `--red #8b071c`,
  `--red-bright #a81735`, `--ink #1d1d1f`, `--title #000`, `--gray #5f5f64`,
  `--bg #fbfbfd`, `--tile #f5f5f7`, `--cream #fdf6f2`, `--blue #0066cc`;
  `--section-pad`, `--radius-card 18px`, `--radius-fig 10px`, `--shadow-card`,
  `--divider`, `--serif`; shell `--shell-max 1280px`, `--shell-pad 22px`,
  `--shell-pad-sm 16px`, `--shell-top/bottom 22px`, `--menubar-h 52px`.
- Typography: sans `-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', sans-serif`;
  serif `ui-serif, Georgia, Cambria, 'Times New Roman', serif`; `h1`
  `clamp(34px, 7vw, 76px)`, `h2` `clamp(27px, 5vw, 56px)`; article body
  19px / 1.68 serif `#333338`; lede 21px.
- Editorial components/primitives: ArticleFigure, References, ArticleToc,
  ArticleCard, Breadcrumb, SourceNote; 21 Learning articles as read-only visual
  QA references; Playwright/axe/lighthouse test setup and menubar E2E patterns.

### Components requiring adjustment before/while extracting

- **Menubar**: move Astro markup + embedded compact CSS + inline JS into the
  canonical shared source; reformat embedded CSS as readable CSS in a
  formatting-only PR; replace burger `&#9776;` and stroke-width-2 avatar with
  registry SVG icons (24×24, stroke 1.7); replace hardcoded `#9d1628` hover/CTA
  colour with tokens; make COMMUNITY/AUTH URLs environment-aware (currently
  preview `workers.dev` URLs) and adapt the dormant guest/session hook to real
  Platform same-origin session and real sign-out (current "Sign Out" target is
  sign-in); per-route current/aria state via adapter; adopt PR #12 relative
  `/maps/`, `/wills/` links once merged to `main`.
- **Footer**: extract from `Base.astro` into the shared Footer component/artifact;
  remove duplicate hidden `.foot-links`; replace hardcoded colours
  (`#3f3f44`, `#424245`, `#6e6e73`, `#86868b`, `#b9b9c0`) with tokens; unify
  footer links with Menubar/navigation config (currently three separate lists in
  `Base.astro` and `Menubar.astro`); align with PR #12 link updates.
- **Tokens/typography reconciliation**: map static names (`--red`, `--ink`, …)
  to Platform names (`--colors-accent`, `--colors-ink`, …) in generated
  artifacts; reconcile font stack (static SF Pro Display vs Platform
  Roboto/Helvetica/Arial), `--shadow-card` (static `0 18px 38px
  rgba(60, 30, 20, 0.12)` vs Platform subtle two-layer shadow), container
  (static 1280/22 vs Platform 1120/24), breakpoints (canonical 760 vs Platform
  768/960/1120) and editor accent `#7a1f2b` vs `#8b071c`.
- **Editorial layout gap vs contract**: Learning actual desktop prose measure
  is `min(760px, calc(78% - 40px))` (not contract Reading 800px); feature/wide
  figures are up to 960px (not Wide 1000px); `.fig-pair` 880px; no 1236px Full
  tier. Below 1000px `.article-body` is 752px (matches tablet Reading 752);
  mobile 390px with 16px shell padding yields 358px (matches). Mysteries shell
  matches 1280/22/16 but uses intro 760px, TOC 772px, hero/chart 880px and has
  no Reading/Wide/Full modes. Contract target values (800/1000/1236) remain
  approved per latest correction; adjusting Learning/Mysteries CSS requires a
  separate approved change and visual QA with content untouched.
- **Platform shell coexistence**: Platform currently uses its dashboard shared
  sidebar (`renderDashboardContent`) on Discover/My Research/Writing-Editor,
  while static-page uses top Menubar + Footer. Phase 2 must define how the
  shared Menubar/Footer coexists with or replaces the Platform sidebar on
  Platform user pages (no second Menubar implementation) with owner approval.
- **ArticleToc/icons**: floating TOC added in `c710093` is a reusable
  reader component candidate; its inline SVG (stroke 2) joins the icon registry
  migration when adopted.

### Differences: `main` vs `feat/menubar-v11` vs deployed

| Aspect | `origin/main` `aeb0e31` | `origin/feat/menubar-v11` `c4404f0` | Deployed `static-page-preview` v29 |
|---|---|---|---|
| Menubar v11 | Present (PR #11 merged) | Present (same base) | Present (matches `main` by timing/workflow) |
| CSS tooling/audit/Learning TOC | Present | Present | Present (from `main`) |
| Maps/Wills links | Absolute `https://essexfr.org/maps` / `/wills` | Relative `/maps/` / `/wills/` (PR #12) | Absolute `main` links; PR #12 not deployed |
| Deployment | Deployed preview v29 at 19:19:36Z | Not deployed; merged 19:22:05Z into branch only | `static-page-preview` version 29 |
| Production | No production Worker script in account | Same | None |

## Goals / Non-Goals

**Goals:**

- Make Engineering Standards a durable, versioned, referenced standard for all
  four repositories with a single canonical source.
- Define the Shared Design System as a readable source + generated artifacts +
  version/checksum/drift-check model that preserves per-Worker independence.
- Fix Editorial Layout Contract v1 dimensions and workspace modes.
- Define the Writing/Editor scope, Jodit-based incremental architecture,
  control/icon registry expectations and phased roadmap through Phase 10.
- Define quality gates, performance baselines, human maintenance documentation
  and technical-debt handling.
- Record all decisions, conflicts, dependency graph, PR plan, risks and Phase 0
  acceptance criteria.

**Non-Goals (Phase 0):**

- No implementation edits of any kind: no UI, code refactor, schema change or
  migration, auth/DNS/routing change, dependency install, repository creation,
  merge or deploy.
- No changes to Learning/Mysteries content and no Platform→static-page content
  pipeline.
- No AI/transcription/fact-check feature implementation (Phase 9 needs separate
  approval).
- No wholesale rewrite of `EDITOR_SCRIPT` or of legacy CSS (debt handled by
  classified, small follow-up PRs).
- Detailed per-control behaviour for Phases 3–8 where the earlier "Phần I–V"
  documents were not supplied; those details will be specified before or with
  their implementation phases without contradicting this contract.

## Decisions

### D1. Canonical standards governance: one versioned source + generated pins

- Canonical Engineering Standards document lives in the master OpenSpec
  repository at `essexfr-platform/docs/engineering-standards.md` with
  machine-readable metadata `essexfr-platform/docs/engineering-standards.manifest.json`
  containing `version` (semver), `generatedFrom`, and `sha256` of the document.
- Each of the four repositories carries a small generated read-only reference
  artifact (same document, with a header recording version/source/SHA-256) and a
  `engineering-standards.pin.json` pin. `static-page`, `collections` and
  `editorial-studio` do not maintain independently authored standards.
- References required in every repository: `AGENTS.md` line naming the pinned
  version, `openspec/config.yaml` context/rule reference, developer docs link,
  and a CI quality gate that checks the pin exists, matches the generated
  artifact checksum, and enforces enabled formatting/lint rules.
- Canonical changes bump the version; consumer updates happen through separate
  PRs per repository (no automatic multi-Worker deployment).
- When the Shared Design System is established, the generator/publishing
  location for standards is reviewed to see whether standards become another
  generated artifact of that system; either way there remains one canonical
  source.

Alternative considered: copy the standards prose into each repo's `AGENTS.md` —
rejected because four copies drift. A private npm package for prose — rejected
as unnecessary infrastructure.

### D2. Shared Design System: Generated Artifacts + Version Check

- Canonical readable source lives in `essexfr-platform/design-system/`
  (`src/` tokens, editorial layout, components, menubar/footer/nav, icons;
  `generator/`; `dist/` committed generated output). No new repository and no
  monorepo is created.
- The generator emits deterministic artifacts: CSS custom properties/tokens,
  typography rules, Editorial Layout Contract CSS, shared component styles,
  shared Menubar/Footer markup renderer + CSS + JS behaviour, navigation
  configuration, SVG icon registry (IDs + SVG data) and responsive rules.
- Every generated artifact and `dist/design-system.manifest.json` carries:
  version (semver), source reference (commit SHA/path), generator version,
  SHA-256 checksums per artifact and regeneration/update instructions.
- Consumer repositories check in pinned copies under a generated directory
  (e.g. `src/generated/design-system/`) plus `design-system.lock.json`
  containing the pinned version and checksums. Consumer code imports/uses those
  generated artifacts; consumer source MUST NOT be edited by hand.
- CI drift detection has two layers: (a) canonical repository regeneration
  check — generator output equals committed `dist/` and manifest; (b) each
  consumer check — checked-in artifacts match the pinned manifest checksums and
  no file with a generated header has been modified.
- No runtime dependency between Workers, no private registry and no monorepo.
  Each repository can update or revert its pin independently.
- Rollback: revert the consumer's pin and generated artifacts to the previous
  version in one PR/redeploy; canonical release remains untouched.

Alternative considered: shared npm package (private registry or git dependency)
— adds distribution infrastructure and build coupling for little benefit at
four consumers. Copying CSS by hand — rejected (current drift).

### D3. Shared Menubar / Footer / navigation

- The static-page Menubar/Footer at verified `origin/main`
  `aeb0e311a3691b4e5d02a67fd65e62eabe8a406c` (Menubar v11 merged in PR #11 and
  deployed as preview version 29) becomes the initial canonical design in
  `design-system/src/menubar` and `footer`, with one shared navigation
  configuration module. PR #12's relative `/maps/` `/wills/` navigation changes
  (and tests) from `feat/menubar-v11` `c4404f0` are recorded separately and
  MUST be preserved when implementing the shared navigation configuration; they
  MUST NOT be lost or overwritten by the older absolute URLs on `main`. They
  are not a second design source.
- Phase 0 creates no competing Menubar version. Existing Menubar v11 markup,
  CSS and behaviour SHALL be reused rather than redesigned; Phase 2 extracts
  them, plus the Footer markup currently inside `Base.astro`, into the
  canonical shared source. CSS is reformatted readably in a separate PR.
- Astro and Worker SSR receive generated HTML/CSS/JS renderers and use thin
  framework adapters only (mounting markup, wiring events, applying real
  same-origin session/auth state and environment-aware Community/auth URLs).
  Adapters MUST NOT redefine navigation, markup, CSS or behaviour. The static
  site's incomplete session hook, guest default, Sign Out→Sign In target and
  preview `workers.dev` URLs MUST NOT be copied as permanent Platform
  behaviour; no fake logged-in state is allowed.
- On Platform user pages currently rendered with the dashboard sidebar
  (`renderDashboardContent`), Phase 2 must define one approved layout combining
  the shared Menubar/Footer with the sidebar (or replacing it) without a second
  Menubar implementation.
- Scope (mandatory): Home, Library, Learning, Mysteries, Maps, Wills, Platform,
  Discover, My Research, Writing/Editor, Article Preview, Platform Article
  Reader. Admin and internal administration pages are the only exception.
- Navigation update workflow: edit the single canonical navigation config →
  regenerate artifacts → bump design-system version → update each consumer pin
  through separate PRs with visual/E2E verification. No multiple independent
  navigation implementations.
- Phase 2 acceptance criteria for Authentication & Navigation (separate from
  Phase 0; no auth/session/cookie-domain/DNS/Cloudflare Routes changes without
  explicit approval):
  1. Shared Menubar reflects real guest/signed-in session state through the
     existing auth system; no fabricated state.
  2. Session hook works end-to-end across static-page and Platform adapters
     (attribute/CustomEvent or equivalent contract documented and tested).
  3. Sign Out performs real sign-out, not navigation to Sign In.
  4. Community/Auth/Profile URLs are environment-correct (no preview domain in
     production config).
  5. Platform sidebar + Shared Menubar/Footer compatibility is designed,
     approved and verified for layout, keyboard, focus and responsive views.
  6. PR #12 `/maps/` `/wills/` navigation changes remain represented in tests.

### D4. Editorial Layout Contract v1

- Versioned contract tokens:

  | Token role | Desktop (1440) | Tablet (820) | Mobile (390) |
  |---|---:|---:|---:|
  | Container max | 1280px | viewport − 44px | viewport − 32px |
  | Side padding | 22px | 22px | 16px |
  | Reading width max | 800px | 752px | 358px |
  | Wide width max | 1000px | 776px | 358px |
  | Full width max | 1236px | 776px | 358px |

- Verified static-page actual CSS values at `aeb0e31` versus target contract
  (current sizes are migration baseline, **not** the target standard):

  | Surface / mode | Current static-page CSS | Target contract |
  |---|---|---|
  | Container / padding | 1280px / 22px (16px mobile) | 1280px / 22px / 16px (matches) |
  | Desktop Reading | Learning prose `min(760px, calc(78% - 40px))`; Mysteries intro 760px, TOC 772px | 800px |
  | Desktop Wide | Learning feature figures 960px; `.fig-pair` 880px; Mysteries hero/chart 880px | 1000px |
  | Desktop Full | No 1236px tier | 1236px |
  | Tablet 820 Reading | Learning 752px; Mysteries not mode-based | 752px |
  | Tablet 820 Wide/Full | No mode tiers | 776px / 776px |
  | Mobile 390 | 390 − 32 = 358px | 358px (matches) |

  Neither Learning nor Mysteries implements Reading/Wide/Full modes yet.
  These are gaps to adjust in Phase 2 via separate approved changes (content
  untouched), not reasons to change the approved contract targets.
- Contract breakpoints (v1): mobile `≤760px`, tablet `761–999px`, desktop
  `≥1000px` (the existing Learning wide-layout threshold). Existing platform
  breakpoints 768/960/1120 and static-page ad-hoc values are migration targets
  in Phase 1/2, resolved with visual QA; the contract table takes precedence.
- Width values are responsive limits (use `min(contractWidth, availableWidth)`),
  never fixed widths. Desktop container max 1280px with 22px padding, tablet
  22px, mobile 16px.
- Applied to Learning, Mysteries, Writing/Editor, Article Preview and Platform
  Article Reader. Editor, Preview and Reader at the same viewport/width mode
  must render consistent geometry for paragraphs, images, galleries, tables and
  research blocks.
- Writing/Editor removes the paper/A4 simulation (white sheet, paper shadow,
  page padding). Its canvas is continuous and follows the active Reading/Wide/
  Full width or preview viewport.
- Workspace modes: Reading Width, Wide Width, Full Width, Desktop Preview,
  Tablet Preview, Mobile Preview, Actual Size, Fit Width, Focus Mode and
  collapsible side panels. View-mode changes are presentation-only and must
  preserve content, selection, cursor and undo/redo history.
- No content changes to Learning/Mysteries; the contract is styling/layout only.
  Writing/Editor publishes only Platform articles.

### D5. Icon system and registry

- Canonical icon registry uses named kebab-case IDs, 24×24 viewBox, stroke
  `1.7`, round caps/joins, `currentColor`, with size supplied by CSS tokens
  (default 18px, ribbon tiles 22px, small chrome as needed). This replaces the
  editor's local ICONS map and the separate static-page/collections inline SVG
  sets.
- Every tool references an explicit icon ID; unknown IDs fail icon validation
  tests. No emoji or Unicode characters as substitute icons. Intentional
  typographic mark controls such as B/I/U/S, x₂/x² and the colour `A` remain
  explicit registered mark controls, not fallback glyphs; substitute glyphs
  currently used for alignment (`☰`), indent/outdent (`⇤/⇥`) and line spacing
  (`↕`) MUST be replaced by registered SVG icons in the relevant phase.
- Icon inventory records button ID, function name, tab, group, icon ID, icon
  source, display state, accessible name, tooltip and test result. Tools with
  wrong-purpose icons (e.g. `zoom-100` using a search icon, `fit-page` using an
  eye icon) are corrected during inventory work.
- All icon-bearing surfaces are in scope: ribbon/tabs, quick-access toolbar,
  contextual Picture Format and Table Design/Layout tabs, title/status bars,
  side panels, dropdown/context menus, dialogs/popovers, research tools,
  preview/share/publish controls.

### D6. Writing/Editor architecture and roadmap

- Keep Jodit; prefer its native commands and plugins. Do not rebuild stable
  Jodit capabilities or rewrite the editor wholesale because `EDITOR_SCRIPT` is
  large.
- Incremental responsibility extraction (only where it improves maintainability
  and preserves behaviour): ribbon configuration, command registry, icon
  registry, editor initialisation, selection management, document serialization,
  document validation, persistence, editorial layout, workspace controls,
  research tools, references, collaboration, preview, publishing.
- The ribbon/control inventory and command registry become typed, readable
  source modules; the shipped inline script remains generated/deterministic for
  the existing CSP hash and tests. Each refactor keeps regression tests for old
  behaviour.
- Every ribbon control has stable ID, label, tab/group, icon ID, command,
  enabled/selected state, accessible name, tooltip and test criteria. Supported
  controls work for real and persist; unsupported controls are removed or
  visibly disabled with a clear reason; no placeholder presented as complete.
- Persistence: new formatting, footnotes, tables, galleries, research blocks,
  comments/suggestions/versions require canonical document schema extensions in
  `editorial-studio` (Worker validation + SQL structural backstop/checklist)
  and `essexfr-platform` (SSR/editor/preview/reader renderer + markdown
  conversion/public renderer consistency). Document is stored as jsonb, but new
  block types still require SQL/migration updates where validation/character
  counting depends on block shape. Schema changes must be backward compatible
  and reviewable with rollback.
- Phase plan (from approved sequencing):
  - Phase 3 — Jodit Workspace Foundation (contract-driven workspace, modes,
  panels; no A4).
  - Phase 4 — Core Editor, Icon System and Persistence.
  - Phase 5 — Editorial Layout and Picture/Table Tools.
  - Phase 6 — References and Genealogy Research Tools.
  - Phase 7 — Collaboration and Version History.
  - Phase 8 — Publishing, Preview and Export.
  - Phase 9 — AI Tools: optional, only with separate explicit approval; MUST
    NOT block manual research features or Phase 10.
  - Phase 10 — Full Regression and Independent QA; depends on ALL mandatory
    approved phases (Phases 0–8), NOT on optional Phase 9.
  - Independent QA is performed after every implementation phase on that
    phase's exact final PR head SHA, not only at Phase 10.
- Phase 0 records the superseding direction but does not modify delivered
  `write-editor-v3` implementation. Earlier "Phần I–V" control-level detail was
  not available at Phase 0 time; each later phase will add or reference a
  detailed control spec before implementation, consistent with this contract.

### D7. Tooling and formatting per repository

- `static-page`: already Prettier + Stylelint + EditorConfig + `.zed` + CI
  gates. Verified at `aeb0e31`: Prettier/Stylelint currently scan only
  `src/styles/**/*.css`, so `Menubar.astro`'s compact `<style is:global>` block
  escapes both; footer/global CSS has hardcoded colours; CSS audit records 452
  findings with `stylelint-suppressions.json`. Phase 1 extends Prettier scope to
  Astro/TS/JSON as appropriate, moves/format-checks embedded Menubar CSS in a
  separate formatting-only PR without mass rewriting content, and evaluates
  whether ESLint adds value beyond `tsc --noEmit` + Prettier (no duplicate
  tools).
- `collections`: formatting-only PR first to reformat `src/styles/maps.css`
  (and format the new menubar CSS where needed) with no logic/selector-order
  changes; then add Prettier + Stylelint + EditorConfig and CI gates. Existing
  blue accent is a visual decision for Phase 2, not a formatting PR.
- `essexfr-platform`: add Prettier + EditorConfig + formatting check for TS/
  JSON; evaluate extracting CSS from TS template strings via a minimal build
  mechanism only if it measurably improves maintainability without complicating
  the Worker build/CSP/tests. The default if extraction is not clearly better
  is to keep CSS in readable template strings and lint the generated/shipped CSS
  via design-system tooling.
- `editorial-studio`: add Prettier + EditorConfig + formatting check for
  backend TypeScript/SQL/Markdown as appropriate; evaluate whether ESLint adds
  value for unused imports/variables before enabling.
- CI prevents new violations. Legacy violations are classified (functional,
  security, performance, maintainability, formatting-only), recorded, and
  suppressed/shrunk explicitly rather than hiding by disabling rules
  repo-wide. Do not fix all 452 static-page Stylelint findings now.

### D8. Performance baselines

- Establish baselines in Phase 1/2 (and before each relevant phase) per repo,
  selected from: Worker bundle size (wrangler dry-run/build), HTML/CSS/JS
  transfer size, Worker CPU time, network request count, rendering/Core Web
  Vitals, DB query count/performance, editor init time, editor interaction
  latency. Store method, commit SHA, date and measured values in repository
  docs/evidence.
- Every significant optimization states Before/After with the same method.
  No improvement claim without evidence; no readability trade-off for unproven
  negligible gains.

### D9. Human Maintenance Guide

- Deliverable per consumer repo (or a canonical guide plus per-repo path
  appendices), written only as features exist. It must give source file, steps
  and tests for: change a colour; change a font; change article container size;
  change Reading/Wide/Full widths; add/edit a menu item; edit Footer; add or
  replace an icon; add a Jodit ribbon button; edit an editor command; add an
  editorial block; edit validation; run E2E tests; update an approved visual
  baseline; build/deploy/rollback each Worker.
- Phase 0 records this as a required deliverable plan; no guide may claim
  unimplemented functionality as delivered.

### D10. Conflict resolutions (latest correction wins)

1. **V50-04 `write-editor-v3` C-list (cut/hidden) vs latest Part VI / corrected
   scope**: The delivered V50-04 implementation remains the historical baseline
   and is not modified by Phase 0. For all future phases, the latest corrections
   (Unified Design System, Editorial Layout Contract, Technical Standards, Icon
   System/E2E Quality Gates, phase roadmap) govern. Each control will be
   screened in its phase: implement real behaviour or remove/disable with a
   clear reason; zero placeholder presented as complete.
2. **"No AI feature or fake toolbar actions" vs Phase 9 AI Tools**: AI/
   transcription/fact-check/genealogy-external-service tools remain disabled/
   removed unless and until Phase 9 receives separate explicit approval. Local
   deterministic tools may be specified only where the later control spec
   explicitly approves them; no fake AI results.
3. **Shared package vs generated artifacts**: Generated Artifacts + Version
   Check is selected; no monorepo, no private package registry unless later
   proven necessary with approval, no runtime Worker dependency, no new
   repository in Phase 0.
4. **Menubar v11 in flight vs shared chrome**: v11 is the basis; Phase 2
   extracts it after it lands. No competing Menubar implementation is created.
5. **Accent colour**: Canonical palette uses the existing burgundy accent
   (`#8b071c`) and neutral tokens; the editor's local `#7a1f2b` accent and
   Wills' blue/green palette are divergences recorded for reconciliation in
   Phase 2/3 with owner-approved visual QA. No palette change occurs in Phase 0.
6. **Container/breakpoints/article widths**: The Editorial Layout Contract v1
   (1280/22/16; 800/1000/1236; 752/776/776; 358; breakpoints 760/1000) takes
   precedence over current platform 1120/768/960/1120, platform blog 760/70ch,
   editor 820/A4, static-page fragmented values and collections 64rem/1200.
   Migration occurs in Phases 1/2/5 with visual regression.
7. **Static-page and collections content**: Design unification MUST NOT modify
   their research content, paragraphs, images, captions, citations or sources.
   Any UI/design-system change there requires its own OpenSpec change and
   approval; Phase 0 only specifies it.
8. **Editor publishing scope**: Writing/Editor publishes only Platform content
   (My Research, Discover, Article Preview, Platform Article Reader); no
   Learning/Mysteries editing or content sync under any phase.
9. **Preview vs public reader**: "Article Preview" is a required Platform
   surface for this contract; current Discover card preview is not a full
   article preview. Its implementation is part of later phases and must follow
   the same Editorial Layout Contract as Reader and Editor.
10. **Production/merge permission**: No merge, production deploy or production
    migration without explicit owner approval, consistent with repository
    `AGENTS.md`; preview-only Worker configs remain unchanged.
11. **Static-page reference source**: `https://github.com/essex-family-research/static-page.git`
    at `origin/main` `aeb0e311a3691b4e5d02a67fd65e62eabe8a406c` is the canonical
    initial design source. `static-page-preview` version 29 is inferred to
    correspond to that `main` commit by timestamp/workflow, not directly by Git
    SHA in deployment metadata. `origin/feat/menubar-v11` `c4404f0` is ahead
    only by PR #12's same-domain link change (not deployed, not on `main`);
    old worktrees/branches are not canonical. No old clone or unverified
    branch may be used as the source.
12. **Platform dashboard sidebar vs shared Menubar/Footer**: Platform currently
    renders Discover/My Research/Writing-Editor inside `renderDashboardContent`
    sidebar shell, while static-page uses top Menubar + Footer. Shared
    chrome applies to all listed user pages; Phase 2 must design one approved
    layout (sidebar + shared Menubar/Footer or replacement) with owner approval
    and without redefining navigation/markup/CSS/behaviour.

## Dependency Graph

```
Phase 0 (this change: specs/design/plan)
   |
   +--> Phase 1: Shared Design System Foundation
   |       - canonical source + generator + version/checksum + drift CI
   |       - Engineering Standards canonical doc + pins
   |       - performance baseline + tooling baseline plans
   |          |
   |          +--> Phase 2: Shared Menubar/Footer + visual sync
   |          |       depends on Phase 1 artifacts + Menubar v11 landing
   |          |       per-repo adoption PRs (separate approvals)
   |          |
   |          +--> Phase 3: Jodit Workspace Foundation
   |          |       depends on Phase 1 layout tokens/contract artifacts
   |          |          |
   |          |          +--> Phase 4: Core Editor, Icon System, Persistence
   |          |          |       depends on Phase 3 + Phase 1 icons/tokens +
   |          |          |       studio/platform schema contract
   |          |          |          |
   |          |          |          +--> Phase 5: Editorial Layout + Picture/Table
   |          |          |          +--> Phase 6: References + Genealogy Research
   |          |          |          |          |
   |          |          |          |          +--> Phase 9: AI Tools (OPTIONAL; depends on Phase 4/6
   |          |          |          |                   + separate approval; does NOT block Phase 10
   |          |          |          |                   or manual research)
   |          |          |          +--> Phase 7: Collaboration + Version History
   |          |          |          +--> Phase 8: Publishing, Preview, Export
   |          |          |                     |
   |          |          |                     +--> Phase 10: Full Regression + Independent QA
   |          |          |                              (requires ALL mandatory phases 0-8)
   |
   +--> Parallel (non-blocking, non-conflicting):
           - collections maps.css formatting-only PR
           - collections tooling (Prettier/Stylelint/EditorConfig) PR
           - platform/studio Prettier/EditorConfig + formatting PRs
           - static-page Prettier scope extension + tech-debt classification
           - technical-debt backlog records
```

Phase gates: each arrow means the dependency's contract/artifact is available
and the dependent phase has its own acceptance criteria + quality gates. No
single PR spans multiple repositories' deployment; consumer updates are separate
PRs per repository.

## PR Plan

All PRs: feature branch only, no direct push to `main`, preview-only configs,
CI gates, no merge/deploy without owner approval, Independent QA on exact final
head SHA.

| # | Repo / branch scope | Content | Depends on | Gates / rollback |
|---|---|---|---|---|
| 0 | `essexfr-platform` (docs branch `docs/phase0-unified-design-system`) | This Phase 0 OpenSpec change only | — | `openspec validate --strict`; no code/test gate; docs-only review |
| 1a | `essexfr-platform` | Canonical Engineering Standards doc + manifest + version metadata + validation test | PR 0 approved | platform tests; revert docs |
| 1b | `essexfr-platform` | `design-system/` source, generator, generated `dist/`, checksum/version tests, drift check script | PR 1a pattern agreed | unit/generator tests; revert artifacts/generator |
| 1c | `static-page`, `collections`, `editorial-studio` (one PR each) | Generated standards artifact + pin + AGENTS/OpenSpec/docs references + CI pin check | PR 1a | repo CI; revert pin/artifact |
| 1d | each consumer (one PR each) | Generated design-system artifacts + lock file + drift check (adoption groundwork; no visual change until wired) | PR 1b | repo CI; revert pin/artifacts |
| 2a | `static-page` (+ `collections`, `essexfr-platform` separate) | Menubar/Footer v11 extracted into canonical design-system source, thin adapters, visual parity tests | Phase 1 + v11 landed | visual regression/axe/E2E; revert pin/adapters |
| 2b | `collections` | Wills accent/palette reconciliation + visual QA; Maps shell alignment | PR 2a, design approval | visual regression; revert pin |
| T1 | `collections` | Formatting-only PR: readable `maps.css` (no selector/cascade change) | independent | format check/build/visual diff must show no visual change |
| T2 | `collections` | Add Prettier/Stylelint/EditorConfig + CI formatting/lint gates | T1 | repo CI; config-only revert |
| T3 | `essexfr-platform`, `editorial-studio` | Prettier/EditorConfig + formatting baseline PR split from gate-enable PR (evaluate ESLint) | independent | formatting diff review + full tests |
| T4 | `static-page` | Extend Prettier scope + classify Stylelint debt; small fixes by category | independent | format/lint/typecheck/tests + visual regression |
| 3 | `essexfr-platform` (editor) | Workspace foundation: contract tokens, width/preview/focus/panels, remove A4 sheet | PR 1b + layout contract | editor unit/E2E/visual/a11y; revert phase PR |
| 4 | `essexfr-platform` + `editorial-studio` as needed | Core editing, icon registry wiring, schema/persistence extensions, E2E | Phase 3 + PR 1b | full gate set + Independent QA; schema rollback plan |
| 5 | both repos as needed | Picture Format/Table tools, editorial blocks, width consistency | Phase 4 | full gate set; rollback PR |
| 6 | both repos as needed | References, footnotes, genealogy research tools | Phase 4 | full gate set; rollback PR |
| 7 | both repos as needed | Comments/suggesting/track changes/version history | Phase 4 | full gate set; schema migration rollback |
| 8 | both repos as needed | Publishing, full Article Preview, export | Phases 4/5 | full gate set; preview-only |
| 9 | both repos as needed | AI tools — OPTIONAL, only with separate explicit owner approval; non-blocking | Phase 4/6 + approval | separate change + full gates |
| 10 | all touched repos | Full regression suite + Independent QA on each final head SHA | All mandatory approved phases 0–8 (not Phase 9) | full gate set; release gate |

Small-PR rule: functional change PRs do not include repository-wide
formatting; debt PRs do not include behavior changes. Each PR lists changed
files, acceptance criteria, test commands, rollback steps.

## Acceptance Criteria — Phase 0

Phase 0 is accepted when:

1. This change (`proposal.md`, `design.md`, 5 capability specs, `tasks.md`)
   exists in `essexfr-platform/openspec/changes/` and passes
   `openspec validate unified-design-system-engineering-standards --strict`.
2. Engineering Standards have a versioned single-source governance design and
   explicit reference points in `AGENTS.md`, OpenSpec config, developer docs
   and CI gates.
3. Shared Design System architecture is specified with readable source,
   generated artifacts, version metadata, source reference, SHA-256 checksums,
   drift detection, independent Worker lifecycle, Human Maintenance Guide and no
   monorepo/runtime dependency/new repository.
4. Shared Menubar/Footer/navigation contract is specified from static-page v11
   with admin exception and thin adapters.
5. Editorial Layout Contract v1 dimensions, breakpoints, application surfaces,
   Writing/Editor workspace modes, no-A4 rule and content boundaries are
   specified.
6. Writing/Editor scope, Jodit incremental architecture, control/icon registry
   rules and Phases 3–10 roadmap are specified; Phase 9 AI requires separate
   approval.
7. Quality gates, E2E/visual/a11y/security/Independent QA requirements,
   performance baseline policy, technical-debt classification and Human
   Maintenance Guide plan are specified.
8. Conflict resolutions, dependency graph, PR plan and risks are documented.
9. No implementation file, UI, schema, migration, auth, DNS or routing change is
   made in this change; no repository is created; nothing is merged or deployed.
10. Owner reviews and approves the Phase 0 documents before Phase 1 starts.
11. Official design source is recorded as `static-page` `origin/main`
    `aeb0e311a3691b4e5d02a67fd65e62eabe8a406c`; existing Menubar v11/Footer are
    reused; PR #12 navigation changes are recorded separately and preserved.
12. Deployment traceability distinguishes directly verified Cloudflare
    metadata from inferred commit linkage; a future source-commit-SHA
    deployment mechanism is proposed.
13. Shared Menubar/Footer mandatory page list includes Home, Library, Learning,
    Mysteries, Maps, Wills, Platform, Discover, My Research, Writing/Editor,
    Article Preview, Platform Article Reader (Admin excluded); Authentication
    & Navigation issues have explicit Phase 2 acceptance criteria and no fake
    login/auth/DNS/routing changes.
14. Editorial Layout Contract target dimensions are distinguished from current
    static-page CSS baseline; Editor/Preview/Reader share the contract;
    Learning/Mysteries design sync does not alter content or accept Editor
    publication.
15. Engineering Standards preserve Readable Source Code — Optimized Production
    Build, readable CSS (no minified source), minimal dependencies/abstractions
    and mandatory Human Maintenance Guide.
16. Independent Documentation Review by an independent agent is completed on
    this change; Independent QA runs after every implementation phase; Phase 10
    depends on all mandatory approved phases (0–8) and optional Phase 9 AI does
    not block manual research features.

## Risks / Trade-offs

- **Cross-repo drift despite generated artifacts** → checksum manifest + CI
  drift checks in canonical and consumer repos; update PRs per repo; no manual
  edits to generated headers.
- **Design unification causes visual regressions in Learning/Mysteries/Maps/
  Wills** → Phase 2 per-repo PRs with visual regression baselines, approval and
  independent QA; no content edits; rollback by reverting pin/PR.
- **Wills blue/green palette conflicts with canonical burgundy palette** →
  recorded decision; explicit owner-approved Phase 2 visual change, never
  slipped into a formatting or tooling PR.
- **Static-page has 452 Stylelint findings and many suppressed rules** →
  classify debt; prevent new violations; fix critical/security/functional first;
  do not repo-wide refactor or disable rules globally.
- **Extracting CSS from platform TS template strings could complicate Worker
  build, CSP or tests** → Phase 1 spike with explicit maintainability criteria;
  default to readable template strings if extraction does not clearly improve
  maintenance.
- **Splitting `EDITOR_SCRIPT` can break CSP hash and existing tests** →
  incremental refactors with regression tests, deterministic generated inline
  script and hash verification; no wholesale rewrite.
- **Schema extensions across studio and platform can cause data loss or
  publish mismatch** → contract-first validation, backward compatibility,
  migration/rollback plan in the phase's change, full persistence E2E from
  create through reader.
- **Visual regression baselines could be auto-updated to hide defects** →
  explicit rule that baseline updates require documented reason + manual visual
  review; E2E checks computed geometry not only screenshots.
- **Static-page actual layout differs from the approved contract (760/960 vs
  800/1000/1236; no modes on Learning/Mysteries)** → Phase 2 implements a
  separate, approved CSS/layout change with visual regression and content
  untouched; contract targets stay unchanged.
- **Shared Menubar/Footer vs Platform dashboard sidebar** → Phase 2 explicit
  layout design + owner approval; one Menubar/Footer implementation via shared
  artifacts, thin adapters; fallback is to keep the shared Menubar/Footer on
  Platform pages and adapt sidebar placement rather than fork the chrome.
- **Menubar v11 session hook/preview URLs leaking into Platform** → adapter
  supplies real same-origin session, real sign-out and environment-aware URLs;
  never ship the dormant guest hook or preview `workers.dev` AUTH links as
  production behaviour.
- **Missing Phần I–V detailed control specs** → Phase 0 captures approved
  corrections and architecture; each later phase must add/consult detailed
  control spec before implementation, staying within this contract.
- **Formatting PRs hide logic changes or conflict with in-flight work** →
  formatting-only PRs, separate commits, coordinate around Menubar v11 and
  active branches; no formatting churn in feature PRs.
- **Performance optimization claims without evidence** → baseline + Before/After
  requirement; no claim without measurement.
- **Parallel phases cause merge/conflict risk across four repos** → per-phase
  ownership, dependency graph, small PRs, independent QA on final SHA, no
  multi-Worker simultaneous deployment without plan.
- **Independent QA capacity and re-run cost** → define QA entry/exit criteria
  per phase, require Independent QA on each phase's exact final committed SHA
  (and on Phase 10 final SHA), avoid post-QA commits.
- **Deployment-to-commit linkage is inferred without Git SHA in metadata** →
  label inference explicitly; add source-SHA recording mechanism (version
  metadata/annotation + deployment manifest + verification script) in Phase
  1/2 deployment tooling; never claim absolute verification until available.
- **Authentication/session changes during shared Menubar adoption** → Phase 2
  acceptance criteria cover real session hook, real Sign Out, environment URLs
  and Platform sidebar compatibility; no auth/session/cookie-domain/DNS/Routes
  changes without explicit approval; no fake logged-in state.
- **Optional Phase 9 AI Tools delaying manual research or Phase 10** → Phase 9
  is optional and non-blocking; Phases 0–8 and Phase 10 proceed independently;
  manual research tools in Phase 6 do not depend on AI approval.

## Migration / Rollback Strategy

- Phase 0: documentation-only; rollback = revert docs PR/branch. No runtime,
  schema or deployment impact.
- Phase 1+: each repository pins generated artifacts/versions; rollback is
  reverting the consumer's pin/generated artifacts and redeploying its preview
  Worker independently. Preview configs only; production requires separate
  approval.
- Engineering Standards version bumps: canonical manifest version + consumer
  pins; rollback by reverting consumer pin to previous version (standards are
  process constraints; no runtime dependency).
- Schema changes in later phases: define additive/backward-compatible changes or
  migration with down migration and data-preserving rollback; never run
  production migrations without separate approval.
- Visual changes in static-page/collections: revert the dedicated visual PR per
  repo; no content changes to roll back.

## Open Questions

- Numeric performance budgets/targets (e.g. maximum Worker bundle size or
  editor init time) will be set in Phase 1 after baseline measurement; they do
  not change this contract's measurement requirement.
- Whether ESLint adds measurable value beyond `tsc --noEmit` + Prettier in each
  repository will be decided during Phase 1 tooling evaluation with evidence.
- Whether platform CSS extraction from TS template strings is worthwhile will be
  decided by a Phase 1 spike; default is to keep readable template strings if no
  clear maintainability win.
- Detailed per-control specifications for Phases 3–8 depend on the earlier
  "Phần I–V" documents; they will be captured before their implementation phase
  without reopening Phase 0 decisions.

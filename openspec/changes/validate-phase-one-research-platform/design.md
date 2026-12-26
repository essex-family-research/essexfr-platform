# Design — validate-phase-one-research-platform

Status: validation run executed 2026-12-26 against preview + Neon dev. This is a
validation/report change; the only repository change is this OpenSpec change and
`docs/phase-one-validation-report.md` (no product code).

## 1. Validated commits and environment

| Repo | Branch | Commit | Preview deploy |
|---|---|---|---|
| `essexfr-platform` | `main` | `2fbf708` (`2fbf708ea7cb3ec9f9e4fe37569884857243a22a`) | success |
| `editorial-studio` | `main` | `b60ce90` (`b60ce90c28859ff252581310b330ab8e0b0bc040`) | success |

- Preview hosts: `https://essexfr-platform-preview.wudessex.workers.dev` (frontend)
  and `https://editorial-studio-preview.wudessex.workers.dev` (backend),
  `workers.dev` only, `noindex`.
- Database: Neon project `late-band-72193016`, **dev** branch
  `br-frosty-sea-bf970g67` (6 migrations). All scripts use dev-branch endpoints
  (compute host `ep-soft-cherry-bfms3110…`); the `production` branch was never
  connected to (`logical_size` unchanged 32,014,336; `written_data_bytes` 0).
  Note: production branch compute/active counters show small increases since
  the database evidence packet (not caused by these scripts; flagged for
  Michael to confirm no console/background activity).
- Synthetic test data only; all synthetic articles/tokens/media/categories
  cleaned up (dev residue after validation: 0 articles, 0 tokens, 0 media,
  0 public rows; audit rows and audit-linked synthetic authors remain by
  append-only design).

## 2. Validation method

- **Regression gates** on main: `pnpm install --frozen-lockfile`, typecheck,
  test, build, wrangler dry-run in both repos; `openspec validate --strict` for
  all six changes.
- **Functional + security preview validation** (`validate-preview.mjs`):
  owner login (cookie flags), real R2 media upload, publish → public blog /
  reader / sitemap / public media, private draft hidden everywhere, anonymous
  wall redirect, direct backend `/api/*` without internal secret, cross-origin
  POST, public submission without token, scoped token create → submit →
  retry → revoke → 401, manual import, revoke → all public surfaces gone,
  re-publish without rebuild, existing routes unchanged.
- **Accessibility + visual** (Playwright Chromium, desktop 1440×1000, tablet
  834×1112, mobile 390×844): `/blog`, `/blog/:slug`, `/wall/login`, and owner
  pages `/wall`, `/wall/articles/new`, `/wall/import`, `/wall/articles/:id`;
  axe-core (tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa) via CDP evaluate
  (test tooling only, not in product HTML); focus outline check; reduced-motion
  emulation; screenshots in `validation/evidence/shots/`.
- **WebKit (Safari engine)** desktop check on `/blog`, `/blog/:slug`,
  `/wall/login`.
- **Real Safari CUA**: attempted with `cua-driver`; Safari opened the preview
  blog window, but subsequent CUA window/capture calls hung and no AX tree or
  screenshot was captured — recorded as **NOT COMPLETED** (environment gap).
- **Lab performance** (single run, headless Chromium, local network, region
  unknown): Navigation Timing TTFB/FCP, LCP via PerformanceObserver, CLS via
  layout-shift observer; preview is SSR `no-store` (no CDN cache).
- **Database recovery/reversibility**: dev-branch migration `down/up` and
  teardown tests (in the DB suite); production backup/restore drill **not run**
  (no backup job/RPO/RTO, production branch access not approved).
- **Existing website regression**: `static-page` repository unchanged; platform
  preview `/`, `/design-system`, `/health`, 404 behaviour verified unchanged;
  `preview.essexfr.org` (Access-protected) not probed.

## 3. Requirements → evidence mapping

| Req | Scenario(s) | Tasks | Evidence |
|---|---|---|---|
| PV-01 regression gates & OpenSpec validity | both repos' gates green; all OpenSpec changes valid | T10 | `validation/evidence/regression-gates.log` |
| PV-02 functional preview flows & existing routes | login, publish/read/revoke/re-publish, import, token, health/design-system | T11 | `validation-run.log`, `validation-report-data.json` |
| PV-03 security: private never public, backend sealed, CSRF, tokens, cookies | anonymous/private 404, direct backend 404, cross-origin 403, revoked 401, cookie flags, no-store | T11 | same + prior DB/unit security suites (`db-tests-*.log`) |
| PV-04 accessibility & visual | axe 0 violations on all checked pages/viewports; no overflow; focus; reduced motion; screenshots | T12 | `validation-report-data.json` (`visual`, `axe`), `shots/` |
| PV-05 performance lab honesty | measured TTFB/LCP/CLS vs targets; INP/field/cache-hit not measured; no false PASS | T13 | `validation-report-data.json` (`performance`) |
| PV-06 rollback decision table & recovery limits | rollback table documented; DB reversibility tested on dev; backup/DR open | T14 | report §6–§7 |
| PV-07 release readiness report, no release | verdict + blockers + unverified list; no production/DNS changes | T15 | `docs/phase-one-validation-report.md` |

## 4. Unverified items carried into the release readiness report

- Real Safari CUA (attempted, CUA hung) — WebKit engine proxy passed.
- INP interactions, field p75 Core Web Vitals, CDN cache-hit rate/TTFB — not
  applicable/measured (preview no-store; CDN caching deferred).
- Backend `pnpm test:db` run again fully in change 3b (84/84); not repeated in
  this validation run (no backend code changed since; regression unit/gates
  re-run).
- Backup job, restore drill, RPO/RTO, usage alerts — not implemented (gated).
- Live Muse E2E — BLOCKED (capability evidence).
- Pooled-connection leak behaviour — ops/connect gate not proven.
- Self-host PG18 rehearsal — not run.
- Cloudflare account plan confirmation (API 403) and paid Workers not needed
  in observed preview behaviour; numeric CPU not measured.

## 5. Release decision

**Phase 1 preview-ready; NOT released.** `release-research-publishing-foundation`
remains a separate change requiring Michael's approval (production cutover,
DNS, backup/DR, final sign-off). No production route/DNS/Neon production
change was made.

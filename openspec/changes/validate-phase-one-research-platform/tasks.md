# Tasks — validate-phase-one-research-platform

Evidence: `~/Developer/phase1-2026-12-25/validation/evidence/` and
`progress-validate-phase-one-research-platform.md`.

- [x] **T01 — OpenSpec change.** proposal, design, tasks, spec (PV-01..PV-07);
      validate --strict.
- [x] **T10 — Regression gates + OpenSpec validation on main**
      (`regression-gates.log`): platform 109/109, backend 60 unit + 84 DB tests,
      typecheck/build/dry-run, 6 OpenSpec changes valid.
- [x] **T11 — Preview functional + security validation**
      (`validate-preview.mjs`, `validation-run.log`,
      `validation-report-data.json`): lifecycle, public/private transitions,
      no-rebuild re-publish, private hidden, direct backend 404, CSRF 403,
      revoked token 401, cookie flags, media gateway, import, existing routes.
- [x] **T12 — Accessibility + visual validation on preview** (Chromium
      desktop/tablet/mobile + axe-core; `visual`/`axe` data, `shots/`): 0 axe
      violations on 15 page×viewport checks, 0 console errors, no overflow,
      focus visible, reduced motion respected. WebKit engine fallback 3/3 clean.
      **Real Safari CUA attempted but not completed (CUA hung) — gap recorded.**
- [x] **T13 — Lab performance measurements** (`performance`): blog/article
      TTFB/FCP/LCP/CLS recorded with scope caveats; INP/field/cache-hit not
      measured/not applicable.
- [x] **T14 — Rollback decision table + recovery limits** in the report §6–§7;
      DB reversibility from dev-branch migration tests; backup/DR open.
- [x] **T15 — Release readiness report** `docs/phase-one-validation-report.md`;
      verdict: Phase 1 preview-ready, NOT released; blockers listed.
- [ ] **T20 — PR, CI, independent GLM QA on exact SHA, merge, progress + final
      evidence packet.**

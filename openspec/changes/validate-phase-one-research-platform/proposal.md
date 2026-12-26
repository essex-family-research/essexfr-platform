# Validate Phase 1 research platform — proposal

Status: validation executed against the deployed **preview** Workers and the
Neon **dev** branch (2026-12-26); report in `docs/phase-one-validation-report.md`.
This change does **not** release Phase 1 (release is a separate, gated change).

## Why

The four Phase 1 product changes are merged to `main` in both repositories
(wall + auth, publishing pipeline, public blog, Muse fallback integration) and
deployed to the preview Workers. Phase 1 requires independent validation of
functionality, security, accessibility, visual fidelity, performance (lab),
database recovery/reversibility, existing-site regression and rollback
decisions, with evidence tied to the validated commit SHAs — before any
release decision.

## What changes

- **This OpenSpec change** `validate-phase-one-research-platform` (proposal,
  design, tasks, `specs/phase-one-validation/spec.md`, PV-01..PV-07).
- **Validation evidence** (work directory, not product code):
  `~/Developer/phase1-2026-12-25/validation/evidence/` —
  `validate-preview.mjs`, `validation-run.log`,
  `validation-report-data.json`, `regression-gates.log`, `shots/*.png`,
  `cua-safari.log`.
- **`docs/phase-one-validation-report.md`** in this repository — the release
  readiness report (measurements vs targets, security matrix, rollback
  decision table, open blockers, explicit unverified items).
- **No product code, migration, workflow or configuration changes** in either
  repository; production routes/DNS and the Neon production branch are not
  touched.

## Outcome (summary)

- Regression: platform **109/109** tests, backend **60 unit / 84 DB** tests,
  typecheck/build/wrangler dry-run pass, all 6 OpenSpec changes valid.
- Preview functional + security validation: publish → visible on blog + public
  media; revoke → 404/hidden/media 404/sitemap hidden; re-publish without any
  rebuild; private drafts hidden everywhere; direct backend `/api/*` → 404;
  cross-origin POST → 403; revoked token → 401; cookie flags verified.
- Accessibility/visual: axe-core **0 violations** across 15 page × viewport
  checks (WCAG 2.0/2.1/2.2 A+AA tags), 0 console errors, no horizontal
  overflow, focus visible, reduced motion respected; Playwright WebKit 3/3
  pages clean. **Real Safari CUA could not be completed** (CUA calls hung) —
  recorded gap.
- Lab performance (single run, local network, preview no-store SSR): blog TTFB
  98 ms / LCP 124 ms / CLS 0; article TTFB 219 ms / LCP 268 ms / CLS 0.0041;
  INP and field p75 not measured; cache-hit metrics not applicable (no CDN
  cache in Phase 1).
- **Verdict: Phase 1 preview-ready; NOT released.** Open blockers are listed
  in the report (backup/DR + RPO/RTO, CDN/static-first revocation proof,
  production cutover/DNS, real owner account, live Muse E2E blocked, Safari
  CUA gap, field performance, pooled-connection leak test, self-host
  rehearsal, cover projection, usage alerts).

## Evidence

`progress-validate-phase-one-research-platform.md`,
`~/Developer/phase1-2026-12-25/validation/evidence/`,
`docs/phase-one-validation-report.md`.

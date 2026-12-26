# Tasks — integrate-muse-research-publishing

Evidence is recorded in `~/Developer/phase1-2026-12-25/progress-integrate-muse-research-publishing.md`
and `~/Developer/phase1-2026-12-25/muse/evidence/`.

## A. Plan and OpenSpec

- [x] **T01 — Workflow v3 plan + cross-check.** GPT-6 Sol plan (`muse/plan.md`,
      `gpt-6-sol`), DeepSeek V4 Pro cross-check (`muse/deepseek-crosscheck.md`,
      PASS WITH FIXES F1–F5 applied: shared canonical hash/slug, one audit
      event, rate-limit key, 256 KiB form cap + escaped echo, forced PRIVATE in
      canonical hash). Trace: all.
- [x] **T02 — OpenSpec change.** `openspec/changes/integrate-muse-research-publishing/`
      (proposal, design, tasks, `specs/muse-research-integration/spec.md`,
      PM-01..PM-06); `openspec validate --strict` valid. Trace: all.

## B. Backend (`editorial-studio`)

- [x] **T10 — Shared submission helpers + owner manual import endpoint.**
      `externalSubmissionHash` / `submissionSlug` in `src/research/validation.ts`
      used by both `submitExternal` and `POST /api/research/import`; issuer
      `owner-manual-import`; forced PRIVATE; PRIVATE DRAFT / PENDING_REVIEW;
      idempotent; never publishes; one audit event; rate limit
      `research:submit:owner-manual-import`. Trace: PM-01, PM-02, PM-04.
- [x] **T11 — Backend tests.** `tests/database/muse-import.test.ts` (auth/CSRF,
      forced PRIVATE, no public projection, idempotent retry, 409 conflict,
      PENDING_REVIEW, malicious text inert, audit metadata only, raw HTML
      rejected, 405); regression DB suite. Trace: PM-01..PM-04, PM-06.
- [x] **T14b — Backend docs.** README + `docs/database.md` §13 note for manual
      import and shared helpers. Trace: PM-05.

## C. Frontend (`essexfr-platform`)

- [x] **T12 — `/wall/import` UI + link.** Owner session gate, same-origin CSRF,
      256 KiB cap, contract JSON or minimal fields, escaped error/payload echo,
      success redirect to article detail; "Import from Muse" link on Wall.
      Trace: PM-01, PM-04.
- [x] **T13 — Platform tests.** `src/wall/import.test.ts` (7 tests: gate,
      cross-origin, JSON import, minimal fields, invalid JSON/escaped payload,
      conflict/5xx mapping, oversize 413); 109 platform tests pass. Trace: PM-01, PM-02.
- [x] **T14 — Integration docs + OpenSpec.** `docs/muse-integration.md`
      (capability table BLOCKED, token lifecycle, contract, prompt-injection
      rule, manual import, RAG boundary, rollback); README/architecture notes.
      Trace: PM-03, PM-05, PM-06.

## D. Evidence, QA, PR, merge, preview

- [ ] **T20 — Evidence.** DB suite, local e2e, visual screenshot of `/wall/import`,
      preview smoke (synthetic token submission + manual import + revoke).
- [ ] **T21 — GLM-5.3-Flash independent Code + Visual QA on exact SHA** (+ re-QA).
- [ ] **T22 — ONE PR per repo, CI, auto-merge rule, preview deploy + smoke,
      progress file.**

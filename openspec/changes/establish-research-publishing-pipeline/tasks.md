# Tasks — establish-research-publishing-pipeline

Evidence paths are recorded in
`~/Developer/phase1-2026-12-25/progress-establish-research-publishing-pipeline.md`
and `~/Developer/phase1-2026-12-25/publishing/evidence/`. Auth decision
unchanged (Better Auth, owner-only).

## A. Plan and OpenSpec

- [x] **T01 — Workflow v3 plan + cross-check.** GPT-6 Sol plan
      (`publishing/plan.md`, `gpt-6-sol`), DeepSeek V4 Pro cross-check
      (`publishing/deepseek-crosscheck.md`, PASS WITH FIXES H1, H2, M1–M4,
      L1–L7). Fixes applied in design.md D1–D13 and the implementation.
      Trace: all.
- [x] **T02 — OpenSpec change.** `openspec/changes/establish-research-publishing-pipeline/`
      (proposal, design, tasks, `specs/research-publishing-pipeline/spec.md`,
      PP-01..PP-09); `openspec validate --strict` valid. Trace: all.

## B. Database (`editorial-studio`)

- [x] **T10 — Migration `0006_research_publishing`.** Issuer-namespaced ledger
      `(issuer_id, external_submission_id)`; `identity.research_service_token`;
      `editorial.revision_provenance`; `editorial.media_object`;
      `editorial.revision_media`; SECURITY DEFINER functions
      `create_owner_draft`, `add_article_revision`, `set_citation_approval`,
      `submit_external_draft` (+ internal helpers), legacy `submit_muse_draft`
      adapted; explicit grants/revokes; up/down. Applied to Neon dev branch
      (6 applied); static/teardown/reconciliation tests updated. Trace: PP-01..PP-07.
- [x] **T11 — Validation/sanitization module.** `src/research/validation.ts`,
      `errors.ts`: markdown-only/raw-HTML rejection, URL/control/bidi limits,
      citations/provenance/media/taxonomy validation, canonical hash, error map.
      Unit tests `validation.test.ts`. Trace: PP-03, PP-10 (error mapping).
- [x] **T12 — Owner publishing API.** `src/research/routes.ts`: create draft,
      detail, add revision (optimistic), submit review, approve (app gate),
      citation approval, publish, revoke, archive; origin check + owner session;
      BOLA scoping; error mapping. Trace: PP-01, PP-04, PP-05.
- [x] **T13 — Service tokens.** Create (secret shown once, hash stored), list,
      revoke; audit; scopes/expiry/revocation. Trace: PP-06.
- [x] **T14 — External submissions.** Bearer auth, contract validation, forced
      PRIVATE, canonical hash check, idempotent dedupe/conflict, review:submit
      atomic transition, durable DB rate limit. Trace: PP-02, PP-06.
- [x] **T15 — Private R2 media gateway.** `MEDIA_PRIVATE` binding, upload
      PENDING→PUT→HEAD verify→READY, magic bytes, limits, owner-only
      info/content, fail-closed without binding. Trace: PP-07.
- [x] **T19 — Backend guardrail/static checks.** Static tests, no secrets, no
      social tables, least privilege, docs updated. Trace: PP-09.

## C. Frontend (`essexfr-platform`)

- [x] **T17 — Safe markdown renderer.** `src/research/markdown.ts` + XSS corpus
      tests (`markdown.test.ts`). Trace: PP-03.
- [x] **T18 — Owner review UI.** `New draft`, `/wall/articles/:id` detail with
      preview, citations, revision history, provenance, review history,
      state-appropriate actions, confirmations, revision form; `/wall/media/:id`
      owner proxy; CSRF origin checks; no new inline JS. Trace: PP-08.
- [x] **T18b — Public submission ingress.** `POST /api/research/submissions`
      Bearer proxy (secret added server-side, no cookie/origin). Trace: PP-02.
- [x] **T19F — Frontend guardrail/tests.** 92 unit tests (58 prior + 22 markdown
      + 12 publishing) pass; no new dependencies. Trace: PP-08, PP-09.

## D. QA, PR, merge, preview (Workflow v3)

- [ ] **T20 — Integration/DB/visual evidence.** Neon dev DB suite (79 tests),
      local workerd publishing e2e, Playwright desktop/tablet/mobile screenshots
      of the review UI (CUA Safari if environment allows; gap stated). Trace: all.
- [ ] **T21 — GLM-5.3-Flash independent Code + Visual QA on exact SHA** (+
      re-QA after fixes). Trace: all.
- [ ] **T22 — ONE PR per repo, CI, auto-merge rule, preview deploy + real R2/
      submission smoke, progress file.** Max 3 CI repair iterations. Trace: all.

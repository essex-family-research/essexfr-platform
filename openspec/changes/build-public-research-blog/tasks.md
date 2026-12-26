# Tasks — build-public-research-blog

Evidence is recorded in `~/Developer/phase1-2026-12-25/progress-build-public-research-blog.md`
and `~/Developer/phase1-2026-12-25/blog/evidence/`.

## A. Plan and OpenSpec

- [x] **T01 — Workflow v3 plan + cross-check.** GPT-6 Sol plan (`blog/plan.md`,
      `gpt-6-sol`), DeepSeek V4 Pro cross-check (`blog/deepseek-crosscheck.md`,
      PASS WITH FIXES F1–F10 applied: SSR no-store commit, cards text-only,
      distinct public headers, no-cookie public calls, slug immutability note,
      images-only public media, baseline counts). Trace: all.
- [x] **T02 — OpenSpec change.** `openspec/changes/build-public-research-blog/`
      (proposal, design, tasks, `specs/research-blog/spec.md`, PB-01..PB-09);
      `openspec validate --strict` valid. Trace: all.

## B. Backend (`editorial-studio`)

- [x] **T10 — Public read store role.** Login role `essexfr_public_preview`
      (member of `app_public_read` only) on the dev branch connection; DSN in
      a mode-600 file outside repos; `PUBLIC_DATABASE_URL` secret; verified it
      cannot read identity/editorial/publishing/audit (42501). Trace: PB-02.
- [x] **T11 — Public read API.** `src/public/routes.ts`: list (pagination,
      category/tag, q title/excerpt, stable order), detail by slug (citations
      by ordinal, taxonomy), categories/tags with public counts; no fallback
      to `DATABASE_URL`; internal secret gate unchanged. Trace: PB-01, PB-02, PB-04.
- [x] **T12 — Public media gateway.** `GET/HEAD /api/public/media/:id`:
      READY images attached to the current public revision only; `no-store`;
      private bucket; 404 after revoke/revision swap. Trace: PB-03.
- [x] **T19 — Backend tests/guardrails.** `tests/database/public-api.test.ts`
      integration on Neon dev (public-only, filters, search, pagination, media
      gate, revoke, 503 fail-closed); no new dependencies; docs. Trace: PB-01..PB-07.

## C. Frontend (`essexfr-platform`)

- [x] **T13 — Blog API client + list UI.** `src/blog/api.ts`, listing page
      with hero, search, category chips, featured/latest, pagination, empty
      state; category/tag routes; public calls forward no reader credentials. Trace: PB-04, PB-05.
- [x] **T14 — Reader page.** Safe markdown via `src/research/markdown.ts`,
      breadcrumb, meta/dates, reading time, taxonomy chips, citations, back
      link; 404/503 pages. Trace: PB-05, PB-06.
- [x] **T15 — Sitemap, robots, public media proxy.** `/sitemap.xml` canonical
      URLs only; `/robots.txt` preview disallow; `/media/<uuid>` no-store. Trace: PB-03, PB-06.
- [x] **T16 — Public headers + Phase 1 no-store.** `PUBLIC_BLOG_HEADERS`
      distinct from private headers (no `private`, no `Vary: Cookie`); CDN
      caching deferred with documented revocation gate. Trace: PB-07.
- [x] **T17 — Design system/WCAG.** Inline CSS, burgundy sole accent, no
      borders/dividers, menubar/footer/burger, focus/targets/reduced motion. Trace: PB-08.
- [x] **T19F — Platform tests/guardrails.** `src/blog/blog.test.ts` + existing
      93 regression = 103 passing; no new dependencies. Trace: PB-08, PB-09.

## D. Evidence, QA, PR, merge, preview

- [ ] **T20 — Evidence.** DB suite on dev, local workerd e2e with synthetic
      public/private/draft articles, Playwright desktop/tablet/mobile visual.
      Trace: all.
- [ ] **T21 — GLM-5.3-Flash independent Code + Visual QA on exact SHA** (+ re-QA).
- [ ] **T22 — ONE PR per repo, CI, auto-merge rule, preview deploy + smoke,
      progress file.** Trace: all.

# Integrate Muse research publishing — proposal

Status: implementation in progress on `feat/integrate-muse-research-publishing`
(preview only; Neon dev branch only). Change 3b of the locked Phase 1 order.

## Why

Phase 1 requires Muse (Michael's personal research agent) to be able to submit
research notes into the platform, always as private drafts/pending review,
never auto-published, with scoped credentials, idempotency and audit. Phase 0
blocker **B3** remains open: no evidence that Muse can call HTTPS, hold a
scoped credential, or run on a scheduler. The approved OpenSpec plan allows a
**manual owner import fallback** in that case.

## What changes

- **Backend (`editorial-studio`, PR)**:
  - `POST /api/research/import` (owner session + Origin; internal binding
    secret gate): manual Muse fallback using the same provider-independent
    submission contract validation, canonical hash and slug helpers as the
    external endpoint (shared helpers extracted), `submit_external_draft`
    with issuer `owner-manual-import`; creates PRIVATE DRAFT or
    PENDING_REVIEW (`submitForReview`), forces PRIVATE (requested PUBLIC
    ignored), is idempotent on `externalSubmissionId`, emits one audit event
    (`external.draft.submitted`) and never publishes. Rate-limited with the
    same durable window as external submissions. No migration needed.
  - Shared helpers `externalSubmissionHash` / `submissionSlug` in
    `src/research/validation.ts` used by both the token endpoint and manual
    import (one canonical hash/slug definition; includes external id).
  - Integration test `tests/database/muse-import.test.ts`.
- **Frontend (`essexfr-platform`, PR)**:
  - `/wall/import` owner page (session gate, CSRF, 256 KiB cap, paste Muse JSON
    or fill minimal fields, escaped error display, success → article detail)
    and an "Import from Muse" link on `/wall`; reuses the design system; no
    new inline JS (CSP hash unchanged).
  - `docs/muse-integration.md`: capability verification table (live Muse E2E
    **BLOCKED**), service identity/scoped token lifecycle (create/list/revoke/
    rotate), submission contract, validation/errors, prompt-injection rule,
    human review gate, manual import walkthrough, RAG registry boundary
    (public canonical URLs only; no private ingest), rollback.
  - OpenSpec change `integrate-muse-research-publishing` (PM-01..PM-06).
- Existing delivered pieces (verified here, not rebuilt): issuer-namespaced
  idempotency ledger, hashed scoped tokens with expiry/revocation/last-used
  and rate limits, `service_token.*` audit, forced PRIVATE, never
  auto-publish, public read API + `/sitemap.xml` as the RAG discovery source.

## Out of scope

Scheduler / automatic submission, webhooks, RAG crawler/embedding service,
any auto-publish, admin credentials for Muse, social features, paid services,
production/DNS/Neon production changes.

## Gates

- **No STOP gate**: live Muse E2E is honestly **BLOCKED** on capability
  evidence (B3); manual import fallback is explicitly allowed by the Phase 1
  plan. Nothing needs Michael's decision to proceed here; live Muse wiring
  will need capability evidence from Michael when available.

## Evidence

`~/Developer/phase1-2026-12-25/progress-integrate-muse-research-publishing.md`,
`~/Developer/phase1-2026-12-25/muse/evidence/`.

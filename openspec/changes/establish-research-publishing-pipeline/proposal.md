# Establish research publishing pipeline — proposal

Status: implementation in progress on branch `feat/establish-research-publishing-pipeline`
(preview only; Neon dev branch only). Change 2 of the locked Phase 1 order
(wall → **publishing pipeline** → blog + Muse integration → validation).

## Why

The owner-only Wall (merged) lists articles but cannot create, review, approve,
publish, revoke or archive them. Phase 1 needs a provider-independent Publishing
API with server-side validation/sanitization, immutable revisions, source
metadata, an owner review/preview workflow, scoped service tokens for external
submissions (Muse), private media storage, and fail-closed Public→Private
revocation. No Jodit editor, no auto-publish, no public registration.

## What changes

- **OpenSpec** (this change): proposal, design, tasks, `specs/research-publishing-pipeline`
  with requirements [PP-01]–[PP-09] and Requirement→Scenario→Task→Test→Evidence.
- **Backend (`editorial-studio`, PR)**:
  - Migration `0006_research_publishing`: issuer-namespaced submission ledger
    `(issuer_id, external_submission_id)` (legacy rows kept as `legacy`);
    `identity.research_service_token` (SHA-256 hash only, scopes
    `draft:create`/`review:submit`, expiry/revocation/last-used);
    `editorial.revision_provenance` (language, source metadata, AI attribution,
    footnotes); `editorial.media_object` + `editorial.revision_media` (private
    R2 media references). Explicit least-privilege grants.
  - SECURITY DEFINER functions (one transaction each, since the Neon HTTP
    driver has no interactive transactions): `create_owner_draft`,
    `add_article_revision` (advisory lock, optimistic `expected_revision_no`),
    `set_citation_approval`, `submit_external_draft` (atomic idempotent
    submission incl. taxonomy/provenance/media and optional DRAFT→PENDING_REVIEW),
    plus legacy `submit_muse_draft` adapted to the composite ledger.
  - Publishing API `/api/research/*` (same `X-Internal-Secret` gate and private
    headers): owner drafts/revisions/review/approve/publish/revoke/archive,
    citation approval, article detail, token create/list/revoke, external
    `POST /api/research/submissions` (Bearer service token; always PRIVATE
    DRAFT; never auto-publish; idempotent), owner-only private R2 media gateway
    (JPEG/PNG/WebP/PDF, magic-byte check, PENDING→PUT→HEAD verify→READY,
    fail-closed when R2 is unconfigured).
  - Server-side validation: markdown only (raw HTML rejected), http/https URLs
    without credentials, citation limits, control/bidi rejection, field limits,
    server-computed canonical content hash, stable error mapping.
  - `scripts/owner-bootstrap.mjs` unchanged; tests + docs updated.
- **Frontend (`essexfr-platform`, PR)**:
  - Owner review UI on `/wall`: `New draft` form, `/wall/articles/:id` detail
    with safe markdown preview (shared allowlist renderer), citations with
    public-approval toggles, revision history, provenance, review history,
    state-appropriate actions (submit review, approve, publish/revoke with
    explicit confirmation, archive, add revision with optimistic concurrency).
    All actions are server-side form POSTs through the Service Binding; the
    browser never calls the backend directly; CSRF same-origin checks.
  - Public service-to-service ingress `POST /api/research/submissions` that
    forwards a Bearer token to the backend and adds the internal secret itself.
  - Owner-only `/wall/media/:id` gateway proxy (private, no-store).
  - Reuses the design system (burgundy sole accent, no borders/dividers, inline
    CSS, burger menu, WCAG 2.2 AA target); CSP script hash unchanged (no new
    inline scripts).
- OpenSpec change files in this repository.

## Out of scope (change 3+)

Public `/blog` SSR/pages, public read API/CDN caching and purge wiring, public
media gateway, R2 public-assets usage in pages, Muse capability verification /
credential wiring / manual-import client, RAG registry. No Jodit, no
auto-publish, no social features, no paid service, no production/DNS/Neon
production changes.

## Resources and gates

- Created two Cloudflare R2 buckets on the Free tier (no public access, no
  custom domain, no cost at current usage): `essexfr-research-private-media`
  (bound as `MEDIA_PRIVATE` in the editorial-studio preview Worker only) and
  `essexfr-research-public-assets` (reserved for change 3). No paid service was
  used; Workers Paid remains a future STOP gate only if measured CPU requires it.
- Migration 0006 applied to the Neon **dev** branch only; production branch
  untouched.

## Evidence

Progress file `~/Developer/phase1-2026-12-25/progress-establish-research-publishing-pipeline.md`;
plan and cross-check in `~/Developer/phase1-2026-12-25/publishing/`.

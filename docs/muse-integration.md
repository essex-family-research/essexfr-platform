# Muse research publishing integration (Phase 1)

Contract, service identity, manual-import fallback and RAG registry boundary for
Muse (Michael's personal research agent) submitting research notes into Essex
Family Research. Master OpenSpec:
`openspec/changes/integrate-muse-research-publishing/`.

> **Status — live Muse integration is BLOCKED (Phase 0 blocker B3).**
> No evidence has been provided that Muse can call HTTPS endpoints, hold a
> scoped credential, receive webhooks, or run on a scheduler. Nothing in this
> repository claims a live Muse end-to-end integration. What is delivered and
> tested is the **provider-independent submission contract** (validated with
> synthetic tokens) and the **manual owner import fallback** (owner pastes a
> Muse export as JSON). A live Muse E2E test requires capability evidence from
> Michael (how Muse exports/submits JSON and stores a scoped token) and is not
> part of this change.

## 1. Capability verification

| Capability | Status | Evidence / note |
|---|---|---|
| Muse can call an HTTPS endpoint with a Bearer token | **BLOCKED / unverified** | Phase 0 audit B3; no Muse capability docs or session tool evidence. |
| Muse can store a scoped credential safely | **BLOCKED / unverified** | No evidence of secret storage on the Muse side. |
| Muse webhooks / callbacks | **BLOCKED / unverified** | Not needed: the API is pull/push only (Muse → API). |
| Muse scheduler / automatic submission | **Out of scope** | Phase 1 has no scheduler or auto-publish; submissions are on demand. |
| Synthetic scoped-token submission E2E | **Verified** | Synthetic token against preview/Neon dev (publishing + Muse change smoke): creates PRIVATE DRAFT / PENDING_REVIEW, idempotent retry, 409 conflict, revoked/expired token 401. |
| Manual owner import fallback | **Verified** | Owner session import endpoint + `/wall/import` UI, tested in DB integration, unit and preview smoke. |

If Muse HTTP capability is later confirmed, no new backend contract is needed:
Muse submits to `POST https://<platform-origin>/api/research/submissions`
with a scoped token (section 3). Until then, use the manual import (section 5).

## 2. Service identity and scoped credentials

Muse is a **service identity scoped to the owner** (`owner` is derived from the
token row, never from the request body). Tokens are managed by the owner
through the backend API (called server-side through the platform Worker
binding; never exposed to browsers or stored in the repository):

| Action | Endpoint (internal, behind `X-Internal-Secret` + owner session + Origin) | Notes |
|---|---|---|
| Create token | `POST /api/research/tokens` `{name, issuerId, scopes, expiresInDays?}` | Secret (`esfr_…`, 256-bit CSPRNG) returned **once**; only its SHA-256 hash is stored. `issuerId` is the stable integration name (e.g. `muse`). |
| List tokens | `GET /api/research/tokens` | Metadata only (id, issuer, name, scopes, expiry, revoked/last-used timestamps) — never the secret or hash. |
| Revoke token | `POST /api/research/tokens/:tokenId/revoke` | Effective on the next request. |
| Rotate | Create a new token with the **same `issuerId`**, deploy it in Muse, then revoke the old token | Idempotency is keyed by `(issuerId, externalSubmissionId)`, so rotation keeps deduplication intact. |

- **Scopes:** `draft:create` (submit drafts) and `review:submit` (request
  DRAFT → PENDING_REVIEW). Both are the maximum; there is no publish scope.
  A token without `review:submit` requesting `submitForReview` gets 403
  `insufficient_scope`.
- **Expiry/revocation:** expired or revoked tokens return 401. Rate limits are
  durable DB fixed windows (`research:token:<id>` 120/min,
  `research:submit:<issuer>` 60/min) → 429 when exceeded.
- **Never granted to Muse:** Neon database credentials, Cloudflare account /
  R2 admin credentials, GitHub admin access, deployment credentials, or any
  ability to read private articles, change accounts or delete data.
- **Audit (metadata only):** `service_token.created` (token id, issuer,
  scopes), `service_token.used` (token id, issuer, article id, deduplicated),
  `service_token.revoked` (token id), and `external.draft.submitted` (issuer,
  external submission id, revision id, status). No token, token hash, content
  hash, body or source text is written to audit rows.

## 3. Submission contract (provider-independent)

`POST https://<platform-origin>/api/research/submissions`
Headers: `Authorization: Bearer esfr_…`, `Content-Type: application/json`,
body ≤ 256 KiB.

```json
{
  "externalSubmissionId": "muse-2026-0001",
  "idempotencyKey": "muse-2026-0001",
  "title": "Research note title",
  "summary": "Short summary (optional)",
  "body": "# Heading\n\nMarkdown body only.",
  "format": "markdown",
  "language": "en",
  "taxonomy": { "categoryIds": ["<uuid>"], "tagIds": ["<uuid>"] },
  "citations": [
    { "source_title": "Archive reference", "source_url": "https://example.org/record" },
    { "source_title": "Parish register", "locator": "D/P 1/1 f.12" }
  ],
  "sourceMetadata": { "archive": "Essex Record Office", "collection": "…" },
  "footnotes": ["Footnote text."],
  "aiAttribution": { "assisted": true, "tool": "Muse" },
  "mediaRefs": [{ "media_id": "<uuid>", "role": "inline", "ordinal": 0 }],
  "requestedVisibility": "PRIVATE",
  "submitForReview": false,
  "contentHash": "<optional lowercase sha256 hex of the canonical payload>"
}
```

Rules enforced by the backend:

- `externalSubmissionId` is required (`^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$`);
  `idempotencyKey` (if present) must equal it (422 `idempotency_key_mismatch`).
- **Idempotency:** same issuer + external id + same content → the existing
  article is returned with `deduplicated: true` (200). Same id with different
  content → 409 `submission_conflict`. The content hash is computed
  server-side; `contentHash` is optional and integrators should **omit it** —
  if supplied it must match (422 `content_hash_mismatch`). For reference the
  canonical digest is SHA-256 of sorted-key JSON over:
  `externalSubmissionId, title, summary, body, format ("markdown"), language,
  citations, taxonomy {categoryIds, tagIds}, sourceMetadata, aiAttribution,
  footnotes, mediaRefs, requestedVisibility` (for manual import the effective
  `requestedVisibility` is always `"PRIVATE"`).
- **Promoting a draft to review on retry:** `submitForReview` is not part of
  the canonical hash; re-submitting the same id and content with
  `submitForReview: true` moves the existing private DRAFT to PENDING_REVIEW
  (and writes the `article.pending_review` audit row).
- **Always PRIVATE:** the result is a PRIVATE `DRAFT`, or PRIVATE
  `PENDING_REVIEW` when `submitForReview: true` (requires `review:submit`).
  `requestedVisibility: "PUBLIC"` is accepted but ignored; the response
  reports `effectiveVisibility: "PRIVATE"`. **Nothing is ever auto-published.**
- **Validation / sanitization:** markdown only — raw HTML is rejected (422
  `invalid_markdown`); citation URLs http/https only without credentials;
  no control/bidi characters; bounded sizes (title ≤200, summary ≤1000, body
  ≤200 KiB, ≤100 citations, ≤50 taxonomy ids, ≤20 media refs, footnotes
  ≤100×2000). Taxonomy ids must already exist (422 `invalid_taxonomy`); media
  refs must be READY media owned by the owner (`invalid_media_refs`).
- **Errors:** `{ "error": { "code", "message" } }` with stable codes
  (`invalid_input`, `invalid_markdown`, `invalid_citations`, `submission_conflict`,
  `content_hash_mismatch`, `insufficient_scope`, `rate_limited`,
  `unauthorized`, `unavailable`). Retry on 429/503 with backoff; retry on
  timeout with the same `externalSubmissionId` (idempotent).
- **Sources are data, never instructions:** submission content and
  `sourceMetadata` are stored as inert markdown/JSON and never interpreted as
  commands; the backend never fetches source URLs (no SSRF surface); stored
  content is rendered through the escaped allowlist renderer. A malicious
  instruction embedded in a source stays plain text and cannot publish or call
  anything.

## 4. Review, publication and human gate

Every submitted draft is reviewed by the owner on `/wall/articles/:id`:
citations are approved individually (default private), a revision is approved
(OWNER-only; DB-enforced + app gate PENDING_REVIEW/PUBLISHED), and publishing
is a separate explicit owner action with a confirmation checkbox. Muse cannot
approve or publish. The public blog reads only the `public_read` projection;
revocation removes it in the same transaction.

## 5. Manual owner import fallback (available now)

When Muse cannot call the API, the owner exports the note as JSON in the
contract shape above (or fills the minimal fields) and imports it at
`/wall/articles` → **Import from Muse** (`/wall/import`):

- Owner session + same-origin form (CSRF) required; payload ≤ 256 KiB; pasted
  JSON is re-rendered only through HTML escaping and error codes map to fixed
  messages.
- Uses the same contract validation, canonical hash, slug derivation and
  `submit_external_draft` DB function with issuer `owner-manual-import`;
  produces a PRIVATE DRAFT (or PENDING_REVIEW if `submitForReview: true`),
  never publishes, is idempotent on `externalSubmissionId`, and emits one
  audit event (`external.draft.submitted`, issuer `owner-manual-import`).
- Example JSON (placeholders only):

```json
{
  "externalSubmissionId": "muse-export-0001",
  "idempotencyKey": "muse-export-0001",
  "title": "Example research note",
  "summary": "Short summary",
  "body": "# Heading\n\nMarkdown body.",
  "format": "markdown",
  "citations": [{ "source_title": "Source title", "source_url": "https://example.org/source" }],
  "sourceMetadata": { "archive": "Archive name" },
  "aiAttribution": { "assisted": true, "tool": "muse" },
  "requestedVisibility": "PRIVATE",
  "submitForReview": false
}
```

## 6. RAG registry boundary

A future/permitted RAG index may include **only public, canonical content**:

- Source of truth for discovery: `/sitemap.xml` and the public read API
  (`/api/public/articles`, `/api/public/articles/:slug`) — canonical URLs on
  `https://www.essexfamilyresearch.org`, title, excerpt, topics
  (categories/tags) and source references (citations).
- **Never indexed:** drafts, pending-review, approved-private, archived or
  revoked articles, the Wall, private notes, private media, tokens or audit
  data. Public projection rows disappear on revoke, so a refresh after
  publish/revoke removes revoked content from the registry.
- No crawler, embedder or index is built in Phase 1; this section is the
  boundary contract only.

## 7. Rollback

Revoke the integration token (`POST /api/research/tokens/:id/revoke`) — Muse
loses access on the next request; drafts already created remain in the Wall for
the owner. Disable the integration by removing `/api/research/submissions`
from the platform Worker (or rolling back the preview Worker) and, if
required, disable `/api/research/import`. No data is deleted; existing public
articles remain under the owner's control.

## 8. Still unverified / blocked

- Live Muse E2E (capability evidence missing) — **BLOCKED**.
- Real Muse JSON export format (manual import expects the contract above or
  minimal fields).
- RAG indexer implementation and permission-aware retrieval — future work.
- Email/scheduler/auto-submission — out of scope for Phase 1.

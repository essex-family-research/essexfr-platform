# Design — integrate-muse-research-publishing

Status: implemented on feature branches (preview + dev branch). Inputs: GPT-6
Sol plan (`muse/plan.md`), DeepSeek V4 Pro cross-check
(`muse/deepseek-crosscheck.md`, **PASS WITH FIXES** — F1–F5 applied).

## 1. Decisions

| # | Decision |
|---|---|
| D1 | **Capability honesty:** live Muse E2E is **BLOCKED** (Phase 0 B3: no evidence Muse can call HTTPS/store a scoped credential). Synthetic scoped-token submission and the manual owner import are the validated paths. No claim of live Muse integration. |
| D2 | **Shared canonical hash/slug (F1):** `externalSubmissionHash` and `submissionSlug` live in `editorial-studio/src/research/validation.ts` and are used by both the Bearer submission endpoint and owner manual import. The canonical hash includes `externalSubmissionId` (and the effective `requestedVisibility`), so distinct ids with identical content remain distinct; the slug is `title + canonical[0..8] + issuerTag`. Manual import does **not** use the smaller owner-draft `contentHashFor`. |
| D3 | **Manual import = owner fallback:** `POST /api/research/import` requires owner session + exact Origin + internal binding secret; issuer `owner-manual-import`; forces `requestedVisibility` to `PRIVATE` for both stored outcome and canonical hash (F5); creates PRIVATE DRAFT or PENDING_REVIEW (`submitForReview: true`); reuses `submit_external_draft`; idempotent on external id; 409 on conflict; never publishes; no migration needed (ledger/function are issuer-agnostic). |
| D4 | **One audit event (F2):** manual import emits only `external.draft.submitted` (issuer `owner-manual-import`, external id, revision id, status) from the DB function — no second `owner.manual_import` row. Existing `service_token.*` audit events stay metadata-only (no token/hash/body/content hash). |
| D5 | **Rate limiting (F3):** manual import uses the same durable DB window `research:submit:owner-manual-import` (60/min) before the DB write; token endpoints keep `research:submit:<issuer>` and `research:token:<id>`. |
| D6 | **`/wall/import` UI (F4):** session gate, same-origin CSRF, 256 KiB form cap (byte-measured), paste contract JSON or fill minimal fields (external id/title/summary/body → constructed payload with `idempotencyKey = externalId`, `format: markdown`); pasted JSON re-rendered only via HTML escaping and truncated to 8 KB; errors mapped through fixed messages; backend 5xx → 503 deny; success → `/wall/articles/:id?notice=imported`. Design-system reuse; no new inline JS (CSP hash unchanged). |
| D7 | **Token lifecycle (verified, not new):** owner create (secret once, hash stored), list metadata only, revoke, rotate by creating a new token with the same issuer then revoking the old (idempotency preserved by issuer); scopes `draft:create`/`review:submit`; expiry; 401 on revoked/expired; 403 on missing scope. Documented in `docs/muse-integration.md` with placeholders only. |
| D8 | **Prompt injection:** sources are data, never instructions. The backend never fetches source URLs (no SSRF surface); body is markdown-only (raw HTML rejected); source metadata/AI attribution are inert JSON; the renderer escapes everything. A "publish immediately" instruction inside a source cannot publish (no publish scope; owner-only publish action). |
| D9 | **RAG registry boundary:** index only canonical public URLs from `/sitemap.xml` and the public API (title, excerpt, topics/categories/tags, source references); never private/draft/wall/media/token/audit data; no crawler or embedder is built in Phase 1. Refresh after publish/revoke removes revoked content because public projection rows disappear. |
| D10 | **Rollback:** revoke the integration token; disable the submission ingress/import route by rolling back the preview Worker; drafts remain for the owner; no data deleted. |

## 2. Traceability (Requirement → Scenario → Task → Test → Evidence)

| Req | Scenario(s) | Tasks | Tests | Evidence |
|---|---|---|---|---|
| PM-01 manual import fallback | owner import → PRIVATE DRAFT; submitForReview → PENDING_REVIEW; forced PRIVATE; never published; CSRF/auth gates | T10,T12,T13 | `tests/database/muse-import.test.ts`; `src/wall/import.test.ts` | `muse/evidence/db-tests-muse.log`, `local-gates-*.log` |
| PM-02 idempotency & conflict | retry same id+hash → deduplicated same article; different content → 409 | T10,T11 | `muse-import.test.ts` | same |
| PM-03 scoped service identity & token lifecycle | create/list/revoke/rotate, scopes, expiry, revoked 401 (verified synthetic) | T11,T14 | publishing integration tests (`publishing.test.ts`, synthetic tokens) | `muse/evidence/db-tests-muse.log` (deployed preview smoke runs post-merge, T22) |
| PM-04 untrusted sources | malicious text stored inert, raw HTML rejected, no server-side fetch, audit metadata only | T10,T11 | `muse-import.test.ts` (injection text, audit metadata) | `db-tests-muse.log` |
| PM-05 RAG public boundary | docs contract: public canonical only, no private ingest, refresh on publish/revoke | T14 | review + public API/sitemap tests (blog change) | `docs/muse-integration.md` |
| PM-06 capability honesty & rollback | live Muse E2E marked BLOCKED; rollback documented | T14 | review | `docs/muse-integration.md`, progress |

## 3. Unverified / blocked

- Live Muse E2E — **BLOCKED** pending capability evidence from Michael.
- Real Muse export format — manual import expects the contract JSON or minimal
  fields.
- RAG crawler/indexer — future work (boundary contract only).
- CUA Safari / automated axe scan — change 4 validation.

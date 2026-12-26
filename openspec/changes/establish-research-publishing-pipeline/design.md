# Design — establish-research-publishing-pipeline

Status: implemented on feature branches (preview + dev branch). Inputs: GPT-6
Sol plan (`publishing/plan.md`), DeepSeek V4 Pro cross-check
(`publishing/deepseek-crosscheck.md`, **PASS WITH FIXES** — H1, H2, M1–M4,
L1–L7 applied below). Auth decision unchanged (Better Auth, owner-only).

## 1. Decisions (cross-check fixes applied)

| # | Decision |
|---|---|
| D1 | **Atomic submission (H1):** one SECURITY DEFINER function `editorial.submit_external_draft` handles idempotency lookup, author checks, draft+revision+citations+provenance+taxonomy+media inserts, ledger insert and optional `DRAFT→PENDING_REVIEW` in ONE transaction. Retrying a `submitForReview` submission whose draft is already PENDING returns the existing article with `deduplicated: true` and does not error. |
| D2 | **Ledger namespacing (M1):** `editorial.muse_submission` PK is `(issuer_id, external_submission_id)`; existing rows get `issuer_id = 'legacy'`; `submit_muse_draft` is replaced to use `legacy`. Issuer is a stable integration id from the token (not the token UUID), so token rotation keeps idempotency. |
| D3 | **External ingress (H2):** backend `/api/research/*` stays behind `X-Internal-Secret`. The platform Worker exposes only `POST /api/research/submissions`, requires a Bearer service token, forwards it to the backend and adds the secret itself. Muse credential wiring stays in change 3. |
| D4 | **Owner workflow gates (M2):** app enforces approval only when status is `PENDING_REVIEW` or `PUBLISHED` (DRAFT → 409 `invalid_status_transition`); DB `approve_revision` remains defence in depth (OWNER + not ARCHIVED). |
| D5 | **Taxonomy freeze (M3):** taxonomy changes are refused while the article is PUBLIC/has a publication (`TAXONOMY_OF_PUBLIC_ARTICLE_IMMUTABLE`, 409); null taxonomy args leave junctions untouched on new revisions. |
| D6 | **Sanitization/renderer (M4):** author raw HTML is rejected at write time (empty HTML allowlist; 422 `invalid_markdown`). The canonical renderer lives in `essexfr-platform/src/research/markdown.ts`: escapes all text, emits only h2–h6/p/br/ul/ol/li/blockquote/pre/code/strong/em/a/img, allows http(s) link targets and same-origin `/media/<uuid>` image targets only (no external image hosts, matching CSP `img-src 'self'`), adds `rel="noopener noreferrer"` / `referrerpolicy="no-referrer"`, and never emits divider lines. Change 3 reuses it (XSS corpus pinned). |
| D7 | **Content hash (L3):** backend computes the canonical SHA-256 of the accepted payload (sorted-key JSON); a supplied `contentHash` must match or the request is 422. Stored ledger hash is the server-computed value. |
| D8 | **R2 media:** one private bucket `essexfr-research-private-media` (binding `MEDIA_PRIVATE`, editorial-studio preview only); `essexfr-research-public-assets` created empty for change 3 (deviation from M2 noted: public bucket content/CDN is change 3). Upload: owner session + Origin, JPEG/PNG/WebP/PDF only, magic bytes, ≤10 MiB image / ≤25 MiB PDF, content-addressed key `<authorId>/<sha256>`; DB `PENDING` → R2 put → HEAD verify size → `READY`; failure → `FAILED` + 503, never `READY`/referenced. If the binding is missing upload returns 503 (`media_unavailable`) and `mediaRefs` cannot validate. No public URL; owner-only `/api/research/media/:id/content` via platform `/wall/media/:id`. |
| D9 | **Rate limiting:** durable DB fixed-window rows in existing `identity."rateLimit"` (`research:token:<id>` 120/min, `research:submit:<issuer>` 60/min); 429 fail-closed. No Durable Objects / new bindings. |
| D10 | **Errors:** stable `{error:{code,message}}` mapped from lifecycle message + SQLSTATE (`docs/database.md` §6) after ownership prechecks; foreign ids → 404; unknown errors → 503 generic; never raw SQL/stacks. |
| D11 | **Publish/revoke/archive:** `publish_article` uses the DB approved revision (never a client revision id); `revoke_article` removes publication + all `public_read` rows in the same transaction (fail-closed DB); `archive_article` relies on DB `ARTICLE_MUST_BE_REVOKED_FIRST` (drafts may archive directly). Outbox stays inert; CDN/public-copy revocation is change 3 (stated, not overclaimed). |
| D12 | **UI:** server-rendered owner detail + forms via Service Binding; PRG 303 with `notice`/`error` query codes; explicit `PUBLISH`/`REVOKE` confirm checkbox; optimistic `expectedRevisionNo` on new revisions; no new inline JS (CSP menu-script hash unchanged). |
| D13 | **Auto-merge:** Michael's brief gives the standing 2026-12-25 auto-merge rule (CI green + independent QA PASS on exact QA'd SHA → self-merge, verify preview, report); recorded in the PR body and progress file. If CI/QA do not both pass on the exact SHA, the team does not merge. |

## 2. API surface

Backend (editorial-studio, `X-Internal-Secret` required; private/no-store):
- `POST /api/research/articles` — owner create DRAFT (slug + content input).
- `GET /api/research/articles/:id` — owner detail (revisions, citations, reviews, provenance, media, taxonomy, publication).
- `POST /api/research/articles/:id/revisions` — owner add revision (`expectedRevisionNo` optional).
- `POST /api/research/articles/:id/submit-review` — DRAFT → PENDING_REVIEW.
- `POST /api/research/articles/:id/revisions/:rid/approve` — OWNER approve (PENDING_REVIEW|PUBLISHED only).
- `POST /api/research/articles/:id/revisions/:rid/citations/:cid/approval` — toggle `public_approved` on an unapproved revision.
- `POST /api/research/articles/:id/publish` | `/revoke` | `/archive`.
- `POST /api/research/tokens` (secret shown once), `GET /api/research/tokens`, `POST /api/research/tokens/:id/revoke`.
- `POST /api/research/submissions` — Bearer `draft:create` (+ `review:submit` for `submitForReview`); JSON contract: `externalSubmissionId` (= `idempotencyKey`), `title`, `summary`, `body` (markdown), `format:"markdown"`, `language`, `taxonomy{categoryIds,tagIds}`, `sourceMetadata`, `footnotes`, `citations`, `mediaRefs`, `aiAttribution`, `requestedVisibility` (forced PRIVATE), optional matching `contentHash`, `submitForReview`.
- `POST /api/research/media` — owner raw upload; `GET /api/research/media/:id`; `GET /api/research/media/:id/content`.

Platform (essexfr-platform): `/wall/articles/new` (GET/POST), `/wall/articles/:id` (GET + POST actions), `/wall/media/:id` (owner proxy), `POST /api/research/submissions` (Bearer ingress). Browser never talks to backend directly.

## 3. Schema additions (migration 0006, dev branch only)

- `identity.research_service_token` (token_id, author_id FK, issuer_id, name, token_hash UNIQUE hex64, scopes CHECK ⊂ {draft:create, review:submit}, expires_at, revoked_at, last_used_at, created_at).
- `editorial.revision_provenance` (revision_id PK/FK cascade, language, source_metadata jsonb ≤16 KiB, ai_attribution jsonb ≤4 KiB, footnotes jsonb ≤64 KiB).
- `editorial.media_object` (media_id, author_id, storage_key `<uuid>/<sha256>`, content_type CHECK, byte_size CHECK ≤25 MiB, sha256, original_filename, status PENDING|READY|FAILED, unique (author_id, sha256)).
- `editorial.revision_media` (revision_id, media_id, role cover|inline, ordinal; PK (revision_id, media_id, role)).
- Functions (SECURITY DEFINER, empty search_path, qualified): `create_owner_draft`, `add_article_revision`, `set_citation_approval`, `submit_external_draft` (+ internal `_validate_citations`, `_attach_media`, `_set_taxonomy`, `_insert_provenance`, no app EXECUTE); legacy `submit_muse_draft` replaced for composite ledger.
- Grants: app_backend DML as listed (`research_service_token` SIU, `media_object` SIU, `revision_provenance`/`revision_media` SELECT, EXECUTE on the 4 public functions only); app_backup SELECT; app_public_read none; PUBLIC revoked; no default privileges. Down restores legacy function and removes issuer-namespaced ledger rows.

## 4. Traceability (Requirement → Scenario → Task → Test → Evidence)

| Req | Scenario(s) | Tasks | Tests | Evidence |
|---|---|---|---|---|
| PP-01 owner auth, OWNER role, BOLA | unauthenticated/cross-origin; foreign ids 404; approve/own gates | T10,T11,T12 | `wall-auth.test.ts` (cookie), `publishing.test.ts` ("BOLA", "validation…"), `publishing.test.ts` UI tests | `db-tests-publishing.log`, `local-gates-*.log` |
| PP-02 external submission contract & idempotency | same id+hash dedupe; different hash 409; forced PRIVATE; forced PRIVATE requestedVisibility PUBLIC; review:submit atomic transition; ledger namespaced | T13,T14 | `publishing.test.ts` ("issues scoped service tokens…") | same |
| PP-03 validation & sanitization | raw HTML 422; javascript:/data: URLs 422; control/bidi 422; size limits; XSS corpus in renderer & detail page | T10,T11,T20 | `validation.test.ts` (24), `markdown.test.ts` (22), `publishing.test.ts` (validation) | `local-gates-*`, `db-tests-publishing.log` |
| PP-04 revision/review/citations | DRAFT approve denied; review→approve; new revision on PUBLIC keeps old projection; expectedRevisionNo conflict; citation immutable after approval | T12,T20 | `publishing.test.ts` (flow, citation toggle) | `db-tests-publishing.log` |
| PP-05 publish/revoke/archive/projection | publish creates public_read; revoke removes publication+projection same tx; archive after revoke; archive blocks revisions | T12,T20 | `publishing.test.ts` (flow), `workerd-publishing-e2e.log` | logs |
| PP-06 service token scope/expiry/revoke/audit | missing scope 403; revoked/expired/wrong 401; secret shown once, not in list; rate limit | T13,T14 | `publishing.test.ts` (tokens) | `db-tests-publishing.log` |
| PP-07 private R2 media | upload READY; dedupe; magic-byte spoof 422; missing binding 503; owner-only content no-store; cover ref on draft | T15,T16 | `publishing.test.ts` (media, fake R2), preview R2 smoke (real bucket) | `db-tests-publishing.log`, `preview-smoke-publishing.log` |
| PP-08 Wall review UI, design, WCAG | session gate; detail preview escapes raw HTML; state actions; confirm required; CSRF; 404; media proxy; design system | T17,T18,T21 | `publishing.test.ts` (10), existing 58 regression, Playwright screenshots | `local-gates-*`, `publishing/evidence/visual/` |
| PP-09 rollback/guardrails/ops | no secrets; no production/DNS/Neon production; no paid; rollback = disable endpoints/revoke tokens/revoke public | T19,T22 | static tests, guardrail scans, manual rollback plan | `local-gates-*`, progress file |

## 5. Rollback

Disable `/api/research/*` and platform `/wall/articles/*` + submission proxy to a
safe deny; revoke all service tokens (`research_service_token.revoked_at`);
revoke any PUBLIC article (`revoke_article`) so the projection empties; keep
audit/ledger/media rows for investigation. Migration 0006 down reverts on a
disposable dev branch only (never production data). R2 objects remain private
and unreachable without the owner gateway.

## 6. Unverified / accepted limitations

- Public blog CDN caching/purge, public media gateway and snapshot decision are
  change 3; this change makes no claim about CDN copies.
- Neon HTTP driver has no interactive transactions; multi-statement flows are DB
  functions; R2+DB is non-atomic (PENDING→verify→READY with FAILED on error).
- Account-level lockout remains rate-limit-based (wall change); token rate
  limits are fixed-window DB rows.
- Real R2 upload is verified on preview against the created free bucket; local
  tests use an in-memory fake.
- CUA Safari not run (screen locked in this environment); Playwright only.

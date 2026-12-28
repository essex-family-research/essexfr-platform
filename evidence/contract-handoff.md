# V50-04 contract handoff — frozen DTO, SQL signatures and examples (Gate 0)

Authority: `platform/openspec/changes/write-editor-v3/design.md`. This file
freezes the shared seams for **M1 (DB), M2 (studio API), M4 (editor UI)** so no
worker invents fields. Anything design left open is marked **[frozen by Gate 0]**
— raise a mismatch *before* coding, do not reconcile after. DB function return
JSON bodies and SQLSTATE tables are **M1's handoff** (task-plan); this file
freezes names/signatures only. Owner-only seams (`src/research/**`, `app.ts`,
`wrangler.preview.jsonc`, manifests) stay integrator-owned.

## Routes (studio adapter, design §HTTP)

`resolveSessionIdentity` (OWNER + MEMBER) fronts all of:

| Method + path | Purpose |
|---|---|
| `GET /api/editor/articles` | list own articles |
| `POST /api/editor/articles` | create (DRAFT/PRIVATE + empty working copy, no revision) |
| `GET /api/editor/articles/:id` | GET editor DTO below |
| `PUT /api/editor/articles/:id/working-copy` | CAS save (If-Match mandatory) |
| `POST /api/editor/articles/:id/submit` | submit pending revision (If-Match mandatory) |
| `POST /api/editor/articles/:id/approve` | OWNER approve (If-Match mandatory) |
| `POST /api/editor/articles/:id/publish` | OWNER publish (If-Match mandatory) |
| `POST /api/editor/articles/:id/visibility` | set intent/visibility (If-Match mandatory) |
| `POST /api/editor/articles/:id/archive` | archive |
| `GET /api/editor/articles/:id/shares` | list pinned shares (OWNER author only) |
| `POST /api/editor/articles/:id/shares` | pin+share revision (If-Match mandatory) |
| `DELETE /api/editor/articles/:id/shares/:recipientId` | unshare |
| `GET /api/editor/facets` | published taxonomy facets for signed-in users (never owner-only research taxonomy) |
| `POST /api/editor/media` | upload working media (JPEG/PNG/WebP ≤ 10 MiB) |
| `GET /api/editor/media/:id` | raw image bytes for the author's own working media |

Platform proxy (integrator-owned `platform/src/wall/backend.ts`, `app.ts`)
forwards GET/POST/PUT/DELETE same-origin with cookie/Origin/If-Match, relays
ETag/Retry-After/status, enforces 512 KiB JSON / 10 MiB media, verifies Origin
on mutations. `V50_EDITOR=off` (default) → `/editor/*`, `/api/editor/*` and the
studio route are 404.

## GET `/api/editor/articles/:id` — editor DTO (design §HTTP, exact)

```jsonc
{
  "articleId": "0b8f2a4e-1c3d-4f6a-9b21-7f0a2c5d9e11",   // uuid
  "version": 7,                                            // bigint, CAS token; ETag: "7"
  "savedAt": "2026-12-28T11:40:00.000Z",                   // timestamptz
  "title": "Thornandon the manor records",
  "summary": "40–300 chars for the blocker…",
  "seoDescription": "50–160 chars…",
  "document": { "schemaVersion": 1, "blocks": [ /* see schema below */ ] },
  "sources": [ /* see shapes below */ ],
  "images": [ /* … */ ],
  "terms": [ /* … */ ],
  "facetIds": ["9c1f0c52-…"],        // uuid[], 1–10 published facets for Public
  "categoryIds": [],                  // uuid[], optional catalog
  "tags": ["manor"],                  // text[], optional
  "coverMediaId": "3d5a9c77-…",       // uuid | null
  "requestedVisibility": "PRIVATE",    // intent: PRIVATE | SHARED | PUBLIC
  "visibility": "PRIVATE",            // actual: PRIVATE | SHARED | PUBLIC (PUBLIC only after OWNER approve+publish)
  "status": "DRAFT",                  // [frozen by Gate 0] DRAFT | PENDING_REVIEW | PUBLISHED | ARCHIVED — M1 confirms the article-state enum from migration 0022
  "checklist": { "items": [ /* below */ ], "passed": 6, "total": 11 },
  "byline": { "authorName": "Michael J", "minutesRead": 4 }  // [frozen by Gate 0] minutes = max(1, ceil(words/200))
}
```

Field-for-field equality with the design list is mandatory: `{articleId, version,
savedAt, title, summary, seoDescription, document, sources, images, terms,
facetIds, categoryIds, tags, coverMediaId, requestedVisibility, visibility,
status, checklist, byline}` — nothing added, nothing renamed.

## PUT `/api/editor/articles/:id/working-copy`

Headers: `If-Match: "<version>"` **mandatory** (missing → 428, malformed →
400, stale → 409, no write). Body = editable subset **[frozen by Gate 0]**:

```jsonc
{
  "title": "…",                 // ≤120
  "summary": "…",               // ≤300
  "seoDescription": "…",        // ≤160
  "document": { "schemaVersion": 1, "blocks": [] },
  "sources": [],                // ≤50
  "images": [],                 // ≤30
  "terms": [],                  // ≤30
  "facetIds": [],                // ≤10
  "categoryIds": [],             // ≤3
  "tags": [],                    // ≤10
  "coverMediaId": null
}
```

`requestedVisibility` is **not** in PUT: intent changes only via
`POST …/visibility` (the one DB transaction that revokes projection/clears
shares), so a save can never bypass that transaction. Response:

```jsonc
{ "version": 8, "savedAt": "2026-12-28T11:41:30.000Z", "checklist": { "items": [], "passed": 0, "total": 11 } }
```

+ header `ETag: "8"`. Client: debounce 1.5 s, ≥2 s between saves, `fetch`
keepalive on `visibilitychange`/`pagehide` (never sendBeacon), obey
`Retry-After` on 429.

## Other frozen request bodies

- `POST …/submit` — no body; `If-Match` mandatory. M2 builds the single
  projection payload server-side; M1's `editor_submit_revision` writes it.
- `POST …/approve`, `POST …/publish`, `POST …/archive` — no body;
  approve/publish require `If-Match` (stale → 409).
- `POST …/visibility` — `{"mode":"PRIVATE"|"SHARED"|"PUBLIC"}` **[frozen by
  Gate 0]** (maps to `editor_set_visibility(p_mode text)`), `If-Match`
  mandatory.
- `POST …/shares` — `{"recipientId":"<uuid>"}` **[frozen by Gate 0]**,
  `If-Match` mandatory; pins `revisionId` of the selected revision.
- `POST /api/editor/media` — `multipart/form-data` with a binary file part
  (JPEG/PNG/WebP ≤ 10 MiB). Response **[frozen by Gate 0]**:

```jsonc
{ "mediaId": "6f5f…", "status": "READY", "width": 1600, "height": 1067,
  "alt": "", "title": "", "creator": "", "credit": "", "licence": "OWN_WORK", "sourceUrl": null }
```

`READY` only after R2 succeeded (R2 first, then `editor_register_media`; DB
failure → GC of the unreferenced key). Server generates the key; clients never
send one. `GET /api/editor/media/:id` returns the raw bytes (`image/jpeg` |
`image/png` | `image/webp`), author-only; foreign/missing → 404.
- `GET /api/editor/facets` — `{"facets":[{"id":"<uuid>","label":"Essex"}]}`
  **[frozen by Gate 0]** (published taxonomy only).
- `GET …/shares` — `{"shares":[{"recipientId":"<uuid>","revisionId":"<uuid>","createdAt":"…Z"}]}`
  **[frozen by Gate 0]** (from `editor_share_snapshot` columns).

## Status codes and error bodies

| Case | Code | Body |
|---|---|---|
| guest | 401 | — |
| forbidden action (e.g. MEMBER approve/publish) | 403 | `{code:'forbidden'}` |
| foreign/missing ID (all foreign IDs) | 404 | — |
| malformed `If-Match` | 400 | — |
| bytes > 512 KiB / media > 10 MiB | 413 | — |
| field validation (limits, schema, XSS corpus) | 422 | `{code:'invalid',fields:[…]}` **[frozen by Gate 0]** field list shape |
| missing `If-Match` on PUT/submit/visibility | 428 | — |
| stale `If-Match` | 409 | `{"code":"conflict","currentVersion":9,"savedAt":"2026-12-28T11:42:00.000Z"}` (no write) |
| rate limited | 429 | numeric `Retry-After` header (DB limiter) |

Rate limits (atomic DB): save 90/min burst 20 per author/article, share 10/h
per author, upload 20/h per author. Audit actions: `article.editor.created|
saved|conflict|submitted|approved|published|revoked|archived|share.created|
share.removed|media.uploaded` — actor/article/version/IDs only, never raw body;
failed CAS conflict audit is a separate committed call.

## Checklist DTO (server alone; same function gates submit)

```jsonc
{
  "items": [
    { "id": "title", "passed": true,  "blocking": true,  "detail": "12/120" },
    { "id": "summary", "passed": false, "blocking": true, "detail": "18/40" },
    { "id": "body", "passed": true, "blocking": true, "detail": "642 words, 2 headings" },
    { "id": "source", "passed": true, "blocking": true, "detail": "2 cited" },
    { "id": "cover", "passed": false, "blocking": true, "detail": "missing" },
    { "id": "imageMetadata", "passed": true, "blocking": true, "detail": "1/1" },
    { "id": "seo", "passed": true, "blocking": true, "detail": "84/160" },
    { "id": "topics", "passed": true, "blocking": true, "detail": "3/10" },
    { "id": "secondImage", "passed": false, "blocking": false, "detail": "1/2" },
    { "id": "subheading", "passed": false, "blocking": false, "detail": "no heading2" },
    { "id": "termCoverage", "passed": true, "blocking": false, "detail": "2 used" }
  ],
  "passed": 8, "total": 11
}
```

Item ids exactly: `title, summary, body, source, cover, imageMetadata, seo,
topics, secondImage, subheading, termCoverage` (design checklist table;
`cover`/`seo`/`topics` block Public only). No hard-coded 8/10, no exceptions.

## Canonical `document` and sidecar shapes (design §Data)

```jsonc
{
  "schemaVersion": 1,
  "blocks": [
    { "type": "heading1", "runs": [{ "text": "Thornandon hall" }] },
    { "type": "paragraph", "runs": [
        { "text": "The survey ", "marks": ["bold"] },
        { "text": "lists the east wing", "link": "https://example.org/a", "citationId": "11111111-…" }
    ] },
    { "type": "bulletList", "runs": [{ "text": "one" }, { "text": "two" }] },   // 1–50 runs
    { "type": "quote", "runs": [{ "text": "parish note", "termId": "22222222-…" }] },
    { "type": "figure", "mediaId": "6f5f…", "caption": "east wing, 1891", "alignment": "full" }
  ]
}
```

Block types: `paragraph|heading1|heading2|quote|bulletList|numberList|figure`.
Marks: `bold|italic|underline|strike`. `link` must be https. Unknown keys, raw
HTML/CSS/SVG/event handlers, control chars, javascript/data URLs → rejected.
Limits: request 512 KiB, document 400 KiB, 500 blocks, 100k visible chars,
run 10k, title 120, summary 300, SEO 160, sources 50, images 30, terms 30,
facets 10, categories 3, tags 10.

- `source`: `{id,label,citationText,url?,archiveRef?}` — https `url` or
  `archiveRef` required. `term`: `{id,label,definition,sourceUrl?}`.
- `image`: `{mediaId,alt,title,creator,credit,licence,sourceUrl?,width?,height?}`
  with `licence ∈ OWN_WORK|PUBLIC_DOMAIN|CC0|CC_BY_4_0|CC_BY_SA_4_0|CC_BY_NC_4_0`;
  https `sourceUrl` required except `OWN_WORK`.
- Every id is a stable uuid.

## SQL signatures — M1 delivers exactly (design §Data, `p_actor uuid` first)

All `SECURITY DEFINER`, `REVOKE ALL FROM PUBLIC`, `EXECUTE` to `app_backend`,
`app_backup` gets SELECT, **no** `app_public_read` grant on working copy or
media metadata; lock article row → CAS `UPDATE … WHERE version=p_expected_version
RETURNING` → audit, same transaction; named SQLSTATEs for conflict/forbidden/
invalid; down migration restores replaced functions verbatim.

```sql
editorial.editor_create_article(p_actor uuid, p_article_id uuid, p_slug text) RETURNS jsonb
editorial.editor_save_working_copy(p_actor uuid, p_article_id uuid, p_expected_version bigint, p_payload jsonb) RETURNS jsonb
editorial.editor_submit_revision(p_actor uuid, p_article_id uuid, p_expected_version bigint, p_projection jsonb) RETURNS jsonb
editorial.editor_share_revision(p_actor uuid, p_article_id uuid, p_recipient_id uuid, p_revision_id uuid) RETURNS jsonb
editorial.editor_list_shares(p_actor uuid, p_article_id uuid) RETURNS jsonb
editorial.editor_unshare(p_actor uuid, p_article_id uuid, p_recipient_id uuid) RETURNS jsonb
editorial.editor_set_visibility(p_actor uuid, p_article_id uuid, p_mode text) RETURNS jsonb
editorial.editor_owner_approve(p_actor uuid, p_article_id uuid, p_revision_id uuid) RETURNS jsonb
editorial.editor_owner_publish(p_actor uuid, p_article_id uuid, p_revision_id uuid) RETURNS jsonb
editorial.editor_owner_archive(p_actor uuid, p_article_id uuid) RETURNS jsonb
editorial.editor_register_media(p_actor uuid, p_media_id uuid, p_metadata jsonb) RETURNS jsonb
editorial.editor_audit_conflict(p_actor uuid, p_article_id uuid, p_expected_version bigint) RETURNS void
editorial.editor_consume_rate_limit(p_actor uuid, p_scope text, p_key text, p_capacity integer, p_window_seconds integer) RETURNS integer
-- ↑ seconds until retry; 0 = allowed
```

Tables: `editorial.editor_working_copy` (PK `article_id`, `author_id`,
`version bigint CHECK(version>=0)` default 0, plus the editable columns above
with their defaults), `editorial.editor_media_metadata` (PK `media_id`,
`author_id`, alt/title/creator/credit/licence NOT NULL, `source_url`,
`width/height integer CHECK(>0)`), `editorial.editor_share_snapshot`
(PK `(article_id,recipient_id)`, `revision_id`, `created_at`) maintained with
0022 `article_share` in the same transaction. All functions assert
`author_id = editorial.article.author_id`.

## Error-path example (stale save)

```json
HTTP/1.1 409 Conflict
ETag: "7"

{"code":"conflict","currentVersion":9,"savedAt":"2026-12-28T11:42:00.000Z"}
```

## Editor page assets and CSP delta (Gate 0 result, for M4 + integrator `app.ts`)

Same-origin vendor assets (sha256s in `THIRD_PARTY_NOTICES.md`):

```
/editor/vendor/jodit.min.css
/editor/vendor/jodit.min.js
```

Editor page CSP (design Gate 0 delta applied to the current baseline):

```
default-src 'none'; script-src 'self' 'sha256-<shell-script>' 'sha256-<EDITOR_SCRIPT>'; style-src 'self' 'unsafe-inline'; img-src 'self' blob:; connect-src 'self'; object-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'
```

Delta vs current v50 baseline: `script-src` + `'self'` + the editor inline
script hash (existing hashes stay); `style-src` + `'self'` (keeps
`'unsafe-inline'`); `img-src` + `blob:`; new `connect-src 'self'`; explicit
`object-src 'none'`. Unchanged: `default-src`, `form-action`, `base-uri`,
`frame-ancestors`. `font-src`/`worker-src`/`frame-src`/`media-src` stay `'none'`
via default-src (verified: no fonts, no workers, no frames needed).
Legacy/Discover CSP stays byte-identical.

M4 Jodit configuration requirements **[frozen by Gate 0]** — CSP blocks these
by design, so the editor must never touch them:

- `sourceEditor: 'area'` — default `'ace'` would fetch cdnjs → blocked;
- `beautifyHTML: false` — default `true` would fetch js-beautify CDN → blocked;
- no font-family control (design cuts it anyway) — its dropdown injects a
  fonts.googleapis.com stylesheet → blocked by `style-src`;
- `iframe` stays default `false`; `speech-recognize`/`debug` plugins are not
  vendored.

M4 owns `renderEditorMain`/`EDITOR_SCRIPT`/`EDITOR_CSS`/`EDITOR_SCRIPT_HASH`;
the integrator wraps with `renderDashboardContent` and applies the CSP header.
Full gate evidence: `evidence/gate0-report.md`.

# Design

## Context

See `proposal.md`. The current platform dashboard uses one shared shell, but its session DTO exposes OWNER/MEMBER. The Wills companion proxy currently allows member search/facets/PDF, not Admin writes. Existing Muse submission is scoped to private draft/review, with live Muse capability unverified. The v26 HTML contains sample arrays and DOM-only actions. Existing in-flight OpenSpec changes prohibit auto-publish in their earlier scope; this new capability needs an explicit compatible extension before it can ship.

## Goals / Non-Goals

**Goals:** Define a reviewable contract and independent file ownership before agents code. Keep one authoritative record store per domain. Make every Admin response truthful and every mutation server-authorized.

**Non-Goals:** Production deployment, production migration, granting broad credentials to Muse, treating mockup JavaScript as production logic, or writing collections implementation in this repo.

## Decisions

### 1. Authority order and inventory

OpenSpec governs behavior, roles, data, API and acceptance. `docs/admin-mockup-v26.html` governs visuals, layout and motion where accessible behavior does not require adjustment. An inventory records source selector/element, responsive states, visual values, product behavior, simulation-only behavior and evidence. Count actual tooltip instances in rendered states; do not assert 75. Alternative of copying mockup JavaScript was rejected because it mutates sample DOM and reports false success.

### 2. Identity overlay and compatibility

The member account remains the identity base. A separate management grant (`ADMIN` or `EDITOR`, or none) attaches to a human account or a distinct Muse service actor. `editorial-studio` owns the grant table, authentication, authorization and audit; platform session DTO conveys the effective grant only for rendering. During a separately reviewed compatibility migration, legacy OWNER maps to effective Admin without displaying OWNER. Migration requires inventory of existing OWNER references, a backfill on a non-production database, dual-read checks, privilege tests, rollback proof and later cutover approval. No direct production migration is part of this change. Muse's default Editor grant does not expand its current draft-only token implicitly: token scopes and grant must both permit an operation. An Admin can revoke/alter its grant; Muse cannot self-manage or approve its own held work. A separately scoped `auto-publish:eligible` capability is proposed for Muse; it authorizes only a server-side eligibility decision, never a general approve, grant or publish-anything endpoint. This scope must be rotated/provisioned and tested independently of the existing draft token.

### 3. Contract location

The normative proposed v1 wire shape, paths, DTOs, errors and fixtures are in **Contract v1 for backend-owner review** below. Those paths are not implemented yet. The existing `x-essex-identity` member/owner ticket remains read-only and cannot authorize Admin writes.

### 4. Auto-publish policy and truthful activity

The switch is a server-side durable policy per Blog/Wills/Maps category, not a browser preference. Auto-publish requires an enabled switch and a versioned eligibility verdict from the owning domain. Eligibility must cover required metadata, identity/evidence confidence, rights/download permission, duplicate/conflict checks and protected-file readiness; any unknown or failed check holds the item for review. A decision event records policy version and checks. Muse presence is based on a timestamped real activity event or heartbeat with expiry; stale/absent means idle or unknown. The proposed default is a timestamped event emitted by accepted Muse backend work, expiring after 5 minutes; no polling or fake heartbeat. Exact freshness and eligibility thresholds are contract-freeze gates.

### 4a. Defaults approved by Michael; backend contract acceptance still required

| Gate | Approved default | Proof required at freeze |
| --- | --- | --- |
| Collections contract acceptance | Collections signs off the versioned API and fixture set before either team codes against it. | Both repos point to the same master OpenSpec revision and contract tests. |
| Upload | Only JPG, PNG, PDF and DOCX; 25 MiB per file and 100 MiB per record, staged private upload followed by checksum-verified completion, with idempotent retry and partial-file cleanup. | Collections confirms storage limits, 413/429 behavior, atomic record/file state and test fixture. |
| Auto-publish eligibility | All required metadata and evidence are present; identity, duplicate, rights and file checks return pass; any unknown/conflict/failed check routes to review. No numeric confidence threshold without an evidence model. | Versioned check list and domain-owner fixtures for Blog, Wills and Maps. |
| Muse presence | Backend-accepted work event, 5-minute freshness, last activity timestamp; unknown if telemetry unavailable. | Event source and idle/stale tests; no background DB keepalive. |
| Delete | Soft delete/tombstone with immediate unpublish and member/file revocation; no physical deletion in Admin. | Retention and restoration policy, cache/file revocation tests. |
| Invite | Single-use, expiring email link; recipient verifies email and creates or links a MEMBER account before grant activation; pending invites are revocable. | Expiry, replay, existing-account, email-change and delivery-failure tests. |

Michael approved all six defaults above. Collections and `editorial-studio` still must confirm their API/schema and feasibility before contract freeze. Guests may browse published Wills/Maps metadata without registration; View and Download controls are unavailable to guests, and direct protected-document/file requests remain member-gated. A real first Admin uses the existing `editorial-studio/scripts/owner-bootstrap.mjs` flow only as a starting point for a separate compatibility plan, never a synthetic account in production. CSV/JSON export is server-generated, authorization-scoped, paginated/streamed or bounded, and excludes file bytes, secrets and hidden source text. None of these planning decisions authorizes a production deployment.

### 5. Ownership and integration

| Lane | Exclusive write ownership | Contract dependencies |
| --- | --- | --- |
| Shell/sidebar | `src/dashboard/shell*`, shared navigation styling/behavior, Admin frame and mockup inventory | Effective grant read DTO; route names frozen. |
| Wills/Maps | New platform Admin catalogue UI/client modules; collections team owns its own repo's catalogue DB, private media, APIs and Maps page | Collections v1 Admin contract; no edits to collections files in this repo. |
| Blog/review | New platform `src/admin/publishing/*` UI/client modules; `editorial-studio` owns backend routes, publishing policy, migrations and audit in its repo | Review/Blog/auto-publish contracts; activity events. |
| Admin access/rights | New platform `src/admin/access/*` UI/client modules; `editorial-studio` owns identity routes, grants, invites, bootstrap compatibility and migration in its repo | Management grant and invite contract; OWNER compatibility gate. |
| Integration | `src/app.ts`, shared route wiring, shared component exports, cross-lane tests, screenshot comparison and conflict resolution | All contracts; alone edits common integration files. |

Each lane works on a feature branch or isolated worktree. The contract and shared component props/IDs are frozen before parallel work. Lanes own disjoint paths and deliver a mergeable PR; integration alone resolves shared route/test files. If a backend owner is a separate team, its implementation work is coordinated through the same contract rather than assigned to a platform UI agent. The existing prompt's F01-F11 order becomes acceptance coverage, not a serial coding order. Every vertical slice uses real contract-backed data from its first completed state.

## Risks / Trade-offs

- Cross-repo API drift -> require signed-off schema and contract tests on both sides before parallel implementation.
- Legacy OWNER assumptions across in-flight changes -> compatibility inventory and staged verification before grant cutover.
- Revoked or unpublished media remaining cached -> fail-closed revocation and explicit cache/file tests.
- Concurrent UI work touching shared shell/app router -> exclusive integration ownership and frozen interfaces.
- Muse automation claiming activity or publishing without capability proof -> show unknown/blocked until real end-to-end evidence exists.
- Literal pixel matching harming focus or reduced-motion behavior -> retain visual intent while satisfying keyboard, viewport and accessibility acceptance.

## Migration Plan

1. Review this plan and freeze cross-repo contracts and acceptance fixtures in master OpenSpec; reconcile earlier OWNER-only/never-auto-publish scopes.
2. Implement and test management-grant compatibility on a non-production database, preserving legacy access; verify unauthorized, self-action and rollback scenarios.
3. Implement independent lanes on feature branches, then integrate in one preview branch. Run `pnpm typecheck`, `pnpm test`, `pnpm build`, contract tests and responsive/keyboard checks before push.
4. Preview only. Production migration, route/domain changes, deployment and merge await Michael's separate approval.

## Open Questions

No implementation decision is delegated to agents. Michael approved the six defaults in 4a; the relevant backend owners must accept the API/schema and tests before contract freeze. Until then code lanes remain blocked.

## Contract v1 for backend-owner review (not frozen)

This section replaces the candidate paths in §3 with a precise **proposed v1 wire contract**. Paths are relative to the platform origin in the browser and to the owning backend via a service binding. No `/api/admin/*` route exists in platform yet. Studio and collections must acknowledge the same revision and fixtures before implementation. `uuid` means canonical UUID string, `timestamp` means UTC RFC 3339 string, `version` means positive integer. JSON property names use camelCase. Optional fields are absent, not `undefined`; nullable fields explicitly allow `null`. All IDs are opaque.

### Envelope, authorization and errors

- Successful single resource: `{ "data": Resource }`; list: `{ "items": Resource[], "nextCursor": string|null }` with stable `(updatedAt,id)` ordering, `limit` default 20, range 1..100, opaque cursor. Counts are separate authoritative numbers with `asOf` timestamps. Export is a streamed attachment, not this envelope.
- Admin browser requests carry a same-origin session. Studio resolves effective grant from its database **on every request**. Platform forwards only allowlisted cookie, origin, CSRF, `Idempotency-Key`, `If-Match`, content type and request ID; it adds its internal binding credential. Collections Admin calls receive a distinct signed short-lived `aud=collections-admin-v1` actor assertion with subject, grant, issued/expiry and nonce; collections verifies signature and replay, then calls studio's authenticated internal authorize endpoint for the **current** grant on every mutation. Studio unavailable means 503 and no write. The existing `collections-wills` member ticket cannot authorize writes. Muse uses a service token with both an active Editor grant and an action-specific scope. No browser receives any service credential.
- JSON mutations with creation/decision/transition semantics require `Idempotency-Key` (UUID, 1 day retention, unique within actor + method + path). Same key and canonical payload returns the original status/body without a second side effect; same key with different payload returns `409 idempotency_conflict`. The replay check precedes If-Match so a successful retry does not fail on the version it just changed. Failed validation is not recorded as success. `PATCH`, `DELETE`, switch updates, upload completion and decision/transition requests require `If-Match: "v<N>"` for the **resource being changed**: catalogue `record.version`, article `workingVersion` for metadata, article `publicVersion` for publish/unpublish/delete, held item `version`, grant `version`, invite `version`, policy `version`, upload session `version`. Missing If-Match is `428 precondition_required`; stale is `409 version_conflict` with `currentVersion`, never silent overwrite. GET single resources return matching ETag/version; list items each carry version.
- Error body for both owners: `{ "error": { "code": string, "message": string, "details"?: object }, "requestId": string }`. `400 malformed_request` is invalid JSON, invalid cursor/headers or query syntax. `422 invalid_input` (or a more specific `invalid_*`) is well-formed input violating field/domain rules, matching current studio behavior. `401 unauthenticated`; `403 forbidden|insufficient_scope`; `404 not_found` without leaking private existence; `409 version_conflict|idempotency_conflict|invalid_status_transition`; `413 payload_too_large` for catalogue file upload and existing Blog media-upload endpoint only, **never** the Admin Blog metadata PATCH; `429 rate_limited` with `Retry-After`; `503 dependency_unavailable` with no false success. `415 unsupported_media_type` and `428 precondition_required` are additional defined statuses. Every proxy preserves upstream status/body/request ID without converting 422 to 400.
- Soft delete creates a tombstone and revokes public projection/file access immediately. No Admin endpoint physically deletes a record. Mutations audit actor kind/id, action, target, `outcome=SUCCESS|DENIED|FAILED`, timestamp and request ID; no token, hidden source text, file bytes or raw email-link token appears in audit.

### Studio endpoints and DTOs

`GET` lists use `?cursor=&limit=&q=&status=` only where shown; unexpected filters are 400. `GET /api/admin/overview` returns `{data:{counts:{wills,maps,articlesLive,waiting},asOf,availability:{wills,maps,blog,review}}}`; each count is integer or null when its source is unavailable. Studio may fetch collections counts but cannot fabricate them. All endpoints below require Admin/Editor except access endpoints and policy mutation (Admin only); policy read is allowed for Editor.

| Method and full path | Request | Success data |
| --- | --- | --- |
| `GET /api/admin/overview` | none | `counts`, `asOf`, `availability` as above; 503 only if no useful source remains. |
| `GET /api/admin/activity?cursor={cursor}&limit={n}` | cursor, limit | `items:[{id,actor:{kind:USER|MUSE,id,displayName},action,target:{kind,id},outcome,occurredAt}]`, `nextCursor`. |
| `GET /api/admin/muse-activity` | none | `{state:WORKING|IDLE|UNKNOWN,lastActivityAt:timestamp|null,asOf,expiresAt:timestamp|null}`; WORKING requires accepted work within 5 minutes; telemetry failure gives UNKNOWN. |
| `GET /api/admin/auto-publish` | none | `{version,blog:boolean,wills:boolean,maps:boolean,updatedAt}`. |
| `POST /api/admin/authorize` (internal only) | Authenticated platform/collections binding; `{assertionId:uuid,actorKind:USER|MUSE,actorId:string,requiredAction:string}` | `{data:{allowed:boolean,role:ADMIN|EDITOR|null,grantVersion:number|null,asOf:timestamp}}`; collections rejects denied/stale assertions; not browser-routable. |
| `PUT /api/admin/auto-publish` | `If-Match` policy version; body `{blog,wills,maps}` booleans | New policy object/version; no toggle succeeds locally before persistence. |
| `GET /api/admin/articles?cursor={cursor}&limit={n}&q={text}&status={status}` | status `ALL|PUBLISHED|UNPUBLISHED|DRAFT` | list of `ArticleAdmin` below. |
| `GET /api/admin/articles/{id}` | article UUID | one `ArticleAdmin`; includes working metadata and versions. |
| `PATCH /api/admin/articles/{id}` | `If-Match` workingVersion; partial `{title?,summary?,categoryId?,featured?,thumbnail1MediaId?,thumbnail2MediaId?}` | updated working fields/version; no public change. |
| `POST /api/admin/articles/{id}/publish` | `If-Match` publicVersion; `{expectedWorkingVersion:number}` | `{id,status:PUBLISHED,publicVersion,approvedRevisionId,updatedAt}` after validation/review. |
| `POST /api/admin/articles/{id}/unpublish` | `If-Match` publicVersion; `{reason:string}` | `{id,status:UNPUBLISHED,publicVersion,updatedAt}` after fail-closed projection revocation. |
| `DELETE /api/admin/articles/{id}` | `If-Match` publicVersion; `{reason:string}` | `{id,status:DELETED,publicVersion,deletedAt}` tombstone. |
| `GET /api/admin/review?cursor={cursor}&limit={n}&status={status}&kind={kind}` | `status=OPEN|DECIDED`, `kind=WILL|MAP|BLOG|PRIVACY` | list of `HeldItem` below. |
| `GET /api/admin/review/{id}` | held UUID | one `HeldItem`. |
| `POST /api/admin/review/{id}/approve` | `If-Match` held version; `{note?:string}` | `{id,status:APPROVED,version,decisionId,decidedAt}` only after target transition succeeds. |
| `POST /api/admin/review/{id}/reject` | `If-Match` held version; `{note?:string}` | `{id,status:REJECTED,version,decisionId,decidedAt}`; target stays non-public. |
| `GET /api/admin/access` | none | `{people:Grant[],invites:Invite[]}`; UI roles only ADMIN/EDITOR. |
| `POST /api/admin/invites` | `{email:string,role:ADMIN|EDITOR}` | `{data:Invite}`; email normalized case-insensitively, no token returned. |
| `POST /api/admin/invites/accept` | verified MEMBER session; `{token:string}` from emailed link | `{data:{grant:Grant,inviteId:uuid}}`; consumes hash-matched unexpired invite exactly once; no browser Admin grant before verification. |
| `DELETE /api/admin/invites/{id}` | `If-Match` invite version | `{id,status:REVOKED,version}`. |
| `PATCH /api/admin/grants/{id}` | `If-Match` grant version; partial `{role?:ADMIN|EDITOR,name?:string,email?:string}` with at least one field | `{data:Grant}`; email change stays pending until new address verified. |
| `POST /api/admin/grants/email-confirm` | current linked account or verified new-address proof; `{token:string}` | `{data:Grant}`; consumes single-use confirmation and atomically changes verified email. |
| `DELETE /api/admin/grants/{id}` | `If-Match` grant version | `{id,status:REVOKED,version}`; member account remains. |
| `GET /api/admin/exports/articles?format=csv|json` and `GET /api/admin/exports/review?format=csv|json` | format only | Authorized bounded/streamed attachment, columns below. |

`ArticleAdmin={id:uuid,status:DRAFT|PUBLISHED|UNPUBLISHED|DELETED,workingVersion:number,publicVersion:number,approvedRevisionId:uuid|null,title:string,summary:string,categoryId:uuid|null,featured:boolean,thumbnail1MediaId:uuid|null,thumbnail2MediaId:uuid|null,updatedAt:timestamp}`. `title` 1..200 characters, `summary` 0..300, category exactly one ID or null and must exist; both thumbnails must be authorized existing media, distinct if both set. `featured` controls first position on Discover. Thumbnail 1 is the cover (`cover_media_id`); Thumbnail 2 is the second card image (`gallery_media_ids[1]`), while `gallery_media_ids[0]` is the cover. This requires a new featured field in working/revision/public projection and an explicit second-card-image mapping if current image ordering is ambiguous. Admin PATCH changes **working copy only**, incrementing `workingVersion`; approved revisions remain immutable. Explicit approval/publish creates or selects a new immutable revision containing all six metadata fields and atomically updates the public projection and `publicVersion`; edits to a live article remain private until that step. Unpublish immediately revokes the current public projection. Existing owner-only SQL checks must be adapted before Admin routes are usable.

`HeldItem={id:uuid,kind:WILL|MAP|BLOG|PRIVACY,target:{repository:COLLECTIONS|STUDIO,id:uuid,version:number},origin:{kind:USER|MUSE,id:string},question:string,reason:string,suggestion:string|null,evidence:[{label:string,value:string,visibility:REVIEWER_ONLY|PUBLIC}],status:OPEN|APPROVED|REJECTED,version:number,editorTarget:{kind:WILL|MAP|BLOG,path:string},createdAt:timestamp,decidedAt:timestamp|null}`. Evidence is a server-selected safe summary, not raw hidden sources or file content. The new held-item store owns queue state/version; `editorial.review` remains append-only history of completed article decisions. `Edit first` reads `editorTarget`, opens the real editor and leaves held state OPEN. Approve/reject uses a transaction to lock the held item, verify actor is not origin Muse, verify target version and persist one decision/audit result. For collections targets, studio calls a versioned idempotent collections transition; on 503 or uncertain response it leaves the item OPEN and reports failure. A retry reconciles the same operation key; no APPROVED response before both target and held state agree. A different key after a decision returns 409.

`Grant={id:uuid,actorKind:USER|MUSE,actorId:string,name:string,email:string|null,pendingEmail:string|null,role:ADMIN|EDITOR,status:ACTIVE|REVOKED,version:number}`. `Invite={id:uuid,email:string,role:ADMIN|EDITOR,status:PENDING|ACCEPTED|REVOKED|EXPIRED,expiresAt:timestamp,version:number}`. Invite links expire after 72 hours, are single-use and store only a token hash; sending failure leaves no active invite and returns 503. Duplicate pending email returns 409. An existing verified MEMBER account may accept after identity proof; a new recipient verifies email and creates MEMBER first. Changing grant email sends confirmation to the new address, retains the old verified address until confirmation, and conflicts with any other account/invite email. Revoke invalidates access on the next server request; cannot revoke/demote the last active Admin or let Muse change itself.

### Collections endpoints, DTOs and verdict boundary

All `/api/admin/wills*` and `/api/admin/maps*` calls below require a current Admin/Editor assertion; guest routes are separate read-only published-metadata endpoints. The collections team owns record/file storage, authorization on View/Download, rights, status and eligibility verdict. `CatalogueRecord={id:uuid,kind:WILL|MAP,status:DRAFT|NEEDS_REVIEW|PUBLISHED|UNPUBLISHED|DELETED,version:number,fields:WillFields|MapFields,downloadRights:MEMBERS_DOWNLOAD|VIEW_ONLY|PRIVATE,fileIds:uuid[],updatedAt:timestamp}`. `WillFields={surname:string,firstName:string,occupation:string|null,yearProved:number|null,parish:string|null,county:string|null,archive:string|null,reference:string|null,about:string|null}`. `MapFields={title:string,date:string|null,place:string|null,archive:string|null,reference:string|null,collection:string|null,rights:string|null,about:string|null}`. Empty optional strings normalize to null; year 1000..2100 when present. Public guest DTO omits protected file IDs and unpublished fields.

| Method and full path | Request | Success data |
| --- | --- | --- |
| `GET /api/admin/wills?cursor={cursor}&limit={n}&q={text}&status={status}` | status `ALL|PUBLISHED|DRAFT|NEEDS_REVIEW|UNPUBLISHED` | paginated `CatalogueRecord[]` of kind WILL. |
| `POST /api/admin/wills` | `{fields:WillFields,downloadRights}` + idempotency key | `{data:CatalogueRecord}` in DRAFT. |
| `GET /api/admin/wills/{id}` | UUID | `{data:CatalogueRecord}` + ETag. |
| `PATCH /api/admin/wills/{id}` | `If-Match` record version; partial fields/rights | updated `CatalogueRecord`. |
| `POST /api/admin/wills/{id}/publish` and `/unpublish` | `If-Match` record version; `{reason?:string}` | updated `CatalogueRecord`; publish validates rights and ready files. |
| `DELETE /api/admin/wills/{id}` | `If-Match` record version; `{reason:string}` | tombstoned `CatalogueRecord`. |
| `GET /api/admin/maps?cursor={cursor}&limit={n}&q={text}&status={status}` | same list query | paginated `CatalogueRecord[]` of kind MAP. |
| `POST /api/admin/maps` | `{fields:MapFields,downloadRights}` + idempotency key | `{data:CatalogueRecord}` in DRAFT. |
| `GET /api/admin/maps/{id}` | UUID | `{data:CatalogueRecord}` + ETag. |
| `PATCH /api/admin/maps/{id}` | `If-Match` record version; partial fields/rights | updated `CatalogueRecord`. |
| `POST /api/admin/maps/{id}/publish` and `/unpublish` | `If-Match` record version; `{reason?:string}` | updated `CatalogueRecord`. |
| `DELETE /api/admin/maps/{id}` | `If-Match` record version; `{reason:string}` | tombstoned `CatalogueRecord`. |
| `POST /api/admin/{kind}/{id}/uploads` | kind `wills|maps`; `If-Match` record version; `{fileName,mimeType,byteLength,sha256}` | `{data:{id:uuid,version:1,status:STAGED,expiresAt}}`; no public bytes. |
| `PUT /api/admin/{kind}/{id}/uploads/{uploadId}/content` | upload session `If-Match`; raw bytes, declared content type | `{data:{id,version,status:UPLOADED}}`; 413 above 25 MiB or 100 MiB record total. |
| `POST /api/admin/{kind}/{id}/uploads/{uploadId}/complete` | upload session `If-Match`; `{sha256}` | `{data:{id,version,status:COMPLETE,fileId}}` after checksum and record linkage; retry safe. |
| `POST /api/admin/{kind}/{id}/eligibility` | internal studio caller; `{recordVersion,policyVersion,requestId}` | `{data:{kind,id,recordVersion,policyVersion,verdict:PASS|HOLD,reasons:string[],issuedAt,expiresAt}}`; valid 60 seconds. |
| `GET /api/admin/exports/wills?format=csv|json` and `/maps?format=csv|json` | format only | authorized bounded/streamed attachment. |
| `GET /api/admin/stats` | internal studio caller with current manager/service assertion | `{data:{wills:number,maps:number,asOf:timestamp}}` from collections authority for Overview; 503 if unavailable. |

`kind` in the three parameterized upload/verdict paths is exactly `wills` or `maps`, never an arbitrary path segment. File MIME is only image/jpeg, image/png, application/pdf or DOCX MIME; 25 MiB/file, 100 MiB/record. An incomplete upload stays private, expires and is cleaned up. `POST /api/admin/{kind}/{id}/eligibility` returns HOLD for unknown/conflicting metadata or file/rights checks; 503 when collections cannot evaluate, which studio treats as HOLD, never PASS. Studio owns the three switches and policy version; collections owns catalogue verdict and final record/file authorization. A PASS is bound to record+policy versions and expires after 60 seconds; collections rechecks versions, rights and file readiness in the publish transaction. A switch turned off between verdict and publish prevents auto-publication. An Editor may decide an OPEN review item; only Admin changes switches. No service token can approve its own Muse-origin item.

Guest published metadata routes remain collections-owned (`GET /api/public/wills`, `GET /api/public/wills/{id}`, `GET /api/public/maps`, `GET /api/public/maps/{id}` with the same cursor/limit/q list envelope); they omit file IDs, View/Download affordances and private/draft/review records. Direct document/file URLs require MEMBER even if the guest knows the URL. The exact existing public Wills route must be reconciled by collections at freeze without weakening this access rule.

### Export columns and shared contract fixtures

CSV uses UTF-8 with header and RFC 4180 quoting, escaping spreadsheet-formula prefixes; JSON uses `{schemaVersion:1,exportedAt,items:[...]}`. Up to 10,000 rows per request, stable cursor snapshot or streamed output; above limit returns 422 `export_limit_exceeded` with a continuation cursor. Admin/Editor export only records they may manage. Wills columns: `id,status,surname,firstName,occupation,yearProved,parish,county,archive,reference,downloadRights,about,updatedAt`. Maps: `id,status,title,date,place,archive,reference,collection,rights,downloadRights,about,updatedAt`. Blog: `id,status,title,summary,categoryId,featured,thumbnail1MediaId,thumbnail2MediaId,updatedAt`. Review: `id,kind,targetId,originKind,question,reason,status,createdAt,decidedAt`. No hidden evidence, private source text, token, email-link token, private URL or file bytes. CSV cells beginning `=`, `+`, `-` or `@` are prefixed with apostrophe.

The following **shared fixture IDs** must be materialized as JSON request/response pairs under this change before freeze, then consumed by both backend test suites and platform proxy tests: `studio-article-patch-success` (workingVersion increments, publicVersion unchanged), `studio-article-stale` (409), `studio-held-approve-success` (single decision and audit), `studio-held-repeat-same-key` (same body), `studio-held-repeat-different-key` (409), `studio-muse-self-approve` (403), `studio-policy-off-hold`, `studio-activity-stale-unknown`, `studio-invite-duplicate` (409), `studio-invite-send-failure` (503), `studio-export-redaction`; `collections-will-create-success`, `collections-map-update-success`, `collections-map-stale` (409), `collections-upload-too-large` (413), `collections-upload-retry`, `collections-upload-checksum-mismatch` (422), `collections-eligibility-pass`, `collections-eligibility-unavailable` (503/HOLD in studio), `collections-guest-metadata`, `collections-guest-file-denied`. Every fixture includes status, headers (`ETag`, `Retry-After` when relevant), request and response bodies, actor/grant, state before/after and audit expectation. No fixture may use a real person, credential or private document. These fixture names specify coverage; the JSON files and owner acknowledgements are still pending and are required for freeze.

### OWNER migration and exclusive implementation ownership

Studio's OWNER dependency inventory includes `src/wall/owner.ts` (`resolveOwner`), `src/wall/session.ts`, `src/editor/routes.ts`, `src/research/routes.ts`, `src/wall/setup.ts`, `src/wall/profile.ts`, `src/app.ts`, plus OWNER checks inside migration `0023_editor_working_copy` SQL functions and other SQL functions found by search. Changing only the session DTO is insufficient. Introduce a separate management-grant table for linked human MEMBER and Muse service actor; do not rewrite historical `identity.author_role`. In a non-production branch: reserve one migration per schema concern, add dual-read in TypeScript **and new SQL functions**, backfill verified real account association, compare old and new decisions for OWNER and MEMBER, test denial/rollback, then stage a later cutover. Never edit applied 0023 migration in place. `owner-bootstrap.mjs` presently creates OWNER plus one-time claim; it does not create MEMBER/Admin. The first real Admin requires Michael's existing verified MEMBER account to be linked to a new Admin grant through a separately approved, audited operator step. No synthetic production account, automatic grant to an email string, or production bootstrap in this change. Remove OWNER compatibility only in a later approved change after all TypeScript/SQL checks and rollback evidence pass.

For small models, reserve consecutive **new** studio migrations after the current highest migration, each with one owner: grants/actor, invite, Blog metadata, held queue, policy/activity, audit outcome. The exact numbers must be checked against studio HEAD at assignment; no two lanes edit one migration or `src/app.ts`. One integrator owns `src/app.ts`, route registration and shared test harness last. The studio token/policy seam is one owner, not two parallel tasks. Collections similarly reserves one owner for its contract types, record repository, upload repository, public routes and API registration; its Maps page owner only consumes frozen DTOs. `tasks.md` names these boundaries and dependencies.

### Freeze gate

Contract v1 is **not frozen** by this document or its push. Task 1.4 is complete only when (1) editorial-studio and collections acknowledge the same platform commit and fixture set, (2) they confirm their route/schema/security ownership and existing-route reconciliation, and (3) Michael approves this supplemented contract. Before that, no small-model code lane is assigned. Production, production migration, real bootstrap/grant change, switch enablement, deploy and merge each remain separate Michael approval gates.

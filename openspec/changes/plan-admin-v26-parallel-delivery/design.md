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

### 3. Proposed contract envelope (version 1, pending freeze)

All Admin requests use the existing same-origin platform route as a server-side proxy to the owning backend. The browser never receives service credentials. Mutations require session or service identity, authorization, same-origin/CSRF protection where cookie based, idempotency key for creates/decisions, and record version (`If-Match` or equivalent) for updates. Responses use stable IDs and server timestamps. Errors distinguish 400 validation, 401 unauthenticated, 403 unauthorized, 404 absent, 409 conflict, 413 upload size, 429 rate limit and 503 upstream unavailable. No success toast before server success. Audit stores actor ID, target ID, action, outcome and timestamp, without secret or private file content.

| Owner | Proposed operations | Required response contract |
| --- | --- | --- |
| Editorial backend | `GET /api/admin/overview`, `GET /api/admin/activity`, `GET/PUT /api/admin/auto-publish`, `GET /api/admin/muse-activity` | Counts with source/as-of; event stream; switches with version; presence state and last activity. Unavailable is explicit. |
| Editorial backend | `GET /api/admin/review`, `POST /api/admin/review/{id}/approve`, `/reject` | Stable item ID, type, target, origin actor, reason, evidence summary, decision state/version; conflict if already decided. Edit-first navigates to target editor and makes no decision. |
| Editorial backend | `GET/PATCH/DELETE /api/admin/articles`, `POST /api/admin/articles/{id}/publish` and `/unpublish` | Paginated real records, metadata, publication state, revision/version; public projection changes atomically or fails closed. |
| Editorial backend | `GET /api/admin/access`, `POST /api/admin/invites`, `DELETE /api/admin/invites/{id}`, `PATCH/DELETE /api/admin/grants/{id}` | Human/member and Muse actor identities, effective grant, pending invites; revoke takes effect on next request and preserves member account. |
| Collections backend | `GET/POST /api/admin/wills`, `GET/PATCH/DELETE /api/admin/wills/{id}`, status transitions, upload initiate/complete | Paginated records, stable ID, metadata, rights, status, version, file state. Server validates manager identity. |
| Collections backend | Equivalent `/api/admin/maps` operations | Same envelope; map-specific date/place/collection/rights fields and protected file references. |

These paths are candidate names, not an assertion that endpoints exist. Freeze a schema with field types, upload bounds, idempotency behavior, status transitions, rights semantics, test fixtures and error examples in master OpenSpec; collections must explicitly accept its portion before the Zed teams start. Existing `x-essex-identity` ticket is member/owner for the read-only Wills companion and must not be reused as an Admin write authority without a reviewed audience/claim contract.

### 4. Auto-publish policy and truthful activity

The switch is a server-side durable policy per Blog/Wills/Maps category, not a browser preference. Auto-publish requires an enabled switch and a versioned eligibility verdict from the owning domain. Eligibility must cover required metadata, identity/evidence confidence, rights/download permission, duplicate/conflict checks and protected-file readiness; any unknown or failed check holds the item for review. A decision event records policy version and checks. Muse presence is based on a timestamped real activity event or heartbeat with expiry; stale/absent means idle or unknown. The proposed default is a timestamped event emitted by accepted Muse backend work, expiring after 5 minutes; no polling or fake heartbeat. Exact freshness and eligibility thresholds are contract-freeze gates.

### 4a. Defaults approved by Michael; backend contract acceptance still required

| Gate | Proposed default | Proof required at freeze |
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

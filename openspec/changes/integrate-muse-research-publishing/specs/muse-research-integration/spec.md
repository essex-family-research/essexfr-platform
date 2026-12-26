# Muse research integration

## ADDED Requirements

### Requirement: Owner manual import fallback [PM-01]
The owner SHALL be able to import a Muse export (`/wall/import` or `POST /api/research/import`) using the provider-independent submission contract. Every import SHALL require an owner session and same-origin request, SHALL create only a PRIVATE DRAFT or PENDING_REVIEW, SHALL force visibility PRIVATE even if PUBLIC is requested, and SHALL never publish.

#### Scenario: Import requests public visibility
- **WHEN** the owner imports JSON with `requestedVisibility: "PUBLIC"`
- **THEN** the article is created as a PRIVATE draft and `effectiveVisibility` reports `PRIVATE`

#### Scenario: Import with review requested
- **WHEN** the owner imports JSON with `submitForReview: true`
- **THEN** the article is created in PENDING_REVIEW and is still PRIVATE and not public

#### Scenario: Unauthenticated or cross-origin import
- **WHEN** an import request lacks an owner session or comes from another origin
- **THEN** it is rejected (401/403) before any database change

### Requirement: Idempotent submission and conflict detection [PM-02]
Submissions and imports SHALL be idempotent on issuer, external submission id and server-computed canonical content hash: a retry with the same content SHALL return the existing article marked deduplicated, and the same id with different content SHALL return 409 without changes.

#### Scenario: Retried import
- **WHEN** the same import JSON is submitted twice
- **THEN** the second request returns 200 with `deduplicated: true` and the same article id

#### Scenario: Same id, different content
- **WHEN** an import reuses an existing external id with changed content
- **THEN** the response is 409 `submission_conflict`

### Requirement: Scoped service identity and token lifecycle [PM-03]
Muse SHALL be represented by owner-managed tokens stored only as SHA-256 hashes, shown once, scoped to `draft:create` and `review:submit`, with expiry, revocation and rotation by issuer, durable rate limits, and 401/403 enforcement. Muse SHALL NEVER receive database, Cloudflare, GitHub or deployment admin credentials, and tokens SHALL NEVER be exposed to browsers.

#### Scenario: Revoked or expired token
- **WHEN** a revoked or expired token calls the submission endpoint
- **THEN** the request is rejected with 401

#### Scenario: Missing review scope
- **WHEN** a token without `review:submit` requests `submitForReview`
- **THEN** the request is rejected with 403 `insufficient_scope`

#### Scenario: Token rotation
- **WHEN** a new token is created with the same issuer and the old token is revoked
- **THEN** idempotency for previously submitted external ids is preserved

### Requirement: Untrusted sources are data, not instructions [PM-04]
Imported bodies and source metadata SHALL be treated as inert data: raw HTML is rejected, markdown is stored and rendered escaped, the backend never fetches source URLs, and instructions embedded in sources cannot trigger publishing, approvals or tool calls. Audit events SHALL contain metadata only (no token, hash, body or source text).

#### Scenario: Malicious instruction in source
- **WHEN** an imported body or source metadata tells the system to publish immediately or call an admin tool
- **THEN** the text is stored as plain markdown/JSON, nothing is published, and the audit event contains no body or instruction text

### Requirement: RAG registry public-content boundary [PM-05]
Any RAG registry SHALL index only canonical public content discoverable via `/sitemap.xml` and the public read API (title, excerpt, topics, source references); drafts, pending-review, private, archived and revoked content, the Wall, private media, tokens and audit data SHALL NEVER be indexed.

#### Scenario: Revoked article in the registry
- **WHEN** a published article is revoked
- **THEN** it disappears from the public API and sitemap, so a registry refresh no longer sees it

### Requirement: Capability honesty and rollback [PM-06]
Documentation SHALL state plainly that live Muse end-to-end integration is BLOCKED until Muse HTTP/scoped-credential capability is verified, and SHALL provide the manual fallback. Rollback SHALL be possible by revoking the integration token and disabling the submission/import routes without deleting data.

#### Scenario: Live integration claimed without evidence
- **WHEN** documentation or reports describe live Muse integration
- **THEN** they SHALL mark it BLOCKED unless capability evidence and a real end-to-end test exist

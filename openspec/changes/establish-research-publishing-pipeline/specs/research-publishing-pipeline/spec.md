# Research publishing pipeline

## ADDED Requirements

### Requirement: Owner-only publishing authorization [PP-01]
Every owner publishing endpoint SHALL require a valid owner session and same-origin POST, SHALL derive the author from the session, and SHALL scope every read/write to that author. Foreign or unknown ids SHALL return 404 without metadata. Approval SHALL be refused unless the article is PENDING_REVIEW or PUBLISHED.

#### Scenario: Cross-origin or anonymous owner action
- **WHEN** a publishing POST has no valid session or a foreign Origin
- **THEN** it is rejected (401/403) before any database change

#### Scenario: Another author's article
- **WHEN** the owner requests, edits, approves or publishes an article id owned by another author
- **THEN** the API responds 404 with no metadata and changes nothing

#### Scenario: Direct approval from draft
- **WHEN** the owner tries to approve a revision of a DRAFT article
- **THEN** the API refuses with 409 `invalid_status_transition`

### Requirement: Provider-independent external submissions [PP-02]
`POST /api/research/submissions` SHALL accept a scoped Bearer token, derive the owner from the token, validate the versioned JSON contract, and always create a PRIVATE DRAFT. It SHALL never auto-publish, SHALL ignore a PUBLIC visibility request (reporting `effectiveVisibility: PRIVATE`), and SHALL be idempotent on issuer, external id and content hash.

#### Scenario: Duplicate retry
- **WHEN** the same issuer resends the same external id and content
- **THEN** the API returns the existing article with `deduplicated: true` and creates nothing new

#### Scenario: Conflicting content
- **WHEN** the same external id is sent with different content
- **THEN** the API returns 409 `submission_conflict` and changes nothing

#### Scenario: Review submit retry
- **WHEN** a submission with `submitForReview` is retried after the draft already moved to PENDING_REVIEW
- **THEN** the API returns 200 with the existing article in PENDING_REVIEW and does not error

### Requirement: Server-side validation and sanitization [PP-03]
All content SHALL be validated and sanitized on the server: markdown only with raw HTML rejected, http/https URLs without credentials, bounded field and list sizes, no control or bidi characters, server-computed canonical content hash. The renderer SHALL escape all text and emit only an allowlisted tag set with safe link/image attributes.

#### Scenario: Raw HTML or dangerous URL
- **WHEN** content contains raw HTML or a javascript:/data: URL
- **THEN** the write is refused with 422 and nothing is stored

#### Scenario: Stored content rendered
- **WHEN** an article body is rendered for preview or public output
- **THEN** any literal HTML appears as escaped text and no script or event handler is emitted

### Requirement: Immutable revisions and review workflow [PP-04]
Drafts move through DRAFT, PENDING_REVIEW and approval to PUBLISHED; revisions SHALL be append-only with optimistic concurrency (`expectedRevisionNo`), and approved revisions/citations SHALL be immutable. A new revision on a PUBLIC article SHALL NOT change the approved public projection until it is approved.

#### Scenario: New revision while public
- **WHEN** the owner adds a revision to a PUBLIC article
- **THEN** the public projection keeps the previous approved revision until the new revision is approved

#### Scenario: Stale revision edit
- **WHEN** a new revision is submitted with an outdated `expectedRevisionNo`
- **THEN** the API returns 409 `revision_conflict` and nothing is written

### Requirement: Publish, revoke and archive lifecycle [PP-05]
Publishing SHALL require an approved revision; revoking SHALL remove the publication and every public projection row in the same transaction (fail-closed), returning the article to PRIVATE while keeping owner detail. Archiving SHALL follow the database rule (revoke first if public) and archived articles SHALL accept no new revisions.

#### Scenario: Public to private revocation
- **WHEN** a PUBLIC article is revoked
- **THEN** the publication and all `public_read` rows for it are gone in the same transaction and the owner detail still loads

#### Scenario: Publish without approval
- **WHEN** publish is requested for an article with no approved revision
- **THEN** the API returns 409 `article_not_approved`

### Requirement: Scoped service tokens and audit [PP-06]
Service tokens SHALL be owner-managed, stored only as SHA-256 hashes, shown once at creation, scoped to `draft:create` and `review:submit`, expirable and revocable, with durable rate limiting. Token use and management SHALL be audited without secrets or content, and tokens SHALL never be exposed to browsers.

#### Scenario: Revoked or expired token
- **WHEN** a revoked or expired token calls the submission endpoint
- **THEN** the API returns 401 and accepts nothing

#### Scenario: Missing scope
- **WHEN** a token without `review:submit` requests `submitForReview`
- **THEN** the API returns 403 `insufficient_scope`

### Requirement: Private media gateway [PP-07]
Media SHALL be stored only in a private bucket with no public URL. Owner uploads SHALL validate type by magic bytes and enforce size limits, moving PENDING→READY only after storage verification, and SHALL fail closed (503) when storage is unconfigured. Media content SHALL be served only to the owning owner with private, no-store headers.

#### Scenario: Spoofed file type
- **WHEN** a file's content does not match its declared type
- **THEN** the upload is refused with 422 and nothing is marked READY

#### Scenario: Owner downloads media
- **WHEN** the owner requests their READY media content
- **THEN** the bytes are returned with `Cache-Control: private, no-store` and noindex

### Requirement: Wall review UI with design system [PP-08]
The owner SHALL be able to create drafts, preview safe rendered content, toggle citation approval, approve, publish, revoke and archive from `/wall/articles/:id` through server-side forms. The UI SHALL reuse the design system (burgundy sole accent, no borders/dividers, inline CSS, burger menu, WCAG 2.2 AA target), keep private responses no-store/noindex, and require explicit confirmation for publish and revoke.

#### Scenario: Anonymous deep link
- **WHEN** an unauthenticated browser opens an article detail URL
- **THEN** it is redirected to `/wall/login` without any private data

#### Scenario: Publish without confirmation
- **WHEN** a publish POST lacks the explicit confirmation value
- **THEN** nothing is published and the user sees an error notice

### Requirement: Guardrails and rollback [PP-09]
The change SHALL NOT use secrets in repo/logs, touch the Neon production branch, change DNS or production routes, add paid services, or introduce public registration, Jodit, social features or auto-publish. Rollback SHALL disable publishing endpoints, revoke tokens and revoke public articles without destroying audit or ledger data.

#### Scenario: Rollback triggered
- **WHEN** a security defect is found after merge
- **THEN** publishing endpoints are disabled, tokens revoked and any public article revoked so the public projection empties

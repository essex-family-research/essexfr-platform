# Spec Delta

## Purpose

Controls human and Muse management grants while retaining Community membership and safely transitioning legacy owner access.

## ADDED Requirements

### Requirement: Management grants overlay membership
Community MEMBER SHALL remain the base account state. Admin and Editor SHALL be the only management grants displayed in Admin; management access SHALL be checked server-side on every request.

#### Scenario: Member without grant
- **WHEN** a MEMBER requests an Admin page or mutation without a management grant
- **THEN** the server denies access and does not change data

### Requirement: Role capabilities
Admin SHALL manage grants and invitations and perform all Editor actions. Editor SHALL manage Wills, Maps, Blog and review decisions but SHALL NOT access Admin access or change grants.

#### Scenario: Editor attempts grant change
- **WHEN** an Editor submits a grant, invite or revoke request
- **THEN** the server returns forbidden without side effects

### Requirement: Legacy OWNER compatibility
The OWNER to Admin transition SHALL be staged, verified and reversible in a separate compatibility plan. Admin UI SHALL never display OWNER, and the legacy owner SHALL retain effective access until migration checks pass.

#### Scenario: Before migration cutover
- **WHEN** the existing OWNER opens Admin during the compatibility phase
- **THEN** the UI shows Admin and server authorization remains valid without removing the existing identity

### Requirement: Muse grant and self-action boundaries
Muse SHALL be a distinct service actor with Editor grant by default. An Admin SHALL be able to change or revoke that grant; Muse SHALL neither change its own grant nor decide review items originated by Muse.

#### Scenario: Revoked Muse grant
- **WHEN** Admin revokes Muse's management grant
- **THEN** subsequent Muse management requests are rejected server-side

### Requirement: Muse auto-publish uses separate narrow capability
Muse's existing draft submission token SHALL NOT gain broad Editor API access implicitly. Any auto-publish capability SHALL be separately scoped to eligible server-side publication and SHALL still require the category switch, eligibility checks and effective Muse grant.

#### Scenario: Draft-only token requests auto-publication
- **WHEN** Muse uses a draft-only token to request auto-publication
- **THEN** the server denies auto-publication without changing the record's public state

### Requirement: Invitations and revocations
Admin invitations and grant changes SHALL persist and be audited; revoking management access SHALL leave the underlying member account intact and take effect on subsequent requests.

#### Scenario: Revoke human access
- **WHEN** an Admin confirms revocation
- **THEN** management access ends while Community membership remains usable

### Requirement: First real Admin bootstrap
The first real Admin SHALL be provisioned through a verified operator flow with a real identity, one-time claim, audit evidence and no synthetic production account. The process SHALL prevent a second first-Admin claim and preserve rollback evidence.

#### Scenario: Duplicate bootstrap attempt
- **WHEN** a second first-Admin claim is attempted
- **THEN** it is rejected without granting another account

### Requirement: OWNER compatibility covers server and SQL checks
Studio SHALL dual-read the new management grant and legacy OWNER across TypeScript and new SQL authorization functions until a separately approved cutover. Historical OWNER roles and applied migrations SHALL remain intact during compatibility.

#### Scenario: New Admin reaches editorial SQL
- **WHEN** a verified MEMBER with Admin grant performs an authorized article action
- **THEN** both route and SQL checks accept the grant without requiring an OWNER row

#### Scenario: New Admin reaches another author's old owner route
- **WHEN** a new Admin requests a legacy route scoped to a different owner's author ID
- **THEN** the legacy self-ownership check still denies access unless that route is separately migrated with explicit authorization

### Requirement: Internal authorization is current and action-scoped
Studio SHALL authenticate its collections service binding and signed assertion on each internal authorize call, accept only the fixed AdminAction enum, verify nonce/replay, and read the current grant and token scope for each request. Revocation SHALL deny the next collections mutation; studio outage SHALL fail closed.

#### Scenario: Revoked grant with unexpired assertion
- **WHEN** collections checks an otherwise valid assertion after the grant was revoked
- **THEN** studio reports denied and collections makes no mutation

### Requirement: First Admin links a verified member
The first Admin grant SHALL attach to Michael's existing verified MEMBER identity through a separately approved audited operator step. The current OWNER bootstrap script alone SHALL NOT count as an Admin bootstrap.

#### Scenario: Unverified account name matches Michael
- **WHEN** an unverified or synthetic account presents the expected name or email
- **THEN** no first Admin grant is created

### Requirement: Invite lifecycle is bounded and verified
An Admin invite SHALL use a hashed single-use token expiring after 72 hours. Acceptance SHALL require verified email and an existing or newly created MEMBER account; duplicate pending email, changed email, delivery failure and revoke SHALL be handled without activating an unintended grant.

#### Scenario: Send fails
- **WHEN** the email provider fails to send an invite
- **THEN** the request reports 503 and no active invitation link or grant remains

### Requirement: Audit identifies Muse and outcome
Admin actions SHALL append audit events with actor kind USER or MUSE, actor ID, target, action, outcome and timestamp without credentials or hidden record content.

#### Scenario: Muse action denied
- **WHEN** Muse attempts to change its own grant
- **THEN** the request is forbidden and a denial audit event identifies Muse without logging its token

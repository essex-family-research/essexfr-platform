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

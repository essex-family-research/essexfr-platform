# Spec Delta

## Purpose

Lets authorized managers operate the Wills and Maps catalogues through collections-owned data and files.

## ADDED Requirements

### Requirement: Collections remains the catalogue authority
Admin SHALL read and mutate Wills/Maps through a versioned collections contract. Platform SHALL NOT maintain a second authoritative Wills/Maps catalogue or file copy.

#### Scenario: Updated will
- **WHEN** an authorized manager edits a will and reloads the page
- **THEN** the returned collections record reflects the persisted edit

### Requirement: Catalogue operations are real and authorized
The contract SHALL cover list, search, filter, create, update, draft/publish/unpublish, upload and delete with stable IDs, status, pagination, validation errors and concurrency behavior. Every mutation SHALL enforce Admin or Editor at the server boundary.

#### Scenario: Concurrent edit
- **WHEN** a manager saves against an outdated record version
- **THEN** the server reports a conflict and preserves the newer record

### Requirement: Private media and publication boundary
Files and download rights SHALL be enforced by collections on every file request; publish or unpublish SHALL update member access consistently, including cached representations.

#### Scenario: Unpublished map
- **WHEN** a map is unpublished
- **THEN** its member-facing record and protected file access cease according to the approved revocation contract

### Requirement: Missing contract is visible
An operation without an agreed collections endpoint or field SHALL be marked blocked in the implementation inventory and SHALL NOT be represented by a fake successful UI.

#### Scenario: Upload contract absent
- **WHEN** the upload contract is not frozen
- **THEN** the lane cannot report upload as complete

### Requirement: Admin field sets match v26
Will editing SHALL expose Surname, First name, Occupation, Year proved, Parish, County, Archive, Reference, Download rights and About. Map editing SHALL expose Title, Date, Place, Archive, Reference, Collection, Rights, Download rights and About. Both SHALL support attached files and Save draft/Publish.

#### Scenario: Save and reload map
- **WHEN** an Editor updates each map field and saves
- **THEN** the same values and attachment state are returned after reload

### Requirement: Guest catalogue metadata policy
Guests SHALL be able to browse the metadata of published Wills and Maps without registration. View and Download controls SHALL remain visible. Selecting either control without a member session SHALL invite Community sign-in or registration and then return to the exact Will or Map record; the server SHALL still deny direct protected-file requests. Private, draft and review metadata SHALL remain hidden from guests.

#### Scenario: Guest browses published catalogue
- **WHEN** an unauthenticated visitor opens a published Will or Map listing
- **THEN** its public metadata and View and Download controls are visible; selecting a control prompts Community sign-in or registration with a return to that exact record, while direct protected-file requests are denied

### Requirement: Rights-gated guest Map preview
Collections SHALL serve a public, server-generated Map preview on a route separate from protected originals only when public display rights have evidence. The derivative SHALL be approximately 320 pixels wide and strongly blurred so original detail cannot be recovered. Unknown rights SHALL show a non-archive placeholder. Selecting a blurred preview as a guest SHALL invite Community sign-in or registration and return to that exact Map without enlarging it.

#### Scenario: Guest sees an eligible Map preview
- **WHEN** a guest opens a published Map whose public display rights are evidenced
- **THEN** the guest sees the small, strongly blurred derivative, can select it to sign in or register and return to that Map, cannot zoom it, and a direct request for the original file is denied

#### Scenario: Map display rights are uncertain
- **WHEN** a guest opens a published Map without evidence of public display rights
- **THEN** the card shows a non-archive placeholder, and the public blurred-preview route returns no image bytes

#### Scenario: Wills cards remain document cards
- **WHEN** a guest opens a published Will card
- **THEN** its existing document-card design is retained without a blurred preview

#### Scenario: Guest requests draft metadata
- **WHEN** an unauthenticated visitor requests a draft will record
- **THEN** neither its metadata nor its file is disclosed

### Requirement: Operational export
An authorized Admin or Editor SHALL be able to export their permitted catalogue records as CSV or JSON with stable IDs, status, metadata and rights, excluding protected file bytes and secrets.

#### Scenario: Export without Muse
- **WHEN** an Admin requests a Wills CSV export while Muse is unavailable
- **THEN** the server returns a valid export of authoritative Wills records without depending on Muse

### Requirement: Versioned catalogue and upload contract
Collections SHALL implement the exact Wills/Maps Admin routes and DTO fields in `design.md` Contract v1, with record-version If-Match, bounded private staged uploads, checksum completion, idempotent retries and 25 MiB/file and 100 MiB/record limits.

#### Scenario: Stale Map update
- **WHEN** two Editors update one Map from the same record version
- **THEN** one succeeds and the other receives 409 with the current version and no overwrite

### Requirement: Collections verdict is bounded and authoritative
Collections SHALL return a versioned PASS or HOLD verdict for Wills/Maps bound to record and studio policy versions for at most 60 seconds, and SHALL recheck record, rights and file readiness at publication. An unavailable evaluation SHALL never count as PASS.

#### Scenario: File rights change after PASS
- **WHEN** file rights change before publication uses a PASS verdict
- **THEN** collections rejects auto-publication and the item remains non-public for review

### Requirement: Collections operations are durably reconcilable
Collections SHALL persist each studio review operation ID and its result, reject an ID reused with a different payload, and expose lookup and same-ID retry. A lost response SHALL never be treated as proof that no target change occurred.

#### Scenario: Timeout after applying a Map decision
- **WHEN** studio retries the same operation ID after a timeout
- **THEN** collections returns the stored result without a second Map transition

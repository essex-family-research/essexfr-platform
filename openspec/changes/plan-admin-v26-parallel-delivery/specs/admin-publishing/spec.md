# Spec Delta

## Purpose

Provides real Blog moderation, held-work decisions and guarded Muse auto-publication with an auditable activity trail.

## ADDED Requirements

### Requirement: Blog management persists
Authorized Admin and Editor actors SHALL search, edit permitted article metadata, publish or unpublish, and delete through backend APIs. Changes SHALL persist after reload and affect Discover visibility.

#### Scenario: Unpublish article
- **WHEN** an authorized actor unpublishes a live article
- **THEN** the article is no longer public and the Admin list shows its persisted state

### Requirement: Blog editor fields are limited
The Admin article editor SHALL change Title, Summary, Category, Featured, Thumbnail 1 and Thumbnail 2. It SHALL NOT edit the article body or present an Admin body-upload control.

#### Scenario: Save article metadata
- **WHEN** an Editor changes both thumbnails and Featured and saves
- **THEN** the stored metadata and Discover presentation reflect those values after reload

### Requirement: Review queue is authoritative
Review queue SHALL contain held items with reason, evidence and stable ID. Approve, reject and edit-first SHALL act on the correct item with server-side authorization, conflict handling and audit; Muse SHALL not decide its own held item.

#### Scenario: Edit first
- **WHEN** a reviewer chooses Edit first
- **THEN** the correct record editor opens and no approval occurs before an explicit decision

### Requirement: Auto-publish requires policy and eligibility
Muse auto-publication SHALL occur only when the category switch is enabled and the record passes the frozen eligibility policy. Failed or uncertain items SHALL enter review without becoming public.

#### Scenario: Switch off
- **WHEN** Muse submits an otherwise eligible map while Maps auto-publish is off
- **THEN** the map remains non-public and enters review

### Requirement: Activity and presence are truthful
Recent activity SHALL derive from persisted audit events. Muse working state SHALL derive from a real activity signal with a documented freshness window; absent or stale signals SHALL never display working.

#### Scenario: Stale activity
- **WHEN** Muse activity is older than the freshness window
- **THEN** Overview shows idle or unknown with the last known activity time

### Requirement: Publishing export works without AI
An authorized Admin or Editor SHALL export permitted Blog and review records as CSV or JSON, excluding private file bytes, credentials and hidden source text.

#### Scenario: JSON export while Muse is idle
- **WHEN** an Editor requests an export while Muse has no live activity
- **THEN** the server returns current authoritative records without invoking Muse

### Requirement: Blog metadata follows revision lifecycle
Admin metadata changes SHALL update the working copy and its version only. Title, Summary, one Category, Featured, Thumbnail 1 and Thumbnail 2 SHALL enter a new immutable approved revision and public projection only through explicit approval/publish; edits to live articles SHALL remain private meanwhile.

#### Scenario: Edit a live article
- **WHEN** an Editor saves a new title and Featured value on a published article
- **THEN** workingVersion increases but the public title, ordering and publicVersion remain unchanged until approval/publish

### Requirement: Held queue is distinct from review history
A versioned held item SHALL store target, origin actor, decision question, reason, suggestion, safe evidence, state and editor target. `editorial.review` SHALL remain decision history. A held decision SHALL be idempotent, concurrency-checked and atomic with its target effect; unavailable collections SHALL leave the item OPEN.

#### Scenario: Collections unavailable during approval
- **WHEN** an Editor approves a held Map but collections cannot confirm the target transition
- **THEN** the item stays OPEN and no approved success is reported

### Requirement: Switch and verdict ownership is explicit
Studio SHALL own durable Blog/Wills/Maps switches; only Admin SHALL change them. Collections SHALL own versioned Wills/Maps eligibility verdicts and file/rights checks; an unavailable, stale or uncertain verdict SHALL hold the item for review.

#### Scenario: Editor changes switch
- **WHEN** an Editor submits a switch update
- **THEN** studio rejects it with 403 without changing policy

### Requirement: Export has explicit safe columns and bounds
CSV/JSON exports SHALL include only the columns and row bounds in `design.md` Contract v1, escape CSV formula cells, and exclude hidden evidence, source text, protected file bytes and credentials.

#### Scenario: Hidden evidence present
- **WHEN** an Editor exports review items with reviewer-only evidence
- **THEN** no evidence value appears in CSV or JSON

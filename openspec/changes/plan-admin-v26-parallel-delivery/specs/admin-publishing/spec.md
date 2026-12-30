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

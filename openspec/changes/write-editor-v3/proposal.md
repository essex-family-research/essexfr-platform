# V50-04 Write / Editor v3 — proposal

Status: revised after DeepSeek cross-evaluation; implementation pending. Platform baseline `8faf249`; studio baseline `928c860`; Michael approved `mockup/write-editor-mockup-v3.html` on 2026-12-28. Master change lives in platform. No implementation in this change.

## Why

The current wall offers form based draft/revision actions and owner gated publishing. It has no durable rich working copy or member writing path. The approved mockup defines a Word 2025 style editing surface, but its HTML is illustrative: controls and counts are hard coded. V50-04 turns the supported actions into real article data while preserving the existing publication, media and share boundaries.

## Scope

- Member owned article create/edit, server backed autosave and conflict recovery, real editor undo/redo.
- Word style title bar, selected functional ribbon tabs, live publish panel and status bar; one existing dashboard sidebar on every signed in page including Discover and editor.
- Owned image upload with required licence/credit, sources and numbered references, term definitions, SEO fields, real checklist and Discover preview.
- Private / Shared / Public: Shared uses `editorial.article_share` from migration 0022 and never enters public projection. Public uses the existing approval/publish projection and appears in Discover only after successful publish.
- Security: member ownership, no shared recipient mutation, server sanitization, autosave rate limit and audit events.

## Boundaries

No production, DNS, Neon production, paid service, new social graph, AI feature or fake toolbar actions. Database work runs on Neon dev and proves down/up on a disposable branch. Preview `noindex, nofollow` stays. Existing curated blog article checklist informs generated article layout; it does not imply every member draft is editorially approved.

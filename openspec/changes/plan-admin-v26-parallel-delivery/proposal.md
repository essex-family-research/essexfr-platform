# Proposal

## Why

The v26 Admin mockup and implementation prompt describe the desired interface, but current platform identity, publishing and collections APIs do not yet support its real operations. A reviewed cross-repo contract and file ownership plan are needed before small models can implement independent lanes safely.

## What Changes

- Add a shared Admin console in `essexfr-platform` using v26 as the visual, layout and motion reference; OpenSpec defines behavior, authorization, data and API contracts.
- Keep Community `MEMBER` as the base account and add `Admin` and `Editor` as management grants. Plan a separately gated, verified transition of legacy `OWNER` to Admin; show only Admin/Editor in Admin UI.
- Treat Muse as a service actor with default Editor management grant, server-side enforcement and Admin-managed grant/revocation. Auto-publish only when the category switch is enabled and the record meets approved eligibility rules; otherwise hold it for review. Muse cannot change its grant or approve its own held work.
- Serve real counts, records, activity and Muse presence. Integrate Wills/Maps through a frozen collections contract without copying their authority into platform. Keep Admin UI in platform and Maps public page plus Wills/Maps data in collections.
- Define guest catalogue metadata visibility, first real Admin bootstrap and CSV/JSON operational exports for work when Muse is unavailable.
- Inventory every mockup element by visual requirement, product behavior or simulation. Split implementation into independent lanes only after contract freeze, with one integration lane.

## Capabilities

### New Capabilities

- `admin-console`: Shared shell, visual behavior, accessibility and real-data Overview.
- `admin-access`: Management grants, invitations, Muse actor and legacy OWNER compatibility.
- `admin-catalogue`: Admin Wills/Maps operations through collections-owned records and files.
- `admin-publishing`: Blog moderation, review decisions, auto-publish policy and activity.

### Modified Capabilities

None in durable `openspec/specs/` yet; the relevant prior requirements are still in unarchived changes. The integration review must reconcile their OWNER-only and never-auto-publish statements before implementation.

## Impact

Platform dashboard shell and routes; `editorial-studio` identity, Blog, review and publishing backend; collections Admin API, catalogue records and files; audit, tests and preview configuration. No production route or migration is authorized by this planning change. External collections implementation and any production changes require their own reviewed plan.

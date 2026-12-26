# Build secure personal research wall — proposal

Status: **DECIDED — Michael resolved the auth gate at 2026-12-25 23:32 MST**
(`~/Developer/phase1-2026-12-25/DECISION-auth-provider.md`): **Better Auth
email/password, owner-only in Phase 1 (no public registration); team implements
A to Z**; sessions protect the Wall and APIs server-side (Worker-first, private
responses no-store); email verification / password reset via Resend *if needed*
(existing essexfr.org Resend DNS records; no new paid service). The real owner
account uses Michael's own email and **Michael sets his password himself later
via a secure form** — the team must not create or set his password and must not
use Muse's email as the owner; synthetic test accounts only for tests/preview
verification. Workers Paid remains a separate STOP gate; no Neon production
migrations; no DNS/cutover; no Managed Auth.

## Why

Phase 1 needs an owner-only Personal Wall at `/wall` connected to real Neon
PostgreSQL data: the owner signs in, sees their profile and research in the tabs
All / Published / Private / Drafts / Pending Review, and can log out. Anonymous
visitors must never see private metadata, private HTML, or private APIs. Phase 1
has no public registration, no social features, and no complete editor.

The database half is merged (`editorial-studio` main `9c3ba57`, PR #2): schemas
`identity`, `editorial`, `publishing`, `public_read`, `audit` with provider-neutral
`identity.author` / `identity.author_role`; the design system is merged
(`essexfr-platform` main `e163592`). No auth, session, `/wall`, or wall API exists
in either repository yet. The merged database spec leaves the auth provider and
first-OWNER provisioning as open decisions (blocker B4).

## What changes (after the gate is approved)

1. **OpenSpec change** in `essexfr-platform`:
   `openspec/changes/build-secure-personal-research-wall/{proposal.md, design.md,
   tasks.md, specs/personal-research-wall/spec.md}` — requirements
   [PW-01]–[PW-10] with traceability Requirement → Scenario → Task → Test → Evidence.
2. **Backend (`editorial-studio`)** — owner-only auth and private wall API:
   - **Better Auth 1.x** self-hosted in the Worker (PostgreSQL tables in the
     `identity` schema), email/password, owner-only, public sign-up disabled;
     email verification / password reset via Resend when configured (optional);
   - owner-only sign-in, server-side sessions stored in PostgreSQL, rotation and
     revocation, DB-backed rate limiting/lockout, origin/CSRF checks,
     `no-store` private responses; one-time owner setup link so Michael sets his
     own password (the team never creates or sets it);
   - migration `0005+` for `identity.author_auth_link` (auth user ↔ `author_id`)
     and `identity.author_details` (biography, avatar key; named "details" so the static no-social-tables guard stays strict); first-OWNER
     bootstrap command with one-time owner claim; no email/password/session
     columns in `identity.author`;
   - `/api/auth/*` and `/api/wall/*` only reachable through the platform Worker
     service binding (internal shared secret required — see design);
   - owner-scoped read API for the Wall list/detail, always filtered by the
     session's `author_id`; never returns `private_notes` or other authors' rows.
3. **Frontend (`essexfr-platform`)** — preview-only `/wall`:
   - Worker-first session verification **before** any Wall HTML or private data;
     anonymous → login; disabled/non-OWNER → 403; auth/DB failure → deny (503);
   - same-origin `/api/auth/*` and `/api/wall/*` proxied server-side to
     `editorial-studio-preview` via a Service Binding (first-party cookie); the
     platform Worker sets the internal binding secret itself and never forwards a
     client-supplied value;
   - login page, `/wall` shell with tabs and profile using the existing design
     system (burgundy `#8b071c` sole accent, no borders/dividers, inline CSS,
     same-origin media, burger menu on mobile, WCAG 2.2 AA, `noindex`);
   - `/health` and `/design-system` behaviour unchanged.

## Out of scope (this change)

- Publish/revoke visibility actions in the Wall UI — **unless Michael directs
  otherwise at the gate** (see design §2, gate question). The canonical functions
  `publish_article` / `revoke_article` exist in the database but only
  `approve_revision` enforces OWNER at the DB layer; app-level OWNER and
  approved-revision enforcement for publish/revoke belongs to
  `establish-research-publishing-pipeline`. The basic public-visibility toggle
  requested by Master Directive 8.2 is explicitly put to Michael as a gate
  decision.
- Public blog, publishing pipeline, Muse integration, R2 media upload/delivery,
  Jodit editor, public registration, social graph/feed/comments/likes, auto-publish,
  advanced search, Phase 2+ features.
- Production routing, custom domains, DNS changes, Neon `production` branch
  writes or migrations, any paid plan without Michael's written approval.

## Decision record and remaining gates

1. **Auth provider — decided (Michael, 2026-12-25 23:32 MST):** Better Auth
   email/password, owner-only, no public registration. The full options analysis
   that led to this decision is retained in design §2.
2. **Owner account:** the real owner uses Michael's own email; Michael sets his
   own password later through a one-time secure setup form (`/wall/setup`); the
   team never creates or sets his password and never uses Muse's email as the
   owner. Synthetic test accounts are used for tests and preview verification.
3. **Workers Paid `$5/account/month`:** separate STOP gate — only if measured CPU
   exceeds the Workers Free 10 ms/invocation cap; never upgraded without written
   approval.
4. **Publish/revoke toggle:** the proposal keeps the Wall display-only and assigns
   publish/revoke to `establish-research-publishing-pipeline` (Master Directive
   8.2 basic visibility management is delivered by that change); no decision
   directs otherwise, so this stands as the scope boundary.
5. **Profile:** minimal `identity.author_details` (biography, avatar key nullable)
   in migration 0005+, labelled placeholder until the private-media pipeline.
6. **Preview:** preview-only on `*.workers.dev`, `noindex`, owner login only.

## Risks

- Auth bypass / session theft / CSRF / BOLA — mitigations: Worker-first session
  verification, DB sessions with rotation/revocation, strict same-origin + Origin
  checks, owner-scoped SQL, uniform 404 for foreign IDs, fail-closed, no-store.
- Private leak through cache, static assets, deep links, or direct backend
  `workers.dev` access — mitigations: no-store/Vary, no private data in assets,
  shared-secret binding ingress, deny-on-error, `noindex` is not treated as access
  control.
- Better Auth on Workers/Neon compatibility (schema qualification, cookie
  defaults, scrypt CPU, rate-limit storage) — unverified; a preview spike on the
  Neon dev branch is an acceptance gate before UI work.
- Scope creep toward the publishing pipeline / editor — explicit out-of-scope list.
- Rollback: disable `/wall` and `/api/wall/*` to a safe deny (503/404), revoke all
  sessions, revert the feature branch; database changes are additive and have
  down migrations; no existing data is destroyed.

## Evidence

- Existing identity audit, Cloudflare inventory, limits/costs:
  `~/Developer/phase1-2026-12-25/wall/evidence/`.
- Decision gate: `~/Developer/phase1-2026-12-25/DECISION-GATE.md`.
- Plan and independent cross-check: `~/Developer/phase1-2026-12-25/wall/plan.md`,
  `~/Developer/phase1-2026-12-25/wall/deepseek-crosscheck.md`.

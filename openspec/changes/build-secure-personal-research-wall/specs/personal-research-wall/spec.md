# Personal research wall

## ADDED Requirements

### Requirement: Owner-only access and no public registration [PW-01]
`/wall` and every private `/api/wall/*` endpoint SHALL require a verified
server-side session belonging to the owner; anonymous requests SHALL NOT receive
Wall HTML, private data, or private metadata. There SHALL be no public sign-up,
registration, or invite-self route, and no frontend-only guard.

#### Scenario: Anonymous visits the Wall
- **WHEN** an unauthenticated browser requests `/wall` or any deep link under it
- **THEN** the Worker verifies the session before returning any shell and responds
  with a redirect to `/wall/login` (HTML) or `401` JSON for API requests, with no
  private metadata

#### Scenario: Anonymous calls the Wall API or backend directly
- **WHEN** an unauthenticated request reaches `/api/wall/*` on the platform origin,
  or reaches the backend's `/api/auth/*`/`/api/wall/*` without the internal
  binding secret
- **THEN** the request is rejected (`401`/`404`/`503`) without private data, and
  no direct-URL path can bypass the platform proxy

#### Scenario: Sign-up attempt
- **WHEN** a visitor tries to register or create an account
- **THEN** no registration flow exists and the attempt is refused

### Requirement: Session, cookie, CSRF, rotation and revocation [PW-02]
Sessions SHALL be stored server-side in PostgreSQL and delivered in an
`HttpOnly`, `Secure`, host-only cookie (`SameSite` `Lax` or `Strict`, `Path=/`).
Tokens SHALL rotate on login and be revoked on logout, credential change, lock,
or operator action. Mutations SHALL require a same-origin `Origin` and CSRF
protection; login SHALL use durable (DB-backed) rate limiting and lockout.

#### Scenario: Expired or revoked session
- **WHEN** a request uses an expired, logged-out, or revoked session cookie
- **THEN** the request is treated as anonymous and receives no private data

#### Scenario: Cross-origin mutation
- **WHEN** a mutating request arrives with a missing or foreign `Origin` or
  without a valid CSRF token
- **THEN** it is rejected and no state changes

#### Scenario: Repeated failed logins
- **WHEN** login attempts exceed the configured threshold for the account or IP
- **THEN** further attempts are rate-limited/locked with a generic response, the
  event is audited, and the limit survives Worker restarts (DB storage)

### Requirement: First OWNER provisioning and provider-neutral identity [PW-03]
`identity.author` SHALL remain provider-neutral (no email/password/session
columns). The auth user SHALL link to exactly one `author_id` through
`identity.author_auth_link`, and the owner profile SHALL be a minimal 1:1
`identity.author_details`. Exactly one owner SHALL be provisioned by an
operator-only, idempotent, transactional bootstrap using a one-time owner claim;
no password or token SHALL be stored in the repository.

#### Scenario: Bootstrap runs twice
- **WHEN** the operator bootstrap runs again with the same claimed identity
- **THEN** it returns the same `author_id`/OWNER mapping without creating a second
  author, role, or duplicate audit row

#### Scenario: Second OWNER or mismatched identity
- **WHEN** bootstrap is asked to create another OWNER or the auth identity does
  not match the allowlist
- **THEN** it fails closed, changes nothing, and requires operator review

#### Scenario: Provisioning audit
- **WHEN** the first OWNER is created
- **THEN** an `audit.event` row records the provisioning with `actor_author_id`
  `NULL` and service identity in metadata, without email or secrets

#### Scenario: Owner sets their own password
- **WHEN** the owner opens the one-time `/wall/setup` link with a valid unclaimed,
  unexpired token and submits the matching email and a password they chose
- **THEN** the Better Auth credential is created server-side, linked to the
  OWNER `author_id`, the claim is marked used and cannot be replayed; no team
  member ever knows or sets the password

#### Scenario: Invalid or reused setup link
- **WHEN** the setup token is wrong, expired, already claimed, or the email does
  not match the claim
- **THEN** setup is refused with a generic error and nothing is created

### Requirement: Owner isolation on every read [PW-04]
Every Wall query SHALL be filtered by the session's `author_id` in SQL. The Wall
SHALL NOT accept an `author_id` from the URL or body, SHALL NOT return another
author's article or metadata, SHALL return `404` for unknown or foreign article
ids, and SHALL never return `private_notes` in list responses or logs.

#### Scenario: Owner requests a foreign article
- **WHEN** the owner requests an article id that belongs to another author or does
  not exist
- **THEN** the API responds `404` with no metadata about the row

#### Scenario: Forged author identifier
- **WHEN** a request includes a different `author_id` in the URL or body
- **THEN** it is ignored and the session owner is used

### Requirement: Wall tabs reflect canonical status and visibility [PW-05]
The Wall SHALL present All, Published, Private, Drafts, and Pending Review tabs
using the canonical `editorial.article` fields: Published =
`PUBLISHED + PUBLIC`; Private = `visibility = PRIVATE AND status <> ARCHIVED`;
Drafts = `DRAFT AND PRIVATE`; Pending Review = `PENDING_REVIEW AND PRIVATE`; All =
all owner rows including ARCHIVED. Inconsistent status/visibility combinations
SHALL be reported as an integrity error and never shown as public.

#### Scenario: State matrix
- **WHEN** the owner has articles in DRAFT, PENDING_REVIEW, PUBLISHED+PRIVATE,
  PUBLISHED+PUBLIC, and ARCHIVED states
- **THEN** each appears in exactly the tabs defined above, ARCHIVED appears only
  in All with a clear label

#### Scenario: Contradictory row
- **WHEN** a row has a combination the state machine forbids (e.g. `DRAFT` +
  `PUBLIC`)
- **THEN** the API/UI flags an integrity error and does not treat it as public

### Requirement: Profile, empty states and honest placeholders [PW-06]
The Wall SHALL show the owner's display name and profile (biography, avatar) from
approved fields; missing data SHALL be labelled plainly (e.g. "Biography not
provided yet", monogram placeholder avatar). No people, dates, sources, or
historical claims SHALL be invented.

#### Scenario: Profile fields missing
- **WHEN** the owner has no biography or avatar
- **THEN** the UI shows the labelled empty state and a labelled monogram
  placeholder, with no fabricated content

### Requirement: Preview privacy, no-store and fail-closed [PW-07]
The Wall SHALL be preview-only (`*.workers.dev`, `noindex`) and SHALL serve
private HTML/API/login responses with `Cache-Control: private, no-store`, `Vary:
Cookie`, and `X-Robots-Tag: noindex, nofollow`. Private data SHALL stay out of
static assets, and the Wall SHALL fail closed when auth/DB is unavailable.
Backend auth and Wall paths SHALL require the internal binding secret.

#### Scenario: Backend unavailable
- **WHEN** the backend or database cannot be reached
- **THEN** `/wall` and `/api/wall/*` return a deny/503 response with no shell,
  no private page, and no fallback to cached content

#### Scenario: Direct backend access
- **WHEN** a client calls `editorial-studio-preview` auth/Wall paths directly
  without the internal secret
- **THEN** the request is rejected

#### Scenario: Private response caching
- **WHEN** a browser or shared cache inspects a private response
- **THEN** it carries `Cache-Control: private, no-store` and `Vary: Cookie`

### Requirement: Design system, responsive layout and WCAG 2.2 AA [PW-08]
The Wall and login SHALL reuse the design system: burgundy `#8b071c` as the sole
accent, background-only separation with no borders/dividers, inline CSS,
same-origin media, unchanged logo/menubar/footer, and the mobile burger never
replaced by a CTA. Pages SHALL target WCAG 2.2 AA across desktop, tablet, and
mobile.

#### Scenario: Mobile navigation
- **WHEN** the Wall is viewed at mobile width
- **THEN** the burger menu is present and operable and no CTA replaces it

#### Scenario: Keyboard and reduced motion
- **WHEN** a keyboard-only user navigates the Wall with reduced motion enabled
- **THEN** all controls (tabs, menu, login, logout) are reachable with visible
  focus and animations are reduced/disabled

### Requirement: CPU and cost honesty; paid services gated [PW-09]
CPU cost of login, session verification, Wall HTML, and API SHALL be measured on
the preview build (p50/p95, 10 ms terminations, cold/warm) before any plan
decision. The team SHALL NOT upgrade to Workers Paid or any paid service without
Michael's written approval stating the exact cost; if the Free 10 ms cap blocks
the Wall, work SHALL stop at the paid-service gate.

#### Scenario: Free cap exceeded
- **WHEN** measured CPU exceeds the Workers Free limit in a way that breaks the
  Wall
- **THEN** the coordinator writes the measurement to the gate document, states
  the exact cost (Workers Paid $5/account/month base), and stops

### Requirement: Guardrails and rollback [PW-10]
The change SHALL NOT read/log/commit secrets or connection strings, SHALL NOT
write to the Neon `production` branch, SHALL NOT change DNS, production routes,
repository settings, workflows, or branch protection, SHALL NOT introduce public
registration, a full editor, social features, or auto-publish, and SHALL have a
rollback that disables the Wall to a safe deny and revokes sessions without
destroying data.

#### Scenario: Rollback triggered
- **WHEN** a leak, bypass, or unrecoverable failure is found after merge
- **THEN** `/wall` and `/api/wall/*` are disabled to a safe deny, sessions are
  revoked, and existing data and public routes remain intact

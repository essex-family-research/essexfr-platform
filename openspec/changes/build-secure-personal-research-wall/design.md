# Design — build-secure-personal-research-wall

Status: **DECIDED — auth provider chosen by Michael at 2026-12-25 23:32 MST**
(`DECISION-auth-provider.md`): Better Auth email/password, owner-only, no public
registration, team implements A to Z; owner sets his own password via a secure
one-time setup form; synthetic test accounts only for tests/preview verification;
Workers Paid remains a separate STOP gate. Sections below are updated to the
decision; the options analysis is kept as the gate record.
Inputs: GPT-6 Sol plan (`~/Developer/phase1-2026-12-25/wall/plan.md`), DeepSeek V4
Pro independent cross-check (`.../deepseek-crosscheck.md`, verdict PASS WITH
FIXES: H1, M1–M3, L1–L5 — all applied below), evidence files in
`.../wall/evidence/`, `editorial-studio` main `9c3ba57`, `essexfr-platform` main
`e163592`. Nothing here is implemented or measured unless stated.

## 1. Gate status and what may proceed

- **Auth gate resolved by Michael (2026-12-25 23:32 MST):** Better Auth
  email/password, owner-only in Phase 1 (no public registration). Implementation
  proceeds under that decision; the coordinator does not stop at the auth gate.
- Compatibility spike on preview + Neon **dev** branch first; then implementation,
  QA, PR(s), auto-merge rule (Michael 2026-12-25) as refined in §9.
- Separate STOP gates remain in force: Workers Paid (only if measured CPU requires
  it — $5/account/month), Neon production branch (never touched here),
  DNS/production routes/cutover (never done here), any real blocker.

## 2. Auth options and recommendation

Evidence: `evidence/existing-identity-audit.md`, `evidence/cloudflare-account-inventory.md`,
`evidence/limits-and-costs.md`. Verified vs unverified is marked explicitly.

| Option | Cost | Security / operations | Migration, portability, Phase 3 |
|---|---|---|---|
| **A. Reuse existing identity** (Payload Admin `users` or Google member session in `genealogy-website-v1.0`) | No new licence; integration work on VPS; Workers CPU unmeasured | **Not viable as-is.** Admin cookie is host-only on the VPS site origin (`essexfr.org`, a different registrable domain from `essexfamilyresearch.org`), Node/Next + MongoDB on Hetzner, no OIDC/OAuth authorization-server endpoint. Google member session is a separate 30-day HMAC cookie proving membership, not OWNER. Bridging needs a new token-exchange endpoint on the VPS → extra trust boundary, cross-site cookies, VPS uptime dependency. | Couples the new platform to VPS/MongoDB and an ad-hoc bridge; poor self-host portability. Only the *idea* of Google sign-in is reusable. |
| **B. Better Auth 1.x self-hosted on Workers + Neon** (recommended engine): owner-only; **B1** Google OAuth sign-in via Better Auth (recommended primary if Google Console redirect URIs can be registered); **B2** email+password (scrypt) + passkey/2FA + operator recovery (no Google dependency) | `better-auth` 1.7.32 **MIT**, $0 licence; Neon Free (already approved); Cloudflare Workers Free 10 ms CPU cap **may** block — **unmeasured**; if so, **Workers Paid $5/account/month** base (separate STOP gate). Google OAuth has no provider fee (L1). | Server-side DB sessions (hashed token rows), rotation/refresh, revocation (`revokeSession(s)`), optional signed cookie cache disabled or short so revocation is immediate; DB-stored rate limiting + application lockout; Origin/CSRF checks; `disableSignUp`; owner allowlist; no email/password in `identity.author`. B1 inherits Google MFA/account recovery and stores no local password; B2 needs passkey/2FA and a documented recovery path (email sender or operator reset). Secrets only in Worker secrets (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`); no secrets in repo/logs. | Standard PostgreSQL tables (Kysely + pg/Neon driver), portable to self-host PG18 after rehearsal; auth tables in `identity` if schema qualification works, else dedicated `auth` schema; `identity.author_auth_link` (provider, provider_user_id, author_id) keeps `identity.author` provider-neutral; adding EDITOR/OWNER in Phase 3 is policy/link rows, not a redesign. |
| **C. Google OAuth direct (hand-rolled)** | Google OAuth $0; Workers/Neon CPU unmeasured (same cost class as B) | No password; MFA/recovery via Google; but must hand-implement OAuth state/PKCE, signed session cookie or DB session, rotation/revocation, CSRF, allowlist by verified email + stable subject, recovery. Higher implementation risk than using Better Auth's Google provider. Requires Google Console access for preview + production redirect URIs (**unverified**). | PG linkage by issuer+subject; Google/console dependency; more security maintenance. |
| **D. Cloudflare Access in front** | Zero Trust Free $0, 50-user limit (official pricing page) | Estate already uses Access (email one-time PIN, no IdP configured) on zone hostnames; **does not apply to `*.workers.dev`** (needs an active zone/custom hostname → production/cutover gate). Edge gate only: does not create an application session or per-request API authorization. | No DB coupling; useful later as production defence-in-depth, not a substitute for app auth. |
| **E. Custom TOTP/passkey implementation** | Development/audit cost high; CPU unmeasured | Must get WebAuthn/TOTP, anti-replay, challenge, key handling, recovery, revocation right; not justified for Phase 1. | Credential migration harder; Phase 3 burden. |
| **F. Neon Managed Auth** | Not evaluated | **Excluded** — Michael instructed not to enable it. | Not used. |

### Decision (Michael, 2026-12-25 23:32 MST)

**Better Auth 1.x self-hosted in `editorial-studio` (Workers + Neon), engine B,
email/password, owner-only in Phase 1, no public registration; team implements
A to Z.** Email verification / password reset via Resend **if needed** (existing
essexfr.org Resend DNS records; no new paid service; not assumed available — the
sender is env-configured and operator reset is the documented fallback). Google
OAuth (B1), passkey/2FA, hand-rolled OAuth (C), Access as primary (D), custom
crypto (E), reuse (A) and Neon Managed Auth (F) are not part of Phase 1.

**Owner account (decision):** the real owner account uses Michael's own email;
**Michael sets his password himself later via a secure form** (`/wall/setup` with
a one-time operator-issued claim link). The team must NOT create or set his
password and must NOT use Muse's email as the owner. Synthetic test accounts only
for tests and preview verification.

**Cookie/session contract to verify in the spike (not assumed):** session cookie
`HttpOnly`, `Secure`, `SameSite=Lax` (or `Strict` if the login flow allows),
host-only (`__Host-` prefix if Better Auth supports it with the proxy), `Path=/`,
no `Domain` attribute, `crossSubDomainCookies: false`; Origin check/CSRF token on
every mutation; session token rotated on login/privilege change; revoked on
logout/password change/account lock; cookie cache disabled or ≤ short maxAge so
revocation takes effect immediately; all auth responses `Cache-Control: no-store`.

**Owner-only constraints:** no public sign-up (`disableSignUp` plus no public
registration route), no hardcoded password, no frontend-only guard, no credential
in browser storage, no credential in repo/logs, real session verification on
every request. A single owner is not a reason to weaken auth (Master Directive
8.6). Password policy: Better Auth email/password, minimum 12 characters (max
128), default scrypt hashing; password reset via Resend when `RESEND_API_KEY`
and `AUTH_EMAIL_FROM` are configured, otherwise operator-assisted reset; no
password is ever created, known, or set by the team for the real owner.

## 3. Identity model, migrations and first OWNER

Migrations live in `editorial-studio` (`db/migrations/0005_*` up/down, applied on
the Neon **dev** branch only; production branch untouched; production application
is a separate future gate). `identity.author` stays provider-neutral: **no
email/password/session columns are added to it.**

- Better Auth generates its own tables (`user`, `session`, `account`,
  `verification`, plus plugin tables if enabled). The spike determines whether the
  Kysely/pg adapter can schema-qualify them into `identity`; if not, they live in
  a dedicated **`auth`** schema (never `public`, which is revoked/locked and holds
  the migration ledger). Either way: `REVOKE ALL ... FROM PUBLIC` on every new
  table/function, explicit `app_backend` USAGE/DML, `app_migration` ownership/DDL,
  **no grant to `app_public_read`**, no `ALTER DEFAULT PRIVILEGES`, no extensions.
- Migration-owned link/profile tables (L5 clarified — 0005+ owns these, not the
  Better Auth tables):
  - `identity.author_auth_link(author_id uuid FK → identity.author ON DELETE
    RESTRICT, provider text, provider_user_id text, created_at, UNIQUE(provider,
    provider_user_id), UNIQUE(author_id, provider))`;
  - `identity.author_details(author_id uuid PK/FK → identity.author ON DELETE
    CASCADE, biography text NULL, avatar_media_key text NULL, updated_at)` — 1:1,
    minimal; no social/profile-network fields. Avatar storage/delivery belongs to
    the media/publishing change; until that exists the Wall shows a labelled
    monogram placeholder, never a fake photo or invented biography.
- **First-OWNER bootstrap** (operator command run with the migration/owner role on
  a direct connection, one transaction, idempotent):
  1. read the allowlist identity from env/secret (never committed);
  2. require the auth user to exist through an operator-driven owner invite /
     one-time claim (hash stored, short expiry, single use, removed/disabled after
     claim) or an offline creation path; public sign-up stays disabled;
  3. create exactly one ACTIVE `identity.author` + `author_role` OWNER, the link
     row, and an `audit.event` row (`action = 'owner.provisioned'`,
     `actor_author_id = NULL` because no author exists yet, service identity in
     `metadata`; no email/secret in metadata) (L3);
  4. re-running returns the same mapping; a second OWNER / mismatched identity
     fails closed and requires operator review. Add a defense-in-depth guard
     limiting OWNER to one active author (partial unique index/trigger) or
     explicitly record app-level-only as an accepted limitation.
- Bootstrap operator role is pinned to the owner/migration connection, not
  `app_backend`.
- Every request: author must exist, be `ACTIVE`, have role `OWNER` (for the wall
  until EDITOR semantics exist), and have a matching auth link; otherwise deny.

## 4. Trust boundary and request architecture (preview)

```
browser ── https ──▶ essexfr-platform-preview.<sub>.workers.dev   (first-party origin, noindex)
                       ├─ /wall            Worker-first: session check BEFORE shell/data
                       ├─ /wall/login      server-side POST → backend /api/auth/sign-in/email
                       ├─ /wall/logout     server-side POST → backend /api/auth/sign-out
                       ├─ /wall/setup      one-time owner password form → backend /api/wall/setup
                       ├─ /, /design-system, /health (unchanged; public /api/* → 404)
                       └─ static assets (public/, no private data)
                                              ▼  Service Binding + INTERNAL_BINDING_SECRET
                       editorial-studio-preview.<sub>.workers.dev  (Worker)
                       ├─ direct public access to /api/auth/* and /api/wall/* DENIED without secret
                       ├─ Better Auth handler (/api/auth/*), called only by the platform Worker
                       ├─ Wall read API (/api/wall/me, /api/wall/articles) — owner-scoped SQL
                       └─ /health, / (unchanged)
                                              ▼
                       Neon PostgreSQL (dev branch for this work) — app_backend login role
```

Implementation note: the browser never calls `/api/auth/*` or `/api/wall/*`
directly. The platform Worker calls them server-side through the binding, so
Better Auth's JSON `token` never reaches browser JavaScript; the browser only
receives the host-only `Set-Cookie` relayed from sign-in and uses `/wall*`
forms. This is stricter than exposing an `/api/*` proxy and removes CORS from
the threat model.

Decisions:

- **D1 — Worker-first `/wall`.** The platform Worker calls the backend session
  endpoint through the binding before returning any `/wall` HTML; anonymous
  browser navigation redirects to `/wall/login` (HTML) and API calls get 401 JSON;
  non-OWNER/disabled gets 403; auth/DB error gets 503 deny (fail closed, no shell,
  no private metadata). Deep links and asset fallbacks never expose private data;
  static assets hold no private data.
- **D2 — Same-origin API for a first-party cookie.** Browser only talks to the
  platform origin. `/api/auth/*` and `/api/wall/*` are proxied server-side to the
  backend through a Service Binding; `BETTER_AUTH_URL` is the platform origin
  (per environment) and trusted origins are exact. The proxy forwards only the
  required request headers/body and returns `Set-Cookie` unchanged; it never
  forwards arbitrary client headers.
- **D3 — Binding ingress requires a shared secret (M1).** A Service Binding sends
  no caller identity; direct `editorial-studio-preview` workers.dev requests look
  identical. The platform Worker therefore **sets** `INTERNAL_BINDING_SECRET`
  (its own Worker secret) on every proxied request and **overwrites/never
  forwards** any client-supplied value; the backend rejects any `/api/auth/*` or
  `/api/wall/*` request whose secret does not match (constant-time compare) with
  404/503. Secret rotation is part of the secrets plan. The spike verifies the
  implementation and that no client path can reach or spoof the secret — not
  whether a secret is needed.
- **D4 — Private response policy.** All `/wall*`, `/api/auth/*`, `/api/wall/*`
  responses: `Cache-Control: private, no-store` (no-store on login), `Vary:
  Cookie`, `Pragma: no-cache` if useful, `X-Robots-Tag: noindex, nofollow`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`. Nothing
  private in Cache API/CDN. Public `/` and `/design-system` unchanged.
- **D5 — Mutations.** Session required; exact `Origin`/same-origin check plus
  CSRF token/mechanism matching Better Auth; JSON content type only; method
  checks; no state change on GET; no `author_id` accepted from URL/body — the
  owner is always derived from the session.
- **D6 — Session policy (implemented, accepted deviations noted).** Server-side
  session in PostgreSQL; **12 h lifetime with rolling refresh** (`updateAge`
  30 min: active use extends the session to 12 h from the last refresh);
  `freshAge` 30 min for sensitive operations; **no separate idle cutoff**
  (deferred; would need an explicit `updatedAt` cutoff); token rotation and
  revocation on logout, password/credential change and operator action;
  **DB-backed rate limiting** (5 sign-in attempts / 60 s per IP via
  `cf-connecting-ip`, plus sign-up/reset rules) — **no persistent account-level
  lockout** in Phase 1 (single owner; documented limitation); generic login
  errors (no account enumeration); cookie cache disabled so revocation is
  immediate; cookies/tokens never logged.
- **D7 — Fail closed.** Any backend/DB/auth error → 503 deny; no partial shell,
  no cached private page, no fallback to public projection. `noindex` is not an
  access control.
- **D8 — Preview only.** `wrangler.preview.jsonc` stays `workers_dev` with no
  routes/custom domains; no DNS changes; the `editorial-studio-preview` direct URL
  remains public only for `/health` and its shell; its API paths are secret-gated.

## 5. Data and Wall API

All queries run as `app_backend` with schema-qualified SQL, pooled connection for
requests (no session-level SET), and are **always filtered by
`a.author_id = session.author_id`**. The Wall reads canonical `editorial` rows; it
never infers authorization from `public_read`. `private_notes` is never returned
in list responses or logs. A foreign/unknown `article_id` returns 404 with no
metadata (403 is reserved for role-level denial).

Tabs (defense-in-depth predicates; L2):

| Tab | Predicate on `editorial.article` |
|---|---|
| All | owner's rows, all status/visibility (including ARCHIVED, clearly labelled) |
| Published | `status = 'PUBLISHED' AND visibility = 'PUBLIC'` |
| Private | `visibility = 'PRIVATE' AND status <> 'ARCHIVED'` |
| Drafts | `status = 'DRAFT' AND visibility = 'PRIVATE'` |
| Pending Review | `status = 'PENDING_REVIEW' AND visibility = 'PRIVATE'` |

Rows whose `status × visibility` combination contradicts the state machine
(e.g. `DRAFT + PUBLIC`, `ARCHIVED + PUBLIC`) are reported as an integrity error
and never shown as public. Note that `DRAFT/PENDING_REVIEW ⇒ PRIVATE` is maintained
by the lifecycle functions, not by a cross-column CHECK in the schema; the
predicates above filter defensively and the API flags anomalies.

List fields: `article_id`, `slug`, `title` (of current/approved/latest revision as
defined by the API), `status`, `visibility`, `created_at`, `updated_at`,
`published_at` if present in `publishing.publication` (owner-visible), revision
number, and a derived tab label. Detail (if included) uses a strict field
allowlist and the same owner scoping; `private_notes` excluded by default.

**Publish/revoke boundary (H1 — gate question):** the proposed scope is read-only
status display; `publish_article` / `revoke_article` accept an optional actor UUID
that is only checked for existence, not OWNER, and only `approve_revision`
enforces OWNER in the DB. Any visibility action needs app-level OWNER +
approved-revision enforcement and belongs with `establish-research-publishing-pipeline`.
Michael is asked at the gate whether a minimal OWNER-checked visibility toggle
should be pulled into this change; the default is deferral.

## 6. UI, design system, accessibility

- Reuse `src/design` tokens/components/menu/render/footer; burgundy `#8b071c` is
  the sole accent; background-only separation (no borders/dividers except the
  outlined button/account pill and focus indicators); inline CSS; same-origin
  media; burger menu on mobile is never replaced by a CTA; logo and chrome
  unchanged.
- `/wall/login`, `/wall` with tabs, profile block (display name; biography
  labelled "Biography not provided yet" when empty; avatar monogram placeholder),
  article list rows with clear status/visibility labels, empty states, loading
  states, error states (no stack traces), logout.
- Sample/placeholder content is labelled; never invent people, dates, sources, or
  historical claims.
- WCAG 2.2 AA: semantic landmarks/headings, keyboard operable tabs/menu, visible
  dual focus, contrast ≥ 4.5:1 text, reduced motion respected, 44 px touch targets,
  labels on inputs, no colour-only status.
- `noindex` meta + `X-Robots-Tag`; no Open Graph/canonical on wall/login.
- Performance budgets from the design system remain targets until measured
  (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1, cache-hit TTFB ≤ 200 ms); private
  responses are not cacheable, so cache-hit TTFB does not apply to them.

## 7. Secrets, configuration, operations

- Names only (values never in repo/logs): platform `EDITORIAL_STUDIO` (Service
  Binding), `INTERNAL_BINDING_SECRET`; backend `BETTER_AUTH_SECRET` (≥32 chars,
  high entropy; rotation via `BETTER_AUTH_SECRETS` if supported), `BETTER_AUTH_URL`
  (per-environment platform origin), `DATABASE_URL` (pooled for requests; direct
  for migrations, kept separate), optional Google OAuth client id/secret for B1,
  `INTERNAL_BINDING_SECRET`. `.dev.vars` ignored; preview and production secrets
  separate; no Neon/Cloudflare/GitHub admin credentials in the app or in Muse.
- Neon: dev branch only for schema/data work; production branch never touched;
  no keep-alive/polling; respect ≤70 CU-hours / ≤0.7 GB / ≤3.5 GB egress budgets;
  rate limiting and lockout rows must not grow unbounded (retention/cleanup).
- CPU measurement on the preview build: login, session lookup, `/wall` HTML and
  API; report CPU time p50/p95 and 10 ms termination counts, cold/warm separately;
  wall-clock DB latency is not CPU time. If Free cannot fit → STOP and present
  Workers Paid ($5/account/month) to Michael (separate gate).
- Logging: structured, no cookies/tokens/passwords/emails/private content; audit
  events for login success/failure (rate-limited), logout, provisioning, role
  changes, lockouts.

## 8. Traceability (Requirement → Scenario → Task → Test → Evidence)

| Req | Scenario(s) | Tasks | Tests / checks | Evidence |
|---|---|---|---|---|
| PW-01 owner-only access, no signup | anonymous `/wall`, deep link, API, unknown route; signup attempt | T10, T11, T13, T20 | integration + Playwright anonymous/redirect; signup route absent/403 | request/response captures redacted, test logs, screenshots |
| PW-02 session, cookie, CSRF, rotation, revocation | expired/revoked/rotated session; forged Origin; missing CSRF; lockout; rate limit | T11, T13, T14, T20 | session/cookie unit+integration with clock; cross-origin POST rejected; rate-limit/lockout tests | test outputs, header captures |
| PW-03 first OWNER + schema linkage | idempotent bootstrap; second OWNER denied; mis-linked user denied | T12, T13 | migration up/down on dev branch; bootstrap tx tests; guard test | migration diff, test output, audit row sample (redacted) |
| PW-04 owner isolation (BOLA/IDOR) | foreign `article_id`; forged `author_id`; list isolation | T14, T20 | API scoping tests; SQL inspection; 404 no metadata | test output, code refs |
| PW-05 tabs and status × visibility | each state in the correct tab; anomaly reported; archived only in All | T15, T20 | matrix unit/API tests + visual | test output, screenshots |
| PW-06 profile and empty states | missing biography/avatar labelled; display name shown | T15 | component/render tests, a11y check | screenshots, test output |
| PW-07 preview privacy and fail-closed | direct backend API without secret; auth/DB unavailable; cache headers; deep link; asset fallback | T13, T16, T20 | direct workers.dev probe; simulated failure; header assertions; cache checks | curl/Playwright logs, headers |
| PW-08 design, responsive, WCAG 2.2 AA | desktop/tablet/mobile; keyboard; reduced motion; burger menu; contrast/focus | T17, T21 | Playwright viewports + axe/manual keyboard; Safari CUA if environment allows (gap stated) | screenshots, QA report |
| PW-09 CPU and cost honesty | Free cap assessed on preview; Paid only if approved | T18 | CPU measurements p50/p95, 10 ms errors, cold/warm | measurement file, gate decision |
| PW-10 guardrails and rollback | no secrets/private logs; no prod/DNS/Neon production; rollback to safe deny | T19, T22 | static scans, diff review, rollback drill/plan | scan output, diff, rollback record |

## 9. Workflow v3 execution plan (after the gate)

1. Written gate decision recorded in `DECISION-GATE.md` (provider, owner allowlist
   channel, publish/revoke scope, profile fields, preview exposure, session
   policy, Paid decision if applicable). Also records that Michael's 2026-12-25
   auto-merge rule supersedes AGENTS.md's per-merge approval for Phase 1 work
   only where CI is green and independent QA passes on the exact SHA (any SHA
   change requires re-QA); this written record is required before the team
   self-merges.
2. Spike (T02): Better Auth + Neon dev branch + Service Binding/secret + cookie
   behaviour on preview; record results; if it fails, stop and re-present options.
3. Implementation: up to **4 MiMo V2.6 Flash workers** in separate worktrees
   (auth/backend, DB migration/bootstrap, platform proxy/session gate, Wall UI/
   tests) with disjoint file ownership; **MiMo Pro integrator** merges to one
   branch per repo, max **2 repair rounds**; **GLM-5.3-Flash** independent Code +
   Visual QA on the exact SHA (Playwright desktop/tablet/mobile; CUA Safari if the
   environment allows — otherwise state the gap plainly).
4. ONE PR per repository into the correct main: `essexfr-platform`
   (master OpenSpec + platform wall/UI/proxy/tests/docs) and `editorial-studio`
   (migrations 0005+, auth/backend/API/tests/docs). Commits authored Muse AI, org
   GitHub App installation only. Max **3 CI repair iterations**.
5. Auto-merge only when CI is green and QA PASS applies to the exact QA'd SHA;
   then verify the preview deploy (`/health`, smoke of the change) and write
   `~/Developer/phase1-2026-12-25/progress-build-secure-personal-research-wall.md`
   (PR link, merge commit, CI/QA, preview smoke, tokens per model or unknown,
   unverified items).

## 10. Rollback

- Disable `/wall` and `/api/wall/*` to a safe deny (503/404) and revoke all
  sessions; keep `/`, `/design-system`, `/health` unchanged.
- Revert the platform/backend feature branches and run the 0005+ down migration
  on the dev branch only if needed (additive schema; no existing data destroyed).
- Revoke the internal binding secret and rotate auth secret to invalidate all
  sessions; remove the Google OAuth client/redirect if B1 was used.

# Architecture — EssexFR Research Platform

Master OpenSpec in this repository is the single source of requirements;
this file is a summary that points to the owning change. Backend, schema,
and migrations live in `editorial-studio`.

## Shape (Phase 1)

- `essexfr-platform`: Research Web (public blog + owner-only Personal Wall),
  Master OpenSpec, API contract, acceptance.
- `editorial-studio`: core backend Worker (modular monolith), Publishing
  API, all PostgreSQL schema/migrations.
- Media in R2, split by revocability: public-assets (CDN-cacheable,
  permanently public only) vs private-media (authorized gateway, no public
  URL). No binary media in Postgres.
- Rendering (Phase 1): public blog published articles/listings are
  static-first — prerendered at publish/update time (or an equivalently
  cacheable HTML output) served through the Cloudflare CDN, cache hits never
  waking the database; the owner-only Personal Wall and dynamic/personalized/
  API/search-discovery paths are SSR/API from Postgres as needed, private
  responses `no-store`. How static copies are stored/regenerated (edge cache
  vs snapshot/object storage) is an implementation decision gated by
  benchmark + revocation proof; whichever mechanism is chosen, revocation
  must purge/remove every static copy and fail closed.

## Editorial design system — decided 2026-12-25

The shared visual contract (tokens, components, navigation, showcase) is
recorded in `openspec/changes/establish-editorial-design-system/` (proposal,
design, tasks, `specs/editorial-design-system` — requirements [DS-01]–[DS-21]).
Implementation lives in `src/design/` (`tokens.ts` is the single source of
truth; CSS is generated from it and delivered inline — no external
stylesheet). Burgundy `#8b071c` is the sole accent; sections are separated
by background only, no borders or dividers except the outlined button and
focus indicators; the logo is served verbatim at `/logo-wood.svg` from
`public/` through preview Worker assets with `_headers` cache control.

Preview routes on `essexfr-platform-preview` (preview-only worker — no
production route or custom domain): `/` and `/design-system` render the
design-system showcase as labelled sample content behind `noindex` (meta
robots and `X-Robots-Tag`, no Open Graph or canonical tags); `/health`
returns JSON health; `/logo-wood.svg` serves the verbatim logo asset; any
other path returns 404 JSON. Performance budgets (LCP ≤2.5 s, INP ≤200 ms,
CLS ≤0.1, cache-hit TTFB ≤200 ms) are targets and are **not yet measured**.

## Database topology — decided 2026-12-25

One Neon project in Phase 1 (not three), one PostgreSQL database, schemas
per module: `identity`, `editorial`, `publishing`, `public_read` (projection,
never an authority), `audit` — native FK/JOIN/ACID within one source of
truth, least privilege by schema. Publish/revoke update the projection and an
inert transactional outbox in the same transaction; no queue/dispatcher until
a real consumer exists. The outbox and domain boundaries keep a future split
possible; Phase 1 is a modular monolith — no distributed architecture or
microservices. A module moves to its own Neon project only at measured
thresholds and with Michael's approval — public read model first, in the
recorded scaling order. Public→Private revocation is fail-closed and must
fully handle the database projection, Cloudflare CDN cache, static content,
and media access; private content must not continue from a public copy
(permanently-public media keeps the recall caveat). Backup on Neon Free is
automated encrypted `pg_dump` to private R2 with monthly restore drills — a
backup counts as successful only once restore-verified (Neon Free has no
scheduled backups); usage is captured daily with end-of-period forecast and
70/85/95% alerts (Free has no spending notifications and 1-day monitoring
retention). Both are future implementation: their read-only
`production`-branch access (dump, usage capture) needs Michael's explicit
approval in that change — not granted here. Standard PostgreSQL only, for a
possible self-host exit to Hetzner Docker/Dokploy.

## The existing Neon project (created by Michael)

`essexfr-platform` — Project ID `late-band-72193016`, Organisation ID
`org-broad-bread-41363774`, AWS US West 2 (Oregon), PostgreSQL 18,
PostgreSQL only, Free plan, default branch `production` (usage 0 at
screenshot time). Identifiers for the record, not credentials — connection
strings and secret values are never recorded. Guardrails: this change
touches no Neon resource — no writes, schema changes, or experimental
workloads. Agents never touch the `production` branch (experiments use a
child/dev branch or local PostgreSQL); future production-branch work —
backup dump/usage capture, production benchmark/stress, or anything else —
needs Michael's explicit approval in the implementation change and is not
authorised here. No second project, plan upgrade, Neon Managed Auth, or
additional managed backend service without Michael's explicit approval; no
MCP/API-key connection in this change.

## Budgets (targets — nothing measured yet)

- Resource (planning load ≈2,000 visitors/month; goal Neon $0/month if
  feasible, not at any cost): compute 100 CU-hours/month hard, ≤70 operating;
  storage 1 GB hard, ≤0.7 GB; egress 5 GB/month hard, ≤3.5 GB. Minimum
  compute 0.25 CU with autoscaling only on real need; scale-to-zero and
  pooling preserved; no polling/keep-alive/health checks that keep the
  database awake; background work event-driven and batched; media in R2 with
  structured data/metadata only in PostgreSQL; retention for AI memory/
  embeddings, logs, revisions; local PostgreSQL preferred for dev/CI;
  backup/migrations/maintenance count toward compute and egress.
- Performance: public blog TTFB cache hit ≤200 ms; LCP ≤2.5 s; INP ≤200 ms;
  CLS ≤0.1; DB query p95 warm ≤50 ms; API p95 warm ≤300 ms; public content
  cache hit ≥95%; animations aim 60 FPS. Every result states device, network,
  region, request type, workload; cold and warm reported separately; Core
  Web Vitals at p75 once real-user data exists. AI work is asynchronous with
  backpressure and never holds a DB connection/transaction while waiting.

## Priorities

Conflict order: Security & Privacy > Data Integrity & Consistency >
Reliability & Recoverability > Performance & UX > Maintainability &
Simplicity > Cost Efficiency. Principles: Managed First, Self-hostable by
Design, Modular Monolith First, Single Source of Truth, Event-driven
Architecture, Database Portability, Performance by Design, Security by
Design, Minimal Maintenance, Evidence-based Scaling. The 70% operating
targets and the $0 goal never justify reducing necessary security,
integrity, or performance.

## Roadmap (small)

Phase 1 (this decision plus its gated implementation tasks): the research
database foundation for the public blog and owner-only Personal Wall with
Muse drafting. Later phases — community features, a public-read project
split, Hetzner self-host evaluation — start only from measured need and
Michael's approval, following the recorded scaling order.

Full decision record, rejected alternatives, verified Neon Free limits,
budgets, benchmark method, split thresholds/procedure, backup/DR, scaling
order, self-host exit conditions, and acceptance scenarios:
`openspec/changes/establish-research-database/` (proposal, design, tasks,
specs/research-database).

This file and that change provision and connect nothing — documentation/
OpenSpec only. Implementation remains gated on Michael's approvals; no
database implementation, connection, measurement, backup, or benchmark
exists yet.


## Personal research wall — 2026-12-26 (preview only)

OpenSpec change `build-secure-personal-research-wall` (auth decision by
Michael 2026-12-25 23:32 MST: Better Auth email/password, owner-only, no public
registration). On `essexfr-platform-preview`:

- `/wall` — Worker-first: the Worker verifies the session through the
  `EDITORIAL_STUDIO` Service Binding (`/api/wall/me`) **before** rendering any
  HTML; anonymous → 302 `/wall/login`; non-owner → 403; backend/DB error → 503
  deny (fail closed). Then `/api/wall/articles?tab=…` supplies the tabs (All
  Research, Published, Private, Drafts, Pending Review) and profile. Private
  responses: `Cache-Control: private, no-store`, `Vary: Cookie`,
  `Content-Security-Policy` (inline styles/script only, `frame-ancestors
  'none'`), `X-Robots-Tag: noindex, nofollow`.
- `/wall/login` (GET form, POST server-side sign-in → relays the host-only
  session cookie), `/wall/logout` (POST only → revokes the session),
  `/wall/setup?token=…` (one-time owner password setup form; the owner chooses
  the password — the team never sets it).
- The platform Worker adds `X-Internal-Secret` from its own
  `INTERNAL_BINDING_SECRET` Worker secret to every backend call (never forwards
  a client value); `editorial-studio-preview` rejects `/api/*` without it with
  404, so direct workers.dev calls to the backend API are closed.
- Static assets contain no private data; `noindex` is not treated as access
  control. No production route, custom domain or DNS change exists.
- Browser-facing endpoints for auth stay on the platform origin; the platform
  Worker calls `/api/auth/sign-in/email` and `/api/auth/sign-out` server-side,
  so the session token in Better Auth's JSON response never reaches browser JS.

Auth storage lives in `editorial-studio` (migration 0005): Better Auth tables
in the `identity` schema, `identity.author_auth_link`, `identity.author_details`
(minimal biography/avatar key) and `identity.owner_setup_claim` (hashed
one-time token). Owner bootstrap (`scripts/owner-bootstrap.mjs` in
`editorial-studio`) creates the single OWNER author and prints a one-time
setup link; the real owner account uses Michael's own email and his own
password. Synthetic accounts only for tests/preview verification.


## Research publishing pipeline — 2026-12-26 (preview only)

OpenSpec change `establish-research-publishing-pipeline` (master OpenSpec in
this repository; backend + migration `0006_research_publishing` in
`editorial-studio`). Preview only; `noindex`; Neon dev branch only.

- **Backend (`editorial-studio`)** exposes `/api/research/*` behind the same
  `X-Internal-Secret` binding gate as `/api/wall/*`: owner drafts, append-only
  revisions with optimistic concurrency, submit-review, approve (OWNER; DRAFT
  approval refused), citation public-approval toggles (frozen after approval),
  publish, revoke (publication + `public_read` removed in the same
  transaction), archive, scoped service tokens (hash-only, shown once),
  idempotent external submissions (`draft:create` / `review:submit`; always
  PRIVATE DRAFT; never auto-publish), and an owner-only private R2 media
  gateway (`MEDIA_PRIVATE` → `essexfr-research-private-media`, no public URL).
  Multi-statement flows are single SECURITY DEFINER functions because the
  Neon HTTP driver has no interactive transactions.
- **Frontend (`essexfr-platform-preview`)**: `/wall/articles/new` (minimal
  markdown draft form) and `/wall/articles/:id` owner review page rendered
  server-side through the Service Binding (browser never calls the backend
  directly): safe markdown preview via `src/research/markdown.ts` (escapes all
  text, fixed tag allowlist; raw HTML never echoed), citations, revision
  history, provenance/sources/AI attribution, review history, and
  state-appropriate action forms with same-origin CSRF checks and explicit
  `PUBLISH`/`REVOKE` confirmations. `/wall/media/:id` proxies private media
  for the owning owner only. `POST /api/research/submissions` is the public
  service-to-service ingress for scoped tokens (Muse wiring is change 3).
- Validation is server-side: markdown only (raw HTML rejected), http/https
  URLs only, size/control limits, canonical SHA-256 content hash, stable error
  codes. Private responses remain `Cache-Control: private, no-store`,
  `Vary: Cookie`, `noindex`; CSP script hash unchanged (no new inline scripts).
- Not in this change: public blog SSR/CDN cache + purge, public media gateway,
  Muse credential verification/wiring, R2 public-assets pages — change 3.


## Public research blog — 2026-12-26 (preview only)

OpenSpec change `build-public-research-blog`. Preview only (`noindex`), Neon
dev branch only.

- **Backend (`editorial-studio`)**: `/api/public/articles` (pagination,
  category/tag filter, basic title/excerpt search), `/api/public/articles/:slug`
  (reader payload + citations + taxonomy), `/api/public/categories|tags`, and
  `/api/public/media/:id` (images only, READY media attached to the CURRENT
  public revision, `Cache-Control: no-store`). Public JSON endpoints read only
  `public_read` through `PUBLIC_DATABASE_URL` (login role member of
  `app_public_read`, no fallback; 503 when unset). All `/api/public/*` remain
  behind the platform Service Binding + `X-Internal-Secret`.
- **Frontend (`essexfr-platform-preview`)**: SSR `/blog`, `/blog/category/:slug`,
  `/blog/tag/:slug`, `/blog/:slug`, `/sitemap.xml` (canonical URLs to
  `https://www.essexfamilyresearch.org`), `/robots.txt` (preview disallow) and
  `/media/<uuid>`. Public headers are distinct from private headers
  (`Cache-Control: no-store`, no `private`, no `Vary: Cookie`; CSP with the
  shared menu-script hash and `img-src 'self'`). Public backend calls forward
  no reader cookies. Cards are text-only (no cover projection yet); inline
  article images use the public media gateway.
- **Revocation/caching**: the blog reads the `public_read` projection only, so
  publish/approve-update/revoke change visibility atomically in PostgreSQL.
  Edge/CDN caching (`caches.default`) is **not enabled** in Phase 1 because
  Cloudflare's Cache API purge is per-datacenter; production cutover must prove
  a global purge or per-request revocation gate before static/CDN delivery is
  enabled (see `openspec/changes/build-public-research-blog/design.md` D5).


## Muse research integration fallback — 2026-12-26

OpenSpec change `integrate-muse-research-publishing`. Live Muse end-to-end
integration is **BLOCKED** on capability evidence (Phase 0 B3: no proof Muse
can call HTTPS or hold a scoped credential). Delivered: owner manual import
(`/wall/import` → backend `POST /api/research/import`, owner session + Origin,
issuer `owner-manual-import`, shared submission contract validation/canonical
hash/slug, PRIVATE DRAFT or PENDING_REVIEW, idempotent, never publishes, one
audit event, durable rate limit) and `docs/muse-integration.md` (token
lifecycle, contract, untrusted-source rule, RAG registry public boundary,
rollback). Scoped tokens, idempotency ledger, forced-PRIVATE submission
ingress and audit were delivered in `establish-research-publishing-pipeline`.

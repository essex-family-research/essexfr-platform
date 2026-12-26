# Build public research blog — proposal

Status: implementation in progress on `feat/build-public-research-blog` (preview
only; Neon dev branch only). Change 3a of the locked Phase 1 order
(wall → publishing pipeline → **public blog** + Muse integration → validation).

## Why

The platform now has an owner-only Wall and a publishing pipeline that
maintains the `public_read` projection transactionally on publish/approve-update
and removes it on revoke. Readers still have no public Research Blog at `/blog`.
Phase 1 requires a modern public blog: editorial hero, featured research,
article cards, categories, latest articles, article reader, basic search/topic
filtering, pagination, SEO (canonical, Open Graph, sitemap), responsive layout
and WCAG 2.2 AA — showing **only** published+public content and never drafts,
private or archived articles.

## What changes

- **Backend (`editorial-studio`, PR)** — Public read API `/api/public/*`:
  - `GET /api/public/articles` (pagination, category/tag filter, basic `q`
    search over title/excerpt only, stable `published_at DESC, article_id DESC`).
  - `GET /api/public/articles/:slug` (reader payload + citations ordered by
    `ordinal` + categories/tags).
  - `GET /api/public/categories`, `/api/public/tags` (counts over public
    articles only).
  - Public media gateway `GET/HEAD /api/public/media/:id`: images only
    (JPEG/PNG/WebP), served only when the media object is READY and attached to
    the revision that is **currently public** in `public_read.article`
    (revoke/revision swap removes eligibility immediately); bytes from the
    private R2 bucket (`MEDIA_PRIVATE`); `Cache-Control: no-store`; no public
    R2 URL.
  - Least privilege: public JSON endpoints read only `public_read` through a
    new Worker secret `PUBLIC_DATABASE_URL` (login role member of
    `app_public_read`, no fallback to `DATABASE_URL`); fail closed 503 if
    unset. All `/api/public/*` remain behind the existing `X-Internal-Secret`
    binding gate (only the platform Worker calls them).
  - Public predicate is structural (existence of a `public_read` row); no
    identity/editorial/publishing/audit joins in the public JSON queries.
  - Slug is immutable from creation (no API/DB write path changes it); noted
    for future redirect work.
- **Frontend (`essexfr-platform`, PR)**:
  - `/blog` (editorial hero, featured research, category chips with counts,
    latest grid, search form, pagination), `/blog/category/:slug`,
    `/blog/tag/:slug`, `/blog/:slug` reader (safe markdown via
    `src/research/markdown.ts`, author display name, published/updated dates,
    reading time, citations with safe links, categories/tags, breadcrumb),
    `/sitemap.xml` (canonical production URLs only), `/robots.txt` (preview
    disallow), `/media/<uuid>` public media proxy, blog 404/503 pages.
  - SEO: canonical + Open Graph + Twitter summary pointing at
    `https://www.essexfamilyresearch.org`; preview stays `noindex, nofollow`
    (meta + `X-Robots-Tag`).
  - Public headers are a distinct set (`PUBLIC_BLOG_HEADERS`): `Cache-Control:
    no-store`, no `private`, no `Vary: Cookie`, CSP with inline style + the
    existing menu-script SHA-256 hash, `img-src 'self'`, `form-action 'self'`.
  - **Rendering/caching:** Phase 1 preview serves SSR with `no-store`. Edge/CDN
    caching (`caches.default`) and snapshots are deferred to production cutover
    / change 4, gated on a global revocation proof (Cloudflare Cache API purge
    is per-datacenter; a TTL is not an acceptable private-leak window).
  - Cards are text-only (no cover image projection exists in `public_read`;
    cover projection is a follow-up); inline images in the reader body work via
    the public media gateway.
  - Design system reused (burgundy sole accent, no borders/dividers, inline
    CSS, menubar "Blog" current, footer, mobile burger, WCAG 2.2 AA target).
- **OpenSpec change files** in this repository (PB-01..PB-09).

## Out of scope

Muse integration (sibling change `integrate-muse-research-publishing`), CDN
cache / snapshots (gated), cover-image projection, advanced search, comments/
social, production cutover/DNS, paid services, new R2 buckets.

## Resources and gates

- New Worker secret `PUBLIC_DATABASE_URL` on editorial-studio-preview only,
  using a new login role `essexfr_public_preview` (member of `app_public_read`,
  created on the dev branch connection; verified it cannot read
  identity/editorial/publishing/audit — 42501).
- No new buckets (uses existing `essexfr-research-private-media`), no paid
  service, no DNS/production changes, production branch untouched.

## Evidence

`~/Developer/phase1-2026-12-25/progress-build-public-research-blog.md` and
`~/Developer/phase1-2026-12-25/blog/evidence/`.

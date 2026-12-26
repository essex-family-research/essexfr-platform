# Design — build-public-research-blog

Status: implemented on feature branches (preview + dev branch). Inputs: GPT-6
Sol plan (`blog/plan.md`), DeepSeek V4 Pro cross-check
(`blog/deepseek-crosscheck.md`, **PASS WITH FIXES** — F1–F10 applied below).

## 1. Decisions

| # | Decision |
|---|---|
| D1 | **Public read API reads only `public_read`** through `PUBLIC_DATABASE_URL` (login role `essexfr_public_preview`, member of `app_public_read`; verified 42501 on identity/editorial/publishing/audit). No fallback to `DATABASE_URL`; unset secret → 503. All `/api/public/*` stay behind `X-Internal-Secret` (platform Worker only). |
| D2 | **Public predicate = existence of a `public_read` row.** List/detail/taxonomy/media-eligibility never join identity/editorial/publishing for the JSON API. `publish_article`, `approve_revision` (when PUBLIC) and `revoke_article` maintain the projection in the same transaction. |
| D3 | **Search/filter bounds:** `q` trimmed ≤100 chars, matched with `ILIKE` only on title and COALESCE(excerpt,'') with wildcard escaping; category/tag slugs validated (`^[a-z0-9]+(-[a-z0-9]+)*$`); `limit` 1–24 (default 12); stable order `published_at DESC, article_id DESC`; unknown slugs return empty lists, malformed params 422; unknown article slug 404. |
| D4 | **Public media gateway (F9):** images only (`image/jpeg|png|webp`), media `READY`, attached to the revision that is currently public (`public_read.article.revision_id = revision_media.revision_id`); bytes from `MEDIA_PRIVATE`; `Cache-Control: no-store`, `Pragma: no-cache`, noindex, `Content-Disposition: inline`; no public R2 URL; revoke/revision-swap removes eligibility immediately (tested). Uses runtime `DATABASE_URL` only in this handler. |
| D5 | **Rendering = SSR `no-store` in Phase 1 (F1).** Cloudflare `caches.default.delete` is per-datacenter, so an in-handler purge cannot guarantee global revocation on `workers.dev`; a TTL is not an acceptable leak window. Preview therefore serves public HTML/sitemap with `Cache-Control: no-store`. Edge/CDN caching + purge (production zone Cache Purge API) or a per-request revocation epoch (e.g. Durable Object) are **deferred to production cutover / change 4**, gated on a revocation proof; no cache keys, TTL or purge logic are shipped now. This follows the merged architecture ("static-first … gated by benchmark + revocation proof") and the priority order Security & Privacy first. |
| D6 | **Cards are text-only (F2).** `public_read` has no cover/media column and public role cannot read `editorial.revision_media`; no cover projection in Phase 1. Inline images in the reader body work via `/media/<uuid>` (the only image shape `safeImageUrl` allows). Cover projection is a follow-up migration. |
| D7 | **Distinct public headers (F3):** `PUBLIC_BLOG_HEADERS` = `Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow` (preview), `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, CSP `default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-LuVRGmJs5/sUJqUt/rgc0ypG8BOORAkgtJ1VCzMgi28='; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`. No `private`, no `Vary: Cookie`. Backend internal JSON/media responses use `Referrer-Policy: no-referrer` (internal binding only) — a harmless difference from the public HTML pages' `same-origin`. The pre-existing design-system `.btn` relies on the UA default border reset in the showcase; a `.btn { border: 0 }` cleanup is optional design-system follow-up (not introduced here). |
| D8 | **Public backend calls never forward reader credentials (F5):** the blog client sends only `X-Internal-Secret` + `Accept` through the Service Binding — no cookie/origin/authorization. |
| D9 | **SEO/preview:** canonical + Open Graph + Twitter summary point at `https://www.essexfamilyresearch.org` (Master Directive §8.3); preview pages carry `noindex, nofollow` meta + `X-Robots-Tag`; sitemap lists canonical URLs for `/blog`, categories/tags with public articles, and public articles only; `/robots.txt` disallows crawling on preview. Tag/category pages (page 1, no search) are self-canonical to their `/blog/tag/<slug>` / `/blog/category/<slug>` path; filtered/paginated views canonicalise to `/blog`. The shared design-system menubar keeps its existing absolute `https://essexfr.org/blog` destination until production cutover confirms both hosts; it does not point at the preview host. No invented people/dates/sources. |
| D10 | **Slug immutability (F6):** no API/DB path updates `editorial.article.slug` (`app_backend` has no UPDATE grant; `add_article_revision` takes no slug); documented for future redirect work. |
| D11 | **Routes:** `/blog`, `/blog/category/:slug`, `/blog/tag/:slug`, `/blog/:slug` (category/tag parsed before article slug), `/sitemap.xml`, `/robots.txt`, `/media/<uuid>`. Existing `/`, `/design-system`, `/health`, `/wall*`, `/api/research/submissions` unchanged. |

## 2. API contract (backend, JSON `no-store`, behind internal secret)

- `GET /api/public/articles?page=&limit=&category=&tag=&q=` →
  `{data:{articles:[{articleId,slug,title,excerpt,authorDisplayName,publishedAt,updatedAt,version,categories,tags}],pagination:{page,limit,total,totalPages,hasNext,hasPrev},filters:{category,tag,q}}}`.
- `GET /api/public/articles/:slug` →
  `{data:{article:{articleId,slug,title,excerpt,bodyMarkdown,authorDisplayName,revisionId,publishedAt,updatedAt,version},citations:[{citationId,sourceTitle,sourceUrl,locator,ordinal}],categories,tags}}`; unknown/private → 404.
- `GET /api/public/categories|tags` → `{data:{categories|tags:[{id,slug,name,articleCount}]}}` (public counts only).
- `GET|HEAD /api/public/media/:id` → bytes or 404/503 (gateway rules D4).

## 3. Platform routes and rendering

- `/blog` renders hero, search form (`GET /blog?q=`), category chips (with
  counts), Featured research (first article only on unfiltered page 1) and
  Latest research grid; pagination preserves category/tag/q; honest empty state.
- `/blog/category/:slug` and `/blog/tag/:slug` reuse the listing with active
  chip / tag name and canonical path.
- `/blog/:slug` renders breadcrumb, kicker, title, author display name,
  published/updated dates, reading time (≈200 words/min, min 1), taxonomy
  chips, safe markdown body, ordered "Sources" list (safe links), back link.
- `/sitemap.xml` canonical production URLs only; `/robots.txt` preview
  disallow; `/media/<uuid>` proxies the public media gateway with no-store.
- Any backend failure → 503 error page (no stale/private data); unknown slug →
  404 page.

## 4. Traceability (Requirement → Scenario → Task → Test → Evidence)

| Req | Scenario(s) | Tasks | Tests | Evidence |
|---|---|---|---|---|
| PB-01 public-only projection/API | private/draft/pending/archived absent from list/detail/taxonomy/media; revoke removes immediately | T10,T11,T12 | `tests/database/public-api.test.ts` (public API integration), platform blog tests | `blog/evidence/db-tests-blog.log` |
| PB-02 least-privilege runtime | public JSON reads via app_public_read DSN; unset → 503; cannot read other schemas | T10,T11 | `public-api.test.ts` (503 fail-closed), role probe in progress evidence | `blog/evidence/role-probe.log` |
| PB-03 public media state gate | image on current public revision served no-store; after revoke/revision swap 404; non-image/private 404 | T12 | `public-api.test.ts` (media before/after revoke), platform media proxy tests | logs |
| PB-04 listing/filter/search/pagination | category/tag filter, q title/excerpt only, wildcard escaped, stable pagination | T11,T13 | `public-api.test.ts`, `blog.test.ts` (params/links/empty) | logs |
| PB-05 reader/safe render | markdown escaped, links sanitized, citations, reading time, unknown slug 404 | T13,T14 | `blog.test.ts` (reader XSS/SEO/404), markdown corpus | logs |
| PB-06 SEO/canonical/OG/sitemap/noindex | canonical+OG production URLs; preview noindex; sitemap public only; robots disallow | T14,T15 | `blog.test.ts` (SEO, sitemap, robots) | logs |
| PB-07 cache-hit/revocation | Phase 1 SSR `no-store`, no shared/private cache; CDN caching gated | T16 | `blog.test.ts` (`cache-control: no-store`, no `Vary: Cookie`) | design D5, progress |
| PB-08 a11y/design/regression | design system reuse, responsive, WCAG 2.2 AA, existing routes unchanged | T17,T18 | design tests + Playwright desktop/tablet/mobile + regression (103 platform) | `blog/evidence/visual/` |
| PB-09 guardrails/rollback | no secrets/prod/DNS/paid; scoped route rollback | T19,T22 | static/guardrail scans, rollback plan | progress |

## 5. Rollback

Remove `/blog*`, `/sitemap.xml`, `/robots.txt`, `/media/<uuid>` routes from the
platform Worker and disable `/api/public/*` (and unset `PUBLIC_DATABASE_URL`).
Existing site, Wall, publishing data and the database are untouched; private
content remains private because it is never in `public_read`.

## 6. Unverified / deferred (plainly)

- CDN/edge caching and static-first delivery: deferred to production cutover /
  change 4 pending a global revocation proof (no cache is shipped; preview is
  `no-store` SSR).
- Cover images on cards: no public cover projection yet (cards are text-only;
  inline images in article bodies use the public media gateway).
- Performance numbers (LCP/INP/CLS/TTFB) are targets measured in change 4.
- CUA Safari not run (screen locked in this environment); Playwright only.
- Sitemap `lastmod` uses projection `updated_at`; no change-frequency/priority
  hints invented.

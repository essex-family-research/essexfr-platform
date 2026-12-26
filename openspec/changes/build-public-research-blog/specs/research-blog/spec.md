# Research blog

## ADDED Requirements

### Requirement: Public pages and API show only published public articles [PB-01]
The blog and its public API SHALL read only the `public_read` projection; drafts, pending-review, approved-private, revoked and archived articles SHALL NOT appear in article lists, article pages, category/tag counts, feeds, sitemap or social metadata. Revocation SHALL remove the article from every public surface immediately.

#### Scenario: Private and draft articles stay hidden
- **WHEN** a draft, pending-review, approved-private or archived article exists alongside a published public article
- **THEN** only the published public article appears in the listing, article pages, taxonomy counts, sitemap and Open Graph URLs

#### Scenario: Revoked article disappears
- **WHEN** a public article is revoked
- **THEN** its article page returns 404, it leaves the listing and counts, and its public media stops being served

### Requirement: Least-privilege public read store [PB-02]
Public list, detail and taxonomy endpoints SHALL read through a dedicated `app_public_read` login (`PUBLIC_DATABASE_URL`) that cannot access identity, editorial, publishing or audit schemas; when that secret is missing the API SHALL fail closed with 503 and SHALL NOT fall back to the runtime database role.

#### Scenario: Public secret missing
- **WHEN** `PUBLIC_DATABASE_URL` is not configured
- **THEN** public article endpoints return 503 and serve no data

### Requirement: Public media gateway serves current public images only [PB-03]
Public media SHALL be served only for READY images attached to the revision that is currently public in `public_read.article`; responses SHALL use `Cache-Control: no-store` and never expose a public bucket URL. Non-images, unreferenced media, private-revision media and media of revoked or replaced revisions SHALL return 404.

#### Scenario: Image after revocation or revision swap
- **WHEN** the article is revoked or the public revision no longer references the media
- **THEN** the public media endpoint returns 404

### Requirement: Listing with category, tag, search and pagination [PB-04]
`/blog` and the public list API SHALL support pagination (bounded page size, stable order by publication date then id), category and tag filters by validated slug, and basic search `q` over title and excerpt only with wildcard characters escaped.

#### Scenario: Search matches only title and excerpt
- **WHEN** a reader searches for a word that appears only in an article body
- **THEN** that article is not returned

#### Scenario: Pagination is stable
- **WHEN** a reader moves from page 1 to page 2 with a page size of 1
- **THEN** two different articles are returned and navigation links preserve active filters

### Requirement: Article reader renders safe markdown and citations [PB-05]
The article page SHALL render the body with the shared safe markdown renderer (all text escaped, fixed tag allowlist, http(s) links only, same-origin `/media/<uuid>` images only), display author display name, published/updated dates, estimated reading time, categories/tags and approved citations in ordinal order. Unknown or non-public slugs SHALL return 404.

#### Scenario: Raw HTML in stored content
- **WHEN** an article body contains literal script or HTML markup
- **THEN** it is rendered as escaped text and no executable markup is emitted

### Requirement: SEO, canonical URLs, sitemap and preview noindex [PB-06]
Pages SHALL emit title, description, canonical and Open Graph/Twitter tags pointing at `https://www.essexfamilyresearch.org`; the preview SHALL remain `noindex, nofollow` via meta and `X-Robots-Tag`. The sitemap SHALL list only canonical URLs of public pages, categories/tags with public articles and public articles, with XML escaping.

#### Scenario: Preview page metadata
- **WHEN** a reader loads any blog page on the preview host
- **THEN** the page carries `noindex, nofollow`, its canonical and OG URLs use the production origin, and no preview host appears

### Requirement: Public rendering is fail-closed and uncached in Phase 1 [PB-07]
Phase 1 public HTML and API responses SHALL be served with `Cache-Control: no-store` and distinct public headers (no `private`, no `Vary: Cookie`). Edge or CDN caching SHALL NOT be enabled until a global revocation mechanism is proven; backend failure SHALL return a 503 page without stale or private data.

#### Scenario: Backend unavailable
- **WHEN** the public read API cannot be reached
- **THEN** the blog returns a 503 error page with `Cache-Control: no-store`

#### Scenario: No reader credentials leak to the backend
- **WHEN** a reader with a session cookie visits the blog
- **THEN** public backend calls carry no cookie or authorization header

### Requirement: Design system, responsive layout and accessibility [PB-08]
The blog SHALL reuse the editorial design system: burgundy sole accent, background-only separation without borders or dividers, inline CSS, unchanged logo/menubar/footer, mobile burger menu, semantic headings, breadcrumb, visible focus, labelled controls, 44 px targets and reduced motion, targeting WCAG 2.2 AA on desktop, tablet and mobile.

#### Scenario: Mobile navigation and article reading
- **WHEN** the blog is viewed at mobile width
- **THEN** the burger menu is present with all seven destinations and article content does not overflow horizontally

### Requirement: Guardrails and scoped rollback [PB-09]
The change SHALL NOT expose secrets, touch the Neon production branch, change DNS or production routes, add paid services or new buckets, or show invented people, dates or sources. Rollback SHALL remove the scoped blog/media routes and disable the public API without deleting data.

#### Scenario: Rollback triggered
- **WHEN** a leak or defect is found after merge
- **THEN** the `/blog*`, sitemap, robots and public media routes are removed and `/api/public/*` disabled while Wall and publishing data remain intact

# v50 public discovery and owner library

## ADDED Requirements

### Requirement: Public Discover API reads only the public projection [V502-R1]
`GET /api/public/discover` SHALL run as `app_public_read` and read `public_read.*` only. It SHALL accept `q` (≤100 chars, control characters rejected), `kind` in SURNAME/PARISH/RECORD_TYPE/PERIOD/THEME, `facet` slug (only with `kind`), `sort=newest` only, opaque `cursor` and `limit` (default 20, max 24), and return `{items, nextCursor}` with text, cover id, author name/initials and facets only — no counts, no body, no author id.

#### Scenario: Valid search and facet composition
- **WHEN** a client requests `q`, `kind`, `facet`, `sort=newest`, `cursor` and `limit` together
- **THEN** the response contains only articles matching every supplied filter, ordered `(published_at DESC, article_id DESC)`, with `{items, nextCursor}` and no field from outside `public_read`

#### Scenario: Malformed parameters are rejected
- **WHEN** `q` exceeds 100 characters or contains control characters, `limit` is non-numeric, `kind` is not one of the five kinds, `facet` is given without `kind`, or `sort` is anything other than `newest`
- **THEN** the API answers 422 `{error:{code:"invalid_input",message}}` and runs no query

#### Scenario: Unknown facet yields an empty real result
- **WHEN** `kind` and a well-formed `facet` slug that exists in no public facet are supplied
- **THEN** the API answers 200 with `items: []` and `nextCursor: null`

#### Scenario: No relevance ranking
- **WHEN** `q` is supplied
- **THEN** the full-text predicate is a filter only and the order remains newest first

### Requirement: Cursor pagination is opaque, filter-bound and tie-safe [V502-R2]
Cursors SHALL be opaque base64url JSON binding an endpoint, the normalised filter hash and an expiry; keyset pagination SHALL use the full tuple ending in `article_id`. A cursor minted for one filter set SHALL be rejected with 400 `invalid_cursor` under another; the cursor is an opaque position token (not tamper-proof — no access is granted), and ties at page boundaries SHALL never duplicate or skip rows.

#### Scenario: Filter-set mismatch
- **WHEN** a cursor minted for `q=wood` or `kind=SURNAME` is replayed with a different `q`, `kind`, `facet`, `sort` or endpoint
- **THEN** the API answers 400 `{error:{code:"invalid_cursor",message}}`

#### Scenario: Malformed or expired cursor
- **WHEN** the cursor is not base64url JSON, has an unknown version, is expired or misses key components
- **THEN** the API answers 400 `invalid_cursor`

#### Scenario: Ties at page boundaries
- **WHEN** many public articles share the same `published_at` (or owner rows share `updated_at`, or titles share the same `lower(title)`)
- **THEN** walking every page by `nextCursor` returns each row exactly once in the declared total order

### Requirement: Public article detail and facet vocabulary are extended [V502-R3]
`GET /api/public/articles/:slug` SHALL keep every existing field and add `facets[]`, `coverMediaId` (nullable) and `author {displayName, initials}`. `GET /api/public/facets?kind=` SHALL list the public facet vocabulary with article counts over public articles only. Revoked or unknown slugs SHALL answer 404.

#### Scenario: Extended detail
- **WHEN** a published public article with facets and a cover is requested by slug
- **THEN** the response includes `facets`, `coverMediaId` and `author` alongside the existing article, citation, category and tag data

#### Scenario: Revoked article detail
- **WHEN** the article has been revoked
- **THEN** the detail answers 404 and no facet, cover id or author data is returned

#### Scenario: Facet counts over public articles only
- **WHEN** `GET /api/public/facets?kind=THEME` is requested while a private draft also carries a THEME facet
- **THEN** the draft's facet use is never counted and an invalid `kind` answers 422

### Requirement: Structured facets and cover project in the same transaction [V502-R4]
`editorial.facet` (kinds SURNAME, PARISH, RECORD_TYPE, PERIOD, THEME; `(kind, slug)` unique) and `editorial.article_facet` SHALL exist with `create_facet` (OWNER/EDITOR only) and internal `_set_facets` (ACTIVE facets only, frozen while PUBLIC). Draft, revision and submission functions SHALL accept facets; `_apply_public_change` SHALL project facets and `cover_media_id`; drift (`publishing._article_drift`) SHALL compare both; revoke SHALL remove article and facets in the same transaction.

#### Scenario: Facet validation and authorisation
- **WHEN** a non-owner/editor calls `create_facet`, or a draft names an unknown or retired facet
- **THEN** `ACTOR_NOT_AUTHORIZED` (42501) or `INVALID_FACETS` (22023) is raised and nothing is written

#### Scenario: Facets freeze while public
- **WHEN** a revision or direct call tries to change the facet set of a PUBLIC article
- **THEN** `FACETS_OF_PUBLIC_ARTICLE_IMMUTABLE` (55000) is raised and the set is unchanged

#### Scenario: Publish projects facets and cover
- **WHEN** an approved article with facets and a READY image cover is published (or approved while public)
- **THEN** `public_read.article_facet`, `public_read.facet` and `public_read.article.cover_media_id` reflect the canonical state in the same transaction and `projection_drift()` is empty

#### Scenario: Cover requires a READY image cover on the projected revision
- **WHEN** the projected revision has no cover, or the cover media is not READY or not an image
- **THEN** `public_read.article.cover_media_id` is NULL

#### Scenario: Revoke removes article and facets atomically
- **WHEN** `revoke_article` commits
- **THEN** the article disappears from `public_read.article`, `public_read.article_facet` and the list, search, facet counts, detail and sitemap, orphan `public_read.facet` rows are deleted, and `projection_drift()` is empty

#### Scenario: Drift detects cover and facet tampering
- **WHEN** a projected cover id, facet link or facet label is altered, or a facet link is added or removed directly
- **THEN** `_article_drift` reports `cover_drift`, `facet_drift` or `facet_content_drift` for that article and a repair publish returns the drift to empty

### Requirement: Grants and static guarantees for migration 0007 [V502-R5]
`app_public_read` SHALL get SELECT only on the new `public_read` tables and never on `editorial.facet`/`editorial.article_facet`; `app_backend` SHALL get only the stated SELECT/EXECUTE grants; `app_backup` SHALL get SELECT; `PUBLIC` SHALL be revoked on every new object/function; no `CREATE EXTENSION`; FTS SHALL use the built-in `to_tsvector('english'::regconfig, …)` expression index; static guards SHALL pin 0007.

#### Scenario: Public role isolation
- **WHEN** `app_public_read` tries to read `editorial.facet`, `editorial.article_facet`, `editorial.article` or write any table
- **THEN** PostgreSQL denies the statement (42501)

#### Scenario: Static guard update
- **WHEN** the static test suite runs without a database
- **THEN** `EXPECTED_VERSIONS` ends at `0007`, the new tables and functions are required, no `CREATE EXTENSION` and every SECURITY DEFINER function pins an empty `search_path`

### Requirement: Discover feed at /community is image-led and real [V502-R6]
`/community` SHALL render the public Discover feed: search input (Enter and a Search button), chips Latest / Surnames / Parishes / Documents / Themes (menu of real THEME facets), sort Newest only, a grid/list toggle, and result cards showing a real cover via `/media/:id` or a design-system fallback treatment, Public badge, non-clickable author name + initials, title link, excerpt and facet labels, with a real inline empty state. No counts or social proof SHALL appear.

#### Scenario: Cards use real data only
- **WHEN** the feed renders items from `/api/public/discover`
- **THEN** each card shows the cover `<img src="/media/<coverMediaId>">` only when a cover id is present, otherwise the token-styled fallback tile, and never a stock image, data URL, fabricated count, heart, comment or bookmark

#### Scenario: Empty state is inline
- **WHEN** the API returns no items for the current search or filter
- **THEN** the page shows an inline empty state with a working reset link and no fake cards

#### Scenario: Backend failure keeps the page honest
- **WHEN** `/api/public/discover` fails or the binding is not configured
- **THEN** the page answers 503 with an error state in the shell and no cards or invented data

#### Scenario: Author identity rule (D9 / V50-03 boundary)
- **WHEN** a card shows the author
- **THEN** the name is plain text with initials and is not a link, and no author id is exposed

### Requirement: Discover client behaviour is accessible progressive enhancement [V502-R7]
The Discover script SHALL debounce typing by 250 ms, submit on Enter and the Search button, abort superseded requests with `AbortController`, fetch only the platform discover proxy, build DOM with safe APIs (no `innerHTML`, `eval`), use no polling/`setInterval`, keep the grid/list preference in `localStorage` only, and keep the page fully usable without JavaScript.

#### Scenario: Debounce and abort
- **WHEN** a reader types quickly
- **THEN** one request is issued 250 ms after the last keystroke and any earlier in-flight request is aborted

#### Scenario: No-JS fallback
- **WHEN** JavaScript is disabled
- **THEN** the GET form, chip links and next-page link still search, filter and paginate through server rendering

#### Scenario: Script hygiene
- **WHEN** the discover script is inspected
- **THEN** it contains no `innerHTML`, `eval`, `setInterval`, `XMLHttpRequest` or hash routing, and its only timeout is the 250 ms debounce

### Requirement: Platform JSON proxy for public discovery [V502-R8]
The platform Worker SHALL expose `GET|HEAD /api/public/discover` and `/api/public/facets` (v50 + discovery flag on) as a binding call that forwards only allowlisted query parameters, no cookie/origin/authorization, with `Cache-Control: no-store`, noindex headers, pass-through of 200/400/422/404, 405 for other methods and 503 when the backend is unavailable or unconfigured.

#### Scenario: Proxy strips credentials
- **WHEN** a request with a session cookie or Authorization header hits the proxy
- **THEN** the backend call carries the internal secret and allowlisted query only — no cookie, origin or authorization

#### Scenario: Flag off or legacy
- **WHEN** `V50_DISCOVERY` is off or `V50_SHELL` is off
- **THEN** both proxy paths answer 404 JSON and no backend call is made

### Requirement: Owner library API is owner-scoped with real counts and cursors [V502-R9]
`GET /api/wall/articles?tab=&cursor=&limit=&sort=` SHALL be owner-scoped, keep the existing response when no cursor/limit is given, and add `nextCursor`, `excerpt`, `coverMediaId` and `pendingRevisionNo`; `sort=updated` orders by `(updated_at DESC, article_id DESC)` and `sort=title` by `(lower(title), article_id)`. `GET /api/wall/summary` SHALL return the owner's real counts. Foreign ids SHALL answer 404.

#### Scenario: Owner scoping
- **WHEN** owner B lists or summarises while owner A has articles
- **THEN** no row, count or facet of owner A appears, and a guessed foreign article id answers 404

#### Scenario: Cursor orders and ties
- **WHEN** an owner pages through a tab with `sort=updated` or `sort=title` and rows tie on the sort key
- **THEN** each article appears exactly once across pages and `nextCursor` is null on the last page

#### Scenario: Summary equals real counts
- **WHEN** `/api/wall/summary` is requested
- **THEN** `all`, `published`, `private`, `drafts`, `pending` and `integrityErrors` equal the SQL counts for that owner and no `documents` count is fabricated

### Requirement: Owner My research dashboard at /wall [V502-R10]
With discovery on, `/wall` SHALL render the owner "My research" dashboard: tabs All Research / Published / Private / Drafts (+ existing Pending Review) with real counts, stat tiles from `/api/wall/summary`, recent research cards with Open and Edit links, "View all" cursor list ordered by title, "Write research" → `/wall/articles/new`, and real empty and error states. MY-05 and MY-10 SHALL stay hidden until V50-13.

#### Scenario: Dashboard content
- **WHEN** the owner opens `/wall`
- **THEN** the page shows real stat tiles (Total research, Published, Private, Drafts), the tabs with counts, up to four recent cards with cover or fallback, badges, title, excerpt, Open `/wall/articles/:id` and Edit `/wall/articles/:id#add-revision` links, no Documents tab/tile, and no hearts/comments/bookmarks

#### Scenario: View all cursor list
- **WHEN** the owner follows "View all"
- **THEN** the page lists the tab ordered by title A–Z using the backend cursor with a working Next page link and no offset pagination

#### Scenario: Empty and error states
- **WHEN** the tab has no rows, or `/api/wall/summary` / `/api/wall/articles` fails
- **THEN** the page shows the real empty state or a 503 error page respectively, never fabricated numbers

### Requirement: Rollback flags and reversible migration [V502-R11]
`V50_DISCOVERY` (plain var, preview `"on"`, off/false/0 disables) SHALL disable the discover/facets APIs on both Workers and render the V50-01 `/community` view and V50-01 `/wall` page; `/blog*` and auth SHALL be unaffected. `V50_SHELL` off SHALL keep Phase 1 golden outputs byte-identical. `0007.down.sql` SHALL restore the Phase 1 schema and functions before content uses facets.

#### Scenario: Discovery flag off
- **WHEN** `V50_DISCOVERY` is off
- **THEN** `/community` matches the V50-01 hero/live-links view, `/wall` matches the V50-01 tabs+list page, `/api/public/discover` and `/api/public/facets` answer 404 and `/blog*` is unchanged

#### Scenario: Shell flag off
- **WHEN** `V50_SHELL` is off
- **THEN** all V50-01 golden route outputs and the Phase 1 wall legacy bodies stay byte-identical

#### Scenario: Down then up on dev
- **WHEN** `0007.down.sql` then `0007.up.sql` run on the dev branch before facets are used
- **THEN** the schema and function signatures return to the Phase 1 state and back, with the full DB suite green

### Requirement: Privacy, D9 and no-mock guarantees hold [V502-R12]
Private drafts and revoked articles SHALL be absent from every public response (discover list, search, facet counts, detail, media gateway, sitemap). Cards SHALL show no comment or appreciation counts and no social proof; author names SHALL not link anywhere; SSR SHALL stay `no-store` with no CDN caching; no mock people, counts, stats, seed arrays or placeholder images SHALL ship.

#### Scenario: Private and revoked articles never leak
- **WHEN** a private draft carries the same words and facets as a search, and after a published article is revoked
- **THEN** neither appears in any public API or page response and the revoked media answers 404

#### Scenario: Injection attempts are inert
- **WHEN** `q` or facet parameters contain quotes, SQL fragments, HTML or search operators
- **THEN** the endpoints answer safely (200 with real empty/limited result or 422) with parameterised SQL and escaped HTML, never 500 or leaked SQL

#### Scenario: Bundle grep
- **WHEN** all non-test sources and the built bundle are scanned
- **THEN** none contains mock names, mock titles, mock counts, stock image URLs, data-URL images or fake stats

### Requirement: Design-system conformance [V502-R13]
The Discover page and dashboard SHALL use burgundy `#8b071c` as sole accent, tokens only (no colour literals in new CSS), a white background on `/community` with no cream/yellow band, no border or divider lines, larger readable type, Lucide-style SVG icons only, reduced-motion safety, WCAG 2.2 AA and full keyboard operation. No red eyebrow/kicker text SHALL appear on the Community page or the dashboard.

#### Scenario: No eyebrow and white background
- **WHEN** `/community` renders
- **THEN** the page contains no `kicker` element or uppercase red eyebrow, its section backgrounds are not the cream token, and no element draws a border/divider line

#### Scenario: CSS hygiene and icons
- **WHEN** the new CSS constants and rendered pages are inspected
- **THEN** they contain no hex/rgb/hsl literals, only `border: 0` resets where needed, and every icon is an inline `viewBox="0 0 24 24"` aria-hidden stroke SVG

### Requirement: Performance budgets are measured on the dev corpus [V502-R14]
`EXPLAIN (ANALYZE, BUFFERS)` on a representative dev-branch corpus SHALL show `idx_public_read_article_fts`, `idx_public_read_article_newest` and `idx_public_read_article_facet_facet` in use; DB p95 warm ≤ 50 ms and API p95 warm ≤ 300 ms; Discover lab LCP ≤ 2.5 s, INP ≤ 200 ms and CLS ≤ 0.1 on the stated device/network.

#### Scenario: Index use
- **WHEN** the search, newest and facet queries run with `EXPLAIN (ANALYZE, BUFFERS)` after `ANALYZE`
- **THEN** each plan names its pinned index and no sequential scan on `public_read.article` is used for a selective query

#### Scenario: Budgets recorded
- **WHEN** benchmarks complete
- **THEN** DB warm p95, API warm p95 and lab CWV are recorded with environment, corpus size and method in the evidence packet

### Requirement: Verification is automated and evidenced [V502-R15]
Unit, database, Playwright (1440/834/390, axe, keyboard, reduced motion), security and benchmark evidence SHALL be produced; independent QA SHALL review the exact head SHA of both repos.

#### Scenario: Test gate before merge
- **WHEN** the feature branches are ready for merge
- **THEN** typecheck, unit/static tests, DB tests on dev, build, wrangler dry-run, Playwright evidence, benchmarks and independent QA on the head SHAs are recorded in the evidence packet

### Requirement: Every scoped inventory ID has a recorded disposition [V502-R16]
Each of the 24 V50-02 inventory rows (DSC-04…DSC-14, DSC-18; MY-01…MY-10, MY-12, MY-14) SHALL have exactly one disposition in the tasks checklist with a requirement and a test; MY-05 and MY-10 SHALL be recorded as hidden/deferred to V50-13 rather than fabricated.

#### Scenario: Disposition completeness
- **WHEN** the disposition checklist is counted
- **THEN** it lists exactly 24 unique IDs with no ID outside the V50-02 scope and MY-05/MY-10 are marked deferred to V50-13

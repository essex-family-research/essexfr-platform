# Discover Query Contract

## Purpose

Define the session-aware discovery query contract shared by the platform proxy, the Discover UI and `editorial-studio`, so readers can combine multiple facets, sort consistently with pagination, and see truthful totals and facet counts without a new database schema.

## ADDED Requirements

### Requirement: Multi-facet AND query parameters [DQC-1]
`GET /api/public/discover` and `GET /api/discover` SHALL accept `facet=KIND:slug` repeated up to five times, at most once per kind (`SURNAME`, `PARISH`, `RECORD_TYPE`, `PERIOD`, `THEME`). Returned articles SHALL match every supplied facet (AND) plus `q`. Malformed values, an unknown kind, a duplicate kind, more than five facets, or duplicate scalar `q`/`sort` parameters answer 422 `invalid_input` and run no query. A well-formed unknown slug answers 200 with no items.

#### Scenario: Combine surname, parish and period
- **WHEN** a request supplies `facet=SURNAME:wood&facet=PARISH:thorndon&facet=PERIOD:1650-1700`
- **THEN** every returned item carries all three facets, items missing any one are excluded, and the same AND rule applies with `q`

#### Scenario: Invalid facet list is rejected
- **WHEN** a request repeats a kind (`facet=PARISH:thorndon&facet=PARISH:hutton`), omits the colon, uses a lowercase kind, or sends six facets
- **THEN** the API answers 422 `{error:{code:"invalid_input",message}}` and executes no query

#### Scenario: Duplicate scalar parameters are rejected
- **WHEN** a request sends `q=wood&q=turner` or `sort=oldest&sort=newest`
- **THEN** the API answers 422 `invalid_input` and executes no query

#### Scenario: Slugs are validated after decoding
- **WHEN** a request sends an uppercase slug (`facet=PARISH:Thorndon`), an invalid percent-encoding, or a slug longer than 64 characters
- **THEN** the API answers 422 `invalid_input`; a valid lowercase kebab-case slug is accepted

#### Scenario: Unknown well-formed facet
- **WHEN** a request supplies `facet=PARISH:nowhere`
- **THEN** the API answers 200 with `items: []`, `total: 0` and `nextCursor: null`

### Requirement: Legacy kind and facet parameters stay compatible [DQC-2]
The existing `kind`+`facet` pair SHALL remain accepted and behave identically to one `facet=KIND:slug`; `kind` alone (no `facet`) remains accepted as the "any value of this kind" filter. Combining legacy and repeated-facet forms in one request answers 422 `invalid_input`. `GET /api/public/facets?kind=` keeps its shape and vocabulary-wide counts; existing clients receive additive response fields only.

#### Scenario: Old link still works
- **WHEN** a client requests `?kind=THEME&facet=probate&sort=newest`
- **THEN** the response contains the same items and order as `?facet=THEME:probate` and includes the additive `total` and first-page `facets` fields

#### Scenario: Kind-only legacy filter
- **WHEN** a client requests `?kind=PARISH` without a facet slug
- **THEN** the response contains articles carrying any PARISH facet, unchanged from the existing behaviour, and includes the additive fields

#### Scenario: Mixing both forms is rejected
- **WHEN** a request contains `kind=SURNAME&facet=wood&facet=PARISH:thorndon`
- **THEN** the API answers 422 `invalid_input`

#### Scenario: Facet vocabulary endpoint unchanged
- **WHEN** `GET /api/public/facets?kind=THEME` is requested
- **THEN** it returns `{kind, slug, label, count}` entries with counts over public articles only, exactly as before

### Requirement: Server-side sort orders including relevance [DQC-3]
`sort` SHALL accept `newest` (default), `oldest`, `title` and `relevance`, applied server-side to the whole result set with explicit total orders: newest `(featured DESC, published_at DESC NULLS LAST, article_id DESC)`; oldest `(published_at ASC NULLS LAST, article_id ASC)`; title `(lower(title) ASC, article_id ASC)`; relevance `(rank DESC, published_at DESC NULLS LAST, article_id DESC)`. `relevance` requires non-empty trimmed `q` (else 422 `invalid_input`).

#### Scenario: Oldest and title ordering across pages
- **WHEN** a client pages through `sort=oldest` or `sort=title` with a cursor
- **THEN** each page continues the same global order, null published dates sort last, `title` uses the database's deterministic collation over `lower(title)` then `article_id ASC`, ties never duplicate or skip an article, and no article is reordered client-side

#### Scenario: Relevance requires a query
- **WHEN** a request uses `sort=relevance` with no `q` or a whitespace-only `q`
- **THEN** the API answers 422 `invalid_input`; with `q` present, `rank` is the backend's deterministic full-text rank over the same indexed document and query used by the filter (exact expression pinned in the contract document), and ties break by `published_at DESC NULLS LAST, article_id DESC`

#### Scenario: Null published dates sort last
- **WHEN** a member feed contains a shared post with a null published date and dated public articles
- **THEN** the null-date item appears after dated items under both `oldest` and `newest`, and paging through a cursor keeps that position

#### Scenario: Featured does not reorder non-newest sorts
- **WHEN** a featured article exists and the client requests `sort=oldest`, `title` or `relevance`
- **THEN** the featured article is placed by that sort's order, not promoted; under `newest` the existing promotion is preserved

### Requirement: Exact result total [DQC-4]
Both discover endpoints SHALL return an integer `total` evaluated per request: exact matches for the full `q` and facet set before `limit`/`cursor`. With unchanged data and visibility, every page of the same filter set returns the same `total`; publishes, revokes or share changes are reflected on the next request (no transaction snapshot). Member totals cover the session's visible set; private or unshared articles are never counted.

#### Scenario: Total stays stable while paging
- **WHEN** 37 articles match the filter set, the data is unchanged, and the client fetches page 1 and then a cursor page with `limit=12`
- **THEN** both responses report `total: 37` while returning at most 12 items each

#### Scenario: Total reflects changed data on the next request
- **WHEN** one matching article is revoked between the page-1 request and the cursor request
- **THEN** the cursor response reports the new `total` (36) while returning the remaining matching rows; the client displays the latest returned total rather than a stale one

#### Scenario: Member total includes shared matches only for that session
- **WHEN** a member has one shared post matching `q=wood` and the public total is 5
- **THEN** `/api/discover` reports `total: 6` for that session, while `/api/public/discover` and other members report 5

#### Scenario: Private and revoked articles are not counted
- **WHEN** a private draft or revoked article matches the query text or facets
- **THEN** it is absent from `items`, `total` and `facets`

### Requirement: Disjunctive facet counts on the first page [DQC-5]
First-page discover responses (no `cursor`) SHALL include `facets: [{kind, slug, label, count}]` covering the complete facet vocabulary of all five kinds visible to the requester (same entries as `/api/public/facets` for public; session-visible for members). `count` is disjunctive: articles matching `q` and all selected facets of other kinds (own kind excluded), including 0 and the selected values. Order: canonical kind then label; cursor pages may omit `facets`.

#### Scenario: Counts exclude the facet's own kind
- **WHEN** the request has `q=wood`, `facet=SURNAME:wood` and `facet=PARISH:thorndon`
- **THEN** SURNAME entries count articles matching `q=wood` and PARISH `thorndon` (ignoring the selected surname), PARISH entries count articles matching `q=wood` and SURNAME `wood` (ignoring the selected parish), and the selected values remain present with their counts

#### Scenario: Zero-count options and empty results keep the vocabulary
- **WHEN** the active filters eliminate every article carrying a given facet, or eliminate all articles
- **THEN** that option is still returned with `count: 0`, the response still contains the full visible vocabulary for all five kinds, and the selected values are always present even at zero

#### Scenario: Unknown selected slug is not an option
- **WHEN** the selected slug does not exist in the visible vocabulary
- **THEN** it is absent from `facets`, the result is empty, and the platform still shows the selected slug as a removable active filter

#### Scenario: Counts only on the first page
- **WHEN** the client requests a cursor page
- **THEN** the response may omit `facets`; the first-page response keeps the same counts for that filter set

#### Scenario: Facet counts never leak non-public articles
- **WHEN** a private draft or another member's shared post carries a facet
- **THEN** neither its facet nor any count contribution appears in `/api/public/discover` facets or in a non-recipient member's response

### Requirement: Featured flag and complete item shape [DQC-6]
Every discover item SHALL include the backend boolean `featured` (true only for an operator-marked public article; shared items false) alongside existing fields (`mediaIds`, `readingMinutes`, `coverMediaId`, `author`, `publishedAt`, `updatedAt`, `sharedBy`). `facets` SHALL list every assigned facet in canonical kind order (SURNAME, PARISH, RECORD_TYPE, PERIOD, THEME); absent facets are omitted. Consumers treat a missing `featured` field as false.

#### Scenario: Featured flag is truthful
- **WHEN** the feed contains a marked featured article and ordinary articles
- **THEN** only the marked article carries `featured: true`; ordinary and shared items carry `featured: false`

#### Scenario: Missing featured field is safe
- **WHEN** an older backend response omits `featured`
- **THEN** the platform treats it as false and never marks any card as featured by position

#### Scenario: All facet kinds returned in order
- **WHEN** an article carries all five facet kinds
- **THEN** its `facets` array lists them in canonical kind order with real labels; an article with only a surname returns only that facet

### Requirement: Cursors stay keyset, session-bound and tie-safe [DQC-7]
Pagination SHALL use opaque keyset cursors bound to the normalised filter hash (`q`, canonical sorted facet set, `sort`) and the requester's visibility scope. Public cursors are public-only; member cursors bind the session's actor identity and visible set, so another session or the public endpoint replaying a member cursor gets 400 `invalid_cursor` without data. Ties never duplicate or skip rows; no schema change or migration.

#### Scenario: Cursor replay under different criteria
- **WHEN** a cursor minted for `q=wood&facet=PARISH:thorndon&sort=oldest` is sent with a changed facet or sort
- **THEN** the API answers 400 `invalid_cursor`

#### Scenario: Member cursor replayed by another session
- **WHEN** member A's cursor from `/api/discover` is sent by member B on `/api/discover`, or by a guest on `/api/public/discover`
- **THEN** the API answers 400 `invalid_cursor` and returns no items, counts or shared data; a public cursor sent to `/api/discover` also answers 400 `invalid_cursor`

#### Scenario: Ties at page boundaries
- **WHEN** many matching articles share the same published date, title, featured state or relevance score, including null published dates
- **THEN** walking every page with `nextCursor` returns each article exactly once in the declared total order for every supported sort

#### Scenario: No schema change and budget compliance
- **WHEN** the extended query contract is benchmarked on the recorded development corpus (corpus size and request mix recorded; cold starts reported separately)
- **THEN** no new table, column or migration exists, `app_public_read` still reads only `public_read`, and measured targets are met: DB query p95 warm ≤50 ms, API p95 warm ≤300 ms, Discover lab LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1 (targets, not production measurements)

### Requirement: Proxy forwards the extended contract safely [DQC-8]
The platform `GET|HEAD /api/discover` and `/api/public/discover` proxies SHALL allowlist and forward repeated `facet`, `q`, `sort`, `cursor` and `limit`, keep cookie forwarding only for the session-scoped `/api/discover` path, never forward credentials to the public path, map 400/422/404 honestly, and answer 405/503 as before. Over-long or malformed parameters keep today's 400/422 handling.

#### Scenario: New parameters pass through the proxy
- **WHEN** a guest requests `/api/discover?q=wood&facet=SURNAME:wood&facet=PARISH:thorndon&sort=oldest`
- **THEN** the public backend receives every repeated `facet` plus the other allowlisted parameters with the internal secret and no cookie or authorization header

#### Scenario: Unknown parameters are dropped
- **WHEN** a request adds an unlisted parameter such as `debug=1` or `admin=true`
- **THEN** the proxy does not forward it to the backend

#### Scenario: Duplicate scalar parameters pass through for honest rejection
- **WHEN** a client sends `q=a&q=b` or `sort=oldest&sort=newest` through the proxy
- **THEN** the backend's 422 `invalid_input` is relayed unchanged

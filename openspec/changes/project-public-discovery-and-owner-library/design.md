# project-public-discovery-and-owner-library — design

Date: 2026-12-26 · Coordinator: DeepSeek V4.1 Flash (`deepseek-v4.1-flash:1214`)
Inputs: `openspec-plan.md` §2/§4 V50-02, `api-and-data-design.md` §3 (0007),
§3.9 index catalogue, §4.2 search, §5.3 endpoints, `inventory.md` S05/S06,
`gap-analysis.md`, mockup `research-social-platform-v50.html` lines 709–756,
Michael's V50-02 directives.

## 1. Scope boundary

- Two repositories, one change: `editorial-studio` (migration 0007 + backend
  API) and `essexfr-platform` (Discover page, JSON proxy, wall dashboard).
  Merge order: **editorial-studio first**, then platform (platform pages call
  the new backend endpoints; the platform is backward compatible while the
  old backend is live only with `V50_DISCOVERY=off`).
- Exactly the 24 inventory rows DSC-04…14,18 and MY-01…10,12,14.
- Migration 0007 is applied to the Neon **dev** branch
  (`br-frosty-sea-bf970g67`) only; the production branch
  (`br-jolly-pond-bf1x4hm8`) is never connected.

## 2. Database — migration `0007_public_discovery` (editorial-studio)

### 2.1 Tables

`editorial.facet` (owned by `app_migration`):

| column | type | constraints |
|---|---|---|
| `facet_id` | uuid | PK, default `gen_random_uuid()` |
| `kind` | text | CHECK IN (`SURNAME`,`PARISH`,`RECORD_TYPE`,`PERIOD`,`THEME`) |
| `slug` | text | CHECK `^[a-z0-9]+(-[a-z0-9]+)*$` AND length ≤ 64 |
| `label` | text | CHECK btrim ≠ '' AND length ≤ 120 |
| `status` | text | DEFAULT `'ACTIVE'` CHECK IN (`ACTIVE`,`RETIRED`) |
| `created_by` | uuid | NULL, FK `identity.author(author_id)` ON DELETE RESTRICT |
| `created_at` | timestamptz | DEFAULT now() |
| | | UNIQUE `(kind, slug)` |

`editorial.article_facet`: `article_id` FK `editorial.article` ON DELETE
CASCADE, `facet_id` FK `editorial.facet` ON DELETE RESTRICT, `created_at`
DEFAULT now(), PK `(article_id, facet_id)`; index
`idx_article_facet_facet (facet_id, article_id)`.

`public_read.facet`: `facet_id` PK, `kind` CHECK (same five), `slug` CHECK
(slug regex), `label` CHECK non-blank, UNIQUE `(kind, slug)`.
`public_read.article_facet`: `article_id` FK `public_read.article` ON DELETE
CASCADE, `facet_id` FK `public_read.facet` ON DELETE CASCADE, PK
`(article_id, facet_id)`.

`public_read.article.cover_media_id uuid NULL` FK
`editorial.media_object(media_id)` ON DELETE RESTRICT — the media **id**
only (never a storage key).

### 2.2 Indexes

| Index | Definition | Serves |
|---|---|---|
| `idx_public_read_article_fts` | GIN `(to_tsvector('english'::regconfig, title \|\| ' ' \|\| COALESCE(excerpt,'') \|\| ' ' \|\| body_markdown))` on `public_read.article` | `/api/public/discover?q=` |
| `idx_public_read_article_newest` | `public_read.article (published_at DESC, article_id DESC)` | discover newest cursor, facet-filtered list |
| `idx_public_read_article_facet_facet` | `public_read.article_facet (facet_id, article_id)` | discovery facet filter |
| `idx_public_read_facet_kind` | `public_read.facet (kind, slug)` | facet resolution, `/api/public/facets` |
| `idx_article_owner_status_updated` | `editorial.article (author_id, status, updated_at DESC, article_id)` | `/api/wall/articles?tab=`, `/api/wall/summary` |
| `idx_article_owner_updated` | `editorial.article (author_id, updated_at DESC, article_id DESC)` | `/api/wall/articles` default (`updated`) cursor, recent cards |
| `idx_article_facet_facet` | `editorial.article_facet (facet_id, article_id)` | facet usage / joins |

The FTS index expression and the query predicate must parse to the same
expression tree (PostgreSQL matches parsed expressions, not source bytes):
one canonical expression on the current columns, `to_tsvector('english'::regconfig,
title || ' ' || COALESCE(excerpt, '') || ' ' || body_markdown)`, with the
query using the same column concatenation (alias-qualified `a.title || ' ' ||
COALESCE(a.excerpt, '') || ' ' || a.body_markdown` referencing the same
`public_read.article` row). V50-04 must rebuild the index if `source_format`
ever changes the expression.
`idx_article_owner_updated` is an addition to `api-and-data-design.md` §3.9
noted in the evidence packet: without it the default owner cursor
(`updated_at DESC, article_id DESC`) cannot be index-ordered for `tab=all`.
Two literal divergences from the input catalogue §3.9 are deliberate (DeepSeek
V4 Pro cross-check F1): (a) the FTS expression uses the columns that exist in
0007 (`title || ' ' || coalesce(excerpt,'') || ' ' || body_markdown`); the
catalogue's `case when source_format='html' … end` belongs to V50-04, which
must rebuild the index then; (b) `idx_article_owner_status_updated` ends in
`article_id DESC` so it matches the owner keyset `(updated_at DESC,
article_id DESC)`.
The `(lower(title), article_id)` title order compares the display title
(`COALESCE(approved revision title, latest revision title, slug)`), which
lives in `editorial.article_revision`, not in `editorial.article`; owner
lists are small, so the title order is a deterministic sort and its keyset
uses the same expression in `ORDER BY` and the cursor predicate.

No `CREATE EXTENSION`; FTS uses built-in `to_tsvector('english'::regconfig, …)`
/ `websearch_to_tsquery('english'::regconfig, …)` (both IMMUTABLE for the
expression index); no `pg_trgm`, no `citext`, no `LISTEN/NOTIFY`.

### 2.3 Function changes (all SECURITY DEFINER, `SET search_path = ''`, schema-qualified, no dynamic SQL)

- `editorial.create_facet(p_actor uuid, p_kind text, p_slug text, p_label text)
  RETURNS TABLE(facet_id uuid, kind text, slug text, label text, created boolean)`
  — actor must be an ACTIVE author holding `OWNER` or `EDITOR`
  (`ACTOR_NOT_AUTHORIZED`, 42501); validates kind/slug/label
  (`INVALID_FACETS`, 22023); idempotent on `(kind, slug)`: existing row is
  returned with `created=false` (label not rewritten).
- `editorial._set_facets(p_article_id uuid, p_facets jsonb)` (internal, no
  EXECUTE grant): `NULL` → leave unchanged; otherwise JSON array (≤ 20) of
  `{"kind","slug"}` objects naming **existing ACTIVE** facets; unknown /
  retired / malformed → `INVALID_FACETS` (22023). If the article is PUBLIC
  (`visibility='PUBLIC'` OR a `publishing.publication` row exists) and the
  requested facet-id set differs from the current `editorial.article_facet`
  set → `FACETS_OF_PUBLIC_ARTICLE_IMMUTABLE` (55000); an identical set is a
  no-op (so a default `'[]'` on a public article without facets is safe).
  Otherwise the article's facet links are replaced.
- `editorial.create_owner_draft(… existing 12 args …, p_facets jsonb DEFAULT
  '[]')` — new 13-arg signature (the 12-arg overload is dropped, then
  re-granted). Calls `_set_facets(article, p_facets)`.
- `editorial.add_article_revision(… existing 13 args …, p_facets jsonb DEFAULT
  NULL)` — new 14-arg signature (13-arg overload dropped). Calls
  `_set_facets(article, p_facets)` after the revision insert (rolls back with
  the transaction on `FACETS_OF_PUBLIC_ARTICLE_IMMUTABLE`). **Deviation from
  `api-and-data-design.md` (which lists DEFAULT `'[]'`):** the default is
  `NULL` (= leave the article's facets unchanged; an array replaces them), so
  an old caller omitting `p_facets` on a PUBLIC article that has facets stays
  compatible instead of raising. `create_owner_draft` and
  `submit_external_draft` keep DEFAULT `'[]'` (new articles; dedupe repeats
  never change facets).
- `editorial.submit_external_draft(… existing 15 args …, p_facets jsonb
  DEFAULT '[]')` — new 16-arg signature (15-arg overload dropped). New
  submissions call `_set_facets`; deduplicated repeats do not change facets.
- `publishing._apply_public_change` — additionally projects
  `cover_media_id` = the `revision_media` `role='cover'` row of the projected
  revision whose `media_object` is `READY` and an image
  (`image/jpeg|png|webp`), ordered `rm.ordinal, rm.created_at, rm.media_id`
  LIMIT 1, else NULL (the same eligibility the public media gateway already
  enforces for the current public revision — a projected cover id is always
  servable by `/media/:id`, and 404s after revoke/revision swap); and
  re-projects facets:
  delete `public_read.article_facet` for the article, upsert the attached
  `editorial.facet` rows into `public_read.facet` (status is not projected —
  retiring a facet must not change already published articles or cause
  drift), insert `public_read.article_facet`, delete orphan `public_read.facet`.
- `publishing.approve_revision`, `publishing.publish_article` — same
  signatures and rules; they call the extended `_apply_public_change` /
  `_article_drift` (so approve-on-public and publish/repair project and
  check facets + cover).
- `publishing.revoke_article` — additionally deletes orphan
  `public_read.facet` rows after the cascade delete of
  `public_read.article` (and its `article_facet` links) in the same
  transaction. Article + facets disappear from list, search, facet counts,
  detail and sitemap in that one transaction.
- `publishing._article_drift(p_article_id)` — new issues in addition to
  0004's: `cover_drift` (projected `cover_media_id` differs from the expected
  cover), `facet_drift` (article facet set differs from `editorial.article_facet`),
  `facet_content_drift` (`public_read.facet` kind/slug/label differs from
  `editorial.facet`, or the facet no longer exists in editorial).
- `publishing.projection_drift()` — union of ids also includes
  `public_read.article_facet.article_id`; otherwise unchanged (calls
  `_article_drift`).

### 2.4 Grants

- `REVOKE ALL` on new tables/functions from `PUBLIC` explicitly.
- `app_public_read`: SELECT on `public_read.facet`, `public_read.article_facet`
  (and the existing table-level SELECT on `public_read.article` covers the new
  `cover_media_id` column). Nothing else.
- `app_backend`: SELECT on `editorial.facet`, `editorial.article_facet`,
  `public_read.facet`, `public_read.article_facet`; EXECUTE on
  `editorial.create_facet`, `editorial.create_owner_draft(13 args)`,
  `editorial.add_article_revision(14 args)`,
  `editorial.submit_external_draft(16 args)`, plus the replaced
  `publishing.approve_revision`, `publish_article`, `revoke_article`
  (grants survive `CREATE OR REPLACE`, re-issued explicitly).
- `app_backup`: SELECT on the four new tables.
- `app_public_read` keeps zero access to `editorial`/`identity`/`publishing`/
  `audit` (verified by `privileges.test.ts` + new DB tests).

### 2.5 Down migration

`0007_public_discovery.down.sql` (dev only, safe before any content uses
facets): drops the new-signature functions, `editorial.create_facet`,
`editorial._set_facets`; restores the Phase 1 bodies of `_article_drift`,
`projection_drift`, `_apply_public_change`, `approve_revision`,
`publish_article`, `revoke_article` (from 0004), and
`create_owner_draft(12)`, `add_article_revision(13)`,
`submit_external_draft(15)` (from 0006) with their REVOKE/GRANT lines;
drops `public_read.article_facet`, `public_read.facet`,
`public_read.article.cover_media_id`, the new indexes, `editorial.article_facet`,
`editorial.facet`. After content uses facets: keep schema, disable routes
with `V50_DISCOVERY=off` (no destructive down).

## 3. Backend API (editorial-studio)

All public endpoints use `PUBLIC_DATABASE_URL` (`app_public_read` role, no
fallback); all wall/research endpoints require the owner session; every
`/api/*` stays behind the platform Service Binding `X-Internal-Secret` gate.
Error shape `{ "error": { "code", "message" } }`; malformed params → 422
`invalid_input`; invalid/stale cursor → 400 `invalid_cursor`; unknown slug →
404 `not_found`; DB failure → 503 `unavailable` (no raw SQL).

### 3.1 `GET /api/public/discover`

Query params: `q` (trimmed, ≤ 100 chars, control/bidi chars rejected),
`kind` ∈ `SURNAME|PARISH|RECORD_TYPE|PERIOD|THEME`, `facet` (slug regex
≤ 64, only with `kind`; unknown facet → empty result), `sort` only `newest`
(default; any other value → 422), `cursor`, `limit` (int 1…24, default 20).
`kind` alone filters to articles having any facet of that kind; `kind` +
`facet` filters to that facet. `q` uses
`to_tsvector('english'::regconfig, title || ' ' || COALESCE(excerpt,'') ||
' ' || body_markdown) @@ websearch_to_tsquery('english'::regconfig, $q)` as
a filter (no relevance order).

SQL (single query, `public_read` only, `LIMIT n+1`):

```sql
SELECT a.article_id, a.slug, a.title, a.excerpt, a.cover_media_id,
       a.author_display_name, a.published_at, a.updated_at,
       to_char(a.published_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS cursor_ts,
       COALESCE((SELECT json_agg(json_build_object('kind', f.kind, 'slug', f.slug, 'label', f.label)
                   ORDER BY array_position(ARRAY['SURNAME','PARISH','RECORD_TYPE','PERIOD','THEME'], f.kind), f.label, f.slug)
                   FROM public_read.article_facet af
                   JOIN public_read.facet f ON f.facet_id = af.facet_id
                  WHERE af.article_id = a.article_id), '[]'::json) AS facets
  FROM public_read.article a
 WHERE ($1::text IS NULL OR to_tsvector('english'::regconfig, a.title || ' ' || COALESCE(a.excerpt,'') || ' ' || a.body_markdown)
                         @@ websearch_to_tsquery('english'::regconfig, $1))
   AND ($2::text IS NULL OR EXISTS (
          SELECT 1 FROM public_read.article_facet af JOIN public_read.facet f ON f.facet_id = af.facet_id
           WHERE af.article_id = a.article_id AND f.kind = $2 AND ($3::text IS NULL OR f.slug = $3)))
   AND ($4::timestamptz IS NULL OR (a.published_at, a.article_id) < ($4::timestamptz, $5::uuid))
 ORDER BY a.published_at DESC, a.article_id DESC
 LIMIT $6
```

Response: `{ "items": [{ articleId, slug, title, excerpt (null | derived
plain-text from body when the stored excerpt is empty — derived from the
article's own body, never invented), coverMediaId (null if none),
author: { displayName, initials }, facets: [{kind, slug, label}],
publishedAt, updatedAt }], "nextCursor": "…" | null }`. No author id, no
body, no counts. `nextCursor` is minted from the last row's `cursor_ts` +
`article_id` only when `n+1` rows were returned.

### 3.2 Cursor codec (shared module `src/discovery/cursor.ts`)

`base64url(JSON.stringify({ v: 1, e: <expiry unix seconds = now + 24h>,
f: <filter hash>, k: [<key components>] }))`.

- Filter hash = first 16 hex chars of SHA-256 over the canonical JSON
  (`canonicalJson`) of the normalised filter set and endpoint:
  discover `["discover", qNormalized ?? null, kind ?? null, facet ?? null,
  "newest"]`; wall `["wall", ownerId, tab, sort]`.
- Decode validates: string ≤ 1024, base64url charset, valid JSON object,
  `v === 1`, integer expiry in the future (and ≤ now + 48h), `f` string,
  `k` array of the expected arity/types; then recomputes the filter hash and
  requires `f` to equal it. Any failure → `ApiError(400, "invalid_cursor")`.
- The cursor is an opaque, filter-bound **position token, not tamper-proof**
  (no HMAC/new secret): tampering can only move a keyset position inside the
  same authorised query (the public predicate / owner predicate still applies
  and owner id is in the filter hash); no access is granted and the filter
  hash still rejects accidental cross-filter reuse.
- Ties: keyset uses row comparison `<` / `>` on the full tuple ending in
  `article_id`, so equal timestamps/titles never duplicate or skip rows;
  covered by DB tests with equal `published_at`/`updated_at`/`lower(title)`.
  The decoded key components are validated (ISO-8601 UTC timestamp with
  microseconds for timestamp keys, UUID for id keys, bounded text for title
  keys, finite expiry ≤ now + 48 h).

### 3.3 `GET /api/public/facets?kind=`

Returns `{ data: { facets: [{ kind, slug, label, count }] } }` where count is
`count(DISTINCT article_id)` over `public_read.article_facet` (public
articles only), ordered `kind`, `label`, `slug`; optional valid `kind`
filter; invalid `kind` → 422; unknown kind with no rows → empty list. These
are filter-vocabulary counts only: they are never rendered on cards or
chips (D9), and a facet whose last public article is revoked disappears
because orphan `public_read.facet` rows are deleted in the revoke
transaction.

### 3.4 `GET /api/public/articles/:slug` (extended)

Existing response fields unchanged; `data.article` gains `coverMediaId`
(nullable), `author: { displayName, initials }`, and `data.facets:
[{kind, slug, label}]`. Revoked or unknown slug → 404. Query runs as
`app_public_read` on `public_read.*` only.

### 3.5 Owner endpoints

- `GET /api/wall/summary` (owner session): `{ all, published, private,
  drafts, pending, integrityErrors }` — the same real SQL counts as the
  existing `/api/wall/articles` counts, owner-scoped (`author_id = $owner`).
- `GET /api/wall/articles?tab=all|published|private|drafts|pending&cursor=&limit=&sort=updated|title`
  — owner-scoped always. No `cursor`/`limit` → existing behaviour (all items
  for the tab, same order, counts included) for backward compatibility.
  With `limit` (1…48, default 20 when cursor given) returns a page and
  `nextCursor` (null when done). `sort=updated` (default):
  `ORDER BY a.updated_at DESC, a.article_id DESC`, keyset
  `(a.updated_at, a.article_id) < ($ts, $id)`; `sort=title`: `ORDER BY
  lower(display_title), a.article_id`, keyset `(lower(display_title),
  a.article_id) > ($title, $id)` where `display_title =
  COALESCE(ar.title, lr.title, a.slug)`. Items add `excerpt`, `coverMediaId`, `pendingRevisionNo`
  (max revision_no when status = `PENDING_REVIEW`, else null). `coverMediaId`
  is the READY image `revision_media` `role='cover'` row of the approved
  revision (or the latest revision when no revision is approved), ordered
  `ordinal, created_at, media_id` LIMIT 1. The platform serves it through
  `/media/:id` only when the article is PUBLIC (`PUBLISHED` + `PUBLIC`) and
  through the existing authenticated owner gateway `/wall/media/:id`
  otherwise — a private id is never handed to the public gateway. Invalid tab → `all` (existing parseWallTab); invalid sort/limit →
  422; invalid cursor → 400.
- `POST /api/research/facets` (owner/editor session + Origin): body
  `{kind, label, slug?}` → 201 `{facetId, kind, slug, label, created}`
  (slug derived from label when omitted; existing `(kind, slug)` → 200
  `created:false`). Rate limited like other owner writes.
- `GET /api/research/facets?q=` (owner session): list/search the editorial
  vocabulary (kind, slug, label, status).
- `POST /api/research/articles`, `POST /api/research/articles/:id/revisions`,
  submissions and manual import accept optional `facets: [{kind, slug}]`
  (validated; passed as `p_facets`; absent → `'[]'` on create, `NULL` on
  revision = unchanged). `GET /api/research/articles/:id` adds `facets` to
  the response. `mapDatabaseError` adds `INVALID_FACETS` → 422
  `invalid_facets`, `FACETS_OF_PUBLIC_ARTICLE_IMMUTABLE` → 409
  `facets_immutable`, `ACTOR_NOT_AUTHORIZED` → 403 `forbidden`.

### 3.6 Rollback flag

`V50_DISCOVERY` plain var read defensively (`"on"` default; off/false/0
disables). Off: `/api/public/discover` and `/api/public/facets` return the
existing 404 JSON; `/api/public/articles*`, `/api/public/media/*`, `/api/wall/*`
keep working. `wrangler.preview.jsonc` gains `"V50_DISCOVERY": "on"`.

## 4. Platform pages (essexfr-platform)

### 4.1 Flag

`discoveryEnabled(env)` — same parse as `shellEnabled` (`off|false|0` off;
unset/other on). `wrangler.preview.jsonc` adds `"V50_DISCOVERY": "on"`.
Rollback matrix:

| `V50_SHELL` | `V50_DISCOVERY` | `/community` | `/wall` (owner) | proxy APIs |
|---|---|---|---|---|
| off | any | Phase 1 JSON 404 (unchanged) | Phase 1 golden (unchanged) | Phase 1 404 |
| on | off | V50-01 hero + live-links shell | V50-01 `renderWallPage` | 404 JSON |
| on | on | V50-02 Discover feed | V50-02 dashboard | proxy to backend |
| off | on | Phase 1 JSON 404 | Phase 1 golden | 404 JSON (legacy) |

### 4.2 Discover at `/community`

Query params (SSR, all optional): `q`, `kind`, `facet`, `cursor` (opaque
passed through). The server calls backend `/api/public/discover` (public
call, no cookies) and `/api/public/facets` (for the Themes menu), never
throws: backend down → 503 deny page in the shell? No — public page must
stay anonymous and never fake data: backend failure renders the Discover
page with a real error state (`role="alert"` "Search is temporarily
unavailable") and status 503, with no fabricated cards. No cookie → zero
session calls (V50-01 rule kept; anonymous Discover does not call
`/api/wall/me` for readers); a signed-in cookie still resolves the sidebar
chip only as in V50-01.

Layout (app-context shell, sidebar, white `section--surface` background):

1. Hero: `<h1>Find research that helps yours.</h1>`, sub-line, **no kicker /
   eyebrow** (the V50-01 `<p class="kicker">Community</p>` is removed; no red
   eyebrow lines anywhere on the page).
2. Search form (`method="get" action="/community"`, `role="search"`): label
   (visually hidden or visible "Search public research"), `<input
   type="search" name="q" id="discover-search" maxlength="100"
   placeholder="Search by surname, parish, record type or keyword..."
   autocomplete="off">`, `<button type="submit" class="btn btn--primary">`
   with a Lucide search icon + "Search". Enter and button submit; with JS the
   script intercepts `input` (250 ms debounce), `submit` (Enter/button) and
   calls the proxy with `AbortController` (previous request aborted).
3. Facet chips (`role="group" aria-label="Filter by facet"`, links that work
   without JS): Latest (`/community`, current when no kind/facet), Surnames
   (`kind=SURNAME`), Parishes (`kind=PARISH`), Documents (`kind=RECORD_TYPE`),
   Themes (button with chevron opening a dropdown menu of real THEME facets
   from `public_read.facet` via `/api/public/facets?kind=THEME`; when no
   THEME facet exists the control is a plain link/disabled chip with no
   menu — never a dead button with fake entries; a selected theme shows as
   the active chip). `aria-current`
   / `aria-pressed` semantics, 44 px targets, active chip burgundy.
4. Sort control: text "Sorted by Newest" (single option `sort=newest`; no
   appreciated/relevance option — V50-08 adds Most appreciated). Rendered as
   a static label (not a dead dropdown).
5. View toggle: two buttons (grid / list icons, `aria-pressed`,
   `aria-label="Grid view"` / `"List view"`) — client preference stored in
   `localStorage` key `essexfr.discover.view` (`grid` | `list`), applied on
   load and toggle; without JS grid is the default; the preference never
   changes the data.
6. Results region `<section id="discover-results" aria-live="polite"
   aria-busy="false">`:
   - grid (`.discover-grid`, 1/2/3 columns responsive) or list
     (`.discover-list`, horizontal cards) via a class on the results
     container;
   - card `<article class="discover-card">`: cover link → `/blog/:slug`:
     `<img src="/media/:coverMediaId" alt="" loading="lazy"
     decoding="async" width/height via CSS aspect-ratio>` when
     `coverMediaId` is a valid UUID; **fallback** `.discover-cover-fallback`
     (token-tinted tile with a Lucide `file-text`/`newspaper` icon and the
     card's facet kind label or "Research note" — no stock/placeholder
     photo, no data URL, no external image) when absent; `<span
     class="discover-badge">Public</span>`; author line: initials monogram
     (2 letters) + display name **as text only, not a link**; `<h3
     class="discover-card-title"><a href="/blog/:slug">title</a></h3>`;
     excerpt (escaped, clamped via CSS to 3 lines); facet labels as
     non-interactive `.discover-facet` text chips (or links back to the
     filter); meta: "Published YYYY-MM-DD". **No counts** (hearts, comments,
     bookmarks absent).
   - empty state (real): icon + "No published research matches these
     filters." + real guidance ("Try a different word or choose Latest.")
     and a `Latest` reset link; inline (not only a toast).
   - error state: `role="alert"` message; loading state: `aria-busy="true"`
     and a loading text in the live region.
   - pagination: "Load more"/"Next page" link `/community?...&cursor=…`
     rendered from `nextCursor` (works without JS); with JS the script
     appends the next page to the current results (keeping scroll) and
     updates `nextCursor`.
7. Below results: a quiet link to `/blog` ("Read the full blog listing") —
   real destination.

Client script (one new inline `<script>` appended after the shell script on
`/community` when discovery is on): `src/community/discover-script.ts`.
CSP for `/community` = `script-src 'sha256-<shell>' 'sha256-<discover>'`
(no `unsafe-inline`); every other page keeps the single shell hash.
`DISCOVER_SCRIPT_HASH` recomputed from the exact string in tests. Script
hygiene: DOM APIs only (`createElement`/`textContent`/`setAttribute`), no
`innerHTML`/`eval`/`setInterval`; only timer is the 250 ms debounce
(`setTimeout`); `fetch` only to `/api/public/discover`; `AbortController`;
`history.replaceState`/`pushState` for the query string (no hash routing);
the only storage is the grid/list preference.

No-JS fallback: the form, chips and pagination are real links/GET form, so
the server render alone is fully functional.

### 4.3 Platform JSON proxy

- `GET|HEAD /api/public/discover` and `GET|HEAD /api/public/facets` on the
  platform Worker (only when `mode === "v50"` and `discoveryEnabled(env)`;
  otherwise the Phase 1 JSON 404 / 404 JSON).
- Calls the backend through the binding with the internal secret, forwarding
  only the allowlisted query string (`q`, `kind`, `facet`, `sort`, `cursor`,
  `limit` — each validated/size-capped) and **no cookie/origin/authorization**.
- Response body and status passed through for 200/400/422/404; backend
  failure → 503 `{error:{code:"unavailable",message}}`; headers:
  `Cache-Control: no-store`, `Pragma: no-cache`, `X-Content-Type-Options:
  nosniff`, `Referrer-Policy: same-origin`, `X-Robots-Tag: noindex, nofollow`,
  `Content-Type: application/json; charset=utf-8`. 405 for other methods.
- No backend call when the binding is not configured (503 JSON).

### 4.4 Owner "My research" dashboard at `/wall`

When `discoveryEnabled` and `mode === "v50"`: `handleWall` fetches
`/api/wall/summary` and `/api/wall/articles?tab=<tab>&limit=4&sort=updated`
(recent cards) — and for `view=all`, `/api/wall/articles?tab=<tab>&limit=8&sort=title[&cursor=…]`.
Any failure → 503 deny page (no partial/fake data). Renders
`renderWallDashboardPage(owner, data, mode)`:

- Hero: "My research" `<h1>` (no red kicker), sub-line "Manage your
  research, drafts and documents in one place." (kept faithful to the
  mockup; no documents link until V50-13), profile card (real session name,
  monogram, biography or "Biography not provided yet.", logout) preserved
  from V50-01.
- Tabs: All Research / Published / Private / Drafts (mockup labels; keys
  `all|published|private|drafts`) with real counts from `/api/wall/summary`;
  the existing Pending Review tab stays as a fifth tab (Phase 1 behaviour,
  real count) — links `/wall?tab=…`, `aria-current="page"` on the active
  tab. "Write research" primary button (icon + label) → `/wall/articles/new`.
- Stat tiles (from `/api/wall/summary`, clickable links to the tab):
  Total research (`all`), Published, Private, Drafts. No Documents tile
  (MY-10 hidden until V50-13 — no fabricated count). Tiles are `<a>` links
  styled as cards (keyboard accessible; not JS-only divs).
- "Recent research" `<h2>` + "View all →" link → `/wall?tab=<tab>&view=all`
  (cursor list ordered by title). Grid of up to 4 recent cards (latest
  `updated_at`): cover image via `/media/:id` when the owner has a cover on
  the approved/latest revision (public media gateway only serves media
  attached to the current PUBLIC revision; for private cards the cover is
  **not** fetched from the public gateway — use the fallback tile, no
  private-media leak), or fallback tile; status + visibility badges (Public,
  Published, Private, Draft, Pending review, Approved · not public);
  title link → `/wall/articles/:id` (Open); excerpt; meta "Updated YYYY-MM-DD"
  (+ "Published YYYY-MM-DD"); actions: **Open** → `/wall/articles/:id`,
  **Edit** → `/wall/articles/:id#add-revision` (the revision form anchor,
  rendered in v50 mode only; V50-04 repoints it to the editor route).
  Integrity warning banner preserved when `integrityErrors > 0`.
- Empty state per tab: "No research in <Tab> yet." + "Write research" link.
- "View all" view (`view=all`): `<h2><Tab> — all research</h2>` cursor list
  (title A–Z), each row card with cover/fallback, badges, title link,
  excerpt, Open/Edit links, meta; "Next page" link built from `nextCursor`
  (no offset); "Back to recent" link. Empty state as above.
- All dynamic text escaped; no counts other than real DB counts; no
  hearts/comments/bookmarks; author is the owner.

When `discoveryEnabled` is off (or mode legacy): `handleWall` behaves exactly
as V50-01 (`fetchArticles(tab)` → `renderWallPage`), which stays
byte-compatible with existing tests. Legacy mode (`V50_SHELL=off`) golden
outputs remain byte-identical (no change to `renderWallPage`,
`renderLoginPage`, etc. in legacy path; the `#add-revision` id is added only
when `mode !== "legacy"`).

### 4.5 Design directives (Michael, V50-02 brief)

- Image-led cards with real covers only (public media gateway `/media/:id`);
  fallback tile when no cover — never a stock/placeholder photo presented as
  the article's own.
- Red eyebrow text "COMMUNITY" (and every `.kicker` line) removed from the
  Community page and the new wall dashboard; burgundy `#8b071c` remains the
  sole accent; white background (`--colors-surface` / `--colors-bg`, no
  cream band on `/community`); no border/divider lines (sections differ by
  flat background colour only; CSS permits only `border: 0` button resets);
  larger type readable for older researchers (body/excerpt ≥ 1.0625rem,
  card titles ≥ 1.375rem, controls ≥ 44 px); Lucide-style inline SVG icons
  only (`viewBox="0 0 24 24"`, stroke, `aria-hidden="true"`), no glyph icons
  or emoji.
- D9: no comment counts, no appreciation counts/social proof; author names
  non-clickable text + initials; no member directory; SSR `no-store`; no CDN
  caching (D13); no fake numbers/people/stats/seed data (grep test).
- New CSS lives in token-only constants (`DISCOVER_CSS`, `WALL_DASHBOARD_CSS`)
  with no hex/rgb/hsl literals, no border declarations (except `border: 0`
  resets where needed).

## 5. Files

**editorial-studio**: `db/migrations/0007_public_discovery.{up,down}.sql`;
`src/discovery/cursor.ts` (+ test); `src/discovery/routes.ts`
(`/api/public/discover`, `/api/public/facets`, extended article);
`src/public/routes.ts` (wire + extend article); `src/wall/owner.ts`
(summary, cursor list, items); `src/wall/wall.test.ts`? (none existing);
`src/app.ts` (routes `/api/wall/summary`, flag); `src/research/routes.ts` +
`src/research/validation.ts` (facets on drafts/revisions/submissions,
`/api/research/facets`); `src/research/errors.ts` (new mappings);
`src/env.ts` + `wrangler.preview.jsonc` (`V50_DISCOVERY`);
`tests/database/static.test.ts` (guards 0007); new
`tests/database/discovery.test.ts`, `tests/database/facets.test.ts` (or one
file), `tests/database/wall-library.test.ts`; `docs/database.md` §15;
`src/index.test.ts` route tests.

**essexfr-platform**: `src/discovery/api.ts` (public discover/facets client);
`src/community/pages.ts` (Discover feed renderer + V50-01 rollback view +
404 kept); `src/community/discover-script.ts` (+ hash in
`src/shell/script-hash.ts` or `src/community/discover-hash.ts`);
`src/wall/backend.ts` (summary + cursor list); `src/wall/pages.ts`
(`renderWallDashboardPage`, v50 `#add-revision` anchor, legacy unchanged);
`src/app.ts` (routing, flag, proxies, CSP with discover hash on
`/community`); `src/env.ts` + `wrangler.preview.jsonc` (`V50_DISCOVERY`);
tests: `src/community/discover.test.ts`, `src/community/discover-script.test.ts`,
`src/community/community.test.ts` + `pages.test.ts` updated,
`src/wall/dashboard.test.ts`, `src/wall/wall.test.ts` updated mock/expectations,
`src/discovery/no-mock-discover.test.ts` (grep), `src/shell/no-mock.test.ts`
extended (keep passing); `openspec/changes/project-public-discovery-and-owner-library/*`.

## 6. Test strategy (U / D / P / S / B)

- **U (vitest, no DB)**: cursor codec round-trip/mismatch/expiry/malformed;
  query param validation; facet slug/kind validation; discover response
  mapping & initials; wall summary/cursor builder; platform Discover render
  (cards, fallback, empty, error, chips, no counts, no kicker, escaping);
  discover script hash + hygiene (no innerHTML/eval/setInterval, only 250 ms
  timer, abort); wall dashboard render (stats, tabs, recent cards, view-all,
  empty, integrity, Open/Edit links); proxy route tests with fake backend;
  flag matrix (SSR & APIs); no-mock grep over src + built bundle; CSS
  hygiene (tokens only, no borders, white bg, no cream on community).
- **D (Neon dev branch only, `withRollback`)**: 0007 static guards; facets
  create/validation/idempotence/authorisation; `_set_facets` validation +
  PUBLIC freeze; projection on publish/approve-update/revoke; cover
  projection (READY image cover only, null otherwise); drift clean after
  publish/update/revoke and detects injected cover/facet drift; revoke
  removes article + facets + orphan facet rows in the same transaction;
  grants (`app_public_read` SELECT on the new public_read tables only,
  denied editorial.facet/article_facet; PUBLIC no residual); FTS search
  correctness; cursor ties (equal published_at, equal updated_at, equal
  lower(title)) no dup/skip across pages; owner-scoped lists (owner B cannot
  see owner A; counts real per owner; summary matches rows); down/up
  round-trip on dev (before content).
- **P (Playwright Chromium + WebKit fallback, 1440/834/390)**: Discover
  grid + list toggle (persisted), search debounce/Enter/button, abort of
  superseded request, chips + Themes menu, pagination, empty state, real
  cover image loads (`naturalWidth > 0`) when fixture has a cover, fallback
  tile otherwise; wall dashboard stats/tabs/recent/view-all/Open/Edit;
  keyboard operation; axe-core 0 violations (WCAG 2.2 AA); reduced motion;
  0 console errors; no horizontal overflow; no counts/social proof; no red
  eyebrow; white background check.
- **S (DB + API + route adversarial)**: private draft and revoked article
  absent from discover list, search, facet counts, detail, sitemap, media;
  injection via `q` (`' OR 1=1`, `<script>`, `websearch` operators, unicode
  controls), `kind`/`facet`/`cursor`/`limit`/`sort`; cursor from another
  filter set → 400; platform proxy refuses cookies/authorization forwarding;
  owner endpoints never return another owner's rows; guessed ids → 404;
  no secret/token in logs.
- **B (bench on dev branch + lab)**: seed a representative synthetic corpus
  (namespaced, clearly synthetic, cleaned up after) on the dev branch; run
  `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` both on isolated probes and on
  the **actual endpoint SQL** (with its optional predicates; if a generic
  `($1 IS NULL OR …)` plan defeats index use, the endpoint issues fixed,
  still fully parameterised SQL variants chosen by which filters are
  present) for (a) FTS search, (b) newest list, (c) facet filter + newest;
  assert `idx_public_read_article_fts`, `idx_public_read_article_newest`,
  `idx_public_read_article_facet_facet` appear on selective predicates and
  record plan/cost when the planner legitimately sorts; measure DB warm p95 ≤ 50 ms and API warm p95 ≤ 300 ms (document
  environment: Neon dev branch aws-us-west-2, local network, warm);
  Playwright lab CWV on Discover (desktop 1440, mobile 390): LCP ≤ 2.5 s,
  INP ≤ 200 ms (lab proxy), CLS ≤ 0.1.

## 7. Risks and mitigations

- **Migration replaces 9 functions and adds overloads**: drop old signatures
  explicitly, re-issue REVOKE/GRANT, restore exact Phase 1 bodies in the
  down file; verify with down → up round-trip on dev and the full existing
  DB suite (84 tests) still passing.
- **FTS index not used**: index expression must match query text exactly;
  `EXPLAIN` evidence + fallback test asserting the plan node.
- **Owner list regression**: existing `/api/wall/articles` shape/order kept
  when no cursor/limit; platform rollback flag restores V50-01 page; legacy
  golden bytes untouched.
- **Platform tests coupled to V50-01 `/community` content**: update the
  content assertions deliberately to the V50-02 feed and keep the V50-01
  rollback view covered by `V50_DISCOVERY=off` tests (not weakened, replaced
  with the new contract).
- **Cursor precision**: timestamptz serialised with microseconds via
  `to_char`; ties broken by article_id; DB tests at page boundaries.
- **CSP**: `/community` serves two inline scripts; its CSP lists both
  hashes; all other routes unchanged; test recomputes both hashes.
- **Seed/synthetic data**: dev-only, namespaced slugs (`synthetic-…`),
  cleaned up; never shipped in bundle; never the production branch.

## 8. Rollback

- Route flag `V50_DISCOVERY=off` (preview var or dashboard var; plain var,
  no secret): disables `/api/public/discover` + `/api/public/facets` and the
  `/community` feed on both Workers; `/blog*`, `/media/*`, `/wall/login`,
  auth unchanged; owner `/wall` falls back to the V50-01 tabs+list page.
- `V50_SHELL=off` still reproduces the Phase 1 golden outputs byte-for-byte.
- `0007.down.sql` restores the Phase 1 schema/functions before content uses
  facets; after content uses facets keep the schema and disable routes (no
  destructive down).

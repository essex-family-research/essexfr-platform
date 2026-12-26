# project-public-discovery-and-owner-library — proposal

Status: planned for implementation on feature branch
`feat/project-public-discovery-and-owner-library` of **both** repositories:
`essexfr-platform` (main baseline `af447a8`) and `editorial-studio` (main
baseline `b60ce90`). Migration `0007_public_discovery` is applied to the Neon
**dev** branch only; the production branch is never connected. Master
OpenSpec lives only in `essexfr-platform` (both repos' `AGENTS.md`); the
editorial-studio side follows the Phase 1 precedent and has no second
OpenSpec change.

## Why

The approved v50 plan (`~/Developer/v50-openspec-design-2026-12-26/openspec-plan.md`)
makes `project-public-discovery-and-owner-library` the second Phase 2 change
after V50-01. V50-01 shipped the shared shell, the `/community` hero and the
hidden-until-ship sidebar slots. V50-02 makes the public face of the platform
real: an anonymous reader can search and browse published research at
`/community` by surname, parish, record type and theme; an owner can manage
their whole library from a real `/wall` dashboard. The design inputs are
`openspec-plan.md` (§2 conventions, V50-02), `api-and-data-design.md` (0007
schema, index catalogue, §4.2 search, §5.3 endpoints), `inventory.md` S05/S06
and Michael's explicit directives in the V50-02 brief (real cover images, no
red eyebrow lines on Community, white background, no border/divider lines,
larger type, Lucide icons only, D9 no counts/social proof, SSR `no-store`).

## What changes

- **editorial-studio, migration `0007_public_discovery` (`up`/`down`)**:
  - `editorial.facet` (kinds `SURNAME`, `PARISH`, `RECORD_TYPE`, `PERIOD`,
    `THEME`; `(kind, slug)` unique; `ACTIVE|RETIRED`) and
    `editorial.article_facet`.
  - Projection copies `public_read.facet` / `public_read.article_facet` and
    `public_read.article.cover_media_id` (media id only, never a storage
    key).
  - Indexes `idx_public_read_article_fts` (GIN expression
    `to_tsvector('english'::regconfig, title || ' ' || coalesce(excerpt,'')
    || ' ' || body_markdown)`), `idx_public_read_article_newest`
    `(published_at DESC, article_id DESC)`,
    `idx_public_read_article_facet_facet (facet_id, article_id)`,
    `idx_public_read_facet_kind (kind, slug)`, owner list indexes
    `idx_article_owner_status_updated`, `idx_article_owner_updated` and
    title order support.
  - Functions: `editorial.create_facet`, internal `editorial._set_facets`;
    extended `editorial.create_owner_draft`, `editorial.add_article_revision`,
    `editorial.submit_external_draft` (facets); replaced
    `publishing._apply_public_change` (facets + cover projection),
    `publishing.approve_revision`, `publishing.publish_article`,
    `publishing.revoke_article` (drops article + facets in the same
    transaction), `publishing._article_drift` (cover + facet drift),
    `publishing.projection_drift`.
  - Grants: `app_public_read` SELECT only on new `public_read.*` tables;
    `app_backend` SELECT on `editorial.facet`/`article_facet` +
    `public_read.facet`/`article_facet` and EXECUTE on the replaced public
    functions; `app_backup` SELECT; `PUBLIC` revoked everywhere; no
    `CREATE EXTENSION`; no dynamic SQL.
  - Static guards updated in the same change (`EXPECTED_VERSIONS` = 0001–0007,
    required tables/functions).
- **editorial-studio, backend Worker**:
  - `GET /api/public/discover` (anonymous, `app_public_read` only): `q`,
    `kind`, `facet`, `sort=newest`, opaque `cursor`, `limit` (default 20, max
    24) → `{items, nextCursor}`. Cursor binds the filter hash; mismatch →
    400 `invalid_cursor`. No relevance sort.
  - `GET /api/public/facets?kind=` → public facet vocabulary with counts over
    public articles only.
  - `GET /api/public/articles/:slug` extended: `facets`, `coverMediaId`,
    `author {displayName, initials}` in addition to every existing field.
  - `GET /api/wall/articles?tab=&cursor=&limit=&sort=` extended with owner
    keyset pagination (`updated` default `(updated_at DESC, article_id DESC)`,
    `title` `(lower(title), article_id)`), `nextCursor`, plus
    `excerpt`/`coverMediaId`/`pendingRevisionNo` on items.
  - `GET /api/wall/summary` → real owner counts `{all, published, private,
    drafts, pending, integrityErrors}`.
  - `POST /api/research/facets`, `GET /api/research/facets?q=` (owner/editor)
    and `facets` accepted on `POST /api/research/articles`, revision creation
    and submissions/import (validated to existing ACTIVE facets).
  - Rollback flag `V50_DISCOVERY` (plain var, preview `"on"`): off makes
    `/api/public/discover` and `/api/public/facets` answer 404. `/blog*`
    unaffected.
- **essexfr-platform, Discover at `/community`**:
  - Server-rendered Discover feed: search input (250 ms debounce with Enter and
    a Search button, superseded requests aborted), facet chips Latest /
    Surnames / Parishes / Documents / Themes (Themes menu lists real THEME
    facets), sort Newest only, grid/list toggle persisted as a client
    preference, image-led result cards with real covers through `/media/:id`
    and a design-system fallback treatment when an article has no cover, real
    empty state, loading and error states.
  - Platform JSON proxy `GET|HEAD /api/public/discover` and
    `/api/public/facets` (binding call, no cookies forwarded, `no-store`,
    `noindex`) for progressive enhancement.
  - Red eyebrow/kicker text removed from the Community page, white
    background, no border/divider lines, larger readable type, Lucide-style
    SVG icons only, no comment/appreciation counts (D9), author names
    non-clickable text + initials, SSR `no-store`, `noindex`.
- **essexfr-platform, owner "My research" dashboard at `/wall`**:
  - Tabs All Research / Published / Private / Drafts (+ existing Pending
    Review) with real counts, stat tiles from `/api/wall/summary`, recent
    research cards (cover or fallback, status/visibility badge, title,
    excerpt, meta, Open and Edit links), "View all" cursor list, "Write
    research" → existing `/wall/articles/new`, real empty/loading/error
    states. Rollback flag `V50_DISCOVERY` off renders the V50-01 wall page
    unchanged (owner dashboard falls back to Phase 1 `/wall` tabs).
- **Rollback**: flags `V50_DISCOVERY` (routes/feed; blog unaffected) and
  existing `V50_SHELL`; `0007.down.sql` drops only the new tables, columns,
  indexes and restores the Phase 1 function bodies (safe before content uses
  facets; afterwards keep the schema and disable routes).

## Scope (24 inventory rows — exactly V50-02)

DSC-04…DSC-14, DSC-18; MY-01…MY-10, MY-12, MY-14. Every ID has exactly one
disposition in `specs/v50-public-discovery-and-owner-library/spec.md`
§Disposition checklist. MY-05 (Documents tab) and MY-10 (Documents stat)
cannot show real data until the archive schema ships in V50-13
(`archive.document`): they are **hidden (no dead link, no fabricated count)**
and deferred to V50-13. MY-11 (Write research, primary owner V50-04) is
outside the 24 rows; the plan text for V50-02 still requires the button on
the dashboard, so it is rendered as a link to the existing
`/wall/articles/new` route.

## Non-goals

- No appreciation/comment/bookmark UI or counts (V50-08; D9); no
  "Most appreciated" sort; no relevance-ranked cursor; no social proof.
- No member directory, no Find partners, no author profile links or
  `public_read.author_profile` (V50-03/V50-06): author names are
  non-clickable text + initials.
- No Jodit editor, no rich working copy, no facet picker UI in the editor
  (V50-04); no document/archive features (V50-13).
- No CDN/edge caching (SSR `no-store` until V50-14/D13); no production route,
  DNS or cutover; no Neon production-branch access; no paid service; no new
  secret; no workflow/branch-protection/repo-setting change; no new
  dependency.
- No mocked people, titles, counts, stats, images or seed data in source or
  the built bundle; no fake cover images (a real cover via `/media/:id` or a
  design-system fallback treatment only).

## Evidence

`~/Developer/v50-02-2026-12-26/EVIDENCE-PACKET.md`, stage log
`~/Developer/v50-02-2026-12-26/progress-v50-02.md`, `evidence/`, `plan/`,
`cross-check/`.

# Discover Query Contract (Gate 0)

Status: **FROZEN at Gate 0 for the platform side** (tasks 0.1–0.4). Normative
for the platform proxy, Discover SSR/client, mock studio and the separately
owned `editorial-studio` companion PR. Matches
`openspec/changes/discover-research-experience/specs/discover-query-contract`
(DQC-1…DQC-8) and the decisions in `design.md` §D1/§D4/§D9.

| Field | Value |
|---|---|
| Contract version | `discover-query-contract/1` (2026-12-31) |
| Platform frozen types | `src/discovery/contract.ts` (`SUPPORTED_SORTS`, `FACET_KINDS`, `FACET_PARAM`, `FACET_KIND_BY_PARAM`, `DiscoverCriteria`, `emptyCriteria`, `isDiscoverSort`, `buildCriteriaParams`, `criteriaEqual`, `isFeaturedItem`) |
| Platform API client | `src/discovery/api.ts` (`DiscoverQuery`, `DiscoverItem`, `DiscoverResult`, `DiscoverFacetCount`, `fetchDiscover`, `fetchMemberDiscover`, `buildDiscoverParams`) |
| Platform proxy helper | `src/discovery/proxy.ts` (`filterDiscoverProxyParams`, `DISCOVER_PROXY_ALLOWLIST`) |
| Mock studio (parity fixture) | `tools/discover-e2e/mock-studio/` |
| **Studio-R2 contract answers** | **Confirmed 2026-12-31**; independent QA PASS on PR #24 head `889d8e7` (§13) |
| **Studio companion PR** (`editorial-studio`) | **MERGED — PR #24** https://github.com/essex-family-research/editorial-studio/pull/24 (branch `feat/discover-query-companion`) |
| **Studio companion head SHA** | **`889d8e758b5ee291c25b2120be09c088d5a3e61d`** (QA-passed PR head); **merged on studio main as `fc4e5619e76581d2639430af60330d541bae5cad`**; preview deploy run 53082427894 success (Worker version `08d7ccd0-932e-4ef2-b76c-4613ff7b7229`) |

---

## 1. Scope and endpoints

`GET|HEAD` (JSON; only `GET` is accepted by the studio; the platform proxy
answers `405` for other methods):

| Endpoint | Audience | Visibility | Identity |
|---|---|---|---|
| `GET /api/public/discover` | guest, public feed | public projection only (`public_read`) | none — never reads or forwards a cookie |
| `GET /api/discover` | member (session-scoped) | public items + posts shared with the session | reader session cookie (studio resolves the Better Auth session) |
| `GET /api/public/facets?kind=KIND` | guest/member vocabulary menu | public projection only | none |

The platform proxies these same paths (`src/app.ts`; allowlist helper
`src/discovery/proxy.ts`, see §9). The browser client calls the same-origin
proxy paths only; it never talks to the studio directly.

The human-facing page `/community` uses the canonical query names `q`,
`surname`, `parish`, `record_type`, `period`, `theme`, optional kind-only
`kind`, `sort`, and `cursor` only for no-JS links (design §D1); the JSON API
uses the `facet=KIND:slug` form specified below.

## 2. Facet vocabulary and shared constants

Five facet kinds in **canonical order** (backend CHECK constraint):

```ts
export const FACET_KINDS = ["SURNAME", "PARISH", "RECORD_TYPE", "PERIOD", "THEME"] as const;
export const FACET_PARAM = {
  SURNAME: "surname", PARISH: "parish", RECORD_TYPE: "record_type",
  PERIOD: "period", THEME: "theme",
} as const;
export const FACET_KIND_BY_PARAM = { surname: "SURNAME", parish: "PARISH", ... } as const;
```

Item `facets` MUST be ordered by `FACET_KINDS`; absent facets are omitted.

### `SUPPORTED_SORTS` subset policy

`SUPPORTED_SORTS` lives at **`src/discovery/contract.ts`** and is the single
platform constant:

```ts
export type DiscoverSort = "newest" | "oldest" | "title" | "relevance";
export const SUPPORTED_SORTS: readonly DiscoverSort[] = ["newest", "oldest", "title", "relevance"];
```

- The API accepts exactly these four `sort` values (anything else → 422
  `invalid_input`).
- The platform sort control exposes **only** entries listed in
  `SUPPORTED_SORTS`, and `relevance` only when the query has non-empty
  trimmed `q`.
- If the studio companion PR ships a subset, record the subset in §13 and in
  `SUPPORTED_SORTS` in the same platform PR; the UI hides only the unsupported
  option. No consumer re-declares its own list.

## 3. Query parameters and validation (`DQC-1`, `DQC-2`, `DQC-8`)

Accepted on `/api/public/discover` and `/api/discover`:

| Parameter | Repeatable | Meaning |
|---|---|---|
| `q` | no (duplicate → 422) | Full-text search text; trimmed; whitespace-only → treated as absent |
| `facet` | **yes**, up to 5 | `KIND:slug`; AND across supplied facets and `q`; at most one per kind |
| `kind` | no (duplicate → 422) | Legacy: with `facet=slug` (colon-less) one legacy pair; alone = "any value of this kind" |
| `sort` | no (duplicate → 422) | `newest` (default) \| `oldest` \| `title` \| `relevance` |
| `cursor` | no (duplicate → 422) | Opaque keyset token from a previous `nextCursor` (§8) |
| `limit` | no (duplicate → 422) | Page size; default `12`, maximum `24` (larger values clamp to 24; non-integer/`<1` → 422) |

Rules (422 answers `{error:{code:"invalid_input",message}}` and runs **no
query**):

1. **Multi-facet form** — `facet=KIND:slug` repeated:
   - at most 5 values, at most one per kind;
   - `KIND` is exact uppercase, one of `FACET_KINDS`;
   - value must contain exactly one `:`; the slug is checked **after
     percent-decoding** against `^[a-z0-9]+(-[a-z0-9]+)*$`, length ≤ 64;
   - malformed value, missing colon, lowercase/unknown kind, duplicate kind,
     > 5 facets, uppercase slug, invalid encoding or over-long slug → 422.
   - A **well-formed unknown slug** (e.g. `PARISH:nowhere`) answers **200**
     with `items: []`, `total: 0`, `nextCursor: null` and the full visible
     facet vocabulary (the slug is not added to `facets`).
2. **Duplicate scalar parameters** — `q=a&q=b`, `sort=oldest&sort=newest`,
   duplicate `kind`/`cursor`/`limit` → 422 `invalid_input`. (The platform
   proxy preserves duplicates so the backend rejects them; it never silently
   picks one.)
3. **Legacy compatibility** — a single `kind=KIND&facet=slug` (colon-less
   slug) behaves identically to one `facet=KIND:slug` and returns the same
   items/order plus the additive `total` and first-page `facets` fields.
   `kind=KIND` alone (no `facet`) is the "any value of this kind" filter:
   every returned item carries at least one facet of that kind.
4. **Mixing forms** — any request containing `kind` together with a repeated
   facet list, a colon facet value, or more than one `facet` value answers
   422 `invalid_input` (e.g. `kind=SURNAME&facet=wood&facet=PARISH:thorndon`,
   `kind=THEME&facet=THEME:probate`).
5. **`sort=relevance` requires non-empty trimmed `q`** (missing or
   whitespace-only → 422).
6. **Unlisted parameters** are dropped by the proxy and ignored by the API
   (`debug`, `admin`, `redirect`, …).
7. **Page-level validation** (`/community`, platform codec, design §D1):
   trimmed empty `q` omitted; control/bidi characters or `q` > 100 chars →
   422; duplicate `q`/`sort` → 422; unknown `sort` → 422; slug checked after
   decoding against the same kebab-case regex ≤ 64; unknown well-formed slug
   → normal 200; unknown page parameters ignored. The route validates before
   any backend call.
8. **Legacy page redirect** — `GET`/`HEAD /community?kind=KIND&facet=slug…`
   answers **301** with a same-origin relative `Location` to the canonical
   URL (`?q=…&<kind>=slug&sort=…&cursor=…`, preserving q, other criteria,
   sort and cursor) before any session/discovery call. `kind` alone stays
   200 (already canonical). Other methods stay 405.

**Platform param builder** (`buildDiscoverParams(query)` in
`src/discovery/api.ts`) — used by both `fetchDiscover` and
`fetchMemberDiscover` so guest and member requests are byte-identical for the
same criteria:

- legacy call with `kind`+`facet` (no `facets`): emit `q`, `kind`, `facet`,
  `sort` (default `newest`), `cursor`, `limit` — identical to the previous
  client (keeps old studio compatibility);
- new form with any `facets` slug: emit `q`, repeated `facet=KIND:slug` in
  canonical kind order, `sort=<sort>` (always, default `newest` included),
  `cursor`, `limit`; a legacy `kind`/`facet` or `kinds` also passed alongside
  facet slugs is ignored (the UI never produces the mix; the API would 422);
- kind-only: with no facet slugs, exactly one `kinds` entry (or legacy
  `kind` alone) emits `kind=KIND` (no `facet`); if a caller passes several
  kind-only flags the canonical first is emitted.

## 4. Response shape (`DQC-6`)

`GET /api/public/discover` and `GET /api/discover` answer `200` with a
top-level JSON object (not wrapped in `data`):

```json
{
  "items": [
    {
      "articleId": "uuid",
      "slug": "wood-thorndon-probate-inventories",
      "title": "Wood family of Thorndon: probate inventories, 1650–1700",
      "excerpt": "… or null",
      "coverMediaId": "uuid or null",
      "mediaIds": ["uuid", "…"],
      "readingMinutes": 12,
      "author": { "displayName": "Margaret Essex", "initials": "ME" },
      "facets": [{ "kind": "SURNAME", "slug": "wood", "label": "Wood" }],
      "publishedAt": "2026-12-20T09:00:00.000Z",
      "updatedAt": "2026-12-20T09:00:00.000Z",
      "featured": true,
      "sharedBy": { "displayName": "…", "initials": "…" }
    }
  ],
  "nextCursor": "opaque or null",
  "total": 18,
  "facets": [{ "kind": "SURNAME", "slug": "wood", "label": "Wood", "count": 5 }]
}
```

- **`featured`** — boolean on every item: `true` only for an operator-marked
  public article; shared items are `false`. Consumers treat a **missing
  field as `false`** (`isFeaturedItem`) and never mark a card featured by
  position (e.g. index 0). `featured` only promotes under `sort=newest`.
- `mediaIds` (cover first, ≤ 4), `readingMinutes` (whole minutes derived
  server-side; absent when unknown — never estimated client-side),
  `coverMediaId`, `author`, `facets` (canonical kind order), `publishedAt`,
  `updatedAt` remain as before. `sharedBy` appears only on member shared
  items.
- **Null dates & member shared-first ordering**: a member shared post may
  carry `publishedAt: null` (it was never published); public items always
  have a date. The platform's frozen `DiscoverItem.publishedAt` type stays
  `string` for backward compatibility — consumers that format the date must
  tolerate `null` at runtime. **Member feed first-page rule (SYNC-R2):** an
  uncursored `GET /api/discover` (session cookie) MUST place matching
  shared-with-me non-public items FIRST (sharedBy) before the public page-1
  items, which remain identical to `/api/public/discover`; shared items must
  not be sorted among public items by `published_at NULLS LAST` (which hides
  them at position 13+ when the public corpus fills page 1). Public sort
  applies to the public portion; cursor pages are public-only and never
  repeat shared items; member `total` covers public + matching shared.
- `last`/`nextCursor`: opaque string or `null` when the last page was
  returned.
- `total` and first-page `facets`: additive fields; older studio responses
  omitted them and the platform tolerates their absence (`total` → no count
  rendered; `facets` → fallback to `/api/public/facets?kind=`, §6).
- `GET /api/public/facets?kind=` keeps its exact shape
  `{ data: { facets: [{ kind, slug, label, count }] } }` (public counts
  only).

## 5. Sort orders (`DQC-3`)

Applied server-side to the whole result set, total order with deterministic
tie-breaks so keyset pagination never duplicates or skips rows. Postgres
defaults `DESC` to `NULLS FIRST`, so `NULLS LAST` is explicit everywhere a
date is descending.

| `sort` | ORDER BY tuple | Notes |
|---|---|---|
| `newest` (default) | `featured DESC, published_at DESC NULLS LAST, article_id DESC` | Featured promotion exists **only** here |
| `oldest` | `published_at ASC NULLS LAST, article_id ASC` | Featured is **not** promoted |
| `title` | `lower(title) COLLATE "C" ASC, article_id ASC` | Deterministic database collation pinned to `"C"` (byte/code-point order, independent of DB locale); featured is **not** promoted |
| `relevance` | `rank DESC, published_at DESC NULLS LAST, article_id DESC` | Requires non-empty trimmed `q` (else 422); featured is **not** promoted |

**Relevance rank expression** — the rank MUST use the **same indexed FTS
document and the same query expression** as the full-text predicate, so the
partial index is usable and the two never disagree:

```sql
-- Document (matches existing GIN expression index
-- idx_public_read_article_fts from migration 0007_public_discovery):
to_tsvector('english'::regconfig,
  title || ' ' || coalesce(excerpt, '') || ' ' || body_markdown)

-- Predicate:
to_tsvector('english'::regconfig,
  title || ' ' || coalesce(excerpt, '') || ' ' || body_markdown)
  @@ <query>

-- Rank:
ts_rank_cd(
  to_tsvector('english'::regconfig,
    title || ' ' || coalesce(excerpt, '') || ' ' || body_markdown),
  <query>
)
```

`<query>` is one single binding used for both the predicate and the rank; the
pinned expression is `websearch_to_tsquery('english'::regconfig, $q)`
(`plainto_tsquery` is the open point to confirm with Studio-R2 against the
existing `src/discovery/discover.ts` FTS predicate — whichever constructor
the current code uses MUST be used identically for predicate and rank).
Keyset cursor comparison for `relevance` carries `(rank, published_at,
article_id)` using the same expression.

`NULLS LAST` applies to the **public** ordering (public items always have a
date; date ties break by `article_id`). Member shared-with-me items with
`publishedAt: null` are NOT part of the public sort: they are prepended to the
uncursored member first page (SYNC-R2) ahead of the public page-1 items and
excluded from cursor pages; their deterministic order is `updatedAt DESC,
slug ASC`. (Studio PR #24 initially sorted them `NULLS LAST` among public
items, which hid a shared item behind a 12-item public corpus — routed to
Studio-R2 as a hotfix; platform mock + E2E now pin the shared-first rule.)

## 6. `total` and first-page facets (`DQC-4`, `DQC-5`)

- **`total`** — integer evaluated **per request**: exact matches for the
  full `q` + facet set (AND) over the requester's visible set, **before**
  `limit`/`cursor`. It is not a transaction snapshot: with unchanged data and
  visibility every page of the same filter set returns the same total; a
  publish/revoke/share change is reflected on the next request. Member totals
  cover the session's visible set (public + shared with this member); private
  or unshared articles are never counted or returned.
- **`facets`** — present on **first-page** responses (no `cursor`); cursor
  pages may omit it (the platform accepts an omitted or empty `facets`
  field). Contents:
  - the **complete visible facet vocabulary** of all five kinds (the same
    entries as `/api/public/facets` for public requests; session-visible
    entries for members), regardless of how many match — options always
    include `count: 0` entries and the selected known values;
  - `count` is **disjunctive**: for kind `K`, count articles matching `q` and
    all selected facets of kinds **other than `K`** (ignoring `K`'s own
    selection / kind-only filter), including zero counts;
  - an unknown selected slug is **not** in `facets`; the platform still shows
    it as a removable active filter;
  - ordering: canonical kind order (`SURNAME`, `PARISH`, `RECORD_TYPE`,
    `PERIOD`, `THEME`), then label (case-insensitive, deterministic tie on
    slug);
  - facet counts never leak non-public articles or other members' shares.
- **Fallback** — when a response has no `facets` field, the platform fetches
  `/api/public/facets?kind=<kind>` per picker kind for options and shows no
  filtered counts (never fabricated). `/api/public/facets?kind=` itself stays
  unchanged: `{kind, slug, label, count}` entries with vocabulary-wide counts
  over public articles only, ordered by label.

## 7. Cursors (`DQC-7`)

- Opaque **keyset** token (never an offset), bound to:
  `(endpoint/visibility scope, normalised filter hash of trimmed q + canonical
  sorted facet set + kind-only + sort, key tuple of the last row in the sort
  order)`.
- **Public scope**: cursors minted on `/api/public/discover` are public-only.
- **Member scope**: cursors minted on `/api/discover` bind the session's
  actor identity **and** visible set (shared items included).
- Replay rules → **400 `{error:{code:"invalid_cursor",message}}`** with no
  items, counts or shared data, and no query for data:
  - cursor minted for one filter set replayed with a different `q`, facet,
    kind-only or `sort`;
  - member A's cursor replayed by member B on `/api/discover`;
  - a member cursor replayed on `/api/public/discover`;
  - a public cursor replayed on `/api/discover`.
- Ties at page boundaries (same `published_at`, `title`, `featured` or
  relevance score, including null dates) never duplicate or skip an article
  under any of the four sorts.
- **No schema change / migration**: no new table, column or migration; the
  public read role `app_public_read` still reads only `public_read`; existing
  indexes only. (The mock studio uses a simplified deterministic token
  `v1.<offset>.<hash8>` bound to the same scope + filter hash to exercise the
  400 paths; it is not the studio token format.)

## 8. Proxy allowlist (`DQC-8`)

`filterDiscoverProxyParams(pathname, search)` (`src/discovery/proxy.ts`) is
the frozen helper the platform route (`src/app.ts`, Agent 1 wiring) calls
before forwarding to the `EDITORIAL_STUDIO` Service Binding:

| Path | Allowlist | Notes |
|---|---|---|
| `/api/discover`, `/api/public/discover` | `q`, `facet` (repeated, `getAll`), `kind`, `sort`, `cursor`, `limit` | unknown params dropped |
| `/api/public/facets` | `kind` | unknown params dropped |
| any other path | none | `{ ok: true, params: empty }` |

Behaviour:

- Repeated `facet` values are preserved **in request order** (including an
  empty value, so the backend rejects the malformed list with 422);
- repeated scalar values are **preserved in order** so the backend returns
  its own 422 `invalid_input` for duplicate `q`/`sort`/`kind`/`cursor`/
  `limit`; empty scalar values are dropped;
- a value longer than **1024** characters → `400 invalid_cursor` for
  `cursor`, otherwise `422 invalid_input`;
- `GET|HEAD` only; other methods → `405`; binding unconfigured/failing →
  `503`;
- backend statuses `200`, `400`, `404`, `422` pass through untouched (body +
  proxy headers, `Cache-Control: no-store`, `Content-Type:
  application/json; charset=utf-8`; `HEAD` carries the GET body as before);
- the reader's session cookie is forwarded **only** on the member
  `/api/discover` path; the public `/api/public/discover` and
  `/api/public/facets` paths never receive `cookie`, `authorization` or
  `origin`; the internal secret is added server-side only;
- cookie-less `/api/discover` is rewritten to `/api/public/discover`
  (guests get the public feed); a stale session (backend 401/403 on
  `/api/discover`) falls back to the public feed;
- `200`/`400`/`422` map honestly on `/community` (400 cursor error state, 422
  input error state, 503 unavailable); the page codec validates locally
  before any backend call.

## 9. Performance targets and benchmark method (task 0.2; referenced by 2.3)

**These are targets from V502-R14, not production measurements.** They are
verified on a recorded development corpus by the studio companion PR (task
2.3); evidence is recorded in the studio repository and linked from §13.

| Metric | Target (warm) |
|---|---|
| DB query p95 | ≤ 50 ms |
| API p95 | ≤ 300 ms |
| Discover lab LCP | ≤ 2.5 s |
| Discover lab INP | ≤ 200 ms |
| Discover lab CLS | ≤ 0.1 |

Requirements for the measurement record (task 2.3):

- **Corpus**: record the development corpus size (public articles, facet
  vocabulary size per kind, facet assignments, shared items);
- **Request mix**: record the benchmarked request classes and counts —
  multi-facet AND (2–5 facets), each `sort` (`newest`, `oldest`, `title`,
  `relevance` with `q`), `q`-only, facet-only, kind-only, legacy
  `kind`+`facet`, first page with `total` + disjunctive `facets`, cursor
  pages, member feed with shared items, and 400/422 rejects (no query);
- **Browser/region**: record the browser + exact version and the region used
  for the API and lab measurements (e.g. the Playwright version/engine and
  the Worker preview region);
- **Warm vs cold**: warm p95 is measured after warm-up (connection pool /
  Worker isolate warm, repeated requests, discard first N); **cold starts
  are reported separately** and are not folded into the warm p95;
- **DB method**: `EXPLAIN (ANALYZE, BUFFERS)` on every benchmarked query
  class confirming existing indexes are used (`idx_public_read_article_fts`,
  `idx_public_read_article_newest`, `idx_public_read_article_facet_facet`,
  `idx_public_read_facet_kind`, title order support); confirm no new
  table/column/migration exists and `app_public_read` still reads only
  `public_read`;
- **API method**: repeated warm HTTP requests against the studio preview
  (or a local studio Worker on the recorded dev branch) per request class;
  report p50/p95 and sample counts;
- **Lab metrics**: Lighthouse/Playwright lab run of the Discover page on the
  mock rig or a recorded dev corpus at a fixed viewport, recording browser
  version, region, corpus and request mix; LCP, INP and CLS reported with
  the target verdict;
- If a query class exceeds budget, optimise the query — not the contract
  (design §D4 risk note).
- `relevance` may be dropped from `SUPPORTED_SORTS` if ranking cannot meet
  the contract in time (§2 subset policy).

## 10. Ownership and merge gate (task 0.3)

- **Platform (this repo, Agent 4)** owns: this contract document, the mock
  studio fixture + parity tests, the proxy allowlist helper, frozen
  types/client, SSR/UI fallback behaviour.
- **Studio (`editorial-studio`, sibling repo, Studio-R2 / Master Plan lane)**
  owns the separately owned companion change/PR: `parseDiscoverParams` /
  `discoverPage` parser and SQL changes (repeated `facet`, legacy and
  kind-only, mixing/duplicate → 422, sort tuples + `NULLS LAST` + title
  collation + `ts_rank_cd` relevance, per-request `total`, complete
  disjunctive facet vocabulary, session/visibility-bound cursors, no
  schema/migration, privacy, unit/DB tests, benchmarks).
- **This platform worktree never edits studio.**
- **Merge gate**: platform PR-5 (tasks 2.4/2.5, D2/D4 integration consuming
  the extended contract) **cannot merge** until the studio companion PR is
  merged / preview-verified **and its head SHA is recorded in this document**
  (§13 table). Every platform D2/D4 PR description must reference this gate.
  Platform D1/D3 ship independently (missing `featured` → `false`,
  `total`/`facets` absent tolerated, new facet/sort params not sent until
  D2).
- Studio changes are additive; old params and responses stay valid.
- `SUPPORTED_SORTS` stays at `src/discovery/contract.ts`; subset policy in
  §2.

## 11. Gate 0 checklist

| Task | Status in Wave 0 | Evidence / note |
|---|---|---|
| 0.1 Contract doc matches both spec files, reviewed by Studio-R2 with sign-off recorded | **Done** | Studio-R2 contract answers confirmed + independent QA PASS on PR #24 (§13); merged as `fc4e5619e76581d2639430af60330d541bae5cad` |
| 0.2 Performance targets + benchmark method recorded, referenced by 2.3 | Done (text) | §9; targets from V502-R14, marked not production measurements |
| 0.3 Companion ownership + merge gate confirmed with Studio-R2; gate written + referenced in platform PR descriptions | **Done** | §10, §13; PR #24 merged at `fc4e5619e76581d2639430af60330d541bae5cad`; platform PR #42 references the gate + preview/QA evidence |
| 0.4 Freeze shared interfaces (`contract.ts`, `proxy.ts`, `api.ts` signatures, `DiscoverView` fields confirmed by Agent 1) | **Done** | `src/discovery/contract.ts`, `proxy.ts`, `api.ts`; `src/community/view.ts`; unit tests `src/discovery/{api,proxy}.test.ts`; `pnpm typecheck && pnpm test` |

## 12. Handoff to Studio-R2 (historical — answered by PR #24, merged at `fc4e5619e76581d2639430af60330d541bae5cad`)

The following items were handed to Studio-R2 (owner of the `editorial-studio`
companion change/PR) and are now implemented/answered by PR #24; they were
not verifiable from the platform worktree and are retained for traceability:

1. **Sign-off on this document** (review against
   `specs/discover-query-contract` DQC-1…DQC-8) and the companion PR link.
2. **Parser**: repeated `facet=KIND:slug` (≤ 5, one per kind, strict uppercase
   kind, decoded kebab slug ≤ 64), legacy `kind`+`facet` equivalence, kind-only
   `kind`, mixing/duplicate scalar/malformed → 422 without running a query.
3. **Sort SQL**: exact tuples in §5, `NULLS LAST` on every date order,
   deterministic title collation (`lower(title) COLLATE "C"` — confirm this
   is the intended collation, or state the existing deterministic collation
   used by `discover.ts` and update this document before merge),
   `ts_rank_cd` over the same indexed `to_tsvector('english', title || ' ' ||
   coalesce(excerpt,'') || ' ' || body_markdown)` document and the same
   query constructor (`websearch_to_tsquery` vs `plainto_tsquery` —
   confirm), relevance only with non-empty trimmed `q`, featured promotion
   only in `newest`.
4. **Totals + facets**: per-request `total` before limit/cursor over the
   visible set; first-page complete visible vocabulary for all five kinds
   with disjunctive counts (own kind excluded), zero counts, selected known
   values present, unknown selected slug absent, canonical kind then label;
   cursor pages may omit `facets`; `/api/public/facets?kind=` unchanged.
5. **Cursors**: keyset token binding endpoint/scope + filter hash + actor /
   visible set; cross-session and mixed-endpoint replay → 400
   `invalid_cursor`; ties never duplicate/skip; no schema/migration.
6. **Items**: `featured` boolean on every item (shared false, missing safe on
   the platform side), canonical-order `facets`, shared items may have
   `publishedAt: null` and `sharedBy`.
7. **Performance evidence** (task 2.3): benchmark record per §9 with corpus
   size, request mix, browser/region, cold starts separately, EXPLAIN using
   existing indexes, no migration.
8. **Companion PR merged / preview-verified**, head SHA recorded in §13,
   unit/DB tests passing (AND combinations, malformed/duplicate params,
   relevance requires q, tie-walking incl. null dates on every sort, cursor
   isolation member A/B/guest/public, totals/facets, legacy, privacy).
9. **Subset decision**: confirm all four sorts ship, or name the subset for
   `SUPPORTED_SORTS` (§2) before platform D2 exposes the sort control.

## 13. Review and merge-gate record (filled by Studio-R2 / Agent 4)

| Item | Value |
|---|---|
| Studio-R2 reviewer | Studio-R2 agent (contract answers delivered 2026-12-31; independent QA PASS 2026-12-31) |
| Review date | 2026-12-31 |
| Sign-off verdict | Contract answers confirmed: `websearch_to_tsquery('english', q)` identical for predicate + `ts_rank_cd`; title `lower(title) COLLATE "C" ASC, article_id ASC`; default limit 12 / max 24 clamp; all four sorts ship; relevance requires non-empty trimmed q; featured promotion only newest; no schema/migration; legacy 3-key/2-key public cursors still decode; member cursor binds actor + visible-set hash; cross-filter/member/public replay → 400 `invalid_cursor`; first-page complete disjunctive facets + zero counts + total; cursor pages omit facets; member shared items may carry `publishedAt: null` + `sharedBy` and are prepended to the uncursored first page before public page-1 items (SYNC-R2; NOT `NULLS LAST` among public — studio #24 regression hotfix pending); no platform `contract.ts`/`proxy.ts` change requested; independent QA PASS on PR #24 head `889d8e7` (2026-12-31); merged on studio main as `fc4e5619e76581d2639430af60330d541bae5cad`. |
| Studio companion change/PR link | https://github.com/essex-family-research/editorial-studio/pull/24 — **MERGED** (`fc4e5619e76581d2639430af60330d541bae5cad`; branch `feat/discover-query-companion`, QA-passed head `889d8e7`) |
| Studio companion head SHA | `889d8e758b5ee291c25b2120be09c088d5a3e61d` |
| Studio evidence (from Studio-R2) | typecheck PASS; unit 319 passed / 171 DB+bench skips; build PASS; design-system check PASS; wrangler preview dry-run PASS; full Neon dev DB suite 25 files / 259 tests passed; real-HTTP E2E `scripts/discover-e2e.mjs` 10 check groups PASS; corpus cleaned (public_read.article=12, 0 synthetic articles/facets/shares); evidence in studio `docs/discover-query-evidence.md`. Benchmarks: DB server-side p95 47.75 ms overall, multi-facet per-class 50.5–51.9 ms (marginally over 50 ms target); public API p95 56–146 ms; member endpoint p95 331–394 ms (Better Auth session resolution ~230–247 ms, untouched, over 300 ms target); existing indexes evidenced, no `lower(title)` index/migration; lab LCP/INP/CLS not measured in studio. |
| Studio independent QA | **PASS** on exact PR #24 head `889d8e758b5ee291c25b2120be09c088d5a3e61d` (read-only reviewer; independently re-ran Neon dev test:db 25 files / 259 tests; CI green). Non-blocking caveats disclosed (multi-facet DB p95 50.5–51.9 ms vs ≤50; member API p95 331–394 ms vs ≤300 due to Better Auth resolution; lab LCP/INP/CLS unmeasured; low items on cursor NUL/surrogate → 503, legacy trimming parity, dev helper path/endpoint id, test DSN param). |
| Preview verification | **Preview deploy success** — workflow run 53082427894 on push to main, head `fc4e5619e76581d2639430af60330d541bae5cad`, job steps Typecheck/unit, Build, Deploy success; Worker `editorial-studio-preview` version `08d7ccd0-932e-4ef2-b76c-4613ff7b7229`, URL https://editorial-studio-preview.wudessex.workers.dev, `/health` HTTP 200. Unauthenticated probes of `/api/public/discover` and `/api/discover` return 404 by design (internal secret required); route-level preview verification awaits an approved E2E rig/internal secret. |
| `SUPPORTED_SORTS` subset shipped by studio | **All four** (`newest`, `oldest`, `title`, `relevance`) — matches platform `SUPPORTED_SORTS`. |
| Open questions | **Resolved:** FTS constructor `websearch_to_tsquery('english', q)` (same for predicate + `ts_rank_cd`); title `lower(title) COLLATE "C" ASC, article_id ASC`; limit default 12 / max 24 clamp. |
| Neighbour data cleanup | Neon dev read-only confirmation: 8 synthetic `identity.author` rows remain only because the append-only audit FK blocks deletion; 0 synthetic users/articles/facets/shares; `public_read.article` total 12; no public_read/article/facet/share leakage. |
| Merge gate status | **Studio side satisfied** — PR #24 merged, preview deployed, studio QA PASS, head + merged SHA recorded. **Platform integration E2E still unrun** because no allowed Neon dev config/credentials exist in this environment (`--mode=integration` refuses exit 2); platform mock E2E is not an integration result. Platform PR #42 remains open for owner review; no merge/deploy without owner approval. |
| Member shared-first hotfix (post-#24 regression) | **Studio PR #26 open** https://github.com/essex-family-research/editorial-studio/pull/26 (branch `fix/member-discover-shared-first`, base studio main `536449b`, head **`6d8dbb0fe138e7fc420ca78d9ab3790e474ccee1`**); not merged; studio independent QA + CI pending. Restores SYNC-R2: uncursored `/api/discover` first page = matching shared-with-me items first (updatedAt DESC NULLS LAST, slug ASC, article_id ASC) + public page-1 items; cursor pages public-only; total = public + shared; facets session-visible. Evidence on exact head: typecheck PASS, unit 334 passed/172 skipped, build PASS, Neon dev DB suite 25 files / 260 tests PASS incl. +1 regression (13 public + 1 shared null-date → page 1 [shared, 12 public], total 14; cursor page public remainder; q+facet shared+public; public endpoint omits shared). Platform mock/E2E pin in platform PR #44 covers the same rule; not integration evidence until #26 merges/preview-verifies. |

Record sign-off here (append row/date and SHA) when Studio-R2 reviews;
Studio companion is merged/preview-verified at `fc4e5619e76581d2639430af60330d541bae5cad`; the remaining open gate is platform integration E2E (allowed Neon dev config/credentials not available in this environment) and owner approval.

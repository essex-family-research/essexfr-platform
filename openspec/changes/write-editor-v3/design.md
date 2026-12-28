# V50-04 Write / Editor v3 — binding design

The approved mockup is visual evidence. This contract decides behavior; no worker infers enabled controls from mockup. Existing `/api/research/*` remains OWNER only. `V50_EDITOR` defaults off until acceptance.

## Data and SQL contract (M1 owns migration 0023)

`editorial.editor_working_copy`: `article_id uuid PRIMARY KEY REFERENCES editorial.article`, `author_id uuid NOT NULL`, `version bigint NOT NULL DEFAULT 0 CHECK(version>=0)`, `title text NOT NULL DEFAULT ''`, `summary text NOT NULL DEFAULT ''`, `seo_description text NOT NULL DEFAULT ''`, `document jsonb NOT NULL`, `sources jsonb NOT NULL DEFAULT '[]'`, `images jsonb NOT NULL DEFAULT '[]'`, `terms jsonb NOT NULL DEFAULT '[]'`, `facet_ids uuid[] NOT NULL DEFAULT '{}'`, `category_ids uuid[] NOT NULL DEFAULT '{}'`, `tags text[] NOT NULL DEFAULT '{}'`, `cover_media_id uuid`, `requested_visibility text NOT NULL DEFAULT 'PRIVATE' CHECK(IN ('PRIVATE','SHARED','PUBLIC'))`, `saved_at timestamptz NOT NULL DEFAULT now()`. All SQL functions assert `author_id=editorial.article.author_id`. Create inserts DRAFT/PRIVATE article and empty working copy, no revision. On first submit, server creates immutable slug from normalized title plus short article UUID suffix. Empty article is visible only in author's library.

`editorial.editor_media_metadata`: `media_id uuid PRIMARY KEY REFERENCES editorial.media_object`, `author_id uuid NOT NULL`, `alt/title/creator/credit/licence text NOT NULL`, `source_url text`, `width/height integer CHECK(>0)`. Licence enum: `OWN_WORK`, `PUBLIC_DOMAIN`, `CC0`, `CC_BY_4_0`, `CC_BY_SA_4_0`, `CC_BY_NC_4_0`; HTTPS source required except OWN_WORK. Upload JPEG/PNG/WebP at most 10 MiB, decode dimensions server side, mark READY only after R2 succeeds. R2 storage is an external side effect: upload R2 first, then `editor_register_media` atomically inserts media row/metadata/audit; on DB failure the unreferenced R2 key is garbage-collected, never exposed. Server generates opaque key and does not accept one from client. Author-only working-copy media gateway; public/Shared gateways accept only media attached to their pinned revision. Reject PDF, foreign READY IDs, external/data image URLs.

`editorial.editor_share_snapshot(article_id uuid,recipient_id uuid,revision_id uuid,created_at timestamptz, PRIMARY KEY(article_id,recipient_id))` pins immutable revision. Maintain 0022 `article_share` in the same transaction. Shared feed/read/media uses this revision only; remove `COALESCE(approved_revision,latest)` from Shared paths. Working copy is a sidecar never joined by public or Shared readers. Reshare new revision explicitly. Shared citations from pinned revision may be unpublished, but private notes/working copy never leave author scope.

Canonical `document` is JSON `{schemaVersion:1,blocks:[...]}`. Blocks: `paragraph|heading1|heading2|quote|bulletList|numberList|figure`. Text blocks have `runs:[{text,marks?:('bold'|'italic'|'underline'|'strike')[],link?:httpsURL,citationId?:uuid,termId?:uuid}]`; lists have 1–50 run arrays; figure has `{mediaId,caption,alignment:'left'|'right'|'full'}`. Unknown keys, raw HTML, CSS, SVG, event handlers, control characters, javascript/data URLs rejected. Server validates structure, ownership and URLs, escapes all text/attributes at render; no DOM sanitizer dependency in Worker. Limits: request 512 KiB, document 400 KiB, 500 blocks, 100k visible characters, run 10k, title 120, summary 300, SEO 160, 50 sources, 30 images, 30 terms, 10 facets, 3 categories, 10 tags. Sources `{id,label,citationText,url?,archiveRef?}` require HTTPS URL or archiveRef. Terms `{id,label,definition,sourceUrl?}`. Images `{mediaId,alt,title,creator,credit,licence,sourceUrl?,width?,height?}`. Every ID is stable UUID.

M1 delivers SECURITY DEFINER `editorial` functions, `p_actor uuid` first: `editor_create_article(p_actor,p_article_id uuid,p_slug text) RETURNS jsonb`; `editor_save_working_copy(p_actor,p_article_id uuid,p_expected_version bigint,p_payload jsonb) RETURNS jsonb`; `editor_submit_revision(p_actor,p_article_id uuid,p_expected_version bigint,p_projection jsonb) RETURNS jsonb`; `editor_share_revision(p_actor,p_article_id uuid,p_recipient_id uuid,p_revision_id uuid) RETURNS jsonb`; `editor_list_shares(p_actor,p_article_id uuid) RETURNS jsonb`; `editor_unshare(p_actor,p_article_id uuid,p_recipient_id uuid) RETURNS jsonb`; `editor_set_visibility(p_actor,p_article_id uuid,p_mode text) RETURNS jsonb`; `editor_owner_approve(p_actor,p_article_id uuid,p_revision_id uuid) RETURNS jsonb`; `editor_owner_publish(p_actor,p_article_id uuid,p_revision_id uuid) RETURNS jsonb`; `editor_owner_archive(p_actor,p_article_id uuid) RETURNS jsonb`; `editor_register_media(p_actor,p_media_id uuid,p_metadata jsonb) RETURNS jsonb`; `editor_audit_conflict(p_actor,p_article_id uuid,p_expected_version bigint) RETURNS void`; `editor_consume_rate_limit(p_actor,p_scope text,p_key text,p_capacity integer,p_window_seconds integer) RETURNS integer` (seconds until retry, zero if allowed). Lock article row, compare-and-swap `UPDATE ... WHERE version=p_expected_version RETURNING`, then audit within same function transaction. One concurrent save wins, other 409. All lifecycle functions verify role, author or reviewer status, article state and selected revision; direct MEMBER approve/publish/revoke is 403. Named SQLSTATEs map conflict/forbidden/invalid. `REVOKE ALL FROM PUBLIC`; EXECUTE to `app_backend`; `app_backup` SELECT for backup; no `app_public_read` working copy/metadata grant. Down migration drops objects and restores replaced functions verbatim.

At submit, M2 validates JSON and builds one projection payload; M1 submit function writes revision, citations, media links, taxonomy and audit atomically from that payload, and rejects any projection ID not owned by the actor: markdown from escaped semantic nodes and existing blog figure caption grammar; contiguous `[1]` citation markers by first appearance, repeated sources reuse number, no unknown ID/orphan marker; `editorial.citation` rows in first-use order with `public_approved=false`; cover first and inline ordinal `revision_media`; facet/category/tag rows. Revision is created at submit, never autosave. OWNER approval sets selected revision's citations `public_approved=true` in the same transaction before public projection. Public publish only after explicit OWNER approve + publish; public renderer meta description reads revision SEO/excerpt for member slugs, OG image uses approved cover and decoded dimensions, with curated override for curated slugs. Discover preview uses actual card renderer or SSR fragment from integrator with saved title/summary/cover/topics; missing fields hidden. Curated 20-WebP allowlist and OG artwork do not apply to member images. **Public term popover is cut** in V50; term annotation exists in editor/checklist, public and Shared markdown emits plain term text. No public_read term migration/grant.

| Actor/state | Save/submit | Approve/publish | Share/revoke/archive |
| --- | --- | --- | --- |
| MEMBER author DRAFT PRIVATE/SHARED | yes; PUBLIC request yields PENDING_REVIEW | no | share pinned revision, unshare, archive own draft |
| MEMBER author PENDING_REVIEW | sidecar save/resubmit new pending revision | no | request PRIVATE; existing public if any unchanged |
| MEMBER author PUBLISHED/PUBLIC | sidecar save/submit new pending revision; current projection frozen | no | request unpublish; OWNER performs revoke |
| OWNER author DRAFT/PENDING_REVIEW | yes | selected pending revision | yes |
| OWNER reviewer of member article | no editing | selected pending revision only | revoke/archive yes |
| ARCHIVED, foreign or recipient | no (foreign 404) | no | no |

`requested_visibility` is intent, never public visibility. Public→Private/Shared uses ONE `editor_set_visibility` DB transaction: revoke projection, clear all 0022 share and snapshot rows, set PRIVATE; only then new explicit Shared recipients. No transient public read; guest/public media 404 after commit. ARCHIVED cannot share; PUBLIC share control hidden. Recipient lookup returns generic error and is rate limited to limit enumeration.

## HTTP, DTO and checklist

Studio adapter `src/editor/**` uses `resolveSessionIdentity` for OWNER and MEMBER. Routes: `GET/POST /api/editor/articles` (list own/create), `GET /articles/:id`, `PUT /articles/:id/working-copy`, `POST /articles/:id/submit|approve|publish|visibility|archive`, `GET/POST /articles/:id/shares`, `DELETE /articles/:id/shares/:recipientId`, `GET /api/editor/facets`, `POST /api/editor/media`, `GET /api/editor/media/:id`. MEMBER library is `/wall/member`; My research points there for MEMBER. Reviewer queue is OWNER only. Facet route reads published taxonomy for signed-in users, never owner-only research taxonomy.

GET article DTO: `{articleId,version,savedAt,title,summary,seoDescription,document,sources,images,terms,facetIds,categoryIds,tags,coverMediaId,requestedVisibility,visibility,status,checklist,byline}`. PUT uses editable subset and returns `{version,savedAt,checklist}` plus `ETag: "<version>"`. `If-Match: "<version>"` mandatory for PUT, submit, visibility: missing 428, malformed 400, stale 409 `{code:'conflict',currentVersion,savedAt}` with no write. Other codes: 401 guest, 403 forbidden action, 404 foreign/missing, 413 bytes, 422 fields, 429 numeric `Retry-After`. Platform proxy accepts GET/POST/PUT/DELETE, verifies same Origin on mutations, forwards cookie/Origin/If-Match, relays ETag/Retry-After/status, enforces 512 KiB JSON or 10 MiB media. Integrator owns `platform/src/wall/backend.ts`, `app.ts`, and studio mount `studio/src/app.ts`.

Rate limits via atomic DB limiter: save 90/min with burst 20 per author/article, share 10/hour per author, upload 20/hour per author. Audit actions `article.editor.created|saved|conflict|submitted|approved|published|revoked|archived|share.created|share.removed|media.uploaded`; actor/article/version/IDs only, no raw body. Failed CAS conflict audit is a separate committed call. Client debounce 1.5s, minimum 2s between saves; 429 obeys Retry-After. Save now plus `visibilitychange`/`pagehide` use `fetch` keepalive with cookie/If-Match/Origin, never sendBeacon. 409 pauses autosave, retains local data and offers Reload server/Copy changes. Undo/redo changes editor content through selected engine history; IME composition is one unit. Server acknowledgement alone sets Saved. Word count counts Unicode whitespace tokens; read minutes `max(1,ceil(words/200))`; byline uses author display name, calculated minutes, real state.

Server alone calculates `{items:[{id,passed,blocking,detail}],passed,total}` from persisted working copy; same function gates submit. No “factual article” exception, no hard-coded 8/10.

| Item | Pass rule | Gate |
| --- | --- | --- |
| title | trimmed 1–120 chars | blocker |
| summary | 40–300 chars | blocker |
| body | >=100 visible words and >=1 heading | blocker |
| source/citations | >=1 cited valid source; all inline IDs resolve; contiguous numbering | blocker |
| cover | owned READY image with metadata | Public blocker |
| imageMetadata | every attached image has alt/title/creator/credit/licence/source rule | blocker |
| seo | 50–160 chars | Public blocker |
| topics | 1–10 published facet IDs | Public blocker |
| secondImage | >=2 attributed images; second caption nonempty | recommendation |
| subheading | heading2 exists | recommendation |
| termCoverage | >=1 valid used annotation; unknown ID is schema error | recommendation |

`Topics + Add` selects facet IDs. Optional category IDs/tags are validated catalog/length then projected to `article_category`/`article_tag`. Mockup “second image caption” maps to secondImage; “reading time” is calculated byline, not checklist; “subheading” maps to subheading. Figure layout alternates left/right on wide screens, full width on mobile; attribution popover reads revision media metadata.

## Complete control inventory

K = working action. C = cut/hidden with reason. D = visible disabled with reason tooltip. Each label below is a separate mockup control; no decorative enabled buttons.

| Surface/group | Decisions |
| --- | --- |
| Title | W logo C brand-free shell; document name K title; Saved K server state; Undo/Redo K history; Version history D history UI later; Share K recipient dialog; Publish K lifecycle; duplicate avatar C sidebar profile only. |
| File | Save now K; Back to My research K. Other file actions absent. |
| Home Clipboard | Paste/Cut/Copy C native browser shortcuts/permission. |
| Home Font | Georgia family/17.5 size C fixed typography; B/I/U/strike K marks; subscript/superscript, text colour, highlight C schema excludes. |
| Home Paragraph | left/center/right/justify, indent/outdent/line spacing C fixed typography; bullet/numbered lists K; quote K. |
| Home Styles/Editing | Normal/Heading 1/Heading 2/Quote K block type; Find K browser document find; Check K checklist. |
| Insert Media/Research blocks | Pictures K owned upload; Documents/Map/Family tree/Timeline/Place/Table C no safe model. |
| Insert Text/Smart | Quote/Link K; Footnote C citations replace it; AI assist/Dictate C out of scope. |
| Design | Editorial K fixed theme; Modern/Archive C one theme; Cover image/Card preview K; five colour swatches C fixed palette. |
| Layout | Margins/Columns/Page size C continuous canvas; Wrap text C arbitrary wrap unsupported; Left/right/Full width K figure alignment; Reader view K; Accessibility K checklist. |
| References | Insert citation/Find source/Bibliography K generated read-only bibliography; EssexFR compact/Numbered style selects C one style; Record image/Archive ref/Verify links C no distinct action, archive ref lives in source form. |
| Review | Spelling K browser spellcheck; Readability/AI review/Comments/Suggesting/Accept changes/Versions/Compare C no metric or collaboration UI. |
| View | Reading K same reader view; Print layout/Web layout C no pagination; Outline/Sources/Checklist K panels; 100% K reset zoom; Fit page C continuous canvas. |
| Research | Person/Parish/Date check/Historic map C no verified lookup; Define term K editor metadata; Transcribe/Summarise/Fact check/Duplicate check C no service; Image licence K metadata; Discover card K real preview; Share preview C share dialog; SEO check K checklist. |
| Right panel | Visibility K Private/Shared/Public intent; Article quality K server checklist; Sources K form/list; Discover & sharing K real card and Topics + Add. |
| Status | Page 1 of 1 C no pagination; words K calculated; English UK C no language selection; Autosaved K actual state; Reading view K toggle indicator; zoom −/+ and % K 75–150% canvas scale. |

## Shell, mobile, engine and rollout

All signed-in pages use one brand-free `renderDashboardContent` sidebar by default, including mobile bar. One profile `<button>` wraps avatar/name/handle, accessible name includes visible text; collapsed shows avatar only. Discover top row aligns with wrap. Collapsed 84px rail expands on empty rail click or labelled expand control Enter/Space; persist `essexfr.dashboard.collapsed`. Drawer uses same nav/profile. M3 owns `shell.test.ts` and full platform tests.

1440px: full sidebar, fixed right panel, fluid max-width canvas, full status. 834px: shared drawer, Share/Publish in labelled overflow, tabs/ribbon horizontal scroll within viewport, checklist disclosure below canvas, compact words/save/zoom status. 390px: one-line ellipsis title, Undo/Redo and overflow reachable, >=44px touch targets, no page overflow; checklist `aria-expanded`, focus heading on open and opener on close. Canvas has usable height above virtual keyboard. Jodit or fallback consistent on mobile, native toolbar hidden. Test Chromium/WebKit 390/834/1440, typing, IME, undo, autosave, rotation/reload.

**Gate 0 before M4:** integrator installs exact pinned Jodit package, reads installed `package.json` and LICENSE/NOTICE, writes version/licence/attribution to `THIRD_PARTY_NOTICES.md`, serves pinned CSS/JS from same-origin `public/editor/vendor/`, tests real response CSP. Editor-only CSP delta: `script-src 'self'` plus current hashes, `style-src 'self' 'unsafe-inline'`, `img-src 'self' blob:` for local previews, `connect-src 'self'`, `object-src 'none'`; existing frame/base restrictions remain. If package/licence/CSP gate fails, use preselected plain contenteditable adapter with same JSON/history/commands, no mid-build spec change. Integrator pins Playwright Chromium/WebKit and axe-core QA kit with licence entries before browser testing.

`V50_EDITOR=off` default: legacy owner `/wall/articles/new`, member legacy redirect, `/editor/*` and `/api/editor/*` 404, studio route 404; legacy/Discover CSP byte-identical, preview noindex unchanged. `on`: new editor routes and member library; explicit preview var added only after gate. Rollback flips gate off. Migration round trip only on disposable Neon dev, never production.

# Discover Experience

## Purpose

Define the behavior of the Discover research feed at `/community` (one shared renderer for guests and signed-in members) as a professional genealogical search and discovery tool: shareable criteria, durable navigation state, multi-facet filtering, sorting, metadata-rich cards, and accessible, verified interactions.

## ADDED Requirements

### Requirement: Shareable URL carries all search criteria [DX-1]
`/community` URLs SHALL carry every shareable criterion: `q`, one optional slug per facet kind (`surname`, `parish`, `record_type`, `period`, `theme`, lowercase kebab-case), optional kind-only `kind` when no slug is selected, and `sort` (`newest|oldest|title|relevance`). Defaults are omitted. GET/HEAD legacy `kind`+`facet` URLs answer 301 to the canonical URL preserving q, other criteria, sort and cursor. Copying the address bar reproduces the same criteria and results.

#### Scenario: Shared URL reproduces criteria and results
- **WHEN** a reader opens `/community?q=wood&surname=wood&parish=thorndon&sort=oldest`
- **THEN** the server renders active filters for those values, the Oldest sort, the matching heading and the server-ordered results for that AND filter set, identically for guest and signed-in readers (members may see extra shared cards)

#### Scenario: Legacy filter URL redirects to the canonical URL
- **WHEN** a client sends GET `/community?kind=THEME&facet=probate&q=woods&sort=oldest` (with or without a cursor)
- **THEN** the response is 301 with `Location: /community?q=woods&theme=probate&sort=oldest` (cursor preserved after the other criteria), and following it renders 200 with the canonical address bar even with JavaScript disabled

#### Scenario: Kind-only legacy URL stays canonical
- **WHEN** a reader opens `/community?kind=SURNAME` with no facet slug
- **THEN** the server answers 200 without redirect and renders the "any surname" filter as a removable active pill

#### Scenario: Address bar reflects committed criteria
- **WHEN** the reader changes a facet, sort or submits a search
- **THEN** the address bar contains the new canonical criteria without pagination cursor parameters and the same URL can be shared or bookmarked

### Requirement: URL criteria are validated on the server [DX-2]
The Discover route SHALL validate criteria identically to the API: `q` trimmed, empty omitted, ≤100 chars, no control/bidi chars; each facet value a lowercase kebab slug ≤64 after decoding; at most one `q` and one `sort`; `sort` one of four names; `relevance` only with non-empty trimmed `q`. Invalid input answers 422 with the input-error state; invalid cursor answers 400; unknown well-formed facet slugs render the filtered empty state.

#### Scenario: Parameter validation matrix
- **WHEN** a request carries `q` of only spaces, `q` with control/bidi characters, `q` over 100 chars, `sort=relevance` with missing or whitespace `q`, duplicate `q` or `sort` parameters, or an uppercase, badly encoded or over-long facet slug
- **THEN** whitespace-only `q` is treated as absent, every other listed case answers 422 with `role="alert"` and no cards, and valid lowercase slugs pass

#### Scenario: Unknown but well-formed facet slug
- **WHEN** a request uses `parish=nowhere`
- **THEN** the page answers 200 with the filtered empty state explaining that no published research matches these filters

### Requirement: History and pagination preserve loaded results [DX-3]
Discover SHALL follow these history rules: committed changes (facet add/remove, sort, clear) push a history entry; live typing replaces it; search submit pushes only if applied criteria differ from the current entry. Load more stores cursors in history state, never the shareable URL. Reload, Back, Forward and returning from an article restore criteria, sort, loaded pages, view mode and scroll; on expiry or changed data the first valid prefix is restored with a notice, never only the remainder.

#### Scenario: Reload after Load more keeps every loaded article
- **WHEN** a reader has loaded 3 pages (36 cards) via Load more, the data is unchanged, and the page is reloaded
- **THEN** all 36 cards are shown again in the same order, the address bar contains only the shareable criteria, the latest total is shown, and the previous scroll position is restored

#### Scenario: Expired cursor or changed result set on restore
- **WHEN** a stored cursor is rejected with `400 invalid_cursor` or the result set changed (for example a revoked article or a changed total) during restore
- **THEN** the client restores the first valid prefix (at least page 1), shows an explicit notice such as "Some results changed since you left — showing the latest N", clamps scroll to the available content, and never shows only the remaining page

#### Scenario: Returning from an article restores the result set
- **WHEN** a reader opens a card in the same tab and then navigates Back
- **THEN** the previous criteria, sort, loaded pages, grid/list mode and scroll position are restored without losing or duplicating any card

#### Scenario: Live typing and submit do not duplicate history entries
- **WHEN** a reader types `wood` (debounced live search replaces the entry) and then presses Enter with unchanged criteria
- **THEN** history length stays unchanged and no duplicate entry is pushed; pressing Enter after an un-debounced change to a different query pushes exactly one entry, and facet/sort/clear actions push one entry each

#### Scenario: Back and Forward across criteria
- **WHEN** the reader changes from one criteria set to another and then uses Back and Forward
- **THEN** each entry restores its own criteria, loaded pages and scroll position from history state and re-queries the API for the missing pages

### Requirement: No-JavaScript pagination and return path [DX-4]
Without JavaScript, Load more SHALL be a real link with the cursor and current criteria; a cursor page renders only the remaining items (200) with a "Start from the beginning" link for the same criteria/sort without cursor; an invalid cursor renders a 400 alert page with a reset link. With JavaScript on a cursor URL, the script immediately replaces the URL with the criteria-only URL, stores the cursor in history state, fetches page 1 and prepends it.

#### Scenario: No-JS Load more and return
- **WHEN** JavaScript is disabled and a reader follows Load more, then follows the page-1 link
- **THEN** the next page of remaining results is rendered server-side, the criteria and sort are preserved, and the page-1 link returns to the first page under the same criteria

#### Scenario: Invalid no-JS cursor
- **WHEN** JavaScript is disabled and a reader opens `/community?kind=SURNAME&cursor=bad`
- **THEN** the server answers 400 with the cursor error state (`role="alert"`) and reset links that keep the criteria but drop the cursor

#### Scenario: JavaScript upgrades a no-JS cursor URL
- **WHEN** JavaScript runs on `/community?kind=SURNAME&cursor=p12` with no existing history state
- **THEN** the script replaces the URL with `/community?kind=SURNAME`, stores `history.state` pages `[{cursor:null},{cursor:"p12"}]`, fetches page 1 and prepends its cards so both pages are shown, and a reload restores the same 24 cards from history state

### Requirement: Facet pickers for all five kinds [DX-5]
Discover SHALL provide accessible pickers for Surname, Parish, Record Type, Period and Theme. Options and counts come from first-page `facets` (complete vocabulary including zero counts); one value per kind combines with AND. Panels render outside clipping ancestors (native Popover or JS-positioned fallback), stay inside the viewport at 360/390/820/1440, support keyboard, Escape and outside-click close with focus return, and use 44px mobile rows; both paths are tested.

#### Scenario: Mobile pickers are visible and operable
- **WHEN** a reader at 390px or 360px opens each of the five pickers
- **THEN** the panel's bounding box lies wholly inside the viewport, is not clipped by the horizontal chip scroller, is not overlapped by the search field, every option can be clicked, and choosing an option applies the filter

#### Scenario: Keyboard and focus behaviour
- **WHEN** a keyboard user opens a picker, moves through options, presses Escape, and then presses Enter on the trigger
- **THEN** all options are reachable with the keyboard, Escape closes the panel and returns focus to the trigger, and outside click also closes it

#### Scenario: Picker options and counts reflect the active filter context
- **WHEN** the API returns first-page `facets` for the current query and filters, including options whose count is 0 and an empty result
- **THEN** the picker lists the full returned vocabulary for each kind and shows each returned count, including 0; when `facets` is absent the options come from `/api/public/facets?kind=` for that kind and no filtered numbers are shown

#### Scenario: Fallback rendering path works
- **WHEN** the native Popover API is unavailable or the fallback path is forced for testing
- **THEN** the panel still renders outside clipping ancestors, inside the viewport, with the same click, keyboard, Escape, outside-click and focus-return behaviour

#### Scenario: Unknown selected slug remains removable
- **WHEN** the active criteria carry a slug that is not in the returned vocabulary
- **THEN** no picker option claims it, and the active-filter region shows the raw slug as a removable pill

#### Scenario: Selecting a facet combines with AND
- **WHEN** a reader selects Parish `thorndon` while Surname `wood` is active
- **THEN** the URL carries both values, the request asks for both facets together, and the displayed results match the API's AND result set

### Requirement: Active filters, remove and clear [DX-6]
Discover SHALL show an active-filter region listing the query (when present) and every selected facet as individual removable pills, each with an accessible name; removing one keeps all other criteria. A Clear search control removes only `q`; Clear all removes `q` and all facets and resets sort to Newest. Changes update results and URL through accessible live updates that keep focus logical; the same actions work as real links/forms without JavaScript.

#### Scenario: Remove a single filter
- **WHEN** `q=wood`, `surname=wood` and `parish=thorndon` are active and the reader removes Surname
- **THEN** the results re-query with `q=wood` and `parish=thorndon`, the Surname pill disappears, and the other pills remain

#### Scenario: Clear search versus Clear all
- **WHEN** the reader activates Clear search, then Clear all
- **THEN** Clear search removes only the query and keeps selected facets; Clear all lands on `/community` with no filters and the default Newest sort

#### Scenario: Kind-only and unknown filters are removable
- **WHEN** an "any surname" kind-only filter or an unknown facet slug is active
- **THEN** its pill has an accessible remove control that drops only that filter and keeps the other criteria

#### Scenario: Active filter region works without JavaScript
- **WHEN** JavaScript is disabled
- **THEN** each remove control is a working link to the URL without that criterion and Clear all is a link to `/community`

### Requirement: Dynamic heading, result count and loading feedback [DX-7]
The results heading SHALL reflect active criteria and show the exact total from the latest API response; when total is absent the number is omitted. Search/filter changes show visible loading feedback after a delay, keep current results until the new response, abort superseded requests and clear loading on completion or error. A changed total is displayed as latest truth, never mixed with stale counts.

#### Scenario: Filtered heading and count
- **WHEN** the API returns `total: 37` for `q=wood&parish=thorndon`
- **THEN** the heading reads as a filtered result summary with 37 results and names the active query/filters, replacing "Latest public research"

#### Scenario: Total changes during paging or restore
- **WHEN** page 1 reported `total: 37` and a later cursor response reports `total: 36`
- **THEN** the heading updates to 36 from the latest response and no stale 37 is displayed alongside the new results

#### Scenario: Slow request shows visible loading feedback
- **WHEN** a search request is pending longer than the feedback delay
- **THEN** a visible loading indicator appears, `aria-busy` is true, earlier in-flight requests are aborted, and when the response arrives the indicator disappears and the new results replace the old set atomically

#### Scenario: Total absent is not fabricated
- **WHEN** the API response does not include a total
- **THEN** the heading still describes the active criteria but shows no invented result count

### Requirement: Empty, error and retry states preserve criteria [DX-8]
Filtered empty results SHALL explain that no published research matches the filters and offer actions to remove a filter, clear search or clear all. The unfiltered empty state remains honest. Error states (`invalid_cursor`, `invalid_input`, `unavailable`) SHALL render a `role="alert"` block; Retry SHALL re-request the same query, facets and sort without clearing them; Show Latest remains available as a reset.

#### Scenario: Retry keeps the current search
- **WHEN** a request for `q=wood&parish=thorndon&sort=oldest` fails with a 503
- **THEN** the error block offers Retry, and activating Retry issues the same request with the same criteria and renders the results when the backend recovers

#### Scenario: Filtered empty guides the next action
- **WHEN** the API returns zero items for an active filter set
- **THEN** the empty state names the situation, removes no criteria automatically, and offers working controls to remove filters or show Latest

### Requirement: Sorting is server-side and pagination-consistent [DX-9]
The sort control SHALL offer only options the backend contract supports: Newest, Oldest, A–Z, and Relevance when a non-empty trimmed query is active and supported. Changing sort re-queries the server, resets loaded pages, pushes a history entry and updates the URL; it never reorders only loaded cards. The label reflects the active sort, Load more keeps the server order, and the control works without JavaScript.

#### Scenario: Oldest sort is consistent across pages
- **WHEN** a reader selects Oldest and loads a second page
- **THEN** every request carries `sort=oldest`, pages are ordered ascending by published date with no duplicates, and the visible label says Oldest

#### Scenario: Relevance only with a query
- **WHEN** the search box is empty
- **THEN** the Relevance option is not offered; when a query is present and the backend supports it, Relevance is offered and selecting it sends `sort=relevance`

#### Scenario: Unsupported sort is not offered
- **WHEN** the agreed backend contract does not include a sort (for example relevance)
- **THEN** that option is absent from the control even when a query is active and no client-side re-sorting substitutes for it

#### Scenario: Changing sort resets pagination
- **WHEN** a reader has loaded 2 pages and switches sort
- **THEN** only the first page of the newly sorted result is shown, the cursor from the old sort is discarded, and Back restores the previous sort and its loaded pages

### Requirement: Whole-card interaction and truthful featured flag [DX-10]
Each card SHALL have exactly one primary link covering the whole card (stretched title link), no nested interactive elements; tapping image, body or metadata navigates to the article, keyboard reaches the card once with an accessible name, and new-tab works. Featured badge/layout appear only when the API item has `featured: true` (a missing field is false); the first item of any result is never auto-featured.

#### Scenario: Mobile tap anywhere on a card
- **WHEN** a reader taps the cover image, excerpt or metadata area of a card at 390px
- **THEN** the browser navigates to that article's `/community/<slug>` URL

#### Scenario: Search result first item is not auto-featured
- **WHEN** the API returns search results whose first item has `featured: false`
- **THEN** no card shows a Featured badge and the first card does not claim the featured layout

#### Scenario: Missing featured field is safe
- **WHEN** an older backend response omits `featured` for every item
- **THEN** no card is marked featured and the grid keeps uniform columns

#### Scenario: Featured item is marked
- **WHEN** an API item has `featured: true`
- **THEN** its card shows the Featured badge and the featured grid layout, while non-featured items never do

### Requirement: Cards show real research metadata [DX-11]
Cards SHALL render only API-supplied metadata and omit absent fields: title, media, excerpt, plain-text author and initials (never a link, per D9), surname, parish, record type, period, theme, en-GB `<time>` published date, reading time and the shared-with-you label. Grid is image-led; List shows dense, scannable metadata with all available facets and the date.

#### Scenario: Item with all metadata in list view
- **WHEN** a list-view item has surname, parish, record type, period, theme, published date and reading time
- **THEN** its row shows each of those values with their real labels and no value is invented for a missing field

#### Scenario: Missing metadata is omitted
- **WHEN** an item has no period, no reading time and no cover
- **THEN** its card shows no period, no reading-time text and the text-only treatment, without placeholder values

#### Scenario: Published date formatting
- **WHEN** an item has `publishedAt: "2026-12-30T09:00:00.000Z"`
- **THEN** the card shows a readable en-GB date such as "30 Dec 2026" inside a `<time>` element whose `datetime` carries the ISO date

### Requirement: Grid and list views preserve state [DX-12]
The grid/list toggle SHALL remain available and remember the preference in `localStorage` under `essexfr.discover.view`; toggling SHALL NOT discard loaded pages, criteria or scroll position, runtime-rendered cards SHALL follow the current mode, and both toggle buttons expose `aria-pressed`. The choice persists across reload, Back/Forward and returning from an article.

#### Scenario: List mode survives Load more and reload
- **WHEN** a reader switches to List, loads a second page and reloads
- **THEN** all loaded cards render in list mode, the list toggle is pressed, and the same results remain displayed

#### Scenario: Toggle keeps the result set
- **WHEN** a reader toggles grid to list and back after loading 2 pages
- **THEN** the 24 loaded cards stay in place and no refetch or pagination reset occurs

### Requirement: Accessible controls, announcements and focus [DX-13]
Primary mobile controls SHALL have tap targets of at least 44px; every interactive element SHALL show a consistent focus-visible indicator, including on image cards; icon-only controls SHALL have accessible names. Screen readers SHALL be informed of result counts, loading, appended results and errors through live regions. After Load more, focus SHALL stay with the reader (on the first new card or the retained control) and the addition SHALL be announced.

#### Scenario: Load more focus and announcement
- **WHEN** a keyboard or screen-reader user activates Load more
- **THEN** the newly appended cards are announced (for example "Loaded 12 more, 24 shown of 37") and focus is placed on the first new card or the retained control, not lost to the document body

#### Scenario: Focus and tap targets on mobile
- **WHEN** a keyboard user tabs through chips, pickers, sort, cards, pagination and toggle at 390px
- **THEN** every focused control shows a visible focus indicator, icon-only controls have accessible names, and primary controls meet the 44px minimum target

### Requirement: Motion, slideshow controls and overflow [DX-14]
Auto-playing card slideshows SHALL provide a keyboard-operable pause/stop control, pause on hover, focus and hidden tabs, and never autoplay under reduced motion. Reveal animations SHALL keep text at full opacity (transform-only text reveal) and respect reduced motion. No horizontal overflow SHALL occur at 1440, 820, 390 or 360px.

#### Scenario: Slideshow can be paused
- **WHEN** a card with multiple images is auto-advancing
- **THEN** it exposes a control with an accessible name that pauses and resumes the slideshow, the slideshow also pauses on hover and focus and when the tab is hidden, and under `prefers-reduced-motion: reduce` it does not autoplay

#### Scenario: Animation states keep contrast
- **WHEN** contrast is measured at fixed timestamps 0 ms, 100 ms, 300 ms, 600 ms and settled after a reveal starts
- **THEN** text opacity is 1 at every sample and computed foreground/background contrast meets WCAG 2.2 AA (4.5:1 normal, 3:1 large); axe after settling reports zero violations; with reduced motion no animation runs

#### Scenario: No horizontal overflow
- **WHEN** `/community` is measured at 1440, 820, 390 and 360px in every open-menu or filtered state
- **THEN** the document scroll width never exceeds the viewport width and no element crosses the viewport edge except inside an explicitly scrollable region

### Requirement: Shared design system boundary [DX-15]
Discover SHALL consume the shared Design System contract (tokens, component styles, icon IDs, breakpoints) through an adapter and SHALL NOT introduce a competing token set, icon registry, Menubar or Footer; styling stays minimal, professional and neutral with no unnecessary accent colour. Where the shared artifacts are not yet merged, the adapter provides approved fallback values so functional work is not blocked, and swapping to the shared artifacts changes no Discover behavior.

#### Scenario: Design-system artifacts absent
- **WHEN** Discover runs before the Shared Design System artifacts are merged
- **THEN** the adapter supplies the approved neutral tokens and icon references, all Discover behavior and tests pass, and no new colour literal is added outside the adapter

#### Scenario: Design-system artifacts present
- **WHEN** the shared artifacts are adopted through the adapter
- **THEN** Discover keeps identical behavior and layout semantics and no Discover-owned competing tokens, icon registry, Menubar or Footer exist

### Requirement: Discover E2E suite [DX-16]
Discover SHALL ship Playwright tests on Chromium, Firefox and WebKit at 1440×900, 820×1180, 390×844 and 360px covering search, multi-facet filtering, sorting, pagination, Load more, Back/Forward, reload, shared URLs, scroll restoration, card navigation, keyboard, mobile dropdowns, loading/error/retry, animation-state accessibility and visual regression. All tests MUST pass with no skipped or weakened assertions, and a mock API SHALL NOT replace the integration run.

#### Scenario: Frontend suite across engines and viewports
- **WHEN** the Discover mock-API Playwright suite runs
- **THEN** every case passes on Chromium, Firefox and WebKit at all four viewport sizes, covering the listed flows, accessibility in animation states, and visual-regression baselines, with the exact browser versions recorded and both native-Popover and forced-fallback picker paths exercised

### Requirement: Integration E2E and independent QA [DX-17]
Discover SHALL be verified by an integration E2E using the Platform Worker, Studio Worker and an allowed Neon development branch (never production), covering guest and signed-in member visibility and article access, and by independent QA on the exact final PR head SHA. The run requires explicit environment configuration, refuses production hosts and branches, uses a synthetic namespace, cleans up in finally with retry, and never logs secrets.

#### Scenario: Integration suite on development services
- **WHEN** the Discover integration E2E runs against the Platform Worker, Studio Worker and allowed Neon development branch
- **THEN** guest and signed-in member journeys pass, including shared-with-me visibility and article access rules, with no production database used

#### Scenario: Integration safety guardrails
- **WHEN** required environment configuration is missing or ambiguous, or the target host or database branch is production
- **THEN** the run refuses before seeding anything; otherwise it performs a read-only preflight, seeds only under a synthetic namespace, cleans up in a finally block with retry, exits non-zero and reports if cleanup fails, and logs no connection string, secret or cookie

#### Scenario: Gates and independent QA
- **WHEN** a Discover PR is proposed for merge
- **THEN** typecheck, unit/route/script tests, build, mock E2E, integration E2E and independent QA are green on the exact final PR head SHA of every involved repository, with no test skipped or relaxed to hide a failure

### Requirement: Compatibility, privacy and rollback invariants [DX-18]
Discover SHALL keep `V50_DISCOVERY=off` and `V50_SHELL=off` rollback behavior, `private, no-store`, `Vary: Cookie`, `noindex` and hash-pinned CSP; no mock content, social-proof counts or linked author names SHALL appear; private or revoked articles SHALL never appear and shared posts only for their session. Script changes update the pinned CSP hash; new dependencies need a reason and a `THIRD_PARTY_NOTICES.md` entry.

#### Scenario: Rollback flags
- **WHEN** `V50_DISCOVERY` is off or `V50_SHELL` is off
- **THEN** `/community` renders the existing rollback page or legacy 404 respectively, with no discovery calls

#### Scenario: Privacy and no-mock invariants
- **WHEN** private drafts and revoked articles exist and the Discover surfaces are scanned
- **THEN** none of them appear in feed, search, facet counts, totals or page HTML, no fabricated card or count appears, and the content-security-policy lists only the pinned script hashes

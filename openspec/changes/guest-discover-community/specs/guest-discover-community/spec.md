# guest discover community

## ADDED Requirements

### Requirement: Guests land straight on Discover [GUEST-R1]
In v50 mode with `V50_DISCOVERY` on, a signed-out `GET /community` SHALL render the standalone guest Discover document from the approved mockup: thin frosted menubar, compact hero over the white-washed Thorndon image, search and chips above the fold, the `Latest public research` band, the CTA and the footer. No app sidebar, no pill shell and no welcome page are rendered.

#### Scenario: Guest request
- **WHEN** a request without a valid session cookie requests `GET /community`
- **THEN** the response is 200 `text/html` with `Cache-Control: private, no-store`, `Vary: Cookie` and `X-Robots-Tag: noindex, nofollow`, contains no `<aside>`/sidebar, shows `<h1>Discover</h1>` before the research band, and `/api/wall/me` is never called

#### Scenario: Menubar destinations
- **WHEN** the menubar is rendered
- **THEN** it shows the brand linking to `/community`, Home (`https://essexfr.org/`), a Collections dropdown (Maps `https://essexfr.org/maps`, Wills `https://essexfr.org/wills`), Learning (`https://essexfr.org/learning/`), a Mysteries dropdown (Core Parishes `#districts`, Ring Project `#parish-tools`, All Mysteries `https://essexfr.org/mysteries/`), Community active with `aria-current="page"`, Sign in (`/wall/login`) and Create account (`/wall/signup`), and no `href="#"`

#### Scenario: Hero, CTA and footer copy
- **WHEN** the page body is rendered
- **THEN** it contains the approved sub line, the search form with placeholder `Surname or parish`, the chips Latest/Surnames/Parishes/Documents/Themes, the parish line `Thorndon · Ingrave · Hutton · Mountnessing · Shenfield · Buttsbury`, the CTA heading `Your research belongs here too.`, the approved CTA copy and the mockup footer

### Requirement: Cards follow the mockup anatomy with real data only [GUEST-R2]
Each card SHALL be built only from a real public discovery item: full-bleed image(s) or a dark text-only card without a cover, 28px radius, strong bottom scrim, frosted tag, Georgia serif title link, excerpt and one-line meta. No sample articles, labels, counts, hearts, comments or bookmarks are rendered. Author names are plain text, never links.

#### Scenario: Featured card and meta
- **WHEN** the first item has a cover image, a facet labelled `Wills` and `readingMinutes` 6
- **THEN** the first card has classes `card feat rv`, shows the `/media/:id` image, the scrim and text-block gradients, the tag `Wills · Featured`, a title link to `/blog/:slug`, and the meta `initials`, author name and `· 6 min read` with no anchor in the meta

#### Scenario: Slideshow for two images
- **WHEN** an item carries two valid `mediaIds`
- **THEN** the card has the `slide` class, two stacked images with the first `.on`, and two dot indicators with the first `.on`; a single-image card has no dots

#### Scenario: No media
- **WHEN** an item has no valid media id
- **THEN** the card renders no `<img>`, no data URL and no external URL

#### Scenario: Reading time absent
- **WHEN** the API item has no `readingMinutes`
- **THEN** the meta omits `min read` instead of estimating one

### Requirement: Search, chips and pagination use the public discovery API [GUEST-R3]
The search form SHALL be a real `GET /community` form with hidden kind/facet inputs; chips SHALL be real links; Themes SHALL be a menu of real THEME facet links, or a disabled chip when none exist. With JavaScript, search SHALL debounce 250 ms, abort superseded fetches, call `/api/public/discover` with `credentials: "omit"`, update the URL and keep Load more on the API cursor.

#### Scenario: Live search
- **WHEN** the guest types a query and waits for the debounce
- **THEN** exactly one `/api/public/discover` request is sent for a fast burst, the cards equal the API items for that query, the URL carries `?q=`, no reload occurs, and `aria-busy` returns to `false`

#### Scenario: Chip filter
- **WHEN** a guest follows the Surnames chip
- **THEN** the URL is `/community?kind=SURNAME`, the chip is active and the server-rendered cards equal the API result for that kind

### Requirement: Honest empty and error states [GUEST-R4]
With no public research the band SHALL show a designed empty state with no sample cards. With an active filter and no matches it SHALL show the filtered empty state with a neutral Show Latest link. Cursor, input and unavailable errors SHALL render `role="alert"` blocks with the existing honest copy.

#### Scenario: Empty site
- **WHEN** the discovery API returns zero items for the unfiltered page
- **THEN** the band shows `Public research is just getting started.` with a Create account link, no `.card` and no error block, while the hero, CTA and footer still render

#### Scenario: Filtered empty
- **WHEN** a filter or query matches nothing
- **THEN** the band shows `No published research matches these filters.` with a `Show Latest` link styled `btn btn--dark` to `/community`

### Requirement: Guest client script, reveal and motion [GUEST-R5]
The guest page SHALL ship exactly one inline script in `<head>` whose base64 SHA-256 is pinned as `GUEST_SCRIPT_HASH`; the guest CSP `script-src` SHALL list only that hash, with `connect-src 'self'`, `img-src 'self'` and no `unsafe-inline`. The script SHALL provide the typing-loop placeholder, scroll reveal and slideshow, and SHALL leave content visible without JavaScript or under reduced motion.

#### Scenario: Typing loop
- **WHEN** the page loads and the input is untouched
- **THEN** the placeholder cycles the four mockup hints with the cursor mark; on focus it becomes `Surname or parish`; on blur while empty it resumes

#### Scenario: Reduced motion and no JavaScript
- **WHEN** `prefers-reduced-motion: reduce` is set, or JavaScript is disabled
- **THEN** every `.rv` block is fully visible without transition, the placeholder is static `Surname or parish`, the slideshow does not autoplay, and with JavaScript disabled the GET form still returns server-rendered results

#### Scenario: Script failure
- **WHEN** script initialisation throws
- **THEN** the script removes the `js` class so no content stays hidden

### Requirement: Mobile and tablet behaviour [GUEST-R6]
At 760px and below the menubar SHALL collapse to a real burger menu, chips SHALL scroll horizontally with a right-edge fade, cards SHALL be one column, the typing hints SHALL fit the input and `Sorted by Newest` SHALL stay on one line. Between 761px and 880px only the menubar collapses to the burger. No width may overflow horizontally.

#### Scenario: Burger menu
- **WHEN** a guest at 390px opens the burger
- **THEN** the menu lists Home, Collections (Maps, Wills), Learning, Mysteries (Core Parishes, Ring Project, All Mysteries), Community, Sign in (`/wall/login`) and Create account (`/wall/signup`), closes on outside click and on Escape with focus back on the summary, and the header never shows only a CTA

#### Scenario: No horizontal overflow
- **WHEN** the page is measured at 1440, 834, 390 and 360px
- **THEN** the document scroll width never exceeds the viewport and no element outside the chips scroller crosses the viewport edge

### Requirement: Colour rules [GUEST-R7]
Burgundy `#8b071c` SHALL be used only on Create account buttons. Search, the active chip, the active Community link and neutral buttons SHALL be `#1d1d1f`; backgrounds SHALL be white and `#f5f5f7`; the search field keeps its visible `1.5px` light-grey border and darker focus ring.

#### Scenario: Stylesheet and computed styles
- **WHEN** the guest stylesheet and the rendered page are inspected
- **THEN** `#8b071c` appears once in the stylesheet (the Create account button rule), the Create account buttons compute to `rgb(139, 7, 28)`, the Search button and active chip compute to `rgb(29, 29, 31)`, the search border is specified as `1.5px solid #c9c9cf`, and axe-core reports zero violations at desktop, tablet and mobile

### Requirement: Signed-in members and flags are unchanged [GUEST-R8]
A request with a valid session SHALL keep the V50-02 app-shell Discover feed; `V50_DISCOVERY=off` SHALL keep the V50-01 rollback page; `V50_SHELL=off` SHALL keep the Phase 1 JSON 404.

#### Scenario: Signed-in member
- **WHEN** a request with a valid session cookie requests `GET /community`
- **THEN** the response is the app-context feed with the two-hash CSP and no guest document

### Requirement: Public gallery projection (studio) [GUEST-R9]
`public_read.article.gallery_media_ids` SHALL hold up to 4 READY image ids of the projected revision, cover role first, then inline by ordinal. `publishing._apply_public_change` SHALL project it; `publishing._article_drift` SHALL report `gallery_drift` when it differs. Media ids only, never storage keys.

#### Scenario: Projection order and cap
- **WHEN** a revision has READY cover and inline images attached
- **THEN** the projected array lists cover images by ordinal first, then inline images by ordinal, at most 4, ignoring non-READY or non-image media

#### Scenario: Drift repair
- **WHEN** `gallery_media_ids` is tampered with
- **THEN** `_article_drift` reports `gallery_drift` and `publish_article` restores it

### Requirement: Public discovery API exposes media ids and reading time [GUEST-R10]
`GET /api/public/discover` items and `GET /api/public/articles/:slug` SHALL include `mediaIds` (max 4, cover first, falling back to `[coverMediaId]`) and `readingMinutes` (the article's own body words divided by 200 wpm, rounded up, minimum 1; fenced code excluded). The public media gateway SHALL still require attachment to the current public revision.

#### Scenario: Reading time
- **WHEN** an article body has 401 plain-text words
- **THEN** `readingMinutes` is 3

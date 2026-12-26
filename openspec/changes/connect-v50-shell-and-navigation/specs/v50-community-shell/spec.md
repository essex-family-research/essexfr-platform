# v50 community shell

## ADDED Requirements

### Requirement: One shared v50 shell on every platform route [V501-R1]
Every HTML route of the platform Worker SHALL render through one shared shell renderer emitting exactly one header with the v50 menubar pill, one main, one footer, one inline script and one toast live region; Phase 1 menubar, footer and menu script SHALL be removed from `src/design`. The sidebar SHALL render only in community and wall context.

#### Scenario: Every route uses the same shell
- **WHEN** any platform route renders HTML with `V50_SHELL` on
- **THEN** the document contains exactly one shell header with the pill menubar, one footer, one inline script and one toast region, and contains no Phase 1 menubar markup

#### Scenario: Community and wall context gets the sidebar; public pages do not
- **WHEN** `/community` or an owner `/wall*` page renders
- **THEN** the sidebar with brand, Discover, My research and Write / Editor is present, while `/`, `/design-system`, `/blog*`, `/wall/login` and `/wall/setup` render the menubar and footer without a sidebar

#### Scenario: Home, blog, wall, login, community composition
- **WHEN** the shell is composed for home, blog, wall, login and community
- **THEN** the menubar pill styles Community as the active item on community, wall and blog routes and Home as the active item on `/` and `/design-system`, the brand link goes to `/community`, and `aria-current="page"` is set only where the active link's href equals the current path (`/community`), other active items using `aria-current="true"`

### Requirement: Menubar pills and mega panels use only verified real destinations [V501-R2]
Menubar pills and mega panels SHALL navigate only to verified real destinations: `essexfr.org` URLs linked by the live static site or with anchors present in its source; anything without an existing page or anchor SHALL be omitted, never invented. No placeholder site page, toast-only control, button destination or `#` href SHALL be rendered.

#### Scenario: Collections panel links
- **WHEN** the Collections mega panel is rendered
- **THEN** Maps and Wills plus the sub-links Parish maps & boundaries, Probate records & wills, Learning guides and Mysteries are links to `https://essexfr.org/maps`, `https://essexfr.org/wills`, `https://essexfr.org/learning/` and `https://essexfr.org/mysteries/`

#### Scenario: Mysteries panel links
- **WHEN** the Mysteries mega panel is rendered
- **THEN** Core Parishes and The four core districts link to `https://essexfr.org/mysteries/#districts`, Ring Project and Thorndon Hall ring research link to `https://essexfr.org/mysteries/#parish-tools`, All Mysteries links to `https://essexfr.org/mysteries/`, and Maps and Wills link to `https://essexfr.org/maps` and `https://essexfr.org/wills`

#### Scenario: No placeholder site page is wired
- **WHEN** the rendered shell is searched for menu handlers
- **THEN** no control targets a `#sitepage` placeholder, no button is used as a navigation destination, and no href is `#` or a hash route

#### Scenario: Rendered link inventory
- **WHEN** all hrefs in the shell header, mega panels, sidebar, mobile menu, hero and footer are collected from every route
- **THEN** each is either in the verified external allowlist or a live Worker route (or an existing in-page section id on the design-system showcase), and no link is the old `#sitepage`/`#backCommunity`/`collectionsMenu` control

### Requirement: Sidebar slots are real links or hidden until their change ships [V501-R3]
The sidebar SHALL show brand to `/community`, Discover to `/community`, My research to `/wall` and Write / Editor to `/wall/articles/new`. Later destinations SHALL exist only as unavailable slots emitting no markup. The profile chip SHALL show only real session data (display name and monogram), with a Sign in link to `/wall/login` for anonymous visitors.

#### Scenario: Hidden slots emit nothing
- **WHEN** the sidebar, mobile menu and mega panels are rendered
- **THEN** Find partners, Research rooms, Bookmarks, Notes, Activity and Settings do not appear as links, buttons or text

#### Scenario: Profile chip uses real session data
- **WHEN** an owner session is present on a community or wall page
- **THEN** the sidebar profile chip shows that session's display name and initials, and no mock person, avatar or role label appears

#### Scenario: Anonymous profile chip
- **WHEN** `/community` is requested without a session
- **THEN** the sidebar shows a Sign in link to `/wall/login` and no person name

### Requirement: Community shell at /community with server routes and no fake content [V501-R4]
`/community` SHALL be a server-rendered, deep-linkable route in the app-context shell with the Discover hero and links to live surfaces only; `/community/*` SHALL use the community routing foundation and unknown or unavailable destinations SHALL return 404. Hash routing, the `#sitepage` placeholder and `#backCommunity` SHALL be removed.

#### Scenario: Community page content
- **WHEN** `/community` is requested
- **THEN** the response is 200 HTML with the hero heading, the Explore research link to `/blog`, links to `/wall` and `/wall/articles/new`, and none of the strings for Find partners, feed cards, counts or mock people

#### Scenario: Community routing foundation
- **WHEN** `/community/partners`, `/community/rooms`, `/community/bookmarks`, `/community/notes`, `/community/activity`, `/community/settings` or an unknown `/community/xyz` is requested
- **THEN** the response is HTTP 404 with the shared not-found page and no link to the requested destination is rendered anywhere in the shell

#### Scenario: No hash router
- **WHEN** the shell script and rendered shell are inspected
- **THEN** there is no `location.hash` routing and no `hashchange` listener

### Requirement: Toast and dropdown menu components are accessible and announce once [V501-R5]
The shell SHALL add exactly one empty toast region (`role="status"`, `aria-live="polite"`, `aria-atomic="true"`) and SHALL never nest a live role inside a toast; existing page-level notice and status banners are preserved as separate content. The dropdown menu component SHALL be a `role="menu"` of `role="menuitem"` links behind an `aria-haspopup="menu"` toggle. Both SHALL pass axe-core with zero violations and respect `prefers-reduced-motion`.

#### Scenario: Single toast live region
- **WHEN** any shell page is rendered
- **THEN** the page contains exactly one toast region, empty on load, with `role="status"` `aria-live="polite"` and `aria-atomic="true"`; the toast element inserted into it carries no role or `aria-live` attribute and the script writes no other live region; pages without a page-level notice (`/`, `/design-system`, `/community`, `/blog` list) have no other live region, while existing wall notice/alert banners, the blog error page status line and the `/community/*` not-found status line are preserved unchanged as the only other live regions

#### Scenario: Toast sample is shown without focus theft
- **WHEN** a sample toast trigger on `/design-system` is activated
- **THEN** the toast appears inside the live region with a dismiss button labelled Dismiss, focus stays on the trigger, and dismissing or the 5.2 s timeout removes it

#### Scenario: Menu keyboard behaviour
- **WHEN** a menu toggle is activated by keyboard
- **THEN** `aria-expanded` becomes true, ArrowDown and ArrowUp move focus between menu items, Escape closes the menu and returns focus to the toggle, and clicking outside closes it

### Requirement: Mega panels and mobile burger are keyboard-operable [V501-R6]
Mega panel toggles SHALL expose `aria-expanded` and `aria-controls` and support Enter/Space, ArrowDown, ArrowUp and Escape with focus return, closing on outside click, with hover only as fine-pointer progressive enhancement. Below 768px a brand and burger button SHALL open a panel listing every live destination; the burger SHALL never be replaced by a CTA and no bell placeholder SHALL render.

#### Scenario: Mega panel keyboard flow
- **WHEN** the Collections toggle has focus and Enter is pressed
- **THEN** the panel opens with `aria-expanded="true"`, ArrowDown focuses the first link inside, Escape closes the panel and focus returns to the Collections toggle

#### Scenario: Outside click closes
- **WHEN** a mega panel is open and the scrim or a point outside the panel and toggle is clicked
- **THEN** the panel closes and `aria-expanded` returns to false

#### Scenario: Mobile burger lists every live destination
- **WHEN** the mobile menu is rendered on any route
- **THEN** it contains every live destination that the desktop menubar, mega panels, sidebar (app context) and hero expose on that page — Home, all Collections and Mysteries links, Learning, Community, Discover, My research, Write / Editor, plus Sign in for anonymous visitors — and the burger button remains next to the brand

#### Scenario: No bell placeholder
- **WHEN** the menubar is rendered
- **THEN** it contains no bell button, no notification count, no badge element and no timer that shows a notification

### Requirement: No mock seed data, dead scripts or fake effects ship [V501-R7]
No mock people, counts, stats, notifications, seed arrays or fake timers SHALL ship in source or built output. Rotating search hints, count-up, reveal, parallax, bell timers, eyebrow cleanup and the dead collections menu script SHALL NOT be ported. The inline script SHALL NOT use `setInterval`, `eval`, `innerHTML` or network requests.

#### Scenario: Forbidden mock content grep
- **WHEN** all non-test source files and the rendered pages are scanned
- **THEN** none contains the mock people names, "New match found", "researchers found", "Strong match", member or room counts, or notification items from the mockup

#### Scenario: Script hygiene
- **WHEN** the inline shell script is inspected
- **THEN** it contains no `setInterval`, `eval`, `innerHTML` or `fetch`, and the only timeout is the toast auto-hide

### Requirement: Rollback flag V50_SHELL restores Phase 1 rendering [V501-R8]
The Worker SHALL read the plain var `V50_SHELL` (preview config `on`). With `off`, `false` or `0`, `/` and `/design-system` SHALL render the Phase 1 showcase byte-for-byte, `/blog*` and `/wall*` SHALL match Phase 1 golden outputs, and `/community*` SHALL return the Phase 1 JSON 404, with no dashboard, secret or workflow change.

#### Scenario: Flag off matches Phase 1 golden outputs
- **WHEN** any captured route is requested with `V50_SHELL=off`
- **THEN** its status, Location header and body hash equal the golden value in `tests/fixtures/phase1-golden.json`

#### Scenario: Flag defaults on
- **WHEN** `V50_SHELL` is unset or `on`
- **THEN** the v50 shell renders and `/community` is served

### Requirement: Existing behaviour and security posture are preserved [V501-R9]
Unauthenticated `/wall*` SHALL still redirect to `/wall/login`; blog routes, sitemap, robots and media gateway SHALL keep Phase 1 behaviour; HTML SHALL keep preview `noindex` and a CSP whose `script-src` hash matches the script served; `/community` SHALL send `private, no-store`, `Vary: Cookie` and noindex; no private data SHALL be in static assets.

#### Scenario: Wall gate intact
- **WHEN** an anonymous visitor requests `/wall` (302) or `/wall/articles/new`, `/wall/import`, `/wall/articles/:id`, `/wall/media/:id` (303) with the flag on or off
- **THEN** the response is a redirect to `/wall/login` with the Phase 1 status codes preserved and contains no owner data

#### Scenario: HEAD behaviour is unchanged
- **WHEN** any HTML route is requested with HEAD
- **THEN** the status and headers match the Phase 1 behaviour (HTML page handlers keep returning the same body as today; sitemap and robots return an empty body)

#### Scenario: CSP matches the served script
- **WHEN** any HTML response is requested with the flag on
- **THEN** the `Content-Security-Policy` header contains the SHA-256 hash of the exact inline script in the response body

### Requirement: Design-system conformance [V501-R10]
The shell SHALL use burgundy `#8b071c` as sole accent, colours only from tokens in `src/design/tokens.ts`, inline CSS, WCAG 2.2 AA, Lucide-style inline SVG icons only (no glyph icons, no copied brand assets) and the existing `/logo-wood.svg` asset. The new shell stylesheet SHALL draw no border or divider line: border declarations are limited to `border: 0` resets on `<button>` elements and the existing secondary-button outline on sample `<button class="btn btn--secondary">` elements.

#### Scenario: Token and border hygiene
- **WHEN** `src/shell/shell-css.ts` is inspected
- **THEN** it contains no hex or rgb colour literal, and its only border declarations are `border: 0` resets that remove the browser's default `<button>` frame plus the existing secondary-button outline on `button.btn--secondary` (no new line is drawn; existing Phase 1 button outlines in the frozen design primitives are unchanged)

#### Scenario: Icons
- **WHEN** the rendered shell is inspected
- **THEN** every icon is an inline `viewBox="0 0 24 24"` stroke SVG marked `aria-hidden="true"`, and the brand image is `/logo-wood.svg`

### Requirement: Every scoped inventory ID has a recorded disposition [V501-R11]
Each of the 43 V50-01 inventory rows (CH-01 to CH-12, NAV-01 to NAV-21, DSC-01, DSC-02, GLB-01 to GLB-08) SHALL have exactly one disposition (visible and working, hidden until its owning change, or removed mock-only) with a requirement and a test; CH-13 SHALL be excluded to V50-03.

#### Scenario: Disposition completeness
- **WHEN** the disposition checklist is counted
- **THEN** it lists exactly 43 IDs with no duplicates and no ID outside the V50-01 scope, and CH-13 appears only as excluded

### Requirement: Verification is automated and evidenced [V501-R12]
Unit and static tests SHALL cover link and route snapshots, hidden slots, the no-mock grep, component accessibility markup, script-hash equality and flag rollback; a Playwright run at 1440, 834 and 390 widths SHALL cover mega panels open, sidebar, burger, keyboard, axe-core zero violations, reduced motion, console errors and overflow; independent QA SHALL review the exact head SHA.

#### Scenario: Test gate before merge
- **WHEN** the feature branch is ready for merge
- **THEN** typecheck, unit and static tests, build, wrangler dry-run, Playwright evidence and independent QA on the head SHA are recorded in the evidence packet

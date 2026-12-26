# connect-v50-shell-and-navigation — design

Inputs: `openspec-plan.md` §2 conventions and §4 V50-01; `inventory.md` (S01,
S02, S05 DSC-01/02, S14); `gap-analysis.md` §4; `api-and-data-design.md`
(frontend discipline / auth); mockup `research-social-platform-v50.html`
(shell CSS/markup/script 7, scripts 0–2, discover hero); Phase 1 final evidence
packet; `essexfr-platform` main `313f043`.

## 1. Scope boundary

Platform Worker only. No migration, no `editorial-studio` change, no `/api/*`
addition, no Neon access, no production route/DNS. The only runtime inputs are
the existing `EDITORIAL_STUDIO` service binding + `INTERNAL_BINDING_SECRET`
(unchanged) and the new plain Worker var `V50_SHELL`.

## 2. One shell — composition and justification

`src/shell/shell.ts` exports `renderShellPage(options)`; in v50 mode it is the
ONLY function that emits a full HTML document (doctype/head/style/body).
`src/design/render.ts`, `src/blog/pages.ts`, `src/wall/pages.ts` and
`src/community/pages.ts` compose their `<main>` content (plus page CSS and head
metadata) and pass it to it. `src/design/components.ts` no longer contains a
menubar, footer, footer constants or the old menubar/footer CSS; `src/design/menu.ts`
is deleted.

Rollback boundary (one strategy, pinned): `src/shell/legacy.ts` is the frozen
Phase 1 document stack — `LEGACY_DESIGN_CSS` (the complete Phase 1 `designCss()`
bytes, including the old menubar/footer CSS), `renderLegacyMenubar`,
`renderLegacyFooter`, `LEGACY_MENU_SCRIPT`, `LEGACY_CSP_HASH` and
`renderLegacyDocument({ headHtml, css, menubarCurrent, main })`. The three
Phase 1 outer templates (showcase, blog via `seoHead`, wall) share one outer
skeleton; `renderLegacyDocument` is a thin passthrough of that skeleton,
verified byte-for-byte against the golden fixture (showcase, blog list, wall
login full HTML; all 19 routes by hash). Page modules keep their Phase 1
head/body strings untouched and choose `renderLegacyDocument` on the flag-off
branch; the on-mode branch calls `renderShellPage`. `legacy.ts` is reachable
only when `V50_SHELL=off`.

| Route | Context | Header / menubar | Sidebar | Footer | Active pill |
|---|---|---|---|---|---|
| `/`, `/design-system` | public | brand + v50 pill | — | v50 footer | Home |
| `/blog`, `/blog/category/*`, `/blog/tag/*`, `/blog/:slug`, `/blog` error | public | brand + v50 pill | — | v50 footer | Community |
| `/wall/login`, `/wall/setup`, deny/404 before the gate, 404 for a bad article id | public | brand + v50 pill | — | v50 footer | Community |
| `/community` (+ future `/community/*`) | app | v50 pill | brand + nav + profile chip | v50 footer | Community |
| `/wall`, `/wall/articles/*`, `/wall/import` (owner only) | app | v50 pill | brand + nav + profile chip | v50 footer | Community |
| `/wall/articles/:id` not found after the gate (valid UUID, owner session) | app | v50 pill | brand + nav + profile chip | v50 footer | Community |

Justification: the mockup's shell is `<aside>` sidebar + `<main>` with the
frosted top pill and (later) bell; nothing in the mockup shows a footer or a
signed-out state. The brief requires the v50 header/footer be the ONE shell on
every route and "public pages get menubar+footer" while "sidebar in the
community/wall context per mockup". So:

- **App context** (community and owner wall routes — the surfaces that need the
  sidebar's nav slots) renders the mockup composition: sidebar on the left,
  pill menubar at the top of the main column, content, footer.
- **Public context** (home, blog, login/setup) renders the same menubar pill and
  footer without a sidebar, and shows the brand link in the header because there
  is no sidebar to carry it.
- The pill's `Community` item is styled burgundy as the active item on every
  platform route that belongs to the community application (community, wall,
  blog); `Home` is styled active only on `/` and `/design-system`. `aria-current`
  follows the target rule: `aria-current="page"` only when the item's href
  equals the current path (the Community pill on `/community`, Discover in the
  sidebar on `/community`, My research on exact `/wall`, Write / Editor on
  `/wall/articles/new`); active items whose target is another URL use
  `aria-current="true"` (e.g. Community pill on `/blog` and `/wall*`, Home on
  the showcase). `Home` and `Learning` link to the real `essexfr.org` pages,
  exactly like the mockup's pill.
- The footer keeps the Phase 1 editorial footer content (Explore / About /
  Sources / note — the live static site's own link set) in v50 styling.
- Bell: NOT rendered in V50-01 (NTF-01…06 ship in V50-10). The pill is centred
  in the header with no reserved right-hand placeholder, so no dead gap and no
  fake badge/count/timer.

Breakpoint: token `breakpoints.mobile = 768`. At ≥ 768px the pill menubar and
(in app context) the sidebar are shown; below 768px the sidebar is hidden and
the header shows brand + burger, whose panel lists every live destination. The
burger is always a 44px icon button beside the brand — never replaced by a CTA.

## 3. Navigation model (`src/shell/nav.ts`)

Single source of truth for every shell link.

```ts
export type ExternalHref = `https://essexfr.org/${string}`;
export interface NavLink { label: string; href: string; note?: string }
export interface MegaPanel { id: "collections" | "mysteries"; label: string; columns: { label: string; links: NavLink[] }[] }
export interface SidebarSlot { id: "discover" | "partners" | "research" | "rooms" | "editor" | "bookmarks" | "notes" | "activity"; label: string; href: string | null; icon: IconName; available: boolean; shipsIn: string }
```

- Menubar: `Home` → `https://essexfr.org/`; `Collections` (mega);
  `Learning` → `https://essexfr.org/learning/`; `Mysteries` (mega);
  `Community` → `/community`.
- Sidebar slots (order = mockup): Discover `/community` **available**; Find
  partners **hidden (V50-06)**; My research `/wall` **available**; Research
  rooms **hidden (V50-12)**; Write / Editor `/wall/articles/new` **available**;
  My space: Bookmarks **hidden (V50-08/11)**, Notes **hidden (V50-11)**,
  Activity **hidden (V50-11)**; Settings gear **hidden (V50-03)**.
- Hidden slots are present in the model with `available: false` and `href:
  null`, and renderers emit nothing for them: no markup, no href, no disabled
  control, no toast. Flipping `available` (+ adding `href`) in the owning change
  is the only edit needed. The red "dot" on Find partners is dropped (it had no
  real signal).
- Write / Editor points at the existing editor route `/wall/articles/new`
  (owner-gated: anonymous visitors get the existing 303 → `/wall/login`).
- Anonymous owner-route contracts are preserved exactly: `/wall` → **302**
  `/wall/login` (existing `handleWall`); `/wall/articles/new`, `/wall/import`,
  `/wall/articles/:id`, `/wall/media/:id` → **303** `/wall/login` (existing
  `gateSession`). The shell change does not alter either status.
- `COMMUNITY_ROUTES` declares `/community` (Discover, available, V50-01) and the
  later destinations `partners` (V50-06), `rooms` (V50-12), `bookmarks`
  (V50-08/11), `notes` (V50-11), `activity` (V50-11), `settings` (V50-03) as
  unavailable. `/community/<unavailable>` and unknown `/community/*` answer 404
  (see §5) — the routing foundation for later changes, no dead links.

### 3.1 External destinations — verification (no invented pages or anchors)

Anonymous `curl` to `essexfr.org` is intercepted by Cloudflare Access: every
path — including a deliberately bogus probe path — answers HTTP 200 with the
Access sign-in page, so a 200 alone cannot prove a target exists. Evidence is
therefore two-part: (a) curl status, (b) the fact that the live static site's
own source links the path / contains the anchor id.

Verified against `essex-family-research/static-page` main `9095a6f`:

| Path / anchor | Evidence in static-page source | curl |
|---|---|---|
| `https://essexfr.org/` | `src/pages/sitemap.xml.ts`, `src/layouts/Base.astro` | 200 (Access-gated) |
| `https://essexfr.org/learning/` | `src/pages/sitemap.xml.ts`, `Base.astro` nav, `src/pages/learning/index.astro` | 200 (Access-gated) |
| `https://essexfr.org/mysteries/` | `src/pages/sitemap.xml.ts`, `Base.astro`, `src/pages/mysteries/index.astro` | 200 (Access-gated) |
| `https://essexfr.org/mysteries/#districts` | `id="districts"` `src/pages/mysteries/index.astro:78`; TOC "Core Districts explained" | 200 (Access-gated) |
| `https://essexfr.org/mysteries/#parish-tools` | `id="parish-tools"` `src/pages/mysteries/index.astro:102` (Core Parishes + Ring Project cards) | 200 (Access-gated) |
| `https://essexfr.org/maps` | `Base.astro:23` nav, footer; homepage data | 200 (Access-gated) |
| `https://essexfr.org/wills` | `Base.astro:24` nav, footer; homepage data | 200 (Access-gated) |
| `https://essexfr.org/blog` | `Base.astro:27` nav, footer | 200 (Access-gated) |
| `https://essexfr.org/search` | `Base.astro:68,81` | 200 (Access-gated) |
| `https://essexfr.org/account` | `Base.astro:71,82,111` | 200 (Access-gated) |
| `https://essexfr.org/about` | `Base.astro:95,108` | 200 (Access-gated) |
| `https://essexfr.org/contact` | `Base.astro:96,110` | 200 (Access-gated) |

Not wired (recorded): the static-page mysteries tool cards still point at
`https://woodsurnameofessex.com/core-parishes/` and `/ring-project/`, both of
which now return **404**; they are stale and are NOT used. Core Parishes and
Ring Project therefore point at the sections of `https://essexfr.org/mysteries/`
that feature them (`#districts`, `#parish-tools`). The live WordPress pages
`mysteries-core-districts/` and `mysteries-page-ring-project-2/` return 200 but
are not `essexfr.org` destinations and are not invented into the nav.

### 3.2 Mega menu content (labels from the mockup, hrefs real)

Collections — column 1 "Explore collections": **Maps** (`/maps`), **Wills**
(`/wills`). Column 2 "Browse the records": Parish maps & boundaries (`/maps`),
Probate records & wills (`/wills`). Column 3 "More from Essex": Learning guides
(`/learning/`), Mysteries (`/mysteries/`).

Mysteries — column 1 "Explore mysteries": **Core Parishes**
(`/mysteries/#districts`), **Ring Project** (`/mysteries/#parish-tools`), All
Mysteries (`/mysteries/`). Column 2 "The investigations": The four core
districts (`/mysteries/#districts`), Thorndon Hall ring research
(`/mysteries/#parish-tools`). Column 3 "More from Essex": Maps (`/maps`),
Wills (`/wills`).

The footer keeps the Phase 1 link sets (Explore: Parish maps, Historic wills,
Learning guides, Unsolved mysteries; About: Our family story, Blog, Contact us,
Create free account) — all present in the live static footer.

Anchor limitation (recorded honestly): `#parish-tools` lands on the "Parish
Research Tools" section of `/mysteries/`, which contains the Core Parishes and
Ring Project cards together; there is no dedicated Ring Project anchor on the
live page, and none is invented. Ring Project therefore deep-links to that
section.

## 4. Markup, CSS, icons

`renderShellPage` emits the `<head>`: charset, viewport, `<meta name="robots"
content="noindex, nofollow">` (preview noindex is unconditional, AC-01.5),
optional description and caller `headHtml` (blog's `seoHead` lines incl.
canonical/OG), `<title>`, inline `<style>` and no external stylesheet.

HEAD semantics are unchanged from Phase 1: HTML page handlers keep returning
the same body for HEAD as for GET (Phase 1 did not strip it); only sitemap and
robots return an empty body for HEAD. A HEAD test per route locks this.

- Every visible icon is an inline Lucide-style stroke SVG (`viewBox="0 0 24 24"`,
  `fill="none"`, `stroke="currentColor"`, `stroke-width="2"`,
  `aria-hidden="true"`, `focusable="false"`): compass (Discover), book-open
  (My research), pen-line (Write / Editor), users/columns/file/bookmark/
  file-text/activity/gear only for hidden slots (not emitted in V50-01), search,
  chevron-down (pill toggles), menu/close (burger). No glyph icons (no ♡ ◯ ▱ ✕ ✓
  characters); toast uses SVG check/alert icons. The brand uses the existing
  `/logo-wood.svg` asset; nothing is cropped from the mockup and no mockup
  base64 photo is copied.
- CSS lives in `src/shell/shell-css.ts` (string, inline in `<style>`), referenced
  only via `var(--...)` tokens. No new colour literal: frosted surfaces use
  `color-mix(in srgb, var(--colors-surface) 92%, transparent)` / `var(--colors-bg)`
  and `backdrop-filter`; the toast uses `var(--colors-ink)` + `var(--colors-on-accent)`
  + `var(--colors-accent)`. Separation is background colour only — no border or
  divider line is introduced (the existing sidebar/header separation is
  `background: var(--colors-tile)` vs `var(--colors-bg)`). The only border
  declarations in `shell-css.ts` are `border: 0` resets that remove the
  browser's default `<button>` frame (pill toggles, burger, toast dismiss,
  menu toggle, sample buttons) and the existing design-system secondary-button
  outline on sample `<button class="btn btn--secondary">` elements; the
  hygiene test whitelists exactly those.
- Burgundy `var(--colors-accent)` stays the sole accent: active pill fill,
  active sidebar item tint/text, focus outlines, primary CTA, toast icon.
- `prefers-reduced-motion: reduce` disables the mega-panel/toast/menu
  transitions (the global rule in `designCss()` already reduces all animation
  and transition durations).
- Accessibility target WCAG 2.2 AA: landmarks `header`/`nav`/`aside`/`main`/
  `footer` with labels; one `h1` per page; skip link first; 44px targets; visible
  `:focus-visible` outlines; `aria-current="page"` on the active nav item.

## 5. `/community` — V50-01 content boundary

`/community` (and `/community/`) renders the Discover shell only:

- Hero: kicker "Community", `h1` "Find research that helps yours.", sub copy
  from the mockup, and CTAs whose destination exists today:
  **DSC-01 "Explore research →" → `/blog`** (the live public research listing,
  HTTP 200). **DSC-02 "Find partners" is hidden** — its destination ships in
  V50-06.
- "What you can do now" list with real links: Published research → `/blog`;
  My research → `/wall` (anonymous: 302 → `/wall/login`); Write / Editor →
  `/wall/articles/new` (anonymous: 303 → `/wall/login`); Sign in → `/wall/login`
  (only when anonymous).
- NO feed, cards, counts, stats, search box, facets, sort, view toggles, watch
  button, people, avatars or notifications — those are V50-02/V50-06/V50-08/
  V50-10. The mockup's discover cards/chips/sort are not rendered.
- Headers: `Cache-Control: private, no-store`, `Vary: Cookie`, `Pragma:
  no-cache`, `X-Robots-Tag: noindex, nofollow`, same CSP (the page may show the
  signed-in owner's name in the profile chip).
- Session: if the request carries a cookie, `checkSession` decides the profile
  chip; no cookie → anonymous without a backend call. Backend unavailable →
  anonymous rendering (never a fake person, never 503 for a public shell).

Routing foundation (`/community/*`): path segments are matched against
`COMMUNITY_ROUTES`. Unknown segment → the shared 404 page (HTTP 404, noindex,
v50 shell for known public/owner navigation) ; a declared-but-unavailable
destination (partners/rooms/bookmarks/notes/activity/settings) → the same 404
until its change flips it on. `/community` accepts GET/HEAD only (405 otherwise).
With `V50_SHELL=off` every `/community*` path falls through to the Phase 1 JSON
404.

## 6. Interactive components and script

One inline script (`SHELL_SCRIPT`) per page, allowed by one CSP hash. Vanilla
ES5-style, no timers except the user-triggered toast auto-hide, no `setInterval`,
no `eval`, no external fetch, no storage.

### 6.1 Mobile burger (reuses Phase 1 semantics)

`[data-menu-button]` toggles `#mobile-menu` (`aria-expanded`, `aria-label`
"Open menu"/"Close menu", `mobile-menu--open`); Escape closes and returns focus
to the button; outside click closes; activating a link closes; resizing to
≥ 768px closes. The closed panel is out of the tab order via CSS visibility.
The panel lists every live destination the desktop shell exposes on that page:
Home, all Collections links, Learning, all Mysteries links, Community, and
Discover, My research, Write / Editor (plus Sign in for anonymous visitors) —
the same set on public and app routes so no live desktop destination disappears
at mobile widths. On public routes this is a deliberate superset: the burger
also carries the owner-gated app links (My research, Write / Editor → 302/303
to `/wall/login` for anonymous visitors). Below 768px the sidebar is hidden
because its live links are in this panel. Opening the burger closes any open
mega panel and vice versa.

### 6.2 Mega panels and generic dropdown menu

Mega panels use the WAI-ARIA disclosure-navigation pattern (a button with
`aria-expanded` + `aria-controls` and a panel of real links — not
`role="menu"`, which would require `menuitem` children and cannot hold column
headings):

- toggles `[data-mega-button="collections|mysteries"]` → `aria-expanded=true`,
  panel `hidden` removed; the frosted scrim `[data-mega-blur]` shown.
- Enter/Space: native button click toggles. ArrowDown on a toggle opens (if
  needed) and focuses the first link; ArrowUp opens and focuses the last link.
- Inside a panel: ArrowDown/ArrowUp move between links (wrapping), Home/End,
  Escape closes and returns focus to the owning toggle, focus leaving
  toggle+panel closes, clicking outside or the scrim closes.
- Hover open/close (180 ms grace) is added only when
  `matchMedia("(hover: hover) and (pointer: fine)")` matches — progressive
  enhancement only; keyboard and click never depend on it.
- Resize below 768px closes any open panel.

The generic dropdown menu component (`overlays.ts`): a `<button
aria-haspopup="menu" aria-expanded aria-controls>` toggling a `<ul role="menu"
hidden>` of `<a role="menuitem">` (roving tabindex: only the active item is
tabbable); ArrowDown/ArrowUp/Home/End move focus, Enter follows the link,
Escape closes and returns focus to the button, Tab/outside click closes.
Demonstrated on `/design-system` with sample in-page items; later changes
(V50-02 sort/facets) reuse it.

### 6.3 Toast

`overlays.ts` renders one empty region per page:

```html
<div class="toast-region" role="status" aria-live="polite" aria-atomic="true" data-toast-region></div>
```

It is the only region the shell script ever writes to, so a toast is
announced once; the single toast element is inserted into it with plain text
nodes and carries no role or `aria-live` attribute (no nested live regions).
Pages without a page-level notice (`/`, `/design-system`, `/community`, `/blog`,
wall content pages without notice/error) therefore have exactly this one live
region. Pre-existing wall notice/error banners (`role="status"` / `role="alert"`
in `wall/pages.ts`) are preserved unchanged — they are separate page content,
not toasts, and the script never touches them. A user-triggered toast (the
`[data-toast-demo]` sample buttons on `/design-system`) fills the region once
with icon + title + body + a dismiss button (`aria-label="Dismiss"`), does not
move focus, auto-hides after 5.2 s and removes its DOM. There are no
timed/fake alerts; nothing fires on page load.

### 6.4 Dropped mock behaviours

Rotating search hints (GLB-03) — dropped: no search field exists in V50-01 and
auto-rotating placeholder text is not reduced-motion-safe. Count-up numbers,
IntersectionObserver reveal/stagger, hero parallax and bell-ring timers (GLB-04)
— dropped; only CSS transitions on hover/focus/open remain, disabled under
`prefers-reduced-motion`. Eyebrow dash cleanup (GLB-07) and the dead
`#collectionsMenu` script (GLB-08) — not ported. Mock seed arrays (GLB-06) —
not ported; grep-tested. Hash routing (GLB-05) — replaced by server routes.
`#sitepage` placeholder and `#backCommunity` (NAV-20/21) — removed.

## 7. Feature flag `V50_SHELL`

- `Env.V50_SHELL?: string`; `wrangler.preview.jsonc` gains
  `"vars": { "V50_SHELL": "on" }` so preview smoke sees the shell. No secret or
  dashboard change.
- `shellEnabled(env)` is `false` only for `"off"`, `"false"`, `"0"`
  (case-insensitive, trimmed); unset/anything else = `true`.
- Off: `/` and `/design-system` → Phase 1 showcase; `/wall*` → Phase 1 markup
  via the frozen `renderLegacyDocument` stack; `/blog*` → Phase 1 markup;
  `/community*` → Phase 1 JSON 404; response headers (incl. the Phase 1 CSP
  hash, or its absence on the showcase) are exactly the Phase 1 headers.
  Rollback = set the var to `off` and redeploy.
- Golden proof: `tests/fixtures/phase1-golden.json` holds the exact UTF-8 body
  (SHA-256 + byte length) of 19 route variants captured from main `313f043`
  before any edit (18 captured originally, including the full HTML of the
  showcase, blog list and wall login; `blog-article` added from real `313f043`
  code after QA). The rollback test re-renders every variant with
  `V50_SHELL=off` and asserts identical status, `Location` and body hash/bytes.

## 8. CSP

`SHELL_SCRIPT` is the only inline script. `src/shell/script-hash.ts` exports
`SHELL_SCRIPT_HASH` (base64 SHA-256 of the exact `SHELL_SCRIPT` bytes),
`LEGACY_CSP_HASH` and `cspFor(mode)`. `app.ts` builds HTML responses through
one mode-aware helper: on mode applies `cspFor("v50")` to EVERY HTML response —
success and error alike (400/401/403/404/405/413/429/503, deny pages, blog error
pages, login/setup, community 404) — while legacy mode keeps the Phase 1 header
sets exactly (wall `PRIVATE_HEADERS`, blog `PUBLIC_BLOG_HEADERS`, showcase
without CSP). JSON, XML, robots and media responses are unchanged. Unit tests
recompute `sha256(SHELL_SCRIPT)` and assert it equals the constant, that every
HTML response's CSP contains exactly the hash of the inline `<script>` text in
its body (and no other script hash), and that legacy responses keep the Phase 1
hash `sha256-LuVRGmJs5/sUJqUt/rgc0ypG8BOORAkgtJ1VCzMgi28=`.

## 9. Files

| File | Change |
|---|---|
| `src/env.ts` | `V50_SHELL?: string` |
| `wrangler.preview.jsonc` | `vars.V50_SHELL = "on"` |
| `src/shell/nav.ts` | nav model, mega panels, footer links, sidebar slots, community routes |
| `src/shell/shell-css.ts` | shell styles (tokens only, no borders, reduced motion) |
| `src/shell/shell-script.ts` | `SHELL_SCRIPT` behaviour |
| `src/shell/script-hash.ts` | CSP hash constant + header builder |
| `src/shell/overlays.ts` | toast region + dropdown menu + pure state reducers |
| `src/shell/shell.ts` | `renderShellPage`, `shellEnabled`, menubar/sidebar/footer/mega/mobile markup |
| `src/shell/legacy.ts` | frozen Phase 1 document stack: full Phase 1 `designCss()` bytes, menubar/footer/menu script, CSP hash, `renderLegacyDocument` |
| `src/community/pages.ts` | `renderCommunityPage` (hero + live links), `renderCommunityNotFound` |
| `src/design/components.ts` | remove `NAV_ITEMS`, `renderMenubar`, `renderFooter`, footer constants, menubar/footer CSS |
| `src/design/render.ts` | showcase composes `renderShellPage`; adds toast/menu samples |
| `src/blog/pages.ts` | uses shell (flag-aware) |
| `src/wall/pages.ts` | uses shell (flag-aware); `WallOwnerSummary` passed to every authenticated renderer for the sidebar profile chip |
| `src/app.ts` | `/community*` routes, flag branching, one mode-aware HTML/header helper (CSP on every on-mode HTML response), `gateSession` returns the owner, owner summary for `/community` |
| `src/design/menu.ts` | removed (superseded by `shell-script.ts`; frozen copy `LEGACY_MENU_SCRIPT` in `legacy.ts`) |
| tests | new `src/shell/*.test.ts`, `src/community/community.test.ts`, updated `design/*`, `wall/wall.test.ts`, `index.test.ts`, `tests/fixtures/phase1-golden.json` |

## 10. Test strategy

- **U (vitest, no DOM — pure functions, markup strings, fake bindings through
  `handleRequest`)**: URL allowlist snapshot; rendered link inventory over
  header/mega/sidebar/mobile/hero/footer of every route — every href is a
  verified external URL, a live Worker route, or an existing in-page section id
  on `/design-system`; hidden slots emit nothing;
  mobile menu contains every live destination; script hash ↔ CSP ↔ inline
  script equality; overlay markup (single `role="status"` live region,
  `aria-live="polite"`, `aria-atomic`, `role="menu"`/`menuitem`, `aria-expanded`,
  `aria-controls` targets exist, buttons have `type`); no-mock grep over all
  non-test `src/` files and rendered pages; CSS hygiene (no colour literals in
  shell CSS, no border/divider declarations beyond the whitelisted `border: 0`
  resets and secondary-button outline, reduced-motion rule);
  no `setInterval`/`innerHTML`/`eval` in the shell script; flag semantics and
  Phase 1 golden byte-equality; route/status tests for `/community*`, `/`,
  `/design-system`, `/blog*`, `/wall*` in both flag modes.
- **P (Playwright, Chromium; evidence in `~/Developer/v50-01-2026-12-26/evidence/`)**:
  1440×900, 834×1112, 390×844 — `/community`, `/` (design system + toast/menu
  samples), `/blog`, `/wall/login`, `/wall` anonymous redirect; screenshots with
  mega panels OPEN (desktop + tablet), sidebar visible, burger menu OPEN
  (mobile + tablet), toast visible, dropdown menu open; keyboard flow
  (Tab to pill, Enter opens mega, ArrowDown moves into links, Escape closes and
  returns focus, outside click closes); axe-core 0 violations; reduced-motion
  emulation; console errors 0; no horizontal overflow.
- **S**: unauthenticated `/wall*` still 302 `/wall/login`; hidden `/community/*`
  routes 404 without leaking data; no private data in static assets; community
  anonymous vs signed-in rendering never invents a name.
- **B**: not applicable (no new data path; shell is SSR no-store).

## 11. Risks and mitigations

| Risk | Mitigation |
|---|---|
| External link rot / invented anchors | allowlist + static-page source evidence + curl evidence in packet; Core Parishes/Ring Project use existing anchors |
| Two shells left behind | old menubar/footer/footer constants deleted from `components.ts`; tests assert one `<header>`, one `<footer>`, one `<script>`, no `class="menubar"` |
| CSP drift | hash constant asserted against `SHELL_SCRIPT` and against every HTML response |
| Rollback regressions | frozen `legacy.ts` + golden SHA-256 tests from `313f043` |
| Layout overflow at 390/834 | Playwright overflow assertions + CSS grids with `minmax(0,1fr)` |
| Mock data sneaking in | forbidden-token grep test over `src/` and rendered pages; bundle grep in evidence |
| Flag default surprises | unset = on (preview var explicit), only off/false/0 disable; both modes tested |

## 12. Rollback

As proposal §Rollback. No data/DB change; preview deploy re-runs on merge.

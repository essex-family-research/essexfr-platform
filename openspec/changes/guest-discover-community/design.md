# guest-discover-community — design

## Context

- Platform main `8914dc0` already serves the V50-02 Discover feed at
  `/community` in the app shell (sidebar + pill header) for everyone, with
  `GET /api/public/discover` / `/api/public/facets` proxies and client
  progressive enhancement (`DISCOVER_SCRIPT`).
- `mockup-community.html` (approved 2026-12-26) defines the guest layout.

## Decisions

1. **Separate guest renderer.** `renderGuestCommunityPage()` emits a
   standalone document (no `designCss()`/`SHELL_CSS`/`SHELL_SCRIPT`, no
   sidebar) using `GUEST_CSS` (the mockup rules, literal palette) and
   `GUEST_SCRIPT` in `<head>`. `renderCommunityPage()` stays byte-identical
   for signed-in members; the route branches on `owner === null`.
2. **CSP.** The guest page ships exactly one inline script; its CSP is
   `cspHeaderHashes([GUEST_SCRIPT_HASH], { connectSelf: true })` — no shell
   hash, no `unsafe-inline` for scripts, `img-src 'self'` (hero image and
   `/media/*` are same-origin), `connect-src 'self'` for the discovery proxy.
3. **Burgundy rule.** `#8b071c` appears exactly once in `GUEST_CSS` (`.btn`,
   the Create account button: header, burger menu, CTA, empty state).
   Search button, active chip, active Community link and "Show Latest" /
   "Load more" use neutral `#1d1d1f`.
4. **Cards.** Full-bleed `<img src="/media/:id">`; scrim gradient to
   `rgba(10,6,7,.94)` plus the `.bd` gradient behind the text; frosted tag
   from the first real facet label (`· Featured` on the first card); Georgia
   serif title linking to `/blog/:slug`; one-line meta (initials avatar,
   author display name as plain text, `· N min read` when the API provides
   `readingMinutes`); hover lift + image zoom. No cover → dark typographic
   card (mockup `.card` background), never a stock or data-URL image.
5. **Slideshow.** When the API returns 2+ real `mediaIds`, the card gets the
   `slide` class, images stacked and crossfaded (1.1 s), dot indicators, and
   `GUEST_SCRIPT` advances every 3.6 s, pausing on hover, on `touchstart`
   (which advances once), when the tab is hidden, and never under
   `prefers-reduced-motion`.
6. **Search and chips.** The form is a real `GET /community` form (no-JS
   works) with hidden kind/facet; `GUEST_SCRIPT` enhances it with a 250 ms
   debounced fetch to `/api/public/discover` (abort superseded, `limit=12`
   for parity with SSR), updates the URL with `history.replaceState`, and
   renders cards with DOM APIs only. Chips are links; Themes is a `<details>`
   menu of real THEME facets (works without JS) or a disabled chip when no
   THEME facets exist. Load more uses the API cursor.
7. **Reveal.** `.js .rv` hides and rises (IntersectionObserver threshold
   0.12, 90 ms stagger inside the grid); hero children rise via CSS keyframes
   on load; without JS the `.js` class is absent so everything is visible;
   under reduced motion nothing is hidden or animated. If init throws, the
   script removes `js` so content stays visible.
8. **Responsive.** Mockup breakpoint 760px unchanged (burger replaces the
   menubar — never a CTA-only header —, 1-column cards, horizontally
   scrolling chips with right-edge fade, "Sorted by Newest" stays on one
   line). Added: ≤880px collapses only the menubar to the burger so tablet
   (834) cannot overflow; ≤400px sets the input to 15px so the longest
   typing hint is never truncated at 360px.
9. **Backend (studio, migration 0011).** `public_read.article.gallery_media_ids`
   (READY jpeg/png/webp only, cover role first then inline by ordinal,
   limit 4, media ids only — never storage keys; the public media gateway
   still requires attachment to the current public revision).
   `publishing._apply_public_change` projects it; `publishing._article_drift`
   reports `gallery_drift`; `down` restores the exact 0007 bodies. Discover
   items expose `mediaIds` (max 4, falls back to `[coverMediaId]`) and
   `readingMinutes` (`plainTextOf(body)` words / 200 wpm, ceil, min 1, fenced
   code excluded).
10. **Rollback.** `V50_DISCOVERY=off` → V50-01 rollback page; `V50_SHELL=off`
    → Phase 1 JSON 404; 0011 is additive (`down` drops the column).

## Risks / notes

- Mockup asset names (`thorndon960.jpg`, `wills.jpg`, …) are not available;
  the hero uses the site's own Thorndon Hall photo from the static-site R2
  mirror; card images come only from real published media.
- No test may fabricate sample cards for the guest page; the no-mock scan
  now also covers the guest renderer and the shell retains an explicit
  IntersectionObserver ban (the guest reveal is the approved exception).

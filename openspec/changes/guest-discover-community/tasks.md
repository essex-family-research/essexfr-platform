# guest-discover-community — tasks

- [x] 1. Studio: migration `0011_public_gallery` (up/down) — gallery column, `_apply_public_change` projection, `_article_drift` `gallery_drift`, backfill, down restores 0007 bodies; dry-run + apply + down→up round-trip on Neon dev branch; docs §17; static/teardown inventories.
- [x] 2. Studio: `discover.ts` / `public/routes.ts` — `mediaIds` + `readingMinutes`; unit tests; 4 new DB tests (`gallery projection (0011)`).
- [x] 3. Platform: `guest-css.ts`, `guest-script.ts` (+ pinned hash), `guest.ts` renderer; `DiscoverItem` type gains optional `mediaIds`/`readingMinutes`; `public/hero-thorndon.webp` + `_headers`.
- [x] 4. Platform: route split in `handleCommunity` (guest page + guest CSP; owner keeps V50-02 feed); no-mock scan covers the guest renderer; shell IntersectionObserver ban retained.
- [x] 5. Platform tests: `guest.test.ts` (render, CSS contract, route/CSP/flags) and `guest-script.test.ts` (hash + hygiene); updated V50-02 route tests to use a signed-in member for the feed.
- [x] 6. Local E2E: synthetic `synthetic-guest-*` corpus seeded through the studio API (14 public incl. two 2-image slideshow cards, 1 private), Playwright Chromium + WebKit desktop/tablet/mobile/mobile360, axe, console, overflow, interactions (typing loop, search, chips, Themes, Load more, slideshow pause/touch/hidden, burger, no-JS, reduced motion), empty-state run after cleanup; corpus cleaned up.
- [x] 7. PRs (studio first, then platform), CI green, independent QA on exact heads, auto-merge, preview deploy + preview smoke + preview Playwright/WebKit, evidence packet.

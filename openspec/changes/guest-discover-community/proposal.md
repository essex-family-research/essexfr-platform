# guest-discover-community — proposal

Status: implementation on feature branch `feat/guest-discover` of
`essexfr-platform` (baseline main `8914dc0`) with one companion backend PR on
`editorial-studio` (`feat/public-gallery-media`, baseline main `5ed6f6d`,
migration `0011_public_gallery` on the Neon dev branch only). Master OpenSpec
lives only in `essexfr-platform`.

## Why

Michael approved the guest Discover mockup (`mockup-community.html`) on
2026-12-26: a guest (not signed in) landing at `/community` must go straight
to a Discover page — thin frosted menubar + Sign in / Create account, compact
hero on the white-washed Thorndon image, rounded search bar and facet chips
above the fold, "Latest public research" with image-led cards (first card
Featured; crossfade slideshow with dot indicators when an article has 2+
images), CTA "Your research belongs here too." and the mockup footer. No
welcome page, no app sidebar for guests. Decided D2–D15 stand; D3 invite-only
is reversed (public sign-up with verification code is already merged).

## What changes

- **essexfr-platform**
  - Signed-out `GET /community` (v50 + `V50_DISCOVERY` on) renders the new
    standalone **guest Discover page** (`src/community/guest.ts`,
    `guest-css.ts`, `guest-script.ts`): mockup layout/type/colour/spacing/
    animations, one hashed inline script, guest-only CSP
    (`cspHeaderHashes([GUEST_SCRIPT_HASH], { connectSelf: true })`), same
    `private, no-store` / `Vary: Cookie` / noindex headers. Hero background
    is the site's own Thorndon Hall photograph served same-origin
    (`public/hero-thorndon.webp`, `img-src 'self'`).
  - Real data only: cards, empty/error states and pagination come from the
    existing V50-02 public discovery API through the same `DiscoverView`;
    honest designed empty state when no public research exists; no sample
    articles/authors/counts; author names non-clickable until V50-03; no
    comment/appreciation counts (D9); SSR `no-store` (D13 until V50-14).
  - Signed-in members keep the V50-02 app-shell Discover feed unchanged; the
    V50-01 rollback page (`V50_DISCOVERY=off`) and legacy 404 (`V50_SHELL=off`)
    are unchanged.
- **editorial-studio** (companion PR, studio first): migration
  `0011_public_gallery` adds `public_read.article.gallery_media_ids uuid[]`
  (up to 4 READY image ids, cover role first then inline) projected and
  drift-checked; `GET /api/public/discover` items and
  `GET /api/public/articles/:slug` gain `mediaIds` and `readingMinutes`
  (derived from the article's own body, 200 wpm, min 1). Schema change is
  required so a second real image on an article can reach the public card
  slideshow, and so reading time is real rather than fabricated.

## Out of scope

V50-03/V50-04 and later; auth/signup pages; the signed-in Discover feed;
comments/appreciation; production/DNS; any new secret, paid service or
dependency.

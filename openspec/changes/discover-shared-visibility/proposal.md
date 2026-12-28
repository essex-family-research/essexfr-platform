# discover-shared-visibility — proposal

Status: implementation on feature branch `feat/discover-sync-signed-in` in BOTH
repos (`essexfr-platform`, baseline main `b8f842571a1909c91c042cb3adc96e2ef6e3a67b`,
and `editorial-studio`, baseline main `e52c810a00289fb622baa88061230335ce350dac`).
One companion backend migration `0022_article_share` on the Neon **dev** branch
only. Master OpenSpec lives only in `essexfr-platform`.

## Why

Michael's command (2026-12-28 00:58 MST, brief `discover-sync`): the signed-in
Discover page must look and behave exactly like the guest Discover page —
same hero, search typing-loop, chips, 2-image slideshow cards, colours,
spacing and typography — differing ONLY by the dashboard sidebar (desktop +
mobile drawer) and without the redundant Sign in / Create account controls.
The signed-in feed must additionally show **public research plus research
other members shared with this reader**, with a clear `Shared with you` label
on shared cards.

Verified context: the signed-in `/community` still rendered the OLD burgundy
feed (`COMMUNITY_CSS` `.discover-*` + `DISCOVER_SCRIPT`), visibly out of sync
with the guest page; and the backend had **no sharing concept at all**
(`editorial.article.visibility` is only `PRIVATE|PUBLIC`, no share relation,
no member feed), so the feature needs a schema + API slice — this change is
the **spec change that authorises it** under `docs/database.md` §2
("community/social features … none may be introduced by feature migrations
without spec changes").

## What changes

- **essexfr-platform**
  - ONE renderer for both audiences: `renderDiscoverMain()` in
    `src/community/guest.ts` (parameterised `{ member }`) feeds BOTH the guest
    standalone document and the dashboard-shell page
    (`renderCommunityPage` in `src/community/pages.ts`, `contentCss: GUEST_CSS`,
    `extraScript: GUEST_SCRIPT`, `activeNav: "discover"`). The old burgundy
    feed renderer and its client script are DELETED; `DiscoverView` +
    `communityHref` move to `src/community/view.ts`. The member page renders
    hero + band only — no guest CTA/footer/auth buttons.
  - Signed-in data: `handleCommunity` reads `GET /api/discover` with the
    reader's session cookie (fallback to the public feed on a stale session);
    the shared client script now fetches `/api/discover` with
    `credentials: "same-origin"`, and the same-origin proxy rewrites
    cookie-less requests to `/api/public/discover` (guest byte-identical) —
    the ONLY route that ever forwards a reader cookie.
  - Per-post access: a signed-in reader tries `GET /api/discover/articles/:slug`
    (public post, shared post, or their own) — everyone else and every guest
    gets the existing 404 page (no login redirect, no slug leak). Images go
    through `GET /api/discover/media/:id` when a cookie is present (public
    membership or a post shared with the session), falling back to the public
    gateway.
  - Real share action: `POST /wall/articles/:id/share` (v50 detail page form
    with the member's email) proxies to the studio endpoint and reports
    through the existing notice/error banner.
- **editorial-studio** (companion, studio first)
  - Migration `0022_article_share`: `editorial.article_share`
    (`article_id`, `shared_by`, `shared_with`, unique per recipient, no
    self-shares) + BEFORE trigger `editorial.article_share_guard`
    (`shared_by` MUST be the article's own author) + recipient-feed index;
    grants: `app_backend` S/I/D, `app_backup` read, **nothing** to
    `app_public_read`, nothing projected to `public_read`.
  - Session-scoped API `src/discovery/member.ts`: `GET /api/discover`
    (public half = the SAME `discoverPage()` over `PUBLIC_DATABASE_URL` as the
    guest endpoint, plus first-page non-public posts shared with the session,
    each carrying `sharedBy`), `GET /api/discover/articles/:slug`,
    `GET /api/discover/media/:id`, `POST /api/discover/shares`
    (author-only → 404 for foreign articles, recipient must be an ACTIVE
    verified member → 404 `recipient_not_found`, self-share → 422, duplicate →
    409 `already_shared`).

## Out of scope

Unshare/undo UI; member-authored articles through the wall (members still
cannot author — shares flow author→member); comments/follows/feeds beyond the
single share relation; public presence of shared posts anywhere (feed
endpoints, search for other sessions, sitemap, related, OG); production/DNS/
Neon production; any new secret, paid service or dependency; merging PR #26/#27.

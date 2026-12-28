# discover shared visibility

## ADDED Requirements

### Requirement: One Discover renderer for both audiences [SYNC-R1]
`/community` SHALL render ONE Discover fragment (`renderDiscoverMain`) for guest and signed-in readers: identical hero, search form with typing-loop, facet chips, card anatomy (2-image slideshow + dots, scrim, serif title, meta), colours, spacing and typography. The signed-in page SHALL differ only by the dashboard shell (sidebar + mobile drawer, `activeNav: "discover"`) and by omitting the guest-only auth controls (Sign in, Create account, guest CTA/footer). The old burgundy `.discover-*` feed renderer and its dedicated client script SHALL NOT exist.

#### Scenario: Guest and signed-in side by side
- **WHEN** the same `DiscoverView` is rendered for a guest document and for a dashboard session
- **THEN** both contain `<h1>Discover</h1>`, the same search form markup, the same chips and the same card markup; the guest adds `<header class="bar">` with Sign in / Create account and the CTA/footer, while the signed-in page adds `<aside class="dash-side">` / the mobile drawer and contains no `>Sign in<` or `>Create account<` text and no `href="/wall/signup"` link

#### Scenario: Scripts and CSP
- **WHEN** the signed-in feed page is served
- **THEN** it ships exactly two inline scripts (dashboard shell + the shared GUEST script) under a CSP listing both hashes with `connect-src 'self'`, and the guest page ships exactly one (GUEST hash)

### Requirement: The signed-in feed is public posts plus posts shared with me [SYNC-R2]
The member feed SHALL be the exact public guest feed plus, on the first page only, the non-public articles another member shared with the session. Shared items SHALL carry `sharedBy {displayName, initials}` and render a `Shared with you · <sharer>` tag; public items SHALL never carry `sharedBy` or that label, even when a public article is also shared (public wins, exactly one card).

#### Scenario: Recipient feed
- **WHEN** a member whose session received a share requests `GET /api/discover`
- **THEN** the response contains the shared (non-public) item with `sharedBy.displayName` set, followed by the public items identical to `/api/public/discover`, and the rendered card tag reads `Shared with you · <sharer>`

#### Scenario: Everyone else
- **WHEN** the guest feed, another member's feed, or the public discover/search/list endpoints are queried for that shared article
- **THEN** the article appears in none of them

#### Scenario: Shared public article dedupes
- **WHEN** a public article is also shared with the session
- **THEN** the member feed contains exactly one item for it, without `sharedBy`

### Requirement: Shared posts are readable only by their author and recipients [SYNC-R3]
`GET /community/<slug>` for a non-public post SHALL succeed only for a valid session that is the author or has a share for it, rendered in the dashboard shell with `noindex` (meta + `X-Robots-Tag`) and no faked `datePublished`. Every other reader — guests, crawlers, other members — SHALL receive the existing 404 page (never 403, never a login redirect that reveals the slug). Shared posts SHALL NOT appear in the sitemap, related-articles sources or any public endpoint; images of a shared post SHALL be served only to sessions with access (current-public membership stays public for everyone).

#### Scenario: Recipient direct access
- **WHEN** a recipient requests `/community/<shared-slug>` with their session
- **THEN** the response is 200 in the dashboard shell with `noindex`, no `Published <time>` stamp and no `datePublished` in JSON-LD

#### Scenario: Guest and outsider direct access
- **WHEN** a guest or a non-recipient member requests the same slug
- **THEN** the response is the standard 404 page, and the sitemap never lists the slug

### Requirement: Only the author can share, with a real validated API [SYNC-R4]
`POST /api/discover/shares` (session-scoped, internal-secret gated) SHALL accept `{articleId, recipientEmail}` and enforce: the article exists and belongs to the session author (foreign/unknown → 404), the recipient resolves to an ACTIVE email-verified member (else 404 `recipient_not_found`), no self-share (422), no duplicate share (409 `already_shared`, backed by `UNIQUE (article_id, shared_with)`), and the database trigger SHALL reject `shared_by` ≠ article author (`ARTICLE_SHARE_NOT_AUTHOR`) and self-shares independently of the Worker. The platform exposes this as a real `POST /wall/articles/:id/share` form — no placeholder button.

#### Scenario: Valid share
- **WHEN** the author posts their article id and a member's email
- **THEN** the API answers 201 with the share id and recipient name, and the recipient's next feed includes the labelled card

#### Scenario: Invalid shares
- **WHEN** a non-author shares someone else's article, an unknown email, their own email, or a duplicate share is attempted
- **THEN** the answers are respectively 404, 404 `recipient_not_found`, 422 and 409, and a direct SQL insert with `shared_by` ≠ author fails with `ARTICLE_SHARE_NOT_AUTHOR`

### Requirement: A share never makes an article public [SYNC-R5]
`editorial.article_share` SHALL be readable only by the member-discovery module: no grant to `app_public_read`, no projection to `public_read`, and no `/api/public/*` endpoint, sitemap source, related source or guest search may observe the relation. The public half of the member feed SHALL run the same `discoverPage()` over `PUBLIC_DATABASE_URL` as the guest endpoint.

#### Scenario: Public surfaces stay clean
- **WHEN** a share exists for a non-public article
- **THEN** `/api/public/discover`, `/api/public/articles*`, `/sitemap.xml` and every cookie-free platform read behave exactly as if the share did not exist

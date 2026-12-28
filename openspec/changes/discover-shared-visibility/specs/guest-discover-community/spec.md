# guest discover community

## MODIFIED Requirements

### Requirement: Search, chips and pagination use the public discovery API [GUEST-R3]
The search form SHALL be a real `GET /community` form with hidden kind/facet inputs; chips SHALL be real links; Themes SHALL be a menu of real THEME facet links, or a disabled chip when none exist. With JavaScript, search SHALL debounce 250 ms, abort superseded fetches, call the same-origin `/api/discover` proxy with `credentials: "same-origin"`, update the URL and keep Load more on the API cursor. The proxy SHALL rewrite cookie-less requests to `/api/public/discover` (guests keep the byte-identical public feed, no cookie ever forwarded) and SHALL forward the reader's session cookie only for signed-in requests, so live search returns shared-with-me cards too; a stale session (401/403) SHALL fall back to the public feed.

*(Supersedes the earlier `credentials: "omit"` + `/api/public/discover` wording — discover-sync 2026-12-28 unified both audiences on one script and one path.)*

#### Scenario: Live search as guest
- **WHEN** a guest types a query and waits for the debounce
- **THEN** exactly one proxied request is sent for a fast burst, the browser hits `/api/discover` same-origin with no cookie forwarded to the backend's public path, the cards equal the public API items for that query, the URL carries `?q=`, no reload occurs, and `aria-busy` returns to `false`

#### Scenario: Live search signed in
- **WHEN** a member with a post shared to them types a query matching that post
- **THEN** the proxied request carries the session cookie, the rendered results include the shared card with its `Shared with you` label, and the URL behaves as for guests

#### Scenario: Chip filter
- **WHEN** a guest follows the Surnames chip
- **THEN** the URL is `/community?kind=SURNAME`, the chip is active and the server-rendered cards equal the API result for that kind

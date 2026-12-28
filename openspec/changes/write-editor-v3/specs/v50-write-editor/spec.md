# V50-04 Write / Editor v3

## ADDED Requirements

### Requirement: Member authoring and durable working copy [V504-R1]
An authenticated member SHALL create and edit only their own article. A versioned server working copy SHALL survive reload. Autosave SHALL report acknowledged state, enforce optimistic concurrency and rate limits, and audit writes.

#### Scenario: Ownership and conflict
- **WHEN** a shared recipient or another member guesses an article ID, or two tabs save the same version
- **THEN** foreign read/write returns 404; the stale same-owner save returns 409, preserves both copies and presents recovery choices.

### Requirement: Functional Word style surface [V504-R2]
The editor SHALL use the approved mockup's title bar, tab/ribbon structure, canvas, right checklist and status bar, with only functional controls from the design inventory. Undo/Redo SHALL change content; word count and zoom SHALL reflect actual document/view state. All tabs SHALL expose distinct supported controls; unsupported mockup actions SHALL be absent or disabled with a clear reason.

#### Scenario: Mobile and keyboard
- **WHEN** the editor is opened at 390px or navigated by keyboard
- **THEN** tabs/ribbon scroll without page overflow, checklist opens as a disclosure, actions are reachable and focus is visible.

### Requirement: One signed in sidebar [V504-R3]
Discover, editor and all signed in pages SHALL use `renderDashboardContent`'s single sidebar and existing mobile drawer. Desktop sidebar SHALL be full height, brand/logo free, Discover top aligned with wrap button, collapsed icons only with wrap button hidden until expansion by the existing interaction, and one bottom anchored avatar+username button opening View Profile/Notifications/Sign Out.

#### Scenario: Shared shell
- **WHEN** navigating Discover → editor → profile, then collapsing and opening the mobile drawer
- **THEN** the same sidebar semantics and persistent collapse state apply; no editor specific sidebar or second profile avatar appears.

### Requirement: Real images, citations and terms [V504-R4]
Attached image SHALL use existing owned READY media with alt/licence/credit/source; generated figure attribution SHALL follow the blog checklist layout. Citation numbers and References SHALL derive from stored source IDs and inline uses. Term annotations SHALL derive from stored definitions in the editor; public term popovers are cut for V50 and public/shared output uses plain term text.

#### Scenario: Missing attribution
- **WHEN** an image lacks licence/credit or a citation references an unknown source
- **THEN** save/attach or publish rejects it with a field error, and no broken figure or fabricated reference is rendered.

### Requirement: Visibility, publishing and honest checklist [V504-R5]
Private/Shared/Public SHALL use existing PRIVATE/PUBLIC visibility plus 0022 shares; Shared SHALL never project to public Discover. Publish SHALL use actual lifecycle authorization, approval and public projection. Checklist and preview SHALL derive only from persisted article data and show pending review honestly.

#### Scenario: Shared then public
- **WHEN** a private article is shared with a recipient, then submitted for Public
- **THEN** recipient may read but cannot edit; public Discover includes it only after approval/publish succeeds and no private draft leaks through public APIs.

### Requirement: Sanitization, licence, CSP and rollout [V504-R6]
The server SHALL sanitize and validate rich content before persistence and render; Jodit version/licence SHALL be checked from the installed package and recorded in `THIRD_PARTY_NOTICES` before use. The editor SHALL keep restrictive per page CSP, preview noindex, a feature gate, and dev only reversible migration.

#### Scenario: Malicious content and rollback
- **WHEN** HTML with script/event handler/unsafe URL is saved, or `V50_EDITOR` is off
- **THEN** executable content is rejected/removed and never rendered; gated routes return to existing wall behavior without changing legacy CSP or preview indexing.

### Requirement: Atomic member lifecycle and fixed Shared snapshot [V504-R7]
Every editor mutation SHALL authorize the actor in SQL, use a single atomic function for version/audit or revoke/share changes, and preserve current public projection until a selected new revision is approved and published by OWNER. Shared readers SHALL use a pinned revision and never the working-copy sidecar. Public-to-private revoke SHALL remove prior shares in the same transaction.

#### Scenario: Concurrent save and recipient privacy
- **WHEN** two saves use the same version and an author edits after sharing
- **THEN** exactly one save succeeds, the other returns 409, and the recipient continues to read the original pinned revision and media until explicit reshare.

### Requirement: Deterministic publication content [V504-R8]
The server SHALL validate the structured JSON document, calculate checklist items, convert valid citations/media/facets to a revision, and expose Public content only after OWNER approval and publish. MEMBER articles SHALL have real SEO excerpt, cover and Discover topics. Public term popovers are excluded from V50; term definitions remain editor metadata.

#### Scenario: Pending Public request
- **WHEN** a MEMBER submits a complete Public request
- **THEN** it enters pending review without entering public search, article or media projection; OWNER approval and publish of the selected revision create the public projection.

### Requirement: Browser and rollout gate [V504-R9]
Jodit licence/package/CSP verification SHALL finish before editor UI work; the defined plain editor fallback SHALL be used if that gate fails. Signed-in sidebar and editor SHALL pass the viewport, keyboard and axe matrix in the design. `V50_EDITOR` SHALL default off and leave legacy CSP and preview noindex unchanged.

# Shared Navigation Chrome

## Purpose

Prepare one canonical navigation configuration and shared Menubar v11 / Footer
renderers, styles, icons and thin Astro/Worker SSR adapters so Phase 2 can adopt
the verified static-page chrome without a competing implementation.

## ADDED Requirements

### Requirement: Single navigation configuration [SNC-1]
Shared Menubar, Footer and account/mobile navigation SHALL be driven by one
canonical readable navigation configuration source. It SHALL be seeded from the
verified static-page v11 Menubar and Footer and preserve PR #12's relative
`/maps/` and `/wills/` targets (including tests) rather than reverting to older
absolute URLs. Menu additions, removals or reorderings MUST require editing
only this source and regenerating artifacts.

#### Scenario: Navigation edited
- **WHEN** a menu item is added, removed or reordered
- **THEN** only the canonical configuration changes and all rendered
  Menubar/Footer outputs update through regeneration

#### Scenario: PR #12 links preserved
- **WHEN** navigation configuration is tested
- **THEN** Maps/Wills and related Collection links resolve to `/maps/` and
  `/wills/` as approved in PR #12

### Requirement: Shared Menubar v11 renderer [SNC-2]
The design system SHALL provide a shared Menubar renderer reusing the verified
static-page Menubar v11 markup structure, classes, accessibility attributes and
interaction behaviour (hover/click menus, outside click, Escape returns focus,
`inert` closed panels, mobile burger panel, page-behind state hook). It MUST NOT
create a redesigned Menubar or a competing version; CSS and behaviour SHALL be
shared readable artifacts consumed by consumers.

#### Scenario: Menubar parity
- **WHEN** the shared renderer is rendered from the static-page model
- **THEN** its navigation labels, panel groups, link targets, ARIA/inert states
  and interaction behaviour match the approved Menubar v11 contract

#### Scenario: No competing implementation
- **WHEN** Phase 1 and Phase 2 work is reviewed
- **THEN** there is one shared Menubar source and consumers use thin adapters,
  not independent Menubar implementations

### Requirement: Shared Footer renderer [SNC-3]
The design system SHALL extract the verified Footer markup currently inside
`static-page` `Base.astro` into a shared Footer renderer with its CSS and
navigation configuration. The duplicate hidden `.foot-links` list MUST NOT be
carried forward as a second source of navigation truth. The shared Footer SHALL
render the brand, Explore/About/Sources columns and note from canonical config
and data.

#### Scenario: Footer rendered
- **WHEN** the shared Footer is rendered with the canonical model
- **THEN** its structure, links and content match the approved static-page
  Footer contract and contain no duplicate hidden link list

### Requirement: Thin Astro and Worker SSR adapters [SNC-4]
The design system SHALL provide thin adapters for Astro and Worker SSR that
supply render context (pathname/current state, real session state and
environment URLs) to the shared renderers and shared CSS/behaviour artifacts.
Adapters MUST NOT redefine navigation, markup, CSS or behaviour and MUST NOT
introduce a runtime dependency between Workers.

#### Scenario: Same model across adapters
- **WHEN** the same navigation/session model is rendered through the Astro and
  Worker SSR adapters
- **THEN** the generated markup, classes and attributes are equivalent

#### Scenario: Environment URLs supplied
- **WHEN** an adapter renders Community/auth/profile links
- **THEN** it uses environment-correct URLs supplied by the consumer, never a
  hardcoded preview domain in production configuration

### Requirement: Authentication and session boundary [SNC-5]
Shared chrome SHALL accept real session state and sign-out behaviour from the
consumer, showing guest state only when the consumer reports a guest. It MUST
NOT fabricate logged-in state or hardcode preview-domain auth links; current
static-page issues (incomplete hook, guest default, Sign Out to Sign In) remain
Phase 2 acceptance criteria. Phase 1 MUST NOT change authentication, session,
cookie domain, DNS or routing.

#### Scenario: Real guest versus signed-in state
- **WHEN** the consumer supplies a signed-in session model
- **THEN** the Menubar renders the account state and real sign-out target; when
  it supplies guest, guest links render without fake profile data

#### Scenario: No auth changes in Phase 1
- **WHEN** Phase 1 implementation is reviewed
- **THEN** no authentication/session/cookie-domain/DNS/routing change is present

### Requirement: Safe rendering and no Phase 1 UI change [SNC-6]
Shared renderers MUST escape all session, label, name, handle and URL values
and accept only relative or safe https URLs. Phase 1 SHALL produce renderers,
adapters, CSS, icons and tests only; it MUST NOT switch live consumer pages to
the shared chrome or alter existing website visual output (Phase 2 adoption).

#### Scenario: Unsafe session text
- **WHEN** a session name or handle contains HTML metacharacters
- **THEN** rendered markup escapes it and rejects unsafe URL schemes

#### Scenario: Phase 1 scope check
- **WHEN** Phase 1 consumer integration is reviewed
- **THEN** no live page markup/CSS/visual behaviour is switched to shared
  Menubar/Footer in this phase

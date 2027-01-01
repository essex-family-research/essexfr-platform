# Shared Design System Icons

## Purpose

Define the shared named SVG icon registry, its validation rules and safe
rendering helper so every Essex Family Research surface uses consistent,
recognisable icons without external libraries or Unicode substitutes.

## ADDED Requirements

### Requirement: Named SVG icon registry [SDI-1]
The design system SHALL define a readable data-only registry of named SVG icons
with stable kebab-case IDs, consistent 24×24 viewBox geometry, stroke 1.7,
round caps/joins and `currentColor` rendering. The registry MUST record each
icon's source and display size via tokens. Existing icon paths from the
verified static-page and platform sets SHALL be reused where they match purpose,
not replaced by a new icon library.

#### Scenario: Icon lookup
- **WHEN** a shared renderer requests an icon by ID
- **THEN** it receives the registered path data with consistent viewBox,
  stroke and currentColor semantics

#### Scenario: Unknown icon
- **WHEN** a tool references an unregistered or invalid icon ID
- **THEN** validation fails rather than silently rendering an uncontrolled
  fallback

### Requirement: No substitute glyph icons [SDI-2]
Emoji, Unicode characters or text glyphs MUST NOT be used as substitutes for
missing icons. Intentional typographic mark controls (e.g. B/I/U/S, x₂/x² and
colour `A`) may remain explicit registered mark controls, but substitute use
such as `☰` for alignment, `⇤`/`⇥` for indent/outdent, `↕` for line spacing or
`&#9776;` for a menu button MUST be replaced by registered SVG icons when those
controls are migrated.

#### Scenario: Glyph substitute audited
- **WHEN** icon validation scans source/artifacts for substitute glyphs
- **THEN** any unapproved glyph icon is reported as a violation

### Requirement: Icon validation and safety [SDI-3]
Icon validation SHALL reject invalid XML/SVG/path data, scripts, event-handler
attributes, external URLs, unknown viewBox/stroke values, duplicate or
malformed IDs, and missing required icons. The generated renderer MUST emit
safe SVG markup with `aria-hidden`/focusable defaults and delegate accessible
names/tooltips to the owning control.

#### Scenario: Malicious icon data
- **WHEN** registry data contains a script element, event handler or external
  URL
- **THEN** validation fails and no artifact is generated from it

#### Scenario: Renderer output
- **WHEN** the renderer renders a valid icon for an icon-only button
- **THEN** the SVG is marked decorative-safe and the button provides its
  accessible name and tooltip

### Requirement: Generated icon artifacts and initial set [SDI-4]
The generator SHALL emit deterministic icon artifacts (machine-readable
registry plus rendering helper) carrying the standard metadata and checksums.
The initial Phase 1 set SHALL cover shared chrome/navigation needs (including
the Menubar account/avatar and SVG menu/burger replacement, Footer, and shared
reader controls such as TOC close/list) and provide the registry mechanism for
later editor/ribbon icons in Phase 4.

#### Scenario: Generated icon artifacts
- **WHEN** generation runs
- **THEN** icon artifacts are deterministic, manifest-listed with SHA-256
  checksums and usable by Astro and Worker SSR consumers without runtime calls

#### Scenario: Phase 1 editor scope
- **WHEN** Phase 1 implementation defines the initial icon registry
- **THEN** it seeds registry/rendering infrastructure and shared chrome icons
  without migrating the full Jodit ribbon icon set (Phase 4)

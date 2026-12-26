# Editorial design system

## ADDED Requirements

### Requirement: Design tokens have a single source [DS-01]
All design tokens — colour, typography, spacing, radius, and breakpoints —
SHALL be defined once in `src/design/tokens.ts`, which SHALL be the single source
of truth; every style SHALL derive from it, and token values SHALL NOT be
re-declared in any other file (tests asserting a value excepted).

#### Scenario: Token change propagates
- **WHEN** a token value is changed in `src/design/tokens.ts`
- **THEN** all derived CSS and component styles reflect the new value with
  no second copy edited anywhere else

#### Scenario: Duplicate token literal
- **WHEN** a colour, spacing, or typography literal matching a token role
  is found outside `src/design/tokens.ts`
- **THEN** the drift is treated as a defect and replaced with a reference
  to the token

### Requirement: CSS is inline, no external stylesheet [DS-02]
Page CSS SHALL be generated from the tokens and delivered as a single
inline `<style>` block in the HTML response; pages SHALL NOT request
external stylesheets, and no CSS framework SHALL be introduced.

#### Scenario: No external stylesheet request
- **WHEN** a showcase page loads in a browser
- **THEN** the network log contains no `.css` file request and no
  third-party origin for styles, and the page styles arrive inline in the
  HTML

#### Scenario: External stylesheet proposed
- **WHEN** a change adds `link rel="stylesheet"`, a CSS file, or a CSS
  framework
- **THEN** the change is rejected in favour of token-derived inline CSS

### Requirement: Burgundy is the sole accent colour [DS-03]
Burgundy `#8b071c` SHALL be the sole accent colour, used for primary
buttons, focus outlines, link accents, and active states; blue or any
second accent colour SHALL NOT be introduced (neutral text/background
greys are not accents).

#### Scenario: Accent resolves to burgundy
- **WHEN** an accent-bearing element (primary button, focus outline, link
  accent, active state) is rendered
- **THEN** its accent colour is `#8b071c` from the token set

#### Scenario: Blue accent proposed
- **WHEN** a change introduces a blue (or any second) accent colour
- **THEN** the change is rejected

### Requirement: Background-only section distinction, no borders or dividers [DS-04]
Sections and components — including header, footer, menu, card, and chip —
SHALL be distinguished by background colour plus spacing and typography
only; borders, `hr` elements, divider lines, and shadow-lines SHALL NOT be
used for separation. The only excepted outlines are the outlined button
variant and focus indicators.

#### Scenario: Divider introduced
- **WHEN** a change adds a border, divider, `hr`, or shadow-line to
  separate sections or components
- **THEN** the change is rejected and the separation is reworked to a
  background/spacing distinction

#### Scenario: Sections compared
- **WHEN** two sections or components are compared in the rendered page
- **THEN** they are distinguished by background colour and spacing with no
  border or divider present

### Requirement: Logo served verbatim from public/logo-wood.svg [DS-05]
The site logo SHALL be the file `public/logo-wood.svg`, served verbatim at
`/logo-wood.svg` through Worker static assets and referenced by URL; it
SHALL NOT be inlined, recoloured, or edited, and its cache control SHALL
be set in `_headers`.

#### Scenario: Logo requested
- **WHEN** `/logo-wood.svg` is requested on the preview deployment
- **THEN** it returns HTTP 200 with an SVG content type, bytes identical
  to `public/logo-wood.svg` in the repository, and the `Cache-Control`
  header configured in `_headers`

#### Scenario: Logo modified
- **WHEN** a change edits, recolours, or inlines the logo
- **THEN** the change is rejected and the verbatim file is restored

### Requirement: Menubar uses absolute essexfr.org URLs [DS-06]
The menubar SHALL contain exactly these seven items with these absolute
URLs: `https://essexfr.org/maps`, `https://essexfr.org/wills`,
`https://essexfr.org/learning/`, `https://essexfr.org/mysteries/`,
`https://essexfr.org/blog`, `https://essexfr.org/search`,
`https://essexfr.org/account` — including the trailing slashes on
`learning/` and `mysteries/`; relative or origin-dependent hrefs SHALL NOT
be used.

#### Scenario: Exact hrefs present
- **WHEN** the menubar is rendered (desktop or burger menu)
- **THEN** all seven items link to exactly the listed absolute URLs

#### Scenario: Relative URL introduced
- **WHEN** a menubar item uses a relative href or a different origin
- **THEN** the change is rejected and the absolute URL is restored

### Requirement: Header and menubar rendering [DS-07]
The header SHALL render background-only (no border or divider under it),
SHALL show the logo linking to `/`, and SHALL show all seven menubar items
at viewports ≥768 px.

#### Scenario: Desktop rendering
- **WHEN** a showcase page is viewed at ≥768 px
- **THEN** the header shows the logo and all seven menubar items with no
  border or divider beneath the header

### Requirement: Burger menu behaviour [DS-08]
Below 768 px the menubar SHALL collapse into a burger button that toggles
the menu; the button SHALL expose `aria-expanded` and `aria-controls`,
Escape SHALL close the menu and return focus to the button, click-outside
SHALL close it, and the open menu SHALL be fully keyboard operable with
the same seven absolute URLs and background-only styling.

#### Scenario: Mobile toggle
- **WHEN** the burger button is activated on a <768 px viewport
- **THEN** the menu opens showing the seven absolute-URL items,
  `aria-expanded` becomes true, and the panel has no border or boundary
  divider

#### Scenario: Escape closes and restores focus
- **WHEN** Escape is pressed while the burger menu is open
- **THEN** the menu closes and focus returns to the burger button

#### Scenario: Keyboard-only open
- **WHEN** a keyboard user tabs to the burger button and activates it with
  Enter or Space
- **THEN** the menu opens and every menu item is reachable by Tab

### Requirement: Buttons [DS-09]
Buttons SHALL provide a primary variant (burgundy fill) and an outline
variant (the excepted outline per [DS-04]), SHALL meet the WCAG 2.2 AA
target size of ≥24×24 CSS px, and SHALL show the dual focus indicator
([DS-15]).

#### Scenario: Button variants
- **WHEN** primary and outline buttons are rendered
- **THEN** the primary uses the `#8b071c` accent fill, the outline uses
  the excepted border, and both derive styling from tokens

#### Scenario: Focus and target size
- **WHEN** a button receives focus and its size is measured
- **THEN** the dual focus indicator is visible and the target is at least
  24×24 CSS px

### Requirement: Card [DS-10]
The card SHALL be a background-only surface — no border, no shadow-line —
holding a sample-labelled title, meta line, and link, all styled from
tokens.

#### Scenario: Card rendered
- **WHEN** a card is rendered in the showcase
- **THEN** it is distinguished from its surroundings by background and
  spacing only, and its content carries a sample label

### Requirement: Chip [DS-11]
The chip SHALL be a background-only pill for tags/categories with no
border and token-derived styling.

#### Scenario: Chip rendered
- **WHEN** a chip is rendered
- **THEN** its styling derives from tokens and contains no border
  property

### Requirement: Breadcrumb [DS-12]
The breadcrumb SHALL be a `nav` landmark labelled for breadcrumbs, the
current page SHALL carry `aria-current="page"`, and separators SHALL be
text glyphs (e.g. `/`), never borders or dividers.

#### Scenario: Breadcrumb rendered
- **WHEN** the breadcrumb is rendered
- **THEN** it is a labelled `nav`, the current item has
  `aria-current="page"`, and separation is by text glyph with no border

### Requirement: Footer [DS-13]
The footer SHALL be distinguished background-only (no top border or
divider), SHALL render the required site links, and SHALL style its text
with the footer contrast tokens ([DS-14]).

#### Scenario: Footer rendered
- **WHEN** the footer is rendered
- **THEN** it separates from the main content by background and spacing
  only, shows its required links, and uses footer contrast tokens for all
  footer text

### Requirement: Footer contrast tokens [DS-14]
Footer text and background SHALL be token pairs that meet a contrast ratio
of at least 4.5:1; `#86868b` and `#6e6e73` SHALL NOT be used as footer
text colours.

#### Scenario: Footer contrast verified
- **WHEN** footer text/background token pairs are computed for contrast
- **THEN** every pair meets 4.5:1 or more

#### Scenario: Legacy grey proposed
- **WHEN** a change sets footer text to `#86868b` or `#6e6e73`
- **THEN** the change is rejected

### Requirement: Dual focus indicator [DS-15]
Every focusable element SHALL show two coordinated focus indicators — an
outer accent outline with offset plus an inner contrasting ring — so that
focus is visible on both light and dark backgrounds with at least 3:1
contrast against adjacent colours.

#### Scenario: Focus on light background
- **WHEN** an interactive element on a light background receives focus
- **THEN** both the outer accent outline and the inner ring are visible
  with ≥3:1 contrast against adjacent colours

#### Scenario: Focus on dark background
- **WHEN** an interactive element on a dark background receives focus
- **THEN** both indicators remain visible with ≥3:1 contrast against
  adjacent colours

### Requirement: Showcase pages and sample labelling [DS-16]
The showcase SHALL render at both `/` and `/design-system`; every demo
SHALL be visibly labelled as sample (non-production) content; both pages
SHALL be noindex (meta robots and `X-Robots-Tag` header) and SHALL NOT
emit Open Graph tags or a canonical link.

#### Scenario: Showcase renders
- **WHEN** `/` and `/design-system` are requested
- **THEN** each renders the full component inventory with every demo
  labelled as sample content

#### Scenario: Noindex applied
- **WHEN** either showcase page is requested
- **THEN** the HTML contains `<meta name="robots" content="noindex">` and
  the response carries `X-Robots-Tag: noindex`

#### Scenario: No Open Graph or canonical
- **WHEN** the HTML of either showcase page is inspected
- **THEN** no `og:` meta tags and no `link rel="canonical"` are present

### Requirement: WCAG 2.2 level AA [DS-17]
Every page and component SHALL meet WCAG 2.2 level AA, including text
contrast of 4.5:1 (3:1 for large text), full keyboard operability, a
skip-to-content link, landmark regions, and unobscured focus.

#### Scenario: Automated scan and keyboard pass
- **WHEN** an automated WCAG 2.2 AA scan and a keyboard traversal run
  against both showcase pages
- **THEN** the scan reports zero violations and every interactive element
  is reachable and operable by keyboard with focus unobscured

### Requirement: Reduced motion honoured [DS-18]
Under `prefers-reduced-motion: reduce`, non-essential animations and
transitions SHALL be disabled while state changes remain correct.

#### Scenario: Reduced motion emulation
- **WHEN** a browser reports `prefers-reduced-motion: reduce` and
  components are interacted with
- **THEN** no non-essential transition or animation runs and all states
  still change correctly

### Requirement: Performance budgets with not-measured honesty [DS-19]
The performance budgets SHALL be LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1, and
TTFB on CDN cache hit ≤200 ms. These are targets and SHALL be recorded as
not yet measured until evidence exists; every reported result SHALL state
device, network, region, request type, and lab-vs-field, and forecasts
SHALL be labelled as forecasts.

#### Scenario: Unmeasured budget stated honestly
- **WHEN** the change or its documentation refers to the performance
  budgets
- **THEN** they are labelled as targets not yet measured, with no
  unlabelled numeric claim

#### Scenario: Future measured result
- **WHEN** a performance result is reported later
- **THEN** it states device, network, region, request type, lab-or-field
  status, and whether it meets the stated budget

### Requirement: Preview-only deployment limits [DS-20]
This change SHALL deploy only through the preview Worker:
`wrangler.preview.jsonc` SHALL NOT gain a production route, custom domain,
or DNS reference without Michael's explicit approval, and showcase/logo
serving SHALL work within the preview assets configuration only.

#### Scenario: Config inspection
- **WHEN** `wrangler.preview.jsonc` and workflows are inspected
- **THEN** there is no production route, no custom domain, and no
  production deploy workflow

#### Scenario: Production route proposed
- **WHEN** a change proposes a production route, custom domain, or DNS
  change for this work
- **THEN** the change is rejected until Michael explicitly approves it

### Requirement: Main-branch PR gate [DS-21]
`main` SHALL be restored by Michael from commit `5216af1` before any PR;
agents SHALL NEVER push to `main`, and this change SHALL land as exactly
one PR into `main`, merged only with Michael's approval.

#### Scenario: PR created after restore
- **WHEN** the change is ready to land
- **THEN** `main` exists (restored from `5216af1`), exactly one PR from
  `feat/establish-editorial-design-system` targets it, and no agent has
  pushed directly to `main`

#### Scenario: Direct push attempted
- **WHEN** any workflow or agent attempts to push to `main`
- **THEN** the push is not performed and the work is redirected through
  the PR

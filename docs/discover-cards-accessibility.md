# Discover cards, grid/list and accessibility

Scope: tasks 4.1–4.8 (design D6/D7, specs `discover-experience` DX-10..DX-14).
Owner: Agent 3 — Cards, Grid/List & Accessibility.

Files:

- `src/community/cards.ts` — server card markup (`guestCard`,
  `guestCardImages`, `guestCardTag`, `guestReadingMinutes`, plus helpers
  `guestCardFeatured`, `guestCardFacets`, `guestPublishedDate`).
- `src/community/script/cards.ts` — runtime twin (`cardNode`, `cardTagText`,
  `mediaSrc`, `imagesOf`, `orderedFacets`, `cardPublishedAt`, `initCards`).
- `src/community/script/slideshow.ts` — pause/play, hover/focus/tab pause,
  reduced-motion handling (`initSlideshow`, `wireSlides`).
- `src/community/script/reveal.ts` — IntersectionObserver reveal with stagger
  (`initReveal`).
- `src/community/guest-css-cards.ts` — card, grid/list, slideshow control,
  focus and reveal styles.
- Tests: `src/community/cards.test.ts`,
  `src/community/cards-script.test.ts` (existing Agent 1 tests
  `guest.test.ts`, `guest-script.test.ts`, `discover.test.ts`,
  `design-adapter.test.ts` remain the contract for page shell, hash and
  script hygiene).

## Card anatomy (DX-10, task 4.1)

Each card is one `<article class="card … rv" data-article-slug="<slug>"
data-featured="true|false" tabindex="-1">` containing:

1. `.media` — cover/slideshow `<img>`s (alt=""), `.scrim`, decorative
   `.dots` (only when 2+ images).
2. `.tag` — the frosted label chip (shared label / first facet / Featured);
   omitted when empty.
3. `.bd` — `<h3><a href="/community/<slug>" data-discover-card-link>Title</a></h3>`,
   excerpt `<p>`, `<ul class="card-facets">`, `.meta` row.
4. `.card-slide-toggle` — only for 2+ image cards; a sibling of the anchor,
   never nested inside it.

Stretched link: `.card{position:relative}` and
`.card h3 a::after{content:"";position:absolute;inset:0;z-index:1}` make the
anchor pseudo-element fill the card, so the image, excerpt, facets and meta
row are all part of the same link hit area. Accessible name = title text;
there is exactly one anchor per card and no nested interactive elements.
Keyboard reaches the card once (the title link); middle-click/new-tab and
`.card:focus` for programmatic Load-more focus work on the same anchor.
Decorative dots sit on a higher paint layer but have `pointer-events:none`,
so taps pass through to the link. The pause/play control sits at `z-index:2`
above the stretched pseudo-element and remains clickable/focusable.

Grid and list use the exact same markup: the mode is pure CSS
(`#discover-results.g-view-list`, toggle state in
`essexfr.discover.view`, owned by Agent 1's `script/history.ts`). Runtime
cards from search / Load more follow the current mode with no refetch.

## Featured rule (DX-10, task 4.2)

Featured is `item.featured === true` only. A missing/undefined/non-boolean
value is `false`; position never implies featured (`index` is retained only
for the frozen signature). The `feat` class, `data-featured="true"`, the
` · Featured` tag suffix and the 2-column grid span
(`.card.feat{grid-column:span 2;…}`) appear only for truly featured items.
When no item is featured the grid keeps uniform 3-column rows (1 column on
mobile ≤760px). Server and runtime use the same rule.

## Real metadata (DX-11, task 4.3)

Only API fields are rendered; absent fields are omitted — no placeholders, no
invented dates, reading times or facet labels.

- **Facets**: `item.facets` rendered in canonical kind order
  `SURNAME → PARISH → RECORD_TYPE → PERIOD → THEME` as
  `<ul class="card-facets"><li data-facet-kind="KIND"
  data-facet-slug="slug"><span class="facet-kind-sr">Surname:</span> Label</li>…`.
  Empty/whitespace labels and unknown kinds are skipped. The `.tag` chip
  keeps the existing rule (`Shared with you · <sharer>` + first facet label).
- **Published date**: `item.publishedAt` parsed when a non-empty parseable
  string, formatted with
  `Intl.DateTimeFormat("en-GB", { day:"numeric", month:"short", year:"numeric" })`
  inside `<time datetime="<iso>">30 Dec 2026</time>`; `null`/missing/invalid
  (shared posts may carry `publishedAt: null`) omits the `<time>`.
- **Reading time**: whole minutes ≥1 from the API (`readingMinutes`); absent
  or `<1` omits `· N min read`.
- **Author**: plain text `<b>name</b>` + `<span class="av" aria-hidden="true">`
  initials; never a link (D9/V50-03).
- **Shared label**: `item.sharedBy` (`Shared with you · <sharer>`) on
  member shared cards only; public cards never carry it.
- **Escaping**: all text/attributes escaped server-side; runtime uses DOM
  APIs (`createElement`, `textContent`, `setAttribute`, `createTextNode`) and
  never `innerHTML`/HTML strings.

## Grid vs list (DX-12, task 4.4)

- **Grid (image-led)**: card image fills the card (`.card .media` absolute);
  compact metadata — tag chip, title, 2-line excerpt, compact facet line
  (first two `.card-facets li` visible; `:nth-child(n+3)` hidden), meta row
  with author, reading time and date.
- **List (metadata-dense)**: `#discover-results.g-view-list` renders one
  column of horizontal rows — 220px image column left, text right on desktop,
  stacked 16:10 image band above text at ≤767px. All facets are shown
  (`.g-view-list .card-facets li:nth-child(n+3){display:inline-flex}`), kind
  labels become visible (`.g-view-list .facet-kind-sr` un-hidden), and the
  meta row wraps to show author, reading time and published date.
- Toggling grid/list does not refetch or reset loaded pages; the choice
  persists under `essexfr.discover.view` and applies to runtime-rendered
  cards automatically. Both toggle buttons expose `aria-pressed` (Agent 1/2
  markup).

Colours in new rules come only from the Agent 1 design adapter custom
properties (`var(--disc-color-ink)`, `--disc-color-surface`,
`--disc-color-band`, `--disc-color-on-ink`, `--disc-color-muted`,
`--disc-color-ink` etc.); no new colour literal is added (the legacy pinned
palette rules stay unchanged, burgundy `#8b071c` remains only on the Create
account button).

## Slideshow pause/play (DX-14, task 4.5)

Cards with 2+ valid images (max 4) render:

```html
<button type="button" class="card-slide-toggle" data-discover-slideshow-toggle
        aria-label="Pause slideshow" aria-pressed="false">
  <span class="slide-toggle-icon" aria-hidden="true"></span>
</button>
```

- Icon is CSS-drawn (two bars for pause, `clip-path` triangle for play/next);
  no glyph/emoji and no new icon registry entry.
- Normal motion: autoplay only when `!reducedMotion`, not user-paused, not
  hovered, no focus inside the card, no touch pause and the tab is visible.
  Pause on `mouseenter`, `focusin`, `visibilitychange` (hidden tab) and on
  touch (`touchstart` advances one slide, then auto-resumes after
  `SLIDE_RESUME` ms). Resume on `mouseleave`/`focusout`/tab return unless the
  reader paused via the control.
- Clicking the control toggles `userPaused`, updates `aria-pressed`
  (`true` = paused) and `aria-label` (`Pause slideshow` ↔ `Play slideshow`).
  It calls `preventDefault`/`stopPropagation` and is not inside the anchor;
  touch on the control does not also advance a slide.
- Reduced motion: never autoplays; the control becomes `Next slide`
  (`data-slide-manual="true"`, `aria-pressed="false"`) and advances one slide
  per activation. Touch still advances once.
- Dots remain decorative (`aria-hidden="true"`) inside the same media layer.

## Accessibility, motion and contrast (DX-13/DX-14, task 4.6)

- **Focus-visible**: stretched link focus draws a double ink/white ring on
  the stretched pseudo-element (`.card h3 a:focus-visible::after`), visible
  on dark image cards and light list cards; `.card:focus` shows an ink
  outline for programmatic focus (Load-more hook, `tabindex="-1"`);
  `.card-slide-toggle:focus-visible` uses a 2px ink outline + white ring.
- **Tap targets**: `.card-slide-toggle` is 40px on desktop and 44×44px at
  ≤760px (list rows ≤767px also 44×44px). The view toggle/chips/pickers are
  owned by Agent 1/2 and keep their 44–48px targets.
- **Accessible names**: the only icon-only card control is the slideshow
  toggle (`aria-label` switches Pause/Play/Next); decorative icons/dots are
  `aria-hidden="true"`.
- **Reveal and contrast (measurable)**: `.js .rv` keeps **text opacity at 1**
  and animates `transform` only
  (`.js .rv{opacity:1;transform:translateY(28px);transition:transform .9s …}`);
  the pinned legacy rule remains earlier in the stylesheet for the pre-split
  CSS contract, followed by this override and then the
  `prefers-reduced-motion:reduce` block (no transition/transform). Text
  contrast therefore stays constant at timestamps 0/100/300/600 ms and
  settled; images/shadows may still transition. `script/reveal.ts` uses
  `IntersectionObserver` (`threshold: 0.12`) with a 90 ms stagger
  (`(i % 3) * 90`), binds newly appended cards after Load more, reveals
  immediately under reduced motion or when IntersectionObserver is absent,
  and never touches opacity.
- **No horizontal overflow**: card grid 3/1 columns, list 220px + text and
  ≤767px stack; list toggle/meta wrap; long titles/excerpts/facet labels
  use `overflow-wrap:break-word`/`min-width:0`.

## Visual baselines and evidence (task 4.7 — Chromium/WebKit done, Firefox pending)

Agent 4 owns `tools/e2e-discover.mjs` and `tools/discover-e2e/**`; this lane
does not edit the rig. Task 4.7 baselines/evidence screenshots must be
recorded later via Agent 4's rig on Chromium, Firefox and WebKit at
1440×900, 820×1180, 390×844 and 360×800. Baseline states to capture for
cards/a11y:

1. **Grid, no featured item** — uniform 3-column rows (desktop/tablet), 1
   column at 390/360; no Featured badge or span-2 card.
2. **Grid, featured item** — `item.featured: true` card spans 2 columns,
   badge/tag suffix present; other cards normal.
3. **Grid compact metadata** — item with all 5 facets shows first two facet
   chips; item missing period/reading time/cover shows text-only card and no
   placeholders; shared item shows `Shared with you · <sharer>`; dated item
   shows en-GB `<time>`.
4. **List, metadata-dense** — 220px image column + text on desktop/tablet,
   stacked image band ≤767px; all facets visible with kind labels; author,
   reading time, date present; shared label; featured list row same width as
   others.
5. **Slideshow** — multi-image card playing vs user-paused (`aria-pressed`
   true, Play label/icon), hover/focus paused, reduced-motion (`Next slide`
   manual control, no autoplay).
6. **Focus states** — keyboard focus on card title link (dark grid image card
   and white list card), pause toggle, view toggle; visible double ring.
7. **Reveal timestamps** — 0/100/300/600 ms and settled: text opacity 1,
   contrast ≥4.5:1 normal / ≥3:1 large; reduced motion settled immediately.
8. **Overflow** — 1440/820/390/360 grid and list with shared/long metadata:
   `scrollWidth <= innerWidth`.

Baselines for Chromium and WebKit (7 states × 4 viewports) are committed
under `docs/evidence/discover-v2/baselines/` and compare clean on a repeat
run. Firefox baseline capture remains open (browser launch fails in the
current environment: `Could not find profile folder`).

## Tests and commands

- `node tools/hash-guest-script.mjs` — recompute `GUEST_SCRIPT_HASH` after
  script module edits (hash line committed in `src/community/guest-script.ts`).
- `./node_modules/.bin/tsc --noEmit`
- `./node_modules/.bin/vitest run src`
- `./node_modules/.bin/tsc -p tsconfig.json`

Test names in this lane:

`src/community/cards.test.ts`
- `card featured flag — item.featured === true only (DX-10)` (index 0 never
  featured; true/false at any index; uniform grid; `guestCardTag` semantics)
- `stretched-link card — one title anchor covers the whole card (DX-10)`
  (single anchor/data hooks/CSS pseudo-element/grid-list parity/focus hooks)
- `card metadata — real API fields only, canonical facet order (DX-11)`
  (canonical facets, omission, en-GB `<time>`, author/reading, shared label,
  text-only, escaping)
- `slideshow pause/play control — 2+ images only (DX-14)` (button markup,
  omission for 1 image, 2–4 images, CSS layer/target/focus/icon)
- `grid/list metadata density and transform-only reveal CSS`

`src/community/cards-script.test.ts`
- `runtime cardNode — item.featured === true, never index 0`
- `runtime cardNode — stretched link and real metadata`
- `runtime cardNode — slideshow pause/play control`
- `slideshow and reveal script contracts`
- `cards/slideshow/reveal modules are DOM-API-only and hygiene-clean`

Existing tests kept passing unchanged: `guest-script.test.ts` (hash, hygiene,
timers, cardTagText parity, overlay hooks) and `design-adapter.test.ts`
(icon lookup, colour-literal scan). `guest.test.ts` and `discover.test.ts`
are owned by Agent 1 and still contain pre-Wave-1 card assertions (index-0
featured, anchor without `data-discover-card-link`, article regex without
data attributes); those updates belong to Agent 1 and are reported in the
lane handoff rather than edited here.

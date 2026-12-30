# Admin mockup v26 inventory

Source: `docs/admin-mockup-v26.html` (mockup v26, 1243 lines, inline `<style>`
lines 7–585 and inline `<script>` lines 855–1241).

Authority (design §1): OpenSpec governs behaviour, roles, data, API and
acceptance; this mockup governs visuals, layout and motion where accessible
behaviour does not require adjustment. Every row below is classified
**visual** (presentation only), **product** (must be implemented against the
frozen contract v1) or **simulation** (mockup script mutates sample DOM —
never accepted as a persisted product operation, spec delta
"Mockup inventory distinguishes authority").

**Method / evidence.** Counts come from a complete static parse of the HTML
body plus every JS string template and dynamic attribute assignment in the
file (77 `data-tip="` attributes in source = 42 static body instances + 35
template slots; plus the chips `dataset.tip` formula). A headless browser
render (Playwright) was **not approved in this session**, so the 1440/700/390/
360 rows below are derived from the media-query cascade rather than from
screenshots; screenshot capture remains open evidence for task 1.1/6.4.

Attribute note: the mockup's tooltip attribute is `data-tip`; the platform
shell (task 2.1) implements the same pattern as `data-tooltip` + CSS
`::after` on hover/`focus-visible`, per the task contract.

---

## 1. Screens and views

Six views live in one document (`.view` / `.view.on` toggle, line 52) plus
shared chrome. Nav (`#adminNav`, lines 603–610) switches them.

| View id | Section | Head (eyebrow · h1 · sub) | Toolbar / primary control |
| --- | --- | --- | --- |
| `view-overview` | Overview | Admin · Overview · "Everything at a glance." | none (stat tiles are the controls) |
| `view-review` | Review queue | Admin · Review queue · Waiting for you | `rq-progress` widget (0 of 3 done + bar) |
| `view-wills` | Wills | Admin · Wills | search + 4 chips + "Add a will" |
| `view-maps` | Maps | Admin · Maps | search + 3 chips + "Add a map" |
| `view-blog` | Blog | Admin · Blog | search + 3 chips (no add button) |
| `view-access` | Admin access | Admin · Access | invite row (email + role + Send invite) |

Shared chrome outside the views: sidebar (lines 591–616), mobile topbar
(621–625), scrim (617), add/edit drawer (819–838), delete/revoke modal
(841–851), toast (853).

---

## 2. Elements and controls per view

### 2.1 Sidebar / global chrome (visual + product navigation)

| Element | Count | Notes | Class |
| --- | --- | --- | --- |
| Wrap (collapse) button `#wrapBtn` | 1 | 36px circle; `display:none`-equivalent while collapsed (v23 hides via `width:0;opacity:0;visibility:hidden`); **no tooltip** | visual |
| Base nav links (Discover, My research, Write) | 3 | href `#` in mockup (simulation); product keeps `/community`, `/wall`, `/editor` | product (destinations) |
| Admin nav links (`#adminNav`) | 6 | Overview, Review queue (+badge), Wills, Maps, Blog, Admin access | product (destinations) |
| `side-label` "Admin" | 1 | uppercase group label; hidden while collapsed (v23) | visual |
| Review badge `#reviewBadge` | 1 | count "3", updated by review script | simulation (count) / visual (pill) |
| Profile row button | 1 | avatar + "Michael" + "Admin" meta + chevron; opens nothing in mockup (no menu markup) | visual; product = existing account menu unchanged |
| Burger `#burger` (topbar) | 1 | mobile only; tooltip "Open menu"; opens `.sidebar.open` + scrim | visual + product (drawer behaviour exists in shell) |
| Scrim `#scrim` | 1 | mobile drawer overlay | visual |
| Topbar title `b` + avatar | 1 + 1 | mobile only, brand-free row | visual |

### 2.2 Overview (`view-overview`)

| Element | Count | Sample content | Class |
| --- | --- | --- | --- |
| eyebrow / h1 / sub | 1 each | — | visual |
| `ov-stat` tiles | 4 | Wills 15, Maps 9, Articles 10 (plain divs), "Waiting for you 3" (**button** `data-goto="review"`) | numbers = simulation; product = `GET /api/admin/overview` counts with null/unavailable |
| `ov-auto` strip | 1 | `muse-state` (pulsing dot, "Muse is working / Auto-publish") | Muse state = simulation; product = `GET /api/admin/muse-activity` WORKING/IDLE/UNKNOWN |
| `switch` role="switch" aria-checked | 3 | Auto-publish Blog / Wills / Maps, all `true` | toggle UI = visual/product component; persisted state = product `PUT /api/admin/auto-publish` (server policy, switches stay OFF); mockup flip + toast = simulation |
| "Needs your attention" panel | 1 | `ov-count` badge "3" | count = simulation; product = overview waiting count |
| `ov-item` rows | 3 | icon + title + line + "Review" button (`data-goto="review"`) | rows = simulation data; navigation = product |
| "Recent activity" panel | 1 | — | visual |
| `ov-act` rows | 4 | Muse/You actors with `<time>` | simulation; product = `GET /api/admin/activity` |

### 2.3 Review queue (`view-review`)

| Element | Count | Notes | Class |
| --- | --- | --- | --- |
| `rq-progress` | 1 | "0 of 3 done" + `rq-bar` fill | simulation; product = queue totals from `GET /api/admin/review` |
| `review-card` | 3 | grid 44px / 1fr / 168px; `rq-num`, `rq-tag` (Will/Privacy), `h3` question, `rq-why`, `rq-suggest` (Muse suggestion), `rq-ev` evidence line | questions/evidence = simulation (sample `REVIEW` array); card layout = visual; product = `HeldItem` DTO (question/reason/suggestion/evidence) |
| Action buttons per card | 3 (9 total) | Approve (black), Edit first (soft), Reject (ghost) | buttons = product controls; card removal, badge/stat/progress mutation, toasts = simulation; product = approve/reject endpoints with `If-Match`, "Edit first" opens editor without deciding |
| Empty state `#reviewEmpty` | 1 | hidden until queue empty | visual + product (truthful empty) |

### 2.4 Wills (`view-wills`)

| Element | Count | Notes | Class |
| --- | --- | --- | --- |
| "Add a will" button | 1 | opens drawer kind `will` | product control (drawer content product later; open/close visual) |
| search input (in `.search` label) | 1 | placeholder "Search surname, parish, reference…" | product = `?q=` server query; mockup filters DOM = simulation |
| filter chips | 4 | All / Published / Draft / Needs review (`.chip.on` = All) | product = `?status=`; DOM filter = simulation |
| rows `#willsRows .row` | 7 | thumb icon, title, meta (+`.ref` monospace ref), status pill, 3 icon buttons | data = simulation (sample `WILLS`); row layout = visual; product = `CatalogueRecord` list |
| row icon buttons per row | 3 (21 total) | Edit (pen), Publish toggle (eye/eyeOff), Delete (danger trash) + aria-labels | controls = product; pill swap, row removal, toasts = simulation; product = PATCH/publish/DELETE with `If-Match`, soft delete |
| status pills | 7 | `pill-pub` / `pill-draft` / `pill-review` | visual; values map to product status enum |
| empty state | 1 | "No wills match…" | visual + product |

### 2.5 Maps (`view-maps`)

Same structure as Wills: Add a map (1), search (1), chips (3: All/Published/
Draft), rows (3, 9 icon buttons), pills (3), empty state (1). Sample `MAPS`
array = simulation; product = maps catalogue contract (same `CatalogueRecord`).

### 2.6 Blog (`view-blog`)

No add button. search (1), chips (3: All/Published/Unpublished), rows (7,
21 icon buttons), pills (7), empty (1). Sample `BLOG` array = simulation.
Edit opens drawer kind `blog`: title textarea, summary textarea, category
input, Featured `switch`, 2 `thumb-slot` cards with "Change" buttons and a
turn-taking hint — all simulation in mockup; product = six-field working copy
(`PATCH` workingVersion), featured, two distinct thumbnails per contract v1.

### 2.7 Admin access (`view-access`)

| Element | Count | Notes | Class |
| --- | --- | --- | --- |
| `access-grid` | 1 | 1fr / 1.25fr panels, compact paddings (lines 298–318) | visual |
| Person rows `data-person` | 3 | Michael (self, Admin pill-pub, 1 edit button), Helper (Admin, edit+revoke), Muse (Editor, edit+revoke) — `data-name/email/role/self` | rows = simulation; product = `Grant` DTO, roles ADMIN/EDITOR only; Muse = `actorKind:MUSE` row |
| `row-main` role explanations (tooltips) | 3 | Admin/Editor capability text | product copy source; text content product, mechanism visual |
| Invite form | 1 email input + 1 role select (Admin/Editor) + 1 "Send invite" button + hint | product = `POST /api/admin/invites` (72h single-use link); mockup append + toast = simulation |
| `#pendingInvites` rows | 0 at load, +1 per send (with Revoke button) | simulation; product = invite list + `DELETE /api/admin/invites/{id}` |
| `#noInvites` hint | 1 | "No pending invites." | visual + product empty state |
| Person drawer (kind `person`) | 3 fields (name, email, role) + hint; Save-draft hidden; button relabelled "Save changes" | product = `PATCH /api/admin/grants/{id}`; DOM write-back = simulation |
| Revoke flow | modal retitled "Revoke access for X?", delete button becomes "Revoke access" + tip mutation | product = grant revoke (member account remains); mockup row removal = simulation |

Note: CSS defines `.role-grid` (3 role explainer panels, lines 313–317) but
**no markup uses it** — unused style, no rendered instance.

### 2.8 Overlays

| Element | Count | Notes | Class |
| --- | --- | --- | --- |
| Drawer `#drawer` + `#drawerScrim` | 1 + 1 | right side, `min(400px,100vw)` compact (100vw on mobile); head/title/close, hint, drop zone, `#drawerFields`, foot Save draft + Publish | drawer shell = shared product component (spec: accessible drawer); sample values/prefill/toasts = simulation |
| Drawer field templates | will 10, map 9, blog 6, person 3 | each `.field` carries `data-tip`; two-column `field-row` (incl `wide-left`); download-rights selects | product form shape per `WillFields`/`MapFields`/ArticleAdmin; mockup prefill (Thomas Robson, Ogilby map, Gazette summary) = simulation |
| Drop zone | 1 | "JPG, PNG, PDF, DOCX" matches upload allow-list | visual + product (upload limits 25/100 MiB contract) |
| Modal `#modalScrim .modal` | 1 | `role="alertdialog"`, trash icon, Keep it / Delete; text/title/tip mutated for revoke | shared product dialog; deletion semantics product (soft delete/tombstone) |
| Toast `#toast` | 1 | fixed bottom-centre pill, 3200 ms auto-hide (`setTimeout`) | shared product component; every message = simulation |
| `seg` segmented control, `.evidence`, `.frow`, `.muse-strip`, `.stats/.stat`, `.grid2`, `.attn`, `.activity` | 0 | CSS/JS references exist (lines 70–109, 146, 201–204, 1212) but no matching markup renders | dead style/handler — no instance to inventory |

---

## 3. Tooltip inventory (rendered instances)

Mechanism: `[data-tip]` + `::after { content: attr(data-tip) }` on
`:hover`, `:focus-visible`, `:focus-within`, `.tip-on` (lines 190–200),
placement overrides for sidebar (right), fields, row-actions, drawer/modal,
right-edge controls (lines 292–295) and collapsed rail (lines 465–467).

### 3.1 Counts

| State / region | Instances | Derivation |
| --- | --- | --- |
| Static body markup | 42 | 11 chrome (3 base nav + 6 admin nav + profile + burger) + 8 overview + 1 review progress + 2 wills + 2 maps + 1 blog + 11 access + 4 drawer + 2 modal |
| Filter chips (JS assigns `dataset.tip` at load) | 10 | wills 4 + maps 3 + blog 3 |
| Row action buttons (rendered per row) | 51 | 17 rows (7 wills + 3 maps + 7 blog) × 3 (edit / toggle / delete) |
| Review card action buttons | 9 | 3 cards × 3 (Approve / Edit first / Reject) |
| **Total in DOM at initial load** | **112** | 42 + 10 + 51 + 9 (all views exist in DOM; inactive views are `display:none`) |
| Visible while a given view is active (incl. 11 chrome) | Overview 19 · Review 21 · Wills 38 · Maps 25 · Blog 36 · Access 22 | chrome + that view's instances |
| Drawer fields (only while drawer open) | will 10 / map 9 / blog 6 / person 3 | replaces drawer's 0 field tips per kind (4 static drawer tips remain) |
| Pending-invite row (only after Send invite) | +1 | "Cancel this invite" |
| **Maximum fully-populated state** | **123** | 112 + 1 invite + 10 will fields (largest form) |
| Distinct tooltip sources in file | 78 | 77 `data-tip="…"` attributes (42 static + 35 template slots) + 1 chip formula (`'Show everything'` / `'Show only: <label>'`) |

Dynamic re-assignments (do not add instances, they rewrite text): modal
delete ⇄ revoke tip (995/1086), drawer publish tip (1163), toggle tip
eye/eyeOff (1077/935), person `row-main` role tip (1230).

The prior "75" figure is not used; numbers above are counted instances.

### 3.2 Classification

- **Product** (mechanism + copy): all 78 tooltip sources — the spec requires
  shared tooltips operable by keyboard and pointer. Copy is generic ("Delete
  permanently", "Add a will by hand", role explanations), not sample data.
- **Simulation**: none of the tooltip texts depend on sample rows; however
  the *targets* they explain on list rows are simulation data (the button
  exists only because the sample row was rendered).
- Mockup-only nuance: tooltips also trigger on `:focus-within` and a
  `.tip-on` class the script never sets; the platform implements
  hover + `:focus-visible` per task 2.1.
- The wrap/collapse button deliberately carries **no** `data-tip` (aria-label
  only), matching task 2.1 ("wrap button must NOT get tooltip").
- Collapsed rail additionally shows a native `title` tooltip set by the
  platform shell script; task 2.1 requires the CSS tooltip to exist everywhere
  beyond that collapsed-title mechanism ("not only collapsed title"), which
  the platform ships as `data-tooltip` + CSS on every nav link at all widths.

---

## 4. Effects and motion

| # | Selector / trigger | Motion | Source line(s) | Class |
| --- | --- | --- | --- | --- |
| 1 | `.sidebar` (base, <761px) | `transform, width .28s ease` | 25 | visual (overridden ≥761 by #3) |
| 2 | `.main` (≥761) | `margin-left .28s ease` | 454 | visual (superseded by #4) |
| 3 | `.sidebar` ≥761 (v23) | `transform, width, padding .5s cubic-bezier(.22,1,.36,1)`, `overflow:hidden` | 552–553 | visual — **task 2.1 pins this exact curve/duration on the platform sidebar** |
| 4 | `.main`, `.nav a`, `.side-label`, `.profile-row`, `.wrap-btn` width ≥761 (v23) | `.5s cubic-bezier(.22,1,.36,1)` companions; `.nav-lbl` fade-in `opacity/transform .35s ease .14s`, fade-out `.15s` when collapsed; badge `.25s`; meta/chev `.35s .14s`; wrap-btn `opacity/visibility .2s` | 554–570 | visual |
| 5 | `body.sb-collapsed` rail (v25) | geometry only (52×56 cells, absolute labels), no extra motion | 574–584 | visual |
| 6 | `.muse-strip .dot::after`, `.muse-state .dot::after` | `pulse` keyframes, 2.2s ease-out infinite (scale .6→1.25, fade) | 73–75, 473–474 | visual; product must NOT fake a heartbeat (spec: unknown → no working indicator) |
| 7 | `.switch` / `::before` | `left, background .2s` | 80–82 | visual |
| 8 | `.btn` | `transform .12s ease` (active `scale(.97)`), `background .15s` | 58–59 | visual |
| 9 | `.drawer-scrim` | `opacity .25s` | 166 | visual |
| 10 | `.drawer` | `transform .32s cubic-bezier(.32,.72,.24,1)` slide-in | 169 | visual |
| 11 | `.toast` | `transform .3s` (80px → 0) | 218–221 | visual |
| 12 | `.rq-bar i` | `width .35s` progress fill | 367 | visual |
| 13 | `[data-tip]::after` | `opacity .16s` | 194 | visual (product component) |
| 14 | `.field input/select/textarea` | `border-color .15s` + focus ring `0 0 0 3px rgba(139,7,28,.10)` | 184–189 | visual |
| 15 | `.topbar` / `.scrim` | `backdrop-filter blur(14px/3px)`, scrim `opacity .25s` | 165, 234–236, 393 | visual |
| 16 | `window.scrollTo({top:0})` on view switch | instant | 960 | simulation |
| 17 | toast auto-hide `setTimeout(3200)` | — | 1033 | simulation |
| — | `prefers-reduced-motion` | **absent in mockup** | — | gap: platform shell already ships `transition-duration: 0.01ms !important` and must keep it (task 2.1) |

---

## 5. Responsive states (1440 / 700 / 390 / 360)

Breakpoints in source: 1020 (tablet), 980 (overview/access grids), 820
(review-card), 760/761 (mobile ⇄ desktop sidebar), 560 (invite row, ov-auto).

| Aspect | 1440 (desktop) | 700 (mobile, >560) | 390 (mobile ≤560) | 360 (mobile ≤560) |
| --- | --- | --- | --- | --- |
| Frame | flex row, sidebar `fixed` 264px + main `margin-left:264`, padding 34/40/72, wrap 1060 | `.app` block, sidebar off-canvas `translateX(-105%)` `min(300px,85vw)` + scrim, main margin 0, padding 0/16/56 | same as 700 | same as 700 |
| Topbar | hidden (`display:none`) | sticky, blur, burger 40px circle + title 18px + avatar 36px | same | same |
| Sidebar collapse (≥761 rules) | active: wrap-btn hidden, 76px rail, v23 `.5s cubic-bezier(.22,1,.36,1)` width/padding motion, v25 even 52×56 icon cells, tooltips fly out `left:100%+12px` | not applicable | not applicable | not applicable |
| Headline / body type | `h1 clamp(30px,4vw,42px)` (≈42 at 1440), body 16 | `h1 26px`, body 15, sub 14 | same as 700 | same as 700 |
| Overview stats | `.ov-stats` 4 cols `minmax(0,1fr)`, tile padding 18 | 2 cols (≤980 rule, gap 10), tile padding 14, `b` 28px; `.ov-head` stacked; `.ov-auto` column with 3-col toggle grid, switches 40×24 | same as 700 (tiles ≈171px wide) | same as 700 (tiles ≈157px wide) |
| Overview grid | `.ov-grid` 1.15fr/1fr | 1 col (≤980) | same | same |
| Review card | 3-col grid `44px 1fr 168px`, actions vertical column | 2-col `38px 1fr` (≤820), actions full-width row, buttons flex:1 13px nowrap | same as 700 | same as 700 |
| Review head | row, `rq-progress` min-width 210 | stacked, progress full width | same | same |
| List rows | flex row, thumb 56, pill inline, actions right | grid `40px minmax(0,1fr)`, thumb 40, pill height 28, actions `margin-top:-28` justify-end, icon buttons 28px, ref 11.5px | same as 700 | same as 700 |
| Toolbar / search / chips | search flex, max-width 420, height 50→compact 10/14 pad; chips inline | search `flex:1 1 100%` height 42, chips full width; chip 6/11 12px | same as 700 | same as 700 |
| Buttons | `.btn` 9/16 14.5px (compact block) | `.btn` 7/12 13px, min-height 32, `max-width:100%`, nowrap; pill min-h 32 | same as 700 | same as 700 |
| Access | grid 1fr/1.25fr (≤980 → 1 col); invite row flex row (email 1.7 / select 1 / button) | 1 col panels, person rows grid `36px 1fr auto`; invite row still a **row** (560 rule not reached at 700) | invite row **wraps**, email field `flex:1 1 100%` (≤560) | same as 390 |
| Drawer | right side `min(400px,100vw)`, slide `.32s` | `width:100vw`, padding 16, foot 12/16 | same | same |
| Modal / toast | modal ≤420 centred; toast bottom pill max-width 92vw | modal `calc(100vw-32px)`, toast `calc(100vw-32px)` | same (modal 358 / 328 wide) | same |
| Tooltips | max-width `min(230px,78vw)` = 230; sidebar variant opens rightwards | same cap (78vw = 546 → capped 230); right-edge variants open leftwards | 230 (78vw = 304 → 230) | 230 (78vw = 281 → 230) |
| Horizontal overflow guards | `html,body{overflow-x:hidden}` (282), `min-width:0` on fields/grid children, tooltip `max-width` caps, `.drawer-body{overflow-x:hidden}` | `+ html,body overflow-x:clip`, `.app/.main/.wrap max-width:100%`, grid `minmax(0,…)` everywhere, toast/modal width caps | same | same |

Overflow conclusion: the cascade carries explicit guards at every width
(`overflow-x` hidden/clip, `min-width:0`, `minmax(0,…)`, `max-width` caps);
no rule in the file requires horizontal scrolling at 1440/700/390/360 —
pending screenshot confirmation (see Method).

---

## 6. Simulation-only vs product — summary

**Simulation (mockup script only, never accepted as product behaviour):**
`WILLS`/`MAPS`/`BLOG`/`REVIEW` sample arrays and everything rendered from
them; DOM search/filter chips; publish-toggle pill/icon swap; delete → row
removal; review approve/reject → card removal + badge/stat/progress edits;
invite append/revoke rows; three auto-publish switch flips; drawer
save/publish → close + toast; person edit write-back; featured flip;
thumbnail A/B/C rotation; toast messages and 3200ms timer; SPA `show()`
view switching (product uses real routes); all `href="#"`; `window.scrollTo`.

**Product (contract v1 / OpenSpec):** nav destinations incl. `/admin`;
authoritative overview counts with null → "unavailable"; Muse
WORKING/IDLE/UNKNOWN from a real 5-minute-fresh activity event (never a fake
pulse when unknown); server-side auto-publish policy (switches OFF);
review decisions with `If-Match`/idempotency and no false APPROVED; soft
delete/tombstone; grants/invites with ADMIN/EDITOR-only roles and Muse row;
`WillFields`/`MapFields`/six-field ArticleAdmin drawer shapes; upload
allow-list (JPG/PNG/PDF/DOCX, 25 MiB/100 MiB); accessible shared tooltip,
drawer, dialog, switch and toast components (keyboard + pointer, viewport
containment, reduced motion).

**Visual (mockup governs):** every layout, colour, type, spacing, pill,
grid, breakpoint and motion value catalogued in §4–§5, adjusted only where
accessible behaviour requires (design §1, risk "Literal pixel matching
harming focus or reduced-motion behaviour").

---

## 7. Evidence gaps / follow-ups

1. Screenshots at 1440/700/390/360 not captured in this session (headless
   browser launch not approved) — static cascade analysis above; capture
   remains for task 1.1 verification and task 6.4 comparison.
2. Dead CSS (`.muse-strip`, `.stats`, `.grid2`, `.attn`, `.activity`,
   `.seg`, `.evidence`, `.frow`, `.role-grid`, `.review-card .top/.why`,
   `.review-actions`) has no rendered instance — do not implement.
3. Mockup has no `prefers-reduced-motion` block; platform shell keeps its
   existing override (task 2.1 requirement).
4. Tooltip attribute differs by design: `data-tip` (mockup) →
   `data-tooltip` (platform shell), placement/behaviour mirrored.

# connect-v50-shell-and-navigation — proposal

Status: planned for implementation on feature branch
`feat/connect-v50-shell-and-navigation` of `essexfr-platform` (main baseline
`313f043`). Platform repository only — no migration, no `editorial-studio`
change, no data API, no production/DNS change.

## Why

The approved v50 plan (`~/Developer/v50-openspec-design-2026-12-26/openspec-plan.md`)
makes `connect-v50-shell-and-navigation` the first Phase 2 change. The v50
research-social mockup (`research-social-platform-v50.html`) defines the
community shell the later changes build inside: a frosted pill menubar with
Collections and Mysteries mega panels, a community sidebar, a Discover hero,
and reusable toast/menu components. Phase 1 shipped the owner wall, blog and
design system with a different menubar/footer and no community route,
dashboard or sidebar.

Michael's latest decision (in the V50-01 brief) supersedes the earlier
"copy the static-page header/footer" request: **header and footer are the v50
shell**, and ONE shared shell component is used by every platform route so no
second shell remains.

## What changes

- Feature flag `V50_SHELL` (`src/env.ts`, `wrangler.preview.jsonc` `vars`,
  default `"on"` in preview). Flag off renders `/`, `/design-system`, `/blog*`
  and `/wall*` byte-identically to Phase 1 and leaves `/community*` a JSON 404.
- New `src/shell/` module: navigation model (`nav.ts`), the single shared shell
  renderer (`shell.ts`), shell stylesheet (`shell-css.ts`), inline behaviour
  script (`shell-script.ts`), accessible toast/menu markup helpers
  (`overlays.ts`), and the frozen Phase 1 rollback renderer (`legacy.ts`).
- New `/community` route (Discover shell: hero, live-surface links only) and a
  `/community/*` routing foundation whose later destinations are declared in
  the nav model as hidden until their change ships.
- Menubar pill (Home / Collections ▾ / Learning / Mysteries ▾ / Community),
  frost-blur mega panels with real, curl- and source-verified destinations;
  sidebar (brand, Discover, My research, Write / Editor, profile chip from the
  real session); v50 footer; mobile burger listing every live destination.
- Toast component (single `role="status"` polite live region) and accessible
  dropdown menu component (`role="menu"`, roving focus), both demonstrated on
  `/design-system`; mega panels and the mobile burger share the script's
  keyboard/focus/outside-click controller.
- Old `renderMenubar` / `renderFooter` / `MENU_SCRIPT` in `src/design/` are
  replaced by the shell module; `src/design/components.ts` keeps the design
  primitives (`designCss`, buttons, chips, cards, breadcrumb, escaping).
- CSP script hash updated to the hash of the one inline shell script; CSP also
  applied to `/`, `/design-system` and `/community`, which previously had none.
- Tests: unit/static (link/route snapshot, verified-URL allowlist, no-mock grep,
  component/a11y markup, script hash, flag rollback byte-equality against
  golden Phase 1 outputs captured from `313f043`).

## Scope (43 inventory rows — exactly V50-01)

CH-01…CH-12 (CH-13 role label belongs to V50-03 and is excluded),
NAV-01…NAV-21, DSC-01, DSC-02, GLB-01…GLB-08. Every ID has a disposition in
`specs/v50-community-shell/spec.md` §Disposition checklist.

## Non-goals

- No V50-02, V50-03, V50-04, V50-06, V50-08, V50-10, V50-11 or V50-12 work:
  no search/filter/sort/feed/cards, no Find partners, no Research rooms, no
  Bookmarks/Notes/Activity, no Settings, no notifications bell/badge/popover,
  no editor.
- No invented pages or anchors for Maps, Wills, Core Parishes or Ring Project:
  every external href is either an `essexfr.org` URL already linked by the live
  static site (`static-page` source) with an anchor that exists in the live
  page source, or it is not wired.
- No new dependencies, no lockfile change, no workflow/CI change, no
  branch-protection or repo-setting change, no new secret, no Worker dashboard
  change, no production route/DNS, no database/Neon change, no editorial-studio
  change, no paid service.
- No mock persons, counts, notifications, stats or seed arrays; no hash router;
  no count-up/parallax/reveal/bell-timer/hint-rotation scripts.

## Rollback

Set the Worker var `V50_SHELL=off` (preview config var or dashboard var) and
redeploy: `/`, `/design-system`, `/blog*` and `/wall*` render exactly as Phase 1
(`313f043`), `/community*` returns the Phase 1 JSON 404. No data migration,
nothing to undo in a database. The Phase 1 renderer is kept frozen in
`src/shell/legacy.ts` for this path only and is covered by golden-byte tests.

## Evidence

`~/Developer/v50-01-2026-12-26/EVIDENCE-PACKET.md` and stage log
`~/Developer/v50-01-2026-12-26/progress-v50-01.md`.

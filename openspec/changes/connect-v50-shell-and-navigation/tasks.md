# connect-v50-shell-and-navigation — tasks

Traceability: Task → Requirement (spec) → Test → Evidence. Status is updated as
work completes; evidence paths are in `~/Developer/v50-01-2026-12-26/`.

## 1. Foundation

- [ ] T1.1 Verify remote main of `essexfr-platform` and `editorial-studio` against the Phase 1 packet; clone; create feature branch → R1 · drift check · `progress-v50-01.md` stage log (done: platform `313f043`, editorial-studio `b60ce90`, no drift).
- [ ] T1.2 Capture Phase 1 golden outputs from `313f043` into `tests/fixtures/phase1-golden.json` (19 route variants) → R8 · `src/shell/rollback.test.ts` · fixture file + packet §golden.
- [ ] T1.3 Verify external destinations and anchors (static-page main `9095a6f` source + curl) and record 404 stale links → R2 · `src/shell/nav.test.ts` allowlist · `evidence/external-links/` + packet §external links.

## 2. Shell module

- [ ] T2.1 `src/shell/nav.ts`: menubar items, mega panels, footer links, sidebar slots (hidden flags), community routes → R2, R3, R4, R11 · `src/shell/nav.test.ts` · test log.
- [ ] T2.2 `src/shell/shell-css.ts`: v50 layout (pill, frosted mega panel + scrim, sidebar, footer, toast, dropdown, mobile menu), tokens only, no borders, reduced motion → R6, R7, R10 · `src/shell/shell.test.ts` CSS hygiene · axe + reduced-motion shots.
- [ ] T2.3 `src/shell/overlays.ts`: toast region + dropdown menu markup + pure reducers → R5 · `src/shell/overlays.test.ts` · Playwright a11y log.
- [ ] T2.4 `src/shell/shell-script.ts` + `src/shell/script-hash.ts`: burger, mega disclosure, dropdown menu, toast; CSP hash constant → R5, R6, R7, R9 · `src/shell/script.test.ts` · CSP header capture + Playwright keyboard log.
- [ ] T2.5 `src/shell/shell.ts`: `renderShellPage`, `shellEnabled`, menubar/mega/sidebar/footer/mobile markup → R1, R2, R3, R6, R10 · `src/shell/shell.test.ts` · rendered snapshots.
- [ ] T2.6 `src/shell/legacy.ts`: frozen Phase 1 document stack (full `designCss()` bytes, menubar, footer, menu script, CSP hash, `renderLegacyDocument`) for `V50_SHELL=off` → R8 · `src/shell/rollback.test.ts` · golden comparison log.

## 3. Routes and pages

- [ ] T3.1 `src/design/components.ts`: delete `NAV_ITEMS`, `renderMenubar`, `renderFooter`, footer constants and menubar/footer CSS; keep design primitives → R1 · `src/design/components.test.ts` updated · commit diff.
- [ ] T3.2 `src/design/render.ts`: showcase composes `renderShellPage`; add sample toast triggers and dropdown menu sample → R1, R5 · `src/design/render.test.ts` · desktop shot of `/design-system` samples.
- [ ] T3.3 `src/blog/pages.ts` + `src/wall/pages.ts`: compose through the shell, flag-aware; `gateSession` returns the checked owner and every authenticated wall renderer (wall, new draft, detail, import, not-found) passes it to the sidebar profile chip; login/setup/deny stay public context → R1, R3, R8, R9 · `blog.test.ts`, `wall.test.ts`, `publishing.test.ts`, `import.test.ts` · test log.
- [ ] T3.4 `src/community/pages.ts`: `/community` Discover shell + 404 page → R4 · `src/community/community.test.ts` · shots desktop/tablet/mobile.
- [ ] T3.5 `src/app.ts`: `/community*` routing foundation, flag branching, one mode-aware HTML/header helper (v50 CSP on every on-mode HTML response incl. errors; Phase 1 headers when off; legacy showcase keeps no CSP), owner summary for `/community` → R4, R8, R9 · route tests · header captures.
- [ ] T3.6 `src/env.ts` + `wrangler.preview.jsonc`: `V50_SHELL` var (default on in preview) → R8 · config test in `shell.test.ts` · diff.

## 4. Tests and evidence

- [ ] T4.1 Unit/static suite green (`pnpm typecheck`, `pnpm test`, `pnpm build`, wrangler dry-run) → R12 · CI/local logs · `evidence/local-gates.log`.
- [ ] T4.2 No-mock grep over `src/` and built bundle (`dist/`, dry-run output) → R7 · `src/shell/no-mock.test.ts` + bundle grep · `evidence/no-mock-grep.log`.
- [ ] T4.3 Playwright 1440/834/390: `/community`, `/`, `/blog`, `/wall/login`, `/wall` anonymous 302; mega panels open, sidebar, burger open, toast, dropdown, keyboard flow, axe-core 0, reduced motion, console errors, overflow → R5, R6, R12 · `evidence/playwright-report.json` + `evidence/shots/*.png`.
- [ ] T4.4 Independent QA (GLM-5.3-Flash) on exact head SHA; re-QA after fixes → R12 · QA reports in `evidence/qa/`.

## 5. PR and merge

- [ ] T5.1 One PR to `essexfr-platform` main, commits authored Muse AI, CI green (≤ 3 repair iterations) → R12 · PR link + CI run.
- [ ] T5.2 Auto-merge on CI green + QA PASS on head SHA; verify preview deploy and smoke (`/health`, `/community` shell, menubar/mega links, `/blog`, `/wall` anonymous 302, noindex) → R9, R12 · `evidence/preview-smoke.log`.

## 6. 43-ID disposition checklist (V50-01 scope)

V = visible + working; H = hidden until owning change; X = removed mock-only.
The table lists exactly the 43 scoped IDs. CH-13 (role label under name) is **not** in the V50-01 scope and is deliberately absent: it belongs to V50-03 `open-member-identity-and-privacy`.

### Requirement → Scenario → Task → Test → Evidence matrix

| Req | Scenarios (spec.md) | Tasks | Unit/static tests | Playwright / evidence |
|---|---|---|---|---|
| R1 | Every route uses the same shell; Community and wall context gets the sidebar; Home, blog, wall, login, community composition | T2.2, T2.5, T3.1–T3.5 | `shell.test.ts` one-header/footer/script/region, composition matrix | `playwright-report.json` page×viewport, shots |
| R2 | Collections panel links; Mysteries panel links; No placeholder site page is wired; Rendered link inventory | T1.3, T2.1, T2.5 | `nav.test.ts`, `shell.test.ts` link inventory, `community.test.ts` | `evidence/external-links/`, mega-open shots, link click run |
| R3 | Hidden slots emit nothing; Profile chip uses real session data; Anonymous profile chip | T2.1, T2.5, T3.3, T3.5 | `nav.test.ts`, `shell.test.ts`, `community.test.ts`, `wall.test.ts` | sidebar shots anonymous/signed-in |
| R4 | Community page content; Community routing foundation; No hash router | T2.1, T3.4, T3.5 | `community.test.ts`, `script.test.ts` | `/community` shots, deep-link reload |
| R5 | Single toast live region; Toast sample is shown without focus theft; Menu keyboard behaviour | T2.3, T2.4, T3.2 | `overlays.test.ts`, `script.test.ts` | axe 0 violations, toast/menu shots, keyboard run |
| R6 | Mega panel keyboard flow; Outside click closes; Mobile burger lists every live destination; No bell placeholder | T2.2, T2.4, T2.5 | `shell.test.ts` destination parity, `script.test.ts` | mega-open + burger-open shots at 1440/834/390, keyboard run |
| R7 | Forbidden mock content grep; Script hygiene | T2.4, T4.2 | `no-mock.test.ts`, `script.test.ts` | `evidence/no-mock-grep.log` (src + built bundle) |
| R8 | Flag off matches Phase 1 golden outputs; Flag defaults on | T1.2, T2.6, T3.3, T3.5 | `rollback.test.ts` (status/Location/body hash) | local + preview smoke flag-on; flag-off verified locally only (no dashboard change) |
| R9 | Wall gate intact; CSP matches the served script | T2.4, T3.3, T3.5, T5.2 | `shell.test.ts` CSP↔script hash on every HTML status, `wall.test.ts` 302/303, existing blog/media tests | header captures, preview smoke |
| R10 | Token and border hygiene; Icons | T2.2, T2.5 | `shell.test.ts` CSS hygiene, icon scan | axe 0, reduced-motion run, shots |
| R11 | Disposition completeness | T6 checklist (§6 above) | `nav.test.ts` hidden-slot IDs + tasks.md 43-row count | evidence packet disposition summary |
| R12 | Test gate before merge | T4.1–T4.4, T5.1 | full `pnpm test` / typecheck / build / dry-run | Playwright report + shots, QA reports on head SHA |

| ID | Disposition | Where / evidence | Requirement |
|---|---|---|---|
| CH-01 | V — sidebar brand link to `/community` (keyboard focusable) | `shell.ts` sidebar; `shell.test.ts` | R1, R3 |
| CH-02 | V — Discover → `/community`, active state | sidebar; `nav.test.ts` | R3 |
| CH-03 | H — V50-06 (slot `available:false`, red dot dropped) | `nav.ts`; `nav.test.ts` hidden-slot test | R3, R11 |
| CH-04 | V — My research → `/wall` (anonymous 302 → `/wall/login`) | sidebar; `shell.test.ts` | R3, R9 |
| CH-05 | H — V50-12 | `nav.ts` | R3, R11 |
| CH-06 | V — Write / Editor → `/wall/articles/new` (anonymous 303 → `/wall/login`) | sidebar; wall tests | R3, R9 |
| CH-07 | H — V50-08/11 | `nav.ts` | R3, R11 |
| CH-08 | H — V50-11 | `nav.ts` | R3, R11 |
| CH-09 | H — V50-11 | `nav.ts` | R3, R11 |
| CH-10 | V — profile chip: signed-in real name + monogram from `/wall/me`; anonymous Sign in link; no avatar upload/role (V50-03) | `shell.ts`, `app.ts`; `community.test.ts` | R3 |
| CH-11 | H — V50-03 (Settings gear) | `nav.ts` | R3, R11 |
| CH-12 | V — server-side routes `/community` + `/community/*` replace the hash router | `app.ts`; `community.test.ts` | R4 |
| NAV-01 | V — Home pill → `https://essexfr.org/` | `nav.ts`; curl + static source | R2 |
| NAV-02 | V — Collections toggle opens frosted mega panel | `shell.ts`, script | R2, R6 |
| NAV-03 | V — Learning pill → `https://essexfr.org/learning/` | `nav.ts` | R2 |
| NAV-04 | V — Mysteries toggle opens frosted mega panel | `shell.ts`, script | R2, R6 |
| NAV-05 | V — Community pill → `/community`, burgundy active in community context | `shell.ts` | R1, R2 |
| NAV-06 | V — Maps → `https://essexfr.org/maps` | `nav.ts` | R2 |
| NAV-07 | V — Wills → `https://essexfr.org/wills` | `nav.ts` | R2 |
| NAV-08 | V — Parish maps & boundaries → `https://essexfr.org/maps` | `nav.ts` | R2 |
| NAV-09 | V — Probate records & wills → `https://essexfr.org/wills` | `nav.ts` | R2 |
| NAV-10 | V — Learning guides → `https://essexfr.org/learning/` | `nav.ts` | R2 |
| NAV-11 | V — Mysteries (sub-link) → `https://essexfr.org/mysteries/` | `nav.ts` | R2 |
| NAV-12 | V — Core Parishes → `https://essexfr.org/mysteries/#districts` (anchor exists in static-page source; no standalone essexfr.org page) | `nav.ts`; evidence table | R2 |
| NAV-13 | V — Ring Project → `https://essexfr.org/mysteries/#parish-tools` (anchor exists; Ring Project card section) | `nav.ts`; evidence table | R2 |
| NAV-14 | V — All Mysteries → `https://essexfr.org/mysteries/` | `nav.ts` | R2 |
| NAV-15 | V — The four core districts → `https://essexfr.org/mysteries/#districts` | `nav.ts` | R2 |
| NAV-16 | V — Thorndon Hall ring research → `https://essexfr.org/mysteries/#parish-tools` | `nav.ts` | R2 |
| NAV-17 | V — Maps (Mysteries panel) → `https://essexfr.org/maps` | `nav.ts` | R2 |
| NAV-18 | V — Wills (Mysteries panel) → `https://essexfr.org/wills` | `nav.ts` | R2 |
| NAV-19 | V — mega panel behaviour: click/Enter/Space/Escape/arrows, focus return, aria-expanded, aria-controls, outside click, fine-pointer hover only | `shell-script.ts`; `script.test.ts`; Playwright keyboard | R5, R6 |
| NAV-20 | X — `#sitepage` placeholder view removed; menu links go to real external pages; `/community/*` unknown → 404 | `nav.test.ts`; `community.test.ts` | R2, R4 |
| NAV-21 | X — Back to Community button removed with the placeholder view | `nav.test.ts` (no `backCommunity`/`sitepage`) | R4 |
| DSC-01 | V — Explore research → `/blog` (200) | `community/pages.ts`; `community.test.ts`; Playwright | R4 |
| DSC-02 | H — V50-06 (Find partners CTA hidden; destination does not exist yet) | `community.test.ts` | R4, R11 |
| GLB-01 | V — toast component: single polite live region, dismiss, 5.2 s auto-hide, reduced motion, sample on `/design-system` | `overlays.ts`, script; `overlays.test.ts`; axe | R5 |
| GLB-02 | V — dropdown menu component: `role=menu`/`menuitem`, roving focus, arrows/Home/End/Escape/outside click, sample on `/design-system` | `overlays.ts`, script; `overlays.test.ts`; axe | R5 |
| GLB-03 | X — rotating search hints dropped (no search field in V50-01; not reduced-motion-safe) | `script.test.ts` (no hint rotation) | R7 |
| GLB-04 | X — count-up, reveal/stagger, parallax, bell-ring timers dropped; CSS transitions only, reduced-motion disabled | `script.test.ts`, `shell.test.ts` CSS | R7 |
| GLB-05 | X — hash deep links replaced by server routes | `community.test.ts`, `script.test.ts` (no `hashchange`) | R4 |
| GLB-06 | X — mock seed data not ported; grep assertion | `no-mock.test.ts`; bundle grep | R7 |
| GLB-07 | X — eyebrow dash cleanup not ported | `no-mock.test.ts` / `script.test.ts` | R7 |
| GLB-08 | X — dead `#collectionsMenu` script not ported; mega panel supersedes it | `nav.test.ts` (no `collectionsMenu`) | R4, R7 |

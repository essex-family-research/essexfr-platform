# Design — editorial design system (decision record, 2026-12-25)

Sources: the plan (`../plan.md`) and the independent cross-check
(`../deepseek-crosscheck.md`, fixes M1–M6 MEDIUM, L1–L7 LOW). The thirteen
decisions in §2 are the applied fixes; §8 maps every requirement to its
scenario, task, test, and evidence. All performance figures in §6 are
targets — nothing is measured yet.

## 1. Verdict

**Adopt the design system now, before any database or feature work.** One
shared contract — tokens, components, navigation, showcase — prevents the
blog, the Personal Wall, and later `editorial-studio` from becoming
separate sites, and it settles the cross-check fixes once instead of per
surface. The system is deliberately small: seven components, one accent
colour, no framework, no external stylesheet.

## 2. Decisions (cross-check fixes M1–M6 / L1–L7 applied)

| # | Decision |
|---|---|
| D1 | **`src/design/tokens.ts` is the single source of truth** for colour, typography, spacing, radius, and breakpoint values. Every style derives from it; no token value is re-declared elsewhere (M-fix: single source). |
| D2 | **Inline CSS only.** Styles are generated from `tokens.ts` and delivered as one inline `<style>` block in the HTML response — no external stylesheet request, no CSS framework, no bundler (M-fix: inline CSS). |
| D3 | **Burgundy `#8b071c` is the sole accent.** It is used for primary buttons, focus outlines, link accents, and active states. Blue (or any second accent) is prohibited; neutrals (text/background greys) are not accents (M-fix: no blue). |
| D4 | **Background-only section distinction.** Header, footer, menu, cards, chips, and page sections are separated by background colour plus spacing/typography only — no borders, `hr`, divider lines, or shadow-lines. Only two outlines exist in the system: the outlined button variant and focus indicators (M-fix: no border/divider). |
| D5 | **Logo verbatim from `public/logo-wood.svg`,** served as `/logo-wood.svg` from Worker static assets (`[assets]` in `wrangler.preview.jsonc`), referenced by URL, never inlined, recoloured, or edited. Caching is set per-route in a `_headers` file (L-fix: logo). |
| D6 | **Absolute menubar URLs** to the existing site: `https://essexfr.org/maps`, `https://essexfr.org/wills`, `https://essexfr.org/learning/`, `https://essexfr.org/mysteries/`, `https://essexfr.org/blog`, `https://essexfr.org/search`, `https://essexfr.org/account` — exact set, exact spelling (including trailing slashes on `learning/` and `mysteries/`). No relative or origin-dependent hrefs (M-fix: absolute URLs). |
| D7 | **Footer contrast tokens.** Footer text/background are token pairs that meet 4.5:1; `#86868b` and `#6e6e73` (the legacy greys) are explicitly prohibited as footer text colours (L-fix: footer contrast). |
| D8 | **Dual focus indicator.** Every focusable element shows two coordinated indicators — an outer outline in the accent with offset, plus an inner contrasting ring — so focus is visible on both light and dark backgrounds (L-fix: dual focus). |
| D9 | **Burger behaviour.** Below the burger breakpoint (768 px) the menubar collapses into a burger button that toggles the menu; the button carries `aria-expanded`/`aria-controls`, Escape closes the menu and returns focus to the button, click-outside closes, and the open menu is fully keyboard operable with the same seven absolute URLs (L-fix: burger). |
| D10 | **Showcase at `/` and `/design-system`,** both `noindex` (meta robots and `X-Robots-Tag` header), **no Open Graph tags, no canonical link**; every demo is labelled as sample content (L-fix: showcase indexing). |
| D11 | **WCAG 2.2 level AA** is the accessibility target for every page and component, verified by automated scan plus keyboard pass (L-fix: a11y level). |
| D12 | **Performance budgets with not-measured honesty:** LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1, TTFB on cache hit ≤200 ms. These are targets; no result may be claimed without stating device, network, region, and lab-vs-field, and "not yet measured" is stated wherever a number would otherwise be implied (L-fix: perf honesty). |
| D13 | **Missing-`main` PR gate.** `main` is restored by Michael from commit `5216af1`; agents never push to `main`. All work lands as one PR into `main`, merged only with Michael's approval (L-fix: PR gate). |

## 3. Component inventory and behaviour

| Component | Behaviour |
|---|---|
| Header + menubar | Background-only header; logo links to `/`; seven absolute-URL items visible at ≥768 px; no border/divider under the header. |
| Burger | Shown <768 px; toggles the menu (D9); menu panel is background-only, no boundary line. |
| Footer | Background-only; text uses the contrast tokens (D7); no top border/divider. |
| Buttons | Primary = burgundy fill; outline variant = the excepted border; dual focus indicator (D8); target size ≥24×24 CSS px (WCAG 2.2 AA 2.5.8). |
| Card | Background-only surface distinction (no border, no shadow-line); holds a sample-labelled title, meta line, and link. |
| Chip | Background-only pill for tags/categories; text-glyph content only, no border. |
| Breadcrumb | `nav` with `aria-label`, current page `aria-current="page"`; separators are text glyphs (`/`), never borders. |
| Showcase | Renders every component at `/` and `/design-system` with visible sample labels (D10). |

Cross-cutting: reduced-motion (`prefers-reduced-motion: reduce`) disables
non-essential animation/transition; a skip-to-content link and landmark
regions support D11; tokens drive typography and spacing scale for all
components.

## 4. Scope — Phase 1 vs future adoption

| Surface | Phase 1 (this change) | Future (gated, separate change) |
|---|---|---|
| Preview Worker (`/`, `/design-system`) | Full showcase built on the system | — |
| Public blog | Not built here; must adopt these tokens/components when built | Blog pages and templates |
| Personal Wall | Not built here; same adoption rule | Wall pages |
| `editorial-studio` admin UI | Not touched | Adopting the same `tokens.ts` (cross-repo copy or shared package — decision then) |
| Existing essexfr.org pages | Untouched; menubar links point at them as-is | Optional restyle under this system |
| Token set | Colour/type/spacing/radius/breakpoints as needed by the seven components | Expanded tokens (motion, elevation, density) with the same single-source rule |

## 5. Non-goals (design level)

No database/Neon coupling, no auth, no real content, no production
route/DNS, no framework or CSS toolchain, no second accent colour, no
per-component reinterpretation of D3–D6. Revocation, caching policy beyond
the logo route, and rendering architecture remain owned by
`establish-research-database`.

## 6. Performance budgets — targets, not results

| Budget | Target |
|---|---|
| LCP | ≤2.5 s |
| INP | ≤200 ms |
| CLS | ≤0.1 |
| TTFB, CDN cache hit | ≤200 ms |

Nothing here has been measured. Every reported number states device,
network, region, request type, and lab-vs-field; forecasts are labelled as
forecasts. Inline CSS (D2) and a single SVG logo asset keep the critical
path small: one HTML response plus `/logo-wood.svg`, no stylesheet fetch.

## 7. Repository, preview, and PR constraints

- Preview only: `wrangler.preview.jsonc` gains static assets
  (`[assets]` serving `public/`) but never a route or custom domain
  without Michael's explicit approval; `_headers` sets cache control for
  `/logo-wood.svg` within the preview Worker.
- CI uses no secrets; typecheck/test/build run on every PR.
- `main` is missing on the remote: Michael restores it from `5216af1`
  (the state after `Main (#3)`); until then no PR target exists. Agents
  never push to `main`; one PR carries this change; Michael merges.
- New dependencies (Playwright for QA) need a stated reason and a
  `THIRD_PARTY_NOTICES.md` licence entry before use.

## 8. Traceability — Requirement → Scenario → Task → Test → Evidence

Task IDs are defined in tasks.md; evidence paths are relative to the
repository root.

| Req | Scenario | Task | Test | Evidence |
|---|---|---|---|---|
| [DS-01] tokens single source | Token change propagates; no duplicate literal | T05, T06, T07 | `tokens.test.ts` (vitest) | `evidence/editorial-design-system/t06-tokens-tests.txt` |
| [DS-02] inline CSS | No external stylesheet request | T08, T09 | inline-CSS assert + Playwright network log | `evidence/editorial-design-system/t09-inline-css.txt` |
| [DS-03] burgundy sole accent | No blue accent; accent resolves to `#8b071c` | T05, T06 | `tokens.test.ts` colour assertions | `evidence/editorial-design-system/t06-tokens-tests.txt` |
| [DS-04] background-only distinction | No border/divider in rendered CSS; sections differ by background | T10–T17 | component no-border tests + screenshot review | `evidence/editorial-design-system/t31-shots/` |
| [DS-05] logo verbatim | `/logo-wood.svg` 200, bytes unchanged, cache header present | T03, T04, T39 | sha-256 check + post-merge curl | `evidence/editorial-design-system/t04-logo-sha256.txt`, `t39-post-merge-qa.txt` |
| [DS-06] absolute menubar URLs | Exact seven hrefs present | T11 | `components.test.ts` href assertions | `evidence/editorial-design-system/t27-test.txt` |
| [DS-07] header/menubar rendering | Desktop shows all items; header background-only | T10, T11 | Playwright desktop screenshot | `evidence/editorial-design-system/t31-shots/desktop.png` |
| [DS-08] burger behaviour | Toggle, Escape, focus return, keyboard open | T12 | Playwright burger spec | `evidence/editorial-design-system/t31-shots/burger-open.png` |
| [DS-09] buttons | Variants, focus visible, target size | T13 | Playwright + axe target-size rule | `evidence/editorial-design-system/t32-a11y.json` |
| [DS-10] card | Background-only, sample-labelled | T14 | component test + screenshot | `evidence/editorial-design-system/t31-shots/desktop.png` |
| [DS-11] chip | Background-only, no border | T15 | component test | `evidence/editorial-design-system/t27-test.txt` |
| [DS-12] breadcrumb | Landmark, `aria-current`, glyph separators | T16 | component test + axe | `evidence/editorial-design-system/t32-a11y.json` |
| [DS-13] footer | Background-only, renders required links | T17 | footer test + screenshot | `evidence/editorial-design-system/t31-shots/mobile.png` |
| [DS-14] footer contrast tokens | 4.5:1 pair; legacy greys absent | T05, T06, T17 | `tokens.test.ts` contrast computation | `evidence/editorial-design-system/t06-tokens-tests.txt` |
| [DS-15] dual focus indicator | Focus visible on light and dark backgrounds | T21 | Playwright focus screenshots + axe | `evidence/editorial-design-system/t31-shots/focus-dark.png` |
| [DS-16] showcase & labelling | Samples labelled; noindex; no OG/canonical | T18–T20, T23, T35 | Playwright meta/header assert | `evidence/editorial-design-system/t35-showcase.txt` |
| [DS-17] WCAG 2.2 AA | Automated scan + keyboard pass clean | T24, T32 | axe-core via Playwright | `evidence/editorial-design-system/t32-a11y.json` |
| [DS-18] reduced motion | Transitions disabled under reduced motion | T22, T35 | Playwright media-emulation assert | `evidence/editorial-design-system/t35-showcase.txt` |
| [DS-19] perf budgets honest | Results state conditions; unmeasured stated | T33, T34 | GLM QA review of any perf claim | `evidence/editorial-design-system/t33-glm-qa.md` |
| [DS-20] preview limits | Config has no route/custom domain | T02, T36 | `wrangler deploy --dry-run` + config review | `evidence/editorial-design-system/t36-wrangler-dry-run.txt` |
| [DS-21] main-branch PR gate | Single PR to restored `main`; no agent push | T37–T39 | GitHub branch/PR review | `evidence/editorial-design-system/t38-pr-link.txt` |

## 9. Open items for Michael

- Restoring `main` from `5216af1` (D13) — blocks PR creation.
- Approval of this change (merge gate) and of any future production route,
  which this change explicitly does not request.
- Any restyle of the existing essexfr.org pages under this system is a
  future, separately approved change.

Unverified until implementation: measured LCP/INP/CLS/TTFB (all budgets in
§6 are unmeasured); real-device rendering of the burger at the 768 px
breakpoint; `_headers` behaviour on Workers static assets in preview (to be
confirmed by T03/T39 evidence, not assumed here).

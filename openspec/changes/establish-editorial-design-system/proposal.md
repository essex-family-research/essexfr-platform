# Establish editorial design system

## Why

Phase 1 will add the public blog and the owner-only Personal Wall on top of
the existing preview Worker, and `editorial-studio` will eventually need a
matching admin UI. If each surface styles itself ad hoc as it lands, the
platform ships as several unrelated sites — the current essexfr.org static
pages, a new app shell, a later studio — and every change re-litigates
colour, type, spacing, navigation, and component behaviour. The design
system must be decided and recorded **before** any database or feature
work: it is the shared visual contract those surfaces adopt, decided while
it is still cheap to decide.

The plan was cross-checked independently; the six MEDIUM (M1–M6) and seven
LOW (L1–L7) fixes from `../deepseek-crosscheck.md` are applied as the
decisions in design.md §2 (tokens as a single source, inline CSS, the logo
served verbatim from `public/logo-wood.svg`, burgundy `#8b071c` as the sole
accent with no blue, background-only section distinction with no
borders/dividers, absolute menubar URLs, footer contrast tokens, a dual
focus indicator, showcase pages noindexed without OG/canonical, burger
behaviour, WCAG 2.2 AA, performance budgets stated with not-measured
honesty, and the missing-`main` PR gate).

## Decision

Adopt a minimal, dependency-free editorial design system on the existing
pnpm + TypeScript preview Worker: `src/design/tokens.ts` is the single source of
truth for all design tokens; CSS is derived from those tokens and delivered
inline; the component set is header/menubar, burger, footer, buttons, card,
chip, and breadcrumb; the logo is served verbatim from
`public/logo-wood.svg` through Worker assets with `_headers` cache control;
burgundy `#8b071c` is the sole accent; sections are distinguished by
background only — no borders or dividers anywhere, with the outlined button
and focus indicators as the only excepted outlines. A showcase at `/` and
`/design-system` documents the system as labelled samples behind `noindex`
with no Open Graph or canonical tags. Accessibility targets WCAG 2.2 AA
with a dual focus indicator and reduced-motion support. Performance budgets
are LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1, cache-hit TTFB ≤200 ms — recorded as
targets, explicitly **not yet measured**.

## What changes

- This change records the design-system contract: `proposal.md`,
  `design.md` (decisions, component behaviour, traceability table), this
  file's scope split, `tasks.md` (grouped, evidence-backed tasks for the
  integrator), and `specs/editorial-design-system/spec.md` (requirements
  [DS-01]–[DS-21] with WHEN/THEN scenarios). Master OpenSpec stays in
  `essexfr-platform`; no second requirements source is created.
- Scope — Phase 1 (this change): tokens module, inline CSS derived from
  tokens, logo/assets/`_headers`, header + absolute-URL menubar + burger,
  footer with contrast tokens, buttons/card/chip/breadcrumb, dual focus
  indicator, reduced-motion handling, showcase pages at `/` and
  `/design-system` with sample labelling and noindex, WCAG 2.2 AA pass,
  performance-budget measurement honesty, preview-only deployment.
- Scope — future (later, separately gated changes): blog and Personal Wall
  pages built from these tokens/components; `editorial-studio` adopting the
  same tokens; any restyle of the existing essexfr.org pages; design-token
  expansion beyond the Phase 1 set.
- This PR adds only the four OpenSpec artifacts above. Implementation
  proceeds on the feature branch per tasks.md, ships as a single PR into
  `main` **after Michael restores `main` from commit `5216af1`**, and never
  pushes to `main` directly.

## Non-goals

- No database/Neon work of any kind (no schemas, migrations, connections,
  DSNs — `establish-research-database` owns that domain).
- No auth, accounts, or session handling (`/account` is only a menubar
  link target on the existing site).
- No real content: showcase entries are labelled samples only; no blog
  posts, wall entries, or editorial data.
- No production route, custom domain, DNS change, or non-preview deploy —
  `wrangler.preview.jsonc` stays preview-only without Michael's explicit
  approval.
- No new framework or CSS toolchain: no React/Vue, no Tailwind or other
  CSS framework, no bundler beyond `tsc`; the Worker stays pnpm +
  TypeScript with inline CSS.
- No design invention beyond the recorded decisions: the burgundy accent,
  no-border rule, logo file, and menubar URL set are fixed, not open for
  per-component reinterpretation.
- No merge or push to `main` without Michael's approval; preview deploy
  runs only after he merges.

## Impact

- Affected: `essexfr-platform` — four new files under
  `openspec/changes/establish-editorial-design-system/` in this step;
  later implementation touches `src/`, `public/`, `wrangler.preview.jsonc`,
  tests, and `THIRD_PARTY_NOTICES.md` (Playwright, with a reason and
  licence entry, when QA tasks run).
- Untouched: Neon project and `production` branch, `editorial-studio`, the
  existing essexfr.org site, static-page preview, secrets, production DNS.
- Risk if skipped: blog and wall land with divergent styling, and the
  cross-check fixes (M1–M6/L1–L7) are re-opened per surface instead of
  being settled once here.

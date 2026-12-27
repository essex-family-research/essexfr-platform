# auth-mockup-v2 — proposal

Status: implementation on feature branch `feat/auth-mockup-v2` of
`essexfr-platform` (baseline main `04ff3f2`). Master OpenSpec lives only in
`essexfr-platform`.

## Why

Michael approved the auth mockup (`mockup-auth.html`) on 2026-12-26 with
"hãy cho mimo flash triển khai mockup trang sign in/sign up đi" and the
brief's rule "đúng y chang": the live `/wall/login`, `/wall/signup` and
`/wall/forgot` pages must match the approved mockup's layout, type scale,
colours and spacing. The existing auth pages (PRs #12–#14) predate that
mockup, so their spec scenarios (visible labels, `COMMUNITY` eyebrow, home/
photos, split at 900px, gradient button, single-hash login CSP) no longer
describe the approved design. This change amends exactly those scenarios;
every piece of real logic (Better Auth sign-in, anti-enumeration responses,
3-step email verification, Terms sentence, Community Rules dialog, forgot
flow) is out of scope and unchanged.

## What changes

- **Markup/copy (AUTH-R1)**: placeholder-only inputs with `aria-label` (no
  visible labels), minimal text (no username/password hint lines), Lucide
  eye/eye-off password toggle (hashed `EYE_SCRIPT` on `/wall/login`, folded
  into `SIGNUP_SCRIPT` for `/wall/signup`), the frosted `ESSEX FAMILY
  RESEARCH` pill at the top-left of the image column on sign-in and sign-up
  (the `COMMUNITY` eyebrow is gone), sign-up title + image headline
  `Create new account`, sign-in subtitle `Sign in to your private research home.`,
  footer switch `New here? Create account`, mockup placeholders, solid pill
  buttons without arrow cells, Step-3 Terms text in the mockup's grey box.
- **Images (AUTH-R6)**: both panels use the ONE R2 tower object Michael
  supplied — `https://public-media.essexfr.org/media/astro-public/community/strauss-western-signin-unsplash.webp`
  — referenced by URL only (never bundled, copied or moved). Verified HTTP
  200 `image/webp`, byte-identical to the workspace copy (2026-12-27).
- **CSP (AUTH-R6)**: `/wall/login` serves shell + `EYE_SCRIPT_HASH` (two
  hashes, still no `unsafe-inline`); `/wall/forgot` keeps the single shell
  hash; `/wall/signup` and the verification screen keep their existing
  second hashes.
- **CSS (AUTH-R7)**: 865px card (desktop columns image ~471px / form ~394px,
  `1.1fr 0.92fr` from the mockup's 760px split), solid burgundy
  `--colors-accent` ONLY on the primary button and the checkbox, white page
  and card backgrounds, serif image headline, mockup type scale, and the
  hard viewport rule: the card is capped (`max-height: calc(100dvh - 96px)`
  / `- 88px` desktop) with the form scrolling INSIDE the panel so the auth
  box is never taller than the viewport.

## Out of scope

Server logic, validation, copy of every honest/error message, the single
6-digit `code` input (the mockup's six-box widget is a declared
presentation deviation), the Terms sentence and Community Rules text,
editorial-studio, secrets, routes, dependencies, workflows.

## Decision highlights

- D1: the eye toggle unhides only when its hashed script runs, so no-JS
  never shows a dead button (hygiene rule kept).
- D2: entrance animation from the mockup is NOT added (AUTH-R7 bans
  keyframes/animation; declared deviation).
- D3: below 761px the card stacks (mockup splits at 760px) — same rule,
  implemented as min-width 761px two-column.

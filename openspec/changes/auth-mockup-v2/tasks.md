# auth-mockup-v2 — tasks

- [x] 1. `src/wall/auth-pages.ts`: placeholder-only fields (aria-label), eye toggle markup (both Lucide svgs, `hidden` until wired), pill eyebrow, `Create new account` title/headline, mockup placeholders + footer switches, Terms box, solid pill buttons.
- [x] 2. `AUTH_CSS`: 865px frame, `1.1fr 0.92fr` split from 761px, burgundy only on primary button + checkbox, white backgrounds, serif headline, mockup type scale, viewport cap + inner panel scroll, updated height queries.
- [x] 3. `src/wall/signup-script.ts`: eye wiring inside `SIGNUP_SCRIPT`; new `EYE_SCRIPT` + `EYE_SCRIPT_HASH`; `app.ts` `loginHeaders` (shell + eye hash) on all `/wall/login` responses.
- [x] 4. Tests: placeholder/eye/title/label assertions updated; new tests for the burgundy-only rule, viewport-cap rule, eye-toggle markers and the triple script-hash pinning — `pnpm typecheck`, `pnpm test` (28 files / 588), `pnpm build`, wrangler dry-run all green.
- [x] 5. R2 tower image verified HTTP 200 on `public-media.essexfr.org` (sha256 = workspace copy); nothing uploaded or moved by this change.
- [ ] 6. PR → CI green → independent GLM QA on the exact head SHA → merge → preview smoke + Playwright screenshots (desktop/mobile sign-in + sign-up).

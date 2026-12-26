# Initialize research platform foundation

## Why

Phase 0 audit (2026-12-25) confirmed both repositories
(`essexfr-platform`, `editorial-studio`) are private and empty, and the
Phase 1 plan passed independent cross-check with five MEDIUM fixes. Before
any Phase 1 feature work, both repos need a runnable foundation: toolchain,
tests, CI, preview deploy, and the Master OpenSpec with the cross-check
fixes recorded.

## What changes

- Minimal pnpm + TypeScript Worker preview shell in each repo
  (`/health`, noindex `/`), unit tests, typecheck/build scripts.
- CI workflow (PR into `main`: install, typecheck, test, build; no secrets)
  and preview-deploy workflow (push to `main`: deploy preview Worker to
  workers.dev using repository secrets; smoke test `/health`).
- Master OpenSpec initialized in `essexfr-platform`; this change records the
  five MEDIUM cross-check fixes (threat model, media split, cost model,
  write/deploy blockers, security test matrix + licence audit) as
  requirements for the changes that implement them.
- `THIRD_PARTY_NOTICES.md` licence inventory in each repo.

## Non-goals

- No blog/wall/auth/database/publishing code (later changes).
- No production route, custom domain, DNS, or Access change.
- No Neon/R2 resource creation, no paid service.
- No merge or deploy without Michael's approval; preview deploy runs only
  after he merges.

## Impact

- Affected: both repositories (new files only; both were empty).
- Existing site (essexfr.org, static-page preview) untouched.

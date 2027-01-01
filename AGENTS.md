# AGENTS.md — essexfr-platform

- Master OpenSpec lives in `essex-family-research/essexfr-platform`
  (`openspec/`). Do not create a second source of requirements.
- Work on feature branches only. Never push or merge into `main`;
  Michael approves every merge and any production change.
- Preview only: `wrangler.preview.jsonc` must never gain a production
  route or custom domain without Michael's explicit approval.
- Never read, log, or commit secret/token values. CI uses no secrets;
  preview deploy uses repository secrets injected by GitHub Actions.
- Run `pnpm typecheck`, `pnpm test`, and `pnpm build` before pushing.
- Every dependency needs a reason and a licence entry in
  `THIRD_PARTY_NOTICES.md`.
- Canonical Engineering Standards **v1.0.0** and Shared Design System
  **v1.0.0** are pinned in `docs/design-system-pin.md`, with generated
  artifacts under `src/generated/design-system/`, `design-system.lock.json`
  and `scripts/check-design-system.mjs`. Run `pnpm design-system:check` before
  pushing; CI also verifies the official release manifest. Never edit
  generated artifacts or the lock by hand. Phase 1 pins/checks only: no
  Editor/Pages UI adoption or auth/session change.

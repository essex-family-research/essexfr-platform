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

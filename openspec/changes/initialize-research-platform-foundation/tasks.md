# Tasks — initialize-research-platform-foundation

- [x] Verify GitHub App org installation has `workflows: write`
      (personal installation unchanged).
- [x] Scaffold `essexfr-platform`: pnpm + TypeScript, preview Worker shell,
      unit tests, README, AGENTS.md, THIRD_PARTY_NOTICES.md.
- [x] Scaffold `editorial-studio`: same foundation shape.
- [x] Add `ci.yml` + `preview-deploy.yml` to both repos (preview only,
      no production route/DNS).
- [x] Initialize Master OpenSpec in `essexfr-platform` with this change
      recording M1–M5 (threat model, media split, cost egress/gateway,
      write/deploy blockers, security test matrix + licence audit).
- [x] Local gates: install, typecheck, test, build, wrangler dry-run.
- [x] Independent QA (Workflow v3) before PR creation.
- [ ] Michael reviews and merges each PR (Approve: merge gate).
- [ ] After merge: preview deploy runs; verify workers.dev URL + `/health`
      smoke test, confirming secret values work.
- [ ] Licence inventory re-checked against `pnpm licenses list` output
      before merge.

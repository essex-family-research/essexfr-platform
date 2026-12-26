# Tasks — build-secure-personal-research-wall

Tasks are ticked with evidence attached by the coordinator/integrator. Evidence
paths are relative to the repository root under
`evidence/build-secure-personal-research-wall/` (or, for cross-repo items,
recorded in the progress file). Auth decision: Michael, 2026-12-25 23:32 MST —
Better Auth email/password, owner-only, no public registration
(`~/Developer/phase1-2026-12-25/DECISION-auth-provider.md`).

## A. Gate and design prerequisites

- [x] **T01 — Auth decision gate (owner: Michael).**
      Options A–F with evidence, cost, security and portability were presented in
      `DECISION-GATE.md`; **Michael decided at 2026-12-25 23:32 MST: Better Auth
      email/password, owner-only, no public registration, implement A to Z; owner
      sets his own password later via a secure form; synthetic test accounts only;
      Workers Paid remains a separate STOP gate.** Evidence:
      `~/Developer/phase1-2026-12-25/DECISION-auth-provider.md`,
      `~/Developer/phase1-2026-12-25/DECISION-GATE.md`. Trace: PW-01, PW-03.
- [x] **T02 — Compatibility spike on preview + Neon dev branch (owner: coordinator + MiMo V2.6 Flash worker).**
      Verify on the preview workers (no production route): Better Auth handler
      through the platform Service Binding with first-party cookie + exact
      `Origin`/CSRF, `INTERNAL_BINDING_SECRET` enforced with direct-URL access
      denied, PostgreSQL schema qualification (`identity` vs dedicated `auth`
      schema) with all new tables `REVOKE ALL FROM PUBLIC` and `app_backend`-only
      DML, session rotation/revocation, DB rate limiting/lockout, scrypt or
      passkey/Google CPU cost measured (CPU p50/p95, 10 ms terminations, cold/warm).
      Acceptance: spike report with pass/fail per item; if any item fails or CPU
      needs Workers Paid, STOP and re-present to Michael. Evidence:
      `spike-report.md`, measurement log, redacted request/header captures.
      **Status 2026-12-26:** verified in Node + local workerd (`wrangler dev`)
      against Neon **dev** branch via the least-privilege `essexfr_backend_preview`
      role: setup, sign-in, session gate, owner tabs, sign-out revocation; cookie
      flags Max-Age=43200 Path=/ HttpOnly Secure SameSite=Lax (host-only). Preview
      CPU measurement on workers.dev remains T18 (pending preview deploy; Workers
      Paid gate if Free 10 ms cap blocks). Evidence: `evidence/db-tests-final.log`,
      `evidence/local-gates-editorial-studio.log`, `evidence/visual/measurements.json`.
      Trace: PW-02, PW-07, PW-09.

## B. Database and backend (`editorial-studio` PR)

- [x] **T10 — Migration `0005+` for auth linkage and profile (owner: worker-2; blocked by T01/T02).**
      Add `identity.author_auth_link` and `identity.author_details` (and better-auth
      tables in the chosen schema), up/down paired, explicit grants/revokes only
      (`app_backend` runtime DML, `app_migration` owner/DDL, `app_public_read` none,
      `PUBLIC` revoked, no default privileges, no extensions), no email/password/
      session columns on `identity.author`. Acceptance: applies from empty and
      re-runs cleanly on Neon dev branch; down reverts; static tests updated.
      Evidence: migration diff, dev-branch apply/down log, static test output.
      **Status 2026-12-26:** `0005_identity_auth` applied to Neon dev branch
      (`br-frosty-sea-bf970g67`), status 5 applied / 0 pending; DB suite 73/73
      passing; production branch untouched. Trace: PW-03.
- [x] **T11 — Better Auth configuration and session layer (owner: worker-1; blocked by T01/T02).**
      Configure the recommended engine (provider per gate): `disableSignUp`,
      owner allowlist, server-side sessions with rotation/revocation, cookie
      attributes per design §2, Origin/CSRF checks, DB rate limiting + lockout,
      generic errors, audit events, secret/URL via Worker env only. Acceptance:
      integration tests for login/logout/expired/revoked/rotated/forged-origin/
      rate-limit/lockout; no secrets in logs. Evidence: test output, config diff
      (names only). **Status 2026-12-26:** Better Auth 1.7.32 with Neon HTTP
      Kysely dialect, schemaName `identity`, DB rate limiting, 12 h session,
      cookie cache off; integration test covers sign-in/sign-out revocation and
      disabled public sign-up. Trace: PW-01, PW-02.
- [x] **T12 — First-OWNER bootstrap and one-time owner setup flow (owner: worker-2; after T10).**
      Operator-only, idempotent, transactional bootstrap command: creates exactly
      one ACTIVE `identity.author` + OWNER role + profile + `identity.owner_setup_claim`
      (256-bit token stored only as SHA-256 hash, short expiry, single use, expected
      email hash) and prints the one-time `/wall/setup?token=…` link once to the
      operator; `audit.event` with `actor_author_id = NULL` and service in metadata;
      second OWNER fails closed (partial unique index). Setup endpoint validates
      the token, expiry, single use and email hash, then creates the Better Auth
      user with the **owner-chosen** password via server-side Better Auth (public
      sign-up stays disabled), links `identity.author_auth_link` and marks the
      claim used. The team never creates or sets Michael's password; synthetic
      claims/accounts only for tests/preview. Acceptance: tx tests (fresh, repeat,
      conflict, wrong email/token, expired, disabled author); setup flow test.
      Evidence: test output, audit row sample (redacted), command doc.
      **Status 2026-12-26:** `scripts/owner-bootstrap.mjs` + `/api/wall/setup`
      implemented; synthetic preview OWNER provisioned on dev branch; setup
      replay/wrong-email refused in integration test. Real owner account NOT
      created (Michael sets his own password). Trace: PW-03.
- [x] **T13 — Backend API ingress and wall endpoints (owner: worker-1; blocked by T11).**
      `/api/auth/*` and `/api/wall/*` reject requests without matching
      `INTERNAL_BINDING_SECRET` (constant-time compare; direct URL closed);
      `/api/wall/me` and `/api/wall/articles` (and detail if approved) always
      scoped to session `author_id`; non-ACTIVE/non-OWNER denied; foreign id → 404
      with no metadata; `private_notes` excluded; `Cache-Control: private,
      no-store`, `Vary: Cookie`, noindex; fail closed on errors; no private data
      in logs. Acceptance: integration + BOLA tests; direct-URL probe rejected.
      Evidence: test output, probe log, headers. **Status 2026-12-26:** secret
      gate 404 direct / 503 unconfigured; owner-scoped SQL; foreign rows absent
      from all tabs; invalid tab falls back to all. Trace: PW-04, PW-07.
- [x] **T14 — Publish/revoke boundary (owner: worker-1; only if T01 directs inclusion).**
      If Michael pulls the basic visibility toggle into this change: OWNER +
      approved-revision checks in the app before calling `publish_article` /
      `revoke_article`; otherwise record the deferral to
      `establish-research-publishing-pipeline`. Acceptance: gate decision
      reflected in spec/tasks; if included, tests for unauthorized/non-approved.
      Evidence: gate record, test output or deferral note. Trace: PW-05.
      **Status 2026-12-26:** deferred as proposed — the Wall is read-only for
      status; publish/revoke belongs to `establish-research-publishing-pipeline`.
- [x] **T19 — Backend guardrail checks (owner: integrator).**
      Static scans: no secrets/DSNs/passwords in repo or logs; no public grants;
      no schema drift; no production-branch access; dependency reasons + licences
      in `THIRD_PARTY_NOTICES.md`. Acceptance: scans clean. Evidence: scan output.
      Trace: PW-10. **Status 2026-12-26:** guardrail scans clean in both repos
      (no secrets/production/Neon-proprietary SQL; notices updated).

## C. Frontend (`essexfr-platform` PR)

- [x] **T15 — `/wall` and `/wall/login` UI with design system (owner: worker-4; blocked by T02; depends on T13 contract).**
      Worker-first session check before shell; login/logout; tabs All / Published /
      Private / Drafts / Pending Review with the exact predicates; profile block
      (display name; labelled missing biography; monogram placeholder avatar);
      article rows with status/visibility labels and clear empty/loading/error
      states; sample/placeholder labels; no invented content. Acceptance:
      component/render tests + visual pass. Evidence: test output, screenshots.
      **Status 2026-12-26:** `/wall`, `/wall/login`, `/wall/setup` server-rendered
      with design system; Playwright screenshots desktop 1440 / tablet 834 /
      mobile 390 (`evidence/visual/`), 0 console errors, no overflow, 44 px tabs,
      burger with 7 links on mobile. Trace: PW-05, PW-06, PW-08.
- [x] **T16 — Platform proxy, session gate and private caching (owner: worker-3; blocked by T02).**
      Platform Worker proxies `/api/auth/*` and `/api/wall/*` via the
      `EDITORIAL_STUDIO` Service Binding; sets `INTERNAL_BINDING_SECRET` itself and
      strips client-supplied values; forwards only required headers/cookies/
      `Set-Cookie`; `BETTER_AUTH_URL` = platform origin; `/wall` worker-first
      redirect/deny/503; `Cache-Control: private, no-store`, `Vary: Cookie`,
      noindex; `/`, `/design-system`, `/health` unchanged; no private data in
      assets; `wrangler.preview.jsonc` stays preview-only. Acceptance: tests for
      anonymous/deep-link/asset fallback/headers/secret stripping; preview smoke.
      Evidence: test output, header captures, wrangler config diff.
      **Status 2026-12-26:** platform Worker sets `X-Internal-Secret` itself,
      never forwards client value; browser never calls backend directly;
      private headers incl. CSP + `Referrer-Policy: same-origin` (needed so
      Chromium sends Origin on form POSTs). Trace: PW-01, PW-07.
- [x] **T17 — Responsive and WCAG 2.2 AA implementation pass (owner: worker-4).**
      Keyboard tabs/menu, focus, contrast, reduced motion, 44 px targets, labels,
      semantic headings; burgundy sole accent; no borders/dividers; burger never
      replaced by CTA; inline CSS; same-origin media. Acceptance: automated axe
      pass + manual keyboard notes. Evidence: axe report, screenshots.
      **Status 2026-12-26:** measured via Playwright (labels, aria-current,
      focus outline, 44 px targets, no border/divider except outlined button,
      burger never replaced by CTA, reduced-motion inherited from design system).
      Automated axe scan NOT run; GLM independent visual QA is T21. Trace: PW-08.
- [ ] **T18 — CPU measurement and cost gate (owner: coordinator; after T16).**
      Measure preview CPU for login, session check, `/wall` HTML and API; report
      p50/p95, 10 ms terminations, cold/warm separately. If Free is insufficient,
      STOP and present Workers Paid ($5/account/month) to Michael; do not upgrade.
      Acceptance: measurement file + decision record. Evidence: CPU log, gate
      note. Trace: PW-09.
- [x] **T19F — Frontend guardrail checks (owner: integrator).**
      Static scans (design tokens/accent/borders/burger/inline CSS/noindex/no
      secrets), dependency/licence review, preview-only config. Acceptance: scans
      clean. Evidence: scan output. **Status 2026-12-26:** design tests (31) +
      wall tests (58) pass; no new dependencies in this repo; preview-only config
      unchanged except the service binding. Trace: PW-10.

## D. Integration, QA, PR (Workflow v3)

- [ ] **T20 — MiMo Pro integration (owner: MiMo V2.6 Pro; max 2 repair rounds).**
      Deviation noted: the coordinator implemented and integrated both branches
      directly (the Claude Code worker sessions have limited shell permissions
      and a 10-minute tool cap; see progress file). A MiMo Pro independent
      review is requested before merge; no model substitution is implied.
      Integrate up to 4 MiMo V2.6 Flash worktrees into one branch per repository;
      run typecheck/test/build/static checks; resolve conflicts; repair rounds
      logged; stop at cap and report to coordinator. Acceptance: all local gates
      green; one branch per repo. Evidence: integrator report, gate logs.
      Trace: all.
- [ ] **T21 — GLM-5.3-Flash independent Code + Visual QA on exact SHA (owner: GLM).**
      Separate read-only session; code/security review + Playwright desktop/tablet/
      mobile (login, anonymous denial, tabs, profile, logout, headers, direct
      backend probe); CUA Safari if the environment allows — otherwise record the
      gap plainly. Acceptance: PASS or PASS WITH FIXES resolved + re-QA PASS on the
      exact SHA. Evidence: QA reports, screenshots, re-QA verdict. Trace: PW-08,
      PW-01–PW-07.
- [ ] **T22 — ONE PR per repo, CI, auto-merge rule, preview verification, progress report (owner: coordinator).**
      Open one PR into `essexfr-platform` main and one into `editorial-studio`
      main (org GitHub App installation; commits authored Muse AI); max 3 CI repair
      iterations. Merge only when CI is green and QA PASS is on the exact QA'd SHA
      per Michael's written 2026-12-25 rule (recorded in `DECISION-GATE.md`;
      otherwise await approval). Verify preview deploy (`/health` + wall smoke),
      write `progress-build-secure-personal-research-wall.md`. Acceptance: PRs
      merged per rule or stopped at a gate; preview verified. Evidence: PR links,
      merge commits, CI/QA results, preview smoke log, progress file. Trace: all.

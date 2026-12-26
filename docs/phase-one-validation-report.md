# Phase 1 validation report — research publishing platform

Date: 2026-12-26 (MST/UTC) · OpenSpec change `validate-phase-one-research-platform`
(`openspec/changes/validate-phase-one-research-platform/`).
**Verdict: Phase 1 is preview-ready; Phase 1 is NOT released.** Release
(`release-research-publishing-foundation`) remains a separate change requiring
Michael's approval and the open blockers below.

## 1. Validated commits and environment

| Repo | Branch | Validated commit | Preview deploy |
|---|---|---|---|
| `essex-family-research/essexfr-platform` | `main` | `2fbf708` | success |
| `essex-family-research/editorial-studio` | `main` | `b60ce90` | success |

- Preview: `https://essexfr-platform-preview.wudessex.workers.dev` and
  `https://editorial-studio-preview.wudessex.workers.dev` (`workers.dev` only,
  `noindex`; no production route/custom domain/DNS).
- Database: Neon project `late-band-72193016`, **dev** branch
  `br-frosty-sea-bf970g67` (6 migrations: 0001–0006). All validation scripts
  connected to dev-branch endpoints only. The `production` branch was never
  connected to: `logical_size` unchanged (32,014,336), `written_data_bytes` 0.
  Its compute/active-time counters show small increases since the database
  evidence packet (not caused by these scripts — flagged for Michael to confirm
  no console/background activity woke it).
- Synthetic data only; all synthetic articles, tokens, media and categories
  were removed (residue: 0 articles, 0 tokens, 0 media, 0 categories; public
  surfaces were verified to hide private/revoked content by the security
  checks). Append-only audit rows
  and audit-linked synthetic authors remain on dev.

## 2. Regression gates (main commits)

| Gate | Result |
|---|---|
| `essexfr-platform`: install frozen, typecheck, test, build, wrangler dry-run | **PASS** — 109/109 tests (10 files); bundle 132.38 KiB / 28.88 KiB gzip; binds `EDITORIAL_STUDIO` + `ASSETS` |
| `editorial-studio`: install frozen, typecheck, test, build, wrangler dry-run | **PASS** — 60 unit passed / 65 DB-skipped; bundle 2233.42 KiB / 412.52 KiB gzip; binds `MEDIA_PRIVATE` |
| `editorial-studio` DB integration suite (Neon dev, run in change 3b on `b60ce90`) | **PASS** — 84/84 (12 files; includes privileges, revocation, publishing, public API, Muse import) |
| `openspec validate --strict` — six product changes at main `2fbf708` (`regression-gates.log`) + this validation change on the branch (`openspec-validate.log`) | **PASS** — 8/8 valid (log includes foundation change; 6 product changes at main + validation change on branch) |

Evidence: `validation/evidence/regression-gates.log`,
`muse/evidence/db-tests-muse.log`.

## 3. Functional preview validation (all PASS)

| Check | Result |
|---|---|
| Owner login (Better Auth) | 303; cookie `HttpOnly`, `Secure`, `SameSite=Lax`, no `Domain` (host-only) |
| Real R2 media upload (`/api/research/media`) | HTTP 201 accepted (public gateway later served the exact bytes) |
| Publish public article | 200; `/blog` shows it, private draft hidden, canonical = production origin, preview `noindex` |
| Reader page `/blog/:slug` | 200; heading/bold rendered, citation present, inline media `/media/<id>`, canonical + `og:type=article` |
| Public media gateway | 200 bytes match, `Cache-Control: no-store`, `noindex` |
| Private draft | article page 404; absent from listing/sitemap; direct media/public API leak checks pass |
| Sitemap | public canonical URLs only; no `workers.dev`; private/revoked absent |
| Anonymous `/wall` | 302 `/wall/login`, `Cache-Control: private, no-store`, `Vary: Cookie` |
| Scoped token submission | 201 DRAFT `effectiveVisibility=PRIVATE`; retry 200 `deduplicated`; revoked token → 401 |
| Manual import | 201 DRAFT `effectiveVisibility=PRIVATE` (requested PUBLIC ignored) |
| Revoke Public→Private | article 404; listing hidden; public media 404; sitemap hidden |
| Re-publish without rebuild | publish 200 → article page 200 again, no deploy/rebuild |
| Existing routes | `/health` 200; `/design-system` 200 noindex; unknown route 404 |

Header evidence for the rows above: `validation/evidence/header-captures.log`
(`/blog`: `no-store`, no `Vary`, CSP hash, noindex; `/wall*`: `private,
no-store`, `Vary: Cookie`, CSP, noindex; sitemap/robots: `no-store`). The
"no reader cookies forwarded to backend" property is asserted by the platform
unit test `src/blog/blog.test.ts` (public backend calls carry only
`X-Internal-Secret` + `Accept`).

## 4. Security validation

| Check | Result |
|---|---|
| Direct backend `/api/wall/me`, `/api/research/articles`, `/api/public/articles`, `/api/public/media/<id>`, `/api/auth/get-session` without internal secret | **404** (all) |
| Public submission without token | **401** |
| Cross-origin login POST | **403** |
| Private draft article page / listing / sitemap / public media | **404 / absent** |
| Public media after revoke | **404** |
| Revoked service token | **401** |
| Session cookie flags | HttpOnly, Secure, SameSite=Lax, host-only |
| Private headers | `private, no-store`, `Vary: Cookie`, noindex, CSP script hash |
| Public headers (Phase 1) | `no-store`, no `private`, no `Vary: Cookie`, CSP hash, noindex; no reader cookies forwarded to backend |
| DB least privilege (DB suite) | `app_public_read` cannot read identity/editorial/publishing/audit (42501); column-level UPDATE grants; PUBLIC revoked |
| XSS / raw HTML | write-time rejection + escaped allowlist renderer + CSP hash; axe/console clean |

Evidence: `validation/evidence/validation-run.log`,
`validation-report-data.json`, `muse/evidence/db-tests-muse.log`,
`blog/evidence/role-probe.log`.

## 5. Accessibility and visual validation

Playwright Chromium on preview at desktop 1440×1000, tablet 834×1112, mobile
390×844. Pages: `/blog`, `/blog/:slug`, `/wall/login` (all viewports) plus
owner `/wall`, `/wall/articles/new`, `/wall/import`, `/wall/articles/:id`
(desktop) and `/wall/import` (tablet/mobile).

- **axe-core (tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa): 0 violations
  on all 15 page × viewport checks** (22–26 axe rule groups passed per page).
- **0 console errors** on all checks; **no horizontal overflow**; first
  keyboard focus shows a solid 2 px outline; with `prefers-reduced-motion:
  reduce` 0 of 29–40 sampled elements retain transition/animation motion.
- Controls ≥ 44 px (44–48 px) on all checks; the one 22 px element is the
  publish-confirm checkbox input inside its 44 px clickable label (axe pass).
- Design system confirmed in screenshots and measurements: accent captured as
  `rgb(139,7,28)` on the checked controls (the design-system token defines
  burgundy `#8b071c` as the sole accent, pinned by `tokens.test.ts`), inline
  CSS only, no borders/dividers except outlined secondary buttons and focus
  rings, burger menu visible on all mobile checks, footer/menubar present.
- **Playwright WebKit (Safari engine proxy):** `/blog`, `/blog/:slug`,
  `/wall/login` at 1440×1000 → 200, no overflow, 0 console errors.
- **Real Safari CUA: NOT COMPLETED.** Safari opened the preview blog window
  (`Research blog — Essex Family Research`), but the CUA `list_windows` /
  `get_window_state` capture calls hung and returned no AX tree or screenshot.
  Gap recorded; no Safari CUA pass is claimed.

Evidence: `validation/evidence/validation-report-data.json` (`visual`, `axe`,
`webkit`), screenshots in `validation/evidence/shots/`,
`validation/evidence/header-captures.log`, `validation/evidence/cua-safari.log`.

## 6. Performance (lab measurements — not field data)

Single run, headless Chromium, local network, region unknown, preview Workers
SSR with `Cache-Control: no-store` (no CDN cache in Phase 1).

| Page | TTFB | FCP | LCP | CLS | Notes |
|---|---:|---:|---:|---:|---|
| `/blog` (1 public article) | 98 ms | 124 ms | 124 ms | 0 | transfer 8.2 KB, 1 resource |
| `/blog/:slug` (article with image) | 219 ms | 268 ms | 268 ms | 0.0041 | transfer 8.2 KB, 2 resources |

Against locked targets (LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1, cache-hit TTFB
≤200 ms): this lab run is within LCP/CLS targets; article origin TTFB was
219 ms (> 200 ms) and **cache-hit TTFB and cache-hit rate are NOT APPLICABLE**
because no CDN cache is enabled. **INP was not measured** (no interaction
script); field p75 Core Web Vitals, multi-region/CDN behaviour, DB wake-ups and
cold-vs-warm distribution are not measured. No target is claimed as achieved
from a single lab run.

## 7. Database recovery, rollback decisions and existing-site regression

- **DB reversibility (dev branch):** migrations 0001–0006 forward, full down
  and clean re-up, and teardown tests pass (`db-tests-muse.log`;
  `database-2026-12-25/evidence-packet.md` for 0001–0005).
- **Backup/DR — NOT VERIFIED (release blocker):** no encrypted `pg_dump` job,
  no RPO/RTO values, no restore drill; production-branch access for dumps is
  not approved.
- **Existing website regression:** `static-page` repository untouched; the
  platform preview's `/`, `/design-system`, `/health` and 404 behaviour are
  unchanged. `preview.essexfr.org` (Access-protected) was not probed.

### Rollback decision table

| Event | Trigger / detection | Action | Status |
|---|---|---|---|
| Private data leak (cache/static/media) | validator or report of private content on public surface | Disable `/blog*`, `/media/*`, `/api/public/*`; revoke public articles (`revoke_article`) so `public_read` empties; roll back preview Worker | Paths tested in dev/preview; production cutover rollback untested |
| Auth bypass / session theft | login bypass, cookie anomaly | Roll back platform Worker (safe deny `/wall*`); rotate `BETTER_AUTH_SECRET` (invalidates sessions); disable owner via DB | Secret rotation not exercised on preview |
| Token/credential compromise | unusual submissions, token leaked | Revoke token (`POST /api/research/tokens/:id/revoke`) — verified 401 next request; disable submission route if needed | **Verified** (401 after revoke) |
| Stored XSS | raw HTML/script execution | Roll back Worker; content is markdown-only + escaped renderer + CSP hash; revoke affected article | **Verified** by tests/axe/console |
| DB migration issue | migration failure/drift | Stop writes; restore from backup (once exists) or apply dev-tested `down` migration on disposable branch only; never run destructive down on production data | Dev down/up **verified**; production restore **not verified** |
| R2 failure | upload HEAD mismatch / R2 error | Media stays `FAILED`, upload returns 503; approved/public pointer unchanged; no public URL exposed | **Verified** (fake + missing-binding 503 tests) |
| Route conflict with existing site | route smoke mismatch | Remove scoped `/blog*`, `/media/*`, `/sitemap.xml`, `/robots.txt` from preview Worker; existing site untouched | Design-level; existing routes verified unchanged |
| Cost/quota spike (Neon/Workers/R2) | usage alert/manual check | No polling/keep-alive; public HTML no-store; disable dynamic routes / raise paid decision to Michael | Usage alerts **not implemented**; no paid service used |

## 8. Release blockers and unverified items (plainly)

1. Production cutover: custom domain routes/DNS (`www.essexfamilyresearch.org`),
   noindex removal, and Cloudflare zone/CDN configuration — not done (gated).
2. Static-first/CDN caching for the public blog: not enabled; Cloudflare Cache
   API purge is per-datacenter; a global revocation proof (zone purge API or a
   per-request revocation epoch) is required before caching; preview is
   `no-store` SSR.
3. Backup/DR: no backup job, RPO/RTO, restore drill, key custody or usage
   alerts (70/85/95%).
4. Real owner account: only the synthetic preview owner exists; Michael's real
   account is provisioned through the one-time `/wall/setup` flow when he
   chooses his password (team never sets it).
5. Live Muse E2E: **BLOCKED** on capability evidence; manual import + synthetic
   scoped-token E2E validated.
6. Real Safari CUA: not completed (CUA hung); Playwright WebKit proxy passed.
7. Performance: INP, field p75, cache-hit rate/TTFB, multi-region latency, DB
   wake-ups and CPU time (numeric) not measured.
8. Cover images on blog cards: no public cover projection (cards text-only;
   inline images work via the public media gateway).
9. Pooled-connection leak behaviour and self-host PG18 rehearsal: not tested.
10. Cloudflare account plan (API 403) and production-branch counter drift:
    confirm with Michael.
11. Synthetic audit-linked authors remain on the dev branch (append-only).

## 9. Evidence index

`validation/evidence/{validate-preview.mjs, validation-run.log,
validation-report-data.json, regression-gates.log, cua-safari.log, shots/}`;
per-change evidence under `wall/`, `publishing/`, `blog/`, `muse/`, and
`database-2026-12-25/`; progress files `progress-*.md` in
`~/Developer/phase1-2026-12-25/`.

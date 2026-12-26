# Design — foundation and recorded Phase 1 decisions

## Foundation shape

Each repo is a minimal TypeScript Worker (no framework yet) so CI/CD and
preview deploy are proven before Astro/React/backend choices land in their
own changes. `essexfr-platform` will host the Research Web (Astro) and
`editorial-studio` the core backend Worker, per the Phase 1 plan; the
foundation shell is replaced, not extended blindly, by those changes.

## M1 — Security threat model (minimum)

| Threat | Actor / vector | Control (owning change) | Test |
|---|---|---|---|
| SQL injection | Attacker via API input | Parameterized queries only (Drizzle), input validation (`establish-research-database`, publishing) | Injection payloads rejected in integration tests |
| SSRF | Malicious source URL fetched server-side | Allowlist schemes/hosts, no private IPs, timeouts, size caps (publishing) | SSRF payload suite |
| Credential stuffing / enumeration | Bot against owner auth | Rate limit, lockout/backoff, generic errors, no public registration Phase 1 (wall) | Rate-limit + enumeration tests |
| Stored XSS | Malicious article HTML | Server allowlist sanitizer, CSP, URL/media validation (publishing) | XSS payload suite |
| BOLA/IDOR | Authenticated user guessing IDs | Per-request ownership checks, UUIDs (wall/publishing) | Cross-owner access tests |
| CSRF | Cross-site mutation | SameSite session cookie + CSRF token on mutations (wall) | CSRF test |
| Malicious upload | Oversized/wrong-MIME media | MIME sniffing, size caps, private bucket, gateway auth (publishing) | Upload validation tests |
| Public→Private leak | CDN/R2/search caches | Gateway checks current permission, deny-on-error, no-store private (publishing) | Revocation E2E |
| Cost amplification | Bot traffic / AI submission abuse | Rate limits, upload/AI caps, budget alerts (publishing/integration) | Limit tests + alert drill |
| Prompt injection in sources | Malicious web/PDF content | Sources are data, never instructions; scoped token, human review (Muse integration) | Injection fixture test |
| Session theft/expiry | Stolen cookie | HttpOnly/Secure/SameSite, expiry + revocation (wall) | Session lifecycle tests |

## M2 — Media split

Two R2 groups, created in `establish-research-publishing-pipeline` (not in
foundation): **public assets** for media of permanently public articles
(CDN-cacheable, versioned keys) and **private media** for draft/private/
revocable content (private bucket, authorized gateway checks current
permission on every response). This keeps public cover images cacheable for
LCP while revocable media never gets a direct public URL.

## M3 — Cost model additions

The Phase 1 cost model must carry separate lines for **Neon public transfer
(egress)** and **media-gateway invocations/queries**, with stated
assumptions (egress per article render, CDN hit rate) measured on preview
before any paid-tier decision. Planning floor remains Workers Paid
$5/month only if Michael approves; foundation itself creates no paid
resource.

## M4 — Write/deploy blockers

Recorded for implementation gates (foundation resolves the first two):
B5 GitHub App Workflows permission — granted 2026-12-25 for the org
installation only. B6 Cloudflare deploy secrets — shared EssexFR token +
account ID added to both repos by Michael 2026-12-25; values verify only
when preview deploy first runs after merge. B7 Neon project provisioning —
Michael creates/approves at `establish-research-database`; no Neon resource
in foundation. B8 R2 bucket creation (public/private split) — at publishing
change, with Michael's approval.

## M5 — Security test matrix + licence audit

`validate-phase-one-research-platform` must include, each with a scenario:
CSRF, BOLA/IDOR, stored XSS, SQLi, SSRF, session expiry/revocation,
public→private cache/R2 leak, upload MIME/size, rate limiting, credential
stuffing, prompt-injection fixture. Licence audit starts in foundation:
`THIRD_PARTY_NOTICES.md` in each repo, dependency inventory with
licence/version, regenerated on dependency changes; full SBOM before
release.

## Rollback

Foundation is new files in empty repos on feature branches. Rollback is
closing the PRs unmerged, or reverting the merge commit; no production
system is touched.

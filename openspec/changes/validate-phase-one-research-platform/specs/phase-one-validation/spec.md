# Phase 1 validation

## ADDED Requirements

### Requirement: Regression gates pass on the validated commits [PV-01]
Both repositories at the validated `main` commits SHALL pass `pnpm install --frozen-lockfile`, typecheck, unit tests, build and wrangler dry-run, and every OpenSpec change SHALL validate strictly; the validated commits and preview deploy runs SHALL be recorded in the evidence.

#### Scenario: Gate failure blocks the readiness verdict
- **WHEN** any regression gate fails at the validated commit
- **THEN** the readiness report is not marked preview-ready and the failure is listed as a blocker

### Requirement: Functional preview flows work end to end [PV-02]
On the deployed preview Workers the owner SHALL be able to log in, create/publish/revoke/re-publish a public article, import a draft, and submit via a scoped token; public blog, reader, sitemap, public media, Wall pages, health and design-system routes SHALL respond correctly and existing routes SHALL be unchanged.

#### Scenario: Publish and revoke are visible without a rebuild
- **WHEN** an article is published, then revoked, then published again
- **THEN** it appears on the blog, disappears on revoke, and reappears after re-publish with no deployment or rebuild

### Requirement: Security checks prove private data stays private [PV-03]
Validation SHALL confirm: private/draft articles absent from blog, sitemap and public media; direct backend API calls without the internal secret return 404; cross-origin POSTs return 403; revoked tokens return 401; session cookies are HttpOnly/Secure/SameSite host-only; private responses are no-store; public responses are no-store in Phase 1.

#### Scenario: Private draft probe
- **WHEN** a validator requests a private draft article through the public blog and media endpoints
- **THEN** the responses are 404 or omit the draft entirely, and the listing and sitemap do not mention it

### Requirement: Accessibility and visual checks pass [PV-04]
Representative public and owner pages SHALL be checked with axe-core (WCAG 2.0/2.1/2.2 A and AA tags) at desktop, tablet and mobile viewports, with no horizontal overflow, no console errors, visible keyboard focus, reduced-motion compliance and screenshots retained; real Safari CUA SHALL be attempted and its outcome recorded honestly.

#### Scenario: Safari CUA unavailable
- **WHEN** the real Safari CUA capture cannot be completed in the environment
- **THEN** the report records the gap and relies only on the WebKit-engine fallback without claiming Safari CUA passed

### Requirement: Performance is reported honestly as lab measurements [PV-05]
Lab TTFB, FCP, LCP and CLS SHALL be measured on preview and compared with the locked targets; INP, field p75 data, cache-hit rate and cache-hit TTFB SHALL be marked not measured or not applicable, and no target SHALL be claimed as achieved from a single lab run.

#### Scenario: Cache-hit target without CDN cache
- **WHEN** the preview serves public HTML with `Cache-Control: no-store`
- **THEN** cache-hit TTFB and cache-hit rate are reported as not applicable, not as passed

### Requirement: Rollback and recovery limits are documented [PV-06]
The report SHALL include a rollback decision table for leaks, auth/token compromise, route conflicts, migration issues, R2 failure and cost/quota events, and SHALL state that database backup/restore, RPO/RTO, pooled-connection leak testing, self-host rehearsal and usage alerts remain unverified or gated.

#### Scenario: Backup not verified
- **WHEN** no backup job or restore drill exists
- **THEN** database recovery is reported as unverified and listed as a release blocker, while dev-branch migration reversibility is reported from actual tests

### Requirement: Release readiness report without releasing [PV-07]
The change SHALL produce a release readiness report tied to the validated SHAs and SHALL NOT perform production deployment, DNS/cutover, Neon production-branch changes or any release action; the release remains a separate gated change.

#### Scenario: Report scope check
- **WHEN** the validation change is reviewed
- **THEN** it contains only the OpenSpec change and the report document, with no product code, workflow, DNS or production-database change

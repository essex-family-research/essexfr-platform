# EssexFR Research Platform

Public Research Blog and Personal Wall for Essex Family Research.

Writing, integrating or publishing a blog article? Follow
**[`docs/blog-article-checklist.md`](docs/blog-article-checklist.md)** —
inventory → Muse Spark research/images → MiMo Flash write/integrate/test →
layout + Discover slideshow + SEO/social acceptance → DeepSeek QA → Muse
Spark polish → exact-SHA sign-off. The regression tests listed there are the
machine check that every article meets the standard.

## Status

Foundation merged (OpenSpec change `initialize-research-platform-foundation`).
Database topology decided 2026-12-25: option C — one Neon project in Phase 1
with schemas per module (see `docs/architecture.md` and OpenSpec change
`establish-research-database`). Michael approved option C and manually
created the Neon project `essexfr-platform` (Free plan, AWS US West 2
(Oregon), PostgreSQL 18, PostgreSQL only, default branch `production`;
Project ID `late-band-72193016`, Organisation ID
`org-broad-bread-41363774` — identifiers for the record, not credentials).
The documentation PR recording this decision is pending Michael's merge.

The database half is merged in `editorial-studio` (main `9c3ba57`, migration
0001–0004 on the Neon dev branch). This repository now also carries the
**owner-only Personal Wall frontend** (OpenSpec change
`build-secure-personal-research-wall`): `/wall`, `/wall/login`, `/wall/setup`
and `/wall/logout`, server-rendered with the existing design system, calling
the `editorial-studio` preview Worker through an `EDITORIAL_STUDIO` Service
Binding with an `INTERNAL_BINDING_SECRET` header the Worker sets itself. The
browser never talks to the backend directly. Every `/wall*` response is
server-side session-gated first, `Cache-Control: private, no-store`,
`Vary: Cookie`, `noindex` (preview only). This branch also adds the **owner publishing/review UI** (OpenSpec
`establish-research-publishing-pipeline`): `New draft`, `/wall/articles/:id`
(safe markdown preview, citations with public-approval toggles, revision
history, provenance, review history, submit-review/approve/publish/revoke/
archive actions with explicit confirmations, add-revision with optimistic
concurrency), owner-only `/wall/media/:id` proxy, and the public
service-to-service `POST /api/research/submissions` ingress (Bearer token
forwarded to the backend; internal secret added server-side). The safe
markdown renderer lives in `src/research/markdown.ts`. This branch also adds the **Public Research Blog** (OpenSpec
`build-public-research-blog`): `/blog` (hero, featured research, category chips,
latest cards, search, pagination), `/blog/category/:slug`, `/blog/tag/:slug`,
`/blog/:slug` reader (safe markdown, citations, reading time, taxonomy),
`/sitemap.xml` (canonical production URLs only), `/robots.txt` (preview
disallow) and `/media/<uuid>` (public media gateway proxy). Preview pages stay
`noindex`; canonical/Open Graph use `https://www.essexfamilyresearch.org`.
Phase 1 serves SSR with `Cache-Control: no-store`; CDN/static caching is gated
on a global revocation proof at production cutover. Cards are text-only
(no cover projection yet). This branch also adds the **Muse research publishing integration fallback**
(OpenSpec `integrate-muse-research-publishing`): owner manual import at
`/wall/import` (paste contract JSON or minimal fields → PRIVATE DRAFT or
PENDING_REVIEW, never auto-published, idempotent) and `docs/muse-integration.md`
(capability table — live Muse E2E **BLOCKED** on capability evidence — scoped
token lifecycle, submission contract, prompt-injection rule, RAG public
boundary, rollback). Backups, monitoring/usage capture and benchmarks are
still later Phase 1 work; Neon `production` remains untouched.

Guardrails: this change touches no Neon resource — no writes, schema
changes, or experimental workloads. Agents must not touch the Neon project's
`production` branch — experiments use a child/dev branch or local
PostgreSQL. Any future production-branch work (scheduled read-only backup
dump or usage capture, production benchmark/stress, or anything else) is not
authorised here and needs Michael's explicit approval in the implementation
change. Do not create another Neon project, upgrade the plan, enable Neon
Managed Auth or other additional backend services, or record connection
strings/secret values without Michael's explicit approval.

## Shared design system and maintenance

The shared design system and Engineering Standards are pinned from the
canonical repository
[`essex-family-research/essexfr-design-system`](https://github.com/essex-family-research/essexfr-design-system)
(v1.0.0, source tree `a84aca5f91bd8f964653c32af6755f2ac662044197bf04b805151ceb1e9b2e21`).
See [`docs/design-system-pin.md`](docs/design-system-pin.md) for the pin,
the official-manifest check and the owner-gated release tag follow-up. Human
maintenance procedures (tokens, icons, Menubar/Footer, regenerate/check,
consumer pin update/rollback, Worker build/deploy/rollback) live in the
canonical
[`docs/human-maintenance-guide.md`](https://github.com/essex-family-research/essexfr-design-system/blob/main/docs/human-maintenance-guide.md).

## Commands

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm build
pnpm exec wrangler deploy --dry-run --config wrangler.preview.jsonc
```

## Deployment

- Pull requests into `main` run CI (typecheck, tests, build; no secrets).
- Merging into `main` deploys the **preview** Worker
  (`essexfr-platform-preview` on workers.dev) via GitHub Actions.
- There is no production deploy workflow. Production routing/DNS requires
  Michael's explicit approval in a later change.

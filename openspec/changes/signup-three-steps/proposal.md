# signup-three-steps — proposal

Status: implementation on feature branch `feat/signup-three-steps` of
`essexfr-platform` (main baseline `db1c274`). Platform-only change: no
`editorial-studio` change, no database migration, no new secret, no new
dependency, no production route, no workflow/branch-protection change.
Master OpenSpec lives only in `essexfr-platform`.

## Why

PR #12 (`add-auth-pages`, merged `db1c274`) shipped `/wall/signup` as a
one-page invite-only form with a decorative three-segment progress bar.
Michael asked for a REAL three-step flow exactly like his Create account
reference ("Three short steps. Private by default."), with the Community Rules
agreement on Step 3 and the full Community Rules text in a centred modal.
The same batch also carries two small fixes from the auth-pages QA (Q3
forgot-password duplicate message, Q4 shell footer `Create free account` CTA
on an invite-only site) and Michael's two supplements: the sign-in / sign-up /
forgot card must fit the viewport at EVERY screen size (never larger than the
screen; measured QA table at 1440×900, 1280×700, 820×1180, 768×1024, 390×700,
360×640; only the Community Rules popover's inner content region may scroll).

Constraints unchanged: **D3 invite-only beta, NO public registration** (the
valid 3-step submission keeps today's honest closed behaviour — nothing is
created, nothing is stored) and **D7** (no new secrets).

## What changes (essexfr-platform, v50 mode only)

- **`/wall/signup` real 3-step form** (one `<form method="post">`, three step
  panels): Step 1 `Full Name` + `Address`; Step 2 `Invite code` + `Email` +
  `Password` + `Re-enter Password` (invite-only notice kept visible); Step 3
  one required checkbox with the exact agreement sentence (full name injected
  live via `textContent`) and a `Community Rules` trigger opening a native
  `<dialog>` modal (Centred, close button top-right, Esc closes, focus moves in
  and returns, inner content scrolls only, fits 390 without horizontal
  overflow) containing the FULL VERBATIM `Community_Rules.txt` text (all 11
  sections). No Terms of Service document/link is invented.
- **Client script** `src/wall/signup-script.ts`: vanilla ES5 inline script on
  `/wall/signup` only, allowed by its own CSP SHA-256 hash beside the shell
  hash (never `unsafe-inline`); step navigation, per-step validation with
  inline `role="alert"` errors + `aria-describedby` + focus first invalid,
  Back preserves values, live dynamic name, progress `aria-label`
  `Step X of 3`, terms checkbox gates the submit button, dialog open/close.
  No localStorage/sessionStorage/cookies/network. No-JS fallback: all three
  steps are visible in order, the final `Create account` button submits, and
  the Community Rules text is shown in-flow (readable, no JS needed).
- **Server-side validation** in `POST /wall/signup` before any backend call:
  full name, address, invite code present, email format, password ≥ 12,
  re-enter matches, terms accepted; each failure is a 400 page with a clear
  `role="alert"` message outside the steps, creates nothing, makes no backend
  call, never echoes password / re-enter password / invite code / address (nor
  name or email). Valid submissions keep today's behaviour byte-for-byte:
  only `{name, email, password}` forwarded to `POST /api/auth/sign-up/email`,
  4xx → 403 honest invite-only message (identical for every email), 429 → 429,
  unexpected 2xx / 5xx / throw → 503 deny page with no cookie relayed.
- **Address storage**: the studio schema has no member address column and this
  change adds no migration and stores nothing (no orphan PII while no account
  can be created). Address is never logged, forwarded or echoed. V50-03 must
  add the column + consent fields when registration opens.
- **Viewport fit / responsiveness for all three auth pages** (login, signup
  Steps 1–3, forgot): compact auth-only shell variant (`body.auth-shell`,
  compact header), height-aware CSS compaction (shorter spacing/photo/inputs
  first; readable type kept; tap targets ≥ 44px), fluid card width
  (`min()`/`clamp()`/vw caps), two halves ≥ 900px and stacked below with a
  height-aware photo banner; the card and primary button fit inside the
  viewport at 1440×900, 1280×700, 820×1180, 768×1024, 390×700 and 360×640 with
  no horizontal overflow and no page scroll needed to reach the card/button.
  The full shared footer stays below the card (as in the reference).
- **Shell footer fix**: v50 footer About link `Create free account` →
  `essexfr.org/account` becomes `Join with an invitation` → `/wall/signup`;
  it is omitted for signed-in app-context pages (owner present) so no sign-up
  CTA is shown to a signed-in member. Legacy (`V50_SHELL=off`) footer bytes and
  golden fixtures are untouched.
- **Forgot-password duplicate fix**: an unavailable `POST /wall/forgot`
  re-render shows the honest unavailable message ONCE (as the `role="alert"`
  summary only); `GET /wall/forgot` wording/status notice is unchanged.

## Out of scope

V50-03, invite/member system, public registration, opening sign-up, storing
address or terms acceptance, Terms of Service document, database migration,
Google/Passkey, reset-password landing page, new secrets, R2 objects,
production/DNS, editing `Community_Rules.txt`.

## Rollback

`V50_SHELL=off` keeps the Phase 1 legacy login/setup/deny pages byte-identical
and `/wall/signup` + `/wall/forgot` answer the Phase 1 JSON 404. Reverting the
feature branch commit restores the PR #12 behaviour.

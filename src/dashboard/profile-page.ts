// Integrator — the composed `/wall/profile` dashboard page (CONTRACT §Integrator).
//
// One document = dashboard shell (A) wrapping: heading + success/error banner
// (mockup) + summary card + section pills (B) + exactly one panel selected by
// `?section=` (B/C/D). Server-rendered: the section is a plain link, so the page
// works without JavaScript; the three panel scripts only enhance it.
//
// CSP: the page runs the shell script plus ALL THREE panel scripts regardless of
// the active section (each is a null-guarded IIFE that no-ops when its markup is
// absent), so one stable combined hash covers every section — no per-section CSP
// drift. `PROFILE_PAGE_EXTRA_SCRIPT` is that exact concatenation and
// `PROFILE_PAGE_EXTRA_HASH` its base64 SHA-256, recomputed by
// profile-page.test.ts.

import { escapeHtml } from "../design/components";
import type { DashboardSection, ProfileSnapshot } from "./types";
import {
  DASHBOARD_SCRIPT_HASH,
  renderDashboardPage,
  type DashboardPageOptions,
} from "./shell";
import {
  PROFILE_CSS,
  renderProfileHeading,
  renderProfileSummary,
  renderSectionPills,
} from "./profile-summary";
import { PROFILE_SCRIPT, renderProfilePanel } from "./profile-panel";
import {
  PANELS_C_CSS,
  PANELS_C_SCRIPT,
  renderPhotoDialog,
} from "./photo-panel";
import { renderEmailPanel } from "./email-panel";
import { renderPasswordPanel } from "./password-panel";
import {
  PANELS_D_CSS,
  PANELS_D_SCRIPT,
  renderPrivacyPanel,
} from "./privacy-panel";
import { renderDeletePanel } from "./delete-panel";

/** The six valid `?section=` values; anything else falls back to `profile`. */
export const DASHBOARD_SECTIONS: readonly DashboardSection[] = [
  "profile",
  "photo",
  "email",
  "password",
  "privacy",
  "delete",
];

export function parseDashboardSection(raw: string | null): DashboardSection {
  return (DASHBOARD_SECTIONS as readonly string[]).includes(raw ?? "")
    ? (raw as DashboardSection)
    : "profile";
}

/**
 * The one extra inline <script> emitted after DASHBOARD_SCRIPT on every
 * profile section: the three panel scripts concatenated in a fixed order.
 */
export const PROFILE_PAGE_EXTRA_SCRIPT = `${PROFILE_SCRIPT}\n${PANELS_C_SCRIPT}\n${PANELS_D_SCRIPT}`;

/**
 * Base64 SHA-256 of PROFILE_PAGE_EXTRA_SCRIPT — pinned literal, recomputed by
 * profile-page.test.ts so any drift in the three panel scripts fails the suite
 * (same convention as DASHBOARD_SCRIPT_HASH / PROFILE_SCRIPT_HASH).
 */
export const PROFILE_PAGE_EXTRA_HASH =
  "2/f0Xo+ZGNl0TPijTpV2JbTvU4vrpYnl/By3n3VuuYA=";

export interface ProfilePageCspOptions {
  /** Reserved for future per-section trimming; unused today (always all three). */
  section?: DashboardSection;
}

/** All inline-script hashes the /wall/profile CSP must allow. */
export function profilePageScriptHashes(
  _opts?: ProfilePageCspOptions,
): string[] {
  return [DASHBOARD_SCRIPT_HASH, PROFILE_PAGE_EXTRA_HASH];
}

export interface DashboardProfilePageOptions {
  section: DashboardSection;
  /** Success notice code (rendered as the mockup green banner), if any. */
  notice?: string | null;
  /** Inline error already mapped to display copy for the active panel. */
  error?: string | null;
  /** Email-change pending state (only consulted on the `email` section). */
  emailPending?: { emailNew: string; pendingToken: string } | null;
  /** Values the member just typed, replayed after a failed POST. */
  draft?: Partial<ProfileSnapshot>;
}

const CHECK_ICON =
  '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 6 9 17l-5-5"/></svg>';

/** Mockup success banner (`#eaf7ee` / `#1f6b35`); dismissible via the script. */
function noticeBanner(message: string): string {
  return `<div class="pf-notice" role="status" data-pf-notice>${CHECK_ICON}<p class="pf-notice-text">${escapeHtml(
    message,
  )}</p></div>`;
}

/**
 * Mockup: EVERY section panel sits in the same white card (24px radius,
 * p-6/sm:p-8, ring-1 ring-black/5, mt-4 under the pills) — `.pf-card .pf-panel`
 * is exactly that card. The Profile panel already renders its own wrapper, so
 * the C/D panels (photo/email/password/privacy/delete) are wrapped HERE at the
 * composition level — the panel renderers keep their fragment markup and there
 * is never a card inside a card.
 */
function wrapPanelCard(panelHtml: string): string {
  return `<div class="pf-card pf-panel">\n${panelHtml}\n</div>`;
}

function panelFor(
  section: DashboardSection,
  snapshot: ProfileSnapshot,
  opts: DashboardProfilePageOptions,
): string {
  const error = opts.error ?? null;
  switch (section) {
    case "photo":
      // The Photo panel lives in the centred dialog rendered under the summary.
      return "";
    case "email":
      return wrapPanelCard(
        renderEmailPanel(snapshot, {
          error,
          pendingToken: opts.emailPending?.pendingToken ?? null,
          pendingEmail: opts.emailPending?.emailNew ?? null,
        }),
      );
    case "password":
      return wrapPanelCard(renderPasswordPanel({ error }));
    case "privacy":
      return wrapPanelCard(renderPrivacyPanel(snapshot, { error }));
    case "delete":
      return wrapPanelCard(renderDeletePanel(snapshot, { error }));
    case "profile":
    default:
      // renderProfilePanel already emits `<section class="pf-card pf-panel">`.
      return renderProfilePanel(snapshot, { error });
  }
}

/** Extra CSS only the success banner needs (panels ship their own styles). */
const NOTICE_CSS = `
.pf-notice { display: flex; align-items: flex-start; gap: 10px; margin-top: 20px; border-radius: 16px; background: #eaf7ee; color: #1f6b35; padding: 12px 16px; font-size: 14px; font-weight: 500; }
.pf-notice svg { flex: none; margin-top: 1px; }
.pf-notice-text { margin: 0; min-width: 0; overflow-wrap: anywhere; }
`;

/**
 * The full `/wall/profile` HTML document for the active `?section=`.
 * `snapshot` is the member's OWN private data — only ever rendered behind the
 * session gate with `Cache-Control: private, no-store`.
 */
export function renderDashboardProfilePage(
  snapshot: ProfileSnapshot,
  opts: DashboardProfilePageOptions,
): string {
  const section = opts.section;
  const main = [
    renderProfileHeading({ dirty: false }),
    opts.notice ? noticeBanner(opts.notice) : "",
    renderProfileSummary(snapshot),
    renderPhotoDialog(snapshot, {
      open: section === "photo",
      error: section === "photo" ? (opts.error ?? null) : null,
    }),
    renderSectionPills(section),
    panelFor(section, snapshot, opts),
  ]
    .filter((chunk) => chunk !== "")
    .join("\n");

  const pageOpts: DashboardPageOptions = {
    title: "Profile & settings",
    user: {
      displayName: snapshot.displayName,
      username: snapshot.username,
      email: snapshot.email,
      avatarUrl: snapshot.avatarUrl,
      avatarTheme: snapshot.avatarTheme,
      role: snapshot.role,
      grant: snapshot.grant ?? null,
    },
    activeNav: "profile",
    main,
    extraCss: `${PROFILE_CSS}\n${PANELS_C_CSS}\n${PANELS_D_CSS}\n${NOTICE_CSS}`,
    extraScript: PROFILE_PAGE_EXTRA_SCRIPT,
  };
  return renderDashboardPage(pageOpts);
}

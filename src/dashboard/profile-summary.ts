// Brief B — dashboard summary + section pills (mockup Profile_Dashboard).
//
// The `/wall/profile` page in the dashboard shell is composed as: heading ->
// summary card -> section pills -> one panel (rendered per ?section= by the
// integrator). This module owns the shared PROFILE_CSS (heading, summary,
// pills AND the panel form styles reused by profile-panel.ts), the
// completeness rule and the three pure renderers above the panel.
//
// Everything is server-rendered HTML: section switching is a plain
// `?section=...` link, so the page works with JavaScript disabled; the
// PROFILE_SCRIPT in ./profile-panel.ts only adds the unsaved-changes dot,
// the live completeness ring, the username check/tooltip and the About
// counter. Visual spec: Michael's mockup (colors in the contract — the
// :root block below mirrors mockup/index.css exactly).

import { escapeAttr, escapeHtml } from "../design/components";
import type { AvatarTheme, DashboardSection, ProfileSnapshot } from "./types";
import { AVATAR_THEMES, initialsOf } from "./types";

// ---------------------------------------------------------------------------
// Icons (Lucide-style stroke SVG, same convention as src/shell + profile-pages)
// ---------------------------------------------------------------------------

export function pfIcon(path: string, size: number): string {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
}

const USER_PATH =
  '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>';
const CAMERA_PATH =
  '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3.5"/>';
const MAIL_PATH = '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>';
const LOCK_PATH =
  '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>';
const SHIELD_PATH = '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>';
const TRASH_PATH =
  '<path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>';

/** Icons the panel also needs (kept here so B ships one icon vocabulary). */
export const PF_ICONS = {
  user: USER_PATH,
  camera: CAMERA_PATH,
  mail: MAIL_PATH,
  lock: LOCK_PATH,
  shield: SHIELD_PATH,
  trash: TRASH_PATH,
  check: '<path d="M20 6 9 17l-5-5"/>',
  alert:
    '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  rotateCcw: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
} as const;

// ---------------------------------------------------------------------------
// Sections (labels/icons y chang mockup SECTIONS)
// ---------------------------------------------------------------------------

const SECTIONS: { id: DashboardSection; label: string; icon: string }[] = [
  { id: "profile", label: "Profile", icon: USER_PATH },
  { id: "photo", label: "Photo", icon: CAMERA_PATH },
  { id: "email", label: "Email", icon: MAIL_PATH },
  { id: "password", label: "Password", icon: LOCK_PATH },
  { id: "privacy", label: "Privacy", icon: SHIELD_PATH },
  { id: "delete", label: "Delete account", icon: TRASH_PATH },
];

/** Valid handle: 3–30 letters, numbers or underscores (mockup rule). */
export const USERNAME_RE = /^[a-zA-Z0-9_]{3,30}$/;

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

/**
 * Summary + heading + pills + panel form styles (shared by every dashboard
 * settings panel — C/D reuse .pf-field/.pf-input/.pf-btn-primary). Token
 * values are the mockup's :root block; the literals (#c7c7cc input border,
 * #ececf0 ring track, #b0b0b8 placeholder…) are the mockup's own values.
 */
export const PROFILE_CSS = `
:root {
  --paper: #f5f5f7;
  --surface: #ffffff;
  --ink: #1d1d1f;
  --muted: #6e6e73;
  --line: #e4e4e9;
  --wine: #7f1028;
  --wine-deep: #5c0a1d;
  --wine-soft: #f7e8ec;
  --field: #f5f5f7;
  --green: #34c759;
}

/* Heading: breadcrumb + H1 + description + unsaved dot */
.pf-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px; }
.pf-head-main { min-width: 0; }
.pf-crumb { margin: 0; font-size: 14px; color: var(--muted); overflow-wrap: anywhere; }
.pf-crumb-sep { margin: 0 4px; color: #c7c7cc; }
.pf-crumb strong { color: var(--ink); font-weight: 600; }
.pf-head h1 { margin: 4px 0 0; font-size: clamp(1.8rem, 5vw, 2.6rem); font-weight: 600; line-height: 1.25; letter-spacing: -0.02em; color: var(--ink); }
.pf-head-desc { margin: 8px 0 0; max-width: 36rem; font-size: 15px; line-height: 1.625; color: var(--muted); }
.pf-unsaved { display: inline-flex; align-items: center; gap: 6px; padding-bottom: 4px; font-size: 12px; font-weight: 600; color: var(--wine); }
.pf-unsaved[hidden] { display: none; }
.pf-unsaved-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--wine); flex: none; }

/* White 24px cards (summary + panel) */
.pf-card { background: var(--surface); border-radius: 24px; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.05); }
.pf-summary { margin-top: 24px; padding: 24px; }
.pf-panel { margin-top: 16px; padding: 24px; }
@media (min-width: 640px) {
  .pf-summary { padding: 28px; }
  .pf-panel { padding: 32px; }
}

/* Summary card */
.pf-summary-row { display: flex; flex-wrap: wrap; align-items: center; gap: 20px; }
.pf-summary-avatar { position: relative; flex: none; }
.pf-summary-avatar .pf-avatar-face { display: flex; align-items: center; justify-content: center; width: 96px; height: 96px; border-radius: 50%; font-weight: 600; font-size: 36px; overflow: hidden; }
.pf-summary-avatar img.pf-avatar-face { object-fit: cover; }
.pf-avatar-camera { position: absolute; right: -4px; bottom: -4px; display: flex; align-items: center; justify-content: center; width: 36px; height: 36px; border-radius: 50%; background: var(--surface); color: var(--ink); box-shadow: 0 4px 10px rgba(0, 0, 0, 0.12); transition: transform 0.15s ease; }
.pf-avatar-camera:hover { transform: scale(1.05); }
.pf-summary-id { min-width: 0; flex: 1 1 13rem; }
.pf-summary-name { margin: 0; font-size: 26px; font-weight: 600; line-height: 1.25; letter-spacing: -0.01em; color: var(--ink); overflow-wrap: anywhere; }
.pf-summary-meta { margin: 4px 0 0; font-size: 14px; color: var(--muted); overflow-wrap: anywhere; }
.pf-summary-meta .pf-meta-dot { margin: 0 8px; color: #d1d1d6; }
.pf-summary-about { margin: 10px 0 0; max-width: 28rem; font-size: 15px; line-height: 1.625; color: var(--muted); overflow-wrap: anywhere; }
.pf-ring-block { display: flex; align-items: center; gap: 12px; }
.pf-ring { position: relative; width: 76px; height: 76px; flex: none; }
.pf-ring svg { display: block; width: 100%; height: 100%; transform: rotate(-90deg); }
.pf-ring .pf-ring-arc { transition: stroke-dashoffset 0.5s ease; }
.pf-ring-label { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 700; color: var(--ink); }
.pf-ring-caption { margin: 0; max-width: 110px; font-size: 13px; line-height: 1.35; color: var(--muted); }

/* Section pills: scroll horizontally on small screens, wrap on desktop */
.pf-pills { display: flex; gap: 8px; margin-top: 24px; padding-bottom: 4px; overflow-x: auto; -webkit-overflow-scrolling: touch; -ms-overflow-style: none; scrollbar-width: none; }
.pf-pills::-webkit-scrollbar { display: none; }
@media (min-width: 1024px) {
  .pf-pills { flex-wrap: wrap; overflow-x: visible; }
}
.pf-pill { display: inline-flex; align-items: center; gap: 6px; flex: none; white-space: nowrap; border-radius: 999px; padding: 8px 16px; font-size: 14px; font-weight: 500; color: var(--ink); background: var(--surface); box-shadow: 0 0 0 1px var(--line); text-decoration: none; transition: box-shadow 0.15s ease; }
.pf-pill:hover { box-shadow: 0 0 0 1px #c7c7cc; }
.pf-pill:focus-visible { outline: 2px solid var(--wine); outline-offset: 2px; }
.pf-pill.is-active, .pf-pill.is-active:hover { background: var(--ink); color: #fff; box-shadow: none; }
.pf-pill svg { flex: none; }

/* Panel */
.pf-panel h2 { margin: 0; font-size: 20px; font-weight: 600; letter-spacing: -0.01em; color: var(--ink); }
.pf-panel-lede { margin: 6px 0 0; font-size: 14px; line-height: 1.625; color: var(--muted); }
.pf-form { display: grid; gap: 20px; margin-top: 24px; }
.pf-grid { display: grid; gap: 20px; min-width: 0; }
@media (min-width: 640px) {
  .pf-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.pf-field { display: grid; gap: 6px; min-width: 0; }
.pf-field > label { font-size: 14px; font-weight: 500; color: var(--ink); }
.pf-input { width: 100%; box-sizing: border-box; border: 1px solid #c7c7cc; border-radius: 12px; background: var(--surface); padding: 12px 16px; font-family: inherit; font-size: 15px; line-height: 1.4; color: var(--ink); outline: none; transition: border-color 0.15s ease, box-shadow 0.15s ease; }
.pf-input::placeholder { color: #b0b0b8; }
.pf-input:hover { border-color: #aeaeb2; }
.pf-input:focus { border-color: var(--wine); box-shadow: 0 0 0 4px var(--wine-soft); }
textarea.pf-input { resize: none; line-height: 1.625; }

/* Username: @ prefix, green check, focus tooltip (mockup) */
.pf-user-wrap { position: relative; }
.pf-user-wrap .pf-input { padding-left: 36px; padding-right: 40px; }
.pf-at { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); font-size: 15px; color: var(--muted); pointer-events: none; }
.pf-user-check { position: absolute; right: 14px; top: 50%; transform: translateY(-50%); display: flex; color: var(--green); pointer-events: none; }
.pf-user-check[hidden] { display: none; }
.pf-user-tip { position: absolute; left: 0; top: 100%; z-index: 30; box-sizing: border-box; width: 100%; max-width: 340px; margin-top: 8px; border-radius: 12px; background: var(--surface); padding: 14px; font-size: 12px; line-height: 1.625; color: var(--muted); box-shadow: 0 12px 32px -8px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(0, 0, 0, 0.1); }
.pf-user-tip[hidden] { display: none; }

.pf-count { margin: 6px 0 0; text-align: right; font-size: 12px; color: var(--muted); }
.pf-error { display: flex; align-items: center; gap: 8px; margin: 0; border-radius: 12px; background: var(--wine-soft); padding: 12px 16px; font-size: 14px; font-weight: 500; color: var(--wine); }
.pf-error svg { flex: none; }

/* Actions: Save (wine pill) + Undo (ghost pill with RotateCcw) */
.pf-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; border-top: 1px solid var(--line); padding-top: 20px; }
.pf-btn-primary { border: 0; border-radius: 999px; background: var(--wine); color: #fff; padding: 12px 24px; font-family: inherit; font-size: 14px; font-weight: 600; cursor: pointer; transition: background-color 0.15s ease, transform 0.1s ease; }
.pf-btn-primary:hover { background: var(--wine-deep); }
.pf-btn-primary:active { transform: scale(0.98); }
.pf-btn-primary:focus-visible { outline: 2px solid var(--wine); outline-offset: 2px; }
.pf-btn-ghost { display: inline-flex; align-items: center; gap: 8px; border: 0; border-radius: 999px; background: transparent; padding: 12px 16px; font-family: inherit; font-size: 14px; font-weight: 500; color: var(--muted); cursor: pointer; transition: background-color 0.15s ease, color 0.15s ease; }
.pf-btn-ghost:hover { background: var(--field); color: var(--ink); }
.pf-btn-ghost:focus-visible { outline: 2px solid var(--wine); outline-offset: 2px; }
`;

// ---------------------------------------------------------------------------
// Completeness (mockup rule: name, valid username, phone>=8, address, about,
// email — six equal checks, rounded to a whole percent)
// ---------------------------------------------------------------------------

export function profileCompleteness(p: ProfileSnapshot): number {
  const checks = [
    p.displayName.trim().length > 0,
    p.username !== null && USERNAME_RE.test(p.username),
    (p.phone ?? "").trim().length >= 8,
    (p.address ?? "").trim().length > 0,
    (p.biography ?? "").trim().length > 0,
    p.email.trim().length > 0,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

// ---------------------------------------------------------------------------
// Heading
// ---------------------------------------------------------------------------

export function renderProfileHeading(opts: { dirty?: boolean } = {}): string {
  const dirty = opts.dirty === true;
  return `<div class="pf-head">
      <div class="pf-head-main">
        <p class="pf-crumb">Account <span class="pf-crumb-sep">/</span> <strong>Profile &amp; settings</strong></p>
        <h1>Profile &amp; settings</h1>
        <p class="pf-head-desc">Everything about your account in one place — your details, photo, sign-in and privacy. Changes save only when you press the button on each card.</p>
      </div>
      <span class="pf-unsaved" data-pf-unsaved role="status"${dirty ? "" : " hidden"}><span class="pf-unsaved-dot" aria-hidden="true"></span>Unsaved changes</span>
    </div>`;
}

// ---------------------------------------------------------------------------
// Summary card (avatar 96px + camera -> ?section=photo, name 26px,
// @handle · Member/Owner, about, completeness ring 76px)
// ---------------------------------------------------------------------------

function avatarFace(p: ProfileSnapshot, sizePx: number, fontPx: number): string {
  const theme = AVATAR_THEMES[p.avatarTheme];
  const style = `background:${theme.bg};color:${theme.fg};box-shadow:0 0 0 2px var(--surface, #fff), 0 0 0 4px ${theme.ring};width:${sizePx}px;height:${sizePx}px;font-size:${fontPx}px;`;
  if (p.avatarUrl) {
    return `<img class="pf-avatar-face" src="${escapeAttr(p.avatarUrl)}" alt="" width="${sizePx}" height="${sizePx}" style="${escapeAttr(style)}">`;
  }
  return `<span class="pf-avatar-face" aria-hidden="true" style="${escapeAttr(style)}">${escapeHtml(initialsOf(p.displayName))}</span>`;
}

export function renderProfileSummary(p: ProfileSnapshot): string {
  const pct = profileCompleteness(p);
  const ringC = 2 * Math.PI * 30;
  const offset = ringC - (ringC * pct) / 100;
  const roleLabel = p.role === "OWNER" ? "Owner" : "Member";
  const name = p.displayName.trim() || "Your profile";
  const about = (p.biography ?? "").trim();

  return `<section class="pf-card pf-summary">
      <div class="pf-summary-row">
        <div class="pf-summary-avatar">
          ${avatarFace(p, 96, 36)}
          <a class="pf-avatar-camera" href="?section=photo" aria-label="Change photo" title="Change photo">${pfIcon(CAMERA_PATH, 16)}</a>
        </div>
        <div class="pf-summary-id">
          <p class="pf-summary-name">${escapeHtml(name)}</p>
          <p class="pf-summary-meta">@${escapeHtml(p.username ?? "username")}<span class="pf-meta-dot" aria-hidden="true">·</span>${roleLabel}</p>
          ${
            about
              ? `<p class="pf-summary-about">${escapeHtml(about)}</p>`
              : ""
          }
        </div>
        <div class="pf-ring-block">
          <div class="pf-ring" data-pf-ring data-pf-has-email="${p.email.trim().length > 0 ? "true" : "false"}">
            <svg viewBox="0 0 72 72" aria-hidden="true" focusable="false">
              <circle cx="36" cy="36" r="30" fill="none" stroke="#ececf0" stroke-width="6"></circle>
              <circle class="pf-ring-arc" data-pf-ring-arc cx="36" cy="36" r="30" fill="none" stroke="var(--wine)" stroke-width="6" stroke-linecap="round" stroke-dasharray="${ringC}" stroke-dashoffset="${offset}"></circle>
            </svg>
            <span class="pf-ring-label" data-pf-ring-label>${pct}%</span>
          </div>
          <p class="pf-ring-caption">Profile completeness</p>
        </div>
      </div>
    </section>`;
}

// ---------------------------------------------------------------------------
// Section pills (links, no JS required — active = ink pill + aria-current)
// ---------------------------------------------------------------------------

export function renderSectionPills(active: DashboardSection): string {
  const pills = SECTIONS.map((s) => {
    const isActive = s.id === active;
    return `<a href="?section=${s.id}" class="pf-pill${isActive ? " is-active" : ""}"${
      isActive ? ' aria-current="page"' : ""
    }>${pfIcon(s.icon, 15)}${escapeHtml(s.label)}</a>`;
  }).join("\n      ");
  return `<nav class="pf-pills" aria-label="Settings sections">
      ${pills}
    </nav>`;
}

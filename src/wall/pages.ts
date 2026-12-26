// Server-rendered pages for the owner-only Personal Wall: /wall, /wall/login,
// /wall/setup and safe deny pages. They reuse the existing design system
// (tokens, inline CSS, menubar/footer, burger menu); burgundy #8b071c is the
// only accent and separation is background-only (no borders/dividers). Every
// page is noindex. No private data is ever placed in static assets.

import {
  designCss,
  escapeAttr,
  escapeHtml,
  renderFooter,
  renderMenubar,
} from "../design/components";
import { MENU_SCRIPT } from "../design/menu";
import { WALL_TABS, type WallArticlesData, type WallOwnerSummary, type WallTab } from "./backend";

const WALL_CSS = `
.wall-hero { padding-top: clamp(40px, 6vw, 72px); }
.wall-profile { display: flex; gap: 20px; align-items: center; flex-wrap: wrap; background: var(--colors-surface); border-radius: var(--radius-card); padding: 24px; box-shadow: var(--shadows-card); }
.wall-avatar { width: 64px; height: 64px; border-radius: var(--radius-pill); background: var(--colors-cream); color: var(--colors-accent); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 1.4rem; flex: none; }
.wall-profile-body { flex: 1; min-width: 220px; }
.wall-profile-name { margin: 0 0 4px; font-weight: 700; color: var(--colors-title); font-size: 1.1rem; }
.wall-profile-role { margin: 0 0 8px; color: var(--colors-gray); font-size: var(--type-small); }
.wall-profile-bio { margin: 0 0 6px; }
.wall-placeholder-note { color: var(--colors-gray); font-size: var(--type-small); margin: 0; }
.wall-logout { margin: 0; }
.wall-actions { display: flex; justify-content: flex-end; margin-top: 16px; }
.wall-tabs { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 24px; padding: 0; list-style: none; }
.wall-tab { display: inline-flex; align-items: center; min-height: 44px; padding: 8px 16px; border-radius: var(--radius-pill); background: var(--colors-tile); color: var(--colors-ink); text-decoration: none; font-weight: 600; font-size: var(--type-small); transition: background-color var(--motion-durations-fast) var(--motion-easing-standard); }
.wall-tab:hover { background: var(--colors-cream); color: var(--colors-accent); }
.wall-tab[aria-current="page"] { background: var(--colors-accent); color: var(--colors-on-accent); }
.wall-tab[aria-current="page"]:focus-visible { box-shadow: inset 0 0 0 2px var(--colors-on-accent); }
.wall-count { font-weight: 500; margin-left: 6px; }
.wall-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
.wall-item { background: var(--colors-surface); border-radius: var(--radius-card); padding: 20px 22px; box-shadow: var(--shadows-card); }
.wall-item-title { margin: 0 0 10px; font-size: 1.15rem; }
.wall-item-meta { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; margin: 0; color: var(--colors-gray); font-size: var(--type-small); }
.wall-badge { display: inline-flex; align-items: center; padding: 4px 12px; border-radius: var(--radius-pill); font-weight: 600; font-size: var(--type-small); background: var(--colors-tile); color: var(--colors-ink); }
.wall-badge--public { background: var(--colors-cream); color: var(--colors-accent); }
.wall-alert { background: var(--colors-cream); color: var(--colors-ink); border-radius: var(--radius-control); padding: 14px 18px; margin: 0 0 20px; }
.wall-alert strong { color: var(--colors-accent); }
.wall-empty { background: var(--colors-tile); border-radius: var(--radius-card); padding: 24px; }
.wall-form { max-width: 460px; display: grid; gap: 16px; }
.wall-field { display: grid; gap: 6px; }
.wall-field label { font-weight: 600; color: var(--colors-title); }
.wall-field input { min-height: 48px; width: 100%; padding: 12px 14px; border: 0; border-radius: var(--radius-control); background: var(--colors-tile); color: var(--colors-ink); font: inherit; }
.wall-field input:focus-visible { outline: 2px solid var(--colors-accent); outline-offset: 2px; background: var(--colors-surface); }
.wall-hint { margin: 0; color: var(--colors-gray); font-size: var(--type-small); }
.wall-form button.btn { border: 0; }
.wall-form button.btn--secondary { border: 2px solid var(--colors-accent); }
.wall-narrow { max-width: 640px; }
`;

const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  PENDING_REVIEW: "Pending review",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
};

const TAB_LABELS: Record<WallTab, string> = {
  all: "All Research",
  published: "Published",
  private: "Private",
  drafts: "Drafts",
  pending: "Pending Review",
};

function renderShell(title: string, main: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(title)} — Essex Family Research</title>
<style>
${designCss()}
${WALL_CSS}
</style>
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
${renderMenubar()}
<main id="main">
${main}
</main>
${renderFooter()}
<script>${MENU_SCRIPT}</script>
</body>
</html>`;
}

function formatDate(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "O";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return `${first}${last}`.toUpperCase().slice(0, 2);
}

export function renderLoginPage(options: { error?: string; notice?: string } = {}): string {
  const notice = options.notice
    ? `<p class="wall-alert" role="status">${escapeHtml(options.notice)}</p>`
    : "";
  const error = options.error
    ? `<p class="wall-alert" role="alert"><strong>Sign-in failed.</strong> ${escapeHtml(options.error)}</p>`
    : "";
  return renderShell(
    "Owner sign in",
    `<section class="page-section section--bg wall-hero">
  <div class="wrap wall-narrow">
    <p class="kicker">Personal research wall</p>
    <h1>Owner sign in</h1>
    <p class="section-intro">This area is for the owner of Essex Family Research. There is no public registration.</p>
    ${notice}
    ${error}
    <form class="wall-form" method="post" action="/wall/login" autocomplete="on">
      <div class="wall-field">
        <label for="login-email">Email</label>
        <input id="login-email" name="email" type="email" autocomplete="username" required maxlength="254" spellcheck="false">
      </div>
      <div class="wall-field">
        <label for="login-password">Password</label>
        <input id="login-password" name="password" type="password" autocomplete="current-password" required minlength="1" maxlength="128">
      </div>
      <div>
        <button class="btn btn--primary" type="submit">Sign in</button>
      </div>
    </form>
  </div>
</section>`,
  );
}

export function renderSetupPage(options: {
  token?: string;
  error?: string;
  invalidLink?: boolean;
}): string {
  const token = (options.token ?? "").trim();
  if (options.invalidLink || token.length < 20) {
    return renderShell(
      "Owner setup",
      `<section class="page-section section--bg wall-hero">
  <div class="wrap wall-narrow">
    <p class="kicker">Personal research wall</p>
    <h1>Owner setup</h1>
    <p class="wall-alert" role="alert">This setup link is missing or invalid. Ask the operator for a new one-time link.</p>
  </div>
</section>`,
    );
  }
  const error = options.error
    ? `<p class="wall-alert" role="alert"><strong>Setup was not saved.</strong> ${escapeHtml(options.error)}</p>`
    : "";
  return renderShell(
    "Owner setup",
    `<section class="page-section section--bg wall-hero">
  <div class="wrap wall-narrow">
    <p class="kicker">Personal research wall</p>
    <h1>Set your owner password</h1>
    <p class="section-intro">This one-time link lets the owner choose a password. Choose it yourself; nobody else sets or knows it.</p>
    ${error}
    <form class="wall-form" method="post" action="/wall/setup" autocomplete="off">
      <input type="hidden" name="token" value="${escapeAttr(token)}">
      <div class="wall-field">
        <label for="setup-email">Owner email</label>
        <input id="setup-email" name="email" type="email" autocomplete="username" required maxlength="254" spellcheck="false">
      </div>
      <div class="wall-field">
        <label for="setup-password">New password</label>
        <input id="setup-password" name="password" type="password" autocomplete="new-password" required minlength="12" maxlength="128" aria-describedby="setup-password-hint">
        <p class="wall-hint" id="setup-password-hint">Use at least 12 characters. A long passphrase is easiest to remember.</p>
      </div>
      <div class="wall-field">
        <label for="setup-confirm">Confirm password</label>
        <input id="setup-confirm" name="confirm" type="password" autocomplete="new-password" required minlength="12" maxlength="128">
      </div>
      <div>
        <button class="btn btn--primary" type="submit">Save password</button>
      </div>
    </form>
  </div>
</section>`,
  );
}

export function renderWallPage(owner: WallOwnerSummary, data: WallArticlesData): string {
  const tabs = WALL_TABS.map(({ key, label }) => {
    const count = data.counts[key] ?? 0;
    const current = key === data.tab ? ' aria-current="page"' : "";
    return `<li><a class="wall-tab" href="/wall?tab=${key}"${current}>${escapeHtml(label)}<span class="wall-count">${escapeHtml(String(count))}</span></a></li>`;
  }).join("");

  const integrity =
    data.counts.integrityErrors > 0
      ? `<p class="wall-alert" role="alert"><strong>Data integrity warning.</strong> ${data.counts.integrityErrors} article(s) have a status and visibility combination that should not occur. They are listed only under All Research and are not treated as public.</p>`
      : "";

  const items =
    data.items.length > 0
      ? `<ul class="wall-list">${data.items
          .map((item) => {
            const badges = [
              `<span class="wall-badge">${escapeHtml(STATUS_LABELS[item.status] ?? item.status)}</span>`,
              `<span class="wall-badge${item.visibility === "PUBLIC" ? " wall-badge--public" : ""}">${escapeHtml(item.visibility === "PUBLIC" ? "Public" : "Private")}</span>`,
              item.status === "PUBLISHED" && item.visibility === "PRIVATE" && item.approved
                ? '<span class="wall-badge">Approved · not public</span>'
                : "",
              item.integrityError
                ? '<span class="wall-badge wall-badge--public">Integrity warning</span>'
                : "",
            ]
              .filter(Boolean)
              .join("");
            const meta = [
              badges,
              item.revisionNo !== null ? `<span>Revision ${escapeHtml(String(item.revisionNo))}</span>` : "",
              item.publishedAt ? `<span>Published ${escapeHtml(formatDate(item.publishedAt))}</span>` : "",
              `<span>Updated ${escapeHtml(formatDate(item.updatedAt))}</span>`,
            ]
              .filter(Boolean)
              .join("");
            return `<li class="wall-item">
        <h3 class="wall-item-title">${escapeHtml(item.title)}</h3>
        <p class="wall-item-meta">${meta}</p>
      </li>`;
          })
          .join("")}</ul>`
      : `<div class="wall-empty"><p>No research in ${escapeHtml(TAB_LABELS[data.tab])} yet.</p><p class="wall-placeholder-note">Articles appear here after they are created in the research database.</p></div>`;

  const biography = owner.biography?.trim()
    ? `<p class="wall-profile-bio">${escapeHtml(owner.biography)}</p>`
    : `<p class="wall-profile-bio wall-placeholder-note">Biography not provided yet.</p>`;

  return renderShell(
    "Personal research wall",
    `<section class="page-section section--bg wall-hero">
  <div class="wrap">
    <p class="kicker">Personal research wall</p>
    <h1>Welcome back, ${escapeHtml(owner.displayName)}</h1>
    <div class="wall-profile">
      <div class="wall-avatar" role="img" aria-label="Placeholder avatar for ${escapeAttr(owner.displayName)}">${escapeHtml(initials(owner.displayName))}</div>
      <div class="wall-profile-body">
        <p class="wall-profile-name">${escapeHtml(owner.displayName)}</p>
        <p class="wall-profile-role">Owner · placeholder avatar</p>
        ${biography}
        ${owner.hasAvatar ? "" : '<p class="wall-placeholder-note">No profile photo yet.</p>'}
      </div>
      <form class="wall-logout" method="post" action="/wall/logout">
        <button class="btn btn--secondary" type="submit">Log out</button>
      </form>
    </div>
  </div>
</section>
<section class="page-section section--tile">
  <div class="wrap">
    <h2>Your research</h2>
    <nav aria-label="Research status">
      <ul class="wall-tabs">${tabs}</ul>
    </nav>
    ${integrity}
    ${items}
  </div>
</section>`,
  );
}

export function renderDenyPage(kind: "forbidden" | "unavailable"): string {
  const title = kind === "forbidden" ? "Access denied" : "Temporarily unavailable";
  const message =
    kind === "forbidden"
      ? "This account does not have access to the personal research wall."
      : "The personal research wall cannot be reached right now. No private content is shown.";
  return renderShell(
    title,
    `<section class="page-section section--bg wall-hero">
  <div class="wrap wall-narrow">
    <p class="kicker">Personal research wall</p>
    <h1>${escapeHtml(title)}</h1>
    <p class="section-intro" role="status">${escapeHtml(message)}</p>
  </div>
</section>`,
  );
}

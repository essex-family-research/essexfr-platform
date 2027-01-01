// Server-rendered pages for the owner-only Personal Wall: /wall, /wall/login,
// /wall/setup and safe deny pages. Each page keeps its Phase 1 <main> body and
// head strings byte-identical and composes the ONE shared shell document via
// renderWallDocument: v50 (default) -> renderShellPage, legacy (V50_SHELL off)
// -> the frozen renderLegacyDocument stack. Burgundy #8b071c is the only
// accent and separation is background-only (no borders/dividers). Every page
// is noindex. No private data is ever placed in static assets.

import { escapeAttr, escapeHtml } from "../design/components";
import { renderDashboardContent } from "../dashboard/content";
import { isAvatarTheme, type DashboardNav, type DashboardUser } from "../dashboard/types";
import { renderMarkdown } from "../research/markdown";
import { legacyDesignCss, renderLegacyDocument } from "../shell/legacy";
import { renderShellPage, type ShellMode, type ShellOwner } from "../shell/shell";
import { renderSignInPage } from "./auth-pages";
import { WALL_TABS, type ArticleDetail, type WallArticle, type WallArticlesData, type WallOwnerSummary, type WallSummary, type WallTab } from "./backend";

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
.wall-field input, .wall-field textarea { min-height: 48px; width: 100%; padding: 12px 14px; border: 0; border-radius: var(--radius-control); background: var(--colors-tile); color: var(--colors-ink); font: inherit; }
.wall-field textarea { min-height: 220px; resize: vertical; line-height: 1.55; }
.wall-field input:focus-visible, .wall-field textarea:focus-visible { outline: 2px solid var(--colors-accent); outline-offset: 2px; background: var(--colors-surface); }
.wall-actions-row { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin: 16px 0 0; }
.wall-actions-row form { margin: 0; }
.wall-actions-row > form.wall-form { flex: 1 1 100%; }
.wall-detail-grid { display: grid; gap: 20px; }
.wall-panel { background: var(--colors-surface); border-radius: var(--radius-card); padding: 22px; box-shadow: var(--shadows-card); }
.wall-panel h2 { font-size: var(--type-h3); margin-bottom: 12px; }
.wall-panel h3 { font-size: 1.1rem; margin-bottom: 8px; }
.wall-preview h2 { font-size: 1.5rem; margin: 20px 0 8px; }
.wall-preview h3 { font-size: 1.25rem; margin: 18px 0 8px; }
.wall-preview h4 { font-size: 1.1rem; margin: 16px 0 6px; }
.wall-preview blockquote { margin: 12px 0; padding: 8px 16px; background: var(--colors-tile); border-radius: var(--radius-control); }
.wall-preview pre { background: var(--colors-tile); padding: 12px 14px; border-radius: var(--radius-control); overflow-x: auto; }
.wall-preview code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.92em; }
.wall-preview img { border-radius: var(--radius-fig); max-width: 100%; height: auto; }
.wall-citation { background: var(--colors-tile); border-radius: var(--radius-control); padding: 14px 16px; margin-bottom: 10px; }
.wall-citation p { margin: 0 0 6px; }
.wall-citation p:last-child { margin-bottom: 0; }
.wall-muted { color: var(--colors-gray); font-size: var(--type-small); }
.wall-inline-form { display: inline; }
.wall-radio { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; font-weight: 600; }
.wall-field .wall-radio input { width: auto; min-height: 0; }
.wall-field input[type="checkbox"] { width: 22px; height: 22px; min-height: 0; }
.wall-hint { margin: 0; color: var(--colors-gray); font-size: var(--type-small); }
.wall-form button.btn { border: 0; }
.wall-form button.btn--secondary { border: 2px solid var(--colors-accent); }
.wall-narrow { max-width: 640px; }
`;

/**
 * v50-only additions to the wall profile card (Profile & settings entry +
 * photo avatar). Kept OUT of WALL_CSS because legacy (V50_SHELL=off) output
 * must stay byte-identical to the Phase 1 golden fixtures.
 */
const WALL_PROFILE_CSS = `
.wall-profile-actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.wall-avatar--photo { object-fit: cover; background: var(--colors-tile); }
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

interface WallDocumentOptions {
  title: string;
  main: string;
  mode: ShellMode;
  context: "public" | "app";
  owner?: ShellOwner | null;
  currentPath: string;
  /** Optional page-specific stylesheet appended after WALL_CSS. */
  extraCss?: string;
  /**
   * Signed-in dashboard user (contract §Integrator). When present (and mode is
   * v50) the page renders inside the DASHBOARD shell instead of the public v50
   * shell — same `main`, only the chrome differs. activeNav is derived from
   * currentPath (My research / Write).
   */
  dashboard?: DashboardUser | null;
}

/** Sidebar item for a wall path: /wall → research; editor/import → write. */
function wallActiveNav(path: string): DashboardNav {
  if (path.startsWith("/wall/articles") || path.startsWith("/wall/import")) return "write";
  return "research";
}

/**
 * The ONE document renderer for wall pages (pages-contract § W3):
 * - legacy (V50_SHELL off): byte-exact Phase 1 outer template via the frozen
 *   renderLegacyDocument (no menubarCurrent — Phase 1 wall never set one).
 * - v50 + signed-in `dashboard`: the DASHBOARD shell (contract §Integrator),
 *   activeNav derived from the path; content/CSS unchanged.
 * - v50 (default): renderShellPage with the Community pill active; the sidebar
 *   (app context) and profile chip come from the shell.
 * Existing callers pass no extraCss, so their output stays byte-identical.
 */
/** Shell owner view: display name, real @handle (menubar v11) + avatar URL. */
export function shellOwnerOf(owner: WallOwnerSummary): ShellOwner {
  return {
    displayName: owner.displayName,
    avatarUrl: owner.hasAvatar ? `/wall/avatar/${owner.authorId}` : null,
    username: owner.username,
  };
}

/** Build the dashboard-shell user from an owner summary (owner-only pages). */
export function dashboardUserOfOwner(owner: WallOwnerSummary): DashboardUser {
  return {
    displayName: owner.displayName,
    username: owner.username,
    email: "",
    avatarUrl: owner.hasAvatar ? `/wall/avatar/${owner.authorId}` : null,
    avatarTheme: isAvatarTheme(owner.avatarTheme) ? owner.avatarTheme : "wine",
    role: "OWNER",
  };
}

/** Round avatar (photo or friendly initials fallback) for the wall profile card. */
const LOGOUT_FORM_V50 = `<form class="wall-logout" method="post" action="/wall/logout">
        <button class="btn btn--secondary" type="submit">Log out</button>
      </form>`;

/** v50 only: the Profile & settings entry beside Log out (legacy keeps Phase 1). */
const PROFILE_ACTIONS_V50 = `<div class="wall-profile-actions">
        <a class="btn btn--secondary" href="/wall/profile">Profile &amp; settings</a>
        ${LOGOUT_FORM_V50}
      </div>`;

function wallAvatar(owner: WallOwnerSummary): string {
  if (owner.hasAvatar) {
    return `<img class="wall-avatar wall-avatar--photo" src="/wall/avatar/${escapeAttr(
      owner.authorId,
    )}" alt="" width="64" height="64">`;
  }
  return `<div class="wall-avatar" role="img" aria-label="Placeholder avatar for ${escapeAttr(
    owner.displayName,
  )}">${escapeHtml(initials(owner.displayName))}</div>`;
}

function renderWallDocument(options: WallDocumentOptions): string {
  const extraCss = options.extraCss ? `\n${options.extraCss}` : "";
  if (options.mode === "legacy") {
    return renderLegacyDocument({
      headHtml: `<meta name="robots" content="noindex, nofollow">\n<title>${escapeHtml(
        options.title,
      )} — Essex Family Research</title>`,
      css: `${legacyDesignCss()}\n${WALL_CSS}${extraCss}`,
      main: options.main,
    });
  }
  if (options.dashboard) {
    return renderDashboardContent({
      title: options.title,
      user: options.dashboard,
      activeNav: wallActiveNav(options.currentPath),
      main: options.main,
      contentCss: `${WALL_CSS}${WALL_PROFILE_CSS}${extraCss}`,
    });
  }
  return renderShellPage({
    title: options.title,
    context: options.context,
    active: "community",
    currentPath: options.currentPath,
    owner: options.owner ?? null,
    main: options.main,
    extraCss: `${WALL_CSS}${WALL_PROFILE_CSS}${extraCss}`,
  });
}

/** Shared `{ mode?, owner? }` context: app iff an owner is passed, else public. */
function wallContext(context: { mode?: ShellMode; owner?: ShellOwner | null }): {
  mode: ShellMode;
  owner: ShellOwner | null;
  shell: "public" | "app";
} {
  const owner = context.owner ?? null;
  return {
    mode: context.mode ?? "v50",
    owner,
    shell: owner !== null ? "app" : "public",
  };
}

function formatDate(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function initials(name: string): string {
  // Letters only: words starting with a digit never contribute an initial
  // (same rule as shell monogram()).
  const words = name.trim().split(/\s+/).filter((word) => /^\p{L}/u.test(word));
  const first = words[0]?.[0] ?? "O";
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return `${first}${last}`.toUpperCase().slice(0, 2);
}

/**
 * `/wall/login`: v50 (default) renders the reference-design auth page from
 * `./auth-pages` (add-auth-pages AUTH-R1); legacy (`V50_SHELL=off`) keeps the
 * Phase 1 markup below byte-identical to the golden fixture.
 */
export function renderLoginPage(
  options: { error?: string; notice?: string; returnTo?: string } = {},
  mode: ShellMode = "v50",
): string {
  if (mode !== "legacy") {
    return renderSignInPage({ error: options.error, notice: options.notice, returnTo: options.returnTo });
  }
  const notice = options.notice
    ? `<p class="wall-alert" role="status">${escapeHtml(options.notice)}</p>`
    : "";
  const error = options.error
    ? `<p class="wall-alert" role="alert"><strong>Sign-in failed.</strong> ${escapeHtml(options.error)}</p>`
    : "";
  return renderWallDocument(
    {
      title: "Owner sign in",
      mode,
      context: "public",
      currentPath: "/wall/login",
      main: `<section class="page-section section--bg wall-hero">
  <div class="wrap wall-narrow">
    <p class="kicker">Personal research wall</p>
    <h1>Owner sign in</h1>
    <p class="section-intro">This area is for the owner of Essex Family Research. There is no public registration.</p>
    ${notice}
    ${error}
    <form class="wall-form" method="post" action="/wall/login" autocomplete="on">${options.returnTo ? `<input type="hidden" name="returnTo" value="${escapeAttr(options.returnTo)}">` : ""}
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
    },
  );
}

export function renderSetupPage(
  options: {
    token?: string;
    error?: string;
    invalidLink?: boolean;
  },
  mode: ShellMode = "v50",
): string {
  const token = (options.token ?? "").trim();
  if (options.invalidLink || token.length < 20) {
    return renderWallDocument(
      {
        title: "Owner setup",
        mode,
        context: "public",
        currentPath: "/wall/setup",
        main: `<section class="page-section section--bg wall-hero">
  <div class="wrap wall-narrow">
    <p class="kicker">Personal research wall</p>
    <h1>Owner setup</h1>
    <p class="wall-alert" role="alert">This setup link is missing or invalid. Ask the operator for a new one-time link.</p>
  </div>
</section>`,
      },
    );
  }
  const error = options.error
    ? `<p class="wall-alert" role="alert"><strong>Setup was not saved.</strong> ${escapeHtml(options.error)}</p>`
    : "";
  return renderWallDocument(
    {
      title: "Owner setup",
      mode,
      context: "public",
      currentPath: "/wall/setup",
      main: `<section class="page-section section--bg wall-hero">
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
    },
  );
}

export function renderWallPage(
  owner: WallOwnerSummary,
  data: WallArticlesData,
  mode: ShellMode = "v50",
  dashboard?: DashboardUser | null,
): string {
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
        <h3 class="wall-item-title"><a href="/wall/articles/${escapeAttr(item.articleId)}">${escapeHtml(item.title)}</a></h3>
        <p class="wall-item-meta">${meta}</p>
      </li>`;
          })
          .join("")}</ul>`
      : `<div class="wall-empty"><p>No research in ${escapeHtml(TAB_LABELS[data.tab])} yet.</p><p class="wall-placeholder-note">Articles appear here after they are created in the research database.</p></div>`;

  const biography = owner.biography?.trim()
    ? `<p class="wall-profile-bio">${escapeHtml(owner.biography)}</p>`
    : `<p class="wall-profile-bio wall-placeholder-note">Biography not provided yet.</p>`;

  return renderWallDocument(
    {
      title: "Personal research wall",
      mode,
      context: "app",
      owner: shellOwnerOf(owner),
      currentPath: "/wall",
      dashboard,
      main: `<section class="page-section section--bg wall-hero">
  <div class="wrap">
    <p class="kicker">Personal research wall</p>
    <h1>Welcome back, ${escapeHtml(owner.displayName)}</h1>
    <div class="wall-profile">
      ${wallAvatar(owner)}
      <div class="wall-profile-body">
        <p class="wall-profile-name">${escapeHtml(owner.displayName)}</p>
        <p class="wall-profile-role">${owner.hasAvatar ? "Owner" : "Owner · placeholder avatar"}</p>
        ${biography}
        ${owner.hasAvatar ? "" : '<p class="wall-placeholder-note">No profile photo yet.</p>'}
      </div>
      ${mode === "v50" ? PROFILE_ACTIONS_V50 : LOGOUT_FORM_V50}
    </div>
  </div>
</section>
<section class="page-section section--tile">
  <div class="wrap">
    <div class="wall-actions-row" style="justify-content: space-between; margin-bottom: 20px;">
      <h2 style="margin: 0;">Your research</h2>
      <span class="wall-actions-row" style="margin: 0;">
        <a class="btn btn--secondary" href="/wall/import">Import from Muse</a>
        <a class="btn btn--primary" href="/wall/articles/new">New draft</a>
      </span>
    </div>
    <nav aria-label="Research status">
      <ul class="wall-tabs">${tabs}</ul>
    </nav>
    ${integrity}
    ${items}
  </div>
</section>`,
    },
  );
}

// ---------------------------------------------------------------------------
// V50-02 owner "My research" dashboard (spec V502-R10, design §4.4/§4.5)
// ---------------------------------------------------------------------------

/**
 * Dashboard-only stylesheet: token-only (no colour literals of any kind),
 * separation by flat background bands only (zero border declarations —
 * border-radius is allowed), transition-only motion, no cream band, and
 * larger type / 44px+ targets for older researchers.
 */
export const WALL_DASHBOARD_CSS = `
.wall-dash-toolbar { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; justify-content: space-between; margin: 0 0 26px; }
.wall-dash-tabs { flex: 1 1 320px; min-width: 0; }
.wall-dash-tabs .wall-tabs { flex-wrap: wrap; margin: 0; }
.wall-dash-actions { display: inline-flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.wall-write { flex: none; gap: 8px; }
.wall-write svg { flex: none; }
.wall-stats { list-style: none; margin: 0 0 28px; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.wall-stat { display: flex; flex-direction: column; gap: 6px; min-height: 104px; padding: 20px 22px; border-radius: var(--radius-card); background: var(--colors-surface); color: var(--colors-ink); text-decoration: none; box-shadow: var(--shadows-card); transition: background-color var(--motion-durations-fast) var(--motion-easing-standard), color var(--motion-durations-fast) var(--motion-easing-standard); }
.wall-stat:hover { background: var(--colors-tile); color: var(--colors-accent); }
.wall-stat-value { font-size: clamp(1.75rem, 3vw, 2.25rem); font-weight: 700; line-height: 1.1; color: var(--colors-title); }
.wall-stat-label { font-size: 1.0625rem; font-weight: 600; color: var(--colors-gray); }
.wall-dash-tabs .wall-tab { min-height: 46px; font-size: 1rem; }
.wall-dash-head { display: flex; flex-wrap: wrap; gap: 12px 20px; align-items: center; justify-content: space-between; margin: 0 0 22px; }
.wall-dash-head h2 { margin: 0; font-size: clamp(1.5rem, 2.6vw, 2rem); }
.wall-viewall { display: inline-flex; align-items: center; min-height: 44px; font-size: 1.0625rem; font-weight: 600; text-decoration: none; }
.wall-viewall:hover { color: var(--colors-accent); }
.wall-cards { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; }
.wall-card { margin: 0; min-width: 0; }
.wall-mcard { display: flex; flex-direction: column; height: 100%; background: var(--colors-surface); border-radius: var(--radius-card); box-shadow: var(--shadows-card); overflow: hidden; }
.wall-card-cover { display: block; aspect-ratio: 16 / 9; background: var(--colors-tile); text-decoration: none; }
.wall-card-cover img { width: 100%; height: 100%; object-fit: cover; }
.wall-card-cover-fallback { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; width: 100%; height: 100%; min-height: 150px; background: var(--colors-tile); color: var(--colors-gray); font-size: 1.0625rem; font-weight: 600; text-align: center; }
.wall-card-body { display: flex; flex-direction: column; gap: 12px; padding: 22px; flex: 1; }
.wall-card-badges { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; }
.wall-card .wall-item-title { margin: 0; font-size: 1.375rem; line-height: 1.25; }
.wall-card .wall-item-title a { color: var(--colors-title); text-decoration: none; }
.wall-card .wall-item-title a:hover { color: var(--colors-accent); }
.wall-card-excerpt { margin: 0; color: var(--colors-gray); font-size: 1.0625rem; line-height: 1.55; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.wall-card .wall-item-meta { gap: 6px 14px; }
.wall-card-actions { display: flex; flex-wrap: wrap; gap: 10px; margin: auto 0 0; }
.wall-card-actions .btn { min-height: 46px; padding: 10px 22px; }
.wall-empty { display: grid; gap: 12px; justify-items: start; }
.wall-empty p { margin: 0; font-size: 1.0625rem; }
.wall-more-wrap { margin: 26px 0 0; text-align: center; }
.wall-hero .hero-sub { margin-bottom: 26px; }
@media (min-width: 768px) {
  .wall-stats { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .wall-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (min-width: 1120px) {
  .wall-cards { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
`;

/** What `/wall` renders for the signed-in owner (design §4.4). */
export interface WallDashboardData {
  tab: WallTab;
  view: "recent" | "all";
  summary: WallSummary;
  items: WallArticle[];
  nextCursor: string | null;
}

const UUID_PATTERN = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const PEN_LINE_SVG =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

const FILE_TEXT_SVG =
  '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>';

/**
 * Cover image for a dashboard card: the public gateway `/media/:id` only when
 * the article is actually public (PUBLISHED + PUBLIC — a projected cover id is
 * servable there); otherwise the authenticated owner gateway `/wall/media/:id`,
 * so a private media id is never handed to the public gateway. No valid cover
 * id -> a design-system fallback tile (never a stock photo or data URL).
 */
function dashboardCover(item: WallArticle): string {
  const coverId = item.coverMediaId;
  if (typeof coverId === "string" && UUID_PATTERN.test(coverId)) {
    const isPublic = item.status === "PUBLISHED" && item.visibility === "PUBLIC";
    const src = isPublic ? `/media/${coverId}` : `/wall/media/${coverId}`;
    return `<img src="${escapeAttr(src)}" alt="" loading="lazy" decoding="async">`;
  }
  return `<span class="wall-card-cover-fallback" aria-hidden="true">${FILE_TEXT_SVG}<span>Research note</span></span>`;
}

function dashboardBadges(item: WallArticle): string {
  return [
    `<span class="wall-badge">${escapeHtml(STATUS_LABELS[item.status] ?? item.status)}</span>`,
    `<span class="wall-badge${item.visibility === "PUBLIC" ? " wall-badge--public" : ""}">${escapeHtml(
      item.visibility === "PUBLIC" ? "Public" : "Private",
    )}</span>`,
    item.status === "PUBLISHED" && item.visibility === "PRIVATE" && item.approved
      ? '<span class="wall-badge">Approved · not public</span>'
      : "",
    item.integrityError
      ? '<span class="wall-badge wall-badge--public">Integrity warning</span>'
      : "",
  ]
    .filter(Boolean)
    .join("");
}

function dashboardCard(item: WallArticle): string {
  const href = `/wall/articles/${escapeAttr(item.articleId)}`;
  const excerpt =
    typeof item.excerpt === "string" && item.excerpt.trim() !== ""
      ? `<p class="wall-card-excerpt">${escapeHtml(item.excerpt)}</p>`
      : "";
  const meta = [
    item.revisionNo !== null ? `<span>Revision ${escapeHtml(String(item.revisionNo))}</span>` : "",
    item.publishedAt ? `<span>Published ${escapeHtml(formatDate(item.publishedAt))}</span>` : "",
    `<span>Updated ${escapeHtml(formatDate(item.updatedAt))}</span>`,
    typeof item.pendingRevisionNo === "number"
      ? `<span>Pending revision ${escapeHtml(String(item.pendingRevisionNo))}</span>`
      : "",
  ]
    .filter(Boolean)
    .join("");
  return `<li class="wall-card"><article class="wall-mcard">
  <a class="wall-card-cover" href="${href}" tabindex="-1" aria-hidden="true">${dashboardCover(item)}</a>
  <div class="wall-card-body">
    <p class="wall-card-badges">${dashboardBadges(item)}</p>
    <h3 class="wall-item-title"><a href="${href}">${escapeHtml(item.title)}</a></h3>
    ${excerpt}
    <p class="wall-item-meta">${meta}</p>
    <p class="wall-card-actions"><a class="btn btn--secondary wall-card-open" href="${href}">Open</a><a class="btn btn--secondary wall-card-edit" href="${href}#add-revision">Edit</a></p>
  </div>
</article></li>`;
}

/**
 * The V50-02 owner "My research" dashboard (spec V502-R10, design §4.4/§4.5):
 * real summary counts as tabs + stat tiles, recent/all card grids with real
 * covers (or the fallback tile), Open/Edit links, per-tab empty state and the
 * integrity banner. No red kicker, no Documents tab/tile (MY-10 hidden until
 * V50-13), no counts or social proof of any kind (D9), every dynamic value
 * escaped.
 */
export function renderWallDashboardPage(
  owner: WallOwnerSummary,
  data: WallDashboardData,
  mode: ShellMode = "v50",
  dashboard?: DashboardUser | null,
): string {
  const tabs = WALL_TABS.map(({ key, label }) => {
    const count = data.summary[key] ?? 0;
    const current = key === data.tab ? ' aria-current="page"' : "";
    return `<li><a class="wall-tab" href="/wall?tab=${key}"${current}>${escapeHtml(label)}<span class="wall-count">${escapeHtml(String(count))}</span></a></li>`;
  }).join("");

  const stats: ReadonlyArray<{ href: string; value: number; label: string }> = [
    { href: "/wall?tab=all", value: data.summary.all, label: "Total research" },
    { href: "/wall?tab=published", value: data.summary.published, label: "Published" },
    { href: "/wall?tab=private", value: data.summary.private, label: "Private" },
    { href: "/wall?tab=drafts", value: data.summary.drafts, label: "Drafts" },
  ];
  const statsHtml = `<ul class="wall-stats" aria-label="Research totals">${stats
    .map(
      (stat) =>
        `<li><a class="wall-stat" href="${escapeAttr(stat.href)}"><b class="wall-stat-value">${escapeHtml(
          String(stat.value),
        )}</b><span class="wall-stat-label">${escapeHtml(stat.label)}</span></a></li>`,
    )
    .join("")}</ul>`;

  const integrity =
    data.summary.integrityErrors > 0
      ? `<p class="wall-alert" role="alert"><strong>Data integrity warning.</strong> ${data.summary.integrityErrors} article(s) have a status and visibility combination that should not occur. They are listed only under All Research and are not treated as public.</p>`
      : "";

  const tabLabel = TAB_LABELS[data.tab];
  const head =
    data.view === "recent"
      ? `<div class="wall-dash-head"><h2>Recent research</h2><a class="wall-viewall" href="/wall?tab=${data.tab}&view=all">View all →</a></div>`
      : `<div class="wall-dash-head"><h2>${escapeHtml(tabLabel)} — all research</h2><a class="wall-viewall" href="/wall?tab=${data.tab}">Back to recent</a></div>`;

  const content =
    data.items.length > 0
      ? `<ul class="wall-cards${data.view === "all" ? " wall-cards--all" : ""}">${data.items
          .map(dashboardCard)
          .join("")}</ul>`
      : `<div class="wall-empty"><p>No research in ${escapeHtml(tabLabel)} yet.</p><p class="wall-placeholder-note">Start a new piece of research.</p><a class="btn btn--primary" href="/wall/articles/new">Write research</a></div>`;

  const more =
    data.view === "all" && data.nextCursor
      ? `<p class="wall-more-wrap"><a class="btn btn--secondary wall-nextpage" href="/wall?tab=${data.tab}&view=all&cursor=${encodeURIComponent(
          data.nextCursor,
        )}">Next page</a></p>`
      : "";

  const biography = owner.biography?.trim()
    ? `<p class="wall-profile-bio">${escapeHtml(owner.biography)}</p>`
    : `<p class="wall-profile-bio wall-placeholder-note">Biography not provided yet.</p>`;

  return renderWallDocument(
    {
      title: "My research",
      mode,
      context: "app",
      owner: shellOwnerOf(owner),
      currentPath: "/wall",
      extraCss: WALL_DASHBOARD_CSS,
      dashboard,
      main: `<section class="page-section section--surface wall-hero">
  <div class="wrap">
    <h1>My research</h1>
    <p class="hero-sub">Welcome back, ${escapeHtml(owner.displayName)}. Manage your research, drafts and documents in one place.</p>
    <div class="wall-profile">
      ${wallAvatar(owner)}
      <div class="wall-profile-body">
        <p class="wall-profile-name">${escapeHtml(owner.displayName)}</p>
        <p class="wall-profile-role">${owner.hasAvatar ? "Owner" : "Owner · placeholder avatar"}</p>
        ${biography}
        ${owner.hasAvatar ? "" : '<p class="wall-placeholder-note">No profile photo yet.</p>'}
      </div>
      ${mode === "v50" ? PROFILE_ACTIONS_V50 : LOGOUT_FORM_V50}
    </div>
  </div>
</section>
<section class="page-section section--bg">
  <div class="wrap">
    <div class="wall-dash-toolbar">
      <nav class="wall-dash-tabs" aria-label="Research status"><ul class="wall-tabs">${tabs}</ul></nav>
      <span class="wall-dash-actions"><a class="btn btn--secondary wall-import" href="/wall/import">Import from Muse</a><a class="btn btn--primary wall-write" href="/wall/articles/new">${PEN_LINE_SVG}Write research</a></span>
    </div>
    ${statsHtml}
    ${integrity}
    ${head}
    ${content}
    ${more}
  </div>
</section>`,
    },
  );
}

/**
 * `/wall/member` — truthful member-safe landing after sign-in (OpenSpec
 * add-email-verification-signup EMAILVER-R9; reused from the stopped invite
 * slice). Deliberately NOT a profile/settings
 * page (those are V50-03): it only states what works today and what does not
 * exist yet. Shows the member's own display name, never an email, and reuses
 * the public shell + existing wall CSS classes (no new inline script).
 */
export interface MemberLibraryItem {
  articleId: string;
  title: string;
  status: string;
  savedAt: string;
}

export function renderMemberHomePage(
  member: { displayName: string },
  mode: ShellMode = "v50",
  dashboard?: DashboardUser | null,
  /**
   * V50-04: the member's own article library (GET /api/editor/articles via the
   * binding). `null` = the editor surface is off/unreachable → the pre-V50-04
   * landing renders byte-identically (rollback path).
   */
  articles: MemberLibraryItem[] | null = null,
): string {
  const name = escapeHtml(member.displayName);
  // Design: "MEMBER library is /wall/member" — the signed-in Write/Editor
  // list with links into the real editor. Empty state points at /editor.
  const library =
    articles === null
      ? ""
      : `<div class="wall-panel" id="member-library">
      <h2>My research</h2>
      ${
        articles.length === 0
          ? `<p class="wall-placeholder-note">No articles yet — start one with Write / Editor.</p>`
          : `<ul>
        ${articles
          .map(
            (article) =>
              `<li><a href="/editor/${escapeAttr(article.articleId)}">${escapeHtml(
                article.title.trim() === "" ? "Untitled article" : article.title,
              )}</a> <span class="wall-tab-count">${escapeHtml(article.status)}</span></li>`,
          )
          .join("\n        ")}
      </ul>`
      }
      <div class="wall-actions-row">
        <a class="btn btn--primary" href="/editor">Write a new article</a>
      </div>
    </div>`;
  const main = `<section class="page-section section--bg wall-hero">
  <div class="wrap wall-narrow">
    <p class="kicker">Member account</p>
    <h1>Your member account is ready, ${name}.</h1>
    <p class="section-intro" role="status">You are signed in to Essex Family Research as a member. Your account details live in Profile &amp; settings.</p>
    ${library}
    <div class="wall-panel">
      <h2>Available now</h2>
      <ul>
        <li>Your email address is verified.</li>
        <li>Update your name, username, photo, password and privacy in <a href="/wall/profile">Profile &amp; settings</a>.</li>
        <li>Your phone number and address are stored privately and never shown publicly.</li>
        <li>Browse public research discovery on <a href="/community">Community</a>.</li>
        <li>Sign out at any time with the button below.</li>
      </ul>
      <h2>Not available yet</h2>
      <ul>
        <li>The partner directory is coming in a later update.</li>
        <li>Your own research wall is not part of a member account; the personal research wall is for the site owner.</li>
      </ul>
      <div class="wall-actions-row">
        <a class="btn btn--primary" href="/wall/profile">Profile &amp; settings</a>
        <form class="wall-logout" method="post" action="/wall/logout">
          <button class="btn btn--secondary" type="submit">Sign out</button>
        </form>
      </div>
    </div>
  </div>
</section>`;
  return renderWallDocument({
    title: "Your member account",
    mode,
    context: "public",
    currentPath: "/wall/member",
    dashboard,
    main,
  });
}

export function renderDenyPage(kind: "forbidden" | "unavailable", mode: ShellMode = "v50"): string {
  const title = kind === "forbidden" ? "Access denied" : "Temporarily unavailable";
  const message =
    kind === "forbidden"
      ? "This account does not have access to the personal research wall."
      : "The personal research wall cannot be reached right now. No private content is shown.";
  return renderWallDocument(
    {
      title,
      mode,
      context: "public",
      currentPath: "/wall",
      main: `<section class="page-section section--bg wall-hero">
  <div class="wrap wall-narrow">
    <p class="kicker">Personal research wall</p>
    <h1>${escapeHtml(title)}</h1>
    <p class="section-intro" role="status">${escapeHtml(message)}</p>
  </div>
</section>`,
    },
  );
}


// ---------------------------------------------------------------------------
// Publishing UI: article detail/preview/actions and new draft form
// ---------------------------------------------------------------------------

const ERROR_MESSAGES: Record<string, string> = {
  invalid_status_transition: "That action is not allowed in the current status.",
  article_not_approved: "Approve a revision before publishing.",
  article_archived: "This article is archived and cannot be changed.",
  article_must_be_revoked_first: "Revoke the public publication before archiving.",
  public_slug_conflict: "That public slug is already in use.",
  slug_conflict: "An article with this slug already exists.",
  revision_conflict: "The article changed since this page was loaded. Reload and try again.",
  approved_revision_immutable: "An approved revision cannot be changed.",
  citation_immutable: "Citations of an approved revision cannot be changed.",
  citation_not_found: "Citation not found.",
  taxonomy_immutable: "Taxonomy of a public article cannot be changed.",
  invalid_input: "Some fields are invalid. Check the form and try again.",
  payload_too_large: "The text is too long to submit. Shorten it and try again.",
  invalid_slug: "The slug must be lowercase letters, digits and single hyphens.",
  invalid_markdown: "Raw HTML is not allowed; write markdown only.",
  invalid_citations: "Citations are invalid.",
  invalid_taxonomy: "Taxonomy selection is invalid.",
  invalid_media_refs: "Media references are invalid.",
  invalid_json: "The pasted JSON is not valid.",
  idempotency_key_mismatch: "The idempotency key must match the external submission id.",
  submission_conflict: "This import id was already used with different content.",
  content_hash_mismatch: "The content hash does not match the submitted content.",
  insufficient_scope: "This action is not allowed.",
  invalid_provenance: "Provenance data is invalid.",
  forbidden: "You do not have permission to do that.",
  unavailable: "The service is temporarily unavailable. Nothing was changed.",
  // Sharing (brief discover-sync): studio /api/discover/shares codes.
  recipient_not_found: "No active member matches that email address.",
  already_shared: "This article is already shared with that member.",
  not_found: "That article could not be found.",
  unauthorized: "Sign in again to continue.",
};

export function actionErrorMessage(code: string | null | undefined): string | null {
  if (!code) return null;
  return ERROR_MESSAGES[code] ?? "The action could not be completed.";
}

function noticeBanner(notice?: string | null, error?: string | null): string {
  const parts: string[] = [];
  const noticeText = notice === "published"
    ? "Published. Approved public content is now in the public projection."
    : notice === "revoked"
      ? "Revoked. The public projection was removed in the same transaction; the article is private again."
      : notice === "approved"
        ? "Revision approved."
        : notice === "submitted"
          ? "Submitted for review."
          : notice === "archived"
            ? "Archived."
            : notice === "revision_added"
              ? "New revision added. It is not public until it is approved (and the public copy updated)."
              : notice === "citation_approved"
                ? "Citation public-approval saved."
                : notice === "created"
                  ? "Draft created."
                  : notice === "shared"
                    ? "Shared with the member. They will see it in Discover with a “Shared with you” label — nobody else can open it unless it is public."
                    : notice === "imported"
                      ? "Imported as a private draft. Review the sources, approve a revision, and publish it yourself."
                      : null;
  if (noticeText) parts.push(`<p class="wall-alert" role="status">${escapeHtml(noticeText)}</p>`);
  const errorText = actionErrorMessage(error);
  if (errorText) parts.push(`<p class="wall-alert" role="alert"><strong>Action failed.</strong> ${escapeHtml(errorText)}</p>`);
  return parts.join("");
}

function statusBadge(status: string): string {
  return `<span class="wall-badge">${escapeHtml(STATUS_LABELS[status] ?? status)}</span>`;
}

function visibilityBadge(visibility: string): string {
  return `<span class="wall-badge${visibility === "PUBLIC" ? " wall-badge--public" : ""}">${escapeHtml(visibility === "PUBLIC" ? "Public" : "Private")}</span>`;
}

function renderProvenance(prov: ArticleDetail["provenance"][number] | undefined): string {
  if (!prov) return "";
  const meta = prov.source_metadata && typeof prov.source_metadata === "object" ? JSON.stringify(prov.source_metadata) : "{}";
  const ai = prov.ai_attribution && typeof prov.ai_attribution === "object" ? JSON.stringify(prov.ai_attribution) : "{}";
  const footnotes = Array.isArray(prov.footnotes) && prov.footnotes.length > 0
    ? `<ul>${prov.footnotes.map((f) => `<li>${escapeHtml(f)}</li>`).join("")}</ul>`
    : `<p class="wall-muted">No footnotes recorded.</p>`;
  return `<div class="wall-panel">
      <h2>Sources and attribution</h2>
      <p class="wall-muted">Language: ${escapeHtml(prov.language || "en")}</p>
      <h3>Source metadata</h3>
      <p class="wall-muted" style="overflow-wrap: anywhere;">${escapeHtml(meta.slice(0, 2000))}</p>
      <h3>AI attribution</h3>
      <p class="wall-muted" style="overflow-wrap: anywhere;">${escapeHtml(ai)}</p>
      <h3>Footnotes</h3>
      ${footnotes}
    </div>`;
}

export function renderNewDraftPage(
  options: { error?: string; values?: { slug?: string; title?: string; excerpt?: string; bodyMarkdown?: string } } = {},
  context: { mode?: ShellMode; owner?: ShellOwner | null; dashboard?: DashboardUser | null } = {},
): string {
  const v = options.values ?? {};
  const error = actionErrorMessage(options.error);
  const { mode, owner, shell } = wallContext(context);
  return renderWallDocument(
    {
      title: "New draft",
      mode,
      context: shell,
      owner,
      currentPath: "/wall/articles/new",
      dashboard: context.dashboard,
      main: `<section class="page-section section--bg wall-hero">
  <div class="wrap wall-narrow">
    <p class="kicker">Personal research wall</p>
    <h1>New draft</h1>
    <p class="section-intro">Drafts start private. Nothing is public until a revision is approved and you publish it.</p>
    ${error ? `<p class="wall-alert" role="alert"><strong>Could not create draft.</strong> ${escapeHtml(error)}</p>` : ""}
    <form class="wall-form" method="post" action="/wall/articles/new">
      <div class="wall-field">
        <label for="draft-slug">Slug</label>
        <input id="draft-slug" name="slug" type="text" required maxlength="100" pattern="[a-z0-9]+(-[a-z0-9]+)*" value="${escapeAttr(v.slug ?? "")}">
        <p class="wall-hint">Lowercase letters, digits and single hyphens, e.g. essex-will-research-note.</p>
      </div>
      <div class="wall-field">
        <label for="draft-title">Title</label>
        <input id="draft-title" name="title" type="text" required maxlength="200" value="${escapeAttr(v.title ?? "")}">
      </div>
      <div class="wall-field">
        <label for="draft-excerpt">Summary (optional)</label>
        <input id="draft-excerpt" name="excerpt" type="text" maxlength="1000" value="${escapeAttr(v.excerpt ?? "")}">
      </div>
      <div class="wall-field">
        <label for="draft-body">Body (markdown)</label>
        <textarea id="draft-body" name="bodyMarkdown" required maxlength="204800" aria-describedby="draft-body-hint">${escapeHtml(v.bodyMarkdown ?? "")}</textarea>
        <p class="wall-hint" id="draft-body-hint">Markdown only. Raw HTML is not allowed.</p>
      </div>
      <div class="wall-actions-row">
        <button class="btn btn--primary" type="submit">Create draft</button>
        <a class="btn btn--secondary" href="/wall">Cancel</a>
      </div>
    </form>
  </div>
</section>`,
    },
  );
}

export function renderNotFoundPage(context: { mode?: ShellMode; owner?: ShellOwner | null } = {}): string {
  const { mode, owner, shell } = wallContext(context);
  return renderWallDocument(
    {
      title: "Not found",
      mode,
      context: shell,
      owner,
      currentPath: "/wall/articles",
      main: `<section class="page-section section--bg wall-hero">
  <div class="wrap wall-narrow">
    <p class="kicker">Personal research wall</p>
    <h1>Not found</h1>
    <p class="section-intro" role="status">That article was not found.</p>
    <div class="wall-actions-row"><a class="btn btn--secondary" href="/wall">Back to wall</a></div>
  </div>
</section>`,
    },
  );
}

export function renderArticleDetailPage(
  detail: ArticleDetail,
  options: {
    notice?: string | null;
    error?: string | null;
    ownerName?: string;
    mode?: ShellMode;
    owner?: ShellOwner | null;
    dashboard?: DashboardUser | null;
  } = {},
): string {
  const { article, revisions, citations, reviews, provenance, media, taxonomy, publication } = detail;
  const latest = revisions[0];
  const approvedRev = revisions.find((r) => r.revision_id === article.approvedRevisionId);
  const latestApproved = latest && latest.revision_id === article.approvedRevisionId;
  const latestCitations = citations.filter((c) => c.revision_id === latest?.revision_id);
  const latestProv = provenance.find((p) => p.revision_id === latest?.revision_id);
  const latestMedia = media.filter((m) => m.revision_id === latest?.revision_id);
  const previewHtml = latest ? renderMarkdown(latest.body_markdown) : "";

  const citationRows = latestCitations.length > 0
    ? latestCitations
        .map((c) => {
          const link = c.source_url
            ? `<a href="${escapeAttr(c.source_url)}" rel="noopener noreferrer">${escapeHtml(c.source_url)}</a>`
            : "";
          const toggle = article.status === "ARCHIVED"
            ? `<p class="wall-muted">Archived articles cannot be changed.</p>`
            : latestApproved
            ? `<p class="wall-muted">Approved with the revision; citations are now immutable.</p>`
            : `<form method="post" action="/wall/articles/${escapeAttr(article.articleId)}/revisions/${escapeAttr(latest!.revision_id)}/citations/${escapeAttr(c.citation_id)}/approval">
                 <input type="hidden" name="publicApproved" value="${c.public_approved ? "false" : "true"}">
                 <button class="btn btn--secondary" type="submit">${c.public_approved ? "Exclude from public" : "Approve for public"}</button>
               </form>`;
          return `<div class="wall-citation">
            <p><strong>${escapeHtml(c.source_title)}</strong></p>
            ${c.locator ? `<p class="wall-muted">Locator: ${escapeHtml(c.locator)}</p>` : ""}
            ${link ? `<p class="wall-muted" style="overflow-wrap: anywhere;">${link}</p>` : ""}
            <p>${c.public_approved ? '<span class="wall-badge wall-badge--public">Public approved</span>' : '<span class="wall-badge">Private until approved</span>'}</p>
            ${toggle}
          </div>`;
        })
        .join("")
    : `<p class="wall-muted">No citations on the latest revision.</p>`;

  // The Edit link on dashboard cards targets this anchor; it is rendered only
  // in v50 mode (the legacy Phase 1 body stays byte-identical, golden-tested).
  // Computed first because the share form below is v50-only for the same
  // reason (legacy golden must not gain the member-share control).
  const effectiveMode = options.mode ?? "v50";
  const actionForms: string[] = [];
  if (article.status === "DRAFT") {
    actionForms.push(`<form method="post" action="/wall/articles/${escapeAttr(article.articleId)}/submit-review">
        <button class="btn btn--secondary" type="submit">Submit for review</button>
      </form>`);
  }
  if (latest && !latestApproved && (article.status === "PENDING_REVIEW" || article.status === "PUBLISHED")) {
    actionForms.push(`<form method="post" action="/wall/articles/${escapeAttr(article.articleId)}/revisions/${escapeAttr(latest.revision_id)}/approve" class="wall-form" style="max-width: 520px; margin-top: 12px;">
        <div class="wall-field">
          <label for="review-notes">Review notes (optional)</label>
          <input id="review-notes" name="notes" type="text" maxlength="2000">
        </div>
        <div><button class="btn btn--primary" type="submit">Approve revision ${escapeHtml(String(latest.revision_no))}</button></div>
      </form>`);
  }
  if (article.status === "PUBLISHED" && article.visibility === "PRIVATE" && article.approvedRevisionId) {
    actionForms.push(`<form method="post" action="/wall/articles/${escapeAttr(article.articleId)}/publish" class="wall-form" style="max-width: 520px; margin-top: 12px;">
        <div class="wall-field">
          <label class="wall-radio"><input type="checkbox" name="confirm" value="PUBLISH" required> I confirm this approved revision should be public.</label>
        </div>
        <div><button class="btn btn--primary" type="submit">Publish public</button></div>
      </form>`);
  }
  if (article.visibility === "PUBLIC") {
    actionForms.push(`<form method="post" action="/wall/articles/${escapeAttr(article.articleId)}/revoke" class="wall-form" style="max-width: 520px; margin-top: 12px;">
        <div class="wall-field">
          <label class="wall-radio"><input type="checkbox" name="confirm" value="REVOKE" required> I confirm this article should be removed from public.</label>
        </div>
        <div><button class="btn btn--secondary" type="submit">Revoke to private</button></div>
      </form>`);
  }
  if (article.status !== "ARCHIVED" && article.visibility === "PRIVATE") {
    actionForms.push(`<form method="post" action="/wall/articles/${escapeAttr(article.articleId)}/archive" style="margin-top: 12px;">
        <button class="btn btn--secondary" type="submit">Archive</button>
      </form>`);
  }
  // Share with a member (brief discover-sync 2026-12-28): a real POST to
  // /wall/articles/:id/share → session-scoped studio endpoint. The recipient
  // then sees this post in Discover with the "Shared with you" label; guests
  // and other members never do. Validation errors come back through the
  // notice/error banner (recipient_not_found / already_shared / invalid).
  // v50 only — the legacy Phase 1 body stays byte-identical (golden test).
  if (effectiveMode !== "legacy") {
    actionForms.push(`<form method="post" action="/wall/articles/${escapeAttr(article.articleId)}/share" class="wall-form" style="max-width: 520px; margin-top: 12px;">
        <div class="wall-field">
          <label for="share-email">Share with a member</label>
          <input id="share-email" name="recipientEmail" type="email" required maxlength="254" placeholder="member@example.com" autocomplete="off">
          <p class="wall-hint">They will see this research in Discover with a "Shared with you" label. Nobody else — guests or other members — can open it unless it is public.</p>
        </div>
        <div><button class="btn btn--secondary" type="submit">Share with member</button></div>
      </form>`);
  }

  const addRevisionAnchor = effectiveMode === "legacy" ? "" : ' id="add-revision"';
  const revisionForm = article.status !== "ARCHIVED"
    ? `<div class="wall-panel"${addRevisionAnchor}>
        <h2>Add a revision</h2>
        <p class="wall-muted">A new revision never changes the approved/public version until you approve it. Revision numbers are immutable.</p>
        <form class="wall-form" method="post" action="/wall/articles/${escapeAttr(article.articleId)}/revisions" style="max-width: none;">
          <input type="hidden" name="expectedRevisionNo" value="${escapeHtml(String(latest?.revision_no ?? 0))}">
          <div class="wall-field">
            <label for="rev-title">Revision title</label>
            <input id="rev-title" name="title" type="text" required maxlength="200" value="${escapeAttr(latest?.title ?? "")}">
          </div>
          <div class="wall-field">
            <label for="rev-excerpt">Summary (optional)</label>
            <input id="rev-excerpt" name="excerpt" type="text" maxlength="1000" value="${escapeAttr(latest?.excerpt ?? "")}">
          </div>
          <div class="wall-field">
            <label for="rev-body">Revision body (markdown)</label>
            <textarea id="rev-body" name="bodyMarkdown" required maxlength="204800">${escapeHtml(latest?.body_markdown ?? "")}</textarea>
            <p class="wall-hint">Markdown only. Raw HTML is not allowed.</p>
          </div>
          <div><button class="btn btn--primary" type="submit">Add revision</button></div>
        </form>
      </div>`
    : `<div class="wall-panel"><h2>Archived</h2><p class="wall-muted">Archived articles cannot receive new revisions.</p></div>`;

  const revisionRows = revisions
    .map((r) => {
      const isApproved = r.revision_id === article.approvedRevisionId;
      return `<li class="wall-item">
        <h3 class="wall-item-title">Revision ${escapeHtml(String(r.revision_no))}: ${escapeHtml(r.title)}</h3>
        <p class="wall-item-meta">
          ${isApproved ? '<span class="wall-badge wall-badge--public">Approved</span>' : '<span class="wall-badge">Not approved</span>'}
          <span>Created ${escapeHtml(formatDate(r.created_at))}</span>
        </p>
      </li>`;
    })
    .join("");

  const mediaRows = latestMedia.length > 0
    ? `<div class="wall-panel">
        <h2>Media on the latest revision</h2>
        <ul>${latestMedia
          .map((m) => `<li>${escapeHtml(m.role)} · ${escapeHtml(m.content_type)} · ${escapeHtml(String(m.byte_size))} bytes · <a href="/wall/media/${escapeAttr(m.media_id)}">owner-only media</a></li>`)
          .join("")}</ul>
        <p class="wall-muted">Private media is served only through the authorized owner gateway; there is no public URL.</p>
      </div>`
    : "";

  const publishedInfo = publication
    ? `<p class="wall-muted">Public since ${escapeHtml(formatDate(publication.published_at))} at slug <code>${escapeHtml(publication.slug)}</code> (public version ${escapeHtml(String(article.publicVersion))}).</p>`
    : `<p class="wall-muted">Not currently public (public version ${escapeHtml(String(article.publicVersion))}).</p>`;

  const taxonomyText = [...taxonomy.categories.map((c) => c.name), ...taxonomy.tags.map((t) => t.name)];
  const { mode, owner, shell } = wallContext({ mode: options.mode, owner: options.owner });
  const reviewRows = reviews.length > 0
    ? `<ul>${reviews
        .map((r) => `<li>${escapeHtml(r.decision)} on ${escapeHtml(formatDate(r.created_at))}${r.notes ? ` — ${escapeHtml(r.notes)}` : ""}</li>`)
        .join("")}</ul>`
    : `<p class="wall-muted">No review decisions recorded yet.</p>`;

  return renderWallDocument(
    {
      title: `Article — ${latest?.title ?? article.slug}`,
      mode,
      context: shell,
      owner,
      currentPath: `/wall/articles/${article.articleId}`,
      dashboard: options.dashboard,
      main: `<section class="page-section section--bg wall-hero">
  <div class="wrap">
    <p class="kicker">Personal research wall · owner review</p>
    <h1>${escapeHtml(latest?.title ?? article.slug)}</h1>
    <p class="wall-item-meta" style="margin-bottom: 12px;">
      ${statusBadge(article.status)} ${visibilityBadge(article.visibility)}
      <span>Slug <code>${escapeHtml(article.slug)}</code></span>
      <span>Updated ${escapeHtml(formatDate(article.updatedAt))}</span>
    </p>
    ${noticeBanner(options.notice, options.error)}
    <div class="wall-actions-row" style="margin-top: 0;">
      <a class="btn btn--secondary" href="/wall">Back to wall</a>
    </div>
  </div>
</section>
<section class="page-section section--tile">
  <div class="wrap wall-detail-grid">
    <div class="wall-panel">
      <h2>Owner actions</h2>
      ${publishedInfo}
      ${actionForms.length > 0 ? `<div class="wall-actions-row">${actionForms.join("")}</div>` : '<p class="wall-muted">No status actions are available.</p>'}
      ${article.visibility === "PUBLIC" ? '<p class="wall-muted">Public→Private revocation removes the public projection in the same database transaction (fail-closed); public delivery copies are handled by the public blog change.</p>' : ""}
    </div>

    <div class="wall-panel">
      <h2>Preview ${latestApproved ? "(approved revision)" : "(latest revision — not approved)"}</h2>
      <p class="wall-muted">Safe server-rendered preview. Raw HTML cannot pass; markdown only.</p>
      <div class="wall-preview">${previewHtml}</div>
      ${latest?.private_notes ? `<h3>Owner private notes</h3><p class="wall-muted">${escapeHtml(latest.private_notes)}</p>` : ""}
    </div>

    <div class="wall-panel">
      <h2>Citations on the latest revision</h2>
      <p class="wall-muted">Only approved citations are projected publicly. Citations freeze once the revision is approved.</p>
      ${citationRows}
    </div>

    ${renderProvenance(latestProv)}

    <div class="wall-panel">
      <h2>Revision history</h2>
      <ul class="wall-list">${revisionRows}</ul>
    </div>

    ${revisionForm}
    ${mediaRows}

    <div class="wall-panel">
      <h2>Taxonomy</h2>
      ${taxonomyText.length > 0 ? `<p>${taxonomyText.map((t) => `<span class="wall-badge" style="margin-right: 6px;">${escapeHtml(t)}</span>`).join("")}</p>` : '<p class="wall-muted">No categories or tags assigned.</p>'}
      <h2 style="margin-top: 18px;">Review history</h2>
      ${reviewRows}
    </div>
  </div>
</section>`,
    },
  );
}


// ---------------------------------------------------------------------------
// Owner manual import (Muse fallback; PRIVATE DRAFT / PENDING_REVIEW only)
// ---------------------------------------------------------------------------

export function renderImportPage(
  options: {
    error?: string;
    payload?: string;
    values?: { externalSubmissionId?: string; title?: string; summary?: string; body?: string };
  } = {},
  context: { mode?: ShellMode; owner?: ShellOwner | null; dashboard?: DashboardUser | null } = {},
): string {
  const v = options.values ?? {};
  const errorText = actionErrorMessage(options.error);
  const example = JSON.stringify(
    {
      externalSubmissionId: "muse-export-0001",
      idempotencyKey: "muse-export-0001",
      title: "Research note title",
      summary: "Short summary",
      body: "# Heading\n\nMarkdown body",
      format: "markdown",
      citations: [{ source_title: "Source title", source_url: "https://example.org/source" }],
      sourceMetadata: { archive: "Archive name" },
      aiAttribution: { assisted: true, tool: "muse" },
      requestedVisibility: "PRIVATE",
      submitForReview: false,
    },
    null,
    2,
  );
  const { mode, owner, shell } = wallContext(context);
  return renderWallDocument(
    {
      title: "Import from Muse",
      mode,
      context: shell,
      owner,
      currentPath: "/wall/import",
      dashboard: context.dashboard,
      main: `<section class="page-section section--bg wall-hero">
  <div class="wrap wall-narrow">
    <p class="kicker">Personal research wall</p>
    <h1>Import research from Muse</h1>
    <p class="section-intro">Paste a Muse export as JSON. Imports always start as a private draft (or pending review if you ask for review); nothing is published until you approve a revision and publish it yourself. Raw HTML is not accepted.</p>
    ${errorText ? `<p class="wall-alert" role="alert"><strong>Import failed.</strong> ${escapeHtml(errorText)}</p>` : ""}
    <form class="wall-form" method="post" action="/wall/import" style="max-width: none;">
      <div class="wall-field">
        <label for="import-payload">Muse export JSON (optional if you fill the fields below)</label>
        <textarea id="import-payload" name="payload" maxlength="262144" spellcheck="false" aria-describedby="import-payload-hint">${escapeHtml(options.payload ?? "")}</textarea>
        <p class="wall-hint" id="import-payload-hint">Accepted fields: externalSubmissionId, idempotencyKey, title, summary, body (markdown), format "markdown", language, taxonomy {categoryIds, tagIds}, citations, sourceMetadata, footnotes, aiAttribution, mediaRefs, requestedVisibility, submitForReview (full contract: docs/muse-integration.md §3). Example shape: <code>${escapeHtml(example.replace(/\n/g, " ").slice(0, 220))}…</code></p>
      </div>
      <div class="wall-field">
        <label for="import-external-id">External submission id (if not using JSON)</label>
        <input id="import-external-id" name="externalSubmissionId" type="text" maxlength="200" value="${escapeAttr(v.externalSubmissionId ?? "")}">
      </div>
      <div class="wall-field">
        <label for="import-title">Title (if not using JSON)</label>
        <input id="import-title" name="title" type="text" maxlength="200" value="${escapeAttr(v.title ?? "")}">
      </div>
      <div class="wall-field">
        <label for="import-summary">Summary (optional)</label>
        <input id="import-summary" name="summary" type="text" maxlength="1000" value="${escapeAttr(v.summary ?? "")}">
      </div>
      <div class="wall-field">
        <label for="import-body">Body (markdown, if not using JSON)</label>
        <textarea id="import-body" name="body" maxlength="204800">${escapeHtml(v.body ?? "")}</textarea>
      </div>
      <div class="wall-actions-row">
        <button class="btn btn--primary" type="submit">Import as private draft</button>
        <a class="btn btn--secondary" href="/wall">Cancel</a>
      </div>
    </form>
  </div>
</section>`,
    },
  );
}

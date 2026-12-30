/**
 * Console-owned markup: the 6-view tab nav, the Overview view, the Review
 * queue view and the shared overlay chrome (drawer, confirm modal, toast).
 *
 * Honesty rules (spec "Truthful operational overview"):
 *  - every count renders an em dash + "Unavailable" until the server supplies
 *    a real number; there is NO sample row, count or activity anywhere;
 *  - Muse state starts as unknown with no pulse (a pulse must be earned by a
 *    server WORKING state);
 *  - loading states say "Loading…", failures say "Unavailable".
 *
 * Tooltips use the platform mechanism `data-tooltip` + CSS ::after (mockup's
 * `data-tip` wording copied verbatim) and every interactive control also
 * carries an aria-label that contains its visible text.
 */
import { svg } from "./icons.js";

type Grant = "ADMIN" | "EDITOR";

const TAB_DEFS: Array<{ id: string; icon: string; label: string; tip: string }> = [
  { id: "overview", icon: "grid", label: "Overview", tip: "Summary and Muse status" },
  { id: "review", icon: "inbox", label: "Review queue", tip: "Things waiting for your decision" },
  { id: "wills", icon: "scroll", label: "Wills", tip: "Add, edit or remove wills" },
  { id: "maps", icon: "map", label: "Maps", tip: "Add, edit or remove maps" },
  { id: "blog", icon: "news", label: "Blog", tip: "Rename, unpublish or delete articles" },
  { id: "access", icon: "shield", label: "Admin access", tip: "Give another person admin access" },
];

/** Tab nav across the six Admin views (tooltips per mockup `#adminNav`). */
export function renderTabs(): string {
  const links = TAB_DEFS.map((t, i) => {
    const active = i === 0 ? " on" : "";
    const badge =
      t.id === "review"
        ? '<span class="adm-badge" id="admTabBadge" hidden></span>'
        : "";
    return (
      '<a class="adm-tab' +
      active +
      '" href="/admin?view=' +
      t.id +
      '" data-view="' +
      t.id +
      '" data-tooltip="' +
      t.tip +
      '" aria-label="' +
      t.label +
      " — " +
      t.tip +
      '"><span class="ic">' +
      svg(t.icon, 18) +
      '</span><span class="nav-lbl">' +
      t.label +
      "</span>" +
      badge +
      "</a>"
    );
  }).join("");
  return (
    '<nav class="adm-tabs" aria-label="Admin sections">' + links + "</nav>"
  );
}

/** Overview view — honest initial states only (no fake counts/rows). */
export function overviewHtml(grant: Grant): string {
  const countTile = (key: string, icon: string, label: string, sub: string): string =>
    '<div class="ov-stat" data-count="' +
    key +
    '" data-label="' +
    sub +
    '"><span class="ic">' +
    svg(icon, 20) +
    '</span><b class="ov-num">—</b><span class="lbl">' +
    label +
    '</span><span class="sub ov-lbl">Unavailable</span></div>';

  const switchDefs: Array<[string, string, string, string]> = [
    ["blog", "Blog", "Auto-publish blog", "Let Muse publish blog articles by itself"],
    ["wills", "Wills", "Auto-publish wills", "Let Muse publish wills by itself"],
    ["maps", "Maps", "Auto-publish maps", "Let Muse publish maps by itself"],
  ];
  const switches = switchDefs
    .map(([key, label, aria, tip]) => {
      const off = grant === "EDITOR" ? " disabled" : "";
      return (
        '<span class="auto">' +
        label +
        ' <button type="button" class="switch" role="switch" aria-checked="false" data-auto="' +
        key +
        '" aria-label="' +
        aria +
        '" data-tooltip="' +
        tip +
        '"' +
        off +
        "></button></span>"
      );
    })
    .join("");

  const editorNote =
    grant === "EDITOR"
      ? '<p class="hint adm-readonly" id="admAutoNote">Editor access is read-only here — ask an Admin to change auto-publish.</p>'
      : "";

  return (
    '<section class="view on" id="view-overview" aria-label="Overview">' +
    '<div class="ov-head"><div>' +
    '<div class="eyebrow">Admin</div><h1>Overview</h1>' +
    '<p class="sub">Everything at a glance.</p></div></div>' +
    '<div class="ov-stats">' +
    countTile("wills", "scroll", "Wills", "in catalogue") +
    countTile("maps", "map", "Maps", "documents") +
    countTile("articles", "news", "Articles", "live on Discover") +
    '<button type="button" class="ov-stat alert" data-goto="review" data-count="waiting" data-label="tap to review" data-tooltip="Open the review queue" aria-label="Waiting for you — open the review queue">' +
    '<span class="ic">' +
    svg("inbox", 20) +
    '</span><b class="ov-num">—</b><span class="lbl">Waiting for you</span><span class="sub ov-lbl">Unavailable</span></button>' +
    "</div>" +
    '<div class="ov-auto">' +
    '<div class="muse-state" id="museState" data-tooltip="Muse writes and uploads by itself">' +
    '<span class="dot"></span><div><b id="museLine">Muse state unknown</b><small id="museSub">Last activity unavailable</small></div></div>' +
    '<div class="auto-toggles">' +
    switches +
    "</div>" +
    "</div>" +
    editorNote +
    '<p class="adm-error" id="admPolicyError" hidden>Auto-publish state unavailable.</p>' +
    '<div class="ov-grid">' +
    '<div class="panel"><div class="ov-panel-head"><h2>Needs your attention</h2>' +
    '<span class="ov-count" id="attnCount" hidden></span></div>' +
    '<div id="attnList"><p class="adm-state">Loading…</p></div></div>' +
    '<div class="panel"><div class="ov-panel-head"><h2>Recent activity</h2></div>' +
    '<div id="actList"><p class="adm-state">Loading…</p></div></div>' +
    "</div>" +
    "</section>"
  );
}

/** Review queue view — progress and list start as honest loading states. */
export function reviewHtml(): string {
  return (
    '<section class="view" id="view-review" aria-label="Review queue" hidden>' +
    '<div class="rq-head"><div>' +
    '<div class="eyebrow">Admin · Review queue</div><h1>Waiting for you</h1>' +
    '<p class="sub">Nothing here is public yet. One decision per card.</p></div>' +
    '<div class="rq-progress" data-tooltip="Decisions you have finished this session">' +
    '<b id="rqProgress">Loading…</b>' +
    '<div class="rq-bar"><i id="rqBar"></i></div></div></div>' +
    '<div id="reviewList"><p class="adm-state">Loading…</p></div>' +
    '<div class="empty" id="reviewEmpty" hidden>All clear. Nothing is waiting for you.</div>' +
    "</section>"
  );
}

/**
 * Shared overlay chrome: add/edit drawer, delete/revoke confirm modal
 * (`role="alertdialog"`), and the bottom-centre toast (shown only after a
 * server-confirmed success, or as an error message).
 */
export function overlaysHtml(): string {
  return (
    '<div class="drawer-scrim" id="admDrawerScrim" hidden></div>' +
    '<aside class="drawer" id="admDrawer" role="dialog" aria-modal="true" aria-labelledby="admDrawerTitle" hidden>' +
    '<div class="drawer-head"><h2 id="admDrawerTitle">Add</h2>' +
    '<button type="button" class="icon-btn" id="admDrawerClose" aria-label="Close" data-tooltip="Close without saving">' +
    svg("x", 20) +
    "</button></div>" +
    '<div class="drawer-body">' +
    '<p class="hint" id="admDrawerHint"></p>' +
    '<div id="admDrawerExtra" hidden></div>' +
    '<div id="admDrawerFields"></div>' +
    '<p class="adm-error" id="admDrawerError" hidden></p>' +
    "</div>" +
    '<div class="drawer-foot" id="admDrawerFoot"></div>' +
    "</aside>" +
    '<div class="modal-scrim" id="admModalScrim" hidden>' +
    '<div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="admModalTitle" aria-describedby="admModalText">' +
    '<span class="ic">' +
    svg("trash", 24) +
    '</span><h2 id="admModalTitle">Delete this?</h2>' +
    '<p id="admModalText"></p>' +
    '<div class="field" id="admModalReasonWrap" hidden>' +
    '<label for="admModalReason">Reason</label>' +
    '<textarea id="admModalReason" rows="2" aria-label="Reason" data-tooltip="Why you are removing it — required"></textarea>' +
    '<p class="adm-error" id="admModalReasonError" hidden>A reason is required.</p></div>' +
    '<div class="acts">' +
    '<button type="button" class="btn btn-soft" id="admModalCancel" data-tooltip="Go back and keep it" aria-label="Keep it — go back and keep it">Keep it</button>' +
    '<button type="button" class="btn btn-red" id="admModalConfirm" data-tooltip="Delete it for everyone" aria-label="Delete — delete it for everyone">Delete</button>' +
    "</div></div></div>" +
    '<div class="toast" id="admToast" role="status" aria-live="polite" hidden>' +
    '<span class="toast-ic">' +
    svg("check", 16) +
    '</span><span id="admToastText"></span></div>'
  );
}

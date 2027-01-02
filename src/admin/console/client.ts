/**
 * `CONSOLE_SCRIPT` — the shared Admin client: fetch envelope helpers,
 * Idempotency-Key / If-Match mutation attempts, toast-after-success-only,
 * accessible drawer / confirm-modal / tooltip components, view switching,
 * the Overview loaders and the Review queue.
 *
 * This is the FIRST part of `ADMIN_SCRIPT`; catalogue/publishing/access
 * scripts concatenate after it and reuse these helpers, and the bootstrap
 * string appended by `console/index.ts` runs every registered init.
 *
 * Honesty rules encoded here:
 *  - no optimistic updates anywhere: switches, cards, rows only change after
 *    a confirmed server response; a failed switch PUT re-syncs from the last
 *    server policy ("revert on error");
 *  - a 202 PROCESSING / 503 UNCERTAIN decision result is shown truthfully on
 *    the card and NEVER reported as APPROVED/REJECTED;
 *  - toasts fire only after server success; failures toast the server
 *    message plus code for 409/413/422/429/503;
 *  - every server string is inserted via textContent or the admEsc helper.
 *
 * The string below is plain JS with no backticks, template placeholders or
 * backslashes so the CSP SHA-256 covers exactly what ships.
 */
export const CONSOLE_SCRIPT = `/* ===== Admin console: shared helpers ===== */
var admInits = [];
var admLoaders = {};
var admRootEl = document.getElementById("admRoot");
var admGrant = admRootEl && admRootEl.getAttribute("data-grant") === "EDITOR" ? "EDITOR" : "ADMIN";
var admCurrentView = "overview";

function admEsc(value) {
  return String(value === null || value === undefined ? "" : value)
    .split("&").join("&amp;")
    .split("<").join("&lt;")
    .split(">").join("&gt;")
    .split(String.fromCharCode(34)).join("&quot;")
    .split("'").join("&#39;");
}

function admUuid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  var b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  var h = "";
  for (var i = 0; i < 16; i++) {
    h += (b[i] < 16 ? "0" : "") + b[i].toString(16);
  }
  return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
}

/* One Idempotency-Key per mutation attempt: created before the first send
   and reused verbatim if the SAME attempt is retried. */
function admAttempt() {
  return { key: admUuid() };
}

function admIfMatch(version) {
  var q = String.fromCharCode(34);
  return q + "v" + version + q;
}

function admResult(status, ok, body) {
  var out = {
    status: status,
    ok: ok,
    data: null,
    raw: null,
    items: null,
    nextCursor: null,
    code: "",
    message: "",
    details: null,
    retryAfter: null,
  };
  if (body && typeof body === "object") {
    out.raw = body;
    if ("data" in body) out.data = body.data;
    if ("items" in body) {
      out.items = body.items;
      out.nextCursor = body.nextCursor || null;
    }
    if (body.error && typeof body.error === "object") {
      out.code = body.error.code || "";
      out.message = body.error.message || "";
      out.details = body.error.details || null;
    }
  }
  return out;
}

async function admParse(res) {
  var text = "";
  try {
    text = await res.text();
  } catch (e) {
    text = "";
  }
  var body = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch (e) {
      body = null;
    }
  }
  var out = admResult(res.status, res.ok, body);
  out.retryAfter = res.headers.get("Retry-After");
  if (!res.ok && !out.message) {
    out.code = out.code || ("http_" + res.status);
    out.message = "";
  }
  return out;
}

/* One request helper for the whole console: JSON envelope in
   ({data} or {items,nextCursor}), error envelope out ({error:{code,message,
   details}, requestId}) — status, code and message always preserved. */
async function admSend(method, path, opts) {
  opts = opts || {};
  var headers = { "Accept": "application/json" };
  var body;
  if (opts.raw !== undefined) {
    body = opts.raw;
    headers["Content-Type"] = opts.contentType || "application/octet-stream";
  } else if (opts.body !== undefined) {
    body = JSON.stringify(opts.body);
    headers["Content-Type"] = "application/json";
  }
  if (opts.ifMatch !== undefined && opts.ifMatch !== null) {
    headers["If-Match"] = admIfMatch(opts.ifMatch);
  }
  if (opts.attempt) {
    headers["Idempotency-Key"] = opts.attempt.key;
  }
  try {
    var res = await fetch(path, { method: method, headers: headers, body: body });
    return await admParse(res);
  } catch (e) {
    return admResult(0, false, null);
  }
}

function admGet(path) {
  return admSend("GET", path, {});
}

function admMessage(r) {
  if (r.status === 0) return "The server could not be reached.";
  var msg = r.message || "";
  var coded = r.status === 409 || r.status === 413 || r.status === 422 ||
    r.status === 429 || r.status === 503;
  if (msg) {
    if (coded && r.code && msg.indexOf(r.code) === -1) msg = msg + " (" + r.code + ")";
    return msg;
  }
  if (r.status === 413) return "Too large for the server (413 payload_too_large).";
  if (r.status === 429) return "Too many requests — try again shortly (429 rate_limited).";
  if (r.status === 503) return "The service is unavailable right now (503 dependency_unavailable).";
  if (r.status === 409) return "Someone else changed this first (409 version_conflict).";
  if (r.status === 422) return "The server rejected these values (422 invalid_input).";
  if (r.status === 428) return "A current version is required (428 precondition_required).";
  if (r.status === 401) return "Your session is no longer signed in (401).";
  if (r.status === 403) return "You do not have permission for this (403).";
  if (r.status === 404) return "Not found (404).";
  return "Request failed (" + r.status + ").";
}

function admFail(r) {
  admToast(admMessage(r), true);
  return r;
}

/* Toasts: success only after a confirmed server success; errors carry the
   server message/code. 3200ms auto-hide, aria-live polite. */
var admToastTimer = null;
function admToast(message, isError) {
  var t = document.getElementById("admToast");
  var txt = document.getElementById("admToastText");
  if (!t || !txt) return;
  txt.textContent = String(message === null || message === undefined ? "" : message);
  t.classList.toggle("err", isError === true);
  t.hidden = false;
  window.requestAnimationFrame(function () {
    t.classList.add("on");
  });
  if (admToastTimer) clearTimeout(admToastTimer);
  admToastTimer = setTimeout(function () {
    t.classList.remove("on");
    setTimeout(function () {
      t.hidden = true;
    }, 320);
  }, 3200);
}

/* Honest list placeholder: "Loading…" or "Unavailable …" — never samples. */
function admState(container, text) {
  if (!container) return;
  container.innerHTML = "";
  var p = document.createElement("p");
  p.className = "adm-state";
  p.textContent = text;
  container.appendChild(p);
}

function admTime(ts) {
  if (!ts) return "";
  var d = new Date(ts);
  if (isNaN(d.getTime())) return String(ts);
  return d.toISOString().slice(0, 16).split("T").join(" ");
}

/* Inline icon subset for rows this script renders from server data
   (paths copied from the mockup icon set; no external resources). */
var ADM_ICONS = {
  inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  scroll: '<path d="M8 21h12a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2h4"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/>',
  map: '<path d="M14.1 5.6 9 3 3.7 5.3a1 1 0 0 0-.7 1v13.4a.5.5 0 0 0 .7.4L9 18l6 3 5.3-2.3a1 1 0 0 0 .7-1V4.3a.5.5 0 0 0-.7-.4Z"/><path d="M9 3v15"/><path d="M15 6v15"/>',
  news: '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0V9"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/>',
  pen: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>',
  eye: '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M10.73 5.08a10.43 10.43 0 0 1 11.21 6.57 1 1 0 0 1 0 .7 10.8 10.8 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2.06 11.65a1 1 0 0 0 0 .7 10.75 10.75 0 0 0 19.88 0"/><path d="M2 2l20 20"/><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
};
function admIcon(name, size) {
  return '<svg width="' + (size || 20) + '" height="' + (size || 20) +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (ADM_ICONS[name] || "") + "</svg>";
}

/* ===== Shared overlay: drawer ===== */
var admLastFocus = null;
/* Sections register a hook to clear their per-drawer state on close. */
var admCloseHooks = [];
function admOpenDrawer(opts) {
  var drawer = document.getElementById("admDrawer");
  var scrim = document.getElementById("admDrawerScrim");
  admLastFocus = document.activeElement;
  document.getElementById("admDrawerTitle").textContent = opts.title || "";
  document.getElementById("admDrawerHint").textContent = opts.hint || "";
  var extra = document.getElementById("admDrawerExtra");
  extra.innerHTML = opts.extraHtml || "";
  extra.hidden = !opts.extraHtml;
  document.getElementById("admDrawerFields").innerHTML = opts.fieldsHtml || "";
  document.getElementById("admDrawerFoot").innerHTML = opts.footHtml || "";
  var err = document.getElementById("admDrawerError");
  err.hidden = true;
  err.textContent = "";
  drawer.hidden = false;
  scrim.hidden = false;
  window.requestAnimationFrame(function () {
    drawer.classList.add("on");
    scrim.classList.add("on");
  });
  admTooltips(document.getElementById("admDrawer"));
  /* Focus the dialog container itself (tabindex=-1): keyboard focus enters
     the drawer without auto-opening the first field's tooltip on mobile. */
  if (typeof drawer.focus === "function") drawer.focus();
  else document.getElementById("admDrawerClose").focus();
}
function admCloseDrawer() {
  var drawer = document.getElementById("admDrawer");
  var scrim = document.getElementById("admDrawerScrim");
  drawer.classList.remove("on");
  scrim.classList.remove("on");
  setTimeout(function () {
    drawer.hidden = true;
    scrim.hidden = true;
  }, 520);
  for (var h = 0; h < admCloseHooks.length; h++) {
    try {
      admCloseHooks[h]();
    } catch (e) {
      /* one section's cleanup must not break the others */
    }
  }
  if (admLastFocus && typeof admLastFocus.focus === "function") {
    try {
      admLastFocus.focus();
    } catch (e) {
      /* trigger may be gone after a reload */
    }
  }
  admLastFocus = null;
}
function admDrawerError(message) {
  var err = document.getElementById("admDrawerError");
  err.textContent = String(message || "");
  err.hidden = !message;
}

/* ===== Shared overlay: confirm modal (delete / revoke / unpublish) ===== */
var admModalResolve = null;
var admModalLastFocus = null;
function admConfirm(opts) {
  opts = opts || {};
  return new Promise(function (resolve) {
    admModalResolve = resolve;
    admModalLastFocus = document.activeElement;
    document.getElementById("admModalTitle").textContent = opts.title || "Delete this?";
    document.getElementById("admModalText").textContent = opts.text || "";
    var cancel = document.getElementById("admModalCancel");
    var cancelLabel = opts.cancelLabel || "Keep it";
    var cancelTip = opts.cancelTip || "Go back and keep it";
    cancel.textContent = cancelLabel;
    cancel.setAttribute("data-tooltip", cancelTip);
    cancel.setAttribute("aria-label", cancelLabel + " — " + cancelTip);
    var confirmBtn = document.getElementById("admModalConfirm");
    var confirmLabel = opts.confirmLabel || "Delete";
    var confirmTip = opts.confirmTip || "Delete it for everyone";
    confirmBtn.textContent = confirmLabel;
    confirmBtn.setAttribute("data-tooltip", confirmTip);
    confirmBtn.setAttribute("aria-label", confirmLabel + " — " + confirmTip);
    var wrap = document.getElementById("admModalReasonWrap");
    var reasonErr = document.getElementById("admModalReasonError");
    document.getElementById("admModalReason").value = "";
    reasonErr.hidden = true;
    wrap.hidden = opts.requireReason !== true;
    confirmBtn.setAttribute("data-require-reason", opts.requireReason === true ? "1" : "0");
    var scrim = document.getElementById("admModalScrim");
    scrim.hidden = false;
    window.requestAnimationFrame(function () {
      scrim.classList.add("on");
    });
    cancel.focus();
  });
}
function admModalSettle(ok) {
  var resolve = admModalResolve;
  admModalResolve = null;
  var reasonEl = document.getElementById("admModalReason");
  var reason = ok ? reasonEl.value.trim() : "";
  var scrim = document.getElementById("admModalScrim");
  scrim.classList.remove("on");
  setTimeout(function () {
    scrim.hidden = true;
  }, 520);
  if (admModalLastFocus && typeof admModalLastFocus.focus === "function") {
    try {
      admModalLastFocus.focus();
    } catch (e) {
      /* trigger may be gone */
    }
  }
  admModalLastFocus = null;
  if (resolve) resolve({ ok: ok, reason: reason });
}

/* ===== Tooltip component: aria-label fallback + init sweep ===== */
function admTooltips(scope) {
  var root = scope || (admRootEl || document);
  var els = root.querySelectorAll("[data-tooltip]");
  for (var i = 0; i < els.length; i++) {
    var el = els[i];
    var tag = el.tagName;
    var form = tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA";
    if (form && !el.getAttribute("aria-label")) {
      el.setAttribute("aria-label", el.getAttribute("data-tooltip"));
    }
  }
}

/* ===== View switching (shared sidebar Admin links) ===== */
function admShow(view) {
  var valid = { overview: 1, review: 1, wills: 1, maps: 1, blog: 1, access: 1 };
  if (!valid[view]) view = "overview";
  var secs = document.querySelectorAll("#admRoot .view");
  for (var i = 0; i < secs.length; i++) {
    var on = secs[i].id === "view-" + view;
    secs[i].classList.toggle("on", on);
    secs[i].hidden = !on;
  }
  var links = document.querySelectorAll("[data-admin-view]");
  for (var j = 0; j < links.length; j++) {
    var active = links[j].getAttribute("data-admin-view") === view;
    links[j].classList.toggle("is-active", active);
    if (active) links[j].setAttribute("aria-current", "page");
    else links[j].removeAttribute("aria-current");
  }
  admCurrentView = view;
  try {
    var nextUrl = view === "overview" ? "/admin" : "/admin?view=" + encodeURIComponent(view);
    if (window.history && window.history.replaceState) window.history.replaceState(null, "", nextUrl);
  } catch (e) { /* history may be unavailable */ }
  if (window.scrollTo) window.scrollTo(0, 0);
  if (admLoaders[view]) admLoaders[view]();
}

function admSetBadge(n) {
  var badges = document.querySelectorAll("[data-admin-count]");
  for (var i = 0; i < badges.length; i++) {
    var b = badges[i];
    if (typeof n !== "number" || !(n > 0)) {
      b.hidden = true;
      b.textContent = "";
    } else {
      b.hidden = false;
      b.textContent = String(n);
    }
  }
}

/* ===== Overview ===== */
function admSetCount(tile, value) {
  var num = tile.querySelector(".ov-num");
  var lbl = tile.querySelector(".ov-lbl");
  if (value === null || value === undefined) {
    num.textContent = "—";
    lbl.textContent = "Unavailable";
  } else {
    num.textContent = String(value);
    lbl.textContent = tile.getAttribute("data-label") || "";
  }
  if (tile.tagName === "BUTTON") {
    /* WCAG 2.5.3 (label in name): visible tokens incl. the number/sub-line
       must be contiguous in the accessible name. */
    var main = tile.querySelector(".lbl");
    tile.setAttribute(
      "aria-label",
      num.textContent + " " + (main ? main.textContent : "") + " " + lbl.textContent + " — open the review queue",
    );
  }
}

var admPolicy = null;
var admMuseTimer = null;
function admSyncSwitches() {
  var sws = document.querySelectorAll("#view-overview .switch[data-auto]");
  for (var i = 0; i < sws.length; i++) {
    if (!admPolicy) {
      // Policy unknown: never claim a state we have not read ("mixed") and
      // never leave an operable control behind an unread state.
      sws[i].setAttribute("aria-checked", "mixed");
      sws[i].disabled = true;
    } else {
      var key = sws[i].getAttribute("data-auto");
      sws[i].setAttribute("aria-checked", admPolicy[key] === true ? "true" : "false");
      sws[i].disabled = admGrant !== "ADMIN";
    }
  }
}

function admMuseApply(m) {
  var box = document.getElementById("museState");
  var line = document.getElementById("museLine");
  var sub = document.getElementById("museSub");
  if (!box || !line || !sub) return;
  if (m && m.state) {
    var state = m.state;
    var last = m.lastActivityAt || null;
    box.classList.toggle("working", state === "WORKING");
    if (state === "WORKING") {
      line.textContent = "Muse is working";
      // Mockup sub-line while working: "Auto-publish".
      sub.textContent = "Auto-publish";
    } else if (state === "IDLE") {
      line.textContent = "Muse is idle";
      sub.textContent = last ? "Last activity " + admTime(last) : "No recent activity yet";
    } else {
      line.textContent = "Muse state unknown";
      sub.textContent = last ? "Last activity " + admTime(last) : "Activity feed unavailable";
    }
  } else {
    box.classList.remove("working");
    line.textContent = "Muse state unknown";
    sub.textContent = "Activity feed unavailable";
  }
}

var admMuseLoading = false;
async function admLoadMuse() {
  if (admMuseLoading) return;
  admMuseLoading = true;
  try {
    var muse = await admGet("/api/admin/muse-activity");
    var data = muse.ok ? (muse.data || muse.raw) : null;
    admMuseApply(data);
  } finally {
    admMuseLoading = false;
  }
}

async function admLoadOverview() {
  // All overview reads are independent: issue them in parallel instead of
  // stacking five serial API round-trips on every dashboard visit.
  var overviewResults = await Promise.all([
    admGet("/api/admin/overview"),
    admGet("/api/admin/muse-activity"),
    admGet("/api/admin/auto-publish"),
    admGet("/api/admin/activity?limit=10"),
    admGet("/api/admin/review?status=OPEN&limit=20")
  ]);
  var ov = overviewResults[0];
  var tiles = document.querySelectorAll("#view-overview [data-count]");
  var ovData = ov.ok ? (ov.data || ov.raw) : null;
  if (ov.ok && ovData && ovData.counts) {
    var c = ovData.counts;
    var map = { wills: c.wills, maps: c.maps, articles: c.articlesLive, waiting: c.waiting };
    for (var i = 0; i < tiles.length; i++) {
      var key = tiles[i].getAttribute("data-count");
      admSetCount(tiles[i], key in map ? map[key] : null);
    }
  } else {
    for (var j = 0; j < tiles.length; j++) admSetCount(tiles[j], null);
  }

  var museResult = overviewResults[1];
  admMuseApply(museResult.ok ? (museResult.data || museResult.raw) : null);

  var pol = overviewResults[2];
  var polData = pol.ok ? (pol.data || pol.raw) : null;
  var polErr = document.getElementById("admPolicyError");
  if (pol.ok && polData) {
    admPolicy = polData;
    admSyncSwitches();
    if (polErr) polErr.hidden = true;
  } else {
    admPolicy = null;
    admSyncSwitches();
    if (polErr) polErr.hidden = false;
  }

  var act = overviewResults[3];
  var actBox = document.getElementById("actList");
  if (!act.ok || !act.items) {
    admState(actBox, "Unavailable");
  } else if (!act.items.length) {
    admState(actBox, "No recent activity.");
  } else {
    actBox.innerHTML = "";
    for (var a = 0; a < act.items.length; a++) {
      var it = act.items[a];
      var row = document.createElement("div");
      row.className = "ov-act";
      var actor = it.actor || {};
      var who = document.createElement("span");
      who.className = "who";
      who.textContent = actor.kind === "MUSE" ? "AI" : String(actor.displayName || "?").charAt(0).toUpperCase();
      var p = document.createElement("p");
      var b = document.createElement("b");
      b.textContent = actor.displayName || (actor.kind === "MUSE" ? "Muse" : "Someone");
      p.appendChild(b);
      var action = String(it.action || "").split("_").join(" ");
      p.appendChild(document.createTextNode(" " + action));
      if (it.target && it.target.kind) p.appendChild(document.createTextNode(" · " + it.target.kind));
      if (it.outcome && it.outcome !== "SUCCESS") p.appendChild(document.createTextNode(" · " + it.outcome));
      var time = document.createElement("time");
      time.textContent = admTime(it.occurredAt);
      row.appendChild(who);
      row.appendChild(p);
      row.appendChild(time);
      actBox.appendChild(row);
    }
  }

  var attn = overviewResults[4];
  var attnBox = document.getElementById("attnList");
  var attnCount = document.getElementById("attnCount");
  if (!attn.ok || !attn.items) {
    admState(attnBox, "Unavailable");
    attnCount.hidden = true;
    admSetBadge(null);
  } else if (!attn.items.length) {
    admState(attnBox, "Nothing needs attention right now.");
    attnCount.hidden = true;
    admSetBadge(null);
  } else {
    admSetBadge(attn.items.length);
    attnCount.hidden = false;
    attnCount.textContent = attn.nextCursor ? attn.items.length + "+" : String(attn.items.length);
    attnBox.innerHTML = "";
    var shown = attn.items.slice(0, 5);
    for (var k = 0; k < shown.length; k++) {
      var held = shown[k];
      var item = document.createElement("div");
      item.className = "ov-item";
      var ic = document.createElement("span");
      ic.className = "ic";
      ic.innerHTML = admIcon("inbox", 18);
      var main = document.createElement("div");
      main.className = "ov-main";
      var qb = document.createElement("b");
      qb.textContent = held.question || "Held item";
      var rp = document.createElement("p");
      rp.textContent = held.reason || "";
      main.appendChild(qb);
      main.appendChild(rp);
      var go = document.createElement("button");
      go.type = "button";
      go.className = "btn btn-soft go";
      go.setAttribute("data-goto", "review");
      go.setAttribute("data-tooltip", "Open the review queue");
      go.setAttribute("aria-label", "Review — " + String(held.question || "held item"));
      go.textContent = "Review";
      item.appendChild(ic);
      item.appendChild(main);
      item.appendChild(go);
      attnBox.appendChild(item);
    }
    admTooltips(attnBox);
  }
}

function admOverviewInit() {
  admLoaders.overview = admLoadOverview;
  /* Keep the real Muse presence signal fresh while Overview is visible. */
  if (!admMuseTimer) {
    admMuseTimer = setInterval(function () {
      if (admCurrentView === "overview" && !document.hidden) admLoadMuse();
    }, 30000);
  }
  var view = document.getElementById("view-overview");
  view.addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest(".switch[data-auto]") : null;
    if (!btn) return;
    if (admGrant !== "ADMIN" || btn.disabled) return;
    if (!admPolicy || admPolicy.version === undefined) {
      admToast("Auto-publish state has not loaded yet.", true);
      return;
    }
    var key = btn.getAttribute("data-auto");
    var next = {
      blog: admPolicy.blog === true,
      wills: admPolicy.wills === true,
      maps: admPolicy.maps === true,
    };
    next[key] = !next[key];
    var sws = view.querySelectorAll(".switch[data-auto]");
    for (var i = 0; i < sws.length; i++) sws[i].disabled = true;
    admSend("PUT", "/api/admin/auto-publish", {
      ifMatch: admPolicy.version,
      body: next,
      attempt: admAttempt(),
    }).then(function (r) {
      // Re-enable for ADMIN after BOTH a successful and a failed PUT (Editor
      // stays read-only; admSyncSwitches enforces the disabled state too).
      for (var i = 0; i < sws.length; i++) sws[i].disabled = admGrant !== "ADMIN";
      var nextPol = r.ok ? (r.data || r.raw) : null;
      if (r.ok && nextPol && nextPol.version !== undefined) {
        admPolicy = nextPol;
        admSyncSwitches();
        admToast(
          "Auto-publish " + key + (next[key] ? " is on — Muse may publish automatically." : " is off — Muse will wait for you."),
          false,
        );
      } else {
        admSyncSwitches();
        admFail(r);
      }
    });
  });
}

/* ===== Review queue ===== */
var admReview = { total: 0, done: 0, nextCursor: null, hasMore: false };
function admReviewProgress() {
  // "0 of 50+ done" while more pages exist, plain total otherwise — the "+"
  // stays truthful after decisions because hasMore only changes on a load.
  document.getElementById("rqProgress").textContent =
    admReview.done + " of " + admReview.total + (admReview.hasMore ? "+" : "") + " done";
  var pct = admReview.total > 0 ? Math.round((admReview.done / admReview.total) * 100) : 0;
  // Never paint a full bar while pages remain: done can exceed the known
  // total mid-scroll, so cap at 99% until hasMore flips off on a load.
  if (admReview.hasMore && pct > 99) pct = 99;
  document.getElementById("rqBar").style.width = pct + "%";
}
function admReviewSyncShell() {
  var left = document.querySelectorAll("#reviewList .review-card").length;
  admSetBadge(left);
  var empty = document.getElementById("reviewEmpty");
  empty.hidden = left > 0;
}
function admCardState(card, text, keepButtons) {
  var state = card.querySelector(".rq-state");
  if (!state) {
    state = document.createElement("p");
    state.className = "rq-state";
    var mid = card.children[1];
    if (mid) mid.appendChild(state);
  }
  state.textContent = text;
  if (!keepButtons) admCardButtons(card, false);
}
function admCardButtons(card, disabled) {
  var btns = card.querySelectorAll("button[data-rv]");
  for (var i = 0; i < btns.length; i++) btns[i].disabled = disabled === true;
}
function admReviewCard(it, n) {
  var locked = it.status === "PROCESSING" || it.status === "UNCERTAIN";
  var evidence = "";
  if (it.evidence && it.evidence.length) {
    var parts = [];
    for (var i = 0; i < it.evidence.length; i++) {
      var ev = it.evidence[i];
      parts.push(admEsc(ev.label) + ": " + admEsc(ev.value));
    }
    evidence = '<p class="rq-ev">' + parts.join(" · ") + "</p>";
  }
  var suggest = it.suggestion
    ? '<div class="rq-suggest"><b>Muse suggests:</b> ' + admEsc(it.suggestion) + "</div>"
    : "";
  var path = it.editorTarget && it.editorTarget.path ? it.editorTarget.path : "";
  var lockLine = "";
  if (it.status === "PROCESSING") lockLine = '<p class="rq-state">Processing — not confirmed yet.</p>';
  if (it.status === "UNCERTAIN") lockLine = '<p class="rq-state">Uncertain — no confirmed decision yet.</p>';
  var q = String(it.question || "Held item");
  return (
    '<article class="review-card" data-id="' + admEsc(it.id) + '" data-version="' + admEsc(String(it.version)) +
    '" data-editor="' + admEsc(path) + '">' +
    '<div class="rq-num">' + n + "</div>" +
    "<div>" +
    '<span class="rq-tag">' + admEsc(it.kind || "") + "</span>" +
    "<h3>" + admEsc(q) + "</h3>" +
    '<p class="rq-why">' + admEsc(it.reason || "") + "</p>" +
    suggest + evidence + lockLine +
    "</div>" +
    '<div class="rq-actions">' +
    '<button type="button" class="btn btn-black" data-rv="approve" data-tooltip="Do what Muse suggests" aria-label="Approve — ' + admEsc(q) + '"' + (locked ? " disabled" : "") + ">" + admIcon("check", 18) + "Approve</button>" +
    '<button type="button" class="btn btn-soft" data-rv="edit" data-tooltip="Fix it yourself first" aria-label="Edit first — ' + admEsc(q) + '"' + (locked ? " disabled" : "") + ">Edit first</button>" +
    '<button type="button" class="btn btn-ghost" data-rv="reject" data-tooltip="Keep it private" aria-label="Reject — ' + admEsc(q) + '"' + (locked ? " disabled" : "") + ">Reject</button>" +
    "</div></article>"
  );
}
async function admLoadReview() {
  var list = document.getElementById("reviewList");
  var r = await admGet("/api/admin/review?status=OPEN&limit=50");
  if (!r.ok || !r.items) {
    admState(list, "Unavailable — the review queue could not be loaded.");
    document.getElementById("rqProgress").textContent = "Unavailable";
    document.getElementById("rqBar").style.width = "0%";
    admSetBadge(null);
    document.getElementById("reviewEmpty").hidden = true;
    return;
  }
  admReview.total = r.items.length;
  admReview.done = 0;
  admReview.nextCursor = r.nextCursor || null;
  admReview.hasMore = !!r.nextCursor;
  if (!r.items.length) {
    list.innerHTML = "";
    admReviewProgress();
    admReviewSyncShell();
    return;
  }
  var html = "";
  for (var i = 0; i < r.items.length; i++) {
    html += admReviewCard(r.items[i], i + 1);
  }
  list.innerHTML = html;
  admReviewProgress();
  admReviewSyncShell();
  admTooltips(list);
}
async function admDecide(card, decision) {
  var id = card.getAttribute("data-id");
  var version = Number(card.getAttribute("data-version"));
  var attempt = admAttempt();
  admCardButtons(card, true);
  var path = "/api/admin/review/" + id + "/" + (decision === "approve" ? "approve" : "reject");
  var r = await admSend("POST", path, { ifMatch: version, body: {}, attempt: attempt });
  if (r.ok && r.data && (r.data.status === "APPROVED" || r.data.status === "REJECTED")) {
    card.remove();
    admReview.done += 1;
    admReviewProgress();
    admReviewSyncShell();
    admToast(
      decision === "approve" ? "Approved and published. Thank you." : "Rejected — kept private, Muse will not retry it.",
      false,
    );
    return;
  }
  if (r.status === 202 || (r.data && r.data.status === "PROCESSING")) {
    admCardState(card, "Processing — not confirmed yet. This is not approved or rejected.", true);
    admCardButtons(card, true);
    return;
  }
  if (r.status === 503 || (r.data && r.data.status === "UNCERTAIN")) {
    var op = (r.data && r.data.operationId) || (r.details && r.details.operationId) || "";
    admCardState(
      card,
      "Uncertain — no confirmed result" + (op ? " (operation " + op + ")" : "") + ". Never treat this as approved; retries reconcile the same operation.",
      true,
    );
    admCardButtons(card, true);
    admToast(admMessage(r), true);
    return;
  }
  admCardButtons(card, false);
  admFail(r);
}
function admReviewInit() {
  admLoaders.review = admLoadReview;
  document.getElementById("reviewList").addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest("button[data-rv]") : null;
    if (!btn) return;
    var card = btn.closest(".review-card");
    if (!card) return;
    var action = btn.getAttribute("data-rv");
    if (action === "edit") {
      var path = card.getAttribute("data-editor");
      if (path && path.charAt(0) === "/") {
        window.location.assign(path);
      } else {
        admToast("This item has no editor target yet.", true);
      }
      return;
    }
    admDecide(card, action);
  });
}

/* ===== Console boot pieces ===== */
function admChromeInit() {
  document.getElementById("admDrawerClose").addEventListener("click", admCloseDrawer);
  document.getElementById("admDrawerScrim").addEventListener("click", admCloseDrawer);
  document.getElementById("admModalCancel").addEventListener("click", function () {
    admModalSettle(false);
  });
  document.getElementById("admModalConfirm").addEventListener("click", function () {
    var btn = document.getElementById("admModalConfirm");
    if (btn.getAttribute("data-require-reason") === "1") {
      var reason = document.getElementById("admModalReason").value.trim();
      if (!reason) {
        document.getElementById("admModalReasonError").hidden = false;
        document.getElementById("admModalReason").focus();
        return;
      }
    }
    admModalSettle(true);
  });
  /* Admin section links live in the shared sidebar/drawer (outside
     #admRoot), so wire them at document level for SPA switching. */
  var adminLinks = document.querySelectorAll("[data-admin-view]");
  for (var ai = 0; ai < adminLinks.length; ai++) {
    adminLinks[ai].addEventListener("click", function (e) {
      e.preventDefault();
      admShow(this.getAttribute("data-admin-view"));
    });
  }
  admRootEl.addEventListener("click", function (e) {
    var goto = e.target && e.target.closest ? e.target.closest("[data-goto]") : null;
    if (!goto || !admRootEl.contains(goto)) return;
    admShow(goto.getAttribute("data-goto"));
  });
  document.addEventListener("keydown", function (e) {
    var modalOpen = !document.getElementById("admModalScrim").hidden;
    var drawerOpen = !document.getElementById("admDrawer").hidden;
    if (e.key === "Escape") {
      if (modalOpen) {
        admModalSettle(false);
        return;
      }
      if (drawerOpen) {
        admCloseDrawer();
        return;
      }
    }
    if (e.key === "Tab") {
      if (modalOpen) admTrap(document.querySelector("#admModalScrim .modal"), e);
      else if (drawerOpen) admTrap(document.getElementById("admDrawer"), e);
    }
  });
}
function admTrap(container, e) {
  if (!container) return;
  var nodes = container.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  );
  if (!nodes.length) return;
  var first = nodes[0];
  var last = nodes[nodes.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

/* Initial view: run by the bootstrap AFTER every lane init has registered
   its loader, so a deep link (/admin?view=wills etc.) loads real data. */
function admStart() {
  var start = "overview";
  try {
    var view = new URLSearchParams(window.location.search).get("view");
    if (view) start = view;
  } catch (e) { /* keep overview */ }
  admShow(start);
}

admInits.push(function () {
  admChromeInit();
  admOverviewInit();
  admReviewInit();
  admTooltips(admRootEl);
});
`;

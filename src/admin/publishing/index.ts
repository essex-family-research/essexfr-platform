/**
 * Admin publishing lane — Blog section (contract v1 studio endpoints).
 * Exports `{ html, css, script }`; `console/index.ts` composes them.
 *
 * Visual authority: mockup v26 Blog view (search + 3 chips, no add button,
 * six-field drawer with Featured switch and two thumbnail slots). Behaviour
 * authority: frozen contract v1 —
 *  - list `GET /api/admin/articles?q&status`;
 *  - drawer edits the WORKING copy only: `PATCH If-Match workingVersion`;
 *  - publish `POST …/publish If-Match publicVersion` with
 *    `{expectedWorkingVersion}`; a 422 invalid_checklist (summary trimmed
 *    < 40) is shown truthfully and the public projection stays untouched;
 *  - unpublish/delete carry a reason + confirm modal, `If-Match
 *    publicVersion`;
 *  - pending live edits note when workingVersion > publicVersion (DTO
 *    fields only).
 * Body editing and media picking are deliberately absent: Admin metadata is
 * six fields only (spec "Blog editor fields are limited").
 */
import { svg } from "../console/icons.js";

export const PUBLISHING_CSS = `/* Publishing lane: blog drawer specifics (shared styles in CONSOLE_CSS). */
.adm .adm-pending { margin-top: 10px; padding: 9px 13px; background: #fdf3f4;
  border-radius: 12px; color: var(--red); font-size: 13.5px; font-weight: 600; overflow-wrap: anywhere; }
.adm .adm-counter { display: block; text-align: right; font-size: 12.5px; color: var(--gray); margin-top: 5px; }
.adm .adm-counter.short { color: var(--red); }
.adm .thumb-grid { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1fr); gap: 11px; margin-top: 11px; }
.adm .thumb-slot { border: 1.5px solid #d8d8de; border-radius: 16px; overflow: hidden; background: #fff; min-width: 0; }
.adm .thumb-img { height: 72px; display: grid; place-items: center; color: var(--faint); background: var(--tile); gap: 4px;
  font-size: 12px; font-weight: 650; }
.adm .thumb-slot .field { margin-top: 0; }
.adm .thumb-slot .field input { border: 0; border-top: 1.5px solid #d8d8de; border-radius: 0; font-size: 13.5px; }
.adm .featured-row { display: flex; align-items: center; justify-content: space-between; gap: 14px;
  margin-top: 11px; border: 1.5px solid #d8d8de; border-radius: 12px; padding: 10px 13px; background: #fff; min-width: 0; }
.adm .featured-row b { font-size: 15px; font-weight: 650; display: block; }
.adm .featured-row span { font-size: 13.5px; color: var(--gray); }
.adm .featured-row > div { min-width: 0; }
@media (max-width: 760px) { .adm .thumb-grid { grid-template-columns: minmax(0,1fr) minmax(0,1fr); gap: 9px; } }
`;

export const html: string = `
<section class="view" id="view-blog" aria-label="Blog" hidden>
  <div class="head-row"><div>
    <div class="eyebrow">Admin · Blog</div>
    <h1>Blog</h1>
    <p class="sub">Muse writes and publishes these. You can rename, edit the summary, change thumbnails, unpublish or delete.</p>
  </div></div>
  <div class="toolbar">
    <label class="search" data-tooltip="Search articles by title">${svg("search", 18)}<input type="search" placeholder="Search articles…" aria-label="Search articles by title" data-tooltip="Search articles by title" data-search="blog"></label>
    <div class="chips" data-chips="blog">
      <button type="button" class="chip on" data-status="ALL" data-tooltip="Show everything" aria-label="All — show everything">All</button>
      <button type="button" class="chip" data-status="PUBLISHED" data-tooltip="Show only: Published" aria-label="Published — show only published">Published</button>
      <button type="button" class="chip" data-status="UNPUBLISHED" data-tooltip="Show only: Unpublished" aria-label="Unpublished — show only unpublished">Unpublished</button>
    </div>
  </div>
  <div class="rows" id="blogRows" tabindex="0" role="region" aria-label="Blog articles"><p class="adm-state">Loading…</p></div>
  <div class="load-more" id="blogMore" hidden></div>
  <div class="empty" id="blogEmpty" hidden>No articles match. Try another search.</div>
</section>`;

export const css: string = PUBLISHING_CSS;

export const script: string = `/* ===== Publishing lane: Blog list, six-field drawer, revision lifecycle ===== */
var admBlogState = { q: "", status: "ALL", cursor: null, records: {} };
var admBlogDrawer = { rec: null, featured: false };

function admBlogPill(status) {
  var cls = "pill-draft";
  if (status === "PUBLISHED") cls = "pill-pub";
  else if (status === "DRAFT") cls = "pill-review";
  return '<span class="pill ' + cls + ' pill-align">' + admEsc(status || "") + "</span>";
}

function admBlogPending(rec) {
  return rec && typeof rec.workingVersion === "number" &&
    typeof rec.publicVersion === "number" && rec.workingVersion > rec.publicVersion;
}

function admBlogRow(rec) {
  var title = String(rec.title || "Untitled article");
  var parts = [];
  if (rec.summary) parts.push(String(rec.summary).slice(0, 140));
  if (rec.featured) parts.push("Featured");
  if (admBlogPending(rec)) parts.push("working copy ahead of live");
  if (rec.updatedAt) parts.push(admTime(rec.updatedAt));
  var meta = parts.join(" · ") || "No extra details";
  var isPub = rec.status === "PUBLISHED";
  var toggleIcon = isPub ? "eyeOff" : "eye";
  var toggleTip = isPub ? "Hide from members" : "Show to members";
  return (
    '<article class="row" data-id="' + admEsc(rec.id) + '" data-version="' + admEsc(String(rec.version)) + '" data-status="' + admEsc(rec.status || "") + '">' +
    '<span class="thumb">' + admIcon("news", 24) + "</span>" +
    '<div class="row-main"><b title="' + admEsc(title) + '">' + admEsc(title) + "</b>" +
    '<p title="' + admEsc(meta) + '">' + admEsc(meta) + "</p></div>" +
    admBlogPill(rec.status) +
    '<div class="row-actions">' +
    '<button type="button" class="icon-btn" data-bact="edit" data-tooltip="Edit title and thumbnails" aria-label="Edit ' + admEsc(title) + '">' + admIcon("pen") + "</button>" +
    '<button type="button" class="icon-btn" data-bact="toggle" data-tooltip="' + toggleTip + '" aria-label="' + (isPub ? "Unpublish " : "Publish ") + admEsc(title) + '">' + admIcon(toggleIcon) + "</button>" +
    '<button type="button" class="icon-btn danger" data-bact="delete" data-tooltip="Delete permanently" aria-label="Delete ' + admEsc(title) + '">' + admIcon("trash") + "</button>" +
    "</div></article>"
  );
}

async function admBlogLoad(append) {
  var list = document.getElementById("blogRows");
  var empty = document.getElementById("blogEmpty");
  var more = document.getElementById("blogMore");
  var url = "/api/admin/articles?limit=20&status=" + encodeURIComponent(admBlogState.status) +
    (admBlogState.q ? "&q=" + encodeURIComponent(admBlogState.q) : "") +
    (append && admBlogState.cursor ? "&cursor=" + encodeURIComponent(admBlogState.cursor) : "");
  var r = await admGet(url);
  if (!r.ok || !r.items) {
    if (!append) {
      admState(list, "Unavailable — the article list could not be loaded.");
      empty.hidden = true;
      more.hidden = true;
    } else {
      admFail(r);
    }
    return;
  }
  admBlogState.cursor = r.nextCursor || null;
  var html = "";
  var fresh = {};
  for (var i = 0; i < r.items.length; i++) {
    html += admBlogRow(r.items[i]);
    fresh[r.items[i].id] = r.items[i];
  }
  if (append) list.insertAdjacentHTML("beforeend", html);
  else list.innerHTML = html;
  for (var k in fresh) admBlogState.records[fresh[k].id] = fresh[k];
  var total = list.querySelectorAll(".row").length;
  empty.hidden = total > 0;
  if (admBlogState.cursor) {
    more.hidden = false;
    more.innerHTML = '<button type="button" class="btn btn-soft" data-more="blog" data-tooltip="Show the next page of results" aria-label="Load more articles">Load more</button>';
  } else {
    more.hidden = true;
    more.innerHTML = "";
  }
  admTooltips(list);
}

function admBlogField(name, label, tip, opts) {
  opts = opts || {};
  var common = 'id="admBF_' + name + '" data-bf="' + name + '" aria-label="' + admEsc(label) +
    '" data-tooltip="' + admEsc(tip) + '"';
  var val = admEsc(opts.value === null || opts.value === undefined ? "" : opts.value);
  var el;
  if (opts.type === "textarea") {
    el = "<textarea " + common + ' rows="' + (opts.rows || 3) + '"' +
      (opts.maxlength ? ' maxlength="' + opts.maxlength + '"' : "") +
      ' placeholder="' + admEsc(opts.placeholder || "") + '">' + val + "</textarea>";
  } else {
    el = "<input " + common + ' type="text" placeholder="' + admEsc(opts.placeholder || "") + '" value="' + val + '">';
  }
  var after = opts.after || "";
  // Field names live in placeholders only (no visible label above the input).
  // Tooltip on the .field wrapper: ::after is not painted on form controls.
  return '<div class="field" data-tooltip="' + admEsc(tip) + '">' + el + after + "</div>";
}

function admBlogFieldsHtml(rec) {
  rec = rec || {};
  var counter = String(rec.summary || "").length;
  var summaryAfter =
    '<span class="adm-counter' + (counter > 0 && counter < 40 ? " short" : "") + '" data-summary-count>' +
    counter + " / 300 — publish needs 40–300</span>";
  var pending = admBlogPending(rec)
    ? '<p class="adm-pending">Working copy is ahead of the live version (working v' + rec.workingVersion +
      ", live v" + rec.publicVersion + ") — publish to make it public.</p>"
    : "";
  return (
    pending +
    admBlogField("title", "Article title", "Headline members see on Discover (1 to 120 characters)", {
      type: "textarea",
      rows: 2,
      maxlength: 120,
      value: rec.title,
      placeholder: "Article title",
    }) +
    admBlogField("summary", "Summary", "Short summary shown on the article card (40 to 300 characters to publish)", {
      type: "textarea",
      rows: 3,
      maxlength: 300,
      value: rec.summary,
      placeholder: "Summary",
      after: summaryAfter,
    }) +
    admBlogField("categoryId", "Category ID", "Topic label shown on the card — one existing category ID, or empty", {
      value: rec.categoryId,
      placeholder: "Category ID (optional)",
    }) +
    '<div class="featured-row"><div><b>Featured</b><span>Show this article first on Discover</span></div>' +
    '<button type="button" class="switch" role="switch" aria-checked="' + (rec.featured ? "true" : "false") +
    '" data-featured aria-label="Featured" data-tooltip="Pin this article at the top of Discover"></button></div>' +
    '<div class="thumb-grid">' +
    '<div class="thumb-slot"><div class="thumb-img">' + admIcon("image", 22) + "Cover</div>" +
    '<div class="field" data-tooltip="Media ID for thumbnail 1 (the cover)"><input data-bf="thumbnail1MediaId" type="text" placeholder="Media ID" aria-label="Thumbnail 1 media ID" data-tooltip="Media ID for thumbnail 1 (the cover)" value="' +
    admEsc(rec.thumbnail1MediaId || "") + '"></div></div>' +
    '<div class="thumb-slot"><div class="thumb-img">' + admIcon("image", 22) + "Second</div>" +
    '<div class="field" data-tooltip="Media ID for thumbnail 2 (the distinct second image)"><input data-bf="thumbnail2MediaId" type="text" placeholder="Media ID" aria-label="Thumbnail 2 media ID" data-tooltip="Media ID for thumbnail 2 (the distinct second image)" value="' +
    admEsc(rec.thumbnail2MediaId || "") + '"></div></div>' +
    "</div>" +
    '<p class="hint" style="margin-top:12px">Only these six fields change here — never the article body.</p>'
  );
}

function admBlogCollect() {
  var out = {};
  var els = document.querySelectorAll("#admDrawerFields [data-bf]");
  for (var i = 0; i < els.length; i++) out[els[i].getAttribute("data-bf")] = els[i].value.trim();
  return out;
}

function admBlogPayload(raw) {
  var title = String(raw.title || "");
  if (!title || title.length > 120) return { error: "Title must be 1 to 120 characters." };
  var summary = String(raw.summary || "");
  if (summary.length > 300) return { error: "Summary must be at most 300 characters." };
  var body = {
    title: title,
    summary: summary,
    categoryId: raw.categoryId ? raw.categoryId : null,
    featured: admBlogDrawer.featured === true,
    thumbnail1MediaId: raw.thumbnail1MediaId ? raw.thumbnail1MediaId : null,
    thumbnail2MediaId: raw.thumbnail2MediaId ? raw.thumbnail2MediaId : null,
  };
  return { body: body };
}

function admBlogOpen(rec) {
  admBlogDrawer.rec = rec || null;
  admBlogDrawer.featured = rec ? rec.featured === true : false;
  var foot =
    '<button type="button" class="btn btn-soft" data-blog-act="save" data-tooltip="Save these article changes" aria-label="Save changes">Save changes</button>' +
    '<button type="button" class="btn btn-black" data-blog-act="publish" data-tooltip="Make it live for members" aria-label="Publish">Publish</button>';
  admOpenDrawer({
    title: rec ? "Edit article" : "Edit article",
    hint: "Change the title, summary, category, featured or thumbnails. The public page updates only when you publish.",
    extraHtml: "",
    fieldsHtml: admBlogFieldsHtml(rec),
    footHtml: foot,
  });
  var summary = document.querySelector('#admDrawerFields [data-bf="summary"]');
  if (summary) {
    summary.addEventListener("input", function () {
      var n = summary.value.length;
      var el = document.querySelector("[data-summary-count]");
      if (el) {
        el.textContent = n + " / 300 — publish needs 40–300";
        el.classList.toggle("short", n > 0 && n < 40);
      }
    });
  }
  var feat = document.querySelector("#admDrawerFields [data-featured]");
  if (feat) {
    feat.addEventListener("click", function () {
      admBlogDrawer.featured = !admBlogDrawer.featured;
      feat.setAttribute("aria-checked", admBlogDrawer.featured ? "true" : "false");
    });
  }
}

async function admBlogSave(thenPublish) {
  var rec = admBlogDrawer.rec;
  if (!rec) {
    // No record in the drawer: NEVER pretend a save/publish happened — show
    // the drawer error and send no PATCH, no success toast, no close.
    admDrawerError("There is no article open — close this drawer and reopen it from the list.");
    return;
  }
  var raw = admBlogCollect();
  var payload = admBlogPayload(raw);
  if (payload.error) {
    admDrawerError(payload.error);
    return;
  }
  var working = rec;
  var patched = await admSend("PATCH", "/api/admin/articles/" + rec.id, {
    ifMatch: rec.workingVersion,
    body: payload.body,
    attempt: admAttempt(),
  });
  if (!patched.ok || !patched.data) {
    // 409 with a usable currentVersion: consume it into the drawer AND the
    // list cache so the next save carries the fresh If-Match — but never
    // overwrite the user's edits with server content, never toast success
    // and never close: they must review, then save again.
    var saveConflict =
      patched.status === 409 && patched.details &&
      typeof patched.details.currentVersion === "number" &&
      isFinite(patched.details.currentVersion) &&
      Math.floor(patched.details.currentVersion) === patched.details.currentVersion &&
      patched.details.currentVersion > 0;
    if (saveConflict) {
      var saveV = { workingVersion: patched.details.currentVersion };
      admBlogDrawer.rec = Object.assign({}, admBlogDrawer.rec, saveV);
      admBlogState.records[rec.id] = Object.assign({}, admBlogState.records[rec.id] || {}, saveV);
      admBlogLoad(false);
      admDrawerError("This article changed elsewhere — close and reopen it to review the latest version, or save again to overwrite it with your edits.");
      return;
    }
    admDrawerError(admMessage(patched));
    admFail(patched);
    return;
  }
  working = patched.data;
  // Merge the server record into the drawer AND the list cache NOW, so a
  // publish that fails next leaves the drawer carrying the fresh
  // workingVersion/publicVersion — an immediate retry sends current
  // If-Match / expectedWorkingVersion instead of a stale 409 loop.
  admBlogDrawer.rec = Object.assign({}, admBlogDrawer.rec, working);
  admBlogState.records[working.id] = Object.assign({}, admBlogState.records[working.id] || {}, working);
  if (!thenPublish) {
    admCloseDrawer();
    admToast("Article updated.", false);
    admBlogLoad(false);
    return;
  }
  var pub = await admSend("POST", "/api/admin/articles/" + working.id + "/publish", {
    ifMatch: working.publicVersion,
    body: { expectedWorkingVersion: working.workingVersion },
    attempt: admAttempt(),
  });
  if (pub.data) {
    // Success or a body that carries versions: merge publicVersion/status/
    // approvedRevisionId into the drawer and the list (truthful either way).
    admBlogDrawer.rec = Object.assign({}, admBlogDrawer.rec, pub.data);
    if (pub.data.id) {
      admBlogState.records[pub.data.id] = Object.assign({}, admBlogState.records[pub.data.id] || {}, pub.data);
    }
  }
  if (!pub.ok) {
    var msg = admMessage(pub);
    if (pub.status === 422 && pub.details) {
      if (pub.details.field === "summary") {
        msg = "Publish blocked — the summary needs 40 to 300 characters (it is " +
          pub.details.actualLength + "): " + String(pub.details.reason || "checklist failed");
      } else if (pub.details.reason) {
        msg = "Publish blocked: " + String(pub.details.reason);
      }
    } else if (
      pub.status === 409 && pub.details &&
      typeof pub.details.currentVersion === "number" &&
      isFinite(pub.details.currentVersion) &&
      Math.floor(pub.details.currentVersion) === pub.details.currentVersion &&
      pub.details.currentVersion > 0
    ) {
      // 409 with a usable currentVersion: consume it as the drawer's and
      // list cache's publicVersion; the refresh below re-renders both
      // truthfully (the conflict error still surfaces — no silent publish).
      var pubV = { publicVersion: pub.details.currentVersion };
      admBlogDrawer.rec = Object.assign({}, admBlogDrawer.rec, pubV);
      admBlogState.records[working.id] = Object.assign({}, admBlogState.records[working.id] || {}, pubV);
    }
    admDrawerError(msg);
    admToast(msg, true);
    admBlogLoad(false);
    return;
  }
  admCloseDrawer();
  admToast("Published. Members can see it now.", false);
  admBlogLoad(false);
}

async function admBlogToggle(row) {
  var rec = admBlogState.records[row.getAttribute("data-id")];
  if (!rec) return;
  if (rec.status === "PUBLISHED") {
    var answer = await admConfirm({
      title: "Unpublish “" + String(rec.title || "article") + "”?",
      text: "The article disappears from Discover right away. You can publish it again any time.",
      cancelLabel: "Keep it",
      confirmLabel: "Unpublish",
      confirmTip: "Hide it from Discover",
      requireReason: true,
    });
    if (!answer.ok) return;
    var un = await admSend("POST", "/api/admin/articles/" + rec.id + "/unpublish", {
      ifMatch: rec.publicVersion,
      body: { reason: answer.reason },
      attempt: admAttempt(),
    });
    if (!un.ok) {
      admFail(un);
      return;
    }
    admToast("Unpublished — it is no longer public.", false);
  } else {
    var pub = await admSend("POST", "/api/admin/articles/" + rec.id + "/publish", {
      ifMatch: rec.publicVersion,
      body: { expectedWorkingVersion: rec.workingVersion },
      attempt: admAttempt(),
    });
    if (!pub.ok) {
      var msg = admMessage(pub);
      if (pub.status === 422 && pub.details && pub.details.field === "summary") {
        msg = "Publish blocked — the summary needs 40 to 300 characters (it is " +
          pub.details.actualLength + "): " + String(pub.details.reason || "checklist failed");
      }
      admToast(msg, true);
      return;
    }
    admToast("Published. Members can see it now.", false);
  }
  admBlogLoad(false);
}

async function admBlogDelete(row) {
  var rec = admBlogState.records[row.getAttribute("data-id")];
  if (!rec) return;
  var answer = await admConfirm({
    title: "Delete “" + String(rec.title || "article") + "”?",
    text: "This removes it for everyone. You can unpublish instead if you might want it back.",
    cancelLabel: "Keep it",
    confirmLabel: "Delete",
    confirmTip: "Delete it for everyone",
    requireReason: true,
  });
  if (!answer.ok) return;
  var r = await admSend("DELETE", "/api/admin/articles/" + rec.id, {
    ifMatch: rec.publicVersion,
    body: { reason: answer.reason },
    attempt: admAttempt(),
  });
  if (!r.ok) {
    admFail(r);
    return;
  }
  admToast("Deleted. Muse has been told not to re-add it.", false);
  admBlogLoad(false);
}

function admBlogInit() {
  admLoaders.blog = function () {
    admBlogLoad(false);
  };
  var search = document.querySelector('[data-search="blog"]');
  var timer = null;
  search.addEventListener("input", function () {
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () {
      admBlogState.q = search.value.trim();
      admBlogLoad(false);
    }, 250);
  });
  var chipsEl = document.querySelector('[data-chips="blog"]');
  chipsEl.addEventListener("click", function (e) {
    var chip = e.target && e.target.closest ? e.target.closest(".chip") : null;
    if (!chip) return;
    var all = chipsEl.querySelectorAll(".chip");
    for (var c = 0; c < all.length; c++) all[c].classList.remove("on");
    chip.classList.add("on");
    admBlogState.status = chip.getAttribute("data-status");
    admBlogLoad(false);
  });
  document.getElementById("view-blog").addEventListener("click", function (e) {
    var el = e.target && e.target.closest ? e.target.closest("[data-bact],[data-more]") : null;
    if (!el) return;
    if (el.hasAttribute("data-more")) {
      admBlogLoad(true);
      return;
    }
    var row = el.closest(".row");
    if (!row) return;
    var act = el.getAttribute("data-bact");
    var rec = admBlogState.records[row.getAttribute("data-id")];
    if (act === "edit") admBlogOpen(rec || null);
    else if (act === "toggle") admBlogToggle(row);
    else if (act === "delete") admBlogDelete(row);
  });
  document.getElementById("admDrawerFoot").addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest("[data-blog-act]") : null;
    if (!btn) return;
    // A null drawer record is NOT silently ignored: admBlogSave surfaces the
    // drawer error itself (no PATCH, no success toast, no close).
    var act = btn.getAttribute("data-blog-act");
    if (act === "save") admBlogSave(false);
    else if (act === "publish") admBlogSave(true);
  });
  admCloseHooks.push(function () {
    admBlogDrawer.rec = null;
    admBlogDrawer.featured = false;
  });
}

admInits.push(admBlogInit);
`;

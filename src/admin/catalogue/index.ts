/**
 * Admin catalogue lane — Wills and Maps sections (contract v1 collections
 * endpoints). Exports `{ html, css, script }`; `console/index.ts` composes
 * them into ADMIN_CSS / ADMIN_SCRIPT / renderAdminMain.
 *
 * Visual authority: mockup v26 Wills/Maps views (search + status chips +
 * Add button + shared list rows + drawer forms with the exact WillFields /
 * MapFields sets). Behaviour authority: frozen contract v1 — list/search via
 * `?q=&status=`, create `POST`, edit `PATCH If-Match`, publish/unpublish/
 * delete with `If-Match` + confirm modal for destructive steps, staged
 * upload (POST uploads → PUT content → POST complete with sha256), CSV/JSON
 * export downloads. Initial state is honest loading; failures render
 * "Unavailable" — never sample rows.
 *
 * Guest View/Download controls and the blurred Map preview belong to the
 * collections PUBLIC page, not this Admin — intentionally not built here.
 */
import { svg } from "../console/icons.js";

export const CATALOGUE_CSS = `/* Catalogue lane: list/export/upload specifics (shared row/toolbar styles
   live in CONSOLE_CSS). */
.adm .export-btns { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.adm .export-btns .btn { padding: 9px 13px; }
.adm .row .row-sub { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; min-width: 0; }
.adm .drop input[type="file"] { position: absolute; width: 1px; height: 1px; opacity: 0; }
.adm .drop:focus-within { border-color: var(--red); box-shadow: 0 0 0 3px rgba(139,7,28,.10); }
@media (max-width: 760px) {
  .adm .head-actions { width: 100%; }
  .adm .head-actions .btn { flex: 1 1 auto; justify-content: center; }
  .adm .export-btns { width: 100%; }
  .adm .export-btns .btn { flex: 1; justify-content: center; }
}
`;

function chips(id: string, defs: Array<[string, string]>): string {
  return (
    '<div class="chips" data-chips="' +
    id +
    '">' +
    defs
      .map(([status, label]) => {
        const on = status === "ALL" ? " on" : "";
        const tip =
          status === "ALL" ? "Show everything" : "Show only: " + label;
        return (
          '<button type="button" class="chip' +
          on +
          '" data-status="' +
          status +
          '" data-tooltip="' +
          tip +
          '" aria-label="' +
          (status === "ALL" ? "All — show everything" : label + " — show only " + label.toLowerCase()) +
          '">' +
          label +
          "</button>"
        );
      })
      .join("") +
    "</div>"
  );
}

function section(
  view: "wills" | "maps",
  opts: {
    eyebrow: string;
    title: string;
    sub: string;
    addTip: string;
    placeholder: string;
    searchTip: string;
    chipDefs: Array<[string, string]>;
    emptyText: string;
  },
): string {
  return (
    '<section class="view" id="view-' +
    view +
    '" aria-label="' +
    opts.title +
    '" hidden>' +
    '<div class="head-row"><div>' +
    '<div class="eyebrow">' +
    opts.eyebrow +
    "</div><h1>" +
    opts.title +
    '</h1><p class="sub">' +
    opts.sub +
    "</p></div>" +
    '<div class="head-actions">' +
    '<div class="export-btns">' +
    '<button type="button" class="btn btn-soft" data-export="csv" data-tooltip="Download all ' +
    view +
    ' as CSV" aria-label="Export ' +
    view +
    ' as CSV">CSV</button>' +
    '<button type="button" class="btn btn-soft" data-export="json" data-tooltip="Download all ' +
    view +
    ' as JSON" aria-label="Export ' +
    view +
    ' as JSON">JSON</button>' +
    "</div>" +
    '<button type="button" class="btn btn-black" data-add="' +
    (view === "wills" ? "will" : "map") +
    '" data-tooltip="' +
    opts.addTip +
    '" aria-label="' +
    opts.addTip +
    '">' +
    svg("plus", 18) +
    "Add a " +
    (view === "wills" ? "will" : "map") +
    "</button>" +
    "</div></div>" +
    '<div class="toolbar">' +
    '<label class="search" data-tooltip="' +
    opts.searchTip +
    '">' +
    svg("search", 18) +
    '<input type="search" placeholder="' +
    opts.placeholder +
    '" aria-label="' +
    opts.searchTip +
    '" data-tooltip="' +
    opts.searchTip +
    '" data-search="' +
    view +
    '"></label>' +
    chips(view, opts.chipDefs) +
    "</div>" +
    '<div class="rows" id="' +
    view +
    'Rows" tabindex="0" role="region" aria-label="' +
    opts.title +
    ' list"><p class="adm-state">Loading…</p></div>' +
    '<div class="load-more" id="' +
    view +
    'More" hidden></div>' +
    '<div class="empty" id="' +
    view +
    'Empty" hidden>' +
    opts.emptyText +
    "</div>" +
    "</section>"
  );
}

/** Wills + Maps view sections (no data: honest loading states only). */
export const html: string =
  section("wills", {
    eyebrow: "Admin · Wills",
    title: "Wills",
    sub: "Muse uploads and researches these. Add or fix one by hand any time.",
    addTip: "Add a will by hand",
    placeholder: "Search surname, parish, reference…",
    searchTip: "Search by surname, parish or reference",
    chipDefs: [
      ["ALL", "All"],
      ["PUBLISHED", "Published"],
      ["DRAFT", "Draft"],
      ["NEEDS_REVIEW", "Needs review"],
    ],
    emptyText: "No wills match. Try another search.",
  }) +
  section("maps", {
    eyebrow: "Admin · Maps",
    title: "Maps",
    sub: "Historic maps members can view and download after sign-in.",
    addTip: "Add a map by hand",
    placeholder: "Search maps…",
    searchTip: "Search maps by title or place",
    chipDefs: [
      ["ALL", "All"],
      ["PUBLISHED", "Published"],
      ["DRAFT", "Draft"],
    ],
    emptyText: "No maps match. Try another search.",
  });

export const css: string = CATALOGUE_CSS;

export const script: string = `/* ===== Catalogue lane: shared Wills/Maps list, drawer, upload, export ===== */
var admCatKeys = ["wills", "maps"];
var admCatState = {
  wills: { q: "", status: "ALL", cursor: null, records: {} },
  maps: { q: "", status: "ALL", cursor: null, records: {} },
};
var admCatDrawer = { key: null, rec: null, pending: null };

function admCatPath(key) {
  return key === "maps" ? "/api/admin/maps" : "/api/admin/wills";
}

function admPill(status) {
  var cls = "pill-draft";
  if (status === "PUBLISHED") cls = "pill-pub";
  else if (status === "NEEDS_REVIEW") cls = "pill-review";
  return '<span class="pill ' + cls + ' pill-align">' + admEsc(status || "") + "</span>";
}

function admCatTitle(key, rec) {
  var f = (rec && rec.fields) || {};
  if (key === "wills") {
    var name = String(f.firstName || "").trim() + " " + String(f.surname || "").trim();
    return name.trim() || "Untitled will";
  }
  return String(f.title || "").trim() || "Untitled map";
}

function admCatMeta(key, rec) {
  var f = (rec && rec.fields) || {};
  var parts = [];
  if (key === "wills") {
    if (f.yearProved !== null && f.yearProved !== undefined) parts.push(String(f.yearProved));
    if (f.parish) parts.push(String(f.parish));
    if (f.county) parts.push(String(f.county));
    if (f.occupation) parts.push(String(f.occupation));
  } else {
    if (f.date) parts.push(String(f.date));
    if (f.place) parts.push(String(f.place).slice(0, 120));
    if (f.collection) parts.push(String(f.collection));
  }
  var joined = parts.join(" · ");
  if (!joined) joined = key === "wills" ? "No details yet" : "No details yet";
  if (rec && rec.downloadRights) joined = joined + " · " + String(rec.downloadRights).split("_").join(" ").toLowerCase();
  return joined;
}

function admCatRow(key, rec, icon) {
  var id = admEsc(rec.id);
  var title = admCatTitle(key, rec);
  var meta = admCatMeta(key, rec);
  var ref = rec.fields && rec.fields.reference ? String(rec.fields.reference) : "";
  var status = rec.status || "";
  var isPub = status === "PUBLISHED";
  var toggleIcon = isPub ? "eyeOff" : "eye";
  var toggleTip = isPub ? "Hide from members" : "Show to members";
  var toggleLabel = (isPub ? "Unpublish " : "Publish ") + title;
  return (
    '<article class="row" data-id="' + id + '" data-version="' + admEsc(String(rec.version)) + '" data-status="' + admEsc(status) + '">' +
    '<span class="thumb">' + admIcon(icon, 24) + "</span>" +
    '<div class="row-main"><b title="' + admEsc(title) + '">' + admEsc(title) + "</b>" +
    '<p title="' + admEsc(meta) + '">' + admEsc(meta) +
    (ref ? ' &nbsp;<span class="ref">' + admEsc(ref) + "</span>" : "") + "</p></div>" +
    admPill(status) +
    '<div class="row-actions">' +
    '<button type="button" class="icon-btn" data-act="edit" data-tooltip="Edit details" aria-label="Edit ' + admEsc(title) + '">' + admIcon("pen") + "</button>" +
    '<button type="button" class="icon-btn" data-act="toggle" data-tooltip="' + toggleTip + '" aria-label="' + admEsc(toggleLabel) + '">' + admIcon(toggleIcon) + "</button>" +
    '<button type="button" class="icon-btn danger" data-act="delete" data-tooltip="Delete permanently" aria-label="Delete ' + admEsc(title) + '">' + admIcon("trash") + "</button>" +
    "</div></article>"
  );
}

async function admCatLoad(key, append) {
  var st = admCatState[key];
  var list = document.getElementById(key + "Rows");
  var empty = document.getElementById(key + "Empty");
  var more = document.getElementById(key + "More");
  var url = admCatPath(key) + "?limit=20&status=" + encodeURIComponent(st.status) +
    (st.q ? "&q=" + encodeURIComponent(st.q) : "") +
    (append && st.cursor ? "&cursor=" + encodeURIComponent(st.cursor) : "");
  var r = await admGet(url);
  if (!r.ok || !r.items) {
    if (!append) {
      admState(list, "Unavailable — the " + key + " list could not be loaded.");
      empty.hidden = true;
      more.hidden = true;
    } else {
      admFail(r);
    }
    return;
  }
  st.cursor = r.nextCursor || null;
  var fresh = {};
  for (var i = 0; i < r.items.length; i++) fresh[r.items[i].id] = r.items[i];
  if (append) {
    var html = "";
    for (var j = 0; j < r.items.length; j++) {
      html += admCatRow(key, r.items[j], key === "wills" ? "scroll" : "map");
    }
    list.insertAdjacentHTML("beforeend", html);
    for (var k in fresh) st.records[k] = fresh[k];
  } else {
    list.innerHTML = "";
    for (var m = 0; m < r.items.length; m++) {
      list.insertAdjacentHTML("beforeend", admCatRow(key, r.items[m], key === "wills" ? "scroll" : "map"));
    }
    st.records = fresh;
  }
  var total = list.querySelectorAll(".row").length;
  empty.hidden = total > 0;
  if (st.cursor) {
    more.hidden = false;
    more.innerHTML = '<button type="button" class="btn btn-soft" data-more="' + key + '" data-tooltip="Show the next page of results" aria-label="Load more ' + key + '">Load more</button>';
  } else {
    more.hidden = true;
    more.innerHTML = "";
  }
  admTooltips(list);
}

/* ---- drawer forms: exact WillFields / MapFields + downloadRights ---- */
function admField(name, label, tip, opts) {
  opts = opts || {};
  var common = 'id="admF_' + name + '" data-f="' + name + '" aria-label="' + admEsc(label) +
    '" data-tooltip="' + admEsc(tip) + '"';
  var val = admEsc(opts.value === null || opts.value === undefined ? "" : opts.value);
  var el;
  if (opts.type === "textarea") {
    el = "<textarea " + common + ' rows="' + (opts.rows || 3) + '" placeholder="' + admEsc(opts.placeholder || "") + '">' + val + "</textarea>";
  } else if (opts.type === "select") {
    var options = "";
    if (opts.placeholder) {
      var emptySelected = opts.value === undefined || opts.value === null || opts.value === "" ? " selected" : "";
      options += '<option value="" disabled' + emptySelected + ">" + admEsc(opts.placeholder) + "</option>";
    }
    var opts2 = opts.options || [];
    for (var i = 0; i < opts2.length; i++) {
      var selected = String(opts2[i][0]) === String(opts.value) ? " selected" : "";
      options += '<option value="' + admEsc(opts2[i][0]) + '"' + selected + ">" + admEsc(opts2[i][1]) + "</option>";
    }
    el = "<select " + common + ">" + options + "</select>";
  } else {
    el = "<input " + common + ' type="' + (opts.type || "text") + '" placeholder="' + admEsc(opts.placeholder || "") +
      '" value="' + val + '"' + (opts.inputmode ? ' inputmode="' + opts.inputmode + '"' : "") + ">";
  }
  // Field names live in placeholders only (no visible label above the input).
  // The tooltip lives on the .field wrapper because CSS ::after is not painted
  // on replaced form controls (input/select/textarea) in browsers.
  return '<div class="field" data-tooltip="' + admEsc(tip) + '">' + el + "</div>";
}

var ADM_RIGHTS = [
  ["MEMBERS_DOWNLOAD", "Members may download"],
  ["VIEW_ONLY", "View only, no download"],
  ["PRIVATE", "Keep private"],
];

function admWillFieldsHtml(v) {
  v = v || {};
  return (
    '<div class="field-row">' +
    admField("surname", "Surname", "Family name of the person who made the will", { value: v.surname, placeholder: "Surname" }) +
    admField("firstName", "First name", "First name of the person who made the will", { value: v.firstName, placeholder: "First name" }) +
    "</div>" +
    '<div class="field-row">' +
    admField("occupation", "Occupation", "Job the person did", { value: v.occupation, placeholder: "Occupation" }) +
    admField("yearProved", "Year proved", "Year the will was officially approved", { value: v.yearProved, placeholder: "Year proved", inputmode: "numeric" }) +
    "</div>" +
    '<div class="field-row">' +
    admField("parish", "Parish", "Village or town where the person lived", { value: v.parish, placeholder: "Parish" }) +
    admField("county", "County", "County where the parish is", { value: v.county, placeholder: "County" }) +
    "</div>" +
    '<div class="field-row wide-left">' +
    admField("archive", "Archive", "Archive that holds the original will", { value: v.archive, placeholder: "Archive" }) +
    admField("reference", "Reference", "Archive code to find the original", { value: v.reference, placeholder: "Reference" }) +
    "</div>" +
    admField("downloadRights", "Download rights", "Who can download the files", { type: "select", options: ADM_RIGHTS, value: v.downloadRights || "", placeholder: "Download rights" }) +
    admField("about", "About", "Extra notes about this will", { type: "textarea", value: v.about, placeholder: "About", rows: 3 })
  );
}

function admMapFieldsHtml(v) {
  v = v || {};
  return (
    admField("title", "Title", "Name of the map", { value: v.title, placeholder: "Title" }) +
    admField("date", "Date", "Year or years the map was made", { value: v.date, placeholder: "Date" }) +
    admField("place", "Place", "Places shown on the map", { type: "textarea", value: v.place, placeholder: "Place", rows: 2 }) +
    admField("archive", "Archive", "Archive that holds the original map", { value: v.archive, placeholder: "Archive" }) +
    admField("reference", "Reference", "Survey, publisher or archive code", { type: "textarea", value: v.reference, placeholder: "Reference", rows: 2 }) +
    '<div class="field-row">' +
    admField("collection", "Collection", "Collection this map belongs to", { value: v.collection, placeholder: "Collection" }) +
    admField("rights", "Rights", "Who owns the map and reuse rules", { value: v.rights, placeholder: "Rights" }) +
    "</div>" +
    admField("downloadRights", "Download rights", "Who can download the file", { type: "select", options: ADM_RIGHTS, value: v.downloadRights || "", placeholder: "Download rights" }) +
    admField("about", "About", "Extra notes about this map", { type: "textarea", value: v.about, placeholder: "About", rows: 3 })
  );
}

function admUploadHtml() {
  return (
    '<label class="drop" data-drop data-tooltip="Add the files for this record">' +
    '<input type="file" data-upload accept=".jpg,.jpeg,.png,.pdf,.docx,image/jpeg,image/png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" aria-label="Choose a file for this record" data-tooltip="Add the files for this record">' +
    '<span class="ic">' + admIcon("upload", 22) + "</span>" +
    "<b>Drop files here, or tap to choose</b>" +
    "<span>Files for this record — JPG, PNG, PDF, DOCX, up to 25 MiB each</span>" +
    "</label>" +
    '<p class="upload-state" data-upload-state hidden></p>'
  );
}

function admCollectFields() {
  var out = {};
  var els = document.querySelectorAll("#admDrawerFields [data-f]");
  for (var i = 0; i < els.length; i++) {
    out[els[i].getAttribute("data-f")] = els[i].value.trim();
  }
  return out;
}

function admCatPayload(key, raw) {
  var rights = raw.downloadRights || "PRIVATE";
  if (key === "wills") {
    var year = raw.yearProved ? Number(raw.yearProved) : null;
    if (year !== null && (!(year >= 1000 && year <= 2100) || isNaN(year))) {
      return { error: "Year proved must be a year between 1000 and 2100." };
    }
    if (!raw.surname) return { error: "Surname is required." };
    return {
      fields: {
        surname: raw.surname,
        firstName: raw.firstName || "",
        occupation: raw.occupation || null,
        yearProved: year,
        parish: raw.parish || null,
        county: raw.county || null,
        archive: raw.archive || null,
        reference: raw.reference || null,
        about: raw.about || null,
      },
      downloadRights: rights,
    };
  }
  if (!raw.title) return { error: "Title is required." };
  return {
    fields: {
      title: raw.title,
      date: raw.date || null,
      place: raw.place || null,
      archive: raw.archive || null,
      reference: raw.reference || null,
      collection: raw.collection || null,
      rights: raw.rights || null,
      about: raw.about || null,
    },
    downloadRights: rights,
  };
}

function admCatFoot(key, rec) {
  var saveLabel = rec ? "Save changes" : "Save draft";
  var saveTip = rec ? "Save these changes without publishing" : "Save privately — members cannot see it";
  return (
    '<button type="button" class="btn btn-soft" data-cat-act="save" data-tooltip="' + saveTip + '" aria-label="' + saveLabel + '">' + saveLabel + "</button>" +
    '<button type="button" class="btn btn-black" data-cat-act="publish" data-tooltip="Make it live for members" aria-label="Publish">Publish</button>'
  );
}

function admCatOpen(key, rec) {
  admCatDrawer.key = key;
  admCatDrawer.rec = rec || null;
  var addLabel = key === "wills" ? "Add a will" : "Add a map";
  var title = rec ? (key === "wills" ? "Edit — " : "Edit map — ") + admCatTitle(key, rec) : addLabel;
  var hint = rec
    ? key === "wills"
      ? "Fix the details, attach files, then publish. Members only can download the files."
      : "Fix the details, attach the map file, then publish. Members only can download the file."
    : key === "wills"
      ? "Fill in what you know and save a draft. Attach files once the draft exists, then publish."
      : "Fill in what you know and save a draft. Attach the file once the draft exists, then publish.";
  var fields = key === "wills" ? admWillFieldsHtml(rec ? rec.fields : {}) : admMapFieldsHtml(rec ? rec.fields : {});
  admCatDrawer.pending = null;
  admOpenDrawer({
    title: rec ? title : addLabel,
    hint: hint,
    extraHtml: admUploadHtml(),
    fieldsHtml: fields,
    footHtml: admCatFoot(key, rec),
  });
  var file = document.querySelector("#admDrawerExtra [data-upload]");
  if (file) {
    file.addEventListener("change", function () {
      if (file.files && file.files[0]) admCatPickFile(file.files[0]);
      file.value = "";
    });
  }
  var drop = document.querySelector("#admDrawerExtra [data-drop]");
  if (drop) {
    drop.addEventListener("dragover", function (e) {
      e.preventDefault();
      drop.classList.add("dragover");
    });
    drop.addEventListener("dragleave", function (e) {
      e.preventDefault();
      drop.classList.remove("dragover");
    });
    drop.addEventListener("drop", function (e) {
      e.preventDefault();
      drop.classList.remove("dragover");
      var files = e.dataTransfer && e.dataTransfer.files;
      if (files && files[0]) admCatPickFile(files[0]);
    });
  }
  if (rec && rec.downloadRights) {
    var sel = document.querySelector('#admDrawerFields [data-f="downloadRights"]');
    if (sel) sel.value = rec.downloadRights;
  }
  if (rec && rec.fileIds && rec.fileIds.length) {
    admUploadState(rec.fileIds.length + " file(s) already attached.", false, true);
  }
}

function admUploadState(text, isError, isOk) {
  var el = document.querySelector("#admDrawerExtra [data-upload-state]");
  if (!el) return;
  el.textContent = text || "";
  el.hidden = !text;
  el.classList.toggle("err", isError === true);
  el.classList.toggle("ok", isOk === true);
}

function admUploadValidate(file) {
  if (!file) return "Choose a file first.";
  if (!admMimeFor(file.name)) return "Only JPG, PNG, PDF and DOCX files are allowed.";
  if (file.size < 1) return "This file is empty — it was not sent.";
  if (file.size > 25 * 1024 * 1024) return "This file is larger than the 25 MiB limit — it was not sent.";
  return "";
}

/* A file chosen before the record exists is kept as a pending upload and
   sent automatically once Save draft / Publish creates the record. */
function admCatPickFile(file) {
  var bad = admUploadValidate(file);
  if (bad) {
    admCatDrawer.pending = null;
    admUploadState(bad, true);
    return;
  }
  if (admCatDrawer.rec) {
    admCatDrawer.pending = null;
    admCatUpload(file, false);
    return;
  }
  admCatDrawer.pending = file;
  admUploadState("Ready to upload: " + file.name + " — it is sent when you save the draft.", false, true);
}

function admHex(buf) {
  var b = new Uint8Array(buf);
  var h = "";
  for (var i = 0; i < b.length; i++) h += (b[i] < 16 ? "0" : "") + b[i].toString(16);
  return h;
}

function admMimeFor(name) {
  var lower = String(name || "").toLowerCase();
  if (lower.slice(-4) === ".jpg" || lower.slice(-5) === ".jpeg") return "image/jpeg";
  if (lower.slice(-4) === ".png") return "image/png";
  if (lower.slice(-4) === ".pdf") return "application/pdf";
  if (lower.slice(-5) === ".docx") return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return "";
}

/* Staged upload: hash locally (crypto.subtle sha256) → POST uploads
   (If-Match record) → PUT raw content (If-Match session) → POST complete
   with the same sha256. 413 and friends surface truthfully. Returns true
   only after the server confirmed COMPLETE. */
async function admCatUpload(file, quiet) {
  var key = admCatDrawer.key;
  var rec = admCatDrawer.rec;
  if (!rec) {
    admUploadState("Save the draft first, then attach files.", true);
    return false;
  }
  var bad = admUploadValidate(file);
  if (bad) {
    admUploadState(bad, true);
    return false;
  }
  var mime = admMimeFor(file.name);
  try {
    admUploadState("Hashing the file…", false, false);
    var buf = await file.arrayBuffer();
    var digest = await crypto.subtle.digest("SHA-256", buf);
    var sha = admHex(digest);
    admUploadState("Staging the upload…", false, false);
    var attempt = admAttempt();
    var staged = await admSend("POST", admCatPath(key) + "/" + rec.id + "/uploads", {
      ifMatch: rec.version,
      attempt: attempt,
      body: { fileName: file.name, mimeType: mime, byteLength: file.size, sha256: sha },
    });
    if (!staged.ok || !staged.data) {
      admUploadState(admMessage(staged), true);
      return false;
    }
    admUploadState("Sending the file…", false, false);
    var session = staged.data;
    var put = await admSend("PUT", admCatPath(key) + "/" + rec.id + "/uploads/" + session.id + "/content", {
      ifMatch: session.version,
      raw: buf,
      contentType: mime,
    });
    if (!put.ok) {
      admUploadState(admMessage(put), true);
      return false;
    }
    admUploadState("Verifying the checksum…", false, false);
    var uploaded = put.data || {};
    var done = await admSend("POST", admCatPath(key) + "/" + rec.id + "/uploads/" + session.id + "/complete", {
      ifMatch: uploaded.version,
      attempt: admAttempt(),
      body: { sha256: sha },
    });
    if (!done.ok) {
      admUploadState(admMessage(done), true);
      return false;
    }
    admUploadState("Uploaded and verified: " + file.name, false, true);
    if (!quiet) admToast("File uploaded and verified.", false);
    var fresh = await admGet(admCatPath(key) + "/" + rec.id);
    if (fresh.ok && fresh.data) {
      admCatDrawer.rec = fresh.data;
      admCatState[key].records[fresh.data.id] = fresh.data;
    }
    if (!quiet) admCatLoad(key, false);
    return true;
  } catch (e) {
    admUploadState("The upload could not be completed — nothing was published.", true);
    return false;
  }
}

async function admCatSave(key, thenPublish) {
  var rec = admCatDrawer.rec;
  var raw = admCollectFields();
  var payload = admCatPayload(key, raw);
  if (payload.error) {
    admDrawerError(payload.error);
    return;
  }
  var saved;
  if (rec) {
    saved = await admSend("PATCH", admCatPath(key) + "/" + rec.id, {
      ifMatch: rec.version,
      body: payload,
      attempt: admAttempt(),
    });
  } else {
    saved = await admSend("POST", admCatPath(key), { body: payload, attempt: admAttempt() });
  }
  if (!saved.ok || !saved.data) {
    admDrawerError(admMessage(saved));
    admFail(saved);
    return;
  }
  admDrawerError("");
  admCatDrawer.rec = saved.data;
  admCatState[key].records[saved.data.id] = saved.data;
  var hadPending = admCatDrawer.pending;
  if (hadPending) {
    admUploadState("Saving the draft, then uploading " + hadPending.name + "…", false, false);
    var upOk = await admCatUpload(hadPending, true);
    if (!upOk) {
      // Draft exists now and the drawer keeps the fresh version; the upload
      // error stays visible so the user can retry without losing anything.
      admCatLoad(key, false);
      return;
    }
    admCatDrawer.pending = null;
  }
  if (!thenPublish) {
    admCloseDrawer();
    admToast(
      hadPending
        ? rec ? "Saved and file uploaded." : "Saved as draft and file uploaded."
        : rec ? "Saved." : "Saved as draft — only you can see it.",
      false,
    );
    admCatLoad(key, false);
    return;
  }
  var current = admCatDrawer.rec || saved.data;
  var pub = await admSend("POST", admCatPath(key) + "/" + current.id + "/publish", {
    ifMatch: current.version,
    body: {},
    attempt: admAttempt(),
  });
  if (!pub.ok) {
    admDrawerError(admMessage(pub));
    admFail(pub);
    admCatLoad(key, false);
    return;
  }
  admCloseDrawer();
  admToast(hadPending ? "Published with file. Members can see it now." : "Published. Members can see it now.", false);
  admCatLoad(key, false);
}

async function admCatToggle(key, row) {
  var rec = admCatState[key].records[row.getAttribute("data-id")];
  if (!rec) return;
  var title = admCatTitle(key, rec);
  var isPub = rec.status === "PUBLISHED";
  if (isPub) {
    var hide = await admConfirm({
      title: "Hide “" + title + "”?",
      text: "Members can no longer see it. You can publish it again any time.",
      cancelLabel: "Keep it",
      confirmLabel: "Hide",
      confirmTip: "Hide it from members",
      requireReason: false,
    });
    if (!hide.ok) return;
    var un = await admSend("POST", admCatPath(key) + "/" + rec.id + "/unpublish", {
      ifMatch: rec.version,
      body: hide.reason ? { reason: hide.reason } : {},
      attempt: admAttempt(),
    });
    if (!un.ok) {
      admFail(un);
      return;
    }
    admToast("Unpublished — members can no longer see it.", false);
  } else {
    var pub = await admSend("POST", admCatPath(key) + "/" + rec.id + "/publish", {
      ifMatch: rec.version,
      body: {},
      attempt: admAttempt(),
    });
    if (!pub.ok) {
      admFail(pub);
      return;
    }
    admToast("Published — members can see it now.", false);
  }
  admCatLoad(key, false);
}

async function admCatDelete(key, row) {
  var rec = admCatState[key].records[row.getAttribute("data-id")];
  if (!rec) return;
  var title = admCatTitle(key, rec);
  var answer = await admConfirm({
    title: "Delete “" + title + "”?",
    text: "This removes it for everyone. You can unpublish instead if you might want it back.",
    cancelLabel: "Keep it",
    confirmLabel: "Delete",
    confirmTip: "Delete it for everyone",
    requireReason: true,
  });
  if (!answer.ok) return;
  var r = await admSend("DELETE", admCatPath(key) + "/" + rec.id, {
    ifMatch: rec.version,
    body: { reason: answer.reason },
    attempt: admAttempt(),
  });
  if (!r.ok) {
    admFail(r);
    return;
  }
  admToast("Deleted. Muse has been told not to re-add it.", false);
  admCatLoad(key, false);
}

function admExport(key, format) {
  var path = "/api/admin/exports/" + key + "?format=" + format;
  fetch(path, { headers: { "Accept": format === "csv" ? "text/csv, application/json" : "application/json" } })
    .then(function (res) {
      if (!res.ok) {
        return res.text().then(function (text) {
          var body = null;
          try {
            body = JSON.parse(text);
          } catch (e) {
            body = null;
          }
          admFail(admResult(res.status, false, body));
        });
      }
      return res.blob().then(function (blob) {
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = key + "." + format;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () {
          URL.revokeObjectURL(url);
        }, 1000);
        admToast("Exported " + key + " as " + format.toUpperCase() + ".", false);
      });
    })
    .catch(function () {
      admToast("The export could not be downloaded.", true);
    });
}

function admCatInit() {
  for (var i = 0; i < admCatKeys.length; i++) {
    (function (key) {
      admLoaders[key] = function () {
        admCatLoad(key, false);
      };
      var search = document.querySelector('[data-search="' + key + '"]');
      var timer = null;
      search.addEventListener("input", function () {
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () {
          admCatState[key].q = search.value.trim();
          admCatLoad(key, false);
        }, 250);
      });
      var chipsEl = document.querySelector('[data-chips="' + key + '"]');
      chipsEl.addEventListener("click", function (e) {
        var chip = e.target && e.target.closest ? e.target.closest(".chip") : null;
        if (!chip) return;
        var all = chipsEl.querySelectorAll(".chip");
        for (var c = 0; c < all.length; c++) all[c].classList.remove("on");
        chip.classList.add("on");
        admCatState[key].status = chip.getAttribute("data-status");
        admCatLoad(key, false);
      });
      var sectionEl = document.getElementById("view-" + key);
      sectionEl.addEventListener("click", function (e) {
        var el = e.target && e.target.closest ? e.target.closest("[data-add],[data-export],[data-act],[data-more]") : null;
        if (!el) return;
        if (el.hasAttribute("data-add")) {
          admCatOpen(key, null);
          return;
        }
        if (el.hasAttribute("data-export")) {
          admExport(key, el.getAttribute("data-export"));
          return;
        }
        if (el.hasAttribute("data-more")) {
          admCatLoad(key, true);
          return;
        }
        var row = el.closest(".row");
        if (!row) return;
        var act = el.getAttribute("data-act");
        if (act === "edit") admCatOpen(key, admCatState[key].records[row.getAttribute("data-id")] || null);
        else if (act === "toggle") admCatToggle(key, row);
        else if (act === "delete") admCatDelete(key, row);
      });
    })(admCatKeys[i]);
  }
  document.getElementById("admDrawerFoot").addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest("[data-cat-act]") : null;
    if (!btn || !admCatDrawer.key) return;
    var act = btn.getAttribute("data-cat-act");
    if (act === "save") admCatSave(admCatDrawer.key, false);
    else if (act === "publish") admCatSave(admCatDrawer.key, true);
  });
  admCloseHooks.push(function () {
    admCatDrawer.key = null;
    admCatDrawer.rec = null;
    admCatDrawer.pending = null;
  });
}

admInits.push(admCatInit);
`;

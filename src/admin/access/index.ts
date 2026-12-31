/**
 * Admin access lane — people/grants + invites (contract v1 studio access
 * endpoints). Exports `{ html, css, script }`; `console/index.ts` composes
 * them (html is a function of the effective grant).
 *
 * Visual authority: mockup v26 Admin access view (access-grid: people panel
 * + invite panel, compact rows, role explanations as row tooltips).
 * Behaviour authority: frozen contract v1 —
 *  - `GET /api/admin/access` → {people: Grant[], invites: Invite[]};
 *  - invite `POST /api/admin/invites {email,role}` (idempotent attempt),
 *    revoke invite `DELETE …/invites/{id} If-Match invite version`;
 *  - grant `PATCH …/grants/{id} If-Match` (only changed fields),
 *    revoke grant `DELETE …/grants/{id} If-Match` with confirm modal;
 *  - Muse is a distinct actorKind MUSE row; pendingEmail, REVOKED and
 *    EXPIRED states render truthfully; NO optimistic success anywhere.
 * Editor sees the section read-only (server enforces; UI does not offer
 * the controls). OWNER is never displayed (compatibility rule).
 */
export const ACCESS_CSS = `/* Access lane: compact grid + invite row (mockup lines 298–318, 306–318). */
.adm .access-grid { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1.25fr); gap: 16px; align-items: start; }
.adm .access-grid .panel { padding: 16px 18px; }
.adm .access-grid .panel h2 { font-size: 16px; }
.adm .access-grid .rows { gap: 8px; margin-top: 12px; }
.adm .access-grid .row { padding: 9px 12px; border-radius: 14px; gap: 11px; }
.adm .access-grid .thumb { width: 36px; height: 36px; border-radius: 11px; flex: none; font-size: 13px; }
.adm .access-grid .thumb.muse { font-size: 12px; }
.adm .access-grid .row-title { font-size: 15px; }
.adm .access-grid .row-meta { font-size: 13px; }
.adm .access-grid .row.is-revoked { opacity: .62; }
.adm .access-grid .field input, .adm .access-grid .field select { padding: 9px 12px; font-size: 14.5px; }
.adm .access-grid .btn { padding: 9px 15px; font-size: 14px; }
.adm .invite-row { display: flex; gap: 9px; margin-top: 12px; flex-wrap: wrap; align-items: flex-end; }
.adm .invite-row .field { margin-top: 0; min-width: 0; flex: 1; }
.adm .invite-row .field:first-child { flex: 1.7; }
.adm .invite-row .field:nth-child(2) { flex: 1; }
.adm .invite-row .btn { flex: none; align-self: flex-end; min-height: 40px; }
@media (max-width: 980px) { .adm .access-grid { grid-template-columns: minmax(0,1fr); } }
@media (max-width: 760px) {
  /* Mobile compact controls apply to the access lane too: Send invite and
     the Admin pill share the same 32px / 13px size (mockup F08/F10). */
  .adm .access-grid .btn { padding: 7px 12px; font-size: 13px; line-height: 1.2; min-height: 32px; }
  .adm .access-grid .field input, .adm .access-grid .field select { padding: 8px 11px; font-size: 13.5px; }
  .adm .invite-row .btn { min-height: 32px; }
  .adm .access-grid .row { grid-template-columns: 36px minmax(0,1fr) auto; gap: 4px 11px; }
  .adm .access-grid .row .pill { grid-column: auto; justify-self: end; margin-top: 0; }
  /* Admin role pill and Send invite share the exact same 32px / 13px size. */
  .adm .access-grid .pill-align { height: 32px; min-height: 32px; padding: 0 12px; font-size: 13px; }
  .adm .access-grid .row-actions { grid-column: 2 / -1; justify-self: end; margin-top: 2px; }
  .adm .access-grid .thumb { width: 36px; height: 36px; border-radius: 11px; }
}
@media (max-width: 560px) {
  .adm .invite-row { flex-wrap: wrap; }
  .adm .invite-row .field:first-child { flex: 1 1 100%; }
  .adm .invite-row .field:nth-child(2) { flex: 1; }
  .adm .invite-row .btn { flex: none; }
}
`;

export function html(grant: "ADMIN" | "EDITOR"): string {
  const isAdmin = grant === "ADMIN";
  const invitePanel = isAdmin
    ? `
    <div class="invite-row">
      <div class="field" data-tooltip="Email of the person you invite">
        <input id="admInviteEmail" type="email" placeholder="Email address" aria-label="Email of the person you invite" data-tooltip="Email of the person you invite"></div>
      <div class="field" data-tooltip="What this person may do">
        <select id="admInviteRole" aria-label="Role — what this person may do" data-tooltip="What this person may do">
          <option value="ADMIN">Admin</option><option value="EDITOR">Editor</option></select></div>
      <button type="button" class="btn btn-black" id="admSendInvite" data-tooltip="Email them an invite link" aria-label="Send invite">Send invite</button>
    </div>
    <p class="hint" style="margin-top:9px">They create their own account and password from the link.</p>`
    : `<p class="hint adm-readonly" style="margin-top:12px">Editor access is read-only here — only an Admin can invite, change roles or revoke.</p>`;

  return `
<section class="view" id="view-access" aria-label="Admin access" hidden>
  <div class="head-row"><div>
    <div class="eyebrow">Admin · Access</div>
    <h1>Admin access</h1>
    <p class="sub">Who can use this Admin.</p>
  </div></div>
  <div class="access-grid">
    <div class="panel"><h2>People with access</h2>
      <div class="rows" id="admPeople" tabindex="0" role="region" aria-label="People with access"><p class="adm-state">Loading…</p></div>
    </div>
    <div class="panel"><h2>${isAdmin ? "Invite a second admin" : "Invitations"}</h2>
      ${invitePanel}
      <div class="rows" id="admInvites" style="margin-top:12px"></div>
      <p class="hint" id="admNoInvites" style="margin-top:10px" hidden>No pending invites.</p>
      <p class="adm-state" id="admInvitesState">Loading…</p>
    </div>
  </div>
</section>`;
}

export const css: string = ACCESS_CSS;

export const script: string = `/* ===== Access lane: people, invites, grants ===== */
var admAccess = { people: [], invites: [] };
var admPersonDrawer = { grant: null };

function admRoleTip(role) {
  if (role === "ADMIN") return "Admin — can do everything, including adding admins and inviting editors.";
  return "Editor — can update and delete Wills, Maps, Blog and the review queue.";
}

function admPersonRow(p, isAdmin) {
  var isMuse = p.actorKind === "MUSE";
  var revoked = p.status === "REVOKED";
  var initial = isMuse ? "AI" : String(p.name || "?").charAt(0).toUpperCase();
  var meta = p.email || (isMuse ? "AI worker · writes & uploads" : "No email on file");
  if (p.pendingEmail) meta = meta + " · pending: " + p.pendingEmail;
  if (revoked) meta = meta + " · revoked";
  var pillCls = p.role === "ADMIN" ? "pill-pub" : "pill-draft";
  var pillText = p.role === "ADMIN" ? "Admin" : p.role === "EDITOR" ? "Editor" : admEsc(String(p.role || ""));
  var actions = "";
  if (isAdmin && !revoked) {
    actions = '<div class="row-actions">' +
      '<button type="button" class="icon-btn" data-pact="edit" data-tooltip="Update this person" aria-label="Update ' + admEsc(p.name || "person") + '">' + admIcon("pen") + "</button>" +
      '<button type="button" class="icon-btn danger" data-pact="revoke" data-tooltip="Remove their access" aria-label="Revoke ' + admEsc(p.name || "person") + '">' + admIcon("trash") + "</button>" +
      "</div>";
  }
  return (
    '<article class="row' + (revoked ? " is-revoked" : "") + '" data-gid="' + admEsc(p.id) + '" data-version="' + admEsc(String(p.version)) + '">' +
    '<div class="thumb' + (isMuse ? " muse" : "") + '"' + (isMuse ? ' style="background:var(--red);color:#fff"' : "") + ">" + admEsc(initial) + "</div>" +
    '<div class="row-main" data-tooltip="' + admEsc(admRoleTip(p.role)) + '">' +
    '<div class="row-title">' + admEsc(p.name || "Unnamed") + "</div>" +
    '<div class="row-meta">' + admEsc(meta) + (isMuse ? " · service actor" : "") + "</div></div>" +
    '<span class="pill ' + pillCls + ' pill-align">' + pillText + (revoked ? " · Revoked" : "") + "</span>" +
    actions +
    "</article>"
  );
}

function admInviteRow(inv, isAdmin) {
  // Present-but-non-string status (number/object) must not reach .charAt —
  // it renders as UNKNOWN; only a missing/null/empty status keeps PENDING.
  var rawStatus = inv.status;
  var status = typeof rawStatus === "string" ? (rawStatus || "PENDING")
    : rawStatus === undefined || rawStatus === null ? "PENDING" : "UNKNOWN";
  var pillCls = status === "PENDING" ? "pill-draft" : status === "ACCEPTED" ? "pill-pub" : "pill-review";
  var meta;
  if (status === "PENDING") meta = "Invite sent";
  else if (status === "ACCEPTED") meta = "Invite accepted";
  else if (status === "REVOKED") meta = "Invite revoked";
  else if (status === "EXPIRED") meta = "Invite expired";
  // Not admEsc'd here: the row renders admEsc(meta) — escaping twice would
  // show a stray &amp; to users.
  else meta = "Invite " + String(status).toLowerCase();
  if (inv.expiresAt && (status === "PENDING" || status === "EXPIRED")) {
    meta = meta + " · expires " + admTime(inv.expiresAt);
  }
  var action = "";
  // Revoke stays available for PENDING invites only — an ACCEPTED/REVOKED/
  // EXPIRED invite has nothing left to cancel.
  if (isAdmin && status === "PENDING") {
    action = '<div class="row-actions"><button type="button" class="btn btn-soft" data-iact="revoke" data-tooltip="Cancel this invite" aria-label="Revoke invite for ' + admEsc(inv.email || "person") + '">Revoke</button></div>';
  }
  var statusChip = status === "PENDING" ? "" : " · " + admEsc(status.charAt(0) + status.slice(1).toLowerCase());
  return (
    '<article class="row' + (status === "REVOKED" ? " is-revoked" : "") + '" data-iid="' + admEsc(inv.id) + '" data-version="' + admEsc(String(inv.version)) + '">' +
    '<div class="thumb">' + admEsc(String(inv.email || "?").charAt(0).toUpperCase()) + "</div>" +
    '<div class="row-main"><div class="row-title">' + admEsc(inv.email || "") + "</div>" +
    '<div class="row-meta">' + admEsc(meta) + "</div></div>" +
    '<span class="pill ' + pillCls + ' pill-align">' + (inv.role === "ADMIN" ? "Admin" : "Editor") + statusChip + "</span>" +
    action +
    "</article>"
  );
}

function admAccessRender() {
  var isAdmin = admGrant === "ADMIN";
  var peopleBox = document.getElementById("admPeople");
  var invitesBox = document.getElementById("admInvites");
  var invitesState = document.getElementById("admInvitesState");
  var noInvites = document.getElementById("admNoInvites");
  if (peopleBox && admAccess.people) {
    if (admAccess.people.length) {
      var html = "";
      for (var i = 0; i < admAccess.people.length; i++) html += admPersonRow(admAccess.people[i], isAdmin);
      peopleBox.innerHTML = html;
      admTooltips(peopleBox);
    } else {
      admState(peopleBox, "No one has access yet.");
    }
  }
  if (invitesBox) {
    invitesBox.innerHTML = "";
    // Every invite renders with its truthful status (PENDING / ACCEPTED /
    // REVOKED / EXPIRED) — nothing is filtered out of the list.
    for (var k = 0; k < admAccess.invites.length; k++) {
      invitesBox.insertAdjacentHTML("beforeend", admInviteRow(admAccess.invites[k], isAdmin));
    }
    if (invitesState) invitesState.hidden = true;
    if (noInvites) noInvites.hidden = admAccess.invites.length > 0;
    admTooltips(invitesBox);
  }
}

async function admLoadAccess() {
  var r = await admGet("/api/admin/access");
  var peopleBox = document.getElementById("admPeople");
  var invitesBox = document.getElementById("admInvites");
  var invitesState = document.getElementById("admInvitesState");
  var noInvites = document.getElementById("admNoInvites");
  if (!r.ok || !r.data) {
    // A failed reload must never leave the previous rows on screen: clear
    // both lists and show the truthful unavailable state.
    admAccess.people = [];
    admAccess.invites = [];
    admState(peopleBox, "Unavailable — access could not be loaded.");
    if (invitesBox) invitesBox.innerHTML = "";
    if (invitesState) {
      invitesState.hidden = false;
      invitesState.textContent = "Unavailable — invites could not be loaded.";
      invitesState.className = "adm-state";
    }
    if (noInvites) noInvites.hidden = true;
    return;
  }
  admAccess.people = r.data.people || [];
  admAccess.invites = r.data.invites || [];
  if (invitesState) invitesState.hidden = true;
  admAccessRender();
}

function admPersonOpen(p) {
  admPersonDrawer.grant = p;
  var fields =
    '<div class="field" data-tooltip="Name shown in Admin"><input id="admPF_name" data-pf="name" type="text" placeholder="Name" value="' +
    admEsc(p.name || "") + '" aria-label="Name shown in Admin" data-tooltip="Name shown in Admin"></div>' +
    '<div class="field" data-tooltip="Email they sign in with"><input id="admPF_email" data-pf="email" type="email" placeholder="Email address" value="' +
    admEsc(p.email || "") + '" aria-label="Email they sign in with" data-tooltip="Email they sign in with"></div>' +
    '<div class="field" data-tooltip="What this person may do"><select id="admPF_role" data-pf="role" aria-label="Role — what this person may do" data-tooltip="What this person may do">' +
    '<option value="ADMIN"' + (p.role === "ADMIN" ? " selected" : "") + ">Admin</option>" +
    '<option value="EDITOR"' + (p.role === "EDITOR" ? " selected" : "") + ">Editor</option></select></div>" +
    '<p class="hint" style="margin-top:12px">Changing the email sends a confirmation link to the new address. It stays pending until confirmed.</p>';
  admOpenDrawer({
    title: "Edit admin",
    hint: "Update name, email or role.",
    extraHtml: "",
    fieldsHtml: fields,
    footHtml:
      '<button type="button" class="btn btn-soft" data-person-act="cancel" data-tooltip="Close without saving" aria-label="Cancel">Cancel</button>' +
      '<button type="button" class="btn btn-black" data-person-act="save" data-tooltip="Save this admin" aria-label="Save changes">Save changes</button>',
  });
}

async function admPersonSave() {
  var p = admPersonDrawer.grant;
  if (!p) return;
  var name = document.querySelector('#admDrawerFields [data-pf="name"]').value.trim();
  var email = document.querySelector('#admDrawerFields [data-pf="email"]').value.trim();
  var role = document.querySelector('#admDrawerFields [data-pf="role"]').value;
  var body = {};
  if (name && name !== p.name) body.name = name;
  if (email !== (p.email || "")) body.email = email;
  if (role !== p.role) body.role = role;
  if (!Object.keys(body).length) {
    admDrawerError("Nothing to save — change a field first.");
    return;
  }
  var r = await admSend("PATCH", "/api/admin/grants/" + p.id, {
    ifMatch: p.version,
    body: body,
    attempt: admAttempt(),
  });
  if (!r.ok || !r.data) {
    admDrawerError(admMessage(r));
    admFail(r);
    return;
  }
  admCloseDrawer();
  admToast("Admin updated.", false);
  admLoadAccess();
}

async function admPersonRevoke(row) {
  var gid = row.getAttribute("data-gid");
  var name = row.querySelector(".row-title") ? row.querySelector(".row-title").textContent : "this person";
  var answer = await admConfirm({
    title: "Revoke access for " + name + "?",
    text: "They lose admin access right away. Their member account stays.",
    cancelLabel: "Keep it",
    confirmLabel: "Revoke access",
    confirmTip: "Remove their admin access now",
    requireReason: false,
  });
  if (!answer.ok) return;
  var version = Number(row.getAttribute("data-version"));
  var r = await admSend("DELETE", "/api/admin/grants/" + gid, {
    ifMatch: version,
    attempt: admAttempt(),
  });
  if (!r.ok) {
    admFail(r);
    return;
  }
  admToast("Access revoked for " + name + ".", false);
  admLoadAccess();
}

async function admInviteSend() {
  if (admGrant !== "ADMIN") return;
  var emailEl = document.getElementById("admInviteEmail");
  var roleEl = document.getElementById("admInviteRole");
  var email = emailEl.value.trim();
  if (email.indexOf("@") < 1) {
    admToast("Type a valid email address first.", true);
    emailEl.focus();
    return;
  }
  var r = await admSend("POST", "/api/admin/invites", {
    body: { email: email, role: roleEl.value },
    attempt: admAttempt(),
  });
  if (!r.ok || !r.data) {
    admFail(r);
    return;
  }
  emailEl.value = "";
  admToast("Invite sent to " + email + ".", false);
  admLoadAccess();
}

async function admInviteRevoke(row) {
  var iid = row.getAttribute("data-iid");
  var email = row.querySelector(".row-title") ? row.querySelector(".row-title").textContent : "this person";
  var answer = await admConfirm({
    title: "Cancel invite for " + email + "?",
    text: "The link stops working immediately. They will not be able to join from it.",
    cancelLabel: "Keep it",
    confirmLabel: "Cancel invite",
    confirmTip: "Cancel this invite",
    requireReason: false,
  });
  if (!answer.ok) return;
  var version = Number(row.getAttribute("data-version"));
  var r = await admSend("DELETE", "/api/admin/invites/" + iid, {
    ifMatch: version,
    attempt: admAttempt(),
  });
  if (!r.ok) {
    admFail(r);
    return;
  }
  admToast("Invite cancelled. The link no longer works.", false);
  admLoadAccess();
}

function admAccessInit() {
  admLoaders.access = function () {
    admLoadAccess();
  };
  var send = document.getElementById("admSendInvite");
  if (send) send.addEventListener("click", admInviteSend);
  var emailEl = document.getElementById("admInviteEmail");
  if (emailEl) {
    emailEl.addEventListener("keydown", function (e) {
      if (e.key === "Enter") admInviteSend();
    });
  }
  document.getElementById("view-access").addEventListener("click", function (e) {
    var el = e.target && e.target.closest ? e.target.closest("[data-pact],[data-iact]") : null;
    if (!el) return;
    if (admGrant !== "ADMIN") return;
    if (el.hasAttribute("data-pact")) {
      var row = el.closest(".row[data-gid]");
      if (!row) return;
      var gid = row.getAttribute("data-gid");
      var person = null;
      for (var i = 0; i < admAccess.people.length; i++) {
        if (admAccess.people[i].id === gid) person = admAccess.people[i];
      }
      if (!person) return;
      if (el.getAttribute("data-pact") === "edit") admPersonOpen(person);
      else admPersonRevoke(row);
      return;
    }
    var invRow = el.closest(".row[data-iid]");
    if (invRow) admInviteRevoke(invRow);
  });
  document.getElementById("admDrawerFoot").addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest("[data-person-act]") : null;
    if (!btn) return;
    if (btn.getAttribute("data-person-act") === "save") admPersonSave();
    else admCloseDrawer();
  });
  admCloseHooks.push(function () {
    admPersonDrawer.grant = null;
  });
}

admInits.push(admAccessInit);
`;

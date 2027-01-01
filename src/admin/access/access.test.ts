/**
 * Access lane invariants: Admin sees the invite/people controls, Editor gets
 * a read-only section with NO mutation controls; the script covers the
 * frozen grant/invite contract (If-Match on every mutation, idempotent
 * invite creation, confirm-modal revokes, Muse row distinct, pendingEmail /
 * revoked / expired states) with no optimistic success and no OWNER display.
 */
import { describe, expect, it } from "vitest";
import { css, html, script } from "./index";

describe("access html", () => {
  it("renders the access view with people + invite panels for Admin", () => {
    const admin = html("ADMIN");
    expect(admin).toContain('id="view-access"');
    expect(admin).toContain("People with access");
    expect(admin).toContain('id="admSendInvite"');
    expect(admin).toContain('id="admInviteEmail"');
    expect(admin).toContain('id="admInviteRole"');
    expect(admin).toContain('id="admPeople"');
    expect(admin).toContain('id="admInvites"');
    expect(admin).toContain("No pending invites.");
    expect(admin).toContain("Loading…");
  });

  it("gives Editor a read-only section with no mutation controls", () => {
    const editor = html("EDITOR");
    expect(editor).toContain("Editor access is read-only here");
    expect(editor).not.toContain('id="admSendInvite"');
    expect(editor).not.toContain('id="admInviteEmail"');
    expect(editor).toContain('id="view-access"');
  });

  it("keeps every control covered by tooltip + aria-label, no OWNER string", () => {
    const admin = html("ADMIN");
    for (const btn of admin.match(/<button[^>]*>/g) ?? []) {
      expect(btn).toContain("aria-label=");
      expect(btn).toContain("data-tooltip=");
    }
    for (const field of admin.match(/<(input|select|textarea)[^>]*>/g) ?? []) {
      expect(field).toContain("aria-label=");
      expect(field).toContain("data-tooltip=");
    }
    expect(admin).not.toMatch(/\son(click|change|input)=/i);
    expect(admin).not.toMatch(/>OWNER</);
    expect(admin).not.toContain("OWNER");
    // field names live in placeholders/aria-labels, no visible labels
    expect(admin).not.toContain("<label");
    // tooltips live on the .field wrapper so they paint over form controls
    expect(admin).toContain('class="field" data-tooltip="');
  });
});

describe("access script", () => {
  it("covers the frozen access contract endpoints with If-Match", () => {
    for (const p of [
      "/api/admin/access",
      "/api/admin/invites",
      "/api/admin/invites/",
      "/api/admin/grants/",
    ]) {
      expect(script).toContain(p);
    }
    expect(script).toContain("ifMatch: version");
    expect(script).toContain('body: { email: email, role: roleEl.value }');
    expect(script).toContain("attempt: admAttempt()");
    expect(script).toContain('"PATCH"');
    expect(script).toContain('"DELETE"');
  });

  it("renders Muse distinctly and shows pendingEmail / revoked / expired truthfully", () => {
    expect(script).toContain('actorKind === "MUSE"');
    expect(script).toContain("AI worker · writes & uploads");
    expect(script).toContain("pending: ");
    expect(script).toContain('"REVOKED"');
    expect(script).toContain('"EXPIRED"');
    expect(script).toContain("is-revoked");
    expect(script).toContain("service actor");
  });

  it("guards Editor out of mutations and never reports unconfirmed success", () => {
    expect(script).toContain('if (admGrant !== "ADMIN") return;');
    expect(script).toContain("admFail(r)");
    expect(script).toContain("requireReason: false");
    expect(script).toContain("Revoke access for ");
    expect(script).not.toContain("OWNER");
    expect(script).not.toContain("</script");
    expect(script).not.toContain("${");
  });
});

describe("invites render truthfully for every status", () => {
  const inviteRow = () =>
    script.slice(script.indexOf("function admInviteRow"), script.indexOf("function admAccessRender"));
  const render = () =>
    script.slice(script.indexOf("function admAccessRender"), script.indexOf("async function admLoadAccess"));
  const load = () =>
    script.slice(script.indexOf("async function admLoadAccess"), script.indexOf("function admPersonOpen"));

  it("renders REVOKED, ACCEPTED and EXPIRED invites with truthful pill/meta, no status filter", () => {
    const row = inviteRow();
    for (const status of ["PENDING", "ACCEPTED", "REVOKED", "EXPIRED"]) {
      expect(row).toContain(`"${status}"`);
    }
    expect(row).toContain("Invite accepted");
    expect(row).toContain("Invite revoked");
    expect(row).toContain("Invite expired");
    // revoke control only for PENDING
    expect(row).toContain('isAdmin && status === "PENDING"');
    expect(row).toContain('status === "REVOKED" ? " is-revoked" : ""');
    // the render loop walks the full list — nothing filtered out
    const list = render();
    expect(list).toContain("admAccess.invites.length");
    expect(list).not.toContain('status === "PENDING" || ');
  });

  it("clears stale people and invites when a reload fails (empty state + unavailable)", () => {
    const failure = load();
    expect(failure).toContain("admAccess.people = []");
    expect(failure).toContain("admAccess.invites = []");
    expect(failure).toContain('invitesBox.innerHTML = ""');
    expect(failure).toContain("Unavailable — access could not be loaded.");
    expect(failure).toContain("Unavailable — invites could not be loaded.");
  });

  it("treats a present-but-non-string status as UNKNOWN without crashing on .charAt", () => {
    const row = inviteRow();
    // status is coerced before any .charAt/.slice: non-string → "UNKNOWN",
    // only missing/null/empty keeps the PENDING default
    expect(row).toContain("var rawStatus = inv.status");
    expect(row).toContain('typeof rawStatus === "string"');
    expect(row).toContain('"UNKNOWN"');
    expect(row).toContain('rawStatus === undefined || rawStatus === null ? "PENDING"');
    expect(row).toContain("status.charAt(0)");
    // unknown status text is escaped exactly ONCE (at render via admEsc(meta)),
    // not admEsc'd inside the branch and again at render (double escape)
    expect(row).toContain('"Invite " + String(status).toLowerCase()');
    expect(row).not.toContain("admEsc(String(status).toLowerCase())");
    expect(row).toContain("admEsc(meta)");
  });
});

describe("access css", () => {
  it("ships the compact access grid with overflow-safe columns", () => {
    expect(css).toContain(".access-grid");
    expect(css).toContain("minmax(0,1fr)");
    expect(css).toContain("minmax(0,1.25fr)");
    expect(css).toContain("invite-row");
    expect(css).toContain("max-width: 560px");
    // Send invite aligns with the invite row controls and shares the 32px /
    // 13px mobile size with the Admin pill.
    expect(css).toContain("align-items: flex-end");
    expect(css).toContain("min-height: 32px");
    expect(css).toContain("height: 32px");
  });
});

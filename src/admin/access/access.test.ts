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

describe("access css", () => {
  it("ships the compact access grid with overflow-safe columns", () => {
    expect(css).toContain(".access-grid");
    expect(css).toContain("minmax(0,1fr)");
    expect(css).toContain("minmax(0,1.25fr)");
    expect(css).toContain("invite-row");
    expect(css).toContain("max-width: 560px");
  });
});

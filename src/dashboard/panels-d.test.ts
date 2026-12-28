// Brief D — Privacy / Delete panels (dashboard-shell-profile).
// Pins: the CSP hash of PANELS_D_SCRIPT (recomputed like panels-c.test), the
// re-export of the shared constants from delete-panel, every form action +
// field name against the real routes in src/app.ts, the ONE real privacy
// toggle (no fake switches from the mockup), the truthful public/private
// status line + ShieldCheck card, the delete two-step confirm (username gate +
// "Are you sure?" + password), the pending-deletion cancel state, and that
// every user-controlled string is escaped.

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  PANELS_D_CSS,
  PANELS_D_SCRIPT,
  PANELS_D_SCRIPT_HASH,
  renderPrivacyPanel,
} from "./privacy-panel";
import { renderDeletePanel } from "./delete-panel";
import type { ProfileSnapshot } from "./types";

function snapshot(overrides: Partial<ProfileSnapshot> = {}): ProfileSnapshot {
  return {
    displayName: "Michael Bui",
    username: "michael123",
    email: "michael@example.com",
    avatarUrl: null,
    avatarTheme: "wine",
    role: "OWNER",
    phone: null,
    address: null,
    biography: null,
    discoverable: false,
    researchNotifications: false,
    deletionRequestedAt: null,
    deletionDueAt: null,
    ...overrides,
  };
}

describe("PANELS_D script + css", () => {
  it("PANELS_D_SCRIPT_HASH is the base64 SHA-256 of PANELS_D_SCRIPT", () => {
    const digest = createHash("sha256").update(PANELS_D_SCRIPT, "utf8").digest("base64");
    expect(digest).toBe(PANELS_D_SCRIPT_HASH);
  });

  it("re-exports the shared constants from delete-panel", async () => {
    const del = await import("./delete-panel");
    expect(del.PANELS_D_CSS).toBe(PANELS_D_CSS);
    expect(del.PANELS_D_SCRIPT).toBe(PANELS_D_SCRIPT);
    expect(del.PANELS_D_SCRIPT_HASH).toBe(PANELS_D_SCRIPT_HASH);
  });

  it("script covers the two behaviours the contract asks for", () => {
    expect(PANELS_D_SCRIPT).toContain("data-pd-toggle-form"); // privacy switch submit
    expect(PANELS_D_SCRIPT).toContain("data-pd-delete-form"); // delete two-step
    expect(PANELS_D_SCRIPT).toContain("data-pd-next"); // username-gated button
    expect(PANELS_D_SCRIPT).toContain("input[name=password]"); // focus password on step 1
    expect(PANELS_D_SCRIPT).toContain("preventDefault"); // Enter cannot submit the hidden step
    // Mockup toggle geometry: 51x31 track, 27px knob, green on, #e9e9ee off.
    expect(PANELS_D_CSS).toContain("width: 51px");
    expect(PANELS_D_CSS).toContain("height: 31px");
    expect(PANELS_D_CSS).toContain("width: 27px");
    expect(PANELS_D_CSS).toContain("#34c759");
    expect(PANELS_D_CSS).toContain("#e9e9ee");
    // Mockup confirm-card palette (border #eccdd4 on #fdf3f4).
    expect(PANELS_D_CSS).toContain("#eccdd4");
    expect(PANELS_D_CSS).toContain("#fdf3f4");
    expect(PANELS_D_CSS).toContain(".pd-h2--danger");
  });
});

describe("renderPrivacyPanel", () => {
  it("renders the ONE real toggle posting discoverable to /wall/profile/privacy", () => {
    const html = renderPrivacyPanel(snapshot({ discoverable: false }));
    expect(html).toContain('action="/wall/profile/privacy"');
    expect(html).toContain('name="discoverable" value="on"');
    expect(html).not.toMatch(/name="discoverable" value="on" checked/);
    expect(html).toContain('role="switch"');
    expect(html).toContain("Public profile");
    // No-JS fallback save button (the script hides it and auto-submits).
    expect(html).toContain("data-pd-toggle-fallback");
    expect(html).toContain("Save privacy choice");
    // Exactly ONE switch on the card — the mockup's other three have no
    // backend and must not be faked (brief D).
    expect(html.match(/role="switch"/g)).toHaveLength(1);
    expect(html).not.toContain("Show name in the community");
    expect(html).not.toContain("Allow messages");
    expect(html).not.toContain("Show research activity");
  });

  it("renders the truthful public/private status line from the snapshot", () => {
    const priv = renderPrivacyPanel(snapshot({ discoverable: false }));
    expect(priv).toContain("Your profile is private — only you can see it.");
    const pub = renderPrivacyPanel(snapshot({ discoverable: true }));
    expect(pub).toContain(
      "Your profile is public to the Essex Family Research community.",
    );
    expect(pub).toContain('name="discoverable" value="on" checked');
  });

  it("renders the ShieldCheck card about phone/address", () => {
    const html = renderPrivacyPanel(snapshot());
    expect(html).toContain("pd-shield");
    expect(html).toContain(
      "Phone number and address are never shown publicly, whatever you choose here.",
    );
    expect(html).toContain("<svg");
  });

  it("renders the error banner escaped", () => {
    const html = renderPrivacyPanel(snapshot(), {
      error: 'That did not save <script>alert(1)</script>.',
    });
    expect(html).toContain('role="alert"');
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>alert(1)</script>");
  });
});

describe("renderDeletePanel", () => {
  it("posts password + confirm to /wall/profile/delete inside one form", () => {
    const html = renderDeletePanel(snapshot({ username: "michael123" }));
    expect(html).toContain('data-pd-delete-form data-pd-username="michael123"');
    expect(html).toContain('action="/wall/profile/delete"');
    // Both fields live in the SAME form so no-JS submits them together.
    const form = html.slice(html.indexOf("<form"), html.indexOf("</form>"));
    expect(form).toContain('name="confirm"');
    expect(form).toContain('name="password"');
    expect(form).toContain('autocomplete="current-password"');
    expect(html.match(/name="confirm"/g)).toHaveLength(1);
    expect(html.match(/name="password"/g)).toHaveLength(1);
    // Mockup copy: wine heading, username-gated next button, sure step.
    expect(html).toContain("pd-h2--danger");
    expect(html).toContain("Delete account");
    expect(html).toContain("data-pd-next hidden");
    expect(html).toContain("Are you sure?");
    expect(html).toContain("Yes, delete my account");
    expect(html).toContain("Keep my account");
    expect(html).toContain('Type <span class="pd-username">michael123</span> to confirm');
    // Truthful consequences (brief D): 14-day grace, sign-in cancels,
    // published articles keep the "Deleted researcher" byline.
    expect(html).toContain("14 days");
    expect(html).toContain("signing back in cancels it");
    expect(html).toContain("Deleted researcher");
    // The next button is type=button (never a dead submit without JS — the
    // script reveals it; without JS the password card posts directly).
    expect(html).toMatch(
      /<button class="pd-btn pd-btn--primary" type="button" data-pd-next hidden>/,
    );
  });

  it("falls back to the literal DELETE when the account has no username", () => {
    // identity.request_account_deletion accepts the typed username OR the
    // literal DELETE — the JS gate must offer exactly what the server takes,
    // otherwise a username-less OWNER row dead-ends the wizard.
    const html = renderDeletePanel(snapshot({ username: null }));
    expect(html).toContain('data-pd-username="DELETE"');
    expect(html).toContain('Type <span class="pd-username">DELETE</span> to confirm');
    expect(html).toContain('placeholder="DELETE"');
  });

  it("shows the pending-deletion state with the due date + cancel form", () => {
    const html = renderDeletePanel(
      snapshot({
        deletionRequestedAt: "2026-12-27T20:00:00.000Z",
        deletionDueAt: "2027-01-10T20:00:00.000Z",
      }),
    );
    expect(html).toContain('action="/wall/profile/delete/cancel"');
    expect(html).toContain("Deletion scheduled — you have 14 days to change your mind.");
    expect(html).toContain("<strong>2027-01-10</strong>");
    expect(html).toContain("Keep my account");
    expect(html).toContain("restored exactly as it was");
    // No request form while a deletion is pending.
    expect(html).not.toContain('action="/wall/profile/delete"');
    expect(html).not.toContain("Are you sure?");
  });

  it("renders the error banner and escapes user-controlled values", () => {
    const html = renderDeletePanel(
      snapshot({ username: '<img src=x onerror="alert(1)>' }),
      { error: 'Wrong password <script>alert(1)</script>' },
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('onerror="alert(1)"');
    expect(html).toContain("&lt;img src=x");
    expect(html).toContain("&quot;");
  });

  it("escapes the error banner in the pending state too", () => {
    const html = renderDeletePanel(
      snapshot({ deletionRequestedAt: "2026-12-27T20:00:00.000Z", deletionDueAt: null }),
      { error: 'Could not cancel <b>x</b>' },
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(html).not.toContain("<b>x</b>");
  });
});

// Brief C — Photo / Email / Password panels (dashboard-shell-profile).
// Pins: the CSP hash of PANELS_C_SCRIPT (recomputed like profile-route.test),
// every form action + field name against the real routes in src/app.ts, the
// 4 avatarTheme pills (selected state), the pending-email code/resend state,
// the notifications toggle default, and the mockup's 5-bar strength meter.
// Also proves every user-controlled string is escaped.

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  PANELS_C_CSS,
  PANELS_C_SCRIPT,
  PANELS_C_SCRIPT_HASH,
  renderPhotoDialog,
  renderPhotoPanel,
} from "./photo-panel";
import { renderEmailPanel } from "./email-panel";
import { renderPasswordPanel } from "./password-panel";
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

describe("PANELS_C script + css", () => {
  it("PANELS_C_SCRIPT_HASH is the base64 SHA-256 of PANELS_C_SCRIPT", () => {
    const digest = createHash("sha256")
      .update(PANELS_C_SCRIPT, "utf8")
      .digest("base64");
    expect(digest).toBe(PANELS_C_SCRIPT_HASH);
  });

  it("exposes the shared constants from every C module", async () => {
    const email = await import("./email-panel");
    const password = await import("./password-panel");
    for (const mod of [email, password]) {
      expect(mod.PANELS_C_CSS).toBe(PANELS_C_CSS);
      expect(mod.PANELS_C_SCRIPT).toBe(PANELS_C_SCRIPT);
      expect(mod.PANELS_C_SCRIPT_HASH).toBe(PANELS_C_SCRIPT_HASH);
    }
  });

  it("script covers the three behaviours the contract asks for", () => {
    expect(PANELS_C_SCRIPT).toContain("data-pc-photo-form"); // photo preview/convert
    expect(PANELS_C_SCRIPT).toContain("data-pf-photo-modal"); // centred photo dialog
    expect(PANELS_C_SCRIPT).toContain("data-pc-edit-toggle"); // Edit menu trigger
    expect(PANELS_C_SCRIPT).toContain("data-pc-edit-menu"); // Edit menu
    expect(PANELS_C_SCRIPT).toContain("data-pc-choose-file"); // local file picker
    expect(PANELS_C_SCRIPT).toContain("data-pc-use-saved"); // saved R2 avatar
    expect(PANELS_C_SCRIPT).toContain("photoForm.submit()"); // auto-submit on pick
    expect(PANELS_C_SCRIPT).toContain("data-pc-toggle-form"); // toggle submit
    expect(PANELS_C_SCRIPT).toContain("data-pc-eye"); // eye toggle
    expect(PANELS_C_SCRIPT).toContain('querySelectorAll("[data-pc-eye]")'); // one toggle per field
    expect(PANELS_C_SCRIPT).toContain("Very strong"); // strength labels
    expect(PANELS_C_SCRIPT).toContain("#ff3b30");
    expect(PANELS_C_SCRIPT).toContain("#ff9500");
    expect(PANELS_C_SCRIPT).toContain("#34c759");
    // Mockup toggle geometry: 51x31 track, 27px knob, green on, #e9e9ee off.
    expect(PANELS_C_CSS).toContain("width: 51px");
    expect(PANELS_C_CSS).toContain("height: 31px");
    expect(PANELS_C_CSS).toContain("width: 27px");
    expect(PANELS_C_CSS).toContain("#34c759");
    expect(PANELS_C_CSS).toContain("#e9e9ee");
  });
});

describe("renderPhotoPanel", () => {
  it("renders the real multipart upload form (action, encoding, field name)", () => {
    const html = renderPhotoPanel(snapshot());
    expect(html).toContain('action="/wall/profile/avatar"');
    expect(html).toContain('enctype="multipart/form-data"');
    expect(html).toContain('name="avatar"');
    expect(html).toContain('accept="image/jpeg,image/png,image/webp"');
    // Mockup's dead-end copy must be gone — uploads are real now.
    expect(html).not.toContain("aren't available");
    expect(html).not.toContain("are not available");
    // The old lede and the verbose privacy hint are removed.
    expect(html).not.toContain("Add a photo of you");
    expect(html).not.toContain("your browser converts it privately");
    // The native file input UI, its tooltip, the no-file popover and the
    // explicit Save button are all gone — the Edit menu drives uploads.
    expect(html).not.toContain(
      "The system support JPEG, PNG or WebP up to 8 MB",
    );
    expect(html).not.toContain("No file chosen");
    expect(html).not.toContain("Choose File");
    expect(html).not.toContain("Save photo");
    // The simplified Edit menu is present.
    expect(html).toContain("data-pc-edit-toggle");
    expect(html).toContain("Use saved avatar");
    expect(html).toContain("Choose from computer");
    expect(html).toContain("No saved avatar yet");
  });

  it("enables the saved-avatar menu item only when a photo exists", () => {
    const without = renderPhotoPanel(snapshot({ avatarUrl: null }));
    expect(without).toContain("data-pc-use-saved disabled");
    expect(without).toContain("No saved avatar yet");

    const withPhoto = renderPhotoPanel(
      snapshot({ avatarUrl: "/wall/avatar/abc-123" }),
    );
    expect(withPhoto).toContain("data-pc-use-saved");
    expect(withPhoto).not.toContain("data-pc-use-saved disabled");
    expect(withPhoto).toContain("Stored in R2");
  });

  it("shows 128px avatar with initials when there is no photo", () => {
    const html = renderPhotoPanel(snapshot({ displayName: "Michael Bui" }));
    expect(html).toContain('class="pc-avatar"');
    expect(html).toContain('width="128" height="128"');
    expect(html).toContain(">MB<");
    expect(html).not.toContain("Remove photo");
  });

  it("shows the photo and Remove photo (formaction) when a photo exists", () => {
    const html = renderPhotoPanel(
      snapshot({ avatarUrl: "/wall/avatar/abc-123" }),
    );
    expect(html).toContain('src="/wall/avatar/abc-123"');
    expect(html).toContain("data-pc-avatar-initials hidden");
    expect(html).toContain('formaction="/wall/profile/avatar/delete"');
    expect(html).toContain("Remove photo");
  });

  it("renders all four avatarTheme pills posting to /wall/profile/avatar-theme", () => {
    const html = renderPhotoPanel(snapshot({ avatarTheme: "forest" }));
    expect(html).toContain('action="/wall/profile/avatar-theme"');
    for (const theme of ["wine", "forest", "bronze", "plum"]) {
      expect(html).toContain(`name="avatarTheme" value="${theme}"`);
    }
    // Exactly one selected pill, matching the snapshot's theme.
    expect(html).toContain('value="forest" aria-pressed="true"');
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html.match(/class="pc-theme-pill is-selected"/g)).toHaveLength(1);
    expect(html).toContain('value="wine" aria-pressed="false"');
    // Mockup pill anatomy: 32px colour dot + label + check on the selected one.
    expect(html).toContain("pc-theme-dot");
    for (const label of ["Wine", "Forest", "Bronze", "Plum"]) {
      expect(html).toContain(label);
    }
    expect(html).toContain("pc-theme-check");
  });

  it("renders the error banner escaped", () => {
    const html = renderPhotoPanel(snapshot(), {
      error: 'That photo <script>"x"</script> is bad',
    });
    expect(html).toContain('role="alert"');
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
  });

  it("escapes user-controlled values", () => {
    const html = renderPhotoPanel(
      snapshot({
        displayName: '<img src=x onerror="alert(1)>',
        avatarUrl: '/x" onerror="alert(1)',
      }),
    );
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain('onerror="alert(1)"');
    expect(html).toContain("&lt;");
    expect(html).toContain("&quot;");
  });
});

describe("renderPhotoDialog", () => {
  it("renders a centred dialog closed by default with an X close control", () => {
    const html = renderPhotoDialog(snapshot());
    expect(html).toContain("data-pf-photo-modal hidden");
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain("data-pf-photo-close");
    expect(html).toContain('aria-label="Close"');
    // Full Photo panel functionality lives inside the dialog.
    expect(html).toContain("Edit");
    expect(html).toContain("Initial colour");
  });

  it("opens on the photo section and surfaces its error", () => {
    const html = renderPhotoDialog(snapshot(), {
      open: true,
      error: "That photo is too large.",
    });
    expect(html).not.toContain("data-pf-photo-modal hidden");
    expect(html).toContain("That photo is too large.");
  });
});

describe("renderEmailPanel", () => {
  it("shows the mockup's green Current email card", () => {
    const html = renderEmailPanel(snapshot({ email: "michael@example.com" }));
    expect(html).toContain('class="pc-email-current"');
    expect(html).toContain("Current email:");
    expect(html).toContain("<strong>michael@example.com</strong>");
    // Mockup green card colour lives in the shared stylesheet.
    expect(PANELS_C_CSS).toContain("#eaf7ee");
    expect(PANELS_C_CSS).toContain(".pc-email-current");
  });

  it("renders the change-email form (emailNew + password -> /email/start)", () => {
    const html = renderEmailPanel(snapshot());
    expect(html).toContain('action="/wall/profile/email/start"');
    expect(html).toContain('name="emailNew"');
    expect(html).toContain('name="password"');
    expect(html).not.toContain("/wall/profile/email/verify");
    expect(html).not.toContain("/wall/profile/email/resend");
  });

  it("renders the pending 6-digit code + resend forms when pendingToken is set", () => {
    const html = renderEmailPanel(snapshot({ email: "old@example.com" }), {
      pendingToken: "tok-abc",
      pendingEmail: "new@example.com",
    });
    // Verify form
    expect(html).toContain('action="/wall/profile/email/verify"');
    expect(html).toContain('name="code"');
    expect(html).toContain('inputmode="numeric"');
    expect(html).toContain('autocomplete="one-time-code"');
    expect(html).toContain('maxlength="6"');
    expect(html).toContain('name="emailNew" value="new@example.com"');
    expect(html).toContain('name="pendingToken" value="tok-abc"');
    // Resend form needs the current password, like the existing page.
    expect(html).toContain('action="/wall/profile/email/resend"');
    expect(html.match(/name="password"/g)?.length).toBeGreaterThanOrEqual(1);
    // The pending address is surfaced truthfully.
    expect(html).toContain("Sent to <strong>new@example.com</strong>");
  });

  it("falls back to the snapshot email in the pending hint when pendingEmail is omitted", () => {
    const html = renderEmailPanel(snapshot({ email: "only@example.com" }), {
      pendingToken: "tok-1",
    });
    expect(html).toContain("Sent to <strong>only@example.com</strong>");
    expect(html).toContain('name="emailNew" value="only@example.com"');
  });

  it("renders the notifications toggle posting researchNotifications", () => {
    const off = renderEmailPanel(snapshot({ researchNotifications: false }));
    expect(off).toContain('action="/wall/profile/notifications"');
    expect(off).toContain('name="researchNotifications" value="on"');
    expect(off).toContain('id="pc-research-notifications"');
    expect(off).toContain('role="switch"');
    expect(off).not.toMatch(/name="researchNotifications" value="on" checked/);
    // No-JS fallback save button (the script hides it and auto-submits).
    expect(off).toContain("data-pc-toggle-fallback");
    expect(off).toContain("Save notification settings");

    const on = renderEmailPanel(snapshot({ researchNotifications: true }));
    expect(on).toContain('name="researchNotifications" value="on" checked');
  });

  it("renders the error banner and escapes user-controlled values", () => {
    const html = renderEmailPanel(snapshot({ email: "a+b<x>@example.com" }), {
      error: "That code is not correct <b>or</b> expired.",
    });
    expect(html).toContain('role="alert"');
    expect(html).toContain("&lt;b&gt;or&lt;/b&gt;");
    expect(html).not.toContain("<b>or</b>");
    expect(html).toContain("a+b&lt;x&gt;@example.com");
    expect(html).not.toContain("<x>");
  });
});

describe("renderPasswordPanel", () => {
  it("posts the real password fields to /wall/profile/password", () => {
    const html = renderPasswordPanel();
    expect(html).toContain('action="/wall/profile/password"');
    expect(html).toContain('name="currentPassword"');
    expect(html).toContain('name="newPassword"');
    expect(html).toContain('name="passwordConfirm"');
    expect(html).toContain('name="revokeOtherSessions" value="on" checked');
    expect(html).toContain("Change password");
    expect(html).toContain('autocomplete="current-password"');
    expect(html).toContain('autocomplete="new-password"');
  });

  it("renders the mockup's 5-bar strength meter + initial label", () => {
    const html = renderPasswordPanel();
    expect(html).toContain("data-pc-meter");
    expect(html.match(/data-pc-bar/g)).toHaveLength(5);
    expect(html).toContain("Not entered");
    // The label set from the brief lives in the script.
    for (const label of ["Weak", "Fair", "Good", "Strong", "Very strong"]) {
      expect(PANELS_C_SCRIPT).toContain(`"${label}"`);
    }
  });

  it("renders an eye toggle on every password field and the hidden match confirmation", () => {
    const html = renderPasswordPanel();
    expect(html.match(/data-pc-eye/g)).toHaveLength(3);
    for (const id of ["pc-pw-current", "pc-pw-next", "pc-pw-confirm"]) {
      expect(html).toContain(`aria-controls="${id}"`);
    }
    expect(html).toContain('aria-label="Show password"');
    expect(html).toContain("data-pc-match hidden");
    expect(html).toContain("Both entries match");
  });

  it("renders the error banner escaped", () => {
    const html = renderPasswordPanel({
      error: "That password is not <script>alert(1)</script>.",
    });
    expect(html).toContain('role="alert"');
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>alert(1)</script>");
  });
});

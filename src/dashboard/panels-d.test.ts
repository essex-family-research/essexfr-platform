// Unit tests for the dashboard D panels (privacy + delete, brief D 2026-12-27).
// Pins: contract exports, mockup copy/structure, truthful delete consequences,
// form actions + field names, escaping, absence of the mockup's fake privacy
// toggles, and the CSP hash of PANELS_D_SCRIPT (script-hash.ts pattern).

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { PANELS_D_CSS, renderPrivacyPanel } from "./privacy-panel";
import {
  PANELS_D_SCRIPT,
  PANELS_D_SCRIPT_HASH,
  renderDeletePanel,
} from "./delete-panel";
import type { ProfileSnapshot } from "./types";

function snapshot(overrides: Partial<ProfileSnapshot> = {}): ProfileSnapshot {
  return {
    displayName: "Michael Bui",
    username: "michael123",
    email: "member@synthetic.invalid",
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

describe("D panel exports (contract)", () => {
  it("exposes CSS, script, hash and both renderers from either module", async () => {
    expect(typeof PANELS_D_CSS).toBe("string");
    expect(PANELS_D_CSS.length).toBeGreaterThan(0);
    expect(typeof PANELS_D_SCRIPT).toBe("string");
    expect(PANELS_D_SCRIPT_HASH).toMatch(/^[A-Za-z0-9+/]{43}=$/);
    expect(typeof renderPrivacyPanel).toBe("function");
    expect(typeof renderDeletePanel).toBe("function");
    // Re-exports: the integrator may import from either file.
    const privacy = await import("./privacy-panel");
    const del = await import("./delete-panel");
    expect(privacy.PANELS_D_SCRIPT).toBe(PANELS_D_SCRIPT);
    expect(del.PANELS_D_CSS).toBe(PANELS_D_CSS);
  });

  it("PANELS_D_SCRIPT_HASH matches sha256(base64) of PANELS_D_SCRIPT", () => {
    const recompute = createHash("sha256")
      .update(PANELS_D_SCRIPT, "utf8")
      .digest("base64");
    expect(recompute).toBe(PANELS_D_SCRIPT_HASH);
  });

  it("script only enhances: no network calls, gates selectors it renders", () => {
    expect(PANELS_D_SCRIPT).not.toMatch(/fetch\(|XMLHttpRequest|localStorage/);
    for (const selector of [
      "[data-delete-panel]",
      "[data-delete-input]",
      "[data-delete-next]",
      "[data-delete-back]",
      "[data-privacy-toggle]",
      "[data-privacy-status]",
    ]) {
      expect(PANELS_D_SCRIPT).toContain(selector);
    }
  });
});

describe("renderPrivacyPanel", () => {
  it("renders only the real Public profile toggle with the mockup copy", () => {
    const html = renderPrivacyPanel(snapshot());
    expect(html).toContain("<h2 class=\"pd-h2\">Privacy</h2>");
    expect(html).toContain('action="/wall/profile/privacy"');
    expect(html).toContain('method="post"');
    expect(html).toContain('name="discoverable"');
    expect(html).toContain('role="switch"');
    expect(html).toContain("Public profile");
    expect(
      html,
    ).toContain(
      "Anyone in the community can see your name, photo and about text.",
    );
    expect(html).toContain("Save privacy choice");
    expect(html).toContain(
      "Phone number and address are never shown publicly, whatever you choose here.",
    );
  });

  it("reflects the saved discoverable state (default OFF, D12)", () => {
    const off = renderPrivacyPanel(snapshot({ discoverable: false }));
    expect(off).toContain(
      "Your profile is private \u2014 only you can see it.",
    );
    expect(off).not.toMatch(/name="discoverable"[^>]* checked/);

    const on = renderPrivacyPanel(snapshot({ discoverable: true }));
    expect(on).toContain(
      "Your profile is public to the Essex Family Research community.",
    );
    expect(on).toMatch(/name="discoverable"[^>]* checked/);
  });

  it("does NOT render the mockup's backend-less fake toggles", () => {
    const html = renderPrivacyPanel(snapshot({ discoverable: true }));
    expect(html).not.toContain("Show name in the community");
    expect(html).not.toContain("Allow messages");
    expect(html).not.toContain("Show research activity");
    // Exactly one switch on the panel.
    expect(html.match(/role="switch"/g)).toHaveLength(1);
  });

  it("renders and escapes an error banner", () => {
    const html = renderPrivacyPanel(snapshot(), {
      error: "<script>alert(1)</script> try again",
    });
    expect(html).toContain('role="alert"');
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>alert(1)</script>");
    const clean = renderPrivacyPanel(snapshot(), { error: null });
    expect(clean).not.toContain('role="alert"');
  });
});

describe("renderDeletePanel — active account (mockup two steps)", () => {
  it("posts password + confirm to /wall/profile/delete with truthful copy", () => {
    const html = renderDeletePanel(snapshot());
    expect(html).toContain("pd-h2--danger");
    expect(html).toContain("Delete account");
    expect(html).toContain('action="/wall/profile/delete"');
    expect(html).toContain('name="confirm"');
    expect(html).toContain('name="password"');
    expect(html).toContain('autocomplete="current-password"');
    expect(html).toContain("14-day grace period");
    expect(html).toContain("Deleted researcher");
    expect(html).toContain("Are you sure?");
    expect(html).toContain("Yes, delete my account");
    // Steps carry the selectors the script drives; the wizard controls are
    // hidden until the script reveals them (no dead buttons without JS).
    expect(html).toContain('data-d-step="0"');
    expect(html).toContain('data-d-step="1"');
    expect(html).toMatch(/data-delete-next[^>]*hidden/);
    expect(html).toMatch(/data-delete-back[^>]*hidden/);
    // Step 1 itself is visible without JS (server renders no hidden attr).
    const step1 = html.slice(html.indexOf('data-d-step="1"'));
    expect(step1.split("</div>")[0]).not.toContain(" hidden");
  });

  it("gates on the typed username (data-username + label + placeholder)", () => {
    const html = renderDeletePanel(snapshot({ username: "michael123" }));
    expect(html).toContain('data-username="michael123"');
    expect(html).toContain(">michael123</span> to confirm");
    expect(html).toContain('placeholder="michael123"');
    expect(html).toContain("@michael123");
  });

  it("falls back to the literal DELETE the server also accepts", () => {
    const html = renderDeletePanel(snapshot({ username: null }));
    expect(html).toContain('data-username="DELETE"');
    expect(html).toContain(">DELETE</span> to confirm");
  });

  it("escapes a hostile username everywhere it appears", () => {
    const html = renderDeletePanel(
      snapshot({ username: 'x" onmouseover="alert(1)' }),
    );
    expect(html).not.toContain('onmouseover="alert(1)"');
    expect(html).toContain("x&quot; onmouseover=&quot;alert(1)");
    expect(html).not.toContain("<script");
  });

  it("renders and escapes an error banner", () => {
    const html = renderDeletePanel(snapshot(), { error: "Wrong password <b>now</b>" });
    expect(html).toContain('role="alert"');
    expect(html).toContain("Wrong password &lt;b&gt;now&lt;/b&gt;");
    expect(html).not.toContain("<b>now</b>");
  });
});

describe("renderDeletePanel — inside the grace window", () => {
  const pending = snapshot({
    deletionRequestedAt: "2026-12-27T12:00:00.000Z",
    deletionDueAt: "2027-01-10T12:00:00.000Z",
  });

  it("shows the scheduled state with the due date and the cancel form", () => {
    const html = renderDeletePanel(pending);
    expect(html).toContain("Deletion scheduled");
    expect(html).toContain("10 January 2027");
    expect(html).toContain('action="/wall/profile/delete/cancel"');
    expect(html).toContain("Keep my account");
    expect(html).toContain("restored exactly as it was");
    expect(html).toContain("Deleted researcher");
    // Nothing destructive is offered while pending.
    expect(html).not.toContain('action="/wall/profile/delete"');
    expect(html).not.toContain('name="password"');
    expect(html).not.toContain('data-delete-panel"');
  });

  it("escapes a bad date value instead of printing it raw", () => {
    const html = renderDeletePanel(
      snapshot({
        deletionRequestedAt: "2026-12-27T12:00:00.000Z",
        deletionDueAt: "<img onerror=alert(1)>",
      }),
    );
    expect(html).not.toContain("<img onerror");
    expect(html).toContain("&lt;img onerror=alert(1)&gt;");
  });
});

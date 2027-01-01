// Integrator — /wall/profile composition (CONTRACT §Integrator): the section
// parser, the combined panel-script hash (drift protection), and the rendered
// document wrapping heading + summary + pills + the active section's panel in
// the dashboard shell.

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  DASHBOARD_SECTIONS,
  parseDashboardSection,
  profilePageScriptHashes,
  PROFILE_PAGE_EXTRA_HASH,
  PROFILE_PAGE_EXTRA_SCRIPT,
  renderDashboardProfilePage,
} from "./profile-page";
import { DASHBOARD_SCRIPT_HASH } from "./shell";
import { MENUBAR_SCRIPT_HASH } from "../shell/menubar-script";
import { PROFILE_SCRIPT } from "./profile-panel";
import { PANELS_C_SCRIPT } from "./photo-panel";
import { PANELS_D_SCRIPT } from "./privacy-panel";
import type { ProfileSnapshot } from "./types";

const SNAPSHOT: ProfileSnapshot = {
  displayName: "Synthetic Owner",
  username: "syn_owner",
  email: "synthetic@example.invalid",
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
};

describe("parseDashboardSection", () => {
  it("accepts each of the six sections", () => {
    for (const section of DASHBOARD_SECTIONS) {
      expect(parseDashboardSection(section)).toBe(section);
    }
  });

  it("falls back to profile for unknown or absent values", () => {
    expect(parseDashboardSection(null)).toBe("profile");
    expect(parseDashboardSection("")).toBe("profile");
    expect(parseDashboardSection("nonsense")).toBe("profile");
    expect(parseDashboardSection("__proto__")).toBe("profile");
    expect(parseDashboardSection("constructor")).toBe("profile");
  });
});

describe("PROFILE_PAGE_EXTRA_HASH", () => {
  it("matches the combined three-panel script byte-for-byte", () => {
    const combined = `${PROFILE_SCRIPT}\n${PANELS_C_SCRIPT}\n${PANELS_D_SCRIPT}`;
    expect(combined).toBe(PROFILE_PAGE_EXTRA_SCRIPT);
    const digest = createHash("sha256")
      .update(PROFILE_PAGE_EXTRA_SCRIPT, "utf8")
      .digest("base64");
    expect(digest).toBe(PROFILE_PAGE_EXTRA_HASH);
  });

  it("lists the shell hash and the combined panel hash for the CSP", () => {
    expect(profilePageScriptHashes()).toEqual([
      DASHBOARD_SCRIPT_HASH,
      PROFILE_PAGE_EXTRA_HASH,
    ]);
  });
});

describe("renderDashboardProfilePage", () => {
  it("renders the dashboard shell chrome", () => {
    const html = renderDashboardProfilePage(SNAPSHOT, { section: "profile" });
    expect(html).toContain('<aside class="dash-side"');
    expect(html).toContain('class="dash-nav-link');
    expect(html).toContain("Synthetic Owner");
    expect(html).toContain("@syn_owner");
  });

  it("gates the Admin nav on the snapshot grant (member + EDITOR sees it, plain member never)", () => {
    for (const grant of ["EDITOR", "ADMIN"] as const) {
      const html = renderDashboardProfilePage({ ...SNAPSHOT, role: "MEMBER", grant }, { section: "profile" });
      expect(html, grant).toContain('href="/admin"');
      expect(html, grant).toContain('data-nav-title="Admin"');
    }
    const plain = renderDashboardProfilePage({ ...SNAPSHOT, role: "MEMBER", grant: null }, { section: "profile" });
    expect(plain).not.toContain('href="/admin"');
    expect(plain).not.toContain('data-nav-title="Admin"');
    // legacy OWNER keeps its effective-ADMIN nav without any conveyed grant
    expect(renderDashboardProfilePage(SNAPSHOT, { section: "profile" })).toContain('href="/admin"');
  });

  it("renders heading, summary and pills for every section", () => {
    for (const section of DASHBOARD_SECTIONS) {
      const html = renderDashboardProfilePage(SNAPSHOT, { section });
      expect(html, section).toContain("Profile &amp; settings");
      expect(html, section).toContain('class="pf-pills"');
      expect(html, section).toContain(`?section=${section}`);
      // exactly one active pill (aria-current) for the active section — except
      // "photo", which is no longer a pill: it opens as the summary dialog.
      const active =
        html.match(/class="pf-pill is-active"[^>]*aria-current="page"/g) ?? [];
      expect(active, section).toHaveLength(section === "photo" ? 0 : 1);
    }
  });

  it("renders the photo dialog closed everywhere and open on the photo section", () => {
    for (const section of DASHBOARD_SECTIONS) {
      const html = renderDashboardProfilePage(SNAPSHOT, { section });
      expect(html, section).toContain("data-pf-photo-modal");
      expect(html, section).toContain('role="dialog"');
      if (section === "photo") {
        expect(html, section).not.toContain("data-pf-photo-modal hidden");
      } else {
        expect(html, section).toContain("data-pf-photo-modal hidden");
      }
    }
  });

  it("renders only the selected panel's form action", () => {
    expect(
      renderDashboardProfilePage(SNAPSHOT, { section: "profile" }),
    ).toContain('action="/wall/profile"');
    expect(
      renderDashboardProfilePage(SNAPSHOT, { section: "privacy" }),
    ).toContain('action="/wall/profile/privacy"');
    expect(
      renderDashboardProfilePage(SNAPSHOT, { section: "password" }),
    ).toContain('action="/wall/profile/password"');
    // profile section must not leak the other panels' forms
    const profile = renderDashboardProfilePage(SNAPSHOT, {
      section: "profile",
    });
    expect(profile).not.toContain('action="/wall/profile/privacy"');
    expect(profile).not.toContain('action="/wall/profile/delete"');
  });

  it("shows the green success banner only when a notice is present", () => {
    const withNotice = renderDashboardProfilePage(SNAPSHOT, {
      section: "profile",
      notice: "Profile saved. Your details are up to date.",
    });
    expect(withNotice).toContain('class="pf-notice"');
    expect(withNotice).toContain("Profile saved. Your details are up to date.");
    const without = renderDashboardProfilePage(SNAPSHOT, {
      section: "profile",
    });
    expect(without).not.toContain('class="pf-notice"');
  });

  it("renders an inline error on the active panel", () => {
    const html = renderDashboardProfilePage(SNAPSHOT, {
      section: "password",
      error: "That password is not correct.",
    });
    expect(html).toContain('role="alert"');
    expect(html).toContain("That password is not correct.");
  });

  it("escapes user-controlled fields (no XSS)", () => {
    const evil: ProfileSnapshot = {
      ...SNAPSHOT,
      displayName: '"><script>alert(1)</script>',
      username: null,
      biography: "<img src=x onerror=alert(1)>",
      email: 'a"@b.com<script>',
    };
    for (const section of DASHBOARD_SECTIONS) {
      const html = renderDashboardProfilePage(evil, { section });
      expect(html, section).not.toContain("<script>alert(1)</script>");
      expect(html, section).not.toContain("<img src=x onerror=alert(1)>");
    }
  });

  it("emits exactly three inline scripts (dashboard shell + menubar + combined panels)", () => {
    const html = renderDashboardProfilePage(SNAPSHOT, { section: "email" });
    expect(html.match(/<script>/g) ?? []).toHaveLength(3);
    const bodies = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
      (m) => m[1],
    );
    const digests = bodies.map((b) =>
      createHash("sha256").update(b, "utf8").digest("base64"),
    );
    expect(digests).toContain(DASHBOARD_SCRIPT_HASH);
    expect(digests).toContain(MENUBAR_SCRIPT_HASH);
    expect(digests).toContain(PROFILE_PAGE_EXTRA_HASH);
  });

  // BUG-1: the combined script runs on every section, but only the Profile
  // panel carries the five inputs it reads — every other section must ship the
  // server-rendered % and NO profile form (that absence is what updateRing()
  // guards on, so the ring keeps the true value).
  it("renders the full server % and no profile form on non-profile sections", () => {
    const full: ProfileSnapshot = {
      ...SNAPSHOT,
      phone: "+1 555 010-0100",
      address: "17 Synthetic Terrace, Essex",
      biography: "Researching Essex families and parishes.",
    };
    for (const section of DASHBOARD_SECTIONS) {
      const html = renderDashboardProfilePage(full, { section });
      // Strip the two inline scripts: the combined panel script itself
      // contains the literal "[data-pf-form]" selector it guards on.
      const markup = html.replace(/<script>[\s\S]*?<\/script>/g, "");
      expect(markup, section).toContain(">100%<"); // server-computed completeness
      if (section === "profile") {
        expect(markup, section).toContain("data-pf-form");
      } else {
        expect(markup, section).not.toContain("data-pf-form");
        expect(markup, section).toContain("data-pf-ring-label");
      }
    }
  });
});

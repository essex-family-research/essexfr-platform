// Brief B — tests for the dashboard summary, section pills and Profile panel.
// Pins: the completeness rule, HTML escaping of every user-controlled value,
// the pill active state, the real form action/field names the studio already
// validates, and PROFILE_SCRIPT_HASH against the exact script bytes.

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  PROFILE_CSS,
  profileCompleteness,
  renderProfileHeading,
  renderProfileSummary,
  renderSectionPills,
  USERNAME_RE,
} from "./profile-summary";
import {
  PROFILE_SCRIPT,
  PROFILE_SCRIPT_HASH,
  renderProfilePanel,
} from "./profile-panel";
import type { ProfileSnapshot } from "./types";

function snapshot(overrides: Partial<ProfileSnapshot> = {}): ProfileSnapshot {
  return {
    displayName: "Michael Bui",
    username: "michael123",
    email: "michael@example.com",
    avatarUrl: null,
    avatarTheme: "wine",
    role: "MEMBER",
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

describe("profileCompleteness", () => {
  it("scores the six mockup checks with equal weight, rounded", () => {
    // Empty name, no username, no phone/address/about, but an email present.
    const onlyEmail = snapshot({
      displayName: "",
      username: null,
      email: "a@b.co",
    });
    expect(profileCompleteness(onlyEmail)).toBe(17); // 1/6 -> 16.67 -> 17

    // All six checks pass.
    const full = snapshot({
      displayName: "Michael Bui",
      username: "michael123",
      email: "michael@example.com",
      phone: "5551234567",
      address: "Essex, UK",
      biography: "Researching the Bui line.",
    });
    expect(profileCompleteness(full)).toBe(100);

    // Nothing at all: the default snapshot still has name + username, so the
    // truly-empty case must clear those too.
    expect(
      profileCompleteness(snapshot({ displayName: "", username: null, email: "" })),
    ).toBe(0);
  });

  it("requires a valid username, a phone of at least 8 chars, and trims", () => {
    // Invalid username (too short) does not count (name cleared so only the
    // username check differs from the baseline).
    expect(
      profileCompleteness(
        snapshot({
          displayName: "",
          username: "ab",
          email: "",
          phone: "",
          address: "",
          biography: "",
        }),
      ),
    ).toBe(0);

    // 7-char phone is too short, 8 chars counts (1/6 -> 17).
    expect(
      profileCompleteness(
        snapshot({ displayName: "", phone: "1234567", username: null, email: "" }),
      ),
    ).toBe(0);
    expect(
      profileCompleteness(
        snapshot({ displayName: "", phone: "12345678", username: null, email: "" }),
      ),
    ).toBe(17);

    // Whitespace-only address / biography do not count.
    expect(
      profileCompleteness(
        snapshot({
          displayName: "",
          address: "   ",
          biography: "  \n ",
          username: null,
          email: "",
        }),
      ),
    ).toBe(0);
  });
});

describe("USERNAME_RE", () => {
  it("matches the mockup's 3–30 letters, numbers or underscores rule", () => {
    expect(USERNAME_RE.test("michael123")).toBe(true);
    expect(USERNAME_RE.test("abc")).toBe(true);
    expect(USERNAME_RE.test("a_b_c")).toBe(true);
    expect(USERNAME_RE.test("ab")).toBe(false); // too short
    expect(USERNAME_RE.test("a".repeat(31))).toBe(false); // too long
    expect(USERNAME_RE.test("no spaces")).toBe(false);
    expect(USERNAME_RE.test("bad-hyphen")).toBe(false);
  });
});

describe("renderProfileHeading", () => {
  it("renders the breadcrumb and H1 without the old description", () => {
    const html = renderProfileHeading();
    expect(html).toContain("Account");
    expect(html).toContain("Profile &amp; settings");
    expect(html).toContain("<h1>Profile &amp; settings</h1>");
    expect(html).not.toContain("pf-head-desc");
    expect(html).not.toContain("Everything about your account in one place");
  });

  it("uses the shared breadcrumb separator › (not /)", () => {
    // parity with renderBreadcrumb's &rsaquo; separator (secondary fix)
    expect(renderProfileHeading()).toContain(
      'Account <span class="pf-crumb-sep">&rsaquo;</span> <strong>Profile &amp; settings</strong>',
    );
    expect(renderProfileHeading()).not.toContain("pf-crumb-sep\">/</span>");
  });

  it("hides the unsaved dot by default and shows it when dirty", () => {
    expect(renderProfileHeading()).toContain("data-pf-unsaved");
    expect(renderProfileHeading()).toMatch(/data-pf-unsaved[^>]* hidden/);
    expect(renderProfileHeading({ dirty: true })).not.toMatch(
      /data-pf-unsaved[^>]* hidden/,
    );
    expect(renderProfileHeading({ dirty: true })).toContain("Unsaved changes");
  });
});

describe("renderProfileSummary", () => {
  it("renders name, @handle, role and the completeness ring", () => {
    const html = renderProfileSummary(snapshot());
    expect(html).toContain("pf-summary");
    expect(html).toContain("Michael Bui");
    expect(html).toContain("@michael123");
    expect(html).toContain("Member");
    expect(html).toContain("Completeness");
    expect(html).toContain('data-pf-ring-label');
    // Default snapshot: name + username + email = 3/6 checks = 50%.
    expect(html).toContain(">50%");
  });

  it("labels an OWNER and never renders the biography in the summary card", () => {
    const html = renderProfileSummary(
      snapshot({ role: "OWNER", biography: "Essex wills &amp; probate." }),
    );
    expect(html).toContain("Owner");
    expect(html).not.toContain(">Member<");
    expect(html).not.toContain("pf-summary-about");
    expect(html).not.toContain("Essex wills");
  });

  it("links the camera button to ?section=photo and tags it as the dialog trigger", () => {
    const html = renderProfileSummary(snapshot());
    expect(html).toContain('href="?section=photo"');
    expect(html).toContain('aria-label="Change photo"');
    expect(html).toContain("data-pf-photo-trigger");
  });

  it("falls back to placeholders when name/username are empty", () => {
    const html = renderProfileSummary(
      snapshot({ displayName: "", username: null, biography: null }),
    );
    expect(html).toContain("Your profile");
    expect(html).toContain("@username");
    expect(html).not.toContain("pf-summary-about");
  });

  it("escapes user-controlled values", () => {
    const html = renderProfileSummary(
      snapshot({
        displayName: '<img src=x onerror="alert(1)">',
        username: '"><script>alert(2)</script>',
        biography: "<b>bio</b>",
        avatarUrl: '" onerror="alert(3)',
      }),
    );
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(html).not.toContain("<b>bio</b>"); // biography never renders in the card
    expect(html).not.toContain("&lt;b&gt;bio&lt;/b&gt;");
    // avatarUrl is attribute-escaped, never breaks out of the src attribute.
    expect(html).not.toMatch(/src="\" onerror=/);
  });

  it("renders initials (not an img) when there is no avatar photo", () => {
    const html = renderProfileSummary(snapshot({ avatarUrl: null }));
    expect(html).not.toContain("<img");
    expect(html).toContain("MB"); // initialsOf("Michael Bui")
  });
});

describe("renderSectionPills", () => {
  it("renders the five settings sections as ?section= links (no Photo tab)", () => {
    const html = renderSectionPills("profile");
    for (const id of ["profile", "email", "password", "privacy", "delete"]) {
      expect(html).toContain(`href="?section=${id}"`);
    }
    expect(html).not.toContain("?section=photo");
    expect(html).not.toContain(">Photo<");
    expect(html).toContain('aria-label="Settings sections"');
  });

  it("marks only the active pill with is-active + aria-current", () => {
    const html = renderSectionPills("password");
    expect(html).toContain('href="?section=password" class="pf-pill is-active" aria-current="page"');
    expect(html).not.toContain('href="?section=profile" class="pf-pill is-active"');
    expect(html.match(/is-active/g)).toHaveLength(1);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it("uses the mockup labels, including Delete account", () => {
    const html = renderSectionPills("delete");
    expect(html).toContain("Delete account");
    expect(html).not.toContain(">Photo<");
    expect(html).toContain("Privacy");
  });
});

describe("renderProfilePanel", () => {
  it("posts to /wall/profile with the studio's field names", () => {
    const html = renderProfilePanel(snapshot());
    expect(html).toContain('<form class="pf-form" method="post" action="/wall/profile"');
    for (const name of ["displayName", "username", "phone", "address", "biography"]) {
      expect(html).toContain(`name="${name}"`);
    }
    expect(html).toContain("Save changes");
    expect(html).toContain('type="reset"'); // Undo
  });

  it("prefills every field from the snapshot", () => {
    const html = renderProfilePanel(
      snapshot({
        displayName: "Michael Bui",
        username: "michael123",
        phone: "5551234567",
        address: "Essex, UK",
        biography: "Researching the Bui line.",
      }),
    );
    expect(html).toMatch(/id="pf-display-name"[^>]*value="Michael Bui"/);
    expect(html).toMatch(/id="pf-username"[^>]*value="michael123"/);
    expect(html).toMatch(/id="pf-phone"[^>]*value="5551234567"/);
    expect(html).toMatch(/id="pf-address"[^>]*value="Essex, UK"/);
    expect(html).toContain(">Researching the Bui line.</textarea>");
  });

  it("uses the mockup placeholders for empty phone/address", () => {
    const html = renderProfilePanel(snapshot({ phone: null, address: null }));
    expect(html).toContain('placeholder="No phone number added"');
    expect(html).toContain('placeholder="No address added"');
    expect(html).toContain('value=""');
  });

  it("caps the About textarea at 280 chars and shows the counter", () => {
    const html = renderProfilePanel(snapshot({ biography: "abc" }));
    expect(html).toContain('maxlength="280"');
    expect(html).toContain('data-pf-count');
    expect(html).toContain(">3/280<");
  });

  it("shows the green username check only for a valid handle + focus tooltip", () => {
    const valid = renderProfilePanel(snapshot({ username: "michael123" }));
    expect(valid).toContain('data-pf-username-check');
    expect(valid).not.toMatch(/data-pf-username-check[^>]* hidden/);
    expect(valid).toContain('role="tooltip"');
    expect(valid).toContain("3–30 letters, numbers or underscores");

    const invalid = renderProfilePanel(snapshot({ username: "ab" }));
    expect(invalid).toMatch(/data-pf-username-check[^>]* hidden/);
  });

  it("renders the @ prefix inside the username wrapper", () => {
    const html = renderProfilePanel(snapshot());
    expect(html).toContain('class="pf-at"');
    expect(html).toContain("pf-user-wrap");
  });

  it("renders an error banner only when an error is passed", () => {
    expect(renderProfilePanel(snapshot())).not.toContain("pf-error");
    const withError = renderProfilePanel(snapshot(), {
      error: "That username is already taken.",
    });
    expect(withError).toContain('role="alert"');
    expect(withError).toContain("That username is already taken.");
  });

  it("escapes every user-controlled value (no HTML/script injection)", () => {
    const html = renderProfilePanel(
      snapshot({
        displayName: '"><script>alert(1)</script>',
        username: "ok_user",
        phone: "<script>2</script>",
        address: '" onfocus="alert(3)',
        biography: "</textarea><script>alert(4)</script>",
      }),
      { error: "<img src=x onerror=alert(5)>" },
    );
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("</textarea><script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;img src=x onerror=alert(5)&gt;");
    // Address must not break out of the value attribute.
    expect(html).not.toMatch(/value="" onfocus=/);
  });
});

describe("PROFILE_CSS", () => {
  it("pins the mockup colour tokens", () => {
    for (const token of [
      "--paper: #f5f5f7",
      "--ink: #1d1d1f",
      "--muted: #6e6e73",
      "--line: #e4e4e9",
      "--wine: #7f1028",
      "--wine-deep: #5c0a1d",
      "--wine-soft: #f7e8ec",
      "--field: #f5f5f7",
      "--green: #34c759",
    ]) {
      expect(PROFILE_CSS).toContain(token);
    }
  });

  it("pins the input style: 12px radius, #c7c7cc border, 12/16 padding, wine focus ring", () => {
    expect(PROFILE_CSS).toContain("border: 1px solid #c7c7cc");
    expect(PROFILE_CSS).toContain("border-radius: 12px");
    expect(PROFILE_CSS).toContain("padding: 12px 16px");
    expect(PROFILE_CSS).toContain("box-shadow: 0 0 0 4px var(--wine-soft)");
  });
});

describe("PROFILE_SCRIPT hash", () => {
  it("pins PROFILE_SCRIPT_HASH to the base64 SHA-256 of the exact script", () => {
    const digest = createHash("sha256")
      .update(PROFILE_SCRIPT, "utf8")
      .digest("base64");
    expect(digest).toBe(PROFILE_SCRIPT_HASH);
  });

  it("keeps the script features the panel relies on", () => {
    expect(PROFILE_SCRIPT).toContain("data-pf-unsaved");
    expect(PROFILE_SCRIPT).toContain("data-pf-username-check");
    expect(PROFILE_SCRIPT).toContain("data-pf-count");
    expect(PROFILE_SCRIPT).toContain("/^[a-zA-Z0-9_]{3,30}$/");
  });
});

// ---------------------------------------------------------------------------
// BUG-1 regression: PROFILE_SCRIPT is embedded on ALL SIX ?section= pages
// (one combined CSP hash), but the five inputs completeness() reads exist only
// in the Profile panel. Executed anywhere else it used to score 1/6 (email
// alone) and overwrite the server-rendered %/stroke — 17% on photo, email,
// password, privacy and delete. These two cases run the REAL script bytes
// against a minimal DOM, so the guard cannot drift out silently.
// ---------------------------------------------------------------------------

class FakeElement {
  readonly tag: string;
  readonly attrs: Record<string, string>;
  readonly children: FakeElement[] = [];
  readonly listeners: Record<string, Array<() => void>> = {};
  readonly style: Record<string, string> = {};
  value = "";
  defaultValue = "";
  type = "text";
  textContent = "";

  constructor(tag: string, attrs: Record<string, string> = {}) {
    this.tag = tag;
    this.attrs = { ...attrs };
  }
  append(...els: FakeElement[]): this {
    this.children.push(...els);
    return this;
  }
  getAttribute(name: string): string | null {
    return name in this.attrs ? this.attrs[name] : null;
  }
  setAttribute(name: string, value: string): void {
    this.attrs[name] = String(value);
  }
  removeAttribute(name: string): void {
    delete this.attrs[name];
  }
  hasAttribute(name: string): boolean {
    return name in this.attrs;
  }
  addEventListener(type: string, fn: () => void): void {
    (this.listeners[type] ??= []).push(fn);
  }
  querySelector(sel: string): FakeElement | null {
    return search(this, sel)[0] ?? null;
  }
  querySelectorAll(sel: string): FakeElement[] {
    return search(this, sel);
  }
}

function descendants(root: FakeElement): FakeElement[] {
  return root.children.flatMap((child) => [child, ...descendants(child)]);
}

/** Matches the three selector shapes the script uses: [attr], tag, tag[attr]. */
function matches(el: FakeElement, rawSel: string): boolean {
  const sel = rawSel.trim();
  const attrOnly = /^\[([^\]]+)\]$/.exec(sel);
  if (attrOnly) return el.hasAttribute(attrOnly[1]);
  const tagAttr = /^([a-z]+)\[([^\]]+)\]$/i.exec(sel);
  if (tagAttr) return el.tag === tagAttr[1] && el.hasAttribute(tagAttr[2]);
  return el.tag === sel;
}

function search(root: FakeElement, sel: string): FakeElement[] {
  const sels = sel.split(",").map((s) => s.trim());
  return descendants(root).filter((el) => sels.some((s) => matches(el, s)));
}

function fakeDocument(...roots: FakeElement[]) {
  const all = roots.flatMap((r) => [r, ...descendants(r)]);
  return {
    querySelector: (sel: string) => all.find((el) => matches(el, sel)) ?? null,
    getElementById: (id: string) =>
      all.find((el) => el.getAttribute("id") === id) ?? null,
  };
}

/** The server-rendered summary ring: a full account = 100% (offset 0). */
function serverRing(): { ring: FakeElement; label: FakeElement; arc: FakeElement } {
  const arc = new FakeElement("circle", { "data-pf-ring-arc": "" });
  arc.style.strokeDashoffset = "0"; // renderProfileSummary offset for 100%
  const label = new FakeElement("span", { "data-pf-ring-label": "" });
  label.textContent = "100%";
  const ring = new FakeElement("div", {
    "data-pf-ring": "",
    "data-pf-has-email": "true",
  }).append(arc, label);
  return { ring, label, arc };
}

function heading(): FakeElement {
  const unsaved = new FakeElement("span", {
    "data-pf-unsaved": "",
    hidden: "",
  });
  return unsaved;
}

function runScript(doc: unknown): void {
  new Function("document", PROFILE_SCRIPT)(doc);
}

describe("BUG-1 — completeness ring on non-profile sections", () => {
  it("keeps the server-rendered 100% when the Profile form is absent", () => {
    const { ring, label, arc } = serverRing();
    const doc = fakeDocument(heading(), ring);
    expect(doc.querySelector("[data-pf-form]")).toBeNull(); // ?section=email etc.

    runScript(doc);

    expect(label.textContent).toBe("100%"); // was 17% before the guard
    expect(arc.style.strokeDashoffset).toBe("0");
    expect(doc.querySelector("[data-pf-count]")).toBeNull(); // no profile panel
    expect(doc.getElementById("pf-username")).toBeNull();
  });

  it("still owns the ring when the Profile form IS present", () => {
    const { ring, label, arc } = serverRing();

    const form = new FakeElement("form", { "data-pf-form": "" });
    const field = (id: string, name: string, value: string): FakeElement => {
      const el = new FakeElement(id === "pf-biography" ? "textarea" : "input", {
        id,
        name,
      });
      el.value = value;
      return el;
    };
    form.append(
      field("pf-display-name", "displayName", ""),
      field("pf-username", "username", ""),
      field("pf-phone", "phone", ""),
      field("pf-address", "address", ""),
      field("pf-biography", "biography", ""),
    );
    const count = new FakeElement("p", { "data-pf-count": "" });
    count.textContent = "0/280";
    const check = new FakeElement("span", { "data-pf-username-check": "" });

    const doc = fakeDocument(heading(), ring, form, count, check);
    expect(doc.querySelector("[data-pf-form]")).toBe(form);

    runScript(doc);

    // All five fields empty + email present = 1/6 = 17% (live profile panel).
    expect(label.textContent).toBe("17%");
    expect(Number(arc.style.strokeDashoffset)).toBeGreaterThan(0);
    expect(count.textContent).toBe("0/280");
    expect(check.hasAttribute("hidden")).toBe(true); // empty username invalid
  });
});

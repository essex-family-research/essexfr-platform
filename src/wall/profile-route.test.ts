// /wall/profile route wiring (dashboard shell): session gate, same-origin
// POSTs, server-side validation before any backend call, PRG notices carrying
// ?section=, fixed error copy, avatar upload gate (WebP + magic bytes), the
// profile CSP (shell hash + DASHBOARD hash + combined panel hash +
// `img-src 'self' data:`), the avatar proxy, and the v50-only rollback
// (legacy = Phase 1 JSON 404).

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import worker from "../index";
import type { Env } from "../env";
import { DASHBOARD_SCRIPT_HASH } from "../dashboard/shell";
import {
  PROFILE_PAGE_EXTRA_HASH,
  PROFILE_PAGE_EXTRA_SCRIPT,
} from "../dashboard/profile-page";
import { PROFILE_CSS } from "./profile-pages";
import type { ProfileData } from "./backend";

const ORIGIN = "https://preview.example";
const SECRET = "platform-test-internal-secret-0123456789";
const COOKIE = { cookie: "essexfr.session_token=s" };

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
  /** Exact request bytes (binary-safe; `body` is the UTF-8 view). */
  bytes: Uint8Array | null;
}

function makeEnv(handler: (call: RecordedCall) => Response): { env: Env; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetcher = {
    async fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
      const request = input instanceof Request ? input : new Request(input, init);
      const bytes =
        request.method === "GET" ? null : new Uint8Array(await request.arrayBuffer());
      const call: RecordedCall = {
        url: request.url,
        method: request.method,
        headers: new Headers(request.headers),
        body: bytes === null ? null : new TextDecoder().decode(bytes),
        bytes,
      };
      calls.push(call);
      return handler(call);
    },
  };
  return {
    env: {
      EDITORIAL_STUDIO: fetcher as unknown as Fetcher,
      INTERNAL_BINDING_SECRET: SECRET,
      V50_DISCOVERY: "on",
    } as Env,
    calls,
  };
}

/**
 * Session is fine (GET /api/wall/profile → snapshot) and the POST under test
 * gets `post` — the studio answers BOTH methods on the same path, so the
 * canned handler must branch on the method.
 */
function outcomeEnv(post: () => Response): { env: Env; calls: RecordedCall[] } {
  return makeEnv((call) => (call.method === "GET" ? profileOk() : post()));
}

const PROFILE: ProfileData = {
  displayName: "Synthetic Profile Owner",
  username: "syn_profile_owner",
  email: "synthetic-profile@synthetic.invalid",
  phone: "+1 (555) 010-0100",
  address: "12 Test Lane, Chelmsford",
  biography: "Researching synthetic test families.",
  hasAvatar: false,
  avatarUrl: null,
  discoverable: false,
  role: "OWNER",
  deletionRequestedAt: null,
  deletionDueAt: null,
};

function profileOk(overrides: Partial<ProfileData> = {}): Response {
  return Response.json({ ok: true, ...PROFILE, ...overrides }, { status: 200 });
}

function get(env: Env, path: string): Promise<Response> {
  return worker.fetch(new Request(`${ORIGIN}${path}`, { headers: { ...COOKIE } }), env);
}

function post(
  env: Env,
  path: string,
  body: string | FormData,
  init: { origin?: string | null } = {},
): Promise<Response> {
  const headers: Record<string, string> = { ...COOKIE };
  if (init.origin !== null) headers.origin = init.origin ?? ORIGIN;
  if (typeof body === "string") headers["content-type"] = "application/x-www-form-urlencoded";
  return worker.fetch(new Request(`${ORIGIN}${path}`, { method: "POST", headers, body }), env);
}

/** A minimal but structurally valid WebP: RIFF….WEBP header + padding. */
function webpBytes(size = 64): Uint8Array {
  const bytes = new Uint8Array(size);
  bytes.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  bytes.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
  return bytes;
}

function fields(overrides: Record<string, string> = {}): string {
  return new URLSearchParams({
    displayName: "Synthetic Profile Owner",
    username: "syn_profile_owner",
    phone: "+1 (555) 010-0100",
    address: "12 Test Lane, Chelmsford",
    biography: "",
    ...overrides,
  }).toString();
}

/**
 * Vietnamese-diacritic biography sample (QA verdict note 2). Tone-marked
 * letters beyond Latin-1 are 3-byte UTF-8 → 9 percent-encoded bytes per
 * char in a form body, so ~2 000 chars clear the old 8 KB transport cap
 * (QA measured this repro class at ~9 053 bytes for 1 000 characters; a
 * natural-prose biography of 2 000 chars would sit under the cap).
 */
function vietBio(chars: number): string {
  const unit =
    "Tôi nghiên cứu chứng tích hộ tịch số hiệu điền thổ ở Huế, Vũng Tàuứớợỡẻẽốồổỗớờởứựỹỵỷọẹẽếềểễữữợợứớợỡẻẽốồổỗớờởứựỹỵỷọẹẽếềểễữữợợ";
  return unit.repeat(Math.ceil(chars / unit.length)).slice(0, chars);
}

// ---------------------------------------------------------------------------
// GET — session gate
// ---------------------------------------------------------------------------

describe("GET /wall/profile — session gate", () => {
  it("anonymous (studio 401) redirects to /wall/login with private headers", async () => {
    const { env } = makeEnv(() => Response.json({ error: "unauthorized" }, { status: 401 }));
    const response = await get(env, "/wall/profile");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/wall/login");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("forbidden session renders the 403 deny page and leaks no profile data", async () => {
    const { env } = makeEnv(() => Response.json({ error: "forbidden" }, { status: 403 }));
    const response = await get(env, "/wall/profile");
    expect(response.status).toBe(403);
    const body = await response.text();
    expect(body).toContain("Access denied");
    expect(body).not.toContain(PROFILE.email);
    expect(body).not.toContain(PROFILE.phone);
  });

  it("backend failure fails closed with 503", async () => {
    const { env } = makeEnv(() => Response.json({ error: "unavailable" }, { status: 503 }));
    const response = await get(env, "/wall/profile");
    expect(response.status).toBe(503);
  });

  it("unconfigured binding fails closed with 503 and makes no call", async () => {
    const { env, calls } = makeEnv(() => new Response("never"));
    delete (env as { EDITORIAL_STUDIO?: unknown }).EDITORIAL_STUDIO;
    const response = await get(env, "/wall/profile");
    expect(response.status).toBe(503);
    expect(calls).toHaveLength(0);
  });

  it("V50_SHELL=off falls through to the Phase 1 JSON 404 (v50-only route)", async () => {
    const { env } = outcomeEnv(() => profileOk());
    (env as { V50_SHELL?: string }).V50_SHELL = "off";
    const response = await get(env, "/wall/profile");
    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toContain("application/json");
  });
});

// ---------------------------------------------------------------------------
// GET — render
// ---------------------------------------------------------------------------

describe("GET /wall/profile — render", () => {
  const render = async (overrides: Partial<ProfileData> = {}) => {
    const { env } = makeEnv(() => profileOk(overrides));
    const response = await get(env, "/wall/profile");
    return { response, body: await response.text() };
  };

  const renderAt = async (path: string, overrides: Partial<ProfileData> = {}) => {
    const { env } = makeEnv(() => profileOk(overrides));
    const response = await get(env, path);
    return { response, body: await response.text() };
  };

  it("200 with private headers and the exact profile CSP", async () => {
    const { response, body } = await render();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("vary")).toBe("Cookie");
    const csp = response.headers.get("content-security-policy") ?? "";
    // The dashboard page runs the shell script + the combined panel script.
    expect(csp).toContain(`'sha256-${DASHBOARD_SCRIPT_HASH}'`);
    expect(csp).toContain(`'sha256-${PROFILE_PAGE_EXTRA_HASH}'`);
    expect(csp).toContain("img-src 'self' data:");
    // style-src keeps the design system's inline styles; scripts must not.
    expect(csp.split("script-src")[1] ?? "").not.toContain("unsafe-inline");
    expect(body).toContain("Profile &amp; settings");
    expect(body).toContain("never shown publicly");
    // Ported from a-shell: the hero subtitle is gone — kicker + H1 stand
    // alone above the notice banners and jump nav. (The same copy lives on
    // in the dashboard profile panel's pf-head-desc — only the pf-hero
    // subtitle instance is removed.)
    expect(body).not.toContain('class="hero-sub">Everything about your account');
  });

  it("PROFILE_PAGE_EXTRA hash matches the served combined script byte-for-byte", () => {
    const digest = createHash("sha256").update(PROFILE_PAGE_EXTRA_SCRIPT, "utf8").digest("base64");
    expect(digest).toBe(PROFILE_PAGE_EXTRA_HASH);
  });

  it("ships exactly three inline scripts (dashboard shell + menubar + combined panels)", async () => {
    const { body } = await render();
    expect(body.match(/<script>/g) ?? []).toHaveLength(3);
  });

  it("replays the member's own private details (session-gated + no-store)", async () => {
    const { body } = await render();
    expect(body).toContain(`value="${PROFILE.displayName}"`);
    expect(body).toContain(`value="${PROFILE.username}"`);
    expect(body).toContain(`value="${PROFILE.phone}"`);
    expect(body).toContain(`value="${PROFILE.address}"`);
    // The profile section never shows email/privacy — those live under their
    // own ?section= panels, rendered only when selected.
    const { body: privacy } = await renderAt("/wall/profile?section=privacy");
    expect(privacy).toContain('name="discoverable"');
    // discoverable default OFF: the checkbox must NOT be checked
    expect(privacy).not.toMatch(/name="discoverable"[^>]*checked/);
    const { body: email } = await renderAt("/wall/profile?section=email");
    expect(email).toContain(PROFILE.email);
  });

  it("renders only the selected section panel (server-side ?section=)", async () => {
    const { body: profile } = await renderAt("/wall/profile?section=profile");
    expect(profile).toContain('action="/wall/profile"');
    expect(profile).not.toContain('action="/wall/profile/privacy"');
    const { body: privacy } = await renderAt("/wall/profile?section=privacy");
    expect(privacy).toContain('action="/wall/profile/privacy"');
    expect(privacy).not.toContain('action="/wall/profile/password"');
  });

  it("an unknown ?section= falls back to the profile panel", async () => {
    const { body } = await renderAt("/wall/profile?section=nonsense");
    expect(body).toContain('action="/wall/profile"');
    expect(body).toContain('aria-current="page"');
  });

  it("error banner keeps its alert icon inside the element (no stray glyph)", async () => {
    const { env } = makeEnv(() => profileOk());
    const response = await get(env, "/wall/profile?error=invalid-input");
    const body = await response.text();
    // The icon must follow the opening `>` — never sit inside the tag, where
    // the leftover `>` rendered as a visible ">" before the title.
    expect(body).toMatch(/<p class="pf-error" role="alert"><svg/);
    expect(body).not.toContain('role="alert"<svg');
    expect(body).toContain("Please check the highlighted fields and try again.");
  });

  it("privacy is a switch (Public profile) and defaults to OFF", async () => {
    const { body } = await renderAt("/wall/profile?section=privacy");
    expect(body).toContain('role="switch"');
    expect(body).toContain('name="discoverable"');
    expect(body).not.toMatch(/name="discoverable"[^>]*checked/);
    // The password sign-out checkbox lives under the password section now.
    expect(body).not.toContain("Sign out all other devices");
  });

  it("polish round CSS: centred desktop column, smaller H1, burgundy checkboxes", () => {
    expect(PROFILE_CSS).toMatch(
      /@media \(min-width: 1024px\)[\s\S]*?\.pf-hero \.wrap \{ max-width: 800px; \}/,
    );
    expect(PROFILE_CSS).toContain(".pf-hero h1 { font-size: calc(var(--type-h1) * 0.76); }");
    expect(PROFILE_CSS).toContain('.pf-form input[type="checkbox"] { accent-color: var(--colors-accent); }');
    expect(PROFILE_CSS).toContain(".pf-btn-row .btn { gap: 8px; }");
    expect(PROFILE_CSS).toMatch(/ul\.pf-consequences \{[^}]*max-width: 560px/);
    // Keep the design rules: tokens only, no divider lines.
    expect(PROFILE_CSS).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it("renders the deletion pending state when a grace window is open", async () => {
    const dueAt = "2070-01-10T12:00:00.000Z";
    const { body } = await renderAt("/wall/profile?section=delete", {
      deletionRequestedAt: "2026-12-27T00:00:00.000Z",
      deletionDueAt: dueAt,
    });
    // The panel renders the ISO date (YYYY-MM-DD), locale-independent.
    expect(body).toContain("Deletion scheduled");
    expect(body).toContain("Keep my account");
    expect(body).toContain("2070-01-10");
    expect(body).not.toContain('action="/wall/profile/delete">');
  });

  it("maps ?notice= to canonical success copy and ?error= to fixed error copy", async () => {
    const { env } = makeEnv(() => profileOk());
    const ok = await get(env, "/wall/profile?section=password&notice=password-updated");
    expect(await ok.text()).toContain("Password changed");
    const bad = await get(env, "/wall/profile?error=username-unavailable");
    expect(await bad.text()).toContain("That username is already taken.");
    const unknown = await get(env, "/wall/profile?error=nope");
    expect(await unknown.text()).toContain("Something went wrong on our side.");
  });

  it("password notices are state-aware (sign-out claim only when revoked)", async () => {
    const { env } = makeEnv(() => profileOk());
    const revoked = await (
      await get(env, "/wall/profile?section=password&notice=password-updated")
    ).text();
    expect(revoked).toContain("Password changed");
    expect(revoked).toContain("Other devices were signed out.");
    const kept = await (
      await get(env, "/wall/profile?section=password&notice=password-updated-kept")
    ).text();
    expect(kept).toContain("Password changed");
    expect(kept).toContain("Your other devices stay signed in.");
    // The unticked path must never claim a sign-out that did not happen.
    expect(kept).not.toContain("Other devices were signed out.");
  });

  it("password section makes no unconditional sign-out claim (checkbox default-on only)", async () => {
    const { body } = await renderAt("/wall/profile?section=password");
    expect(body).not.toContain("Other signed-in devices are signed out.");
    // The revoke option is a real, default-ticked checkbox — a claim only
    // happens when it is submitted on (state-aware notice covered above).
    expect(body).toMatch(/name="revokeOtherSessions"[^>]*checked/);
  });

  it("shows the member's photo in the dashboard shell avatar only when one exists", async () => {
    const withPhoto = await render({
      hasAvatar: true,
      avatarUrl: "/wall/avatar/11111111-1111-4111-8111-111111111111",
    });
    expect(withPhoto.body).toContain('class="dash-avatar"');
    expect(withPhoto.body).toContain(
      'src="/wall/avatar/11111111-1111-4111-8111-111111111111"',
    );
    const without = await render();
    expect(without.body).not.toContain('class="dash-avatar" src=');
    // Initials fallback (theme colours) instead of a photo.
    expect(without.body).toContain('class="dash-avatar" aria-hidden="true"');
  });

  it("offers Remove photo only while a photo exists (no dead controls)", async () => {
    const withPhoto = await renderAt("/wall/profile?section=photo", {
      hasAvatar: true,
      avatarUrl: "/wall/avatar/11111111-1111-4111-8111-111111111111",
    });
    expect(withPhoto.body).toContain(
      'formaction="/wall/profile/avatar/delete">Remove photo',
    );
    const without = await renderAt("/wall/profile?section=photo");
    expect(without.body).not.toContain(
      'formaction="/wall/profile/avatar/delete">Remove photo',
    );
    expect(without.body).not.toContain('formaction="/wall/profile/avatar/delete"');
  });
});

// ---------------------------------------------------------------------------
// POST /wall/profile — fields
// ---------------------------------------------------------------------------

describe("POST /wall/profile — profile fields", () => {
  it("rejects a cross-origin POST with 403 before any backend call", async () => {
    const { env, calls } = outcomeEnv(() => profileOk());
    const response = await post(env, "/wall/profile", fields(), {
      origin: "https://evil.example",
    });
    expect(response.status).toBe(403);
    expect(calls).toHaveLength(0);
  });

  it("validates locally: bad username never reaches the backend", async () => {
    const { env, calls } = outcomeEnv(() => profileOk());
    const response = await post(env, "/wall/profile", fields({ username: "no spaces allowed" }));
    expect(response.status).toBe(400);
    expect(await response.text()).toContain("Please check the highlighted fields");
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
  });

  it("rejects a phone with too few digits before any backend call", async () => {
    const { env, calls } = outcomeEnv(() => profileOk());
    const response = await post(env, "/wall/profile", fields({ phone: "12" }));
    expect(response.status).toBe(400);
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
  });

  it("valid save answers PRG 303 ?notice=profile-saved with the exact fields", async () => {
    const { env, calls } = outcomeEnv(() => profileOk());
    const body = fields({
      displayName: "New Display Name",
      username: "new_username_one",
      phone: "+44 20 7946 0102",
      address: "1 Test Street",
      biography: "A short bio.",
    });
    const response = await post(env, "/wall/profile", body);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/wall/profile?section=profile&notice=profile-saved");
    const forwarded = calls.find((c) => c.method === "POST");
    expect(forwarded).toBeDefined();
    expect(JSON.parse(forwarded?.body ?? "{}")).toEqual({
      displayName: "New Display Name",
      username: "new_username_one",
      phone: "+44 20 7946 0102",
      address: "1 Test Street",
      biography: "A short bio.",
    });
    expect(forwarded?.headers.get("x-internal-secret")).toBe(SECRET);
  });

  it("409 username taken: re-renders with the fixed message and replays the draft", async () => {
    const { env } = outcomeEnv(() =>
      Response.json({ error: "username_unavailable" }, { status: 409 }),
    );
    const response = await post(env, "/wall/profile", fields({ username: "taken_name" }));
    expect(response.status).toBe(409);
    const text = await response.text();
    expect(text).toContain("That username is already taken.");
    expect(text).toContain('value="taken_name"');
  });

  it("429 maps to the rate-limit copy", async () => {
    const { env } = outcomeEnv(() => Response.json({ error: "rate_limited" }, { status: 429 }));
    const response = await post(env, "/wall/profile", fields());
    expect(response.status).toBe(429);
    expect(await response.text()).toContain("Too many attempts.");
  });

  it("401 from the backend redirects to login", async () => {
    const { env } = outcomeEnv(() =>
      Response.json({ error: "unauthorized" }, { status: 401 }),
    );
    const response = await post(env, "/wall/profile", fields());
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/wall/login");
  });

  it("saves a ~2000-char Vietnamese-diacritic biography (body over the old 8KB cap)", async () => {
    const { env, calls } = outcomeEnv(() => profileOk());
    const biography = vietBio(2000);
    expect(biography).toHaveLength(2000);
    const form = fields({ biography });
    // Regression (QA verdict note 2): percent-encoded 3-byte UTF-8 — this
    // body is rejected as too-large by the old 8 KB transport cap even
    // though the textarea and validators allow the biography.
    expect(new TextEncoder().encode(form).length).toBeGreaterThan(8192);
    const response = await post(env, "/wall/profile", form);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/wall/profile?section=profile&notice=profile-saved");
    const forwarded = calls.find((c) => c.method === "POST");
    expect(JSON.parse(forwarded?.body ?? "{}").biography).toBe(biography);
  });

  it("saves a full 4000-char worst-case (all 3-byte) biography inside the 64KB cap", async () => {
    const { env, calls } = outcomeEnv(() => profileOk());
    // True worst case for the documented limit: every char 3-byte UTF-8 →
    // 9 percent-encoded bytes per char. QA measured ~36 010 bytes for this
    // class; the 64KB cap must accept it (readForm's worst-case comment).
    const biography = "ế".repeat(4000);
    const form = fields({ biography });
    const size = new TextEncoder().encode(form).length;
    expect(size).toBeGreaterThan(36000);
    expect(size).toBeLessThanOrEqual(64 * 1024);
    const response = await post(env, "/wall/profile", form);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/wall/profile?section=profile&notice=profile-saved");
    const forwarded = calls.find((c) => c.method === "POST");
    expect(JSON.parse(forwarded?.body ?? "{}").biography).toBe(biography);
  });
});

// ---------------------------------------------------------------------------
// POST /wall/profile/avatar — upload gate
// ---------------------------------------------------------------------------

describe("POST /wall/profile/avatar — upload gate", () => {
  async function upload(
    file: File,
    origin?: string | null,
  ): Promise<{ response: Response; calls: RecordedCall[] }> {
    const { env, calls } = outcomeEnv(() =>
      Response.json({ ok: true, avatarUrl: "/wall/avatar/a" }, { status: 200 }),
    );
    const form = new FormData();
    form.append("avatar", file);
    const response = await post(env, "/wall/profile/avatar", form, { origin });
    return { response, calls };
  }

  it("rejects a multipart file that is not WebP (EXIF-bearing JPEG never stored)", async () => {
    const jpeg = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0])], "photo.jpg", {
      type: "image/jpeg",
    });
    const { response, calls } = await upload(jpeg);
    expect(response.status).toBe(415);
    expect(await response.text()).toContain("it is converted privately in your browser");
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
  });

  it("rejects a WebP-typed file whose magic bytes are wrong (content sniffing)", async () => {
    const fake = new File([new TextEncoder().encode("<svg onload=alert(1)>")], "x.webp", {
      type: "image/webp",
    });
    const { response, calls } = await upload(fake);
    expect(response.status).toBe(415);
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
  });

  it("rejects an oversized WebP before the backend", async () => {
    const big = new File([webpBytes(600_001)], "big.webp", { type: "image/webp" });
    const { response, calls } = await upload(big);
    expect(response.status).toBe(413);
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
  });

  it("forwards valid WebP bytes verbatim and answers PRG ?notice=avatar-saved", async () => {
    const bytes = webpBytes(96);
    const file = new File([bytes], "avatar.webp", { type: "image/webp" });
    const { response, calls } = await upload(file);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/wall/profile?section=photo&notice=avatar-saved");
    const forwarded = calls.find((c) => c.method === "POST");
    expect(forwarded?.headers.get("content-type")).toBe("image/webp");
    expect(Array.from(forwarded?.bytes ?? [])).toEqual(Array.from(bytes));
  });

  it("accepts a type-matched PNG (WebKit canvas fallback) and forwards image/png", async () => {
    const png = new Uint8Array(32);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    const file = new File([png], "avatar.png", { type: "image/png" });
    const { response, calls } = await upload(file);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/wall/profile?section=photo&notice=avatar-saved");
    const forwarded = calls.find((c) => c.method === "POST");
    expect(forwarded?.headers.get("content-type")).toBe("image/png");
  });

  it("rejects PNG bytes mislabeled as image/webp (magic/type mismatch)", async () => {
    const png = new Uint8Array(32);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    const file = new File([png], "sneaky.webp", { type: "image/webp" });
    const { response, calls } = await upload(file);
    expect(response.status).toBe(415);
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
  });

  it("requires same-origin", async () => {
    const file = new File([webpBytes()], "a.webp", { type: "image/webp" });
    const { response, calls } = await upload(file, "https://evil.example");
    expect(response.status).toBe(403);
    expect(calls).toHaveLength(0);
  });

  it("delete answers PRG ?notice=avatar-removed", async () => {
    const { env } = outcomeEnv(() => Response.json({ ok: true }, { status: 200 }));
    const response = await post(env, "/wall/profile/avatar/delete", "");
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/wall/profile?section=photo&notice=avatar-removed");
  });
});

// ---------------------------------------------------------------------------
// POST /wall/profile/privacy
// ---------------------------------------------------------------------------

describe("POST /wall/profile/privacy — discoverable toggle", () => {
  it("maps the checkbox to a boolean and answers PRG notice", async () => {
    const { env, calls } = outcomeEnv(() => Response.json({ ok: true }, { status: 200 }));
    const response = await post(env, "/wall/profile/privacy", "discoverable=on");
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/wall/profile?section=privacy&notice=privacy-saved");
    const forwarded = calls.find((c) => c.method === "POST");
    expect(JSON.parse(forwarded?.body ?? "{}")).toEqual({ discoverable: true });
  });

  it("an unchecked box forwards discoverable:false", async () => {
    const { env, calls } = outcomeEnv(() => Response.json({ ok: true }, { status: 200 }));
    const response = await post(env, "/wall/profile/privacy", "");
    expect(response.status).toBe(303);
    const forwarded = calls.find((c) => c.method === "POST");
    expect(JSON.parse(forwarded?.body ?? "{}")).toEqual({ discoverable: false });
  });
});

// ---------------------------------------------------------------------------
// POST /wall/profile/password
// ---------------------------------------------------------------------------

describe("POST /wall/profile/password — re-auth change", () => {
  const base = {
    currentPassword: "current-secret-1",
    newPassword: "brand-new-secret-2",
    passwordConfirm: "brand-new-secret-2",
    revokeOtherSessions: "on",
  };

  it("confirm mismatch is rejected locally (PRG error, no backend call)", async () => {
    const { env, calls } = outcomeEnv(() => Response.json({ ok: true }, { status: 200 }));
    const body = new URLSearchParams({ ...base, passwordConfirm: "different-one-2" }).toString();
    const response = await post(env, "/wall/profile/password", body);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/wall/profile?section=password&error=password-mismatch");
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
  });

  it("identical current/new password is rejected locally", async () => {
    const { env, calls } = outcomeEnv(() => Response.json({ ok: true }, { status: 200 }));
    const body = new URLSearchParams({
      ...base,
      newPassword: "current-secret-1",
      passwordConfirm: "current-secret-1",
    }).toString();
    const response = await post(env, "/wall/profile/password", body);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/wall/profile?section=password&error=password-same");
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
  });

  it("valid change forwards {currentPassword,newPassword,revokeOtherSessions} + PRG", async () => {
    const { env, calls } = outcomeEnv(() => Response.json({ ok: true }, { status: 200 }));
    const response = await post(env, "/wall/profile/password", new URLSearchParams(base).toString());
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/wall/profile?section=password&notice=password-updated");
    const forwarded = calls.find((c) => c.method === "POST");
    expect(JSON.parse(forwarded?.body ?? "{}")).toEqual({
      currentPassword: "current-secret-1",
      newPassword: "brand-new-secret-2",
      revokeOtherSessions: true,
    });
  });

  it("unticked sign-out box forwards revokeOtherSessions:false + the kept-sessions notice", async () => {
    const { env, calls } = outcomeEnv(() => Response.json({ ok: true }, { status: 200 }));
    const body = new URLSearchParams({
      currentPassword: base.currentPassword,
      newPassword: base.newPassword,
      passwordConfirm: base.passwordConfirm,
    }).toString();
    const response = await post(env, "/wall/profile/password", body);
    expect(response.status).toBe(303);
    // State-aware notice: without the tick the success copy must not claim
    // that other devices were signed out (QA verdict note 1).
    expect(response.headers.get("location")).toBe(
      "/wall/profile?section=password&notice=password-updated-kept",
    );
    const forwarded = calls.find((c) => c.method === "POST");
    expect(JSON.parse(forwarded?.body ?? "{}")).toEqual({
      currentPassword: "current-secret-1",
      newPassword: "brand-new-secret-2",
      revokeOtherSessions: false,
    });
  });

  it("wrong current password (400 password_invalid) answers PRG with the re-auth copy", async () => {
    const { env } = outcomeEnv(() =>
      Response.json({ error: "password_invalid" }, { status: 400 }),
    );
    const response = await post(
      env,
      "/wall/profile/password",
      new URLSearchParams(base).toString(),
    );
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/wall/profile?section=password&error=password-invalid");
    const page = await get(env, "/wall/profile?section=password&error=password-invalid");
    expect(await page.text()).toContain("That password is not correct.");
  });
});

// ---------------------------------------------------------------------------
// POST /wall/profile/email/*
// ---------------------------------------------------------------------------

describe("POST /wall/profile/email/* — change with code", () => {
  it("start: invalid email is rejected locally (no backend call)", async () => {
    const { env, calls } = outcomeEnv(() => profileOk());
    const body = new URLSearchParams({
      emailNew: "not-an-email",
      password: "secret-pass-123",
    }).toString();
    const response = await post(env, "/wall/profile/email/start", body);
    expect(response.status).toBe(400);
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
  });

  it("start: 202 renders the inline code form with the pending token", async () => {
    const token = "a".repeat(64);
    const { env } = outcomeEnv(() =>
      Response.json({ ok: true, pendingToken: token }, { status: 202 }),
    );
    const body = new URLSearchParams({
      emailNew: "new-address@synthetic.invalid",
      password: "secret-pass-123",
    }).toString();
    const response = await post(env, "/wall/profile/email/start", body);
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(text).toContain("Enter the 6-digit code");
    expect(text).toContain(`value="${token}"`);
    expect(text).toContain('name="code"');
    expect(text).toContain("It expires 10 minutes after it is sent.");
  });

  it("start: re-auth failure (400 password_invalid) stays on the page with copy", async () => {
    const { env } = outcomeEnv(() =>
      Response.json({ error: "password_invalid" }, { status: 400 }),
    );
    const body = new URLSearchParams({
      emailNew: "new-address@synthetic.invalid",
      password: "wrong-password-123",
    }).toString();
    const response = await post(env, "/wall/profile/email/start", body);
    expect(response.status).toBe(400);
    expect(await response.text()).toContain("That password is not correct.");
  });

  it("start: email_not_configured surfaces the honest unavailable copy", async () => {
    const { env } = outcomeEnv(() =>
      Response.json({ error: "email_not_configured" }, { status: 503 }),
    );
    const body = new URLSearchParams({
      emailNew: "new-address@synthetic.invalid",
      password: "secret-pass-123",
    }).toString();
    const response = await post(env, "/wall/profile/email/start", body);
    expect(response.status).toBe(400);
    expect(await response.text()).toContain("Email delivery is not available right now.");
  });

  it("verify: bad code shape is rejected locally and keeps the code form", async () => {
    const { env, calls } = outcomeEnv(() => profileOk());
    const body = new URLSearchParams({
      emailNew: "new-address@synthetic.invalid",
      pendingToken: "b".repeat(64),
      code: "12ab56",
    }).toString();
    const response = await post(env, "/wall/profile/email/verify", body);
    expect(response.status).toBe(400);
    expect(await response.text()).toContain("That code is not correct or has expired.");
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
  });

  it("verify: correct code answers PRG ?notice=email-updated", async () => {
    const { env, calls } = outcomeEnv(() => Response.json({ ok: true }, { status: 200 }));
    const body = new URLSearchParams({
      emailNew: "new-address@synthetic.invalid",
      pendingToken: "c".repeat(64),
      code: "123456",
    }).toString();
    const response = await post(env, "/wall/profile/email/verify", body);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/wall/profile?section=email&notice=email-updated");
    const forwarded = calls.find((c) => c.method === "POST");
    expect(JSON.parse(forwarded?.body ?? "{}")).toEqual({
      emailNew: "new-address@synthetic.invalid",
      code: "123456",
      pendingToken: "c".repeat(64),
    });
  });

  it("verify: studio 403 (wrong/expired code) re-renders the code form with copy", async () => {
    const { env } = outcomeEnv(() =>
      Response.json({ error: "invalid_input" }, { status: 403 }),
    );
    const body = new URLSearchParams({
      emailNew: "new-address@synthetic.invalid",
      pendingToken: "d".repeat(64),
      code: "000000",
    }).toString();
    const response = await post(env, "/wall/profile/email/verify", body);
    expect(response.status).toBe(400);
    const text = await response.text();
    expect(text).toContain("That code is not correct or has expired.");
    expect(text).toContain('name="code"');
  });

  it("resend: 202 keeps the code form with the resend notice", async () => {
    const { env } = outcomeEnv(() => Response.json({ ok: true }, { status: 202 }));
    const body = new URLSearchParams({
      emailNew: "new-address@synthetic.invalid",
      pendingToken: "e".repeat(64),
      password: "secret-pass-123",
    }).toString();
    const response = await post(env, "/wall/profile/email/resend", body);
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("a new code is on its way");
  });
});

// ---------------------------------------------------------------------------
// POST /wall/profile/delete — 14-day grace
// ---------------------------------------------------------------------------

describe("POST /wall/profile/delete — 14-day grace", () => {
  it("missing confirm is rejected locally with fixed copy (no backend call)", async () => {
    const { env, calls } = outcomeEnv(() => profileOk());
    const body = new URLSearchParams({ password: "secret-pass-123", confirm: "" }).toString();
    const response = await post(env, "/wall/profile/delete", body);
    expect(response.status).toBe(400);
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
  });

  it("valid request forwards {password, confirm} + PRG ?notice=deletion-requested", async () => {
    const { env, calls } = outcomeEnv(() =>
      Response.json({ ok: true, dueAt: "2070-01-10T00:00:00.000Z" }, { status: 200 }),
    );
    const body = new URLSearchParams({
      password: "secret-pass-123",
      confirm: "syn_profile_owner",
    }).toString();
    const response = await post(env, "/wall/profile/delete", body);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/wall/profile?section=delete&notice=deletion-requested");
    const forwarded = calls.find((c) => c.method === "POST");
    expect(JSON.parse(forwarded?.body ?? "{}")).toEqual({
      password: "secret-pass-123",
      confirm: "syn_profile_owner",
    });
  });

  it("wrong re-auth password shows the re-auth copy on the page", async () => {
    const { env } = outcomeEnv(() =>
      Response.json({ error: "password_invalid" }, { status: 400 }),
    );
    const body = new URLSearchParams({
      password: "wrong-password-123",
      confirm: "DELETE",
    }).toString();
    const response = await post(env, "/wall/profile/delete", body);
    expect(response.status).toBe(400);
    expect(await response.text()).toContain("That password is not correct.");
  });

  it("typed confirm mismatch shows the confirm copy on the page", async () => {
    const { env } = outcomeEnv(() =>
      Response.json({ error: "confirm_mismatch" }, { status: 400 }),
    );
    const body = new URLSearchParams({ password: "secret-pass-123", confirm: "nope" }).toString();
    const response = await post(env, "/wall/profile/delete", body);
    expect(response.status).toBe(400);
    expect(await response.text()).toContain("Type your username exactly (or DELETE) to confirm.");
  });

  it("cancel answers PRG ?notice=deletion-cancelled", async () => {
    const { env } = outcomeEnv(() => Response.json({ ok: true }, { status: 200 }));
    const response = await post(env, "/wall/profile/delete/cancel", "");
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/wall/profile?section=delete&notice=deletion-cancelled");
  });
});

// ---------------------------------------------------------------------------
// GET /wall/avatar/:authorId — gated avatar bytes
// ---------------------------------------------------------------------------

describe("GET /wall/avatar/:authorId — gated avatar bytes", () => {
  it("serves the bytes with no-store + noindex", async () => {
    const bytes = webpBytes(48);
    const { env } = makeEnv(
      () =>
        new Response(bytes, { status: 200, headers: { "content-type": "image/webp" } }),
    );
    const response = await get(env, "/wall/avatar/11111111-1111-4111-8111-111111111111");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/webp");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(Array.from(new Uint8Array(await response.arrayBuffer()))).toEqual(Array.from(bytes));
  });

  it("maps the studio's privacy 404 to a plain 404 (never reveals existence)", async () => {
    const { env } = makeEnv(() => Response.json({ error: "not_found" }, { status: 404 }));
    const response = await get(env, "/wall/avatar/11111111-1111-4111-8111-111111111111");
    expect(response.status).toBe(404);
  });

  it("rejects a non-uuid author id locally without a backend call", async () => {
    const { env, calls } = makeEnv(() => new Response("never"));
    const response = await get(env, "/wall/avatar/not-a-uuid");
    expect(response.status).toBe(404);
    expect(calls).toHaveLength(0);
  });
});

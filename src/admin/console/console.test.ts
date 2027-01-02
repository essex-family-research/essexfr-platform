/**
 * Console invariants (contract: console/index.ts exports + honest rendering):
 *  - renderAdminMain emits all six views with honest initial states (em dash
 *    / Unavailable / Loading) — no page-level tab row, no visible field
 *    labels, and NONE of the mockup's sample counts or rows;
 *  - ADMIN_SCRIPT carries the contract endpoints, If-Match and
 *    Idempotency-Key behaviour, and no sample data;
 *  - ADMIN_SCRIPT_HASH is the base64 SHA-256 of ADMIN_SCRIPT, recomputed
 *    here with node:crypto so any script edit without a hash update fails;
 *  - ADMIN_CSS carries the overflow safeguards, the pill alignment class,
 *    the burgundy accent, the contract motion curve and reduced motion.
 */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  ADMIN_CSS,
  ADMIN_SCRIPT,
  ADMIN_SCRIPT_HASH,
  renderAdminMain,
} from "./index";

function sha256Base64(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("base64");
}

const SAMPLE_DATA = [
  "Thomas Robson",
  "Robson",
  "Chelmsford",
  "Gazette",
  "Ogilby",
  "Fylingdales",
  "Langley",
  "Margaret Robinson",
];

describe("renderAdminMain", () => {
  const html = renderAdminMain({ grant: "ADMIN" });

  it("emits all six views without in-page tab nav (Admin links live in the shared sidebar)", () => {
    for (const view of ["overview", "review", "wills", "maps", "blog", "access"]) {
      expect(html).toContain(`id="view-${view}"`);
    }
    expect(html).toContain('id="admRoot"');
    expect(html).toContain('data-grant="ADMIN"');
    // no page-level tab row; the shell renders the sidebar Admin group
    expect(html).not.toContain("adm-tabs");
    expect(html).not.toContain("data-view=");
    expect(html).not.toContain("admTabBadge");
  });

  it("has no visible field labels (names live in placeholders + aria-label)", () => {
    expect(html).not.toMatch(/<label for=/);
    for (const field of html.match(/<(input|select|textarea)[^>]*>/g) ?? []) {
      expect(field).toContain("aria-label=");
    }
  });

  it("gives every control a data-tooltip and an aria-label", () => {
    const tooltips = html.match(/data-tooltip="/g) ?? [];
    expect(tooltips.length).toBeGreaterThanOrEqual(30);
    const buttons = html.match(/<button[^>]*>/g) ?? [];
    for (const btn of buttons) {
      expect(btn).toContain("aria-label=");
      expect(btn).toContain("data-tooltip=");
    }
    const inputs = html.match(/<(input|select|textarea)[^>]*>/g) ?? [];
    for (const field of inputs) {
      expect(field).toContain("aria-label=");
      expect(field).toContain("data-tooltip=");
    }
  });

  it("starts honest: em dash counts, Unavailable labels, Loading lists — no fake data", () => {
    expect(html).toContain('<b class="ov-num">—</b>');
    expect(html).toContain("Unavailable");
    expect(html).toContain("Loading…");
    expect(html).toContain("Muse state unknown");
    for (const sample of SAMPLE_DATA) {
      expect(html).not.toContain(sample);
    }
    // no numeric count baked into the waiting tile before the server speaks
    const waitingTile = html.match(/data-count="waiting"[\s\S]{0,700}/)?.[0] ?? "";
    expect(waitingTile).toContain("—");
    expect(waitingTile).not.toMatch(/>[0-9]+</);
  });

  it("renders switches disabled for Editor plus a read-only notice", () => {
    const editor = renderAdminMain({ grant: "EDITOR" });
    expect(editor).toContain('data-grant="EDITOR"');
    expect(editor).toContain("Editor access is read-only here");
    const switches = editor.match(/class="switch"[^>]*>/g) ?? [];
    expect(switches.length).toBe(3);
    for (const sw of switches) expect(sw).toContain(" disabled");
    expect(html).not.toContain("Editor access is read-only here — ask an Admin");
    const adminSwitches = html.match(/class="switch"[^>]*>/g) ?? [];
    for (const sw of adminSwitches) expect(sw).not.toContain(" disabled");
  });

  it("includes the shared drawer, alertdialog confirm modal and toast chrome", () => {
    expect(html).toContain('id="admDrawer"');
    expect(html).toContain('role="alertdialog"');
    expect(html).toContain('id="admToast"');
    expect(html).toContain('aria-live="polite"');
  });

  it("contains no inline event handlers (CSP: hashed script only)", () => {
    expect(html).not.toMatch(/\son(click|load|error|input|change|submit)=/i);
  });
});

describe("ADMIN_SCRIPT", () => {
  it("calls every contract endpoint the console owns", () => {
    const paths = [
      "/api/admin/overview",
      "/api/admin/activity",
      "/api/admin/muse-activity",
      "/api/admin/auto-publish",
      "/api/admin/review?status=OPEN",
      '"approve" : "reject"',
      "/api/admin/wills",
      "/api/admin/maps",
      "/uploads",
      "/complete",
      "/api/admin/exports/",
      "/api/admin/articles",
      "/publish",
      "/unpublish",
      "/api/admin/access",
      "/api/admin/invites",
      "/api/admin/grants/",
    ];
    for (const p of paths) expect(ADMIN_SCRIPT).toContain(p);
  });

  it("uses If-Match versions and per-attempt Idempotency-Key", () => {
    expect(ADMIN_SCRIPT).toContain('"If-Match"');
    expect(ADMIN_SCRIPT).toContain('"Idempotency-Key"');
    expect(ADMIN_SCRIPT).toContain("function admIfMatch");
    expect(ADMIN_SCRIPT).toContain("function admAttempt");
    expect(ADMIN_SCRIPT).toContain("expectedWorkingVersion");
  });

  it("toasts only after server success and surfaces error codes truthfully", () => {
    expect(ADMIN_SCRIPT).toContain("function admToast");
    expect(ADMIN_SCRIPT).toContain("r.status === 409");
    expect(ADMIN_SCRIPT).toContain("r.status === 413");
    expect(ADMIN_SCRIPT).toContain("r.status === 422");
    expect(ADMIN_SCRIPT).toContain("r.status === 429");
    expect(ADMIN_SCRIPT).toContain("r.status === 503");
    expect(ADMIN_SCRIPT).toContain("202");
    // uncertain decisions are never reported as approved
    expect(ADMIN_SCRIPT).toContain("Uncertain — no confirmed result");
    expect(ADMIN_SCRIPT).toContain("not approved or rejected");
  });

  it("has no script-breaking or sample content", () => {
    expect(ADMIN_SCRIPT).not.toContain("</script");
    expect(ADMIN_SCRIPT).not.toContain("${");
    for (const sample of SAMPLE_DATA) expect(ADMIN_SCRIPT).not.toContain(sample);
    expect(ADMIN_SCRIPT).not.toMatch(/\beval\(/);
    expect(ADMIN_SCRIPT).not.toContain("localStorage");
  });
});

describe("auto-publish switches (grant-gated, honest state)", () => {
  it("re-enables for ADMIN after BOTH a successful and a failed PUT, never for Editor", () => {
    // The inverted `!== "EDITOR"` (bricked for ADMIN) must not come back:
    const expectCount = (needle: string, times: number) =>
      expect(ADMIN_SCRIPT.split(needle).length - 1, needle).toBe(times);
    expect(ADMIN_SCRIPT).not.toContain("disabled = admGrant !== \"EDITOR\"");
    // one re-enable in the PUT settle callback, one enforced by admSyncSwitches
    expectCount("disabled = admGrant !== \"ADMIN\"", 2);
    // the settle callback covers success AND failure (both branches call sync)
    const settle = ADMIN_SCRIPT.slice(
      ADMIN_SCRIPT.indexOf("}).then(function (r) {"),
      ADMIN_SCRIPT.indexOf("/* ===== Review queue ===== */"),
    );
    expect(settle).toContain("disabled = admGrant !== \"ADMIN\"");
    expect(settle).toContain("admSyncSwitches();");
    expect(settle).toContain("var nextPol = r.ok ? (r.data || r.raw) : null");
    expect(settle).toContain("if (r.ok && nextPol");
    expect(settle).toContain("admFail(r)");
  });

  it("enforces aria-checked + disabled inside admSyncSwitches (unknown state = mixed + disabled)", () => {
    const sync = ADMIN_SCRIPT.slice(
      ADMIN_SCRIPT.indexOf("function admSyncSwitches"),
      ADMIN_SCRIPT.indexOf("async function admLoadOverview"),
    );
    expect(sync).toContain('setAttribute("aria-checked", "mixed")');
    expect(sync).toContain("sws[i].disabled = true");
    expect(sync).toContain("sws[i].disabled = admGrant !== \"ADMIN\"");
    expect(sync).toContain('admPolicy[key] === true ? "true" : "false"');
  });
});

describe("review progress (truthful totals)", () => {
  it("stores nextCursor/hasMore and renders \"N of M+ done\" while more pages exist", () => {
    expect(ADMIN_SCRIPT).toContain("admReview.nextCursor = r.nextCursor || null");
    expect(ADMIN_SCRIPT).toContain("admReview.hasMore = !!r.nextCursor");
    expect(ADMIN_SCRIPT).toContain('(admReview.hasMore ? "+" : "") + " done"');
    // decisions only bump `done`; the "+" survives because hasMore is load-only
    expect(ADMIN_SCRIPT).toContain("admReview.done += 1");
    expect(ADMIN_SCRIPT).toContain("admReviewProgress();");
  });

  it("never paints a 100% bar while hasMore is true (capped at 99)", () => {
    const progress = ADMIN_SCRIPT.slice(
      ADMIN_SCRIPT.indexOf("function admReviewProgress"),
      ADMIN_SCRIPT.indexOf("function admReviewSyncShell"),
    );
    expect(progress).toContain("if (admReview.hasMore && pct > 99) pct = 99");
    // the cap only applies while pages remain — a finished queue can reach 100%
    expect(progress).toContain('style.width = pct + "%"');
  });
});

describe("overview performance", () => {
  it("parallelizes the five independent overview API reads and guards Muse polling", () => {
    expect(ADMIN_SCRIPT).toContain("async function admLoadOverview() {");
    expect(ADMIN_SCRIPT).toContain("var overviewResults = await Promise.all([");
    expect(ADMIN_SCRIPT).toContain('admGet("/api/admin/overview")');
    expect(ADMIN_SCRIPT).toContain('admGet("/api/admin/muse-activity")');
    expect(ADMIN_SCRIPT).toContain('admGet("/api/admin/auto-publish")');
    expect(ADMIN_SCRIPT).toContain('admGet("/api/admin/activity?limit=10")');
    expect(ADMIN_SCRIPT).toContain('admGet("/api/admin/review?status=OPEN&limit=20")');
    expect(ADMIN_SCRIPT).toContain("var admMuseLoading = false;");
    expect(ADMIN_SCRIPT).toContain("if (admMuseLoading) return;");
  });
});

describe("ADMIN_SCRIPT_HASH", () => {
  it("pins ADMIN_SCRIPT_HASH to the base64 SHA-256 of ADMIN_SCRIPT", () => {
    expect(sha256Base64(ADMIN_SCRIPT)).toBe(ADMIN_SCRIPT_HASH);
  });
});

describe("ADMIN_CSS", () => {
  it("carries overflow safeguards, pill alignment, palette and motion rules", () => {
    expect(ADMIN_CSS).toContain("overflow-x: hidden");
    expect(ADMIN_CSS).toContain("overflow-x: clip");
    expect(ADMIN_CSS).toContain("minmax(0,1fr)");
    expect(ADMIN_CSS).toContain("min-width: 0");
    expect(ADMIN_CSS).toContain(".pill-align");
    expect(ADMIN_CSS).toContain("#8b071c");
    expect(ADMIN_CSS).toContain("#fbfbfd");
    expect(ADMIN_CSS).toContain("#f5f5f7");
    expect(ADMIN_CSS).toContain("cubic-bezier(.22,1,.36,1)");
    expect(ADMIN_CSS).toContain("prefers-reduced-motion");
    expect(ADMIN_CSS).toContain("data-tooltip");
    // tooltips show on hover, keyboard focus and focus-within (mockup parity)
    expect(ADMIN_CSS).toContain("[data-tooltip]:focus-within::after");
    // field tooltips anchor to the .field wrapper (::after does not paint on
    // replaced input/select/textarea elements)
    expect(ADMIN_CSS).toContain(".adm .field[data-tooltip]::after");
    // fixed app-shell: page/sidebar do not scroll; only list regions scroll.
    // Menubar v11: the frame fills the viewport BELOW the fixed 52px bar
    // (body carries the bar offset), so 100dvh would overflow by one bar.
    expect(ADMIN_CSS).toContain(
      "body.admin-page .dash-frame { height: calc(100dvh - 52px - env(safe-area-inset-top, 0px))",
    );
    expect(ADMIN_CSS).toContain("body.admin-page .adm .view.on");
    for (const region of ["#willsRows", "#mapsRows", "#blogRows", "#reviewList", "#attnList", "#actList", "#admPeople"]) {
      expect(ADMIN_CSS).toContain(region);
    }
    expect(ADMIN_CSS).toContain("overflow-y: auto; overscroll-behavior: contain;");
    expect(ADMIN_CSS).toContain("max-width: min(230px, 78vw)");
  });
});

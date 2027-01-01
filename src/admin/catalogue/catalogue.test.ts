/**
 * Catalogue lane invariants: Wills/Maps sections render honest loading
 * states with full tooltip/aria coverage and zero sample rows; the script
 * covers every frozen collections contract operation (list/search/filter,
 * create/PATCH with If-Match, publish/unpublish/delete, staged upload with
 * sha256 + 25 MiB guard, CSV/JSON exports) without inline handlers.
 */
import { describe, expect, it } from "vitest";
import { css, html, script } from "./index";

describe("catalogue html", () => {
  it("renders the wills and maps views with search, status chips and controls", () => {
    expect(html).toContain('id="view-wills"');
    expect(html).toContain('id="view-maps"');
    expect(html).toContain('data-chips="wills"');
    expect(html).toContain('data-chips="maps"');
    for (const status of ["ALL", "PUBLISHED", "DRAFT", "NEEDS_REVIEW"]) {
      expect(html).toContain(`data-status="${status}"`);
    }
    expect(html).toContain('data-add="will"');
    expect(html).toContain('data-add="map"');
    expect(html).toContain('data-export="csv"');
    expect(html).toContain('data-export="json"');
  });

  it("starts honest: loading state, hidden empty state, no sample rows", () => {
    expect(html).toContain("Loading…");
    expect(html).toContain('id="willsEmpty" hidden');
    expect(html).toContain('id="mapsEmpty" hidden');
    expect(html).not.toContain("Thomas Robson");
    expect(html).not.toContain("Chelmsford");
    expect(html).not.toMatch(/data-count="/);
  });

  it("gives every control a tooltip and aria-label without inline handlers", () => {
    const buttons = html.match(/<button[^>]*>/g) ?? [];
    expect(buttons.length).toBeGreaterThanOrEqual(10);
    for (const btn of buttons) {
      expect(btn).toContain("aria-label=");
      expect(btn).toContain("data-tooltip=");
    }
    const inputs = html.match(/<(input|select|textarea)[^>]*>/g) ?? [];
    for (const field of inputs) {
      expect(field).toContain("aria-label=");
      expect(field).toContain("data-tooltip=");
    }
    expect(html).not.toMatch(/\son(click|load|change|input)=/i);
  });
});

describe("catalogue script", () => {
  it("covers the frozen collections contract paths", () => {
    for (const p of [
      "/api/admin/wills",
      "/api/admin/maps",
      "?limit=20&status=",
      "&q=",
      "&cursor=",
      "/publish",
      "/unpublish",
      "/uploads",
      "/uploads/",
      "/content",
      "/complete",
      "/api/admin/exports/",
      "?format=",
    ]) {
      expect(script).toContain(p);
    }
  });

  it("guards mutations with If-Match and per-attempt Idempotency-Key", () => {
    expect(script).toContain("ifMatch:");
    expect(script).toContain("attempt: attempt");
    expect(script).toContain("admAttempt()");
    expect(script).toContain('"DELETE"');
    expect(script).toContain("reason");
  });

  it("implements the staged upload with client size check and sha256", () => {
    expect(script).toContain("crypto.subtle.digest");
    expect(script).toContain('"SHA-256"');
    expect(script).toContain("25 * 1024 * 1024");
    expect(script).toContain("sha256: sha");
    expect(script).toContain("image/jpeg");
    expect(script).toContain("JPG, PNG, PDF and DOCX");
    expect(script).toContain("Save the draft first");
  });

  it("supports drag/drop and pending uploads in Add so upload works for new records too", () => {
    expect(script).toContain("admCatPickFile");
    expect(script).toContain("dragover");
    expect(script).toContain("dataTransfer");
    expect(script).toContain("admCatDrawer.pending");
    expect(script).toContain("Ready to upload:");
    // file input is never hard-disabled in Add; pending file uploads after save
    expect(script).not.toContain("file.disabled = true");
    expect(script).toContain("admCatUpload(hadPending, true)");
  });

  it("renders field names as placeholders/aria-labels, never visible labels", () => {
    expect(script).not.toContain('<label for="admF_');
    for (const f of ["surname", "firstName", "occupation", "yearProved", "parish", "county", "archive", "reference", "about"]) {
      expect(script).toContain(f);
    }
    expect(script).toContain("placeholder");
    // tooltip text sits on the .field wrapper so browsers paint it above the
    // input/select/textarea on hover/focus
    expect(script).toContain('class="field" data-tooltip="');
  });

  it("exposes the exact WillFields and MapFields sets plus downloadRights", () => {
    for (const f of ["surname", "firstName", "occupation", "yearProved", "parish", "county", "archive", "reference", "about"]) {
      expect(script).toContain(`"${f}"`);
    }
    for (const f of ["title", "date", "place", "collection", "rights"]) {
      expect(script).toContain(`"${f}"`);
    }
    expect(script).toContain("MEMBERS_DOWNLOAD");
    expect(script).toContain("VIEW_ONLY");
    expect(script).toContain("PRIVATE");
    expect(script).toContain("downloadRights");
  });

  it("uses confirm modal for destructive steps and never sample data", () => {
    expect(script).toContain("admConfirm");
    expect(script).toContain("requireReason: true");
    expect(script).toContain("Unavailable");
    for (const s of ["Thomas Robson", "Chelmsford", "Ogilby"]) {
      expect(script).not.toContain(s);
    }
    expect(script).not.toContain("</script");
    expect(script).not.toContain("${");
  });
});

describe("catalogue css", () => {
  it("keeps export/upload controls overflow-safe and compact on mobile", () => {
    expect(css).toContain("export-btns");
    expect(css).toContain("min-width: 0");
    expect(css).toContain("max-width: 760px");
  });
});

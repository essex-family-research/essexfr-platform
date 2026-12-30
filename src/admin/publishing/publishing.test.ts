/**
 * Publishing lane invariants: Blog section renders honestly; the script
 * implements the six-field working-copy lifecycle (PATCH workingVersion,
 * publish with expectedWorkingVersion + publicVersion If-Match, 422
 * checklist surfaced truthfully, unpublish/delete with reason + confirm)
 * and NEVER exposes a body-editing control.
 */
import { describe, expect, it } from "vitest";
import { css, html, script } from "./index";

describe("publishing html", () => {
  it("renders the blog view with search and three status chips, no add button", () => {
    expect(html).toContain('id="view-blog"');
    expect(html).toContain('data-chips="blog"');
    expect(html).toContain('data-status="ALL"');
    expect(html).toContain('data-status="PUBLISHED"');
    expect(html).toContain('data-status="UNPUBLISHED"');
    expect(html).not.toContain('data-add=');
  });

  it("starts honest with tooltips and aria-labels on every control", () => {
    expect(html).toContain("Loading…");
    expect(html).toContain('id="blogEmpty" hidden');
    expect(html).not.toContain("London Gazette");
    for (const btn of html.match(/<button[^>]*>/g) ?? []) {
      expect(btn).toContain("aria-label=");
      expect(btn).toContain("data-tooltip=");
    }
    for (const field of html.match(/<(input|select|textarea)[^>]*>/g) ?? []) {
      expect(field).toContain("aria-label=");
      expect(field).toContain("data-tooltip=");
    }
    expect(html).not.toMatch(/\son(click|input|change)=/i);
  });
});

describe("publishing script", () => {
  it("covers the frozen article contract endpoints", () => {
    for (const p of [
      "/api/admin/articles",
      "&status=",
      "&q=",
      "/publish",
      "/unpublish",
      '"DELETE"',
    ]) {
      expect(script).toContain(p);
    }
    expect(script).toContain("ifMatch: rec.workingVersion");
    expect(script).toContain("ifMatch: working.publicVersion");
    expect(script).toContain("ifMatch: rec.publicVersion");
    expect(script).toContain("expectedWorkingVersion");
    expect(script).toContain("attempt: admAttempt()");
  });

  it("implements exactly the six metadata fields and the summary checklist", () => {
    for (const f of ["title", "summary", "categoryId", "featured", "thumbnail1MediaId", "thumbnail2MediaId"]) {
      expect(script).toContain(f);
    }
    expect(script).not.toContain("bodyEdit");
    expect(script).toContain("40 to 300");
    expect(script).toContain("pub.status === 422");
    expect(script).toContain("pub.details");
    expect(script).toContain("Publish blocked");
    expect(script).toContain("requireReason: true");
    expect(script).toContain("reason: answer.reason");
  });

  it("shows pending live edits from DTO fields only", () => {
    expect(script).toContain("workingVersion > rec.publicVersion");
    expect(script).toContain("copy is ahead of the live version");
  });

  it("keeps string hygiene: no sample data, no script-breakers", () => {
    for (const s of ["Gazette", "Probate records", "Chelmsford"]) {
      expect(script).not.toContain(s);
    }
    expect(script).not.toContain("</script");
    expect(script).not.toContain("${");
    expect(script).not.toMatch(/\beval\(/);
  });
});

describe("publishing css", () => {
  it("ships the pending-note, counter and overflow-safe thumb grid", () => {
    expect(css).toContain("adm-pending");
    expect(css).toContain("adm-counter");
    expect(css).toContain("minmax(0,1fr)");
  });
});

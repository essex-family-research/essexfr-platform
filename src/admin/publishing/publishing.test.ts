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

  it("renders the article title and a summary excerpt in each list row", () => {
    expect(script).toContain('String(rec.title || "Untitled article")');
    expect(script).toContain("if (rec.summary) parts.push(String(rec.summary).slice(0, 140))");
  });

  it("keeps string hygiene: no sample data, no script-breakers", () => {
    for (const s of ["Gazette", "Probate records", "Chelmsford"]) {
      expect(script).not.toContain(s);
    }
    expect(script).not.toContain("</script");
    expect(script).not.toContain("${");
    expect(script).not.toMatch(/\beval\(/);
  });

  it("renders blog field names in placeholders, never visible labels", () => {
    expect(script).not.toContain('<label for="admBF_');
    expect(script).toContain("placeholder");
    expect(script).toContain('class="field" data-tooltip="');
  });
});

// NOTE: the vitest environment has no DOM harness (no jsdom/happy-dom is
// installed), so these are the strongest source-level assertions available;
// the coordinator's Playwright pass exercises the drawer end-to-end.
describe("blog drawer version freshness and truthfulness (source-level)", () => {
  const save = () =>
    script.slice(script.indexOf("async function admBlogSave"), script.indexOf("async function admBlogToggle"));

  it("merges the PATCHed record into the drawer so a retry never sends stale versions", () => {
    expect(save()).toContain("admBlogDrawer.rec = Object.assign({}, admBlogDrawer.rec, working)");
    expect(save()).toContain("admBlogState.records[working.id] = Object.assign({}, admBlogState.records[working.id] || {}, working)");
    // the merge happens BEFORE the publish attempt, so a publish failure
    // still leaves the drawer carrying the fresh working/public versions
    const mergeIdx = save().indexOf("admBlogDrawer.rec = Object.assign({}, admBlogDrawer.rec, working)");
    const publishIdx = save().indexOf('admSend("POST", "/api/admin/articles/" + working.id + "/publish"');
    expect(mergeIdx).toBeGreaterThan(-1);
    expect(publishIdx).toBeGreaterThan(mergeIdx);
  });

  it("merges publish data (publicVersion/status) into drawer + list", () => {
    const body = save();
    expect(body).toContain("admBlogDrawer.rec = Object.assign({}, admBlogDrawer.rec, pub.data)");
    expect(body).toContain("admBlogState.records[pub.data.id]");
    expect(body).toContain("if (pub.data)");
  });

  it("guards a null drawer record before any PATCH, toast or close (no false success)", () => {
    const body = save();
    const guard = body.indexOf("There is no article open");
    const patch = body.indexOf('admSend("PATCH"');
    const successToast = body.indexOf('admToast("Article updated."');
    const close = body.indexOf("admCloseDrawer()");
    expect(guard).toBeGreaterThan(-1);
    expect(patch).toBeGreaterThan(guard);
    expect(successToast).toBeGreaterThan(guard);
    expect(close).toBeGreaterThan(guard);
    // the footer routes BOTH buttons through admBlogSave instead of silently
    // returning when the record is null
    const footer = script.slice(
      script.indexOf('getElementById("admDrawerFoot").addEventListener'),
      script.indexOf("admCloseHooks.push"),
    );
    expect(footer).toContain("admBlogSave(false)");
    expect(footer).toContain("admBlogSave(true)");
    expect(footer).not.toContain("!admBlogDrawer.rec");
  });

  it("consumes a save 409 currentVersion into drawer + cache, then asks for review (no silent overwrite)", () => {
    const body = save();
    // guard: only a positive-integer details.currentVersion is consumed
    expect(body).toContain("patched.status === 409");
    expect(body).toContain("typeof patched.details.currentVersion === \"number\"");
    expect(body).toContain("patched.details.currentVersion > 0");
    // consume: drawer workingVersion + list cache record + list refresh
    expect(body).toContain("workingVersion: patched.details.currentVersion");
    expect(body).toContain("admBlogState.records[rec.id]");
    // the drawer explains the conflict and RETURNS before any success
    // toast or close — the user reviews, then saves again
    expect(body).toContain("changed elsewhere");
    expect(body).toContain("close and reopen it to review the latest version");
    expect(body).toContain("save again to overwrite it with your edits");
    const conflictIdx = body.indexOf("changed elsewhere");
    const successIdx = body.indexOf('admToast("Article updated."');
    expect(conflictIdx).toBeGreaterThan(-1);
    expect(successIdx).toBeGreaterThan(conflictIdx);
    expect(body.slice(conflictIdx, successIdx)).toContain("return;");
  });

  it("consumes a publish 409 currentVersion into publicVersion in drawer + cache and refreshes", () => {
    const body = save();
    expect(body).toContain("pub.status === 409");
    expect(body).toContain("typeof pub.details.currentVersion === \"number\"");
    expect(body).toContain("pub.details.currentVersion > 0");
    expect(body).toContain("publicVersion: pub.details.currentVersion");
    expect(body).toContain("admBlogState.records[working.id]");
    // the failure path still refreshes the list (truthful re-render)
    const conflictIdx = body.indexOf("pub.status === 409");
    const refreshIdx = body.indexOf("admBlogLoad(false)", conflictIdx);
    expect(conflictIdx).toBeGreaterThan(-1);
    expect(refreshIdx).toBeGreaterThan(conflictIdx);
  });
});

describe("publishing css", () => {
  it("ships the pending-note, counter and overflow-safe thumb grid", () => {
    expect(css).toContain("adm-pending");
    expect(css).toContain("adm-counter");
    expect(css).toContain("minmax(0,1fr)");
  });
});

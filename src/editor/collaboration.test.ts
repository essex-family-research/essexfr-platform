import { describe, expect, it } from "vitest";
import {
  COLLABORATION_CSS,
  COLLABORATION_SCRIPT,
  collaborationDialogsHtml,
  collaborationPanelCard,
} from "./collaboration";
import { EDITOR_SCRIPT } from "./editor-script";

const DIALOG_IDS = [
  "ed-dlg-comments",
  "ed-dlg-changes",
  "ed-dlg-versions",
  "ed-dlg-compare",
];

describe("collaboration markup", () => {
  const html = collaborationDialogsHtml();

  it("renders the four real dialogs with labels and an error slot each", () => {
    for (const id of DIALOG_IDS) {
      expect(html).toContain(`class="ed-dlg ed-collab-dlg" id="${id}"`);
      expect(html).toContain(`aria-labelledby="${id}-h"`);
      expect(html).toContain(`id="${id}-error" role="alert" hidden`);
      expect(html).toContain(`id="${id}-h"`);
    }
  });

  it("carries every static collaboration control as a real data-act button", () => {
    for (const act of [
      "comment-add",
      "comment-reply-submit",
      "comment-reply-cancel",
      "suggest-replace",
      "suggest-delete",
      "suggest-insert",
      "version-save",
      "compare-run",
      "dlg-close",
    ]) {
      expect(html, `missing ${act}`).toContain(`data-act="${act}"`);
    }
    expect(html).not.toContain("data-soon");
    expect(html).not.toContain("aria-disabled");
  });

  it("labels the containers the script fills from the API", () => {
    for (const id of [
      "ed-comment-list",
      "ed-comment-body",
      "ed-comment-anchor",
      "ed-comment-reply-form",
      "ed-comment-reply-body",
      "ed-suggest-blocks",
      "ed-suggest-text",
      "ed-suggestion-list",
      "ed-version-label",
      "ed-version-list",
      "ed-version-view",
      "ed-compare-a",
      "ed-compare-b",
      "ed-compare-result",
    ]) {
      expect(html).toContain(`id="${id}"`);
    }
  });

  it("renders the Review panel card with live count slots and working triggers", () => {
    const card = collaborationPanelCard();
    expect(card).toContain('id="ed-card-collaboration"');
    expect(card).toContain('id="ed-collab-comment-count"');
    expect(card).toContain('id="ed-collab-suggestion-count"');
    expect(card).toContain('data-act="comments"');
    expect(card).toContain('data-act="accept-changes"');
  });
});

describe("collaboration script hygiene (same envelope as EDITOR_SCRIPT)", () => {
  it("ships no backslash, backtick or template placeholder, and parses", () => {
    expect(COLLABORATION_SCRIPT).not.toContain(String.fromCharCode(92));
    expect(COLLABORATION_SCRIPT).not.toContain(String.fromCharCode(96));
    expect(COLLABORATION_SCRIPT).not.toContain("${");
    expect(() => new Function(COLLABORATION_SCRIPT)).not.toThrow();
  });

  it("avoids every forbidden DOM/network/storage sink", () => {
    for (const token of [
      "innerHTML",
      "outerHTML",
      "insertAdjacentHTML",
      "document.write",
      "eval",
      "Function(",
      "XMLHttpRequest",
      "WebSocket",
      "sendBeacon",
      "localStorage",
      "sessionStorage",
      "document.cookie",
      "console.",
      "location.hash",
      "hashchange",
      "</script>",
      "unsafe-inline",
      "dangerouslySetInnerHTML",
    ]) {
      expect(COLLABORATION_SCRIPT, token).not.toContain(token);
    }
  });

  it("is embedded once in EDITOR_SCRIPT and uses only same-origin relative endpoints", () => {
    expect(EDITOR_SCRIPT).toContain(COLLABORATION_SCRIPT.trim().slice(0, 80));
    for (const path of [
      '"/comments"',
      '"/suggestions"',
      '"/versions"',
      '"/compare?a="',
      '"/resolve"',
      '"/accept"',
      '"/reject"',
      '"/restore"',
      "If-Match",
    ]) {
      expect(COLLABORATION_SCRIPT).toContain(path);
    }
    expect(COLLABORATION_SCRIPT).not.toMatch(/https?:\/\/[a-z]/i);
  });

  it("never sends an unsupported key to the suggestion endpoint", () => {
    // The backend rejects unknown keys; collabAnchorFor must return exactly
    // {kind, blockIndex, start, end, originalText, proposedText}.
    expect(COLLABORATION_SCRIPT).not.toContain("selectionUsed");
    expect(COLLABORATION_SCRIPT).toContain("originalText:");
    expect(COLLABORATION_SCRIPT).toContain("proposedText:");
  });

  it("guards accept/restore behind author-only capability flags", () => {
    expect(COLLABORATION_SCRIPT).toContain("collabSuggestCaps.canEdit");
    expect(COLLABORATION_SCRIPT).toContain("collabVersionsCaps.canEdit");
    expect(COLLABORATION_SCRIPT).toContain("Only the article's author can accept changes.");
    expect(COLLABORATION_SCRIPT).toContain("Only the article's author can restore versions.");
  });
});

describe("collaboration CSS", () => {
  it("scopes every selector under .ed-root", () => {
    const rules = COLLABORATION_CSS.match(/[^{}]+\{/g) ?? [];
    expect(rules.length).toBeGreaterThan(20);
    for (const raw of rules) {
      const prelude = raw
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\{$/, "")
        .trim();
      if (!prelude || prelude.startsWith("@media")) continue;
      for (const selector of prelude.split(",")) {
        expect(selector.trim(), raw).toMatch(/^\.ed-root\b/);
      }
    }
  });

  it("styles suggestion/comment markers, diffs and touch targets", () => {
    for (const token of [
      ".ed-root .ed-has-suggestion",
      ".ed-root .ed-has-comment",
      ".ed-root .ed-diff-added",
      ".ed-root .ed-diff-removed",
      ".ed-root .ed-collab-action",
      ".ed-root[data-suggesting=\"true\"]",
    ]) {
      expect(COLLABORATION_CSS).toContain(token);
    }
  });
});

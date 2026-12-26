// Community Rules verbatim text, parser and dialog renderer
// (OpenSpec signup-three-steps SIGNUP-R3).

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  COMMUNITY_RULES_NORMALISED_SHA256,
  COMMUNITY_RULES_TEXT,
  COMMUNITY_RULES_TITLE,
  COMMUNITY_RULES_UPDATED,
  parseCommunityRules,
  renderCommunityRulesContent,
  renderCommunityRulesDialog,
  type CommunityRulesDoc,
} from "./community-rules";

function normalise(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function plainTextOf(doc: CommunityRulesDoc): string {
  const parts: string[] = [doc.title, doc.updated, doc.intro];
  for (const section of doc.sections) {
    parts.push(section.headingText);
    for (const block of section.blocks) {
      if (block.kind === "p") {
        parts.push(block.text);
      } else if (block.kind === "ul") {
        for (const item of block.items) parts.push(`- ${item}`);
      } else {
        for (const item of block.items) parts.push(item);
      }
    }
  }
  return parts.join("\n");
}

function htmlToText(html: string): string {
  return html
    .replace(/<svg[\s\S]*?<\/svg>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'");
}

describe("COMMUNITY_RULES_TEXT — verbatim copy", () => {
  it("pins the normalised SHA-256 of the verbatim text", () => {
    const hash = createHash("sha256").update(normalise(COMMUNITY_RULES_TEXT), "utf8").digest("hex");
    expect(hash).toBe(COMMUNITY_RULES_NORMALISED_SHA256);
    expect(COMMUNITY_RULES_NORMALISED_SHA256).toBe(
      "8a5767a2d9f80c19ac779f07d22d2397f2e43f6b229036d1905b357f38b1ef3f",
    );
  });

  it("has the exact title and updated line", () => {
    expect(COMMUNITY_RULES_TITLE).toBe("Community Rules");
    expect(COMMUNITY_RULES_UPDATED).toBe("Last updated: Dec 26, 2026");
    const lines = COMMUNITY_RULES_TEXT.split(/\r?\n/);
    expect(lines[0]).toBe("Community Rules");
    expect(lines[1]).toBe("Last updated: Dec 26, 2026");
    expect(lines[2]).toMatch(/^Essex Family Research is a free research platform operated by DANDENONG, LLLP\./);
  });
});

describe("parseCommunityRules", () => {
  const doc = parseCommunityRules(COMMUNITY_RULES_TEXT);

  it("parses title, updated line, intro and all 11 sections in order", () => {
    expect(doc.title).toBe("Community Rules");
    expect(doc.updated).toBe("Last updated: Dec 26, 2026");
    expect(doc.intro).toContain("These rules apply to everything members post");
    expect(doc.sections).toHaveLength(11);
    expect(doc.sections.map((section) => section.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(doc.sections.map((section) => section.headingText)).toEqual([
      "1. Post your own research",
      "2. Credit is required, but credit is not permission",
      "3. What must not be posted",
      "4. Declare the source of every file",
      "5. Respect living people",
      "6. Keep it suitable for researchers of all ages",
      "7. No selling or advertising",
      "8. Be accurate and be civil",
      "9. Your content and Archive Materials",
      "10. Reporting and takedown",
      "11. Enforcement",
    ]);
  });

  it("preserves every list with the source's item count and kind", () => {
    const lists = doc.sections.flatMap((section) =>
      section.blocks.filter((block) => block.kind !== "p").map((block) => ({
        section: section.number,
        kind: block.kind,
        count: block.items.length,
      })),
    );
    expect(lists).toEqual([
      { section: 2, kind: "ul", count: 3 },
      { section: 3, kind: "ul", count: 5 },
      { section: 8, kind: "ul", count: 7 },
      { section: 11, kind: "ol", count: 3 },
    ]);
  });

  it("reconstructs the source text exactly after whitespace normalisation (no dropped words)", () => {
    expect(normalise(plainTextOf(doc))).toBe(normalise(COMMUNITY_RULES_TEXT));
  });

  it("fails loudly on drifted text instead of dropping content", () => {
    expect(() => parseCommunityRules("Wrong title\nLast updated: Dec 26, 2026\n")).toThrow();
    expect(() => parseCommunityRules("Community Rules\nLast updated: Dec 26, 2026\nNo sections")).toThrow(
      /11 sections/,
    );
    const skipped = COMMUNITY_RULES_TEXT.replace("2. Credit is required", "3. Credit is required");
    expect(() => parseCommunityRules(skipped)).toThrow(/out of order/);
  });
});

describe("renderCommunityRulesDialog", () => {
  const html = renderCommunityRulesDialog();
  const doc = parseCommunityRules(COMMUNITY_RULES_TEXT);

  it("renders a native dialog labelled by its title with a top-right close button", () => {
    expect(html).toContain('<dialog class="rules-dialog" id="community-rules" aria-labelledby="community-rules-title" data-rules-dialog>');
    expect(html).toContain('<h2 class="rules-dialog-title" id="community-rules-title">Community Rules</h2>');
    expect(html).toContain('class="rules-dialog-close" type="button" data-rules-close aria-label="Close Community Rules"');
    expect(html).toContain('<div class="rules-dialog-body" tabindex="0" data-rules-body>');
    // close button is a non-submitting button (the dialog lives inside the form)
    expect(html).not.toContain('type="submit"');
  });

  it("renders all 11 headings and the lists as real ul/ol elements", () => {
    for (const section of doc.sections) {
      expect(html).toContain(`>${section.headingText}</h3>`);
    }
    expect((html.match(/<ul class="rules-list/g) ?? []).length).toBe(3);
    expect((html.match(/<ol class="rules-list/g) ?? []).length).toBe(1);
    expect((html.match(/<li>/g) ?? []).length).toBe(18);
  });

  it("shows the full verbatim text (normalised textContent equals the source)", () => {
    const visible = normalise(htmlToText(html));
    expect(visible).toBe(normalise(COMMUNITY_RULES_TEXT));
    expect(visible).toContain("Last updated: Dec 26, 2026");
    for (let n = 1; n <= 11; n += 1) {
      expect(visible).toContain(`${n}. `);
    }
  });

  it("escapes any HTML-special characters from a hypothetical source text", () => {
    const hostile = COMMUNITY_RULES_TEXT.replace(
      "Post your own research:",
      "<img src=x onerror=alert(1)> Post your own research:",
    );
    const rendered = renderCommunityRulesContent(parseCommunityRules(hostile));
    expect(rendered).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(rendered).not.toContain("<img src=x");
  });
});

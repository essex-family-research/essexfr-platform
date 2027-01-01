import { describe, expect, it } from "vitest";
import { parseImageCaption, renderMarkdown } from "./markdown";

describe("safe markdown renderer — XSS corpus", () => {
  const xss = [
    "<script>alert(1)</script>",
    "<img src=x onerror=alert(1)>",
    "<svg onload=alert(1)>",
    "<iframe src=\"javascript:alert(1)\"></iframe>",
    "<a href=\"javascript:alert(1)\">x</a>",
    "<div onclick=alert(1)>x</div>",
    "[click](javascript:alert(1))",
    "[click](JaVaScRiPt:alert(1))",
    "[click](data:text/html,<script>alert(1)</script>)",
    "![img](javascript:alert(1))",
    "![img](data:image/svg+xml,<svg onload=alert(1)>)",
    "<https://example.org/x>",
    "<scr<script>ipt>alert(1)</scr</script>ipt>",
    "\"><script>alert(1)</script>",
    "`<script>alert(1)</script>`",
  ];

  for (const payload of xss) {
    it(`emits no executable markup for: ${payload.slice(0, 40)}`, () => {
      const html = renderMarkdown(payload);
      expect(html).not.toMatch(/<script/i);
      expect(html).not.toMatch(/<img[^>]*\sonerror/i);
      expect(html).not.toMatch(/<svg/i);
      expect(html).not.toMatch(/<iframe/i);
      expect(html).not.toMatch(/<[a-z][^>]*\son\w+\s*=/i);
      expect(html).not.toMatch(/href="javascript:/i);
      expect(html).not.toMatch(/src="javascript:/i);
      expect(html).not.toMatch(/href="data:/i);
      expect(html).not.toMatch(/src="data:/i);
    });
  }

  it("escapes raw HTML as text", () => {
    expect(renderMarkdown("Hello <b>world</b> & <script>x</script>")).toBe(
      "<p>Hello &lt;b&gt;world&lt;/b&gt; &amp; &lt;script&gt;x&lt;/script&gt;</p>",
    );
  });

  it("rejects links with credentials or non-http schemes, keeping text", () => {
    expect(renderMarkdown("[a](https://user:pass@example.org/x)")).toBe("<p>a</p>");
    expect(renderMarkdown("[a](ftp://example.org/x)")).toBe("<p>a</p>");
    expect(renderMarkdown("[a](/relative/path)")).toBe("<p>a</p>");
  });
});

describe("safe markdown renderer — features", () => {
  it("renders headings (h2-h4), paragraphs, bold, italic, code", () => {
    const html = renderMarkdown("# Title\n\nA **bold** and *em* and `code` paragraph.\n\n## Sub\n\n### Sub-sub");
    expect(html).toContain("<h2>Title</h2>");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("<em>em</em>");
    expect(html).toContain("<code>code</code>");
    expect(html).toContain("<h3>Sub</h3>");
    expect(html).toContain("<h4>Sub-sub</h4>");
  });

  it("renders safe http(s) links with rel=noopener noreferrer", () => {
    const html = renderMarkdown("[Record](https://example.org/record?x=1&y=2)");
    expect(html).toContain('<a href="https://example.org/record?x=1&amp;y=2" rel="noopener noreferrer">Record</a>');
  });

  it("does not render external image hosts (CSP img-src 'self' parity); degrades to alt text", () => {
    const html = renderMarkdown("![Cover](https://example.org/cover.png)");
    expect(html).not.toContain("<img");
    expect(html).toBe("<p>Cover</p>");
  });

  it("allows internal /media/<uuid> image targets", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const html = renderMarkdown(`![Media](/media/${id})`);
    expect(html).toContain(`<img src="/media/${id}" alt="Media"`);
  });

  it("renders lists, blockquotes and fenced code blocks", () => {
    const html = renderMarkdown("- one\n- two\n\n1. first\n2. second\n\n> quoted text\n\n```\nconst x = 1 < 2;\n```");
    expect(html).toContain("<ul><li>one</li><li>two</li></ul>");
    expect(html).toContain("<ol><li>first</li><li>second</li></ol>");
    expect(html).toContain("<blockquote><p>quoted text</p></blockquote>");
    expect(html).toContain("<pre><code>const x = 1 &lt; 2;</code></pre>");
  });

  it("does not emit divider lines (design system rule)", () => {
    expect(renderMarkdown("above\n\n---\n\nbelow")).not.toContain("<hr");
  });
});

describe("blog mode — figures, terms, references (2026-12-27 polish)", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const caption =
    "*Chelmsford Cathedral from the east — the cathedral church in Chelmsford. Photo: Christopher Hilton, CC BY-SA 2.0, via Wikimedia Commons (https://commons.wikimedia.org/wiki/File:Chelmsford%5FCathedral%2C%5Ffrom%5Fthe%5Feat%5F-%5Fgeograph.org.uk%5F-%5F5664940.jpg)*";

  it("turns an image + caption pair into a figure: alternating side, title-only overlay, no visible caption", () => {
    const md = `Intro paragraph.

![Chelmsford Cathedral from the east](/media/${id})

${caption}

Closing paragraph.`;
    const html = renderMarkdown(md, { figures: true });
    expect(html).toContain('<figure class="fig fig--left">');
    expect(html).toContain('<button type="button" class="fig-btn" aria-expanded="false"');
    expect(html).toContain(`src="/media/${id}"`);
    expect(html).toContain('<span class="fig-title" aria-hidden="true">Chelmsford Cathedral from the east</span>');
    // Popover below the image with kicker/title/description/Source link.
    expect(html).toContain('class="fig-kicker">IMAGE DETAILS<');
    expect(html).toContain('<span class="fig-h">Chelmsford Cathedral from the east</span>');
    expect(html).toContain('<span class="fig-d">the cathedral church in Chelmsford.</span>');
    expect(html).toContain('Source: <a href="https://commons.wikimedia.org/wiki/File:');
    expect(html).toContain("Christopher Hilton, CC BY-SA 2.0, via Wikimedia Commons");
    // The italic caption no longer renders as visible paragraph text.
    expect(html).not.toContain("<p><em>Chelmsford Cathedral");
    // Second figure flips to the right.
    const second = renderMarkdown(
      `![Chelmsford Cathedral from the east](/media/${id})\n\n${caption}\n\n![Again](/media/${id})\n\n${caption}`,
      { figures: true },
    );
    expect(second).toContain('class="fig fig--left"');
    expect(second).toContain('class="fig fig--right"');
    expect(second).toContain('id="fig-pop-1"');
    expect(second).toContain('id="fig-pop-2"');
  });

  it("uses a wide editorial figure when too little prose follows for a useful float", () => {
    const short = renderMarkdown(`## A section\n\n![Chelmsford Cathedral from the east](/media/${id})\n\n${caption}\n\nA short note.`, {
      figures: true,
      adaptiveFigureLayout: true,
    });
    expect(short).toContain('class="fig fig--wide"');

    const wrapped = renderMarkdown(`![Chelmsford Cathedral from the east](/media/${id})\n\n${caption}\n\n${Array.from({ length: 60 }, () => "Prose").join(" ")}`, {
      figures: true,
      adaptiveFigureLayout: true,
    });
    expect(wrapped).toContain('class="fig fig--left"');
  });

  it("fixes the article-01 from_the_eat source-URL typo inside the parsed caption", () => {
    const html = renderMarkdown(`![Chelmsford Cathedral from the east](/media/${id})\n\n${caption}`, {
      figures: true,
    });
    expect(html).not.toContain("the%5Feat");
    expect(html).toContain("from%5Fthe%5Feast");
  });

  it("parses captions without a description (title only) and rejects malformed ones", () => {
    const simple =
      "*Colchester Castle, Colchester. Photo: Peter Broster, CC BY 2.0, via Wikimedia Commons (https://commons.wikimedia.org/wiki/File:X.jpg)*";
    const parsed = parseImageCaption(simple.slice(1, -1));
    expect(parsed).not.toBeNull();
    expect(parsed?.title).toBe("Colchester Castle, Colchester");
    expect(parsed?.description).toBe("");
    expect(parsed?.author).toBe("Peter Broster");
    expect(parsed?.licence).toBe("CC BY 2.0");
    expect(parseImageCaption("just an italic line")).toBeNull();
    expect(parseImageCaption("*no credit format*")).toBeNull();
  });

  it("without the figures option the caption stays the old paragraph pair (legacy byte-parity)", () => {
    const md = `![Chelmsford Cathedral from the east](/media/${id})\n\n${caption}`;
    const html = renderMarkdown(md);
    expect(html).not.toContain("<figure");
    expect(html).toContain("<p><em>Chelmsford Cathedral");
  });

  it("tags only the FIRST body occurrence of a term — never headings, captions or end matter", () => {
    const md = `## probate in the heading

The probate of a will, then probate again in the same line.

More prose without it.

## Independent supporting sources

1. A source mentioning probate. https://example.org/x`;
    const html = renderMarkdown(md, {
      autolink: true,
      normalizeHeadings: true,
      terms: [
        {
          id: "probate",
          variants: ["probate"],
          kicker: "TERM",
          title: "probate",
          explanation: "The legal proving of a will.",
          sourceUrl: "https://example.org/guide",
        },
      ],
    });
    const triggers = html.match(/class="tm-btn"/g) ?? [];
    expect(triggers).toHaveLength(1);
    // Heading level normalised: lowest heading was `##` → h2.
    expect(html).toContain("<h2>probate in the heading</h2>");
    expect(html).toContain('<h2>Independent supporting sources</h2>');
    // The one trigger is in the body paragraph, with full popover markup.
    expect(html).toContain('class="tm-kicker">TERM<');
    expect(html).toContain('<span class="tm-h">probate</span>');
    expect(html).toContain('<span class="tm-d">The legal proving of a will.</span>');
    expect(html).toContain('href="https://example.org/guide" rel="noopener noreferrer">Read more →</a>');
    // End matter occurrence never tagged.
    const endMatter = html.slice(html.indexOf("Independent supporting"));
    expect(endMatter).not.toContain('class="tm-btn"');
  });

  it("QA round 2: endMatterStyle adds the references kicker + compact serif heading, opt-in only", () => {
    const md = "Body text.\n\n## Editorial verification notes\n\n1. A source. https://example.org/x";
    const on = renderMarkdown(md, { autolink: true, normalizeHeadings: true, endMatterStyle: true });
    expect(on).toContain('<span class="ref-kicker" aria-hidden="true">References</span>');
    expect(on).toContain('<h2 class="ref-h">Editorial verification notes</h2>');
    // Same document without the flag keeps the plain heading (Wall / old tests).
    const off = renderMarkdown(md, { autolink: true, normalizeHeadings: true });
    expect(off).not.toContain("ref-kicker");
    expect(off).not.toContain('class="ref-h"');
    expect(off).toContain("<h2>Editorial verification notes</h2>");
    // Legacy path (no options at all) stays untouched.
    const legacy = renderMarkdown(md);
    expect(legacy).not.toContain("ref-");
    expect(legacy).toContain("<h3>Editorial verification notes</h3>");
  });

  it("skips terms that do not occur (verbatim, boundary-checked) instead of forcing a match", () => {
    const html = renderMarkdown("Nothing relevant here at all.", {
      terms: [
        {
          id: "colchester",
          variants: ["Colchester"],
          kicker: "PLACE",
          title: "Colchester",
          explanation: "A town.",
          sourceUrl: "https://example.org/guide",
        },
      ],
    });
    expect(html).not.toContain('class="tm-btn"');
    // Boundary: "Colchestershire" must not trigger the "Colchester" term.
    const bounded = renderMarkdown("Visitors from Colchestershire came.", {
      terms: [
        {
          id: "colchester",
          variants: ["Colchester"],
          kicker: "PLACE",
          title: "Colchester",
          explanation: "A town.",
          sourceUrl: "https://example.org/guide",
        },
      ],
    });
    expect(bounded).not.toContain('class="tm-btn"');
  });

  it("thumbnails a chosen article figure with its small credit in the popover", () => {
    const md = `Prose about probate first.

![Chelmsford Cathedral from the east](/media/${id})

${caption}`;
    const html = renderMarkdown(md, {
      figures: true,
      terms: [
        {
          id: "probate",
          variants: ["probate"],
          kicker: "TERM",
          title: "probate",
          explanation: "The legal proving of a will.",
          sourceUrl: "https://example.org/guide",
          thumbIndex: 0,
        },
      ],
    });
    expect(html).toContain('<span class="tm-thumb"><img src="/media/');
    expect(html).toContain("Photo: Christopher Hilton, CC BY-SA 2.0</span>");
  });

  it("autolinks bare reference URLs and marks [n] as a burgundy sup (blog mode only)", () => {
    const md = "Claim [1] supported.\n\n1. The National Archives. https://www.nationalarchives.gov.uk/help-with-your-research/research-guides/wills/";
    const on = renderMarkdown(md, { autolink: true, normalizeHeadings: true });
    expect(on).toContain('<sup class="refn">[1]</sup>');
    expect(on).toContain('<a href="https://www.nationalarchives.gov.uk/help-with-your-research/research-guides/wills/" rel="noopener noreferrer">https://www.nationalarchives.gov.uk');
    const off = renderMarkdown(md);
    expect(off).toContain("[1] supported");
    expect(off).not.toContain("<sup");
    expect(off).not.toContain('<a href="https://www.nationalarchives');
  });

  it("normalises heading levels only when asked (legacy/wall output unchanged)", () => {
    const md = "## First\n\n### Second";
    expect(renderMarkdown(md)).toContain("<h3>First</h3>");
    expect(renderMarkdown(md, { normalizeHeadings: true })).toContain("<h2>First</h2>");
    expect(renderMarkdown(md, { normalizeHeadings: true })).toContain("<h3>Second</h3>");
    // Mixed documents starting at `#` keep the original mapping.
    expect(renderMarkdown("# Title\n\n## Sub", { normalizeHeadings: true })).toContain("<h2>Title</h2>");
  });

  it("never lets terms or autolinks corrupt tags, hrefs or code (XSS parity in blog mode)", () => {
    const hostile = renderMarkdown(
      "See [x](https://example.org/settlement-in-url) and `settlement` code.",
      {
        autolink: true,
        terms: [
          {
            id: "settlement",
            variants: ["settlement"],
            kicker: "TERM",
            title: "settlement",
            explanation: "A parish.",
            sourceUrl: "https://example.org/guide",
          },
        ],
      },
    );
    // The URL inside the href must stay intact; only bare text gets tagged.
    expect(hostile).toContain('<a href="https://example.org/settlement-in-url"');
    expect(hostile).not.toMatch(/href="[^"]*class="tm-btn"/);
    // Code spans stay code — no button inside <code>.
    expect(hostile).toContain("<code>settlement</code>");
    expect(hostile).not.toContain("<code><button");
  });
});

describe("Phase 4 safe formatting extensions", () => {
  it("renders inline style tokens with closed token allowlists and escaped text", () => {
    const md =
      "A {{efr|m=u,s;ff=georgia;fs=20;c=burgundy;hl=yellow|styled & <b>safe</b>}} run.";
    const html = renderMarkdown(md);
    expect(html).toContain(
      '<span style="font-family:Georgia, &#39;Times New Roman&#39;, serif;font-size:20px;color:#7a1f2b;background-color:#fff3a3"><u><s>styled &amp; &lt;b&gt;safe&lt;/b&gt;</s></u></span>',
    );
    expect(html).not.toContain("<b>");
  });

  it("supports subscript/superscript tokens and emphasis/link wrappers outside them", () => {
    const md = "**{{efr|m=sub|H}}**~2~ and [{{efr|m=sup|note}}](https://example.org/x)";
    const html = renderMarkdown(md);
    expect(html).toContain("<strong><sub>H</sub></strong>");
    expect(html).toContain('<a href="https://example.org/x" rel="noopener noreferrer"><sup>note</sup></a>');
  });

  it("unescapes marker delimiters and ignores unknown attrs/values without raw HTML", () => {
    const md = "{{efr|m=u;c=evil;ff=comic;fs=999;hl=url(x)|a \\{brace\\} \\\\ b}}";
    const html = renderMarkdown(md);
    expect(html).toContain("<u>a {brace} \\ b</u>");
    expect(html).not.toContain("evil");
    expect(html).not.toContain("comic");
    expect(html).not.toContain("999");
    expect(html).not.toContain("<script");
  });

  it("renders paragraph, heading, quote and list block markers as inline styles", () => {
    const md = [
      "{{efr:b|a=center;i=2;lh=1.5}}Centred paragraph",
      "",
      "## {{efr:b|a=right}}Right heading",
      "",
      "> {{efr:b|a=justify;lh=2}}Quoted line",
      "",
      "- {{efr:b|i=1}}First item",
      "- Second item",
      "",
      "1. {{efr:b|a=center}}One",
      "2. Two",
    ].join("\n");
    const html = renderMarkdown(md);
    expect(html).toContain('<p style="text-align:center;margin-left:48px;line-height:1.5">Centred paragraph</p>');
    expect(html).toContain('<h3 style="text-align:right">Right heading</h3>');
    expect(html).toContain('<blockquote style="text-align:justify;line-height:2"><p>Quoted line</p></blockquote>');
    expect(html).toContain('<ul style="margin-left:24px"><li>First item</li><li>Second item</li></ul>');
    expect(html).toContain('<ol style="text-align:center"><li>One</li><li>Two</li></ol>');
  });

  it("ignores invalid block attrs, strips the marker, and keeps raw HTML escaped", () => {
    const md = "{{efr:b|a=evil;i=9;lh=9}}<script>x</script> & text";
    const html = renderMarkdown(md);
    expect(html).toBe("<p>&lt;script&gt;x&lt;/script&gt; &amp; text</p>");
  });
});

describe("Phase 4 renderer hardening", () => {
  it("parses malformed markers linearly (no ReDoS backtracking)", () => {
    const start = Date.now();
    const hostile = "{{efr|x|" + "\\".repeat(40) + "a".repeat(2000);
    const html = renderMarkdown(hostile);
    expect(Date.now() - start).toBeLessThan(500);
    expect(html).toContain("{{efr|x|");
    expect(html).not.toContain("<span");
  });

  it("rejects prototype-inherited attribute values", () => {
    const html = renderMarkdown("{{efr|ff=constructor;c=toString;hl=__proto__|x}}");
    expect(html).toBe("<p>x</p>");
    expect(html).not.toContain("function");
    expect(html).not.toContain("object Object");
  });

  it("never injects rendered formatting HTML into an image alt attribute", () => {
    const html = renderMarkdown(
      "![{{efr|ff=georgia|alt}}](/media/00000000-0000-4000-8000-000000000001)",
    );
    expect(html).toContain('alt="alt"');
    expect(html).not.toContain('alt="<span');
  });

  it("keeps formatting when the run text contains backticks", () => {
    const html = renderMarkdown("{{efr|m=u|use `x` code}}");
    expect(html).toContain("<u>use `x` code</u>");
    expect(html).not.toContain("{{efr");
  });

  it("keeps a literal marker inside a code span escaped as code", () => {
    const html = renderMarkdown("`{{efr|m=u|x}}`");
    expect(html).toContain("<code>{{efr|m=u|x}}</code>");
  });
});

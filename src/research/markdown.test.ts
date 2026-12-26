import { describe, expect, it } from "vitest";
import { renderMarkdown } from "./markdown";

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

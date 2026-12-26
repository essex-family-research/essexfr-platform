import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  designCss,
  escapeHtml,
  renderArticleCard,
  renderBreadcrumb,
  renderButton,
  renderCategoryChip,
} from "./components";

describe("components", () => {
  it("renders a card with a single title link and one chip", () => {
    const html = renderArticleCard({
      category: "Sample category",
      categoryHref: "#components",
      title: "Sample title",
      href: "#sample-card-1",
      excerpt: "Sample excerpt",
      metaLabel: "Sample placeholder — not a real article",
    });
    expect(html.match(/<h3 class="card-title"><a /g)?.length ?? 0).toBe(1);
    expect(html.match(/class="chip"/g)?.length ?? 0).toBe(1);
    expect(html).toContain('href="#sample-card-1"');
    expect(html).toContain("Sample placeholder — not a real article");
  });

  it("renders chips as plain pill links", () => {
    const html = renderCategoryChip({ label: "Sample chip", href: "#states" });
    expect(html).toBe('<a class="chip" href="#states">Sample chip</a>');
  });

  it("renders button variants and disabled state", () => {
    const primary = renderButton({ label: "Go", href: "#x", variant: "primary" });
    expect(primary).toContain("btn btn--primary");
    expect(primary).not.toContain("aria-disabled");

    const secondary = renderButton({ label: "Go", href: "#x", variant: "secondary" });
    expect(secondary).toContain("btn btn--secondary");

    const disabled = renderButton({
      label: "Go",
      href: "#x",
      variant: "primary",
      disabled: true,
    });
    expect(disabled).toContain("is-disabled");
    expect(disabled).toContain('aria-disabled="true"');
    expect(disabled).toContain('tabindex="-1"');
  });

  it("renders the breadcrumb with a chevron separator and aria-current", () => {
    const html = renderBreadcrumb([
      { label: "Home", href: "https://essexfr.org/" },
      { label: "Blog", href: "https://essexfr.org/blog" },
      { label: "Sample article" },
    ]);
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain('<span aria-current="page">Sample article</span>');
    expect(html).toContain("&rsaquo;");
    expect(html).toContain('href="https://essexfr.org/blog"');
  });

  it("escapes HTML metacharacters", () => {
    expect(escapeHtml(`<a href="x">&'`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;&amp;&apos;",
    );
  });
});

describe("stylesheet rules", () => {
  const css = designCss();

  function ruleBlocks(styles: string): Array<{ selector: string; body: string }> {
    const blocks: Array<{ selector: string; body: string }> = [];
    const pattern = /([^{}]+)\{([^{}]*)\}/g;
    let match = pattern.exec(styles);
    while (match !== null) {
      blocks.push({ selector: match[1].trim(), body: match[2] });
      match = pattern.exec(styles);
    }
    return blocks;
  }

  it("uses border only on the secondary button (never as a divider)", () => {
    const offenders: string[] = [];
    for (const block of ruleBlocks(css)) {
      for (const line of block.body.split(";")) {
        if (/^\s*border(?:-(?:top|right|bottom|left|width|style|color))?\s*:/.test(line + ";")) {
          const allowed =
            block.selector.includes("btn--secondary") ||
            block.selector.includes("focus");
          if (!allowed) offenders.push(`${block.selector} { ${line.trim()} }`);
        }
      }
    }
    expect(offenders).toEqual([]);
    expect(css).toContain("border: 2px solid var(--colors-accent)");
  });

  it("carries no Phase 1 chrome selectors (shell owns pill nav/footer/menu)", () => {
    expect(css).not.toContain(".menubar");
    expect(css).not.toContain(".mobile-menu");
    expect(css).not.toContain(".site-footer");
    expect(css).not.toContain(".footer-");
    expect(css).not.toContain("menubar-account");
  });

  it("shows both focus indicators on burgundy fills (outer accent outline + inner white ring)", () => {
    const global = ruleBlocks(css).find((block) => block.selector === ":focus-visible");
    expect(global?.body).toContain("outline: 2px solid var(--colors-accent)");

    const fills = ruleBlocks(css).find((block) =>
      block.selector.includes(".btn--primary:focus-visible"),
    );
    expect(fills?.selector).toContain(".skip-link:focus-visible");
    // Inner white ring drawn inside the fill.
    expect(fills?.body).toContain("box-shadow: inset 0 0 0 2px var(--colors-on-accent)");
    // The global outer outline must survive: no outline override here.
    expect(fills?.body).not.toMatch(/outline(?:-offset)?\s*:/);
  });

  it("keeps a visible outer accent outline on the card title focus surface", () => {
    const anchor = ruleBlocks(css).find(
      (block) => block.selector.trimEnd().endsWith(".card-title a:focus-visible"),
    );
    // outline:none on the inline anchor is only legal with the ::after replacement.
    expect(anchor?.body).toContain("outline: none");

    const surface = ruleBlocks(css).find((block) =>
      block.selector.includes(".card-title a:focus-visible::after"),
    );
    expect(surface?.body).toContain("outline: 2px solid var(--colors-accent)");
    expect(surface?.body).toContain("outline-offset: 3px");
  });

  it("disables transitions under prefers-reduced-motion", () => {
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("transition-duration: 0.01ms !important");
  });
});

describe("colour literal hygiene", () => {
  it("has no hex colours in the components or render sources", () => {
    for (const file of ["components", "render"]) {
      const source = readFileSync(`src/design/${file}.ts`, "utf8");
      expect(source).not.toMatch(/#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/);
    }
  });
});

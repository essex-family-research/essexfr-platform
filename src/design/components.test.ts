import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  designCss,
  escapeHtml,
  FOOTER_ABOUT_LINKS,
  FOOTER_EXPLORE_LINKS,
  FOOTER_NOTE,
  FOOTER_SOURCES_TEXT,
  NAV_ITEMS,
  renderArticleCard,
  renderBreadcrumb,
  renderButton,
  renderCategoryChip,
  renderFooter,
  renderMenubar,
} from "./components";

describe("navigation", () => {
  it("uses the exact seven absolute essexfr.org URLs", () => {
    expect(NAV_ITEMS.map((item) => item.href)).toEqual([
      "https://essexfr.org/maps",
      "https://essexfr.org/wills",
      "https://essexfr.org/learning/",
      "https://essexfr.org/mysteries/",
      "https://essexfr.org/blog",
      "https://essexfr.org/search",
      "https://essexfr.org/account",
    ]);
  });

  it("keeps every nav and footer href absolute on essexfr.org", () => {
    const items = [...NAV_ITEMS, ...FOOTER_EXPLORE_LINKS, ...FOOTER_ABOUT_LINKS];
    for (const item of items) {
      expect(item.href).toMatch(/^https:\/\/essexfr\.org\//);
    }
  });

  it("renders the menubar with burger aria state", () => {
    const html = renderMenubar({ current: "Blog" });
    expect(html).toContain('class="menubar"');
    expect(html).toContain('data-menu-button');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-controls="mobile-menu"');
    expect(html).toContain('aria-label="Open menu"');
    expect(html).toContain('id="mobile-menu"');
    expect(html).toContain('aria-current="page"');
    for (const item of NAV_ITEMS) {
      expect(html).toContain(`href="${item.href}"`);
    }
  });
});

describe("footer", () => {
  const html = renderFooter();

  it("renders the exact static footer links", () => {
    for (const item of [...FOOTER_EXPLORE_LINKS, ...FOOTER_ABOUT_LINKS]) {
      expect(html).toContain(`>${item.label}</a>`);
      expect(html).toContain(`href="${item.href}"`);
    }
    expect(FOOTER_EXPLORE_LINKS.map((i) => i.label)).toEqual([
      "Parish maps",
      "Historic wills",
      "Learning guides",
      "Unsolved mysteries",
    ]);
    expect(FOOTER_ABOUT_LINKS.map((i) => i.label)).toEqual([
      "Our family story",
      "Blog",
      "Contact us",
      "Create free account",
    ]);
  });

  it("renders the exact static sources text and note", () => {
    expect(html).toContain(FOOTER_SOURCES_TEXT);
    expect(html).toContain(FOOTER_NOTE);
  });

  it("drops the invented /sources link and note", () => {
    expect(html).not.toContain("/sources");
    expect(html).not.toContain("family history research site");
  });
});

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

  it("uses border only on the secondary button and account pill (never as a divider)", () => {
    const offenders: string[] = [];
    for (const block of ruleBlocks(css)) {
      for (const line of block.body.split(";")) {
        if (/^\s*border(?:-(?:top|right|bottom|left|width|style|color))?\s*:/.test(line + ";")) {
          const allowed =
            block.selector.includes("btn--secondary") ||
            block.selector.includes("menubar-account") ||
            block.selector.includes("focus");
          if (!allowed) offenders.push(`${block.selector} { ${line.trim()} }`);
        }
      }
    }
    expect(offenders).toEqual([]);
    expect(css).toContain("border: 2px solid var(--colors-accent)");
    expect(css).toContain("border: 1px solid color-mix(in srgb, var(--colors-accent) 45%, transparent)");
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
      (block) => block.selector.includes(".card-title a:focus-visible") && !block.selector.includes("::after"),
    );
    // outline:none on the inline anchor is only legal with the ::after replacement.
    expect(anchor?.body).toContain("outline: none");

    const surface = ruleBlocks(css).find((block) =>
      block.selector.includes(".card-title a:focus-visible::after"),
    );
    expect(surface?.body).toContain("outline: 2px solid var(--colors-accent)");
    expect(surface?.body).toContain("outline-offset: 3px");
  });

  it("keeps the mobile panel opaque and out of the tab order when closed", () => {
    expect(css).toContain("visibility: hidden");
    expect(css).toContain("visibility: visible");
    expect(css).toContain("background: var(--colors-menu-bg)");
  });

  it("disables transitions under prefers-reduced-motion", () => {
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("transition-duration: 0.01ms !important");
  });
});

describe("colour literal hygiene", () => {
  it("has no hex colours in components, render, or menu sources", () => {
    for (const file of ["components", "render", "menu"]) {
      const source = readFileSync(`src/design/${file}.ts`, "utf8");
      expect(source).not.toMatch(/#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/);
    }
  });
});

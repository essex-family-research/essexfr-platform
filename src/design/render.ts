/**
 * Showcase page for the editorial design system.
 *
 * Every piece of content on this page is explicitly sample/placeholder
 * copy: no invented people, articles, dates or statistics. Controls link
 * to in-page sample anchors whose labels match their targets.
 */

import {
  escapeAttr,
  escapeHtml,
  renderArticleCard,
  renderBreadcrumb,
  renderButton,
  renderCategoryChip,
} from "./components";
import { legacyDesignCss, renderLegacyDocument } from "../shell/legacy";
import { renderDropdownMenu } from "../shell/overlays";
import { renderShellPage, type ShellMode } from "../shell/shell";
import { formatTokenValue, tokens } from "./tokens";

const META_LABEL = "Sample placeholder — not a real article";

interface TokenLeaf {
  name: string;
  value: string;
}

function flattenTokenGroup(prefix: string, value: unknown, out: TokenLeaf[]): void {
  if (typeof value === "string" || typeof value === "number") {
    out.push({ name: prefix, value: formatTokenValue(value) });
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      flattenTokenGroup(prefix.length > 0 ? `${prefix}.${key}` : key, child, out);
    }
  }
}

function renderSwatch(leaf: TokenLeaf, chipValue?: string): string {
  const chip =
    chipValue !== undefined
      ? `<div class="swatch-chip" style="background-color: ${escapeAttr(chipValue)}"></div>`
      : "";
  return `<div class="swatch">
      ${chip}
      <p class="swatch-name">${escapeHtml(leaf.name)}</p>
      <p class="swatch-value">${escapeHtml(leaf.value)}</p>
    </div>`;
}

function renderTokenGroup(groupName: string, groupValue: unknown, isColor: boolean): string {
  const leaves: TokenLeaf[] = [];
  flattenTokenGroup("", groupValue, leaves);
  const swatches = leaves
    .map((leaf) => renderSwatch(leaf, isColor ? leaf.value : undefined))
    .join("");
  return `<div class="token-group">
      <h3 class="token-group-title">${escapeHtml(groupName)}</h3>
      <div class="swatch-grid">${swatches}</div>
    </div>`;
}

function renderTokensSection(): string {
  const groups = (Object.keys(tokens) as Array<keyof typeof tokens>)
    .map((key) => renderTokenGroup(key, tokens[key], key === "colors"))
    .join("");
  return `<section class="page-section section--bg" id="tokens">
    <div class="wrap">
      <div class="section-head">
        <h2>Sample tokens</h2>
        <p class="section-intro">Sample placeholder overview of the design tokens. Every name and value below is rendered from the tokens object; the colour chips show each colour while the text sits on the section band for contrast.</p>
      </div>
      ${groups}
    </div>
  </section>`;
}

interface TypeSample {
  role: "h1" | "h2" | "h3" | "sub" | "small" | "kicker";
  sample: string;
}

const TYPE_SAMPLES: readonly TypeSample[] = [
  { role: "h1", sample: "Sample placeholder heading one" },
  { role: "h2", sample: "Sample placeholder heading two" },
  { role: "h3", sample: "Sample placeholder heading three" },
  {
    role: "sub",
    sample:
      "Sample placeholder sub copy at the sub type size. This sentence exists only to show the editorial type scale; it describes no real research.",
  },
  { role: "small", sample: "Sample placeholder small copy for meta lines and captions." },
  { role: "kicker", sample: "Sample kicker" },
];

function renderTypographySection(): string {
  const rows = TYPE_SAMPLES.map((item) => `<div class="type-row">
        <p class="type-label">${escapeHtml(item.role)}</p>
        <p class="type-sample--${escapeAttr(item.role)}">${escapeHtml(item.sample)}</p>
        <p class="type-value">${escapeHtml(tokens.type[item.role])}</p>
      </div>`).join("");

  return `<section class="page-section section--tile">
    <div class="wrap">
      <div class="section-head">
        <h2>Sample typography</h2>
        <p class="section-intro">Sample placeholder text set at each type-scale role, with the clamp value used for that role.</p>
      </div>
      ${rows}
    </div>
  </section>`;
}

function renderHeroSection(): string {
  return `<section class="page-section section--bg">
    <div class="wrap hero-inner">
      <p class="kicker">Design system preview</p>
      <h1>Essex Family Research design system</h1>
      <p class="hero-sub">Sample placeholder content only. Every heading, card and control on this page stands in for real pages so the editorial design system can be reviewed — no real articles, records, people or dates appear here.</p>
      <div class="hero-actions">
        ${renderButton({ label: "View components", href: "#components", variant: "primary" })}
        ${renderButton({ label: "View tokens", href: "#tokens", variant: "secondary" })}
      </div>
    </div>
  </section>`;
}

function renderBreadcrumbSection(): string {
  return `<section class="page-section section--tile">
    <div class="wrap">
      <div class="section-head">
        <h2>Sample breadcrumb</h2>
        <p class="section-intro">Sample placeholder breadcrumb trail. The labels show the expected pattern; the last crumb stands in for a real article page and is not real content.</p>
      </div>
      ${renderBreadcrumb([
        { label: "Home", href: "https://essexfr.org/" },
        { label: "Blog", href: "https://essexfr.org/blog" },
        { label: "Sample article" },
      ])}
    </div>
  </section>`;
}

function renderCardsSection(): string {
  const cards = [1, 2, 3]
    .map((n) =>
      renderArticleCard({
        category: "Sample category",
        categoryHref: "#components",
        title: `Sample placeholder article title (sample ${n === 1 ? "one" : n === 2 ? "two" : "three"})`,
        href: `#sample-card-${n}`,
        excerpt:
          n === 1
            ? "Sample placeholder excerpt. This stands in for an article summary; no real records, people or dates are described here."
            : n === 2
              ? "Sample placeholder excerpt showing how longer summary copy wraps inside the card at the body type size."
              : "Sample placeholder excerpt demonstrating the card shape before the sample meta line.",
        metaLabel: META_LABEL,
      }),
    )
    .join("");

  const notes = [1, 2, 3]
    .map(
      (n) =>
        `<p class="sample-note" id="sample-card-${n}">Sample note ${n}: link target for card ${n}. Cards point at these in-page sample notes instead of real articles.</p>`,
    )
    .join("");

  return `<section class="page-section section--cream" id="components">
    <div class="wrap">
      <div class="section-head">
        <h2>Sample article cards</h2>
        <p class="section-intro">Sample placeholder cards. Titles link to in-page sample notes below the grid, so the whole card is clickable without pretending real articles exist.</p>
      </div>
      <div class="card-grid">${cards}</div>
      <div class="sample-notes">${notes}</div>
    </div>
  </section>`;
}

function renderStatesSection(): string {
  const buttons = [
    renderButton({ label: "Sample primary button", href: "#states", variant: "primary" }),
    renderButton({ label: "Sample secondary button", href: "#states", variant: "secondary" }),
    renderButton({
      label: "Sample disabled primary button",
      href: "#states",
      variant: "primary",
      disabled: true,
    }),
    renderButton({
      label: "Sample disabled secondary button",
      href: "#states",
      variant: "secondary",
      disabled: true,
    }),
  ].join("");

  const chips = [
    renderCategoryChip({ label: "Sample category chip", href: "#states" }),
    renderCategoryChip({ label: "Sample chip", href: "#states" }),
  ].join("");

  return `<section class="page-section section--surface" id="states">
    <div class="wrap">
      <div class="section-head">
        <h2>Sample buttons and chips</h2>
        <p class="section-intro">Sample placeholder controls in every state the system defines. Labels describe the control; the links point back to this sample section.</p>
      </div>
      <p class="state-label">Buttons</p>
      <div class="state-row">${buttons}</div>
      <p class="state-label">Chips</p>
      <div class="state-row">${chips}</div>
    </div>
  </section>`;
}

/**
 * Sample overlay components: user-triggered toasts (the shell script only
 * reacts to clicks on these buttons; nothing fires on page load) and the
 * generic dropdown menu with sample in-page destinations.
 */
function renderOverlaySamplesSection(): string {
  return `<section class="page-section section--surface" id="overlays">
    <div class="wrap">
      <div class="section-head">
        <h2>Sample toast and menu</h2>
        <p class="section-intro">Sample placeholder overlay components. The buttons below show a sample toast in the page's live region when activated, and the menu opens sample in-page links; nothing here fires on its own and nothing targets real content.</p>
      </div>
      <div class="state-row">
        <button type="button" class="btn btn--primary" data-toast-demo="success" data-toast-title="Sample toast shown" data-toast-body="Sample placeholder message. No real alert or account event.">Show sample toast</button>
        <button type="button" class="btn btn--secondary" data-toast-demo="error" data-toast-title="Sample error toast" data-toast-body="Sample placeholder error message. Nothing failed.">Show sample error toast</button>
      </div>
      ${renderDropdownMenu({
        id: "sample",
        label: "Sample menu",
        items: [
          { label: "Sample section: components", href: "#components" },
          { label: "Sample section: states", href: "#states" },
          { label: "Sample section: tokens", href: "#tokens" },
        ],
      })}
    </div>
  </section>`;
}

/** Head lines for the byte-exact Phase 1 (legacy mode) showcase. */
const PHASE1_HEAD_HTML =
  '<meta name="robots" content="noindex, nofollow">\n<title>Design system preview — Essex Family Research</title>\n<meta name="description" content="Sample placeholder preview of the Essex Family Research editorial design system. All copy is placeholder text; no real articles, records, people or dates.">';

/** Showcase description shared by the legacy head and the v50 shell. */
const SHOWCASE_DESCRIPTION =
  "Sample placeholder preview of the Essex Family Research editorial design system. All copy is placeholder text; no real articles, records, people or dates.";

/** The Phase 1 <main> body: hero + breadcrumb + cards + states + tokens + typography. */
function phase1Main(): string {
  return `${renderHeroSection()}
${renderBreadcrumbSection()}
${renderCardsSection()}
${renderStatesSection()}
${renderTokensSection()}
${renderTypographySection()}`;
}

/** Full HTML page showcasing the design system (v50 shell; legacy = Phase 1 bytes). */
export function renderShowcasePage(mode: ShellMode = "v50"): string {
  if (mode === "legacy") {
    return renderLegacyDocument({
      headHtml: PHASE1_HEAD_HTML,
      css: legacyDesignCss(),
      menubarCurrent: "Blog",
      main: phase1Main(),
    });
  }
  const main = `${renderHeroSection()}
${renderBreadcrumbSection()}
${renderCardsSection()}
${renderStatesSection()}
${renderOverlaySamplesSection()}
${renderTokensSection()}
${renderTypographySection()}`;
  return renderShellPage({
    title: "Design system preview",
    description: SHOWCASE_DESCRIPTION,
    context: "public",
    active: "home",
    currentPath: "/design-system",
    main,
  });
}


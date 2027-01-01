/**
 * Component renderers and the full component/section stylesheet.
 *
 * Rules enforced here:
 * - Burgundy (`var(--colors-accent)`) is the sole accent.
 * - No border or divider lines anywhere except the secondary button
 *   outline and focus outlines; sections are separated by flat
 *   low-saturation background bands only. The v50 shell chrome (pill
 *   nav, sidebar, footer, overlays) styles live in src/shell.
 * - One radius/shadow vocabulary, one section-padding token.
 * - Headings, card titles and brand text are sans (static homepage).
 *   Serif is reserved for article-body and popover contexts only.
 * - No colour literals in this file: only `var(--...)` references.
 */

import { rootCss } from "./tokens";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function escapeAttr(value: string): string {
  return escapeHtml(value);
}

export interface ButtonOptions {
  label: string;
  href: string;
  variant: "primary" | "secondary";
  disabled?: boolean;
}

export function renderButton(options: ButtonOptions): string {
  const classes = ["btn", `btn--${options.variant}`];
  const attrs: string[] = [];
  if (options.disabled) {
    classes.push("is-disabled");
    attrs.push('aria-disabled="true"', 'tabindex="-1"');
  }
  return `<a class="${escapeAttr(classes.join(" "))}" href="${escapeAttr(options.href)}"${
    attrs.length > 0 ? ` ${attrs.join(" ")}` : ""
  }>${escapeHtml(options.label)}</a>`;
}

export interface CategoryChipOptions {
  label: string;
  href: string;
}

export function renderCategoryChip(options: CategoryChipOptions): string {
  return `<a class="chip" href="${escapeAttr(options.href)}">${escapeHtml(options.label)}</a>`;
}

export interface ArticleCardOptions {
  category: string;
  categoryHref: string;
  title: string;
  href: string;
  excerpt: string;
  metaLabel: string;
}

export function renderArticleCard(options: ArticleCardOptions): string {
  return `<article class="card">
  ${renderCategoryChip({ label: options.category, href: options.categoryHref })}
  <h3 class="card-title"><a href="${escapeAttr(options.href)}">${escapeHtml(options.title)}</a></h3>
  <p class="card-excerpt">${escapeHtml(options.excerpt)}</p>
  <p class="card-meta">${escapeHtml(options.metaLabel)}</p>
</article>`;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function renderBreadcrumb(items: BreadcrumbItem[]): string {
  const parts = items.map((item, index) => {
    const isLast = index === items.length - 1;
    const body =
      item.href !== undefined && !isLast
        ? `<a href="${escapeAttr(item.href)}">${escapeHtml(item.label)}</a>`
        : isLast
          ? `<span aria-current="page">${escapeHtml(item.label)}</span>`
          : `<span>${escapeHtml(item.label)}</span>`;
    const sep =
      index < items.length - 1
        ? '<li class="breadcrumb-sep" aria-hidden="true"><span>&rsaquo;</span></li>'
        : "";
    return `<li class="breadcrumb-item">${body}</li>${sep}`;
  });

  return `<nav class="breadcrumb-nav" aria-label="Breadcrumb">
  <ol class="breadcrumb">${parts.join("")}</ol>
</nav>`;
}

const COMPONENT_CSS = `*, *::before, *::after { box-sizing: border-box; }

html { -webkit-text-size-adjust: 100%; }

body {
  margin: 0;
  background: var(--colors-bg);
  color: var(--colors-ink);
  font-family: var(--fonts-sans);
  font-size: var(--type-sub);
  line-height: 1.65;
  overflow-wrap: break-word;
}

img { display: block; max-width: 100%; height: auto; }

a { color: var(--colors-accent); }

h1, h2, h3 {
  font-family: var(--fonts-sans);
  color: var(--colors-title);
  line-height: 1.15;
  font-weight: 700;
  margin: 0 0 0.45em;
}

h1 {
  font-size: var(--type-h1);
  line-height: var(--type-line-height-h1);
  letter-spacing: var(--type-letter-spacing-h1);
}
h2 {
  font-size: var(--type-h2);
  line-height: var(--type-line-height-h2);
}
h3 { font-size: var(--type-h3); }

@media (max-width: 767px) {
  h1 { font-size: var(--type-mobile-h1); }
  h2 { font-size: var(--type-mobile-h2); }
}

p { margin: 0 0 1em; }

:focus-visible {
  outline: 2px solid var(--colors-accent);
  outline-offset: 3px;
}

/* Dual focus indicator on burgundy fills (design D8): the global
   :focus-visible outline above stays as the outer accent outline, and the
   fill adds an inner white ring via inset box-shadow — both visible at
   once, never one replacing the other. */
.skip-link:focus-visible,
.btn--primary:focus-visible {
  box-shadow: inset 0 0 0 2px var(--colors-on-accent);
}

.skip-link {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 60;
  transform: translateY(-250%);
  background: var(--colors-accent);
  color: var(--colors-on-accent);
  padding: 12px 22px;
  border-radius: var(--radius-pill);
  font-weight: 600;
  text-decoration: none;
  transition: transform var(--motion-durations-fast) var(--motion-easing-standard);
}

.skip-link:focus { transform: none; }

/* Page container standard (menubar v11 supplement, Michael 2026-12-30):
   ONE container on every menubar page — max-width 1280px, side padding 22px
   desktop / 16px <=760px (at 1440px: container centred, text edge = 80+22 =
   102px each side; at <=1280: 22px; at 390: 16px). Sections carry vertical
   band padding only; horizontal inset belongs to the container. The 1280/22
   values are px literals on purpose: --spacing-wrap stays 1120 because the
   frozen legacy showcase prints live token values byte-exactly (goldens). */
.wrap {
  max-width: 1280px;
  margin: 0 auto;
  padding-left: 22px;
  padding-right: 22px;
}

@media (max-width: 760px) {
  .wrap {
    padding-left: 16px;
    padding-right: 16px;
  }
}

/* ---- Sections: equal padding, flat band backgrounds only ---- */

.page-section {
  padding: var(--spacing-section-pad) 0;
  scroll-margin-top: 24px;
}

.section--bg { background: var(--colors-bg); }
.section--tile { background: var(--colors-tile); }
.section--cream { background: var(--colors-cream); }
.section--surface { background: var(--colors-surface); }

@media (max-width: 767px) {
  .page-section {
    padding-top: 48px;
    padding-bottom: 48px;
  }
}

.section-head {
  max-width: 60ch;
  margin-bottom: 40px;
}

.section-intro {
  color: var(--colors-gray);
  margin-bottom: 0;
}

.kicker {
  font-family: var(--fonts-sans);
  font-size: var(--type-kicker);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--colors-accent);
  margin: 0 0 14px;
}

.hero-inner { max-width: 46rem; }

.hero-sub {
  color: var(--colors-gray);
  max-width: 54ch;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 28px;
}

/* ---- Buttons ---- */

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: 12px 28px;
  border-radius: var(--radius-pill);
  font-family: var(--fonts-sans);
  font-size: 1rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color var(--motion-durations-fast) var(--motion-easing-standard),
    color var(--motion-durations-fast) var(--motion-easing-standard);
}

.btn--primary {
  background: var(--colors-accent);
  color: var(--colors-on-accent);
}

.btn--primary:hover {
  background: color-mix(in srgb, var(--colors-accent) 88%, black);
}

.btn--primary:active {
  background: color-mix(in srgb, var(--colors-accent) 76%, black);
}

.btn--secondary {
  background: none;
  color: var(--colors-accent);
  border: 2px solid var(--colors-accent);
}

.btn--secondary:hover {
  background: var(--colors-cream);
}

.btn--secondary:active {
  background: color-mix(in srgb, var(--colors-cream) 88%, black);
}

.btn.is-disabled {
  opacity: 0.55;
  cursor: not-allowed;
  pointer-events: none;
}

/* ---- Category chip (pill link, 44px target, burgundy on cream) ---- */

.chip {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 8px 18px;
  border-radius: var(--radius-pill);
  background: var(--colors-cream);
  color: var(--colors-accent);
  font-size: var(--type-small);
  font-weight: 600;
  text-decoration: none;
  transition: background-color var(--motion-durations-fast) var(--motion-easing-standard);
}

.chip:hover {
  background: color-mix(in srgb, var(--colors-cream) 92%, black);
}

/* ---- Breadcrumb (quiet gray, chevron separators, no eyebrow) ---- */

.breadcrumb-nav { margin-bottom: 8px; }

.breadcrumb {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: var(--type-small);
}

.breadcrumb a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--colors-gray);
  text-decoration: none;
}

.breadcrumb a:hover { color: var(--colors-accent); }

.breadcrumb-item span,
.breadcrumb-sep span { color: var(--colors-gray); }

/* Quiet current crumb: never bold black. */
.breadcrumb-item [aria-current="page"] {
  color: var(--colors-gray);
  font-weight: 600;
}

/* ---- Article card ---- */

.card-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--spacing-gutter);
}

@media (max-width: 960px) {
  .card-grid { grid-template-columns: 1fr; }
}

.card {
  position: relative;
  background: var(--colors-surface);
  border-radius: var(--radius-card);
  box-shadow: var(--shadows-card);
  padding: 28px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
}

.card .chip {
  position: relative;
  z-index: 1;
}

.card-title {
  margin: 0;
  font-family: var(--fonts-sans);
  font-size: 20px;
  line-height: 1.25;
  letter-spacing: -0.01em;
}

.card-title a {
  color: var(--colors-title);
  text-decoration: none;
}

.card-title a::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: var(--radius-card);
}

/* Card title links cover the whole card via the ::after hit area, so the
   anchor's own outline would only ring the inline text. It is replaced,
   not removed: the same outer accent outline (global focus style) is drawn
   on the card-sized ::after surface — that surface outline is the focus
   indicator for this control. */
.card-title a:focus-visible {
  outline: none;
}

.card-title a:focus-visible::after {
  outline: 2px solid var(--colors-accent);
  outline-offset: 3px;
}

.card-excerpt {
  color: var(--colors-gray);
  font-size: 14px;
  line-height: 1.55;
  margin: 0;
}

.card-meta {
  color: var(--colors-gray);
  font-size: 13px;
  margin: 0;
}

.sample-notes {
  display: grid;
  gap: 10px;
  margin-top: 32px;
}

.sample-note {
  color: var(--colors-gray);
  font-size: var(--type-small);
  margin: 0;
  scroll-margin-top: 24px;
}

/* ---- Control state demos ---- */

.state-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  margin-bottom: 32px;
}

.state-label {
  font-size: var(--type-kicker);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--colors-gray);
  font-weight: 700;
  margin: 0 0 10px;
}

/* ---- Token swatches ---- */

.token-group { margin-bottom: 36px; }

.token-group-title {
  font-family: var(--fonts-sans);
  font-size: var(--type-kicker);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--colors-gray);
  font-weight: 700;
  margin: 0 0 16px;
}

.swatch-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 20px;
}

.swatch {
  min-width: 0;
}

.swatch-chip {
  display: block;
  width: 100%;
  height: 56px;
  border-radius: var(--radius-fig);
  margin-bottom: 8px;
}

.swatch-name {
  font-size: var(--type-small);
  font-weight: 600;
  color: var(--colors-ink);
  margin: 0 0 2px;
  overflow-wrap: anywhere;
}

.swatch-value {
  font-size: var(--type-small);
  color: var(--colors-gray);
  margin: 0;
  overflow-wrap: anywhere;
}

/* ---- Typography samples ---- */

.type-row { margin-bottom: 32px; }

.type-label {
  font-family: var(--fonts-sans);
  font-size: var(--type-kicker);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--colors-gray);
  font-weight: 700;
  margin: 0 0 6px;
}

.type-value {
  font-family: var(--fonts-sans);
  font-size: var(--type-small);
  color: var(--colors-gray);
  margin: 6px 0 0;
  overflow-wrap: anywhere;
}

.type-sample--h1 {
  font-family: var(--fonts-sans);
  font-size: var(--type-h1);
  color: var(--colors-title);
  margin: 0;
  line-height: var(--type-line-height-h1);
  letter-spacing: var(--type-letter-spacing-h1);
}
.type-sample--h2 {
  font-family: var(--fonts-sans);
  font-size: var(--type-h2);
  color: var(--colors-title);
  margin: 0;
  line-height: var(--type-line-height-h2);
}
.type-sample--h3 { font-family: var(--fonts-sans); font-size: var(--type-h3); color: var(--colors-title); margin: 0; line-height: 1.2; }
.type-sample--sub { font-family: var(--fonts-sans); font-size: var(--type-sub); color: var(--colors-ink); margin: 0; }
.type-sample--small { font-family: var(--fonts-sans); font-size: var(--type-small); color: var(--colors-gray); margin: 0; }
.type-sample--kicker {
  font-family: var(--fonts-sans);
  font-size: var(--type-kicker);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--colors-accent);
  font-weight: 700;
  margin: 0;
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}`;

/** Root variables plus every component/section rule, ready to inline. */
export function designCss(): string {
  return `${rootCss()}\n\n${COMPONENT_CSS}`;
}

// Server-rendered Public Research Blog pages (listing, category/tag views,
// article reader, sitemap). Preview-only: every page is noindex until cutover;
// canonical and Open Graph URLs point at the production canonical origin.
// Composes <main> content plus SEO head lines and BLOG_CSS, then renders
// through the shared shell: the v50 shell by default, the frozen Phase 1
// document (renderLegacyDocument) when mode is "legacy".

import { escapeAttr, escapeHtml, renderBreadcrumb } from "../design/components";
import { legacyDesignCss, renderLegacyDocument } from "../shell/legacy";
import { renderShellPage, type ShellMode } from "../shell/shell";
import { renderMarkdown } from "../research/markdown";
import type {
  BlogArticleDetail,
  BlogArticleSummary,
  BlogCategory,
  BlogCitation,
  BlogListResult,
  BlogTaxonomy,
} from "./api";

/** Canonical production origin (Master Directive §8.3). Preview only noindex. */
export const CANONICAL_ORIGIN = "https://www.essexfamilyresearch.org";

const BLOG_CSS = `
.blog-hero { padding-top: clamp(40px, 6vw, 72px); }
.blog-hero h1 { max-width: 18ch; }
.blog-search { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; margin: 28px 0 0; max-width: 620px; }
.blog-search .wall-field { flex: 1 1 260px; }
.blog-search input { min-height: 48px; width: 100%; padding: 12px 14px; border: 0; border-radius: var(--radius-control); background: var(--colors-tile); color: var(--colors-ink); font: inherit; }
.blog-search input:focus-visible { outline: 2px solid var(--colors-accent); outline-offset: 2px; background: var(--colors-surface); }
.blog-search label { display: block; font-weight: 600; color: var(--colors-title); margin-bottom: 6px; }
.blog-chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 24px 0 0; padding: 0; list-style: none; }
.blog-chip { display: inline-flex; align-items: center; min-height: 44px; padding: 8px 16px; border-radius: var(--radius-pill); background: var(--colors-tile); color: var(--colors-ink); text-decoration: none; font-weight: 600; font-size: var(--type-small); }
.blog-chip:hover { background: var(--colors-cream); color: var(--colors-accent); }
.blog-chip[aria-current="page"] { background: var(--colors-accent); color: var(--colors-on-accent); }
.blog-chip[aria-current="page"]:focus-visible { box-shadow: inset 0 0 0 2px var(--colors-on-accent); }
.blog-count { font-weight: 500; margin-left: 6px; }
.blog-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; }
@media (max-width: 767px) { .blog-grid { grid-template-columns: 1fr; } }
.blog-card { background: var(--colors-surface); border-radius: var(--radius-card); padding: 24px; box-shadow: var(--shadows-card); display: flex; flex-direction: column; gap: 10px; }
.blog-card-featured { background: var(--colors-cream); }
.blog-card-title { margin: 0; font-size: clamp(20px, 2.4vw, 28px); line-height: 1.2; }
.blog-card-title a { color: var(--colors-title); text-decoration: none; }
.blog-card-title a:hover { color: var(--colors-accent); }
.blog-card-excerpt { margin: 0; color: var(--colors-ink); }
.blog-card-meta { margin: 0; color: var(--colors-gray); font-size: var(--type-small); }
.blog-featured-hero { margin-bottom: 40px; }
.blog-featured-hero .blog-card { padding: 28px; }
.blog-featured-hero .blog-card-title { font-size: clamp(24px, 3.4vw, 40px); }
.blog-pagination { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; margin-top: 32px; }
.blog-pagination-links { display: flex; gap: 10px; flex-wrap: wrap; }
.blog-empty { background: var(--colors-tile); border-radius: var(--radius-card); padding: 28px; }
.blog-article { max-width: 760px; }
.blog-article-meta { display: flex; flex-wrap: wrap; gap: 8px 18px; color: var(--colors-gray); font-size: var(--type-small); margin: 0 0 16px; }
.blog-tags { display: flex; flex-wrap: wrap; gap: 8px; margin: 16px 0 0; padding: 0; list-style: none; }
.blog-body { font-size: clamp(16.5px, 1.6vw, 19px); line-height: 1.7; }
.blog-body h2 { font-size: clamp(24px, 4vw, 38px); margin: 32px 0 12px; }
.blog-body h3 { font-size: clamp(20px, 2.6vw, 28px); margin: 28px 0 10px; }
.blog-body h4 { font-size: 1.15rem; margin: 22px 0 8px; }
.blog-body blockquote { margin: 18px 0; padding: 12px 20px; background: var(--colors-tile); border-radius: var(--radius-control); }
.blog-body pre { background: var(--colors-tile); padding: 14px 16px; border-radius: var(--radius-control); overflow-x: auto; }
.blog-body code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.92em; }
.blog-body img { border-radius: var(--radius-fig); max-width: 100%; height: auto; }
.blog-citations { padding-left: 1.4em; }
.blog-citations li { margin-bottom: 10px; overflow-wrap: anywhere; }
.blog-section-card { background: var(--colors-surface); border-radius: var(--radius-card); padding: 24px; box-shadow: var(--shadows-card); margin-top: 32px; }
.blog-section-card h2 { font-size: var(--type-h3); margin-bottom: 12px; }
.blog-back { display: inline-flex; min-height: 44px; align-items: center; }
`;

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

/** Estimated reading time from markdown (≈200 words/min, minimum 1 minute). */
export function readingTime(markdown: string): number {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~\-|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = text.length === 0 ? 0 : text.split(" ").filter((w) => /[A-Za-z0-9]/.test(w)).length;
  return Math.max(1, Math.ceil(words / 200));
}

function seoHead(options: {
  title: string;
  description: string;
  path: string;
  type?: "website" | "article";
  publishedAt?: string | null;
  updatedAt?: string | null;
}): string {
  const canonical = `${CANONICAL_ORIGIN}${options.path}`;
  const type = options.type ?? "website";
  const articleMeta =
    type === "article"
      ? `<meta property="article:published_time" content="${escapeAttr(options.publishedAt ?? "")}">
${options.updatedAt ? `<meta property="article:modified_time" content="${escapeAttr(options.updatedAt)}">\n` : ""}`
      : "";
  return `<title>${escapeHtml(options.title)} — Essex Family Research</title>
<meta name="description" content="${escapeAttr(options.description)}">
<meta name="robots" content="noindex, nofollow">
<link rel="canonical" href="${escapeAttr(canonical)}">
<meta property="og:site_name" content="Essex Family Research">
<meta property="og:title" content="${escapeAttr(options.title)}">
<meta property="og:description" content="${escapeAttr(options.description)}">
<meta property="og:type" content="${escapeAttr(type)}">
<meta property="og:url" content="${escapeAttr(canonical)}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${escapeAttr(options.title)}">
<meta name="twitter:description" content="${escapeAttr(options.description)}">
${articleMeta}`;
}

function renderBlogShell(
  options: {
    title: string;
    description: string;
    path: string;
    type?: "website" | "article";
    publishedAt?: string | null;
    updatedAt?: string | null;
    main: string;
  },
  mode: ShellMode = "v50",
): string {
  if (mode === "legacy") {
    return renderLegacyDocument({
      headHtml: seoHead(options),
      css: `${legacyDesignCss()}\n${BLOG_CSS}`,
      menubarCurrent: "Blog",
      main: options.main,
    });
  }
  return renderShellPage({
    title: options.title,
    headHtml: seoHead(options),
    context: "public",
    active: "community",
    currentPath: options.path,
    main: options.main,
    extraCss: BLOG_CSS,
  });
}

function renderCategoryLinks(
  categories: BlogCategory[],
  activeSlug: string | null,
  buildHref: (slug: string | null) => string,
): string {
  const items = [
    `<li><a class="blog-chip" href="${escapeAttr(buildHref(null))}"${activeSlug === null ? ' aria-current="page"' : ""}>All research</a></li>`,
    ...categories.map(
      (c) =>
        `<li><a class="blog-chip" href="${escapeAttr(buildHref(c.slug))}"${activeSlug === c.slug ? ' aria-current="page"' : ""}>${escapeHtml(c.name)}<span class="blog-count">${escapeHtml(String(c.articleCount ?? 0))}</span></a></li>`,
    ),
  ];
  return `<ul class="blog-chips" aria-label="Research categories">${items.join("")}</ul>`;
}

function renderCard(article: BlogArticleSummary, featured = false): string {
  const primaryCategory = article.categories[0];
  const chip = primaryCategory
    ? `<a class="chip" href="/blog/category/${escapeAttr(primaryCategory.slug)}">${escapeHtml(primaryCategory.name)}</a>`
    : "";
  const excerpt = article.excerpt ? `<p class="blog-card-excerpt">${escapeHtml(article.excerpt)}</p>` : "";
  const meta = `${article.authorDisplayName} · ${formatDate(article.publishedAt)}`;
  return `<article class="blog-card${featured ? " blog-card-featured" : ""}">
  ${chip}
  <h3 class="blog-card-title"><a href="/blog/${escapeAttr(article.slug)}">${escapeHtml(article.title)}</a></h3>
  ${excerpt}
  <p class="blog-card-meta">${escapeHtml(meta)}</p>
</article>`;
}

export interface BlogListPageProps {
  data: BlogListResult;
  categories: BlogCategory[];
  activeCategory?: string | null;
  activeTag?: string | null;
  tagName?: string | null;
  heading?: string;
}

export function renderBlogListPage(props: BlogListPageProps, mode: ShellMode = "v50"): string {
  const { data, categories } = props;
  const filters = data.filters;
  const activeCategory = props.activeCategory ?? filters.category ?? null;
  const activeTag = props.activeTag ?? filters.tag ?? null;
  const q = filters.q ?? "";
  const page = data.pagination.page;
  const heading = props.heading ?? "Research notes from the Essex archive";
  const description =
    "Public research notes, source-led studies and learning guides published by Essex Family Research.";
  const showFeatured = page === 1 && !activeCategory && !activeTag && !q && data.articles.length > 0;
  const featured = showFeatured ? data.articles[0] : null;
  const rest = showFeatured ? data.articles.slice(1) : data.articles;

  const hiddenFilters =
    (activeCategory ? `<input type="hidden" name="category" value="${escapeAttr(activeCategory)}">` : "") +
    (activeTag ? `<input type="hidden" name="tag" value="${escapeAttr(activeTag)}">` : "");
  const searchForm = `<form class="blog-search" method="get" action="/blog" role="search">
      ${hiddenFilters}
      <div class="wall-field">
        <label for="blog-q">Search research titles and summaries</label>
        <input id="blog-q" name="q" type="search" maxlength="100" value="${escapeAttr(q)}" placeholder="e.g. wills, parish maps">
      </div>
      <button class="btn btn--primary" type="submit">Search</button>
    </form>`;

  const categoryHref = (slug: string | null) => (slug ? `/blog/category/${encodeURIComponent(slug)}` : "/blog");
  const chips = renderCategoryLinks(categories, activeCategory, categoryHref);

  const activeFilterNotes: string[] = [];
  if (activeTag) activeFilterNotes.push(`tag “${escapeHtml(props.tagName ?? activeTag)}”`);
  if (q) activeFilterNotes.push(`search “${escapeHtml(q)}”`);

  const featuredSection = featured
    ? `<section class="page-section section--cream" aria-labelledby="featured-heading">
  <div class="wrap">
    <div class="section-head"><h2 id="featured-heading">Featured research</h2></div>
    <div class="blog-featured-hero">${renderCard(featured, true)}</div>
  </div>
</section>`
    : "";

  const latestTitle = activeFilterNotes.length > 0 ? `Results for ${activeFilterNotes.join(" and ")}` : "Latest research";
  const listHtml =
    rest.length > 0
      ? `<div class="blog-grid">${rest.map((a) => renderCard(a)).join("")}</div>`
      : featured
        ? `<p class="blog-empty">More published research will appear here as it is released.</p>`
        : `<div class="blog-empty"><p>No published research matches this view yet.</p><p><a href="/blog">Clear filters and view all research</a></p></div>`;

  const paginationLinks: string[] = [];
  const baseParams = (p: number) => {
    const params = new URLSearchParams();
    if (p > 1) params.set("page", String(p));
    if (activeCategory) params.set("category", activeCategory);
    if (activeTag) params.set("tag", activeTag);
    if (q) params.set("q", q);
    const qs = params.toString();
    return `/blog${qs ? `?${qs}` : ""}`;
  };
  if (data.pagination.hasPrev) {
    paginationLinks.push(`<a class="btn btn--secondary" rel="prev" href="${escapeAttr(baseParams(page - 1))}">Newer</a>`);
  }
  if (data.pagination.hasNext) {
    paginationLinks.push(`<a class="btn btn--secondary" rel="next" href="${escapeAttr(baseParams(page + 1))}">Older</a>`);
  }
  const pagination =
    data.pagination.totalPages > 1
      ? `<nav class="blog-pagination" aria-label="Pagination">
      <span class="blog-card-meta">Page ${escapeHtml(String(page))} of ${escapeHtml(String(data.pagination.totalPages))} · ${escapeHtml(String(data.pagination.total))} published</span>
      <span class="blog-pagination-links">${paginationLinks.join("")}</span>
    </nav>`
      : "";

  return renderBlogShell(
    {
      title: activeTag ? `Tag: ${props.tagName ?? activeTag}` : activeCategory ? categories.find((c) => c.slug === activeCategory)?.name ?? "Category" : "Research blog",
      description,
      path:
        !q && page === 1
          ? activeCategory
            ? `/blog/category/${activeCategory}`
            : activeTag
              ? `/blog/tag/${activeTag}`
              : "/blog"
          : "/blog",
      main: `<section class="page-section section--bg blog-hero">
  <div class="wrap">
    <p class="kicker">Public research blog</p>
    <h1>${escapeHtml(heading)}</h1>
    <p class="section-intro">${escapeHtml(description)} Every article here is approved by the owner and published as public.</p>
    ${searchForm}
    ${chips}
  </div>
</section>
${featuredSection}
<section class="page-section section--tile" aria-labelledby="latest-heading">
  <div class="wrap">
    <div class="section-head"><h2 id="latest-heading">${latestTitle}</h2></div>
    ${listHtml}
    ${pagination}
  </div>
</section>`,
    },
    mode,
  );
}

/** Defense-in-depth URL check for citation links (DB CHECK + write validation also apply). */
function safeCitationUrl(raw: string | null): string | null {
  if (!raw || raw.length > 2048 || /[\u0000-\u001F\u007F-\u009F\s]/.test(raw)) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function renderCitations(citations: BlogCitation[]): string {
  if (citations.length === 0) return "";
  const items = citations
    .map((c) => {
      const safeUrl = safeCitationUrl(c.sourceUrl);
      const link = safeUrl
        ? ` <a href="${escapeAttr(safeUrl)}" rel="noopener noreferrer">${escapeHtml(safeUrl)}</a>`
        : c.sourceUrl
          ? ` <span>${escapeHtml(c.sourceUrl)}</span>`
          : "";
      const locator = c.locator ? `<span> — ${escapeHtml(c.locator)}</span>` : "";
      return `<li><span>${escapeHtml(c.sourceTitle)}</span>${locator}${link}</li>`;
    })
    .join("");
  return `<section class="blog-section-card" aria-labelledby="sources-heading">
    <h2 id="sources-heading">Sources</h2>
    <ol class="blog-citations">${items}</ol>
  </section>`;
}

function renderTaxonomyLinks(items: BlogTaxonomy[], kind: "category" | "tag"): string {
  if (items.length === 0) return "";
  const base = kind === "category" ? "/blog/category/" : "/blog/tag/";
  return `<ul class="blog-tags" aria-label="${kind === "category" ? "Categories" : "Tags"}">${items
    .map((t) => `<li><a class="blog-chip" href="${base}${escapeAttr(t.slug)}">${escapeHtml(t.name)}</a></li>`)
    .join("")}</ul>`;
}

export function renderBlogArticlePage(data: BlogArticleDetail, mode: ShellMode = "v50"): string {
  const { article, citations, categories, tags } = data;
  const minutes = readingTime(article.bodyMarkdown);
  const description = article.excerpt ?? `Research note by ${article.authorDisplayName} on Essex Family Research.`;
  const published = formatDate(article.publishedAt);
  const updated = formatDate(article.updatedAt);
  const bodyHtml = renderMarkdown(article.bodyMarkdown);
  const crumbs: Array<{ label: string; href?: string }> = [{ label: "Blog", href: "/blog" }];
  if (categories[0]) crumbs.push({ label: categories[0].name, href: `/blog/category/${categories[0].slug}` });
  crumbs.push({ label: article.title });

  return renderBlogShell(
    {
      title: article.title,
      description,
      path: `/blog/${article.slug}`,
      type: "article",
      publishedAt: article.publishedAt,
      updatedAt: article.updatedAt,
      main: `<article class="page-section section--bg blog-hero">
  <div class="wrap">
    <div class="blog-article">
      ${renderBreadcrumb(crumbs)}
      <p class="kicker">Research note</p>
      <h1>${escapeHtml(article.title)}</h1>
      <p class="blog-article-meta">
        <span>${escapeHtml(article.authorDisplayName)}</span>
        <span>Published <time datetime="${escapeAttr(article.publishedAt)}">${escapeHtml(published)}</time></span>
        ${updated && updated !== published ? `<span>Updated <time datetime="${escapeAttr(article.updatedAt)}">${escapeHtml(updated)}</time></span>` : ""}
        <span>${escapeHtml(String(minutes))} min read</span>
      </p>
      ${renderTaxonomyLinks([...categories, ...tags], "category")}
      <div class="blog-body">${bodyHtml}</div>
      ${renderCitations(citations)}
      <p style="margin-top: 28px;"><a class="blog-back" href="/blog">← Back to all research</a></p>
    </div>
  </div>
</article>`,
    },
    mode,
  );
}

export function renderBlogErrorPage(kind: "not_found" | "unavailable", mode: ShellMode = "v50"): string {
  const title = kind === "not_found" ? "Article not found" : "Blog temporarily unavailable";
  const message =
    kind === "not_found"
      ? "That research note does not exist or is not public."
      : "The public research blog cannot be reached right now. Nothing private is shown.";
  return renderBlogShell(
    {
      title,
      description: message,
      path: "/blog",
      main: `<section class="page-section section--bg blog-hero">
  <div class="wrap">
    <p class="kicker">Public research blog</p>
    <h1>${escapeHtml(title)}</h1>
    <p class="section-intro" role="status">${escapeHtml(message)}</p>
    <p style="margin-top: 24px;"><a class="btn btn--secondary" href="/blog">Back to the blog</a></p>
  </div>
</section>`,
    },
    mode,
  );
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Sitemap with canonical production URLs only (public pages/articles). */
export function renderSitemapXml(
  articles: BlogArticleSummary[],
  categories: BlogCategory[],
  tags: BlogCategory[],
): string {
  const urls: Array<{ loc: string; lastmod?: string }> = [{ loc: `${CANONICAL_ORIGIN}/blog` }];
  for (const c of categories) urls.push({ loc: `${CANONICAL_ORIGIN}/blog/category/${c.slug}` });
  for (const t of tags) urls.push({ loc: `${CANONICAL_ORIGIN}/blog/tag/${t.slug}` });
  for (const a of articles) urls.push({ loc: `${CANONICAL_ORIGIN}/blog/${a.slug}`, lastmod: a.updatedAt });
  const entries = urls
    .map((u) => {
      const lastmod = u.lastmod ? `<lastmod>${xmlEscape(u.lastmod)}</lastmod>` : "";
      return `  <url><loc>${xmlEscape(u.loc)}</loc>${lastmod}</url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
}

export const PREVIEW_ROBOTS_TXT = "User-agent: *\nDisallow: /\n";

// Per-article SEO data for the 10 published research notes (brief §6).
//
// `description`: a search-appropriate 140–160 character summary of the
// article's own content (derived from its excerpt; no claims added).
// `ogImage`: dimensions of the article's SOCIAL CARD file — the approved
// `<slug>-og-1200x630.webp` in R2 `essex-media/media/astro-public/community/`
// (every card is exactly 1200x630, measured from the files themselves). The
// absolute og:image URL is built at render time as
// https://public-media.essexfr.org/media/astro-public/community/<slug>-og-1200x630.webp
// (src/media/community-webp.ts), so crawlers fetch a public, unauthenticated
// 200 — see evidence/r2-urls.txt in the WebP workspace.

export interface ArticleSeo {
  description: string;
  ogImage: { width: number; height: number };
}

export const ARTICLE_SEO: Readonly<Record<string, ArticleSeo>> = {
  "essex-wills-probate-before-1858": {
    description:
      "Before 1858 more than 200 church courts proved wills with no central index. Find which court proved your Essex ancestor's will — and where its papers sit now.",
    ogImage: { width: 1200, height: 630 },
  },
  "essex-manorial-records-copyhold": {
    description:
      "Court rolls, copyhold admissions and the Manorial Documents Register: how manorial courts recorded ordinary Essex tenants, and how to find the surviving papers.",
    ogImage: { width: 1200, height: 630 },
  },
  "essex-settlement-papers-bastardy": {
    description:
      "Settlement examinations, removal orders and bastardy bonds from Essex parish chests — what they record about birth, service, marriage and children before 1834.",
    ogImage: { width: 1200, height: 630 },
  },
  "essex-electoral-registers-poll-books": {
    description:
      "Poll books before 1832 and annual electoral registers after it: how Essex voters were listed, and why the qualifying property was not always a home address.",
    ogImage: { width: 1200, height: 630 },
  },
  "essex-railway-workers-great-eastern": {
    description:
      "What survives of Great Eastern Railway staff records, where they are held, and how to search by company, department and place with no central name index.",
    ogImage: { width: 1200, height: 630 },
  },
  "essex-merchant-seamen-royal-navy": {
    description:
      "From the 1835 Registers of Seamen to the 1858–1913 crew-list gap: how to trace an Essex coastal ancestor from the port of registry to the ship's papers.",
    ogImage: { width: 1200, height: 630 },
  },
  "essex-oaths-protestation-returns": {
    description:
      "The 1641 Protestation and the 1696 Solemn Association: loyalty-oath lists naming adult men a century before the first census — seventeen survive in Essex.",
    ogImage: { width: 1200, height: 630 },
  },
  "essex-convicts-transportation": {
    description:
      "Following an Essex defendant from Quarter Sessions or assizes to sentence, hulk and ship — and the Australian records waiting at the end of the trail.",
    ogImage: { width: 1200, height: 630 },
  },
  "essex-valuation-office-survey-1910": {
    description:
      "Owner, occupier, rent, rooms and value for Essex plots in the 1910 survey: how to work from the 25-inch OS map to the field books — and what is missing.",
    ogImage: { width: 1200, height: 630 },
  },
  "london-gazette-essex-family-history": {
    description:
      "Bankruptcies, commissions, name changes and deceased estates: more than 450 notice types in one free, searchable official record running since 1665.",
    ogImage: { width: 1200, height: 630 },
  },
};

// Figure width/height attrs moved to src/media/community-webp.ts
// (FIGURE_DIMS_BY_MEDIA_ID): the bytes a figure now serves are the WebP
// re-encodes, and several of those are downscaled — the original JPEG dims
// above would reserve the wrong intrinsic size. Original-file dimensions are
// recorded in the workspace MANIFEST.md / articles/*-images.json.

/** SEO data for a slug; unknown slug → null (caller falls back to excerpt). */
export function seoForSlug(slug: string): ArticleSeo | null {
  return ARTICLE_SEO[slug] ?? null;
}

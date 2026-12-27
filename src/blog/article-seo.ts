// Per-article SEO data for the 10 published research notes (brief §6).
//
// `description`: a search-appropriate 140–160 character summary of the
// article's own content (derived from its excerpt; no claims added).
// `ogImage`: the article's FIRST photograph (the same one social scrapers
// show as the card image), with its REAL pixel dimensions measured from the
// uploaded file (articles/*-images.json in the production workspace) — never
// guessed. The absolute og:image URL is built at render time from the
// request origin + the first /media/<uuid> in the body, so crawlers fetch a
// public, unauthenticated 200 (verified in the workspace evidence table).

export interface ArticleSeo {
  description: string;
  ogImage: { width: number; height: number };
}

export const ARTICLE_SEO: Readonly<Record<string, ArticleSeo>> = {
  "essex-wills-probate-before-1858": {
    description:
      "Before 1858 more than 200 church courts proved wills with no central index. Find which court proved your Essex ancestor's will — and where its papers sit now.",
    ogImage: { width: 1600, height: 899 },
  },
  "essex-manorial-records-copyhold": {
    description:
      "Court rolls, copyhold admissions and the Manorial Documents Register: how manorial courts recorded ordinary Essex tenants, and how to find the surviving papers.",
    ogImage: { width: 1280, height: 960 },
  },
  "essex-settlement-papers-bastardy": {
    description:
      "Settlement examinations, removal orders and bastardy bonds from Essex parish chests — what they record about birth, service, marriage and children before 1834.",
    ogImage: { width: 4320, height: 3240 },
  },
  "essex-electoral-registers-poll-books": {
    description:
      "Poll books before 1832 and annual electoral registers after it: how Essex voters were listed, and why the qualifying property was not always a home address.",
    ogImage: { width: 5184, height: 3888 },
  },
  "essex-railway-workers-great-eastern": {
    description:
      "What survives of Great Eastern Railway staff records, where they are held, and how to search by company, department and place with no central name index.",
    ogImage: { width: 1024, height: 768 },
  },
  "essex-merchant-seamen-royal-navy": {
    description:
      "From the 1835 Registers of Seamen to the 1858–1913 crew-list gap: how to trace an Essex coastal ancestor from the port of registry to the ship's papers.",
    ogImage: { width: 4608, height: 3072 },
  },
  "essex-oaths-protestation-returns": {
    description:
      "The 1641 Protestation and the 1696 Solemn Association: loyalty-oath lists naming adult men a century before the first census — seventeen survive in Essex.",
    ogImage: { width: 3776, height: 2520 },
  },
  "essex-convicts-transportation": {
    description:
      "Following an Essex defendant from Quarter Sessions or assizes to sentence, hulk and ship — and the Australian records waiting at the end of the trail.",
    ogImage: { width: 1024, height: 771 },
  },
  "essex-valuation-office-survey-1910": {
    description:
      "Owner, occupier, rent, rooms and value for Essex plots in the 1910 survey: how to work from the 25-inch OS map to the field books — and what is missing.",
    ogImage: { width: 2000, height: 1500 },
  },
  "london-gazette-essex-family-history": {
    description:
      "Bankruptcies, commissions, name changes and deceased estates: more than 450 notice types in one free, searchable official record running since 1665.",
    // Real served/uploaded file is 1920x1280 (718,738 bytes — matches
    // published.json byteSize); 10-images.json carried the Commons page's
    // 1600x1067 instead of the local file's true size.
    ogImage: { width: 1920, height: 1280 },
  },
};


/**
 * REAL pixel dimensions of all 20 uploaded article images, keyed by the
 * public /media/<uuid> id (measured from the uploaded files in the
 * production workspace). Used as width/height attributes on figure images so
 * the browser reserves the correct box before the bytes arrive — no layout
 * jump, no zero-height collapse on mobile.
 */
export const IMAGE_DIMS: Readonly<Record<string, { width: number; height: number }>> = {
  "14a60ecb-8d1a-4dd6-a16f-0844cd030917": { width: 1600, height: 899 },
  "0fd0cc6a-b92e-4d70-9919-1da79383a491": { width: 4679, height: 3242 },
  "28265c86-f621-414a-8b07-d699a5272505": { width: 1280, height: 960 },
  "3e7614f1-c146-45e3-b080-e928d3314865": { width: 3456, height: 2304 },
  "42f0ea03-2658-46a6-882e-4660904a65e2": { width: 4320, height: 3240 },
  "d409ede7-34d3-4447-81d2-01bc90953394": { width: 1500, height: 866 },
  "8a8fdea2-42dd-41ac-9386-4e56ff1eee47": { width: 5184, height: 3888 },
  "a3d5537f-d407-4627-95b8-67420de4a737": { width: 5184, height: 2912 },
  "bf283344-e7d5-4583-a063-62e092d0ccaf": { width: 1024, height: 768 },
  "574b45b5-f4aa-4e38-b034-2c9e2457c4d7": { width: 1024, height: 768 },
  "4540b33e-6db5-4cc3-89ee-30045ea4991e": { width: 4608, height: 3072 },
  "0988b6d0-6f6d-45bc-b543-f10756c08a3b": { width: 429, height: 640 },
  "6009800a-9921-4fcf-af11-879cecc261fd": { width: 3776, height: 2520 },
  "559e4e22-0416-4911-9d3d-f6c0689155ce": { width: 640, height: 469 },
  "e9d2562f-0558-4240-8f63-97aa704e41a5": { width: 1024, height: 771 },
  "4be3036e-c305-4039-b538-b97325637398": { width: 640, height: 474 },
  "9edeb3a8-4b42-403d-80e9-6f29d0d8b338": { width: 2000, height: 1500 },
  "a496b276-423c-4e76-a304-077032a4ec95": { width: 5184, height: 3888 },
  "d5e97eed-da5d-40ad-a4b6-0c2493f45e03": { width: 1920, height: 1280 },
  "e1daf8de-549e-4d3a-82ac-23e6ca2a89db": { width: 1024, height: 784 },
};

/** SEO data for a slug; unknown slug → null (caller falls back to excerpt). */
export function seoForSlug(slug: string): ArticleSeo | null {
  return ARTICLE_SEO[slug] ?? null;
}

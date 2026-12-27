/**
 * The 30 approved WebP assets in bucket `essex-media` under
 * `media/astro-public/community/`, public origin `public-media.essexfr.org`
 * (uploaded 2026-12-27 under Michael's narrow 30-file approval — see the
 * workspace MANIFEST.md; credit/licence of each source photo is unchanged,
 * these are derived WebP re-encodes at quality 82).
 *
 * Three groups:
 *  - 10 `<slug>-og-1200x630.webp` social cards → og:image / twitter:image as
 *    ABSOLUTE public-media URLs (crawlers fetch them off-origin; page CSP
 *    `img-src 'self'` only governs in-page images).
 *  - 20 `<slug>-{1,2}-1600.webp` body/Discover images → served SAME-ORIGIN at
 *    `/media/community/<file>` by the allowlisted proxy route in app.ts, so
 *    the page CSP stays `img-src 'self'` byte-for-byte (no relaxation).
 *  - The proxy route allowlist is exactly these 20 web files — never a
 *    pattern, never the og files, never a user-supplied name: this is not an
 *    open proxy to public-media.
 *
 * `mediaId` keys are the public `/media/<uuid>` ids of the ORIGINAL uploaded
 * JPEGs (article bodies and the Discover API still speak uuid); the map is
 * derived from each article's slot order in the publishing workspace
 * (`articles/NN-published.json` slot → mediaId, body `{{IMG:slot}}` order),
 * so figure 1 always resolves to `<slug>-1-1600.webp` and figure 2 to
 * `<slug>-2-1600.webp`. `width`/`height` are MEASURED from the WebP files
 * themselves (sips), because several are downscaled from the original.
 */

export const PUBLIC_MEDIA_ORIGIN = "https://public-media.essexfr.org";

/** R2 object key prefix (bucket `essex-media`), no leading slash. */
export const COMMUNITY_WEBP_OBJECT_PREFIX = "media/astro-public/community/";

/** Social-card dimensions for every `-og-1200x630.webp` file. */
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

export interface CommunityWebpImage {
  /** Object file name inside `media/astro-public/community/`. */
  file: string;
  /** Measured pixel width of the WebP file. */
  width: number;
  /** Measured pixel height of the WebP file. */
  height: number;
}

/**
 * The 20 web images, keyed by the original `/media/<uuid>` id.
 * Measured dims: `sips -g pixelWidth -g pixelHeight` on each file.
 */
export const WEBP_IMAGES_BY_MEDIA_ID: Readonly<Record<string, CommunityWebpImage>> = {
  "14a60ecb-8d1a-4dd6-a16f-0844cd030917": { file: "essex-wills-probate-before-1858-1-1600.webp", width: 1600, height: 899 },
  "0fd0cc6a-b92e-4d70-9919-1da79383a491": { file: "essex-wills-probate-before-1858-2-1600.webp", width: 1600, height: 1109 },
  "28265c86-f621-414a-8b07-d699a5272505": { file: "essex-manorial-records-copyhold-1-1600.webp", width: 1280, height: 960 },
  "3e7614f1-c146-45e3-b080-e928d3314865": { file: "essex-manorial-records-copyhold-2-1600.webp", width: 1600, height: 1067 },
  "42f0ea03-2658-46a6-882e-4660904a65e2": { file: "essex-settlement-papers-bastardy-1-1600.webp", width: 1600, height: 1200 },
  "d409ede7-34d3-4447-81d2-01bc90953394": { file: "essex-settlement-papers-bastardy-2-1600.webp", width: 1500, height: 866 },
  "8a8fdea2-42dd-41ac-9386-4e56ff1eee47": { file: "essex-electoral-registers-poll-books-1-1600.webp", width: 1600, height: 1200 },
  "a3d5537f-d407-4627-95b8-67420de4a737": { file: "essex-electoral-registers-poll-books-2-1600.webp", width: 1600, height: 899 },
  "bf283344-e7d5-4583-a063-62e092d0ccaf": { file: "essex-railway-workers-great-eastern-1-1600.webp", width: 1024, height: 768 },
  "574b45b5-f4aa-4e38-b034-2c9e2457c4d7": { file: "essex-railway-workers-great-eastern-2-1600.webp", width: 1024, height: 768 },
  "4540b33e-6db5-4cc3-89ee-30045ea4991e": { file: "essex-merchant-seamen-royal-navy-1-1600.webp", width: 1600, height: 1067 },
  "0988b6d0-6f6d-45bc-b543-f10756c08a3b": { file: "essex-merchant-seamen-royal-navy-2-1600.webp", width: 429, height: 640 },
  "6009800a-9921-4fcf-af11-879cecc261fd": { file: "essex-oaths-protestation-returns-1-1600.webp", width: 1600, height: 1068 },
  "559e4e22-0416-4911-9d3d-f6c0689155ce": { file: "essex-oaths-protestation-returns-2-1600.webp", width: 640, height: 469 },
  "e9d2562f-0558-4240-8f63-97aa704e41a5": { file: "essex-convicts-transportation-1-1600.webp", width: 1024, height: 771 },
  "4be3036e-c305-4039-b538-b97325637398": { file: "essex-convicts-transportation-2-1600.webp", width: 640, height: 474 },
  "9edeb3a8-4b42-403d-80e9-6f29d0d8b338": { file: "essex-valuation-office-survey-1910-1-1600.webp", width: 1600, height: 1200 },
  "a496b276-423c-4e76-a304-077032a4ec95": { file: "essex-valuation-office-survey-1910-2-1600.webp", width: 1600, height: 1200 },
  "d5e97eed-da5d-40ad-a4b6-0c2493f45e03": { file: "london-gazette-essex-family-history-1-1600.webp", width: 1600, height: 1067 },
  "e1daf8de-549e-4d3a-82ac-23e6ca2a89db": { file: "london-gazette-essex-family-history-2-1600.webp", width: 1024, height: 784 },
};

/** The 10 published slugs that own an `-og-1200x630.webp` social card. */
export const OG_WEBP_SLUGS: readonly string[] = [
  "essex-wills-probate-before-1858",
  "essex-manorial-records-copyhold",
  "essex-settlement-papers-bastardy",
  "essex-electoral-registers-poll-books",
  "essex-railway-workers-great-eastern",
  "essex-merchant-seamen-royal-navy",
  "essex-oaths-protestation-returns",
  "essex-convicts-transportation",
  "essex-valuation-office-survey-1910",
  "london-gazette-essex-family-history",
];

/**
 * Exact file names the `/media/community/<file>` proxy route may serve — the
 * 20 web images and nothing else (no og cards, no user input, no glob).
 */
export const COMMUNITY_WEBP_ALLOWLIST: ReadonlySet<string> = new Set(
  Object.values(WEBP_IMAGES_BY_MEDIA_ID).map((image) => image.file),
);

/**
 * `/media/<uuid>` → `/media/community/<file>` for every mapped id — passed to
 * the markdown renderer as `imageSrcMap`.
 */
export const MEDIA_SRC_BY_ID: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(WEBP_IMAGES_BY_MEDIA_ID).map(([id, image]) => [id, `/media/community/${image.file}`]),
);

/**
 * `width`/`height` attrs for the 20 mapped figures — MEASURED WebP dims
 * (several originals were downscaled to ≤1600 px, so the original JPEG dims
 * would reserve the wrong intrinsic size).
 */
export const FIGURE_DIMS_BY_MEDIA_ID: Readonly<Record<string, { width: number; height: number }>> =
  Object.fromEntries(
    Object.entries(WEBP_IMAGES_BY_MEDIA_ID).map(([id, image]) => [id, { width: image.width, height: image.height }]),
  );

/** `/media/community/<file>` for a mapped uuid, or null when unmapped. */
export function communityWebpPath(mediaId: string | null | undefined): string | null {
  if (typeof mediaId !== "string") return null;
  const image = WEBP_IMAGES_BY_MEDIA_ID[mediaId];
  return image ? `/media/community/${image.file}` : null;
}

/**
 * Same-origin src for a public media uuid: the WebP route when this uuid is
 * one of the 20 approved community images, otherwise the unchanged
 * `/media/<uuid>` gateway (everything else keeps its current behaviour).
 */
export function communityImageSrc(mediaId: string): string {
  return communityWebpPath(mediaId) ?? `/media/${mediaId}`;
}

/** Absolute public-media URL of a slug's og card file, or null if none. */
export function ogWebpUrl(slug: string): string | null {
  if (!OG_WEBP_SLUGS.includes(slug)) return null;
  return `${PUBLIC_MEDIA_ORIGIN}/${COMMUNITY_WEBP_OBJECT_PREFIX}${slug}-og-1200x630.webp`;
}

/** R2 object URL for a file inside the community prefix (upstream of the proxy). */
export function communityWebpObjectUrl(file: string): string {
  return `${PUBLIC_MEDIA_ORIGIN}/${COMMUNITY_WEBP_OBJECT_PREFIX}${file}`;
}

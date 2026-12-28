// End-to-end render contract for a REAL published slug under the community
// WebP cutover (v50 mode — the mode preview serves):
//  - og:image + twitter:image = the approved absolute
//    https://public-media.essexfr.org/media/astro-public/community/<slug>-og-1200x630.webp
//    with real 1200x630 dims and the FIRST body image's alt (unchanged);
//  - both in-article figures serve the same-origin /media/community/<file>
//    WebP route with MEASURED width/height attrs; no /media/<uuid> survives
//    in the v50 body (CSP img-src 'self' untouched);
//  - legacy mode stays on its old behaviour (rollback contract).
//
// Fixture body uses the real wills article's two images/mediaIds (order taken
// from the publishing workspace: cathedral → figure 1, record office →
// figure 2).

import { describe, expect, it } from "vitest";
import { renderBlogArticlePage } from "./pages";
import type { BlogArticleDetail } from "./api";

const ORIGIN = "https://preview.example";
const SLUG = "essex-wills-probate-before-1858";
const CATHEDRAL_ID = "14a60ecb-8d1a-4dd6-a16f-0844cd030917";
const RECORD_OFFICE_ID = "0fd0cc6a-b92e-4d70-9919-1da79383a491";
const OG_URL = `https://public-media.essexfr.org/media/astro-public/community/${SLUG}-og-1200x630.webp`;

const CATHEDRAL_CAPTION =
  "*Chelmsford Cathedral from the east — the cathedral church in Chelmsford. Photo: Christopher Hilton, CC BY-SA 2.0, via Wikimedia Commons (https://commons.wikimedia.org/wiki/File:Chelmsford%5FCathedral%2C%5Ffrom%5Fthe%5Feat%5F-%5Fgeograph.org.uk%5F-%5F5664940.jpg)*";
const RECORD_OFFICE_CAPTION =
  "*Essex Record Office and Conference Centre, Chelmsford — the repository where Essex church-court will records are deposited. Photo: Des Blenkinsopp, CC BY-SA 2.0, via Wikimedia Commons (https://commons.wikimedia.org/wiki/File:Essex%5FRecord%5FOffice%5F%5E%5FConference%5FCentre%5F-%5Fgeograph.org.uk%5F-%5F8430799.jpg)*";

const DETAIL: BlogArticleDetail = {
  article: {
    articleId: "e7e9bd39-36e6-41ec-875a-cd9996f9db83",
    slug: SLUG,
    title: "Essex wills before probate began in 1858",
    excerpt: "Before 1858 wills were proved by church courts with no central index.",
    bodyMarkdown: `Opening paragraph about the church courts.

![Chelmsford Cathedral from the east](/media/${CATHEDRAL_ID})

${CATHEDRAL_CAPTION}

A middle paragraph naming courts and archives.

![Essex Record Office and Conference Centre, Chelmsford](/media/${RECORD_OFFICE_ID})

${RECORD_OFFICE_CAPTION}

Closing paragraph with a [link](https://example.org/source).`,
    authorDisplayName: "Muse Spark",
    revisionId: "d35b707f-1958-413b-ac1d-c5b0ffdea9f2",
    publishedAt: "2026-12-27T07:11:11.911Z",
    updatedAt: "2026-12-27T07:11:11.911Z",
    version: 1,
  },
  citations: [],
  categories: [{ id: "c1", slug: "family-history", name: "Family history" }],
  tags: [{ id: "t1", slug: "wills", name: "Wills" }],
};

describe("v50 article render — community WebP images", () => {
  const html = renderBlogArticlePage(DETAIL, { origin: ORIGIN, related: [] });

  it("points og:image and twitter:image at the absolute 1200x630 og WebP with the original alt", () => {
    expect(html).toContain(`property="og:image" content="${OG_URL}"`);
    expect(html).toContain('<meta property="og:image:width" content="1200">');
    expect(html).toContain('<meta property="og:image:height" content="630">');
    expect(html).toContain('property="og:image:alt" content="Chelmsford Cathedral from the east"');
    expect(html).toContain(`name="twitter:image" content="${OG_URL}"`);
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    // The social card is never the same-origin body image any more.
    expect(html).not.toContain(`property="og:image" content="${ORIGIN}/media/`);
    // JSON-LD BlogPosting carries the same card URL.
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) =>
      JSON.parse(m[1]) as Record<string, unknown>,
    );
    const post = blocks.find((b) => b["@type"] === "BlogPosting");
    expect(JSON.stringify(post)).toContain(OG_URL);
  });

  it("serves both figures through the same-origin /media/community/ WebP route with measured dims", () => {
    expect(html).toContain(
      'src="/media/community/essex-wills-probate-before-1858-1-1600.webp" alt="Chelmsford Cathedral from the east" width="1600" height="899"',
    );
    expect(html).toContain(
      'src="/media/community/essex-wills-probate-before-1858-2-1600.webp" alt="Essex Record Office and Conference Centre, Chelmsford" width="1600" height="1109"',
    );
    // No raw uuid gateway left anywhere in the v50 body, and no external host.
    expect(html).not.toMatch(/\/media\/[0-9a-f]{8}-[0-9a-f]{4}-/);
    expect(html).not.toContain("public-media.essexfr.org/media/astro-public/community/essex-wills-probate-before-1858-1");
    // Figure/term furniture untouched: popover markup and credits still there.
    expect(html).toContain('class="fig-kicker">IMAGE DETAILS<');
    expect(html).toContain("Christopher Hilton, CC BY-SA 2.0, via Wikimedia Commons");
    expect(html).toContain('rel="canonical" href="https://www.essexfamilyresearch.org/community/' + SLUG + '"');
    expect(html).toContain('name="robots" content="noindex, nofollow"');
    // Same-origin only: the page references NO off-origin image host in its
    // markup, which is what lets the CSP keep `img-src 'self'` unchanged
    // (CSP header bytes themselves are pinned in shell/script.test.ts).
    expect(html).not.toMatch(/(src|href)="https?:\/\/public-media\.essexfr\.org/);
  });

  it("keeps term-popover thumbnails on the WebP route too", () => {
    // The wills article's curated terms carry thumbIndex → one of the two
    // figures; every tm-thumb in the page must use the mapped route.
    const thumbs = [...html.matchAll(/<span class="tm-thumb"><img src="([^"]+)"/g)].map((m) => m[1]);
    for (const src of thumbs) expect(src).toMatch(/^\/media\/community\/essex-wills-probate-before-1858-[12]-1600\.webp$/);
  });
});

describe("legacy mode rollback — untouched by the WebP cutover", () => {
  const legacyHtml = renderBlogArticlePage(DETAIL, { origin: ORIGIN, mode: "legacy", related: [] });

  it("keeps plain /media/<uuid> body images and emits no og:image (Phase 1 behaviour)", () => {
    expect(legacyHtml).toContain(`src="/media/${CATHEDRAL_ID}"`);
    expect(legacyHtml).not.toContain("/media/community/");
    expect(legacyHtml).not.toContain("og:image");
  });
});

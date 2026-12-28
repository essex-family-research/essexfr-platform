# Blog article checklist — every published research note

**Owner of this document:** Michael's rule (2026-12-27, brief §7). Read this
before writing, integrating, QA-ing or publishing a blog article, so every
article meets the standard without being asked twice.

The platform already ENFORCES most of this layout/SEO automatically (renderer

- curated data, since branch `feat/discover-slideshow-blog-polish`). Your job
  is to feed it the right inputs and run the checks at the bottom.

---

## 1. Before writing — inventory, research, images

- [ ] **Inventory / no duplication**: check `openspec/`, `docs/`, the dossiers
      and the existing `/blog` list — do not write a topic that already has an
      article or an approved research note in flight.
- [ ] **Muse Spark researches the topic** against the approved sources and
      records every claim + citation in the research dossier first. The writer
      asserts nothing that is not in the dossier (no dates, figures, people or
      archive references from elsewhere).
- [ ] **Muse Spark finds and verifies the two photographs**: each one checked
      on its source file page (author + licence match the dossier), downloaded
      with a proper User-Agent, licence recorded (`CC BY…`). Caption grammar is
      fixed and must be used verbatim:
      `*Title — description. Photo: Author, Licence, via Wikimedia Commons (URL)*`
      (description optional: `*Title. Photo: …*`).
- [ ] **Roles**: ONE MiMo Flash writes + integrates + tests the article; the
      platform auto-publishes it to Discover; **DeepSeek QA** runs the QA
      pass; **Muse Spark checks and polishes every page** before anyone
      reports “done”. Nothing is reported done before Muse Spark's polish.

## 2. Writing the article (markdown)

- [ ] Body is platform-safe markdown only: no raw HTML; images are
      `![alt](media-key)` placeholders resolved to same-origin
      `/media/<uuid>` at publish; every image has descriptive alt text.
- [ ] Section headings use `##` (the renderer normalises levels so the page
      keeps one `h1` and never skips a heading level).
- [ ] End matter, in this order, verbatim section names:
      `## Editorial verification notes` then `## Independent supporting
    sources` with numbered live URLs — the renderer stops tagging terms at
      that point and autolinks the URLs.
- [ ] Reference markers in prose are written `[1]`, `[2]`… (rendered as a
      burgundy superscript).

## 3. Layout the platform renders (verify, don't rebuild)

For every article these are automatic; spot-check them on the preview:

- [ ] Two images alternate **left / right** by order (image 1 left, image 2
      right), text wraps around them; on phones they stack full-width with no
      overflow and no dead whitespace.
- [ ] Both figures (and their IMAGE DETAILS / term-popover thumbnails) serve
      the approved WebP **same-origin** at
      `/media/community/<file>.webp` — `src/media/community-webp.ts` maps
      `/media/<uuid>` → file and the fixed **20-file allowlist** route in
      `src/app.ts` proxies to `public-media.essexfr.org`. `width`/`height`
      attrs are the MEASURED WebP dims (`FIGURE_DIMS_BY_MEDIA_ID`). Page CSP
      keeps `img-src 'self'` — never widen CSP to reach an image host.
- [ ] Overlay on the image shows **only the image title**, centred near the
      bottom, light gradient — no caption/credit line under the image.
- [ ] Hover / keyboard focus / tap opens the white **IMAGE DETAILS popover
      BELOW the image** (~12px gap): burgundy `IMAGE DETAILS` kicker, serif
      title, description, `Source:` + author/licence + live Wikimedia link.
      Closes on leave / Escape / outside tap.
- [ ] **Term popovers**: dotted burgundy underline on the FIRST body
      occurrence only (never headings, captions or end matter), popover with
      PLACE/PERSON/TERM kicker, serif title, short plain-English explanation,
      an article thumbnail + small credit where it fits, and burgundy italic
      `Read more →` to the article's recorded source. Terms come ONLY from
      the curated list in `src/blog/article-terms.ts` (Muse Spark approves
      additions); wording absent from the body is skipped and logged —
      never edit content to force a match.
- [ ] Breadcrumb is `Home › Blog › …` (chevron ›, grey, left, no eyebrow
      repeat); sections are separated by background, never by rules.
- [ ] References block: left-aligned, compact, `[n]` burgundy, links live.
- [ ] **Related Articles** at the end: ONE reusable component
      (`src/blog/related-articles.ts` — markup + CSS + script): continuous
      crawl that rests on hover/focus/touch/hidden tab (reduced-motion stays
      static), image cards with cover + summary on desktop, stacked
      thumbnail rows with prev/next buttons on mobile.

## 4. Discover card (slideshow)

- [ ] The article's Discover card shows a **crossfade slideshow of its 2
      images every 3.6 s** with clearly visible dots on mobile AND desktop.
- [ ] Behaviour baked into `src/community/guest-script.ts`: per-card stagger
      (no lockstep), slide 2 loads eagerly, one touch advances a slide and
      the card auto-resumes after a few seconds (scrolling never kills it),
      hover pauses + leaving hover resumes, hidden tab pauses every card and
      the visible tab resumes them, `prefers-reduced-motion` never autoplays.
- [ ] Bottom scrim is strong enough that the white title reads on bright
      photos.

## 5. SEO + social share (per article)

- [ ] Curated entry added in `src/blog/article-seo.ts`:
      `description` (an honest 140–160 character summary of the article) and
      `ogImage` = the article's social-card dimensions (the approved
      `<slug>-og-1200x630.webp` card is exactly 1200×630 — never guess).
- [ ] Every image registered in `src/media/community-webp.ts` (WebP cutover
      2026-12-27): `/media/<uuid>` → `-<n>-1600.webp` file, MEASURED
      `width`/`height` (`FIGURE_DIMS_BY_MEDIA_ID` — reserves the image box,
      no layout jump) and the file inside the 20-name proxy allowlist. Only
      files in Michael's approved upload set; a NEW R2 upload needs its own
      approval first.
- [ ] The page then emits: unique title tag + meta description; absolute
      canonical + `og:url` on `https://www.essexfamilyresearch.org` (slug
      unchanged); `og:type=article` with `og:title/description/url/site_name`;
      `og:image` = the article's approved og WebP card as an ABSOLUTE
      `https://public-media.essexfr.org/media/astro-public/community/<slug>-og-1200x630.webp`
      URL that returns **GET 200 unauthenticated, `image/webp`, real
      `og:image:width/height` (1200×630) and the first body image's
      `og:image:alt`** (a slug WITHOUT an approved card must be flagged in
      evidence with a proposed ≥1200×630 export + approval — never upload R2
      unapproved); `article:published_time` (+ modified) and `article:tag` from
      real taxonomy; **Twitter `summary_large_image`** with title/description/
      image+alt; **JSON-LD `BlogPosting` + `BreadcrumbList`** from real data;
      exactly **one `h1`**, correct heading levels, alt text on every image.
- [ ] `/community` keeps its own OG/Twitter card with a real representative
      image.
- [ ] Preview keeps `noindex, nofollow` (header `X-Robots-Tag` too) —
      metadata is cutover-ready; removing the guardrail is a separate,
      approved step.

## 6. Machine-checkable regression tests (run these; CI runs the first group)

Unit tests (CI: `pnpm typecheck && pnpm test && pnpm build`):

- Slideshow logic (timers, stagger, touch/hover/visibility handlers, script
  hash): `src/community/guest-script.test.ts`.
- Image + term popovers exist in rendered HTML with the right markup
  (alternating sides, IMAGE DETAILS popover, first-occurrence term rule,
  autolinked references, heading normalisation, caption typo/URL fixes):
  `src/research/markdown.test.ts`.
- OG/Twitter/canonical/JSON-LD/related-articles on the article route + CSP
  with both script hashes: `src/blog/blog.test.ts`.
- Curated data shape (10-slug coverage, 140–160 descriptions, real
  dimensions): `src/blog/article-data.test.ts`.
- Article script hygiene + hash: `src/blog/article-script.test.ts`.
- Legacy rollback stays byte-exact: `src/shell/rollback.test.ts`.

Time-based browser tests (workspace QA kit, Playwright Chromium+WebKit —
re-run against a preview/evidence site when the slideshow or popovers
change): `tools/verify-slideshow-after.mjs` (≥3 cards change over time, incl.
after touch-scroll; hover/hidden-tab pause), `tools/verify-blog.mjs`
(10 articles × 1440/834/390 screenshots, overflow, figure/term popovers
hover+touch, related rotation, axe 0, console clean), `tools/verify-seo.mjs`
(10/10 meta table, og:image 200 + real dimensions, Facebook/X share-card
mocks).

## 7. Sign-off

- [ ] `pnpm typecheck && pnpm test && pnpm build` green (CI green on the PR).
- [ ] DeepSeek QA pass done.
- [ ] Muse Spark has checked and polished THIS page.
- [ ] Branch pushed + PR opened with the exact SHA + evidence link; merge
      happens only on **QA PASS for that exact SHA**, then verify the preview
      deploy and smoke the guest `/community` page.

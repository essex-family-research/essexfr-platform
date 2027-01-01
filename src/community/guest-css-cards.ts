/**
 * OWNER: Agent 3 — Cards, Grid/List & Accessibility (Wave 0 placeholder
 * carrying the existing card, grid/list, slideshow dots and reveal rules so
 * the concatenated GUEST_CSS output stays equivalent).
 *
 * Wave 1 adds card/grid/list slideshow, focus and accessibility styles here;
 * new rules must use the Agent 1 design adapter custom properties
 * (`var(--disc-*)`) and no raw colour literals.
 */
export const GUEST_CSS_CARDS = `
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}
/* platform (grid/list): the card's media layer (slideshow images + scrim +
   dots) is its own box — absolutely filling the card in grid mode, exactly
   as before this wrapper existed. */
.card .media{position:absolute;inset:0}
.card.feat{grid-column:span 2;aspect-ratio:auto;min-height:340px}
.card.feat h3{font-size:30px;max-width:520px}
.card.feat p{max-width:480px}
.card{position:relative;border-radius:28px;overflow:hidden;aspect-ratio:4/3.55;background:#1d1d1f;transition:transform .45s cubic-bezier(.2,.8,.2,1),box-shadow .45s;min-width:0}
.card:hover{transform:translateY(-6px);box-shadow:0 24px 48px rgba(0,0,0,.22)}
.card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .8s cubic-bezier(.2,.8,.2,1)}
.card:hover img{transform:scale(1.06)}
/* platform polish 2026-12-27: deeper bottom scrim so white titles stay
   readable over bright photographs (Michael's iPhone review). */
.card .scrim{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.2),transparent 30%,rgba(10,6,7,.62) 48%,rgba(10,6,7,.9) 74%,rgba(10,6,7,.97))}
.tag{position:absolute;top:16px;left:16px;font-size:11.5px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:#fff;background:rgba(20,12,13,.34);-webkit-backdrop-filter:blur(14px) saturate(160%);backdrop-filter:blur(14px) saturate(160%);border-radius:980px;padding:6px 12px}
.card .bd{position:absolute;left:0;right:0;bottom:0;padding:26px 22px 22px;background:linear-gradient(180deg,transparent,rgba(10,6,7,.66) 24%,rgba(10,6,7,.88));color:#fff;display:flex;flex-direction:column;gap:8px}
.card h3{font-family:Georgia,"Times New Roman",serif;font-size:23px;text-shadow:0 1px 3px rgba(0,0,0,.55),0 2px 14px rgba(0,0,0,.5);line-height:1.18;font-weight:600;letter-spacing:-.01em;text-wrap:balance;overflow-wrap:break-word}
.card p{font-size:14.5px;line-height:1.42;color:rgba(255,255,255,.92);text-shadow:0 1px 3px rgba(0,0,0,.5),0 1px 10px rgba(0,0,0,.45);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:break-word}
.card h3 a{color:#fff}
.meta{margin-top:6px;display:flex;align-items:center;gap:8px;font-size:13px;color:rgba(255,255,255,.72);white-space:nowrap}
.av{width:26px;height:26px;border-radius:50%;background:rgba(255,255,255,.22);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:#fff;display:grid;place-items:center;font-size:10.5px;font-weight:700}
.meta b{color:#fff;font-weight:600;overflow:hidden;text-overflow:ellipsis}
.card.slide img{opacity:0;transition:opacity 1.1s ease,transform .8s cubic-bezier(.2,.8,.2,1)}
.card.slide img.on{opacity:1}
/* platform polish 2026-12-27: larger, higher-contrast indicator dots */
.dots{position:absolute;top:18px;right:18px;display:flex;gap:7px;z-index:2}
.dots i{width:9px;height:9px;border-radius:50%;background:rgba(255,255,255,.55);box-shadow:0 0 0 1.5px rgba(10,6,7,.4),0 1px 4px rgba(0,0,0,.4);transition:background .4s,transform .4s}
.dots i.on{background:#fff;transform:scale(1.3);box-shadow:0 0 0 1.5px rgba(10,6,7,.55),0 1px 5px rgba(0,0,0,.5)}
/* 4) Apple-style reveal */
.js .rv{opacity:0;transform:translateY(28px);transition:opacity .9s cubic-bezier(.2,.7,.2,1),transform .9s cubic-bezier(.2,.7,.2,1)}
.js .rv.in{opacity:1;transform:none}
/* task 4.6: transform-only reveal — text stays at opacity 1 at every
   sampled timestamp (the reduced-motion block below still disables motion;
   the pinned legacy rule above remains for the pre-split CSS contract). */
.js .rv{opacity:1;transform:translateY(28px);transition:transform .9s cubic-bezier(.2,.7,.2,1),box-shadow .45s}
.hero h1,.hero .sub,.hero .search,.hero .chips,.hero .parishes{animation:rise 1s cubic-bezier(.2,.7,.2,1) both}
.hero .sub{animation-delay:.08s}.hero .search{animation-delay:.16s}.hero .chips{animation-delay:.24s}.hero .parishes{animation-delay:.32s}
@keyframes rise{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.js .rv{opacity:1;transform:none;transition:none}.hero h1,.hero .sub,.hero .search,.hero .chips,.hero .parishes{animation:none}.card.slide img{transition:none}}
@media(prefers-reduced-motion:reduce){.card,.card img{transition:none}.card:hover{transform:none}.card:hover img{transform:none}}
@media(max-width:760px){
 .grid{grid-template-columns:1fr}.card.feat{grid-column:auto;min-height:300px}
 /* QA round 2: featured card title smaller on phones (max 3 lines), excerpt 2. */
 .card.feat h3{font-size:21px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
 .card.feat p{-webkit-line-clamp:2}
 /* QA round 2: slideshow dots — smaller, dimmer, tucked to a subtler corner. */
 .dots{top:12px;right:12px;gap:5px}
 .dots i{width:6px;height:6px;background:rgba(255,255,255,.42);box-shadow:0 0 0 1px rgba(10,6,7,.28)}
 .dots i.on{background:rgba(255,255,255,.82);transform:scale(1.15);box-shadow:0 0 0 1px rgba(10,6,7,.36)}
}
/* ---------------------------------------------------------------------- *
 * platform (grid/list, brief 2026-12-28): LIST MODE.
 * #discover-results.g-view-list = one column of horizontal row cards
 * (220px image column left, text right; stacked under 768px). Same markup,
 * same 2-image slideshow + dots, same tag/author/title/excerpt/href as grid
 * — mode is pure CSS, so search/filter/load-more cards rendered at runtime
 * follow the current mode automatically.
 * ---------------------------------------------------------------------- */
.g-view-list .grid{grid-template-columns:1fr}
.g-view-list .card,.g-view-list .card.feat{grid-column:auto;aspect-ratio:auto;min-height:200px;display:grid;grid-template-columns:220px minmax(0,1fr);background:#fff;border-radius:20px;box-shadow:0 1px 3px rgba(0,0,0,.07)}
/* Cover-less card: no image column, the text spans the full row. */
.g-view-list .card:not(:has(img)){grid-template-columns:minmax(0,1fr)}
.g-view-list .media{position:relative;align-self:stretch;min-height:0;background:#1d1d1f}
.g-view-list .media:not(:has(img)){display:none}
.g-view-list .card .bd{position:static;background:none;color:#1d1d1f;padding:20px 22px;gap:6px;justify-content:center}
.g-view-list .card h3{font-size:22px;text-shadow:none}
.g-view-list .card.feat h3{font-size:22px;max-width:none}
.g-view-list .card h3 a{color:#1d1d1f}
.g-view-list .card p{color:#5f5f64;text-shadow:none;max-width:none;-webkit-line-clamp:3}
.g-view-list .tag{background:#1d1d1f;color:#fff;-webkit-backdrop-filter:none;backdrop-filter:none}
.g-view-list .meta{color:#5f5f64}
.g-view-list .meta b{color:#1d1d1f}
.g-view-list .av{background:#1d1d1f;color:#fff}
/* Phones: the row card stacks — 16:10 image band on top, text below; the
   section head wraps so the toggle never overflows the 390px viewport. */
@media(max-width:767px){
 .g-view-list .card,.g-view-list .card.feat{grid-template-columns:minmax(0,1fr);min-height:0}
 .g-view-list .media{aspect-ratio:16/10}
}
/* ---------------------------------------------------------------------- *
 * task 4.1–4.6: stretched link, truthful featured, real metadata,
 * grid/list metadata density, slideshow pause control, focus/tap targets
 * and transform-only reveal. New rules consume the Agent 1 design adapter
 * custom properties only (no raw colour literals; no new borders).
 * ---------------------------------------------------------------------- */
.card{scroll-margin-top:80px}
/* Stretched title link: the anchor pseudo-element fills the positioned card
   so the whole card is one link hit area (identical in grid and list). */
.card h3 a::after{content:"";position:absolute;inset:0;z-index:1}
.card h3 a:focus-visible{outline:none}
.card h3 a:focus-visible::after{outline:2px solid var(--disc-color-on-ink);outline-offset:-2px;box-shadow:inset 0 0 0 4px var(--disc-color-ink)}
.card:focus{outline:2px solid var(--disc-color-ink);outline-offset:2px}
.card:focus-visible{outline:2px solid var(--disc-color-ink);outline-offset:2px}
/* Decorative dots paint above the link layer but ignore pointer events so
   clicks/taps pass through to the stretched link; the pause control below
   sits on a higher layer and stays operable. */
.card .dots{pointer-events:none}
.card .meta{flex-wrap:wrap;row-gap:2px;white-space:normal;min-width:0}
.meta time{white-space:nowrap}
/* Slideshow pause/play control: sibling of the anchor, above the stretched
   pseudo-element (z-index 2 > 1); 40px desktop / 44px mobile target. */
.card-slide-toggle{position:absolute;top:12px;right:12px;z-index:2;display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;min-width:40px;min-height:40px;padding:0;border-radius:var(--disc-radius-pill);background:var(--disc-color-surface);color:var(--disc-color-ink);cursor:pointer}
.card-slide-toggle:hover{background:var(--disc-color-band)}
.card-slide-toggle:focus-visible{outline:2px solid var(--disc-color-ink);outline-offset:2px;box-shadow:0 0 0 2px var(--disc-color-surface)}
.card.slide .dots{right:64px}
/* Keep the tag chip clear of the pause control in both grid and list. */
.card.slide .tag{right:76px}
/* CSS-drawn pause bars / play triangle (no glyph, no new icon registry). */
.slide-toggle-icon{display:block;position:relative;width:12px;height:12px}
.slide-toggle-icon::before,.slide-toggle-icon::after{content:"";position:absolute;top:0;width:3px;height:12px;background:currentColor;border-radius:1px}
.slide-toggle-icon::before{left:2px}
.slide-toggle-icon::after{right:2px}
.card-slide-toggle[aria-pressed="true"] .slide-toggle-icon::before,.card-slide-toggle[data-slide-manual="true"] .slide-toggle-icon::before{left:2px;width:9px;height:12px;clip-path:polygon(0 0,100% 50%,0 100%);border-radius:0}
.card-slide-toggle[aria-pressed="true"] .slide-toggle-icon::after,.card-slide-toggle[data-slide-manual="true"] .slide-toggle-icon::after{display:none}
/* Facets: one real labelled chip per facet; grid shows the first two,
   list shows every available facet with its visible kind label. */
.card-facets{display:flex;flex-wrap:wrap;align-items:center;gap:6px;list-style:none;margin:2px 0 0;padding:0;min-width:0}
.card-facets li{display:inline-flex;align-items:baseline;gap:4px;max-width:100%;padding:3px 8px;border-radius:var(--disc-radius-pill);background:var(--disc-color-band);color:var(--disc-color-ink);font-size:11.5px;line-height:1.35;overflow-wrap:break-word}
.card-facets li:nth-child(n+3){display:none}
.facet-kind-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}
/* List mode: metadata-dense row — all facets visible, kind labels shown,
   author + reading time + date in the meta row; image column stays 220px
   on desktop and stacks under 768px (existing rule above). */
.g-view-list .card-facets{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
.g-view-list .card-facets li{display:inline-flex;font-size:12.5px;padding:3px 9px}
.g-view-list .card-facets li:nth-child(n+3){display:inline-flex}
.g-view-list .facet-kind-sr{position:static;width:auto;height:auto;overflow:visible;clip:auto;clip-path:none;white-space:normal;color:var(--disc-color-muted);font-weight:600}
.g-view-list .card .meta{flex-wrap:wrap;white-space:normal}
.g-view-list .card-slide-toggle{left:168px;right:auto;top:auto;bottom:12px}
@media(max-width:760px){
 .card-slide-toggle{width:44px;height:44px;min-width:44px;min-height:44px;top:10px;right:10px}
}
@media(max-width:767px){
 .g-view-list .card-slide-toggle{left:auto;right:10px;top:10px;bottom:auto;width:44px;height:44px;min-width:44px;min-height:44px}
}

/* platform: transform-only hero rise (text opacity stays 1 throughout) */
@keyframes rise{from{transform:translateY(22px)}to{transform:none}}`;
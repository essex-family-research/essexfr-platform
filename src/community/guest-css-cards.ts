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
`;

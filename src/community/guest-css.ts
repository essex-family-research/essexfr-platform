/**
 * GUEST_CSS — styles for the guest (signed-out) Discover page at /community.
 *
 * This is the APPROVED mockup (`mockup-community.html`, 2026-12-26) translated
 * into the platform, rule for rule: the same type scale, colours, spacing and
 * animations (thin frosted menubar, white-washed Thorndon hero, rounded
 * search bar, facet chips, #f5f5f7 band with image-led 28px-radius cards,
 * scrim, serif titles, CTA and footer). Burgundy #8b071c appears ONLY on the
 * Create account button (`.btn`); Search, active chips and the active
 * Community link are neutral black. Only additive rules the mockup did not
 * need are marked "platform:" (skip link, dropdown menus, states, mobile
 * menu groups). The page is a standalone document: it does not include the
 * design-system tokens or SHELL_CSS, so the mockup's literal values are the
 * single source here. The signed-in Discover feed keeps COMMUNITY_CSS.
 */
export const GUEST_CSS = `
*,*::before,*::after{box-sizing:border-box;margin:0}
html{-webkit-text-size-adjust:100%}
body{overflow-x:hidden;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#1d1d1f;background:#fff;font-size:17px;line-height:1.47;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
button,input{font:inherit;color:inherit}
/* platform: skip link (keyboard users) */
.skip-link{position:absolute;left:-9999px;top:0;z-index:30;background:#1d1d1f;color:#fff;padding:10px 16px;border-radius:0 0 12px 0;font-size:14.5px}
.skip-link:focus{left:0}
.bar{position:sticky;top:0;z-index:9;background:rgba(251,251,253,.82);-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px)}
.bar-in{max-width:1120px;margin:auto;padding:0 22px;height:56px;display:flex;align-items:center;gap:28px}
.brand{display:flex;align-items:center;gap:9px;font-weight:600;font-size:16px;letter-spacing:-.01em;white-space:nowrap}
.brand img{width:30px;height:30px}
nav{display:flex;gap:26px;margin:auto;font-size:14.5px;color:#333336}
nav a{padding:6px 2px}nav a.on{color:#1d1d1f;font-weight:700}
/* platform: Collections / Mysteries dropdowns (real links, work without JS) */
.g-drop{position:relative}
.g-drop summary{list-style:none;cursor:pointer;padding:6px 2px;display:inline-flex;align-items:center;gap:3px;white-space:nowrap}
.g-drop summary::-webkit-details-marker{display:none}
.g-drop summary svg{width:11px;height:11px;transition:transform .25s}
.g-drop[open] summary{color:#1d1d1f;font-weight:700}
.g-drop[open] summary svg{transform:rotate(180deg)}
.g-drop-panel{position:absolute;top:calc(100% + 2px);left:-12px;z-index:20;min-width:210px;display:flex;flex-direction:column;gap:2px;padding:10px;border-radius:18px;background:rgba(251,251,253,.96);-webkit-backdrop-filter:blur(20px) saturate(180%);backdrop-filter:blur(20px) saturate(180%);box-shadow:0 12px 40px rgba(0,0,0,.14);font-size:15px;color:#1d1d1f}
.g-drop-panel a{padding:10px 12px;border-radius:12px;white-space:nowrap}
.g-drop-panel a:hover{background:#f5f5f7}
.actions{display:flex;align-items:center;gap:16px;font-size:14.5px;white-space:nowrap}
.actions .signin{display:inline-flex;align-items:center;min-height:24px;padding:6px 2px}
.btn{display:inline-block;background:#8b071c;color:#fff;border-radius:980px;padding:8px 17px;font-weight:600;font-size:14.5px;cursor:pointer}
/* platform: neutral black pill for non-Create-account buttons (Search, Show Latest, Load more) */
.btn--dark{background:#1d1d1f;color:#fff}
.burger{display:none;font-size:22px;position:relative}
.burger summary{list-style:none;cursor:pointer;padding:6px;min-width:44px;min-height:44px;display:inline-flex;align-items:center;justify-content:center}
.burger summary::-webkit-details-marker{display:none}
.mnav{position:absolute;right:0;top:48px;background:rgba(251,251,253,.96);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);border-radius:18px;box-shadow:0 12px 40px rgba(0,0,0,.14);padding:14px 18px;display:flex;flex-direction:column;gap:4px;font-size:16px;min-width:210px;max-height:calc(100vh - 72px);max-height:calc(100dvh - 72px);overflow-y:auto}
.mnav a{padding:9px 4px;display:flex;align-items:center;min-height:44px}
.mnav a.on{color:#1d1d1f;font-weight:700}
.mnav hr{border:0;border-top:1px solid #e8e8ed;margin:6px 0}
.mnav .btn{text-align:center;margin-top:6px;justify-content:center}
/* platform: Collections / Mysteries groups inside the burger menu */
.mnav-label{padding:8px 4px 2px;font-size:11.5px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:#86868b}
.mnav a.mnav-sub{padding:8px 4px 8px 16px}
.wrap{max-width:1120px;margin:auto;padding:0 22px}
.hero{padding-top:30px;padding-bottom:22px;text-align:center;position:relative}
.hero::before{content:"";position:absolute;top:-56px;bottom:0;left:calc(50% - 50vw);right:calc(50% - 50vw);background:linear-gradient(180deg,rgba(255,255,255,.93),rgba(255,255,255,.97) 70%,#fff),url("/hero-thorndon.webp") center 32%/cover;z-index:-1}
.parishes{margin-top:18px;font-family:Georgia,serif;font-style:italic;font-size:14.5px;color:#a1a1a6;letter-spacing:.02em}
h1{font-size:42px;line-height:1.07;font-weight:700;letter-spacing:-.022em}
.sub{margin:10px auto 0;max-width:640px;font-size:18.5px;color:#6e6e73;line-height:1.4}
.search{margin:24px auto 0;max-width:min(680px,100%);width:100%;display:flex;align-items:center;gap:8px;background:#fbfbfd;border:1.5px solid #c9c9cf;border-radius:980px;padding:6px 6px 6px 22px;transition:border-color .3s,box-shadow .3s}
.search:focus-within{border-color:#86868b;box-shadow:0 0 0 4px rgba(29,29,31,.06)}
.search svg{flex:none;color:#86868b}
.search input{flex:1;border:0;background:none;font:inherit;font-size:16.5px;outline:none;min-width:0;color:#1d1d1f}
.search input::placeholder{color:#86868b;opacity:1}
.search button{border:0;background:#1d1d1f;color:#fff;font:inherit;font-weight:600;font-size:15px;border-radius:980px;padding:11px 24px;cursor:pointer}
.chips{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;max-width:100%;margin-top:14px}
.chip{display:inline-flex;align-items:center;font-size:14.5px;padding:8px 16px;border-radius:980px;background:#f5f5f7;color:#333336;cursor:pointer}
a.chip:hover{background:#ebebef}
.chip.on{background:#1d1d1f;color:#fff;font-weight:600}
.chip--off{opacity:.55;cursor:default;color:#86868b}
a.chip--off:hover{background:#f5f5f7}
/* platform: Themes menu (real THEME facet links; <details> works without JS) */
.g-themes{position:relative;display:inline-flex}
.g-themes summary{list-style:none}
.g-themes summary::-webkit-details-marker{display:none}
.g-themes summary svg{width:10px;height:10px;margin-left:4px}
.g-themes-menu{position:absolute;top:calc(100% + 8px);left:50%;transform:translateX(-50%);z-index:20;min-width:220px;max-height:320px;overflow-y:auto;display:flex;flex-direction:column;gap:2px;padding:10px;border-radius:18px;background:#fff;box-shadow:0 12px 40px rgba(0,0,0,.14)}
.g-themes-menu a{padding:10px 14px;border-radius:12px;font-size:15px;color:#1d1d1f;white-space:nowrap}
.g-themes-menu a:hover{background:#f5f5f7}
.band{background:#f5f5f7;margin-top:26px;padding:36px 0 52px}
.sec-head{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:22px}
h2{font-size:30px;font-weight:700;letter-spacing:-.018em}
/* platform: darkened #6e6e73 → #5f5f64 so "Sorted by Newest" clears axe
   color-contrast 4.5:1 on the #f5f5f7 band (was 4.26 mid-reveal, 4.66 at
   rest — no margin); same hue family as the mockup grey. */
.sort{font-size:14.5px;color:#5f5f64}.sort b{color:#1d1d1f}
/* platform (grid/list): section-head right side = the static sort label PLUS
   the restored grid/list view toggle (pre-sync Discover position: straight
   after "Sorted by Newest"). */
.sec-tools{display:flex;align-items:center;justify-content:flex-end;gap:14px;flex-wrap:wrap}
/* platform (grid/list): the view toggle, BLACK per Michael 01:02 — active =
   black pill + white glyph, inactive = white pill + dark-grey glyph, hover =
   light grey, focus = black ring. The control (and its icons, which follow
   currentColor) uses only black/white/grey — no accent colour on it in any
   state (guest.test.ts pins the sheet's one red hex to the Create-account
   button style). */
.discover-viewtoggle{display:inline-flex;gap:8px}
.discover-viewbtn{display:inline-flex;align-items:center;justify-content:center;min-width:48px;min-height:48px;padding:8px;border-radius:980px;background:#fff;color:#3f3f44;cursor:pointer;box-shadow:0 1px 2px rgba(0,0,0,.08);transition:background-color .2s ease,color .2s ease,box-shadow .2s ease}
.discover-viewbtn:hover{background:#e7e7ea;color:#1d1d1f}
.discover-viewbtn:focus{outline:2px solid #1d1d1f;outline-offset:2px}
.discover-viewbtn[aria-pressed="true"]{background:#000;color:#fff;box-shadow:0 1px 3px rgba(0,0,0,.28)}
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
.cta{padding:64px 24px;text-align:center;overflow-wrap:break-word}
.cta h2{font-size:34px;line-height:1.12;letter-spacing:-.02em;text-wrap:balance}.cta p{color:#6e6e73;margin:12px auto 24px;max-width:min(520px,100%);font-size:18px;padding:0 4px}
.cta .btn{display:inline-block;padding:13px 28px;font-size:16px}
footer{background:#f5f5f7;color:#6e6e73;font-size:13.5px;padding:36px 0 44px}
.f-in{max-width:1120px;margin:auto;padding:0 22px;display:flex;gap:40px;flex-wrap:wrap;justify-content:space-between}
footer b{color:#333336}
/* platform: honest empty / error / load-more states (same palette + type scale) */
.g-results{display:block;min-width:0}
.g-status{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}
.g-empty,.g-error{background:#fff;border-radius:28px;padding:56px 28px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:12px}
.g-empty h3,.g-error h3{font-family:Georgia,"Times New Roman",serif;font-size:30px;line-height:1.15;font-weight:600;letter-spacing:-.01em;color:#1d1d1f;text-wrap:balance;max-width:22em}
.g-empty p,.g-error p{color:#6e6e73;font-size:17px;line-height:1.45;max-width:34em}
.g-empty .btn,.g-error .btn{margin-top:8px;padding:12px 24px;font-size:15.5px}
.g-more{margin-top:26px;text-align:center}
.g-more .btn{padding:11px 24px;font-size:15px}
/* platform: tablet widths (761–880px) keep the desktop type/layout but cannot
   fit brand + nav + actions on one 56px row, so the menubar collapses to the
   burger there (the mockup's 760px block below keeps its exact rules). */
@media(max-width:880px){nav.g-nav,.actions{display:none}.burger{display:block;margin-left:auto}}
@media(max-width:760px){
 nav.g-nav,.actions{display:none}.burger{display:block;margin-left:auto}
 .bar-in{gap:14px}.hero{padding-top:24px;padding-bottom:18px}h1{font-size:34px}.sub{font-size:17px}.parishes{display:none}
 .search{padding-left:16px}.search button{padding:10px 18px}
 .grid{grid-template-columns:1fr}.card.feat{grid-column:auto;min-height:300px}
 /* QA round 2: featured card title smaller on phones (max 3 lines), excerpt 2. */
 .card.feat h3{font-size:21px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
 .card.feat p{-webkit-line-clamp:2}
 /* QA round 2: slideshow dots — smaller, dimmer, tucked to a subtler corner. */
 .dots{top:12px;right:12px;gap:5px}
 .dots i{width:6px;height:6px;background:rgba(255,255,255,.42);box-shadow:0 0 0 1px rgba(10,6,7,.28)}
 .dots i.on{background:rgba(255,255,255,.82);transform:scale(1.15);box-shadow:0 0 0 1px rgba(10,6,7,.36)}
 .band{padding:30px 0 44px}h2{font-size:24px}.sec-head{align-items:center;gap:14px}.sort{white-space:nowrap;flex:none;font-size:13.5px}
 .chips{justify-content:flex-start;flex-wrap:nowrap;overflow-x:auto;padding:2px 28px 6px 2px;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 88%,transparent);mask-image:linear-gradient(90deg,#000 88%,transparent)}.chips::-webkit-scrollbar{display:none}.chip{white-space:nowrap;flex:none}
 .chips:has(.g-themes[open]){-webkit-mask-image:none;mask-image:none}
 .g-themes-menu{position:fixed;left:12px;right:12px;top:auto;bottom:16px;transform:none;min-width:0}
 .g-empty,.g-error{padding:44px 22px}.g-empty h3,.g-error h3{font-size:25px}
}
/* platform (discover-sync): INSIDE the dashboard shell the hero's viewport
   bleed (50vw from a sidebar-shifted centre) overflows the page to the right
   (measured 1570px > 1440px). The wash stays anchored to the main region
   instead — same image, same gradient, zero horizontal overflow. Guest pages
   are unaffected (selector only matches inside .dash-main). */
@media(min-width:761px){.dash-main .hero{isolation:isolate}.dash-main .hero::before{left:0;right:0}}
/* platform: very narrow phones (<=400px) — keeps the longest typing hint
   ("Keyword — “wills 1650”") inside the input so the placeholder is never
   truncated at 360px. */
@media(max-width:400px){.search input{font-size:15px}}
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
@media(max-width:760px){.sec-head{flex-wrap:wrap;gap:10px}.sec-tools{width:100%;justify-content:space-between}}
`;

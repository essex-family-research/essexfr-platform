/**
 * OWNER: Agent 1 — Core & Navigation
 *
 * Discover core styles: reset/type, mockup menubar + dropdown menus, hero,
 * search bar, CTA, footer, base results region, tablet/mobile shell rules,
 * and the generic picker overlay / bottom-sheet rules (task 1.4).
 * Concatenated by `guest-css.ts` (adapter → core → filters → cards).
 *
 * New overlay rules consume ONLY the design adapter custom properties
 * (`var(--disc-*)`); existing pinned mockup rules keep their exact literal
 * output so the legacy GUEST_CSS contract tests stay green.
 */
export const GUEST_CSS_CORE = `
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
/* platform (task 1.4): generic picker overlays live OUTSIDE the .chips
   scroller (sibling #discover-overlays) so the mobile overflow/mask ancestor
   can never clip them. Native Popover API is used when available; the JS
   positions the panel fixed from the trigger rect and clamps it to the
   viewport. Values come from the design adapter custom properties. */
.g-overlays{display:contents}
.g-overlay-panel{display:none;position:fixed;inset:auto;margin:0;z-index:40;min-width:220px;max-width:calc(100vw - 24px);max-height:min(320px,calc(100vh - 24px));overflow-y:auto;flex-direction:column;gap:2px;padding:var(--disc-space-panel);border-radius:var(--disc-radius-panel);background:var(--disc-color-surface);color:var(--disc-color-ink);box-shadow:var(--disc-shadow-overlay);font-size:15px;border-style:none;border-width:0}
.g-overlay-panel.is-open{display:flex}
.g-overlay-panel a{display:block;padding:10px 14px;border-radius:var(--disc-radius-option);color:var(--disc-color-ink);white-space:nowrap}
.g-overlay-panel a:hover{background:var(--disc-color-band)}
.g-overlay-panel a:focus-visible{outline:2px solid var(--disc-color-ink);outline-offset:-2px;background:var(--disc-color-band)}
.js .g-themes-fallback{display:none}
@media(max-width:760px){
 .g-overlay-panel{position:fixed;inset:auto 12px 12px 12px;width:auto;min-width:0;max-width:none;max-height:70dvh;overflow:auto;border-radius:var(--disc-radius-panel)}
}
.cta{padding:64px 24px;text-align:center;overflow-wrap:break-word}
.cta h2{font-size:34px;line-height:1.12;letter-spacing:-.02em;text-wrap:balance}.cta p{color:#6e6e73;margin:12px auto 24px;max-width:min(520px,100%);font-size:18px;padding:0 4px}
.cta .btn{display:inline-block;padding:13px 28px;font-size:16px}
footer{background:#f5f5f7;color:#6e6e73;font-size:13.5px;padding:36px 0 44px}
.f-in{max-width:1120px;margin:auto;padding:0 22px;display:flex;gap:40px;flex-wrap:wrap;justify-content:space-between}
footer b{color:#333336}
/* platform: results region shell (states live in the filters/results lane) */
.g-results{display:block;min-width:0}
.g-status{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}
.g-restore-notice{margin:14px 0 0;padding:10px 14px;border-radius:var(--disc-radius-option);background:var(--disc-color-surface);color:var(--disc-color-ink);font-size:14.5px}
/* platform: tablet widths (761–880px) keep the desktop type/layout but cannot
   fit brand + nav + actions on one 56px row, so the menubar collapses to the
   burger there (the mockup's 760px block below keeps its exact rules). */
@media(max-width:880px){nav.g-nav,.actions{display:none}.burger{display:block;margin-left:auto}}
@media(max-width:760px){
 nav.g-nav,.actions{display:none}.burger{display:block;margin-left:auto}
 .bar-in{gap:14px}.hero{padding-top:24px;padding-bottom:18px}h1{font-size:34px}.sub{font-size:17px}.parishes{display:none}
 .search{padding-left:16px}.search button{padding:10px 18px}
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
/* platform: stronger focus-within ring + 44px touch targets for the search field */
.search input{min-height:44px}
.search button{min-height:44px}
.search:focus-within{border-color:var(--disc-color-ink);box-shadow:0 0 0 2px color-mix(in srgb,var(--disc-color-ink) 35%,transparent)}
`;

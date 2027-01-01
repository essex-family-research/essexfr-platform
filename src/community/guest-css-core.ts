/**
 * OWNER: Agent 1 — Core & Navigation
 *
 * Discover core styles: reset/type, hero, search, CTA, footer (shared Menubar
 * v11 chrome comes from MENUBAR_CSS appended by `guest.ts`),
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
.btn{display:inline-block;background:#8b071c;color:#fff;border-radius:980px;padding:8px 17px;font-weight:600;font-size:14.5px;cursor:pointer}
/* platform: neutral black pill for non-Create-account buttons (Search, Show Latest, Load more) */
.btn--dark{background:#1d1d1f;color:#fff}
.wrap{max-width:1280px;margin:auto;padding:0 22px}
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
.f-in{max-width:1280px;margin:auto;padding:0 22px;display:flex;gap:40px;flex-wrap:wrap;justify-content:space-between}
footer b{color:#333336}
/* platform: results region shell (states live in the filters/results lane) */
.g-results{display:block;min-width:0}
.g-status{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}
.g-restore-notice{margin:14px 0 0;padding:10px 14px;border-radius:var(--disc-radius-option);background:var(--disc-color-surface);color:var(--disc-color-ink);font-size:14.5px}
/* Menubar v11 page standard: 16px side padding on phones (shared menubar
   chrome is rendered by MENUBAR_CSS appended after this sheet). */
@media(max-width:760px){
 .wrap{padding:0 16px}.f-in{padding:0 16px}
 .hero{padding-top:24px;padding-bottom:18px}h1{font-size:34px}.sub{font-size:17px}.parishes{display:none}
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

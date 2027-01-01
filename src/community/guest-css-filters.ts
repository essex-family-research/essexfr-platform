/**
 * OWNER: Agent 2 — Search, Filters & Sort (Wave 0 placeholder carrying the
 * existing chips/Themes band, view toggle and result-state rules so the
 * concatenated GUEST_CSS output stays equivalent).
 *
 * Wave 1 adds picker trigger/panel, active-filter pill, sort control and
 * state styles here; new rules must use the Agent 1 design adapter custom
 * properties (`var(--disc-*)`) and no raw colour literals.
 */
export const GUEST_CSS_FILTERS = `
.chips{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;max-width:100%;margin-top:14px}
.chip{display:inline-flex;align-items:center;font-size:14.5px;padding:8px 16px;border-radius:980px;background:#f5f5f7;color:#333336;cursor:pointer}
a.chip:hover{background:#ebebef}
.chip.on{background:#1d1d1f;color:#fff;font-weight:600}
.chip--off{opacity:.55;cursor:default;color:#86868b}
a.chip--off:hover{background:#f5f5f7}
/* platform: Themes menu (real THEME facet links; <details> works without JS;
   with JS the panels live in #discover-overlays and the controller opens
   them from the Themes trigger; this fallback is hidden under .js). */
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
/* platform: honest empty / error / load-more states (same palette + type scale) */
.g-empty,.g-error{background:#fff;border-radius:28px;padding:56px 28px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:12px}
.g-empty h3,.g-error h3{font-family:Georgia,"Times New Roman",serif;font-size:30px;line-height:1.15;font-weight:600;letter-spacing:-.01em;color:#1d1d1f;text-wrap:balance;max-width:22em}
.g-empty p,.g-error p{color:#6e6e73;font-size:17px;line-height:1.45;max-width:34em}
.g-empty .btn,.g-error .btn{margin-top:8px;padding:12px 24px;font-size:15.5px}
.g-more{margin-top:26px;text-align:center}
.g-more .btn{padding:11px 24px;font-size:15px}
@media(max-width:760px){
 .band{padding:30px 0 44px}h2{font-size:24px}.sec-head{align-items:center;gap:14px}.sort{white-space:nowrap;flex:none;font-size:13.5px}
 .chips{justify-content:flex-start;flex-wrap:nowrap;overflow-x:auto;padding:2px 28px 6px 2px;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 88%,transparent);mask-image:linear-gradient(90deg,#000 88%,transparent)}.chips::-webkit-scrollbar{display:none}.chip{white-space:nowrap;flex:none}
 .chips:has(.g-themes[open]){-webkit-mask-image:none;mask-image:none}
 .g-themes-menu{position:fixed;left:12px;right:12px;top:auto;bottom:16px;transform:none;min-width:0}
 .g-empty,.g-error{padding:44px 22px}.g-empty h3,.g-error h3{font-size:25px}
}
@media(max-width:760px){.sec-head{flex-wrap:wrap;gap:10px}.sec-tools{width:100%;justify-content:space-between}}
/* Wave 1 (tasks 3.1–3.6): pickers, active filters, sort control, heading
   count, loading indicator, restore notice, retry and empty actions. New
   rules consume ONLY design-adapter custom properties (var(--disc-*)); no
   raw colour literals and no border/border-* rules (guests CSS contract). */
.g-picker-label{display:inline-block;min-width:0}
.chip--picker{gap:4px}
.chip--picker svg{flex:none}
.g-active-filters{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;margin-top:14px;min-width:0;max-width:100%}
.g-active-filters[hidden]{display:none}
.g-active-pill{display:inline-flex;align-items:center;gap:2px;max-width:100%;min-height:36px;padding:4px 4px 4px 14px;border-radius:var(--disc-radius-pill);background:var(--disc-color-ink);color:var(--disc-color-on-ink);font-size:14px;font-weight:600}
.g-active-label{min-width:0;overflow-wrap:anywhere}
.g-active-remove{display:inline-flex;align-items:center;justify-content:center;flex:none;min-width:32px;min-height:32px;border-radius:var(--disc-radius-pill);color:var(--disc-color-on-ink);font-size:18px;line-height:1;cursor:pointer}
.g-active-remove:hover{background:var(--disc-color-body)}
.g-active-remove:focus-visible,.g-clear:focus-visible,.chip:focus-visible,.g-sort-select:focus-visible,.g-action:focus-visible{outline:2px solid var(--disc-color-ink);outline-offset:2px}
.g-clear{display:inline-flex;align-items:center;min-height:36px;padding:6px 12px;border-radius:var(--disc-radius-pill);color:var(--disc-color-ink);font-size:14px;font-weight:600;text-decoration:underline;cursor:pointer}
.g-clear:hover{background:var(--disc-color-band)}
.g-picker-panel a{display:flex;align-items:center;justify-content:space-between;gap:12px;white-space:normal;overflow-wrap:anywhere}
.g-overlay-panel a[aria-current="true"]{background:var(--disc-color-band);font-weight:600}
.g-option-count{flex:none;min-width:1.5em;text-align:right;font-size:13px;font-weight:600;color:var(--disc-color-muted)}
.sort-form{display:inline-flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;min-width:0;max-width:100%}
.sort-form .sort{cursor:pointer}
.g-sort-select{font:inherit;font-size:14px;min-height:36px;max-width:100%;padding:6px 10px;border-radius:var(--disc-radius-pill);background:var(--disc-color-surface);color:var(--disc-color-ink);cursor:pointer;-webkit-appearance:none;appearance:none}
.g-sort-apply{margin-left:2px}
.js .g-sort-apply{display:none}
.sec-title{min-width:0}
.g-count{margin:4px 0 0;color:var(--disc-color-muted);font-size:14.5px;font-weight:600}
.g-loading{display:flex;align-items:center;justify-content:center;gap:8px;margin:0 0 14px;color:var(--disc-color-muted);font-size:14.5px}
.g-loading[hidden]{display:none}
.g-spinner{flex:none;width:14px;height:14px;border-radius:50%;background:var(--disc-color-ink);opacity:.25;animation:g-pulse 1s ease-in-out infinite}
@keyframes g-pulse{0%,100%{opacity:.2}50%{opacity:.8}}
.g-results.is-loading .grid{opacity:.65;transition:opacity .2s ease}
.g-restore-notice{margin:0 0 16px;padding:12px 16px;border-radius:var(--disc-radius-option);background:var(--disc-color-band);color:var(--disc-color-ink);font-size:15px;overflow-wrap:anywhere}
.g-restore-notice[hidden]{display:none}
.g-start-over{margin:0 0 16px;text-align:center}
.g-actions,.g-empty-actions{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;margin-top:8px;max-width:100%}
.g-actions .btn,.g-empty-actions .btn{margin-top:0}
.g-action{display:inline-flex;align-items:center;justify-content:center;min-height:36px;max-width:100%;padding:8px 16px;border-radius:var(--disc-radius-pill);background:var(--disc-color-surface);color:var(--disc-color-ink);font-size:14.5px;font-weight:600;cursor:pointer;box-shadow:inset 0 0 0 1px var(--disc-color-line)}
.g-action:hover{background:var(--disc-color-band)}
.g-empty-remove{font-size:14px;padding:8px 14px}
@media(max-width:760px){
 .chips{max-width:100%}
 .chip{min-height:44px}
 .g-active-filters{justify-content:flex-start}
 .g-active-pill{min-height:44px}
 .g-active-remove{min-width:44px;min-height:44px}
 .g-clear{min-height:44px}
 .g-sort-select{min-height:44px}
 .g-action{min-height:44px}
 .g-empty-remove{min-height:44px}
 .g-overlay-panel a{min-height:44px}
 .g-actions,.g-empty-actions{width:100%}
 .sort-form{width:100%;justify-content:space-between}
}
@media(prefers-reduced-motion:reduce){
 .g-spinner{animation:none;opacity:.6}
 .g-results.is-loading .grid{transition:none}
}
`;

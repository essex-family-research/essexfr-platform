/**
 * `CONSOLE_CSS` — shared Admin stylesheet, scoped under `.adm` so it cannot
 * leak into the dashboard shell that hosts it.
 *
 * Visual authority: `docs/admin-mockup-v26.html` (burgundy #8b071c accent,
 * #fbfbfd page, #f5f5f7 tile, radius 20px / mockup shadow, compact controls,
 * the responsive cascade at 1020/980/820/760/560). Contract adjustments:
 *  - drawer/modal/tab transitions pinned to .5s cubic-bezier(.22,1,.36,1)
 *    (task contract) instead of the mockup's drawer curve;
 *  - `prefers-reduced-motion` override (mockup has none; platform must);
 *  - explicit horizontal-overflow guards so 1440/700/390/360 never scroll
 *    the page (minmax(0,…) grids, min-width:0 children, overflow caps);
 *  - `.pill-align` puts the status pill on the same baseline/height as the
 *    row's icon buttons (contract: "Published pill aligned with icon
 *    buttons").
 */
export const CONSOLE_CSS = `html, body { overflow-x: hidden; }

.adm {
  --red: #8b071c; --red-dark: #6d0516; --ink: #1d1d1f; --gray: #6e6e73;
  --faint: #86868b; --bg: #fbfbfd; --tile: #f5f5f7; --tile2: #ececf0;
  --card: #fff; --radius: 20px;
  --shadow: 0 1px 2px rgba(0,0,0,.04), 0 8px 28px rgba(0,0,0,.05);
  position: relative; max-width: 100%; overflow-x: clip;
  background: var(--bg); color: var(--ink);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", sans-serif;
  font-size: 16px; line-height: 1.45; padding: 10px 0 48px;
}
.adm *, .adm *::before, .adm *::after { box-sizing: border-box; }
.adm [hidden] { display: none !important; }
.adm h1 { font-size: clamp(30px, 4vw, 42px); font-weight: 700; letter-spacing: -.02em; line-height: 1.08; margin: 0; }
.adm h2, .adm h3, .adm p { margin: 0; }
.adm button { font: inherit; cursor: pointer; border: 0; background: none; color: inherit; }
.adm button:disabled { cursor: not-allowed; opacity: .55; }
.adm input, .adm select, .adm textarea { font: inherit; color: inherit; }
.adm svg { flex: none; display: block; }
.adm .eyebrow { font-size: 12px; font-weight: 700; letter-spacing: .16em; text-transform: uppercase; color: var(--red); margin-bottom: 8px; }
.adm .sub { color: var(--gray); font-size: 17px; margin-top: 9px; max-width: 640px; }
.adm .hint { color: var(--gray); font-size: 14.5px; }
.adm .adm-readonly { margin-top: 12px; padding: 10px 14px; background: var(--tile); border-radius: 12px; }
.adm .adm-state { color: var(--gray); font-size: 15px; padding: 26px 6px; text-align: center; }
.adm .adm-error { color: var(--red); font-size: 14px; margin-top: 10px; font-weight: 600; }

/* ---------- Tab nav (six Admin views) ---------- */
.adm .adm-tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 22px; }
.adm .adm-tab { display: inline-flex; align-items: center; gap: 8px; padding: 9px 15px;
  border-radius: 999px; background: var(--tile); color: var(--ink);
  font-size: 14px; font-weight: 600; text-decoration: none; white-space: nowrap;
  transition: background .15s ease, color .15s ease; }
.adm .adm-tab:hover { background: var(--tile2); }
.adm .adm-tab.on { background: var(--ink); color: #fff; box-shadow: var(--shadow); }
.adm .adm-tab .ic { display: grid; place-items: center; color: var(--red); }
.adm .adm-tab.on .ic { color: #fff; }
.adm .adm-badge { background: var(--red); color: #fff; font-size: 12px; font-weight: 700;
  min-width: 20px; height: 20px; border-radius: 10px; display: grid; place-items: center; padding: 0 6px; }
.adm .adm-tab.on .adm-badge { background: #fff; color: var(--red); }

/* ---------- Views + tab motion (.5s contract curve) ---------- */
.adm .view { display: none; }
.adm .view.on { display: block; animation: adm-tab-in .5s cubic-bezier(.22,1,.36,1); }
@keyframes adm-tab-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }

/* ---------- Buttons / heads ---------- */
.adm .head-row, .adm .ov-head, .adm .rq-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 18px; flex-wrap: wrap; }
.adm .head-actions { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.adm .btn { display: inline-flex; align-items: center; gap: 8px; border-radius: 999px; padding: 9px 16px;
  font-size: 14.5px; font-weight: 600; white-space: nowrap;
  transition: transform .12s ease, background .15s ease; }
.adm .btn:active { transform: scale(.97); }
.adm .btn-black { background: var(--ink); color: #fff; }
.adm .btn-black:hover { background: #000; }
.adm .btn-soft { background: var(--tile); color: var(--ink); }
.adm .btn-soft:hover { background: var(--tile2); }
.adm .btn-red { background: var(--red); color: #fff; }
.adm .btn-red:hover { background: var(--red-dark); }
.adm .btn-ghost { color: var(--red); padding: 9px 10px; }
.adm .icon-btn { width: 36px; height: 36px; border-radius: 50%; background: var(--tile);
  display: grid; place-items: center; color: var(--ink); flex: none;
  transition: background .15s ease; }
.adm .icon-btn:hover { background: var(--tile2); }
.adm .icon-btn.danger { color: var(--red); }

/* ---------- Overview ---------- */
.adm .ov-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; margin-top: 20px; }
.adm .ov-stat { background: var(--card); border-radius: var(--radius); box-shadow: var(--shadow);
  padding: 18px; text-align: left; border: 0; font: inherit; color: inherit; width: 100%; min-width: 0; }
.adm button.ov-stat { cursor: pointer; }
.adm .ov-stat .ic { width: 38px; height: 38px; border-radius: 12px; background: var(--tile);
  display: flex; align-items: center; justify-content: center; color: var(--red); }
.adm .ov-stat b { display: block; font-size: 36px; line-height: 1.05; margin-top: 12px; letter-spacing: -.02em; overflow-wrap: anywhere; }
.adm .ov-stat span.lbl { display: block; font-weight: 650; font-size: 15px; margin-top: 2px; }
.adm .ov-stat span.sub { display: block; color: var(--gray); font-size: 13px; margin-top: 1px; }
.adm .ov-stat.alert { background: var(--red); color: #fff; }
.adm .ov-stat.alert .ic { background: rgba(255,255,255,.16); color: #fff; }
.adm .ov-stat.alert span.sub { color: rgba(255,255,255,.82); }
.adm .ov-auto { display: flex; align-items: center; gap: 14px; flex-wrap: wrap;
  background: var(--card); border-radius: var(--radius); box-shadow: var(--shadow);
  padding: 14px 18px; margin-top: 14px; min-width: 0; }
.adm .muse-state { display: flex; align-items: center; gap: 11px; min-width: 0; }
.adm .muse-state .dot { width: 10px; height: 10px; border-radius: 50%; background: var(--faint); flex: none; position: relative; }
.adm .muse-state.working .dot { background: #1d9e57; }
.adm .muse-state.working .dot::after { content: ""; position: absolute; inset: -5px; border-radius: 50%;
  border: 1.5px solid rgba(29,158,87,.4); animation: adm-pulse 2.2s ease-out infinite; }
@keyframes adm-pulse { 0% { transform: scale(.6); opacity: 1; } 100% { transform: scale(1.25); opacity: 0; } }
.adm .muse-state b { display: block; font-size: 15px; line-height: 1.25; }
.adm .muse-state small { display: block; color: var(--gray); font-size: 12.5px; line-height: 1.25; }
.adm .auto-toggles { margin-left: auto; display: flex; gap: 26px; flex-wrap: wrap; }
.adm .auto { display: flex; align-items: center; gap: 10px; font-size: 14.5px; font-weight: 550; }
.adm .switch { width: 46px; height: 27px; border-radius: 14px; background: #48484a; position: relative;
  transition: background .2s; flex: none; padding: 0; }
.adm .switch::before { content: ""; position: absolute; top: 3px; left: 3px; width: 21px; height: 21px;
  border-radius: 50%; background: #fff; transition: left .2s; }
.adm .switch[aria-checked="true"] { background: var(--red); }
.adm .switch[aria-checked="true"]::before { left: 22px; }
.adm .ov-grid { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 14px; margin-top: 14px; align-items: start; }
.adm .panel { background: var(--card); border-radius: var(--radius); box-shadow: var(--shadow); padding: 18px; min-width: 0; }
.adm .panel h2 { font-size: 17px; font-weight: 650; letter-spacing: -.01em; }
.adm .ov-panel-head { display: flex; align-items: center; gap: 9px; margin-bottom: 6px; }
.adm .ov-count { background: var(--red); color: #fff; font-size: 12px; font-weight: 700; border-radius: 999px; padding: 2px 9px; }
.adm .ov-item { display: flex; align-items: center; gap: 12px; padding: 12px 4px; min-width: 0; }
.adm .ov-item + .ov-item { border-top: 1px solid var(--tile); }
.adm .ov-item .ic { width: 36px; height: 36px; border-radius: 11px; background: var(--tile); flex: none;
  display: flex; align-items: center; justify-content: center; color: var(--red); }
.adm .ov-item .ov-main { min-width: 0; flex: 1; }
.adm .ov-item b { display: block; font-size: 15px; line-height: 1.3; overflow-wrap: anywhere; }
.adm .ov-item p { color: var(--gray); font-size: 13px; margin-top: 1px; overflow-wrap: anywhere; }
.adm .ov-act { display: flex; align-items: center; gap: 11px; padding: 10px 4px; min-width: 0; }
.adm .ov-act + .ov-act { border-top: 1px solid var(--tile); }
.adm .ov-act .who { width: 32px; height: 32px; border-radius: 10px; background: var(--tile); flex: none;
  display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; color: var(--red); }
.adm .ov-act p { flex: 1; font-size: 14px; line-height: 1.35; min-width: 0; overflow-wrap: anywhere; }
.adm .ov-act time { color: var(--gray); font-size: 12.5px; white-space: nowrap; }

/* ---------- Review queue ---------- */
.adm .rq-progress { background: var(--card); border-radius: 16px; box-shadow: var(--shadow);
  padding: 12px 16px; min-width: 210px; }
.adm .rq-progress b { font-size: 14px; }
.adm .rq-bar { height: 7px; border-radius: 99px; background: var(--tile); margin-top: 8px; overflow: hidden; }
.adm .rq-bar i { display: block; height: 100%; width: 0; background: var(--red); border-radius: 99px; transition: width .35s; }
.adm .review-card { display: grid; grid-template-columns: 44px minmax(0, 1fr) 168px; gap: 16px;
  background: var(--card); border-radius: 20px; box-shadow: var(--shadow); padding: 20px;
  margin-top: 14px; align-items: start; }
.adm .rq-num { width: 44px; height: 44px; border-radius: 14px; background: var(--tile); color: var(--red);
  display: flex; align-items: center; justify-content: center; font-weight: 750; font-size: 17px; }
.adm .rq-tag { display: inline-block; background: var(--tile); color: var(--gray); font-size: 12px;
  font-weight: 700; letter-spacing: .04em; text-transform: uppercase; border-radius: 999px; padding: 3px 10px; }
.adm .review-card h3 { font-size: 19px; font-weight: 700; margin-top: 8px; line-height: 1.3; overflow-wrap: anywhere; }
.adm .rq-why { color: var(--gray); font-size: 14.5px; margin-top: 5px; line-height: 1.5; max-width: 640px; overflow-wrap: anywhere; }
.adm .rq-suggest { margin-top: 12px; background: #fdf3f4; border-radius: 14px; padding: 12px 14px;
  font-size: 14.5px; line-height: 1.45; overflow-wrap: anywhere; }
.adm .rq-suggest b { color: var(--red); }
.adm .rq-ev { color: var(--gray); font-size: 13px; margin-top: 9px; overflow-wrap: anywhere; }
.adm .rq-state { margin-top: 10px; font-size: 13.5px; font-weight: 700; color: var(--red); overflow-wrap: anywhere; }
.adm .rq-actions { display: flex; flex-direction: column; gap: 9px; }
.adm .rq-actions .btn { justify-content: center; width: 100%; }

/* ---------- Toolbar / rows / pills ---------- */
.adm .toolbar { display: flex; gap: 12px; align-items: center; margin: 26px 0 16px; flex-wrap: wrap; }
.adm .search { flex: 1 1 220px; min-width: 0; max-width: 420px; display: flex; align-items: center; gap: 10px;
  background: var(--tile); border-radius: 999px; padding: 10px 14px; color: var(--faint); }
.adm .search input { flex: 1; min-width: 0; border: 0; background: none; outline: none; font-size: 15px; color: var(--ink); }
.adm .search input::placeholder { color: var(--faint); }
.adm .chips { display: flex; gap: 8px; flex-wrap: wrap; }
.adm .chip { padding: 8px 14px; border-radius: 999px; background: var(--tile); font-size: 13.5px; font-weight: 550; }
.adm .chip.on { background: var(--ink); color: #fff; }
.adm .rows { display: flex; flex-direction: column; gap: 12px; }
.adm .row { background: var(--card); border-radius: var(--radius); box-shadow: var(--shadow);
  padding: 13px 16px; display: flex; align-items: center; gap: 16px; min-width: 0; }
.adm .thumb { width: 56px; height: 56px; border-radius: 16px; background: var(--tile); display: grid;
  place-items: center; color: var(--red); flex: none; font-weight: 700; }
.adm .row-main { min-width: 0; flex: 1; }
.adm .row-main b, .adm .row-title { font-size: 17px; font-weight: 650; display: block;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.adm .row-main p, .adm .row-meta { color: var(--gray); font-size: 14px; margin-top: 2px;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.adm .ref { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 12.5px; background: var(--tile);
  padding: 3px 8px; border-radius: 7px; color: var(--gray); white-space: nowrap; }
.adm .pill { font-size: 12.5px; font-weight: 700; padding: 6px 12px; border-radius: 999px; white-space: nowrap; }
.adm .pill-pub { background: var(--ink); color: #fff; }
.adm .pill-draft { background: var(--tile); color: var(--gray); }
.adm .pill-review { background: #fff; color: var(--red); box-shadow: inset 0 0 0 1.5px var(--red); }
/* Contract: status pill sits on the icon buttons' baseline, same height. */
.adm .pill-align { display: inline-flex; align-items: center; justify-content: center;
  line-height: 1; align-self: center; min-height: 36px; }
.adm .row-actions { display: flex; gap: 6px; align-items: center; flex: none; }
.adm .empty { text-align: center; color: var(--gray); padding: 52px 20px;
  background: var(--tile); border-radius: var(--radius); font-size: 16px; }
.adm .load-more { margin-top: 14px; display: flex; justify-content: center; }

/* ---------- Fields / drawer / modal / toast ---------- */
.adm .drawer-scrim { position: fixed; inset: 0; background: rgba(29,29,31,.42); backdrop-filter: blur(3px);
  opacity: 0; pointer-events: none; transition: opacity .5s cubic-bezier(.22,1,.36,1); z-index: 60; }
.adm .drawer-scrim.on { opacity: 1; pointer-events: auto; }
.adm .drawer { position: fixed; top: 0; right: 0; bottom: 0; width: min(400px, 100vw); background: #fff;
  z-index: 61; transform: translateX(105%); transition: transform .5s cubic-bezier(.22,1,.36,1);
  display: flex; flex-direction: column; box-shadow: -18px 0 50px rgba(0,0,0,.16); }
.adm .drawer.on { transform: none; }
.adm .drawer-head { display: flex; align-items: center; justify-content: space-between;
  padding: 18px 20px 0; gap: 10px; }
.adm .drawer-head h2 { font-size: 24px; font-weight: 700; letter-spacing: -.015em; overflow-wrap: anywhere; }
.adm .drawer-body { overflow-y: auto; overflow-x: hidden; padding: 12px 20px 20px; }
.adm .drawer-body .hint { margin-bottom: 18px; }
.adm .drawer-foot { padding: 14px 20px; display: flex; gap: 10px; border-top: 1px solid var(--tile2); }
.adm .drawer-foot .btn { flex: 1; justify-content: center; }
.adm .field { margin-top: 11px; position: relative; min-width: 0; }
.adm .field label { display: block; font-size: 13.5px; font-weight: 650; margin-bottom: 7px; }
.adm .field input, .adm .field select, .adm .field textarea {
  width: 100%; min-width: 0; max-width: 100%; background: #fff; border: 1.5px solid #d8d8de;
  border-radius: 12px; padding: 10px 13px; font-size: 15px; outline: none; appearance: none;
  transition: border-color .15s; }
.adm .field input::placeholder, .adm .field textarea::placeholder { color: var(--faint); }
.adm .field select option { color: var(--ink); }
.adm .field input:hover, .adm .field select:hover, .adm .field textarea:hover { border-color: #c3c3ca; }
.adm .field input:focus, .adm .field select:focus, .adm .field textarea:focus {
  border-color: var(--red); box-shadow: 0 0 0 3px rgba(139,7,28,.10); }
.adm .field-row { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1fr); gap: 11px; }
.adm .field-row.wide-left { grid-template-columns: minmax(0,1.45fr) minmax(0,1fr); }
.adm .drop { border: 2px dashed var(--tile2); border-radius: 18px; background: var(--bg);
  padding: 18px 14px; text-align: center; color: var(--gray); display: block; cursor: pointer; margin-bottom: 6px; }
.adm .drop .ic { width: 48px; height: 48px; border-radius: 50%; background: var(--tile);
  display: grid; place-items: center; color: var(--red); margin: 0 auto 10px; }
.adm .drop b { color: var(--ink); display: block; font-size: 16px; }
.adm .drop span { font-size: 13.5px; overflow-wrap: anywhere; }
.adm .upload-state { font-size: 13.5px; color: var(--gray); margin-top: 8px; font-weight: 600; overflow-wrap: anywhere; }
.adm .upload-state.err { color: var(--red); }
.adm .modal-scrim { position: fixed; inset: 0; background: rgba(29,29,31,.42); backdrop-filter: blur(3px);
  z-index: 70; display: grid; place-items: center; padding: 20px;
  opacity: 0; transition: opacity .5s cubic-bezier(.22,1,.36,1); }
.adm .modal-scrim.on { opacity: 1; }
.adm .modal { background: #fff; border-radius: 24px; padding: 28px; max-width: 420px; width: calc(100vw - 32px);
  text-align: center; }
.adm .modal .ic { width: 56px; height: 56px; border-radius: 50%; background: var(--tile);
  display: grid; place-items: center; color: var(--red); margin: 0 auto 14px; }
.adm .modal h2 { font-size: 21px; font-weight: 700; overflow-wrap: anywhere; }
.adm .modal p { color: var(--gray); margin-top: 8px; font-size: 15px; overflow-wrap: anywhere; }
.adm .modal .field { text-align: left; }
.adm .modal .acts { display: flex; gap: 10px; margin-top: 22px; }
.adm .modal .acts .btn { flex: 1; justify-content: center; min-width: 0; }
.adm .toast { position: fixed; left: 50%; bottom: 28px; transform: translate(-50%, 80px);
  background: var(--ink); color: #fff; padding: 14px 22px; border-radius: 999px; font-size: 15px;
  font-weight: 550; z-index: 80; transition: transform .3s; display: flex; gap: 9px; align-items: center;
  box-shadow: 0 14px 40px rgba(0,0,0,.25); max-width: calc(100vw - 32px); text-align: center; }
.adm .toast.on { transform: translate(-50%, 0); }
.adm .toast.err { background: var(--red); }
.adm .toast-ic { display: grid; place-items: center; flex: none; }

/* ---------- Tooltips: data-tooltip + ::after, hover + focus-visible ---------- */
.adm [data-tooltip] { position: relative; }
.adm [data-tooltip]::after { content: attr(data-tooltip); position: absolute; left: 50%; top: -8px;
  transform: translate(-50%, -100%); background: var(--ink); color: #fff; font-size: 12.5px;
  font-weight: 550; line-height: 1.35; text-align: center; padding: 7px 11px; border-radius: 9px;
  opacity: 0; pointer-events: none; transition: opacity .16s; z-index: 90; width: max-content;
  max-width: min(230px, 78vw); white-space: normal; }
.adm [data-tooltip]:hover::after, .adm [data-tooltip]:focus-visible::after { opacity: 1; }
.adm .field [data-tooltip]::after { left: 14px; transform: translateY(-100%); text-align: left;
  max-width: min(210px, 70vw); }
.adm .row-actions [data-tooltip]::after { left: auto; right: 0; transform: translateY(-100%); }
.adm .drawer [data-tooltip]::after { max-width: min(210px, 70vw); }
.adm .field-row .field:last-child [data-tooltip]::after { left: auto; right: 0; }
.adm .toast [data-tooltip]::after, .adm .rq-actions [data-tooltip]::after,
.adm .drawer-foot [data-tooltip]::after, .adm .modal [data-tooltip]::after { top: -8px; }

/* ---------- Horizontal-overflow guards (1440 / 700 / 390 / 360) ---------- */
.adm .panel, .adm .row, .adm .review-card, .adm .ov-stat, .adm .ov-auto, .adm .toolbar { min-width: 0; }
.adm .toast, .adm .modal { max-width: calc(100vw - 32px); }

/* ---------- Responsive cascade (mockup breakpoints) ---------- */
@media (max-width: 1020px) {
  .adm .ov-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 980px) {
  .adm .ov-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 820px) {
  .adm .review-card { grid-template-columns: 38px minmax(0, 1fr); gap: 12px; padding: 16px; border-radius: 18px; }
  .adm .rq-num { width: 38px; height: 38px; border-radius: 12px; font-size: 15px; }
  .adm .review-card h3 { font-size: 17px; }
  .adm .rq-actions { grid-column: 1 / -1; flex-direction: row; flex-wrap: wrap; }
  .adm .rq-actions .btn { width: auto; flex: 1; }
}
@media (max-width: 760px) {
  .adm { font-size: 15px; padding-top: 4px; }
  .adm h1 { font-size: 26px; }
  .adm .sub { font-size: 14px; }
  .adm .head-row, .adm .ov-head, .adm .rq-head { flex-direction: column; align-items: stretch; gap: 12px; }
  .adm .rq-progress { min-width: 0; width: 100%; }
  .adm .btn { padding: 7px 12px; font-size: 13px; min-height: 32px; max-width: 100%; }
  .adm .btn-ghost { padding: 7px 6px; }
  .adm .chip { padding: 6px 11px; font-size: 12px; }
  .adm .icon-btn { width: 30px; height: 30px; flex: none; }
  .adm .pill { min-height: 32px; padding: 7px 12px; font-size: 13px; }
  .adm .pill-align { min-height: 30px; }
  .adm .search { flex: 1 1 100%; max-width: 100%; padding: 10px 15px; min-width: 0; }
  .adm .search input { font-size: 14px; }
  .adm .chips { width: 100%; }
  .adm .row { display: grid; grid-template-columns: 40px minmax(0, 1fr); gap: 4px 11px; padding: 12px 14px; border-radius: 16px; }
  .adm .thumb { width: 40px; height: 40px; border-radius: 12px; }
  .adm .row-main b, .adm .row-title { font-size: 15px; line-height: 1.3; }
  .adm .row-main p, .adm .row-meta { font-size: 12.5px; white-space: normal; }
  .adm .row-main { min-width: 0; }
  .adm .row .pill { grid-column: 2; justify-self: start; margin-top: 4px; }
  .adm .row-actions { grid-column: 2; justify-self: end; margin-top: -30px; gap: 6px; }
  .adm .ov-stats { gap: 10px; margin-top: 16px; }
  .adm .ov-stat { padding: 14px; border-radius: 16px; }
  .adm .ov-stat b { font-size: 28px; }
  .adm .ov-stat .ic { width: 34px; height: 34px; }
  .adm .ov-auto { flex-direction: column; align-items: stretch; gap: 12px; padding: 14px; }
  .adm .auto-toggles { margin-left: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; width: 100%; }
  .adm .auto { flex-direction: column; align-items: center; gap: 6px; font-size: 12.5px;
    background: var(--tile); border-radius: 14px; padding: 9px 4px; }
  .adm .switch { width: 40px; height: 24px; }
  .adm .switch::before { width: 18px; height: 18px; }
  .adm .switch[aria-checked="true"]::before { left: 19px; }
  .adm .panel { padding: 15px; }
  .adm .drawer { width: 100vw; max-width: 100vw; }
  .adm .drawer-head { padding: 16px 16px 0; }
  .adm .drawer-body { padding: 10px 16px 18px; }
  .adm .drawer-foot { padding: 12px 16px; }
  .adm .field-row, .adm .field-row.wide-left { grid-template-columns: minmax(0, 1fr); gap: 0; }
}
@media (max-width: 560px) {
  .adm .ov-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

/* ---------- Reduced motion (mockup has none; platform contract requires) ---------- */
@media (prefers-reduced-motion: reduce) {
  .adm *, .adm *::before, .adm *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    scroll-behavior: auto !important;
  }
}
`;

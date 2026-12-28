# Gate 0 report — Jodit gate before M4 (V50-04)

**Verdict: PASS** — Jodit is licensed, pinned and servable same-origin, and it
loads and operates under the exact editor CSP from the design. The
contenteditable fallback is **not** triggered.

- Branch: `feat/write-editor-v3` (base `9101175`, deliverables commit
  `8434ad3`; this report is the following commit). No push/PR/merge.
- Scope honoured: only `package.json`, `pnpm-lock.yaml`,
  `THIRD_PARTY_NOTICES.md`, `public/editor/vendor/**`,
  `evidence/contract-handoff.md`, `evidence/gate0-report.md`.
- Shared contract for M1/M2/M4: `evidence/contract-handoff.md`.

## 1. Pin + licence

| Step | Result |
|---|---|
| `pnpm add --save-exact jodit@4.22.5` in `platform/` | exact `"jodit": "4.22.5"` in `package.json` (no range), `pnpm-lock.yaml` resolves `jodit@4.22.5` only |
| Installed `node_modules/jodit/package.json` read | `license: MIT`, version `4.22.5`, repo `github.com/xdan/jodit` |
| Licence file in installed package | `LICENSE.txt` (MIT, "Copyright (c) 2013-2026 https://xdsoft.net"); **no NOTICE file ships** (MIT requires none) |
| Independent check | `pnpm licenses list` reports `jodit … MIT` |
| `THIRD_PARTY_NOTICES.md` | version + purpose + licence + attribution + per-file provenance with sha256 recorded |
| Licence travels with the asset | `public/editor/vendor/LICENSE.jodit.txt` = byte-copy of the package `LICENSE.txt` |

Licence gate: **PASS**.

## 2. Same-origin assets `public/editor/vendor/**`

| File | sha256 | Provenance |
|---|---|---|
| `jodit.min.js` (730 288 B) | `c7e89c18978ba30107137f9de202fb5a17c447182baffd4bd714cad216ce06fd` | byte-identical copy of `es2021.en/jodit.min.js` (English-only ES2021 UMD) |
| `jodit.min.css` (142 457 B) | `ebeb0de342a78099b728d2cb887bdf73bc9a6ef81fef894ae9f2ab1b1d8a9ccb` | npm original sha256 `92b37d539f70e95b91e26bd05d3b0451a510b3b40dcc74309bd23ad45443fce7`; **only** change = six `url(data:…)` image refs rewritten to sibling files (see below) |
| `jodit-data-1.svg`, `jodit-data-3.svg`, `jodit-data-2.png` | in `THIRD_PARTY_NOTICES.md` | the six CSS `data:` images extracted and deduplicated by content (2 select-arrow SVGs, 1 loader PNG ×4 refs) |
| `LICENSE.jodit.txt` | — | package licence copy |

Why the CSS rewrite: design fixes the editor delta at `img-src 'self' blob:`
with no `data:`; CSS `url()` images are governed by `img-src`, so the pristine
package CSS would break select arrows/loader under the design CSP (proven at
runtime below). Rewriting to same-origin siblings keeps the design CSP
byte-exact instead of relaxing it. The JS bundle is untouched. `@font-face`
count in the CSS: 0; `@import`: 0.

Static CSP scan of `jodit.min.js`: no `eval(`, no `new Function`, no
`createElement("script")`, no `insertAdjacentHTML` of scripts, no `setAttribute
"on…"`; the single `javascript:` hit is a *guard regex* that blocks
javascript:/data: hrefs; external URLs present only as optional config
(`ace`/`js-beautify` cdnjs, fonts.googleapis.com) — see §5. `iframe` mode
defaults to `false` (`o._(this,"iframe",!1)`); default sanitiser denylist
includes `script,iframe,object`.

## 3. CSP delta for the editor page (exact)

Current v50 baseline (platform `src/app.ts`):

```
default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-<page-inline-script>'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'
```

Editor page CSP (baseline + design Gate 0 delta):

```
default-src 'none'; script-src 'self' 'sha256-<shell-script>' 'sha256-<EDITOR_SCRIPT>'; style-src 'self' 'unsafe-inline'; img-src 'self' blob:; connect-src 'self'; object-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'
```

| Directive | Delta | Why |
|---|---|---|
| `script-src` | `+ 'self'`, `+ 'sha256-<EDITOR_SCRIPT>'` (existing hashes kept) | vendor `jodit.min.js`; M4's inline script via hash — never `unsafe-inline`/`unsafe-eval` |
| `style-src` | `+ 'self'` (keeps `'unsafe-inline'`) | vendor `jodit.min.css` + Jodit's injected style elements/attributes |
| `img-src` | `+ blob:` | local image previews (FileReader object URLs) |
| `connect-src` | **added** `'self'` | autosave/keepalive `fetch` would otherwise be blocked by `default-src 'none'` |
| `object-src` | **added** `'none'` | explicit, as the design requires (equals effective default) |
| `default-src`, `form-action`, `base-uri`, `frame-ancestors` | unchanged | existing frame/base restrictions remain |
| `font-src`/`worker-src`/`frame-src`/`media-src` | unchanged, `'none'` via default-src | verified unnecessary (0 fonts, no workers, no frames in tested paths) |

Legacy and Discover CSP stay byte-identical; this header exists only on
`/editor/*` pages once `V50_EDITOR=on`.

## 4. Runtime verification (temporary page + script, no litter)

Method: a temporary Node server (lived only in `/tmp`, removed afterwards)
served a throwaway test page from `127.0.0.1` with the §3 CSP **as a real
response header** (hash of the page's single inline script computed
server-side), loading `/editor/vendor/jodit.min.js|css`. Driven by the
Playwright-cached `chrome-headless-shell` (Chromium 161.0.8219.4) with
`--virtual-time-budget --dump-dom`; the page recorded every
`securitypolicyviolation` event. Two runs: **A** referenced the pristine npm
CSS, **B** referenced the vendored rewritten CSS. The repo kept no test page,
script or config.

Run **B (vendored assets — the shippable state):**

| Check | Result |
|---|---|
| `window.Jodit` present, instance created | ✅ |
| editor `contenteditable=true`, toolbar rendered, stylesheet applied | ✅ |
| value set/get round-trip ("typing") | ✅ |
| bold on selection then undo (real `execCommand` + history) | ✅ (`<p><strong>…` → reverted) |
| source-mode toggle via `Jodit.constants.MODE_SOURCE`, no CDN fetch | ✅ |
| toolbar select backgrounds load from same-origin `jodit-data-*.svg` | ✅ |
| `blob:` preview image loads | ✅ |
| same-origin vendor PNG loads | ✅ |
| `fetch('/api/ping')` under `connect-src 'self'` | ✅ |
| all resource-timing entries same-origin (plus deliberate probe) | ✅ |
| **unexpected CSP violations** | **0** (`noUnexpectedViolations: true`) |
| canaries: injected `<script>` did not execute (`script-src-elem` violation caught) and `eval` threw the CSP error | ✅ → header was enforced, not absent |
| deliberate `data:image/gif` probe | blocked by `img-src` ✅ (expected; proves `data:` really is off) |

Run **A (pristine npm CSS):** all functional checks identical, but **2
`img-src` violations** (`blockedURI "data"`) from the two select-arrow
`url(data:…)` backgrounds + the probe — empirical confirmation that the
pristine CSS cannot ship under the design CSP, and that the §2 rewrite is what
makes run B clean.

Method limits (honest scope): one engine (Chromium), the load/init, formatting
history, source toggle and select surfaces; Jodit dialog/resizer/speech paths
and WebKit are **not** exercised here — covered by the integrator Playwright
Chromium/WebKit + axe matrix in M4 (task-plan), not by this gate.

## 5. Mandatory M4 engine config (frozen, CSP-dependent)

CSP intentionally blocks these optional CDN features, so M4 must configure:

- `sourceEditor: 'area'` — default `'ace'` loads cdnjs (`script-src 'self'` blocks it);
- `beautifyHTML: false` — default `true` loads js-beautify from cdnjs;
- no font-family control (design cuts it) — it injects a fonts.googleapis.com
  stylesheet, blocked by `style-src`;
- keep `iframe: false` (default); do not vendor `speech-recognize`/`debug` plugins.

Two cosmetic JS-generated `data:image/svg+xml` refs (anchor-without-href
placeholder, one SVG filter) stay blocked by `img-src` if ever reached; both
belong to features outside the frozen control inventory (and the schema rejects
href-less anchors), so no relaxation is requested.

## 6. Commands + results

```
pnpm add --save-exact jodit@4.22.5     # +node_modules/jodit package.json, LICENSE.txt read
pnpm licenses list                     # jodit → MIT
node <gate0 vendor script /tmp only>   # public/editor/vendor/** written; 0 url(data:) left in CSS
node <gate0 CSP harness /tmp only>     # runs A+B above; server closed, profiles deleted
pnpm typecheck                         # pass
pnpm test                              # 41 files, 850 tests, 0 fail
pnpm build                             # pass
```

## 7. Verdict and residual items

- Licence gate: **PASS**. CSP gate: **PASS** (design delta, no relaxation).
- Fallback: contenteditable adapter **not** activated; design's Jodit path
  proceeds, M4 may start.
- Unresolved contract items for other workers: none blocking. Informational —
  M1 must still ship function JSON/SQLSTATE examples (its task-plan
  deliverable) and confirm the `status` enum + freeze any shape marked
  "[frozen by Gate 0]" in `evidence/contract-handoff.md` before coding;
  M4 owns `EDITOR_SCRIPT_HASH` and the header application lands in
  integrator-owned `app.ts`.

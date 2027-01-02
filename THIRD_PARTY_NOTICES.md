# Third-party notices

Dependency licence inventory for this repository. Regenerate and review on
every dependency change (`pnpm licenses list`). Direct dependencies are one
vendored runtime asset (`jodit`, Gate 0 for V50-04) plus build/test tooling;
every entry carries its reason below.

| Package | Version | Purpose | Licence |
|---|---|---|---|
| typescript | 5.9.3 | Type checking / build | Apache-2.0 |
| vitest | 3.2.7 | Unit tests | MIT |
| wrangler | 4.177.0 | Cloudflare Worker deploy CLI | MIT OR Apache-2.0 |
| @cloudflare/workers-types | 4.20260702.1 | Worker type definitions | MIT OR Apache-2.0 |
| jodit | 4.22.5 | WYSIYWYG engine for the V50 write editor. Pinned exact (no range) in `package.json`/`pnpm-lock.yaml`; browser dist served same-origin from `public/editor/vendor/**` — reason: Gate 0 requires a same-origin, CSP-compatible editor engine before M4 | MIT |
| playwright | 1.66.1 | Integrator browser QA kit (task-plan wave 0): Chromium + WebKit screenshots, axe injection, overflow/console checks for the V50 editor — reason: design mandates Chromium/WebKit 390/834/1440 browser evidence | Apache-2.0 |
| axe-core | 4.14.1 | Accessibility scans inside the Playwright kit (zero serious/critical gate) — reason: task-plan shell/browser row requires axe zero serious/critical | MPL-2.0 |
| lucide (icon geometry only) | 0.563.0 | Five editor icon path sets (subscript, superscript, baseline/text colour, highlighter, and the `x` used for the Find clear-search button) copied into `src/editor/icons.ts` — reason: owner request to use Lucide icons for the editor tools; not a runtime dependency | ISC |

Transitive dependencies are pinned in `pnpm-lock.yaml`; their licences are
reported by `pnpm licenses list` and must be reviewed before any release.

## jodit 4.22.5 — attribution

- Project: Jodit by xdan — <https://github.com/xdan/jodit> — MIT
  (`license` field in installed `node_modules/jodit/package.json`).
- Copyright (c) 2013-2026 https://xdsoft.net
- Full MIT licence text ships with the vendored assets at
  `public/editor/vendor/LICENSE.jodit.txt` (copied byte-for-byte from
  `node_modules/jodit/LICENSE.txt`); no NOTICE file is shipped by the package
  (MIT requires none).

Vendored files under `public/editor/vendor/` (Gate 0, V50-04):

| File | Provenance |
|---|---|
| `jodit.min.js` | Byte-identical copy of `node_modules/jodit/es2021.en/jodit.min.js` (English-only ES2021 UMD bundle), sha256 `c7e89c18978ba30107137f9de202fb5a17c447182baffd4bd714cad216ce06fd` |
| `jodit.min.css` | Copy of `es2021.en/jodit.min.css` (original sha256 `92b37d539f70e95b91e26bd05d3b0451a510b3b40dcc74309bd23ad45443fce7`) with only its six `url(data:…)` image references rewritten to same-origin `jodit-data-*` siblings (rewritten sha256 `ebeb0de342a78099b728d2cb887bdf73bc9a6ef81fef894ae9f2ab1b1d8a9ccb`); required so the design CSP `img-src 'self' blob:` needs no `data:` relaxation |
| `jodit-data-1.svg`, `jodit-data-3.svg`, `jodit-data-2.png` | Images extracted (deduplicated by content) from those six CSS `data:` references; served same-origin |
| `LICENSE.jodit.txt` | MIT licence text for the vendored files above |

## playwright 1.66.1 / axe-core 4.14.1 — QA kit (V50-04 integrator)

- Playwright by Microsoft — <https://github.com/microsoft/playwright> — Apache-2.0
  (license in `node_modules/playwright/LICENSE`). Pinned exact in
  `package.json`. Test browser binaries are downloaded from Playwright's own
  CDN into the machine cache (`~/Library/Caches/ms-playwright`, not committed):
  `chromium-1260` (Chromium 161.0.8219.4, already cached by Gate 0),
  `webkit-2413` (WebKit 27.2). Browser binaries are covered by Playwright's
  Apache-2.0 distribution; WebKit itself is LGPL-2.1 (executed, not linked).
- axe-core by Deque Labs — <https://github.com/dequelabs/axe-core> — MPL-2.0
  (license in `node_modules/axe-core/LICENSE`). Injected into pages at test
  time; no runtime code ships to production.

## lucide 0.563.0 — editor icon geometry

- Project: Lucide — <https://lucide.dev> / <https://github.com/lucide-icons/lucide> — ISC
  (`license` field in the `lucide-react` 0.563.0 reference package).
- Reason: the owner asked for the editor toolbar's subscript, superscript,
  text colour (`baseline`) and highlight (`highlighter`) controls to use the
  Lucide icon geometry, plus the `x` (`close`) geometry for the Find
  dialog's clear-search button. Only the five 24×24 path-data definitions are
  reproduced in `src/editor/icons.ts`; no Lucide package or runtime code is
  bundled, and the shared design-system SVG validator still enforces the
  24×24 / stroke 1.7 / currentColor contract.
- Licence text (ISC):

```
ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2026 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2026.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

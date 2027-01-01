# Visual-regression baselines

Per-engine PNG baselines for the `visual-regression` scenario (task 5.1):

```
baselines/<engine>/<viewport>-<state>.png
baselines/manifest.json   # tolerance + engine versions + state entries
```

States: `grid`, `list`, `picker-open`, `active-filters`, `search-results`,
`article`, `error`; viewports: `1440x900`, `820x1180`, `390x844`, `360x800`;
engines: `chromium`, `firefox`, `webkit`.

Comparison uses `tools/discover-e2e/png-compare.mjs` (dependency-free PNG
decode + per-pixel diff): tolerance `maxDiffPixelRatio: 0.002` (0.2% of
pixels) and per-channel `pixelThreshold: 0.1` (10% of 255). Diff images for
failures are written to `../visual-diff/<engine>/`; the captured actuals are
written to `../visual/<engine>/`.

**These baselines are intentionally NOT committed from the Wave 1 branch.**
Wave 1 lanes change the Discover markup/CSS in every state, so baselines
generated before the Wave 1 PRs merge would be invalid immediately. After
Agent 1–3 PRs are merged into `feat/discover-research-experience`, regenerate
on the integration branch and commit the resulting PNGs + `manifest.json`:

```bash
node tools/e2e-discover.mjs --mode=mock --suite=full \
  --engines=chromium,firefox,webkit --update-baselines
# then prove repeatability (no --update-baselines → must compare clean):
node tools/e2e-discover.mjs --mode=mock --suite=full \
  --engines=chromium,firefox,webkit
```

Determinism: fixed mock corpus, en-GB locale, frozen clock
(2026-12-31T12:00:00Z), reduced-motion context (reveal settled, slideshow not
autoplaying), Playwright `animations: "disabled"` + `caret: "hide"`, local
`/media/**` fixture. A missing baseline fails the case with the
`--update-baselines` instruction (never silently skipped).

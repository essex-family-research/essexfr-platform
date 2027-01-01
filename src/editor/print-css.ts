/**
 * Phase 8 — print layout CSS (appended after EDITOR_CSS on the editor page).
 *
 * Print layout is a real browser print path, not a fake PDF generator: the
 * editor's Print layout mode adds `body.ed-printing` and renders the reader
 * pipeline article inside `#ed-preview`. Under `@media print` everything in
 * the shared dashboard shell except that one article is hidden, so
 * `window.print()` ("Save as PDF" in the browser dialog) produces a clean
 * print-ready article with the same content as the reader.
 */
export const EDITOR_PRINT_CSS = `
@media print {
  body.ed-printing { background: #fff !important; }
  body.ed-printing > *:not(.dash-frame) { display: none !important; }
  body.ed-printing .dash-frame { display: block !important; }
  body.ed-printing .dash-frame > *:not(.dash-main) { display: none !important; }
  body.ed-printing .dash-main { display: block !important; width: auto !important; max-width: none !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; }
  body.ed-printing .dash-main > *:not(main) { display: none !important; }
  body.ed-printing .dash-main > main { display: block !important; margin: 0 !important; padding: 0 !important; max-width: none !important; width: auto !important; overflow: visible !important; }
  body.ed-printing .dash-main > main > .dash-wrap { display: block !important; margin: 0 !important; padding: 0 !important; max-width: none !important; width: auto !important; }
  body.ed-printing .dash-wrap > *:not(.ed-root) { display: none !important; }
  body.ed-printing .ed-root { display: block !important; min-height: 0 !important; height: auto !important; background: #fff !important; overflow: visible !important; }
  body.ed-printing .ed-root > *:not(.ed-preview) { display: none !important; }
  body.ed-printing .ed-preview { display: block !important; position: static !important; overflow: visible !important; background: #fff !important; height: auto !important; max-height: none !important; }
  body.ed-printing .ed-preview-bar,
  body.ed-printing .ed-preview-status,
  body.ed-printing .ed-print-actions { display: none !important; }
  body.ed-printing .ed-preview-stage { display: block !important; padding: 0 !important; overflow: visible !important; }
  body.ed-printing .ed-preview-frame { display: block !important; width: auto !important; max-width: none !important; padding: 0 !important; margin: 0 !important; border: 0 !important; box-shadow: none !important; background: #fff !important; }
  body.ed-printing .ed-preview-article { width: 100% !important; max-width: none !important; }
  body.ed-printing .ed-preview-article .blog-body { font-size: 11.5pt; line-height: 1.55; }
  body.ed-printing .ed-preview-article .blog-body .fig { break-inside: avoid; }
  body.ed-printing .ed-preview-article .blog-body h1,
  body.ed-printing .ed-preview-article .blog-body h2,
  body.ed-printing .ed-preview-article .blog-body h3 { break-after: avoid; }
  body.ed-printing .ed-preview-article .blog-section-card { break-inside: avoid-page; }
}
`;

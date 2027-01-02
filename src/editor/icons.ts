/**
 * Phase 4 — Named editor icon registry.
 *
 * Every editor control renders its icon through the shared design-system
 * safe SVG renderer (`renderIconFromRegistry` from the pinned
 * `generated/design-system/icons.mjs`), never through inline HTML strings or
 * Unicode/emoji substitutes. Geometry is 24×24, stroke 1.7, currentColor;
 * validation rejects scripts, event handlers, styles, URLs and substitute
 * glyphs.
 */

import {
  renderIconFromRegistry,
  validateIconRegistry,
  type IconDefinition,
  type IconRegistry,
} from "../generated/design-system/icons.mjs";

const SOURCE = "write-editor-mockup-v3 icon table / project SVG geometry, normalised to 24x24 stroke 1.7";
const LICENCE = "Project-owned — Essex Family Research";

/** Lucide icons, vendored as path geometry only (ISC, see THIRD_PARTY_NOTICES.md). */
const LUCIDE_VERSION = "0.563.0";
const LUCIDE_LICENCE = "ISC — Lucide Contributors (portions Feather, MIT)";

function def(id: string, paths: string): IconDefinition {
  return { id, paths, source: SOURCE, licence: LICENCE };
}

function lucideDef(id: string, paths: string, lucideName: string = id): IconDefinition {
  return {
    id,
    paths,
    source: `Lucide v${LUCIDE_VERSION} — https://lucide.dev/icons/${lucideName} geometry, 24x24 stroke 1.7`,
    licence: LUCIDE_LICENCE,
  };
}

export const EDITOR_ICON_REGISTRY: IconRegistry = {
  img: def("img", '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-4.5-4.5L6 21"/>'),
  link: def(
    "link",
    '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  ),
  quote: def(
    "quote",
    '<path d="M10 11H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v7a4 4 0 0 1-4 4M20 11h-4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v7a4 4 0 0 1-4 4"/>',
  ),
  check: def(
    "check",
    '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  ),
  eye: def("eye", '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>'),
  search: def("search", '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>'),
  book: def("book", '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5z"/>'),
  list: def("list", '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>'),
  num: def("num", '<path d="M10 6h11M10 12h11M10 18h11M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>'),
  doc: def(
    "doc",
    '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h6"/>',
  ),
  save: def(
    "save",
    '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
  ),
  back: def("back", '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>'),
  undo: def("undo", '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
  redo: def("redo", '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>'),
  history: def("history", '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 3"/>'),
  more: def("more", '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'),
  lock: def("lock", '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),
  users: def(
    "users",
    '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9"/>',
  ),
  globe: def(
    "globe",
    '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  ),
  plus: def("plus", '<path d="M12 5v14M5 12h14"/>'),
  trash: def(
    "trash",
    '<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>',
  ),
  edit: def("edit", '<path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>'),
  paste: def(
    "paste",
    '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
  ),
  cut: def("cut", '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>'),
  copy: def(
    "copy",
    '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  ),
  map: def("map", '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>'),
  table: def("table", '<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>'),
  tree: def(
    "tree",
    '<circle cx="12" cy="5" r="2.5"/><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M12 7.5V12m0 0-6 4.5M12 12l6 4.5"/>',
  ),
  cal: def("cal", '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  pin: def("pin", '<path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'),
  "align-left": def("align-left", '<path d="M4 6H20M4 12H14M4 18H18"/>'),
  "align-center": def("align-center", '<path d="M4 6H20M7 12H17M5 18H19"/>'),
  "align-right": def("align-right", '<path d="M4 6H20M10 12H20M6 18H20"/>'),
  "align-justify": def("align-justify", '<path d="M4 6H20M4 12H20M4 18H20"/>'),
  outdent: def("outdent", '<path d="M4 6H20M11 12H20M4 18H20M7 9L4 12L7 15"/>'),
  indent: def("indent", '<path d="M4 6H20M11 12H20M4 18H20M4 9L7 12L4 15"/>'),
  "line-spacing": def("line-spacing", '<path d="M4 6H14M4 12H14M4 18H14M19 8L17 6L19 4M17 20L19 18L17 16M19 6V18"/>'),
  subscript: lucideDef(
    "subscript",
    '<path d="m4 5 8 8"/><path d="m12 5-8 8"/><path d="M20 19h-4c0-1.5.44-2 1.5-2.5S20 15.33 20 14c0-.47-.17-.93-.48-1.29a2.11 2.11 0 0 0-2.62-.44c-.42.24-.74.62-.9 1.07"/>',
  ),
  superscript: lucideDef(
    "superscript",
    '<path d="m4 19 8-8"/><path d="m12 19-8-8"/><path d="M20 12h-4c0-1.5.442-2 1.5-2.5S20 8.334 20 7.002c0-.472-.17-.93-.484-1.29a2.105 2.105 0 0 0-2.617-.436c-.42.239-.738.614-.899 1.06"/>',
  ),
  "text-color": lucideDef(
    "text-color",
    '<path d="M4 20h16"/><path d="m6 16 6-12 6 12"/><path d="M8 12h8"/>',
    "baseline",
  ),
  highlight: lucideDef(
    "highlight",
    '<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>',
    "highlighter",
  ),
  close: lucideDef("close", '<path d="M18 6 6 18M6 6l12 12"/>', "x"),
};

/** Raw `d` values for the three icons the client script paints with createElementNS. */
export const EDITOR_ICON_D = {
  edit: "M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z",
  trash:
    "M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6",
  plus: "M12 5v14M5 12h14",
} as const;

/** Throws on any geometry/registry error — imported by render.ts and tested. */
export function editorIconRegistryErrors(): string[] {
  return validateIconRegistry(EDITOR_ICON_REGISTRY);
}

export function editorIconSvg(id: string, className?: string): string {
  return renderIconFromRegistry(EDITOR_ICON_REGISTRY, id, className ? { className } : {});
}

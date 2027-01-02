/**
 * The guest (signed-out) Discover client script at /community — MANIFEST
 * (task 1.2).
 *
 * OWNER: Agent 1 — Core & Navigation.
 *
 * One inline Discover <script> in <head> (so `js` is on <html> before first
 * paint and the reveal hidden state never flashes); its base64 SHA-256 is
 * pinned in `GUEST_SCRIPT_HASH`. The guest page CSP lists this hash together
 * with the shared Menubar hash:
 * `cspHeaderHashes([MENUBAR_SCRIPT_HASH, GUEST_SCRIPT_HASH], { connectSelf: true })`.
 * guest-script.test.ts recomputes the hash from this exact string and pins
 * the hygiene rules: DOM APIs only (createElement / textContent /
 * setAttribute — never innerHTML), fetch only to /api/discover with
 * `credentials: "same-origin"` + AbortController, no eval, no hash routing,
 * no console — and storage limited to ONE localStorage key
 * (`essexfr.discover.view`; sessionStorage and document.cookie stay
 * forbidden).
 *
 * The readable source lives in ./script/*.ts, one plain-string module per
 * lane (single writer per file, see tasks.md ownership matrix). Modules are
 * concatenated in the deterministic order below inside ONE strict-mode IIFE.
 * Module strings must not contain backticks, backslashes or template
 * placeholders (the hygiene test enforces the output).
 *
 * After editing ANY script module run `node tools/hash-guest-script.mjs` and
 * commit the updated `GUEST_SCRIPT_HASH` line.
 */

import { BOOT_SCRIPT } from "./script/boot";
import { CARDS_SCRIPT } from "./script/cards";
import { CLIENT_SCRIPT } from "./script/client";
import { CRITERIA_SCRIPT } from "./script/criteria";
import { DOM_SCRIPT } from "./script/dom";
import { FILTERS_UI_SCRIPT } from "./script/filters-ui";
import { HISTORY_SCRIPT } from "./script/history";
import { OVERLAYS_SCRIPT } from "./script/overlays";
import { PICKERS_SCRIPT } from "./script/pickers";
import { RESULTS_UI_SCRIPT } from "./script/results-ui";
import { REVEAL_SCRIPT } from "./script/reveal";
import { SLIDESHOW_SCRIPT } from "./script/slideshow";
import { SORT_SCRIPT } from "./script/sort";
import { STATUS_SCRIPT } from "./script/status";
import { TYPING_SCRIPT } from "./script/typing";

// Deterministic concatenation order (core → Agent 2 → Agent 3 → boot).
const SCRIPT_PARTS = [
  DOM_SCRIPT,
  STATUS_SCRIPT,
  OVERLAYS_SCRIPT,
  CRITERIA_SCRIPT,
  HISTORY_SCRIPT,
  CLIENT_SCRIPT,
  TYPING_SCRIPT,
  PICKERS_SCRIPT,
  FILTERS_UI_SCRIPT,
  SORT_SCRIPT,
  RESULTS_UI_SCRIPT,
  CARDS_SCRIPT,
  SLIDESHOW_SCRIPT,
  REVEAL_SCRIPT,
  BOOT_SCRIPT,
];

export const GUEST_SCRIPT = `(function () {
  "use strict";
${SCRIPT_PARTS.join("\n")}
})();
`;

export const GUEST_SCRIPT_HASH = "1LLQSeF7ie7vMAloHdEMg25ftL8wuV38Uw8ErxMhLgM=";

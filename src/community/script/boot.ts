/**
 * OWNER: Agent 1 — Core & Navigation
 *
 * Boot module (task 1.2): marks <html> with `js` before DOMContentLoaded so
 * the reveal hidden state never flashes, then runs every lane initialiser
 * guarded by `typeof initX === "function"` so Wave 0 placeholders stay safe.
 * If init throws, the reveal hidden state is dropped so content stays
 * visible.
 */

export const BOOT_SCRIPT = `
  // OWNER: Agent 1 — Core & Navigation
  // Boot: js class before first paint, then every lane initialiser guarded
  // by typeof so placeholder modules remain safe.
  var root = document.documentElement;
  if ((" " + root.className + " ").indexOf(" js ") === -1) {
    root.className = root.className ? root.className + " js" : "js";
  }
  var reducedMotion = false;

  ready(function () {
    try {
      init();
    } catch (error) {
      // Never leave content hidden when the script cannot run: drop the
      // reveal hidden state (the mockup only hides .rv under .js).
      root.className = (" " + root.className + " ").replace(" js ", " ").replace(/^ +| +$/g, "");
    }
  });

  function init() {
    try {
      reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (error) {
      reducedMotion = false;
    }
    initMenus();
    initOverlays();
    if (typeof initPickers === "function") {
      initPickers();
    }
    if (typeof initFiltersUI === "function") {
      initFiltersUI();
    }
    if (typeof initSort === "function") {
      initSort();
    }
    if (typeof initCards === "function") {
      initCards();
    }
    wireViewToggle();
    if (typeof initReveal === "function") {
      initReveal();
    }
    initTyping();
    if (typeof initSlideshow === "function") {
      initSlideshow();
    }
    if (typeof initResultsUI === "function") {
      initResultsUI();
    }
    wireDiscover();
  }
`;

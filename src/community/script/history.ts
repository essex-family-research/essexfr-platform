/**
 * OWNER: Agent 1 — Core & Navigation
 *
 * Grid/list view-toggle persistence + history/scroll state (task 1.7).
 *
 * Versioned history.state schema (design D2, spec DX-3):
 *   {
 *     discover: 1,
 *     criteria: { q, facets: {KIND: slug}, kinds: {KIND: true}, sort },
 *     pages: [{ cursor: null }, { cursor: "<nextCursor-1>" }, ...],
 *     loadedCount: number,
 *     totalAtLoad: number | null,
 *     scrollY: number
 *   }
 * `pages[i].cursor` is the request cursor used to load page i (page 0 is
 * always `{ cursor: null }`). Cursors live ONLY in history.state while JS
 * runs — never in the shareable address bar.
 *
 * Scroll: `history.scrollRestoration = "manual"` while Discover is active;
 * scrollY is recorded throttled (scroll) and on pagehide / card navigation;
 * restoreScroll(y) clamps to the available content.
 *
 * FROZEN INTERFACE for Agent 2:
 *   replaceHistoryUrl(url, state) — replaceState (typing / quiet updates)
 *   pushHistoryUrl(url, state)    — pushState (explicit apply, e.g. facet/sort)
 *   readHistoryState()            — validated state or null
 *   writeHistoryState(state, replace) — update the current entry's state
 *   recordScrollState()           — persist current scrollY into history.state
 *   restoreScroll(y)              — manual, clamped scroll restore
 */

export const HISTORY_SCRIPT = `
  // OWNER: Agent 1 — Core & Navigation
  // Grid/list view preference (localStorage, pre-sync key) + history helpers.
  var VIEW_KEY = "essexfr.discover.view";
  var HISTORY_VERSION = 1;
  var SCROLL_THROTTLE = 150;
  var SCROLL_SETTLE = 300;
  var scrollRecordTimer = null;
  var applyingScroll = false;

  function readStoredView() {
    try {
      return window.localStorage.getItem(VIEW_KEY) === "list" ? "list" : "grid";
    } catch (error) {
      return "grid";
    }
  }

  function saveView(view) {
    try {
      window.localStorage.setItem(VIEW_KEY, view);
    } catch (error) {
      // Storage unavailable (private mode): the toggle still works for this
      // page view, it just will not survive a reload.
    }
  }

  function applyView(view) {
    var results = document.querySelector("[data-discover-results]");
    if (results === null) {
      return;
    }
    results.classList.remove("g-view-grid");
    results.classList.remove("g-view-list");
    results.classList.add("g-view-" + view);
    var buttons = document.querySelectorAll("[data-discover-view]");
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].setAttribute(
        "aria-pressed",
        buttons[i].getAttribute("data-discover-view") === view ? "true" : "false"
      );
    }
  }

  function wireViewToggle() {
    var buttons = document.querySelectorAll("[data-discover-view]");
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener("click", function (event) {
        var view = event.currentTarget.getAttribute("data-discover-view") === "list" ? "list" : "grid";
        saveView(view);
        applyView(view);
      });
    }
    applyView(readStoredView());
  }

  /* ---------- versioned history state (design D2) ---------------------- */

  function makeHistoryState(criteria, pages, loadedCount, totalAtLoad, scrollY) {
    var pageList = [];
    var source = pages && pages.length ? pages : [{ cursor: null }];
    for (var i = 0; i < source.length; i += 1) {
      var cursor = source[i] && typeof source[i].cursor === "string" && source[i].cursor ? source[i].cursor : null;
      pageList.push({ cursor: i === 0 ? null : cursor });
    }
    if (pageList.length === 0) {
      pageList.push({ cursor: null });
    }
    return {
      discover: HISTORY_VERSION,
      criteria: shareableCriteria(criteria),
      pages: pageList,
      loadedCount: typeof loadedCount === "number" && loadedCount > 0 ? Math.round(loadedCount) : 0,
      totalAtLoad: typeof totalAtLoad === "number" ? totalAtLoad : null,
      scrollY: typeof scrollY === "number" && scrollY > 0 ? Math.round(scrollY) : 0
    };
  }

  function readHistoryState() {
    var state = null;
    try {
      state = history.state;
    } catch (error) {
      state = null;
    }
    if (!state || typeof state !== "object" || state.discover !== HISTORY_VERSION) {
      return null;
    }
    if (!state.criteria || typeof state.criteria !== "object") {
      return null;
    }
    if (!state.pages || typeof state.pages.length !== "number" || state.pages.length === 0) {
      return null;
    }
    var pages = [];
    for (var i = 0; i < state.pages.length; i += 1) {
      var page = state.pages[i];
      if (!page || typeof page !== "object") {
        return null;
      }
      var cursor = typeof page.cursor === "string" && page.cursor ? page.cursor : null;
      if (i === 0 && cursor !== null) {
        return null;
      }
      pages.push({ cursor: i === 0 ? null : cursor });
    }
    return {
      discover: HISTORY_VERSION,
      criteria: shareableCriteria(state.criteria),
      pages: pages,
      loadedCount: typeof state.loadedCount === "number" && state.loadedCount > 0 ? Math.round(state.loadedCount) : 0,
      totalAtLoad: typeof state.totalAtLoad === "number" ? state.totalAtLoad : null,
      scrollY: typeof state.scrollY === "number" && state.scrollY > 0 ? Math.round(state.scrollY) : 0
    };
  }

  function replaceHistoryUrl(url, state) {
    if (typeof state === "undefined") {
      history.replaceState(null, "", url);
    } else {
      history.replaceState(state, "", url);
    }
  }

  function pushHistoryUrl(url, state) {
    if (typeof state === "undefined") {
      history.pushState(null, "", url);
    } else {
      history.pushState(state, "", url);
    }
  }

  function writeHistoryState(state, replace) {
    var url = window.location.pathname + window.location.search;
    if (replace === false) {
      history.pushState(state, "", url);
    } else {
      history.replaceState(state, "", url);
    }
  }

  /* ---------- scroll restoration (manual while Discover active) -------- */

  function currentScrollY() {
    return Math.max(0, Math.round(window.scrollY || window.pageYOffset || 0));
  }

  function setManualScrollRestoration() {
    try {
      if ("scrollRestoration" in history) {
        history.scrollRestoration = "manual";
      }
    } catch (error) {
      // Older engines without manual restoration keep their default.
    }
  }

  function recordScrollState() {
    if (applyingScroll) {
      return;
    }
    var state = readHistoryState();
    if (state === null) {
      return;
    }
    state.scrollY = currentScrollY();
    writeHistoryState(state, true);
  }

  function scheduleScrollRecord() {
    if (scrollRecordTimer !== null) {
      return;
    }
    scrollRecordTimer = setTimeout(function () {
      scrollRecordTimer = null;
      recordScrollState();
    }, SCROLL_THROTTLE);
  }

  function restoreScroll(y) {
    var target = typeof y === "number" && y > 0 ? y : 0;
    applyingScroll = true;
    try {
      var doc = document.documentElement;
      var max = Math.max(0, (doc ? doc.scrollHeight : 0) - (window.innerHeight || 0));
      if (target > max) {
        target = max;
      }
      if (typeof window.scrollTo === "function") {
        window.scrollTo(0, target);
      }
    } catch (error) {
      // Scroll restore is best-effort.
    }
    setTimeout(function () {
      applyingScroll = false;
    }, SCROLL_SETTLE);
  }

  function wireHistoryScroll() {
    setManualScrollRestoration();
    window.addEventListener("scroll", scheduleScrollRecord, { passive: true });
    window.addEventListener("pagehide", function () {
      recordScrollState();
    });
  }
`;

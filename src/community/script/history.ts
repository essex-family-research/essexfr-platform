/**
 * OWNER: Agent 1 — Core & Navigation
 *
 * Grid/list view-toggle persistence + history skeleton (task 1.2). Wave 0
 * preserves current behaviour (view preference in the ONE localStorage key
 * `essexfr.discover.view`; replaceState for live search URL); task 1.7 adds
 * draft vs applied criteria, push/replace policy and Load-more history
 * state.
 *
 * FROZEN INTERFACE for Agent 2:
 *   replaceHistoryUrl(url) — replaceState (typing / quiet updates)
 *   pushHistoryUrl(url)    — pushState (explicit apply, e.g. facet/sort)
 */

export const HISTORY_SCRIPT = `
  // OWNER: Agent 1 — Core & Navigation
  // Grid/list view preference (localStorage, pre-sync key) + history helpers.
  var VIEW_KEY = "essexfr.discover.view";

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

  function replaceHistoryUrl(url) {
    history.replaceState(null, "", url);
  }

  function pushHistoryUrl(url) {
    history.pushState(null, "", url);
  }
`;

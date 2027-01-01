/**
 * OWNER: Agent 2 — Search, Filters & Sort
 *
 * Active-filter region behaviour (task 3.2 / 3.6): delegated clicks on
 * `[data-discover-remove-filter]`, `[data-discover-clear-search]` and
 * `[data-discover-clear-all]` inside the page (active region + filtered
 * empty-state actions). Plain clicks are intercepted: the next criteria are
 * computed from `currentCriteria()` (one key removed / query cleared / full
 * reset to Newest), committed with `commitCriteria(next, {push:true})`, the
 * logical focus target is handed to results-ui for after the DOM update and
 * the action is announced through Agent 1's `announce()`. Modifier and
 * middle clicks keep the real no-JS href navigation.
 */

export const FILTERS_UI_SCRIPT = `
  // OWNER: Agent 2 — Search, Filters & Sort
  // Active-filter region: remove one filter / clear search / clear all with
  // logical focus handoff and announcements. Real links work with JS off.
  var pendingFilterFocus = null;

  function filterControlFromEvent(event, attribute) {
    var node = event.target;
    while (node !== null && node !== undefined) {
      if (typeof node.getAttribute === "function" && node.getAttribute(attribute) !== null) {
        return node;
      }
      node = node.parentNode;
    }
    return null;
  }

  function filterKeyForLink(link) {
    var node = link;
    while (node !== null && node !== undefined) {
      if (typeof node.getAttribute === "function") {
        var ownKey = node.getAttribute("data-filter-key");
        if (ownKey !== null && ownKey !== "") return ownKey;
      }
      node = node.parentNode;
    }
    var href = typeof link.getAttribute === "function" ? link.getAttribute("href") || "" : "";
    var mark = href.indexOf("?");
    if (mark === -1) {
      return href === "/community" ? "all" : "";
    }
    var parsed = typeof readCriteria === "function" ? readCriteria(href.slice(mark + 1)) : null;
    if (parsed === null || typeof parsed !== "object") return "";
    var i;
    for (i = 0; i < FACET_KIND_ORDER.length; i += 1) {
      var kind = FACET_KIND_ORDER[i];
      if (parsed.facets && parsed.facets[kind]) return FACET_PARAM_BY_KIND[kind];
      if (parsed.kinds && parsed.kinds[kind] === true) return "kind:" + kind;
    }
    if (typeof parsed.kind === "string" && parsed.kind !== "") {
      if (typeof parsed.facet === "string" && parsed.facet !== "") {
        return FACET_PARAM_BY_KIND[parsed.kind] || "";
      }
      return "kind:" + parsed.kind;
    }
    return trimmedText(parsed.q) ? "q" : "";
  }

  function filterActionLabel(key) {
    if (key === "q") return "search";
    if (key.indexOf("kind:") === 0) {
      var onlyKind = key.slice(5);
      return PICKER_SINGULAR[onlyKind] ? "any " + PICKER_SINGULAR[onlyKind].toLowerCase() : "filter";
    }
    var kind = FACET_KIND_BY_PARAM[key];
    return kind && PICKER_SINGULAR[kind] ? PICKER_SINGULAR[kind].toLowerCase() : "filter";
  }

  function takeFilterFocusIntent() {
    var intent = pendingFilterFocus;
    pendingFilterFocus = null;
    return intent;
  }

  function handleFilterControlClick(event) {
    if (event.defaultPrevented) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (typeof event.button === "number" && event.button !== 0) return;
    var control = filterControlFromEvent(event, "data-discover-remove-filter");
    var mode = "remove";
    if (control === null) {
      control = filterControlFromEvent(event, "data-discover-clear-search");
      mode = "search";
    }
    if (control === null) {
      control = filterControlFromEvent(event, "data-discover-clear-all");
      mode = "all";
    }
    if (control === null) return;
    event.preventDefault();
    var base = currentCriteriaCopy();
    var next;
    var message;
    if (mode === "all") {
      next = { q: "", facets: {}, kinds: {}, sort: "newest", cursor: null };
      pendingFilterFocus = { mode: "all" };
      message = "All filters cleared. Showing latest research.";
    } else if (mode === "search") {
      next = removeCriteriaKey(base, "q");
      pendingFilterFocus = { mode: "search" };
      message = "Search cleared.";
    } else {
      var key = filterKeyForLink(control);
      if (key === "" || key === "all") {
        next = { q: "", facets: {}, kinds: {}, sort: "newest", cursor: null };
        pendingFilterFocus = { mode: "all" };
        message = "All filters cleared. Showing latest research.";
      } else {
        next = removeCriteriaKey(base, key);
        pendingFilterFocus = { mode: "remove", key: key };
        message = "Removed filter: " + filterActionLabel(key) + ".";
      }
    }
    if (typeof announce === "function") announce(message);
    commitCriteria(next, { push: true });
  }

  function initFiltersUI() {
    if (document.documentElement.getAttribute("data-filters-ui-wired") === "on") {
      return;
    }
    document.documentElement.setAttribute("data-filters-ui-wired", "on");
    document.addEventListener("click", handleFilterControlClick);
  }
`;

/**
 * OWNER: Agent 2 — Search, Filters & Sort
 *
 * Facet picker option clicks (task 3.1 / 3.6) + the shared canonical criteria
 * helpers used by filters-ui / sort / results-ui. Reuses Agent 1's overlay
 * controller (`overlays.ts`: `[data-discover-picker]` / `[data-discover-panel]`)
 * and the frozen `commitCriteria` / `currentCriteria` interface in
 * `client.ts`.
 *
 * Option links are real anchors to the canonical /community URL (work with
 * JS off). With JS, a plain click (no modifier/middle-click) is intercepted:
 * the criteria are rebuilt from `currentCriteria()`, the selected kind's slug
 * is set (or removed when the same slug is already selected; kind-only "any"
 * flags are dropped), the overlay closes and `commitCriteria(next, {push:true})`
 * applies the change. DOM APIs only — never HTML string sinks.
 */

export const PICKERS_SCRIPT = `
  // OWNER: Agent 2 — Search, Filters & Sort
  // Facet pickers + shared canonical criteria helpers for filters-ui, sort
  // and results-ui. Frozen interface: commitCriteria / currentCriteria /
  // readCriteria, overlays.ts closeOverlays()/overlayClose().
  var FACET_KIND_ORDER = ["SURNAME", "PARISH", "RECORD_TYPE", "PERIOD", "THEME"];
  var FACET_PARAM_BY_KIND = {
    SURNAME: "surname",
    PARISH: "parish",
    RECORD_TYPE: "record_type",
    PERIOD: "period",
    THEME: "theme"
  };
  var FACET_KIND_BY_PARAM = {
    surname: "SURNAME",
    parish: "PARISH",
    record_type: "RECORD_TYPE",
    period: "PERIOD",
    theme: "THEME"
  };
  var PICKER_ID_BY_KIND = {
    SURNAME: "surname",
    PARISH: "parish",
    RECORD_TYPE: "record_type",
    PERIOD: "period",
    THEME: "theme"
  };
  var PICKER_SINGULAR = {
    SURNAME: "Surname",
    PARISH: "Parish",
    RECORD_TYPE: "Record type",
    PERIOD: "Period",
    THEME: "Theme"
  };
  var PICKER_PLURAL = {
    SURNAME: "Surnames",
    PARISH: "Parishes",
    RECORD_TYPE: "Documents",
    PERIOD: "Period",
    THEME: "Themes"
  };
  var PICKER_ALL = {
    SURNAME: "All surnames",
    PARISH: "All parishes",
    RECORD_TYPE: "All record types",
    PERIOD: "All periods",
    THEME: "All themes"
  };
  var SORT_LABELS = { newest: "Newest", oldest: "Oldest", title: "A–Z", relevance: "Relevance" };

  function trimmedText(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  function cloneCriteriaMaps(source) {
    var out = { q: "", facets: {}, kinds: {}, sort: "newest", cursor: null };
    if (source === null || source === undefined || typeof source !== "object") {
      return out;
    }
    out.q = trimmedText(source.q);
    out.sort = typeof source.sort === "string" && SORT_LABELS[source.sort] ? source.sort : "newest";
    out.cursor = typeof source.cursor === "string" && source.cursor !== "" ? source.cursor : null;
    var i;
    var kind;
    if (source.facets && typeof source.facets === "object") {
      for (i = 0; i < FACET_KIND_ORDER.length; i += 1) {
        kind = FACET_KIND_ORDER[i];
        if (typeof source.facets[kind] === "string" && source.facets[kind] !== "") {
          out.facets[kind] = source.facets[kind];
        }
      }
    }
    if (source.kinds && typeof source.kinds === "object") {
      for (i = 0; i < FACET_KIND_ORDER.length; i += 1) {
        kind = FACET_KIND_ORDER[i];
        if (source.kinds[kind] === true && !out.facets[kind]) {
          out.kinds[kind] = true;
        }
      }
    }
    var hasCanonical = false;
    for (i = 0; i < FACET_KIND_ORDER.length; i += 1) {
      kind = FACET_KIND_ORDER[i];
      if (out.facets[kind] || out.kinds[kind]) hasCanonical = true;
    }
    if (!hasCanonical && typeof source.kind === "string" && FACET_KIND_ORDER.indexOf(source.kind) !== -1) {
      if (typeof source.facet === "string" && source.facet !== "") {
        out.facets[source.kind] = source.facet;
      } else {
        out.kinds[source.kind] = true;
      }
    }
    if (out.sort === "relevance" && out.q === "") out.sort = "newest";
    return out;
  }

  function currentCriteriaCopy() {
    var cur = null;
    if (typeof currentCriteria === "function") {
      cur = currentCriteria();
    }
    var out = cloneCriteriaMaps(cur);
    var input = typeof discoverInput === "function" ? discoverInput() : null;
    if (input !== null && typeof input.value === "string") {
      out.q = trimmedText(input.value);
    }
    if (out.sort === "relevance" && out.q === "") out.sort = "newest";
    out.cursor = null;
    return out;
  }

  function criteriaQuery(criteria, cursor) {
    var c = cloneCriteriaMaps(criteria);
    var params = new URLSearchParams();
    if (c.q) params.set("q", c.q);
    var i;
    var kind;
    for (i = 0; i < FACET_KIND_ORDER.length; i += 1) {
      kind = FACET_KIND_ORDER[i];
      if (c.facets[kind]) params.set(FACET_PARAM_BY_KIND[kind], c.facets[kind]);
    }
    var kindOnlyEmitted = false;
    for (i = 0; i < FACET_KIND_ORDER.length; i += 1) {
      kind = FACET_KIND_ORDER[i];
      if (c.kinds[kind] === true && !c.facets[kind] && !kindOnlyEmitted) {
        params.set("kind", kind);
        kindOnlyEmitted = true;
      }
    }
    if (c.sort && c.sort !== "newest") params.set("sort", c.sort);
    if (typeof cursor === "string" && cursor !== "") params.set("cursor", cursor);
    return params.toString();
  }

  function criteriaPath(criteria, cursor) {
    var query = criteriaQuery(criteria, cursor);
    return query ? "/community?" + query : "/community";
  }

  function criteriaForKind(criteria, kind, slug) {
    var next = cloneCriteriaMaps(criteria);
    next.cursor = null;
    if (slug) {
      next.facets[kind] = slug;
      delete next.kinds[kind];
    } else {
      delete next.facets[kind];
      delete next.kinds[kind];
    }
    if (next.sort === "relevance" && !next.q) next.sort = "newest";
    return next;
  }

  function removeCriteriaKey(criteria, key) {
    var next = cloneCriteriaMaps(criteria);
    next.cursor = null;
    if (key === "q") {
      next.q = "";
      if (next.sort === "relevance") next.sort = "newest";
      return next;
    }
    if (key.indexOf("kind:") === 0) {
      var onlyKind = key.slice(5);
      delete next.kinds[onlyKind];
      delete next.facets[onlyKind];
      return next;
    }
    var kind = FACET_KIND_BY_PARAM[key];
    if (kind) {
      delete next.facets[kind];
      delete next.kinds[kind];
    }
    return next;
  }

  function closePickerOverlays() {
    if (typeof closeOverlays === "function") {
      closeOverlays(false);
      return;
    }
    if (typeof overlayClose === "function") {
      overlayClose(false);
    }
  }

  function optionNodeFromEvent(target) {
    var node = target;
    while (node !== null && node !== undefined) {
      if (typeof node.getAttribute === "function" && node.getAttribute("data-discover-option") !== null) {
        return node;
      }
      node = node.parentNode;
    }
    return null;
  }

  function handlePickerOptionClick(event) {
    if (event.defaultPrevented) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (typeof event.button === "number" && event.button !== 0) return;
    var option = optionNodeFromEvent(event.target);
    if (option === null) return;
    event.preventDefault();
    var kind = option.getAttribute("data-facet-kind") || "";
    var slug = option.getAttribute("data-facet-slug") || "";
    var clearKind = option.getAttribute("data-facet-clear") || "";
    if (clearKind !== "" && FACET_KIND_ORDER.indexOf(clearKind) !== -1) {
      kind = clearKind;
      slug = "";
    }
    if (FACET_KIND_ORDER.indexOf(kind) === -1) {
      closePickerOverlays();
      return;
    }
    var next = currentCriteriaCopy();
    if (slug !== "") {
      if (next.facets[kind] === slug) {
        delete next.facets[kind];
      } else {
        next.facets[kind] = slug;
      }
      delete next.kinds[kind];
    } else {
      delete next.facets[kind];
      delete next.kinds[kind];
    }
    if (next.sort === "relevance" && !next.q) next.sort = "newest";
    next.cursor = null;
    // Keep keyboard focus logical: after the DOM update, return focus to the
    // picker trigger for the kind that changed (results-ui consumes this).
    var focusChanged = !sameCriteria(currentCriteria(), next);
    pendingFilterFocus = null;
    if (focusChanged && typeof FACET_PARAM_BY_KIND === "object" && FACET_PARAM_BY_KIND[kind]) {
      pendingFilterFocus = { mode: "remove", key: FACET_PARAM_BY_KIND[kind] };
    }
    closePickerOverlays();
    commitCriteria(next, { push: true });
  }

  function initPickers() {
    if (document.documentElement.getAttribute("data-pickers-wired") === "on") {
      return;
    }
    document.documentElement.setAttribute("data-pickers-wired", "on");
    document.addEventListener("click", handlePickerOptionClick);
  }
`;

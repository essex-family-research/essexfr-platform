/**
 * OWNER: Agent 2 — Search, Filters & Sort
 *
 * Results rendering (Wave 1): dynamic heading + exact count, active-filter
 * DOM, picker trigger/panel counts, sort control sync, cards via Agent 3's
 * `cardNode`, empty/error/retry states, Load more, loading feedback and the
 * restore notice. DOM APIs only (createElement / textContent / setAttribute)
 * — never HTML string sinks; the no-HTML hygiene test covers the output.
 *
 * FROZEN INTERFACE (Agent 1 client.ts calls this):
 *   renderResultsUI(payload)
 *     payload = { status: number, body: object | null, replaceList: boolean,
 *                 criteria?: { q, kind, facet, facets, kinds, sort, cursor },
 *                 notice?: string | null }
 *       status 200 -> render items (replaceList true replaces the grid,
 *                     false appends for Load more), update heading/count,
 *                     active filters, picker counts and sort, then state.
 *       other      -> render the error state for that status/body; when
 *                     replaceList is true the stale grid + Load more clear.
 *   initResultsUI()
 *     Binds the shared `results`, `statusNode` and `grid` references plus the
 *     delegated Retry / Load more / Start-over controls (runs once from
 *     boot.ts before wireDiscover).
 *   setDiscoverLoading(on)
 *     aria-busy immediately; the visible [data-discover-loading] spinner
 *     appears after the 250 ms feedback delay and clears on completion/error.
 *   setRestoreNotice(text)
 *     Shows/hides [data-discover-restore-notice] (Agent 1 history restore).
 *
 * Calls Agent 3's cards.ts `cardNode(item, index)` and hooks `initReveal()`
 * / `wireSlides(scope)` when present. Error codes map to the honest copy:
 * invalid_cursor (400), invalid_input (422), otherwise unavailable.
 */

export const RESULTS_UI_SCRIPT = `
    // OWNER: Agent 2 — Search, Filters & Sort
    // Results list, dynamic heading/count, active filters, states, loading
    // and Load more. Frozen interface: renderResultsUI(payload),
    // initResultsUI(), setDiscoverLoading(on), setRestoreNotice(text).
    var resultsCriteria = { q: "", facets: {}, kinds: {}, sort: "newest", cursor: null };
    var resultsTotal = null;
    var facetLabelCache = {};
    var loadingTimer = null;
    var loadingVisible = false;
    var resultsBound = false;

    function resultsCriteriaFromPayload(payload) {
      var criteria = null;
      if (payload && payload.criteria && typeof payload.criteria === "object") {
        criteria = cloneCriteriaMaps(payload.criteria);
      } else if (typeof currentCriteriaCopy === "function") {
        criteria = currentCriteriaCopy();
      } else {
        criteria = cloneCriteriaMaps(null);
      }
      criteria.cursor = null;
      return criteria;
    }

    function resultsHasFilters(criteria) {
      if (criteria.q !== "") return true;
      for (var i = 0; i < FACET_KIND_ORDER.length; i += 1) {
        var kind = FACET_KIND_ORDER[i];
        if (criteria.facets[kind] || criteria.kinds[kind] === true) return true;
      }
      return false;
    }

    function cacheFacetLabels(facets) {
      if (facets === null || facets === undefined || typeof facets.length !== "number") return;
      for (var i = 0; i < facets.length; i += 1) {
        var facet = facets[i];
        if (facet && typeof facet.kind === "string" && typeof facet.slug === "string" && typeof facet.label === "string" && facet.label !== "") {
          facetLabelCache[facet.kind + ":" + facet.slug] = facet.label;
        }
      }
    }

    function facetLabelForResults(kind, slug) {
      var key = kind + ":" + slug;
      if (facetLabelCache[key]) return facetLabelCache[key];
      var options = document.querySelectorAll("[data-discover-option][data-facet-kind]");
      for (var i = 0; i < options.length; i += 1) {
        if (options[i].getAttribute("data-facet-kind") === kind && options[i].getAttribute("data-facet-slug") === slug) {
          var label = options[i].getAttribute("data-facet-label");
          if (label) {
            facetLabelCache[key] = label;
            return label;
          }
        }
      }
      return slug;
    }

    function headingTextFor(criteria) {
      var parts = [];
      var i;
      var kind;
      if (criteria.q !== "") parts.push("“" + criteria.q + "”");
      for (i = 0; i < FACET_KIND_ORDER.length; i += 1) {
        kind = FACET_KIND_ORDER[i];
        if (criteria.facets[kind]) parts.push(facetLabelForResults(kind, criteria.facets[kind]));
      }
      for (i = 0; i < FACET_KIND_ORDER.length; i += 1) {
        kind = FACET_KIND_ORDER[i];
        if (criteria.kinds[kind] === true && !criteria.facets[kind]) {
          parts.push("any " + PICKER_SINGULAR[kind].toLowerCase());
        }
      }
      if (parts.length > 0) return "Research matching " + parts.join(" · ");
      if (criteria.sort && criteria.sort !== "newest") return "Research sorted by " + (SORT_LABELS[criteria.sort] || "Newest");
      return "Latest public research";
    }

    function updateCount(total) {
      var node = document.querySelector("[data-discover-count]");
      if (typeof total !== "number" || !isFinite(total)) {
        if (results !== null && results.removeAttribute) results.removeAttribute("data-discover-total");
        if (node !== null && node.parentNode !== null) node.parentNode.removeChild(node);
        return;
      }
      if (results !== null && results.setAttribute) results.setAttribute("data-discover-total", String(total));
      if (node === null) {
        var heading = document.querySelector("[data-discover-heading]");
        if (heading === null || heading.parentNode === null) return;
        node = el("p", "g-count", null);
        node.setAttribute("data-discover-count", "");
        heading.parentNode.appendChild(node);
      }
      node.textContent = total === 1 ? "1 result" : total + " results";
    }

    function updateHeading(criteria, total) {
      var heading = document.querySelector("[data-discover-heading]");
      if (heading !== null) heading.textContent = headingTextFor(criteria);
      updateCount(total);
    }

    function activeEntriesFor(criteria) {
      var items = [];
      var i;
      var kind;
      if (criteria.q !== "") {
        items.push({ key: "q", label: "Search: “" + criteria.q + "”", href: criteriaPath(removeCriteriaKey(criteria, "q")) });
      }
      for (i = 0; i < FACET_KIND_ORDER.length; i += 1) {
        kind = FACET_KIND_ORDER[i];
        if (criteria.facets[kind]) {
          items.push({
            key: FACET_PARAM_BY_KIND[kind],
            label: PICKER_SINGULAR[kind] + ": " + facetLabelForResults(kind, criteria.facets[kind]),
            href: criteriaPath(criteriaForKind(criteria, kind, ""))
          });
        }
      }
      for (i = 0; i < FACET_KIND_ORDER.length; i += 1) {
        kind = FACET_KIND_ORDER[i];
        if (criteria.kinds[kind] === true && !criteria.facets[kind]) {
          items.push({
            key: "kind:" + kind,
            label: "Any " + PICKER_SINGULAR[kind].toLowerCase(),
            href: criteriaPath(removeCriteriaKey(criteria, "kind:" + kind))
          });
        }
      }
      return items;
    }

    function updateActiveFilters(criteria) {
      var container = document.querySelector("[data-discover-active-filters]");
      if (container === null) return;
      while (container.firstChild !== null) {
        container.removeChild(container.firstChild);
      }
      var items = activeEntriesFor(criteria);
      var i;
      for (i = 0; i < items.length; i += 1) {
        var pill = el("span", "g-active-pill", null);
        pill.setAttribute("data-discover-active-filter", "");
        pill.setAttribute("data-filter-key", items[i].key);
        pill.appendChild(el("span", "g-active-label", items[i].label));
        var remove = document.createElement("a");
        remove.className = "g-active-remove";
        remove.setAttribute("data-discover-remove-filter", "");
        remove.setAttribute("href", items[i].href);
        remove.setAttribute("aria-label", "Remove filter: " + items[i].label);
        remove.textContent = "×";
        pill.appendChild(remove);
        container.appendChild(pill);
      }
      if (criteria.q !== "") {
        var clearSearch = document.createElement("a");
        clearSearch.className = "g-clear";
        clearSearch.setAttribute("data-discover-clear-search", "");
        clearSearch.setAttribute("href", criteriaPath(removeCriteriaKey(criteria, "q")));
        clearSearch.textContent = "Clear search";
        container.appendChild(clearSearch);
      }
      if (items.length > 0 || criteria.sort !== "newest") {
        var clearAll = document.createElement("a");
        clearAll.className = "g-clear";
        clearAll.setAttribute("data-discover-clear-all", "");
        clearAll.setAttribute("href", "/community");
        clearAll.textContent = "Clear all";
        container.appendChild(clearAll);
      }
      if (container.children.length === 0) container.setAttribute("hidden", "");
      else container.removeAttribute("hidden");
    }

    function updatePickerTriggers(criteria) {
      var hasFacets = false;
      var j;
      for (j = 0; j < FACET_KIND_ORDER.length; j += 1) {
        if (criteria.facets[FACET_KIND_ORDER[j]]) hasFacets = true;
      }
      for (j = 0; j < FACET_KIND_ORDER.length; j += 1) {
        var kind = FACET_KIND_ORDER[j];
        var trigger = document.querySelector('[data-discover-picker="' + PICKER_ID_BY_KIND[kind] + '"]');
        if (trigger === null) continue;
        var slug = criteria.facets[kind] || "";
        var anyOnly = criteria.kinds[kind] === true && !slug;
        var active = slug !== "" || anyOnly;
        var text = PICKER_PLURAL[kind];
        if (slug !== "") text = PICKER_SINGULAR[kind] + ": " + facetLabelForResults(kind, slug);
        else if (anyOnly) text = "Any " + PICKER_SINGULAR[kind].toLowerCase();
        var labelNode = trigger.querySelector(".g-picker-label");
        if (labelNode !== null) labelNode.textContent = text;
        if (trigger.classList) {
          if (active) trigger.classList.add("on");
          else trigger.classList.remove("on");
        }
        if (active) trigger.setAttribute("aria-current", "true");
        else trigger.removeAttribute("aria-current");
        var target;
        if (active) {
          target = criteriaForKind(criteria, kind, "");
        } else {
          target = cloneCriteriaMaps(criteria);
          target.cursor = null;
          if (!hasFacets) {
            delete target.facets[kind];
            target.kinds[kind] = true;
          }
        }
        trigger.setAttribute("href", criteriaPath(target));
      }
    }

    function rebuildPanelForKind(panel, kind, own, criteria) {
      while (panel.firstChild !== null) {
        panel.removeChild(panel.firstChild);
      }
      var selectedSlug = criteria.facets[kind] || "";
      var anyOnly = criteria.kinds[kind] === true && !selectedSlug;
      var clear = document.createElement("a");
      clear.setAttribute("data-discover-option", "");
      clear.setAttribute("data-facet-clear", kind);
      clear.setAttribute("href", criteriaPath(criteriaForKind(criteria, kind, "")));
      if (!selectedSlug && !anyOnly) clear.setAttribute("aria-current", "true");
      clear.textContent = PICKER_ALL[kind];
      panel.appendChild(clear);
      for (var i = 0; i < own.length; i += 1) {
        var entry = own[i];
        var label = typeof entry.label === "string" && entry.label !== "" ? entry.label : entry.slug;
        var link = document.createElement("a");
        link.setAttribute("data-discover-option", "");
        link.setAttribute("data-facet-kind", kind);
        link.setAttribute("data-facet-slug", entry.slug);
        link.setAttribute("data-facet-label", label);
        link.setAttribute("href", criteriaPath(criteriaForKind(criteria, kind, entry.slug)));
        if (selectedSlug === entry.slug) link.setAttribute("aria-current", "true");
        link.appendChild(document.createTextNode(label));
        if (typeof entry.count === "number" && isFinite(entry.count)) {
          var count = document.createElement("span");
          count.className = "g-option-count";
          count.setAttribute("data-facet-count", "");
          count.textContent = String(entry.count);
          link.appendChild(count);
        }
        panel.appendChild(link);
      }
    }

    function updateFacetPanels(facets, criteria) {
      var i;
      if (facets !== null && facets !== undefined && typeof facets.length === "number" && facets.length > 0) {
        for (i = 0; i < FACET_KIND_ORDER.length; i += 1) {
          var kind = FACET_KIND_ORDER[i];
          var panel = document.querySelector('[data-discover-panel="' + PICKER_ID_BY_KIND[kind] + '"]');
          if (panel === null) continue;
          var own = [];
          for (var j = 0; j < facets.length; j += 1) {
            var entry = facets[j];
            if (entry && entry.kind === kind && typeof entry.slug === "string" && entry.slug !== "") own.push(entry);
          }
          if (own.length === 0) continue;
          own.sort(function (a, b) {
            var la = typeof a.label === "string" && a.label !== "" ? a.label : a.slug;
            var lb = typeof b.label === "string" && b.label !== "" ? b.label : b.slug;
            var byLabel = la.localeCompare(lb, "en", { sensitivity: "base" });
            return byLabel !== 0 ? byLabel : a.slug.localeCompare(b.slug);
          });
          rebuildPanelForKind(panel, kind, own, criteria);
        }
        return;
      }
      // No first-page facets in this response: keep fallback options and only
      // sync the selected state (counts are never invented).
      var options = document.querySelectorAll("[data-discover-option]");
      for (i = 0; i < options.length; i += 1) {
        var node = options[i];
        var clearKind = node.getAttribute("data-facet-clear") || "";
        if (clearKind !== "") {
          if (!criteria.facets[clearKind] && criteria.kinds[clearKind] !== true) node.setAttribute("aria-current", "true");
          else node.removeAttribute("aria-current");
          continue;
        }
        var optionKind = node.getAttribute("data-facet-kind") || "";
        var optionSlug = node.getAttribute("data-facet-slug") || "";
        if (optionKind !== "" && criteria.facets[optionKind] === optionSlug) node.setAttribute("aria-current", "true");
        else node.removeAttribute("aria-current");
      }
    }

    function rebuildSortControl(criteria) {
      var select = document.querySelector("[data-discover-sort]");
      if (select === null) return;
      var rawAllowed = select.getAttribute("data-sort-options") || "newest,oldest,title,relevance";
      var parts = rawAllowed.split(",");
      var q = trimmedText(criteria.q);
      var visible = [];
      var i;
      for (i = 0; i < parts.length; i += 1) {
        var sort = parts[i].trim();
        if (!SORT_LABELS[sort]) continue;
        if (sort === "relevance" && q === "") continue;
        if (visible.indexOf(sort) === -1) visible.push(sort);
      }
      if (visible.length === 0) visible.push("newest");
      var active = visible.indexOf(criteria.sort) !== -1 ? criteria.sort : visible[0];
      criteria.sort = active;
      while (select.firstChild !== null) {
        select.removeChild(select.firstChild);
      }
      for (i = 0; i < visible.length; i += 1) {
        var option = document.createElement("option");
        option.value = visible[i];
        option.textContent = sortLabelText(visible[i]);
        if (visible[i] === active) option.setAttribute("selected", "selected");
        select.appendChild(option);
      }
      select.value = active;
      updateSortLabel(active);
    }

    function applyFilterFocus() {
      var intent = typeof takeFilterFocusIntent === "function" ? takeFilterFocusIntent() : null;
      if (intent === null) return;
      var heading = document.querySelector("[data-discover-heading]");
      var target = null;
      if (intent.mode === "search") {
        target = document.getElementById("discover-search");
      } else if (intent.mode === "remove" && typeof intent.key === "string") {
        var kind = "";
        if (intent.key.indexOf("kind:") === 0) kind = intent.key.slice(5);
        else kind = FACET_KIND_BY_PARAM[intent.key] || "";
        var pickerId = kind ? PICKER_ID_BY_KIND[kind] : "";
        if (pickerId) target = document.querySelector('[data-discover-picker="' + pickerId + '"]');
      }
      if (target === null) target = document.querySelector("[data-discover-active-filters] [data-discover-remove-filter]");
      if (target === null) target = heading;
      if (target !== null && typeof target.focus === "function") target.focus();
    }

    function applyCriteriaUi(criteria, facets, total, refreshHeading) {
      resultsCriteria = cloneCriteriaMaps(criteria);
      cacheFacetLabels(facets);
      if (results !== null) {
        results.setAttribute("data-q", resultsCriteria.q || "");
        results.setAttribute("data-sort", resultsCriteria.sort || "newest");
        try {
          results.setAttribute("data-facets", JSON.stringify(resultsCriteria.facets || {}));
        } catch (error) {
          results.setAttribute("data-facets", "{}");
        }
      }
      updateFacetPanels(facets, resultsCriteria);
      if (refreshHeading) updateHeading(resultsCriteria, total);
      updateActiveFilters(resultsCriteria);
      updatePickerTriggers(resultsCriteria);
      rebuildSortControl(resultsCriteria);
      applyFilterFocus();
    }

    function initResultsUI() {
      results = document.querySelector("[data-discover-results]");
      if (results === null) {
        statusNode = null;
        grid = null;
        return;
      }
      statusNode = results.querySelector("[data-discover-status]");
      grid = results.querySelector("[data-discover-items]");
      if (results.getAttribute("data-q") !== null && results.getAttribute("data-sort") !== null) {
        var seed = {
          q: results.getAttribute("data-q") || "",
          facets: {},
          kinds: {},
          sort: results.getAttribute("data-sort") || "newest",
          cursor: null
        };
        try {
          var parsedFacets = JSON.parse(results.getAttribute("data-facets") || "{}");
          if (parsedFacets && typeof parsedFacets === "object") seed.facets = parsedFacets;
        } catch (error) {
          seed.facets = {};
        }
        resultsCriteria = cloneCriteriaMaps(seed);
      }
      if (!resultsBound) {
        resultsBound = true;
        results.addEventListener("click", handleResultsClick);
      }
    }

    function handleResultsClick(event) {
      if (event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (typeof event.button === "number" && event.button !== 0) return;
      var node = event.target;
      while (node !== null && node !== undefined && node !== results) {
        if (typeof node.getAttribute === "function") {
          if (node.getAttribute("data-discover-more") !== null) {
            event.preventDefault();
            var cursor = node.getAttribute("data-discover-cursor") || "";
            if (!cursor) {
              var href = node.getAttribute("href") || "";
              var mark = href.indexOf("cursor=");
              if (mark !== -1) {
                var rest = href.slice(mark + 7);
                var amp = rest.indexOf("&");
                cursor = decodeURIComponent(amp === -1 ? rest : rest.slice(0, amp));
              }
            }
            if (cursor !== "" && typeof loadMore === "function") {
              try {
                loadMore(cursor);
              } catch (error) {
                // Older client builds read the link element instead of the
                // cursor string; their own delegate still runs.
              }
            }
            return;
          }
          if (node.getAttribute("data-discover-retry") !== null) {
            event.preventDefault();
            if (typeof retrySearch === "function") retrySearch();
            return;
          }
          if (node.getAttribute("data-discover-start-over") !== null) {
            event.preventDefault();
            var next = currentCriteriaCopy();
            next.cursor = null;
            if (typeof commitCriteria === "function") commitCriteria(next, { push: true, force: true });
            return;
          }
        }
        node = node.parentNode;
      }
    }

    function removeByClass(className) {
      if (results === null) {
        return;
      }
      var node = results.querySelector("." + className);
      if (node !== null && node.parentNode !== null) {
        node.parentNode.removeChild(node);
      }
    }

    function clearGrid() {
      if (grid === null) {
        return;
      }
      while (grid.firstChild !== null) {
        grid.removeChild(grid.firstChild);
      }
    }

    function hideMore() {
      removeByClass("g-more");
    }

    function showMore(cursor) {
      if (results === null) {
        return;
      }
      var href = criteriaPath(resultsCriteria, cursor);
      var wrap = results.querySelector(".g-more");
      if (wrap === null) {
        wrap = el("p", "g-more", null);
        var link = document.createElement("a");
        link.className = "btn btn--dark";
        link.setAttribute("data-discover-more", "");
        link.textContent = "Load more research";
        wrap.appendChild(link);
        results.appendChild(wrap);
      }
      var current = wrap.querySelector("[data-discover-more]");
      if (current !== null) {
        current.setAttribute("href", href);
        current.setAttribute("data-discover-cursor", cursor);
      }
    }

    function showEmpty(isFiltered) {
      removeByClass("g-empty");
      removeByClass("g-error");
      var box = el("div", "g-empty", null);
      box.setAttribute("data-discover-empty", "");
      var link = document.createElement("a");
      if (isFiltered) {
        box.appendChild(el("h3", "", "No published research matches these filters."));
        box.appendChild(el("p", "", "Try a different word or choose Latest to see all published research."));
        link.className = "btn btn--dark";
        link.setAttribute("href", "/community");
        link.textContent = "Show Latest";
        box.appendChild(link);
      } else {
        box.appendChild(el("h3", "", "Public research is just getting started."));
        box.appendChild(
          el(
            "p",
            "",
            "No research notes have been published publicly yet. When Essex researchers share their work, it will appear here."
          )
        );
        // data-member on the server-rendered results container: on a
        // signed-in page the JS empty state must NEVER add the guest auth
        // CTA (mirrors guestEmptySite(member) server-side — qa-verdict
        // BUG-2, 2026-12-28). Guests keep their Create account button.
        if (results.getAttribute("data-member") !== "true") {
          link.className = "btn";
          link.setAttribute("href", "/wall/signup");
          link.textContent = "Create account";
          box.appendChild(link);
        }
      }
      results.appendChild(box);
    }

    function decorateEmptyActions() {
      if (results === null) return;
      var box = results.querySelector(".g-empty");
      if (box === null) return;
      if (box.getAttribute("data-discover-actions") === "on") return;
      box.setAttribute("data-discover-actions", "on");
      var items = activeEntriesFor(resultsCriteria);
      var actions = el("div", "g-empty-actions", null);
      var i;
      for (i = 0; i < items.length; i += 1) {
        if (items[i].key === "q") continue;
        var remove = document.createElement("a");
        remove.className = "g-action g-empty-remove";
        remove.setAttribute("data-discover-remove-filter", "");
        remove.setAttribute("data-filter-key", items[i].key);
        remove.setAttribute("href", items[i].href);
        remove.textContent = "Remove: " + items[i].label;
        actions.appendChild(remove);
      }
      if (resultsCriteria.q !== "") {
        var clear = document.createElement("a");
        clear.className = "g-action g-empty-remove";
        clear.setAttribute("data-discover-clear-search", "");
        clear.setAttribute("href", criteriaPath(removeCriteriaKey(resultsCriteria, "q")));
        clear.textContent = "Clear search";
        actions.appendChild(clear);
      }
      if (actions.children.length > 0) box.appendChild(actions);
    }

    function errorCopy(code) {
      if (code === "invalid_cursor") {
        return {
          title: "This page link has expired.",
          body: "Start again from Latest to see current research."
        };
      }
      if (code === "invalid_input") {
        return {
          title: "That search could not be run.",
          body: "Check the filters and try again."
        };
      }
      return {
        title: "Search is temporarily unavailable.",
        body: "Published research could not be loaded just now. Please try again."
      };
    }

    function codeOf(body, statusCode) {
      if (body && body.error && typeof body.error.code === "string") {
        return body.error.code;
      }
      if (statusCode === 400) {
        return "invalid_cursor";
      }
      if (statusCode === 422) {
        return "invalid_input";
      }
      return "unavailable";
    }

    function renderError(code, clearStaleList) {
      removeByClass("g-empty");
      removeByClass("g-error");
      if (clearStaleList) {
        clearGrid();
        hideMore();
      }
      var copy = errorCopy(code);
      var block = el("div", "g-error", null);
      block.setAttribute("role", "alert");
      block.setAttribute("data-discover-error", "");
      block.appendChild(el("h3", "", copy.title));
      block.appendChild(el("p", "", copy.body));
      var actions = el("div", "g-actions", null);
      var link = document.createElement("a");
      link.className = "btn btn--dark";
      link.setAttribute("href", "/community");
      link.textContent = "Show Latest";
      actions.appendChild(link);
      if (code === "invalid_cursor") {
        var start = document.createElement("a");
        start.className = "g-action";
        start.setAttribute("data-discover-start-over", "");
        start.setAttribute("href", criteriaPath(resultsCriteria));
        start.textContent = "Start from the beginning";
        actions.appendChild(start);
      }
      var retry = document.createElement("button");
      retry.setAttribute("type", "button");
      retry.className = "btn btn--dark";
      retry.setAttribute("data-discover-retry", "");
      retry.textContent = "Retry";
      actions.appendChild(retry);
      block.appendChild(actions);
      results.appendChild(block);
      if (typeof announce === "function") announce(copy.title + " " + copy.body);
    }

    function renderSuccess(body, replaceList) {
      var list = body && body.items && body.items.length ? body.items : [];
      removeByClass("g-error");
      removeByClass("g-empty");
      removeByClass("g-start-over");
      var added = list.length;
      if (grid !== null) {
        if (replaceList) {
          clearGrid();
        }
        var start = replaceList ? 0 : grid.children.length;
        for (var i = 0; i < list.length; i += 1) {
          grid.appendChild(cardNode(list[i], start + i));
        }
      }
      if (replaceList && list.length === 0) {
        showEmpty(resultsHasFilters(resultsCriteria));
        if (resultsHasFilters(resultsCriteria)) decorateEmptyActions();
      }
      if (body && body.nextCursor) {
        showMore(body.nextCursor);
      } else {
        hideMore();
      }
      if (typeof initReveal === "function") initReveal();
      if (typeof wireSlides === "function") wireSlides(grid || document);
      if (typeof announce === "function") {
        if (replaceList) {
          if (typeof resultsTotal === "number" && isFinite(resultsTotal)) {
            announce(resultsTotal === 1 ? "1 result" : resultsTotal + " results");
          } else {
            announce(list.length === 0 ? "No results" : "Results updated");
          }
        } else {
          var shown = grid !== null ? grid.children.length : added;
          var message = "Loaded " + added + " more, " + shown + " shown";
          if (typeof resultsTotal === "number" && isFinite(resultsTotal)) message += " of " + resultsTotal;
          announce(message);
        }
      }
    }

    function loadingIndicatorNode() {
      return results !== null ? results.querySelector("[data-discover-loading]") : null;
    }

    function showLoadingIndicator() {
      loadingTimer = null;
      loadingVisible = true;
      if (results !== null) results.classList.add("is-loading");
      var node = loadingIndicatorNode();
      if (node !== null) node.removeAttribute("hidden");
      if (typeof announce === "function") announce("Loading…");
    }

    function hideLoadingIndicator() {
      if (loadingTimer !== null) {
        clearTimeout(loadingTimer);
        loadingTimer = null;
      }
      loadingVisible = false;
      if (results !== null) results.classList.remove("is-loading");
      var node = loadingIndicatorNode();
      if (node !== null) node.setAttribute("hidden", "");
    }

    function setDiscoverLoading(on) {
      if (results === null) {
        return;
      }
      if (on) {
        results.setAttribute("aria-busy", "true");
        if (!loadingVisible && loadingTimer === null) {
          loadingTimer = setTimeout(showLoadingIndicator, 250);
        }
        return;
      }
      results.setAttribute("aria-busy", "false");
      hideLoadingIndicator();
    }

    function setRestoreNotice(text) {
      var node = document.querySelector("[data-discover-restore-notice]");
      if (node === null) {
        return;
      }
      if (typeof text === "string" && text !== "") {
        node.textContent = text;
        node.removeAttribute("hidden");
        if (typeof announce === "function") announce(text);
        return;
      }
      node.textContent = "";
      node.setAttribute("hidden", "");
    }

    function renderResultsUI(payload) {
      if (payload === null || typeof payload !== "object") {
        return;
      }
      var replaceList = payload.replaceList === true;
      var criteria = resultsCriteriaFromPayload(payload);
      var body = payload.body;
      var facets = body && Object.prototype.toString.call(body.facets) === "[object Array]" ? body.facets : null;
      var total = body && typeof body.total === "number" && isFinite(body.total) ? body.total : null;
      if (typeof setDiscoverLoading === "function") {
        setDiscoverLoading(false);
      }
      if (payload.status === 200) {
        resultsTotal = total;
        applyCriteriaUi(criteria, facets, replaceList ? total : null, replaceList);
        if (!replaceList) {
          updateCount(total);
        }
        renderSuccess(body, replaceList);
      } else {
        applyCriteriaUi(criteria, null, null, replaceList);
        if (replaceList) resultsTotal = null;
        renderError(codeOf(body, payload.status), replaceList);
      }
      if (typeof payload.notice === "string" && payload.notice !== "") {
        setRestoreNotice(payload.notice);
      } else if (replaceList) {
        setRestoreNotice("");
      }
    }
`;

/**
 * OWNER: Agent 1 — Core & Navigation
 *
 * Live search, fetch, abort and Load more (task 1.2 skeleton). Wave 0
 * preserves current behaviour (250 ms debounce, Enter/button, abort
 * superseded, same-origin /api/discover proxy, cursor Load more); tasks
 * 1.5–1.7 extend criteria, history and pagination behind the frozen
 * interface below.
 *
 * FROZEN INTERFACE for Agent 2 (Search, Filters & Sort):
 *   commitCriteria(nextCriteria, opts)
 *     Applies the next criteria object and runs one request.
 *     nextCriteria: { q?, kind?, facet?, facets?, kinds?, sort?, cursor? }
 *     opts: { push?: boolean } (history policy stays owned by history.ts).
 *   currentCriteria()
 *     Returns the criteria currently applied to the results:
 *     { q, kind, facet, facets, kinds, sort, cursor }.
 *   retrySearch()
 *     Re-requests the last applied q/facets/sort (Retry / Show Latest).
 *
 * Results rendering is Agent 2's results-ui.ts: this module calls
 *   renderResultsUI(payload)
 * where payload is { status: number, body: object | null, replaceList: boolean }.
 * status 200 renders the items (replace or append), any other status renders
 * the error state for that status/body. Agent 3's cards.ts renders cards via
 * results-ui.
 */

export const CLIENT_SCRIPT = `
  // OWNER: Agent 1 — Core & Navigation
  // Live search, fetch, abort and Load more. Frozen interface for Agent 2:
  // commitCriteria(nextCriteria, opts), currentCriteria(), retrySearch().
  var searchController = null;
  var searchTimer = null;
  var appliedCriteria = {
    q: "",
    kind: "",
    facet: "",
    facets: {},
    kinds: {},
    sort: "newest",
    cursor: null
  };

  function discoverInput() {
    return document.getElementById("discover-search");
  }

  function activeKind() {
    return results !== null ? results.getAttribute("data-kind") || "" : "";
  }

  function activeFacet() {
    return results !== null ? results.getAttribute("data-facet") || "" : "";
  }

  function typedQuery() {
    var input = discoverInput();
    return input !== null ? input.value.trim() : "";
  }

  function buildQuery() {
    return writeCriteria({ q: typedQuery(), kind: activeKind(), facet: activeFacet() });
  }

  function filtered() {
    return typedQuery() !== "" || activeKind() !== "";
  }

  function currentCriteria() {
    return {
      q: appliedCriteria.q,
      kind: appliedCriteria.kind,
      facet: appliedCriteria.facet,
      facets: appliedCriteria.facets,
      kinds: appliedCriteria.kinds,
      sort: appliedCriteria.sort,
      cursor: appliedCriteria.cursor
    };
  }

  function refreshAppliedCriteria() {
    appliedCriteria.q = typedQuery();
    appliedCriteria.kind = activeKind();
    appliedCriteria.facet = activeFacet();
  }

  function commitCriteria(nextCriteria, opts) {
    var next = nextCriteria || {};
    var input = discoverInput();
    if (input !== null && typeof next.q === "string") {
      input.value = next.q;
    }
    if (results !== null) {
      if (typeof next.kind === "string") {
        results.setAttribute("data-kind", next.kind);
      }
      if (typeof next.facet === "string") {
        results.setAttribute("data-facet", next.facet);
      }
    }
    if (typeof next.sort === "string" && next.sort) {
      appliedCriteria.sort = next.sort;
    }
    if (next.facets && typeof next.facets === "object") {
      appliedCriteria.facets = next.facets;
    }
    if (next.kinds && typeof next.kinds === "object") {
      appliedCriteria.kinds = next.kinds;
    }
    if (opts && opts.push) {
      // Explicit applications (facet/sort) push history in task 1.7; Wave 0
      // keeps the existing replace-only behaviour.
      runSearch();
      return;
    }
    runSearch();
  }

  function retrySearch() {
    runSearch();
  }

  function abortInFlight() {
    if (searchController !== null) {
      searchController.abort();
      searchController = null;
    }
  }

  function clearTimer() {
    if (searchTimer !== null) {
      clearTimeout(searchTimer);
      searchTimer = null;
    }
  }

  function handleResponse(response) {
    return response.json().then(
      function (body) {
        return { status: response.status, body: body };
      },
      function () {
        return { status: response.status, body: null };
      }
    );
  }

  function runSearch() {
    clearTimer();
    abortInFlight();
    baseParams = buildQuery();
    refreshAppliedCriteria();
    appliedCriteria.cursor = null;
    var own = new AbortController();
    searchController = own;
    setBusy(true);
    setStatus("Searching…");
    // Same page size as the server render (12) so the first page and the
    // Load more cursor line up; limit stays out of the visible URL.
    fetch("/api/discover?" + (baseParams ? baseParams + "&" : "") + "limit=12", {
      signal: own.signal,
      credentials: "same-origin",
      headers: { accept: "application/json" }
    })
      .then(handleResponse)
      .then(function (result) {
        if (own.signal.aborted) {
          return;
        }
        searchController = null;
        setBusy(false);
        setStatus("");
        if (result.status === 200) {
          replaceHistoryUrl("/community" + (baseParams ? "?" + baseParams : ""));
          renderResultsUI({ status: 200, body: result.body, replaceList: true });
        } else {
          renderResultsUI({ status: result.status, body: result.body, replaceList: true });
        }
      })
      .catch(function (error) {
        if (own.signal.aborted || (error && error.name === "AbortError")) {
          return;
        }
        searchController = null;
        setBusy(false);
        setStatus("");
        renderResultsUI({ status: 0, body: null, replaceList: true });
      });
  }

  function loadMore(link) {
    clearTimer();
    abortInFlight();
    var href = link.getAttribute("href") || "";
    var question = href.indexOf("?");
    var query = question >= 0 ? href.slice(question + 1) : "";
    var own = new AbortController();
    searchController = own;
    setBusy(true);
    setStatus("Searching…");
    fetch("/api/discover?" + query, {
      signal: own.signal,
      credentials: "same-origin",
      headers: { accept: "application/json" }
    })
      .then(handleResponse)
      .then(function (result) {
        if (own.signal.aborted) {
          return;
        }
        searchController = null;
        setBusy(false);
        setStatus("");
        if (result.status === 200) {
          if (query) {
            replaceHistoryUrl("/community?" + query);
          }
          renderResultsUI({ status: 200, body: result.body, replaceList: false });
        } else {
          renderResultsUI({ status: result.status, body: result.body, replaceList: false });
        }
      })
      .catch(function (error) {
        if (own.signal.aborted || (error && error.name === "AbortError")) {
          return;
        }
        searchController = null;
        setBusy(false);
        setStatus("");
        renderResultsUI({ status: 0, body: null, replaceList: false });
      });
  }

  function wireDiscover() {
    var form = qs("[data-discover-form]");
    if (form === null || results === null) {
      return;
    }
    var input = discoverInput();
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      runSearch();
    });
    if (input !== null) {
      input.addEventListener("input", function () {
        clearTimer();
        searchTimer = setTimeout(runSearch, 250);
      });
    }
    results.addEventListener("click", function (event) {
      var node = event.target;
      while (node !== null && node !== results) {
        if (node.getAttribute && node.getAttribute("data-discover-more") !== null) {
          event.preventDefault();
          loadMore(node);
          return;
        }
        node = node.parentNode;
      }
    });
    // Current filter state (matches the server-rendered links) so a Load more
    // before any JS search keeps q/kind/facet in the next href.
    baseParams = buildQuery();
    refreshAppliedCriteria();
  }
`;

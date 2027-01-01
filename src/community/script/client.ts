/**
 * OWNER: Agent 1 — Core & Navigation
 *
 * Discover client state machine (task 1.7; design D2/D3): criteria, pages,
 * request lifecycle, history push/replace policy, Load more, no-JS cursor URL
 * upgrade and best-effort prefix restore with notice.
 *
 * FROZEN INTERFACE for Agent 2 (Search, Filters & Sort):
 *   commitCriteria(nextCriteria, opts)
 *     Merges `nextCriteria` onto the applied criteria, resets pages to page 1
 *     and runs one request. `nextCriteria` may carry `{ q, kind, facet,
 *     facets, kinds, sort, cursor }`; explicit commits push a history entry
 *     only when the resulting criteria differ from the applied ones (pass
 *     `opts.push: false` to replace instead; `opts.force: true` to re-fetch
 *     unchanged criteria). Unchanged criteria are a no-op.
 *   currentCriteria()
 *     Returns `{ q, kind, facet, facets, kinds, sort, cursor }` for the
 *     applied criteria.
 *   retrySearch()
 *     Re-requests the last applied q/facets/sort (Retry / Show Latest),
 *     replacing the current history entry (never pushing).
 *   loadMore(cursorOrLink)
 *     Fetches the next page for the given cursor (string or Load-more link),
 *     appends via renderResultsUI({ replaceList: false }), stores the cursor
 *     in history.state (never the address bar), updates total and focus.
 *
 * Results rendering is Agent 2's results-ui.ts: this module calls
 *   renderResultsUI(payload)
 * where payload is { status, body, replaceList, criteria, notice }.
 * status 200 renders the items (replace or append), any other status renders
 * the error state for that status/body. Optional hooks defined by Agent 2:
 * setDiscoverLoading(bool) and setRestoreNotice(text); both are called
 * guarded when present.
 */

export const CLIENT_SCRIPT = `
  // OWNER: Agent 1 — Core & Navigation
  // Discover state machine, history policy, Load more, no-JS cursor upgrade
  // and prefix restore. Frozen interface for Agent 2: commitCriteria,
  // currentCriteria, retrySearch, loadMore (top-level function declaration).
  var searchController = null;
  var searchTimer = null;
  var appliedCriteria = emptyClientCriteria();
  var loadingMoreCursor = null;
  var lastNextCursor = null;

  function discoverInput() {
    return document.getElementById("discover-search");
  }

  function typedQuery() {
    var input = discoverInput();
    if (input === null) {
      return "";
    }
    var value = typeof input.value === "string" ? input.value.trim() : "";
    return value.length > 100 ? value.slice(0, 100) : value;
  }

  function activeKind() {
    return legacyFieldsForCriteria(appliedCriteria).kind;
  }

  function activeFacet() {
    return legacyFieldsForCriteria(appliedCriteria).facet;
  }

  function isFilteredCriteria(criteria) {
    if (criteria === null || criteria === undefined) {
      return false;
    }
    if (criteria.q) {
      return true;
    }
    var i;
    if (criteria.facets) {
      for (i = 0; i < DISCOVER_FACET_KINDS.length; i += 1) {
        if (criteria.facets[DISCOVER_FACET_KINDS[i]]) {
          return true;
        }
      }
    }
    if (criteria.kinds) {
      for (i = 0; i < DISCOVER_FACET_KINDS.length; i += 1) {
        if (criteria.kinds[DISCOVER_FACET_KINDS[i]] === true) {
          return true;
        }
      }
    }
    return false;
  }

  function filtered() {
    return isFilteredCriteria(appliedCriteria);
  }

  function currentCriteria() {
    var c = shareableCriteria(appliedCriteria);
    var legacy = legacyFieldsForCriteria(c);
    return {
      q: c.q,
      kind: legacy.kind,
      facet: legacy.facet,
      facets: c.facets,
      kinds: c.kinds,
      sort: c.sort,
      cursor: null
    };
  }

  function updateInputForCriteria(criteria) {
    var input = discoverInput();
    if (input !== null) {
      input.value = criteria && criteria.q ? criteria.q : "";
    }
  }

  function updateResultsAttrs(criteria) {
    if (results === null) {
      return;
    }
    var legacy = legacyFieldsForCriteria(criteria);
    results.setAttribute("data-kind", legacy.kind);
    results.setAttribute("data-facet", legacy.facet);
  }

  function buildQuery() {
    baseParams = writeCriteria(appliedCriteria);
    return baseParams;
  }

  function applyHook(name, value) {
    if (name === "loading" && typeof setDiscoverLoading === "function") {
      setDiscoverLoading(value);
    }
    if (name === "notice" && typeof setRestoreNotice === "function") {
      setRestoreNotice(value);
    }
  }

  function setLoadingState(isLoading) {
    applyHook("loading", isLoading);
    setBusy(isLoading);
    if (isLoading) {
      setStatus("Searching…");
    }
  }

  function stopLoading() {
    setBusy(false);
    applyHook("loading", false);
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

  // Single fetch site: same-origin /api/discover proxy with abort signal and
  // same-origin credentials (guests are rewritten server-side to public).
  function fetchDiscoverPage(criteria, cursor, signal) {
    var query = criteriaToApiQuery(criteria, { cursor: cursor || null, limit: 12 });
    return fetch("/api/discover?" + query, {
      signal: signal,
      credentials: "same-origin",
      headers: { accept: "application/json" }
    }).then(handleResponse);
  }

  function domCardCount() {
    return grid !== null && grid.children ? grid.children.length : 0;
  }

  function firstNumberInText(text) {
    if (typeof text !== "string") {
      return null;
    }
    var digits = "";
    for (var i = 0; i < text.length; i += 1) {
      var ch = text.charAt(i);
      if (ch >= "0" && ch <= "9") {
        digits += ch;
      } else if (digits) {
        break;
      }
    }
    return digits ? Number(digits) : null;
  }

  function displayedTotal() {
    if (results === null) {
      return null;
    }
    var attr = results.getAttribute("data-discover-total");
    if (attr !== null && attr !== "") {
      var direct = Number(attr);
      if (!isNaN(direct)) {
        return direct;
      }
    }
    var node = results.querySelector("[data-discover-total]");
    if (node !== null) {
      var dataValue = node.getAttribute("data-total");
      if (dataValue !== null && dataValue !== "") {
        var dataTotal = Number(dataValue);
        if (!isNaN(dataTotal)) {
          return dataTotal;
        }
      }
      return firstNumberInText(node.textContent || "");
    }
    return null;
  }

  function cursorFromLink(link) {
    if (!link || typeof link.getAttribute !== "function") {
      return "";
    }
    var href = link.getAttribute("href") || "";
    var question = href.indexOf("?");
    if (question < 0) {
      return "";
    }
    return new URLSearchParams(href.slice(question + 1)).get("cursor") || "";
  }

  function parseMoreCursor() {
    if (results === null) {
      return "";
    }
    return cursorFromLink(results.querySelector("[data-discover-more]"));
  }

  function restoreNoticeText(shown) {
    var n = typeof shown === "number" && shown > 0 ? shown : 0;
    return "Some results changed since you left — showing the latest " + n + " result" + (n === 1 ? "" : "s") + ".";
  }

  function showRestoreNotice(text) {
    if (typeof setRestoreNotice === "function") {
      setRestoreNotice(text);
      announce(text);
      return;
    }
    announce(text);
    if (results === null) {
      return;
    }
    var node = results.querySelector("[data-discover-restore-notice]");
    if (node === null) {
      node = el("p", "g-restore-notice", null);
      node.setAttribute("data-discover-restore-notice", "");
      if (grid !== null && grid.parentNode === results) {
        results.insertBefore(node, grid);
      } else {
        results.appendChild(node);
      }
    }
    node.textContent = text;
  }

  /* ---------- page 1 commit / live typing / retry ---------------------- */

  function runCriteriaPageOne(criteria, opts) {
    opts = opts || {};
    clearTimer();
    abortInFlight();
    var next = normalizeCriteria(criteria);
    appliedCriteria = next;
    if (opts.setInput !== false) {
      updateInputForCriteria(next);
    }
    updateResultsAttrs(next);
    baseParams = writeCriteria(next);
    var url = criteriaHref(next);
    var scroll = typeof opts.scrollY === "number" ? opts.scrollY : currentScrollY();
    var mode = opts.history || "replace";
    var initialState = makeHistoryState(next, [{ cursor: null }], 0, null, scroll);
    if (mode === "push") {
      pushHistoryUrl(url, initialState);
    } else if (mode === "replace") {
      replaceHistoryUrl(url, initialState);
    } else {
      writeHistoryState(initialState, true);
    }
    var own = new AbortController();
    searchController = own;
    setLoadingState(true);
    return fetchDiscoverPage(next, null, own.signal).then(
      function (result) {
        if (own.signal.aborted) {
          return;
        }
        searchController = null;
        loadingMoreCursor = null;
        stopLoading();
        setStatus("");
        if (result.status === 200) {
          var body = result.body || {};
          var items = body.items && body.items.length ? body.items : [];
          var total = typeof body.total === "number" ? body.total : null;
          lastNextCursor = body.nextCursor || null;
          renderResultsUI({
            status: 200,
            body: result.body,
            replaceList: true,
            criteria: currentCriteria(),
            notice: opts.notice || ""
          });
          var shown = domCardCount();
          if (shown === 0 && items.length > 0) {
            shown = items.length;
          }
          var finalState = makeHistoryState(next, [{ cursor: null }], shown, total, scroll);
          writeHistoryState(finalState, true);
        } else {
          renderResultsUI({
            status: result.status,
            body: result.body,
            replaceList: true,
            criteria: currentCriteria(),
            notice: opts.notice || ""
          });
        }
      },
      function (error) {
        if (own.signal.aborted || (error && error.name === "AbortError")) {
          return;
        }
        searchController = null;
        loadingMoreCursor = null;
        stopLoading();
        setStatus("");
        renderResultsUI({
          status: 0,
          body: null,
          replaceList: true,
          criteria: currentCriteria(),
          notice: opts.notice || ""
        });
      }
    );
  }

  function commitCriteria(nextCriteria, opts) {
    var options = opts || {};
    var next = normalizeCriteria(nextCriteria, appliedCriteria);
    var changed = !sameCriteria(appliedCriteria, next);
    if (!changed && !options.force) {
      // Unchanged criteria: no fetch, no duplicate history entry (Enter after
      // the debounced live search already applied the same query is a no-op).
      if (nextCriteria && typeof nextCriteria.q === "string") {
        var input = discoverInput();
        if (input !== null) {
          input.value = next.q || "";
        }
      }
      return;
    }
    // Explicit commits push by default (facet/sort/clear); pass
    // { push: false } for replace-only updates. Live typing calls
    // runCriteriaPageOne directly with history "replace".
    var push = options.push !== false;
    runCriteriaPageOne(next, {
      history: push ? "push" : "replace",
      setInput: options.setInput !== false,
      notice: options.notice || ""
    });
  }

  function retrySearch() {
    clearTimer();
    var current = shareableCriteria(appliedCriteria);
    runCriteriaPageOne(current, {
      history: "replace",
      setInput: true
    });
  }

  // Debounced live typing: updates the current history entry (replaceState),
  // never pushes, and leaves the input's draft text untouched.
  function runSearch() {
    clearTimer();
    var q = typedQuery();
    var next = normalizeCriteria({ q: q }, appliedCriteria);
    if (sameCriteria(appliedCriteria, next)) {
      return;
    }
    runCriteriaPageOne(next, { history: "replace", setInput: false });
  }

  /* ---------- Load more (top-level, visible to results-ui) ------------- */

  function focusLoadedCard(previousCount) {
    if (grid !== null && grid.children) {
      var target = typeof focusResultItem === "function" ? focusResultItem(previousCount) : false;
      if (target) {
        return true;
      }
    }
    return false;
  }

  function loadMore(cursorOrLink) {
    var cursor = typeof cursorOrLink === "string" ? cursorOrLink : cursorFromLink(cursorOrLink);
    if (!cursor) {
      return;
    }
    if (loadingMoreCursor === cursor) {
      return;
    }
    var existingState = readHistoryState();
    if (existingState !== null) {
      for (var p = 0; p < existingState.pages.length; p += 1) {
        if (existingState.pages[p].cursor === cursor) {
          return;
        }
      }
    }
    clearTimer();
    abortInFlight();
    loadingMoreCursor = cursor;
    var own = new AbortController();
    searchController = own;
    setLoadingState(true);
    var previousCount = domCardCount();
    var moreLink = results !== null ? results.querySelector("[data-discover-more]") : null;
    var linkHadFocus = moreLink !== null && document.activeElement === moreLink;
    var criteria = shareableCriteria(appliedCriteria);
    return fetchDiscoverPage(criteria, cursor, own.signal).then(
      function (result) {
        if (own.signal.aborted) {
          return;
        }
        searchController = null;
        loadingMoreCursor = null;
        stopLoading();
        setStatus("");
        if (result.status === 200) {
          var body = result.body || {};
          var items = body.items && body.items.length ? body.items : [];
          var total = typeof body.total === "number" ? body.total : null;
          var current = readHistoryState();
          var pages = current ? current.pages.slice() : [{ cursor: null }];
          if (pages.length === 0 || pages[0].cursor !== null) {
            pages.unshift({ cursor: null });
          }
          var lastPage = pages[pages.length - 1];
          if (!lastPage || lastPage.cursor !== cursor) {
            pages.push({ cursor: cursor });
          }
          var savedScroll = current ? current.scrollY : currentScrollY();
          var totalAtLoad = total !== null ? total : (current ? current.totalAtLoad : null);
          var nextState = makeHistoryState(criteria, pages, previousCount, totalAtLoad, savedScroll);
          // Never write the cursor into the address bar: the entry URL stays
          // the canonical shareable criteria URL and the cursor lives only in
          // history.state.
          replaceHistoryUrl(criteriaHref(criteria), nextState);
          lastNextCursor = body.nextCursor || null;
          renderResultsUI({
            status: 200,
            body: result.body,
            replaceList: false,
            criteria: currentCriteria(),
            notice: ""
          });
          nextState.loadedCount = domCardCount();
          nextState.scrollY = savedScroll;
          writeHistoryState(nextState, true);
          var newMore = results !== null ? results.querySelector("[data-discover-more]") : null;
          if (newMore !== null && linkHadFocus) {
            try {
              newMore.focus();
            } catch (error) {
              // keep going
            }
          } else if (items.length > 0 && (linkHadFocus || newMore === null)) {
            focusLoadedCard(previousCount);
          }
          var totalText = total !== null ? " of " + total : "";
          announce("Loaded " + items.length + " more, " + nextState.loadedCount + " shown" + totalText + ".");
        } else {
          renderResultsUI({
            status: result.status,
            body: result.body,
            replaceList: false,
            criteria: currentCriteria(),
            notice: ""
          });
        }
      },
      function (error) {
        if (own.signal.aborted || (error && error.name === "AbortError")) {
          return;
        }
        searchController = null;
        loadingMoreCursor = null;
        stopLoading();
        setStatus("");
        renderResultsUI({
          status: 0,
          body: null,
          replaceList: false,
          criteria: currentCriteria(),
          notice: ""
        });
      }
    );
  }

  /* ---------- prefix restore (Back/Forward, reload, bfcache) ----------- */

  function finishRestore(criteria, prefix, loadedCount, totalAtLoad, scrollY) {
    var state = makeHistoryState(criteria, prefix, loadedCount, totalAtLoad, scrollY);
    state.scrollY = typeof scrollY === "number" && scrollY > 0 ? Math.round(scrollY) : 0;
    replaceHistoryUrl(criteriaHref(criteria), state);
    restoreScroll(state.scrollY);
  }

  function restoreEntry(saved) {
    clearTimer();
    abortInFlight();
    var criteria = normalizeCriteria(saved.criteria);
    appliedCriteria = criteria;
    updateInputForCriteria(criteria);
    updateResultsAttrs(criteria);
    baseParams = writeCriteria(criteria);
    var snapshot = makeHistoryState(
      criteria,
      saved.pages,
      saved.loadedCount,
      saved.totalAtLoad,
      saved.scrollY
    );
    replaceHistoryUrl(criteriaHref(criteria), snapshot);
    var own = new AbortController();
    searchController = own;
    setLoadingState(true);
    return fetchDiscoverPage(criteria, null, own.signal).then(
      function (result) {
        if (own.signal.aborted) {
          return;
        }
        searchController = null;
        stopLoading();
        setStatus("");
        if (result.status !== 200 || !result.body) {
          renderResultsUI({
            status: result.status,
            body: result.body,
            replaceList: true,
            criteria: currentCriteria(),
            notice: ""
          });
          return;
        }
        var body = result.body;
        var total = typeof body.total === "number" ? body.total : null;
        var totalChanged = total !== null && saved.totalAtLoad !== null && total !== saved.totalAtLoad;
        renderResultsUI({
          status: 200,
          body: body,
          replaceList: true,
          criteria: currentCriteria(),
          notice: ""
        });
        lastNextCursor = body.nextCursor || null;
        var prefix = [{ cursor: null }];
        var latestTotal = total !== null ? total : saved.totalAtLoad;
        if (totalChanged || saved.pages.length <= 1) {
          if (totalChanged) {
            showRestoreNotice(restoreNoticeText(domCardCount()));
          }
          finishRestore(criteria, prefix, domCardCount(), latestTotal, saved.scrollY);
          return;
        }
        var stopped = false;
        var chain = Promise.resolve();
        for (var i = 1; i < saved.pages.length; i += 1) {
          (function (index) {
            chain = chain.then(function () {
              if (stopped || own.signal.aborted) {
                return;
              }
              var pageCursor = saved.pages[index] ? saved.pages[index].cursor : null;
              if (!pageCursor) {
                stopped = true;
                return;
              }
              return fetchDiscoverPage(criteria, pageCursor, own.signal).then(
                function (pageResult) {
                  if (stopped || own.signal.aborted) {
                    return;
                  }
                  if (pageResult.status === 200 && pageResult.body) {
                    var pageBody = pageResult.body;
                    var pageTotal = typeof pageBody.total === "number" ? pageBody.total : null;
                    if (saved.totalAtLoad !== null && pageTotal !== null && pageTotal !== saved.totalAtLoad) {
                      stopped = true;
                      latestTotal = pageTotal;
                      return;
                    }
                    renderResultsUI({
                      status: 200,
                      body: pageBody,
                      replaceList: false,
                      criteria: currentCriteria(),
                      notice: ""
                    });
                    lastNextCursor = pageBody.nextCursor || null;
                    prefix.push({ cursor: pageCursor });
                    if (pageTotal !== null) {
                      latestTotal = pageTotal;
                    }
                  } else {
                    stopped = true;
                  }
                },
                function () {
                  stopped = true;
                }
              );
            });
          })(i);
        }
        return chain.then(function () {
          if (own.signal.aborted) {
            return;
          }
          searchController = null;
          stopLoading();
          setStatus("");
          if (stopped) {
            showRestoreNotice(restoreNoticeText(domCardCount()));
          }
          finishRestore(criteria, prefix, domCardCount(), latestTotal, saved.scrollY);
        });
      },
      function (error) {
        if (own.signal.aborted || (error && error.name === "AbortError")) {
          return;
        }
        searchController = null;
        stopLoading();
        setStatus("");
        renderResultsUI({
          status: 0,
          body: null,
          replaceList: true,
          criteria: currentCriteria(),
          notice: ""
        });
      }
    );
  }

  // Reload / return from article: page 1 is the server-rendered baseline when
  // its criteria match history.state; re-fetch the stored cursor pages in
  // order, keeping the first valid prefix and showing an explicit notice on
  // an expired cursor, a failed page or a changed total.
  function restoreFromBaseline(saved) {
    clearTimer();
    abortInFlight();
    var criteria = normalizeCriteria(saved.criteria);
    appliedCriteria = criteria;
    updateInputForCriteria(criteria);
    updateResultsAttrs(criteria);
    baseParams = writeCriteria(criteria);
    replaceHistoryUrl(criteriaHref(criteria), saved);
    lastNextCursor = parseMoreCursor();
    var baselineTotal = displayedTotal();
    var latestTotal = baselineTotal !== null ? baselineTotal : saved.totalAtLoad;
    if (baselineTotal !== null && saved.totalAtLoad !== null && baselineTotal !== saved.totalAtLoad && saved.pages.length <= 1) {
      latestTotal = baselineTotal;
      showRestoreNotice(restoreNoticeText(domCardCount()));
    }
    if (saved.pages.length <= 1) {
      var state = makeHistoryState(
        criteria,
        [{ cursor: null }],
        domCardCount(),
        latestTotal,
        saved.scrollY
      );
      writeHistoryState(state, true);
      restoreScroll(saved.scrollY);
      return;
    }
    var own = new AbortController();
    searchController = own;
    setLoadingState(true);
    var prefix = [{ cursor: null }];
    var stopped = false;
    var chain = Promise.resolve();
    for (var i = 1; i < saved.pages.length; i += 1) {
      (function (index) {
        chain = chain.then(function () {
          if (stopped || own.signal.aborted) {
            return;
          }
          var pageCursor = saved.pages[index] ? saved.pages[index].cursor : null;
          if (!pageCursor) {
            stopped = true;
            return;
          }
          return fetchDiscoverPage(criteria, pageCursor, own.signal).then(
            function (pageResult) {
              if (stopped || own.signal.aborted) {
                return;
              }
              if (pageResult.status === 200 && pageResult.body) {
                var pageBody = pageResult.body;
                var pageTotal = typeof pageBody.total === "number" ? pageBody.total : null;
                if (saved.totalAtLoad !== null && pageTotal !== null && pageTotal !== saved.totalAtLoad) {
                  stopped = true;
                  latestTotal = pageTotal;
                  return;
                }
                renderResultsUI({
                  status: 200,
                  body: pageBody,
                  replaceList: false,
                  criteria: currentCriteria(),
                  notice: ""
                });
                lastNextCursor = pageBody.nextCursor || null;
                prefix.push({ cursor: pageCursor });
                if (pageTotal !== null) {
                  latestTotal = pageTotal;
                }
              } else {
                stopped = true;
              }
            },
            function () {
              stopped = true;
            }
          );
        });
      })(i);
    }
    chain.then(function () {
      if (own.signal.aborted) {
        return;
      }
      searchController = null;
      stopLoading();
      setStatus("");
      if (stopped) {
        showRestoreNotice(restoreNoticeText(domCardCount()));
      }
      finishRestore(criteria, prefix, domCardCount(), latestTotal, saved.scrollY);
    });
  }

  /* ---------- no-JS cursor URL upgrade (design D2, spec DX-4) ---------- */

  function existingSlugSet() {
    var seen = {};
    if (grid === null) {
      return seen;
    }
    var links = typeof grid.querySelectorAll === "function" ? grid.querySelectorAll("a[href]") : [];
    for (var i = 0; i < links.length; i += 1) {
      var href = links[i].getAttribute("href") || "";
      if (href.indexOf("/community/") === 0) {
        var slug = href.slice("/community/".length);
        if (slug) {
          seen["s:" + slug] = true;
        }
      }
    }
    if (grid.children) {
      for (var j = 0; j < grid.children.length; j += 1) {
        var card = grid.children[j];
        var id = card && typeof card.getAttribute === "function" ? card.getAttribute("data-article-id") : null;
        if (id) {
          seen["id:" + id] = true;
        }
      }
    }
    return seen;
  }

  function prependCards(items) {
    if (grid === null || !items || !items.length) {
      return 0;
    }
    var seen = existingSlugSet();
    var nodes = [];
    for (var i = 0; i < items.length; i += 1) {
      var item = items[i];
      if (!item) {
        continue;
      }
      var slug = item.slug ? "s:" + item.slug : "";
      var idKey = item.articleId ? "id:" + item.articleId : "";
      if ((slug && seen[slug]) || (idKey && seen[idKey])) {
        continue;
      }
      if (slug) {
        seen[slug] = true;
      }
      if (idKey) {
        seen[idKey] = true;
      }
      if (typeof cardNode === "function") {
        nodes.push(cardNode(item, i));
      }
    }
    for (var j = nodes.length - 1; j >= 0; j -= 1) {
      grid.insertBefore(nodes[j], grid.firstChild);
    }
    return nodes.length;
  }

  function upgradeCursorUrl(urlCriteria, cursor) {
    var criteria = normalizeCriteria(urlCriteria);
    criteria.cursor = null;
    appliedCriteria = criteria;
    updateInputForCriteria(criteria);
    updateResultsAttrs(criteria);
    baseParams = writeCriteria(criteria);
    var initialState = makeHistoryState(
      criteria,
      [{ cursor: null }, { cursor: cursor }],
      domCardCount(),
      displayedTotal(),
      currentScrollY()
    );
    replaceHistoryUrl(criteriaHref(criteria), initialState);
    lastNextCursor = null;
    var own = new AbortController();
    searchController = own;
    setLoadingState(true);

    function finish(items, facets, nextCursor, total, notice) {
      if (own.signal.aborted) {
        return;
      }
      searchController = null;
      stopLoading();
      setStatus("");
      lastNextCursor = nextCursor || null;
      var combinedBody = {
        items: items,
        nextCursor: nextCursor || null,
        total: total,
        facets: facets
      };
      if (typeof renderResultsUI === "function") {
        renderResultsUI({
          status: 200,
          body: combinedBody,
          replaceList: true,
          criteria: criteria,
          notice: notice || null
        });
      }
      var state = makeHistoryState(
        criteria,
        [{ cursor: null }, { cursor: cursor }],
        items.length,
        total !== null ? total : initialState.totalAtLoad,
        currentScrollY()
      );
      writeHistoryState(state, true);
    }

    return fetchDiscoverPage(criteria, null, own.signal).then(
      function (result) {
        if (own.signal.aborted) {
          return;
        }
        if (result.status !== 200 || !result.body) {
          searchController = null;
          stopLoading();
          setStatus("");
          writeHistoryState(initialState, true);
          showRestoreNotice(restoreNoticeText(domCardCount()));
          return;
        }
        var page1 = result.body;
        var p1items = page1.items && page1.items.length ? page1.items : [];
        var total = typeof page1.total === "number" ? page1.total : null;
        var p1next = page1.nextCursor || null;
        return fetchDiscoverPage(criteria, cursor, own.signal).then(
          function (second) {
            if (own.signal.aborted) {
              return;
            }
            if (second && second.status === 200 && second.body) {
              var p2 = second.body;
              var p2items = p2.items && p2.items.length ? p2.items : [];
              var seen = {};
              var combined = [];
              var all = p1items.concat(p2items);
              var i;
              for (i = 0; i < all.length; i += 1) {
                var item = all[i];
                if (!item) {
                  continue;
                }
                var slugKey = item.slug ? "s:" + item.slug : "";
                var idKey = item.articleId ? "id:" + item.articleId : "";
                if ((slugKey && seen[slugKey]) || (idKey && seen[idKey])) {
                  continue;
                }
                if (slugKey) {
                  seen[slugKey] = true;
                }
                if (idKey) {
                  seen[idKey] = true;
                }
                combined.push(item);
              }
              var nextCursor = Object.prototype.hasOwnProperty.call(p2, "nextCursor") ? p2.nextCursor : null;
              var latestTotal = typeof p2.total === "number" ? p2.total : total;
              finish(combined, page1.facets, nextCursor, latestTotal, null);
            } else {
              finish(p1items, page1.facets, p1next, total, restoreNoticeText(p1items.length));
            }
          },
          function () {
            if (own.signal.aborted) {
              return;
            }
            finish(p1items, page1.facets, p1next, total, restoreNoticeText(p1items.length));
          }
        );
      },
      function () {
        if (own.signal.aborted) {
          return;
        }
        searchController = null;
        stopLoading();
        setStatus("");
        writeHistoryState(initialState, true);
        showRestoreNotice(restoreNoticeText(domCardCount()));
      }
    );
  }

  /* ---------- wiring ---------------------------------------------------- */

  function wireDiscover() {
    var form = qs("[data-discover-form]");
    if (form === null || results === null) {
      return;
    }
    wireHistoryScroll();
    var input = discoverInput();
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      clearTimer();
      var inputNode = discoverInput();
      var draft = typedQuery();
      if (inputNode !== null) {
        inputNode.value = draft;
      }
      var next = normalizeCriteria({ q: draft }, appliedCriteria);
      var changed = !sameCriteria(appliedCriteria, next);
      if (!changed) {
        return;
      }
      // Explicit submit pushes only when the applied criteria differ.
      runCriteriaPageOne(next, { history: "push", setInput: true });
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
          if (!event.defaultPrevented) {
            event.preventDefault();
            loadMore(node);
          }
          return;
        }
        if (
          node.tagName === "A" &&
          node.getAttribute &&
          (node.getAttribute("href") || "").indexOf("/community/") === 0
        ) {
          // Record the scroll position before navigating to an article.
          recordScrollState();
        }
        node = node.parentNode;
      }
    });
    window.addEventListener("popstate", function () {
      var state = readHistoryState();
      if (state !== null) {
        restoreEntry(state);
        return;
      }
      var urlCriteria = readCriteria(window.location.search);
      if (urlCriteria.cursor) {
        upgradeCursorUrl(urlCriteria, urlCriteria.cursor);
        return;
      }
      runCriteriaPageOne(normalizeCriteria(urlCriteria), {
        history: "replace",
        setInput: true
      });
    });
    window.addEventListener("pageshow", function (event) {
      if (!event || !event.persisted) {
        return;
      }
      var state = readHistoryState();
      if (state !== null) {
        restoreEntry(state);
      }
    });

    // Server-rendered error pages (400 invalid cursor, 422 invalid input,
    // 503) are already honest: keep the URL and input untouched and do not
    // upgrade cursors or re-fetch. Listeners above still power Retry / links.
    if (document.querySelector("[data-discover-error]") !== null) {
      var errorCriteria = normalizeCriteria(readCriteria(window.location.search));
      errorCriteria.cursor = null;
      appliedCriteria = errorCriteria;
      updateInputForCriteria(errorCriteria);
      updateResultsAttrs(errorCriteria);
      baseParams = writeCriteria(errorCriteria);
      lastNextCursor = null;
      return;
    }

    // Boot from the URL + existing history.state.
    var urlCriteria = readCriteria(window.location.search);
    var saved = readHistoryState();
    var matchesSaved = saved !== null && sameCriteria(saved.criteria, urlCriteria);
    if (urlCriteria.cursor) {
      if (matchesSaved) {
        replaceHistoryUrl(criteriaHref(saved.criteria), saved);
        restoreEntry(saved);
      } else {
        upgradeCursorUrl(urlCriteria, urlCriteria.cursor);
      }
      return;
    }
    if (saved !== null && matchesSaved) {
      restoreFromBaseline(saved);
      return;
    }
    var base = normalizeCriteria(urlCriteria);
    appliedCriteria = base;
    updateInputForCriteria(base);
    updateResultsAttrs(base);
    baseParams = writeCriteria(base);
    lastNextCursor = parseMoreCursor();
    var baselineState = makeHistoryState(
      base,
      [{ cursor: null }],
      domCardCount(),
      displayedTotal(),
      currentScrollY()
    );
    replaceHistoryUrl(criteriaHref(base), baselineState);
    restoreScroll(baselineState.scrollY);
  }
`;

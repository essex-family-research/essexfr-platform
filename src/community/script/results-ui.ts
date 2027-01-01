/**
 * OWNER: Agent 2 — Search, Filters & Sort
 *
 * Results rendering: result list, empty/error states and Load more (moved
 * here from the original single script in task 1.2; Agent 2 rewrites this in
 * Wave 1 for dynamic heading/count, Retry/Show Latest actions and loading
 * feedback). Wave 0 preserves the current behaviour exactly.
 *
 * FROZEN INTERFACE (Agent 1 client.ts calls this):
 *   renderResultsUI(payload)
 *     payload = { status: number, body: object | null, replaceList: boolean }
 *       status 200 -> render items (replaceList true replaces the grid,
 *                     false appends for Load more) + empty state + Load more.
 *       other      -> render the error state for that status/body; when
 *                     replaceList is true the stale grid + Load more clear.
 *   initResultsUI()
 *     Binds the shared `results`, `statusNode` and `grid` references used by
 *     client.ts / status.ts (runs once from boot.ts before wireDiscover).
 *
 * Calls Agent 3's cards.ts `cardNode(item, index)` for runtime cards and
 * Agent 3's `initReveal()` / `wireSlides(scope)` after rendering. Error
 * codes map to the honest copy: invalid_cursor (400), invalid_input (422),
 * otherwise unavailable.
 */

export const RESULTS_UI_SCRIPT = `
    // OWNER: Agent 2 — Search, Filters & Sort
    // Results list, empty/error states and Load more. Frozen interface:
    // renderResultsUI(payload), initResultsUI(). Cards come from cards.ts.
    function initResultsUI() {
      results = document.querySelector("[data-discover-results]");
      if (results === null) {
        statusNode = null;
        grid = null;
        return;
      }
      statusNode = results.querySelector("[data-discover-status]");
      grid = results.querySelector("[data-discover-items]");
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
      var href =
        "/community?" + (baseParams ? baseParams + "&" : "") + "cursor=" + encodeURIComponent(cursor);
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
      }
    }

    function showEmpty(isFiltered) {
      removeByClass("g-empty");
      removeByClass("g-error");
      var box = el("div", "g-empty", null);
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
      block.appendChild(el("h3", "", copy.title));
      block.appendChild(el("p", "", copy.body));
      var link = document.createElement("a");
      link.className = "btn btn--dark";
      link.setAttribute("href", "/community");
      link.textContent = "Show Latest";
      block.appendChild(link);
      results.appendChild(block);
    }

    function renderSuccess(body, replaceList) {
      var list = body && body.items && body.items.length ? body.items : [];
      removeByClass("g-error");
      removeByClass("g-empty");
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
        showEmpty(filtered());
      }
      if (body && body.nextCursor) {
        showMore(body.nextCursor);
      } else {
        hideMore();
      }
      initReveal();
      wireSlides(grid || document);
    }

    function renderResultsUI(payload) {
      if (payload === null || typeof payload !== "object") {
        return;
      }
      var replaceList = payload.replaceList === true;
      if (payload.status === 200) {
        renderSuccess(payload.body, replaceList);
        return;
      }
      renderError(codeOf(payload.body, payload.status), replaceList);
    }
`;

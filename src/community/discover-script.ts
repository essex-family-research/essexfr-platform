/**
 * The /community Discover client script (V50-02, design §4.2, spec V502-R7).
 *
 * One inline <script> appended AFTER the shell script on the Discover feed
 * only (`ShellPageOptions.extraScript`); its base64 SHA-256 is pinned in
 * `DISCOVER_SCRIPT_HASH` and listed beside the shell hash in the page CSP
 * (`v50Csp([DISCOVER_SCRIPT_HASH])`). discover-script.test.ts recomputes the
 * hash from this exact string and enforces the hygiene rules: DOM APIs only
 * (createElement/textContent/setAttribute — never innerHTML), fetch only to
 * /api/public/discover, the only timer is the 250 ms debounce, the only
 * storage is the grid/list preference, AbortController aborts superseded
 * requests, and there is no hash routing. Without JavaScript the page stays
 * fully usable: the form is a real GET form, chips and Load more are links.
 *
 * Written as one plain-string template (no backticks / no `${}` inside) so
 * the CSP hash covers exactly what ships.
 */

export const DISCOVER_SCRIPT = `(function () {
  "use strict";

  var VIEW_KEY = "essexfr.discover.view";
  var SVG_NS = "http://www.w3.org/2000/svg";
  var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  // Approved community WebP images (R2 essex-media/media/astro-public/community/):
  // public /media/<uuid> id -> file. Mapped ids are served SAME-ORIGIN through
  // the fixed 20-file allowlist route /media/community/<file> (CSP img-src
  // stays self); every other id keeps the /media/<uuid> gateway. Mirrors
  // src/media/community-webp.ts — community-webp.test.ts fails if they drift.
  var WEBP_FILE = {
    "14a60ecb-8d1a-4dd6-a16f-0844cd030917": "essex-wills-probate-before-1858-1-1600.webp",
    "0fd0cc6a-b92e-4d70-9919-1da79383a491": "essex-wills-probate-before-1858-2-1600.webp",
    "28265c86-f621-414a-8b07-d699a5272505": "essex-manorial-records-copyhold-1-1600.webp",
    "3e7614f1-c146-45e3-b080-e928d3314865": "essex-manorial-records-copyhold-2-1600.webp",
    "42f0ea03-2658-46a6-882e-4660904a65e2": "essex-settlement-papers-bastardy-1-1600.webp",
    "d409ede7-34d3-4447-81d2-01bc90953394": "essex-settlement-papers-bastardy-2-1600.webp",
    "8a8fdea2-42dd-41ac-9386-4e56ff1eee47": "essex-electoral-registers-poll-books-1-1600.webp",
    "a3d5537f-d407-4627-95b8-67420de4a737": "essex-electoral-registers-poll-books-2-1600.webp",
    "bf283344-e7d5-4583-a063-62e092d0ccaf": "essex-railway-workers-great-eastern-1-1600.webp",
    "574b45b5-f4aa-4e38-b034-2c9e2457c4d7": "essex-railway-workers-great-eastern-2-1600.webp",
    "4540b33e-6db5-4cc3-89ee-30045ea4991e": "essex-merchant-seamen-royal-navy-1-1600.webp",
    "0988b6d0-6f6d-45bc-b543-f10756c08a3b": "essex-merchant-seamen-royal-navy-2-1600.webp",
    "6009800a-9921-4fcf-af11-879cecc261fd": "essex-oaths-protestation-returns-1-1600.webp",
    "559e4e22-0416-4911-9d3d-f6c0689155ce": "essex-oaths-protestation-returns-2-1600.webp",
    "e9d2562f-0558-4240-8f63-97aa704e41a5": "essex-convicts-transportation-1-1600.webp",
    "4be3036e-c305-4039-b538-b97325637398": "essex-convicts-transportation-2-1600.webp",
    "9edeb3a8-4b42-403d-80e9-6f29d0d8b338": "essex-valuation-office-survey-1910-1-1600.webp",
    "a496b276-423c-4e76-a304-077032a4ec95": "essex-valuation-office-survey-1910-2-1600.webp",
    "d5e97eed-da5d-40ad-a4b6-0c2493f45e03": "london-gazette-essex-family-history-1-1600.webp",
    "e1daf8de-549e-4d3a-82ac-23e6ca2a89db": "london-gazette-essex-family-history-2-1600.webp"
  };
  function mediaSrc(id) {
    var file = WEBP_FILE[id];
    return file ? "/media/community/" + file : "/media/" + id;
  }
  var FILE_TEXT_PATHS = [
    "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z",
    "M14 2v4a2 2 0 0 0 2 2h4",
    "M10 9H8",
    "M16 13H8",
    "M16 17H8"
  ];

  var form = document.querySelector("[data-discover-form]");
  var results = document.querySelector("[data-discover-results]");
  if (form === null || results === null) {
    return;
  }

  var input = document.getElementById("discover-search");
  var status = document.querySelector("[data-discover-status]");
  var items = results.querySelector("[data-discover-items]");
  var controller = null;
  var timer = null;
  var baseParams = "";

  /* ---------- DOM builders (createElement / textContent only) ---------- */

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== null && text !== undefined) {
      node.textContent = text;
    }
    return node;
  }

  function svgIcon(size, paths) {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    for (var i = 0; i < paths.length; i += 1) {
      var path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", paths[i]);
      svg.appendChild(path);
    }
    return svg;
  }

  function dayOf(iso) {
    return typeof iso === "string" && iso.length >= 10 ? iso.slice(0, 10) : "";
  }

  function coverNode(item) {
    var link = document.createElement("a");
    link.className = "discover-cover";
    link.setAttribute("href", "/community/" + item.slug);
    link.setAttribute("tabindex", "-1");
    link.setAttribute("aria-hidden", "true");
    var coverId = item.coverMediaId;
    if (typeof coverId === "string" && UUID_RE.test(coverId)) {
      var img = document.createElement("img");
      img.setAttribute("src", mediaSrc(coverId));
      img.setAttribute("alt", "");
      img.setAttribute("loading", "lazy");
      img.setAttribute("decoding", "async");
      link.appendChild(img);
    } else {
      var fallback = el("span", "discover-cover-fallback", null);
      fallback.setAttribute("aria-hidden", "true");
      fallback.appendChild(svgIcon(24, FILE_TEXT_PATHS));
      fallback.appendChild(el("span", "", "Research note"));
      link.appendChild(fallback);
    }
    return link;
  }

  function cardNode(item) {
    var li = document.createElement("li");
    li.className = "discover-item";
    var article = document.createElement("article");
    article.className = "discover-card";
    article.appendChild(coverNode(item));

    var body = el("div", "discover-card-body", null);

    var top = el("p", "discover-card-top", null);
    top.appendChild(el("span", "discover-badge", "Public"));
    var author = el("span", "discover-author", null);
    var authorData = item.author || {};
    var initials = el(
      "span",
      "discover-initials",
      typeof authorData.initials === "string" ? authorData.initials : ""
    );
    initials.setAttribute("aria-hidden", "true");
    author.appendChild(initials);
    author.appendChild(
      el(
        "span",
        "discover-author-name",
        typeof authorData.displayName === "string" ? authorData.displayName : ""
      )
    );
    top.appendChild(author);
    body.appendChild(top);

    var heading = document.createElement("h3");
    heading.className = "discover-card-title";
    var titleLink = document.createElement("a");
    titleLink.setAttribute("href", "/community/" + item.slug);
    titleLink.textContent = typeof item.title === "string" ? item.title : "";
    heading.appendChild(titleLink);
    body.appendChild(heading);

    if (typeof item.excerpt === "string" && item.excerpt !== "") {
      body.appendChild(el("p", "discover-card-excerpt", item.excerpt));
    }

    var meta = el("p", "discover-card-meta", null);
    var time = document.createElement("time");
    time.setAttribute("datetime", typeof item.publishedAt === "string" ? item.publishedAt : "");
    time.textContent = "Published " + dayOf(item.publishedAt);
    meta.appendChild(time);
    body.appendChild(meta);

    if (item.facets && item.facets.length > 0) {
      var facetList = document.createElement("ul");
      facetList.className = "discover-facets";
      facetList.setAttribute("aria-label", "Facets");
      for (var i = 0; i < item.facets.length; i += 1) {
        var facet = item.facets[i];
        var facetLi = document.createElement("li");
        var facetLink = document.createElement("a");
        facetLink.className = "discover-facet";
        facetLink.setAttribute(
          "href",
          "/community?kind=" +
            encodeURIComponent(facet.kind) +
            "&facet=" +
            encodeURIComponent(facet.slug)
        );
        facetLink.textContent = typeof facet.label === "string" ? facet.label : "";
        facetLi.appendChild(facetLink);
        facetList.appendChild(facetLi);
      }
      body.appendChild(facetList);
    }

    article.appendChild(body);
    li.appendChild(article);
    return li;
  }

  /* ---------- results state (list / empty / error / load more) ---------- */

  function activeKind() {
    return results.getAttribute("data-kind") || "";
  }

  function activeFacet() {
    return results.getAttribute("data-facet") || "";
  }

  function buildQuery() {
    var params = new URLSearchParams();
    var q = input ? input.value.trim() : "";
    if (q) {
      params.set("q", q);
    }
    var kind = activeKind();
    if (kind) {
      params.set("kind", kind);
    }
    var facet = activeFacet();
    if (facet && kind) {
      params.set("facet", facet);
    }
    return params.toString();
  }

  function removeByClass(className) {
    var node = results.querySelector("." + className);
    if (node !== null && node.parentNode !== null) {
      node.parentNode.removeChild(node);
    }
  }

  function clearList() {
    if (items === null) {
      return;
    }
    while (items.firstChild !== null) {
      items.removeChild(items.firstChild);
    }
  }

  function moreWrap() {
    return results.querySelector(".discover-more-wrap");
  }

  function hideMore() {
    var wrap = moreWrap();
    if (wrap !== null && wrap.parentNode !== null) {
      wrap.parentNode.removeChild(wrap);
    }
  }

  function showMore(cursor) {
    var href =
      "/community?" +
      (baseParams ? baseParams + "&" : "") +
      "cursor=" +
      encodeURIComponent(cursor);
    var wrap = moreWrap();
    if (wrap === null) {
      wrap = document.createElement("p");
      wrap.className = "discover-more-wrap";
      var link = document.createElement("a");
      link.className = "btn btn--secondary discover-more";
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

  function showEmpty() {
    removeByClass("discover-empty");
    var empty = el("div", "discover-empty", null);
    empty.appendChild(svgIcon(24, FILE_TEXT_PATHS));
    empty.appendChild(el("h2", "", "No published research matches these filters."));
    empty.appendChild(
      el("p", "", "Try a different word or choose Latest to see all published research.")
    );
    var link = document.createElement("a");
    link.className = "btn btn--primary";
    link.setAttribute("href", "/community");
    link.textContent = "Show Latest";
    empty.appendChild(link);
    results.appendChild(empty);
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

  function codeOf(body, status) {
    if (body && body.error && typeof body.error.code === "string") {
      return body.error.code;
    }
    if (status === 400) {
      return "invalid_cursor";
    }
    if (status === 422) {
      return "invalid_input";
    }
    return "unavailable";
  }

  function renderError(code, clearStaleList) {
    removeByClass("discover-empty");
    removeByClass("discover-error");
    if (clearStaleList) {
      // A failed new search replaces the result set: stale cards and the old
      // pagination link go with it. A failed load-more keeps both (retryable).
      clearList();
      hideMore();
    }
    var copy = errorCopy(code);
    var block = el("div", "discover-error", null);
    block.setAttribute("role", "alert");
    block.appendChild(el("h2", "", copy.title));
    block.appendChild(el("p", "", copy.body));
    var link = document.createElement("a");
    link.className = "btn btn--secondary";
    link.setAttribute("href", "/community");
    link.textContent = "Show Latest";
    block.appendChild(link);
    results.appendChild(block);
  }

  function renderSuccess(body, replaceList) {
    var list = body && body.items && body.items.length ? body.items : [];
    removeByClass("discover-error");
    removeByClass("discover-empty");
    if (items !== null) {
      if (replaceList) {
        clearList();
      }
      for (var i = 0; i < list.length; i += 1) {
        items.appendChild(cardNode(list[i]));
      }
    }
    if (replaceList && list.length === 0) {
      showEmpty();
    }
    if (body && body.nextCursor) {
      showMore(body.nextCursor);
    } else {
      hideMore();
    }
  }

  /* ---------- status / busy ---------- */

  function setBusy(on) {
    results.setAttribute("aria-busy", on ? "true" : "false");
  }

  function setStatus(text) {
    if (status !== null) {
      status.textContent = text || "";
    }
  }

  function abortInFlight() {
    if (controller !== null) {
      controller.abort();
      controller = null;
    }
  }

  function clearTimer() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }

  /* ---------- search / load more over the platform proxy ---------- */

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
    var own = new AbortController();
    controller = own;
    setBusy(true);
    setStatus("Searching…");
    fetch("/api/public/discover?" + baseParams, {
      signal: own.signal,
      credentials: "omit",
      headers: { accept: "application/json" }
    })
      .then(handleResponse)
      .then(function (result) {
        if (own.signal.aborted) {
          return;
        }
        controller = null;
        setBusy(false);
        setStatus("");
        if (result.status === 200) {
          history.replaceState(null, "", "/community" + (baseParams ? "?" + baseParams : ""));
          renderSuccess(result.body, true);
        } else {
          renderError(codeOf(result.body, result.status), true);
        }
      })
      .catch(function (error) {
        if (own.signal.aborted || (error && error.name === "AbortError")) {
          return;
        }
        controller = null;
        setBusy(false);
        setStatus("");
        renderError("unavailable", true);
      });
  }

  function loadMore(link) {
    clearTimer();
    abortInFlight();
    var href = link.getAttribute("href") || "";
    var query = href.indexOf("?") >= 0 ? href.slice(href.indexOf("?") + 1) : "";
    var own = new AbortController();
    controller = own;
    setBusy(true);
    setStatus("Searching…");
    fetch("/api/public/discover?" + query, {
      signal: own.signal,
      credentials: "omit",
      headers: { accept: "application/json" }
    })
      .then(handleResponse)
      .then(function (result) {
        if (own.signal.aborted) {
          return;
        }
        controller = null;
        setBusy(false);
        setStatus("");
        if (result.status === 200) {
          if (query) {
            history.replaceState(null, "", "/community?" + query);
          }
          renderSuccess(result.body, false);
        } else {
          renderError(codeOf(result.body, result.status), false);
        }
      })
      .catch(function (error) {
        if (own.signal.aborted || (error && error.name === "AbortError")) {
          return;
        }
        controller = null;
        setBusy(false);
        setStatus("");
        renderError("unavailable", false);
      });
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    runSearch();
  });

  if (input !== null) {
    input.addEventListener("input", function () {
      clearTimer();
      timer = setTimeout(runSearch, 250);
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

  /* ---------- grid / list preference (localStorage only) ---------- */

  function readStoredView() {
    try {
      return window.localStorage.getItem(VIEW_KEY) === "list" ? "list" : "grid";
    } catch (error) {
      return "grid";
    }
  }

  function applyView(view) {
    results.classList.remove("discover-view-grid");
    results.classList.remove("discover-view-list");
    results.classList.add("discover-view-" + view);
    var buttons = document.querySelectorAll("[data-discover-view]");
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].setAttribute(
        "aria-pressed",
        buttons[i].getAttribute("data-discover-view") === view ? "true" : "false"
      );
    }
  }

  function saveView(view) {
    try {
      window.localStorage.setItem(VIEW_KEY, view);
    } catch (error) {
      /* preference only; the page works without storage */
    }
  }

  (function wireViewToggle() {
    var buttons = document.querySelectorAll("[data-discover-view]");
    function bind(button) {
      button.addEventListener("click", function () {
        var view = button.getAttribute("data-discover-view") === "list" ? "list" : "grid";
        saveView(view);
        applyView(view);
      });
    }
    for (var i = 0; i < buttons.length; i += 1) {
      bind(buttons[i]);
    }
  })();

  applyView(readStoredView());
  // The current filter state (matches the server-rendered links) so a
  // load-more before any JS search keeps q/kind/facet in the next href.
  baseParams = buildQuery();

  /* ---------- Themes menu (real links; button only toggles visibility) ---- */

  (function wireThemesMenu() {
    var button = document.querySelector("[data-discover-themes]");
    var menu = document.getElementById("discover-themes-menu");
    if (button === null || menu === null) {
      return;
    }
    function open() {
      menu.hidden = false;
      button.setAttribute("aria-expanded", "true");
    }
    function close(returnFocus) {
      menu.hidden = true;
      button.setAttribute("aria-expanded", "false");
      if (returnFocus) {
        button.focus();
      }
    }
    function isOpen() {
      return button.getAttribute("aria-expanded") === "true";
    }
    button.addEventListener("click", function () {
      if (isOpen()) {
        close(false);
      } else {
        open();
      }
    });
    button.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        open();
        var first = menu.querySelector("a");
        if (first !== null) {
          first.focus();
        }
      }
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && isOpen()) {
        close(true);
      }
    });
    document.addEventListener("click", function (event) {
      if (!isOpen()) {
        return;
      }
      var node = event.target;
      while (node !== null && node !== document.documentElement) {
        if (node === button || node === menu) {
          return;
        }
        node = node.parentNode;
      }
      close(false);
    });
  })();
})();
`;

export const DISCOVER_SCRIPT_HASH = "y9hZAxjGCSdkhjhJ1RG7OSNMsS+gG250MSQ9pB+Mt5A=";

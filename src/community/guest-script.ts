/**
 * The guest (signed-out) Discover client script at /community.
 *
 * One inline <script> in <head> (so `js` is on <html> before first paint and
 * the reveal hidden state never flashes); its base64 SHA-256 is pinned in
 * `GUEST_SCRIPT_HASH` and is the only script hash on the guest page CSP
 * (`cspHeaderHashes([GUEST_SCRIPT_HASH], { connectSelf: true })`).
 * guest-script.test.ts recomputes the hash from this exact string and pins
 * the hygiene rules: DOM APIs only (createElement / textContent /
 * setAttribute — never innerHTML), fetch only to /api/discover with
 * `credentials: "same-origin"` (the signed-in page must send its session
 * cookie so live search returns the shared-with-me cards too — the
 * same-origin proxy routes cookie-less requests to the public endpoint) +
 * AbortController, no eval, no
 * hash routing, no console — and storage limited to ONE localStorage key,
 * the grid/list view preference (`essexfr.discover.view`, the pre-sync
 * Discover's exact mechanism and key; sessionStorage and document.cookie
 * stay forbidden).
 *
 * Behaviour (approved mockup mockup-community.html):
 *  - typing-loop placeholder (cycles surname / parish / keyword / record
 *    hints), stops on focus/typing, resumes on blur while empty, pauses on a
 *    hidden tab, static "Surname or parish" under prefers-reduced-motion;
 *  - scroll reveal of `.rv` blocks (IntersectionObserver, threshold 0.12,
 *    staggered 90 ms inside the grid), above-fold content reveals on load;
 *    under reduced motion (or no observer) content is shown immediately;
 *  - card slideshow crossfade (3.6 s interval, staggered start) for cards
 *    with 2+ images: hover pauses + leaving hover resumes, one touch
 *    advances a slide and the card auto-resumes a few seconds later
 *    (scrolling never kills it), a hidden tab pauses every card and the
 *    visible tab resumes them, prefers-reduced-motion never autoplays;
 *  - live search (250 ms debounce, Enter/button, abort superseded) against
 *    the same-origin public discovery proxy, honest empty/error states and
 *    cursor "Load more" — the no-JS page is a real GET form + real links;
 *  - runtime-rendered cards (search + load more, grid + list) use the SAME
 *    tag rules as the server render: an item with sharedBy leads with
 *    "Shared with you · <sharer>" (twin of guestCardTag, qa BUG-1); the
 *    unfiltered JS empty state drops the guest "Create account" CTA when the
 *    results container carries data-member="true" (qa BUG-2);
 *  - grid/list view toggle (restored for guest + signed-in): click swaps
 *    `g-view-grid` / `g-view-list` on the results container (pure CSS mode,
 *    so runtime-rendered cards follow it) + aria-pressed on both buttons,
 *    and the choice is remembered in localStorage under the pre-sync key
 *    `essexfr.discover.view` so a reload keeps it for guests and members;
 *  - Collections / Mysteries / burger / Themes <details> menus close on an
 *    outside click and on Escape.
 *
 * Written as one plain-string template (no backslashes, backticks or
 * template placeholders inside) so the CSP hash covers exactly what ships.
 */

export const GUEST_SCRIPT = `(function () {
  "use strict";

  var root = document.documentElement;
  if ((" " + root.className + " ").indexOf(" js ") === -1) {
    root.className = root.className ? root.className + " js" : "js";
  }

  var PLACEHOLDER = "Surname or parish";
  var CURSOR = "▏";
  var HINTS = [
    "Surname — “Wood”",
    "Parish — “Thorndon”",
    "Keyword — “wills 1650”",
    "Record — “tithe map”"
  ];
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

  /* ---------- dynamic card tag — the twin of guestCardTag (guest.ts) ------ */

  // Tag chip text for a card built at RUNTIME (live search + Load more; both
  // grid and list — the mode is pure CSS on the container). Exactly the same
  // rules as the server's guestCardTag: a card carrying item.sharedBy leads
  // with "Shared with you · <sharer>" (+ the first facet label), then
  // " · Featured" on the first card; public cards never say "Shared with
  // you". qa-verdict BUG-1 (2026-12-28): the dynamic path used to drop
  // item.sharedBy, so a search-rebuilt shared card lost its label.
  function cardTagText(item, featured) {
    var facets = item && item.facets && item.facets.length ? item.facets : [];
    var facetLabel = facets.length > 0 && typeof facets[0].label === "string" ? facets[0].label : "";
    var shared = item && item.sharedBy ? "Shared with you · " + item.sharedBy.displayName : "";
    var label = shared ? (facetLabel ? shared + " · " + facetLabel : shared) : facetLabel;
    if (featured) return label ? label + " · Featured" : "Featured";
    return label;
  }
  var MAX_IMAGES = 4;
  var reducedMotion = false;
  var revealObserver = null;
  var MENU_SELECTOR = "details.g-drop, details.burger, details.g-themes";

  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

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
    wireViewToggle();
    initReveal();
    initTyping();
    wireSlides(document);
    wireDiscover();
  }

  /* ---------- grid / list view preference (localStorage, pre-sync key) ---- */

  // The pre-sync Discover remembered this exact key in localStorage only
  // (no cookie); keep the same mechanism so the choice survives a reload
  // for guests and signed-in members alike.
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

  /* ---------- <details> menus: outside click + Escape close ---------- */

  function openMenus() {
    return document.querySelectorAll(MENU_SELECTOR + "[open]");
  }

  function initMenus() {
    document.addEventListener("click", function (event) {
      var open = openMenus();
      for (var i = 0; i < open.length; i += 1) {
        if (!open[i].contains(event.target)) {
          open[i].removeAttribute("open");
        }
      }
    });
    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") {
        return;
      }
      var open = openMenus();
      for (var i = 0; i < open.length; i += 1) {
        var inside = open[i].contains(document.activeElement);
        open[i].removeAttribute("open");
        if (inside) {
          var summary = open[i].querySelector("summary");
          if (summary !== null && typeof summary.focus === "function") {
            summary.focus();
          }
        }
      }
    });
  }

  /* ---------- scroll reveal (staggered 90 ms inside the grid) ---------- */

  function initReveal() {
    var nodes = document.querySelectorAll(".rv");
    var pending = [];
    for (var i = 0; i < nodes.length; i += 1) {
      var node = nodes[i];
      if (node.getAttribute("data-rv") === "bound") {
        continue;
      }
      node.setAttribute("data-rv", "bound");
      node.style.transitionDelay = (node.classList.contains("card") ? (i % 3) * 90 : 0) + "ms";
      pending.push(node);
    }
    if (pending.length === 0) {
      return;
    }
    if (reducedMotion || typeof IntersectionObserver === "undefined") {
      for (var a = 0; a < pending.length; a += 1) {
        pending[a].classList.add("in");
      }
      return;
    }
    if (revealObserver === null) {
      revealObserver = new IntersectionObserver(
        function (entries) {
          for (var e = 0; e < entries.length; e += 1) {
            if (entries[e].isIntersecting) {
              entries[e].target.classList.add("in");
              revealObserver.unobserve(entries[e].target);
            }
          }
        },
        { threshold: 0.12 }
      );
    }
    for (var b = 0; b < pending.length; b += 1) {
      revealObserver.observe(pending[b]);
    }
  }

  /* ---------- typing-loop placeholder ---------- */

  function initTyping() {
    var input = document.getElementById("discover-search");
    if (input === null) {
      return;
    }
    if (reducedMotion || typeof window.matchMedia !== "function") {
      input.placeholder = PLACEHOLDER;
      return;
    }
    var h = 0;
    var i = 0;
    var del = false;
    var timer = null;
    var active = true;
    function stop() {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      input.placeholder = PLACEHOLDER;
    }
    function tick() {
      var s = HINTS[h];
      i += del ? -1 : 1;
      input.placeholder = s.slice(0, i) + (del ? "" : CURSOR);
      var wait = del ? 32 : 68;
      if (!del && i === s.length) {
        wait = 1700;
        del = true;
      } else if (del && i === 0) {
        del = false;
        h = (h + 1) % HINTS.length;
        wait = 420;
      }
      timer = setTimeout(tick, wait);
    }
    function start() {
      if (active && timer === null && !input.value) {
        tick();
      }
    }
    input.addEventListener("focus", stop);
    input.addEventListener("input", stop);
    input.addEventListener("blur", function () {
      h = 0;
      i = 0;
      del = false;
      start();
    });
    document.addEventListener("visibilitychange", function () {
      active = !document.hidden;
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    });
    start();
  }

  /* ---------- card slideshow (2+ images, crossfade 3.6 s) ----------
   *
   * Cause of the dead iPhone slideshow (reproduced on preview 2026-12-27,
   * evidence/repro/): the old touchstart handler called stop() with no way
   * back, so the first finger landing on a card (tap or scroll) killed that
   * card's interval forever; every card also shared one beat. Now:
   *  - touch advances ONE slide, then auto-resumes after touchResume ms
   *    (a page scroll can never permanently stop a slideshow);
   *  - hover pauses and leaving hover resumes;
   *  - one document-level visibilitychange listener pauses every card on a
   *    hidden tab and resumes them when the tab returns;
   *  - each card starts its 3600 ms interval offset by index * slideStagger
   *    ms, so cards visibly drift instead of moving in lockstep;
   *  - prefers-reduced-motion never autoplays (touch still advances once);
   *  - a detached card (search re-render) stops its own timer.
   */

  var SLIDE_RESUME = 4000;
  var SLIDE_STAGGER = 1200;
  var slideControllers = [];
  var slideVisibilityWired = false;

  function wireSlides(scope) {
    var cards = (scope || document).querySelectorAll(".card.slide");
    for (var i = 0; i < cards.length; i += 1) {
      if (cards[i].getAttribute("data-slide") === "on") {
        continue;
      }
      cards[i].setAttribute("data-slide", "on");
      startSlide(cards[i]);
    }
    wireSlideVisibility();
  }

  // ONE listener for every card (the old code registered one per card).
  function wireSlideVisibility() {
    if (slideVisibilityWired) {
      return;
    }
    slideVisibilityWired = true;
    document.addEventListener("visibilitychange", function () {
      for (var i = 0; i < slideControllers.length; i += 1) {
        if (document.hidden) {
          slideControllers[i].pause();
        } else {
          slideControllers[i].resume();
        }
      }
    });
  }

  function startSlide(card) {
    var imgs = card.querySelectorAll("img");
    var dots = card.querySelectorAll(".dots i");
    if (imgs.length < 2) {
      return;
    }
    var k = 0;
    var timer = null;
    var hover = false;
    var touchPause = false;
    var resumeTimer = null;
    var stagger = (slideControllers.length % 3) * SLIDE_STAGGER;

    function show(n) {
      k = (n + imgs.length) % imgs.length;
      for (var a = 0; a < imgs.length; a += 1) {
        if (a === k) {
          imgs[a].classList.add("on");
        } else {
          imgs[a].classList.remove("on");
        }
      }
      for (var b = 0; b < dots.length; b += 1) {
        if (b === k) {
          dots[b].classList.add("on");
        } else {
          dots[b].classList.remove("on");
        }
      }
    }

    function canPlay() {
      return !reducedMotion && !document.hidden && !hover && !touchPause;
    }

    function halt() {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    }

    function play() {
      if (timer !== null || !canPlay()) {
        return;
      }
      timer = setInterval(function () {
        if (!card.isConnected) {
          halt();
          return;
        }
        show(k + 1);
      }, 3600);
    }

    function stopTouch() {
      if (resumeTimer !== null) {
        clearTimeout(resumeTimer);
        resumeTimer = null;
      }
      touchPause = false;
    }

    card.addEventListener("mouseenter", function () {
      hover = true;
      halt();
    });
    card.addEventListener("mouseleave", function () {
      hover = false;
      play();
    });
    card.addEventListener(
      "touchstart",
      function () {
        // One finger on the card shows the next slide at once, then the
        // slideshow picks itself back up a few seconds later — scrolling
        // across a card must never be the end of the show.
        show(k + 1);
        touchPause = true;
        halt();
        if (resumeTimer !== null) {
          clearTimeout(resumeTimer);
        }
        var wait = SLIDE_RESUME;
        resumeTimer = setTimeout(function () {
          resumeTimer = null;
          touchPause = false;
          play();
        }, wait);
      },
      { passive: true }
    );

    var controller = {
      pause: function () {
        halt();
      },
      resume: function () {
        stopTouch();
        play();
      },
    };
    slideControllers.push(controller);

    // Staggered first start: cards must not move as one block.
    var delay = stagger;
    setTimeout(play, delay);
  }

  /* ---------- live search, states and load more ---------- */

  function wireDiscover() {
    var form = document.querySelector("[data-discover-form]");
    var results = document.querySelector("[data-discover-results]");
    if (form === null || results === null) {
      return;
    }
    var input = document.getElementById("discover-search");
    var status = results.querySelector("[data-discover-status]");
    var grid = results.querySelector("[data-discover-items]");
    var controller = null;
    var timer = null;
    var baseParams = "";

    function activeKind() {
      return results.getAttribute("data-kind") || "";
    }

    function activeFacet() {
      return results.getAttribute("data-facet") || "";
    }

    function typedQuery() {
      return input !== null ? input.value.trim() : "";
    }

    function buildQuery() {
      var params = new URLSearchParams();
      var q = typedQuery();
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

    function filtered() {
      return typedQuery() !== "" || activeKind() !== "";
    }

    function removeByClass(className) {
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

    function imagesOf(item) {
      var out = [];
      var list = item && item.mediaIds;
      if (Object.prototype.toString.call(list) === "[object Array]") {
        for (var i = 0; i < list.length; i += 1) {
          if (typeof list[i] === "string" && UUID_RE.test(list[i]) && out.indexOf(list[i]) === -1) {
            out.push(list[i]);
          }
        }
      }
      if (
        out.length === 0 &&
        item &&
        typeof item.coverMediaId === "string" &&
        UUID_RE.test(item.coverMediaId)
      ) {
        out.push(item.coverMediaId);
      }
      return out.slice(0, MAX_IMAGES);
    }

    function cardNode(item, index) {
      var images = imagesOf(item);
      var featured = index === 0;
      var slide = images.length > 1;
      var card = el("article", "card rv" + (featured ? " feat" : "") + (slide ? " slide" : ""), null);
      // Same media layer as the server render: images + scrim + dots in one
      // box so grid mode fills the card and list mode shows the left column.
      var media = el("div", "media", null);
      for (var i = 0; i < images.length; i += 1) {
        var img = document.createElement("img");
        img.setAttribute("src", mediaSrc(images[i]));
        img.setAttribute("alt", "");
        img.setAttribute("decoding", "async");
        if (i === 1) {
          // Slide 2 is fetched eagerly so the first crossfade is instant.
          img.setAttribute("loading", "eager");
        } else if (i > 1) {
          img.setAttribute("loading", "lazy");
        }
        if (slide && i === 0) {
          img.className = "on";
        }
        media.appendChild(img);
      }
      media.appendChild(el("div", "scrim", null));

      // Same tag as the server render (guestCardTag): shared label + facet +
      // Featured — never facet-only on an item that carries sharedBy.
      var tagText = cardTagText(item, featured);
      if (slide) {
        var dots = el("span", "dots", null);
        dots.setAttribute("aria-hidden", "true");
        for (var d = 0; d < images.length; d += 1) {
          dots.appendChild(el("i", d === 0 ? "on" : "", null));
        }
        media.appendChild(dots);
      }
      card.appendChild(media);
      if (tagText) {
        card.appendChild(el("span", "tag", tagText));
      }

      var body = el("div", "bd", null);
      var heading = document.createElement("h3");
      var titleLink = document.createElement("a");
      titleLink.setAttribute("href", "/community/" + item.slug);
      titleLink.textContent = typeof item.title === "string" ? item.title : "";
      heading.appendChild(titleLink);
      body.appendChild(heading);
      if (typeof item.excerpt === "string" && item.excerpt !== "") {
        body.appendChild(el("p", "", item.excerpt));
      }
      var meta = el("div", "meta", null);
      var author = item.author || {};
      var initials = el("span", "av", typeof author.initials === "string" ? author.initials : "");
      initials.setAttribute("aria-hidden", "true");
      meta.appendChild(initials);
      meta.appendChild(el("b", "", typeof author.displayName === "string" ? author.displayName : ""));
      var minutes =
        typeof item.readingMinutes === "number" && isFinite(item.readingMinutes) && item.readingMinutes >= 1
          ? Math.round(item.readingMinutes)
          : 0;
      if (minutes > 0) {
        meta.appendChild(el("span", "", "· " + minutes + " min read"));
      }
      body.appendChild(meta);
      card.appendChild(body);
      return card;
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
      var question = href.indexOf("?");
      var query = question >= 0 ? href.slice(question + 1) : "";
      var own = new AbortController();
      controller = own;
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

    // Current filter state (matches the server-rendered links) so a Load more
    // before any JS search keeps q/kind/facet in the next href.
    baseParams = buildQuery();
  }
})();
`;

export const GUEST_SCRIPT_HASH = "rngUnZaVuIdIE4f9MsPDeYllD1ExmME+e19uR8hk7AM=";

/**
 * The blog ARTICLE client script (one inline <script> in <head> of article
 * pages only). Its base64 SHA-256 is pinned in `BLOG_SCRIPT_HASH`; the
 * article route serves CSP `v50Csp([BLOG_SCRIPT_HASH])` so the shell script
 * AND this one are allowed. article-script.test.ts recomputes the hash from
 * this exact string and pins the hygiene rules (DOM APIs only, no innerHTML,
 * no eval, no storage, no fetch, no console) — same envelope as GUEST_SCRIPT.
 *
 * Behaviour (brief §2/§3/§4):
 *  - marks <html> with `js` before first paint so figure popovers render
 *    hidden only when this script is present (without it the IMAGE DETAILS
 *    blocks stay visible — photo credits are never lost);
 *  - IMAGE DETAILS popovers: hover (fine pointers) / focus / tap open them
 *    BELOW the image, close after a short leave grace, Escape, outside
 *    tap/click — the grace lets the pointer cross the 12px gap between the
 *    figure and the overlay popover without it snapping shut;
 *  - term popovers: same open/close rules, with the same short grace period
 *    so the pointer can travel into the popover;
 *  - Related Articles: shows 3 of the other articles at a time and rotates
 *    the window every 5 s, paused while hovered/touched and while the tab is
 *    hidden; prefers-reduced-motion never rotates (first 3 stay put).
 *
 * Written as one plain-string template (no backslashes, backticks or
 * template placeholders inside) so the CSP hash covers exactly what ships.
 */

export const BLOG_SCRIPT = `(function () {
  "use strict";

  var root = document.documentElement;
  if ((" " + root.className + " ").indexOf(" js ") === -1) {
    root.className = root.className ? root.className + " js" : "js";
  }

  var hoverCapable = false;
  try {
    hoverCapable = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  } catch (error) {
    hoverCapable = false;
  }
  var reducedMotion = false;
  try {
    reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (error) {
    reducedMotion = false;
  }

  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  function contains(node, ancestor) {
    while (node !== null && node !== undefined) {
      if (node === ancestor) {
        return true;
      }
      node = node.parentNode;
    }
    return false;
  }

  function closest(node, selector) {
    while (node !== null && node !== undefined) {
      if (node.nodeType === 1 && node.matches && node.matches(selector)) {
        return node;
      }
      node = node.parentNode;
    }
    return null;
  }

  ready(function () {
    try {
      initFigures();
      initTerms();
      initRelated();
    } catch (error) {
      // Never strand hidden photo credits: drop the js marker so every
      // IMAGE DETAILS block falls back to its static, visible form.
      root.className = (" " + root.className + " ").replace(" js ", " ").replace(/^ +| +$/g, "");
    }
  });

  /* ---------- figure (IMAGE DETAILS) popovers ---------- */

  var openFigure = null;
  var figLeaveTimer = null;
  var FIG_GRACE = 300;

  function setFigureOpen(fig, open) {
    var btn = fig.querySelector(".fig-btn");
    var pop = fig.querySelector(".fig-pop");
    if (open) {
      if (figLeaveTimer !== null) {
        clearTimeout(figLeaveTimer);
        figLeaveTimer = null;
      }
      if (openFigure !== null && openFigure !== fig) {
        setFigureOpen(openFigure, false);
      }
      if (pop !== null) {
        pop.removeAttribute("hidden");
      }
      if (btn !== null) {
        btn.setAttribute("aria-expanded", "true");
      }
      openFigure = fig;
    } else {
      if (pop !== null) {
        pop.setAttribute("hidden", "");
      }
      if (btn !== null) {
        btn.setAttribute("aria-expanded", "false");
      }
      if (openFigure === fig) {
        openFigure = null;
      }
    }
  }

  function scheduleFigureClose() {
    if (figLeaveTimer !== null) {
      clearTimeout(figLeaveTimer);
    }
    figLeaveTimer = setTimeout(function () {
      figLeaveTimer = null;
      var fig = openFigure;
      if (fig !== null && !fig.matches(":hover") && !contains(document.activeElement, fig)) {
        setFigureOpen(fig, false);
      }
    }, FIG_GRACE);
  }

  function initFigures() {
    var figures = document.querySelectorAll(".fig");
    for (var i = 0; i < figures.length; i += 1) {
      (function (fig) {
        var btn = fig.querySelector(".fig-btn");
        if (btn === null) {
          return;
        }
        fig.addEventListener("mouseenter", function () {
          if (hoverCapable) {
            setFigureOpen(fig, true);
          }
        });
        fig.addEventListener("mouseleave", function () {
          if (hoverCapable) {
            scheduleFigureClose();
          }
        });
        btn.addEventListener("click", function () {
          // Open only — closing happens on leave / Escape / outside tap, so a
          // tap that focuses the button (Android) never fights focusin.
          setFigureOpen(fig, true);
        });
      })(figures[i]);
    }
  }

  /* ---------- term popovers ---------- */

  var openTerm = null;
  var termLeaveTimer = null;
  var TERM_GRACE = 300;

  function setTermOpen(span, open) {
    var btn = span.querySelector(".tm-btn");
    var pop = span.querySelector(".tm-pop");
    if (open) {
      if (termLeaveTimer !== null) {
        clearTimeout(termLeaveTimer);
        termLeaveTimer = null;
      }
      if (openTerm !== null && openTerm !== span) {
        setTermOpen(openTerm, false);
      }
      if (pop !== null) {
        pop.removeAttribute("hidden");
        // Keep the popover inside the viewport (long terms near the edge).
        pop.style.left = "";
        var rect = pop.getBoundingClientRect();
        var overflow = rect.right - (window.innerWidth - 12);
        if (overflow > 0) {
          pop.style.left = String(0 - overflow) + "px";
        }
        var left = pop.getBoundingClientRect().left;
        if (left < 12) {
          pop.style.left = String(12 - left) + "px";
        }
      }
      if (btn !== null) {
        btn.setAttribute("aria-expanded", "true");
      }
      openTerm = span;
    } else {
      if (pop !== null) {
        pop.setAttribute("hidden", "");
        pop.style.left = "";
      }
      if (btn !== null) {
        btn.setAttribute("aria-expanded", "false");
      }
      if (openTerm === span) {
        openTerm = null;
      }
    }
  }

  function scheduleTermClose() {
    if (termLeaveTimer !== null) {
      clearTimeout(termLeaveTimer);
    }
    termLeaveTimer = setTimeout(function () {
      termLeaveTimer = null;
      var span = openTerm;
      if (span !== null && !span.matches(":hover") && !contains(document.activeElement, span)) {
        setTermOpen(span, false);
      }
    }, TERM_GRACE);
  }

  function initTerms() {
    var spans = document.querySelectorAll(".tm");
    for (var i = 0; i < spans.length; i += 1) {
      (function (span) {
        var btn = span.querySelector(".tm-btn");
        if (btn === null) {
          return;
        }
        span.addEventListener("mouseenter", function () {
          if (hoverCapable) {
            setTermOpen(span, true);
          }
        });
        span.addEventListener("mouseleave", function () {
          if (hoverCapable) {
            scheduleTermClose();
          }
        });
        btn.addEventListener("click", function () {
          setTermOpen(span, true);
        });
      })(spans[i]);
    }
  }

  /* ---------- shared: focus, outside click, Escape ---------- */

  document.addEventListener("focusin", function (event) {
    var fig = closest(event.target, ".fig");
    if (fig !== null) {
      setFigureOpen(fig, true);
      return;
    }
    var span = closest(event.target, ".tm");
    if (span !== null) {
      setTermOpen(span, true);
      return;
    }
    if (openFigure !== null && !contains(event.target, openFigure)) {
      setFigureOpen(openFigure, false);
    }
    if (openTerm !== null && !contains(event.target, openTerm)) {
      setTermOpen(openTerm, false);
    }
  });

  document.addEventListener("focusout", function (event) {
    var target = event.target;
    setTimeout(function () {
      if (openFigure !== null && !contains(document.activeElement, openFigure) && !openFigure.matches(":hover")) {
        setFigureOpen(openFigure, false);
      }
      if (openTerm !== null && !contains(document.activeElement, openTerm) && !openTerm.matches(":hover")) {
        setTermOpen(openTerm, false);
      }
    }, 0);
  });

  document.addEventListener("click", function (event) {
    var fig = closest(event.target, ".fig");
    if (fig !== null) {
      if (openFigure !== null && openFigure !== fig) {
        setFigureOpen(openFigure, false);
      }
      return;
    }
    var span = closest(event.target, ".tm");
    if (span !== null) {
      if (openTerm !== null && openTerm !== span) {
        setTermOpen(openTerm, false);
      }
      return;
    }
    if (openFigure !== null) {
      setFigureOpen(openFigure, false);
    }
    if (openTerm !== null) {
      setTermOpen(openTerm, false);
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") {
      return;
    }
    if (openFigure !== null) {
      var figOpen = openFigure;
      var figBtn = figOpen.querySelector(".fig-btn");
      var figHadFocus = contains(document.activeElement, figOpen);
      setFigureOpen(figOpen, false);
      if (figBtn !== null && figHadFocus) {
        figBtn.focus();
      }
    }
    if (openTerm !== null) {
      var spanOpen = openTerm;
      var tmBtn = spanOpen.querySelector(".tm-btn");
      var tmHadFocus = contains(document.activeElement, spanOpen);
      setTermOpen(spanOpen, false);
      if (tmBtn !== null && tmHadFocus) {
        tmBtn.focus();
      }
    }
  });

  /* ---------- Related Articles: 3 at a time, rotating, pausable ---------- */

  function initRelated() {
    var section = document.querySelector("[data-related]");
    if (section === null) {
      return;
    }
    var items = section.querySelectorAll("[data-related-item]");
    if (items.length === 0) {
      return;
    }
    var WINDOW = 3;
    var STEP_MS = 5000;
    var start = 0;
    var timer = null;
    var paused = false;

    function apply() {
      for (var i = 0; i < items.length; i += 1) {
        var offset = (i - start + items.length) % items.length;
        if (offset < WINDOW) {
          items[i].removeAttribute("hidden");
        } else {
          items[i].setAttribute("hidden", "");
        }
      }
    }

    function canRun() {
      return !reducedMotion && !paused && !document.hidden && items.length > WINDOW;
    }

    function halt() {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    }

    function play() {
      if (timer !== null || !canRun()) {
        return;
      }
      timer = setInterval(function () {
        start = (start + WINDOW) % items.length;
        apply();
      }, STEP_MS);
    }

    section.addEventListener("mouseenter", function () {
      paused = true;
      halt();
    });
    section.addEventListener("mouseleave", function () {
      paused = false;
      play();
    });
    section.addEventListener(
      "touchstart",
      function () {
        paused = true;
        halt();
      },
      { passive: true }
    );
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        halt();
      } else {
        play();
      }
    });

    apply();
    play();
  }
})();
`;

export const BLOG_SCRIPT_HASH = "III7bIThuEDnZ/+w5Wri9jtrFdJYWFgyGMNnoLBwy7U=";

/**
 * OWNER: Agent 3 — Cards, Grid/List & Accessibility
 *
 * Card slideshow moved out of the original single script in task 1.2 (Wave 0
 * preserves the existing behaviour). Agent 3 rewrites this in Wave 1 for the
 * pause/play control, reduced-motion handling and accessible slide
 * indicators.
 *
 * FROZEN INTERFACE used by results-ui.ts (Agent 2) and boot.ts:
 *   initSlideshow()     — called once from boot.ts (wires document cards)
 *   wireSlides(scope)   — called after runtime rendering (search / Load more)
 */

export const SLIDESHOW_SCRIPT = `
  // OWNER: Agent 3 — Cards, Grid/List & Accessibility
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

  function initSlideshow() {
    wireSlides(document);
  }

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
`;

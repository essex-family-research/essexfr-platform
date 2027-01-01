/**
 * OWNER: Agent 1 — Core & Navigation
 *
 * Typing-loop search placeholder (Wave 0 placeholder preserving the
 * approved mockup behaviour): cycles surname / parish / keyword / record
 * hints, stops on focus/typing, resumes on blur while empty, pauses on a
 * hidden tab, static "Surname or parish" under prefers-reduced-motion.
 */

export const TYPING_SCRIPT = `
  // OWNER: Agent 1 — Core & Navigation
  // Typing-loop placeholder.
  var PLACEHOLDER = "Surname or parish";
  var CURSOR = "▏";
  var HINTS = [
    "Surname — “Wood”",
    "Parish — “Thorndon”",
    "Keyword — “wills 1650”",
    "Record — “tithe map”"
  ];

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
`;

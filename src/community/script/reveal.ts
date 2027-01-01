/**
 * OWNER: Agent 3 — Cards, Grid/List & Accessibility
 *
 * Scroll reveal moved out of the original single script in task 1.2 (Wave 0
 * preserves the existing behaviour). Agent 3 rewrites this in Wave 1 for the
 * transform-only reveal / contrast polish.
 *
 * FROZEN INTERFACE used by results-ui.ts (Agent 2) and boot.ts:
 *   initReveal() — called once from boot.ts and after each results render.
 */

export const REVEAL_SCRIPT = `
  // OWNER: Agent 3 — Cards, Grid/List & Accessibility
  /* ---------- scroll reveal (staggered 90 ms inside the grid) ---------- */
  var revealObserver = null;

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
`;

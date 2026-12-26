/**
 * Mobile menu behaviour: an inline script string (no DOM lib here) plus
 * pure reducer helpers so the open/close semantics can be unit-tested
 * without a DOM. The script applies exactly these semantics.
 */

export type MenuEvent = "toggle" | "escape" | "outside" | "link" | "resize-desktop";

export function nextMenuOpen(open: boolean, event: MenuEvent): boolean {
  if (event === "toggle") {
    return !open;
  }
  // escape / outside / link / resize-desktop always close.
  return false;
}

export function menuButtonLabel(open: boolean): string {
  return open ? "Close menu" : "Open menu";
}

/**
 * Inline script. Semantics (matching nextMenuOpen / menuButtonLabel):
 * - button click toggles open/close and swaps the aria-label
 * - Escape closes and returns focus to the button
 * - outside click closes without stealing focus
 * - activating a panel link closes the panel
 * - resizing above the mobile breakpoint closes the panel
 * - the closed panel is out of the tab order via CSS visibility
 */
export const MENU_SCRIPT = `(function () {
  var button = document.querySelector("[data-menu-button]");
  var panel = document.getElementById("mobile-menu");
  if (!button || !panel) return;

  var OPEN_CLASS = "mobile-menu--open";
  var DESKTOP_MIN_WIDTH = 768;

  function next(open, event) {
    if (event === "toggle") return !open;
    return false;
  }

  function label(open) {
    return open ? "Close menu" : "Open menu";
  }

  var open = false;

  function apply(event, refocusButton) {
    open = next(open, event);
    button.setAttribute("aria-expanded", open ? "true" : "false");
    button.setAttribute("aria-label", label(open));
    if (open) {
      panel.classList.add(OPEN_CLASS);
    } else {
      panel.classList.remove(OPEN_CLASS);
    }
    if (refocusButton) button.focus();
  }

  button.addEventListener("click", function () {
    apply("toggle", false);
  });

  document.addEventListener("keydown", function (event) {
    if (!open) return;
    if (event.key === "Escape" || event.key === "Esc") {
      apply("escape", true);
    }
  });

  document.addEventListener("click", function (event) {
    if (!open) return;
    var target = event.target;
    if (button.contains(target) || panel.contains(target)) return;
    apply("outside", false);
  });

  panel.addEventListener("click", function (event) {
    if (!open) return;
    var node = event.target;
    while (node && node !== panel) {
      if (node.tagName === "A") {
        apply("link", false);
        return;
      }
      node = node.parentNode;
    }
  });

  window.addEventListener("resize", function () {
    if (!open) return;
    if (window.innerWidth >= DESKTOP_MIN_WIDTH) {
      apply("resize-desktop", false);
    }
  });
})();`;

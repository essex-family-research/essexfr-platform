/**
 * OWNER: Agent 1 — Core & Navigation
 *
 * Menus + generic picker overlay controller (task 1.4).
 *
 * Triggers carry `data-discover-picker="<id>"`, `aria-controls` and
 * `aria-expanded`; panels carry `data-discover-panel="<id>"` and live
 * outside every overflow/mask/transform ancestor (e.g. the `#discover-overlays`
 * sibling of `.chips`). Native Popover API (popover attr + showPopover) is
 * used when available, with a JS-positioned fixed fallback layer otherwise.
 * Test hook: `window.__discoverForceOverlayFallback = true` forces the
 * fallback path even in a Popover-capable browser. At mobile widths the CSS
 * bottom sheet (fixed, 12px inset, max-height 70dvh, overflow auto) owns the
 * layout and the JS clears its inline coordinates.
 */

export const OVERLAYS_SCRIPT = `
  // OWNER: Agent 1 — Core & Navigation
  // <details> menus: outside click + Escape close.
  var MENU_SELECTOR = "details.g-drop, details.burger, details.g-themes";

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

  // Generic picker overlay controller (Agent 1, task 1.4). Triggers
  // [data-discover-picker] toggle panels [data-discover-panel]. Native
  // Popover API when available (popover attr + showPopover), otherwise the
  // panel is shown as a JS-positioned fixed layer. Escape closes and returns
  // focus to the trigger; outside click closes; arrow/Home/End move through
  // the panel options. At <=760px the CSS bottom sheet positions the panel.
  var overlayState = null;

  function overlayPopoverAvailable() {
    if (window.__discoverForceOverlayFallback) {
      return false;
    }
    return typeof HTMLElement !== "undefined" && typeof HTMLElement.prototype.showPopover === "function";
  }

  function overlayPanelFor(id) {
    if (!id) {
      return null;
    }
    var byId = document.getElementById("discover-panel-" + id);
    if (byId !== null && byId.getAttribute("data-discover-panel") === id) {
      return byId;
    }
    return document.querySelector('[data-discover-panel="' + id + '"]');
  }

  function overlayIsMobileSheet() {
    try {
      return typeof window.matchMedia === "function" && window.matchMedia("(max-width: 760px)").matches;
    } catch (error) {
      return false;
    }
  }

  function overlayClearPosition(panel) {
    panel.style.top = "";
    panel.style.left = "";
    panel.style.right = "";
    panel.style.bottom = "";
    panel.style.width = "";
    panel.style.maxHeight = "";
  }

  function overlayPosition(trigger, panel) {
    if (overlayIsMobileSheet()) {
      overlayClearPosition(panel);
      return;
    }
    var rect = trigger.getBoundingClientRect();
    var viewportWidth = window.innerWidth || document.documentElement.clientWidth || 0;
    var viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
    var margin = 8;
    var gap = 8;
    panel.style.maxHeight = Math.max(120, viewportHeight - margin * 2) + "px";
    panel.style.width = "";
    panel.style.left = "0px";
    panel.style.top = "0px";
    panel.style.right = "auto";
    panel.style.bottom = "auto";
    var panelRect = panel.getBoundingClientRect();
    var panelWidth = panelRect.width || panel.offsetWidth || 0;
    var panelHeight = panelRect.height || panel.offsetHeight || 0;
    var left = rect.left;
    if (left + panelWidth > viewportWidth - margin) {
      left = viewportWidth - margin - panelWidth;
    }
    if (left < margin) {
      left = margin;
    }
    var top = rect.bottom + gap;
    if (top + panelHeight > viewportHeight - margin) {
      var above = rect.top - gap - panelHeight;
      if (above >= margin) {
        top = above;
      } else {
        top = Math.max(margin, viewportHeight - margin - panelHeight);
      }
    }
    if (top < margin) {
      top = margin;
    }
    var available = viewportHeight - margin - top;
    if (panelHeight > available) {
      panel.style.maxHeight = Math.max(80, available) + "px";
    }
    panel.style.left = Math.round(left) + "px";
    panel.style.top = Math.round(top) + "px";
  }

  function overlayOptionNodes(panel) {
    return panel.querySelectorAll("[data-discover-option], a[href], button");
  }

  function overlayFocusOption(panel, index) {
    var options = overlayOptionNodes(panel);
    if (options.length === 0) {
      return;
    }
    var next = index;
    if (next < 0) {
      next = options.length - 1;
    }
    if (next >= options.length) {
      next = 0;
    }
    if (options[next] && typeof options[next].focus === "function") {
      options[next].focus();
    }
  }

  function overlayFocusTrigger(trigger) {
    if (trigger && typeof trigger.focus === "function") {
      trigger.focus();
    }
  }

  function overlayClose(returnFocus) {
    if (overlayState === null) {
      return;
    }
    var state = overlayState;
    overlayState = null;
    state.trigger.setAttribute("aria-expanded", "false");
    state.panel.classList.remove("is-open");
    if (state.native && typeof state.panel.hidePopover === "function") {
      try {
        if (typeof state.panel.matches !== "function" || state.panel.matches(":popover-open")) {
          state.panel.hidePopover();
        }
      } catch (error) {
        // Already light-dismissed by the browser.
      }
    }
    overlayClearPosition(state.panel);
    if (returnFocus) {
      overlayFocusTrigger(state.trigger);
    }
  }

  function overlayOpen(trigger, panel, native, focusFirst) {
    overlayClose(false);
    overlayState = { trigger: trigger, panel: panel, native: native };
    trigger.setAttribute("aria-expanded", "true");
    panel.classList.add("is-open");
    if (native && typeof panel.showPopover === "function") {
      try {
        panel.showPopover();
      } catch (error) {
        overlayState.native = false;
      }
    }
    overlayPosition(trigger, panel);
    if (focusFirst) {
      overlayFocusOption(panel, 0);
    }
  }

  function overlayToggle(trigger, panel, native, focusFirst) {
    if (overlayState !== null && overlayState.trigger === trigger) {
      overlayClose(true);
      return;
    }
    overlayOpen(trigger, panel, native, focusFirst === true);
  }

  function overlayPanelKeydown(event) {
    var panel = event.currentTarget;
    var options = overlayOptionNodes(panel);
    if (options.length === 0) {
      return;
    }
    var key = event.key;
    if (key !== "ArrowDown" && key !== "ArrowUp" && key !== "Home" && key !== "End" && key !== "Tab") {
      return;
    }
    event.preventDefault();
    if (key === "Tab") {
      var tabIndex = -1;
      for (var t = 0; t < options.length; t += 1) {
        if (options[t] === document.activeElement) {
          tabIndex = t;
          break;
        }
      }
      if (tabIndex < 0) {
        overlayFocusOption(panel, 0);
        return;
      }
      var nextIndex = event.shiftKey ? tabIndex - 1 : tabIndex + 1;
      if (nextIndex < 0) nextIndex = options.length - 1;
      if (nextIndex >= options.length) nextIndex = 0;
      overlayFocusOption(panel, nextIndex);
      return;
    }
    if (key === "Home") {
      overlayFocusOption(panel, 0);
      return;
    }
    if (key === "End") {
      overlayFocusOption(panel, options.length - 1);
      return;
    }
    var current = -1;
    for (var i = 0; i < options.length; i += 1) {
      if (options[i] === document.activeElement) {
        current = i;
        break;
      }
    }
    overlayFocusOption(panel, key === "ArrowDown" ? current + 1 : current - 1);
  }

  function initOverlays() {
    var triggers = document.querySelectorAll("[data-discover-picker]");
    if (triggers.length === 0) {
      return;
    }
    for (var i = 0; i < triggers.length; i += 1) {
      var trigger = triggers[i];
      if (trigger.getAttribute("data-overlay-bound") === "on") {
        continue;
      }
      trigger.setAttribute("data-overlay-bound", "on");
      var id = trigger.getAttribute("data-discover-picker") || "";
      var panel = overlayPanelFor(id);
      if (panel === null) {
        continue;
      }
      trigger.setAttribute("aria-controls", panel.id || "discover-panel-" + id);
      trigger.setAttribute("aria-expanded", "false");
      var native = overlayPopoverAvailable();
      if (native) {
        panel.setAttribute("popover", "auto");
      } else {
        panel.removeAttribute("popover");
      }
      (function (boundTrigger, boundPanel, boundNative) {
        boundTrigger.addEventListener("click", function (event) {
          event.preventDefault();
          // Keyboard activation (Enter/Space) reports detail 0: move focus
          // into the panel so options are immediately reachable.
          overlayToggle(boundTrigger, boundPanel, boundNative, event.detail === 0);
        });
        boundTrigger.addEventListener("keydown", function (event) {
          if (event.key !== "ArrowDown") {
            return;
          }
          event.preventDefault();
          if (overlayState === null) {
            overlayOpen(boundTrigger, boundPanel, boundNative, true);
          } else if (overlayState.trigger === boundTrigger) {
            overlayFocusOption(boundPanel, 0);
          }
        });
        boundPanel.addEventListener("keydown", overlayPanelKeydown);
        if (boundNative) {
          boundPanel.addEventListener("toggle", function () {
            if (
              overlayState !== null &&
              overlayState.panel === boundPanel &&
              typeof boundPanel.matches === "function" &&
              !boundPanel.matches(":popover-open")
            ) {
              overlayState.trigger.setAttribute("aria-expanded", "false");
              boundPanel.classList.remove("is-open");
              overlayState = null;
            }
          });
        }
      })(trigger, panel, native);
    }
    if (document.documentElement.getAttribute("data-overlays-wired") === "on") {
      return;
    }
    document.documentElement.setAttribute("data-overlays-wired", "on");
    document.addEventListener("click", function (event) {
      if (overlayState === null) {
        return;
      }
      if (overlayState.panel.contains(event.target)) {
        return;
      }
      if (overlayState.trigger.contains(event.target)) {
        return;
      }
      overlayClose(false);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape" || overlayState === null) {
        return;
      }
      overlayClose(true);
    });
    window.addEventListener("resize", function () {
      if (overlayState !== null) {
        overlayPosition(overlayState.trigger, overlayState.panel);
      }
    });
    document.addEventListener(
      "scroll",
      function () {
        if (overlayState !== null) {
          overlayPosition(overlayState.trigger, overlayState.panel);
        }
      },
      true
    );
  }
`;

/**
 * The ONE inline v50 shell script (contract `shell-script.ts`, design §6).
 *
 * Vanilla ES5 (var/function), no DOM lib types, no build step: this exact
 * string is inlined into every shell page and allowed by exactly one CSP
 * script-src hash (see script-hash.ts).
 *
 * Behaviours: mobile burger (§6.1), mega disclosure panels (§6.2), generic
 * dropdown menu (§6.2), user-triggered toast (§6.3). Nothing fires on page
 * load; the only setTimeout delays are the mega hover-close grace (180 ms)
 * and the toast auto-hide (5200 ms). No setInterval, eval, HTML string
 * injection, network calls, storage, hash routing or requestAnimationFrame.
 * Forbidden tokens are asserted by script.test.ts.
 */
export const SHELL_SCRIPT = `(function () {
  var DESKTOP_MIN_WIDTH = 768;

  var burgerButton = document.querySelector("[data-menu-button]");
  var burgerPanel = document.getElementById("mobile-menu");
  var burgerIsOpen = false;

  var megaButtons = document.querySelectorAll("[data-mega-button]");
  var megaContainer = document.getElementById("mega-panel");
  var megaBlur = document.querySelector("[data-mega-blur]");
  var megaPanels = megaContainer ? megaContainer.querySelectorAll("[data-mega-panel]") : [];
  var megaOpenName = null;
  var megaHoverTimer = null;
  var megaOpenedByHover = false;
  var hoverFine = false;
  if (window.matchMedia) {
    hoverFine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  }

  var menuRoots = document.querySelectorAll("[data-menu-root]");

  var toastRegion = document.querySelector("[data-toast-region]");
  var toastTimer = null;
  var toastNode = null;

  /* ---- shared helpers ---- */

  function keyIs(event, name) {
    return event.key === name || (name === "Escape" && event.key === "Esc");
  }

  function focusIndex(items, node) {
    for (var i = 0; i < items.length; i++) {
      if (items[i] === node) return i;
    }
    return -1;
  }

  /* Wrapped focus (rovingIndex): ((index % length) + length) % length. */
  function focusItemAt(items, index) {
    if (!items || !items.length) return;
    var wrapped = ((index % items.length) + items.length) % items.length;
    items[wrapped].focus();
  }

  /* ---- 1. mobile burger ---- */

  function burgerLabel(open) {
    return open ? "Close menu" : "Open menu";
  }

  function burgerApply(open, refocusButton) {
    if (!burgerButton || !burgerPanel) return;
    burgerIsOpen = open;
    burgerButton.setAttribute("aria-expanded", open ? "true" : "false");
    burgerButton.setAttribute("aria-label", burgerLabel(open));
    if (open) {
      burgerPanel.classList.add("mobile-menu--open");
      megaClose(false);
      closeAllMenus();
    } else {
      burgerPanel.classList.remove("mobile-menu--open");
    }
    if (refocusButton) burgerButton.focus();
  }

  function burgerClose(refocusButton) {
    if (burgerIsOpen) burgerApply(false, refocusButton);
  }

  function wireBurger() {
    if (!burgerButton || !burgerPanel) return;

    burgerButton.addEventListener("click", function () {
      burgerApply(!burgerIsOpen, false);
    });

    document.addEventListener("keydown", function (event) {
      if (!burgerIsOpen) return;
      if (keyIs(event, "Escape")) burgerApply(false, true);
    });

    document.addEventListener("click", function (event) {
      if (!burgerIsOpen) return;
      var target = event.target;
      if (burgerButton.contains(target) || burgerPanel.contains(target)) return;
      burgerApply(false, false);
    });

    burgerPanel.addEventListener("click", function (event) {
      if (!burgerIsOpen) return;
      var node = event.target;
      while (node && node !== burgerPanel) {
        if (node.tagName === "A") {
          burgerApply(false, false);
          return;
        }
        node = node.parentNode;
      }
    });

    window.addEventListener("resize", function () {
      if (!burgerIsOpen) return;
      if (window.innerWidth >= DESKTOP_MIN_WIDTH) burgerApply(false, false);
    });
  }

  /* ---- 2. mega disclosure panels ---- */

  function megaButtonFor(name) {
    for (var i = 0; i < megaButtons.length; i++) {
      if (megaButtons[i].getAttribute("data-mega-button") === name) return megaButtons[i];
    }
    return null;
  }

  function megaPanelFor(name) {
    for (var i = 0; i < megaPanels.length; i++) {
      if (megaPanels[i].getAttribute("data-mega-panel") === name) return megaPanels[i];
    }
    return null;
  }

  function megaLinks(name) {
    var panel = megaPanelFor(name);
    return panel ? panel.querySelectorAll("a") : null;
  }

  function cancelMegaHover() {
    if (megaHoverTimer !== null) {
      clearTimeout(megaHoverTimer);
      megaHoverTimer = null;
    }
  }

  function scheduleMegaHover() {
    cancelMegaHover();
    megaHoverTimer = setTimeout(megaHoverClose, 180);
  }

  function megaHoverClose() {
    megaHoverTimer = null;
    if (megaOpenName !== null) megaClose(false);
  }

  function megaOpen(name) {
    if (!megaContainer) return;
    cancelMegaHover();
    var i;
    for (i = 0; i < megaPanels.length; i++) {
      megaPanels[i].hidden = megaPanels[i].getAttribute("data-mega-panel") !== name;
    }
    megaContainer.hidden = false;
    if (megaBlur) megaBlur.hidden = false;
    for (i = 0; i < megaButtons.length; i++) {
      var isOn = megaButtons[i].getAttribute("data-mega-button") === name;
      megaButtons[i].setAttribute("aria-expanded", isOn ? "true" : "false");
      if (isOn) megaButtons[i].classList.add("is-open");
      else megaButtons[i].classList.remove("is-open");
    }
    megaOpenName = name;
    megaOpenedByHover = false;
    burgerClose(false);
    closeAllMenus();
  }

  function megaClose(refocusButton) {
    cancelMegaHover();
    var previous = megaOpenName;
    megaOpenName = null;
    if (!megaContainer) return;
    var i;
    for (i = 0; i < megaPanels.length; i++) megaPanels[i].hidden = true;
    megaContainer.hidden = true;
    if (megaBlur) megaBlur.hidden = true;
    for (i = 0; i < megaButtons.length; i++) {
      megaButtons[i].setAttribute("aria-expanded", "false");
      megaButtons[i].classList.remove("is-open");
    }
    if (refocusButton && previous) {
      var owning = megaButtonFor(previous);
      if (owning) owning.focus();
    }
  }

  function wireMegaButton(button) {
    var name = button.getAttribute("data-mega-button");

    button.addEventListener("click", function (event) {
      if (megaOpenName === name) {
        // A mouse click while the panel was opened by hover keeps it open
        // (the hover is the opening gesture; a second click closes it).
        if (megaOpenedByHover && event.detail > 0) {
          megaOpenedByHover = false;
        } else {
          megaClose(false);
        }
      } else {
        megaOpen(name);
      }
    });

    button.addEventListener("keydown", function (event) {
      if (keyIs(event, "Escape")) {
        if (megaOpenName !== null) {
          megaClose(true);
          event.preventDefault();
        }
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        megaOpen(name);
        var links = megaLinks(name);
        if (links && links.length) {
          focusItemAt(links, event.key === "ArrowDown" ? 0 : links.length - 1);
        }
        event.preventDefault();
      }
    });

    if (hoverFine) {
      button.addEventListener("mouseenter", function () {
        cancelMegaHover();
        if (megaOpenName !== name) {
          megaOpen(name);
          megaOpenedByHover = true;
        }
      });
      button.addEventListener("mouseleave", function () {
        if (megaOpenName !== null) scheduleMegaHover();
      });
    }
  }

  function wireMegaPanel(panel) {
    panel.addEventListener("keydown", function (event) {
      var links = panel.querySelectorAll("a");
      if (keyIs(event, "Escape")) {
        megaClose(true);
        event.preventDefault();
        return;
      }
      if (!links.length) return;
      if (event.key === "Home") {
        focusItemAt(links, 0);
        event.preventDefault();
        return;
      }
      if (event.key === "End") {
        focusItemAt(links, links.length - 1);
        event.preventDefault();
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        var index = focusIndex(links, document.activeElement);
        if (index === -1) focusItemAt(links, event.key === "ArrowDown" ? 0 : links.length - 1);
        else focusItemAt(links, index + (event.key === "ArrowDown" ? 1 : -1));
        event.preventDefault();
      }
    });

    if (hoverFine) {
      panel.addEventListener("mouseenter", function () {
        cancelMegaHover();
      });
      panel.addEventListener("mouseleave", function () {
        if (megaOpenName !== null) scheduleMegaHover();
      });
    }
  }

  function wireMega() {
    if (!megaContainer || !megaButtons.length) return;
    var i;
    for (i = 0; i < megaButtons.length; i++) wireMegaButton(megaButtons[i]);
    for (i = 0; i < megaPanels.length; i++) wireMegaPanel(megaPanels[i]);

    document.addEventListener("click", function (event) {
      if (megaOpenName === null) return;
      var panel = megaPanelFor(megaOpenName);
      var button = megaButtonFor(megaOpenName);
      var node = event.target;
      while (node) {
        if ((panel && node === panel) || (button && node === button)) return;
        node = node.parentNode;
      }
      megaClose(false);
    });

    document.addEventListener("focusout", function (event) {
      if (megaOpenName === null) return;
      var panel = megaPanelFor(megaOpenName);
      var button = megaButtonFor(megaOpenName);
      var next = event.relatedTarget;
      if (next) {
        if (panel && (panel === next || panel.contains(next))) return;
        if (button && (button === next || button.contains(next))) return;
      }
      megaClose(false);
    });

    // Escape closes from anywhere (e.g. mouse-opened panel where the browser
    // does not focus the toggle on click) and returns focus to its toggle.
    document.addEventListener("keydown", function (event) {
      if (megaOpenName === null || event.defaultPrevented) return;
      if (keyIs(event, "Escape")) {
        megaClose(true);
        event.preventDefault();
      }
    });

    window.addEventListener("resize", function () {
      if (megaOpenName !== null && window.innerWidth < DESKTOP_MIN_WIDTH) megaClose(false);
    });
  }

  /* ---- 3. dropdown menus ([data-menu-root]) ---- */

  function menuToggleFor(root) {
    return root.querySelector("[data-menu-toggle]");
  }

  function menuListFor(root) {
    return root.querySelector('[role="menu"]');
  }

  function menuIsOpen(root) {
    var toggle = menuToggleFor(root);
    return !!toggle && toggle.getAttribute("aria-expanded") === "true";
  }

  function menuShow(root) {
    var toggle = menuToggleFor(root);
    var menu = menuListFor(root);
    if (!toggle || !menu) return;
    menu.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
  }

  function menuHide(root) {
    var toggle = menuToggleFor(root);
    var menu = menuListFor(root);
    if (!toggle || !menu) return;
    menu.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  }

  function closeAllMenus() {
    for (var i = 0; i < menuRoots.length; i++) {
      if (menuIsOpen(menuRoots[i])) menuHide(menuRoots[i]);
    }
  }

  function menuItemsFor(menu) {
    return menu.querySelectorAll('[role="menuitem"]');
  }

  function menuFocusItem(menu, index) {
    var items = menuItemsFor(menu);
    if (!items.length) return;
    var wrapped = ((index % items.length) + items.length) % items.length;
    for (var i = 0; i < items.length; i++) {
      items[i].setAttribute("tabindex", i === wrapped ? "0" : "-1");
    }
    items[wrapped].focus();
  }

  function wireMenu(root) {
    var toggle = menuToggleFor(root);
    var menu = menuListFor(root);
    if (!toggle || !menu) return;

    function openMenu(focusLast) {
      megaClose(false);
      burgerClose(false);
      closeAllMenus();
      menuShow(root);
      menuFocusItem(menu, focusLast ? -1 : 0);
    }

    toggle.addEventListener("click", function () {
      if (menuIsOpen(root)) {
        menuHide(root);
        return;
      }
      openMenu(false);
    });

    toggle.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        openMenu(event.key === "ArrowUp");
        event.preventDefault();
        return;
      }
      if (keyIs(event, "Escape") && menuIsOpen(root)) {
        menuHide(root);
        event.preventDefault();
      }
    });

    menu.addEventListener("keydown", function (event) {
      var items = menuItemsFor(menu);
      if (keyIs(event, "Escape")) {
        menuHide(root);
        toggle.focus();
        event.preventDefault();
        return;
      }
      if (event.key === "Tab") {
        menuHide(root);
        return;
      }
      if (!items.length) return;
      if (event.key === "Home") {
        menuFocusItem(menu, 0);
        event.preventDefault();
        return;
      }
      if (event.key === "End") {
        menuFocusItem(menu, items.length - 1);
        event.preventDefault();
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        var index = focusIndex(items, document.activeElement);
        if (index === -1) menuFocusItem(menu, event.key === "ArrowDown" ? 0 : items.length - 1);
        else menuFocusItem(menu, index + (event.key === "ArrowDown" ? 1 : -1));
        event.preventDefault();
      }
    });

    menu.addEventListener("click", function (event) {
      var node = event.target;
      while (node && node !== menu) {
        if (node.getAttribute && node.getAttribute("role") === "menuitem") {
          menuHide(root);
          return;
        }
        node = node.parentNode;
      }
    });

    root.addEventListener("focusout", function (event) {
      if (!menuIsOpen(root)) return;
      var next = event.relatedTarget;
      if (!next || !root.contains(next)) menuHide(root);
    });
  }

  function wireMenus() {
    if (!menuRoots.length) return;
    var i;
    for (i = 0; i < menuRoots.length; i++) wireMenu(menuRoots[i]);

    document.addEventListener("click", function (event) {
      var node = event.target;
      while (node) {
        for (var i = 0; i < menuRoots.length; i++) {
          if (node === menuRoots[i]) return;
        }
        node = node.parentNode;
      }
      closeAllMenus();
    });
  }

  /* ---- 4. toast ([data-toast-region] + [data-toast-demo] triggers) ---- */

  var SVG_NS = "http://www.w3.org/2000/svg";

  function svgNode(tag, attrs) {
    var node = document.createElementNS(SVG_NS, tag);
    for (var key in attrs) {
      if (Object.prototype.hasOwnProperty.call(attrs, key)) node.setAttribute(key, attrs[key]);
    }
    return node;
  }

  function svgIcon(kind) {
    var svg = svgNode("svg", {
      viewBox: "0 0 24 24",
      width: "20",
      height: "20",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "2",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
      focusable: "false",
    });
    if (kind === "check") {
      svg.appendChild(svgNode("path", { d: "M20 6 9 17l-5-5" }));
    } else if (kind === "alert") {
      svg.appendChild(svgNode("circle", { cx: "12", cy: "12", r: "10" }));
      svg.appendChild(svgNode("line", { x1: "12", y1: "8", x2: "12", y2: "12" }));
      svg.appendChild(svgNode("line", { x1: "12", y1: "16", x2: "12.01", y2: "16" }));
    } else {
      svg.appendChild(svgNode("line", { x1: "18", y1: "6", x2: "6", y2: "18" }));
      svg.appendChild(svgNode("line", { x1: "6", y1: "6", x2: "18", y2: "18" }));
    }
    return svg;
  }

  function clearToast() {
    if (toastTimer !== null) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    if (toastNode && toastNode.parentNode) toastNode.parentNode.removeChild(toastNode);
    toastNode = null;
  }

  function showToast(trigger) {
    if (!toastRegion) return;
    var kind = trigger.getAttribute("data-toast-demo");
    var title = trigger.getAttribute("data-toast-title") || "";
    var body = trigger.getAttribute("data-toast-body") || "";
    clearToast();

    var toast = document.createElement("div");
    toast.className = "toast " + (kind === "error" ? "toast--error" : "toast--success");

    var iconWrap = document.createElement("span");
    iconWrap.className = "toast-icon";
    iconWrap.appendChild(svgIcon(kind === "error" ? "alert" : "check"));

    var text = document.createElement("div");
    text.className = "toast-text";
    if (title) {
      var titleNode = document.createElement("div");
      titleNode.className = "toast-title";
      titleNode.textContent = title;
      text.appendChild(titleNode);
    }
    if (body) {
      var bodyNode = document.createElement("div");
      bodyNode.className = "toast-body";
      bodyNode.textContent = body;
      text.appendChild(bodyNode);
    }

    var dismiss = document.createElement("button");
    dismiss.setAttribute("type", "button");
    dismiss.className = "toast-dismiss";
    dismiss.setAttribute("aria-label", "Dismiss");
    dismiss.appendChild(svgIcon("close"));
    dismiss.addEventListener("click", clearToast);

    toast.appendChild(iconWrap);
    toast.appendChild(text);
    toast.appendChild(dismiss);
    toastRegion.appendChild(toast);
    toastNode = toast;
    toastTimer = setTimeout(clearToast, 5200);
  }

  function wireToast() {
    if (!toastRegion) return;
    document.addEventListener("click", function (event) {
      var node = event.target;
      while (node) {
        if (node.getAttribute && node.getAttribute("data-toast-demo") !== null) {
          showToast(node);
          return;
        }
        node = node.parentNode;
      }
    });
  }

  /* ---- wiring: listeners only, nothing runs on page load ---- */

  wireBurger();
  wireMega();
  wireMenus();
  wireToast();
})();`;

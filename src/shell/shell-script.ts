/**
 * The ONE inline v50 shell script (contract `shell-script.ts`, design §6).
 *
 * Vanilla ES5 (var/function), no DOM lib types, no build step: this exact
 * string is inlined into every shell page and allowed by exactly one CSP
 * script-src hash (see script-hash.ts).
 *
 * Behaviours: generic dropdown menu (§6.2) and user-triggered toast (§6.3).
 * Menubar/mobile-panel behaviour is owned by the canonical Shared Design
 * System MENUBAR_SCRIPT (src/shell/menubar-script.ts) — this sheet no longer
 * carries a second burger/mega implementation. Nothing fires on page load;
 * the only setTimeout delay is the toast auto-hide (5200 ms). No setInterval,
 * eval, HTML string injection, network calls, storage, hash routing or
 * requestAnimationFrame. Forbidden tokens are asserted by script.test.ts.
 */
export const SHELL_SCRIPT = `(function () {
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

  /* ---- dropdown menus ([data-menu-root]) ---- */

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

  /* ---- toast ([data-toast-region] + [data-toast-demo] triggers) ---- */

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

  wireMenus();
  wireToast();
})();`;

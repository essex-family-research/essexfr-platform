/**
 * The ONE inline dashboard-shell script (contract part A, `shell-script.ts`).
 *
 * Vanilla ES5 (var/function only), no build step: this exact string is
 * inlined by `renderDashboardPage` and allowed by exactly one CSP `script-src`
 * hash — `DASHBOARD_SCRIPT_HASH`, the base64 SHA-256 of this string,
 * recomputed in shell.test.ts so drift fails the suite.
 *
 * Behaviours (all listener-wired; nothing mutates markup on load beyond
 * restoring the collapsed-sidebar state):
 * 1. Collapsible desktop sidebar (>=1024px): the wrap button toggles
 *    `.is-collapsed` (260px -> 84px), state persists in localStorage, nav
 *    labels gain `title` tooltips while icon-only (the admin v26 CSS
 *    [data-tooltip] bubble additionally covers every nav link at ALL
 *    widths, hover and focus-visible). While collapsed the wrap button is
 *    visually hidden but still
 *    focusable (labelled "Expand sidebar": Enter/Space expands — keyboard
 *    path), and clicking the EMPTY rail background or any nav link expands
 *    first (mouse path, mockup .side.mini parity).
 * 2. Account menus ([data-menu-root]): show/hide with roving focus, Escape,
 *    outside click, focusout — same pattern as src/shell/shell-script.ts.
 *    The Notifications item toggles the genuinely empty panel in place
 *    (aria-expanded, no badge, no sample rows); closing the menu resets it.
 * 3. Mobile drawer (<1024px): burger opens the 280px left drawer + overlay,
 *    Escape/overlay/close button close it, resize to desktop closes it,
 *    navigating from a drawer link closes it.
 *
 * No setTimeout/setInterval/eval/fetch/innerHTML, no HTML string injection;
 * forbidden tokens are asserted by shell.test.ts.
 */
export const DASHBOARD_SCRIPT = `(function () {
  var DESKTOP_MIN_WIDTH = 1024;
  var COLLAPSE_STORAGE_KEY = "essexfr.dashboard.collapsed";

  var side = document.querySelector("[data-dash-side]");
  var collapseButton = document.querySelector("[data-collapse]");
  var drawer = document.querySelector("[data-drawer]");
  var drawerOverlay = document.querySelector("[data-drawer-overlay]");
  var drawerOpenButtons = document.querySelectorAll("[data-drawer-open]");
  var menuRoots = document.querySelectorAll("[data-menu-root]");
  var drawerIsOpen = false;
  var lastDrawerButton = null;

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

  /* ---- 1. collapsible desktop sidebar (localStorage-persisted) ---- */

  function isCollapsed() {
    return !!side && side.classList.contains("is-collapsed");
  }

  function applyCollapsed(on, persist) {
    if (!side) return;
    if (on) side.classList.add("is-collapsed");
    else side.classList.remove("is-collapsed");
    var labels = side.querySelectorAll("[data-nav-title]");
    for (var i = 0; i < labels.length; i++) {
      if (on) labels[i].setAttribute("title", labels[i].getAttribute("data-nav-title") || "");
      else labels[i].removeAttribute("title");
    }
    if (collapseButton) {
      var label = on ? "Expand sidebar" : "Collapse sidebar";
      collapseButton.setAttribute("title", label);
      collapseButton.setAttribute("aria-label", label);
    }
    if (persist) {
      try {
        window.localStorage.setItem(COLLAPSE_STORAGE_KEY, on ? "1" : "0");
      } catch (err) {
        /* storage unavailable (private mode): state stays in-memory */
      }
    }
  }

  function wireCollapse() {
    if (!side) return;
    var saved = null;
    try {
      saved = window.localStorage.getItem(COLLAPSE_STORAGE_KEY);
    } catch (err) {
      saved = null;
    }
    applyCollapsed(saved === "1", false);

    if (collapseButton) {
      collapseButton.addEventListener("click", function () {
        var next = !isCollapsed();
        applyCollapsed(next, true);
        // Collapsed rail hides the wrap control completely (mockup
        // .side.mini .collapse { display: none }): drop focus after a
        // mouse/keyboard activation so it cannot reappear via :focus.
        if (next && typeof collapseButton.blur === "function") collapseButton.blur();
      });
    }

    /* Expand paths while collapsed (mockup: if (mini && !e.target.closest('button'))
       then side.classList.remove('mini')):
       - a nav link click expands first, then navigates;
       - a click on the EMPTY rail (any non-interactive area, i.e. the walk
         reaches the sidebar itself without meeting a link, button or the
         profile/menu zone) expands;
       - interactive chrome (burger/close/profile/menu items) never expands
         the rail as a side effect — those handle themselves. */
    side.addEventListener("click", function (event) {
      var node = event.target;
      while (node && node !== side) {
        if (node.getAttribute && node.getAttribute("data-nav-link") !== null) {
          if (isCollapsed()) applyCollapsed(false, true);
          return;
        }
        if (node.getAttribute && node.getAttribute("data-menu-root") !== null) return;
        if (node.tagName === "A" || node.tagName === "BUTTON") return;
        node = node.parentNode;
      }
      if (node === side && isCollapsed()) applyCollapsed(false, true);
    });
  }

  /* ---- 2. account menus ([data-menu-root]) ---- */

  function menuTogglesFor(root) {
    return root.querySelectorAll("[data-menu-toggle]");
  }

  function setMenuExpanded(root, expanded) {
    var toggles = menuTogglesFor(root);
    for (var i = 0; i < toggles.length; i++) {
      toggles[i].setAttribute("aria-expanded", expanded ? "true" : "false");
    }
  }

  function menuListFor(root) {
    return root.querySelector('[role="menu"]');
  }

  function notifToggleFor(root) {
    return root.querySelector("[data-notif-toggle]");
  }

  function notifPanelFor(root) {
    return root.querySelector("[data-notif-panel]");
  }

  function menuIsOpen(root) {
    var toggles = menuTogglesFor(root);
    return toggles.length > 0 && toggles[0].getAttribute("aria-expanded") === "true";
  }

  function notifHide(root) {
    var panel = notifPanelFor(root);
    var toggle = notifToggleFor(root);
    if (panel) panel.hidden = true;
    if (toggle) toggle.setAttribute("aria-expanded", "false");
  }

  function menuShow(root) {
    var toggles = menuTogglesFor(root);
    var menu = menuListFor(root);
    if (!toggles.length || !menu) return;
    menu.hidden = false;
    setMenuExpanded(root, true);
  }

  function menuHide(root) {
    var toggles = menuTogglesFor(root);
    var menu = menuListFor(root);
    if (!toggles.length || !menu) return;
    menu.hidden = true;
    setMenuExpanded(root, false);
    notifHide(root);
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
    var toggles = menuTogglesFor(root);
    var menu = menuListFor(root);
    if (!toggles.length || !menu) return;
    var lastToggle = toggles[0];

    function openMenu(focusLast, origin) {
      if (origin) lastToggle = origin;
      closeAllMenus();
      menuShow(root);
      menuFocusItem(menu, focusLast ? -1 : 0);
    }

    function wireMenuToggle(toggle) {
      toggle.addEventListener("click", function () {
        if (menuIsOpen(root)) {
          menuHide(root);
          return;
        }
        openMenu(false, toggle);
      });

      toggle.addEventListener("keydown", function (event) {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          openMenu(event.key === "ArrowUp", toggle);
          event.preventDefault();
          return;
        }
        if (keyIs(event, "Escape") && menuIsOpen(root)) {
          menuHide(root);
          event.preventDefault();
        }
      });
    }

    for (var i = 0; i < toggles.length; i++) wireMenuToggle(toggles[i]);

    menu.addEventListener("keydown", function (event) {
      var items = menuItemsFor(menu);
      if (keyIs(event, "Escape")) {
        menuHide(root);
        lastToggle.focus();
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
        if (node.getAttribute && node.getAttribute("data-notif-toggle") !== null) {
          var panel = notifPanelFor(root);
          var expanded = node.getAttribute("aria-expanded") === "true";
          if (panel) panel.hidden = expanded;
          node.setAttribute("aria-expanded", expanded ? "false" : "true");
          return;
        }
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
      if (next && !root.contains(next)) menuHide(root);
    });
  }

  function wireMenus() {
    if (!menuRoots.length) return;
    for (var i = 0; i < menuRoots.length; i++) wireMenu(menuRoots[i]);

    document.addEventListener("click", function (event) {
      var node = event.target;
      while (node) {
        for (var j = 0; j < menuRoots.length; j++) {
          if (node === menuRoots[j]) return;
        }
        node = node.parentNode;
      }
      closeAllMenus();
    });
  }

  /* ---- 3. mobile drawer (<1024px) ---- */

  function drawerApply(open, refocus) {
    if (!drawer || !drawerOverlay) return;
    drawerIsOpen = open;
    if (open) drawer.classList.add("is-open");
    else drawer.classList.remove("is-open");
    drawerOverlay.hidden = !open;
    for (var i = 0; i < drawerOpenButtons.length; i++) {
      drawerOpenButtons[i].setAttribute("aria-expanded", open ? "true" : "false");
    }
    if (open) {
      closeAllMenus();
      var closeButton = drawer.querySelector("[data-drawer-close]");
      if (closeButton) closeButton.focus();
    } else if (refocus && lastDrawerButton) {
      lastDrawerButton.focus();
    }
  }

  function wireDrawerOpen(button) {
    button.addEventListener("click", function () {
      lastDrawerButton = button;
      drawerApply(!drawerIsOpen, false);
    });
  }

  function wireDrawer() {
    if (!drawer || !drawerOverlay) return;
    for (var i = 0; i < drawerOpenButtons.length; i++) wireDrawerOpen(drawerOpenButtons[i]);

    drawerOverlay.addEventListener("click", function () {
      drawerApply(false, true);
    });

    drawer.addEventListener("click", function (event) {
      var node = event.target;
      while (node && node !== drawer) {
        if (node.getAttribute && node.getAttribute("data-drawer-close") !== null) {
          drawerApply(false, true);
          return;
        }
        if (node.tagName === "A") {
          drawerApply(false, false);
          return;
        }
        node = node.parentNode;
      }
    });

    document.addEventListener("keydown", function (event) {
      if (!drawerIsOpen || event.defaultPrevented) return;
      if (keyIs(event, "Escape")) {
        drawerApply(false, true);
        event.preventDefault();
      }
    });

    window.addEventListener("resize", function () {
      if (drawerIsOpen && window.innerWidth >= DESKTOP_MIN_WIDTH) drawerApply(false, false);
    });
  }

  /* ---- wiring: listeners only ---- */

  wireCollapse();
  wireMenus();
  wireDrawer();
})();`;

/**
 * CSP `script-src 'sha256-...'` value for the exact DASHBOARD_SCRIPT string
 * above (base64 SHA-256). shell.test.ts recomputes it with node:crypto so any
 * edit that forgets to update this constant fails the suite — same pattern as
 * src/shell/script-hash.ts SHELL_SCRIPT_HASH.
 */
export const DASHBOARD_SCRIPT_HASH = "VSwXbnciHvOIC+n/cTHTQVbHuukbeKJ/EYQZPJ+MuMg=";

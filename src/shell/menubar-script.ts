/**
 * MENUBAR_SCRIPT — the ONE inline behaviour for the shared menubar v11
 * component (menubar.ts). Emitted as its own <script> on every menubar page
 * (shell, guest Discover, dashboard — never the editor) and allowed by
 * MENUBAR_SCRIPT_HASH in the page CSP (script-hash.ts v50Csp base + the
 * explicit /community header lists).
 *
 * Vanilla ES5 (var/function), no DOM lib types, no build step. Behaviours:
 *  - Collections / Mysteries mega: click toggle + hover-open on hover-capable
 *    pointers (matchMedia "(hover: hover)"); Account mega is CLICK-ONLY
 *    (mockup avatarBtn has no hover listener — first click opens);
 *    all megas close on mouseleave of the whole header, outside click,
 *    Escape, and focus leaving the header;
 *  - burger panel: click toggle; Escape / outside click close; closes when
 *    the viewport grows past the CSS burger breakpoint (MOBILE_MAX_WIDTH
 *    760 on shell pages, DASH_TABLET_MAX_WIDTH 1023 on mb-top--dash where
 *    CSS shows the burger below the dashboard sidebar's 1024px breakpoint);
 *    megas are openable at every width (CSS never display:none's them);
 *  - exactly one body class (mb-open) while anything is open — that class
 *    drives the page-behind blur (MENUBAR_CSS); aria-expanded stays in sync.
 *
 * No setTimeout, eval, innerHTML, network, storage, hash routing or
 * requestAnimationFrame — hygiene asserted by menubar-script.test.ts.
 */

/** base64 SHA-256 of the exact MENUBAR_SCRIPT string (recomputed in tests). */
export const MENUBAR_SCRIPT_HASH = "f8eGESrV/7jWudRmcSrN6rF+hPYOIyW5nE+9mqVsVpg=";

export const MENUBAR_SCRIPT = `(function () {
  var MOBILE_MAX_WIDTH = 760;
  var DASH_TABLET_MAX_WIDTH = 1023;
  var header = document.getElementById("mb-top");
  if (!header) return;

  // CSS shows the burger <=760 everywhere, and <=1023 additionally on the
  // dashboard header (mb-top--dash) where it replaces the retired
  // .dash-mobilebar drawer trigger — keep JS in lockstep with both.
  var burgerLimit = MOBILE_MAX_WIDTH;
  if ((" " + header.className + " ").indexOf(" mb-top--dash ") !== -1) {
    burgerLimit = DASH_TABLET_MAX_WIDTH;
  }

  var toggles = header.querySelectorAll("[data-mb-menu]");
  var panels = header.querySelectorAll("[data-mb-panel]");
  var burgerButton = header.querySelector("[data-mb-burger]");
  var mobilePanel = document.getElementById("mb-panel");
  var openName = null;
  var burgerOpen = false;
  var hoverCapable = false;
  if (window.matchMedia) {
    hoverCapable = window.matchMedia("(hover: hover)").matches;
  }

  function keyIs(event, name) {
    return event.key === name || (name === "Escape" && event.key === "Esc");
  }

  function inHeader(node) {
    var current = node;
    while (current) {
      if (current === header) return true;
      current = current.parentNode;
    }
    return false;
  }

  function syncBody() {
    var open = openName !== null || burgerOpen;
    if (open) {
      document.body.classList.add("mb-open");
      // Also on <html>: while open, MENUBAR_CSS scales the page 1.04 and the
      // root clip keeps overflow-x at 0 (the viewport-propagated body clip
      // alone still reports horizontal overflow on documentElement).
      document.documentElement.classList.add("mb-open");
    } else {
      document.body.classList.remove("mb-open");
      document.documentElement.classList.remove("mb-open");
    }
  }

  function setExpanded(name, open) {
    for (var i = 0; i < toggles.length; i++) {
      if (toggles[i].getAttribute("data-mb-menu") === name) {
        toggles[i].setAttribute("aria-expanded", open ? "true" : "false");
      }
    }
  }

  function closeMegas() {
    if (openName === null) return;
    var previous = openName;
    openName = null;
    for (var i = 0; i < panels.length; i++) {
      panels[i].classList.remove("open");
    }
    for (var j = 0; j < toggles.length; j++) {
      toggles[j].setAttribute("aria-expanded", "false");
    }
    syncBody();
    return previous;
  }

  function openMega(name) {
    closeBurger();
    if (openName === name) return;
    closeMegas();
    for (var i = 0; i < panels.length; i++) {
      if (panels[i].getAttribute("data-mb-panel") === name) {
        panels[i].classList.add("open");
      }
    }
    for (var j = 0; j < toggles.length; j++) {
      var isOn = toggles[j].getAttribute("data-mb-menu") === name;
      toggles[j].setAttribute("aria-expanded", isOn ? "true" : "false");
    }
    openName = name;
    syncBody();
  }

  function closeBurger() {
    if (!burgerOpen) return;
    burgerOpen = false;
    if (mobilePanel) mobilePanel.classList.remove("open");
    if (burgerButton) burgerButton.setAttribute("aria-expanded", "false");
    syncBody();
  }

  function openBurger() {
    closeMegas();
    burgerOpen = true;
    if (mobilePanel) mobilePanel.classList.add("open");
    if (burgerButton) burgerButton.setAttribute("aria-expanded", "true");
    syncBody();
  }

  /* ---- toggles: click toggles everywhere; hover opens Collections /
         Mysteries only — the account avatar is click-only (mockup) ---- */

  for (var t = 0; t < toggles.length; t++) {
    (function (button) {
      var name = button.getAttribute("data-mb-menu");
      button.addEventListener("click", function (event) {
        event.stopPropagation();
        if (openName === name) {
          closeMegas();
        } else {
          openMega(name);
        }
      });
      if (name !== "account") {
        button.addEventListener("mouseenter", function () {
          if (hoverCapable && openName !== name) openMega(name);
        });
      }
      button.addEventListener("keydown", function (event) {
        if (keyIs(event, "Escape")) {
          closeMegas();
          event.preventDefault();
        }
      });
    })(toggles[t]);
  }

  /* ---- burger ---- */

  if (burgerButton) {
    burgerButton.addEventListener("click", function (event) {
      event.stopPropagation();
      if (burgerOpen) {
        closeBurger();
      } else {
        openBurger();
      }
    });
  }

  /* ---- header mouseleave closes megas (hover-capable pointers) ---- */

  header.addEventListener("mouseleave", function () {
    if (hoverCapable) closeMegas();
  });

  /* ---- focus leaving the header closes megas (keyboard users) ---- */

  header.addEventListener("focusout", function (event) {
    var next = event.relatedTarget;
    if (openName !== null && (!next || !inHeader(next))) closeMegas();
  });

  /* ---- outside click + Escape close everything ---- */

  document.addEventListener("click", function (event) {
    if (!inHeader(event.target)) {
      closeMegas();
      closeBurger();
    }
  });

  document.addEventListener("keydown", function (event) {
    if (keyIs(event, "Escape")) {
      closeMegas();
      closeBurger();
    }
  });

  /* ---- viewport grows past the CSS burger breakpoint: close the panel.
         Megas are openable at every width now, so resize never hides one. ---- */

  window.addEventListener("resize", function () {
    if (window.innerWidth > burgerLimit) {
      closeBurger();
    }
  });
})();`;

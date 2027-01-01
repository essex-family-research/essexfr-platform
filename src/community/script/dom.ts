/**
 * OWNER: Agent 1 — Core & Navigation
 *
 * DOM helpers shared by every Discover client module (part of the single
 * inline bundle concatenated by `guest-script.ts`). Plain string module:
 * no backticks, backslashes or template placeholders inside. DOM APIs only
 * (createElement / textContent / setAttribute) — never HTML string sinks.
 */

export const DOM_SCRIPT = `
  // OWNER: Agent 1 — Core & Navigation
  // Shared DOM helpers: el / qs / qsa / on + ready. DOM APIs only.
  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== null && text !== undefined) {
      node.textContent = text;
    }
    return node;
  }

  function qs(selector, scope) {
    var rootNode = scope || document;
    return typeof rootNode.querySelector === "function" ? rootNode.querySelector(selector) : null;
  }

  function qsa(selector, scope) {
    var rootNode = scope || document;
    return typeof rootNode.querySelectorAll === "function"
      ? rootNode.querySelectorAll(selector)
      : [];
  }

  function on(target, type, handler, options) {
    if (target && typeof target.addEventListener === "function") {
      target.addEventListener(type, handler, options);
    }
  }
`;

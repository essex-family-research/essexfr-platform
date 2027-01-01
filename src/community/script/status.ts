/**
 * OWNER: Agent 1 — Core & Navigation
 *
 * Status helpers (aria-busy + polite live-region announcements), shared
 * Discover result-region references every client module reads, and the
 * Load-more focus helper.
 */

export const STATUS_SCRIPT = `
  // OWNER: Agent 1 — Core & Navigation
  // Shared regions + aria-busy / live-status helpers. results, statusNode,
  // grid and baseParams are assigned by initResultsUI / wireDiscover.
  var results = null;
  var statusNode = null;
  var grid = null;
  var baseParams = "";

  function setBusy(isBusy) {
    if (results !== null) {
      results.setAttribute("aria-busy", isBusy ? "true" : "false");
    }
  }

  function setStatus(text) {
    if (statusNode !== null) {
      statusNode.textContent = text || "";
    }
  }

  function announce(text) {
    setStatus(text);
  }

  // Move focus to a rendered card's primary link (Load more appended cards).
  // Returns true when focus moved.
  function focusResultItem(index) {
    if (grid === null || !grid.children) {
      return false;
    }
    var card = grid.children[index];
    if (!card) {
      return false;
    }
    var target = typeof card.querySelector === "function" ? card.querySelector("a[href]") : null;
    if (target && typeof target.focus === "function") {
      try {
        target.focus();
        return true;
      } catch (error) {
        return false;
      }
    }
    return false;
  }
`;

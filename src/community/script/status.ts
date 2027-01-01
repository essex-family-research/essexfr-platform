/**
 * OWNER: Agent 1 — Core & Navigation
 *
 * Status helpers (aria-busy + polite live-region announcements) and the
 * shared Discover result-region references every client module reads.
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
`;

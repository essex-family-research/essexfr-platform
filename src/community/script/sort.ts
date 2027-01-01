/**
 * OWNER: Agent 2 — Search, Filters & Sort
 *
 * Server-side sort control (task 3.5): Newest, Oldest, A–Z and Relevance
 * (Relevance only with a non-empty trimmed query and only when the shared
 * SUPPORTED_SORTS contract exposes it — the server renders allowed options).
 * A change (or submit) commits criteria with `{push:true}` through Agent 1's
 * `commitCriteria`, which resets loaded pages and pushes the history entry;
 * the label reflects the active sort. The real GET form with hidden criteria
 * inputs works without JavaScript (submit button hidden once `.js` is on).
 */

export const SORT_SCRIPT = `
  // OWNER: Agent 2 — Search, Filters & Sort
  // Server-side sort control: change/submit pushes one history entry and
  // resets pages through commitCriteria; label reflects the active sort.
  function sortLabelText(sort) {
    return SORT_LABELS[sort] || "Newest";
  }

  function updateSortLabel(sort) {
    var label = document.querySelector("[data-discover-sort-label]");
    if (label === null) return;
    var strong = label.querySelector("b");
    if (strong !== null) {
      strong.textContent = sortLabelText(sort);
      return;
    }
    label.textContent = "Sorted by " + sortLabelText(sort);
  }

  function chosenSortValue(select) {
    var value = select !== null && typeof select.value === "string" ? select.value : "newest";
    return SORT_LABELS[value] ? value : "newest";
  }

  function commitSort(select) {
    var sort = chosenSortValue(select);
    var next = currentCriteriaCopy();
    if (sort === "relevance" && !next.q) sort = "newest";
    next.sort = sort;
    next.cursor = null;
    updateSortLabel(sort);
    if (typeof announce === "function") announce("Sorted by " + sortLabelText(sort) + ".");
    commitCriteria(next, { push: true });
  }

  function initSort() {
    if (document.documentElement.getAttribute("data-sort-wired") === "on") {
      return;
    }
    var selects = document.querySelectorAll("[data-discover-sort]");
    var forms = document.querySelectorAll("[data-discover-sort-form]");
    if (selects.length === 0 && forms.length === 0) {
      return;
    }
    document.documentElement.setAttribute("data-sort-wired", "on");
    var i;
    for (i = 0; i < selects.length; i += 1) {
      selects[i].addEventListener("change", function (event) {
        event.preventDefault();
        commitSort(event.currentTarget);
      });
    }
    for (i = 0; i < forms.length; i += 1) {
      forms[i].addEventListener("submit", function (event) {
        event.preventDefault();
        commitSort(event.currentTarget.querySelector("[data-discover-sort]"));
      });
    }
  }
`;

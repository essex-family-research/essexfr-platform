/**
 * OWNER: Agent 1 — Core & Navigation
 *
 * URL criteria codec skeleton (task 1.2). Wave 0 preserves the legacy URL
 * codec: `q`, `kind`, `facet`, `sort`, `cursor`. Task 1.5 expands this to
 * the canonical multi-facet params (`surname`, `parish`, `record_type`,
 * `period`, `theme`, `kind`, `sort`, repeated `facet`).
 *
 * FROZEN INTERFACE (server + client):
 *   readCriteria(search)  -> { q, kind, facet, sort, cursor, facets, kinds }
 *   writeCriteria(criteria) -> query string, no leading "?"
 */

export const CRITERIA_SCRIPT = `
  // OWNER: Agent 1 — Core & Navigation
  // URL criteria codec skeleton: legacy q / kind / facet / sort / cursor.
  function readCriteria(search) {
    var params = new URLSearchParams(typeof search === "string" ? search : window.location.search);
    var q = params.get("q") || "";
    var kind = params.get("kind") || "";
    var facet = params.get("facet") || "";
    var sort = params.get("sort") || "newest";
    var cursor = params.get("cursor") || null;
    var facets = {};
    var kinds = {};
    if (facet && kind) {
      facets[kind] = facet;
    }
    if (kind) {
      kinds[kind] = true;
    }
    return { q: q, kind: kind, facet: facet, sort: sort, cursor: cursor, facets: facets, kinds: kinds };
  }

  function writeCriteria(criteria) {
    var source = criteria || {};
    var params = new URLSearchParams();
    var q = typeof source.q === "string" ? source.q.trim() : "";
    if (q) {
      params.set("q", q);
    }
    var kind = typeof source.kind === "string" ? source.kind : "";
    if (kind) {
      params.set("kind", kind);
    }
    var facet = typeof source.facet === "string" ? source.facet : "";
    if (facet && kind) {
      params.set("facet", facet);
    }
    var sort = typeof source.sort === "string" ? source.sort : "";
    if (sort && sort !== "newest") {
      params.set("sort", sort);
    }
    if (source.cursor) {
      params.set("cursor", source.cursor);
    }
    return params.toString();
  }
`;

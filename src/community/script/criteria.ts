/**
 * OWNER: Agent 1 — Core & Navigation
 *
 * Browser criteria codec (task 1.5). Mirrors the server codec in
 * `src/community/criteria.ts` and the API query builder in
 * `src/discovery/api.ts` (`buildDiscoverParams`) / contract
 * `buildCriteriaParams`, so the inline script, the SSR route and the JSON
 * API all agree on query names, order and encoding.
 *
 * FROZEN INTERFACE (server + client):
 *   readCriteria(search)            -> normalized criteria (+ legacy kind/facet)
 *   writeCriteria(criteria)         -> canonical query string, shareable URL
 *                                      (fixed order, default newest omitted,
 *                                      cursor NEVER included)
 *   criteriaHref(criteria)          -> "/community" or "/community?..."
 *   criteriaToApiQuery(criteria, opts) -> /api/discover query string
 *                                      (repeated facet=KIND:slug canonical
 *                                      order, sort always, cursor, limit;
 *                                      kind-only -> kind=KIND)
 *   normalizeCriteria(source, base) -> merged normalized criteria
 *   shareableCriteria(criteria)     -> { q, facets, kinds, sort } clone
 *   sameCriteria(a, b)              -> deep equality (ignores cursor/limit)
 *   legacyFieldsForCriteria(c)      -> { kind, facet } first-filter bridge
 */

export const CRITERIA_SCRIPT = `
  // OWNER: Agent 1 — Core & Navigation
  // Browser criteria codec mirroring src/community/criteria.ts and
  // src/discovery/api.ts buildDiscoverParams.
  var DISCOVER_FACET_KINDS = ["SURNAME", "PARISH", "RECORD_TYPE", "PERIOD", "THEME"];
  var DISCOVER_FACET_PARAM = {
    SURNAME: "surname",
    PARISH: "parish",
    RECORD_TYPE: "record_type",
    PERIOD: "period",
    THEME: "theme"
  };
  var DISCOVER_SORTS = ["newest", "oldest", "title", "relevance"];
  var DISCOVER_SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

  function isDiscoverSortValue(value) {
    return DISCOVER_SORTS.indexOf(value) !== -1;
  }

  function isDiscoverFacetKindValue(value) {
    return DISCOVER_FACET_KINDS.indexOf(value) !== -1;
  }

  function isValidSlugValue(value) {
    return typeof value === "string" && value.length > 0 && value.length <= 64 && DISCOVER_SLUG_RE.test(value);
  }

  function emptyClientCriteria() {
    return { q: null, facets: {}, kinds: {}, sort: "newest" };
  }

  function shareableCriteria(criteria) {
    var src = criteria || {};
    var out = emptyClientCriteria();
    if (typeof src.q === "string") {
      var qv = src.q.trim();
      if (qv) {
        out.q = qv.length > 100 ? qv.slice(0, 100) : qv;
      }
    }
    var facets = src.facets && typeof src.facets === "object" ? src.facets : {};
    var kinds = src.kinds && typeof src.kinds === "object" ? src.kinds : {};
    var i;
    var hasFacet = false;
    for (i = 0; i < DISCOVER_FACET_KINDS.length; i += 1) {
      var kind = DISCOVER_FACET_KINDS[i];
      if (isValidSlugValue(facets[kind])) {
        out.facets[kind] = facets[kind];
        hasFacet = true;
      }
    }
    if (hasFacet) {
      out.kinds = {};
    } else {
      for (i = 0; i < DISCOVER_FACET_KINDS.length; i += 1) {
        var k = DISCOVER_FACET_KINDS[i];
        if (kinds[k] === true) {
          out.kinds[k] = true;
        }
      }
    }
    if (typeof src.sort === "string" && isDiscoverSortValue(src.sort)) {
      out.sort = src.sort;
    }
    if (out.sort === "relevance" && !out.q) {
      out.sort = "newest";
    }
    return out;
  }

  function normalizeCriteria(source, base) {
    var src = source || {};
    var next = base ? shareableCriteria(base) : emptyClientCriteria();
    if (typeof src.q === "string") {
      var qv = src.q.trim();
      next.q = qv ? (qv.length > 100 ? qv.slice(0, 100) : qv) : null;
    } else if (src.q === null) {
      next.q = null;
    }
    var hasFacetsInput = !!(src.facets && typeof src.facets === "object");
    var hasKindsInput = !!(src.kinds && typeof src.kinds === "object");
    var i;
    if (hasFacetsInput) {
      next.facets = {};
      for (i = 0; i < DISCOVER_FACET_KINDS.length; i += 1) {
        var fk = DISCOVER_FACET_KINDS[i];
        var fv = src.facets[fk];
        if (isValidSlugValue(fv)) {
          next.facets[fk] = fv;
        }
      }
    }
    if (hasKindsInput) {
      next.kinds = {};
      for (i = 0; i < DISCOVER_FACET_KINDS.length; i += 1) {
        var kk = DISCOVER_FACET_KINDS[i];
        if (src.kinds[kk] === true) {
          next.kinds[kk] = true;
        }
      }
    }
    if (!hasFacetsInput && !hasKindsInput) {
      var legacyKind = typeof src.kind === "string" ? src.kind : "";
      var legacyFacet = typeof src.facet === "string" ? src.facet : "";
      if (legacyKind && legacyFacet) {
        next.facets = {};
        next.kinds = {};
        if (isDiscoverFacetKindValue(legacyKind) && isValidSlugValue(legacyFacet)) {
          next.facets[legacyKind] = legacyFacet;
        }
      } else if (legacyKind) {
        next.facets = {};
        next.kinds = {};
        if (isDiscoverFacetKindValue(legacyKind)) {
          next.kinds[legacyKind] = true;
        }
      } else if (src.kind === "" || src.kind === null) {
        next.facets = {};
        next.kinds = {};
      }
    }
    var hasFacetSlug = false;
    for (i = 0; i < DISCOVER_FACET_KINDS.length; i += 1) {
      if (next.facets[DISCOVER_FACET_KINDS[i]]) {
        hasFacetSlug = true;
      }
    }
    if (hasFacetSlug) {
      next.kinds = {};
    }
    if (typeof src.sort === "string" && src.sort !== "" && isDiscoverSortValue(src.sort)) {
      next.sort = src.sort;
    }
    if (next.sort === "relevance" && !next.q) {
      next.sort = "newest";
    }
    return next;
  }

  function legacyFieldsForCriteria(criteria) {
    var c = criteria || {};
    var kind = "";
    var i;
    if (c.facets) {
      for (i = 0; i < DISCOVER_FACET_KINDS.length; i += 1) {
        var fk = DISCOVER_FACET_KINDS[i];
        if (typeof c.facets[fk] === "string" && c.facets[fk] !== "") {
          kind = fk;
          break;
        }
      }
    }
    if (!kind && c.kinds) {
      for (i = 0; i < DISCOVER_FACET_KINDS.length; i += 1) {
        var kk = DISCOVER_FACET_KINDS[i];
        if (c.kinds[kk] === true) {
          kind = kk;
          break;
        }
      }
    }
    return {
      kind: kind,
      facet: kind && c.facets && c.facets[kind] ? c.facets[kind] : ""
    };
  }

  function readCriteria(search) {
    var params = new URLSearchParams(typeof search === "string" ? search : window.location.search);
    var q = null;
    var qRaw = params.get("q");
    if (typeof qRaw === "string") {
      var qv = qRaw.trim();
      if (qv) {
        q = qv.length > 100 ? qv.slice(0, 100) : qv;
      }
    }
    var facets = {};
    var kinds = {};
    var i;
    var hasFacet = false;
    for (i = 0; i < DISCOVER_FACET_KINDS.length; i += 1) {
      var kind = DISCOVER_FACET_KINDS[i];
      var slug = params.get(DISCOVER_FACET_PARAM[kind]);
      if (isValidSlugValue(slug)) {
        facets[kind] = slug;
        hasFacet = true;
      }
    }
    var legacyKind = params.get("kind") || "";
    var legacyFacet = params.get("facet") || "";
    if (legacyKind && isDiscoverFacetKindValue(legacyKind)) {
      if (legacyFacet && isValidSlugValue(legacyFacet)) {
        facets[legacyKind] = legacyFacet;
        hasFacet = true;
      } else if (!legacyFacet && !hasFacet) {
        kinds[legacyKind] = true;
      }
    }
    if (hasFacet) {
      kinds = {};
    }
    var sort = params.get("sort") || "newest";
    if (!isDiscoverSortValue(sort)) {
      sort = "newest";
    }
    if (sort === "relevance" && !q) {
      sort = "newest";
    }
    var cursor = params.get("cursor") || null;
    var criteria = { q: q, facets: facets, kinds: kinds, sort: sort, cursor: cursor };
    var legacy = legacyFieldsForCriteria(criteria);
    criteria.kind = legacy.kind;
    criteria.facet = legacy.facet;
    return criteria;
  }

  function writeCriteria(criteria) {
    var c = normalizeCriteria(criteria);
    var params = new URLSearchParams();
    if (c.q) {
      params.set("q", c.q);
    }
    var hasFacet = false;
    var i;
    for (i = 0; i < DISCOVER_FACET_KINDS.length; i += 1) {
      var kind = DISCOVER_FACET_KINDS[i];
      if (c.facets[kind]) {
        params.set(DISCOVER_FACET_PARAM[kind], c.facets[kind]);
        hasFacet = true;
      }
    }
    if (!hasFacet) {
      for (i = 0; i < DISCOVER_FACET_KINDS.length; i += 1) {
        var k = DISCOVER_FACET_KINDS[i];
        if (c.kinds[k] === true) {
          params.set("kind", k);
          break;
        }
      }
    }
    if (c.sort && c.sort !== "newest") {
      params.set("sort", c.sort);
    }
    return params.toString();
  }

  function criteriaHref(criteria) {
    var qs = writeCriteria(criteria);
    return qs ? "/community?" + qs : "/community";
  }

  function criteriaCursorHref(criteria, cursor) {
    var params = new URLSearchParams(writeCriteria(criteria));
    if (cursor) {
      params.set("cursor", cursor);
    }
    var qs = params.toString();
    return qs ? "/community?" + qs : "/community";
  }

  function criteriaToApiQuery(criteria, options) {
    var c = normalizeCriteria(criteria);
    var opts = options || {};
    var params = new URLSearchParams();
    if (c.q) {
      params.set("q", c.q);
    }
    var hasFacet = false;
    var i;
    for (i = 0; i < DISCOVER_FACET_KINDS.length; i += 1) {
      var kind = DISCOVER_FACET_KINDS[i];
      if (c.facets[kind]) {
        params.append("facet", kind + ":" + c.facets[kind]);
        hasFacet = true;
      }
    }
    if (!hasFacet) {
      for (i = 0; i < DISCOVER_FACET_KINDS.length; i += 1) {
        var k = DISCOVER_FACET_KINDS[i];
        if (c.kinds[k] === true) {
          params.set("kind", k);
          break;
        }
      }
    }
    params.set("sort", c.sort || "newest");
    var cursor = null;
    if (opts.cursor !== undefined) {
      cursor = opts.cursor;
    } else if (criteria && criteria.cursor) {
      cursor = criteria.cursor;
    }
    if (cursor) {
      params.set("cursor", cursor);
    }
    var limit = null;
    if (opts.limit !== undefined) {
      limit = opts.limit;
    } else if (criteria && criteria.limit !== undefined && criteria.limit !== null) {
      limit = criteria.limit;
    }
    if (limit !== null && limit > 0) {
      params.set("limit", String(limit));
    }
    return params.toString();
  }

  function sameCriteria(a, b) {
    var na = shareableCriteria(a);
    var nb = shareableCriteria(b);
    if (na.q !== nb.q || na.sort !== nb.sort) {
      return false;
    }
    var i;
    for (i = 0; i < DISCOVER_FACET_KINDS.length; i += 1) {
      var kind = DISCOVER_FACET_KINDS[i];
      if ((na.facets[kind] || "") !== (nb.facets[kind] || "")) {
        return false;
      }
    }
    for (i = 0; i < DISCOVER_FACET_KINDS.length; i += 1) {
      var k = DISCOVER_FACET_KINDS[i];
      if ((na.kinds[k] === true) !== (nb.kinds[k] === true)) {
        return false;
      }
    }
    return true;
  }
`;

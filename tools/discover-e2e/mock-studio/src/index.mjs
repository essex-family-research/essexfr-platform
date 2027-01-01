// In-memory mock editorial-studio Worker implementing the agreed Discover
// query contract (docs/discover-query-contract.md; spec
// specs/discover-query-contract, task 2.6).
//
// Deterministic contract behaviour, no database, no network:
//   GET /api/public/discover        public feed (public corpus only)
//   GET /api/discover               member feed when a cookie is present:
//                                   first page = shared item (publishedAt:
//                                   null, sharedBy) prepended to the public
//                                   page-1 items; cursor pages public-only;
//                                   without a cookie behaves like public
//   GET /api/public/facets?kind=    vocabulary-wide counts over public items
//   GET /api/public/articles        public article list (article/related pages)
//   GET /api/public/articles/:slug  public article detail
//   GET /api/public/categories|tags taxonomies (empty)
//   GET /api/discover/articles/:slug, /api/discover/media/:id, /api/public/media/:id
//
// Contract rules implemented here (mirrors the studio companion PR):
//   - repeated facet=KIND:slug (<=5, one per kind, AND), strict uppercase
//     kind + lowercase kebab slug (<=64) after decoding;
//   - legacy kind=KIND&facet=slug treated as one facet; kind=KIND alone as
//     "any value of this kind"; mixing forms / duplicate kind / malformed
//     facet / duplicate scalar q,sort,kind,cursor,limit -> 422 invalid_input;
//   - sort newest|oldest|title|relevance (relevance needs non-empty q),
//     explicit total orders with NULLS LAST and deterministic ties;
//     featured promotion only for newest;
//   - total = exact matches before limit/cursor over the visible set;
//   - first-page facets = complete vocabulary for all five kinds with
//     disjunctive counts (own kind excluded, zero counts kept, selected
//     known values kept, unknown selected slug absent), canonical kind then
//     label; omitted on cursor pages;
//   - opaque keyset-ish cursor bound to scope (public vs member session) +
//     normalised filter hash; replay under other criteria/scope -> 400
//     invalid_cursor;
//   - limit default 12, max 24; items carry featured, mediaIds,
//     readingMinutes, facets in canonical order, author, publishedAt,
//     updatedAt, sharedBy for shared items.

const FACET_KINDS = ["SURNAME", "PARISH", "RECORD_TYPE", "PERIOD", "THEME"];
const SORTS = ["newest", "oldest", "title", "relevance"];
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 24;
const MAX_FACETS = 5;
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const CURSOR_RE = /^v1\.(\d+)\.([0-9a-f]{8})$/;

/** Complete facet vocabulary per kind: slug -> display label. */
const VOCAB = {
  SURNAME: {
    wood: "Wood",
    turner: "Turner",
    harvey: "Harvey",
    mildmay: "Mildmay",
    petyt: "Petyt",
    petre: "Petre",
  },
  PARISH: {
    thorndon: "Thorndon",
    hutton: "Hutton",
    ingatestone: "Ingatestone",
    billericay: "Billericay",
    chelmsford: "Chelmsford",
    writtle: "Writtle",
  },
  RECORD_TYPE: {
    probate: "Probate",
    will: "Will",
    inventory: "Inventory",
    deed: "Deed",
    "court-roll": "Court roll",
    map: "Map",
  },
  PERIOD: {
    "1550-1600": "1550–1600",
    "1600-1650": "1600–1650",
    "1650-1700": "1650–1700",
    "1700-1800": "1700–1800",
  },
  THEME: {
    probate: "Probate",
    "land-tenure": "Land tenure",
    household: "Household",
    religion: "Religion",
    migration: "Migration",
    education: "Education",
  },
};

function mediaId(n) {
  return `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function articleId(n) {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function buildItem(n, spec) {
  const facets = [];
  for (const kind of FACET_KINDS) {
    const slug = spec.facets?.[kind];
    if (slug) {
      const label = VOCAB[kind]?.[slug];
      if (!label) throw new Error(`mock corpus: unknown ${kind} slug ${slug}`);
      facets.push({ kind, slug, label });
    }
  }
  const images = spec.images ?? 0;
  const mediaStart = spec.mediaStart ?? 0;
  const mediaIds = [];
  for (let i = 0; i < images; i += 1) mediaIds.push(mediaId(mediaStart + i));
  const item = {
    articleId: articleId(n),
    slug: spec.slug,
    title: spec.title,
    excerpt: spec.excerpt ?? null,
    coverMediaId: mediaIds[0] ?? null,
    mediaIds,
    author: {
      displayName: spec.author?.[0] ?? "Synthetic Author",
      initials: spec.author?.[1] ?? "SA",
    },
    facets,
    publishedAt: spec.publishedAt,
    updatedAt: spec.updatedAt ?? spec.publishedAt ?? "2026-12-30T10:00:00.000Z",
    featured: spec.featured === true,
  };
  if (spec.readingMinutes !== undefined) item.readingMinutes = spec.readingMinutes;
  if (spec.sharedBy) item.sharedBy = spec.sharedBy;
  return item;
}

// Deterministic 18-item public corpus. Covers: one featured item (index 1),
// non-featured items, a multi-image slideshow (3 images), a missing-metadata
// item (no PERIOD/THEME facet, no excerpt, no cover/images, no
// readingMinutes), all five facet kinds, date ties (items 15/16) for
// tie-walking, and enough items for >= 2 pages (18 with limit 12 -> 12 + 6).
// q=wood matches exactly 5 public items (1, 7, 11, 12, 13).
const PUBLIC_SPECS = [
  {
    slug: "wood-thorndon-probate-inventories",
    title: "Wood family of Thorndon: probate inventories, 1650–1700",
    excerpt:
      "Probate inventories of the Wood family of Thorndon Hall, listing household goods and land.",
    author: ["Margaret Essex", "ME"],
    facets: {
      SURNAME: "wood",
      PARISH: "thorndon",
      RECORD_TYPE: "probate",
      PERIOD: "1650-1700",
      THEME: "probate",
    },
    publishedAt: "2026-12-20T09:00:00.000Z",
    featured: true,
    images: 3,
    mediaStart: 1,
    readingMinutes: 12,
  },
  {
    slug: "turner-hutton-will-1654",
    title: "The will of John Turner of Hutton, 1654",
    excerpt: "A probate will of John Turner of Hutton with bequests to the parish poor.",
    author: ["Thomas Grey", "TG"],
    facets: {
      SURNAME: "turner",
      PARISH: "hutton",
      RECORD_TYPE: "will",
      PERIOD: "1650-1700",
      THEME: "probate",
    },
    publishedAt: "2026-12-18T10:30:00.000Z",
    images: 1,
    mediaStart: 4,
    readingMinutes: 7,
  },
  {
    slug: "harvey-ingatestone-deeds",
    title: "Harvey deeds from Ingatestone",
    excerpt: "Deeds recording land tenure held by the Harvey family in Ingatestone.",
    author: ["Anne Petyt", "AP"],
    facets: {
      SURNAME: "harvey",
      PARISH: "ingatestone",
      RECORD_TYPE: "deed",
      PERIOD: "1600-1650",
      THEME: "land-tenure",
    },
    publishedAt: "2026-12-15T14:00:00.000Z",
    images: 1,
    mediaStart: 5,
    readingMinutes: 9,
  },
  {
    slug: "mildmay-chelmsford-court-rolls",
    title: "Mildmay court rolls and the manor court",
    excerpt: "Court rolls of the manor court at Chelmsford under the Mildmay family.",
    author: ["Margaret Essex", "ME"],
    facets: {
      SURNAME: "mildmay",
      PARISH: "chelmsford",
      RECORD_TYPE: "court-roll",
      PERIOD: "1550-1600",
      THEME: "land-tenure",
    },
    publishedAt: "2026-12-12T08:15:00.000Z",
    images: 1,
    mediaStart: 6,
    readingMinutes: 5,
  },
  {
    slug: "petyt-writtle-household",
    title: "Petyt household accounts from Writtle",
    excerpt: "Household inventories and accounts of the Petyt family of Writtle.",
    author: ["Anne Petyt", "AP"],
    facets: {
      SURNAME: "petyt",
      PARISH: "writtle",
      RECORD_TYPE: "inventory",
      PERIOD: "1650-1700",
      THEME: "household",
    },
    publishedAt: "2026-12-10T11:00:00.000Z",
    images: 1,
    mediaStart: 7,
    readingMinutes: 6,
  },
  {
    slug: "petre-thorndon-religion",
    title: "Petre family and religion in Thorndon",
    excerpt: "Religion, recusancy and the Petre family in the parish of Thorndon.",
    author: ["Thomas Grey", "TG"],
    facets: {
      SURNAME: "petre",
      PARISH: "thorndon",
      RECORD_TYPE: "probate",
      PERIOD: "1700-1800",
      THEME: "religion",
    },
    publishedAt: "2026-12-08T16:45:00.000Z",
    images: 1,
    mediaStart: 8,
    readingMinutes: 8,
  },
  {
    slug: "wood-hutton-deed",
    title: "A Wood deed from Hutton",
    excerpt: "Land tenure and the Wood family: a deed from Hutton, 1562.",
    author: ["Margaret Essex", "ME"],
    facets: {
      SURNAME: "wood",
      PARISH: "hutton",
      RECORD_TYPE: "deed",
      PERIOD: "1550-1600",
      THEME: "land-tenure",
    },
    publishedAt: "2026-12-05T09:20:00.000Z",
    images: 1,
    mediaStart: 9,
    readingMinutes: 4,
  },
  {
    slug: "turner-ingatestone-migration",
    title: "Turner migration to Ingatestone",
    excerpt: "Migration of the Turner family from Hutton to Ingatestone.",
    author: ["Anne Petyt", "AP"],
    facets: {
      SURNAME: "turner",
      PARISH: "ingatestone",
      RECORD_TYPE: "map",
      PERIOD: "1700-1800",
      THEME: "migration",
    },
    publishedAt: "2026-12-01T13:10:00.000Z",
    images: 1,
    mediaStart: 10,
    readingMinutes: 3,
  },
  {
    slug: "harvey-billericay-education",
    title: "Harvey and education in Billericay",
    excerpt: "Education, schooling and the Harvey family in Billericay.",
    author: ["Thomas Grey", "TG"],
    facets: {
      SURNAME: "harvey",
      PARISH: "billericay",
      RECORD_TYPE: "will",
      PERIOD: "1700-1800",
      THEME: "education",
    },
    publishedAt: "2026-11-28T10:00:00.000Z",
    images: 1,
    mediaStart: 11,
    readingMinutes: 5,
  },
  {
    slug: "mildmay-thorndon-map",
    title: "A map of Mildmay lands in Thorndon",
    excerpt: "An estate map of Mildmay lands in Thorndon.",
    author: ["Margaret Essex", "ME"],
    facets: {
      SURNAME: "mildmay",
      PARISH: "thorndon",
      RECORD_TYPE: "map",
      PERIOD: "1600-1650",
      THEME: "land-tenure",
    },
    publishedAt: "2026-11-25T15:30:00.000Z",
    images: 1,
    mediaStart: 12,
    readingMinutes: 2,
  },
  {
    slug: "thorndon-probate-dispute",
    title: "A probate dispute over Wood property",
    excerpt: "Wood family litigation: a probate dispute over property in Thorndon.",
    author: ["Thomas Grey", "TG"],
    facets: {
      SURNAME: "petre",
      PARISH: "thorndon",
      RECORD_TYPE: "probate",
      PERIOD: "1650-1700",
      THEME: "probate",
    },
    publishedAt: "2026-11-20T09:00:00.000Z",
    images: 1,
    mediaStart: 13,
    readingMinutes: 6,
  },
  {
    slug: "hutton-wood-inventory",
    title: "Inventory of the Wood household at Hutton",
    excerpt: "Household inventory of the Wood family at Hutton.",
    author: ["Anne Petyt", "AP"],
    facets: {
      SURNAME: "wood",
      PARISH: "hutton",
      RECORD_TYPE: "inventory",
      PERIOD: "1650-1700",
      THEME: "household",
    },
    publishedAt: "2026-11-15T12:00:00.000Z",
    images: 1,
    mediaStart: 14,
    readingMinutes: 5,
  },
  {
    slug: "billericay-wood-education",
    title: "Wood scholarships in Billericay",
    excerpt: "Education and the Wood family: scholarships in Billericay.",
    author: ["Margaret Essex", "ME"],
    facets: {
      SURNAME: "wood",
      PARISH: "billericay",
      RECORD_TYPE: "deed",
      PERIOD: "1700-1800",
      THEME: "education",
    },
    publishedAt: "2026-11-10T10:00:00.000Z",
    images: 1,
    mediaStart: 15,
    readingMinutes: 4,
  },
  {
    slug: "chelmsford-turner-migration",
    title: "Turner migration to Chelmsford",
    excerpt: "Migration of the Turner family to Chelmsford.",
    author: ["Thomas Grey", "TG"],
    facets: {
      SURNAME: "turner",
      PARISH: "chelmsford",
      RECORD_TYPE: "will",
      PERIOD: "1700-1800",
      THEME: "migration",
    },
    publishedAt: "2026-11-05T14:00:00.000Z",
    images: 1,
    mediaStart: 16,
    readingMinutes: 3,
  },
  {
    slug: "petyt-ingatestone-religion",
    title: "Petyt and religion in Ingatestone",
    excerpt: "Religion and the Petyt family in Ingatestone.",
    author: ["Anne Petyt", "AP"],
    facets: {
      SURNAME: "petyt",
      PARISH: "ingatestone",
      RECORD_TYPE: "inventory",
      PERIOD: "1600-1650",
      THEME: "religion",
    },
    publishedAt: "2026-10-30T09:45:00.000Z",
    images: 1,
    mediaStart: 17,
    readingMinutes: 5,
  },
  {
    slug: "harvey-chelmsford-probate",
    title: "Harvey probate at Chelmsford",
    excerpt: "Probate records of the Harvey family at Chelmsford.",
    author: ["Margaret Essex", "ME"],
    facets: {
      SURNAME: "harvey",
      PARISH: "chelmsford",
      RECORD_TYPE: "probate",
      PERIOD: "1650-1700",
      THEME: "probate",
    },
    publishedAt: "2026-10-30T09:45:00.000Z",
    images: 1,
    mediaStart: 18,
    readingMinutes: 4,
  },
  {
    slug: "petre-writtle-court-roll",
    title: "Petre court roll of Writtle",
    excerpt: "Court roll of the manor of Writtle under the Petre family.",
    author: ["Thomas Grey", "TG"],
    facets: {
      SURNAME: "petre",
      PARISH: "writtle",
      RECORD_TYPE: "court-roll",
      PERIOD: "1550-1600",
      THEME: "land-tenure",
    },
    publishedAt: "2026-10-20T08:00:00.000Z",
    images: 1,
    mediaStart: 19,
    readingMinutes: 3,
  },
  {
    // Missing-metadata item: no PERIOD/THEME facet, no excerpt, no
    // cover/images, no readingMinutes.
    slug: "mildmay-billericay-fragment",
    title: "A Mildmay fragment from Billericay",
    excerpt: null,
    author: ["Anne Petyt", "AP"],
    facets: {
      SURNAME: "mildmay",
      PARISH: "billericay",
      RECORD_TYPE: "map",
    },
    publishedAt: "2026-10-01T07:00:00.000Z",
    images: 0,
  },
];

// Member-only shared post (only on /api/discover with a cookie): null
// publishedAt, sharedBy label, featured false.
const SHARED_SPEC = {
  slug: "shared-wood-notebook",
  title: "Shared notebook on Wood family research",
  excerpt: "A member-shared notebook of Wood family notes and queries.",
  author: ["Eleanor Rigby", "ER"],
  facets: {
    SURNAME: "wood",
    PARISH: "hutton",
    RECORD_TYPE: "inventory",
    PERIOD: "1650-1700",
    THEME: "household",
  },
  publishedAt: null,
  updatedAt: "2026-12-30T10:00:00.000Z",
  images: 1,
  mediaStart: 21,
  readingMinutes: 3,
  sharedBy: { displayName: "Eleanor Rigby", initials: "ER" },
};

const PUBLIC_ITEMS = PUBLIC_SPECS.map((spec, i) => buildItem(i + 1, spec));
const SHARED_ITEM = buildItem(19, SHARED_SPEC);

// ---------------------------------------------------------------------------
// Small deterministic helpers (no crypto / no state across requests)
// ---------------------------------------------------------------------------

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "x-mock-studio": "1", ...extra },
  });
}

function error(status, code, message) {
  return json({ error: { code, message } }, status);
}

function cmpStr(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function byArticleIdAsc(a, b) {
  return cmpStr(a.articleId, b.articleId);
}

function byArticleIdDesc(a, b) {
  return cmpStr(b.articleId, a.articleId);
}

function cmpDateAscNullsLast(a, b) {
  const ad = a.publishedAt;
  const bd = b.publishedAt;
  if (ad === null && bd === null) return 0;
  if (ad === null) return 1;
  if (bd === null) return -1;
  return cmpStr(ad, bd);
}

function cmpDateDescNullsLast(a, b) {
  const ad = a.publishedAt;
  const bd = b.publishedAt;
  if (ad === null && bd === null) return 0;
  if (ad === null) return 1;
  if (bd === null) return -1;
  return cmpStr(bd, ad);
}

function matchesQ(item, qLower) {
  if (!qLower) return true;
  const haystack = [
    item.title,
    item.excerpt ?? "",
    item.author.displayName,
    ...item.facets.flatMap((f) => [f.label, f.slug]),
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(qLower);
}

function matchesFacet(item, kind, slug) {
  return item.facets.some((f) => f.kind === kind && f.slug === slug);
}

function matchesOtherFacets(item, selected, ignoreKind) {
  for (const [kind, slug] of Object.entries(selected)) {
    if (kind === ignoreKind) continue;
    if (!matchesFacet(item, kind, slug)) return false;
  }
  return true;
}

function matchesKindOnly(item, kindOnly, ignoreKind) {
  if (!kindOnly || kindOnly === ignoreKind) return true;
  return item.facets.some((f) => f.kind === kindOnly);
}

function relevanceRank(item, qLower) {
  if (!qLower) return 0;
  const terms = qLower.split(/\s+/).filter(Boolean);
  const title = item.title.toLowerCase();
  const excerpt = (item.excerpt ?? "").toLowerCase();
  const meta = [item.author.displayName, ...item.facets.flatMap((f) => [f.label, f.slug])]
    .join(" ")
    .toLowerCase();
  let rank = 0;
  for (const term of terms) {
    if (title.includes(term)) rank += 3;
    if (excerpt.includes(term)) rank += 2;
    if (meta.includes(term)) rank += 1;
  }
  return rank;
}

function sortItems(items, sort, qLower) {
  const list = [...items];
  if (sort === "oldest") {
    list.sort((a, b) => cmpDateAscNullsLast(a, b) || byArticleIdAsc(a, b));
  } else if (sort === "title") {
    list.sort(
      (a, b) => cmpStr(a.title.toLowerCase(), b.title.toLowerCase()) || byArticleIdAsc(a, b),
    );
  } else if (sort === "relevance") {
    list.sort(
      (a, b) =>
        relevanceRank(b, qLower) - relevanceRank(a, qLower) ||
        cmpDateDescNullsLast(a, b) ||
        byArticleIdDesc(a, b),
    );
  } else {
    list.sort(
      (a, b) =>
        (b.featured ? 1 : 0) - (a.featured ? 1 : 0) ||
        cmpDateDescNullsLast(a, b) ||
        byArticleIdDesc(a, b),
    );
  }
  return list;
}

function canonicalFacetKey(selected) {
  return FACET_KINDS.filter((kind) => selected[kind])
    .map((kind) => `${kind}:${selected[kind]}`)
    .join(",");
}

function filterKey(q, selected, kindOnly, sort) {
  return `q=${q ?? ""}|facets=${canonicalFacetKey(selected)}|kindOnly=${kindOnly ?? ""}|sort=${sort}`;
}

function makeCursor(offset, scopeKey, fkey) {
  return `v1.${offset}.${fnv1a(`${scopeKey}|${fkey}`)}`;
}

function parseCursor(raw, scopeKey, fkey) {
  const match = CURSOR_RE.exec(raw);
  if (!match) return null;
  const offset = Number(match[1]);
  if (!Number.isSafeInteger(offset) || offset < 0) return null;
  if (match[2] !== fnv1a(`${scopeKey}|${fkey}`)) return null;
  return offset;
}

/**
 * Parse + validate discover query params. Returns
 * `{ ok: true, q, selected, kindOnly, sort, limit, cursorOffset, firstPage }`
 * or `{ ok: false, response }` (400 invalid_cursor / 422 invalid_input).
 */
function parseDiscoverParams(searchParams, scopeKey) {
  // Duplicate scalar parameters are rejected explicitly (q, sort, kind,
  // cursor, limit). `facet` is the only repeatable parameter.
  for (const name of ["q", "sort", "kind", "cursor", "limit"]) {
    if (searchParams.getAll(name).length > 1) {
      return { ok: false, response: error(422, "invalid_input", `Duplicate ${name} parameter.`) };
    }
  }

  const sortRaw = searchParams.get("sort");
  const sort = sortRaw === null || sortRaw === "" ? "newest" : sortRaw;
  if (!SORTS.includes(sort)) {
    return { ok: false, response: error(422, "invalid_input", "Unsupported sort.") };
  }

  const qRaw = searchParams.get("q");
  const qTrim = (qRaw ?? "").trim();
  const q = qTrim === "" ? null : qTrim;

  const kindRaw = searchParams.get("kind");
  const facetRaw = searchParams.getAll("facet");
  const selected = {};
  let kindOnly = null;

  const bad = (message) => ({ ok: false, response: error(422, "invalid_input", message) });

  if (facetRaw.length > 0) {
    if (kindRaw !== null) {
      // Legacy kind+facet pair is allowed only as exactly one colon-less
      // facet value; any multi-facet list, colon value, or extra facet while
      // `kind` is present mixes forms -> 422.
      if (kindRaw === "" || facetRaw.length !== 1 || facetRaw[0].includes(":")) {
        return bad("Do not mix kind with a repeated facet list.");
      }
      if (!FACET_KINDS.includes(kindRaw)) return bad("Unknown facet kind.");
      const slug = facetRaw[0];
      if (slug.length === 0 || slug.length > 64 || !SLUG_RE.test(slug)) {
        return bad("Invalid facet slug.");
      }
      selected[kindRaw] = slug;
    } else {
      if (facetRaw.length > MAX_FACETS) return bad("Too many facets.");
      for (const value of facetRaw) {
        const colon = value.indexOf(":");
        if (colon <= 0 || colon !== value.lastIndexOf(":")) {
          return bad("Malformed facet value.");
        }
        const kind = value.slice(0, colon);
        const slug = value.slice(colon + 1);
        if (!FACET_KINDS.includes(kind)) return bad("Unknown facet kind.");
        if (slug.length === 0 || slug.length > 64 || !SLUG_RE.test(slug)) {
          return bad("Invalid facet slug.");
        }
        if (selected[kind] !== undefined) return bad("Duplicate facet kind.");
        selected[kind] = slug;
      }
    }
  } else if (kindRaw !== null) {
    if (!FACET_KINDS.includes(kindRaw)) return bad("Unknown facet kind.");
    kindOnly = kindRaw;
  }

  if (sort === "relevance" && q === null) {
    return bad("Relevance sort requires a non-empty q.");
  }

  let limit = DEFAULT_LIMIT;
  const limitRaw = searchParams.get("limit");
  if (limitRaw !== null) {
    if (!/^\d+$/.test(limitRaw)) return bad("Invalid limit.");
    const parsed = Number(limitRaw);
    if (!Number.isSafeInteger(parsed) || parsed < 1) return bad("Invalid limit.");
    limit = Math.min(parsed, MAX_LIMIT);
  }

  const fkey = filterKey(q, selected, kindOnly, sort);
  let cursorOffset = null;
  const cursorRaw = searchParams.get("cursor");
  if (cursorRaw !== null) {
    const offset = parseCursor(cursorRaw, scopeKey, fkey);
    if (offset === null) {
      return { ok: false, response: error(400, "invalid_cursor", "Invalid cursor.") };
    }
    cursorOffset = offset;
  }

  return {
    ok: true,
    q,
    selected,
    kindOnly,
    sort,
    limit,
    cursorOffset,
    firstPage: cursorOffset === null,
    fkey,
  };
}

function sortFacetEntries(entries) {
  const kindIndex = (kind) => FACET_KINDS.indexOf(kind);
  return entries.sort(
    (a, b) =>
      kindIndex(a.kind) - kindIndex(b.kind) ||
      cmpStr(a.label.toLowerCase(), b.label.toLowerCase()) ||
      cmpStr(a.label, b.label) ||
      cmpStr(a.slug, b.slug),
  );
}

/** Complete visible vocabulary with disjunctive counts (own kind excluded). */
function computeFacets(visibleItems, qLower, selected, kindOnly) {
  const entries = [];
  for (const kind of FACET_KINDS) {
    const base = visibleItems.filter(
      (item) =>
        matchesQ(item, qLower) &&
        matchesOtherFacets(item, selected, kind) &&
        matchesKindOnly(item, kindOnly, kind),
    );
    for (const [slug, label] of Object.entries(VOCAB[kind])) {
      const count = base.filter((item) => matchesFacet(item, kind, slug)).length;
      entries.push({ kind, slug, label, count });
    }
  }
  return sortFacetEntries(entries);
}

function handleDiscover(searchParams, memberCookie) {
  const member = typeof memberCookie === "string" && memberCookie !== "";
  // Public endpoint binds the public scope; member endpoint binds the
  // session's cookie hash so member A's cursor never works for member B, and
  // public/member cursors are never interchangeable.
  const scopeKey = member ? `member:${fnv1a(memberCookie)}` : "public";
  const visible = member ? [...PUBLIC_ITEMS, SHARED_ITEM] : PUBLIC_ITEMS;

  const parsed = parseDiscoverParams(searchParams, scopeKey);
  if (!parsed.ok) return parsed.response;
  const { q, selected, kindOnly, sort, limit, cursorOffset, firstPage } = parsed;
  const qLower = q ? q.toLowerCase() : "";

  const matchesCriteria = (item) =>
    matchesQ(item, qLower) &&
    matchesOtherFacets(item, selected, null) &&
    matchesKindOnly(item, kindOnly, null);
  // Public sort applies to the public portion. Member shared-with-me items
  // (publishedAt null) are NOT sorted among public items by NULLS LAST: per
  // SYNC-R2 they are prepended to the uncursored first page before the
  // public page-1 items, and never appear on cursor pages. Ordering among
  // shared items is stable by updatedAt DESC, slug ASC.
  const publicSorted = sortItems(PUBLIC_ITEMS.filter(matchesCriteria), sort, qLower);
  const sharedSorted = member
    ? [SHARED_ITEM].filter(matchesCriteria).sort(
        (a, b) => cmpStr(String(b.updatedAt ?? ""), String(a.updatedAt ?? "")) || cmpStr(a.slug, b.slug),
      )
    : [];
  const total = publicSorted.length + sharedSorted.length;
  const offset = cursorOffset ?? 0;
  const page = firstPage
    ? [...sharedSorted, ...publicSorted.slice(0, limit)]
    : publicSorted.slice(offset, offset + limit);
  const nextOffset = firstPage ? limit : offset + limit;
  const nextCursor =
    nextOffset < publicSorted.length ? makeCursor(nextOffset, scopeKey, parsed.fkey) : null;

  const body = { items: page, nextCursor, total };
  if (firstPage) {
    body.facets = computeFacets(visible, qLower, selected, kindOnly);
  }
  return json(body, 200);
}

function handlePublicFacets(searchParams) {
  const kinds = searchParams.getAll("kind");
  if (kinds.length > 1) return error(422, "invalid_input", "Duplicate kind parameter.");
  const kind = kinds[0];
  if (kind === undefined || !FACET_KINDS.includes(kind)) {
    return error(422, "invalid_input", "Unknown facet kind.");
  }
  // Vocabulary-wide counts over public articles only, exactly as before.
  const facets = Object.entries(VOCAB[kind])
    .map(([slug, label]) => ({
      kind,
      slug,
      label,
      count: PUBLIC_ITEMS.filter((item) => matchesFacet(item, kind, slug)).length,
    }))
    .sort(
      (a, b) =>
        cmpStr(a.label.toLowerCase(), b.label.toLowerCase()) || cmpStr(a.slug, b.slug),
    );
  return json({ data: { facets } }, 200);
}

function articleBodyMarkdown(item) {
  const lines = [`# ${item.title}`, ""];
  if (item.excerpt) lines.push(item.excerpt, "");
  lines.push(
    "This is a synthetic mock-studio article used by the Discover end-to-end suite.",
    "",
    `Facets: ${item.facets.map((f) => `${f.kind}: ${f.label}`).join("; ") || "none"}.`,
  );
  return lines.join("\n");
}

function articleDetail(item) {
  return {
    article: {
      articleId: item.articleId,
      slug: item.slug,
      title: item.title,
      excerpt: item.excerpt,
      seoDescription: item.excerpt ?? undefined,
      bodyMarkdown: articleBodyMarkdown(item),
      authorDisplayName: item.author.displayName,
      revisionId: `rev-${item.articleId}`,
      coverMediaId: item.coverMediaId,
      coverAlt: item.coverMediaId ? item.title : null,
      coverWidth: item.coverMediaId ? 1600 : null,
      coverHeight: item.coverMediaId ? 900 : null,
      publishedAt: item.publishedAt,
      updatedAt: item.updatedAt,
      version: 1,
      visibility: "PUBLIC",
    },
    citations: [],
    categories: [],
    tags: [],
  };
}

function articleSummary(item) {
  return {
    articleId: item.articleId,
    slug: item.slug,
    title: item.title,
    excerpt: item.excerpt,
    authorDisplayName: item.author.displayName,
    publishedAt: item.publishedAt,
    updatedAt: item.updatedAt,
    version: 1,
    categories: [],
    tags: [],
  };
}

function handleArticlesList(searchParams) {
  const qRaw = (searchParams.get("q") ?? "").trim();
  const qLower = qRaw.toLowerCase();
  let items = PUBLIC_ITEMS.filter((item) => matchesQ(item, qLower));
  items = sortItems(items, "newest", qLower);
  const limitRaw = Number(searchParams.get("limit") ?? "10");
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(Math.floor(limitRaw), 24) : 10;
  const pageRaw = Number(searchParams.get("page") ?? "1");
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  return json(
    {
      data: {
        articles: items.slice(start, start + limit).map(articleSummary),
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
        filters: { category: searchParams.get("category"), tag: searchParams.get("tag"), q: qRaw || null },
      },
    },
    200,
  );
}

const MOCK_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900"><rect width="1600" height="900" fill="#f5f5f7"/><text x="800" y="460" font-family="Georgia,serif" font-size="48" text-anchor="middle" fill="#1d1d1f">Mock studio media</text></svg>';

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method !== "GET") {
      return error(405, "method_not_allowed", "Method not allowed.");
    }
    const path = url.pathname;
    const cookie = request.headers.get("cookie") ?? "";

    if (path === "/health") return json({ status: "ok", service: "mock-studio" }, 200);

    if (path === "/api/public/discover") {
      // Public endpoint: never reads a cookie, public corpus only.
      return handleDiscover(url.searchParams, "");
    }
    if (path === "/api/discover") {
      // Member endpoint: with a session cookie the visible set adds the
      // shared post (null publishedAt + sharedBy); without a cookie it is
      // byte-identical to the public feed (the platform proxy rewrites
      // cookie-less /api/discover to /api/public/discover anyway).
      return handleDiscover(url.searchParams, cookie);
    }
    if (path === "/api/public/facets") return handlePublicFacets(url.searchParams);

    if (path === "/api/public/articles") return handleArticlesList(url.searchParams);
    if (path.startsWith("/api/public/articles/")) {
      const slug = decodeURIComponent(path.slice("/api/public/articles/".length));
      const item = PUBLIC_ITEMS.find((entry) => entry.slug === slug);
      if (!item) return error(404, "not_found", "Article not found.");
      return json({ data: articleDetail(item) }, 200);
    }
    if (path === "/api/public/categories") return json({ data: { categories: [] } }, 200);
    if (path === "/api/public/tags") return json({ data: { tags: [] } }, 200);

    // Session-scoped member sub-paths proxied by the platform: article detail
    // (shared item visible only with a cookie) and media bytes.
    if (path.startsWith("/api/discover/articles/")) {
      const slug = decodeURIComponent(path.slice("/api/discover/articles/".length));
      const item = PUBLIC_ITEMS.find((entry) => entry.slug === slug);
      if (item) return json({ data: articleDetail(item) }, 200);
      if (cookie !== "" && slug === SHARED_ITEM.slug) {
        const shared = articleDetail(SHARED_ITEM);
        shared.article.visibility = "PRIVATE";
        return json({ data: shared }, 200);
      }
      return error(404, "not_found", "Article not found.");
    }
    if (path.startsWith("/api/discover/media/") || path.startsWith("/api/public/media/")) {
      return new Response(MOCK_SVG, {
        status: 200,
        headers: { "content-type": "image/svg+xml", "x-mock-studio": "1" },
      });
    }

    return error(404, "not_found", "Not found.");
  },
};

// Canonical /community criteria codec (task 1.5; design D1; specs DX-1/DX-2,
// DQC-1/DQC-2). The ONE server-side parser/validator for the human-facing
// Discover URL and the canonical URL builder used by the route, the SSR
// composition and the legacy 301 redirect.
//
// Canonical query parameters (all optional, at most one value each):
//   q, surname, parish, record_type, period, theme, kind (kind-only), sort
//   and cursor (no-JS pagination only, always last).
// Fixed emission order: q, surname, parish, record_type, period, theme, kind,
// sort (omitted when newest), then cursor only when present.
//
// Legacy GET/HEAD `?kind=KIND&facet=slug` is answered with a 301 to the
// canonical URL (mapped to the single canonical facet parameter). `kind`
// alone stays canonical (200). Mixing a kind-only `kind` with canonical slug
// parameters answers 422; a legacy kind+facet pair combined with other
// canonical slug parameters is redirected (except the same kind twice, which
// is invalid).

import {
  FACET_KINDS,
  FACET_KIND_BY_PARAM,
  FACET_PARAM,
  SUPPORTED_SORTS,
  canonicalFacetList,
  firstKindOnly,
  isDiscoverSort,
  isFacetKind,
  type DiscoverCriteria,
  type DiscoverSort,
  type FacetKind,
} from "../discovery/contract";

export const COMMUNITY_PATH = "/community";

/** Lowercase kebab-case facet slug (checked after percent-decoding). */
export const FACET_SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Control and bidi formatting characters rejected in `q` (design §3.1). */
export const Q_UNSAFE_RE = /[\u0000-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/;

export const QUERY_MAX_LENGTH = 100;
export const FACET_SLUG_MAX_LENGTH = 64;

/** Outcome of parsing `/community` query criteria. */
export type CommunityCriteriaResult =
  | { status: "ok"; criteria: DiscoverCriteria; canonicalPath: string }
  | { status: "redirect"; criteria: DiscoverCriteria; location: string }
  | { status: "invalid"; reason: string };

function invalid(reason: string): CommunityCriteriaResult {
  return { status: "invalid", reason };
}

/** True when `value` is a valid decoded facet slug (kebab-case, ≤ 64). */
export function isValidFacetSlug(value: string): boolean {
  return value.length > 0 && value.length <= FACET_SLUG_MAX_LENGTH && FACET_SLUG_RE.test(value);
}

/**
 * Canonical shareable `/community` path for normalized criteria, in the fixed
 * parameter order (q, surname, parish, record_type, period, theme, kind, sort,
 * cursor). Default `sort=newest` is omitted; a cursor is appended only when
 * requested (no-JS links / legacy redirect preservation), never for the
 * shareable URL while JS runs.
 */
export function canonicalCommunityUrl(
  criteria: DiscoverCriteria,
  options: { cursor?: string | null; absoluteOrigin?: string } = {},
): string {
  const params = new URLSearchParams();
  const q = typeof criteria.q === "string" ? criteria.q.trim() : "";
  if (q !== "") params.set("q", q);

  const facets = criteria.facets ?? {};
  const list = canonicalFacetList(facets);
  if (list.length > 0) {
    for (const { kind, slug } of list) {
      params.set(FACET_PARAM[kind], slug);
    }
  } else {
    const kindOnly = firstKindOnly(criteria.kinds);
    if (kindOnly) params.set("kind", kindOnly);
  }

  const sort: DiscoverSort = isDiscoverSort(criteria.sort) ? criteria.sort : "newest";
  if (sort !== "newest") params.set("sort", sort);

  const cursor =
    options.cursor !== undefined ? options.cursor : criteria.cursor ? criteria.cursor : null;
  if (cursor) params.set("cursor", cursor);

  const qs = params.toString();
  const path = qs ? `${COMMUNITY_PATH}?${qs}` : COMMUNITY_PATH;
  return options.absoluteOrigin ? `${options.absoluteOrigin}${path}` : path;
}

/** Query string only (no path, no leading "?") for canonical criteria. */
export function canonicalCommunityQuery(
  criteria: DiscoverCriteria,
  options: { cursor?: string | null } = {},
): string {
  const url = canonicalCommunityUrl(criteria, options);
  const index = url.indexOf("?");
  return index === -1 ? "" : url.slice(index + 1);
}

function readCanonicalSlugs(
  params: URLSearchParams,
): { ok: true; facets: Partial<Record<FacetKind, string>> } | { ok: false; reason: string } {
  const facets: Partial<Record<FacetKind, string>> = {};
  for (const kind of FACET_KINDS) {
    const name = FACET_PARAM[kind];
    const values = params.getAll(name);
    if (values.length > 1) return { ok: false, reason: "duplicate_facet_param" };
    if (values.length === 1 && values[0] !== "") {
      const slug = values[0];
      if (!isValidFacetSlug(slug)) return { ok: false, reason: "invalid_slug" };
      facets[kind] = slug;
    }
  }
  return { ok: true, facets };
}

/**
 * Parse and validate `/community` query criteria (design D1, DX-2, DQC-1/2).
 *
 * - `q` is trimmed; whitespace-only is omitted; > 100 chars or control/bidi
 *   characters is invalid.
 * - Duplicate scalar `q`/`sort` (and duplicate `kind`/facet/cursor) are invalid.
 * - `sort` defaults to `newest`; unknown names invalid; `relevance` requires a
 *   non-empty trimmed `q`.
 * - Canonical slug parameters are decoded once by URLSearchParams, then
 *   validated as lowercase kebab-case ≤ 64; unknown but well-formed slugs are
 *   valid (the API answers 200 empty).
 * - Legacy `kind`+`facet` (both non-empty) validates the pair and returns
 *   `status: "redirect"` with the canonical `Location`, preserving q, other
 *   canonical criteria, sort and cursor. `kind` alone stays canonical (`ok`).
 * - Kind-only `kind` mixed with canonical slug parameters is invalid (422).
 * - Unknown parameters are ignored.
 */
export function readCommunityCriteria(input: URLSearchParams | string): CommunityCriteriaResult {
  const params =
    typeof input === "string"
      ? new URLSearchParams(input.startsWith("?") ? input.slice(1) : input)
      : input;

  // --- q ---------------------------------------------------------------
  const qValues = params.getAll("q");
  if (qValues.length > 1) return invalid("duplicate_q");
  let q: string | null = null;
  if (qValues.length === 1) {
    const trimmed = qValues[0].trim();
    if (trimmed.length > QUERY_MAX_LENGTH) return invalid("q_too_long");
    if (Q_UNSAFE_RE.test(trimmed)) return invalid("q_unsafe");
    if (trimmed !== "") q = trimmed;
  }

  // --- sort ------------------------------------------------------------
  const sortValues = params.getAll("sort");
  if (sortValues.length > 1) return invalid("duplicate_sort");
  let sort: DiscoverSort = "newest";
  if (sortValues.length === 1 && sortValues[0] !== "") {
    if (!isDiscoverSort(sortValues[0])) return invalid("invalid_sort");
    sort = sortValues[0];
  }
  if (sort === "relevance" && q === null) return invalid("relevance_requires_q");

  // --- kind (legacy pair kind or kind-only) ----------------------------
  const kindValues = params.getAll("kind");
  if (kindValues.length > 1) return invalid("duplicate_kind");
  const kindRaw = kindValues.length === 1 ? kindValues[0] : "";
  let kind: FacetKind | null = null;
  if (kindRaw !== "") {
    if (!isFacetKind(kindRaw)) return invalid("invalid_kind");
    kind = kindRaw;
  }

  // --- legacy facet parameter -----------------------------------------
  const facetValues = params.getAll("facet");
  if (facetValues.length > 1) return invalid("duplicate_facet");
  const facetRaw = facetValues.length === 1 ? facetValues[0] : "";
  let legacyFacet: string | null = null;
  if (facetRaw !== "") {
    if (kind === null) return invalid("facet_without_kind");
    if (!isValidFacetSlug(facetRaw)) return invalid("invalid_slug");
    legacyFacet = facetRaw;
  }

  // --- canonical facet slugs ------------------------------------------
  const canonical = readCanonicalSlugs(params);
  if (!canonical.ok) return invalid(canonical.reason);
  const facets = canonical.facets;
  const facetCount = canonicalFacetList(facets).length;

  let kindOnly: FacetKind | null = null;
  if (legacyFacet !== null && kind !== null) {
    // Legacy kind+facet → canonical single facet redirect. Preserve other
    // canonical slug parameters; the same kind twice is a conflict.
    if (facets[kind] !== undefined) return invalid("duplicate_facet_kind");
    facets[kind] = legacyFacet;
  } else {
    if (kind !== null) {
      if (facetCount > 0) return invalid("mixed_kind_slug");
      kindOnly = kind;
    }
  }

  // --- cursor ----------------------------------------------------------
  const cursorValues = params.getAll("cursor");
  if (cursorValues.length > 1) return invalid("duplicate_cursor");
  const cursor =
    cursorValues.length === 1 && cursorValues[0] !== "" ? cursorValues[0] : null;

  const criteria: DiscoverCriteria = {
    q,
    facets,
    kinds: kindOnly ? { [kindOnly]: true } : {},
    sort,
  };
  if (cursor !== null) criteria.cursor = cursor;

  if (legacyFacet !== null) {
    return {
      status: "redirect",
      criteria,
      location: canonicalCommunityUrl(criteria, { cursor }),
    };
  }
  return {
    status: "ok",
    criteria,
    canonicalPath: canonicalCommunityUrl(criteria, { cursor: null }),
  };
}

/**
 * Legacy 301 helper: returns the canonical `Location` when the query carries
 * a legacy `kind`+`facet` pair, otherwise null (kind-only stays 200; invalid
 * input is reported by `readCommunityCriteria` as `invalid`, never redirected).
 */
export function legacyCommunityRedirect(input: URLSearchParams | string): string | null {
  const parsed = readCommunityCriteria(input);
  return parsed.status === "redirect" ? parsed.location : null;
}

/** Reverse lookup helper re-exported for callers building facet links. */
export function facetKindForParam(param: string): FacetKind | null {
  return FACET_KIND_BY_PARAM[param] ?? null;
}

/** All supported sort values in contract order (re-exported for convenience). */
export { SUPPORTED_SORTS };

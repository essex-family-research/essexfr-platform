// FROZEN proxy allowlist/validation helper (task 0.4; spec DQC-8).
//
// Consumed by src/app.ts (owned by Agent 1) for GET|HEAD
//   /api/discover, /api/public/discover, /api/public/facets
// before the platform forwards the query string to the editorial-studio
// Service Binding. Pure and dependency-free so it can be unit-tested without
// the Worker.
//
// Rules (docs/discover-query-contract.md §Proxy):
//   - `/api/discover` and `/api/public/discover` allow `q`, repeated `facet`,
//     `kind`, `sort`, `cursor`, `limit`; any other parameter is dropped.
//   - `/api/public/facets` allows `kind` only.
//   - Repeated scalar parameters are PRESERVED in order so the backend can
//     reject duplicate `q`/`sort` (etc.) with its own 422 `invalid_input`,
//     and repeated `facet` values are preserved in request order so the
//     backend can reject malformed/duplicate-kind lists with 422.
//   - A value longer than 1024 characters answers 400 `invalid_cursor` for
//     `cursor`, otherwise 422 `invalid_input` (same as the previous inline
//     proxy handling).
//   - Any other path yields an empty parameter set (the route only calls this
//     for the three discovery paths; an unknown path forwards no parameters).

export type DiscoverProxyFilter =
  | { ok: true; params: URLSearchParams }
  | { ok: false; status: 400 | 422; code: "invalid_cursor" | "invalid_input" };

/** Maximum accepted length of any single forwarded parameter value. */
export const DISCOVER_PROXY_MAX_VALUE_LENGTH = 1024;

/**
 * Path -> allowlisted query parameter names, in forwarding order.
 * `facet` is the only repeatable parameter (multi-facet AND, one per kind).
 */
export const DISCOVER_PROXY_ALLOWLIST: Readonly<Record<string, readonly string[]>> = {
  "/api/discover": ["q", "facet", "kind", "sort", "cursor", "limit"],
  "/api/public/discover": ["q", "facet", "kind", "sort", "cursor", "limit"],
  "/api/public/facets": ["kind"],
};

/** Parameters that may repeat (forwarded via getAll). All others are scalar. */
const REPEATABLE_PARAMS: ReadonlySet<string> = new Set(["facet"]);

export function filterDiscoverProxyParams(
  pathname: string,
  search: URLSearchParams,
): DiscoverProxyFilter {
  const allowlist = DISCOVER_PROXY_ALLOWLIST[pathname];
  if (!allowlist) return { ok: true, params: new URLSearchParams() };

  const params = new URLSearchParams();
  for (const name of allowlist) {
    const values = search.getAll(name);
    for (const value of values) {
      if (value.length > DISCOVER_PROXY_MAX_VALUE_LENGTH) {
        return name === "cursor"
          ? { ok: false, status: 400, code: "invalid_cursor" }
          : { ok: false, status: 422, code: "invalid_input" };
      }
      if (REPEATABLE_PARAMS.has(name)) {
        // Preserve every repeated facet value in order, including an empty
        // value: the backend answers 422 invalid_input for a malformed list.
        params.append(name, value);
      } else {
        // Scalar parameters: drop empty values (an empty search box), but
        // keep duplicate non-empty values so the backend rejects them with
        // 422 instead of the proxy silently picking one.
        if (value === "") continue;
        params.append(name, value);
      }
    }
  }
  return { ok: true, params };
}

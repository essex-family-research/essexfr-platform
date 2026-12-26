// Worker environment bindings/secrets for essexfr-platform (names only; values
// are supplied via Worker secrets / service bindings, never committed/logged).

export interface Env {
  /** Service Binding to the editorial-studio preview Worker (auth + wall API). */
  EDITORIAL_STUDIO?: Fetcher;
  /** Shared secret added to every backend call; never forwarded from clients. */
  INTERNAL_BINDING_SECRET?: string;
  /**
   * V50-01 shell rollback flag (plain var, never a secret). Preview config sets
   * "on". Only "off", "false" or "0" (trimmed, case-insensitive) disables the
   * v50 shell; unset or anything else renders the v50 shell (see shellEnabled).
   */
  V50_SHELL?: string;
  /**
   * V50-02 discovery rollback flag (plain var, never a secret). Preview config
   * sets "on". Only "off", "false" or "0" (trimmed, case-insensitive) disables
   * the /community Discover feed and the public discovery proxies; unset or
   * anything else enables them (see discoveryEnabled).
   */
  V50_DISCOVERY?: string;
}

/**
 * V50-02 discovery rollback flag (design §4.1): same parse as shellEnabled —
 * false only for trimmed/lowercased "off" | "false" | "0"; unset/other = on.
 * With discovery off, /community serves the V50-01 hero/live-links view and
 * /api/public/{discover,facets} answer the Phase 1 JSON 404.
 */
export function discoveryEnabled(env: Env | undefined): boolean {
  if (env == null) return true;
  const raw = env.V50_DISCOVERY;
  if (typeof raw !== "string") return true;
  const flag = raw.trim().toLowerCase();
  return flag !== "off" && flag !== "false" && flag !== "0";
}

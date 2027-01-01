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
  /**
   * V50-04 Write/Editor flag (write-editor-v3): plain Worker var, never a
   * secret. Only the exact value "on" (trimmed, case-insensitive) enables the
   * /editor/* page and the /api/editor/* proxy; unset or anything else makes
   * both answer the Phase 1 JSON 404 (rollback = "off", no route/domain
   * change; legacy/Discover CSP stays byte-identical).
   */
  V50_EDITOR?: string;
  /**
   * Wills companion gate (collections contract docs/wills-identity-contract.md):
   * plain Worker var, never a secret. Only the exact value "on" (trimmed,
   * case-insensitive) enables the same-host /wills/ + /api/wills/* proxy and
   * the /wills/-only sign-in returnTo; unset or anything else (preview ships
   * "on" since Michael enabled it 2026-12-30; rollback = "off") leaves those
   * paths on the Phase 1 JSON 404 and sign-in unchanged.
   */
  WILLS_PROXY?: string;
  /** Service Binding to the collections Worker (Wills catalogue + PDF). */
  COLLECTIONS?: Fetcher;
  /**
   * Shared HMAC secret for x-essex-identity tickets. The name is the same on
   * both sides: this signer and the collections verifier both read
   * COLLECTIONS_IDENTITY_HMAC_SECRET (serves Wills + Maps). Value placed by
   * Michael on both sides 2026-12-30; never committed, logged, or forwarded
   * from clients.
   * Absent/short while WILLS_PROXY=on => 503, nothing forwarded.
   */
  COLLECTIONS_IDENTITY_HMAC_SECRET?: string;
  /**
   * HMAC secret for short-lived aud=collections-admin-v1 actor assertions
   * minted by the Admin proxy after studio session resolution (contract v1).
   * Worker secret placed by Michael only; absent/short => collections Admin
   * proxy answers 503 and forwards nothing. Never sent to the browser.
   */
  ADMIN_ASSERTION_HMAC_SECRET?: string;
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

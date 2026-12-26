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
}

/**
 * CSP hashes and the header builders (contract `script-hash.ts`, design §8).
 *
 * `SHELL_SCRIPT_HASH` is the base64 SHA-256 of the exact `SHELL_SCRIPT`
 * string from ./shell-script; script.test.ts recomputes it with node:crypto
 * so drift between the constant and the script fails the suite. Every v50
 * HTML response gets `v50Csp()`; legacy mode keeps `legacyCsp()` (the Phase 1
 * hash frozen in legacy.ts).
 *
 * V50-02 / discover-sync: `/community` serves a second inline script — the
 * shared Discover client. Guest: `cspHeaderHashes([GUEST_SCRIPT_HASH])`;
 * signed-in: `cspHeaderHashes([DASHBOARD_SCRIPT_HASH, GUEST_SCRIPT_HASH])`
 * lists BOTH hashes in `script-src` (the old burgundy DISCOVER_SCRIPT is
 * gone). `v50Csp()` with no extras stays byte-identical to the V50-01
 * single-hash header, and `cspHeader` remains the exact single-hash builder
 * for tests.
 */

export const SHELL_SCRIPT_HASH = "ArRtmNwhXkmOoDh9T47bthyvD99FZxshtsp2do86Y1g=";

export const LEGACY_CSP_HASH = "LuVRGmJs5/sUJqUt/rgc0ypG8BOORAkgtJ1VCzMgi28=";

export function cspHeader(hash: string): string {
  return (
    "default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-" +
    hash +
    "'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
  );
}

/** Same header as cspHeader but with several script hashes in `script-src`. */
export function cspHeaderHashes(
  hashes: string[],
  options: { connectSelf?: boolean; imgPublicMedia?: boolean; imgData?: boolean } = {},
): string {
  const sources = hashes.map((hash) => `'sha256-${hash}'`).join(" ");
  // Auth pages (sign-in / sign-up / forgot) show left-panel photos that are
  // existing EssexFR public-media objects (custom domain public-media.essexfr.org);
  // /wall/profile additionally allows `data:` images for the avatar preview
  // (a data URL of the member's own local file — no remote image source);
  // every other page keeps `img-src 'self'` byte-identical to V50-01/V50-02.
  const imgSrc =
    options.imgPublicMedia === true
      ? "img-src 'self' https://public-media.essexfr.org"
      : options.imgData === true
        ? "img-src 'self' data:"
        : "img-src 'self'";
  return (
    "default-src 'none'; style-src 'unsafe-inline'; script-src " +
    sources +
    `; ${imgSrc}; form-action 'self'; base-uri 'none'; frame-ancestors 'none'` +
    // The Discover page's inline script fetches the same-origin JSON proxy
    // (/api/public/discover); every other page keeps default-src 'none' with
    // no connect-src (byte-identical to V50-01).
    (options.connectSelf === true ? "; connect-src 'self'" : "")
  );
}

/**
 * v50 CSP for the current page's inline scripts: always the shell script,
 * plus any `extraHashes` (e.g. the Discover script on /community).
 * `v50Csp()` is byte-identical to the single-hash `cspHeader(SHELL_SCRIPT_HASH)`.
 */
export function v50Csp(
  extraHashes: string[] = [],
  options: { connectSelf?: boolean; imgPublicMedia?: boolean; imgData?: boolean } = {},
): string {
  return cspHeaderHashes([SHELL_SCRIPT_HASH, ...extraHashes], options);
}

export function legacyCsp(): string {
  return cspHeader(LEGACY_CSP_HASH);
}

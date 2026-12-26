/**
 * CSP hashes and the one header builder (contract `script-hash.ts`, design §8).
 *
 * `SHELL_SCRIPT_HASH` is the base64 SHA-256 of the exact `SHELL_SCRIPT`
 * string from ./shell-script; script.test.ts recomputes it with node:crypto
 * so drift between the constant and the script fails the suite. Every v50
 * HTML response gets `v50Csp()`; legacy mode keeps `legacyCsp()` (the Phase 1
 * hash frozen in legacy.ts).
 */

export const SHELL_SCRIPT_HASH = "dplJsZ8q+R9nkRT3bfVM7mNJ3r5cQWwtA/iFDM1QQmc=";

export const LEGACY_CSP_HASH = "LuVRGmJs5/sUJqUt/rgc0ypG8BOORAkgtJ1VCzMgi28=";

export function cspHeader(hash: string): string {
  return (
    "default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-" +
    hash +
    "'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
  );
}

export function v50Csp(): string {
  return cspHeader(SHELL_SCRIPT_HASH);
}

export function legacyCsp(): string {
  return cspHeader(LEGACY_CSP_HASH);
}

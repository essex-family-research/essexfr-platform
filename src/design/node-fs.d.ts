/**
 * Minimal ambient typing for the test-only `node:fs` read in
 * `components.test.ts`. The project ships no `@types/node` (Workers types
 * only), and dependencies cannot be added in this change, so the one
 * signature the test needs is declared here.
 */
declare module "node:fs" {
  export function readFileSync(path: string, encoding: string): string;
}

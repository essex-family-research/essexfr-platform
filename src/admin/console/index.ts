/**
 * Admin console public API (the ONLY surface the integrator wires into
 * `src/app.ts`):
 *
 *   renderAdminMain({grant}) : string  — main content HTML for all six views
 *       (honest initial loading/unavailable states, no fake counts or rows),
 *       wrapped in <div class="adm" id="admRoot" data-grant="ADMIN|EDITOR">.
 *       The six section links live in the shared dashboard sidebar under the
 *       "Admin" label (dashboard/shell.ts), never as page tabs.
 *   ADMIN_CSS     : string  — composed stylesheet (console + catalogue +
 *                   publishing + access), scoped under `.adm`.
 *   ADMIN_SCRIPT  : string  — composed raw JS body (no <script> tags):
 *                   shared client helpers first, then each lane, then the
 *                   bootstrap that runs every registered init.
 *   ADMIN_SCRIPT_HASH : string — base64 SHA-256 of ADMIN_SCRIPT (hardcoded;
 *                   console.test.ts recomputes it with node:crypto so drift
 *                   fails the suite).
 *
 * Composition is internal: section modules export {html, css, script} and
 * know nothing about each other.
 */
import { html as catalogueHtml, css as catalogueCss, script as catalogueScript } from "../catalogue/index.js";
import { html as publishingHtml, css as publishingCss, script as publishingScript } from "../publishing/index.js";
import { html as accessHtml, css as accessCss, script as accessScript } from "../access/index.js";
import { overlaysHtml, overviewHtml, reviewHtml } from "./markup.js";
import { CONSOLE_SCRIPT } from "./client.js";
import { CONSOLE_CSS } from "./styles.js";

export type AdminGrant = "ADMIN" | "EDITOR";

/**
 * Main content HTML for the six Admin views: overview, review, wills, maps,
 * blog, access — plus the tooltip-enabled tab nav and the shared drawer /
 * confirm-modal / toast chrome. Counts, rows and Muse state render as
 * em dash / "Unavailable" / "Loading…" until the server says otherwise.
 */
export function renderAdminMain(opts: { grant: AdminGrant }): string {
  const grant: AdminGrant = opts.grant === "EDITOR" ? "EDITOR" : "ADMIN";
  return (
    '<div class="adm" id="admRoot" data-grant="' +
    grant +
    '">' +
    overviewHtml(grant) +
    reviewHtml() +
    catalogueHtml +
    publishingHtml +
    accessHtml(grant) +
    overlaysHtml() +
    "</div>"
  );
}

/** Composed stylesheet: shared console + three lane fragments. */
export const ADMIN_CSS: string =
  CONSOLE_CSS + "\n" + catalogueCss + "\n" + publishingCss + "\n" + accessCss;

/**
 * Bootstrap appended after every lane script: runs each registered init
 * exactly once, after the whole body has been evaluated (so the markup the
 * integrator places the script after is complete, whether the script runs
 * during parse or after DOMContentLoaded).
 */
const BOOTSTRAP_SCRIPT = `var admBooted = false;
function admBoot() {
  if (admBooted) return;
  admBooted = true;
  for (var bi = 0; bi < admInits.length; bi++) admInits[bi]();
  admStart();
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", admBoot);
} else {
  admBoot();
}
`;

/** Composed raw JS body (no script tags), in dependency order. */
export const ADMIN_SCRIPT: string =
  CONSOLE_SCRIPT +
  "\n" +
  catalogueScript +
  "\n" +
  publishingScript +
  "\n" +
  accessScript +
  "\n" +
  BOOTSTRAP_SCRIPT;

/**
 * base64 SHA-256 of ADMIN_SCRIPT — paste the value computed by
 * console.test.ts ("pins ADMIN_SCRIPT_HASH…") when the script changes.
 */
export const ADMIN_SCRIPT_HASH = "W+Ds8kM0oAHCY9fyKQ/hQI3w5VyahyiA87FK97mW3mI=";

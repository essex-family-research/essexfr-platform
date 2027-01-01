/**
 * MENUBAR_SCRIPT — the canonical Shared Design System menubar behaviour
 * (`menubar-behaviour.mjs`, v1.0.0) re-exported through the pinned Worker
 * adapter. The platform no longer ships its own menubar behaviour: hover and
 * click menus, outside click, Escape returning focus to the trigger, inert
 * closed panels, the mobile panel, the page-behind `menu-open` hook and the
 * real-session `essexfr:session` hook all come from the canonical artifact.
 *
 * Inlined as its own <script> on every menubar page (shell, guest Discover,
 * dashboard — never the editor) and allowed by MENUBAR_SCRIPT_HASH in the
 * page CSP (script-hash.ts v50Csp base + the explicit /community headers).
 */

import { menubarScript } from "../generated/design-system/adapters/worker.mjs";

export const MENUBAR_SCRIPT = menubarScript;

/**
 * base64 SHA-256 of the exact canonical MENUBAR_SCRIPT string (recomputed in
 * menubar-script.test.ts so drift between the constant and the artifact fails).
 */
export const MENUBAR_SCRIPT_HASH = "vhyuTQaALtBdDme2417zJLVXqzXbViRPsJNADvI+XTY=";

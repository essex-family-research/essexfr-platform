/**
 * GUEST_CSS — styles for the guest (signed-out) Discover page at /community
 * — MANIFEST (task 1.2).
 *
 * OWNER: Agent 1 — Core & Navigation.
 *
 * Concatenates the design adapter custom properties (task 1.3) and the three
 * lane stylesheets in deterministic order, keeping the single approved
 * mockup output equivalent to the pre-split stylesheet:
 *   - design-adapter.ts       `:root` --disc-* custom properties (Agent 1)
 *   - guest-css-core.ts       base, menubar, hero, search, CTA, overlays (Agent 1)
 *   - guest-css-filters.ts    chips/Themes, band head, sort, states (Agent 2)
 *   - guest-css-cards.ts      cards, grid/list, reveal (Agent 3)
 *
 * Burgundy #8b071c appears ONLY on the Create account button (`.btn`);
 * Search, active chips and the active Community link are neutral black.
 * Existing pinned rules keep their original literal output; new rules in
 * later tasks consume the adapter custom properties.
 */

import { DISCOVER_ADAPTER_CSS } from "./design-adapter";
import { GUEST_CSS_CARDS } from "./guest-css-cards";
import { GUEST_CSS_CORE } from "./guest-css-core";
import { GUEST_CSS_FILTERS } from "./guest-css-filters";

export const GUEST_CSS = [DISCOVER_ADAPTER_CSS, GUEST_CSS_CORE, GUEST_CSS_FILTERS, GUEST_CSS_CARDS].join(
  "\n",
);

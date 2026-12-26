/**
 * V50 shell overlays — pure menu state reducers plus the toast region and
 * dropdown menu markup. No DOM here: strings and reducers only (vitest, no DOM
 * library), matching Phase 1 style.
 *
 * Everything dynamic is escaped with `escapeHtml` / `escapeAttr` from
 * `../design/components`.
 */

import { escapeAttr, escapeHtml } from "../design/components";

export type MenuEvent = "toggle" | "escape" | "outside" | "link" | "resize-desktop";

/** Toggle flips open state; escape / outside / link / resize-desktop always close. */
export function nextMenuOpen(open: boolean, event: MenuEvent): boolean {
  if (event === "toggle") {
    return !open;
  }
  return false;
}

/** aria-label for the mobile burger: "Close menu" while open, "Open menu" otherwise. */
export function menuButtonLabel(open: boolean): string {
  return open ? "Close menu" : "Open menu";
}

/** Wrapped roving index for length >= 1: ((index + delta) % length + length) % length. */
export function rovingIndex(index: number, delta: number, length: number): number {
  return (((index + delta) % length) + length) % length;
}

/** 0 or length - 1; -1 when length is 0. */
export function rovingEdge(length: number, edge: "first" | "last"): number {
  if (length <= 0) {
    return -1;
  }
  return edge === "first" ? 0 : length - 1;
}

export const TOAST_DURATION_MS = 5200;
export const TOAST_DISMISS_LABEL = "Dismiss";

/** The one empty live region per page; the script never writes another. */
export function renderToastRegion(): string {
  return `<div class="toast-region" role="status" aria-live="polite" aria-atomic="true" data-toast-region></div>`;
}

export interface DropdownMenuItem {
  label: string;
  href: string;
}
export interface DropdownMenuOptions {
  id: string;
  label: string;
  items: readonly DropdownMenuItem[];
}

/**
 * Generic dropdown menu: an `aria-haspopup="menu"` toggle controlling a
 * `role="menu"` list of `role="menuitem"` links (roving tabindex applied by
 * SHELL_SCRIPT). `id` is interpolated into element ids, so it is attribute-
 * escaped like every other dynamic value.
 */
export function renderDropdownMenu(options: DropdownMenuOptions): string {
  const id = escapeAttr(options.id);
  const label = escapeHtml(options.label);
  const items = options.items
    .map(
      (item) =>
        `<li role="none"><a role="menuitem" tabindex="-1" href="${escapeAttr(
          item.href,
        )}">${escapeHtml(item.label)}</a></li>`,
    )
    .join("\n    ");

  return `<div class="menu-wrap" data-menu-root>
  <button type="button" class="menu-toggle" id="menu-toggle-${id}" data-menu-toggle aria-haspopup="menu" aria-expanded="false" aria-controls="menu-${id}">${label}<svg class="menu-chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg></button>
  <ul class="dropdown-menu" id="menu-${id}" role="menu" aria-labelledby="menu-toggle-${id}" hidden>
    ${items}
  </ul>
</div>`;
}

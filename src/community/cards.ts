/**
 * Article card rendering for Discover (task 1.2 skeleton).
 *
 * OWNER: Agent 3 — Cards, Grid/List & Accessibility (Wave 1 rewrites this
 * module: stretched-link card, real metadata, slideshow controls, grid/list
 * and accessible names).
 *
 * FROZEN INTERFACE consumed by `results.ts` and `guest.ts`:
 *   - `guestCard(item: DiscoverItem, index: number): string`
 *   - `guestCardImages(item: DiscoverItem): string[]`
 *   - `guestCardTag(item: DiscoverItem, featured: boolean): string`
 *   - `guestReadingMinutes(item: DiscoverItem): number | null`
 * Current markup/behaviour is the pre-existing approved card (unchanged).
 */

import { escapeAttr, escapeHtml } from "../design/components";
import type { DiscoverItem } from "../discovery/api";
import { communityImageSrc } from "../media/community-webp";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_CARD_IMAGES = 4;

/** Ordered public image ids for a card: real mediaIds (cover first), else the cover, else none. */
export function guestCardImages(item: DiscoverItem): string[] {
  const out: string[] = [];
  const list = Array.isArray(item.mediaIds) ? item.mediaIds : [];
  for (const id of list) {
    if (typeof id === "string" && UUID_RE.test(id) && !out.includes(id) && out.length < MAX_CARD_IMAGES) {
      out.push(id);
    }
  }
  if (out.length === 0 && typeof item.coverMediaId === "string" && UUID_RE.test(item.coverMediaId)) {
    out.push(item.coverMediaId);
  }
  return out;
}

/** Tag chip text: shared cards lead with the clear "Shared with you" label
 *  (+ the sharer's name); otherwise the first real facet label. The first
 *  card is marked Featured. Public cards never say "Shared with you"
 *  (brief discover-sync 2026-12-28). */
export function guestCardTag(item: DiscoverItem, featured: boolean): string {
  const shared = item.sharedBy ? `Shared with you · ${item.sharedBy.displayName}` : "";
  const label =
    item.facets.length > 0 && item.facets[0].label
      ? shared
        ? `${shared} · ${item.facets[0].label}`
        : item.facets[0].label
      : shared;
  if (featured) return label ? `${label} · Featured` : "Featured";
  return label;
}

/** Whole reading minutes from the API (> 0), or null when the API did not provide one. */
export function guestReadingMinutes(item: DiscoverItem): number | null {
  const value: unknown = (item as unknown as { readingMinutes?: unknown }).readingMinutes;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 1) return null;
  return Math.round(value);
}

/** Render one Discover article card (first card is Featured, 2+ images slide). */
export function guestCard(item: DiscoverItem, index: number): string {
  const featured = index === 0;
  const images = guestCardImages(item);
  const slide = images.length > 1;
  const classes = ["card", featured ? "feat" : "", slide ? "slide" : "", "rv"].filter(Boolean).join(" ");
  const href = escapeAttr(`/community/${item.slug}`);
  const imgs = images
    .map((id, i) => {
      const cls = slide && i === 0 ? ' class="on"' : "";
      // Slide 2 loads eagerly: with loading="lazy" the first 3.6 s crossfade
      // waited on an image the browser had not started fetching (iPhone).
      const loading = i === 0 ? "" : i === 1 ? ' loading="eager"' : ' loading="lazy"';
      // Community WebP: mapped ids serve the approved WebP same-origin; the
      // rest keep /media/<uuid> (behaviour and markup otherwise unchanged).
      return `<img${cls} src="${escapeAttr(communityImageSrc(id))}" alt=""${loading} decoding="async">`;
    })
    .join("");
  const tag = guestCardTag(item, featured);
  const tagHtml = tag ? `<span class="tag">${escapeHtml(tag)}</span>` : "";
  const dots = slide
    ? `<span class="dots" aria-hidden="true">${images.map((_, i) => `<i${i === 0 ? ' class="on"' : ""}></i>`).join("")}</span>`
    : "";
  const excerpt =
    item.excerpt !== null && item.excerpt !== "" ? `<p>${escapeHtml(item.excerpt)}</p>` : "";
  const minutes = guestReadingMinutes(item);
  const reading = minutes !== null ? `<span>· ${minutes} min read</span>` : "";
  // The media layer (slideshow images + scrim + dots) is its own box so the
  // SAME markup works in both view modes: it absolutely fills the card in
  // grid mode (identical to the mockup) and becomes the left image column of
  // the horizontal list card in list mode (GUEST_CSS .g-view-list).
  return `<article class="${classes}"><div class="media">${imgs}<div class="scrim"></div>${dots}</div>${tagHtml}<div class="bd"><h3><a href="${href}">${escapeHtml(
    item.title,
  )}</a></h3>${excerpt}<div class="meta"><span class="av" aria-hidden="true">${escapeHtml(
    item.author.initials,
  )}</span><b>${escapeHtml(item.author.displayName)}</b>${reading}</div></div></article>`;
}

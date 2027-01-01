/**
 * Article card rendering for Discover (task 4.1–4.6).
 *
 * OWNER: Agent 3 — Cards, Grid/List & Accessibility.
 *
 * FROZEN INTERFACE consumed by `results.ts` and `guest.ts`:
 *   - `guestCard(item: DiscoverItem, index: number): string`
 *   - `guestCardImages(item: DiscoverItem): string[]`
 *   - `guestCardTag(item: DiscoverItem, featured: boolean): string`
 *   - `guestReadingMinutes(item: DiscoverItem): number | null`
 *
 * Card rules (design D6, specs DX-10..DX-14):
 *   - one primary title link stretched over the whole card (CSS
 *     `.card h3 a::after`), accessible name = title text, no nested
 *     interactive elements; the slideshow pause/play button is a sibling of
 *     the anchor with a higher stacking layer;
 *   - featured state = `item.featured === true` (missing → false, never
 *     index 0);
 *   - real metadata only, omitted when absent: canonical facet list, plain
 *     author + initials, reading time, en-GB `<time datetime>` published
 *     date, shared-with-you label;
 *   - same markup in grid and list; the mode is pure CSS (`g-view-list`).
 */

import { escapeAttr, escapeHtml } from "../design/components";
import { FACET_KINDS } from "../discovery/contract";
import type { DiscoverItem } from "../discovery/api";
import { communityImageSrc } from "../media/community-webp";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_CARD_IMAGES = 4;

/** Human-facing labels for the five facet kinds (sr/list labels). */
export const GUEST_FACET_KIND_LABELS: Record<string, string> = {
  SURNAME: "Surname",
  PARISH: "Parish",
  RECORD_TYPE: "Record type",
  PERIOD: "Period",
  THEME: "Theme",
};

const PUBLISHED_DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  // Fixed UTC so SSR (Worker) and runtime cards (browser) always agree.
  timeZone: "UTC",
});

/** One facet rendered on a card, in canonical kind order. */
export interface GuestCardFacet {
  kind: string;
  slug: string;
  label: string;
}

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
 *  (+ the sharer's name); otherwise the first real facet label. The caller
 *  passes the truthful `featured` flag (`item.featured === true`); it is
 *  never inferred from position. Public cards never say "Shared with you"
 *  (brief discover-sync 2026-12-28). */
export function guestCardTag(item: DiscoverItem, featured: boolean): string {
  const facets = Array.isArray(item.facets) ? item.facets : [];
  const shared = item.sharedBy ? `Shared with you · ${item.sharedBy.displayName}` : "";
  const label =
    facets.length > 0 && facets[0].label
      ? shared
        ? `${shared} · ${facets[0].label}`
        : facets[0].label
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

/** Truthful featured flag: only a literal `true` from the API counts. */
export function guestCardFeatured(item: DiscoverItem): boolean {
  return item.featured === true;
}

/** All real facets on the item, ordered SURNAME → PARISH → RECORD_TYPE → PERIOD → THEME. */
export function guestCardFacets(item: DiscoverItem): GuestCardFacet[] {
  const source = Array.isArray(item.facets) ? item.facets : [];
  const out: GuestCardFacet[] = [];
  for (const kind of FACET_KINDS) {
    for (const facet of source) {
      if (facet && facet.kind === kind && typeof facet.label === "string" && facet.label.trim() !== "") {
        out.push({
          kind,
          slug: typeof facet.slug === "string" ? facet.slug : "",
          label: facet.label,
        });
      }
    }
  }
  return out;
}

/** en-GB published date for `<time datetime>`; null when absent/null/invalid. */
export function guestPublishedDate(item: DiscoverItem): { iso: string; label: string } | null {
  const raw: unknown = (item as unknown as { publishedAt?: unknown }).publishedAt;
  if (typeof raw !== "string") return null;
  const iso = raw.trim();
  if (iso === "") return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return { iso: raw, label: PUBLISHED_DATE_FORMAT.format(date) };
}

function guestCardFacetsHtml(facets: GuestCardFacet[]): string {
  if (facets.length === 0) return "";
  const items = facets
    .map((facet) => {
      const kindLabel = GUEST_FACET_KIND_LABELS[facet.kind] ?? facet.kind;
      return `<li data-facet-kind="${escapeAttr(facet.kind)}" data-facet-slug="${escapeAttr(
        facet.slug,
      )}"><span class="facet-kind-sr">${escapeHtml(kindLabel)}:</span> ${escapeHtml(facet.label)}</li>`;
    })
    .join("");
  return `<ul class="card-facets">${items}</ul>`;
}

/** Render one Discover article card (truthful `item.featured`, 2+ images slide). */
export function guestCard(item: DiscoverItem, index: number): string {
  // Kept in the frozen signature for callers; position never implies featured.
  void index;
  const featured = guestCardFeatured(item);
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
    item.excerpt !== null && item.excerpt !== undefined && item.excerpt !== ""
      ? `<p>${escapeHtml(item.excerpt)}</p>`
      : "";
  const facetsHtml = guestCardFacetsHtml(guestCardFacets(item));
  const minutes = guestReadingMinutes(item);
  const reading = minutes !== null ? `<span>· ${minutes} min read</span>` : "";
  const published = guestPublishedDate(item);
  const dateHtml = published
    ? `<time datetime="${escapeAttr(published.iso)}">${escapeHtml(published.label)}</time>`
    : "";
  const author = item.author ?? { displayName: "", initials: "" };
  const authorName = typeof author.displayName === "string" ? author.displayName : "";
  const initials = typeof author.initials === "string" ? author.initials : "";
  // The slideshow pause/play button is a sibling of the title anchor (NOT
  // nested inside it): same markup is enhanced by the script; higher stacking
  // keeps it clickable/focusable above the stretched link pseudo-element.
  const toggle = slide
    ? `<button type="button" class="card-slide-toggle" data-discover-slideshow-toggle aria-label="Pause slideshow" aria-pressed="false"><span class="slide-toggle-icon" aria-hidden="true"></span></button>`
    : "";
  // The media layer (slideshow images + scrim + dots) is its own box so the
  // SAME markup works in both view modes: it absolutely fills the card in
  // grid mode (identical to the mockup) and becomes the left image column of
  // the horizontal list card in list mode (GUEST_CSS .g-view-list).
  return `<article class="${classes}" data-article-slug="${escapeAttr(
    item.slug,
  )}" data-featured="${featured ? "true" : "false"}" tabindex="-1"><div class="media">${imgs}<div class="scrim"></div>${dots}</div>${tagHtml}<div class="bd"><h3><a href="${href}" data-discover-card-link>${escapeHtml(
    item.title,
  )}</a></h3>${excerpt}${facetsHtml}<div class="meta"><span class="av" aria-hidden="true">${escapeHtml(
    initials,
  )}</span><b>${escapeHtml(authorName)}</b>${reading}${dateHtml}</div></div>${toggle}</article>`;
}

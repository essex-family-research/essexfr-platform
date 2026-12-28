/**
 * Related Articles — ONE reusable component (markup + CSS + behaviour) for
 * the "Continue exploring" block at the end of a blog article, and for any
 * page that wants the same pattern later.
 *
 * Usage:
 *  - markup: `renderRelatedArticles(items)` → a `<section data-related>`
 *    with eyebrow, heading, prev/next buttons and a scrollable track;
 *  - styles: inject `RELATED_CSS` via the page's extraCss / `<style>`;
 *  - behaviour: `RELATED_SCRIPT` — a self-contained IIFE appended to
 *    BLOG_SCRIPT in ./article-script (the pinned CSP hash covers the
 *    combined bytes); it can also be served standalone with its own hash.
 *
 * One component, two responsive layouts (no second component):
 *  - ≥768px: image cards in a horizontal marquee that ALWAYS crawls forward
 *    and rests while the pointer is over the section, while the section has
 *    focus, while the reader touches it (+ settle delay) and while the tab
 *    is hidden; prefers-reduced-motion never crawls.
 *  - <768px: the same markup becomes stacked rows with a thumbnail, title,
 *    summary and circular CTA in a vertically scrollable track — the same
 *    crawl loop just runs on the vertical axis.
 *
 * The marquee is seamless: the script appends enough aria-hidden copies of
 * the items that one "period" (items × spacing, gap included) always fits
 * the viewport plus one extra period to crawl into, then wraps at period.
 */

import { escapeAttr, escapeHtml } from "../design/components";

export interface RelatedArticle {
  slug: string;
  title: string;
  /** Short summary under the title; null/absent → title-only card. */
  excerpt?: string | null;
  /** Public /media/<uuid> cover: card background (desktop), thumbnail (mobile). */
  coverMediaId?: string | null;
}

const CHEVRON = {
  left: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6"></path></svg>`,
  right: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m10 6 6 6-6 6"></path></svg>`,
};

const ARROW_RIGHT = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13"></path><path d="m12 6 6 6-6 6"></path></svg>`;

/**
 * Renders the section. Empty input → empty string (no empty shell on the
 * page). Nothing is hidden server-side: the client script clones items for
 * the seamless loop, so no-JS readers still get the full, scrollable list.
 */
export function renderRelatedArticles(items: readonly RelatedArticle[]): string {
  if (items.length === 0) return "";
  const cards = items
    .map((item) => {
      const img =
        typeof item.coverMediaId === "string" && item.coverMediaId.length > 0
          ? `<img class="rel-img" src="/media/${escapeAttr(item.coverMediaId)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
          : "";
      const desc = item.excerpt ? `<span class="rel-desc">${escapeHtml(item.excerpt)}</span>` : "";
      // Article URLs live under /community/:slug since PR #22 (the /blog/:slug
      // twin 301s) — keep canonical links here, no redirect hop for crawlers.
      return `<li class="rel-item" data-related-item><a href="/community/${escapeAttr(item.slug)}">${img}<span class="rel-title">${escapeHtml(
        item.title,
      )}</span>${desc}<span class="rel-cta" aria-hidden="true">${ARROW_RIGHT}</span></a></li>`;
    })
    .join("");
  return `<section class="rel" data-related aria-labelledby="related-heading">
  <div class="rel-top">
    <div class="rel-intro">
      <p class="rel-eyebrow">Continue exploring</p>
      <h2 id="related-heading">Related Articles</h2>
    </div>
    <div class="rel-nav">
      <button type="button" class="rel-arrow" data-rel-prev aria-label="Previous related articles">${CHEVRON.left}</button>
      <button type="button" class="rel-arrow" data-rel-next aria-label="Next related articles">${CHEVRON.right}</button>
    </div>
  </div>
  <ul class="rel-track" data-rel-track>${cards}</ul>
</section>`;
}

/** Stylesheet for the component — inject once per page alongside page CSS. */
export const RELATED_CSS = `
/* --- Related Articles (one component, two layouts). Desktop: image cards
   crawling in a horizontal marquee; mobile: stacked thumbnail rows in a
   vertical track. Track is the scroll container (scrollbar hidden, the
   prev/next buttons and the crawl script move it). --- */
.rel { margin-top: clamp(32px, 5vw, 48px); padding-top: 26px; border-top: 1px solid var(--colors-tile); }
.rel-top { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 18px; }
.rel-eyebrow { margin: 0 0 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: var(--colors-accent); }
.rel-intro h2 { margin: 0; font-family: var(--fonts-serif); font-size: clamp(24px, 3vw, 32px); line-height: 1.15; color: var(--colors-title); }
.rel-nav { display: flex; gap: 8px; flex: none; }
.rel-arrow { display: inline-flex; align-items: center; justify-content: center; width: 38px; height: 38px; border: 0; border-radius: 50%; background: var(--colors-tile); color: var(--colors-title); cursor: pointer; transition: background-color 0.2s ease, color 0.2s ease; }
.rel-arrow:hover { background: var(--colors-accent); color: var(--colors-on-accent); }
.rel-arrow[disabled] { opacity: 0.4; cursor: default; }
.rel-arrow[disabled]:hover { background: var(--colors-tile); color: var(--colors-title); }
.rel-arrow:focus-visible { outline: 2px solid var(--colors-accent); outline-offset: 2px; }
.rel-track { list-style: none; margin: 0; padding: 0; position: relative; display: flex; align-items: stretch; gap: 12px; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; -ms-overflow-style: none; }
.rel-track::-webkit-scrollbar { display: none; }
.rel-item { flex: 0 0 auto; width: clamp(180px, 24vw, 232px); }
.rel-item a { position: relative; display: grid; height: 240px; padding: 15px; border-radius: 16px; overflow: hidden; text-decoration: none; color: inherit; background: var(--colors-title); grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: auto minmax(0, 1fr) auto; grid-template-areas: "title title" ". ." "desc cta"; transition: transform 0.25s ease, box-shadow 0.25s ease; }
.rel-item a::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(14, 9, 10, 0.72) 0%, rgba(14, 9, 10, 0.3) 40%, rgba(14, 9, 10, 0.88) 100%); }
.rel-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.rel-title { grid-area: title; position: relative; z-index: 1; font-size: 17px; font-weight: 700; line-height: 1.3; color: #fff; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.rel-desc { grid-area: desc; position: relative; z-index: 1; align-self: end; margin-right: 10px; font-size: 12.5px; line-height: 1.45; color: rgba(255, 255, 255, 0.92); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.rel-cta { grid-area: cta; position: relative; z-index: 1; align-self: end; display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px; border-radius: 50%; background: color-mix(in srgb, var(--colors-accent) 14%, #fff); color: var(--colors-accent); flex: none; }
.rel-item a:hover { transform: translateY(-3px); box-shadow: 0 14px 30px rgba(16, 12, 14, 0.22); }
.rel-item a:focus-visible { outline: 2px solid var(--colors-accent); outline-offset: 3px; }
@media (max-width: 767px) {
  .rel-track { flex-direction: column; overflow-x: hidden; overflow-y: auto; max-height: min(60vh, 360px); gap: 10px; }
  .rel-item { width: auto; }
  .rel-item a { height: auto; padding: 12px; background: var(--colors-surface); box-shadow: 0 1px 2px rgba(16, 12, 14, 0.06), 0 8px 20px rgba(16, 12, 14, 0.07); grid-template-columns: auto minmax(0, 1fr) auto; grid-template-rows: auto auto; grid-template-areas: "img title cta" "img desc cta"; column-gap: 13px; row-gap: 3px; align-items: start; }
  .rel-item a::after { display: none; }
  .rel-img { position: static; grid-area: img; width: 60px; height: 60px; border-radius: 12px; background: var(--colors-tile); }
  .rel-title { font-size: 15.5px; color: var(--colors-title); -webkit-line-clamp: 2; }
  .rel-desc { align-self: start; margin-right: 0; font-size: 13px; line-height: 1.4; color: var(--colors-ink); -webkit-line-clamp: 2; }
  .rel-cta { align-self: center; width: 32px; height: 32px; background: color-mix(in srgb, var(--colors-accent) 12%, #fff); }
  .rel-item a:hover { transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  .rel-item a { transition: none; }
}
`;

/**
 * Behaviour for the component: the continuous crawl + prev/next buttons.
 * Self-contained (own ready/matchMedia helpers) so it can ship inside
 * BLOG_SCRIPT or standalone. Plain string rules: no backslashes, backticks
 * or template placeholders — the CSP hash covers exactly these bytes.
 */
export const RELATED_SCRIPT = `(function () {
  "use strict";

  /* Related Articles marquee: the track always crawls forward and rests
     while the pointer is over the section, while the section owns focus,
     while the reader touches it (+ a settle delay on release) and while the
     tab is hidden. prefers-reduced-motion never crawls: the static list
     stays put and only the prev/next buttons move it. */

  var CRAWL_PX_PER_S = 40;
  var TOUCH_SETTLE_MS = 4000;
  var FRAME_CLAMP_MS = 120;

  function motionAllowed() {
    try {
      return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (error) {
      return true;
    }
  }

  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  function within(node, ancestor) {
    while (node !== null && node !== undefined) {
      if (node === ancestor) {
        return true;
      }
      node = node.parentNode;
    }
    return false;
  }

  ready(function () {
    try {
      initRelated();
    } catch (error) {
      // A broken marquee must not break the page: the static list still scrolls.
    }
  });

  function initRelated() {
    var sections = document.querySelectorAll("[data-related]");
    for (var s = 0; s < sections.length; s += 1) {
      setup(sections[s]);
    }
  }

  function setup(section) {
    var track = section.querySelector("[data-rel-track]");
    var prev = section.querySelector("[data-rel-prev]");
    var next = section.querySelector("[data-rel-next]");
    if (track === null) {
      return;
    }
    var motion = motionAllowed();
    var items = section.querySelectorAll("[data-related-item]");
    var horizontal = true;
    var spacing = 0;
    var period = 0;

    if (items.length > 1) {
      var dx = items[1].offsetLeft - items[0].offsetLeft;
      var dy = items[1].offsetTop - items[0].offsetTop;
      horizontal = dx >= dy && dx > 0;
      spacing = horizontal ? dx : dy;
      period = spacing * items.length;
    }

    // Seamless loop: enough identical copies that one full period is always
    // on screen PLUS one extra period to crawl into (the extra copy covers
    // the exact-fit edge case, so the wrap never clamps mid-frame).
    if (motion && period > 0) {
      var viewportSize = horizontal ? track.clientWidth : track.clientHeight;
      var copies = Math.ceil(viewportSize / period) + 1;
      for (var c = 0; c < copies; c += 1) {
        for (var i = 0; i < items.length; i += 1) {
          var copy = items[i].cloneNode(true);
          copy.setAttribute("aria-hidden", "true");
          var links = copy.querySelectorAll("a");
          for (var j = 0; j < links.length; j += 1) {
            links[j].setAttribute("tabindex", "-1");
          }
          track.appendChild(copy);
        }
      }
    }

    function scrollable() {
      return track.scrollWidth > track.clientWidth || track.scrollHeight > track.clientHeight;
    }

    function canCrawl() {
      return motion && period > 0 && scrollable();
    }

    var rafId = null;
    var lastTime = 0;
    var overSection = false;
    var hasFocus = false;
    var touching = false;
    var settleTimer = null;

    function shouldCrawl() {
      return canCrawl() && !overSection && !hasFocus && !touching && settleTimer === null && !document.hidden;
    }

    function frame(now) {
      rafId = null;
      if (!shouldCrawl()) {
        lastTime = 0;
        return;
      }
      if (lastTime === 0) {
        lastTime = now;
      }
      var dt = now - lastTime;
      lastTime = now;
      if (dt > FRAME_CLAMP_MS) {
        dt = FRAME_CLAMP_MS;
      }
      var advance = (CRAWL_PX_PER_S * dt) / 1000;
      if (horizontal) {
        var left = track.scrollLeft + advance;
        if (left < 0) {
          left = 0;
        }
        while (left >= period) {
          left = left - period;
        }
        track.scrollLeft = left;
      } else {
        var top = track.scrollTop + advance;
        if (top < 0) {
          top = 0;
        }
        while (top >= period) {
          top = top - period;
        }
        track.scrollTop = top;
      }
      rafId = window.requestAnimationFrame(frame);
    }

    function crawl() {
      if (rafId === null && shouldCrawl()) {
        lastTime = 0;
        rafId = window.requestAnimationFrame(frame);
      }
    }

    function rest() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTime = 0;
    }

    function step(direction) {
      if (spacing <= 0) {
        return;
      }
      var behaviour = motion ? "smooth" : "auto";
      if (horizontal) {
        track.scrollBy({ left: direction * spacing, behavior: behaviour });
      } else {
        track.scrollBy({ top: direction * spacing, behavior: behaviour });
      }
    }

    function syncButtons() {
      var can = scrollable();
      if (prev !== null) {
        if (can) {
          prev.removeAttribute("disabled");
        } else {
          prev.setAttribute("disabled", "");
        }
      }
      if (next !== null) {
        if (can) {
          next.removeAttribute("disabled");
        } else {
          next.setAttribute("disabled", "");
        }
      }
    }

    section.addEventListener("mouseenter", function () {
      overSection = true;
      rest();
    });
    section.addEventListener("mouseleave", function () {
      overSection = false;
      crawl();
    });
    section.addEventListener("focusin", function () {
      hasFocus = true;
      rest();
    });
    section.addEventListener("focusout", function () {
      setTimeout(function () {
        var node = document.activeElement;
        if (within(node, section)) {
          hasFocus = true;
          rest();
        } else {
          hasFocus = false;
          crawl();
        }
      }, 0);
    });
    section.addEventListener(
      "touchstart",
      function () {
        touching = true;
        if (settleTimer !== null) {
          clearTimeout(settleTimer);
          settleTimer = null;
        }
        rest();
      },
      { passive: true }
    );
    section.addEventListener(
      "touchend",
      function () {
        touching = false;
        if (settleTimer !== null) {
          clearTimeout(settleTimer);
        }
        settleTimer = setTimeout(function () {
          settleTimer = null;
          crawl();
        }, TOUCH_SETTLE_MS);
      },
      { passive: true }
    );
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        rest();
      } else {
        crawl();
      }
    });
    if (prev !== null) {
      prev.addEventListener("click", function () {
        step(-1);
      });
    }
    if (next !== null) {
      next.addEventListener("click", function () {
        step(1);
      });
    }

    syncButtons();
    crawl();
  }
})();
`;

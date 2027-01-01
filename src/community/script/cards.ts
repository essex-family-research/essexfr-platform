/**
 * OWNER: Agent 3 — Cards, Grid/List & Accessibility
 *
 * Runtime card builder moved out of the original single script in task 1.2
 * (Wave 0 preserves the existing markup). Agent 3 rewrites this in Wave 1
 * for the stretched-link card, real metadata, featured flag, slideshow
 * controls and grid/list behaviour.
 *
 * FROZEN INTERFACE used by results-ui.ts (Agent 2):
 *   cardNode(item, index) -> Element (article.card with .media / .bd)
 *   cardTagText(item, featured) -> string (exact twin of server guestCardTag,
 *     qa BUG-1)
 *   mediaSrc(id) -> string (community WebP allowlist / media gateway)
 *   initCards() -> called once from boot.ts (no-op placeholder in Wave 0).
 */

export const CARDS_SCRIPT = `
  // OWNER: Agent 3 — Cards, Grid/List & Accessibility
  // Runtime card builder (cardNode), mediaSrc, imagesOf and cardTagText —
  // the exact twin of the server guestCardTag. initCards() is the Wave 1
  // hook called once from boot.ts.
  var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  // Approved community WebP images (R2 essex-media/media/astro-public/community/):
  // public /media/<uuid> id -> file. Mapped ids are served SAME-ORIGIN through
  // the fixed 20-file allowlist route /media/community/<file> (CSP img-src
  // stays self); every other id keeps the /media/<uuid> gateway. Mirrors
  // src/media/community-webp.ts — community-webp.test.ts fails if they drift.
  var WEBP_FILE = {
    "14a60ecb-8d1a-4dd6-a16f-0844cd030917": "essex-wills-probate-before-1858-1-1600.webp",
    "0fd0cc6a-b92e-4d70-9919-1da79383a491": "essex-wills-probate-before-1858-2-1600.webp",
    "28265c86-f621-414a-8b07-d699a5272505": "essex-manorial-records-copyhold-1-1600.webp",
    "3e7614f1-c146-45e3-b080-e928d3314865": "essex-manorial-records-copyhold-2-1600.webp",
    "42f0ea03-2658-46a6-882e-4660904a65e2": "essex-settlement-papers-bastardy-1-1600.webp",
    "d409ede7-34d3-4447-81d2-01bc90953394": "essex-settlement-papers-bastardy-2-1600.webp",
    "8a8fdea2-42dd-41ac-9386-4e56ff1eee47": "essex-electoral-registers-poll-books-1-1600.webp",
    "a3d5537f-d407-4627-95b8-67420de4a737": "essex-electoral-registers-poll-books-2-1600.webp",
    "bf283344-e7d5-4583-a063-62e092d0ccaf": "essex-railway-workers-great-eastern-1-1600.webp",
    "574b45b5-f4aa-4e38-b034-2c9e2457c4d7": "essex-railway-workers-great-eastern-2-1600.webp",
    "4540b33e-6db5-4cc3-89ee-30045ea4991e": "essex-merchant-seamen-royal-navy-1-1600.webp",
    "0988b6d0-6f6d-45bc-b543-f10756c08a3b": "essex-merchant-seamen-royal-navy-2-1600.webp",
    "6009800a-9921-4fcf-af11-879cecc261fd": "essex-oaths-protestation-returns-1-1600.webp",
    "559e4e22-0416-4911-9d3d-f6c0689155ce": "essex-oaths-protestation-returns-2-1600.webp",
    "e9d2562f-0558-4240-8f63-97aa704e41a5": "essex-convicts-transportation-1-1600.webp",
    "4be3036e-c305-4039-b538-b97325637398": "essex-convicts-transportation-2-1600.webp",
    "9edeb3a8-4b42-403d-80e9-6f29d0d8b338": "essex-valuation-office-survey-1910-1-1600.webp",
    "a496b276-423c-4e76-a304-077032a4ec95": "essex-valuation-office-survey-1910-2-1600.webp",
    "d5e97eed-da5d-40ad-a4b6-0c2493f45e03": "london-gazette-essex-family-history-1-1600.webp",
    "e1daf8de-549e-4d3a-82ac-23e6ca2a89db": "london-gazette-essex-family-history-2-1600.webp"
  };
  function mediaSrc(id) {
    var file = WEBP_FILE[id];
    return file ? "/media/community/" + file : "/media/" + id;
  }

  /* ---------- dynamic card tag — the twin of guestCardTag (guest.ts) ------ */

  // Tag chip text for a card built at RUNTIME (live search + Load more; both
  // grid and list — the mode is pure CSS on the container). Exactly the same
  // rules as the server's guestCardTag: a card carrying item.sharedBy leads
  // with "Shared with you · <sharer>" (+ the first facet label), then
  // " · Featured" on the first card; public cards never say "Shared with
  // you". qa-verdict BUG-1 (2026-12-28): the dynamic path used to drop
  // item.sharedBy, so a search-rebuilt shared card lost its label.
  function cardTagText(item, featured) {
    var facets = item && item.facets && item.facets.length ? item.facets : [];
    var facetLabel = facets.length > 0 && typeof facets[0].label === "string" ? facets[0].label : "";
    var shared = item && item.sharedBy ? "Shared with you · " + item.sharedBy.displayName : "";
    var label = shared ? (facetLabel ? shared + " · " + facetLabel : shared) : facetLabel;
    if (featured) return label ? label + " · Featured" : "Featured";
    return label;
  }
  var MAX_IMAGES = 4;

  function initCards() {}

  function imagesOf(item) {
    var out = [];
    var list = item && item.mediaIds;
    if (Object.prototype.toString.call(list) === "[object Array]") {
      for (var i = 0; i < list.length; i += 1) {
        if (typeof list[i] === "string" && UUID_RE.test(list[i]) && out.indexOf(list[i]) === -1) {
          out.push(list[i]);
        }
      }
    }
    if (
      out.length === 0 &&
      item &&
      typeof item.coverMediaId === "string" &&
      UUID_RE.test(item.coverMediaId)
    ) {
      out.push(item.coverMediaId);
    }
    return out.slice(0, MAX_IMAGES);
  }

  function cardNode(item, index) {
    var images = imagesOf(item);
    var featured = index === 0;
    var slide = images.length > 1;
    var card = el("article", "card rv" + (featured ? " feat" : "") + (slide ? " slide" : ""), null);
    // Same media layer as the server render: images + scrim + dots in one
    // box so grid mode fills the card and list mode shows the left column.
    var media = el("div", "media", null);
    for (var i = 0; i < images.length; i += 1) {
      var img = document.createElement("img");
      img.setAttribute("src", mediaSrc(images[i]));
      img.setAttribute("alt", "");
      img.setAttribute("decoding", "async");
      if (i === 1) {
        // Slide 2 is fetched eagerly so the first crossfade is instant.
        img.setAttribute("loading", "eager");
      } else if (i > 1) {
        img.setAttribute("loading", "lazy");
      }
      if (slide && i === 0) {
        img.className = "on";
      }
      media.appendChild(img);
    }
    media.appendChild(el("div", "scrim", null));

    // Same tag as the server render (guestCardTag): shared label + facet +
    // Featured — never facet-only on an item that carries sharedBy.
    var tagText = cardTagText(item, featured);
    if (slide) {
      var dots = el("span", "dots", null);
      dots.setAttribute("aria-hidden", "true");
      for (var d = 0; d < images.length; d += 1) {
        dots.appendChild(el("i", d === 0 ? "on" : "", null));
      }
      media.appendChild(dots);
    }
    card.appendChild(media);
    if (tagText) {
      card.appendChild(el("span", "tag", tagText));
    }

    var body = el("div", "bd", null);
    var heading = document.createElement("h3");
    var titleLink = document.createElement("a");
    titleLink.setAttribute("href", "/community/" + item.slug);
    titleLink.textContent = typeof item.title === "string" ? item.title : "";
    heading.appendChild(titleLink);
    body.appendChild(heading);
    if (typeof item.excerpt === "string" && item.excerpt !== "") {
      body.appendChild(el("p", "", item.excerpt));
    }
    var meta = el("div", "meta", null);
    var author = item.author || {};
    var initials = el("span", "av", typeof author.initials === "string" ? author.initials : "");
    initials.setAttribute("aria-hidden", "true");
    meta.appendChild(initials);
    meta.appendChild(el("b", "", typeof author.displayName === "string" ? author.displayName : ""));
    var minutes =
      typeof item.readingMinutes === "number" && isFinite(item.readingMinutes) && item.readingMinutes >= 1
        ? Math.round(item.readingMinutes)
        : 0;
    if (minutes > 0) {
      meta.appendChild(el("span", "", "· " + minutes + " min read"));
    }
    body.appendChild(meta);
    card.appendChild(body);
    return card;
  }
`;

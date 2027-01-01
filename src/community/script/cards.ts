/**
 * OWNER: Agent 3 — Cards, Grid/List & Accessibility
 *
 * Runtime card builder (task 4.1–4.6): stretched-link card with one title
 * anchor, truthful `item.featured === true` (never index 0), real metadata
 * (canonical facet list, plain author + initials, reading time, en-GB
 * `<time datetime>` published date, shared label), and the slideshow
 * pause/play control for 2+ image cards. DOM APIs only — never innerHTML.
 *
 * FROZEN INTERFACE used by results-ui.ts (Agent 2):
 *   cardNode(item, index) -> Element (article.card with .media / .bd)
 *   cardTagText(item, featured) -> string (exact twin of server guestCardTag,
 *     qa BUG-1)
 *   mediaSrc(id) -> string (community WebP allowlist / media gateway)
 *   initCards() -> called once from boot.ts.
 */

export const CARDS_SCRIPT = `
  // OWNER: Agent 3 — Cards, Grid/List & Accessibility
  // Runtime card builder (cardNode), mediaSrc, imagesOf and cardTagText —
  // the exact twin of the server guestCardTag. initCards() is the hook
  // called once from boot.ts.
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
  // " · Featured" when the item is truly featured; public cards never say
  // "Shared with you". qa-verdict BUG-1 (2026-12-28): the dynamic path used
  // to drop item.sharedBy, so a search-rebuilt shared card lost its label.
  function cardTagText(item, featured) {
    var facets = item && item.facets && item.facets.length ? item.facets : [];
    var facetLabel = facets.length > 0 && typeof facets[0].label === "string" ? facets[0].label : "";
    var shared = item && item.sharedBy ? "Shared with you · " + item.sharedBy.displayName : "";
    var label = shared ? (facetLabel ? shared + " · " + facetLabel : shared) : facetLabel;
    if (featured) return label ? label + " · Featured" : "Featured";
    return label;
  }
  var MAX_IMAGES = 4;

  // Canonical facet kind order + human-facing labels (same as cards.ts).
  var FACET_ORDER = ["SURNAME", "PARISH", "RECORD_TYPE", "PERIOD", "THEME"];
  var FACET_KIND_LABEL = {
    SURNAME: "Surname",
    PARISH: "Parish",
    RECORD_TYPE: "Record type",
    PERIOD: "Period",
    THEME: "Theme"
  };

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

  // Real facets only, in canonical kind order; missing/empty labels omitted.
  function orderedFacets(item) {
    var out = [];
    var list = item && item.facets;
    if (Object.prototype.toString.call(list) !== "[object Array]") {
      return out;
    }
    for (var k = 0; k < FACET_ORDER.length; k += 1) {
      var kind = FACET_ORDER[k];
      for (var i = 0; i < list.length; i += 1) {
        var facet = list[i];
        if (facet && facet.kind === kind && typeof facet.label === "string" && facet.label.trim() !== "") {
          out.push({
            kind: kind,
            slug: typeof facet.slug === "string" ? facet.slug : "",
            label: facet.label
          });
        }
      }
    }
    return out;
  }

  // en-GB published date (server: guestPublishedDate); null when absent,
  // null or unparseable so no placeholder value is ever invented.
  function cardPublishedAt(item) {
    var raw = item && item.publishedAt;
    if (typeof raw !== "string" || raw.trim() === "") {
      return null;
    }
    var date = new Date(raw);
    if (isNaN(date.getTime())) {
      return null;
    }
    var label = "";
    try {
      label = new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC"
      }).format(date);
    } catch (error) {
      label = "";
    }
    if (!label) {
      return null;
    }
    return { iso: raw, label: label };
  }

  function cardNode(item, index) {
    var images = imagesOf(item);
    var featured = item && item.featured === true;
    var slide = images.length > 1;
    var card = el("article", "card" + (featured ? " feat" : "") + (slide ? " slide" : "") + " rv", null);
    card.setAttribute("data-article-slug", typeof item.slug === "string" ? item.slug : "");
    card.setAttribute("data-featured", featured ? "true" : "false");
    card.setAttribute("tabindex", "-1");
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
    titleLink.setAttribute("data-discover-card-link", "");
    titleLink.textContent = typeof item.title === "string" ? item.title : "";
    heading.appendChild(titleLink);
    body.appendChild(heading);
    if (typeof item.excerpt === "string" && item.excerpt !== "") {
      body.appendChild(el("p", "", item.excerpt));
    }
    var facets = orderedFacets(item);
    if (facets.length > 0) {
      var facetList = el("ul", "card-facets", null);
      for (var f = 0; f < facets.length; f += 1) {
        var facet = facets[f];
        var facetItem = document.createElement("li");
        facetItem.setAttribute("data-facet-kind", facet.kind);
        facetItem.setAttribute("data-facet-slug", facet.slug);
        var kindLabel = el("span", "facet-kind-sr", FACET_KIND_LABEL[facet.kind] + ":");
        facetItem.appendChild(kindLabel);
        facetItem.appendChild(document.createTextNode(" " + facet.label));
        facetList.appendChild(facetItem);
      }
      body.appendChild(facetList);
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
    var published = cardPublishedAt(item);
    if (published !== null) {
      var dateNode = document.createElement("time");
      dateNode.setAttribute("datetime", published.iso);
      dateNode.textContent = published.label;
      meta.appendChild(dateNode);
    }
    body.appendChild(meta);
    card.appendChild(body);
    if (slide) {
      var toggle = document.createElement("button");
      toggle.setAttribute("type", "button");
      toggle.className = "card-slide-toggle";
      toggle.setAttribute("data-discover-slideshow-toggle", "");
      toggle.setAttribute("aria-label", "Pause slideshow");
      toggle.setAttribute("aria-pressed", "false");
      var toggleIcon = el("span", "slide-toggle-icon", null);
      toggleIcon.setAttribute("aria-hidden", "true");
      toggle.appendChild(toggleIcon);
      card.appendChild(toggle);
    }
    return card;
  }
`;

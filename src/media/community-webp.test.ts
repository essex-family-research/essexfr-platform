// Invariants of the approved 30-file WebP set in R2
// (`essex-media/media/astro-public/community/`, public origin
// public-media.essexfr.org) and the server/client mapping built on it.
//
// The two inline client scripts embed their own copy of the uuid→file map
// (they are plain-string templates shipped under their own CSP hash), so this
// suite parses those copies and fails the build on ANY drift from
// WEBP_IMAGES_BY_MEDIA_ID.

import { describe, expect, it } from "vitest";
import { ARTICLE_SEO } from "../blog/article-seo";
import { DISCOVER_SCRIPT } from "../community/discover-script";
import { GUEST_SCRIPT } from "../community/guest-script";
import {
  COMMUNITY_WEBP_ALLOWLIST,
  FIGURE_DIMS_BY_MEDIA_ID,
  MEDIA_SRC_BY_ID,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  OG_WEBP_SLUGS,
  PUBLIC_MEDIA_ORIGIN,
  WEBP_IMAGES_BY_MEDIA_ID,
  communityImageSrc,
  communityWebpObjectUrl,
  communityWebpPath,
  ogWebpUrl,
} from "./community-webp";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WEB_FILE_RE = /^([a-z0-9-]+)-(1|2)-1600\.webp$/;

/** `var WEBP_FILE = { ... };` as embedded in an inline client script. */
function parseScriptWebpMap(script: string): Record<string, string> {
  const block = /var WEBP_FILE = \{([\s\S]*?)\n  \};/.exec(script);
  expect(block, "script must embed the WEBP_FILE map").not.toBeNull();
  const out: Record<string, string> = {};
  for (const line of (block as RegExpExecArray)[1].split("\n")) {
    if (line.trim() === "") continue;
    const entry = /^\s*"([^"]+)": "([^"]+)",?$/.exec(line);
    expect(entry, `unparsable WEBP_FILE line: ${line}`).not.toBeNull();
    const [, id, file] = entry as RegExpExecArray;
    out[id] = file;
  }
  return out;
}

describe("approved WebP file set (30 files: 10 og cards + 20 web images)", () => {
  it("maps exactly the 20 web images, each to a -<n>-1600.webp file with measured dims", () => {
    const entries = Object.entries(WEBP_IMAGES_BY_MEDIA_ID);
    expect(entries).toHaveLength(20);
    for (const [id, image] of entries) {
      expect(id, id).toMatch(UUID_RE);
      const match = WEB_FILE_RE.exec(image.file);
      expect(match, image.file).not.toBeNull();
      expect(image.width).toBeGreaterThan(0);
      expect(image.height).toBeGreaterThan(0);
      // Web images are ≤1600 px on the long edge (never the original huge JPEG).
      expect(Math.max(image.width, image.height)).toBeLessThanOrEqual(1600);
      expect(communityWebpPath(id)).toBe(`/media/community/${image.file}`);
      expect(communityImageSrc(id)).toBe(`/media/community/${image.file}`);
      expect(FIGURE_DIMS_BY_MEDIA_ID[id]).toEqual({ width: image.width, height: image.height });
      expect(MEDIA_SRC_BY_ID[id]).toBe(`/media/community/${image.file}`);
    }
    // Figure-1/figure-2 pairs per slug: exactly one -1- and one -2- file each.
    const slugs = new Map<string, string[]>();
    for (const image of Object.values(WEBP_IMAGES_BY_MEDIA_ID)) {
      const slot = WEB_FILE_RE.exec(image.file) as RegExpExecArray;
      slugs.set(slot[1], [...(slugs.get(slot[1]) ?? []), slot[2]]);
    }
    expect(slugs.size).toBe(10);
    for (const [slug, slots] of slugs) expect(slots.sort(), slug).toEqual(["1", "2"]);
  });

  it("allowlists exactly those 20 files — no og cards, no other object, no patterns", () => {
    expect(COMMUNITY_WEBP_ALLOWLIST.size).toBe(20);
    expect([...COMMUNITY_WEBP_ALLOWLIST].sort()).toEqual(
      Object.values(WEBP_IMAGES_BY_MEDIA_ID)
        .map((image) => image.file)
        .sort(),
    );
    for (const file of COMMUNITY_WEBP_ALLOWLIST) {
      expect(file, file).toMatch(WEB_FILE_RE);
      expect(file, file).not.toContain("og-1200x630");
      expect(file, file).not.toContain("/");
      expect(file, file).not.toContain("..");
    }
    // The pre-existing object in the same prefix is NOT ours to proxy.
    expect(COMMUNITY_WEBP_ALLOWLIST.has("strauss-western-signin-unsplash.webp")).toBe(false);
  });

  it("serves the 10 og cards as absolute public-media URLs at their real 1200x630", () => {
    expect(OG_WEBP_SLUGS).toHaveLength(10);
    expect([...OG_WEBP_SLUGS].sort()).toEqual(Object.keys(ARTICLE_SEO).sort());
    expect([OG_IMAGE_WIDTH, OG_IMAGE_HEIGHT]).toEqual([1200, 630]);
    for (const slug of OG_WEBP_SLUGS) {
      const url = ogWebpUrl(slug) as string;
      expect(url).toBe(`${PUBLIC_MEDIA_ORIGIN}/media/astro-public/community/${slug}-og-1200x630.webp`);
      expect(ARTICLE_SEO[slug].ogImage).toEqual({ width: 1200, height: 630 });
    }
    // Unknown slugs get no fabricated card (caller falls back to old behaviour).
    expect(ogWebpUrl("synthetic-public-one")).toBeNull();
    expect(ogWebpUrl("../../../etc/passwd")).toBeNull();
  });

  it("keeps unmapped ids on the unchanged /media/<uuid> gateway", () => {
    const other = "66666666-6666-4666-8666-666666666666";
    expect(communityWebpPath(other)).toBeNull();
    expect(communityImageSrc(other)).toBe(`/media/${other}`);
    expect(communityImageSrc("")).toBe("/media/");
    expect(communityWebpObjectUrl("essex-convicts-transportation-1-1600.webp")).toBe(
      `${PUBLIC_MEDIA_ORIGIN}/media/astro-public/community/essex-convicts-transportation-1-1600.webp`,
    );
  });
});

describe("client scripts embed the identical uuid→file map", () => {
  const expected = Object.fromEntries(
    Object.entries(WEBP_IMAGES_BY_MEDIA_ID).map(([id, image]) => [id, image.file]),
  );

  it("DISCOVER_SCRIPT's WEBP_FILE matches the server module", () => {
    expect(parseScriptWebpMap(DISCOVER_SCRIPT)).toEqual(expected);
    expect(DISCOVER_SCRIPT).toContain("function mediaSrc(id)");
    expect(DISCOVER_SCRIPT).toContain('img.setAttribute("src", mediaSrc(coverId));');
  });

  it("GUEST_SCRIPT's WEBP_FILE matches the server module", () => {
    expect(parseScriptWebpMap(GUEST_SCRIPT)).toEqual(expected);
    expect(GUEST_SCRIPT).toContain("function mediaSrc(id)");
    expect(GUEST_SCRIPT).toContain("mediaSrc(images[i])");
    // The guest script template must stay backslash-free (hygiene contract).
    expect(GUEST_SCRIPT).not.toContain("\\");
  });
});

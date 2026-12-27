// Route contract for the same-origin community WebP proxy:
// `/media/community/<file>` → https://public-media.essexfr.org/media/
// astro-public/community/<file> for EXACTLY the 20 allowlisted file names.
//
// Guardrails proven here: 404 before any upstream request for anything else
// (og cards, the pre-existing neighbour object, traversal-shaped names), no
// editorial-studio backend involvement, security headers identical to the
// /media/<uuid> gateway, and honest 503 when the upstream is wrong/unreachable.

import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../index";
import type { Env } from "../env";
import { COMMUNITY_WEBP_ALLOWLIST, WEBP_IMAGES_BY_MEDIA_ID } from "./community-webp";

const ORIGIN = "https://preview.example";
const FILE = "essex-wills-probate-before-1858-1-1600.webp";
const BYTES = new Uint8Array([0x52, 0x49, 0x46, 0x46]); // "RIFF"-ish payload
const upstreamUrl = `https://public-media.essexfr.org/media/astro-public/community/${FILE}`;

/** Env whose editorial-studio binding throws: the route must never touch it. */
function isolatedEnv(): Env {
  const fetcher = {
    fetch(): Promise<Response> {
      throw new Error("EDITORIAL_STUDIO must not be called by /media/community/");
    },
  };
  return { EDITORIAL_STUDIO: fetcher as unknown as Fetcher, INTERNAL_BINDING_SECRET: "x".repeat(20) } as Env;
}

const fetchMock = vi.fn();

afterEach(() => {
  vi.restoreAllMocks();
});

function stubUpstream(impl: (url: string) => Response | Promise<Response>): void {
  fetchMock.mockImplementation(async (input: RequestInfo | URL) => impl(String(input)));
  vi.spyOn(globalThis, "fetch").mockImplementation(fetchMock as unknown as typeof fetch);
}

describe("GET /media/community/<file>", () => {
  it("streams the allowlisted WebP from public-media with hardening headers", async () => {
    stubUpstream(
      (url) =>
        url === upstreamUrl
          ? new Response(BYTES, { status: 200, headers: { "content-type": "image/webp", "content-length": "4" } })
          : new Response("nope", { status: 404 }),
    );
    const res = await worker.fetch(
      new Request(`${ORIGIN}/media/community/${FILE}`, { headers: { cookie: "owner=secret" } }),
      isolatedEnv(),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/webp");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("referrer-policy")).toBe("no-referrer");
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(BYTES);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(upstreamUrl);
  });

  it("answers HEAD with 200 and no body", async () => {
    stubUpstream(() => new Response(BYTES, { status: 200, headers: { "content-type": "image/webp" } }));
    const res = await worker.fetch(new Request(`${ORIGIN}/media/community/${FILE}`, { method: "HEAD" }), isolatedEnv());
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/webp");
    expect(await res.text()).toBe("");
  });

  it("serves every one of the 20 allowlisted names and nothing else (404, no upstream call)", async () => {
    stubUpstream(
      (url) =>
        url.startsWith("https://public-media.essexfr.org/media/astro-public/community/")
          ? new Response(BYTES, { status: 200, headers: { "content-type": "image/webp" } })
          : new Response("nope", { status: 404 }),
    );
    const env = isolatedEnv();
    for (const file of COMMUNITY_WEBP_ALLOWLIST) {
      const res = await worker.fetch(new Request(`${ORIGIN}/media/community/${file}`), env);
      expect(res.status, file).toBe(200);
    }
    expect(fetchMock).toHaveBeenCalledTimes(20);

    const denied = [
      // og cards are absolute-URL only, deliberately not proxied.
      "essex-wills-probate-before-1858-og-1200x630.webp",
      // pre-existing neighbour object in the same prefix — not ours.
      "strauss-western-signin-unsplash.webp",
      // names that must never reach an upstream URL.
      "anything-else.webp",
      "..",
      "../env.ts",
      "%2e%2e%2fenv.ts",
      "essex-wills-probate-before-1858-1-1600.webp%00.png",
      "",
    ];
    fetchMock.mockClear();
    for (const name of denied) {
      const res = await worker.fetch(new Request(`${ORIGIN}/media/community/${name}`), env);
      expect(res.status, name).toBe(404);
      expect(res.headers.get("cache-control"), name).toBe("no-store");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps /media/<uuid> and unknown depths on their existing handlers", async () => {
    stubUpstream(() => new Response("should not be used", { status: 500 }));
    const env = isolatedEnv();
    const nested = await worker.fetch(new Request(`${ORIGIN}/media/community/deeper/file.webp`), env);
    expect(nested.status).toBe(404);
    const notCommunity = await worker.fetch(new Request(`${ORIGIN}/media/other/file.webp`), env);
    expect(notCommunity.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects non-GET/HEAD with 405 before any upstream request", async () => {
    stubUpstream(() => new Response(BYTES, { status: 200, headers: { "content-type": "image/webp" } }));
    const res = await worker.fetch(
      new Request(`${ORIGIN}/media/community/${FILE}`, { method: "POST", body: "{}" }),
      isolatedEnv(),
    );
    expect(res.status).toBe(405);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 503 (not bytes) when upstream is not a WebP or is unreachable", async () => {
    stubUpstream(() => new Response(BYTES, { status: 200, headers: { "content-type": "image/png" } }));
    const wrongType = await worker.fetch(new Request(`${ORIGIN}/media/community/${FILE}`), isolatedEnv());
    expect(wrongType.status).toBe(503);
    expect(wrongType.headers.get("cache-control")).toBe("no-store");

    vi.restoreAllMocks();
    fetchMock.mockReset();
    fetchMock.mockRejectedValue(new Error("network down"));
    vi.spyOn(globalThis, "fetch").mockImplementation(fetchMock as unknown as typeof fetch);
    const down = await worker.fetch(new Request(`${ORIGIN}/media/community/${FILE}`), isolatedEnv());
    expect(down.status).toBe(503);

    vi.restoreAllMocks();
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response("gone", { status: 404 }));
    vi.spyOn(globalThis, "fetch").mockImplementation(fetchMock as unknown as typeof fetch);
    const missing = await worker.fetch(new Request(`${ORIGIN}/media/community/${FILE}`), isolatedEnv());
    expect(missing.status).toBe(404);
  });
});

describe("allowlist source of truth", () => {
  it("is derived from the 20 mapped web images (no hand-maintained second list)", () => {
    expect([...COMMUNITY_WEBP_ALLOWLIST].sort()).toEqual(
      Object.values(WEBP_IMAGES_BY_MEDIA_ID)
        .map((image) => image.file)
        .sort(),
    );
  });
});

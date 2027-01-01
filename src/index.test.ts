import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import worker from "./index";
import type { Env } from "./env";
import { MENUBAR_SCRIPT_HASH } from "./shell/menubar-script";
import { SHELL_SCRIPT_HASH } from "./shell/script-hash";

const SERVICE_NAME = "essexfr-platform";
const ORIGIN = "https://preview.example";

/** Phase 1 golden capture (read-only; coordinator owns the fixture). */
const GOLDEN: {
  routes: Record<string, { status?: number; location?: string | null; sha256?: string; bytes?: number }>;
} = JSON.parse(readFileSync("tests/fixtures/phase1-golden.json", "utf8"));

const handleRequest = (request: Request, env?: Env): Promise<Response> => worker.fetch(request, env);

function sha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

describe("essexfr-platform foundation shell", () => {
  it("reports health", async () => {
    const res = await handleRequest(new Request(`${ORIGIN}/health`));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ status: "ok", service: SERVICE_NAME });
  });

  it("serves a noindex shell at /", async () => {
    const res = await handleRequest(new Request(`${ORIGIN}/`));
    expect(res.status).toBe(200);
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    expect(await res.text()).toContain('name="robots" content="noindex, nofollow"');
  });

  it("returns 404 JSON for unknown paths", async () => {
    const res = await handleRequest(new Request(`${ORIGIN}/nope`));
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toMatchObject({ error: "not_found" });
  });

  for (const path of ["/", "/design-system"]) {
    it(`serves the v50 noindex showcase at ${path}`, async () => {
      const res = await handleRequest(new Request(`${ORIGIN}${path}`));
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toContain("text/html");
      expect(res.headers.get("x-robots-tag")).toContain("noindex");
      const html = await res.text();
      expect(html).toContain('<nav aria-label="Main">');
      expect(html).toContain('data-menu="mysteries"');
      expect(html).toContain('href="https://essexfr.org/learning/"');
      expect(html).toContain('href="https://essexfr.org/blog"');
      expect(html).toContain('name="robots" content="noindex, nofollow"');
      expect(html).not.toContain('class="menubar"');
    });
  }

  it("defaults to the v50 shell when V50_SHELL is unset: / + /community", async () => {
    const home = await handleRequest(new Request(`${ORIGIN}/`));
    expect(home.status).toBe(200);
    const homeCsp = home.headers.get("content-security-policy") ?? "";
    // v50 CSP lists both inline scripts: the shell behaviour and the shared
    // menubar v11 behaviour.
    expect(homeCsp).toContain(`sha256-${SHELL_SCRIPT_HASH}`);
    expect(homeCsp).toContain(`sha256-${MENUBAR_SCRIPT_HASH}`);
    expect(await home.text()).toContain('<header id="top" class="site-header"');

    const community = await handleRequest(new Request(`${ORIGIN}/community`));
    // Guest Discover contract: no cookie + no backend binding configured →
    // the standalone guest page (no sidebar) with the honest 503 error state
    // and no fabricated cards.
    expect(community.status).toBe(503);
    expect(community.headers.get("content-type")).toContain("text/html");
    const html = await community.text();
    expect(html).toContain('<nav aria-label="Main">');
    expect(html).toContain("<h1>Discover</h1>");
    expect(html).not.toContain('<aside');
    expect(html).toContain('class="g-error"');
    expect(html).toContain("Search is temporarily unavailable.");
    expect(html).toContain('data-discover-items'); // grid renders, but empty
    expect(html).not.toContain('<article class="card'); // no fabricated cards
    expect(html).not.toContain('class="menubar"');
  });

  it("with V50_SHELL=off serves the Phase 1 showcase and the Phase 1 JSON 404", async () => {
    const off: Env = { V50_SHELL: "off" };

    const showcase = await handleRequest(new Request(`${ORIGIN}/`), off);
    expect(showcase.status).toBe(200);
    // Phase 1 showcase headers: exactly BASE + Content-Type, NO CSP.
    expect(showcase.headers.get("content-security-policy")).toBeNull();
    const showcaseHtml = await showcase.text();
    expect(sha256(showcaseHtml)).toBe(GOLDEN.routes.showcase.sha256);
    expect(showcaseHtml).toContain('class="menubar"');
    expect(showcaseHtml).not.toContain('class="pill-nav"');

    const community = await handleRequest(new Request(`${ORIGIN}/community`), off);
    expect(community.status).toBe(404);
    expect(community.headers.get("content-type")).toContain("application/json");
    const communityBody = await community.text();
    expect(sha256(communityBody)).toBe(GOLDEN.routes["community-phase1"].sha256);
    expect(JSON.parse(communityBody)).toEqual({ error: "not_found", service: SERVICE_NAME });
    expect(communityBody).not.toContain("<html");
  });

  it("keeps /health unchanged with the flag off", async () => {
    const res = await handleRequest(new Request(`${ORIGIN}/health`), { V50_SHELL: "off" });
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(sha256(body)).toBe(GOLDEN.routes.health.sha256);
    expect(JSON.parse(body)).toEqual({ status: "ok", service: SERVICE_NAME });
  });
});

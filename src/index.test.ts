import { describe, expect, it } from "vitest";
import worker from "./index";

const SERVICE_NAME = "essexfr-platform";
const handleRequest = (request: Request): Promise<Response> => worker.fetch(request);

describe("essexfr-platform foundation shell", () => {
  it("reports health", async () => {
    const res = await handleRequest(new Request("https://preview.example/health"));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ status: "ok", service: SERVICE_NAME });
  });

  it("serves a noindex shell at /", async () => {
    const res = await handleRequest(new Request("https://preview.example/"));
    expect(res.status).toBe(200);
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    expect(await res.text()).toContain('name="robots" content="noindex, nofollow"');
  });

  it("returns 404 JSON for unknown paths", async () => {
    const res = await handleRequest(new Request("https://preview.example/nope"));
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toMatchObject({ error: "not_found" });
  });

  for (const path of ["/", "/design-system"]) {
    it(`serves the noindex showcase at ${path}`, async () => {
      const res = await handleRequest(new Request(`https://preview.example${path}`));
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toContain("text/html");
      expect(res.headers.get("x-robots-tag")).toContain("noindex");
      const html = await res.text();
      expect(html).toContain('class="menubar"');
      expect(html).toContain('href="https://essexfr.org/blog"');
      expect(html).toContain('name="robots" content="noindex, nofollow"');
    });
  }
});

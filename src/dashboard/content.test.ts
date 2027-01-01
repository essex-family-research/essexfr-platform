// Integrator — the signed-in content-page wrapper (CONTRACT §Integrator):
// Discover / My research / Write / blog article render inside the dashboard
// shell with `wide` layout, carrying the design-system classes the content
// needs and its own stylesheet + script.

import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { renderDashboardContent } from "./content";
import { DASHBOARD_SCRIPT_HASH } from "./shell";
import { MENUBAR_SCRIPT_HASH } from "../shell/menubar-script";
import type { DashboardUser } from "./types";

const USER: DashboardUser = {
  displayName: "Synthetic Owner",
  username: "syn_owner",
  email: "",
  avatarUrl: null,
  avatarTheme: "wine",
  role: "OWNER",
};

const MAIN = `<section class="page-section section--surface"><div class="wrap"><h1>Find research that helps yours.</h1></div></section>`;

describe("renderDashboardContent", () => {
  it("renders the dashboard shell with the wide content layout", () => {
    const html = renderDashboardContent({
      title: "Community",
      user: USER,
      activeNav: "discover",
      main: MAIN,
      contentCss: ".page-section { color: red; }",
    });
    expect(html).toContain('<aside class="dash-side"');
    expect(html).toContain('class="dash-content dash-content--wide"');
    expect(html).toContain('class="dash-wrap dash-wrap--wide"');
    // Content fragment is preserved verbatim.
    expect(html).toContain("<h1>Find research that helps yours.</h1>");
    expect(html).toContain('class="page-section section--surface"');
  });

  it("marks the active nav item with aria-current", () => {
    const html = renderDashboardContent({
      title: "My research",
      user: USER,
      activeNav: "research",
      main: MAIN,
      contentCss: "",
    });
    const active = html.match(/class="dash-nav-link is-active"[^>]*aria-current="page"/g) ?? [];
    expect(active.length).toBeGreaterThanOrEqual(1);
  });

  it("injects the design system + shell + page CSS ahead of each other", () => {
    const html = renderDashboardContent({
      title: "Community",
      user: USER,
      activeNav: "discover",
      main: MAIN,
      contentCss: "/* PAGE-CSS */",
    });
    const style = html.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? "";
    // design system component classes the content relies on are present
    expect(style).toContain(".page-section");
    expect(style).toContain(".btn");
    // page stylesheet is included
    expect(style).toContain("/* PAGE-CSS */");
  });

  it("emits the dashboard shell script, the menubar script and an optional page script, all CSP-hashed", () => {
    const html = renderDashboardContent({
      title: "Community",
      user: USER,
      activeNav: "discover",
      main: MAIN,
      contentCss: "",
      extraScript: "console.log('page');",
    });
    const bodies = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    expect(bodies).toHaveLength(3);
    const digests = bodies.map((b) => createHash("sha256").update(b, "utf8").digest("base64"));
    expect(digests).toContain(DASHBOARD_SCRIPT_HASH);
    expect(digests).toContain(MENUBAR_SCRIPT_HASH);
    expect(digests).toContain(createHash("sha256").update("console.log('page');", "utf8").digest("base64"));
    // order: dashboard shell, then menubar, then the page script
    expect(digests[0]).toBe(DASHBOARD_SCRIPT_HASH);
    expect(digests[1]).toBe(MENUBAR_SCRIPT_HASH);
  });

  it("inserts headExtra (blog article script) in the head", () => {
    const html = renderDashboardContent({
      title: "Article",
      headHtml: "<title>Article — Essex Family Research</title>",
      user: USER,
      activeNav: "discover",
      main: MAIN,
      contentCss: "",
      headExtra: "<script>/* article */</script>",
    });
    const head = html.slice(0, html.indexOf("</head>"));
    expect(head).toContain("<script>/* article */</script>");
    // headExtra sits before </head>, the shell script stays in <body>
    expect(html.indexOf("<script>/* article */</script>")).toBeLessThan(
      html.indexOf("</head>"),
    );
  });

  it("carries a custom SEO head verbatim", () => {
    const html = renderDashboardContent({
      title: "Article",
      headHtml: '<meta property="og:title" content="X">',
      user: USER,
      activeNav: "discover",
      main: MAIN,
      contentCss: "",
    });
    expect(html).toContain('<meta property="og:title" content="X">');
  });

  it("passes hideBrandLogo through, keeping the logo unless asked", () => {
    const withLogo = renderDashboardContent({
      title: "My research",
      user: USER,
      activeNav: "research",
      main: MAIN,
      contentCss: "",
    });
    expect(withLogo).toContain('class="dash-logo"');
    expect(withLogo).not.toContain(
      'class="dash-side-inner dash-side-inner--nologo"',
    );

    const withoutLogo = renderDashboardContent({
      title: "Community",
      user: USER,
      activeNav: "discover",
      main: MAIN,
      contentCss: "",
      hideBrandLogo: true,
    });
    expect(withoutLogo).not.toContain('class="dash-logo');
    expect(
      withoutLogo.match(/class="dash-side-inner dash-side-inner--nologo"/g) ??
        [],
    ).toHaveLength(2);
  });

  it("escapes the display name in the shell avatar menu", () => {
    const html = renderDashboardContent({
      title: "Community",
      user: { ...USER, displayName: "<img src=x onerror=alert(1)>", username: '"><script>' },
      activeNav: "discover",
      main: MAIN,
      contentCss: "",
    });
    expect(html).not.toContain("<img src=x onerror=alert(1)>");
    expect(html).not.toContain('"><script>');
  });
});

// No mock seed data, dead scripts or fake effects ship (spec V501-R7, AC-01.3).
// Scans every non-test source file in src/ (the complete Worker bundle input)
// and the rendered shell pages for the mockup's fabricated people, titles,
// counts and notification/effect identifiers, and checks the one inline
// script for forbidden APIs.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { renderShellPage } from "./shell";
import { SHELL_SCRIPT } from "./shell-script";
import { renderShowcasePage } from "../design/render";
import { renderCommunityNotFoundPage, renderCommunityPage } from "../community/pages";
import { renderGuestCommunityPage } from "../community/guest";

function collectTs(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) collectTs(full, out);
    else if (entry.endsWith(".ts") && !entry.endsWith(".test.ts")) out.push(full);
  }
  return out;
}

const SOURCE_FILES = collectTs("src");
const ALL_SOURCE = SOURCE_FILES.map((file) => `\n/* ${file} */\n${readFileSync(file, "utf8")}`).join("");

/** Fabricated people, titles, counts and dead-script identifiers from the mockup. */
const MOCK_PATTERNS: ReadonlyArray<[string, RegExp]> = [
  ["mock person Patricia Reynolds", /Patricia Reynolds/],
  ["mock person John Wood", /John Wood/],
  ["mock person Linda Henry", /Linda Henry/],
  ["mock person David Harris", /David Harris/],
  ["mock person Michael Berress", /Michael Berress/],
  ["fake live toast", /New match found/],
  ["fake match label", /Strong match/],
  ["fake result count", /researchers found/],
  ["fake room counts", /\b(128|86|214|97) members\b/],
  ["fake activity copy", /churchwardens' accounts|added photographs of Essex parishes/],
  ["fake chat seed", /share an interest in Essex parish records/],
  ["mock article title", /Wood families of North Essex|Reading an Essex parish through its wills|A Wood family settlement in North Essex|Reynolds family of Wethersfield|Parish mortgage records/],
  ["mock role labels", /Local history researcher|Document historian|Parish records researcher/],
  ["notification bell", /bellbadge|bellwrap|bellSwing|\bnotif-popover\b/],
  ["dead collections menu script", /collectionsMenu/],
  ["mock decorative effects", /countUp|kenburns/],
  ["hash router", /hashchange|location\.hash/],
  ["placeholder site page", /\bsitepage\b|backCommunity/],
  ["mock card counts", /♡\s*\d+|◯\s*\d+/],
  ["data-url image", /data:image\//],
];

function expectNoMock(text: string, where: string): void {
  for (const [label, pattern] of MOCK_PATTERNS) {
    expect(pattern.test(text), `${label} found in ${where}`).toBe(false);
  }
}

const RENDERED: ReadonlyArray<[string, string]> = [
  [
    "shell public (home)",
    renderShellPage({ title: "Home", context: "public", active: "home", currentPath: "/", main: "<p>Sample</p>" }),
  ],
  [
    "shell app anonymous",
    renderShellPage({ title: "Community", context: "app", active: "community", currentPath: "/community", owner: null, main: "" }),
  ],
  [
    "shell app owner",
    renderShellPage({
      title: "Wall",
      context: "app",
      active: "community",
      currentPath: "/wall",
      owner: { displayName: "Session Owner" },
      main: "",
    }),
  ],
  ["community anonymous", renderCommunityPage()],
  [
    "community discover feed (synthetic view)",
    renderCommunityPage({
      view: {
        q: null,
        kind: null,
        facet: null,
        cursor: null,
        items: [
          {
            articleId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
            slug: "synthetic-route-card",
            title: "Synthetic route card",
            excerpt: "A synthetic excerpt for the scan.",
            coverMediaId: "22222222-2222-4222-8222-222222222222",
            author: { displayName: "Synthetic Owner", initials: "SO" },
            facets: [{ kind: "SURNAME", slug: "synthetic-surname", label: "Synthetic Surname" }],
            publishedAt: "2026-12-26T09:30:00.000Z",
            updatedAt: "2026-12-26T09:30:00.000Z",
          },
        ],
        nextCursor: "c29tZS1jdXJzb3I",
        themeFacets: [{ kind: "THEME", slug: "synthetic-theme", label: "Synthetic Theme", count: 1 }],
        error: null,
      },
    }),
  ],
  [
    "community signed-in (dashboard shell)",
    renderCommunityPage({
      dashboard: {
        displayName: "Session Owner",
        username: "sessionowner",
        email: "owner@synthetic.invalid",
        avatarUrl: null,
        avatarTheme: "wine",
        role: "OWNER",
      },
    }),
  ],
  [
    "community guest (synthetic view)",
    renderGuestCommunityPage({
      view: {
        q: null,
        kind: null,
        facet: null,
        cursor: null,
        items: [
          {
            articleId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
            slug: "synthetic-guest-card",
            title: "Synthetic guest card",
            excerpt: "A synthetic excerpt for the guest scan.",
            coverMediaId: "22222222-2222-4222-8222-222222222222",
            mediaIds: ["22222222-2222-4222-8222-222222222222", "33333333-3333-4333-8333-333333333333"],
            readingMinutes: 4,
            author: { displayName: "Synthetic Owner", initials: "SO" },
            facets: [{ kind: "SURNAME", slug: "synthetic-surname", label: "Synthetic Surname" }],
            publishedAt: "2026-12-26T09:30:00.000Z",
            updatedAt: "2026-12-26T09:30:00.000Z",
          },
        ],
        nextCursor: "c29tZS1jdXJzb3I",
        themeFacets: [{ kind: "THEME", slug: "synthetic-theme", label: "Synthetic Theme", count: 1 }],
        error: null,
      },
    }),
  ],
  ["community guest (empty)", renderGuestCommunityPage()],
  ["community 404", renderCommunityNotFoundPage()],
  ["showcase v50", renderShowcasePage("v50")],
  ["showcase legacy", renderShowcasePage("legacy")],
];

describe("no mock seed data or dead mock scripts ship", () => {
  it("scans the complete bundled source tree", () => {
    expect(SOURCE_FILES.length).toBeGreaterThan(10);
    expectNoMock(ALL_SOURCE, "src/ non-test sources");
  });

  it("renders no mock content on the shell, community, 404 or showcase pages", () => {
    for (const [name, html] of RENDERED) expectNoMock(html, name);
  });

  it("keeps the shell renderer/script free of decorative observers (reveal lives only in the approved guest Discover script)", () => {
    for (const file of ["src/shell/shell.ts", "src/shell/shell-script.ts"]) {
      const source = readFileSync(file, "utf8");
      expect(/IntersectionObserver/.test(source), `IntersectionObserver in ${file}`).toBe(false);
    }
  });

  it("keeps the inline shell script free of forbidden APIs and fake effects", () => {
    expect(SHELL_SCRIPT.length).toBeGreaterThan(500);
    const forbidden: ReadonlyArray<[string, RegExp]> = [
      ["setInterval", /\bsetInterval\s*\(/],
      ["requestAnimationFrame", /\brequestAnimationFrame\s*\(/],
      ["eval", /\beval\s*\(/],
      ["innerHTML", /\binnerHTML\b/],
      ["outerHTML", /\bouterHTML\b/],
      ["insertAdjacentHTML", /\binsertAdjacentHTML\b/],
      ["fetch", /\bfetch\s*\(/],
      ["XMLHttpRequest", /\bXMLHttpRequest\b/],
      ["location.hash", /\blocation\.hash\b/],
      ["hashchange", /\bhashchange\b/],
      ["localStorage", /\blocalStorage\b/],
      ["sessionStorage", /\bsessionStorage\b/],
      ["bell or notification", /\bbell|notification/i],
      ["search hint rotation", /\bhints?\b|\bplaceholder\b/i],
      ["closing script tag", /<\/script>/i],
    ];
    for (const [label, pattern] of forbidden) {
      expect(pattern.test(SHELL_SCRIPT), `${label} found in SHELL_SCRIPT`).toBe(false);
    }
    // Only the mega hover-close grace and the toast auto-hide are timed.
    const delays = Array.from(SHELL_SCRIPT.matchAll(/setTimeout\s*\([^,]+,\s*(\d+)\s*\)/g), (m) => Number(m[1]));
    expect(delays.length).toBeGreaterThan(0);
    for (const delay of delays) expect([180, 5200]).toContain(delay);
  });

  it("keeps the shell modules free of HTML-string injection and timers", () => {
    for (const file of ["src/shell/shell.ts", "src/shell/shell-script.ts", "src/shell/overlays.ts", "src/community/pages.ts"]) {
      const source = readFileSync(file, "utf8");
      expect(/\.innerHTML\s*=|\bouterHTML\s*=/.test(source), `innerHTML assignment in ${file}`).toBe(false);
      expect(/\bsetInterval\s*\(/.test(source), `setInterval in ${file}`).toBe(false);
    }
  });
});

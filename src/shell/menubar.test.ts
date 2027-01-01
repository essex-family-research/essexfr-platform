/**
 * Menubar v11 component contract (src/shell/menubar.ts) — the ONE shared
 * menubar: guest vs logged-in states, mockup v11 structure, real hrefs only,
 * aria wiring, one-line Create-account pill, burger panel contents, escaping,
 * and the account mega's real destinations (notifications/profile/sign-out).
 */
import { describe, expect, it } from "vitest";
import { renderMenubar, shellResearchLinks, type MenubarOptions } from "./menubar";
import { MENUBAR_CSS } from "./menubar-css";
import {
  ACCOUNT_LINKS,
  EXTERNAL_ALLOWLIST,
  INTERNAL_ALLOWLIST,
  LOGIN_HREF,
  MEGA_PANELS,
  MENUBAR_ITEMS,
  SIGNUP_HREF,
} from "./nav";

const guest: MenubarOptions = { account: null, active: "community", currentPath: "/community" };

function attrs(html: string, re: RegExp): RegExpMatchArray[] {
  return [...html.matchAll(re)];
}

describe("renderMenubar — structure (mockup v11)", () => {
  it("renders exactly one fixed full-width header with the frosted bar inner", () => {
    const html = renderMenubar(guest);
    expect(html).toContain('<header class="mb-top" id="mb-top">');
    expect((html.match(/<header /g) ?? []).length).toBe(1);
    expect(html).toContain('<div class="mb-bar"><div class="mb-bar-inner">');
    expect(html).toContain('<img class="mb-logo" src="/logo-wood.svg" width="36" height="36" alt="">');
    expect(html).toContain("<span>Essex Family Research</span>");
    expect(html).toContain('href="/community"'); // brand destination preserved
  });

  it("renders the centre nav with all five items in mockup order", () => {
    const html = renderMenubar(guest);
    const nav = html.slice(html.indexOf('<nav class="mb-nav"'), html.indexOf("</nav>"));
    const order = [...nav.matchAll(/>(Home|Collections|Learning|Mysteries|Community)</g)].map((m) => m[1]);
    expect(order).toEqual(["Home", "Collections", "Learning", "Mysteries", "Community"]);
    expect(nav).toContain('class="mb-link" href="https://essexfr.org/"');
    expect(nav).toContain('class="mb-link" href="https://essexfr.org/learning/"');
    expect(nav).toContain('class="mb-link current" href="/community"');
    expect(nav).toContain('aria-current="page"');
  });

  it("menu toggles carry aria-expanded, aria-haspopup and aria-controls", () => {
    const html = renderMenubar(guest);
    expect(html).toContain(
      '<button type="button" class="mb-link mb-toggle" data-mb-menu="collections" aria-expanded="false" aria-haspopup="true" aria-controls="mb-mega-collections">Collections</button>',
    );
    expect(html).toContain(
      'data-mb-menu="mysteries" aria-expanded="false" aria-haspopup="true" aria-controls="mb-mega-mysteries"',
    );
  });

  it("renders exactly two mega sections for guests (no account mega)", () => {
    const html = renderMenubar(guest);
    expect(html).toContain('<section class="mb-mega" id="mb-mega-collections" data-mb-panel="collections"');
    expect(html).toContain('<section class="mb-mega" id="mb-mega-mysteries" data-mb-panel="mysteries"');
    expect(html).not.toContain("mb-mega-account");
    expect((html.match(/<section class="mb-mega"/g) ?? []).length).toBe(2);
  });

  it("renders the burger button wired to the panel (never removed, never a CTA)", () => {
    const html = renderMenubar(guest);
    expect(html).toContain(
      '<button type="button" class="mb-burger" data-mb-burger aria-expanded="false" aria-controls="mb-panel" aria-label="Menu">',
    );
    expect(html).toContain('class="mb-burger-open"');
    expect(html).toContain('class="mb-burger-close"');
    expect(html).toContain('<nav class="mb-mobile" id="mb-panel" aria-label="Menu">');
  });
});

describe("renderMenubar — guest state", () => {
  it("shows Sign in + Create account with the real auth routes and no avatar", () => {
    const html = renderMenubar(guest);
    expect(html).toContain(`<a class="mb-signin" href="${LOGIN_HREF}">Sign in</a>`);
    expect(html).toContain(`<a class="mb-cta" href="${SIGNUP_HREF}">Create account</a>`);
    expect(html).not.toContain("mb-avatarbtn");
    expect(html).not.toContain("mb-mega-account");
  });

  it("panel carries Sign in + Create account and the full nav list", () => {
    const html = renderMenubar(guest);
    const panel = html.slice(html.indexOf('id="mb-panel"'));
    expect(panel).toContain(`href="${LOGIN_HREF}">Sign in</a>`);
    expect(panel).toContain(`href="${SIGNUP_HREF}">Create account</a>`);
    expect(panel).toContain(">Home</a>");
    expect(panel).toContain(">Learning</a>");
    expect(panel).toContain('>Community</a>');
    expect(panel).toContain('<p class="mb-panel-label">Collections</p>');
    expect(panel).toContain('<p class="mb-panel-label">Mysteries</p>');
    expect(panel).toContain('mb-panel-link--sub" href="https://essexfr.org/maps">Maps</a>');
    expect(panel).toContain('mb-panel-link--sub" href="https://essexfr.org/wills">Wills</a>');
    expect(panel).toContain("Core Parishes");
    expect(panel).toContain("Ring Project");
    expect(panel).toContain("All Mysteries");
  });
});

describe("renderMenubar — logged-in state", () => {
  const logged: MenubarOptions = {
    account: { displayName: "Benjamin Wood", username: "bjmw123" },
    active: null,
    currentPath: "/wall",
  };

  it("replaces the auth actions with the black avatar circle + triangle", () => {
    const html = renderMenubar(logged);
    expect(html).toContain('class="mb-avatarbtn"');
    expect(html).toContain('aria-label="Account menu for Benjamin Wood @bjmw123"');
    expect(html).toContain('<span class="mb-avatar" aria-hidden="true">');
    expect(html).toContain('<span class="mb-tri" aria-hidden="true">');
    expect(html).not.toContain("mb-signin");
    expect(html).not.toContain("mb-cta");
  });

  it("opens a full-width account mega with name, @handle and the real links", () => {
    const html = renderMenubar(logged);
    expect(html).toContain('<section class="mb-mega" id="mb-mega-account" data-mb-panel="account"');
    expect(html).toContain('<span class="mb-big">Benjamin Wood</span>');
    expect(html).toContain('<p class="mb-handle">@bjmw123</p>');
    expect(html).toContain('<p class="mb-kicker">Your account</p>');
    expect(html).toContain('<p class="mb-kicker">Session</p>');
    for (const link of ACCOUNT_LINKS) {
      expect(html).toContain(`href="${link.href}">${link.label}</a>`);
    }
    // Sign Out is a REAL POST through the existing logout route, never "#".
    expect(html).toContain(
      '<form class="mb-signout" method="post" action="/wall/logout"><button type="submit" class="mb-small">Sign Out</button></form>',
    );
  });

  it("keeps NO auth actions anywhere in a signed-in panel", () => {
    const html = renderMenubar(logged);
    expect(html).not.toContain(`href="${LOGIN_HREF}"`);
    expect(html).not.toContain(`href="${SIGNUP_HREF}"`);
  });

  it("omits the handle line honestly when the session has no username", () => {
    const html = renderMenubar({
      account: { displayName: "Solo Researcher", username: null },
    });
    expect(html).toContain("<span class=\"mb-big\">Solo Researcher</span>");
    expect(html).not.toContain("mb-handle");
    expect(html).toContain('aria-label="Account menu for Solo Researcher"');
  });

  it("dash:true tags the header mb-top--dash (CSS hook: burger <=1023)", () => {
    const dash = renderMenubar({ ...logged, dash: true });
    expect(dash).toContain('<header class="mb-top mb-top--dash" id="mb-top">');
    const shell = renderMenubar(logged);
    expect(shell).toContain('<header class="mb-top" id="mb-top">');
    expect(shell).not.toContain("mb-top--dash");
  });

  it("the account mega + avatar render at EVERY width (no display:none anywhere)", () => {
    // D1 regression guard: MENUBAR_CSS never hides .mb-mega / the avatar,
    // so a phone tap always opens a visible account menu.
    expect(MENUBAR_CSS).not.toMatch(/\.mb-mega\s*\{[^}]*display:\s*none/);
    expect(MENUBAR_CSS).not.toMatch(/\.mb-avatarbtn\s*\{[^}]*display:\s*none/);
    expect(MENUBAR_CSS).not.toContain(".mb-mega { display: none; }");
  });
});

describe("renderMenubar — mega content uses only real destinations", () => {
  it("every mega href is allowlisted and never a bare #", () => {
    const html = renderMenubar({
      account: { displayName: "Benjamin Wood", username: "bjmw123" },
    });
    const allow = new Set([...EXTERNAL_ALLOWLIST, ...INTERNAL_ALLOWLIST]);
    const hrefs = attrs(html, /href="([^"]+)"/g).map((m) => m[1]);
    expect(hrefs.length).toBeGreaterThan(10);
    for (const href of hrefs) {
      expect(href).not.toBe("#");
      expect(allow.has(href), `href ${href} not allowlisted`).toBe(true);
    }
  });

  it("mega columns match MEGA_PANELS labels and links in order (lead = mb-big)", () => {
    const html = renderMenubar(guest);
    for (const panel of MEGA_PANELS) {
      for (const column of panel.columns) {
        expect(html).toContain(`<p class="mb-kicker">${column.label}</p>`);
        for (const link of column.links) {
          const cls = link.lead === true ? "mb-big" : "mb-small";
          const label = link.label.replace(/&/g, "&amp;");
          expect(html).toContain(`<a class="${cls}" href="${link.href}">${label}</a>`);
        }
      }
    }
  });

  it("nav labels and hrefs match MENUBAR_ITEMS exactly", () => {
    const html = renderMenubar({ account: null });
    for (const item of MENUBAR_ITEMS) {
      if (item.kind === "link") {
        expect(html).toContain(`href="${item.href}">${item.label}</a>`);
      } else {
        expect(html).toContain(`data-mb-menu="${item.id}"`);
        expect(html).toContain(`aria-controls="mb-mega-${item.id}"`);
        expect(html).toContain(`>${item.label}</button>`);
      }
    }
  });
});

describe("renderMenubar — aria-current and research panel", () => {
  it("marks Community aria-current=page on /community and =true on /community/:slug", () => {
    const onFeed = renderMenubar({ account: null, active: "community", currentPath: "/community" });
    expect(onFeed).toMatch(/class="mb-link current" href="\/community" aria-current="page"/);
    const onArticle = renderMenubar({ account: null, active: "community", currentPath: "/community/some-slug" });
    expect(onArticle).toMatch(/class="mb-link current" href="\/community" aria-current="true"/);
    const home = renderMenubar({ account: null, active: "home", currentPath: "/" });
    expect(home).toMatch(/class="mb-link current" href="https:\/\/essexfr\.org\/" aria-current="true"/);
  });

  it("shell research group lists exactly the available sidebar destinations", () => {
    const links = shellResearchLinks();
    expect(links.map((l) => l.href)).toEqual(["/community", "/wall", "/editor", "/wall/profile"]);
    const html = renderMenubar({ account: null, researchLinks: shellResearchLinks() });
    const panel = html.slice(html.indexOf('id="mb-panel"'));
    expect(panel).toContain('<p class="mb-panel-label">Your research</p>');
    expect(panel).toContain('href="/community">Discover</a>');
    expect(panel).toContain('href="/wall">My research</a>');
    expect(panel).toContain('href="/editor">Write / Editor</a>');
    expect(panel).toContain('href="/wall/profile">Settings</a>');
  });
});

describe("renderMenubar — escaping and hygiene", () => {
  it("escapes hostile display names and handles everywhere", () => {
    const html = renderMenubar({
      account: { displayName: '<img src=x onerror="p()">', username: '"><script>x</script>' },
    });
    expect(html).not.toContain('<img src=x onerror');
    expect(html).not.toContain("<script>x");
    expect(html).toContain("&lt;img src=x onerror=");
    expect(html).toContain("@&quot;&gt;&lt;script&gt;");
  });

  it("uses only 24x24 aria-hidden SVGs and no glyph characters as icons", () => {
    const html = renderMenubar({
      account: { displayName: "Benjamin Wood", username: "bjmw123" },
    });
    const svgs = attrs(html, /<svg[^>]*>/g).map((m) => m[0]);
    expect(svgs.length).toBeGreaterThanOrEqual(3); // person + 2 burger icons
    for (const svg of svgs) {
      expect(svg).toContain('viewBox="0 0 24 24"');
      expect(svg).toContain('aria-hidden="true"');
      expect(svg).toContain('focusable="false"');
    }
    // burger uses SVG strokes, never ☰ / ≡ glyph characters
    expect(html).not.toContain("☰");
    expect(html).not.toContain("≡");
  });

  it("every button inside the bar declares an explicit type", () => {
    const html = renderMenubar({
      account: { displayName: "Benjamin Wood", username: "bjmw123" },
    });
    for (const button of attrs(html, /<button[^>]*>/g).map((m) => m[0])) {
      expect(button).toMatch(/type="(button|submit)"/);
    }
    expect(html).toContain('<button type="button" class="mb-link mb-toggle"');
    expect(html).toContain('<button type="button" class="mb-burger"');
    expect(html).toContain('<button type="submit" class="mb-small">Sign Out');
  });
});

/**
 * Platform chrome adapter contract (src/shell/menubar.ts): thin wiring over
 * the pinned canonical Design System Menubar/Footer artifacts. Proves the
 * canonical chrome is what renders (no second menubar implementation), with
 * platform-only guest/member session state, environment-aware URLs,
 * current/aria wiring, real POST sign-out, real notifications/profile links,
 * mobile dashboard groups and the signed-in footer variant.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PLATFORM_NAVIGATION,
  platformFooterConfig,
  renderFooter,
  renderMenubar,
  resolvePlatformChromeHref,
  shellResearchLinks,
  type MenubarOptions,
} from "./menubar";
import {
  LOGIN_HREF,
  NOTIFICATIONS_HREF,
  PROFILE_HREF,
  SIGNOUT_ACTION,
  SIGNUP_HREF,
} from "./nav";
import { FOOTER_CONFIG } from "../generated/design-system/footer.mjs";
import { NAVIGATION } from "../generated/design-system/menubar.mjs";

const guest: MenubarOptions = { account: null, active: "community", currentPath: "/community" };
const member: MenubarOptions = {
  account: { displayName: "Benjamin Wood", username: "bjmw123" },
  active: null,
  currentPath: "/wall",
};

function region(html: string, start: string, end: string): string {
  const from = html.indexOf(start);
  expect(from, `missing region start ${start}`).toBeGreaterThanOrEqual(0);
  const to = html.indexOf(end, from);
  expect(to, `missing region end ${end} after ${start}`).toBeGreaterThan(from);
  return html.slice(from, to + end.length);
}

function hrefsOf(markup: string): string[] {
  return [...markup.matchAll(/href="([^"]*)"/g)].map((match) => match[1]);
}

describe("adapter over the canonical generated artifacts", () => {
  it("imports the pinned generated Menubar/Footer and does not implement its own menubar markup", () => {
    const source = readFileSync("src/shell/menubar.ts", "utf8");
    expect(source).toContain("../generated/design-system/menubar.mjs");
    expect(source).toContain("../generated/design-system/footer.mjs");
    expect(source).toContain("../generated/design-system/icons.mjs");
    expect(source).toContain("renderMenubarFromConfig");
    expect(source).toContain("renderFooterFromConfig");
    // the retired local menubar markup/data/classes are gone
    for (const legacy of [
      "<header class=",
      "mb-top",
      "mb-link",
      "mb-mega",
      "mb-burger",
      "data-mb-menu",
      "MENUBAR_ITEMS",
      "MEGA_PANELS",
    ]) {
      expect(source, legacy).not.toContain(legacy);
    }
  });

  it("uses the canonical navigation/footer config with platform-only URL and active wiring", () => {
    expect(PLATFORM_NAVIGATION.labels).toEqual(NAVIGATION.labels);
    const community = PLATFORM_NAVIGATION.primary.find((item) => item.id === "community");
    expect(community).toMatchObject({
      type: "link",
      href: "",
      hrefPlaceholder: "community",
      activeFor: "community",
    });
    // primary links are the canonical labels/order
    expect(PLATFORM_NAVIGATION.primary.map((item) => item.label)).toEqual(
      NAVIGATION.primary.map((item) => item.label),
    );
    // footer columns keep the canonical titles/text, with the platform sign-up link
    const cfg = platformFooterConfig();
    expect(cfg.columns.map((column) => column.title)).toEqual(
      FOOTER_CONFIG.columns.map((column) => column.title),
    );
    const about = cfg.columns[1]?.links ?? [];
    expect(about[about.length - 1]).toEqual({ label: "Create account", href: "/wall/signup" });
  });

  it("resolves canonical relative public links to the main site and keeps platform routes same-origin", () => {
    expect(resolvePlatformChromeHref("/")).toBe("https://essexfr.org/");
    expect(resolvePlatformChromeHref("/maps/")).toBe("https://essexfr.org/maps/");
    expect(resolvePlatformChromeHref("/wills/")).toBe("https://essexfr.org/wills/");
    expect(resolvePlatformChromeHref("/learning/")).toBe("https://essexfr.org/learning/");
    expect(resolvePlatformChromeHref("/mysteries/#core-parishes")).toBe(
      "https://essexfr.org/mysteries/#core-parishes",
    );
    expect(resolvePlatformChromeHref("/learning/phillimore-atlas-and-the-borders-of-essex/")).toBe(
      "https://essexfr.org/learning/phillimore-atlas-and-the-borders-of-essex/",
    );
    for (const href of ["/community", "/community/slug", "/wall", "/wall/profile", "/editor"]) {
      expect(resolvePlatformChromeHref(href), href).toBe(href);
    }
    expect(resolvePlatformChromeHref("https://essexfr.org/about")).toBe("https://essexfr.org/about");
    expect(resolvePlatformChromeHref("#main")).toBe("#main");
    expect(resolvePlatformChromeHref("")).toBe("");
  });
});

describe("renderMenubar — canonical guest state", () => {
  const html = renderMenubar(guest);

  it("renders the canonical shared header markup (not the retired local one)", () => {
    expect(html).toContain(
      '<header id="top" class="site-header" data-menubar data-menubar-session="guest" data-session-state="guest">',
    );
    expect((html.match(/<header /g) ?? []).length).toBe(1);
    expect(html).toContain('<div class="bar">');
    expect(html).toContain('<div class="barInner">');
    expect(html).not.toContain("mb-top");
    expect(html).not.toContain('class="mb-nav"');
    expect(html).not.toContain("data-mb-menu");
    expect(html).not.toContain('id="mb-mega-');
    expect(html).not.toContain('id="mb-panel"');
  });

  it("renders the canonical brand lockup with the canonical logo assets", () => {
    expect(html).toContain(
      '<a class="brand" href="https://essexfr.org/" aria-label="Essex Family Research — home">',
    );
    expect(html).toContain('class="logoImg"');
    expect(html).toContain('src="/wood-logo-288.webp"');
    expect(html).toContain('srcset="/wood-logo-144.webp 144w, /wood-logo-288.webp 288w"');
    expect(html).toContain("<span>Essex Family Research</span>");
  });

  it("renders the canonical primary nav with environment-aware hrefs and active Community", () => {
    const nav = region(html, '<nav aria-label="Main">', "</nav>");
    const order = [...nav.matchAll(/>(Home|Collections|Learning|Mysteries|Community)</g)].map(
      (m) => m[1],
    );
    expect(order).toEqual(["Home", "Collections", "Learning", "Mysteries", "Community"]);
    expect(nav).toContain('<a href="https://essexfr.org/">Home</a>');
    expect(nav).toContain('<a href="https://essexfr.org/learning/">Learning</a>');
    expect(nav).toContain('<a href="/community" class="current" aria-current="page">Community</a>');
    expect(nav).toContain(
      '<button type="button" data-menu="collections" aria-haspopup="true" aria-expanded="false" aria-controls="mega-collections">Collections</button>',
    );
    expect(nav).toContain(
      '<button type="button" data-menu="mysteries" aria-haspopup="true" aria-expanded="false" aria-controls="mega-mysteries">Mysteries</button>',
    );
  });

  it("renders the canonical mega panels with mapped public links (no dead or empty hrefs)", () => {
    const collections = region(html, '<section class="mega" id="mega-collections" inert>', "</section>");
    expect(collections).toContain('<p class="kicker">Explore Collections</p>');
    expect(collections).toContain('<a class="big" href="https://essexfr.org/maps/">Maps</a>');
    expect(collections).toContain('<a class="big" href="https://essexfr.org/wills/">Wills</a>');
    expect(collections).toContain('<a href="https://essexfr.org/search">Search all records</a>');
    expect(collections).toContain('<a href="https://www.essexarchivesonline.co.uk/">Archives</a>');
    expect(collections).toContain(
      '<a href="https://essexfr.org/learning/phillimore-atlas-and-the-borders-of-essex/">Map guides</a>',
    );
    const mysteries = region(html, '<section class="mega" id="mega-mysteries" inert>', "</section>");
    expect(mysteries).toContain(
      '<a class="big" href="https://essexfr.org/mysteries/#core-parishes">Core Parishes</a>',
    );
    expect(mysteries).toContain(
      '<a class="big" href="https://essexfr.org/mysteries/#ring-project">Ring Project</a>',
    );
    expect(mysteries).toContain('<a class="big" href="https://essexfr.org/mysteries/">All Mysteries</a>');
    expect(mysteries).toContain('<a href="/community">Contribute a clue</a>');
    // No canonical relative public path leaks onto the platform origin.
    for (const href of hrefsOf(html)) {
      expect(href, "empty href").not.toBe("");
      expect(href, "hash-only href").not.toBe("#");
      expect(href).not.toMatch(/^\/(maps|wills|learning|mysteries)\b/);
    }
  });

  it("shows guest Sign in + Create account in the canonical bar and mobile panel", () => {
    const account = region(html, '<div class="account">', "</div>");
    expect(account).toContain(`<a class="signin" href="${LOGIN_HREF}">Sign in</a>`);
    expect(account).toContain(`<a class="cta" href="${SIGNUP_HREF}">Create account</a>`);
    const mobile = region(html, '<section class="mega" id="mega-mobile"', "</section>");
    expect(mobile).toContain(`<a class="signin" href="${LOGIN_HREF}">Sign in</a>`);
    expect(mobile).toContain(`<a class="cta" href="${SIGNUP_HREF}">Create account</a>`);
    // canonical mobile community link carries the platform active state
    expect(mobile).toContain('<a class="big" href="/community" aria-current="page">Community</a>');
  });

  it("keeps the real Notifications + Profile destinations in the canonical account mega", () => {
    const accountMega = region(html, '<section class="mega" id="mega-account" inert>', "</section>");
    expect(accountMega).toContain(
      `<a href="${NOTIFICATIONS_HREF}">Notifications <span aria-hidden="true">&rsaquo;</span></a>`,
    );
    expect(accountMega).toContain(`<a href="${PROFILE_HREF}">Profile</a>`);
    expect(accountMega).toContain("Your account");
    // no link to the main-site /account page ever renders
    expect(html).not.toContain("https://essexfr.org/account");
    // no sign-out form/link for a guest
    expect(html).not.toContain(SIGNOUT_ACTION);
  });

  it("exposes the canonical inert panels and menu trigger ARIA wiring", () => {
    expect(html).toContain('id="mega-collections" inert');
    expect(html).toContain('id="mega-mysteries" inert');
    expect(html).toContain('id="mega-account" inert');
    expect(html).toContain('id="mega-mobile" aria-label="Menu" inert');
    expect(html).toContain(
      'data-menu="account" aria-haspopup="true" aria-expanded="false" aria-controls="mega-account"',
    );
    expect(html).toContain(
      'data-menu="mobile" aria-haspopup="true" aria-expanded="false" aria-controls="mega-mobile"',
    );
  });
});

describe("renderMenubar — canonical authenticated member state", () => {
  const html = renderMenubar(member);

  it("renders the real session name and @handle in the canonical account mega", () => {
    expect(html).toContain('data-menubar-session="{&quot;logged&quot;:true');
    expect(html).toContain("data-session-state=\"authenticated\"");
    const accountMega = region(html, '<section class="mega" id="mega-account" inert>', "</section>");
    expect(accountMega).toContain(
      '<span class="big" data-account-name data-default-name="Your account">Benjamin Wood</span>',
    );
    expect(accountMega).toContain('<p class="handle" data-account-handle>@bjmw123</p>');
    expect(accountMega).toContain(`<a href="${NOTIFICATIONS_HREF}">Notifications `);
    expect(accountMega).toContain(`<a href="${PROFILE_HREF}">Profile</a>`);
  });

  it("renders Sign Out as a real same-origin POST form in the account mega and mobile panel", () => {
    expect(html).toContain(
      `<form class="site-signout" method="post" action="${SIGNOUT_ACTION}"><button type="submit" class="site-signout-btn">Sign Out</button></form>`,
    );
    expect(html).toContain(
      `<form class="site-signout site-signout--cta" method="post" action="${SIGNOUT_ACTION}"><button type="submit" class="cta">Sign Out</button></form>`,
    );
    // never a GET link to the POST-only logout route
    expect(html).not.toContain(`href="${SIGNOUT_ACTION}"`);
  });

  it("keeps the mobile panel signed-in: Profile + Sign Out only (no Sign in/Sign up links)", () => {
    const mobile = region(html, '<section class="mega" id="mega-mobile"', "</section>");
    expect(mobile).toContain(`<a class="signin" href="${PROFILE_HREF}">Profile</a>`);
    expect(mobile).toContain(`action="${SIGNOUT_ACTION}"`);
    expect(mobile).not.toContain(`href="${LOGIN_HREF}"`);
    expect(mobile).not.toContain(`href="${SIGNUP_HREF}"`);
    expect(mobile).not.toContain(">Sign in<");
    expect(mobile).not.toContain(">Create account<");
  });

  it("omits the handle line honestly when the session has no username", () => {
    const noHandle = renderMenubar({
      account: { displayName: "Solo Researcher", username: null },
      currentPath: "/wall",
    });
    expect(noHandle).toContain(
      '<span class="big" data-account-name data-default-name="Your account">Solo Researcher</span>',
    );
    expect(noHandle).toContain('<p class="handle" data-account-handle hidden></p>');
  });

  it("escapes hostile display names and handles", () => {
    const hostile = renderMenubar({
      account: { displayName: '<img src=x onerror="p()">', username: '"><script>x</script>' },
      currentPath: "/wall",
    });
    expect(hostile).not.toContain('<img src=x onerror');
    expect(hostile).not.toContain("<script>x");
    expect(hostile).toContain("&lt;img src=x onerror=&quot;p()&quot;&gt;");
    expect(hostile).toContain("@&quot;&gt;&lt;script&gt;x&lt;/script&gt;");
  });
});

describe("renderMenubar — current/aria state", () => {
  it("/community marks Community current=page", () => {
    const html = renderMenubar({ account: null, active: "community", currentPath: "/community" });
    const nav = region(html, '<nav aria-label="Main">', "</nav>");
    expect(nav).toContain('<a href="/community" class="current" aria-current="page">Community</a>');
  });

  it("/wall with active Community marks the section aria-current=true (not page)", () => {
    const html = renderMenubar({ account: null, active: "community", currentPath: "/wall" });
    const nav = region(html, '<nav aria-label="Main">', "</nav>");
    expect(nav).toContain('<a href="/community" class="current" aria-current="true">Community</a>');
    const mobile = region(html, '<section class="mega" id="mega-mobile"', "</section>");
    expect(mobile).toContain('<a class="big" href="/community" aria-current="true">Community</a>');
  });

  it("external Home is never aria-current=page on the platform origin", () => {
    const html = renderMenubar({ account: null, active: "home", currentPath: "/" });
    const nav = region(html, '<nav aria-label="Main">', "</nav>");
    expect(nav).toContain(
      '<a href="https://essexfr.org/" class="current" aria-current="true">Home</a>',
    );
    expect(nav).not.toContain('aria-current="page"');
  });

  it("no active section leaves the primary nav without aria-current", () => {
    const html = renderMenubar({ account: null, active: null, currentPath: "/wall" });
    const nav = region(html, '<nav aria-label="Main">', "</nav>");
    expect(nav).not.toContain("aria-current");
  });
});

describe("renderMenubar — platform mobile panel groups + dashboard hook", () => {
  it("shell research links keep the sidebar destinations reachable in the canonical mobile panel", () => {
    expect(shellResearchLinks().map((link) => link.href)).toEqual([
      "/community",
      "/wall",
      "/editor",
      "/wall/profile",
    ]);
    const html = renderMenubar({
      account: null,
      active: "community",
      currentPath: "/community",
      researchLinks: shellResearchLinks(),
      panelAuth: "both",
    });
    const panel = region(html, '<section class="mega" id="mega-mobile"', "</section>");
    expect(panel).toContain('<p class="kicker">Your research</p>');
    expect(panel).toContain('<a href="/community">Discover</a>');
    expect(panel).toContain('<a href="/wall">My research</a>');
    expect(panel).toContain('<a href="/editor">Write / Editor</a>');
    expect(panel).toContain('<a href="/wall/profile">Settings</a>');
    // platform group sits before the canonical auth block
    expect(panel.indexOf("Your research")).toBeLessThan(panel.indexOf("mm-auth"));
  });

  it("Admin links appear in the mobile panel with the current section marked page", () => {
    const html = renderMenubar({
      account: { displayName: "Owner Example", username: "owner" },
      currentPath: "/admin",
      adminLinks: [
        { label: "Overview", href: "/admin" },
        { label: "Wills", href: "/admin?view=wills" },
      ],
      adminCurrentHref: "/admin?view=wills",
    });
    const panel = region(html, '<section class="mega" id="mega-mobile"', "</section>");
    expect(panel).toContain('<p class="kicker">Admin</p>');
    expect(panel).toContain('<a href="/admin">Overview</a>');
    expect(panel).toContain('<a href="/admin?view=wills" aria-current="page">Wills</a>');
  });

  it("dash:true adds the site-header--dash hook; shell/guest pages keep the plain header", () => {
    const dash = renderMenubar({ ...member, dash: true });
    expect(dash).toContain('<header id="top" class="site-header site-header--dash" data-menubar');
    const plain = renderMenubar(member);
    expect(plain).toContain('<header id="top" class="site-header" data-menubar');
    expect(plain).not.toContain("site-header--dash");
  });
});

describe("renderFooter — canonical shared Footer with platform wiring", () => {
  it("renders the canonical footer structure (no duplicate hidden link row)", () => {
    const html = renderFooter();
    expect(html).toContain('<footer class="efr-footer">');
    expect(html).toContain('<div class="foot-brand">');
    expect(html).toContain('class="brand-logo"');
    expect(html).toContain('src="/logo-wood.svg"');
    expect(html).toContain("<span>Essex Family Research</span>");
    expect(html).toContain('<div class="foot-cols">');
    expect(html).not.toContain("foot-links");
    expect(html).not.toContain("site-footer");
    for (const title of ["Explore", "About", "Sources"]) {
      expect(html, title).toContain(`<h3>${title}</h3>`);
    }
  });

  it("maps public content links to the main site and Create account to /wall/signup", () => {
    const html = renderFooter();
    expect(html).toContain('<a href="https://essexfr.org/maps/">Parish maps</a>');
    expect(html).toContain('<a href="https://essexfr.org/wills/">Historic wills</a>');
    expect(html).toContain('<a href="https://essexfr.org/learning/">Learning guides</a>');
    expect(html).toContain('<a href="https://essexfr.org/mysteries/">Unsolved mysteries</a>');
    expect(html).toContain('<a href="https://essexfr.org/about">Our family story</a>');
    expect(html).toContain('<a href="https://essexfr.org/blog">Blog</a>');
    expect(html).toContain('<a href="https://essexfr.org/contact">Contact us</a>');
    expect(html).toContain('<a href="/wall/signup">Create account</a>');
    expect(html).not.toContain("Create free account");
    expect(html).not.toContain("https://essexfr.org/account");
    // no relative public path leaks onto the platform origin
    for (const href of hrefsOf(html)) {
      expect(href).not.toMatch(/^\/(maps|wills|learning|mysteries)\b/);
    }
  });

  it("signed-in app pages omit the Create account link (SHELL-R1)", () => {
    const signedIn = renderFooter({ signedIn: true });
    expect(signedIn).not.toContain("Create account");
    expect(signedIn).not.toContain('href="/wall/signup"');
    expect(signedIn).toContain("Contact us");
  });

  it("keeps the canonical Sources text and note", () => {
    const html = renderFooter();
    for (const column of FOOTER_CONFIG.columns) {
      if (column.text) expect(html).toContain(column.text);
    }
    expect(html).toContain(FOOTER_CONFIG.note);
  });
});

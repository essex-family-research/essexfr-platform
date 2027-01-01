// Integrator — wrap signed-in CONTENT pages in the dashboard shell
// (CONTRACT §Integrator).
//
// Discover (/community), My research (/wall), Write/Editor + article detail +
// import (/wall/articles/*, /wall/import), the member landing (/wall/member)
// and the public research article (/community/:slug, session only) each build a `main`
// fragment plus a page stylesheet + optional page script. When the request is
// signed in we render that SAME fragment inside the dashboard sidebar shell
// instead of the public v50 shell — content, SEO and behaviour are unchanged;
// only the chrome differs.
//
// The content pages rely on the design-system component classes
// (.page-section / .wrap / .btn / .kicker …) that `designCss()` provides, plus
// the v50 shell's shared helpers (SHELL_CSS). We inject both as `extraCss`
// ahead of the page's own stylesheet so every class resolves exactly as it did
// in the public shell. `wide: true` drops the profile page's 840px column so
// the content's full-bleed layout renders edge-to-edge.

import { designCss } from "../design/components";
import { SHELL_CSS } from "../shell/shell-css";
import { renderDashboardPage, type DashboardPageOptions } from "./shell";
import type { DashboardNav, DashboardUser } from "./types";

export interface DashboardContentOptions {
  title: string;
  /** Complete head lines (title/meta/canonical/OG/JSON-LD) — inserted verbatim. */
  headHtml?: string;
  user: DashboardUser;
  activeNav: DashboardNav;
  /** The page's own `<main>` inner markup (already built by its renderer). */
  main: string;
  /** Page-specific stylesheet (GUEST_CSS on Discover / WALL_CSS / BLOG_CSS …). */
  contentCss: string;
  /** Page script (GUEST_SCRIPT on Discover / BLOG_SCRIPT …), emitted as the 2nd <script>. */
  extraScript?: string;
  /** Extra head markup after <style> (e.g. the blog article's <script>). */
  headExtra?: string;
  /**
   * Wide content pages (Discover / My research / Write / blog article) keep
   * the default full-bleed layout (true). Admin sets false so the shared
   * shell's max-width column + padding apply, matching mockup v26 `.main`
   * (1060px wrap, never touching the sidebar or the viewport edge).
   */
  wide?: boolean;
  /** Optional body class (e.g. "admin-page" scoping the Admin workspace). */
  bodyClass?: string;
  /** Current Admin view id when activeNav is "admin". */
  adminView?: string;
  /**
   * Deprecated, ignored: the shared sidebar is brand-free by default (M3,
   * V50-04) — `renderSideInner` always emits the no-logo layout and this flag
   * changes nothing. Kept so existing callers still type-check.
   */
  hideBrandLogo?: boolean;
  /** Menubar v11 on by default; the editor page passes false. */
  menubar?: boolean;
  /** Current path for the menubar's aria-current comparison. */
  currentPath?: string;
}

/**
 * Render a signed-in content page inside the dashboard shell. Returns the full
 * HTML document; the caller serves it with a CSP listing DASHBOARD_SCRIPT_HASH
 * plus the page script's hash.
 */
export function renderDashboardContent(opts: DashboardContentOptions): string {
  const pageOpts: DashboardPageOptions = {
    title: opts.title,
    headHtml: opts.headHtml,
    user: opts.user,
    activeNav: opts.activeNav,
    main: opts.main,
    // The dashboard base resets `a { text-decoration: none }`; public-shell
    // content links relied on the BROWSER-DEFAULT underline, which the design
    // system then selectively removes for buttons/pills. Restore that default
    // FIRST (after the base, before designCss) so inline links inside text
    // blocks stay underlined (axe link-in-text-block) while .btn/.pill etc. keep
    // their own `text-decoration: none` (higher specificity, later in the cascade).
    extraCss: `a { text-decoration: underline; }\n\n${designCss()}\n\n${SHELL_CSS}\n\n${opts.contentCss}`,
    extraScript: opts.extraScript,
    headExtra: opts.headExtra,
    hideBrandLogo: opts.hideBrandLogo,
    menubar: opts.menubar,
    currentPath: opts.currentPath,
    wide: opts.wide !== false,
    bodyClass: opts.bodyClass,
    adminView: opts.adminView,
  };
  return renderDashboardPage(pageOpts);
}

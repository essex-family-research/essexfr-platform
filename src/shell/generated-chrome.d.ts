/**
 * Type declarations for the pinned Shared Design System chrome artifacts
 * under `src/generated/design-system/` (v1.0.0). The artifacts themselves
 * are canonical and must never be edited by hand; this file only types the
 * exports the platform adapter reads.
 */

declare module "*/generated/design-system/adapters/worker.mjs" {
  export const menubarCss: string;
  export const menubarScript: string;
  export const footerCss: string;
  export function renderMenubar(model: unknown): string;
  export function renderFooter(model?: unknown): string;
}

declare module "*/generated/design-system/menubar.mjs" {
  export interface ChromeNavLink {
    label: string;
    href: string;
    hrefPlaceholder?: string;
  }
  export interface ChromeMegaSection {
    kicker: string;
    variant?: "big" | "small";
    links: ChromeNavLink[];
  }
  export interface ChromeMega {
    id: string;
    label: string;
    trigger?: string;
    sections: ChromeMegaSection[];
  }
  export type ChromePrimaryItem =
    | {
        type: "link";
        id: string;
        label: string;
        href: string;
        hrefPlaceholder?: string;
        activeFor?: string;
      }
    | {
        type: "mega";
        id: string;
        label: string;
        menuId: string;
        activeFor?: string;
      };
  export interface ChromeNavigationConfig {
    brand: {
      ariaLabel: string;
      homeHref: string;
      name: string;
      logo: {
        alt: string;
        height: number;
        sizes: string;
        src: string;
        srcset: string;
        width: number;
      };
    };
    footer: unknown;
    labels: Record<string, string>;
    megas: Record<string, ChromeMega>;
    primary: ChromePrimaryItem[];
  }
  export interface ChromeSession {
    state: "guest" | "authenticated";
    name?: string;
    handle?: string;
  }
  export interface ChromeAuth {
    signInUrl: string;
    signUpUrl: string;
    profileUrl: string;
    communityUrl: string;
    signOutUrl?: string;
  }
  export interface ChromeModel {
    pathname: string;
    session: ChromeSession;
    auth: ChromeAuth;
    labels?: Record<string, string>;
  }
  export const NAVIGATION: ChromeNavigationConfig;
  export function renderMenubarFromConfig(
    config: ChromeNavigationConfig,
    model: ChromeModel,
    renderIcon: (id: string, options?: { size?: number | string }) => string,
  ): string;
}

declare module "*/generated/design-system/footer.mjs" {
  export interface ChromeFooterLink {
    label: string;
    href: string;
  }
  export interface ChromeFooterColumn {
    title: string;
    links?: ChromeFooterLink[];
    text?: string;
  }
  export interface ChromeFooterConfig {
    brandHref: string;
    brandLogo: { alt: string; height: number; src: string; width: number };
    brandName: string;
    columns: ChromeFooterColumn[];
    note: string;
  }
  export const FOOTER_CONFIG: ChromeFooterConfig;
  export function renderFooterFromConfig(config: ChromeFooterConfig): string;
}

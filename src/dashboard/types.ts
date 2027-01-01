/**
 * Shared dashboard contract types (dashboard-shell-profile, 2026-12-27).
 * Michael's Profile_Dashboard mockup translated to the server-rendered
 * platform: shell (A), summary/profile panel (B), photo/email/password
 * panels (C) and privacy/delete panels (D) all import from here so the
 * integrator can compose them without reshaping data. Do not edit in
 * worker branches — contract changes go through the integrator.
 */

export type DashboardSection =
  | "profile"
  | "photo"
  | "email"
  | "password"
  | "privacy"
  | "delete";

export type AvatarTheme = "wine" | "forest" | "bronze" | "plum";

export type DashboardNav = "discover" | "research" | "write" | "admin" | "profile";

/** Management grant values the shell may render (contract v1 UI roles). */
export type DashboardGrant = "ADMIN" | "EDITOR";

export interface DashboardUser {
  displayName: string;
  username: string | null;
  email: string;
  /** Same-origin avatar URL when a photo exists; null keeps initials. */
  avatarUrl: string | null;
  avatarTheme: AvatarTheme;
  role: "OWNER" | "MEMBER";
  /**
   * Management grant conveyed by the session DTO **for rendering only**
   * (admin v26, design §2 — authorization stays server-side). Absent or null
   * falls back to the legacy role mapping in `effectiveGrant`.
   */
  grant?: DashboardGrant | null;
}

/**
 * Effective grant used ONLY to decide what the shell renders (e.g. whether
 * the Admin nav link appears). Never an authorization decision.
 *
 * Order (design §2): a conveyed non-null `grant` wins; otherwise a legacy
 * OWNER maps to effective ADMIN for rendering (never displayed as OWNER),
 * and MEMBER renders no grant.
 */
export function effectiveGrant(user: DashboardUser): DashboardGrant | null {
  if (user.grant === "ADMIN" || user.grant === "EDITOR") return user.grant;
  return user.role === "OWNER" ? "ADMIN" : null;
}

export interface ProfileSnapshot extends DashboardUser {
  phone: string | null;
  address: string | null;
  biography: string | null;
  /** D12: discoverable defaults OFF until the member opts in. */
  discoverable: boolean;
  researchNotifications: boolean;
  deletionRequestedAt: string | null;
  deletionDueAt: string | null;
}

/** Initials colour themes, exact values from Michael's mockup. */
export const AVATAR_THEMES: Record<
  AvatarTheme,
  { label: string; bg: string; fg: string; ring: string }
> = {
  wine: { label: "Wine", bg: "#7f1028", fg: "#fdf3e7", ring: "#d8b4bd" },
  forest: { label: "Forest", bg: "#23483a", fg: "#eef5e9", ring: "#b9cfb2" },
  bronze: { label: "Bronze", bg: "#8a5a21", fg: "#fdf6e3", ring: "#e8cf9a" },
  plum: { label: "Plum", bg: "#43244a", fg: "#f6ecfa", ring: "#d3bce0" },
};

export function isAvatarTheme(value: unknown): value is AvatarTheme {
  return (
    value === "wine" ||
    value === "forest" ||
    value === "bronze" ||
    value === "plum"
  );
}

/** First + last initial, exactly as the mockup's initialsOf. */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0].charAt(0);
  const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : "";
  return (first + last).toUpperCase();
}

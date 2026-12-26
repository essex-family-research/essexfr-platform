import { describe, expect, it } from "vitest";
import { MENU_SCRIPT, menuButtonLabel, nextMenuOpen, type MenuEvent } from "./menu";

describe("menu reducer", () => {
  it("toggles open and closed on the button", () => {
    expect(nextMenuOpen(false, "toggle")).toBe(true);
    expect(nextMenuOpen(true, "toggle")).toBe(false);
  });

  it("closes on escape, outside click, link activation, and desktop resize", () => {
    const closers: MenuEvent[] = ["escape", "outside", "link", "resize-desktop"];
    for (const event of closers) {
      expect(nextMenuOpen(true, event)).toBe(false);
      expect(nextMenuOpen(false, event)).toBe(false);
    }
  });

  it("swaps the button label with the open state", () => {
    expect(menuButtonLabel(false)).toBe("Open menu");
    expect(menuButtonLabel(true)).toBe("Close menu");
  });
});

describe("menu script", () => {
  it("wires the same handlers the reducer models", () => {
    expect(MENU_SCRIPT).toContain('event.key === "Escape"');
    expect(MENU_SCRIPT).toContain("button.contains(target) || panel.contains(target)");
    expect(MENU_SCRIPT).toContain('node.tagName === "A"');
    expect(MENU_SCRIPT).toContain('window.addEventListener("resize"');
    expect(MENU_SCRIPT).toContain("DESKTOP_MIN_WIDTH");
  });

  it("keeps aria state and label in sync", () => {
    expect(MENU_SCRIPT).toContain('button.setAttribute("aria-expanded"');
    expect(MENU_SCRIPT).toContain('button.setAttribute("aria-label", label(open))');
    expect(MENU_SCRIPT).toContain('"Close menu" : "Open menu"');
  });

  it("returns focus to the button on Escape", () => {
    expect(MENU_SCRIPT).toContain('apply("escape", true)');
    expect(MENU_SCRIPT).toContain("if (refocusButton) button.focus()");
  });
});

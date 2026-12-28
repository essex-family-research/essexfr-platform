import { describe, expect, it } from "vitest";

import {
  TOAST_DISMISS_LABEL,
  TOAST_DURATION_MS,
  menuButtonLabel,
  nextMenuOpen,
  renderDropdownMenu,
  renderToastRegion,
  rovingEdge,
  rovingIndex,
} from "./overlays";

describe("nextMenuOpen", () => {
  it("toggles on toggle", () => {
    expect(nextMenuOpen(false, "toggle")).toBe(true);
    expect(nextMenuOpen(true, "toggle")).toBe(false);
  });

  it("closes on escape, outside, link and resize-desktop", () => {
    for (const event of ["escape", "outside", "link", "resize-desktop"] as const) {
      expect(nextMenuOpen(true, event)).toBe(false);
      expect(nextMenuOpen(false, event)).toBe(false);
    }
  });
});

describe("menuButtonLabel", () => {
  it("is Open menu when closed and Close menu when open", () => {
    expect(menuButtonLabel(false)).toBe("Open menu");
    expect(menuButtonLabel(true)).toBe("Close menu");
  });
});

describe("rovingIndex", () => {
  it("wraps forward", () => {
    expect(rovingIndex(0, 1, 3)).toBe(1);
    expect(rovingIndex(1, 1, 3)).toBe(2);
    expect(rovingIndex(2, 1, 3)).toBe(0);
  });

  it("wraps backward", () => {
    expect(rovingIndex(0, -1, 3)).toBe(2);
    expect(rovingIndex(1, -1, 3)).toBe(0);
    expect(rovingIndex(2, -1, 3)).toBe(1);
  });

  it("handles length 1 and larger deltas", () => {
    expect(rovingIndex(0, 1, 1)).toBe(0);
    expect(rovingIndex(0, -1, 1)).toBe(0);
    expect(rovingIndex(0, 5, 3)).toBe(2);
    expect(rovingIndex(0, -5, 3)).toBe(1);
  });
});

describe("rovingEdge", () => {
  it("returns first and last indices", () => {
    expect(rovingEdge(4, "first")).toBe(0);
    expect(rovingEdge(4, "last")).toBe(3);
    expect(rovingEdge(1, "last")).toBe(0);
  });

  it("returns -1 for length 0", () => {
    expect(rovingEdge(0, "first")).toBe(-1);
    expect(rovingEdge(0, "last")).toBe(-1);
  });
});

describe("toast constants and region", () => {
  it("pins the duration and dismiss label", () => {
    expect(TOAST_DURATION_MS).toBe(5200);
    expect(TOAST_DISMISS_LABEL).toBe("Dismiss");
  });

  it("renders exactly the one-line live region from the contract", () => {
    expect(renderToastRegion()).toBe(
      '<div class="toast-region" role="status" aria-live="polite" aria-atomic="true" data-toast-region></div>',
    );
  });

  it("contains exactly one element with a role and one with aria-live", () => {
    const html = renderToastRegion();
    expect(html.match(/role=/g)).toHaveLength(1);
    expect(html.match(/aria-live=/g)).toHaveLength(1);
    expect(html.match(/<(\w+)/g)).toHaveLength(1);
    expect(html).toContain('aria-atomic="true"');
    expect(html).toContain("data-toast-region");
  });
});

describe("renderDropdownMenu", () => {
  const options = {
    id: "sort",
    label: "Sort",
    items: [
      { label: "Newest first", href: "/community?sort=new" },
      { label: "Oldest first", href: "/community?sort=old" },
    ],
  };

  it("emits the disclosure attributes with matching ids", () => {
    const html = renderDropdownMenu(options);
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('id="menu-toggle-sort"');
    expect(html).toContain('aria-controls="menu-sort"');
    expect(html).toContain('id="menu-sort"');
    expect(html).toContain('aria-labelledby="menu-toggle-sort"');
    expect(html).toContain('type="button"');
    expect(html).toContain('class="menu-wrap"');
    expect(html).toContain("data-menu-root");
    expect(html).toContain("data-menu-toggle");
    expect(html).toContain('class="menu-toggle"');
    expect(html).toContain('class="dropdown-menu"');
    expect(html).toContain("hidden");
  });

  it("emits role=menu and one role=menuitem per item with tabindex -1", () => {
    const html = renderDropdownMenu(options);
    expect(html.match(/role="menu"/g)).toHaveLength(1);
    expect(html.match(/role="menuitem"/g)).toHaveLength(options.items.length);
    expect(html.match(/tabindex="-1"/g)).toHaveLength(options.items.length);
    expect(html).toContain('href="/community?sort=new"');
    expect(html).toContain('href="/community?sort=old"');
    expect(html).toContain("Newest first");
    expect(html).toContain("Oldest first");
    expect(html).toContain('class="menu-chev"');
  });

  it("never emits an empty href for non-empty item hrefs", () => {
    const html = renderDropdownMenu(options);
    expect(html).not.toContain('href=""');
    expect(options.items.every((item) => item.href.length > 0)).toBe(true);
  });

  it("escapes label, href and id dynamic text", () => {
    const html = renderDropdownMenu({
      id: 'a"b<c>&d',
      label: 'Say <b>"hi"</b> & more',
      items: [{ label: '<img src=x onerror="y">', href: '/go?a=1&b="2"<x>' }],
    });
    expect(html).not.toContain("<b>");
    expect(html).not.toContain("<img");
    expect(html).toContain("Say &lt;b&gt;&quot;hi&quot;&lt;/b&gt; &amp; more");
    expect(html).toContain(
      'href="/go?a=1&amp;b=&quot;2&quot;&lt;x&gt;"',
    );
    expect(html).toContain("&lt;img src=x onerror=&quot;y&quot;&gt;");
    // id is escaped identically wherever it appears, so aria-controls still matches.
    expect(html).toContain('id="menu-toggle-a&quot;b&lt;c&gt;&amp;d"');
    expect(html).toContain('aria-controls="menu-a&quot;b&lt;c&gt;&amp;d"');
    expect(html).toContain('id="menu-a&quot;b&lt;c&gt;&amp;d"');
    expect(html).toContain('aria-labelledby="menu-toggle-a&quot;b&lt;c&gt;&amp;d"');
  });

  it("renders an empty menu list when there are no items", () => {
    const html = renderDropdownMenu({ id: "empty", label: "Empty", items: [] });
    expect(html).toContain('role="menu"');
    expect(html.match(/role="menuitem"/g)).toBeNull();
    expect(html).toContain('id="menu-empty"');
  });
});

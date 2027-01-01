// Phase 5 editorial vocabulary + ASCII-only layout marker parsers. The marker
// strings pinned here are the exact bytes editorial-studio's conversion emits
// (see editorial-studio/src/editor/editorial.test.ts).

import { describe, expect, it } from "vitest";
import {
  DEFAULT_ACCENT,
  DEFAULT_THEME,
  EDITOR_ACCENTS,
  EDITOR_ACCENT_HEX,
  EDITOR_FIGURE_SIZES,
  EDITOR_TABLE_ALIGNS,
  EDITOR_THEMES,
  isEditorAccent,
  isEditorFigureSize,
  isEditorTableAlign,
  isEditorTheme,
  LITERAL_EFR_ESCAPE,
  parseDocMarker,
  parseFigureMarker,
  parseTableMarker,
  restoreLiteralMarkers,
} from "./editorial";

describe("Phase 5 editorial vocabulary", () => {
  it("exposes the closed allowlists mirrored from studio", () => {
    expect(EDITOR_THEMES).toEqual(["editorial", "modern", "archive"]);
    expect(EDITOR_ACCENTS).toEqual(["burgundy", "ink", "green", "blue", "ochre"]);
    expect(EDITOR_FIGURE_SIZES).toEqual(["small", "medium", "large"]);
    expect(EDITOR_TABLE_ALIGNS).toEqual(["left", "center", "full"]);
    expect(DEFAULT_THEME).toBe("editorial");
    expect(DEFAULT_ACCENT).toBe("burgundy");
    expect(EDITOR_ACCENT_HEX).toEqual({
      burgundy: "#7a1f2b",
      ink: "#1d1d1f",
      green: "#31572c",
      blue: "#1d4e89",
      ochre: "#8a5a19",
    });
    for (const value of EDITOR_THEMES) expect(isEditorTheme(value)).toBe(true);
    for (const value of EDITOR_ACCENTS) expect(isEditorAccent(value)).toBe(true);
    for (const value of EDITOR_FIGURE_SIZES) expect(isEditorFigureSize(value)).toBe(true);
    for (const value of EDITOR_TABLE_ALIGNS) expect(isEditorTableAlign(value)).toBe(true);
    for (const bad of ["dark", "", 1, null, "toString", "constructor"]) {
      expect(isEditorTheme(bad)).toBe(false);
      expect(isEditorAccent(bad)).toBe(false);
      expect(isEditorFigureSize(bad)).toBe(false);
      expect(isEditorTableAlign(bad)).toBe(false);
    }
  });
});

describe("Phase 5 marker parsers", () => {
  it("parses document theme/accent markers with closed allowlists", () => {
    expect(parseDocMarker("{{efr:doc|t=modern;a=ink}}")).toEqual({ theme: "modern", accent: "ink" });
    expect(parseDocMarker("  {{efr:doc|t=archive}}  ")).toEqual({ theme: "archive" });
    expect(parseDocMarker("{{efr:doc|a=ochre}}")).toEqual({ accent: "ochre" });
    expect(parseDocMarker("{{efr:doc|t=evil;a=#ff0000}}")).toEqual({});
    expect(parseDocMarker("{{efr:doc|t=modern;x=1}}")).toEqual({ theme: "modern" });
    expect(parseDocMarker("plain paragraph")).toBeNull();
    expect(parseDocMarker("{{efr:doc|t=modern}} trailing")).toBeNull();
  });

  it("parses figure layout markers", () => {
    expect(parseFigureMarker("{{efr:fig|a=left}}")).toEqual({ alignment: "left" });
    expect(parseFigureMarker("{{efr:fig|a=right;s=small;w=off}}")).toEqual({
      alignment: "right",
      size: "small",
      wrap: false,
    });
    expect(parseFigureMarker("{{efr:fig|a=full;s=large;w=on}}")).toEqual({
      alignment: "full",
      size: "large",
      wrap: true,
    });
    expect(parseFigureMarker("{{efr:fig|a=center;s=huge;w=maybe}}")).toEqual({});
    expect(parseFigureMarker("hello")).toBeNull();
    expect(parseFigureMarker("{{efr:fig|a=left}} extra")).toBeNull();
  });

  it("parses the exact table markers studio emits", () => {
    expect(parseTableMarker("{{efr:table||A~B#1~2}}")).toEqual({
      rows: [
        ["A", "B"],
        ["1", "2"],
      ],
      headerRow: true,
      caption: "",
      align: "left",
    });
    expect(
      parseTableMarker("{{efr:table|a=center;h=0;cap=My%20caption%3B%20%7C%20%23%20~|A~B#1~2}}"),
    ).toEqual({
      rows: [
        ["A", "B"],
        ["1", "2"],
      ],
      headerRow: false,
      caption: "My caption; | # ~",
      align: "center",
    });
    expect(
      parseTableMarker("{{efr:table|a=full|a\\~b~c\\#d#e\\|f~g\\}h#i\\\\j~k m}}"),
    ).toEqual({
      rows: [
        ["a~b", "c#d"],
        ["e|f", "g}h"],
        ["i\\j", "k m"],
      ],
      headerRow: true,
      caption: "",
      align: "full",
    });
  });

  it("rejects malformed/over-limit table markers (caller falls back to escaped text)", () => {
    const bads = [
      "not a marker",
      "{{efr:table||A~B#C}}", // ragged
      "{{efr:table||A~B~C~D~E~F~G}}", // 7 columns
      "{{efr:table||A}} trailing",
      "{{efr:table|a=justify|A~B}}",
      "{{efr:table|h=maybe|A~B}}",
      "{{efr:table|cap=bad%ZZ|A~B}}",
      "{{efr:table|cap=" + "c".repeat(1000) + "|A~B}}",
      "{{efr:table||" + "x".repeat(301) + "}}",
      "{{efr:table|" + Array.from({ length: 21 }, () => "A").join("#") + "}}",
      "{{efr:table||}}",
      "{{efr:table|}}",
    ];
    for (const bad of bads) expect(parseTableMarker(bad), bad).toBeNull();
  });
});

describe("Phase 5 QA F2 — literal marker restoration", () => {
  it("restores sentinel-escaped literal author text back to {{efr", () => {
    expect(LITERAL_EFR_ESCAPE).toBe("{{\uE000efr");
    expect(restoreLiteralMarkers("plain text")).toBe("plain text");
    expect(restoreLiteralMarkers("{{\uE000efr:table|a=center|A~B}}")).toBe("{{efr:table|a=center|A~B}}");
    expect(restoreLiteralMarkers("Use {{\uE000efr|m=u|x}} here")).toBe("Use {{efr|m=u|x}} here");
    expect(restoreLiteralMarkers("twice {{\uE000efr:a}} and {{\uE000efr:b}}")).toBe("twice {{efr:a}} and {{efr:b}}");
  });

  it("never parses sentinel-escaped lines as layout markers", () => {
    expect(parseDocMarker("{{\uE000efr:doc|t=modern}}")).toBeNull();
    expect(parseFigureMarker("{{\uE000efr:fig|a=left}}")).toBeNull();
    expect(parseTableMarker("{{\uE000efr:table|a=center|A~B}}")).toBeNull();
  });
});

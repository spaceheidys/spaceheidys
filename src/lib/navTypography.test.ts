import { describe, expect, it } from "vitest";
import { navFontSize, navJapaneseFontSize } from "./navTypography";

describe("navigation font size", () => {
  it("preserves the existing default when no size is saved", () => {
    expect(navFontSize("")).toBe(10);
    expect(navFontSize("invalid")).toBe(10);
  });

  it("supports larger and smaller saved sizes", () => {
    expect(navFontSize("18")).toBe(18);
    expect(navFontSize("12")).toBe(12);
  });

  it("bounds sizes so navigation stays usable", () => {
    expect(navFontSize("3")).toBe(10);
    expect(navFontSize("99")).toBe(24);
  });
});

describe("navigation japanese font size", () => {
  it("keeps the old two pixel offset until a japanese size is saved", () => {
    expect(navJapaneseFontSize("", 14)).toBe(16);
    expect(navJapaneseFontSize("invalid", 14)).toBe(16);
  });

  it("uses the saved japanese size on its own", () => {
    expect(navJapaneseFontSize("20", 14)).toBe(20);
    expect(navJapaneseFontSize("11", 18)).toBe(11);
  });

  it("bounds the japanese size the same way", () => {
    expect(navJapaneseFontSize("2", 10)).toBe(10);
    expect(navJapaneseFontSize("99", 10)).toBe(24);
    expect(navJapaneseFontSize("", 24)).toBe(24);
  });
});

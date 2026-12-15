import { describe, expect, it } from "vitest";
import { navFontSize } from "./navTypography";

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
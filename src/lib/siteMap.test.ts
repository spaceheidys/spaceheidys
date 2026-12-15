import { describe, expect, it } from "vitest";
import { canEnterMapNode, isMapNavButton, mapKeyAction } from "./siteMap";

const key = (value: string) => ({ key: value, repeat: false, ctrlKey: false, metaKey: false, altKey: false });
describe("site map controls", () => {
  it("M toggles and ESC closes only an open map", () => {
    expect(mapKeyAction(key("m"), false, false)).toBe("toggle");
    expect(mapKeyAction(key("M"), false, true)).toBe("toggle");
    expect(mapKeyAction(key("Escape"), false, true)).toBe("close");
    expect(mapKeyAction(key("Escape"), false, false)).toBeNull();
  });
  it("does not toggle while typing, holding M or using modified shortcuts", () => {
    expect(mapKeyAction(key("m"), true, false)).toBeNull();
    expect(mapKeyAction({ ...key("m"), repeat: true }, false, false)).toBeNull();
    expect(mapKeyAction({ ...key("m"), ctrlKey: true }, false, false)).toBeNull();
  });
  it("keeps both unknown nodes secret and TARO behind the completed spread", () => {
    expect(canEnterMapNode("unknown-1", true)).toBe(false);
    expect(canEnterMapNode("unknown-2", true)).toBe(false);
    expect(canEnterMapNode("taro", false)).toBe(false);
    expect(canEnterMapNode("taro", true)).toBe(true);
    expect(canEnterMapNode("radio", false)).toBe(true);
  });
  it("recognizes the existing CMS MAP button", () => {
    expect(isMapNavButton({ key: "map", label: "MAP" })).toBe(true);
    expect(isMapNavButton({ key: "custom", label: "MAP" })).toBe(true);
    expect(isMapNavButton({ key: "gallery", label: "GALLERY" })).toBe(false);
  });
});
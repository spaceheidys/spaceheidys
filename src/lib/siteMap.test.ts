import { describe, expect, it } from "vitest";
import { canEnterMapNode, canFastTravel, hasOpenedMap, isMapNavButton, mapEmailLink, mapKeyAction, mapRoomFromLocation, readMapVisits, recordMapOpening, recordMapVisit, showMapShortcut } from "./siteMap";

const key = (value: string) => ({ key: value, repeat: false, ctrlKey: false, metaKey: false, altKey: false });
describe("site map controls", () => {
  it("shows quick-reopen M only after the first map opening and while the map is closed", () => {
    expect(showMapShortcut(false, false, true)).toBe(false);
    expect(showMapShortcut(true, false, true)).toBe(true);
    expect(showMapShortcut(true, true, true)).toBe(false);
    expect(showMapShortcut(true, false, false)).toBe(false);
  });
  it("remembers the first map opening across public-page navigation", () => {
    sessionStorage.clear();
    expect(hasOpenedMap()).toBe(false);
    recordMapOpening();
    expect(hasOpenedMap()).toBe(true);
    sessionStorage.clear();
  });
  it("opens email composition for the configured contact address", () => {
    expect(mapEmailLink("spaceheidys@gmail.com")).toBe("mailto:spaceheidys@gmail.com");
    expect(mapEmailLink(" mailto:artist@example.com ")).toBe("mailto:artist@example.com");
    expect(mapEmailLink("javascript:alert(1)")).toBeNull();
    expect(mapEmailLink("artist@example.com?bcc=other@example.com")).toBeNull();
  });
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
  it("allows fast travel only after the user has visited the room", () => {
    expect(canFastTravel("radio", ["home"], false)).toBe(false);
    expect(canFastTravel("radio", ["home", "radio"], false)).toBe(true);
  });
  it("never bypasses the full spread or reveals unknown rooms with fast travel", () => {
    expect(canFastTravel("taro", ["taro"], false)).toBe(false);
    expect(canFastTravel("taro", ["taro"], true)).toBe(true);
    expect(canFastTravel("unknown-1", ["unknown-1"], true)).toBe(false);
    expect(canFastTravel("unknown-2", ["unknown-2"], true)).toBe(false);
  });
  it("retains discovered rooms across map reopenings without duplicates", () => {
    sessionStorage.clear();
    recordMapVisit("home");
    recordMapVisit("radio");
    recordMapVisit("radio");
    expect(readMapVisits()).toEqual(["home", "radio"]);
    sessionStorage.clear();
  });
  it("recognizes public overlay rooms without unlocking hidden sectors", () => {
    expect(mapRoomFromLocation("GNOME & CAT")).toBe("gnome");
    expect(mapRoomFromLocation("TARO")).toBe("taro");
    expect(mapRoomFromLocation("???")).toBeNull();
  });
});
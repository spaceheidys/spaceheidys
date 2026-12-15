import { describe, expect, it } from "vitest";
import { nextMapDenial, canEnterMapNode, canFastTravel, canInspectMapRoom, isMapNavButton, isPublicNavButtonVisible, readMapNavDiscovery, recordMapNavDiscovery, mapEmailLink, mapKeyAction, mapRoomFromLocation, readMapVisits, recordMapVisit } from "./siteMap";

const key = (value: string) => ({ key: value, repeat: false, ctrlKey: false, metaKey: false, altKey: false });
describe("site map controls", () => {
  it("starts whole-map glitch on the third click on the same denied button", () => {
    const first = nextMapDenial(null, "about-ABOUT");
    const second = nextMapDenial(first, "about-ABOUT");
    expect(first.effect).toBe("denied");
    expect(second.effect).toBe("denied");
    expect(nextMapDenial(second, "about-ABOUT")).toMatchObject({ clicks: 3, effect: "glitch" });
  });
  it("closes with glitch on the fourth click on the same denied button", () => {
    expect(nextMapDenial({ room: "about-ABOUT", clicks: 3 }, "about-ABOUT")).toMatchObject({ clicks: 4, effect: "close" });
  });
  it("restarts the count when clicking a different denied button", () => {
    expect(nextMapDenial({ room: "contacts-CONTACTS", clicks: 3 }, "contacts-EMAIL")).toMatchObject({ clicks: 1, effect: "denied" });
  });
  it("shows MAP only after reaching the copyright footer", () => {
    const button = { key: "map", label: "MAP", is_visible: true };
    expect(isPublicNavButtonVisible(button, false)).toBe(false);
    expect(isPublicNavButtonVisible(button, true)).toBe(true);
  });
  it("keeps an admin-disabled MAP hidden even after discovery", () => {
    expect(isPublicNavButtonVisible({ key: "map", label: "MAP", is_visible: false }, true)).toBe(false);
  });
  it("does not delay other enabled navigation buttons", () => {
    expect(isPublicNavButtonVisible({ key: "about", label: "ABOUT", is_visible: true }, false)).toBe(true);
  });
  it("remembers footer discovery for subsequent navigation in this session", () => {
    sessionStorage.clear();
    expect(readMapNavDiscovery()).toBe(false);
    recordMapNavDiscovery();
    expect(readMapNavDiscovery()).toBe(true);
    sessionStorage.clear();
  });
  it("denies room information until the visitor has been in that room", () => {
    expect(canInspectMapRoom("about", ["home"], false)).toBe(false);
    expect(canInspectMapRoom("about", ["home", "about"], false)).toBe(true);
  });
  it("keeps unknown rooms and the completed-spread gate locked for information", () => {
    expect(canInspectMapRoom("unknown-1", ["unknown-1"], true)).toBe(false);
    expect(canInspectMapRoom("unknown-2", ["unknown-2"], true)).toBe(false);
    expect(canInspectMapRoom("taro", ["taro"], false)).toBe(false);
    expect(canInspectMapRoom("taro", ["taro"], true)).toBe(true);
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
  it("unlocks WALLPAPERS information and travel after its visible MAIN visit, retaining discovery", () => {
    sessionStorage.clear();
    recordMapVisit("home");
    expect(canInspectMapRoom("wallpapers", readMapVisits(), false)).toBe(false);
    recordMapVisit("wallpapers");
    recordMapVisit("wallpapers");
    expect(readMapVisits()).toEqual(["home", "wallpapers"]);
    expect(canInspectMapRoom("wallpapers", readMapVisits(), false)).toBe(true);
    expect(canFastTravel("wallpapers", readMapVisits(), false)).toBe(true);
    expect(canInspectMapRoom("radio", readMapVisits(), false)).toBe(false);
    sessionStorage.clear();
  });
  it("recognizes public overlay rooms without unlocking hidden sectors", () => {
    expect(mapRoomFromLocation("GNOME & CAT")).toBe("gnome");
    expect(mapRoomFromLocation("TARO")).toBe("taro");
    expect(mapRoomFromLocation("???")).toBeNull();
  });
});
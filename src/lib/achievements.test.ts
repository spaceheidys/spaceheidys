import { beforeEach, describe, expect, it } from "vitest";
import { ACHIEVEMENT_ZONES, readAchievements, unlockAchievement, zoneById, zoneEnabled } from "./achievements";

describe("achievement sector assignments", () => {
  it("keeps existing LVLUP achievement settings", () => {
    expect(zoneById("lvlup")?.prefix).toBe("lvlup_ach");
  });
  it("does not resolve unknown sectors", () => {
    expect(zoneById("missing")).toBeUndefined();
  });
  for (const zone of ACHIEVEMENT_ZONES) {
    it(`shows ${zone.id} only according to its own switch`, () => {
      expect(zoneEnabled(zone, (key) => key === `${zone.prefix}_enabled` ? "true" : "false")).toBe(true);
      expect(zoneEnabled(zone, (key) => key === `${zone.prefix}_enabled` ? "false" : "true")).toBe(false);
    });
  }
});

describe("visitor achievement discoveries", () => {
  beforeEach(() => localStorage.clear());
  it("records THE LISTENER only after entering its active sector", () => {
    expect(unlockAchievement("lvlup", false, () => "")).toBe(false);
    expect(readAchievements()).toEqual([]);
    expect(unlockAchievement("lvlup", true, () => "")).toBe(true);
    expect(readAchievements()).toEqual(["lvlup"]);
  });
  it("does not unlock disabled or unknown sectors", () => {
    expect(unlockAchievement("taro", true, () => "false")).toBe(false);
    expect(unlockAchievement("missing", true, () => "true")).toBe(false);
    expect(readAchievements()).toEqual([]);
  });
  it("retains discoveries without duplicating repeated entries", () => {
    unlockAchievement("lvlup", true, () => "");
    expect(unlockAchievement("lvlup", true, () => "")).toBe(false);
    expect(readAchievements()).toEqual(["lvlup"]);
  });
  it("ignores invalid stored discoveries", () => {
    localStorage.setItem("site-achievements-unlocked", '["missing","lvlup","lvlup",3]');
    expect(readAchievements()).toEqual(["lvlup"]);
  });
});

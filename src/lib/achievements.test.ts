import { beforeEach, describe, expect, it } from "vitest";
import { ACHIEVEMENT_ZONES, achievementTree, clearNewAchievements, readAchievements, readNewAchievements, unlockAchievement, zoneById, zoneEnabled } from "./achievements";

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

describe("achievement memory tree", () => {
  const shape = (zones = ACHIEVEMENT_ZONES) => achievementTree(zones).map(branch => [branch.sector, branch.nodes.map(node => [node.zone.id, node.children.map(child => child.zone.id)])]);
  it("hangs each memory under its sector and the screen it is reached from", () => {
    expect(shape()).toEqual([
      ["CUBE", [["lvlup", ["lvlup_s1", "lvlup_s2"]]]],
      ["PORTFOLIO", [["taro", ["taro_hidden"]]]],
      ["MAIN", [["new_screen", []]]],
    ]);
  });
  it("keeps a memory in its sector when the screen before it is switched off", () => {
    expect(shape(ACHIEVEMENT_ZONES.filter(zone => zone.id !== "taro" && zone.id !== "lvlup"))).toEqual([
      ["CUBE", [["lvlup_s1", []], ["lvlup_s2", []]]],
      ["PORTFOLIO", [["taro_hidden", []]]],
      ["MAIN", [["new_screen", []]]],
    ]);
  });
});

describe("new achievement stars", () => {
  beforeEach(() => localStorage.clear());
  it("adds one star per newly opened achievement and none for repeats", () => {
    unlockAchievement("lvlup", true, () => "true");
    unlockAchievement("lvlup", true, () => "true");
    unlockAchievement("taro", true, () => "true");
    expect(readNewAchievements()).toEqual(["lvlup", "taro"]);
  });
  it("removes the stars once ACHIEVEMENTS is opened, keeping the achievements and counting later ones again", () => {
    unlockAchievement("lvlup", true, () => "true");
    clearNewAchievements();
    expect(readNewAchievements()).toEqual([]);
    expect(readAchievements()).toEqual(["lvlup"]);
    unlockAchievement("taro", true, () => "true");
    expect(readNewAchievements()).toEqual(["taro"]);
  });
});

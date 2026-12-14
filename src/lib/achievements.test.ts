import { describe, expect, it } from "vitest";
import { ACHIEVEMENT_ZONES, zoneById, zoneEnabled } from "./achievements";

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

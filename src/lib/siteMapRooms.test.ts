import { describe, expect, it } from "vitest";
import { mapRoomInfo } from "./siteMapRooms";

describe("map room descriptions", () => {
  it("gives every room a Japanese label to show before its name", () => {
    for (const [key, room] of Object.entries(mapRoomInfo)) {
      expect(room.japanese.trim(), key).not.toBe("");
    }
  });

  it("keeps the Japanese label distinct from the English name", () => {
    expect(mapRoomInfo.about.japanese).toBe("概要");
    expect(mapRoomInfo.EMAIL.japanese).toBe("メール");
  });
});

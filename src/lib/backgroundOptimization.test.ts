import { describe, expect, it } from "vitest";
import { DEFAULT_BACKGROUND_MIN_KB, isHeavyUnoptimizedImage, largestBackgroundsFirst } from "./backgroundOptimization";

describe("existing background optimization", () => {
  it("only selects heavy JPEG and PNG originals", () => {
    expect(isHeavyUnoptimizedImage({ type: "image/jpeg", size: 900 * 1024 }, DEFAULT_BACKGROUND_MIN_KB)).toBe(true);
    expect(isHeavyUnoptimizedImage({ type: "image/png", size: 499 * 1024 }, DEFAULT_BACKGROUND_MIN_KB)).toBe(false);
  });
  it("skips already converted WebP, animated GIF and video", () => {
    for (const type of ["image/webp", "image/gif", "video/mp4"]) {
      expect(isHeavyUnoptimizedImage({ type, size: 5000000 }, 500)).toBe(false);
    }
  });
  it("prioritizes the heaviest files without changing the source order", () => {
    const items = [{ id: "small", file: { size: 600000 } }, { id: "large", file: { size: 3000000 } }];
    expect(largestBackgroundsFirst(items).map((item) => item.id)).toEqual(["large", "small"]);
    expect(items[0].id).toBe("small");
  });
});
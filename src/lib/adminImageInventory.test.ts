import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { collectImageReferences, replaceImageReference, sectionInImageScope, uploadedImageReference } from "./adminImageInventory";

const origin = "https://storage.example";
const original = `${origin}/storage/v1/object/public/portfolio-images/cards/original.jpg`;
const replacement = `${origin}/storage/v1/object/public/portfolio-images/optimized/new.webp`;

describe("admin image inventory", () => {
  it("finds uploaded originals inside legacy arrays and weighted cards", () => {
    const cards = JSON.stringify([original, { url: original, text: "Caption", weight: 3 }]);
    expect(collectImageReferences(cards, origin)).toEqual([original, original]);
  });
  it("preserves weights, captions and unrelated images when replacing nested references", () => {
    const cards = [{ url: original, weight: 3, text: "Caption" }, { url: "other", weight: 1 }];
    expect(JSON.parse(String(replaceImageReference(JSON.stringify(cards), original, replacement)))).toEqual([
      { url: replacement, weight: 3, text: "Caption" }, { url: "other", weight: 1 },
    ]);
  });
  it("replaces shop main/gallery/variant references without changing variant attributes", () => {
    expect(replaceImageReference({ main: original, images: [original], variants: [{ image: original, size: "L" }] }, original, replacement)).toEqual({
      main: replacement, images: [replacement], variants: [{ image: replacement, size: "L" }],
    });
  });
  it("keeps private originals in the private bucket", () => {
    expect(uploadedImageReference(`${origin}/storage/v1/object/secret-door-private/files/photo.png`, origin)).toEqual({ bucket: "secret-door-private", path: "files/photo.png" });
  });
  it("rejects external hosts, signed URLs, scripts and already converted/animated formats", () => {
    for (const url of [original.replace(origin, "https://external.example"), `${original}?token=secret`, original.replace(".jpg", ".webp"), original.replace(".jpg", ".gif"), "javascript:alert(1)"]) {
      expect(uploadedImageReference(url, origin)).toBeNull();
    }
  });
  it("isolates LVLUP, TARO and shop from main screen images", () => {
    expect(sectionInImageScope("lvlup_sub2_bg_layer2", "lvlup")).toBe(true);
    expect(sectionInImageScope("taro_cell_1", "taro")).toBe(true);
    expect(sectionInImageScope("card_front_images", "main")).toBe(true);
    expect(sectionInImageScope("lvlup_bg", "main")).toBe(false);
    expect(sectionInImageScope("taro_bg", "lvlup")).toBe(false);
  });
});
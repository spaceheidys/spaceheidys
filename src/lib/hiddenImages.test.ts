import { describe, expect, it } from "vitest";
import { hiddenKey, imagePath, planImageMoves } from "../../supabase/functions/_shared/hiddenImages";

const url = (path: string) => `https://x.test/storage/v1/object/public/portfolio-images/${encodeURI(path)}`;
const row = (path: string, is_visible: boolean, section = "gallery") => ({ image_url: url(path), is_visible, section });

describe("hidden portfolio images", () => {
  it("closes images of hidden works and reopens shown ones", () => {
    const plan = planImageMoves([row("a b.jpg", false), row("c.jpg", true), row("d.jpg", true)], [], [hiddenKey("c.jpg")], "");
    expect(plan).toEqual({ hide: ["a b.jpg"], show: ["c.jpg"] });
  });
  it("closes every image of a hidden section", () => {
    expect(planImageMoves([row("a.jpg", true), row("b.jpg", true, "projects")], ["gallery"], [], "").hide).toEqual(["a.jpg"]);
  });
  it("keeps an image public while a shown work or other content uses it", () => {
    expect(planImageMoves([row("a.jpg", false), row("a.jpg", true), row("b.jpg", false)], [], [], url("b.jpg")).hide).toEqual([]);
  });
  it("ignores images stored elsewhere", () => {
    expect(imagePath("https://x.test/other.jpg")).toBeNull();
  });
});

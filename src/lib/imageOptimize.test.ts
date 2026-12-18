import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { upload, from, compressGif } = vi.hoisted(() => {
  const upload = vi.fn().mockResolvedValue({ data: { path: "animation.gif" }, error: null });
  return { upload, from: vi.fn(() => ({ upload })), compressGif: vi.fn() };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: { storage: { from } } }));
vi.mock("./gifOptimize", async importOriginal => ({
  ...await importOriginal<typeof import("./gifOptimize")>(), optimizeGif: compressGif,
}));

import { askOptimize, installUploadOptimizer, subscribeOptimizePrompt, type OptimizePrompt } from "./imageOptimize";
import { supabase } from "@/integrations/supabase/client";

describe("explicit background optimization choice", () => {
  beforeEach(() => {
    compressGif.mockReset();
    upload.mockClear();
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 100, height: 100, close: vi.fn() }));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) => callback(new Blob(["webp"], { type: "image/webp" })));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each(["optimized", "original", "cancel"] as const)("honors %s even without size savings", async (choice) => {
    const file = new File(["jpg"], "background.jpg", { type: "image/jpeg" });
    let offered: OptimizePrompt | null = null;
    const unsubscribe = subscribeOptimizePrompt((prompt) => {
      if (!prompt) return;
      offered = prompt;
      prompt.resolve(choice);
    });
    const result = await askOptimize(file, true);
    unsubscribe();
    expect(offered).not.toBeNull();
    if (choice === "cancel") expect(result).toBeNull();
    if (choice === "original") expect(result).toBe(file);
    if (choice === "optimized") {
      expect(result?.name).toBe("background.webp");
      expect(result?.type).toBe("image/webp");
    }
  });

  it("leaves video files unchanged without an image prompt", async () => {
    const file = new File(["video"], "background.mp4", { type: "video/mp4" });
    const listener = vi.fn();
    const unsubscribe = subscribeOptimizePrompt(listener);
    listener.mockClear();
    expect(await askOptimize(file, true)).toBe(file);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it.each(["optimized", "original", "cancel"] as const)("offers GIF choice and honors %s", async choice => {
    const file = new File(["original animated GIF"], "animation.gif", { type: "image/gif" });
    const optimized = new File(["GIF"], "animation.gif", { type: "image/gif" });
    compressGif.mockResolvedValue(optimized);
    const listener = vi.fn((prompt: OptimizePrompt | null) => prompt?.resolve(choice));
    const unsubscribe = subscribeOptimizePrompt(listener);
    listener.mockClear();
    const result = await askOptimize(file);
    unsubscribe();
    expect(compressGif).toHaveBeenCalledWith(file);
    expect(createImageBitmap).not.toHaveBeenCalled();
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ file, optimized }));
    expect(result).toBe(choice === "cancel" ? null : choice === "original" ? file : optimized);
  });

  it("still offers keeping the original when GIF compression cannot reduce the size", async () => {
    const file = new File(["GIF"], "small.gif", { type: "image/gif" });
    compressGif.mockResolvedValue(null);
    const listener = vi.fn((prompt: OptimizePrompt | null) => prompt?.resolve("original"));
    const unsubscribe = subscribeOptimizePrompt(listener);
    listener.mockClear();
    expect(await askOptimize(file)).toBe(file);
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ file, optimized: null }));
    unsubscribe();
  });

  it("uploads an optimized GIF with GIF content type through the shared interceptor", async () => {
    const file = new File(["original animated GIF"], "animation.gif", { type: "image/gif" });
    const optimized = new File(["GIF"], "animation.gif", { type: "image/gif" });
    compressGif.mockResolvedValue(optimized);
    const unsubscribe = subscribeOptimizePrompt(prompt => prompt?.resolve("optimized"));
    installUploadOptimizer();
    await supabase.storage.from("portfolio-images").upload("cards/animation.gif", file, { upsert: false });
    unsubscribe();
    expect(upload).toHaveBeenCalledExactlyOnceWith("cards/animation.gif", optimized, { upsert: false, contentType: "image/gif" });
  });
});
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { storage: {} } }));

import { askOptimize, subscribeOptimizePrompt, type OptimizePrompt } from "./imageOptimize";

describe("explicit background optimization choice", () => {
  beforeEach(() => {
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
});
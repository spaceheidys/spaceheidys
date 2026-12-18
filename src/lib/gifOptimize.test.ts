import { afterEach, describe, expect, it, vi } from "vitest";
import { isGifFile, optimizeGif } from "./gifOptimize";

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

function originalGif() {
  const file = new File([new Uint8Array(100)], "animation.gif", { type: "image/gif" });
  Object.defineProperty(file, "arrayBuffer", { value: async () => new ArrayBuffer(100) });
  return file;
}

function mockWorker(output: ArrayBuffer | null) {
  const worker = {
    onmessage: null as ((event: { data: ArrayBuffer | null }) => void) | null,
    terminate: vi.fn(),
    postMessage: vi.fn(() => queueMicrotask(() => worker.onmessage?.({ data: output }))),
  };
  vi.stubGlobal("Worker", vi.fn(function () { return worker; }));
  return worker;
}

describe("GIF upload preparation", () => {
  it("recognizes GIF MIME types and missing MIME types without accepting other media", () => {
    expect(isGifFile({ name: "art.GIF", type: "" })).toBe(true);
    expect(isGifFile({ name: "art", type: "image/gif" })).toBe(true);
    expect(isGifFile({ name: "art.gif", type: "video/mp4" })).toBe(false);
  });
  it("keeps GIF type and filename and terminates the worker after compression", async () => {
    const worker = mockWorker(new ArrayBuffer(50));
    const result = await optimizeGif(originalGif());
    expect(result?.size).toBe(50);
    expect(result?.type).toBe("image/gif");
    expect(result?.name).toBe("animation.gif");
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
  it.each([null, new ArrayBuffer(100), new ArrayBuffer(110)])("never replaces the original with failed or larger output", async output => {
    const worker = mockWorker(output);
    expect(await optimizeGif(originalGif())).toBeNull();
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
  it("stops a stalled worker and lets the upload retain the original", async () => {
    vi.useFakeTimers();
    const worker = mockWorker(null);
    worker.postMessage.mockImplementation(() => {});
    const pending = optimizeGif(originalGif());
    await vi.advanceTimersByTimeAsync(30_000);
    expect(await pending).toBeNull();
    expect(worker.terminate).toHaveBeenCalledOnce();
  });
});
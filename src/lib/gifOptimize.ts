export function isGifFile(file: Pick<File, "name" | "type">) {
  return /^image\/gif$/i.test(file.type) ||
    ((!file.type || file.type === "application/octet-stream") && /\.gif$/i.test(file.name));
}

/** Compress locally, off the UI thread; failure always leaves the original safe. */
export async function optimizeGif(file: File): Promise<File | null> {
  let worker: Worker | undefined;
  try {
    const input = await file.arrayBuffer();
    worker = new Worker(new URL("./gifOptimizer.worker.ts", import.meta.url), { type: "module" });
    const activeWorker = worker;
    const output = await new Promise<ArrayBuffer | null>(resolve => {
      const timer = window.setTimeout(() => resolve(null), 30_000);
      const finish = (result: ArrayBuffer | null) => {
        window.clearTimeout(timer);
        resolve(result);
      };
      activeWorker.onmessage = (event: MessageEvent<ArrayBuffer | null>) => finish(event.data);
      activeWorker.onerror = event => { event.preventDefault(); finish(null); };
      activeWorker.onmessageerror = () => finish(null);
      activeWorker.postMessage(input, [input]);
    });
    if (!output || output.byteLength >= file.size) return null;
    return new File([output], file.name, { type: "image/gif", lastModified: file.lastModified });
  } catch {
    return null;
  } finally {
    worker?.terminate();
  }
}
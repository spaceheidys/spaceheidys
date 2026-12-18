import createGifsicle from "gifsicle-wasm";
import wasmUrl from "gifsicle-wasm/gifsicle.wasm?url";

// Each upload gets its own worker/module: CLI state cannot leak between GIFs.
self.onmessage = async (event: MessageEvent<ArrayBuffer>) => {
  try {
    const mod = await createGifsicle({ locateFile: () => wasmUrl, print: () => {}, printErr: () => {} });
    mod.FS.writeFile("/input.gif", new Uint8Array(event.data));
    // Lossless frame optimization only. Never resize, quantize or drop frames.
    const args = ["gifsicle", "-O3", "-o", "/output.gif", "/input.gif"];
    const argv = mod._malloc((args.length + 1) * 4);
    const pointers: number[] = [];
    try {
      args.forEach((arg, index) => {
        const pointer = mod.stringToNewUTF8(arg);
        pointers.push(pointer);
        mod.setValue(argv + index * 4, pointer, "i32");
      });
      mod.setValue(argv + args.length * 4, 0, "i32");
      if (mod._run_gifsicle(args.length, argv) !== 0) throw new Error("GIF optimization failed");
      const output = mod.FS.readFile("/output.gif");
      const header = String.fromCharCode(...output.subarray(0, 6));
      if (output.length < 13 || !/^GIF8[79]a$/.test(header)) throw new Error("Invalid GIF output");
      const buffer = new Uint8Array(output).buffer;
      self.postMessage(buffer, { transfer: [buffer] });
    } finally {
      pointers.forEach(pointer => mod._free(pointer));
      mod._free(argv);
    }
  } catch {
    self.postMessage(null);
  }
};
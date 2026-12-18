declare module "gifsicle-wasm" {
  interface GifsicleModule {
    FS: {
      writeFile(path: string, data: Uint8Array): void;
      readFile(path: string): Uint8Array;
    };
    _malloc(bytes: number): number;
    _free(pointer: number): void;
    stringToNewUTF8(value: string): number;
    setValue(pointer: number, value: number, type: "i32"): void;
    _run_gifsicle(argc: number, argv: number): number;
  }
  export default function createGifsicle(options: {
    locateFile: (path: string) => string;
    print: (message: string) => void;
    printErr: (message: string) => void;
  }): Promise<GifsicleModule>;
}
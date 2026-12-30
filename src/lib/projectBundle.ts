/** Turns an uploaded project (one page or a ZIP of files) into a single self-contained HTML page. */
export type ProjectFiles = Record<string, Uint8Array>;

const MIME: Record<string, string> = {
  js: "text/javascript", mjs: "text/javascript", css: "text/css", json: "application/json",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", avif: "image/avif",
  svg: "image/svg+xml", ico: "image/x-icon", woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf",
  mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", m4a: "audio/mp4", mp4: "video/mp4", webm: "video/webm",
  wasm: "application/wasm", glb: "model/gltf-binary",
};
const extension = (path: string) => path.split(".").pop()?.toLowerCase() || "";
const folder = (path: string) => path.slice(0, path.lastIndexOf("/") + 1);
const isIgnored = (path: string) => /(^|\/)(__MACOSX|node_modules|\.)/.test(path);

function normalize(path: string) {
  const parts: string[] = [];
  for (const part of path.split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return parts.join("/");
}

/** index.html nearest to the top of the archive, otherwise the only page there is. */
export function findProjectEntry(files: ProjectFiles): string | null {
  const pages = Object.keys(files).filter((path) => /\.html?$/i.test(path) && !isIgnored(path));
  const byDepth = (a: string, b: string) => a.split("/").length - b.split("/").length || a.localeCompare(b);
  const index = pages.filter((path) => /(^|\/)index\.html?$/i.test(path)).sort(byDepth);
  return index[0] || (pages.length === 1 ? pages[0] : null);
}

function base64(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export function bundleProject(files: ProjectFiles, entry: string): { html: string; missing: string[] } {
  const root = folder(entry);
  const missing = new Set<string>();
  const chunks: string[] = [];
  const dataUrls = new Map<string, string>();
  // Finished pieces are parked behind markers so later passes never rewrite them.
  const park = (text: string) => `\u0000${chunks.push(text) - 1}\u0000`;
  const read = (path: string) => new TextDecoder().decode(files[path]);

  const resolve = (ref: string, base: string) => {
    if (!ref || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref)) return null;
    let clean = ref.split(/[?#]/)[0];
    try { clean = decodeURIComponent(clean); } catch { /* keep the written name */ }
    const candidates = clean.startsWith("/") ? [root + clean, clean] : [base + clean, root + clean];
    return candidates.map(normalize).find((path) => files[path]) || null;
  };

  const css = (path: string | null, text: string, base: string, seen: string[]): string => text
    .replace(/@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?([^;]*);/gi, (whole, ref, media) => {
      const target = resolve(ref, base);
      if (!target || seen.includes(target)) return whole;
      const inner = css(target, read(target), folder(target), [...seen, target]);
      return media.trim() ? `@media ${media.trim()}{${inner}}` : inner;
    })
    .replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/gi, (whole, _q, ref) => {
      const target = resolve(ref, base);
      return target && target !== path ? `url("${dataUrl(target, seen)}")` : whole;
    });

  const literals = (text: string, base: string, seen: string[]) =>
    text.replace(/(["'`])([^"'`\s<>\\]{1,200}\.[a-z0-9]{2,5})\1/gi, (whole, quote, ref) => {
      if (!MIME[extension(ref)]) return whole;
      const target = resolve(ref, base);
      return target && !seen.includes(target) ? `${quote}${dataUrl(target, seen)}${quote}` : whole;
    });

  const script = (path: string, seen: string[]) => literals(read(path), folder(path), [...seen, path]);

  function dataUrl(path: string, seen: string[] = []): string {
    const cached = dataUrls.get(path);
    if (cached) return cached;
    const type = extension(path);
    let bytes = files[path];
    if (type === "css") bytes = new TextEncoder().encode(css(path, read(path), folder(path), [...seen, path]));
    if (type === "js" || type === "mjs") bytes = new TextEncoder().encode(script(path, seen));
    const url = `data:${MIME[type] || "application/octet-stream"};base64,${base64(bytes)}`;
    dataUrls.set(path, url);
    return url;
  }

  const attribute = (tag: string, name: string) =>
    tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"))?.slice(1).find((v) => v !== undefined);
  const note = (ref: string) => { if (!/^(?:[a-z][a-z0-9+.-]*:|\/\/|#|$)/i.test(ref)) missing.add(ref); };

  let html = new TextDecoder().decode(files[entry]);

  // Scripts first: both linked files and code written on the page.
  html = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, (_whole, attrs: string, body: string) => {
    const src = attribute(attrs, "src");
    if (src === undefined) return park(`<script${attrs}>${literals(body, root, [entry])}</script>`);
    const target = resolve(src, root);
    if (!target) { note(src); return park(`<script${attrs}></script>`); }
    const rest = attrs.replace(/\s(?:src|integrity|crossorigin)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/gi, "");
    const isModule = /\stype\s*=\s*["']?module/i.test(rest);
    if (!isModule && /\s(?:defer|async)\b/i.test(rest)) return park(`<script${rest} src="${dataUrl(target, [entry])}"></script>`);
    const code = script(target, [entry]).replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
    return park(`<script${rest}>${code}</script>`);
  });
  html = html.replace(/<style\b([^>]*)>([\s\S]*?)<\/style\s*>/gi, (_whole, attrs, body) => park(`<style${attrs}>${css(null, body, root, [])}</style>`));
  html = html.replace(/<link\b[^>]*>/gi, (tag) => {
    const href = attribute(tag, "href");
    if (!href) return tag;
    const target = resolve(href, root);
    if (!target) { note(href); return tag; }
    if (/\srel\s*=\s*["']?[^"'>]*stylesheet/i.test(tag)) {
      const media = attribute(tag, "media");
      return park(`<style${media ? ` media="${media}"` : ""}>${css(target, read(target), folder(target), [target])}</style>`);
    }
    if (/\srel\s*=\s*["']?modulepreload/i.test(tag)) return "";
    return tag.replace(href, () => dataUrl(target));
  });
  html = html.replace(/(\s(?:src|poster|data)\s*=\s*)(["'])([^"']+)\2/gi, (whole, start, quote, ref) => {
    const target = resolve(ref, root);
    if (target && !/\.html?$/i.test(target)) return `${start}${quote}${dataUrl(target)}${quote}`;
    if (!target && MIME[extension(ref.split(/[?#]/)[0])]) note(ref);
    return whole;
  });
  // eslint-disable-next-line no-control-regex
  html = html.replace(/\u0000(\d+)\u0000/g, (_whole, index) => chunks[Number(index)]);
  return { html, missing: [...missing] };
}

/** Reads what the admin picked: a ready page or a ZIP with its files. */
export async function readProjectUpload(file: File): Promise<{ html: string; missing: string[] }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (/\.html?$/i.test(file.name)) return bundleProject({ "index.html": bytes }, "index.html");
  if (!/\.zip$/i.test(file.name)) throw new Error("Choose an .html or .zip file");
  const { unzip } = await import("fflate");
  const files = await new Promise<ProjectFiles>((done, fail) =>
    unzip(bytes, { filter: (item) => !item.name.endsWith("/") && !isIgnored(item.name) }, (error, data) =>
      error ? fail(new Error("This ZIP could not be opened")) : done(data)));
  const entry = findProjectEntry(files);
  if (!entry) throw new Error("The ZIP needs an index.html file");
  return bundleProject(files, entry);
}

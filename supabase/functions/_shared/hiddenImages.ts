// Shared by the sync-hidden-images function and the admin pages, so both name hidden files the same way.
export const PUBLIC_BUCKET = "portfolio-images";
export const HIDDEN_BUCKET = "portfolio-hidden";

/** Path of a portfolio image inside its public folder, or null for images stored elsewhere. */
export function imagePath(url: string): string | null {
  const raw = url.match(/\/storage\/v1\/object\/public\/portfolio-images\/([^?#]+)/)?.[1];
  if (!raw) return null;
  try { return decodeURIComponent(raw); } catch { return null; }
}

/** One flat name per path, so all hidden files can be listed together. */
export function hiddenKey(path: string): string {
  const binary = Array.from(new TextEncoder().encode(path), (byte) => String.fromCharCode(byte)).join("");
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export interface ImageRow { image_url: string; is_visible: boolean; section: string }

/** An image stays public while any shown work, or other site content, still uses it. */
export function planImageMoves(rows: ImageRow[], hiddenSections: string[], storedKeys: string[], otherContent: string) {
  const shown = new Set<string>();
  const hidden = new Set<string>();
  for (const row of rows) {
    const path = imagePath(row.image_url);
    if (!path) continue;
    const isShown = (row.is_visible && !hiddenSections.includes(row.section)) || otherContent.includes(path);
    (isShown ? shown : hidden).add(path);
  }
  const stored = new Set(storedKeys);
  return {
    hide: [...hidden].filter((path) => !shown.has(path) && !stored.has(hiddenKey(path))),
    show: [...shown].filter((path) => stored.has(hiddenKey(path))),
  };
}

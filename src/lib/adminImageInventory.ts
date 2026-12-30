import { hiddenImageUrl, syncHiddenImages } from "./hiddenImages";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export type ImageScope = "main" | "lvlup" | "taro" | "portfolio" | "secret-door" | "seo" | "shop" | "notes";
type ImageTable = "page_backgrounds" | "section_content" | "portfolio_items" | "cube_faces" | "skills" | "social_links" | "shop_items" | "seo_settings" | "secret_door_settings" | "secret_door_files" | "admin_notes";
type Row = Record<string, unknown> & { id: string | number };
export type ImageTarget = {
  id: string;
  table: ImageTable;
  rowId: string | number;
  url: string;
  label: string;
  group: string;
  fields: string[];
};

const FIELDS: Record<ImageTable, string[]> = {
  page_backgrounds: ["image_url"], section_content: ["content"], portfolio_items: ["image_url"],
  cube_faces: ["image_url"], skills: ["icon_url"], social_links: ["icon_url"],
  shop_items: ["main_image", "images", "variants"], seo_settings: ["og_image_url"],
  secret_door_settings: ["background_url"], secret_door_files: ["file_url"], admin_notes: ["image_url"],
};
const TABLES: Record<ImageScope, ImageTable[]> = {
  main: ["page_backgrounds", "section_content", "cube_faces", "social_links"],
  lvlup: ["section_content"], taro: ["section_content"],
  portfolio: ["portfolio_items", "skills", "social_links"],
  "secret-door": ["secret_door_settings", "secret_door_files"], seo: ["seo_settings"],
  shop: ["shop_items", "section_content"], notes: ["admin_notes"],
};

export function uploadedImageReference(value: string, storageOrigin: string) {
  try {
    const url = new URL(value);
    if (url.origin !== new URL(storageOrigin).origin || url.search || url.hash) return null;
    const match = url.pathname.match(/^\/storage\/v1\/object\/(?:public\/)?(portfolio-images|secret-door-private)\/(.+)$/);
    if (!match || !/\.(jpe?g|png)$/i.test(match[2])) return null;
    return { bucket: match[1], path: decodeURIComponent(match[2]) };
  } catch { return null; }
}

/** Only whole URL values are replaced, preserving weights, labels and ordering. */
export function replaceImageReference(value: unknown, original: string, replacement: string): unknown {
  if (value === original) return replacement;
  if (Array.isArray(value)) return value.map((item) => replaceImageReference(item, original, replacement));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, replaceImageReference(item, original, replacement)]));
  if (typeof value === "string" && /^[\[{]/.test(value.trim())) {
    try {
      const next = replaceImageReference(JSON.parse(value), original, replacement);
      return JSON.stringify(next);
    } catch { return value; }
  }
  return value;
}

export function collectImageReferences(value: unknown, storageOrigin: string): string[] {
  if (typeof value === "string") {
    if (uploadedImageReference(value, storageOrigin)) return [value];
    if (/^[\[{]/.test(value.trim())) {
      try { return collectImageReferences(JSON.parse(value), storageOrigin); } catch { return []; }
    }
  }
  if (Array.isArray(value)) return value.flatMap((item) => collectImageReferences(item, storageOrigin));
  if (value && typeof value === "object") return Object.values(value).flatMap((item) => collectImageReferences(item, storageOrigin));
  return [];
}

export function sectionInImageScope(key: string, scope: ImageScope) {
  if (scope === "lvlup") return key.startsWith("lvlup_");
  if (scope === "taro") return key.startsWith("taro_");
  if (scope === "shop") return key.startsWith("shop_");
  return scope === "main" && !/^(lvlup_|taro_|shop_)/.test(key);
}

export async function loadImageInventory(scope: ImageScope, keys?: string[], rowIds?: string[]): Promise<ImageTarget[]> {
  const targets: ImageTarget[] = [];
  for (const table of TABLES[scope]) {
    const { data, error } = await supabase.from(table).select("*");
    if (error) throw error;
    const rows = (data || []) as unknown as Row[];
    for (const row of rows) {
      const key = String(row.key || "");
      if (table === "section_content" && (!sectionInImageScope(key, scope) || (keys && !keys.includes(key)))) continue;
      if (rowIds && !rowIds.includes(String(row.id))) continue;
      if (table === "admin_notes" && row.is_deleted) continue;
      if (table === "social_links" && row.link_type !== (scope === "main" ? "social" : "share")) continue;
      const fields = FIELDS[table];
      const urls = new Set(fields.flatMap((field) => collectImageReferences(row[field], import.meta.env.VITE_SUPABASE_URL)));
      const group = table === "section_content" ? key.replace(/_/g, " ")
        : table === "page_backgrounds" ? `${row.section} backgrounds`
        : table === "portfolio_items" ? `${row.section}${row.subsection ? ` / ${row.subsection}` : ""}`
        : table.replace(/_/g, " ");
      for (const [index, url] of [...urls].entries()) targets.push({
        id: `${table}:${row.id}:${index}`, table, rowId: row.id, fields, url, group,
        label: String(row.title || row.name || row.label || row.file_name || key || `${group} ${row.id}`),
      });
    }
  }
  return targets;
}

export async function readUploadedImage(target: ImageTarget, signal: AbortSignal) {
  const ref = uploadedImageReference(target.url, import.meta.env.VITE_SUPABASE_URL);
  if (!ref) throw new Error("Unsupported image source");
  let downloadUrl = target.url;
  if (ref.bucket === "secret-door-private") {
    const { data, error } = await supabase.storage.from(ref.bucket).createSignedUrl(ref.path, 60);
    if (error || !data) throw error || new Error("Private image unavailable");
    downloadUrl = data.signedUrl;
  }
  let response = await fetch(downloadUrl, { signal });
  if (!response.ok && ref.bucket === "portfolio-images") {
    const hidden = await hiddenImageUrl(target.url);
    if (hidden) response = await fetch(hidden, { signal });
  }
  if (!response.ok) throw new Error("Image unavailable");
  const blob = await response.blob();
  return new File([blob], ref.path.split("/").pop() || "image.jpg", { type: blob.type });
}

export async function saveOptimizedImage(target: ImageTarget, file: File) {
  const ref = uploadedImageReference(target.url, import.meta.env.VITE_SUPABASE_URL);
  if (!ref) throw new Error("Unsupported image source");
  const { data, error: readError } = await supabase.from(target.table).select("*").eq("id", target.rowId).single();
  if (readError || !data) throw readError || new Error("Image record missing");
  const row = data as unknown as Row;
  const refs = target.fields.flatMap((field) => collectImageReferences(row[field], import.meta.env.VITE_SUPABASE_URL));
  if (!refs.includes(target.url)) throw new Error("Image changed — check again");
  const path = `optimized/${crypto.randomUUID()}.webp`;
  const { error: uploadError } = await supabase.storage.from(ref.bucket).upload(path, new Blob([file], { type: file.type }), { contentType: file.type });
  if (uploadError) throw uploadError;
  try {
    const url = ref.bucket === "secret-door-private"
      ? `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/secret-door-private/${path}`
      : supabase.storage.from(ref.bucket).getPublicUrl(path).data.publicUrl;
    const patch: Record<string, Json> = {};
    for (const field of target.fields) patch[field] = replaceImageReference(row[field], target.url, url) as Json;
    if (target.table === "secret_door_files") {
      patch.file_size = file.size;
      patch.file_name = String(row.file_name || file.name).replace(/\.[^.]+$/, ".webp");
    }
    if (typeof row.updated_at === "string") patch.updated_at = new Date().toISOString();
    let query = (supabase.from(target.table) as any).update(patch).eq("id", target.rowId);
    if (typeof row.updated_at === "string") query = query.eq("updated_at", row.updated_at);
    else query = query.eq(target.fields[0], target.url);
    const { data: saved, error } = await query.select("id").maybeSingle();
    if (error || !saved) throw error || new Error("Image changed — check again");
    if (target.table === "portfolio_items") await syncHiddenImages();
    return url;
  } catch (error) {
    await supabase.storage.from(ref.bucket).remove([path]);
    throw error;
  }
}
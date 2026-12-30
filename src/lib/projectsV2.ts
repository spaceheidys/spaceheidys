import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesUpdate } from "@/integrations/supabase/types";

export type ProjectItem = Tables<"portfolio_items">;
const FILES = "project-files";

export async function listProjects(): Promise<ProjectItem[]> {
  const { data, error } = await supabase.from("portfolio_items").select("*")
    .eq("section", "projects_v2").order("sort_order").order("id");
  if (error) throw error;
  return data;
}

/** Returns the saved row, so a refused write is reported instead of looking saved. */
export async function updateProject(id: string, patch: TablesUpdate<"portfolio_items">): Promise<ProjectItem> {
  const { data, error } = await supabase.from("portfolio_items").update(patch).eq("id", id).select("*").single();
  if (error) throw new Error("Not saved. Try again.");
  return data;
}

export async function uploadProjectFile(html: string): Promise<string> {
  const path = `${crypto.randomUUID()}.html`;
  const { error } = await supabase.storage.from(FILES).upload(path, new Blob([html], { type: "text/html" }), { contentType: "text/html" });
  if (error) throw new Error(/exceeded|too large|size/i.test(error.message) ? "The project is larger than 50 MB" : "The project file was not uploaded");
  return path;
}

/** The old version stays in place until the new one is saved, so visitors never get a broken project. */
export async function replaceProjectFile(item: ProjectItem, html: string): Promise<ProjectItem> {
  const path = await uploadProjectFile(html);
  let saved: ProjectItem;
  try { saved = await updateProject(item.id, { project_file: path }); }
  catch (error) { await supabase.storage.from(FILES).remove([path]); throw error; }
  if (item.project_file) await supabase.storage.from(FILES).remove([item.project_file]);
  return saved;
}

export async function deleteProject(item: ProjectItem) {
  const { data, error } = await supabase.from("portfolio_items").delete().eq("id", item.id).select("id");
  if (error || !data?.length) throw new Error("Not deleted. Try again.");
  if (item.project_file) await supabase.storage.from(FILES).remove([item.project_file]);
  const cover = item.image_url.split("/storage/v1/object/public/portfolio-images/")[1];
  if (cover) await supabase.storage.from("portfolio-images").remove([decodeURIComponent(cover)]);
}

export async function uploadCover(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image for the cover");
  const path = `projects-v2/${crypto.randomUUID()}.${file.name.split(".").pop() || "jpg"}`;
  const { error } = await supabase.storage.from("portfolio-images").upload(path, file);
  if (error) throw new Error("The cover was not uploaded");
  return supabase.storage.from("portfolio-images").getPublicUrl(path).data.publicUrl;
}

export async function saveProjectOrder(items: ProjectItem[]) {
  const results = await Promise.all(items.map((item, index) =>
    supabase.from("portfolio_items").update({ sort_order: index }).eq("id", item.id)));
  if (results.some((result) => result.error)) throw new Error("Order was not saved");
}

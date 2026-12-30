import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { HIDDEN_BUCKET, hiddenKey, imagePath } from "../../supabase/functions/_shared/hiddenImages";

/** Closes the direct links of hidden works' images, and reopens them for works that are shown again. */
export async function syncHiddenImages() {
  const { error } = await supabase.functions.invoke("sync-hidden-images", { method: "POST" });
  if (error) toast.error("Saved, but image access was not updated. Hide or show it again.");
  return !error;
}

/** Short-lived admin link to an image that is currently hidden from visitors. */
export async function hiddenImageUrl(url: string): Promise<string | null> {
  const path = imagePath(url);
  if (!path) return null;
  const { data } = await supabase.storage.from(HIDDEN_BUCKET).createSignedUrl(hiddenKey(path), 3600);
  return data?.signedUrl ?? null;
}

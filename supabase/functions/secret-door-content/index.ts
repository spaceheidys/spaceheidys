import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { isPassValid } from "../_shared/secretDoorPass.ts";

// Serves the hidden sector's quadrants and short-lived download links to admins, to visitors holding a pass
// from verify-secret-code, or to everyone while the admin allows entry without a password.
const BUCKET = "secret-door-private";
const LINK_SECONDS = 600;
const Body = z.object({ pass: z.string().max(128).optional() });

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return reply(400, { error: parsed.error.flatten().fieldErrors });

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey);

  const isAdmin = async () => {
    const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    if (token.split(".").length !== 3) return false;
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) return false;
    const { data: role } = await admin.from("user_roles").select("role")
      .eq("user_id", data.user.id).eq("role", "admin").maybeSingle();
    return !!role;
  };

  const hasPass = async () => {
    if (!parsed.data.pass) return false;
    const { data } = await admin.from("secret_door_settings").select("secret_code_hash")
      .order("updated_at", { ascending: false, nullsFirst: false }).limit(1).maybeSingle();
    return isPassValid(parsed.data.pass, serviceKey, data?.secret_code_hash ?? null);
  };

  const entryIsOpen = async () => {
    const { data } = await admin.from("section_content").select("content")
      .eq("key", "secret_door_public_entry_enabled").maybeSingle();
    return data?.content === "true";
  };

  if (!(await entryIsOpen()) && !(await hasPass()) && !(await isAdmin())) return reply(200, { allowed: false });

  const [{ data, error }, { data: files, error: filesError }] = await Promise.all([
    admin.from("secret_door_quadrants").select("id, html_content"),
    admin.from("secret_door_files").select("id, file_name, file_size, file_url").order("sort_order").order("id"),
  ]);
  if (error) {
    console.error("quadrant lookup failed", error.message);
    return reply(500, { error: "Sector unavailable" });
  }
  if (filesError) console.error("download lookup failed", filesError.message);

  const downloads = await Promise.all((files ?? []).map(async (file) => {
    // Only files in the private bucket are ever signed, whatever the row points at.
    const path = file.file_url.match(new RegExp(`/storage/v1/object/${BUCKET}/(.+)$`))?.[1];
    if (!path) return null;
    const { data: link } = await admin.storage.from(BUCKET).createSignedUrl(path, LINK_SECONDS, { download: file.file_name || true });
    return link && { id: file.id, file_name: file.file_name, file_size: file.file_size, file_url: link.signedUrl };
  }));

  return reply(200, { allowed: true, quadrants: data, files: downloads.filter(Boolean) });
});

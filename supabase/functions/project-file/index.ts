import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";

// Public by design: visitors open portfolio projects without an account.
// Only a project that is switched on is served, by its id, through a link that expires after a minute.
const Body = z.object({ id: z.string().uuid() });

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return reply(400, { error: parsed.error.flatten().fieldErrors });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: item, error } = await admin.from("portfolio_items").select("project_file")
    .eq("id", parsed.data.id).eq("section", "projects_v2").eq("is_visible", true).maybeSingle();
  if (error) {
    console.error("project lookup failed", error.message);
    return reply(500, { error: "Project unavailable" });
  }
  const { data: sectionShown, error: sectionError } = await admin.rpc("section_is_public", { _section: "projects_v2" });
  if (sectionError) {
    console.error("section lookup failed", sectionError.message);
    return reply(500, { error: "Project unavailable" });
  }
  if (!sectionShown || !item?.project_file) return reply(404, { error: "Project not found" });

  const { data: link, error: linkError } = await admin.storage.from("project-files").createSignedUrl(item.project_file, 60);
  if (linkError || !link) {
    console.error("project link failed", linkError?.message);
    return reply(500, { error: "Project unavailable" });
  }
  return reply(200, { url: link.signedUrl });
});

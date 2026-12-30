import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { HIDDEN_BUCKET, PUBLIC_BUCKET, hiddenKey, planImageMoves, type ImageRow } from "../_shared/hiddenImages.ts";

// Admin only. Moves images of hidden works to the private bucket and returns them when the work is shown again.
// It takes no input: what is public is decided only by the saved settings.
const PAGE = 500;

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (token.split(".").length !== 3) return reply(401, { error: "Sign in required" });
  const { data: auth, error: authError } = await db.auth.getUser(token);
  if (authError || !auth.user) return reply(401, { error: "Sign in required" });
  const { data: role } = await db.from("user_roles").select("role").eq("user_id", auth.user.id).eq("role", "admin").maybeSingle();
  if (!role) return reply(403, { error: "Admins only" });

  const readPlan = async () => {
    const rows: ImageRow[] = [];
    for (;;) {
      const { data, error } = await db.from("portfolio_items").select("image_url, is_visible, section")
        .order("id").range(rows.length, rows.length + PAGE - 1);
      if (error) throw error;
      if (!data.length) break;
      rows.push(...data);
    }
    const keys: string[] = [];
    for (;;) {
      const { data, error } = await db.storage.from(HIDDEN_BUCKET).list("", { limit: PAGE, offset: keys.length });
      if (error) throw error;
      if (!data.length) break;
      keys.push(...data.map((file) => file.name));
    }
    const [sections, content, seo] = await Promise.all([
      db.from("section_settings").select("section").eq("is_visible", false),
      db.from("section_content").select("content").like("content", `%${PUBLIC_BUCKET}%`),
      db.from("seo_settings").select("og_image_url"),
    ]);
    const error = sections.error || content.error || seo.error;
    if (error) throw error;
    const other = [...content.data!.map((row) => row.content), ...seo.data!.map((row) => row.og_image_url)].join("\n");
    return planImageMoves(rows, sections.data!.map((row) => row.section), keys, other);
  };

  const missing = new Set<string>();
  try {
    // Settings can change while files move, so the plan is read again until nothing is left to do.
    for (let round = 0; round < 4; round++) {
      const plan = await readPlan();
      const moves = [
        ...plan.hide.filter((path) => !missing.has(path)).map((path) => ({ path, from: PUBLIC_BUCKET, source: path, to: HIDDEN_BUCKET, target: hiddenKey(path) })),
        ...plan.show.map((path) => ({ path, from: HIDDEN_BUCKET, source: hiddenKey(path), to: PUBLIC_BUCKET, target: path })),
      ];
      if (!moves.length) return reply(200, { ok: true });
      for (let i = 0; i < moves.length; i += 6) {
        await Promise.all(moves.slice(i, i + 6).map(async ({ path, from, source, to, target }) => {
          const { error } = await db.storage.from(from).move(source, target, { destinationBucket: to });
          if (!error) return;
          // A file that no longer exists cannot be opened by anyone; anything else is a real failure.
          if (/not.?found/i.test(error.message)) missing.add(path);
          else throw error;
        }));
      }
    }
    return reply(500, { error: "Images are still moving" });
  } catch (error) {
    console.error("hidden image sync failed", error instanceof Error ? error.message : error);
    return reply(500, { error: "Images were not updated" });
  }
});

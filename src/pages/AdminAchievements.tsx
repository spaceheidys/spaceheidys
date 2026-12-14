import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Upload, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import AdminTopNav from "@/components/admin/AdminTopNav";
import { Button } from "@/components/ui/button";
import { useSectionContent } from "@/hooks/useSectionContent";
import { ACHIEVEMENT_ZONES, AchievementZone, zoneEnabled } from "@/lib/achievements";

const inputCls = "w-full bg-transparent border border-border px-3 py-2 text-xs text-foreground outline-none focus:border-foreground";
const labelCls = "font-display text-[10px] tracking-widest uppercase text-muted-foreground";

const ZoneCard = ({ z, get, update }: { z: AchievementZone; get: (k: string) => string; update: (k: string, v: string) => Promise<void> }) => {
  const [busy, setBusy] = useState(false);
  const p = z.prefix;
  const image = get(`${p}_image`);
  const upload = async (file: File) => {
    setBusy(true);
    try {
    const path = `achievements/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const { error } = await supabase.storage.from("portfolio-images").upload(path, file);
    if (error) { toast.error(error.message); setBusy(false); return; }
    await update(`${p}_image`, supabase.storage.from("portfolio-images").getPublicUrl(path).data.publicUrl);
    toast.success("Image saved");
    } catch { toast.error("Could not save image"); } finally { setBusy(false); }
  };
  return (
    <section className="border border-border p-4 sm:p-6 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-[11px] tracking-[0.3em] uppercase text-foreground">{z.name}</h2>
        <label className={`flex items-center gap-2 ${labelCls}`}>
          <input type="checkbox" defaultChecked={zoneEnabled(z, get)} onChange={(e) => update(`${p}_enabled`, e.target.checked ? "true" : "false")} />
          On
        </label>
      </div>
      {([["label", "Top line", z.label], ["title", "Title", z.title || "THE …"], ["seconds", "Seconds visible", "4"]] as const).map(([k, l, ph]) => (
        <label key={k} className="block space-y-1">
          <span className={labelCls}>{l}</span>
          <input defaultValue={get(`${p}_${k}`)} placeholder={ph} onBlur={(e) => update(`${p}_${k}`, e.target.value.trim())} className={inputCls} />
        </label>
      ))}
      <div className="flex items-center gap-3">
        {image && <img src={image} alt="" className="h-16 w-16 object-contain border border-border" />}
        <label className={`flex cursor-pointer items-center gap-2 border border-border px-3 py-2 ${labelCls} hover:bg-muted`}>
          {busy ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
          {image ? "Replace image / GIF" : "Upload image / GIF"}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
        </label>
        {image && (
          <Button variant="outline" onClick={() => update(`${p}_image`, "")} className={`flex items-center gap-2 border border-border px-3 py-2 ${labelCls} hover:bg-muted`}>
            <Trash2 size={12} /> Remove
          </Button>
        )}
      </div>
    </section>
  );
};

const AdminAchievements = () => {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const { get, refetch, loading: contentLoading } = useSectionContent();
  const update = async (key: string, content: string) => {
    const { error } = await supabase.from("section_content").upsert({ key, content, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) { toast.error("Could not save achievement"); throw error; }
    await refetch();
  };
  useEffect(() => { if (!loading && !user) navigate("/admin/login"); }, [loading, user, navigate]);
  if (loading || contentLoading) return <div className="min-h-screen bg-background flex items-center justify-center"><Loader2 className="animate-spin text-muted-foreground" size={20} /></div>;
  if (!isAdmin) return <div className="min-h-screen bg-background flex items-center justify-center"><p className={labelCls}>Access denied</p></div>;
  return (
    <div className="min-h-screen bg-background">
      <AdminTopNav current="achievements" userId={user?.id} />
      <main className="px-3 sm:px-8 py-8 max-w-3xl mx-auto space-y-6">
        <p className={labelCls}>Map & Achiev</p>
        {ACHIEVEMENT_ZONES.map((z) => <ZoneCard key={z.id} z={z} get={get} update={update} />)}
      </main>
    </div>
  );
};
export default AdminAchievements;

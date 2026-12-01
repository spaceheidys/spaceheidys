import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, Trash2, Upload } from "lucide-react";
import { TARO_CELLS, taroCellKey } from "@/components/TaroGrid";

interface Props { get: (k: string) => string; update: (k: string, v: string) => Promise<void>; }

export default function TaroGridAdmin({ get, update }: Props) {
  const [busy, setBusy] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const target = useRef(0);
  const opacity = get("taro_grid_opacity") === "" ? 5 : Number(get("taro_grid_opacity"));
  const [op, setOp] = useState(opacity);

  const upload = async (file: File) => {
    const i = target.current;
    setBusy(i);
    const path = `taro/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const { error } = await supabase.storage.from("portfolio-images").upload(path, file);
    if (error) { toast.error(error.message); setBusy(null); return; }
    const { data } = supabase.storage.from("portfolio-images").getPublicUrl(path);
    await update(taroCellKey(i), data.publicUrl);
    setBusy(null);
    toast.success(`Square ${i + 1} updated`);
  };

  return (
    <section className="border border-border p-4 space-y-4">
      <h2 className="font-display text-xs tracking-[0.3em] uppercase">TARO 9 Squares</h2>
      <label className="block space-y-1">
        <span className="text-xs text-muted-foreground">Outline opacity: {op}%</span>
        <input type="range" min={0} max={100} value={op} className="w-full"
          onChange={(e) => setOp(Number(e.target.value))}
          onPointerUp={() => update("taro_grid_opacity", String(op))}
          onKeyUp={() => update("taro_grid_opacity", String(op))} />
      </label>
      <input ref={inputRef} type="file" accept=".jpg,.jpeg,image/jpeg" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
      <div className="grid grid-cols-3 gap-2 max-w-sm">
        {Array.from({ length: TARO_CELLS }, (_, i) => {
          const img = get(taroCellKey(i));
          return (
            <div key={i} className="relative aspect-square border border-border bg-muted/20 overflow-hidden">
              {img && <img src={img} alt={`Square ${i + 1}`} className="w-full h-full object-cover" />}
              <span className="absolute top-1 left-1 text-[10px] text-muted-foreground">{i + 1}</span>
              <div className="absolute bottom-1 right-1 flex gap-1">
                <button type="button" aria-label={`Upload square ${i + 1}`} className="p-1 bg-background/80 border border-border"
                  onClick={() => { target.current = i; inputRef.current?.click(); }}>
                  {busy === i ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                </button>
                {img && <button type="button" aria-label={`Remove square ${i + 1}`} className="p-1 bg-background/80 border border-border"
                  onClick={() => update(taroCellKey(i), "")}><Trash2 size={12} /></button>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

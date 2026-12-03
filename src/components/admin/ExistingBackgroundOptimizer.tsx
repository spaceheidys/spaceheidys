import { useEffect, useRef, useState } from "react";
import { Loader2, ScanSearch, WandSparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { askOptimize, formatBytes } from "@/lib/imageOptimize";
import { DEFAULT_BACKGROUND_MIN_KB, isHeavyUnoptimizedImage, largestBackgroundsFirst } from "@/lib/backgroundOptimization";

type Background = { id: string; image_url: string };
type Candidate = Background & { file: File };

export default function ExistingBackgroundOptimizer({ items, disabled, onUpdated }: {
  items: Background[];
  disabled: boolean;
  onUpdated: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [minKb, setMinKb] = useState(DEFAULT_BACKGROUND_MIN_KB);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [scanned, setScanned] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  const scan = async () => {
    const abort = new AbortController();
    controller.current = abort;
    setBusy("scan");
    setScanned(false);
    setProgress(0);
    const found: Candidate[] = [];
    let failed = 0;
    try {
      for (const [index, item] of items.entries()) {
        if (abort.signal.aborted) return;
        try {
          // Avoid downloading videos and known animation/converted formats.
          if (!/\.(mp4|webm|mov|ogg|gif|svg|webp)(\?|$)/i.test(item.image_url)) {
            const response = await fetch(item.image_url, { signal: abort.signal });
            if (!response.ok) throw new Error("Unable to read background");
            const blob = await response.blob();
            if (isHeavyUnoptimizedImage(blob, minKb)) {
              const name = new URL(item.image_url).pathname.split("/").pop() || "background.jpg";
              found.push({ ...item, file: new File([blob], name, { type: blob.type }) });
            }
          }
        } catch {
          if (abort.signal.aborted) return;
          failed++;
        }
        setProgress(index + 1);
      }
      setCandidates(largestBackgroundsFirst(found));
      setScanned(true);
      if (failed) toast.error(`${failed} backgrounds could not be checked`);
    } finally {
      if (!abort.signal.aborted) setBusy(null);
    }
  };

  const optimize = async (item: Candidate) => {
    setBusy(item.id);
    let uploadedPath: string | null = null;
    try {
      const chosen = await askOptimize(item.file);
      if (!chosen || chosen === item.file) {
        if (chosen === item.file) toast.info("Original kept — no change");
        return;
      }
      const path = `backgrounds/optimized-${crypto.randomUUID()}.webp`;
      // A Blob avoids asking twice through the global File upload interceptor.
      const { error: uploadError } = await supabase.storage.from("portfolio-images").upload(path, new Blob([chosen], { type: chosen.type }), { contentType: chosen.type });
      if (uploadError) throw uploadError;
      uploadedPath = path;
      const { data } = supabase.storage.from("portfolio-images").getPublicUrl(path);
      const { data: saved, error } = await supabase.from("page_backgrounds").update({ image_url: data.publicUrl }).eq("id", item.id).eq("image_url", item.image_url).select("id").maybeSingle();
      if (error || !saved) throw error || new Error("Background changed — scan again");
      uploadedPath = null;
      setCandidates((prev) => prev.filter((candidate) => candidate.id !== item.id));
      toast.success(`Optimized: ${formatBytes(item.file.size)} → ${formatBytes(chosen.size)}`);
      onUpdated();
    } catch {
      if (uploadedPath) await supabase.storage.from("portfolio-images").remove([uploadedPath]);
      toast.error("Optimization failed — original background unchanged");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mb-4">
      <Button variant="outline" size="sm" disabled={disabled || !!busy} onClick={() => setOpen((value) => !value)} className="font-display text-xs uppercase">
        <WandSparkles /> Optimize existing
      </Button>
      {open && (
        <div className="mt-3 border-y border-border py-3 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Minimum size (KB)
              <input type="number" min={1} value={minKb} disabled={!!busy} onChange={(event) => { setMinKb(Math.max(1, Number(event.target.value) || 1)); setScanned(false); setCandidates([]); }} className="w-20 border border-border bg-background px-2 py-1 text-foreground" />
            </label>
            <Button variant="outline" size="sm" disabled={disabled || !!busy || !items.length} onClick={scan}>
              {busy === "scan" ? <Loader2 className="animate-spin" /> : <ScanSearch />} {busy === "scan" ? `${progress}/${items.length}` : "Check backgrounds"}
            </Button>
            <Button variant="ghost" size="icon" disabled={!!busy} onClick={() => setOpen(false)} aria-label="Close optimization"><X /></Button>
          </div>
          {scanned && !candidates.length && <p className="text-xs text-muted-foreground">No heavy JPG/PNG originals found.</p>}
          {candidates.map((item) => (
            <div key={item.id} className="flex items-center gap-3 border-b border-border py-2">
              <img src={item.image_url} alt="Background to optimize" className="h-12 w-20 shrink-0 object-cover" />
              <div className="min-w-0 flex-1 text-xs"><p className="truncate">{item.file.name}</p><p className="text-muted-foreground">{formatBytes(item.file.size)}</p></div>
              <Button variant="outline" size="sm" disabled={disabled || !!busy} onClick={() => optimize(item)} aria-label={`Optimize ${item.file.name}`}>
                {busy === item.id ? <Loader2 className="animate-spin" /> : <WandSparkles />} Optimize
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
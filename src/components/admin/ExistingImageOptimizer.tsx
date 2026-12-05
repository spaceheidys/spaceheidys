import { useEffect, useRef, useState } from "react";
import { Loader2, ScanSearch, WandSparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { askOptimize, formatBytes } from "@/lib/imageOptimize";
import { DEFAULT_BACKGROUND_MIN_KB, isHeavyUnoptimizedImage, largestBackgroundsFirst } from "@/lib/backgroundOptimization";
import { loadImageInventory, readUploadedImage, saveOptimizedImage, type ImageScope, type ImageTarget } from "@/lib/adminImageInventory";

type Candidate = ImageTarget & { file: File; previewUrl: string };

export default function ExistingImageOptimizer({ scope, label = "Optimize images" }: { scope: ImageScope; label?: string }) {
  const [open, setOpen] = useState(false);
  const [minKb, setMinKb] = useState(DEFAULT_BACKGROUND_MIN_KB);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [scanned, setScanned] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const controller = useRef<AbortController | null>(null);

  const clearCandidates = () => {
    setCandidates((prev) => {
      prev.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      return [];
    });
  };

  useEffect(() => () => {
    controller.current?.abort();
  }, []);

  const scan = async () => {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setBusy("scan");
    setScanned(false);
    clearCandidates();
    const found: Candidate[] = [];
    let failed = 0;
    try {
      const targets = await loadImageInventory(scope);
      setProgress({ done: 0, total: targets.length });
      for (const [index, target] of targets.entries()) {
        if (abort.signal.aborted) return;
        try {
          const file = await readUploadedImage(target, abort.signal);
          if (isHeavyUnoptimizedImage(file, minKb)) {
            found.push({ ...target, file, previewUrl: URL.createObjectURL(file) });
          }
        } catch {
          if (abort.signal.aborted) return;
          failed++;
        }
        setProgress({ done: index + 1, total: targets.length });
      }
      setCandidates(largestBackgroundsFirst(found));
      setScanned(true);
      if (failed) toast.error(`${failed} images could not be checked`);
    } catch {
      if (!abort.signal.aborted) toast.error("Failed to load images");
    } finally {
      if (!abort.signal.aborted) setBusy(null);
    }
  };

  const optimize = async (item: Candidate) => {
    setBusy(item.id);
    try {
      const chosen = await askOptimize(item.file);
      if (!chosen || chosen === item.file) {
        if (chosen === item.file) toast.info("Original kept — no change");
        return;
      }
      await saveOptimizedImage(item, chosen);
      URL.revokeObjectURL(item.previewUrl);
      setCandidates((prev) => prev.filter((c) => c.id !== item.id));
      toast.success(`Optimized: ${formatBytes(item.file.size)} → ${formatBytes(chosen.size)}`);
      window.dispatchEvent(new CustomEvent("admin-images-updated", { detail: { scope } }));
    } catch {
      toast.error("Optimization failed — original image unchanged");
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 border border-border px-2.5 py-1 text-[10px] font-display tracking-widest uppercase text-muted-foreground hover:text-foreground hover:border-foreground transition-colors"
      >
        <WandSparkles size={11} />
        {label}
      </button>
      <Dialog open={open} onOpenChange={(next) => { if (!next && !busy) { controller.current?.abort(); setOpen(false); } }}>
        <DialogContent className="max-w-lg max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="font-display text-xs tracking-[0.25em] uppercase">Optimize existing images</DialogTitle>
          </DialogHeader>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Minimum size (KB)
              <input
                type="number"
                min={1}
                value={minKb}
                disabled={!!busy}
                onChange={(e) => { setMinKb(Math.max(1, Number(e.target.value) || 1)); setScanned(false); clearCandidates(); }}
                className="w-20 border border-border bg-background px-2 py-1 text-foreground"
              />
            </label>
            <Button variant="outline" size="sm" disabled={!!busy} onClick={scan}>
              {busy === "scan" ? <Loader2 className="animate-spin" /> : <ScanSearch />}
              {busy === "scan" ? `${progress.done}/${progress.total}` : "Check images"}
            </Button>
          </div>
          <div className="overflow-y-auto space-y-2 pr-1">
            {scanned && !candidates.length && (
              <p className="text-xs text-muted-foreground py-4">No heavy JPG/PNG originals found in this section.</p>
            )}
            {candidates.map((item) => (
              <div key={item.id} className="flex items-center gap-3 border-b border-border py-2">
                <img src={item.previewUrl} alt={item.label} className="h-12 w-20 shrink-0 object-cover bg-muted/20" />
                <div className="min-w-0 flex-1 text-xs">
                  <p className="truncate">{item.label}</p>
                  <p className="text-muted-foreground truncate">{item.group} · {formatBytes(item.file.size)}</p>
                </div>
                <Button variant="outline" size="sm" disabled={!!busy} onClick={() => optimize(item)} aria-label={`Optimize ${item.label}`}>
                  {busy === item.id ? <Loader2 className="animate-spin" /> : <WandSparkles />} Optimize
                </Button>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
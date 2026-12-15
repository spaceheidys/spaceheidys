import Achievement from "@/components/Achievement";
import { useState, useEffect } from "react";
import { SITE_MAP_VISIBILITY } from "@/lib/siteMap";
import TaroCell from "./TaroCell";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export const TARO_CELLS = 9;
export const taroCellKey = (i: number) => `taro_cell_${i + 1}`;

/** 3x3 grid of outline squares; each opens its hidden image on click. */
export default function TaroGrid({ get }: { get: (key: string) => string }) {
  const raw = Number(get("taro_grid_opacity"));
  const opacity = Number.isFinite(raw) && get("taro_grid_opacity") !== "" ? Math.min(100, Math.max(0, raw)) / 100 : 0.05;
  const [open, setOpen] = useState<string | null>(null);
  const [fall, setFall] = useState<number | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  useEffect(() => {
    const visibility = (event: Event) => setMapOpen((event as CustomEvent<boolean>).detail);
    window.addEventListener(SITE_MAP_VISIBILITY, visibility);
    return () => window.removeEventListener(SITE_MAP_VISIBILITY, visibility);
  }, []);
  const col = fall === null ? 1 : fall % 3;
  const reducedMotion = useReducedMotion();
  const gridSize = "w-[min(80vmin,calc(100%_-_112px),calc(100svh_-_64px))] aspect-square grid grid-cols-3 grid-rows-3 gap-[clamp(8px,3vmin,32px)]";
  return (
    <>
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className={`${gridSize} pointer-events-auto`}>
          {Array.from({ length: TARO_CELLS }, (_, i) => {
            const img = get(taroCellKey(i));
            return (
              <TaroCell key={i} index={i} opacity={opacity} active={!mapOpen && fall === null && open === null} onClick={() => img && setOpen(img)} onFall={setFall} />
            );
          })}
        </div>
      </div>
      <AnimatePresence>
        {fall !== null && (
          <motion.div key="secret" className="absolute inset-0 z-30 bg-background overflow-hidden" data-map-location="???"
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ duration: 1.2, ease: [0.6, 0, 0.3, 1] }}>
            <Achievement zone="taro_hidden" active />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className={gridSize}>
                <motion.div className="relative aspect-square row-start-2" style={{ gridColumnStart: col + 1 }}
                  initial={{ y: reducedMotion ? 0 : "-100svh" }} animate={{ y: 0 }} transition={{ duration: 1.6, ease: "easeOut" }}>
                  <motion.div className="absolute inset-0 border border-foreground/60"
                    animate={reducedMotion ? undefined : { y: [0, -10, 0, 10, 0], rotate: [0, 1, 0, -1, 0] }}
                    transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1.6 }} />
                </motion.div>
              </div>
            </div>
            <Button type="button" variant="ghost" aria-label="Back to TARO" onClick={() => setFall(null)}
              className="absolute left-[max(4px,env(safe-area-inset-left))] sm:left-4 top-1/2 -translate-y-1/2 h-11 min-w-11 px-2 text-foreground/70 hover:bg-background hover:text-foreground">
              <ArrowLeft size={18} /><span className="hidden md:inline text-xs">BACK</span>
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {open && (
          <motion.button type="button" aria-label="Close image" onClick={() => setOpen(null)}
            className="absolute inset-0 z-20 flex items-center justify-center bg-background/85 p-4 sm:p-8 touch-manipulation"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.img src={open} alt="TARO" className="max-w-full max-h-full object-contain"
              initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }} />
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}

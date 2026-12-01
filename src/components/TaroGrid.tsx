import { useState } from "react";
import TaroCell from "./TaroCell";
import { AnimatePresence, motion } from "framer-motion";

export const TARO_CELLS = 9;
export const taroCellKey = (i: number) => `taro_cell_${i + 1}`;

/** 3x3 grid of outline squares; each opens its hidden image on click. */
export default function TaroGrid({ get }: { get: (key: string) => string }) {
  const raw = Number(get("taro_grid_opacity"));
  const opacity = Number.isFinite(raw) && get("taro_grid_opacity") !== "" ? Math.min(100, Math.max(0, raw)) / 100 : 0.05;
  const [open, setOpen] = useState<string | null>(null);
  const [fall, setFall] = useState<number | null>(null);
  const col = fall === null ? 1 : fall % 3;
  const colX = ["20%", "50%", "80%"][col];
  return (
    <>
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-16">
        <div className="grid grid-cols-3 gap-[4vmin] pointer-events-auto">
          {Array.from({ length: TARO_CELLS }, (_, i) => {
            const img = get(taroCellKey(i));
            return (
              <TaroCell key={i} index={i} opacity={opacity} onClick={() => img && setOpen(img)} onFall={setFall} />
            );
          })}
        </div>
      </div>
      <AnimatePresence>
        {fall !== null && (
          <motion.div key="secret" className="absolute inset-0 z-30 bg-background overflow-hidden"
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ duration: 1.2, ease: [0.6, 0, 0.3, 1] }}>
            <motion.div className="absolute w-[24vmin] h-[24vmin]"
              style={{ left: colX, x: "-50%", y: "-50%" }}
              initial={{ top: "-30%" }} animate={{ top: "50%" }} transition={{ duration: 1.6, ease: "easeOut" }}>
              <motion.div className="absolute inset-0 border border-foreground/60" animate={{ y: [0, -10, 0, 10, 0], rotate: [0, 1, 0, -1, 0] }}
                transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1.6 }} />
            </motion.div>
            <button type="button" onClick={() => setFall(null)}
              className="absolute left-4 top-1/2 -translate-y-1/2 border border-foreground/40 px-3 py-2 text-xs tracking-widest text-foreground hover:bg-foreground hover:text-background">BACK</button>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {open && (
          <motion.button type="button" aria-label="Close image" onClick={() => setOpen(null)}
            className="absolute inset-0 z-20 flex items-center justify-center bg-background/85 p-8"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.img src={open} alt="TARO" className="max-w-full max-h-full object-contain"
              initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }} />
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}

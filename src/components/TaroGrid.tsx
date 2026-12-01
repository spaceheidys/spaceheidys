import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

export const TARO_CELLS = 9;
export const taroCellKey = (i: number) => `taro_cell_${i + 1}`;

/** 3x3 grid of outline squares; each opens its hidden image on click. */
export default function TaroGrid({ get }: { get: (key: string) => string }) {
  const raw = Number(get("taro_grid_opacity"));
  const opacity = Number.isFinite(raw) && get("taro_grid_opacity") !== "" ? Math.min(100, Math.max(0, raw)) / 100 : 0.05;
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-16">
        <div className="grid grid-cols-3 gap-[4vmin] pointer-events-auto">
          {Array.from({ length: TARO_CELLS }, (_, i) => {
            const img = get(taroCellKey(i));
            return (
              <button key={i} type="button" aria-label={`TARO square ${i + 1}`}
                onClick={() => img && setOpen(img)}
                style={{ ["--o" as string]: opacity }}
                className="w-[24vmin] h-[24vmin] border [border-color:hsl(var(--foreground)/var(--o))] hover:[border-color:hsl(var(--foreground)/0.6)] transition-colors" />
            );
          })}
        </div>
      </div>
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

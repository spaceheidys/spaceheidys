import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

interface Props { active: boolean; label: string; title: string; seconds: number; image?: string }

/** Achievement banner that drops from the top center when a screen opens. */
const AchievementToast = ({ active, label, title, seconds, image }: Props) => {
  const reducedMotion = useReducedMotion();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!active) { setShow(false); return; }
    const a = setTimeout(() => setShow(true), 600);
    const b = setTimeout(() => setShow(false), 600 + seconds * 1000);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [active, seconds]);
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          role="status"
          className="absolute left-1/2 top-6 sm:top-10 z-[400] w-max max-w-[calc(100%-2rem)] pointer-events-none border border-foreground/30 bg-background/90 px-6 py-3 text-center backdrop-blur-sm break-words"
          initial={{ y: reducedMotion ? 0 : -180, opacity: 0, x: "-50%" }}
          animate={{ y: 0, opacity: 1, x: "-50%" }}
          exit={{ y: reducedMotion ? 0 : -180, opacity: 0, x: "-50%" }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        >
          {image && <img src={image} alt="" className="mx-auto mb-2 max-h-24 max-w-full w-auto object-contain" />}
          {label && <p className="font-display text-[10px] tracking-normal uppercase text-muted-foreground">✦ {label}</p>}
          {title && <p className="font-display text-sm sm:text-base tracking-normal uppercase text-foreground mt-1">{title}</p>}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
export default AchievementToast;

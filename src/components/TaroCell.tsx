import { useEffect, useRef, useState } from "react";

/** Outline square that glitches when hovered idle: after 3s, then 3 repeats every 10s (2s each). */
export default function TaroCell({ index, opacity, onClick, onFall }: { index: number; opacity: number; onClick: () => void; onFall: (i: number) => void }) {
  const [glitch, setGlitch] = useState(false);
  const timers = useRef<number[]>([]);
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; setGlitch(false); };
  const arm = () => {
    clear();
    for (let n = 0; n < 4; n++) {
      const start = 3000 + n * 10000;
      timers.current.push(window.setTimeout(() => setGlitch(true), start));
      timers.current.push(window.setTimeout(() => setGlitch(false), start + 2000));
    }
    timers.current.push(window.setTimeout(() => onFall(index), 3000 + 3 * 10000 + 2000));
  };
  useEffect(() => clear, []);
  return (
    <button type="button" aria-label={`TARO square ${index + 1}`}
      onClick={onClick} onMouseEnter={arm} onMouseMove={arm} onMouseLeave={clear}
      style={{ ["--o" as string]: opacity }}
      className={`w-[24vmin] h-[24vmin] border [border-color:hsl(var(--foreground)/var(--o))] hover:[border-color:hsl(var(--foreground)/0.6)] transition-colors ${glitch ? "taro-glitch" : ""}`} />
  );
}

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

/** Mouse idle or a stationary touch hold runs the same reveal sequence. */
export default function TaroCell({ index, opacity, onClick, onFall, active = true }: { index: number; opacity: number; onClick: () => void; onFall: (i: number) => void; active?: boolean }) {
  const [glitch, setGlitch] = useState(false);
  const timers = useRef<number[]>([]);
  const hold = useRef<{ x: number; y: number; started: number } | null>(null);
  const suppressClick = useRef(false);
  const fallCallback = useRef(onFall);
  fallCallback.current = onFall;
  const clear = useCallback(() => {
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
    setGlitch(false);
  }, []);
  const arm = () => {
    clear();
    if (!active) return;
    for (let n = 0; n < 4; n++) {
      const start = 3000 + n * 10000;
      timers.current.push(window.setTimeout(() => setGlitch(true), start));
      timers.current.push(window.setTimeout(() => setGlitch(false), start + 2000));
    }
    timers.current.push(window.setTimeout(() => {
      suppressClick.current = true;
      fallCallback.current(index);
    }, 35000));
  };
  useEffect(() => { if (!active) clear(); return clear; }, [active, clear]);
  return (
    <Button type="button" variant="ghost" aria-label={`TARO square ${index + 1}`} disabled={!active}
      onClick={() => { if (!suppressClick.current) onClick(); suppressClick.current = false; clear(); }}
      onContextMenu={event => event.preventDefault()}
      onPointerEnter={event => { if (event.pointerType === "mouse") arm(); }}
      onPointerDown={event => {
        suppressClick.current = false;
        if (event.pointerType === "mouse") return;
        hold.current = { x: event.clientX, y: event.clientY, started: Date.now() };
        event.currentTarget.setPointerCapture?.(event.pointerId);
        arm();
      }}
      onPointerMove={event => {
        if (event.pointerType === "mouse") { arm(); return; }
        const point = hold.current;
        if (point && Math.hypot(event.clientX - point.x, event.clientY - point.y) > 6) {
          suppressClick.current = true;
          hold.current = null;
          clear();
        }
      }}
      onPointerUp={event => {
        if (event.pointerType === "mouse") return;
        if (hold.current && Date.now() - hold.current.started >= 3000) suppressClick.current = true;
        hold.current = null;
        clear();
      }}
      onPointerCancel={() => { suppressClick.current = true; hold.current = null; clear(); }}
      onPointerLeave={event => { if (event.pointerType === "mouse") clear(); }}
      style={{ ["--o" as string]: opacity }}
      className={`w-full h-full aspect-square min-w-0 rounded-none p-0 border touch-none select-none bg-transparent hover:bg-transparent disabled:opacity-100 [border-color:hsl(var(--foreground)/var(--o))] [@media(hover:hover)]:hover:[border-color:hsl(var(--foreground)/0.6)] transition-colors ${glitch ? "taro-glitch" : ""}`} />
  );
}

import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { loadSecretSector, useSecretDoorSettings, type SecretSector } from "@/hooks/useSecretDoorSettings";

const quadrants = [
  { id: "tl", label: "01" },
  { id: "tr", label: "02" },
  { id: "bl", label: "03" },
  { id: "br", label: "04" },
];

const SecretPage = () => {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState<string | null>(null);
  const { settings } = useSecretDoorSettings();
  const impulseRef = useRef<HTMLDivElement | null>(null);
  const [sector, setSector] = useState<SecretSector | null>(null);
  const quadHtml = sector?.status === "open" ? sector.quadrants : {};

  // Wrap user HTML with a strict CSP + runtime lockdown so absolutely no
  // network requests or navigation can escape the iframe.
  const buildSandboxedDoc = (html: string) => {
    const csp = [
      "default-src 'none'",
      "script-src 'unsafe-inline'",
      "style-src 'unsafe-inline'",
      "img-src data: blob:",
      "media-src data: blob:",
      "font-src data: blob:",
      "connect-src 'none'",
      "frame-src 'none'",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'none'",
      "upgrade-insecure-requests",
    ].join("; ");

    const lockdown = `<script>(function(){
      var nop=function(){return null};
      window.fetch=nop;
      window.XMLHttpRequest=function(){};
      window.WebSocket=nop;
      window.EventSource=nop;
      if(window.navigator&&navigator.sendBeacon)navigator.sendBeacon=nop;
      window.open=nop;
      var loc=window.location;
      Object.defineProperty(window,'location',{configurable:false,get:function(){return loc},set:function(){}});
      document.addEventListener('click',function(e){var a=e.target.closest('a');if(a)e.preventDefault()},true);
      document.addEventListener('submit',function(e){e.preventDefault()},true);
    })()</script>`;

    return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><base target="_self"></head><body style="margin:0;background:transparent;color:inherit;">${lockdown}${html}</body></html>`;
  };

  useEffect(() => {
    let active = true;
    loadSecretSector().then((result) => { if (active) setSector(result); });
    // Download links last 10 minutes, so renew them while the visitor stays here.
    const renew = setInterval(() => {
      loadSecretSector().then((result) => { if (active && result.status === "open") setSector(result); });
    }, 9 * 60 * 1000);
    return () => { active = false; clearInterval(renew); };
  }, []);

  // JS-driven perimeter impulse that eases in/out at every corner.
  useEffect(() => {
    if (!expanded) return;
    if (!settings.impulse_enabled) return;
    const el = impulseRef.current;
    if (!el) return;
    const duration = Math.max(1, settings.impulse_speed) * 1000;
    const mode = settings.impulse_mode;
    const easeSmooth = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t); // ease-in-out sine (slow at corners)
    const easeLinear = (t: number) => t;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = ((now - start) % duration) / duration; // 0..1 around loop
      const side = Math.floor(t * 4); // 0..3
      const localRaw = (t * 4) - side;
      const local = mode === "linear" || mode === "pulse" ? easeLinear(localRaw) : easeSmooth(localRaw);
      let x = 0, y = 0;
      if (side === 0) { x = local * 100; y = 0; }           // top L->R
      else if (side === 1) { x = 100; y = local * 100; }    // right T->B
      else if (side === 2) { x = (1 - local) * 100; y = 100; } // bottom R->L
      else { x = 0; y = (1 - local) * 100; }                // left B->T
      el.style.left = `${x}%`;
      el.style.top = `${y}%`;
      if (mode === "pulse") {
        // breathe scale + opacity twice per side
        const phase = (localRaw * Math.PI * 2);
        const s = 0.7 + 0.6 * (0.5 + 0.5 * Math.sin(phase));
        const o = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(phase));
        el.style.transform = `translate(-50%, -50%) scale(${s.toFixed(3)})`;
        el.style.opacity = o.toFixed(3);
      } else {
        el.style.transform = "translate(-50%, -50%)";
        el.style.opacity = "1";
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [expanded, settings.impulse_speed, settings.impulse_enabled, settings.impulse_mode]);

  if (sector?.status !== "open") {
    return (
      <main className="flex h-[100svh] w-screen flex-col items-center justify-center gap-6 bg-background" aria-busy={!sector}>
        {sector && (
          <>
            <p role="alert" className="text-xs font-display tracking-[0.3em] text-muted-foreground">
              {sector.status === "locked" ? "ACCESS DENIED" : "SECTOR UNAVAILABLE"}
            </p>
            <button
              onClick={() => navigate("/")}
              className="text-[10px] tracking-[0.3em] uppercase text-foreground/60 hover:text-foreground transition-colors"
            >
              ← Back
            </button>
          </>
        )}
      </main>
    );
  }

  return (
    <div className="relative h-[100svh] w-screen bg-background overflow-hidden">
      <div className="grid grid-cols-2 grid-rows-2 h-full w-full">
        {quadrants.map((q, i) => (
          <motion.section
            key={q.id}
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.08, duration: 0.4 }}
            onClick={() => setExpanded(q.id)}
            className="relative border border-border flex items-center justify-center overflow-hidden cursor-pointer hover:bg-foreground/[0.02] transition-colors"
          >
            <span className="absolute top-3 left-3 text-[10px] font-display tracking-[0.3em] text-muted-foreground">
              {q.label}
            </span>
            {q.id === "br" ? (
              <div className="flex w-full flex-col items-center gap-4 px-3" onClick={(e) => e.stopPropagation()}>
                <p className="text-[10px] font-display tracking-[0.2em] text-muted-foreground/50 text-center leading-relaxed max-w-[80%]">
                  ACCESS GRANTED<br />
                  WELCOME TO THE HIDDEN SECTOR
                </p>
                {sector.files.length > 0 && (
                  <ul aria-label="Downloads" className="max-h-[22svh] w-full max-w-[260px] overflow-y-auto border-y border-border">
                    {sector.files.map((file) => (
                      <li key={file.id} className="border-b border-border last:border-b-0">
                        <a
                          href={file.file_url}
                          download={file.file_name}
                          className="flex items-center gap-2 px-2 py-2 text-xs text-foreground/70 hover:text-foreground transition-colors"
                        >
                          <Download aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{file.file_name}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
                <button
                  onClick={() => navigate("/")}
                  className="text-[10px] tracking-[0.3em] uppercase text-foreground/40 hover:text-foreground transition-colors"
                >
                  ← Back
                </button>
              </div>
            ) : (
              <span className="text-xs font-display tracking-[0.3em] text-muted-foreground/60">
                {quadHtml[q.id] ? "READY" : "EMPTY"}
              </span>
            )}
          </motion.section>
        ))}
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            key="expanded"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm"
            style={{ padding: 60 }}
          >
            <motion.div
              layoutId={`quad-${expanded}`}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="relative h-full w-full border border-border bg-background overflow-hidden"
            >
              <div className="absolute inset-0 pointer-events-none">
                {settings.impulse_enabled && <div
                  ref={impulseRef}
                  className="absolute w-2 h-2 rounded-full"
                  style={{
                    backgroundColor: settings.impulse_color,
                    boxShadow: `0 0 8px ${settings.impulse_color}99`,
                    transform: "translate(-50%, -50%)",
                    left: 0,
                    top: 0,
                  }}
                />}
              </div>
              <span className="absolute top-4 left-4 text-[10px] font-display tracking-[0.3em] text-muted-foreground">
                {quadrants.find((q) => q.id === expanded)?.label}
              </span>
              <button
                onClick={() => setExpanded(null)}
                aria-label="Close"
                className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center text-foreground/60 hover:text-foreground transition-colors border border-border hover:border-foreground/60 z-10"
              >
                <span className="text-sm leading-none">×</span>
              </button>
              <div className="h-full w-full">
                {quadHtml[expanded] ? (
                  <iframe
                    title={`Quadrant ${expanded}`}
                    srcDoc={buildSandboxedDoc(quadHtml[expanded] || "")}
                    sandbox="allow-scripts"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    className="w-full h-full border-0 bg-background"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center">
                    <span className="text-xs font-display tracking-[0.3em] text-muted-foreground/60">
                      EMPTY
                    </span>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SecretPage;

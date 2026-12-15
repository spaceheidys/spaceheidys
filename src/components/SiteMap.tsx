import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowUpRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { SITE_MAP_QUERY, SITE_MAP_STATE, SITE_MAP_TOGGLE, SITE_MAP_VISIBILITY, canEnterMapNode, mapKeyAction, navigateFromMap, type MapDestination } from "@/lib/siteMap";

type Node = { id: MapDestination | "unknown-1" | "unknown-2"; label: string; subtitle: string };
const branches: { root: Node; children: Node[] }[] = [
  { root: { id: "about", label: "ABOUT", subtitle: "Artist profile" }, children: [] },
  { root: { id: "portfolio", label: "PORTFOLIO", subtitle: "Work and skills" }, children: [
    { id: "skills", label: "SKILLS", subtitle: "Tools and techniques" },
    { id: "projects", label: "PROJECTS", subtitle: "Selected work" },
    { id: "portfolio-gallery", label: "GALLERY", subtitle: "Images and series" },
    { id: "taro", label: "TARO", subtitle: "The cards know" },
  ] },
  { root: { id: "cube", label: "CUBE", subtitle: "Interactive scene" }, children: [
    { id: "radio", label: "RADIO ROOM", subtitle: "The listener" },
    { id: "gnome", label: "GNOME & CAT", subtitle: "Upper passage" },
    { id: "scratch", label: "SCRATCH ART", subtitle: "Lower passage" },
  ] },
  { root: { id: "gallery", label: "GALLERY", subtitle: "Artwork collection" }, children: [
    { id: "gallery", label: "FILTERS", subtitle: "By medium" },
    { id: "gallery", label: "ARTWORK", subtitle: "Images and series" },
  ] },
  { root: { id: "contacts", label: "CONTACTS", subtitle: "Collaborations" }, children: [
    { id: "contacts", label: "EMAIL", subtitle: "Get in touch" },
  ] },
];

function MapOverlay({ close, select }: { close: () => void; select: (destination: MapDestination) => void }) {
  const reduced = useReducedMotion();
  const location = useLocation();
  const panel = useRef<HTMLDivElement>(null);
  const [taroReady, setTaroReady] = useState(false);
  const [current, setCurrent] = useState(location.pathname === "/" ? "HOME" : location.pathname.slice(1).toUpperCase());
  const [mystery, setMystery] = useState<string | null>(null);
  const mysteryTimer = useRef<ReturnType<typeof setTimeout>>();
  const [social, setSocial] = useState<Record<string, string>>({});

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = document.getElementById("root");
    const previousInert = root?.inert ?? false;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (root) root.inert = true;
    panel.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    const state = (event: Event) => {
      const detail = (event as CustomEvent<{ taroReady?: boolean; current?: string }>).detail;
      if (typeof detail?.taroReady === "boolean") setTaroReady(detail.taroReady);
      if (detail?.current) setCurrent(detail.current);
    };
    const trap = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const buttons = Array.from(panel.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    window.addEventListener(SITE_MAP_STATE, state);
    document.addEventListener("keydown", trap);
    window.dispatchEvent(new CustomEvent(SITE_MAP_VISIBILITY, { detail: true }));
    window.dispatchEvent(new Event(SITE_MAP_QUERY));
    let alive = true;
    supabase.from("social_links").select("label,url").eq("is_visible", true).eq("link_type", "social").then(({ data }) => {
      if (!alive) return;
      const links: Record<string, string> = {};
      for (const link of data ?? []) {
        if (!/^https?:\/\//i.test(link.url)) continue;
        for (const service of ["behance", "twitch"]) {
          if (link.label.toLowerCase().includes(service) || new URL(link.url).hostname.includes(`${service}.`)) links[service] = link.url;
        }
      }
      setSocial(links);
    });
    return () => {
      alive = false;
      clearTimeout(mysteryTimer.current);
      window.removeEventListener(SITE_MAP_STATE, state);
      document.removeEventListener("keydown", trap);
      document.body.style.overflow = previousOverflow;
      if (root) root.inert = previousInert;
      window.dispatchEvent(new CustomEvent(SITE_MAP_VISIBILITY, { detail: false }));
      previousFocus?.focus({ preventScroll: true });
    };
  }, []);

  function react(id: string) {
    clearTimeout(mysteryTimer.current);
    setMystery(id);
    mysteryTimer.current = setTimeout(() => setMystery(null), 900);
  }
  function node(item: Node, root = false) {
    const locked = !canEnterMapNode(item.id, taroReady);
    return <Button variant="outline" type="button" key={`${item.id}-${item.label}`} aria-label={item.label}
      data-map-node={item.id} data-locked={locked} onClick={() => locked ? react(item.id) : select(item.id as MapDestination)}
      className={`site-map-node ${root ? "site-map-root" : ""} ${locked ? "site-map-locked" : ""} ${mystery === item.id ? "site-map-mystery" : ""}`}>
      <span className="text-xs sm:text-sm font-normal tracking-[0.12em]">{item.label}</span>
      <span className="text-[10px] sm:text-xs text-muted-foreground font-normal">{item.subtitle}</span>
      {locked && <span aria-hidden="true" className="absolute right-2 top-2 text-[8px] text-muted-foreground">◇</span>}
    </Button>;
  }

  return <motion.div ref={panel} role="dialog" aria-modal="true" aria-labelledby="site-map-title" data-site-map="open"
    className="fixed inset-0 z-[1000] bg-background text-foreground overflow-y-auto overscroll-contain scrollbar-hide"
    initial={{ opacity: 0, y: reduced ? 0 : 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduced ? 0 : -10 }}
    transition={{ duration: reduced ? 0 : 0.32 }}>
    <div className="mx-auto min-h-full w-full max-w-[1500px] px-4 py-5 sm:px-8 sm:py-8 lg:px-12 flex flex-col">
      <header className="relative flex items-center justify-between gap-3 border-b border-foreground/30 pb-5 sm:pb-7">
        <Button variant="ghost" onClick={close} className="rounded-none px-0 text-[10px] sm:text-xs hover:bg-transparent hover:text-foreground text-muted-foreground">サイトマップ MAP</Button>
        <div className="absolute left-1/2 -translate-x-1/2 text-center pointer-events-none">
          <span className="hidden sm:block text-xs font-jp text-muted-foreground mb-1">サイトマップ</span>
          <h1 id="site-map-title" className="text-sm sm:text-xl font-normal tracking-[0.2em]">SITE MAP</h1>
        </div>
        <Button variant="ghost" aria-label="Close map" onClick={close} className="rounded-none px-2 text-[10px] sm:text-xs text-foreground/70 hover:bg-secondary hover:text-foreground"><X /> <span>CLOSE</span></Button>
      </header>
      <div className="flex justify-between py-4 text-[9px] sm:text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
        <span>SPACEHEIDYS.COM</span><span>● {current}</span>
      </div>
      <main className="site-map-tree flex-1">
        <div className="site-map-home">{node({ id: "home", label: "HOME", subtitle: "Main page" }, true)}</div>
        <div className="site-map-branches">
          {branches.map(branch => <section key={branch.root.id} className="site-map-branch">
            {node(branch.root)}
            {branch.children.length > 0 && <div className="site-map-children">{branch.children.map(item => node(item))}</div>}
          </section>)}
        </div>
        <div className="site-map-secrets">
          <span className="hidden md:block text-[9px] tracking-[0.2em] text-muted-foreground">TARO</span>
          <span aria-hidden="true" className="site-map-secret-line" />
          {node({ id: "unknown-1", label: "???", subtitle: "" })}
          <span aria-hidden="true" className="site-map-secret-line" />
          {node({ id: "unknown-2", label: "???", subtitle: "" })}
        </div>
      </main>
      <footer className="grid grid-cols-2 md:grid-cols-5 gap-3 border-t border-foreground/30 pt-5 mt-5 sm:mt-7 sm:pt-7">
        {node({ id: "secret-door", label: "SECRET DOOR", subtitle: "By invitation" })}
        {node({ id: "shop", label: "SHOP", subtitle: "Prints and objects" })}
        {node({ id: "wallpapers", label: "WALLPAPERS", subtitle: "Main screen" })}
        {["behance", "twitch"].map(label => <Button key={label} variant="outline" disabled={!social[label]} onClick={() => { window.open(social[label], "_blank", "noopener,noreferrer"); close(); }} className="site-map-node">
          <span className="text-xs sm:text-sm tracking-[0.12em] uppercase flex items-center gap-2">{label}<ArrowUpRight /></span>
          <span className="text-[10px] sm:text-xs text-muted-foreground font-normal">{label === "behance" ? "Art portfolio" : "Streaming channel"}</span>
        </Button>)}
      </footer>
    </div>
  </motion.div>;
}

/** Overlay, not a route: underlying scenes and audio remain mounted. */
export default function SiteMap() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const pending = useRef<MapDestination | null>(null);
  const publicPage = ["/", "/gallery", "/shop", "/secret"].includes(location.pathname);
  useEffect(() => {
    if (!publicPage) return;
    const toggle = () => { pending.current = null; setOpen(value => !value); };
    const keyboard = (event: KeyboardEvent) => {
      const target = event.target;
      const editing = target instanceof HTMLElement && !!target.closest("input,textarea,select,[contenteditable=true]");
      const action = mapKeyAction(event, editing, open);
      if (!action) return;
      event.preventDefault(); event.stopImmediatePropagation();
      if (action === "toggle") toggle(); else { pending.current = null; setOpen(false); }
    };
    window.addEventListener(SITE_MAP_TOGGLE, toggle);
    window.addEventListener("keydown", keyboard, true);
    return () => { window.removeEventListener(SITE_MAP_TOGGLE, toggle); window.removeEventListener("keydown", keyboard, true); };
  }, [publicPage, open]);
  return createPortal(<AnimatePresence onExitComplete={() => {
    const destination = pending.current;
    pending.current = null;
    if (!destination) return;
    if (location.pathname === "/") navigateFromMap(destination);
    else navigate("/", { state: { mapDestination: destination } });
  }}>
    {open && publicPage && <MapOverlay key="site-map" close={() => { pending.current = null; setOpen(false); }} select={destination => { pending.current = destination; setOpen(false); }} />}
  </AnimatePresence>, document.body);
}
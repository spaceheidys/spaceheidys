import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, ArrowUpRight, Mail, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { SITE_MAP_INFO_CLOSE, SITE_MAP_QUERY, SITE_MAP_STATE, SITE_MAP_TOGGLE, SITE_MAP_VISIBILITY, SITE_MAP_VISITED, canFastTravel, hasOpenedMap, mapEmailLink, mapKeyAction, mapRoomFromLocation, navigateFromMap, readMapVisits, recordMapOpening, recordMapVisit, showMapShortcut, type MapDestination } from "@/lib/siteMap";
import { mapRoomInfo } from "@/lib/siteMapRooms";
import { useSectionContent } from "@/hooks/useSectionContent";

type Node = { id: MapDestination | "unknown-1" | "unknown-2" | "behance" | "twitch"; label: string; subtitle: string };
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

function MapOverlay({ close, select, visited }: { close: () => void; select: (destination: MapDestination) => void; visited: string[] }) {
  const reduced = useReducedMotion();
  const location = useLocation();
  const panel = useRef<HTMLDivElement>(null);
  const [taroReady, setTaroReady] = useState(false);
  const [current, setCurrent] = useState(location.pathname === "/" ? "HOME" : location.pathname.slice(1).toUpperCase());
  const [mystery, setMystery] = useState<string | null>(null);
  const mysteryTimer = useRef<ReturnType<typeof setTimeout>>();
  const [social, setSocial] = useState<Record<string, string>>({});
  const [info, setInfo] = useState<Node | null>(null);
  const { get: getContent, loading: contactLoading } = useSectionContent();
  const emailLink = mapEmailLink(getContent("contact_email") || "spaceheidys@gmail.com");

  useEffect(() => {
    const dismiss = () => setInfo(null);
    window.addEventListener(SITE_MAP_INFO_CLOSE, dismiss);
    return () => window.removeEventListener(SITE_MAP_INFO_CLOSE, dismiss);
  }, []);

  useEffect(() => {
    if (!info) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.current?.querySelector<HTMLButtonElement>("[data-map-info] button")?.focus({ preventScroll: true });
    return () => previousFocus?.focus({ preventScroll: true });
  }, [info]);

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
      const scope = panel.current?.querySelector("[data-map-info]") ?? panel.current;
      const buttons = Array.from(scope?.querySelectorAll<HTMLElement>("button:not(:disabled),a[href]") ?? []);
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
  function travel(item: Node) {
    if (item.id === "behance" || item.id === "twitch") {
      if (!social[item.id]) return;
      window.open(social[item.id], "_blank", "noopener,noreferrer");
      close();
    } else if (canFastTravel(item.id, visited, taroReady)) select(item.id as MapDestination);
  }
  function node(item: Node, root = false) {
    const unknown = item.id.startsWith("unknown-");
    const external = item.id === "behance" || item.id === "twitch";
    const available = external ? !!social[item.id] : canFastTravel(item.id, visited, taroReady);
    return <div key={`${item.id}-${item.label}`} className={`site-map-room ${root ? "site-map-home-room" : ""}`} data-map-room={item.id} data-visited={visited.includes(item.id)}>
      <Button variant="outline" type="button" aria-label={item.label}
      data-map-node={item.id} data-locked={!available} onClick={() => unknown ? react(item.id) : setInfo(item)}
      className={`site-map-node focus-visible:ring-foreground ${root ? "site-map-root hover:bg-foreground hover:text-background" : "hover:bg-card hover:text-foreground"} ${unknown ? "site-map-locked" : ""} ${available ? "site-map-with-travel" : ""} ${mystery === item.id ? "site-map-mystery" : ""}`}>
      <span className="text-xs sm:text-sm font-normal tracking-[0.12em]">{item.label}</span>
      <span className="text-[10px] sm:text-xs text-muted-foreground font-normal">{item.subtitle}</span>
      {!available && <span aria-hidden="true" className="absolute right-2 top-2 text-[8px] text-muted-foreground">◇</span>}
      </Button>
      {available && <Button variant="ghost" size="icon" aria-label={`Go to ${item.label}`} title={external ? `Open ${item.label}` : `Go to ${item.label}`} onClick={() => travel(item)} className={`site-map-travel focus-visible:ring-foreground ${root ? "hover:bg-foreground hover:text-background" : "hover:bg-card hover:text-foreground"}`}>
        {external ? <ArrowUpRight /> : <ArrowRight />}
      </Button>}
    </div>;
  }

  const description = info ? mapRoomInfo[info.label] ?? mapRoomInfo[info.id] : null;
  const infoExternal = info?.id === "behance" || info?.id === "twitch";
  const infoTravel = info ? infoExternal ? !!social[info.id] : canFastTravel(info.id, visited, taroReady) : false;

  return <motion.div ref={panel} role="dialog" aria-modal="true" aria-label="Site map" data-site-map="open"
    className="fixed inset-0 z-[1000] bg-background text-foreground overflow-y-auto overscroll-contain scrollbar-hide"
    initial={{ opacity: 0, y: reduced ? 0 : 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduced ? 0 : -10 }}
    transition={{ duration: reduced ? 0 : 0.32 }}>
    <div className="mx-auto min-h-full w-full max-w-[1500px] px-4 py-5 sm:px-8 sm:py-8 lg:px-12 flex flex-col">
      <header className="relative flex items-center justify-between gap-3 border-b border-foreground/30 pb-5 sm:pb-7">
        <Button variant="ghost" onClick={close} className="rounded-none px-0 text-[10px] sm:text-xs hover:bg-transparent hover:text-foreground text-muted-foreground">サイトマップ MAP</Button>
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
        {node({ id: "behance", label: "BEHANCE", subtitle: "Art portfolio" })}
        {node({ id: "twitch", label: "TWITCH", subtitle: "Streaming channel" })}
      </footer>
    </div>
    <AnimatePresence>
      {info && description && <motion.div className="fixed inset-0 z-10 bg-background/90 flex items-center justify-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.2 }} onClick={() => setInfo(null)}>
        <motion.section data-map-info role="dialog" aria-modal="true" aria-labelledby="map-room-title" aria-describedby="map-room-description" className="relative w-full max-w-[600px] max-h-[85svh] overflow-y-auto scrollbar-hide border border-foreground/40 bg-background p-6 sm:p-8" initial={{ y: reduced ? 0 : 12 }} animate={{ y: 0 }} onClick={event => event.stopPropagation()}>
          <Button variant="ghost" size="icon" aria-label="Close room information" onClick={() => setInfo(null)} className="absolute right-3 top-3 rounded-none hover:bg-secondary hover:text-foreground"><X /></Button>
          <span className="text-[10px] text-muted-foreground">{info.label}</span>
          <h2 id="map-room-title" className="mt-5 pr-3 text-xl font-normal break-words">{description.path}</h2>
          <p id="map-room-description" className="mt-5 text-sm leading-7 text-foreground/75">{description.description}</p>
          {info.label === "EMAIL" && emailLink && !contactLoading && <p className="mt-4 text-sm text-muted-foreground break-all">{emailLink.slice(7)}</p>}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button variant="outline" onClick={() => setInfo(null)} className="rounded-none hover:bg-secondary hover:text-foreground"><ArrowLeft /> Back to map</Button>
            {info.label === "EMAIL" && emailLink && !contactLoading && <Button asChild variant="outline" className="rounded-none"><a href={emailLink}><Mail /> Write email</a></Button>}
            {infoTravel && <Button variant="outline" onClick={() => travel(info)} className="rounded-none hover:bg-secondary hover:text-foreground">{infoExternal ? <ArrowUpRight /> : <ArrowRight />} {infoExternal ? "Open" : "Go to room"}</Button>}
          </div>
        </motion.section>
      </motion.div>}
    </AnimatePresence>
  </motion.div>;
}

/** Overlay, not a route: underlying scenes and audio remain mounted. */
export default function SiteMap() {
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(hasOpenedMap);
  const location = useLocation();
  const navigate = useNavigate();
  const pending = useRef<MapDestination | null>(null);
  const [visited, setVisited] = useState<string[]>(readMapVisits);
  const publicPage = ["/", "/gallery", "/shop", "/secret"].includes(location.pathname);
  useEffect(() => {
    if (!open) return;
    recordMapOpening();
    setOpened(true);
  }, [open]);
  useEffect(() => {
    const visit = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      setVisited(value => value.includes(id) ? value : [...value, id]);
    };
    window.addEventListener(SITE_MAP_VISITED, visit);
    return () => window.removeEventListener(SITE_MAP_VISITED, visit);
  }, []);

  useEffect(() => {
    if (!publicPage) return;
    const routeRoom: Record<string, MapDestination> = { "/": "home", "/gallery": "gallery", "/shop": "shop", "/secret": "secret-door" };
    const room = routeRoom[location.pathname];
    if (room) recordMapVisit(room);
    const discover = () => {
      for (const element of document.querySelectorAll<HTMLElement>("[data-map-location]")) {
        const destination = mapRoomFromLocation(element.dataset.mapLocation || "");
        if (destination && element.getClientRects().length) recordMapVisit(destination);
      }
    };
    discover();
    const observer = new MutationObserver(discover);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-map-location"] });
    return () => observer.disconnect();
  }, [publicPage, location.pathname]);
  useEffect(() => {
    if (!publicPage) return;
    const toggle = () => { pending.current = null; setOpen(value => !value); };
    const keyboard = (event: KeyboardEvent) => {
      const target = event.target;
      const editing = target instanceof HTMLElement && !!target.closest("input,textarea,select,[contenteditable=true]");
      const action = mapKeyAction(event, editing, open);
      if (!action) return;
      event.preventDefault(); event.stopImmediatePropagation();
      if (action === "close" && document.querySelector("[data-map-info]")) {
        window.dispatchEvent(new Event(SITE_MAP_INFO_CLOSE));
        return;
      }
      if (action === "toggle") toggle(); else { pending.current = null; setOpen(false); }
    };
    window.addEventListener(SITE_MAP_TOGGLE, toggle);
    window.addEventListener("keydown", keyboard, true);
    return () => { window.removeEventListener(SITE_MAP_TOGGLE, toggle); window.removeEventListener("keydown", keyboard, true); };
  }, [publicPage, open]);
  return createPortal(<>
    {showMapShortcut(opened, open, publicPage) && <Button variant="outline" size="icon" aria-label="Open map" aria-keyshortcuts="M" title="サイトマップ MAP (M)" onClick={() => setOpen(true)} className="fixed bottom-6 right-[76px] sm:right-20 z-[450] h-10 w-10 rounded-none border-foreground/40 bg-background/90 text-foreground font-mono hover:bg-accent hover:text-accent-foreground">M</Button>}
    <AnimatePresence onExitComplete={() => {
    const destination = pending.current;
    pending.current = null;
    if (!destination) return;
    if (location.pathname === "/") navigateFromMap(destination);
    else navigate("/", { state: { mapDestination: destination } });
  }}>
    {open && publicPage && <MapOverlay key="site-map" visited={visited} close={() => { pending.current = null; setOpen(false); }} select={destination => { pending.current = destination; setOpen(false); }} />}
  </AnimatePresence></>, document.body);
}
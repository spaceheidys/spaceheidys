import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, ArrowUpRight, Mail, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { SITE_MAP_INFO_CLOSE, SITE_MAP_QUERY, SITE_MAP_STATE, SITE_MAP_TOGGLE, SITE_MAP_VISIBILITY, SITE_MAP_VISITED, canFastTravel, canInspectMapRoom, mapEmailLink, mapKeyAction, mapRoomFromLocation, navigateFromMap, readMapVisits, recordMapVisit, type MapDestination } from "@/lib/siteMap";
import { mapRoomInfo } from "@/lib/siteMapRooms";
import { useSectionContent } from "@/hooks/useSectionContent";
import MapAchievements from "@/components/MapAchievements";
import { ACHIEVEMENTS_UPDATED, clearNewAchievements, readAchievements } from "@/lib/achievements";
import { nextMapDenial, type MapDenialSequence } from "@/lib/siteMap";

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
  const panel = useRef<HTMLDivElement>(null);
  const [taroReady, setTaroReady] = useState(false);
  const [mystery, setMystery] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const mysteryTimer = useRef<ReturnType<typeof setTimeout>>();
  const denialSequence = useRef<MapDenialSequence | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>();
  const [glitch, setGlitch] = useState<"idle" | "active" | "closing">("idle");
  const [social, setSocial] = useState<Record<string, string>>({});
  const [info, setInfo] = useState<Node | null>(null);
  const [category, setCategory] = useState<"map" | "achievements">("map");
  const [unlocked, setUnlocked] = useState(readAchievements);
  const { get: getContent, loading: contactLoading } = useSectionContent();
  const emailLink = mapEmailLink(getContent("contact_email") || "spaceheidys@gmail.com");

  useEffect(() => {
    const update = (event: Event) => setUnlocked((event as CustomEvent<string[]>).detail);
    window.addEventListener(ACHIEVEMENTS_UPDATED, update);
    return () => window.removeEventListener(ACHIEVEMENTS_UPDATED, update);
  }, []);

  useEffect(() => { if (category === "achievements") clearNewAchievements(); }, [category, unlocked]);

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
    if (root) root.inert = true;
    panel.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    const state = (event: Event) => {
      const detail = (event as CustomEvent<{ taroReady?: boolean }>).detail;
      if (typeof detail?.taroReady === "boolean") setTaroReady(detail.taroReady);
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
      clearTimeout(closeTimer.current);
      window.removeEventListener(SITE_MAP_STATE, state);
      document.removeEventListener("keydown", trap);
      if (root) root.inert = previousInert;
      window.dispatchEvent(new CustomEvent(SITE_MAP_VISIBILITY, { detail: false }));
      previousFocus?.focus({ preventScroll: true });
    };
  }, []);

  function react(id: string) {
    if (glitch === "closing") return;
    const next = nextMapDenial(denialSequence.current, id);
    denialSequence.current = next;
    if (next.effect === "close") {
      setGlitch("closing");
      closeTimer.current = setTimeout(close, reduced ? 0 : 240);
    } else {
      setGlitch(next.effect === "glitch" ? "active" : "idle");
    }
    clearTimeout(mysteryTimer.current);
    setMystery(id);
    mysteryTimer.current = setTimeout(() => setMystery(null), 200);
  }
  function travel(item: Node) {
    if (item.id === "behance" || item.id === "twitch") {
      if (!social[item.id]) return;
      window.open(social[item.id], "_blank", "noopener,noreferrer");
      setInfo(null);
    } else if (canFastTravel(item.id, visited, taroReady)) {
      setInfo(null);
      select(item.id as MapDestination);
    }
  }
  function node(item: Node, root = false) {
    const unknown = item.id.startsWith("unknown-");
    const external = item.id === "behance" || item.id === "twitch";
    const available = external ? !!social[item.id] : canFastTravel(item.id, visited, taroReady);
    const inspectable = external || canInspectMapRoom(item.id, visited, taroReady);
    const reactionId = `${item.id}-${item.label}`;
    const denied = !inspectable && (hovered === reactionId || mystery === reactionId);
    return <div key={`${item.id}-${item.label}`} className={`site-map-room ${!external && !visited.includes(item.id) ? "opacity-80" : "opacity-100"} ${root ? "site-map-home-room" : ""}`} data-map-room={item.id} data-visited={visited.includes(item.id)}>
      <Button variant="outline" type="button" aria-label={item.label}
      data-map-node={item.id} data-locked={!available} data-map-denied={denied}
      onMouseEnter={() => { if (!inspectable) setHovered(reactionId); }} onMouseLeave={() => setHovered(null)}
      onFocus={() => { if (!inspectable) setHovered(reactionId); }} onBlur={() => setHovered(null)}
      onClick={() => {
        if (glitch === "closing") return;
        if (inspectable) { denialSequence.current = null; setGlitch("idle"); setInfo(item); }
        else react(reactionId);
      }}
      className={`site-map-node focus-visible:ring-foreground hover:bg-card hover:text-foreground ${root ? "site-map-root" : ""} ${unknown ? "site-map-locked" : ""} ${available ? "site-map-with-travel" : ""} ${!external && !visited.includes(item.id) ? "site-map-unvisited" : ""}`}>
      <span className={`text-xs sm:text-sm font-normal ${denied ? "site-map-mystery font-mono" : "tracking-[0.12em]"}`}>{denied ? "ACCESS DENIED" : item.label}</span>
      <span className={`text-[10px] sm:text-xs text-muted-foreground font-normal ${denied ? "site-map-mystery" : ""}`}>{denied ? unknown ? "" : "VISIT ROOM FIRST" : item.subtitle}</span>
      {!available && <span aria-hidden="true" title="Hint coming soon" className="site-map-hint">?</span>}
      </Button>
      {available && <Button variant="ghost" size="icon" aria-label={`Go to ${item.label}`} title={external ? `Open ${item.label}` : `Go to ${item.label}`} onClick={() => travel(item)} className="site-map-travel focus-visible:ring-foreground hover:bg-card hover:text-foreground">
        {external ? <ArrowUpRight /> : <ArrowRight />}
      </Button>}
    </div>;
  }

  const description = info ? mapRoomInfo[info.label] ?? mapRoomInfo[info.id] : null;
  const infoExternal = info?.id === "behance" || info?.id === "twitch";
  const infoTravel = info ? infoExternal ? !!social[info.id] : canFastTravel(info.id, visited, taroReady) : false;

  return <motion.div ref={panel} role="dialog" aria-modal="true" aria-label="Site map" data-site-map="open" data-map-glitch={glitch}
    className={`site-map-overlay ${glitch !== "idle" ? "site-map-glitch" : ""} ${glitch === "closing" ? "site-map-glitch-closing" : ""} fixed z-[1000] border border-foreground/30 bg-background text-foreground overflow-y-auto overscroll-contain scrollbar-hide`}
    initial={{ opacity: 0, y: reduced ? 0 : 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduced ? 0 : -10 }}
    transition={{ duration: reduced ? 0 : 0.32 }}>
    <div className="mx-auto min-h-full w-full max-w-[1500px] px-4 py-5 sm:px-8 sm:py-8 lg:px-12 flex flex-col">
      <header className="relative flex flex-wrap items-center justify-between gap-3 border-b border-foreground/30 pb-5 sm:pb-7">
        <div role="tablist" aria-label="Map categories" className="flex items-center gap-4 sm:gap-7">
          <Button id="map-tab" role="tab" aria-selected={category === "map"} aria-controls="map-panel" variant="ghost" onClick={() => { setInfo(null); setCategory("map"); }} className={`rounded-none border-b px-0 text-[10px] sm:text-xs hover:bg-transparent hover:text-foreground focus-visible:ring-0 focus-visible:ring-offset-0 ${category === "map" ? "border-foreground text-foreground" : "border-transparent text-muted-foreground"}`}>サイトマップ MAP</Button>
          <Button id="map-achievements-tab" role="tab" aria-selected={category === "achievements"} aria-controls="map-achievements-panel" variant="ghost" onClick={() => { setInfo(null); setCategory("achievements"); }} className={`rounded-none border-b px-0 text-[10px] sm:text-xs hover:bg-transparent hover:text-foreground focus-visible:ring-0 focus-visible:ring-offset-0 ${category === "achievements" ? "border-foreground text-foreground" : "border-transparent text-muted-foreground"}`}>ACHIEVEMENTS</Button>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" aria-label="Close map with M" aria-keyshortcuts="M" title="サイトマップ MAP (M)" onClick={close} className="rounded-none px-2 text-[10px] sm:text-xs text-foreground/70 hover:bg-secondary hover:text-foreground font-mono">[ M ]</Button>
          <Button variant="ghost" aria-label="Close map" onClick={close} className="rounded-none px-2 text-[10px] sm:text-xs text-foreground/70 hover:bg-secondary hover:text-foreground"><X /> <span>CLOSE</span></Button>
        </div>
      </header>
      {category === "achievements" ? <MapAchievements unlocked={unlocked} get={getContent} loading={contactLoading} /> : <>
      <main id="map-panel" role="tabpanel" aria-labelledby="map-tab" className="site-map-tree flex-1">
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
      </>}
    </div>
    <AnimatePresence>
      {info && description && <motion.div className="absolute inset-0 z-10 bg-background/90 flex items-center justify-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.2 }} onClick={() => setInfo(null)}>
        <motion.section data-map-info role="dialog" aria-modal="true" aria-labelledby="map-room-title" aria-describedby="map-room-description" className="relative w-full max-w-[600px] max-h-[85svh] overflow-y-auto scrollbar-hide border border-foreground/40 bg-background p-6 sm:p-8" initial={{ y: reduced ? 0 : 12 }} animate={{ y: 0 }} onClick={event => event.stopPropagation()}>
          <Button variant="ghost" size="icon" aria-label="Close room information" onClick={() => setInfo(null)} className="absolute right-3 top-3 rounded-none hover:bg-secondary hover:text-foreground"><X /></Button>
          <h2 id="map-room-title" className="flex flex-wrap items-baseline gap-x-2 gap-y-1 pr-8 text-base font-normal sm:gap-x-6 sm:pr-10 sm:text-lg">
            <span className="whitespace-nowrap text-muted-foreground">{description.japanese}</span>
            <span className="whitespace-nowrap sm:tracking-[0.12em]">{info.label}</span>
            <span className="whitespace-nowrap font-mono text-[10px] text-muted-foreground sm:text-xs">{description.path}</span>
          </h2>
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
  const location = useLocation();
  const navigate = useNavigate();
  const [visited, setVisited] = useState<string[]>(readMapVisits);
  const publicPage = ["/", "/gallery", "/shop", "/secret"].includes(location.pathname);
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
    const toggle = () => setOpen(value => !value);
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
      if (action === "toggle") toggle(); else setOpen(false);
    };
    window.addEventListener(SITE_MAP_TOGGLE, toggle);
    window.addEventListener("keydown", keyboard, true);
    return () => { window.removeEventListener(SITE_MAP_TOGGLE, toggle); window.removeEventListener("keydown", keyboard, true); };
  }, [publicPage, open]);
  return createPortal(<>
    <AnimatePresence>
    {open && publicPage && <MapOverlay key="site-map" visited={visited} close={() => setOpen(false)} select={destination => {
      if (location.pathname === "/") navigateFromMap(destination);
      else navigate("/", { state: { mapDestination: destination } });
    }} />}
  </AnimatePresence></>, document.body);
}
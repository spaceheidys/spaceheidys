import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useGallerySubs } from "@/hooks/useGallerySubs";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, RotateCw, ArrowUp, X, ChevronLeft, ChevronRight, Heart, Copy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useFavorites } from "@/hooks/useFavorites";
import { useSocialLinks, buildShareUrl } from "@/hooks/useSocialLinks";
import { toast } from "sonner";
import { useSectionSettings } from "@/hooks/useSectionSettings";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useIsMobile } from "@/hooks/use-mobile";
import SEO from "@/components/SEO";

interface GalleryItem {
  id: string;
  title: string;
  description: string;
  notes: string;
  image_url: string;
  subsection: string | null;
  group_id: string | null;
  tags: string[];
  project_date: string;
  allow_rotate: boolean;
}

interface GroupImageEntry {
  url: string;
  notes: string;
  allowRotate?: boolean;
}

interface GalleryEntry {
  id: string;
  title: string;
  description: string;
  notes?: string;
  image_url: string;
  subsection: string | null;
  groupImages?: GroupImageEntry[];
  tags?: string[];
  project_date?: string;
  allowRotate?: boolean;
}

const SWIPE_THRESHOLD = 50;

// ─── PlatformIcon ──────────────────────────────────────────────────────────────
const PlatformIcon = ({ label }: { label: string }) => {
  const l = label.toLowerCase();
  if (l.includes("x") || l.includes("twitter"))
    return <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>;
  if (l.includes("facebook"))
    return <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>;
  if (l.includes("telegram"))
    return <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>;
  return <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-current" strokeWidth="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>;
};

// ─── ShareBar ──────────────────────────────────────────────────────────────────
const ShareBar = ({ shareUrl, title, compact = false }: { shareUrl: string; title: string; compact?: boolean }) => {
  const { links } = useSocialLinks();
  const shareLinks = links;
  const copyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    toast.success("Link copied to clipboard", { style: { background: "#111", color: "#fff", border: "1px solid rgba(255,255,255,0.1)" } });
  };
  if (shareLinks.length === 0 && !shareUrl) return null;
  return (
    <TooltipProvider delayDuration={300}>
      <div className={`flex items-center ${compact ? "gap-1.5" : "gap-3"}`}>
        {shareLinks.map((link) => (
          <Tooltip key={link.id}>
            <TooltipTrigger asChild>
              <a
                href={link.share_url_template ? buildShareUrl(link.share_url_template, shareUrl, title) : "#"}
                target={link.share_url_template ? "_blank" : undefined}
                rel="noopener noreferrer"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!link.share_url_template) {
                    e.preventDefault();
                    copyLink();
                  }
                }}
                className={`${compact ? "w-6 h-6" : "w-7 h-7"} flex items-center justify-center border border-white/15 text-white/40 hover:text-white hover:border-white/40 transition-colors rounded-sm shrink-0`}
              >
                {link.icon_url ? (
                  <img src={link.icon_url} alt={link.label} className="w-3.5 h-3.5 object-contain invert opacity-60 hover:opacity-100 transition-opacity" />
                ) : (
                  <PlatformIcon label={link.label} />
                )}
              </a>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-[10px] tracking-widest font-display uppercase bg-card border-border text-foreground">{link.label}</TooltipContent>
          </Tooltip>
        ))}
        {shareLinks.length > 0 && <div className="w-[1px] h-4 bg-white/10" />}
        <Tooltip>
          <TooltipTrigger asChild>
            <button onClick={(e) => { e.stopPropagation(); copyLink(); }} className={`${compact ? "w-6 h-6" : "w-7 h-7"} flex items-center justify-center border border-white/15 text-white/40 hover:text-white hover:border-white/40 transition-colors rounded-sm shrink-0`}>
              <Copy className={compact ? "w-3 h-3" : "w-3.5 h-3.5"} />
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-[10px] tracking-widest font-display uppercase bg-card border-border text-foreground">Copy Link</TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
};

const Gallery = () => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { subs: gallerySubs } = useGallerySubs();
  const tabs = useMemo(() => ["ALL", ...gallerySubs.map((s) => s.en)], [gallerySubs]);
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [activeTab, setActiveTab] = useState<string>("ALL");
  const [selectedEntry, setSelectedEntry] = useState<GalleryEntry | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const { toggle, isFavorite } = useFavorites();
  const touchStartX = useRef<number | null>(null);
  const groupScrollRef = useRef<HTMLDivElement | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [zoomedImg, setZoomedImg] = useState<string | null>(null);
  const [zoomAllowRotate, setZoomAllowRotate] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [zoomRotation, setZoomRotation] = useState(0);
  useEffect(() => { setRotation(0); }, [selectedEntry?.id]);
  useEffect(() => { setZoomRotation(0); }, [zoomedImg]);
  const [groupPage, setGroupPage] = useState(0);
  const [isDesktopLB, setIsDesktopLB] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 640px)").matches : true
  );
  const GROUP_PAGE_SIZE = 6;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 640px)");
    const handler = (e: MediaQueryListEvent) => setIsDesktopLB(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  useEffect(() => {
    setGroupPage(0);
  }, [selectedEntry?.id]);

  // When lightbox opens for a group, reset scroll-top state
  useEffect(() => {
    setShowScrollTop(false);
  }, [selectedEntry?.id]);

  // Lock background scroll while lightbox is open so the page doesn't move
  useEffect(() => {
    if (!selectedEntry) return;
    const scrollY = window.scrollY;
    const body = document.body;
    const prev = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    return () => {
      body.style.position = prev.position;
      body.style.top = prev.top;
      body.style.left = prev.left;
      body.style.right = prev.right;
      body.style.width = prev.width;
      body.style.overflow = prev.overflow;
      window.scrollTo(0, scrollY);
    };
  }, [selectedEntry]);

  const handleGroupScroll = useCallback(() => {
    const el = groupScrollRef.current;
    if (!el) return;
    // "close X" appears in view when we're near the bottom of the scroll container
    const remaining = el.scrollHeight - (el.scrollTop + el.clientHeight);
    setShowScrollTop(remaining < 120);
  }, []);

  const scrollGroupToTop = useCallback(() => {
    const el = groupScrollRef.current;
    if (!el) return;
    el.scrollTo({ top: 0, behavior: "smooth" });
  }, []);
  const { visibility } = useSectionSettings();
  const shareVisible = visibility.share;

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase
        .from("portfolio_items")
        .select("id, title, description, notes, image_url, subsection, group_id, tags, project_date, allow_rotate")
        .eq("section", "gallery")
        .eq("is_visible", true as any)
        .order("sort_order", { ascending: true });

      if (data) {
        setItems(
          data.map((d: any) => ({
            id: d.id,
            title: d.title || "",
            description: d.description || "",
            notes: d.notes || "",
            image_url: d.image_url,
            subsection: d.subsection,
            group_id: d.group_id || null,
            tags: Array.isArray(d.tags) ? d.tags : [],
            project_date: d.project_date || "",
            allow_rotate: d.allow_rotate === true,
          }))
        );
      }
    };
    fetch();
  }, []);

  const filtered = useMemo(() => {
    if (activeTab === "ALL") return items;
    return items.filter((i) => i.subsection === activeTab);
  }, [items, activeTab]);

  // Collapse groups
  const entries: GalleryEntry[] = useMemo(() => {
    const result: GalleryEntry[] = [];
    const seenGroups = new Set<string>();

    for (const item of filtered) {
      if (item.group_id) {
        if (seenGroups.has(item.group_id)) continue;
        seenGroups.add(item.group_id);
        const groupItems = filtered.filter((i) => i.group_id === item.group_id);
        result.push({
          id: item.id,
          title: item.title,
          description: item.description,
          image_url: item.image_url,
          subsection: item.subsection,
          groupImages: groupItems.map((g) => ({ url: g.image_url, notes: g.notes, allowRotate: g.allow_rotate })).filter((g) => g.url),
          tags: item.tags,
          project_date: item.project_date,
        });
      } else {
        result.push({
          id: item.id,
          title: item.title,
          description: item.description,
          notes: item.notes,
          image_url: item.image_url,
          subsection: item.subsection,
          tags: item.tags,
          project_date: item.project_date,
          allowRotate: item.allow_rotate,
        });
      }
    }
    return result;
  }, [filtered]);

  const navigableEntries = useMemo(() => entries.filter((e) => !!e.image_url), [entries]);

  const openLightbox = (entry: GalleryEntry) => {
    if (!entry.image_url) return;
    const idx = navigableEntries.findIndex((n) => n.id === entry.id);
    setSelectedEntry(entry);
    setSelectedIndex(idx);
  };

  const goLightbox = useCallback((dir: -1 | 1) => {
    const newIdx = selectedIndex + dir;
    if (newIdx < 0 || newIdx >= navigableEntries.length) return;
    setSelectedEntry(navigableEntries[newIdx]);
    setSelectedIndex(newIdx);
  }, [selectedIndex, navigableEntries]);

  const isGroup = selectedEntry?.groupImages && selectedEntry.groupImages.length > 1;

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (!selectedEntry) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") goLightbox(-1);
      else if (e.key === "ArrowRight") goLightbox(1);
      else if (e.key === "Escape") setSelectedEntry(null);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [selectedEntry, selectedIndex, navigableEntries]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const delta = touchStartX.current - e.changedTouches[0].clientX;
    touchStartX.current = null;
    if (Math.abs(delta) < SWIPE_THRESHOLD) return;
    goLightbox(delta > 0 ? 1 : -1);
  }, [goLightbox]);

  return (
    <div className="min-h-[100svh] bg-background text-foreground">
      <SEO
        pageKey="gallery"
        fallbackTitle="Gallery — BIKO KU"
        fallbackDescription="Browse the full illustration gallery by Viktor Ku — manga-inspired black & white artwork."
        path="/gallery"
      />
      {/* Header */}
      <motion.header
        className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-border/30"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-4 flex items-center justify-between">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors duration-300 group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform duration-300" />
            <span className="text-[10px] tracking-[0.3em] uppercase font-display">Return</span>
          </button>

          <div className="flex flex-col items-center gap-0.5">
            <span className="font-jp text-xs tracking-widest text-foreground/70">ギャラリー</span>
            <span className="text-[10px] tracking-[0.4em] uppercase font-display text-foreground/50">Gallery</span>
          </div>

          <div className="w-16" /> {/* Spacer for centering */}
        </div>

        {/* Filter tabs */}
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8 pb-3 flex items-center gap-3 sm:gap-6 overflow-x-auto scrollbar-hide -webkit-overflow-scrolling-touch">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`text-[9px] sm:text-[10px] tracking-[0.25em] uppercase font-display whitespace-nowrap transition-all duration-300 pb-1 border-b ${
                activeTab === tab
                  ? "text-foreground border-foreground/60"
                  : "text-muted-foreground border-transparent hover:text-foreground/70"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </motion.header>

      {/* Masonry grid */}
      <main className="max-w-[1400px] mx-auto px-4 sm:px-8 py-8 sm:py-12">
        {entries.length === 0 ? (
          <motion.div
            className="flex flex-col items-center justify-center py-32 text-muted-foreground"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <span className="text-xs tracking-[0.2em] uppercase font-display">No works yet</span>
            <span className="font-jp text-[10px] mt-1 text-muted-foreground/60">作品はまだありません</span>
          </motion.div>
        ) : (
          <motion.div
            className={
              activeTab === "VECTOR"
                ? "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4"
                : "columns-2 sm:columns-3 lg:columns-4 gap-3 sm:gap-4"
            }
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
          >
            {entries.map((entry, i) => (
              <motion.div
                key={entry.id}
                className={
                  activeTab === "VECTOR"
                    ? "group cursor-pointer relative overflow-hidden"
                    : "break-inside-avoid mb-3 sm:mb-4 group cursor-pointer relative overflow-hidden"
                }
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.03 * i, duration: 0.4 }}
                onClick={() => openLightbox(entry)}
              >
                <div className="relative overflow-hidden border border-border/20 hover:border-border/50 transition-all duration-500">
                  <img
                    src={entry.image_url}
                    alt={entry.title}
                    className="w-full h-auto object-cover group-hover:scale-[1.03] transition-transform duration-700 ease-out"
                    loading="lazy"
                    onContextMenu={(e) => e.preventDefault()}
                  />
                  {/* Hover overlay */}
                  <div className="absolute inset-0 bg-background/0 group-hover:bg-background/40 transition-colors duration-500 flex items-end p-3 opacity-0 group-hover:opacity-100">
                    <div className="flex flex-col gap-0.5">
                      {entry.title && (
                        <span className="text-[9px] sm:text-[10px] tracking-[0.2em] uppercase font-display text-foreground/90">
                          {entry.title}
                        </span>
                      )}
                      {entry.subsection && (
                        <span className="text-[8px] tracking-widest text-foreground/50 font-display uppercase">
                          {entry.subsection}
                        </span>
                      )}
                    </div>
                  </div>
                  {/* Group indicator */}
                  {entry.groupImages && entry.groupImages.length > 1 && (
                    <div className="absolute top-2 right-2 bg-background/70 backdrop-blur-sm border border-border/40 px-1.5 py-0.5 text-[8px] tracking-widest text-foreground/70 font-display">
                      {entry.groupImages.length} IMG
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-border/20 py-6 text-center">
        <span className="text-[9px] tracking-widest text-muted-foreground/40 font-display">
          © 2018 - 2026 Spaceheidys. All rights reserved.
        </span>
      </footer>

      {/* Lightbox */}
      <AnimatePresence>
        {selectedEntry && (() => {
          const shareUrl = `${window.location.origin}/gallery?id=${selectedEntry.id}`;
          return (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm cursor-pointer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={() => setSelectedEntry(null)}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >

            <motion.div
              key={selectedEntry.id}
              className={`relative ${isGroup ? "max-w-[90vw] sm:max-w-[75vw] h-[90vh] flex flex-col overflow-hidden" : "max-w-[90vw] sm:max-w-[75vw] max-h-[90vh] flex flex-col"}`}
              initial={{ scale: 0.7, opacity: 0, y: 30 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.75, opacity: 0, y: 20 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              {/* Back button removed — the bottom X handles closing. Sticky "scroll to top"
                  arrow stays for long group scrollers. */}
              {isGroup && showScrollTop && (
                <button
                  onClick={(e) => { e.stopPropagation(); scrollGroupToTop(); }}
                  className="sticky top-3 float-right mr-3 z-20 flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-white/10 border border-white/15 text-white/60 hover:text-white hover:bg-white/20 hover:border-white/30 transition-colors duration-300 text-[9px] font-display tracking-[0.2em] uppercase backdrop-blur-sm"
                  aria-label="Scroll to top"
                >
                  <ArrowUp className="w-3 h-3" />
                  <span className="hidden sm:inline">Top</span>
                </button>
              )}

              {isGroup ? (
                <>
                <div
                  ref={groupScrollRef}
                  onScroll={handleGroupScroll}
                  className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-6"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                    {(isDesktopLB
                      ? selectedEntry.groupImages!.slice(
                          groupPage * GROUP_PAGE_SIZE,
                          groupPage * GROUP_PAGE_SIZE + GROUP_PAGE_SIZE
                        )
                      : selectedEntry.groupImages!
                    ).map((img, idx) => (
                      <div key={idx} className="flex flex-col gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setZoomAllowRotate(!!img.allowRotate); setZoomedImg(img.url); }}
                          className="group relative overflow-hidden rounded-md bg-white/5"
                          aria-label={`Open ${selectedEntry.title} ${idx + 1} at full size`}
                        >
                          <img
                            src={img.url}
                            alt={`${selectedEntry.title} ${idx + 1}`}
                            className="w-full h-auto object-contain transition-transform duration-500 group-hover:scale-[1.02]"
                            onContextMenu={(e) => e.preventDefault()}
                          />
                        </button>
                        {img.notes && (
                          <p className="text-[10px] sm:text-[11px] text-white/60 font-display tracking-wide leading-relaxed px-1">
                            {img.notes}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                  {/* Project meta */}
                  {(selectedEntry.description || (selectedEntry.tags && selectedEntry.tags.length > 0) || selectedEntry.project_date) && (
                    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-2 text-[10px] sm:text-xs text-white/50 font-display tracking-wider">
                      {selectedEntry.description && (
                        <p className="w-full text-center text-white/70 font-display tracking-wide leading-relaxed max-w-[75vw] mx-auto px-2 mb-1">{selectedEntry.description}</p>
                      )}
                      {selectedEntry.tags?.map((t, i) => (
                        <span key={i}>#{t}</span>
                      ))}
                      {selectedEntry.project_date && <span>{selectedEntry.project_date}</span>}
                    </div>
                  )}
                </div>
                {/* Bottom bar — fixed row so it stays in place across pages */}
                <div className="flex-shrink-0 flex items-center justify-center gap-3 py-2 bg-black/70 backdrop-blur-sm">
                    {shareVisible && <ShareBar shareUrl={shareUrl} title={selectedEntry.title} compact />}
                    <div className="w-[1px] h-4 bg-white/10" />
                    <button
                      onClick={(e) => { e.stopPropagation(); toggle(selectedEntry.id); }}
                      className="w-7 h-7 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/20 transition-colors duration-200"
                      aria-label={isFavorite(selectedEntry.id) ? "Remove from favorites" : "Add to favorites"}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isFavorite(selectedEntry.id) ? "fill-white" : ""}`} />
                    </button>
                    {isDesktopLB && selectedEntry.groupImages!.length > GROUP_PAGE_SIZE && (
                      <>
                        <div className="w-[1px] h-4 bg-white/10" />
                        <div className="flex items-center gap-2">
                          {Array.from({ length: Math.ceil(selectedEntry.groupImages!.length / GROUP_PAGE_SIZE) }).map((_, i) => (
                            <button
                              key={i}
                              onClick={(e) => { e.stopPropagation(); setGroupPage(i); }}
                              className={`cursor-pointer transition-all duration-300 w-[12px] h-[12px] bg-white ${groupPage === i ? "opacity-100 rounded-full" : "opacity-50 hover:opacity-80 rounded-none"}`}
                              aria-label={`Go to page ${i + 1}`}
                            />
                          ))}
                        </div>
                        <div className="w-[1px] h-4 bg-white/10" />
                      </>
                    )}
                    <button
                      onClick={() => setSelectedEntry(null)}
                      className="w-7 h-7 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/20 transition-colors duration-200"
                      aria-label="Close preview"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center gap-2 min-h-0 flex-1">
                  <img
                    src={selectedEntry.image_url}
                    alt={selectedEntry.title}
                    className="max-w-[80vw] sm:max-w-[75vw] max-h-[80vh] object-contain rounded-md cursor-pointer transition-transform duration-500"
                    style={selectedEntry.allowRotate && rotation % 180 !== 0 ? { transform: `rotate(${rotation}deg)`, maxWidth: "75vh", maxHeight: "75vw" } : selectedEntry.allowRotate ? { transform: `rotate(${rotation}deg)` } : undefined}
                    onClick={() => setSelectedEntry(null)}
                    onContextMenu={(e) => e.preventDefault()}
                  />
                  {selectedEntry.description && (
                    <p className="text-[11px] sm:text-xs text-white/60 font-display tracking-wide leading-relaxed max-w-[75vw] px-2 text-center">
                      {selectedEntry.description}
                    </p>
                  )}
                  {/* Project meta */}
                  {((selectedEntry.tags && selectedEntry.tags.length > 0) || selectedEntry.project_date) && (
                    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-1 text-[10px] sm:text-xs text-white/50 font-display tracking-wider">
                      {selectedEntry.tags?.map((t, i) => (
                        <span key={i}>#{t}</span>
                      ))}
                      {selectedEntry.project_date && <span>{selectedEntry.project_date}</span>}
                    </div>
                  )}
                  {/* Bottom bar */}
                  <div className="flex items-center justify-center gap-3 pt-2 flex-shrink-0">
                    {shareVisible && <ShareBar shareUrl={shareUrl} title={selectedEntry.title} compact />}
                    <div className="w-[1px] h-4 bg-white/10" />
                    {selectedEntry.allowRotate && (
                      <>
                        <button
                          onClick={(e) => { e.stopPropagation(); setRotation((r) => r + 90); }}
                          className="w-7 h-7 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/20 transition-colors duration-200"
                          aria-label="Rotate 90 degrees"
                          title="Rotate 90°"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                        <div className="w-[1px] h-4 bg-white/10" />
                      </>
                    )}
                    <button
                      onClick={(e) => { e.stopPropagation(); toggle(selectedEntry.id); }}
                      className="w-7 h-7 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/20 transition-colors duration-200"
                      aria-label={isFavorite(selectedEntry.id) ? "Remove from favorites" : "Add to favorites"}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isFavorite(selectedEntry.id) ? "fill-white" : ""}`} />
                    </button>
                    <button
                      onClick={() => setSelectedEntry(null)}
                      className="w-7 h-7 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/20 transition-colors duration-200"
                      aria-label="Close preview"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Zoom overlay for individual group images */}
      <AnimatePresence>
        {zoomedImg && (
          <motion.div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 cursor-zoom-out overflow-auto"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setZoomedImg(null)}
          >
            <img
              src={zoomedImg}
              alt="Full size"
              className={zoomAllowRotate ? "max-w-[90vw] max-h-[90vh] object-contain transition-transform duration-500" : "max-w-none"}
              style={zoomAllowRotate ? { transform: `rotate(${zoomRotation}deg)`, ...(zoomRotation % 180 !== 0 ? { maxWidth: "90vh", maxHeight: "90vw" } : {}) } : undefined}
              onClick={(e) => { e.stopPropagation(); setZoomedImg(null); }}
              onContextMenu={(e) => e.preventDefault()}
            />
            {zoomAllowRotate && (
              <button
                onClick={(e) => { e.stopPropagation(); setZoomRotation((r) => r + 90); }}
                className="fixed bottom-6 left-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white/70 hover:text-white hover:bg-white/20 transition-colors cursor-pointer"
                aria-label="Rotate 90 degrees"
              >
                <RotateCw className="w-4 h-4" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Gallery;

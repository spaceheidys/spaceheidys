import RotatableIllustration from "@/components/RotatableIllustration";
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useIsMobile } from "@/hooks/use-mobile";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, X, ExternalLink, Heart, Copy, ArrowLeft, ArrowRight, FileText } from "lucide-react";
import ProjectPreview from "@/components/projects/ProjectPreview";
import MarkdownView from "@/components/MarkdownView";
import { supabase } from "@/integrations/supabase/client";
import { useFavorites } from "@/hooks/useFavorites";
import { useSocialLinks, buildShareUrl } from "@/hooks/useSocialLinks";
import { toast } from "sonner";
import { useSectionSettings } from "@/hooks/useSectionSettings";
import { useSectionContent } from "@/hooks/useSectionContent";
import { useGallerySubs } from "@/hooks/useGallerySubs";
import type { PortfolioMenuKey } from "./PortfolioMenu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const ITEMS_PER_PAGE_MOBILE_GALLERY = 6;
const ITEMS_PER_PAGE_MOBILE_OTHER = 4;
const ITEMS_PER_PAGE_DESKTOP = 9;
const ITEMS_PER_PAGE_DESKTOP_PROJECTS = 9;

interface PortfolioItem {
  id: string;
  label: string;
  image_url?: string;
  group_id?: string | null;
  project_url?: string | null;
  project_file?: string | null;
  description?: string;
  tags?: string[];
  project_date?: string;
  doc_md?: string | null;
  allowRotate?: boolean;
  rotateImageUrls?: string[];
}

/** A display entry: either a single image or a group (first image as thumbnail, all URLs stored) */
interface GalleryEntry {
  id: string;
  label: string;
  image_url?: string;
  groupImages?: string[];
  project_url?: string | null;
  project_file?: string | null;
  description?: string;
  tags?: string[];
  project_date?: string;
  doc_md?: string | null;
  allowRotate?: boolean;
  rotateImageUrls?: string[];
}

const makeItems = (count: number): PortfolioItem[] =>
  Array.from({ length: count }, (_, i) => ({ id: String(i + 1), label: String(i + 1).padStart(2, "0") }));

const defaultSectionItems: Partial<Record<PortfolioMenuKey, PortfolioItem[]>> = {
  gallery: makeItems(6),
  projects: makeItems(16),
  projects_v2: [],
  skills: makeItems(16),
  archive: makeItems(8),
};

const defaultGallerySubItems: Record<string, PortfolioItem[]> = {};

interface PortfolioGalleryProps {
  sectionKey?: PortfolioMenuKey;
  gallerySub?: string | null;
  onPageInfo?: (info: { current: number; total: number }) => void;
  onLightboxChange?: (open: boolean) => void;
}

// ─── Share buttons bar ────────────────────────────────────────────────────────
const ShareBar = ({
  shareUrl,
  title,
  compact = false,
}: {
  shareUrl: string;
  title: string;
  compact?: boolean;
}) => {
  const { links } = useSocialLinks();
  const shareLinks = links;

  const copyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    toast.success("Link copied to clipboard", {
      style: { background: "#111", color: "#fff", border: "1px solid rgba(255,255,255,0.1)" },
    });
  };

  if (shareLinks.length === 0 && !shareUrl) return null;

  return (
    <TooltipProvider delayDuration={300}>
      <div className={`flex items-center ${compact ? "gap-1.5" : "gap-3"}`}>
        {!compact && (
          <span className="text-[9px] text-white/30 font-display tracking-widest uppercase">Share</span>
        )}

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
                aria-label={`Share on ${link.label}`}
              >
                {link.icon_url ? (
                  <img src={link.icon_url} alt={link.label} className="w-3.5 h-3.5 object-contain invert opacity-60 hover:opacity-100 transition-opacity" />
                ) : (
                  <PlatformIcon label={link.label} />
                )}
              </a>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-[10px] tracking-widest font-display uppercase bg-card border-border text-foreground">
              {link.label}
            </TooltipContent>
          </Tooltip>
        ))}

        {shareLinks.length > 0 && (
          <div className="w-[1px] h-4 bg-white/10" />
        )}

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={(e) => { e.stopPropagation(); copyLink(); }}
              className={`${compact ? "w-6 h-6" : "w-7 h-7"} flex items-center justify-center border border-white/15 text-white/40 hover:text-white hover:border-white/40 transition-colors rounded-sm shrink-0`}
            >
              <Copy className={compact ? "w-3 h-3" : "w-3.5 h-3.5"} />
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-[10px] tracking-widest font-display uppercase bg-card border-border text-foreground">
            Copy Link
          </TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
};

// Fallback SVG icons for well-known platforms (when no icon_url set)
const PlatformIcon = ({ label }: { label: string }) => {
  const l = label.toLowerCase();
  if (l.includes("x") || l.includes("twitter"))
    return <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>;
  if (l.includes("facebook"))
    return <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>;
  if (l.includes("telegram"))
    return <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>;
  if (l.includes("linkedin"))
    return <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>;
  if (l.includes("behance"))
    return <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current"><path d="M6.938 4.503c.702 0 1.34.06 1.92.188.577.13 1.07.33 1.485.61.41.28.733.65.96 1.12.225.47.34 1.05.34 1.73 0 .74-.17 1.36-.507 1.86-.338.5-.837.9-1.502 1.22.906.26 1.576.72 2.022 1.37.448.66.665 1.45.665 2.36 0 .75-.13 1.39-.41 1.93-.28.55-.67 1-1.16 1.35-.48.348-1.05.6-1.68.767-.63.17-1.3.254-2.006.254H0V4.51h6.938v-.007zm-.588 5.395c.595 0 1.082-.14 1.46-.41.38-.27.57-.71.57-1.31 0-.34-.057-.62-.173-.84-.12-.22-.28-.39-.49-.52-.21-.13-.45-.21-.73-.26-.28-.04-.57-.06-.88-.06H3.34v3.4h3.01zm.164 5.673c.34 0 .65-.03.93-.1.29-.07.54-.18.75-.33.21-.15.375-.35.49-.61.12-.26.175-.59.175-.99 0-.79-.22-1.36-.66-1.7-.44-.34-1.02-.51-1.74-.51H3.34v4.24h3.174zm11.15-2.032c.195.94.648 1.41 1.35 1.41.46 0 .84-.14 1.15-.41.3-.28.48-.58.55-.92h2.43c-.38 1.18-.97 2.03-1.77 2.56-.81.52-1.78.78-2.92.78-.81 0-1.53-.13-2.17-.38-.63-.25-1.17-.6-1.6-1.05-.43-.45-.76-1-.99-1.63-.23-.63-.34-1.32-.34-2.07 0-.72.12-1.4.36-2.03.24-.62.57-1.16 1.01-1.61.44-.45.97-.8 1.6-1.06.62-.25 1.31-.38 2.06-.38.84 0 1.58.16 2.22.47.63.31 1.16.74 1.57 1.28.41.54.71 1.17.9 1.88.18.71.24 1.46.17 2.25h-6.84c0 .76.16 1.32.35 1.68l.01.01zM20.28 13.4c-.1-.49-.27-.9-.52-1.23-.25-.33-.62-.5-1.1-.5-.33 0-.61.06-.84.18-.22.12-.41.28-.55.47-.14.2-.24.42-.3.65-.06.24-.09.47-.09.69h3.41c-.01-.09-.01-.18-.01-.23z"/></svg>;
  // Generic share icon
  return <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-current" strokeWidth="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>;
};

// ─── Main component ────────────────────────────────────────────────────────────
const PortfolioGallery = ({ sectionKey = "gallery", gallerySub, onPageInfo, onLightboxChange }: PortfolioGalleryProps) => {
  const isMobile = useIsMobile();
  const itemsPerPage = isMobile
    ? sectionKey === "gallery"
      ? ITEMS_PER_PAGE_MOBILE_GALLERY
      : ITEMS_PER_PAGE_MOBILE_OTHER
    : sectionKey === "projects" || sectionKey === "projects_v2"
      ? ITEMS_PER_PAGE_DESKTOP_PROJECTS
      : ITEMS_PER_PAGE_DESKTOP;
  const [dbItems, setDbItems] = useState<PortfolioItem[] | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<GalleryEntry | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const [zoomedImg, setZoomedImg] = useState<string | null>(null);
  const [docOpen, setDocOpen] = useState(false);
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
  const { favorites, toggle, isFavorite } = useFavorites();
  const { visibility } = useSectionSettings();
  const { get: getContent } = useSectionContent();
  const availableOn = getContent("projects_available_enabled") !== "off";
  const availableText = getContent("projects_available_text") || "AVAILABLE FOR SELECT PROJECTS";
  const shareVisible = visibility.share;

  useEffect(() => {
    onLightboxChange?.(!!selectedEntry);
  }, [selectedEntry, onLightboxChange]);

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

  useEffect(() => {
    const fetchItems = async () => {
      if (sectionKey === "favorites") {
        const favIds = Array.from(favorites);
        if (favIds.length === 0) {
          setDbItems([]);
          return;
        }
        const { data } = await (supabase
          .from("portfolio_items")
          .select("id, title, image_url, sort_order, group_id, project_url, project_file, description, tags, project_date, doc_md, section, allow_rotate")
          .in("id", favIds)
          .eq("is_visible", true as any)
          .order("sort_order", { ascending: true }) as any);
        if (data && data.length > 0) {
          setDbItems(
            data.map((d: any) => ({
              id: d.id,
              label: d.title || "",
              image_url: d.image_url,
              group_id: d.group_id || null,
              project_url: d.project_file ? `${window.location.origin}/project/${d.id}` : d.project_url || null,
            project_file: d.project_file || null,
              description: d.description || "",
              tags: d.tags || [],
              project_date: d.project_date || "",
            doc_md: d.doc_md || null,
            allowRotate: d.allow_rotate === true,
            }))
          );
        } else {
          setDbItems([]);
        }
        return;
      }

      let query = (supabase
        .from("portfolio_items")
        .select("id, title, image_url, sort_order, group_id, project_url, project_file, description, tags, project_date, doc_md, allow_rotate")
        .eq("section", sectionKey)
        .eq("is_visible", true as any)
        .order("sort_order", { ascending: true }) as any);

      if (sectionKey === "gallery" && gallerySub) {
        query = query.eq("subsection", gallerySub);
      }

      const { data } = await query;
      if (data && data.length > 0) {
        setDbItems(
          data.map((d: any) => ({
            id: d.id,
            label: d.title || "",
            image_url: d.image_url,
            group_id: d.group_id || null,
            project_url: d.project_file ? `${window.location.origin}/project/${d.id}` : d.project_url || null,
            project_file: d.project_file || null,
            description: d.description || "",
            tags: d.tags || [],
            project_date: d.project_date || "",
            doc_md: d.doc_md || null,
            allowRotate: d.allow_rotate === true,
          }))
        );
      } else {
        setDbItems(sectionKey === "projects_v2" ? [] : null);
      }
    };
    fetchItems();
  }, [sectionKey, gallerySub, favorites]);

  const rawItems =
    dbItems ??
    (sectionKey === "gallery" && gallerySub && defaultGallerySubItems[gallerySub]
      ? defaultGallerySubItems[gallerySub]
      : defaultSectionItems[sectionKey] || defaultSectionItems.gallery);

  const entries: GalleryEntry[] = useMemo(() => {
    const result: GalleryEntry[] = [];
    const seenGroups = new Set<string>();

    for (const item of rawItems) {
      if (item.group_id) {
        if (seenGroups.has(item.group_id)) continue;
        seenGroups.add(item.group_id);
        const groupItems = rawItems.filter((i) => i.group_id === item.group_id);
        result.push({
          id: item.id,
          label: item.label,
          image_url: item.image_url,
          groupImages: groupItems.map((g) => g.image_url!).filter(Boolean),
          project_url: item.project_url,
          project_file: item.project_file,
          description: item.description,
          tags: item.tags,
          project_date: item.project_date,
          doc_md: item.doc_md,
          allowRotate: item.allowRotate,
          rotateImageUrls: rawItems.filter(i => i.group_id === item.group_id && i.allowRotate).flatMap(i => i.image_url ? [i.image_url] : []),
        });
      } else {
        result.push({
          id: item.id,
          label: item.label,
          image_url: item.image_url,
          project_url: item.project_url,
          project_file: item.project_file,
          description: item.description,
          tags: item.tags,
          project_date: item.project_date,
          doc_md: item.doc_md,
          allowRotate: item.allowRotate,
          rotateImageUrls: rawItems.filter(i => i.group_id === item.group_id && i.allowRotate).flatMap(i => i.image_url ? [i.image_url] : []),
        });
      }
    }
    return result;
  }, [rawItems]);

  const navigableEntries = useMemo(() => entries.filter((i) => !!i.image_url || !!i.project_url), [entries]);

  const openLightbox = (entry: GalleryEntry) => {
    if (!entry.image_url && !entry.project_url) return;
    const idx = navigableEntries.findIndex((n) => n.id === entry.id);
    setSelectedEntry(entry);
    setSelectedIndex(idx);
  };

  const goLightbox = (dir: -1 | 1) => {
    const newIdx = selectedIndex + dir;
    if (newIdx < 0 || newIdx >= navigableEntries.length) return;
    setSelectedEntry(navigableEntries[newIdx]);
    setSelectedIndex(newIdx);
  };

  const totalPages = Math.ceil(entries.length / itemsPerPage);
  const [page, setPage] = useState(0);
  const hasPagination = totalPages > 1;

  useEffect(() => { setPage(0); }, [sectionKey, gallerySub]);
  useEffect(() => { onPageInfo?.({ current: page + 1, total: totalPages }); }, [page, totalPages]);

  const pageItems = entries.slice(page * itemsPerPage, (page + 1) * itemsPerPage);

  // Swipe support for pagination
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchEndX.current = null;
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    touchEndX.current = e.touches[0].clientX;
  }, []);

  const handleTouchEnd = useCallback(() => {
    if (touchStartX.current === null || touchEndX.current === null) return;
    const diff = touchStartX.current - touchEndX.current;
    const threshold = 50;
    if (diff > threshold && page < totalPages - 1) {
      setPage((p) => p + 1);
    } else if (diff < -threshold && page > 0) {
      setPage((p) => p - 1);
    }
    touchStartX.current = null;
    touchEndX.current = null;
  }, [page, totalPages]);

  // Swipe support for lightbox
  const lbTouchStartX = useRef<number | null>(null);
  const lbTouchEndX = useRef<number | null>(null);

  const handleLbTouchStart = useCallback((e: React.TouchEvent) => {
    lbTouchStartX.current = e.touches[0].clientX;
    lbTouchEndX.current = null;
  }, []);

  const handleLbTouchMove = useCallback((e: React.TouchEvent) => {
    lbTouchEndX.current = e.touches[0].clientX;
  }, []);

  const handleLbTouchEnd = useCallback(() => {
    if (lbTouchStartX.current === null || lbTouchEndX.current === null) return;
    const diff = lbTouchStartX.current - lbTouchEndX.current;
    const threshold = 50;
    if (diff > threshold) goLightbox(1);
    else if (diff < -threshold) goLightbox(-1);
    lbTouchStartX.current = null;
    lbTouchEndX.current = null;
  }, [selectedIndex, navigableEntries.length]);

  const isGroup = selectedEntry && selectedEntry.groupImages && selectedEntry.groupImages.length > 1;
  const isProject = selectedEntry && selectedEntry.project_url;

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (!selectedEntry || isGroup) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") goLightbox(-1);
      else if (e.key === "ArrowRight") goLightbox(1);
      else if (e.key === "Escape") setSelectedEntry(null);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [selectedEntry, isGroup, selectedIndex, navigableEntries]);

  // Share URL for current entry: prefer project_url, else current page URL
  const getShareUrl = (entry: GalleryEntry) =>
    entry.project_url || window.location.href;

  // Build the active section title label (subcategory for gallery, section for others)
  const { subs: gallerySubs } = useGallerySubs();
  const titleMeta = useMemo(() => {
    if (sectionKey === "gallery" && gallerySub) {
      const sub = gallerySubs.find((s) => s.en === gallerySub);
      return {
        key: `gallery-${gallerySub}`,
        jp: sub?.jp || "ギャラリー",
        label: gallerySub.toUpperCase(),
      };
    }
    return {
      key: sectionKey,
      jp: {
        gallery: "ギャラリー",
        projects: "プロジェクト",
        projects_v2: "プロジェクト",
        archive: "アーカイブ",
      }[sectionKey] || "",
      label: sectionKey === "projects_v2" ? "PROJECTS V2" : sectionKey.toUpperCase(),
    };
  }, [sectionKey, gallerySub, gallerySubs]);

  return (
    <div
      className="relative w-full h-full flex flex-col items-center justify-center"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Active section title + grid grouped and centered in the card */}
      <div className="w-full flex flex-col items-center">
        {/* Title sits directly above the grid with a small gap */}
        <div className="mb-0.5 sm:mb-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={titleMeta.key}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col items-center text-white leading-none"
            >
              <span className="text-[10px] sm:text-xs tracking-widest font-jp leading-none">{titleMeta.jp}</span>
              <span className="text-xs sm:text-sm tracking-[0.2em] uppercase font-display leading-none">{titleMeta.label}</span>
            </motion.div>
          </AnimatePresence>
        </div>

        {(sectionKey === "projects" || sectionKey === "projects_v2") && availableOn && availableText.trim() && (
          <div className="w-full flex justify-center mb-2 sm:mb-3 px-2">
            <div className="inline-flex items-center gap-2 bg-black px-3 py-1.5">
              <span className="relative flex w-[7px] h-[7px]">
                <span className="absolute inline-flex w-full h-full rounded-full bg-[#d7f205] opacity-60 animate-ping" />
                <span className="relative inline-flex w-[7px] h-[7px] rounded-full bg-[#d7f205]" />
              </span>
              <span className="text-[10px] sm:text-[11px] font-display tracking-[0.22em] uppercase text-white/90">
                {availableText}
              </span>
            </div>
          </div>
        )}

      {hasPagination && (
        <button
          onClick={() => setPage((p) => Math.max(0, p - 1))}
          disabled={page === 0}
          className="hidden sm:block absolute left-0 top-1/2 -translate-y-1/2 z-10 text-white/40 hover:text-white disabled:opacity-20 disabled:cursor-default transition-colors duration-300 sm:-translate-x-[calc(100%+8px)]"
          aria-label="Previous page"
        >
          <ChevronLeft className="w-[40px] h-[40px]" />
        </button>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={`${sectionKey}-${gallerySub}-${page}`}
          ref={gridRef}
          className={`w-full grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-2 px-2 sm:px-2 py-0.5 sm:p-1 content-center`}
          initial={{ opacity: 0, x: 0 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          {pageItems.map((item, i) => (
            <motion.div
              key={item.id}
              className="aspect-[4/3] bg-white/5 border border-white/10 rounded-md flex items-center justify-center cursor-pointer hover:bg-white/10 hover:border-white/20 transition-colors duration-300 overflow-hidden"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 + i * 0.04 }}
              onClick={() => openLightbox(item)}
            >
              {item.image_url ? (
                <img
                  src={item.image_url}
                  alt={item.label}
                  className="w-full h-full object-cover"
                  loading="lazy"
                  onContextMenu={(e) => e.preventDefault()}
                />
              ) : item.project_url && !item.project_file ? (
                <div className="w-full h-full overflow-hidden relative bg-black">
                  <iframe
                    src={item.project_url}
                    title={item.label}
                    className="absolute origin-top-left pointer-events-none"
                    style={{ width: "1200px", height: "900px", transform: "scale(0.14)", transformOrigin: "top left" }}
                    sandbox="allow-scripts allow-same-origin"
                    loading="lazy"
                  />
                </div>
              ) : (
                <span className="text-white/40 text-[9px] sm:text-[10px] tracking-widest font-display uppercase">
                  {item.label}
                </span>
              )}
            </motion.div>
          ))}
          {hasPagination && Array.from({ length: Math.max(0, itemsPerPage - pageItems.length) }, (_, i) => (
            <div key={`empty-slot-${i}`} aria-hidden="true" className="aspect-[4/3] invisible pointer-events-none" />
          ))}
        </motion.div>
      </AnimatePresence>

      {sectionKey === "projects_v2" && dbItems?.length === 0 && (
        <p className="py-12 text-xs font-display tracking-[0.2em] uppercase text-white/50">No projects yet</p>
      )}

      {hasPagination && (
        <div className="flex items-center justify-center gap-2 mt-2 sm:mt-3 z-10">
          {Array.from({ length: totalPages }).map((_, i) => (
            <button
              key={i}
              onClick={() => setPage(i)}
              className={`w-[10px] h-[10px] sm:w-3 sm:h-3 bg-white transition-all duration-300 ${
                page === i
                  ? "rounded-full opacity-100"
                  : "rounded-none opacity-40 hover:opacity-70"
              }`}
              aria-label={`Go to page ${i + 1}`}
            />
          ))}
        </div>
      )}

      {hasPagination && (
        <button
          onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
          disabled={page === totalPages - 1}
          className="hidden sm:block absolute right-0 top-1/2 -translate-y-1/2 z-10 text-white/40 hover:text-white disabled:opacity-20 disabled:cursor-default transition-colors duration-300 sm:translate-x-[calc(100%+8px)]"
          aria-label="Next page"
        >
          <ChevronRight className="w-[40px] h-[40px]" />
        </button>
      )}
      </div>

      {/* Lightbox overlay */}
      {createPortal(<AnimatePresence mode="wait">
        {selectedEntry && (
          <motion.div
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm cursor-pointer pt-16 sm:pt-16 sm:pl-32"
            initial={{ opacity: 0, backdropFilter: "blur(0px)" }}
            animate={{ opacity: 1, backdropFilter: "blur(8px)" }}
            exit={{ opacity: 0, backdropFilter: "blur(0px)" }}
            transition={{ duration: 0.3 }}
            onClick={() => setSelectedEntry(null)}
          >

            <motion.div
              key={selectedEntry.id}
              className={`relative ${isProject ? "w-full max-w-[95vw] sm:max-w-[85vw] h-[calc(100svh-5rem)] flex min-h-0" : isGroup ? "max-w-[90vw] sm:max-w-[75vw] h-[90vh] flex flex-col overflow-hidden" : "max-w-[90vw] sm:max-w-[75vw] max-h-[90vh] flex flex-col"}`}
              onTouchStart={handleLbTouchStart}
              onTouchMove={handleLbTouchMove}
              onTouchEnd={handleLbTouchEnd}
              initial={{ scale: 0.7, opacity: 0, y: 30 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.75, opacity: 0, y: 20 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Close lives in the bottom bar for group/single views; project view keeps its own back inside the info panel. */}

              {/* ── PROJECT view ── */}
              {isProject ? (
                <div className="w-full max-h-full min-h-0 flex flex-col sm:flex-row gap-0 rounded-lg overflow-hidden border border-white/10 bg-black/90">
                  {/* Preview iframe - sized by aspect ratio */}
                  <div className="h-[30svh] sm:h-full sm:flex-1 min-w-0 relative overflow-hidden shrink-0">
                    {selectedEntry.project_file ? (
                      <ProjectPreview id={selectedEntry.id} file={selectedEntry.project_file} title={selectedEntry.label} />
                    ) : (
                    <iframe
                      src={selectedEntry.project_url || undefined}
                      title={selectedEntry.label}
                      className="absolute origin-top-left border-0"
                      style={{ width: '1440px', height: '900px' }}
                      sandbox="allow-scripts allow-same-origin allow-popups"
                      ref={(el) => {
                        if (el) {
                          const container = el.parentElement;
                          if (container) {
                            const resize = () => {
                              const scale = Math.min(container.clientWidth / 1440, container.clientHeight / 900);
                              el.style.transform = `scale(${scale})`;
                              el.style.left = `${(container.clientWidth - 1440 * scale) / 2}px`;
                              el.style.top = `${(container.clientHeight - 900 * scale) / 2}px`;
                            };
                            resize();
                            const observer = new ResizeObserver(resize);
                            observer.observe(container);
                            el.addEventListener("load", resize, { once: true });
                            // Disconnect once this preview leaves the document.
                            const removal = new MutationObserver(() => {
                              if (!el.isConnected) { observer.disconnect(); removal.disconnect(); }
                            });
                            removal.observe(document.body, { childList: true, subtree: true });
                          }
                        }
                      }}
                    />
                    )}
                  </div>
                  {/* Info panel - matches preview height */}
                  <div className="flex-1 sm:flex-none min-h-0 min-w-0 sm:w-[280px] lg:w-[320px] flex flex-col p-4 sm:p-6 border-t sm:border-t-0 sm:border-l border-white/10 bg-black/95 overflow-hidden">
                    <div className="flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain">
                      <h3 className="text-lg break-words [overflow-wrap:anywhere] font-display tracking-[0.15em] uppercase text-white mb-1">
                        {selectedEntry.label}
                      </h3>
                      {selectedEntry.project_date && (
                        <p className="text-[10px] text-white/30 font-display tracking-widest uppercase mb-4">
                          {selectedEntry.project_date}
                        </p>
                      )}
                      {selectedEntry.description && (
                        <p className="text-sm text-white/60 leading-relaxed font-body mb-4 break-words [overflow-wrap:anywhere]">
                          {selectedEntry.description}
                        </p>
                      )}
                      {selectedEntry.tags && selectedEntry.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-4">
                          {selectedEntry.tags.map((tag, i) => (
                            <span key={i} className="max-w-full break-words [overflow-wrap:anywhere] px-2 py-0.5 text-[9px] font-display tracking-widest uppercase border border-white/15 text-white/50 rounded-sm">
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="shrink-0 flex flex-col gap-3 mt-auto pt-4">
                      <div className="flex items-stretch gap-2">
                        <a
                          href={selectedEntry.project_url || undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 flex items-center justify-center gap-2 px-4 py-3 border border-white/20 text-white/80 hover:text-white hover:border-white/50 transition-colors text-xs font-display tracking-[0.2em] uppercase"
                        >
                          <ExternalLink size={14} />
                          Visit Project
                        </a>
                        {selectedEntry.doc_md && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setDocOpen(true); }}
                            className="shrink-0 w-11 flex items-center justify-center border border-white/20 text-white/60 hover:text-white hover:border-white/50 transition-colors"
                            aria-label="Read project document"
                            title="Read .md document"
                          >
                            <FileText size={16} />
                          </button>
                        )}
                      </div>

                      <button
                        onClick={(e) => { e.stopPropagation(); setSelectedEntry(null); }}
                        className="flex items-center justify-center gap-2 px-4 py-3 border border-white/20 text-white/50 hover:text-white hover:bg-white/10 hover:border-white/50 transition-colors text-xs font-display tracking-[0.2em] uppercase"
                        aria-label="Back to list"
                      >
                        <ArrowLeft size={14} />
                        Back
                      </button>
                      {shareVisible && <ShareBar shareUrl={getShareUrl(selectedEntry)} title={selectedEntry.label} />}
                    </div>
                  </div>
                </div>

              /* ── GROUP view ── */
              ) : isGroup ? (
                <>
                <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                    {(isDesktopLB
                      ? selectedEntry.groupImages!.slice(
                          groupPage * GROUP_PAGE_SIZE,
                          groupPage * GROUP_PAGE_SIZE + GROUP_PAGE_SIZE
                        )
                      : selectedEntry.groupImages!
                    ).map((url, idx) => (
                      selectedEntry.rotateImageUrls?.includes(url) ? (
                        <RotatableIllustration key={url} src={url} alt={`${selectedEntry.label} ${idx + 1}`} compact
                          onOpen={() => setZoomedImg(url)} />
                      ) : (
                      <button
                        key={idx}
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setZoomedImg(url); }}
                        className="group relative overflow-hidden rounded-md bg-white/5"
                        aria-label={`Open ${selectedEntry.label} ${idx + 1} at full size`}
                      >
                        <img
                          src={url}
                          alt={`${selectedEntry.label} ${idx + 1}`}
                          className="w-full h-auto object-contain transition-transform duration-500 group-hover:scale-[1.02]"
                          onContextMenu={(e) => e.preventDefault()}
                        />
                      </button>
                      )
                    ))}
                  </div>
                </div>
                {/* Bottom bar: share + heart + pages + close */}
                <div className="flex-shrink-0 flex flex-col items-center justify-center gap-2 py-2 bg-black/70 backdrop-blur-sm">
                    {selectedEntry.label && (
                      <p className="text-[10px] font-display tracking-[0.2em] uppercase text-white/70 text-center px-4">
                        {selectedEntry.label}
                      </p>
                    )}
                    <div className="flex items-center justify-center gap-3">
                    {shareVisible && <ShareBar shareUrl={getShareUrl(selectedEntry)} title={selectedEntry.label} compact />}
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
                  </div>
                </>

              /* ── SINGLE IMAGE view ── */
              ) : (
                <div className="flex flex-col items-center gap-2 min-h-0 flex-1">
                  {selectedEntry.allowRotate && selectedEntry.image_url ? (
                    <RotatableIllustration key={selectedEntry.id} src={selectedEntry.image_url} alt={selectedEntry.label} />
                  ) : (
                  <img
                    src={selectedEntry.image_url}
                    alt={selectedEntry.label}
                    className="max-w-[80vw] sm:max-w-[75vw] max-h-[80vh] object-contain rounded-md cursor-pointer"
                    onClick={() => setSelectedEntry(null)}
                    onContextMenu={(e) => e.preventDefault()}
                  />
                  )}
                  {/* Bottom bar: share + heart + close */}
                  <div className="flex flex-col items-center justify-center gap-2 pt-2 flex-shrink-0">
                    {selectedEntry.label && (
                      <p className="text-[10px] font-display tracking-[0.2em] uppercase text-white/70 text-center px-4">
                        {selectedEntry.label}
                      </p>
                    )}
                    <div className="flex items-center justify-center gap-3">
                    {shareVisible && <ShareBar shareUrl={getShareUrl(selectedEntry)} title={selectedEntry.label} compact />}
                    <div className="w-[1px] h-4 bg-white/10" />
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
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}

      {/* Zoom overlay for individual group images */}
      {createPortal(<AnimatePresence>
        {zoomedImg && (
          <motion.div
            className="fixed inset-0 z-[300] flex items-center justify-center bg-black/90 cursor-zoom-out overflow-auto"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setZoomedImg(null)}
          >
            {selectedEntry?.rotateImageUrls?.includes(zoomedImg) ? (
              <RotatableIllustration key={zoomedImg} src={zoomedImg} alt="Full size" />
            ) : (
            <img
              src={zoomedImg}
              alt="Full size"
              className="max-w-none"
              onClick={(e) => { e.stopPropagation(); setZoomedImg(null); }}
              onContextMenu={(e) => e.preventDefault()}
            />
            )}
          </motion.div>
        )}
      </AnimatePresence>, document.body)}

      {/* Project document (.md) overlay */}
      {createPortal(<AnimatePresence>
        {docOpen && selectedEntry?.doc_md && (
          <motion.div
            className="fixed inset-0 z-[320] flex items-center justify-center bg-black/90 p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setDocOpen(false)}
          >
            <motion.div
              className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-black border border-white/15 rounded-lg p-5 sm:p-8"
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 12 }}
              transition={{ duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setDocOpen(false)}
                className="absolute top-3 right-3 text-white/40 hover:text-white transition-colors"
                aria-label="Close document"
              >
                <X size={18} />
              </button>
              <h3 className="text-sm break-words [overflow-wrap:anywhere] font-display tracking-[0.2em] uppercase text-white/80 mb-4 pr-8">
                {selectedEntry.label}
              </h3>
              <MarkdownView source={selectedEntry.doc_md} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}
    </div>

  );
};

export default PortfolioGallery;

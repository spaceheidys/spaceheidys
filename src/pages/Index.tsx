import Achievement from "@/components/Achievement";
import NewAchievementStars from "@/components/NewAchievementStars";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { createPortal } from "react-dom";
import { supabase } from "@/integrations/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronRight, ArrowLeft, Volume2, VolumeX } from "lucide-react";
import lostInTime01 from "@/assets/lost_in_time_01.png";
import lostInTime02 from "@/assets/lost_in_time_02.png";
import lostInTime03 from "@/assets/lost_in_time_03.png";
import { useSoundContext } from "@/contexts/SoundContext";
import { useIsMobile } from "@/hooks/use-mobile";

import LoadingScreen from "@/components/LoadingScreen";
import SecretDoorOverlay from "@/components/SecretDoorOverlay";
import MobileNav from "@/components/MobileNav";
import type { PortfolioMenuKey } from "@/components/Portfolio_menu/PortfolioMenu";
import { useSectionSettings } from "@/hooks/useSectionSettings";
import { useNavButtons } from "@/hooks/useNavButtons";
import { NAV_FONT_SIZE_KEY, NAV_JP_FONT_SIZE_KEY, navFontSize, navJapaneseFontSize } from "@/lib/navTypography";
import { useSectionContent } from "@/hooks/useSectionContent";
import { useFavorites } from "@/hooks/useFavorites";
import { SECRET_DOOR_PUBLIC_ENTRY_KEY, secretDoorEntryTarget } from "@/lib/secretDoorEntry";

import HeroSection from "@/pages/IndexPage/HeroSection";
import MainTextSection from "@/pages/IndexPage/MainTextSection";
import PortfolioSection from "@/pages/IndexPage/PortfolioSection";
import CubeSection from "@/pages/IndexPage/CubeSection";
import SEO from "@/components/SEO";
import { SITE_MAP_NAVIGATE, SITE_MAP_QUERY, SITE_MAP_STATE, SITE_MAP_VISIBILITY, isMapNavButton, isPublicNavButtonVisible, readMapNavDiscovery, recordMapNavDiscovery, recordMapVisit, toggleSiteMap, type MapDestination } from "@/lib/siteMap";

const DEFAULT_BG_OPTIONS = [lostInTime01, lostInTime02, lostInTime03];

type TimeOfDay = "morning" | "day" | "evening" | "night";
const getTimeOfDay = (date = new Date()): TimeOfDay => {
  const h = date.getHours();
  if (h >= 5 && h < 11) return "morning";
  if (h >= 11 && h < 17) return "day";
  if (h >= 17 && h < 21) return "evening";
  return "night";
};

const Index = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [mapOpen, setMapOpen] = useState(false);
  const [mapDiscovered, setMapDiscovered] = useState(readMapNavDiscovery);
  const isMobile = useIsMobile();
  const [loading, setLoading] = useState(() => !sessionStorage.getItem("loaded"));
  const [loadProgress, setLoadProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mutedRef = useRef(false);
  const [showNav, setShowNav] = useState(true);
  const [activeSection, setActiveSection] = useState<"about" | "contact" | "shop" | null>(null);
  const [bgOptions, setBgOptions] = useState<string[]>(DEFAULT_BG_OPTIONS);
  const [bgImage, setBgImage] = useState(() => DEFAULT_BG_OPTIONS[Math.floor(Math.random() * DEFAULT_BG_OPTIONS.length)]);
  const [portfolioBg, setPortfolioBg] = useState<string | null>(null);
  const [cubeBg, setCubeBg] = useState<string | null>(null);
  const [cubeBgPool, setCubeBgPool] = useState<Array<{ image_url: string; time_of_days: string[] }>>([]);
  const [tod, setTod] = useState<TimeOfDay>(() => getTimeOfDay());
  const aboutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mainTextRef = useRef<HTMLDivElement | null>(null);
  const portfolioRef = useRef<HTMLDivElement | null>(null);
  const cubeRef = useRef<HTMLDivElement | null>(null);
  const [secretDoorOpen, setSecretDoorOpen] = useState(false);
  const [thirdCardFlipped, setThirdCardFlipped] = useState(true);
  const [flipCount, setFlipCount] = useState(0);
  const [currentFrontText, setCurrentFrontText] = useState("");
  const { muted, toggleMute, setSiteMusicEnabled } = useSoundContext();
  const [activePortfolioKey, setActivePortfolioKey] = useState<PortfolioMenuKey | null>(null);
  const [activeGallerySub, setActiveGallerySub] = useState<string | null>(null);
  const [pageInfo, setPageInfo] = useState<{ current: number; total: number } | null>(null);
  const [isClosingSection, setIsClosingSection] = useState(false);
  const closingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { visibility: sectionVisibility } = useSectionSettings();
  const { buttons: navButtons } = useNavButtons();
  const { get: getContent, getDuration, loading: contentLoading } = useSectionContent();
  const { count: favoritesCount } = useFavorites();
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [inHero, setInHero] = useState(true);
  const [atTop, setAtTop] = useState(true);
  const [newScreenOpen, setNewScreenOpen] = useState(false);

  useEffect(() => {
    if (loading || contentLoading || !inHero || newScreenOpen) return;
    recordMapVisit("wallpapers");
  }, [loading, contentLoading, inHero, newScreenOpen]);

  useEffect(() => {
    if (loading || mapDiscovered) return;
    const footer = document.querySelector("[data-map-discovery-footer]");
    if (!footer) return;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.5)) return;
      recordMapNavDiscovery();
      setMapDiscovered(true);
      observer.disconnect();
    }, { threshold: 0.5 });
    observer.observe(footer);
    return () => observer.disconnect();
  }, [loading, mapDiscovered]);

  const publicNavButtons = navButtons.filter(button => isPublicNavButtonVisible(button, mapDiscovered));

  // Lock page scroll while the new section screen is open.
  useEffect(() => {
    if (!newScreenOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [newScreenOpen]);

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [portfolioInView, setPortfolioInView] = useState(false);
  const [hidePortfolioSwitchers, setHidePortfolioSwitchers] = useState(false);
  const lastScrollY = useRef(0);


  // Portfolio wallpaper pool (lifted from PortfolioSection so switchers can live in the header)
  const wallpapersJson = getContent("card_bg_wallpapers") || "";
  const wallpaperPool = useMemo(() => {
    let list: { url: string; weight: number }[] = [];
    try {
      const parsed = JSON.parse(wallpapersJson || "[]");
      if (Array.isArray(parsed)) {
        list = parsed
          .map((it: any) =>
            typeof it === "string"
              ? { url: it, weight: 1 }
              : { url: it?.url, weight: Number(it?.weight) || 1 }
          )
          .filter((it) => typeof it.url === "string" && it.url.length > 0);
      }
    } catch { /* ignore */ }
    return list;
  }, [wallpapersJson]);

  const pickWallpaper = useCallback((list: { url: string; weight: number }[], exclude?: string) => {
    if (list.length === 0) return "";
    let pool = list;
    if (exclude && list.length > 1) pool = list.filter((w) => w.url !== exclude);
    const total = pool.reduce((s, w) => s + Math.max(0, Number(w.weight) || 0), 0);
    if (total <= 0) return pool[Math.floor(Math.random() * pool.length)].url;
    let r = Math.random() * total;
    for (const w of pool) {
      r -= Math.max(0, Number(w.weight) || 0);
      if (r <= 0) return w.url;
    }
    return pool[pool.length - 1].url;
  }, []);

  const [activeWallpaper, setActiveWallpaper] = useState<string>(() => pickWallpaper(wallpaperPool));
  const rotateEnabled = getContent("card_bg_wallpaper_rotate") === "on";
  const rotateInterval = Math.max(5, parseInt(getContent("card_bg_wallpaper_rotate_interval") || "60", 10) || 60);

  useEffect(() => {
    setActiveWallpaper((cur) => (wallpaperPool.some((w) => w.url === cur) ? cur : pickWallpaper(wallpaperPool)));
  }, [wallpaperPool, pickWallpaper]);

  useEffect(() => {
    if (mapOpen || !rotateEnabled || wallpaperPool.length < 2) return;
    const id = setInterval(() => setActiveWallpaper((cur) => pickWallpaper(wallpaperPool, cur)), rotateInterval * 1000);
    return () => clearInterval(id);
  }, [mapOpen, rotateEnabled, rotateInterval, wallpaperPool, pickWallpaper]);

  const siteMusicEnabled = !contentLoading && getContent("site_music_enabled") !== "false";

  // Sync siteMusicEnabled to context
  useEffect(() => {
    setSiteMusicEnabled(siteMusicEnabled);
  }, [siteMusicEnabled, setSiteMusicEnabled]);

  // Show scroll-to-top arrow and track whether the portfolio section is in view
  useEffect(() => {
    const handleScroll = () => {
      if (!portfolioRef.current) return;
      const rect = portfolioRef.current.getBoundingClientRect();
      const currentScrollY = window.scrollY;
      const isInPortfolio = rect.top < window.innerHeight && rect.bottom > 0;
      setShowScrollTop(rect.top < window.innerHeight * 0.5 && window.scrollY > 200);
      // Hero is "active" while portfolio top is still below the middle of the viewport
      setInHero(rect.top > window.innerHeight * 0.5);
      setAtTop(window.scrollY < 40);
      // Portfolio is considered in view when its box intersects the viewport
      setPortfolioInView(isInPortfolio);

      // On mobile, hide portfolio wallpaper switchers while scrolling down in an open gallery
      if (isMobile && activePortfolioKey === "gallery" && isInPortfolio) {
        if (currentScrollY > lastScrollY.current && currentScrollY > 100) {
          setHidePortfolioSwitchers(true);
        } else if (currentScrollY < lastScrollY.current) {
          setHidePortfolioSwitchers(false);
        }
      } else {
        setHidePortfolioSwitchers(false);
      }
      lastScrollY.current = currentScrollY;
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, [isMobile, activePortfolioKey]);


  // Reset card to backside when scrolling back to MAIN section
  useEffect(() => {
    if (!portfolioRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          // Keep an opened portfolio section (with its RETURN button) intact while scrolling.
          if (activePortfolioKey) return;
          if (!thirdCardFlipped) {
            if (!muted && siteMusicEnabled && getContent("audio_flipcard_sound_muted") !== "true") {
              new Audio(getContent("audio_flipcard_sound") || "/audio/flipcard_sound.mp3").play().catch(() => {});
            }
            setThirdCardFlipped(true);
          }
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(portfolioRef.current);
    return () => {
      observer.disconnect();
      if (closingTimeoutRef.current) clearTimeout(closingTimeoutRef.current);
    };
  }, [thirdCardFlipped, muted, activePortfolioKey, isClosingSection]);

  // Fetch dynamic backgrounds + realtime updates
  useEffect(() => {
    let isFirst = true;
    const fetchBgs = async () => {
      const { data } = await supabase.from("page_backgrounds").select("*").order("sort_order");
      if (data) {
        const mainBgs = data.filter((b) => b.section === "main" && b.is_active !== false).map((b) => b.image_url);
        const portfolioBgs = data.filter((b) => b.section === "portfolio" && b.is_active !== false).map((b) => b.image_url);
        const cubeBgs = data
          .filter((b) => b.section === "cube" && b.is_active !== false)
          .map((b: any) => {
            const tods: string[] = Array.isArray(b.time_of_days) && b.time_of_days.length > 0
              ? b.time_of_days
              : [b.time_of_day || "any"];
            return { image_url: b.image_url, time_of_days: tods };
          });
        if (mainBgs.length > 0) {
          setBgOptions(mainBgs);
          if (isFirst) setBgImage(mainBgs[Math.floor(Math.random() * mainBgs.length)]);
        }
        setPortfolioBg(portfolioBgs[0] ?? null);
        setCubeBgPool(cubeBgs);
        isFirst = false;
      }
    };
    fetchBgs();
    const channel = supabase
      .channel("page_backgrounds_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "page_backgrounds" }, () => {
        fetchBgs();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Update time-of-day bucket every minute (covers boundaries)
  useEffect(() => {
    const id = setInterval(() => setTod(getTimeOfDay()), 60_000);
    return () => clearInterval(id);
  }, []);

  // getContent changes identity every render; read it through a ref so progress
  // updates never restart the preload below.
  const getContentRef = useRef(getContent);
  getContentRef.current = getContent;

  // Hard cap from first paint: slow images or data can never block the site.
  useEffect(() => {
    if (!loading) return;
    const id = setTimeout(() => { sessionStorage.setItem("loaded", "1"); setLoading(false); }, 8000);
    return () => clearTimeout(id);
  }, [loading]);

  // Preload site imagery before dismissing the loading screen
  useEffect(() => {
    if (!loading) return;
    if (contentLoading) return;
    let cancelled = false;
    const getContent = getContentRef.current;

    const gather = async () => {
      const urls = new Set<string>();
      DEFAULT_BG_OPTIONS.forEach((u) => urls.add(u));
      // Backgrounds
      try {
        const { data } = await supabase.from("page_backgrounds").select("image_url,is_active");
        (data || []).forEach((b: any) => { if (b.is_active !== false && b.image_url) urls.add(b.image_url); });
      } catch { /* ignore */ }
      // Card + wallpapers from section_content
      const contentKeys = ["card_front_image", "card_back_image", "card_bg_wallpaper", "card_bg_video"];
      contentKeys.forEach((k) => { const v = getContent(k); if (v && !v.endsWith(".mp4") && !v.endsWith(".webm")) urls.add(v); });
      try {
        const front = JSON.parse(getContent("card_front_images") || "[]");
        if (Array.isArray(front)) front.forEach((it: any) => { if (it && typeof it === "object" && it.hidden) return; const u = typeof it === "string" ? it : it?.url; if (u) urls.add(u); });
      } catch { /* ignore */ }
      try {
        const back = JSON.parse(getContent("card_back_images") || "[]");
        if (Array.isArray(back)) back.forEach((it: any) => { const u = typeof it === "string" ? it : it?.url; if (u) urls.add(u); });
      } catch { /* ignore */ }
      try {
        const walls = JSON.parse(getContent("card_bg_wallpapers") || "[]");
        if (Array.isArray(walls)) walls.forEach((it: any) => { const u = typeof it === "string" ? it : it?.url; if (u) urls.add(u); });
      } catch { /* ignore */ }

      const list = [...urls].filter((u) => /^https?:|^\//.test(u) && !/\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(u));
      if (list.length === 0) {
        if (!cancelled) { setLoadProgress(1); setTimeout(() => { if (!cancelled) { sessionStorage.setItem("loaded", "1"); setLoading(false); } }, 250); }
        return;
      }
      let done = 0;
      const total = list.length;
      const bump = () => {
        done += 1;
        if (!cancelled) setLoadProgress(done / total);
      };
      const preloads = list.map((url) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => { bump(); resolve(); };
          img.onerror = () => { bump(); resolve(); };
          img.src = url;
        })
      );
      await Promise.all(preloads);
      if (!cancelled) {
        setLoadProgress(1);
        setTimeout(() => {
          if (!cancelled) { sessionStorage.setItem("loaded", "1"); setLoading(false); }
        }, 250);
      }
    };
    gather();
    return () => { cancelled = true; };
  }, [loading, contentLoading]);

  // Pick cube background matching current time-of-day (fallback to "any", then first)
  useEffect(() => {
    if (cubeBgPool.length === 0) { setCubeBg(null); return; }
    const matches = cubeBgPool.filter((b) => b.time_of_days.includes(tod));
    const anyOnes = cubeBgPool.filter((b) => b.time_of_days.includes("any"));
    const pool = matches.length > 0 ? matches : (anyOnes.length > 0 ? anyOnes : cubeBgPool);
    setCubeBg(pool[0].image_url);
  }, [cubeBgPool, tod]);

  // Smooth, slower scroll (easeInOutCubic) to a target element
  const slowScrollTo = useCallback((el: HTMLElement | null, duration = 1400) => {
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const targetY = window.scrollY + rect.top - (window.innerHeight - rect.height) / 2;
    const startY = window.scrollY;
    const diff = targetY - startY;
    const startTime = performance.now();
    const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      window.scrollTo(0, startY + diff * easeInOutCubic(t));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, []);

  // Section click handler
  const handleSectionClick = useCallback((section: "about" | "contact" | "shop") => {
    if (aboutTimerRef.current) clearTimeout(aboutTimerRef.current);
    setActiveSection(section);
    setTimeout(() => slowScrollTo(mainTextRef.current, 1400), 30);
    const sectionKeys: Record<string, string[]> = {
      about: ["about"],
      contact: ["contact_title", "contact_body", "contact_email"],
      shop: [],
    };
    const keys = sectionKeys[section] || [];
    const durations = keys.map((k) => getDuration(k));
    const hasAlways = durations.some((d) => d === null);
    if (!hasAlways && durations.length > 0) {
      const maxDuration = Math.max(...durations.filter((d): d is number => d !== null));
      aboutTimerRef.current = setTimeout(() => {
        setActiveSection((prev) => (prev === section ? null : prev));
      }, maxDuration * 1000);
    }
  }, [getDuration, slowScrollTo]);

  const handleAboutClick = useCallback(() => handleSectionClick("about"), [handleSectionClick]);
  const handleContactClick = useCallback(() => handleSectionClick("contact"), [handleSectionClick]);

  // Background music
  useEffect(() => {
    if (contentLoading || !siteMusicEnabled) return;
    if (getContent("audio_main_music_muted") === "true") return;

    const audio = new Audio(getContent("audio_main_music") || "/audio/main_buddhist.mp3");
    audio.loop = false;
    audio.muted = mutedRef.current;
    audio.volume = mutedRef.current ? 0 : 1;
    audioRef.current = audio;
    (window as any).__mainAudio = audio;

    const playAudio = () => {
      if (!mutedRef.current) audio.play().catch(() => {});
      window.removeEventListener("click", playAudio);
      window.removeEventListener("keydown", playAudio);
      window.removeEventListener("touchstart", playAudio);
    };

    if (!mutedRef.current) {
      audio.play().catch(() => {
        window.addEventListener("click", playAudio);
        window.addEventListener("keydown", playAudio);
        window.addEventListener("touchstart", playAudio);
      });
    }


    return () => {
      audio.pause();
      window.removeEventListener("click", playAudio);
      window.removeEventListener("keydown", playAudio);
      window.removeEventListener("touchstart", playAudio);
    };
  }, [contentLoading, siteMusicEnabled]);

  // Ctrl+Shift+A shortcut to admin
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === "A") {
        e.preventDefault();
        navigate("/admin");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigate]);

  // Log visit (anonymous, GDPR-friendly) — once per session
  useEffect(() => {
    if (sessionStorage.getItem("visit_logged") === "1") return;
    sessionStorage.setItem("visit_logged", "1");
    supabase.functions
      .invoke("log-visit", {
        body: { path: window.location.pathname, referrer: document.referrer || null },
      })
      .catch(() => { /* silent */ });
  }, []);

  // Mute/unmute background audio.
  // NOTE: when the element is routed through the Web Audio graph (equalizer),
  // `muted`/`volume` on the element can be bypassed — so we also pause playback.
  useEffect(() => {
    mutedRef.current = muted;
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = muted;
    audio.volume = muted ? 0 : 1;
    if (muted) {
      audio.pause();
    } else {
      window.__mainAudioCtx?.resume?.().catch(() => {});
      audio.play().catch(() => {});
    }
  }, [muted]);


  const scrollToPortfolio = useCallback(() => {
    const bar = document.getElementById("portfolio-nav-bar");
    if (bar) bar.scrollIntoView({ behavior: "smooth", block: "end" });
    else portfolioRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  const scrollToCube = useCallback(() => {
    slowScrollTo(cubeRef.current, 1400);
  }, [slowScrollTo]);

  const openSecretDoor = useCallback(() => {
    const target = secretDoorEntryTarget(getContent(SECRET_DOOR_PUBLIC_ENTRY_KEY));
    if (target) navigate(target);
    else setSecretDoorOpen(true);
  }, [getContent, navigate]);
  const closeSecretDoor = useCallback(() => setSecretDoorOpen(false), []);
  const goToShop = useCallback(() => navigate("/shop"), [navigate]);
  const goToGallery = useCallback(() => navigate("/gallery"), [navigate]);

  useEffect(() => {
    if (contentLoading) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (entry.target === portfolioRef.current) {
          recordMapVisit("portfolio");
          if (activePortfolioKey === "skills" || activePortfolioKey === "projects") recordMapVisit(activePortfolioKey);
          if (activePortfolioKey === "gallery") recordMapVisit("portfolio-gallery");
        } else if (entry.target === cubeRef.current) recordMapVisit("cube");
        else if (entry.target === mainTextRef.current && (activeSection === "about" || activeSection === "contact")) {
          recordMapVisit(activeSection === "about" ? "about" : "contacts");
        }
      }
    }, { rootMargin: "-20% 0px -20% 0px", threshold: 0 });
    for (const target of [portfolioRef.current, cubeRef.current, mainTextRef.current]) if (target) observer.observe(target);
    return () => observer.disconnect();
  }, [contentLoading, activePortfolioKey, activeSection]);

  const handleMapDestination = useCallback((destination: MapDestination) => {
    if (destination === "about") handleAboutClick();
    else if (destination === "contacts") handleContactClick();
    else if (destination === "gallery") goToGallery();
    else if (destination === "shop") goToShop();
    else if (destination === "secret-door") openSecretDoor();
    else if (["cube", "radio", "gnome", "scratch"].includes(destination)) scrollToCube();
    else if (["skills", "projects", "portfolio-gallery"].includes(destination)) {
      setThirdCardFlipped(false);
      setActivePortfolioKey(destination === "portfolio-gallery" ? "gallery" : destination as PortfolioMenuKey);
      slowScrollTo(portfolioRef.current, 700);
    } else if (destination === "portfolio" || destination === "taro") slowScrollTo(portfolioRef.current, 700);
    else if (destination === "home" || destination === "wallpapers") window.scrollTo({ top: 0, behavior: "smooth" });
    setNewScreenOpen(false);
  }, [handleAboutClick, handleContactClick, goToGallery, goToShop, openSecretDoor, scrollToCube, slowScrollTo]);

  useEffect(() => {
    const select = (event: Event) => handleMapDestination((event as CustomEvent<MapDestination>).detail);
    const visibility = (event: Event) => setMapOpen((event as CustomEvent<boolean>).detail);
    const query = () => {
      const overlays = document.querySelectorAll<HTMLElement>("[data-map-location]");
      const current = overlays[overlays.length - 1]?.dataset.mapLocation || (portfolioInView ? "PORTFOLIO" : inHero ? "HOME" : "CUBE");
      const taroReady = !!document.querySelector('[data-taro-ready="true"]');
      window.dispatchEvent(new CustomEvent(SITE_MAP_STATE, { detail: { taroReady, current } }));
    };
    window.addEventListener(SITE_MAP_NAVIGATE, select);
    window.addEventListener(SITE_MAP_QUERY, query);
    window.addEventListener(SITE_MAP_VISIBILITY, visibility);
    return () => {
      window.removeEventListener(SITE_MAP_NAVIGATE, select);
      window.removeEventListener(SITE_MAP_QUERY, query);
      window.removeEventListener(SITE_MAP_VISIBILITY, visibility);
    };
  }, [handleMapDestination, portfolioInView, inHero]);

  useEffect(() => {
    const destination = location.state?.mapDestination as MapDestination | undefined;
    if (!destination || contentLoading) return;
    navigate("/", { replace: true, state: null });
    // The home scenes are now mounted and can handle the same destination event.
    window.dispatchEvent(new CustomEvent(SITE_MAP_NAVIGATE, { detail: destination }));
  }, [location.state, contentLoading, navigate]);

  const actionMap = useMemo<Record<string, () => void>>(() => ({
    about: handleAboutClick,
    portfolio: scrollToPortfolio,
    gallery: goToGallery,
    cube: scrollToCube,
    contacts: handleContactClick,
    ...Object.fromEntries(navButtons.filter(isMapNavButton).map(button => [button.key, toggleSiteMap])),
  }), [handleAboutClick, scrollToPortfolio, goToGallery, scrollToCube, handleContactClick, navButtons]);

  const bellSoundMuted = getContent("audio_bell_sound_muted") === "true";
  const bellSoundUrl = getContent("audio_bell_sound") || undefined;

  return (
    <>
      <SEO
        pageKey="home"
        fallbackTitle="BIKO KU — Creative Portfolio"
        fallbackDescription="Illustration portfolio by Viktor Ku. Black & white manga-inspired creative work."
        path="/"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Person",
          name: "Viktor Ku",
          alternateName: "BIKO KU",
          url: "https://spaceheidys.com",
          jobTitle: "Illustrator",
        }}
      />
      <AnimatePresence>
        {loading && (
          <LoadingScreen progress={loadProgress} />
        )}
      </AnimatePresence>

      {/* Fixed header */}
      <motion.header
        className="fixed top-0 left-0 right-0 z-[100] flex items-center justify-between px-4 sm:px-8 md:px-16 py-4 sm:py-6 md:py-8"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <span
          className="font-jp text-xs sm:text-sm tracking-widest text-foreground/70 cursor-pointer hover:text-foreground transition-colors duration-300"
          onClick={() => {
            if (typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches) {
              setShowNav((prev) => !prev);
            } else {
              // On mobile: act as Home button — navigate to / and refresh
              window.location.assign("/");
            }
          }}
        >
          ビコ・ク
          <NewAchievementStars />
        </span>
        <nav className="hidden md:flex items-center gap-8 lg:gap-12">
          {[
            { label: "Secret Door", action: openSecretDoor },
            { label: "Shop", action: goToShop },
          ].map((item, i) => (
            <motion.a
              key={item.label}
              onClick={item.action}
              className="text-xs tracking-[0.25em] uppercase text-foreground/60 hover:text-foreground transition-colors duration-300 font-display cursor-pointer"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 + i * 0.1 }}
            >
              {item.label}
            </motion.a>
          ))}
          <motion.div
            className="flex items-center gap-2"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
          >
            {inHero && bgOptions.map((bg, i) => (
              <div
                key={i}
                className={`cursor-pointer transition-all duration-300 w-[18px] h-[18px] bg-foreground ${bgImage === bg ? "opacity-100 rounded-full" : "opacity-50 hover:opacity-80 rounded-none"}`}
                onClick={() => setBgImage(bg)}
              />
            ))}
            {!hidePortfolioSwitchers && portfolioInView && getContent("card_bg_type") === "wallpaper" && wallpaperPool.length > 1 && (
              <div className="flex items-center gap-2">
                {wallpaperPool.map((w, i) => (
                  <div
                    key={`${w.url}-${i}`}
                    className={`cursor-pointer transition-all duration-300 w-[18px] h-[18px] bg-foreground ${
                      activeWallpaper === w.url ? "opacity-100 rounded-full" : "opacity-50 hover:opacity-80 rounded-none"
                    }`}
                    onClick={() => setActiveWallpaper(w.url)}
                  />
                ))}
              </div>
            )}

            {siteMusicEnabled && (
              <button
                className="cursor-pointer ml-2 text-foreground/60 hover:text-foreground transition-colors duration-300"
                onClick={toggleMute}
                aria-label={muted ? "Unmute sound" : "Mute sound"}
              >
                {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
            )}
          </motion.div>
        </nav>
        <div className="md:hidden flex items-center gap-1.5">
          {inHero && bgOptions.map((bg, i) => (
            <div
              key={i}
              className={`cursor-pointer transition-all duration-300 w-3 h-3 bg-foreground ${bgImage === bg ? "opacity-100 rounded-full" : "opacity-50 hover:opacity-80 rounded-none"}`}
              onClick={() => setBgImage(bg)}
            />
          ))}
          {!hidePortfolioSwitchers && portfolioInView && getContent("card_bg_type") === "wallpaper" && wallpaperPool.length > 1 && (
            <div className="flex items-center gap-1.5">
              {wallpaperPool.map((w, i) => (
                <div
                  key={`${w.url}-${i}`}
                  className={`cursor-pointer transition-all duration-300 w-3 h-3 bg-foreground ${
                    activeWallpaper === w.url ? "opacity-100 rounded-full" : "opacity-50 hover:opacity-80 rounded-none"
                  }`}
                  onClick={() => setActiveWallpaper(w.url)}
                />
              ))}
            </div>
          )}

          <MobileNav
            onSecretDoor={openSecretDoor}
            onShop={goToShop}
            navButtons={publicNavButtons}
            actionMap={actionMap}
            bgOptions={bgOptions}
            bgImage={bgImage}
            onBgChange={setBgImage}
            siteMusicEnabled={siteMusicEnabled}
            bellSoundUrl={bellSoundUrl}
            bellSoundMuted={bellSoundMuted}
          />
        </div>
      </motion.header>

      {/* Tagline strip under header — hides on scroll and when a portfolio section is open */}
      <AnimatePresence>
        {atTop && !activePortfolioKey && (getContent("header_tagline_left") || getContent("header_tagline_right")) && (
          <motion.div
            className="fixed top-[3.5rem] sm:top-[4.5rem] md:top-[6rem] left-0 right-0 z-[99] pointer-events-none border-t border-foreground/10"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.4 }}
          >
            <div className="flex items-center justify-between px-4 sm:px-8 md:px-16 py-2">
              <span className="text-[9px] sm:text-[10px] tracking-[0.25em] uppercase text-foreground/60 font-display">
                {getContent("header_tagline_left")}
              </span>
              <span className="text-[9px] sm:text-[10px] tracking-[0.25em] uppercase text-foreground/60 font-display">
                {getContent("header_tagline_right")}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* === MAIN Hero === */}
      <HeroSection bgImage={bgImage} />

      {/* Arrow to the next section — middle-right of the main screen */}
      <AnimatePresence>
        {inHero && !newScreenOpen && (
          <motion.button
            onClick={() => setNewScreenOpen(true)}
            aria-label="Next section"
            className="fixed right-3 sm:right-6 top-1/2 -translate-y-1/2 z-[95] p-1 text-foreground/50 hover:text-foreground transition-colors drop-shadow-lg"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <ChevronRight size={32} strokeWidth={1} />
          </motion.button>
        )}
      </AnimatePresence>


      {/* Fixed left side nav */}
      <AnimatePresence>
        {showNav && (
          <motion.nav
            className="hidden md:flex flex-col gap-8 fixed left-4 sm:left-8 md:left-16 z-[100] items-start justify-center"
            style={{ top: "4rem", bottom: 0 }}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.4 }}
          >
            {publicNavButtons
              .map((b, i) => (
                <motion.a
                  key={b.id}
                  onClick={() => {
                    if (!isMapNavButton(b) && !muted && siteMusicEnabled && !bellSoundMuted) {
                      new Audio(bellSoundUrl || "/audio/bell-sounds.mp3").play().catch(() => {});
                    }
                    actionMap[b.key]?.();
                  }}
                  className="group flex flex-col gap-1 text-foreground/60 hover:text-foreground transition-colors duration-300 cursor-pointer"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                >
                  <span className="font-jp tracking-widest" style={{ fontSize: navJapaneseFontSize(getContent(NAV_JP_FONT_SIZE_KEY), navFontSize(getContent(NAV_FONT_SIZE_KEY))) }}>{b.label_jp}</span>
                  <span className="font-display" style={{ fontSize: navFontSize(getContent(NAV_FONT_SIZE_KEY)) }}>{b.label}</span>
                </motion.a>
              ))}
          </motion.nav>
        )}
      </AnimatePresence>

      {/* === MAIN_TEXT === */}
      <MainTextSection
        ref={mainTextRef}
        activeSection={activeSection}
        sectionVisibility={sectionVisibility}
        getContent={getContent}
        animateReveal={getContent("text_reveal_animation") !== "off"}
      />

      {/* === PORTFOLIO + FOOTER === */}
      <PortfolioSection
        ref={portfolioRef}
        activePortfolioKey={activePortfolioKey}
        onSelectPortfolio={setActivePortfolioKey}
        activeGallerySub={activeGallerySub}
        onSelectGallerySub={setActiveGallerySub}
        thirdCardFlipped={thirdCardFlipped}
        onFlip={setThirdCardFlipped}
        flipCount={flipCount}
        onFlipCountChange={setFlipCount}
        showScrollTop={showScrollTop}
        portfolioBg={portfolioBg}
        getContent={getContent}
        lightboxOpen={lightboxOpen}
        onLightboxChange={setLightboxOpen}
        pageInfo={pageInfo}
        onPageInfo={setPageInfo}
        currentFrontText={currentFrontText}
        onFrontTextChange={setCurrentFrontText}
        favoritesCount={favoritesCount}
        activeWallpaper={activeWallpaper}
        footerText={getContent("footer") || "© 2018 - 2026 Spaceheidys. All rights reserved."}
      />

      {/* === CUBE === */}
      <CubeSection ref={cubeRef} backgroundUrl={cubeBg} footerText={getContent("footer") || "© 2018 - 2026 Spaceheidys. All rights reserved."} />

      {/* === NEW SECTION (empty screen for now) === */}
      {createPortal(
        <AnimatePresence>
          {newScreenOpen && (
            <motion.div
              className="fixed inset-0 z-[300] bg-black overflow-hidden"
              initial={{ opacity: 0, x: 60 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 60 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <Achievement zone="new_screen" active />
              <button
                onClick={() => setNewScreenOpen(false)}
                aria-label="Back"
                className="absolute left-5 sm:left-8 top-1/2 -translate-y-1/2 z-10 flex items-center gap-2 text-white/60 hover:text-white transition-colors font-display text-[10px] tracking-[0.3em] uppercase"
              >
                <ArrowLeft size={16} strokeWidth={1} />
                Back
              </button>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      <SecretDoorOverlay
        isOpen={secretDoorOpen}
        onClose={closeSecretDoor}
        secretDoorSoundUrl={
          getContent("audio_secret_door_muted") !== "true"
            ? getContent("audio_secret_door") || undefined
            : "muted"
        }
      />
    </>
  );
};

export default Index;

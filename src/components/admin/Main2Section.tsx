import { useState, useEffect, useRef, useMemo } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Upload, Loader2, Trash2, Check, X, ChevronDown, ChevronUp, Move, Plus, Eye, EyeOff, ArrowLeft, ArrowRight, RefreshCw } from "lucide-react";
import taroBackside from "@/assets/Taro_backside.png";
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragEndEvent } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, rectSortingStrategy, useSortable, arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Switch } from "@/components/ui/switch";
import { cardSpreadEnabled } from "@/lib/cardSpreadSettings";

interface Main2SectionProps {
  get: (key: string) => string;
  update: (key: string, content: string) => Promise<void>;
}

/** Inline YES / NO confirmation button pair */
function ConfirmButtons({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 ml-1">
      <button
        onClick={onYes}
        className="flex items-center gap-0.5 px-2 py-0.5 border border-foreground text-foreground text-[9px] font-display tracking-[0.15em] uppercase hover:bg-foreground hover:text-background transition-colors"
      >
        <Check size={9} /> YES
      </button>
      <button
        onClick={onNo}
        className="flex items-center gap-0.5 px-2 py-0.5 border border-border text-muted-foreground text-[9px] font-display tracking-[0.15em] uppercase hover:text-foreground hover:border-foreground transition-colors"
      >
        <X size={9} /> NO
      </button>
    </span>
  );
}

/** Sortable wrapper for a Front-image card (drag by the handle to reorder) */
function SortableFrontCard({ id, children }: { id: string; children: (handle: { attributes: any; listeners: any }) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
    opacity: isDragging ? 0.7 : 1,
  };
  return (
    <div ref={setNodeRef} style={style} className="flex flex-col gap-1">
      {children({ attributes, listeners })}
    </div>
  );
}

const Main2Section = ({ get, update }: Main2SectionProps) => {
  const [wisdomText, setWisdomText] = useState("");
  const [wisdomOne, setWisdomOne] = useState("");
  const [wisdomTwo, setWisdomTwo] = useState("");
  const [wisdomThree, setWisdomThree] = useState("");
  const [spreadOn, setSpreadOn] = useState(true);
  const [savingSpread, setSavingSpread] = useState(false);
  const [frontImage, setFrontImage] = useState("");
  const [frontImages, setFrontImages] = useState<{url: string; text: string; hidden?: boolean}[]>([]);
  const [backImage, setBackImage] = useState("");
  const [backImages, setBackImages] = useState<{url: string; weight: number}[]>([]);
  const [bgType, setBgType] = useState("polygon");
  const [bgVideo, setBgVideo] = useState("");
  const [bgWallpaper, setBgWallpaper] = useState("");
  const [bgWallpapers, setBgWallpapers] = useState<{ url: string; weight: number }[]>([]);
  const [textRevealAnimation, setTextRevealAnimation] = useState(true);
  const [rotateOn, setRotateOn] = useState(false);
  const [rotateInterval, setRotateInterval] = useState(60);
  const [bgOpacity, setBgOpacity] = useState(40);
  const [uploading, setUploading] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<{ file: File; key: string } | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null);
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem("admin_main2_collapsed");
      if (saved) return new Set(JSON.parse(saved));
    } catch { /* ignore */ }
    return new Set();
  });
  const frontRef = useRef<HTMLInputElement>(null);
  const frontMultiRef = useRef<HTMLInputElement>(null);
  const frontReplaceRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const backRef = useRef<HTMLInputElement>(null);
  const backMultiRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const wallpaperRef = useRef<HTMLInputElement>(null);
  const wallpaperMultiRef = useRef<HTMLInputElement>(null);

  const [sectionOrder, setSectionOrder] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("admin_main2_order");
      if (saved) {
        const parsed = JSON.parse(saved);
        // Ensure all keys present
        const defaults = ["text", "cards", "card_images"];
        const valid = parsed.filter((k: string) => defaults.includes(k));
        defaults.forEach(k => { if (!valid.includes(k)) valid.push(k); });
        return valid;
      }
    } catch { /* ignore */ }
    return ["text", "cards", "card_images"];
  });

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setSectionOrder((prev) => {
        const oldIndex = prev.indexOf(active.id as string);
        const newIndex = prev.indexOf(over.id as string);
        const next = arrayMove(prev, oldIndex, newIndex);
        localStorage.setItem("admin_main2_order", JSON.stringify(next));
        return next;
      });
    }
  };

  const toggleCollapse = (key: string) => {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      localStorage.setItem("admin_main2_collapsed", JSON.stringify([...next]));
      return next;
    });
  };

  useEffect(() => {
    setSpreadOn(cardSpreadEnabled(get("card_spread_enabled")));
    setWisdomText(get("cards_wisdom"));
    setWisdomOne(get("cards_wisdom_one"));
    setWisdomTwo(get("cards_wisdom_two"));
    setWisdomThree(get("cards_wisdom_three"));
    setFrontImage(get("card_front_image"));
    try {
      const parsed = JSON.parse(get("card_front_images") || "[]");
      if (Array.isArray(parsed)) {
        // Support legacy string[] format
        setFrontImages(parsed.map((item: any) => typeof item === "string" ? { url: item, text: "" } : item));
      }
    } catch { setFrontImages([]); }
    setBackImage(get("card_back_image"));
    try {
      const parsed = JSON.parse(get("card_back_images") || "[]");
      if (Array.isArray(parsed)) {
        setBackImages(parsed.map((item: any) => typeof item === "string" ? { url: item, weight: 1 } : { url: item.url, weight: Number(item.weight) || 1 }));
      }
    } catch { setBackImages([]); }
    setBgType(get("card_bg_type") || "polygon");
    setBgVideo(get("card_bg_video"));
    setBgWallpaper(get("card_bg_wallpaper"));
    try {
      const parsed = JSON.parse(get("card_bg_wallpapers") || "[]");
      if (Array.isArray(parsed)) {
        setBgWallpapers(
          parsed
            .map((it: any) =>
              typeof it === "string"
                ? { url: it, weight: 1 }
                : { url: it?.url, weight: Number(it?.weight) || 1 }
            )
            .filter((it) => typeof it.url === "string" && it.url.length > 0)
        );
      }
    } catch { setBgWallpapers([]); }
    setBgOpacity(parseInt(get("card_bg_video_opacity") || "40", 10));
    setTextRevealAnimation(get("text_reveal_animation") !== "off");
    setRotateOn(get("card_bg_wallpaper_rotate") === "on");
    setRotateInterval(Math.max(5, parseInt(get("card_bg_wallpaper_rotate_interval") || "60", 10) || 60));
  }, [get]);

  const handleSave = async () => {
    await update("cards_wisdom", wisdomText);
    await update("cards_wisdom_one", wisdomOne);
    await update("cards_wisdom_two", wisdomTwo);
    await update("cards_wisdom_three", wisdomThree);
    toast.success("Saved");
  };

  const handleImageUpload = async (file: File, key: string) => {
    setUploading(key);
    const ext = file.name.split(".").pop();
    const path = `cards/${key}_${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("portfolio-images").upload(path, file);
    if (error) {
      toast.error("Upload failed");
      setUploading(null);
      return;
    }
    const { data: urlData } = supabase.storage.from("portfolio-images").getPublicUrl(path);
    const url = urlData.publicUrl;
    await update(key, url);
    if (key === "card_front_image") setFrontImage(url);
    else if (key === "card_back_image") setBackImage(url);
    toast.success("Image updated");
    setUploading(null);
  };

  const handleAddFrontImage = async (file: File) => {
    setUploading("card_front_images");
    const ext = file.name.split(".").pop();
    const path = `cards/front_${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("portfolio-images").upload(path, file);
    if (error) { toast.error("Upload failed"); setUploading(null); return; }
    const { data: urlData } = supabase.storage.from("portfolio-images").getPublicUrl(path);
    const url = urlData.publicUrl;
    const updated = [...frontImages, { url, text: "" }];
    setFrontImages(updated);
    await update("card_front_images", JSON.stringify(updated));
    toast.success("Front image added");
    setUploading(null);
  };

  const handleRemoveFrontImage = async (index: number) => {
    const updated = frontImages.filter((_, i) => i !== index);
    setFrontImages(updated);
    await update("card_front_images", JSON.stringify(updated));
    toast.success("Image removed");
  };

  const handleUpdateFrontImageText = async (index: number, text: string) => {
    const updated = frontImages.map((item, i) => i === index ? { ...item, text } : item);
    setFrontImages(updated);
    await update("card_front_images", JSON.stringify(updated));
  };

  const handleToggleFrontHidden = async (index: number) => {
    const updated = frontImages.map((item, i) => i === index ? { ...item, hidden: !item.hidden } : item);
    setFrontImages(updated);
    await update("card_front_images", JSON.stringify(updated));
    toast.success(updated[index].hidden ? "Card hidden" : "Card shown");
  };

  const handleMoveFrontImage = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= frontImages.length) return;
    const updated = [...frontImages];
    [updated[index], updated[target]] = [updated[target], updated[index]];
    setFrontImages(updated);
    await update("card_front_images", JSON.stringify(updated));
  };

  const handleReplaceFrontImage = async (index: number, file: File) => {
    setUploading(`front_replace_${index}`);
    const ext = file.name.split(".").pop();
    const path = `cards/front_${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("portfolio-images").upload(path, file);
    if (error) { toast.error("Upload failed"); setUploading(null); return; }
    const { data: urlData } = supabase.storage.from("portfolio-images").getPublicUrl(path);
    const updated = frontImages.map((item, i) => i === index ? { ...item, url: urlData.publicUrl } : item);
    setFrontImages(updated);
    await update("card_front_images", JSON.stringify(updated));
    setUploading(null);
    toast.success("Card replaced");
  };

  const handleAddBackImage = async (file: File) => {
    setUploading("card_back_images");
    const ext = file.name.split(".").pop();
    const path = `cards/back_${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("portfolio-images").upload(path, file);
    if (error) { toast.error("Upload failed"); setUploading(null); return; }
    const { data: urlData } = supabase.storage.from("portfolio-images").getPublicUrl(path);
    const url = urlData.publicUrl;
    const updated = [...backImages, { url, weight: 1 }];
    setBackImages(updated);
    await update("card_back_images", JSON.stringify(updated));
    toast.success("Back image added");
    setUploading(null);
  };

  const handleRemoveBackImage = async (index: number) => {
    const updated = backImages.filter((_, i) => i !== index);
    setBackImages(updated);
    await update("card_back_images", JSON.stringify(updated));
    toast.success("Image removed");
  };

  const handleUpdateBackImageWeight = async (index: number, weight: number) => {
    const updated = backImages.map((item, i) => i === index ? { ...item, weight } : item);
    setBackImages(updated);
    await update("card_back_images", JSON.stringify(updated));
  };

  const handleVideoUpload = async (file: File) => {
    setUploading("card_bg_video");
    const ext = file.name.split(".").pop();
    const path = `cards/bg_video_${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("portfolio-images").upload(path, file);
    if (error) {
      toast.error("Upload failed");
      setUploading(null);
      return;
    }
    const { data: urlData } = supabase.storage.from("portfolio-images").getPublicUrl(path);
    const url = urlData.publicUrl;
    await update("card_bg_video", url);
    setBgVideo(url);
    toast.success("Video uploaded");
    setUploading(null);
  };

  const handleClear = async (key: string) => {
    await update(key, "");
    if (key === "card_front_image") setFrontImage("");
    else if (key === "card_back_image") setBackImage("");
    else if (key === "card_bg_video") setBgVideo("");
    else if (key === "card_bg_wallpaper") setBgWallpaper("");
    toast.success("Reset to default");
  };

  const handleWallpaperUpload = async (file: File) => {
    setUploading("card_bg_wallpaper");
    const ext = file.name.split(".").pop();
    const path = `cards/bg_wallpaper_${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("portfolio-images").upload(path, file);
    if (error) { toast.error("Upload failed"); setUploading(null); return; }
    const { data: urlData } = supabase.storage.from("portfolio-images").getPublicUrl(path);
    const url = urlData.publicUrl;
    await update("card_bg_wallpaper", url);
    setBgWallpaper(url);
    toast.success("Wallpaper uploaded");
    setUploading(null);
  };

  const handleAddWallpaper = async (file: File) => {
    setUploading("card_bg_wallpapers");
    const ext = file.name.split(".").pop();
    const path = `cards/bg_wallpaper_extra_${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("portfolio-images").upload(path, file);
    if (error) { toast.error("Upload failed"); setUploading(null); return; }
    const { data: urlData } = supabase.storage.from("portfolio-images").getPublicUrl(path);
    const url = urlData.publicUrl;
    const updated = [...bgWallpapers, { url, weight: 1 }];
    setBgWallpapers(updated);
    await update("card_bg_wallpapers", JSON.stringify(updated));
    toast.success("Wallpaper added to rotation");
    setUploading(null);
  };

  const handleReplaceWallpaper = async (file: File, index: number) => {
    setUploading(`replace_wallpaper_${index}`);
    const ext = file.name.split(".").pop();
    const path = `cards/bg_wallpaper_extra_${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("portfolio-images").upload(path, file);
    if (error) { toast.error("Upload failed"); setUploading(null); return; }
    const { data: urlData } = supabase.storage.from("portfolio-images").getPublicUrl(path);
    const url = urlData.publicUrl;
    const updated = bgWallpapers.map((it, i) => i === index ? { ...it, url } : it);
    setBgWallpapers(updated);
    await update("card_bg_wallpapers", JSON.stringify(updated));
    toast.success("Wallpaper replaced");
    setUploading(null);
  };

  const handleRemoveWallpaper = async (index: number) => {
    const updated = bgWallpapers.filter((_, i) => i !== index);
    setBgWallpapers(updated);
    await update("card_bg_wallpapers", JSON.stringify(updated));
    toast.success("Wallpaper removed");
  };

  const handleUpdateWallpaperWeight = async (index: number, weight: number) => {
    const updated = bgWallpapers.map((item, i) => (i === index ? { ...item, weight } : item));
    setBgWallpapers(updated);
    await update("card_bg_wallpapers", JSON.stringify(updated));
  };

  const handleToggleTextReveal = async () => {
    const next = !textRevealAnimation;
    setTextRevealAnimation(next);
    await update("text_reveal_animation", next ? "on" : "off");
    toast.success(next ? "Animated reveal enabled" : "Animated reveal disabled");
  };

  const handleToggleRotate = async () => {
    const next = !rotateOn;
    setRotateOn(next);
    await update("card_bg_wallpaper_rotate", next ? "on" : "off");
    toast.success(next ? "Wallpaper rotation enabled" : "Wallpaper rotation disabled");
  };

  const handleSaveRotateInterval = async () => {
    const v = Math.max(5, Math.round(rotateInterval) || 60);
    setRotateInterval(v);
    await update("card_bg_wallpaper_rotate_interval", String(v));
  };

  // Preview wallpaper: if rotation has items, show a random one; otherwise the single main wallpaper
  const previewWallpaper = useMemo(() => {
    if (bgWallpapers.length === 0) return bgWallpaper;
    const total = bgWallpapers.reduce((s, w) => s + Math.max(0, Number(w.weight) || 0), 0);
    if (total <= 0) return bgWallpapers[Math.floor(Math.random() * bgWallpapers.length)].url;
    let r = Math.random() * total;
    for (const w of bgWallpapers) {
      r -= Math.max(0, Number(w.weight) || 0);
      if (r <= 0) return w.url;
    }
    return bgWallpapers[bgWallpapers.length - 1].url;
  }, [bgWallpapers, bgWallpaper]);

  const handleBgTypeChange = async (type: string) => {
    setBgType(type);
    await update("card_bg_type", type);
    const labels: Record<string, string> = { polygon: "Polygon background active", video: "Video background active", wallpaper: "Wallpaper background active" };
    toast.success(labels[type] || "Background updated");
  };

  // Helper: request confirmation for an action
  const askConfirm = (action: string) => setConfirm(action);
  const cancelConfirm = () => { setConfirm(null); setPendingFile(null); if (pendingPreviewUrl) { URL.revokeObjectURL(pendingPreviewUrl); setPendingPreviewUrl(null); } };

  const executeConfirm = async () => {
    if (!confirm) return;
    if (confirm === "save_wisdom") await handleSave();
    else if (confirm === "bg_polygon") await handleBgTypeChange("polygon");
    else if (confirm === "bg_video") await handleBgTypeChange("video");
    else if (confirm === "clear_card_front_image") await handleClear("card_front_image");
    else if (confirm === "clear_card_back_image") await handleClear("card_back_image");
    else if (confirm === "clear_card_bg_video") await handleClear("card_bg_video");
    else if (confirm === "bg_wallpaper") await handleBgTypeChange("wallpaper");
    else if (confirm === "upload_card_bg_wallpaper" && pendingFile) await handleWallpaperUpload(pendingFile.file);
    else if (confirm === "clear_card_bg_wallpaper") await handleClear("card_bg_wallpaper");
    else if (confirm === "upload_card_bg_wallpapers" && pendingFile) await handleAddWallpaper(pendingFile.file);
    else if (confirm === "upload_card_front_image" && pendingFile) await handleImageUpload(pendingFile.file, "card_front_image");
    else if (confirm === "upload_card_back_image" && pendingFile) await handleImageUpload(pendingFile.file, "card_back_image");
    else if (confirm === "upload_card_bg_video" && pendingFile) await handleVideoUpload(pendingFile.file);
    else if (confirm === "upload_card_front_multi" && pendingFile) await handleAddFrontImage(pendingFile.file);
    else if (confirm === "upload_card_back_multi" && pendingFile) await handleAddBackImage(pendingFile.file);
    else if (confirm?.startsWith("remove_front_")) {
      const idx = parseInt(confirm.replace("remove_front_", ""), 10);
      if (!isNaN(idx)) await handleRemoveFrontImage(idx);
    }
    else if (confirm?.startsWith("remove_back_")) {
      const idx = parseInt(confirm.replace("remove_back_", ""), 10);
      if (!isNaN(idx)) await handleRemoveBackImage(idx);
    }
    else if (confirm?.startsWith("remove_wallpaper_")) {
      const idx = parseInt(confirm.replace("remove_wallpaper_", ""), 10);
      if (!isNaN(idx)) await handleRemoveWallpaper(idx);
    }
    else if (confirm?.startsWith("replace_wallpaper_") && pendingFile) {
      const idx = parseInt(confirm.replace("replace_wallpaper_", ""), 10);
      if (!isNaN(idx)) await handleReplaceWallpaper(pendingFile.file, idx);
    }
    setConfirm(null);
    setPendingFile(null);
    if (pendingPreviewUrl) { URL.revokeObjectURL(pendingPreviewUrl); setPendingPreviewUrl(null); }
  };

  const handleFileSelect = (file: File, key: string, uploadKey: string) => {
    setPendingFile({ file, key });
    if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    if (file.type.startsWith("image/")) {
      setPendingPreviewUrl(URL.createObjectURL(file));
    } else {
      setPendingPreviewUrl(null);
    }
    askConfirm(uploadKey);
  };

  const sectionLabels: Record<string, string> = {
    text: "Text above cards",
    cards: "Cards — Background",
    card_images: "Card Images",
  };

  const sectionContent: Record<string, React.ReactNode> = {
    text: (
      <div className="space-y-2">
        <div className="flex gap-2 items-center">
          <input
            type="text"
            value={wisdomText}
            onChange={(e) => setWisdomText(e.target.value)}
            placeholder="The cards know what the mind has forgotten"
            className="flex-1 bg-transparent border border-border px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-foreground transition-colors"
          />
          {confirm === "save_wisdom" ? (
            <ConfirmButtons onYes={executeConfirm} onNo={cancelConfirm} />
          ) : (
            <button
              onClick={() => askConfirm("save_wisdom")}
              className="px-4 py-2 border border-border text-xs font-display tracking-[0.2em] uppercase text-muted-foreground hover:text-foreground hover:border-foreground transition-colors"
            >
              Save
            </button>
          )}
        </div>
        {([["1/3 card on table", wisdomOne, setWisdomOne, "Lay three upon the table"], ["2/3 cards on table", wisdomTwo, setWisdomTwo, "In stillness, the path reveals itself"], ["3/3 cards on table", wisdomThree, setWisdomThree, "Three have spoken. The path opens to the right"]] as const).map(([label, value, set, ph]) => (
          <div key={label} className="flex flex-col gap-1">
            <span className="text-[10px] text-muted-foreground font-display tracking-widest uppercase">{label}</span>
            <input type="text" value={value} onChange={(e) => set(e.target.value)} placeholder={ph}
              className="bg-transparent border border-border px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-foreground transition-colors" />
          </div>
        ))}
        <div className="flex items-center justify-between pt-2 border-t border-border/40 mt-2">
          <div className="flex flex-col">
            <span className="text-[10px] text-muted-foreground font-display tracking-widest uppercase">
              Animated text reveal
            </span>
            <span className="text-[9px] text-muted-foreground/60 font-display tracking-wider">
              Blinking frame draws around ABOUT / CONTACT text before it appears.
            </span>
          </div>
          <button
            onClick={handleToggleTextReveal}
            className={`px-3 py-1 text-[10px] font-display tracking-[0.2em] uppercase transition-colors border ${
              textRevealAnimation
                ? "border-foreground text-foreground"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {textRevealAnimation ? "On" : "Off"}
          </button>
        </div>
      </div>
    ),
    cards: (
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          {confirm === "bg_polygon" ? (
            <span className="flex items-center gap-1 px-3 py-1.5 text-xs font-display tracking-[0.2em] uppercase border border-foreground text-foreground">
              Polygon? <ConfirmButtons onYes={executeConfirm} onNo={cancelConfirm} />
            </span>
          ) : (
            <button
              onClick={() => bgType !== "polygon" ? askConfirm("bg_polygon") : undefined}
              className={`px-3 py-1.5 text-xs font-display tracking-[0.2em] uppercase transition-colors border ${
                bgType === "polygon"
                  ? "border-foreground text-foreground"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              Polygon
            </button>
          )}
          {confirm === "bg_video" ? (
            <span className="flex items-center gap-1 px-3 py-1.5 text-xs font-display tracking-[0.2em] uppercase border border-foreground text-foreground">
              Video? <ConfirmButtons onYes={executeConfirm} onNo={cancelConfirm} />
            </span>
          ) : (
            <button
              onClick={() => bgType !== "video" ? askConfirm("bg_video") : undefined}
              className={`px-3 py-1.5 text-xs font-display tracking-[0.2em] uppercase transition-colors border ${
                bgType === "video"
                  ? "border-foreground text-foreground"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              Video
            </button>
          )}
          {confirm === "bg_wallpaper" ? (
            <span className="flex items-center gap-1 px-3 py-1.5 text-xs font-display tracking-[0.2em] uppercase border border-foreground text-foreground">
              Wallpaper? <ConfirmButtons onYes={executeConfirm} onNo={cancelConfirm} />
            </span>
          ) : (
            <button
              onClick={() => bgType !== "wallpaper" ? askConfirm("bg_wallpaper") : undefined}
              className={`px-3 py-1.5 text-xs font-display tracking-[0.2em] uppercase transition-colors border ${
                bgType === "wallpaper"
                  ? "border-foreground text-foreground"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              Wallpaper
            </button>
          )}
        </div>

        {bgType === "wallpaper" && (
          <div className="space-y-2">
            <div className="flex items-center gap-3 mt-2">
              <span className="text-[10px] text-muted-foreground font-display tracking-widest uppercase shrink-0">Opacity</span>
              <input type="range" min="5" max="100" step="5" value={bgOpacity}
                onChange={(e) => setBgOpacity(parseInt(e.target.value, 10))}
                onMouseUp={() => update("card_bg_video_opacity", String(bgOpacity))}
                onTouchEnd={() => update("card_bg_video_opacity", String(bgOpacity))}
                className="flex-1 h-1 appearance-none bg-border rounded-full cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-foreground"
              />
              <span className="text-[10px] text-muted-foreground font-display w-8 text-right">{bgOpacity}%</span>
            </div>

            {/* Additional wallpapers — shown randomly on refresh / page load */}
            <div className="space-y-2 pt-3 border-t border-border/40">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground font-display tracking-widest uppercase">
                  Random rotation ({bgWallpapers.length})
                </span>
                {confirm === "upload_card_bg_wallpapers" ? (
                  <ConfirmButtons onYes={executeConfirm} onNo={cancelConfirm} />
                ) : (
                  <label className="flex items-center gap-1 px-2 py-1 border border-border text-muted-foreground hover:text-foreground hover:border-foreground transition-colors cursor-pointer text-[10px] font-display tracking-widest uppercase">
                    {uploading === "card_bg_wallpapers" ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                    Add
                    <input
                      ref={wallpaperMultiRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleFileSelect(f, "card_bg_wallpapers", "upload_card_bg_wallpapers");
                        if (wallpaperMultiRef.current) wallpaperMultiRef.current.value = "";
                      }}
                      disabled={!!uploading}
                    />
                  </label>
                )}
              </div>
              <p className="text-[10px] text-muted-foreground/60 font-display tracking-wider">
                On each page refresh, one wallpaper is chosen at random from the list (the main wallpaper above is included).
              </p>
              <div className="flex items-center justify-between gap-2 py-2 border-t border-border/40">
                <div className="flex flex-col">
                  <span className="text-[10px] text-muted-foreground font-display tracking-widest uppercase">
                    Auto rotate
                  </span>
                  <span className="text-[9px] text-muted-foreground/60 font-display tracking-wider">
                    Cycles wallpapers on a timer while the page is open.
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="number"
                    min={5}
                    step={1}
                    value={rotateInterval}
                    onChange={(e) => setRotateInterval(Math.max(5, parseInt(e.target.value || "60", 10) || 60))}
                    onBlur={handleSaveRotateInterval}
                    className="w-16 bg-transparent border border-border px-2 py-1 text-[10px] text-foreground focus:outline-none focus:border-foreground transition-colors"
                  />
                  <span className="text-[9px] text-muted-foreground/60 font-display">sec</span>
                  <button
                    onClick={handleToggleRotate}
                    className={`px-3 py-1 text-[10px] font-display tracking-[0.2em] uppercase transition-colors border ${
                      rotateOn
                        ? "border-foreground text-foreground"
                        : "border-border text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {rotateOn ? "On" : "Off"}
                  </button>
                </div>
              </div>
              {bgWallpapers.length > 0 && (() => {
                const totalW = bgWallpapers.reduce((s, w) => s + (Number(w.weight) || 0), 0);
                return (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {bgWallpapers.map((item, i) => {
                      const pct = totalW > 0
                        ? Math.round(((Number(item.weight) || 0) / totalW) * 100)
                        : Math.round(100 / bgWallpapers.length);
                      return (
                        <div key={i} className="flex flex-col gap-1">
                          <div className="relative group border border-border aspect-video overflow-hidden bg-muted/10">
                            <img src={item.url} alt={`Wallpaper ${i + 1}`} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-background/60">
                              {confirm === `remove_wallpaper_${i}` || confirm === `replace_wallpaper_${i}` ? (
                                <ConfirmButtons onYes={executeConfirm} onNo={cancelConfirm} />
                              ) : (
                                <div className="flex items-center gap-1">
                                  <label className="p-1.5 border border-border text-muted-foreground hover:text-foreground hover:border-foreground transition-colors cursor-pointer">
                                    {uploading === `replace_wallpaper_${i}` ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={(e) => {
                                        const f = e.target.files?.[0];
                                        if (f) handleFileSelect(f, `replace_wallpaper_${i}`, `replace_wallpaper_${i}`);
                                        e.currentTarget.value = "";
                                      }}
                                      disabled={!!uploading}
                                    />
                                  </label>
                                  <button
                                    onClick={() => askConfirm(`remove_wallpaper_${i}`)}
                                    className="p-1.5 border border-border text-muted-foreground hover:text-destructive hover:border-destructive transition-colors"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              )}
                            </div>
                            <span className="absolute bottom-0.5 right-1 text-[8px] text-muted-foreground/60 font-display">{pct}%</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              step={1}
                              value={item.weight}
                              onChange={(e) => handleUpdateWallpaperWeight(i, Math.max(0, parseInt(e.target.value || "0", 10)))}
                              className="w-full bg-transparent border border-border px-1.5 py-1 text-[9px] text-foreground placeholder:text-muted-foreground/30 focus:outline-none focus:border-foreground transition-colors"
                            />
                            <span className="text-[8px] text-muted-foreground/50 font-display">wt</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {bgType === "video" && (
          <div className="space-y-2">
            {bgVideo ? (
              <div className="relative group border border-border aspect-video overflow-hidden">
                <video src={bgVideo} className="w-full h-full object-cover" muted autoPlay loop playsInline />
                <div className="absolute inset-0 flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity bg-background/60">
                  {confirm === "upload_card_bg_video" ? (
                    <ConfirmButtons onYes={executeConfirm} onNo={cancelConfirm} />
                  ) : (
                    <label className="p-2 border border-border text-muted-foreground hover:text-foreground hover:border-foreground transition-colors cursor-pointer">
                      {uploading === "card_bg_video" ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                      <input
                        ref={videoRef}
                        type="file"
                        accept="video/mp4,video/webm"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleFileSelect(f, "card_bg_video", "upload_card_bg_video");
                          if (videoRef.current) videoRef.current.value = "";
                        }}
                        disabled={!!uploading}
                      />
                    </label>
                  )}
                  {confirm === "clear_card_bg_video" ? (
                    <ConfirmButtons onYes={executeConfirm} onNo={cancelConfirm} />
                  ) : (
                    <button
                      onClick={() => askConfirm("clear_card_bg_video")}
                      className="p-2 border border-border text-muted-foreground hover:text-destructive hover:border-destructive transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                {confirm === "upload_card_bg_video" ? (
                  <div className="flex items-center justify-center gap-2 border border-dashed border-foreground aspect-video text-foreground">
                    <span className="text-xs font-display tracking-[0.2em] uppercase">Upload?</span>
                    <ConfirmButtons onYes={executeConfirm} onNo={cancelConfirm} />
                  </div>
                ) : (
                  <label className="flex items-center justify-center gap-2 border border-dashed border-border aspect-video cursor-pointer text-muted-foreground hover:text-foreground hover:border-foreground transition-colors">
                    {uploading === "card_bg_video" ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                    <span className="text-xs font-display tracking-[0.2em] uppercase">Upload MP4 / WebM</span>
                    <input
                      ref={videoRef}
                      type="file"
                      accept="video/mp4,video/webm"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleFileSelect(f, "card_bg_video", "upload_card_bg_video");
                        if (videoRef.current) videoRef.current.value = "";
                      }}
                      disabled={!!uploading}
                    />
                  </label>
                )}
              </>
            )}
            <p className="text-[10px] text-muted-foreground/50 font-display tracking-wider">
              MP4 (H.264) or WebM recommended. Keep under 10 MB for fast loading.
            </p>
            <div className="flex items-center gap-3 mt-2">
              <span className="text-[10px] text-muted-foreground font-display tracking-widest uppercase shrink-0">Opacity</span>
              <input type="range" min="5" max="100" step="5" value={bgOpacity}
                onChange={(e) => setBgOpacity(parseInt(e.target.value, 10))}
                onMouseUp={() => update("card_bg_video_opacity", String(bgOpacity))}
                onTouchEnd={() => update("card_bg_video_opacity", String(bgOpacity))}
                className="flex-1 h-1 appearance-none bg-border rounded-full cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-foreground"
              />
              <span className="text-[10px] text-muted-foreground font-display w-8 text-right">{bgOpacity}%</span>
            </div>
          </div>
        )}
      </div>
    ),
    card_images: (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4 max-w-[320px]">
          <label htmlFor="card-spread-toggle" className="text-xs font-display uppercase">Three-card spread</label>
          <Switch id="card-spread-toggle" checked={spreadOn} disabled={savingSpread}
            onCheckedChange={async (checked) => {
              setSavingSpread(true);
              try {
                await update("card_spread_enabled", checked ? "on" : "off");
                setSpreadOn(checked);
                toast.success("Saved");
              } catch {
                toast.error("Could not save card mode");
              } finally { setSavingSpread(false); }
            }} />
        </div>
        <div className="grid grid-cols-2 gap-6 max-w-[320px]">
          <CardImageUpload
            label="Card front (default)"
            imageUrl={frontImage}
            defaultImage={null}
            uploading={uploading === "card_front_image"}
            inputRef={frontRef}
            onUpload={(f) => handleFileSelect(f, "card_front_image", "upload_card_front_image")}
            onClear={() => askConfirm("clear_card_front_image")}
            confirmAction={confirm}
            confirmKey="card_front_image"
            onConfirmYes={executeConfirm}
            onConfirmNo={cancelConfirm}
            pendingPreview={pendingFile?.key === "card_front_image" ? pendingPreviewUrl : null}
          />
          <CardImageUpload
            label="Card back"
            imageUrl={backImage}
            defaultImage={taroBackside}
            uploading={uploading === "card_back_image"}
            inputRef={backRef}
            onUpload={(f) => handleFileSelect(f, "card_back_image", "upload_card_back_image")}
            onClear={() => askConfirm("clear_card_back_image")}
            confirmAction={confirm}
            confirmKey="card_back_image"
            onConfirmYes={executeConfirm}
            onConfirmNo={cancelConfirm}
            pendingPreview={pendingFile?.key === "card_back_image" ? pendingPreviewUrl : null}
          />
        </div>

        {/* Multiple front images — cycle on each flip */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground font-display tracking-widest uppercase">
              Front images — rotate on flip ({frontImages.length})
            </span>
          </div>
          <p className="text-[10px] text-muted-foreground/60 font-display tracking-wider">
            Each time the card is flipped back to front, a different image is shown in sequence.
          </p>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={async (event) => {
              const { active, over } = event;
              if (!over || active.id === over.id) return;
              const oldIdx = parseInt(String(active.id).replace(/^front-/, ""), 10);
              const newIdx = parseInt(String(over.id).replace(/^front-/, ""), 10);
              if (isNaN(oldIdx) || isNaN(newIdx)) return;
              const updated = arrayMove(frontImages, oldIdx, newIdx);
              setFrontImages(updated);
              await update("card_front_images", JSON.stringify(updated));
            }}
          >
            <SortableContext items={frontImages.map((_, i) => `front-${i}`)} strategy={rectSortingStrategy}>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {frontImages.map((item, i) => (
              <SortableFrontCard key={`front-${i}`} id={`front-${i}`}>
                {({ attributes, listeners }) => (<>
                <div className={`relative group border border-border aspect-[2/3] overflow-hidden bg-muted/10 ${item.hidden ? "opacity-40" : ""}`}>
                  <img src={item.url} alt={`Front ${i + 1}`} className="w-full h-full object-cover pointer-events-none" />
                  {/* Drag handle (top-center) */}
                  <div
                    {...attributes}
                    {...listeners}
                    className="absolute top-1 left-1/2 -translate-x-1/2 z-20 p-1 bg-black/70 rounded cursor-grab active:cursor-grabbing touch-none opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Drag to reorder"
                  >
                    <Move size={12} className="text-white/80" />
                  </div>
                  {/* Reorder arrows — always visible on hover */}
                  <div className="absolute top-1 left-1 right-1 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleMoveFrontImage(i, -1)}
                      disabled={i === 0}
                      className="p-0.5 rounded bg-background/70 border border-border text-muted-foreground hover:text-foreground disabled:opacity-20 transition-colors"
                      title="Move left"
                    >
                      <ArrowLeft size={10} />
                    </button>
                    <button
                      onClick={() => handleMoveFrontImage(i, 1)}
                      disabled={i === frontImages.length - 1}
                      className="p-0.5 rounded bg-background/70 border border-border text-muted-foreground hover:text-foreground disabled:opacity-20 transition-colors"
                      title="Move right"
                    >
                      <ArrowRight size={10} />
                    </button>
                  </div>
                  {/* Action buttons */}
                  <div className="absolute inset-0 flex items-center justify-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity bg-background/60">
                    {confirm === `remove_front_${i}` ? (
                      <ConfirmButtons onYes={executeConfirm} onNo={cancelConfirm} />
                    ) : (
                      <>
                        <button
                          onClick={() => frontReplaceRefs.current[i]?.click()}
                          className="p-1.5 border border-border text-muted-foreground hover:text-foreground hover:border-foreground transition-colors"
                          title="Replace card"
                        >
                          {uploading === `front_replace_${i}` ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
                        </button>
                        <input
                          ref={(el) => { frontReplaceRefs.current[i] = el; }}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleReplaceFrontImage(i, f);
                            e.target.value = "";
                          }}
                        />
                        <button
                          onClick={() => handleToggleFrontHidden(i)}
                          className="p-1.5 border border-border text-muted-foreground hover:text-foreground hover:border-foreground transition-colors"
                          title={item.hidden ? "Show card" : "Hide card"}
                        >
                          {item.hidden ? <EyeOff size={12} className="text-destructive/80" /> : <Eye size={12} />}
                        </button>
                        <button
                          onClick={() => askConfirm(`remove_front_${i}`)}
                          className="p-1.5 border border-border text-muted-foreground hover:text-destructive hover:border-destructive transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={12} />
                        </button>
                      </>
                    )}
                  </div>
                  <span className="absolute bottom-0.5 right-1 text-[8px] text-muted-foreground/60 font-display">{i + 1}</span>
                </div>
                <input
                  type="text"
                  value={item.text || ""}
                  onChange={(e) => handleUpdateFrontImageText(i, e.target.value)}
                  placeholder="Text above card..."
                  className="w-full bg-transparent border border-border px-1.5 py-1 text-[9px] text-foreground placeholder:text-muted-foreground/30 focus:outline-none focus:border-foreground transition-colors"
                />
                </>)}
              </SortableFrontCard>
            ))}
            {/* Add new */}
            <div className="border border-dashed border-border aspect-[2/3] overflow-hidden">
              {confirm === "upload_card_front_multi" && pendingPreviewUrl ? (
                <div className="relative w-full h-full">
                  <img src={pendingPreviewUrl} alt="Preview" className="w-full h-full object-cover ring-2 ring-primary/50" />
                  <div className="absolute inset-0 flex items-center justify-center bg-background/60">
                    <ConfirmButtons onYes={executeConfirm} onNo={cancelConfirm} />
                  </div>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center w-full h-full cursor-pointer text-muted-foreground/40 hover:text-muted-foreground hover:border-foreground transition-colors">
                  {uploading === "card_front_images" ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                  <span className="text-[8px] font-display tracking-wider mt-1">ADD</span>
                  <input
                    ref={frontMultiRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileSelect(f, "card_front_multi", "upload_card_front_multi");
                      if (frontMultiRef.current) frontMultiRef.current.value = "";
                    }}
                    disabled={!!uploading}
                  />
                </label>
              )}
            </div>
          </div>
            </SortableContext>
          </DndContext>
        </div>

        {/* Multiple back images — random by weight on each flip */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground font-display tracking-widest uppercase">
              Back images — random on flip ({backImages.length})
            </span>
          </div>
          <p className="text-[10px] text-muted-foreground/60 font-display tracking-wider">
            Each flip to back picks a random image. The weight (%) controls how often each one appears.
          </p>
          {backImages.length > 0 && (() => {
            const total = backImages.reduce((s, b) => s + (Number(b.weight) || 0), 0);
            return (
              <p className="text-[10px] text-muted-foreground/40 font-display tracking-wider">
                Total weight: {total}{total === 0 ? " (all equal)" : ""}
              </p>
            );
          })()}
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {backImages.map((item, i) => {
              const total = backImages.reduce((s, b) => s + (Number(b.weight) || 0), 0);
              const pct = total > 0 ? Math.round(((Number(item.weight) || 0) / total) * 100) : Math.round(100 / backImages.length);
              return (
                <div key={i} className="flex flex-col gap-1">
                  <div className="relative group border border-border aspect-[2/3] overflow-hidden bg-muted/10">
                    <img src={item.url} alt={`Back ${i + 1}`} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-background/60">
                      {confirm === `remove_back_${i}` ? (
                        <ConfirmButtons onYes={executeConfirm} onNo={cancelConfirm} />
                      ) : (
                        <button
                          onClick={() => askConfirm(`remove_back_${i}`)}
                          className="p-1.5 border border-border text-muted-foreground hover:text-destructive hover:border-destructive transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                    <span className="absolute bottom-0.5 right-1 text-[8px] text-muted-foreground/60 font-display">{pct}%</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={item.weight}
                      onChange={(e) => handleUpdateBackImageWeight(i, Math.max(0, parseInt(e.target.value || "0", 10)))}
                      className="w-full bg-transparent border border-border px-1.5 py-1 text-[9px] text-foreground placeholder:text-muted-foreground/30 focus:outline-none focus:border-foreground transition-colors"
                    />
                    <span className="text-[8px] text-muted-foreground/50 font-display">wt</span>
                  </div>
                </div>
              );
            })}
            {/* Add new */}
            <div className="border border-dashed border-border aspect-[2/3] overflow-hidden">
              {confirm === "upload_card_back_multi" && pendingPreviewUrl ? (
                <div className="relative w-full h-full">
                  <img src={pendingPreviewUrl} alt="Preview" className="w-full h-full object-cover ring-2 ring-primary/50" />
                  <div className="absolute inset-0 flex items-center justify-center bg-background/60">
                    <ConfirmButtons onYes={executeConfirm} onNo={cancelConfirm} />
                  </div>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center w-full h-full cursor-pointer text-muted-foreground/40 hover:text-muted-foreground hover:border-foreground transition-colors">
                  {uploading === "card_back_images" ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                  <span className="text-[8px] font-display tracking-wider mt-1">ADD</span>
                  <input
                    ref={backMultiRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileSelect(f, "card_back_multi", "upload_card_back_multi");
                      if (backMultiRef.current) backMultiRef.current.value = "";
                    }}
                    disabled={!!uploading}
                  />
                </label>
              )}
            </div>
          </div>
        </div>
      </div>
    ),
  };

  return (
    <div className="space-y-6">
      <p className="text-xs text-muted-foreground font-display tracking-widest uppercase">
        Second Section — Card Area
      </p>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={sectionOrder} strategy={verticalListSortingStrategy}>
          {sectionOrder.map((key) => (
            <SortableSection
              key={key}
              id={key}
              label={sectionLabels[key]}
              collapsed={collapsedSections.has(key)}
              onToggle={() => toggleCollapse(key)}
            >
              {sectionContent[key]}
            </SortableSection>
          ))}
        </SortableContext>
      </DndContext>
    </div>
  );
};

function SortableSection({ id, label, collapsed, onToggle, children }: {
  id: string;
  label: string;
  collapsed: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className="mb-6">
      <div className="flex items-center gap-1">
        <button
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing text-muted-foreground/30 hover:text-muted-foreground transition-colors"
        >
          <Move size={10} />
        </button>
        <button
          onClick={onToggle}
          className="flex items-center gap-1.5 text-[9px] text-muted-foreground/50 font-display tracking-[0.3em] uppercase hover:text-muted-foreground transition-colors"
        >
          {collapsed ? <ChevronDown size={10} /> : <ChevronUp size={10} />}
          {label}
        </button>
      </div>
      {!collapsed && <div className="mt-2">{children}</div>}
    </div>
  );
}

function CardImageUpload({
  label,
  imageUrl,
  defaultImage,
  uploading,
  inputRef,
  onUpload,
  onClear,
  confirmAction,
  confirmKey,
  onConfirmYes,
  onConfirmNo,
  pendingPreview,
}: {
  label: string;
  imageUrl: string;
  defaultImage?: string | null;
  uploading: boolean;
  inputRef: React.RefObject<HTMLInputElement>;
  onUpload: (file: File) => void;
  onClear: () => void;
  confirmAction: string | null;
  confirmKey: string;
  onConfirmYes: () => void;
  onConfirmNo: () => void;
  pendingPreview?: string | null;
}) {
  const showUploadConfirm = confirmAction === `upload_${confirmKey}`;
  const showClearConfirm = confirmAction === `clear_${confirmKey}`;

  const displayImage = showUploadConfirm && pendingPreview ? pendingPreview : (imageUrl || defaultImage || "");

  return (
    <div className="space-y-2">
      <label className="text-xs text-muted-foreground font-display tracking-widest uppercase">
        {label}
      </label>
      <div className="relative group border border-border aspect-[2/3] overflow-hidden bg-muted/10">
        {displayImage ? (
          <img src={displayImage} alt={label} className={`w-full h-full object-cover ${showUploadConfirm && pendingPreview ? "ring-2 ring-primary/50" : ""}`} />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/30 text-xs font-display tracking-widest uppercase">
            Default
          </div>
        )}
        <div className="absolute inset-0 flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity bg-background/60">
          {showUploadConfirm ? (
            <ConfirmButtons onYes={onConfirmYes} onNo={onConfirmNo} />
          ) : (
            <label className="p-2 border border-border text-muted-foreground hover:text-foreground hover:border-foreground transition-colors cursor-pointer">
              {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onUpload(f);
                  if (inputRef.current) inputRef.current.value = "";
                }}
                disabled={uploading}
              />
            </label>
          )}
          {imageUrl && !showUploadConfirm && (
            showClearConfirm ? (
              <ConfirmButtons onYes={onConfirmYes} onNo={onConfirmNo} />
            ) : (
              <button
                onClick={onClear}
                className="p-2 border border-border text-muted-foreground hover:text-destructive hover:border-destructive transition-colors"
              >
                <Trash2 size={16} />
              </button>
            )
          )}
        </div>
        {showUploadConfirm && pendingPreview && (
          <div className="absolute bottom-1 left-1 right-1 text-center">
            <span className="text-[8px] font-display tracking-wider text-foreground bg-background/80 px-1.5 py-0.5 rounded">NEW IMAGE</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default Main2Section;

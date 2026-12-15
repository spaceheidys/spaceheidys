import Achievement from "@/components/Achievement";
import { useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { useSectionContent } from "@/hooks/useSectionContent";
import { Button } from "@/components/ui/button";
import TaroGrid from "@/components/TaroGrid";
import { ScreenAudio } from "@/pages/IndexPage/CubeSection";

/** Full-screen TARO page opened from the completed three-card spread. */
export default function TaroScreen({ onClose }: { onClose: () => void }) {
  const { get } = useSectionContent();
  const [muted, setMuted] = useState(false);
  const bg = get("taro_bg");
  const isVideo = /\.(mp4|webm|mov|ogg)(\?|$)/i.test(bg);
  const audioUrl = get("taro_bg_audio_on") === "1" ? get("taro_bg_audio_url") : "";
  return createPortal(
    <motion.div className="fixed inset-0 z-[300] bg-background overflow-hidden overscroll-none" aria-label="TARO screen" data-map-location="TARO"
      initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ duration: 0.6, ease: [0.65, 0, 0.35, 1] }}>
      {bg && (isVideo
        ? <video src={bg} autoPlay loop muted playsInline className="absolute inset-0 w-full h-full object-cover" />
        : <img src={bg} alt="TARO background" className="absolute inset-0 w-full h-full object-cover" />)}
      <Achievement zone="taro" active />
      <TaroGrid get={get} />
      <Button variant="ghost" aria-label="Back from TARO" onClick={onClose}
        className="absolute left-[max(4px,env(safe-area-inset-left))] md:left-8 top-1/2 -translate-y-1/2 z-10 h-11 min-w-11 px-2 flex items-center gap-2 text-foreground/60 hover:bg-background hover:text-foreground transition-colors font-display text-[10px] tracking-[0.3em] uppercase">
        <ArrowLeft size={18} strokeWidth={1} /><span className="hidden md:inline">Back</span>
      </Button>
      {audioUrl && <ScreenAudio url={audioUrl} volume={60} muted={muted} onMutedChange={setMuted} />}
    </motion.div>,
    document.body,
  );
}

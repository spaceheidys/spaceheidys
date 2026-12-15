import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, Volume2, VolumeX } from "lucide-react";
import { useSoundContext } from "@/contexts/SoundContext";
import type { NavButton } from "@/hooks/useNavButtons";
import { isMapNavButton } from "@/lib/siteMap";
import { useSectionContent } from "@/hooks/useSectionContent";
import { NAV_FONT_SIZE_KEY, NAV_JP_FONT_SIZE_KEY, navFontSize, navJapaneseFontSize } from "@/lib/navTypography";

interface MobileNavProps {
  onSecretDoor: () => void;
  onShop: () => void;
  navButtons: NavButton[];
  actionMap: Record<string, () => void>;
  bgOptions: string[];
  bgImage: string;
  onBgChange: (bg: string) => void;
  siteMusicEnabled?: boolean;
  bellSoundUrl?: string;
  bellSoundMuted?: boolean;
}

const MobileNav = ({
  onSecretDoor,
  onShop,
  navButtons,
  actionMap,
  bgOptions,
  bgImage,
  onBgChange,
  siteMusicEnabled = true,
  bellSoundUrl,
  bellSoundMuted = false,
}: MobileNavProps) => {
  const [open, setOpen] = useState(false);
  const { muted, toggleMute } = useSoundContext();
  const { get } = useSectionContent();
  const fontSize = navFontSize(get(NAV_FONT_SIZE_KEY)) + 4;
  const jpSize = navJapaneseFontSize(get(NAV_JP_FONT_SIZE_KEY), navFontSize(get(NAV_FONT_SIZE_KEY))) + 4;

  const handleClick = (action: () => void) => {
    if (!muted && siteMusicEnabled && !bellSoundMuted) {
      new Audio(bellSoundUrl || "/audio/bell-sounds.mp3").play().catch(() => {});
    }
    action();
    setOpen(false);
  };

  const visibleButtons = navButtons.filter(b => b.is_visible);

  return (
    <div className="md:hidden">
      <button
        onClick={() => setOpen((p) => !p)}
        className="text-foreground/70 hover:text-foreground transition-colors"
        aria-label="Toggle menu"
      >
        {open ? <X size={22} /> : <Menu size={22} />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[150] bg-background flex flex-col items-center justify-center gap-5 overflow-y-auto scrollbar-hide py-16 px-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <button
              onClick={() => setOpen(false)}
              className="absolute top-5 right-5 text-foreground/70 hover:text-foreground"
              aria-label="Close menu"
            >
              <X size={24} />
            </button>

            {visibleButtons.map((btn) => (
              <button
                key={btn.id}
                onClick={() => {
                  if (isMapNavButton(btn)) { actionMap[btn.key]?.(); setOpen(false); }
                  else handleClick(actionMap[btn.key] || (() => {}));
                }}
                className="max-w-full break-words text-center uppercase text-foreground/70 hover:text-foreground transition-colors font-display"
              >
                <span style={{ fontSize: jpSize }}>{btn.label_jp}</span>
                <span style={{ fontSize }}> / {btn.label}</span>
              </button>
            ))}

            <div className="w-12 h-[1px] bg-foreground/10 my-1" />

            <button
              onClick={() => handleClick(onSecretDoor)}
              className="text-sm tracking-[0.2em] uppercase text-foreground/70 hover:text-foreground transition-colors font-display"
            >
              Secret Door
            </button>
            <button
              onClick={() => handleClick(onShop)}
              className="text-sm tracking-[0.2em] uppercase text-foreground/70 hover:text-foreground transition-colors font-display"
            >
              Shop
            </button>

            {/* Mute */}
            <div className="flex items-center gap-3 mt-4">
              {siteMusicEnabled && (
                <button
                  className="ml-2 text-foreground/60 hover:text-foreground transition-colors"
                  onClick={toggleMute}
                  aria-label={muted ? "Unmute" : "Mute"}
                >
                  {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default MobileNav;

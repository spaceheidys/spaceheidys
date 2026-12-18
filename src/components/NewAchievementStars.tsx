import { useEffect, useState } from "react";
import { ACHIEVEMENTS_NEW, readNewAchievements } from "@/lib/achievements";
import { toggleSiteMap } from "@/lib/siteMap";

/** One ✦ per achievement opened since the visitor last looked at the ACHIEVEMENTS tab. Clicking a star opens the MAP. */
export default function NewAchievementStars() {
  const [fresh, setFresh] = useState(readNewAchievements);
  useEffect(() => {
    const update = () => setFresh(readNewAchievements());
    window.addEventListener(ACHIEVEMENTS_NEW, update);
    return () => window.removeEventListener(ACHIEVEMENTS_NEW, update);
  }, []);
  if (!fresh.length) return null;
  return (
    <button
      type="button"
      data-new-achievements={fresh.length}
      aria-label={`${fresh.length} new achievements — open the site map`}
      title="Open the site map"
      onClick={(event) => {
        event.stopPropagation();
        event.preventDefault();
        toggleSiteMap();
      }}
      className="ml-3 inline-flex cursor-pointer gap-1 text-foreground transition-colors duration-300 hover:text-muted-foreground"
    >
      {fresh.map(id => <span key={id} aria-hidden="true">✦</span>)}
    </button>
  );
}

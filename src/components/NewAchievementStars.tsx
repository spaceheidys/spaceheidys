import { useEffect, useState } from "react";
import { ACHIEVEMENTS_NEW, readNewAchievements } from "@/lib/achievements";

/** One ✦ per achievement opened since the visitor last looked at the ACHIEVEMENTS tab. */
export default function NewAchievementStars() {
  const [fresh, setFresh] = useState(readNewAchievements);
  useEffect(() => {
    const update = () => setFresh(readNewAchievements());
    window.addEventListener(ACHIEVEMENTS_NEW, update);
    return () => window.removeEventListener(ACHIEVEMENTS_NEW, update);
  }, []);
  if (!fresh.length) return null;
  return <span data-new-achievements={fresh.length} aria-label={`${fresh.length} new achievements`} className="ml-3 inline-flex gap-1 text-xs text-foreground sm:text-sm">
    {fresh.map(id => <span key={id} aria-hidden="true" >✦</span>)}
  </span>;
}

import { useEffect } from "react";
import AchievementToast from "@/components/AchievementToast";
import { useSectionContent } from "@/hooks/useSectionContent";
import { unlockAchievement, zoneById, zoneEnabled } from "@/lib/achievements";

/** Shows the CMS-configured achievement for a site sector while it is active. */
const Achievement = ({ zone, active }: { zone: string; active: boolean }) => {
  const { get, loading } = useSectionContent();
  const z = zoneById(zone);
  useEffect(() => {
    if (!loading) unlockAchievement(zone, active, get);
  }, [zone, active, loading, get]);
  if (loading || !z || !zoneEnabled(z, get)) return null;
  const p = z.prefix;
  return (
    <AchievementToast
      active={active}
      label={get(`${p}_label`) || z.label}
      title={get(`${p}_title`) || z.title}
      image={get(`${p}_image`) || undefined}
      seconds={Number(get(`${p}_seconds`)) || 4}
    />
  );
};
export default Achievement;

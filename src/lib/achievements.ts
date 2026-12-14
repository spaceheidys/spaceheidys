export interface AchievementZone { id: string; name: string; prefix: string; defaultOn: boolean; label: string; title: string }

/** Site sectors that can show an achievement banner when a visitor enters them. */
export const ACHIEVEMENT_ZONES: AchievementZone[] = [
  { id: "lvlup", name: "LVLUP — main", prefix: "lvlup_ach", defaultOn: true, label: "MEMORY UNLOCKED", title: "THE LISTENER" },
  { id: "lvlup_s1", name: "LVLUP — Screen 1 (top-right arrow)", prefix: "ach_lvlup_s1", defaultOn: false, label: "MEMORY UNLOCKED", title: "" },
  { id: "lvlup_s2", name: "LVLUP — Screen 2 (bottom-right arrow)", prefix: "ach_lvlup_s2", defaultOn: false, label: "MEMORY UNLOCKED", title: "" },
  { id: "taro", name: "TARO — 9 squares", prefix: "ach_taro", defaultOn: false, label: "MEMORY UNLOCKED", title: "" },
  { id: "taro_hidden", name: "TARO — hidden screen", prefix: "ach_taro_hidden", defaultOn: false, label: "MEMORY UNLOCKED", title: "" },
  { id: "new_screen", name: "Main page — right arrow screen", prefix: "ach_new_screen", defaultOn: false, label: "MEMORY UNLOCKED", title: "" },
];

export const zoneById = (id: string) => ACHIEVEMENT_ZONES.find((z) => z.id === id);
export const zoneEnabled = (z: AchievementZone, get: (k: string) => string) => {
  const v = get(`${z.prefix}_enabled`);
  return v ? v === "true" : z.defaultOn;
};

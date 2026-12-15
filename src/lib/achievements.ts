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

export const ACHIEVEMENTS_UPDATED = "site-achievements-updated";
const DISCOVERIES_KEY = "site-achievements-unlocked";

export function readAchievements(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(DISCOVERIES_KEY) || "[]");
    return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === "string" && !!zoneById(id)))] : [];
  } catch { return []; }
}

/** Only active, enabled sector banners may record a discovery. */
export function unlockAchievement(id: string, active: boolean, get: (key: string) => string): boolean {
  const zone = zoneById(id);
  if (!active || !zone || !zoneEnabled(zone, get)) return false;
  const unlocked = readAchievements();
  if (unlocked.includes(id)) return false;
  unlocked.push(id);
  try { localStorage.setItem(DISCOVERIES_KEY, JSON.stringify(unlocked)); } catch { /* Storage may be unavailable. */ }
  window.dispatchEvent(new CustomEvent(ACHIEVEMENTS_UPDATED, { detail: unlocked }));
  return true;
}

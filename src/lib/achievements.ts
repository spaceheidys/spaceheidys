export interface AchievementZone { id: string; name: string; prefix: string; defaultOn: boolean; label: string; title: string; sector: string; parent?: string }

/** Site sectors that can show an achievement banner when a visitor enters them. */
export const ACHIEVEMENT_ZONES: AchievementZone[] = [
  { id: "lvlup", name: "LVLUP — main", prefix: "lvlup_ach", defaultOn: true, label: "MEMORY UNLOCKED", title: "THE LISTENER", sector: "CUBE" },
  { id: "lvlup_s1", name: "LVLUP — Screen 1 (top-right arrow)", prefix: "ach_lvlup_s1", defaultOn: false, label: "MEMORY UNLOCKED", title: "", sector: "CUBE", parent: "lvlup" },
  { id: "lvlup_s2", name: "LVLUP — Screen 2 (bottom-right arrow)", prefix: "ach_lvlup_s2", defaultOn: false, label: "MEMORY UNLOCKED", title: "", sector: "CUBE", parent: "lvlup" },
  { id: "taro", name: "TARO — 9 squares", prefix: "ach_taro", defaultOn: false, label: "MEMORY UNLOCKED", title: "", sector: "PORTFOLIO" },
  { id: "taro_hidden", name: "TARO — hidden screen", prefix: "ach_taro_hidden", defaultOn: false, label: "MEMORY UNLOCKED", title: "", sector: "PORTFOLIO", parent: "taro" },
  { id: "new_screen", name: "Main page — right arrow screen", prefix: "ach_new_screen", defaultOn: false, label: "MEMORY UNLOCKED", title: "", sector: "MAIN" },
];

export const zoneById = (id: string) => ACHIEVEMENT_ZONES.find((z) => z.id === id);
export const zoneEnabled = (z: AchievementZone, get: (k: string) => string) => {
  const v = get(`${z.prefix}_enabled`);
  return v ? v === "true" : z.defaultOn;
};

export interface AchievementNode { zone: AchievementZone; children: AchievementNode[] }
export interface AchievementBranch { sector: string; nodes: AchievementNode[] }

/** Groups the given (enabled) zones into one branch per sector; a zone whose parent is absent hangs from the nearest present ancestor, or from the sector itself. */
export function achievementTree(zones: AchievementZone[]): AchievementBranch[] {
  const nodes = new Map(zones.map(zone => [zone.id, { zone, children: [] } as AchievementNode]));
  const branches: AchievementBranch[] = [];
  for (const node of nodes.values()) {
    let parent = node.zone.parent;
    while (parent && !nodes.has(parent)) parent = zoneById(parent)?.parent;
    if (parent) { nodes.get(parent)!.children.push(node); continue; }
    let branch = branches.find(item => item.sector === node.zone.sector);
    if (!branch) branches.push(branch = { sector: node.zone.sector, nodes: [] });
    branch.nodes.push(node);
  }
  return branches;
}

export const ACHIEVEMENTS_UPDATED = "site-achievements-updated";
const DISCOVERIES_KEY = "site-achievements-unlocked";

export function readAchievements(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(DISCOVERIES_KEY) || "[]");
    return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === "string" && !!zoneById(id)))] : [];
  } catch { return []; }
}

export const ACHIEVEMENTS_NEW = "site-achievements-new-updated";
const NEW_KEY = "site-achievements-new";

/** Discoveries the visitor has not yet looked at in the ACHIEVEMENTS tab. */
export function readNewAchievements(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(NEW_KEY) || "[]");
    const unlocked = readAchievements();
    return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === "string" && unlocked.includes(id)))] : [];
  } catch { return []; }
}
export const announceNewAchievements = () => window.dispatchEvent(new Event(ACHIEVEMENTS_NEW));
/** Opening the ACHIEVEMENTS tab marks every discovery as seen. */
export function clearNewAchievements() {
  try { localStorage.removeItem(NEW_KEY); } catch { /* Storage may be unavailable. */ }
  announceNewAchievements();
}

/** Only active, enabled sector banners may record a discovery. */
export function unlockAchievement(id: string, active: boolean, get: (key: string) => string): boolean {
  const zone = zoneById(id);
  if (!active || !zone || !zoneEnabled(zone, get)) return false;
  const unlocked = readAchievements();
  if (unlocked.includes(id)) return false;
  unlocked.push(id);
  try {
    localStorage.setItem(DISCOVERIES_KEY, JSON.stringify(unlocked));
    localStorage.setItem(NEW_KEY, JSON.stringify([...readNewAchievements(), id]));
  } catch { /* Storage may be unavailable. */ }
  window.dispatchEvent(new CustomEvent(ACHIEVEMENTS_UPDATED, { detail: unlocked }));
  return true;
}

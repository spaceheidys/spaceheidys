export const SITE_MAP_TOGGLE = "site-map-toggle";
export const SITE_MAP_NAVIGATE = "site-map-navigate";
export const SITE_MAP_QUERY = "site-map-query";
export const SITE_MAP_STATE = "site-map-state";
export const SITE_MAP_VISIBILITY = "site-map-visibility";
export const SITE_MAP_VISITED = "site-map-visited";
export const SITE_MAP_INFO_CLOSE = "site-map-info-close";
export type MapDenialSequence = { room: string; clicks: number };

export function nextMapDenial(previous: MapDenialSequence | null, room: string) {
  const clicks = previous?.room === room ? Math.min(previous.clicks + 1, 4) : 1;
  return { room, clicks, effect: clicks >= 4 ? "close" as const : clicks === 3 ? "glitch" as const : "denied" as const };
}
const VISITS_KEY = "site-map-visited-rooms";
const NAV_DISCOVERY_KEY = "site-map-footer-reached";

export function readMapNavDiscovery(): boolean {
  try { return sessionStorage.getItem(NAV_DISCOVERY_KEY) === "true"; } catch { return false; }
}

export function recordMapNavDiscovery() {
  try { sessionStorage.setItem(NAV_DISCOVERY_KEY, "true"); } catch { /* Storage can be unavailable. */ }
}

export function isPublicNavButtonVisible(button: { key: string; label: string; is_visible: boolean }, mapDiscovered: boolean) {
  return button.is_visible && (!isMapNavButton(button) || mapDiscovered);
}

export type MapDestination = "home" | "about" | "portfolio" | "cube" | "gallery" | "contacts" | "skills" | "projects" | "portfolio-gallery" | "taro" | "radio" | "gnome" | "scratch" | "secret-door" | "shop" | "wallpapers";

export function isMapNavButton(button: { key: string; label: string }) {
  return /^(map|site[_ -]?map|sitemap)$/i.test(button.key.trim()) || button.label.trim().toUpperCase() === "MAP";
}

export function mapKeyAction(event: Pick<KeyboardEvent, "key" | "repeat" | "ctrlKey" | "metaKey" | "altKey">, editing: boolean, open: boolean) {
  if (open && event.key === "Escape") return "close";
  if (!editing && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === "m") return "toggle";
  return null;
}

export function canEnterMapNode(id: string, taroReady: boolean) {
  return id !== "unknown-1" && id !== "unknown-2" && (id !== "taro" || taroReady);
}

export function canFastTravel(id: string, visited: readonly string[], taroReady: boolean) {
  return visited.includes(id) && canEnterMapNode(id, taroReady);
}

export function canInspectMapRoom(id: string, visited: readonly string[], taroReady: boolean) {
  return canFastTravel(id, visited, taroReady);
}

export function mapEmailLink(value: string) {
  const address = value.trim().replace(/^mailto:/i, "");
  if (!/^[^\s<>?&]+@[^\s<>?&]+\.[^\s<>?&]+$/.test(address)) return null;
  return `mailto:${address}`;
}

export function readMapVisits(): string[] {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(VISITS_KEY) || "[]");
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : [];
  } catch { return []; }
}

export function recordMapVisit(id: MapDestination) {
  const visited = readMapVisits();
  if (visited.includes(id)) return;
  visited.push(id);
  try { sessionStorage.setItem(VISITS_KEY, JSON.stringify(visited)); } catch { /* Storage can be unavailable. */ }
  window.dispatchEvent(new CustomEvent(SITE_MAP_VISITED, { detail: id }));
}

export function mapRoomFromLocation(location: string): MapDestination | null {
  const rooms: Record<string, MapDestination> = {
    HOME: "home", ABOUT: "about", PORTFOLIO: "portfolio", CUBE: "cube", GALLERY: "gallery",
    CONTACTS: "contacts", TARO: "taro", "RADIO ROOM": "radio", "GNOME & CAT": "gnome", "SCRATCH ART": "scratch",
  };
  return rooms[location] ?? null;
}

export function toggleSiteMap() {
  window.dispatchEvent(new Event(SITE_MAP_TOGGLE));
}

export function navigateFromMap(destination: MapDestination) {
  window.dispatchEvent(new CustomEvent(SITE_MAP_NAVIGATE, { detail: destination }));
}
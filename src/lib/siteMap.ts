export const SITE_MAP_TOGGLE = "site-map-toggle";
export const SITE_MAP_NAVIGATE = "site-map-navigate";
export const SITE_MAP_QUERY = "site-map-query";
export const SITE_MAP_STATE = "site-map-state";
export const SITE_MAP_VISIBILITY = "site-map-visibility";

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

export function toggleSiteMap() {
  window.dispatchEvent(new Event(SITE_MAP_TOGGLE));
}

export function navigateFromMap(destination: MapDestination) {
  window.dispatchEvent(new CustomEvent(SITE_MAP_NAVIGATE, { detail: destination }));
}
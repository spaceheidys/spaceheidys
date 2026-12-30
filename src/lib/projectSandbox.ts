/**
 * Projects run in a sandboxed frame without same-origin access, so browser storage is not available to them.
 * The page gets an in-memory replacement and reports changes; the site keeps them per project in IndexedDB.
 */
export type ProjectSave = Record<string, string>;
export const PROJECT_SAVE_MESSAGE = "projects-v2-save";
export const PROJECT_SAVE_LIMIT = 5_000_000;
export const PROJECT_SANDBOX =
  "allow-scripts allow-forms allow-modals allow-downloads allow-pointer-lock allow-popups allow-popups-to-escape-sandbox";

const saveSize = (data: ProjectSave) => Object.entries(data).reduce((sum, [key, value]) => sum + key.length + value.length, 0);

export function readSaveMessage(value: unknown): ProjectSave | null {
  if (!value || typeof value !== "object" || (value as any).type !== PROJECT_SAVE_MESSAGE) return null;
  const data = (value as any).data;
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  if (!Object.values(data).every((item) => typeof item === "string")) return null;
  return saveSize(data) <= PROJECT_SAVE_LIMIT ? { ...data } : null;
}

// Kept as plain text: a compiled function could lose its own helpers once the site is minified.
const BRIDGE = String.raw`(function (initial, type, limit) {
  function make(start, changed) {
    var map = new Map(Object.entries(start));
    var api = {
      getItem: function (key) { key = String(key); return map.has(key) ? map.get(key) : null; },
      setItem: function (key, value) {
        key = String(key); value = String(value);
        var size = key.length + value.length;
        map.forEach(function (v, k) { if (k !== key) size += k.length + v.length; });
        if (size > limit) throw new DOMException("Storage is full", "QuotaExceededError");
        map.set(key, value); changed();
      },
      removeItem: function (key) { map.delete(String(key)); changed(); },
      clear: function () { map.clear(); changed(); },
      key: function (index) { var keys = Array.from(map.keys()); return index < keys.length ? keys[index] : null; }
    };
    return { map: map, area: new Proxy(api, {
      get: function (_t, key) { return key === "length" ? map.size : key in api ? api[key] : map.get(key); },
      set: function (_t, key, value) { api.setItem(key, value); return true; },
      deleteProperty: function (_t, key) { api.removeItem(key); return true; },
      has: function (_t, key) { return map.has(key) || key in api; },
      ownKeys: function () { return Array.from(map.keys()); },
      getOwnPropertyDescriptor: function (_t, key) {
        return map.has(key) ? { value: map.get(key), enumerable: true, configurable: true, writable: true } : undefined;
      }
    }) };
  }
  var timer;
  var local = make(initial, function () { clearTimeout(timer); timer = setTimeout(send, 250); });
  function send() { timer = undefined; parent.postMessage({ type: type, data: Object.fromEntries(local.map) }, "*"); }
  addEventListener("pagehide", function () { if (timer !== undefined) send(); });
  Object.defineProperty(window, "localStorage", { configurable: true, value: local.area });
  Object.defineProperty(window, "sessionStorage", { configurable: true, value: make({}, function () {}).area });
  // Inside srcdoc "#section" links resolve against the site address, so keep them on the page.
  addEventListener("click", function (event) {
    var link = event.target && event.target.closest && event.target.closest("a[href^='#']");
    if (!link || event.defaultPrevented) return;
    event.preventDefault();
    location.hash = link.getAttribute("href") || "";
  });
})`;

export function buildProjectDocument(html: string, saved: ProjectSave) {
  const safe = JSON.stringify(saved).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  const code = `<script>${BRIDGE}(${safe},${JSON.stringify(PROJECT_SAVE_MESSAGE)},${PROJECT_SAVE_LIMIT})</script>`;
  const head = html.match(/<head(?:\s[^>]*)?>/i) || html.match(/<html(?:\s[^>]*)?>/i) || html.match(/^\s*<!doctype[^>]*>/i);
  if (!head) return `<!doctype html>${code}${html}`;
  const at = head.index! + head[0].length;
  return html.slice(0, at) + code + html.slice(at);
}

function openSaves(): Promise<IDBDatabase> {
  return new Promise((done, fail) => {
    const request = indexedDB.open("projects-v2-saves", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("saves");
    request.onsuccess = () => done(request.result);
    request.onerror = () => fail(request.error);
  });
}

/** Saves are a convenience: when the browser refuses storage the project still opens. */
export async function loadProjectSave(id: string): Promise<ProjectSave> {
  try {
    const db = await openSaves();
    return await new Promise((done) => {
      const request = db.transaction("saves").objectStore("saves").get(id);
      request.onsuccess = () => { db.close(); done(request.result || {}); };
      request.onerror = () => { db.close(); done({}); };
    });
  } catch { return {}; }
}

export async function storeProjectSave(id: string, data: ProjectSave) {
  try {
    const db = await openSaves();
    const tx = db.transaction("saves", "readwrite");
    tx.objectStore("saves").put(data, id);
    tx.oncomplete = tx.onerror = tx.onabort = () => db.close();
  } catch { /* private mode or full disk: play on without saving */ }
}

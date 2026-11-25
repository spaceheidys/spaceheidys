export interface MusicTrack {
  id: string;
  name: string;
  url: string;
  category: string;
}

export interface MusicLibrary {
  categories: string[];
  tracks: MusicTrack[];
}

export const MUSIC_LIBRARY_KEY = "site_audio_library";
export const SOUND_SLOTS = [
  { key: "audio_main_music", label: "Main Music", defaultPath: "/audio/main_buddhist.mp3", muteKey: "audio_main_music_muted", category: "Main" },
  { key: "audio_bell_sound", label: "Bell Sound", defaultPath: "/audio/bell-sounds.mp3", muteKey: "audio_bell_sound_muted", category: "Sound Effects" },
  { key: "audio_flipcard_sound", label: "Flip Card Sound", defaultPath: "/audio/flipcard_sound.mp3", muteKey: "audio_flipcard_sound_muted", category: "Sound Effects" },
  { key: "audio_secret_door", label: "Secret Door Music", defaultPath: "/audio/Cyberpunk_secret_door.mp3", muteKey: "audio_secret_door_muted", category: "Secret Door" },
];

export function readMusicLibrary(value: string, get: (key: string) => string): MusicLibrary {
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed.categories) && parsed.categories.every((c: unknown) => typeof c === "string") &&
      Array.isArray(parsed.tracks) && parsed.tracks.every((t: MusicTrack) => t && [t.id, t.name, t.url, t.category].every(v => typeof v === "string"))) return parsed;
  } catch { /* Existing sound settings remain the fallback. */ }
  return {
    categories: ["Main", "Sound Effects", "Secret Door"],
    tracks: SOUND_SLOTS.map(slot => ({ id: slot.key, name: slot.label, url: get(slot.key) || slot.defaultPath, category: slot.category })),
  };
}

export function addMusicTrack(library: MusicLibrary, track: Omit<MusicTrack, "category">): MusicLibrary {
  return { ...library, tracks: [...library.tracks, { ...track, category: "" }] };
}

export function moveMusicTrack(library: MusicLibrary, id: string, category: string): MusicLibrary {
  if (category && !library.categories.includes(category)) return library;
  return { ...library, tracks: library.tracks.map(t => t.id === id ? { ...t, category } : t) };
}

export function replaceMusicTrack(library: MusicLibrary, id: string, name: string, url: string): MusicLibrary {
  return { ...library, tracks: library.tracks.map(t => t.id === id ? { ...t, name, url } : t) };
}
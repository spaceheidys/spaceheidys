import { useState, useRef, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Play, Square, Upload, Loader2, Check, X, Volume2, VolumeX, Plus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MUSIC_LIBRARY_KEY, SOUND_SLOTS, readMusicLibrary, addMusicTrack, moveMusicTrack, replaceMusicTrack, type MusicLibrary, type MusicTrack } from "@/lib/siteMusicLibrary";

interface Props {
  getContent: (key: string) => string;
  updateContent: (key: string, value: string) => Promise<void>;
  siteMusicOn: boolean;
  onToggleMusic: () => void;
  confirmingToggle: boolean;
  onConfirmToggle: () => void;
  onCancelToggle: () => void;
}

const SoundConfigSection = ({ getContent, updateContent, siteMusicOn, onToggleMusic, confirmingToggle, onConfirmToggle, onCancelToggle }: Props) => {
  const [library, setLibrary] = useState(() => readMusicLibrary(getContent(MUSIC_LIBRARY_KEY), getContent));
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const targetRef = useRef<string | null>(null);
  const [pending, setPending] = useState<{ id: string | null; file: File } | null>(null);
  const [busy, setBusy] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  useEffect(() => () => { audioRef.current?.pause(); }, []);
  const storedLibrary = getContent(MUSIC_LIBRARY_KEY);
  const legacyUrls = SOUND_SLOTS.map(slot => getContent(slot.key)).join("\n");
  useEffect(() => {
    setLibrary(readMusicLibrary(storedLibrary, getContent));
    // The parent loads saved content asynchronously after mounting.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storedLibrary, legacyUrls]);

  const saveLibrary = async (next: MusicLibrary) => {
    const { error } = await supabase.from("section_content").upsert({ key: MUSIC_LIBRARY_KEY, content: JSON.stringify(next), updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) throw error;
    await updateContent(MUSIC_LIBRARY_KEY, JSON.stringify(next));
    setLibrary(next);
  };

  // Check writes before allowing UI state to report success.
  const saveSetting = async (key: string, content: string) => {
    const { error } = await supabase.from("section_content").upsert({ key, content, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) throw error;
    await updateContent(key, content);
  };

  const perform = async (action: () => Promise<void>) => {
    setBusy(true);
    try { await action(); }
    catch { toast.error("Could not save music changes"); }
    finally { setBusy(false); }
  };

  const preview = async (track: MusicTrack) => {
    audioRef.current?.pause();
    if (playingId === track.id) { setPlayingId(null); return; }
    const audio = new Audio(track.url);
    audioRef.current = audio;
    audio.onended = () => setPlayingId(null);
    audio.onerror = () => { setPlayingId(null); toast.error("Unable to play this track"); };
    setPlayingId(track.id);
    try { await audio.play(); } catch { setPlayingId(null); toast.error("Unable to play this track"); }
  };

  const upload = () => perform(async () => {
    if (!pending) return;
    const { file, id } = pending;
    const path = `audio/${crypto.randomUUID()}.${file.name.split(".").pop()}`;
    const { error } = await supabase.storage.from("portfolio-images").upload(path, file);
    if (error) throw error;
    const { data } = supabase.storage.from("portfolio-images").getPublicUrl(path);
    const previous = library.tracks.find(t => t.id === id);
    const next = id ? replaceMusicTrack(library, id, file.name, data.publicUrl) : addMusicTrack(library, { id: crypto.randomUUID(), name: file.name, url: data.publicUrl });
    await saveLibrary(next);
    // Replacing an assigned track also replaces the active sound, without changing its mute state.
    if (previous) {
      for (const slot of SOUND_SLOTS) {
        if ((getContent(slot.key) || slot.defaultPath) === previous.url) await saveSetting(slot.key, data.publicUrl);
      }
    }
    audioRef.current?.pause();
    setPlayingId(null);
    setPending(null);
    toast.success(id ? "Track replaced" : "Track added");
  });

  const iconButton = "h-8 w-8 shrink-0";
  const selectClass = "h-8 min-w-0 rounded border border-input bg-background px-2 text-xs text-foreground";

  const renderTrack = (track: MusicTrack) => {
    const activeSlots = SOUND_SLOTS.filter(slot => (getContent(slot.key) || slot.defaultPath) === track.url);
    return <div key={track.id} className="flex flex-wrap items-center gap-2 border-b border-border/50 py-2 last:border-0">
      <Button variant="ghost" size="icon" className={iconButton} aria-label={`${playingId === track.id ? "Stop" : "Play"} ${track.name}`} title={playingId === track.id ? "Stop" : "Play"} onClick={() => preview(track)}>{playingId === track.id ? <Square /> : <Play />}</Button>
      <div className="min-w-0 flex-1 basis-32">
        <p className="break-words text-xs font-display">{track.name}</p>
        {activeSlots.length > 0 && <p className="text-[10px] text-muted-foreground">{activeSlots.map(s => s.label).join(" · ")}</p>}
      </div>
      <select aria-label={`Category for ${track.name}`} className={`${selectClass} w-36`} value={track.category} disabled={busy} onChange={e => { const category = e.target.value; void perform(async () => { await saveLibrary(moveMusicTrack(library, track.id, category)); }); }}>
        <option value="">Unassigned</option>{library.categories.map(c => <option key={c} value={c}>{c}</option>)}
      </select>
      <select aria-label={`Use ${track.name} for`} value="" disabled={busy} className={`${selectClass} w-36`} onChange={e => { const key = e.target.value; if (key) void perform(async () => { await saveSetting(key, track.url); toast.success("Sound assigned"); }); }}>
        <option value="">Use for…</option>{SOUND_SLOTS.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
      </select>
      <Button variant="outline" size="icon" className={iconButton} disabled={busy} aria-label={`Replace ${track.name}`} title="Replace track" onClick={() => { targetRef.current = track.id; fileRef.current?.click(); }}><Upload /></Button>
    </div>;
  };

  return <div className="space-y-4 border-t border-border pt-4 pb-2">
    <input ref={fileRef} type="file" accept="audio/*" className="hidden" onChange={e => {
      const file = e.target.files?.[0]; e.target.value = "";
      if (!file) return;
      if (!file.type.startsWith("audio/")) { toast.error("Audio files only"); return; }
      if (file.size > 15 * 1024 * 1024) { toast.error("Max 15MB"); return; }
      setPending({ id: targetRef.current, file });
    }} />
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-xs text-muted-foreground font-display uppercase">Site Music</p>
      {confirmingToggle ? <><Button size="sm" variant="outline" onClick={onConfirmToggle}><Check />YES</Button><Button size="sm" variant="ghost" onClick={onCancelToggle}><X />NO</Button></> : <Button variant="outline" size="sm" onClick={onToggleMusic}>{siteMusicOn ? <Volume2 /> : <VolumeX />}{siteMusicOn ? "ON" : "OFF"}</Button>}
      <Button variant="outline" size="sm" className="ml-auto" disabled={busy} onClick={() => { targetRef.current = null; fileRef.current?.click(); }}><Plus />Upload music</Button>
    </div>
    {pending && <div className="flex flex-wrap items-center gap-2 border border-border p-3">
      <span className="min-w-0 flex-1 break-words text-xs">{pending.id ? "Replace with" : "Add"} “{pending.file.name}”?</span>
      <Button size="sm" variant="outline" disabled={busy} onClick={upload}>{busy ? <Loader2 className="animate-spin" /> : <Check />}YES</Button>
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => setPending(null)}><X />NO</Button>
    </div>}
    <div className="grid gap-2 sm:grid-cols-2">
      {SOUND_SLOTS.map(slot => <div key={slot.key} className="flex min-w-0 items-center gap-2 border-b border-border py-2">
        <Button variant="ghost" size="icon" className={iconButton} disabled={busy} title={`Mute ${slot.label}`} aria-label={`Mute ${slot.label}`} onClick={() => perform(async () => { await saveSetting(slot.muteKey, getContent(slot.muteKey) === "true" ? "" : "true"); })}>{getContent(slot.muteKey) === "true" ? <VolumeX /> : <Volume2 />}</Button>
        <span className="min-w-0 flex-1 text-xs">{slot.label}</span>
        <Button variant="ghost" size="icon" className={iconButton} disabled={busy} title="Reset to default" aria-label={`Reset ${slot.label} to default`} onClick={() => perform(async () => { await saveSetting(slot.key, ""); toast.success("Reset to default"); })}><RotateCcw /></Button>
      </div>)}
    </div>
    <form className="flex gap-2" onSubmit={e => { e.preventDefault(); const name = categoryName.trim(); if (!name || library.categories.includes(name)) return; void perform(async () => { await saveLibrary({ ...library, categories: [...library.categories, name] }); setCategoryName(""); }); }}>
      <Input aria-label="New music category" placeholder="New category" value={categoryName} maxLength={60} onChange={e => setCategoryName(e.target.value)} className="h-9 max-w-64" />
      <Button variant="outline" size="icon" className="h-9 w-9" title="Add category" aria-label="Add category" disabled={busy || !categoryName.trim()}><Plus /></Button>
    </form>
    {library.categories.map(category => <section key={category} className="space-y-1">
      <h4 className="border-b border-border pb-2 text-xs font-display uppercase break-words">{category}</h4>
      {library.tracks.filter(t => t.category === category).map(renderTrack)}
      {!library.tracks.some(t => t.category === category) && <p className="py-2 text-xs text-muted-foreground">—</p>}
    </section>)}
    <section className="space-y-1">
      <h4 className="border-b border-border pb-2 text-xs font-display uppercase">Unassigned</h4>
      {library.tracks.filter(t => !t.category).map(renderTrack)}
      {!library.tracks.some(t => !t.category) && <p className="py-2 text-xs text-muted-foreground">—</p>}
    </section>
  </div>;
};

export default SoundConfigSection;

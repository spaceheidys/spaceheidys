import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import SoundConfigSection from "./SoundConfigSection";
import { useSectionContent } from "@/hooks/useSectionContent";
import { MUSIC_LIBRARY_KEY } from "@/lib/siteMusicLibrary";

const db = vi.hoisted(() => ({ rows: new Map<string, any>(), writes: 0, reject: false }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
 from: () => ({
 select: () => Promise.resolve({ data: [...db.rows.values()] }),
 upsert: (row: any) => {
  db.writes++;
  const data = { id: row.key, display_duration: null, ...db.rows.get(row.key), ...row };
  if (!db.reject) db.rows.set(row.key, data);
  const result = { data: db.reject ? null : data, error: db.reject ? new Error("denied") : null };
  return { then: (resolve: any) => Promise.resolve(result).then(resolve), select: () => ({ single: () => Promise.resolve(result) }) };
 },
 insert: (row: any) => ({ select: () => ({ single: () => {
  db.writes++;
  if (db.rows.has(row.key)) return Promise.resolve({ data: null, error: new Error("duplicate key") });
  const data = { id: row.key, display_duration: null, ...row }; db.rows.set(row.key, data);
  return Promise.resolve({ data, error: null });
 } }) }),
 update: (row: any) => ({ eq: (_: string, key: string) => { db.writes++; db.rows.set(key, { ...db.rows.get(key), ...row }); return Promise.resolve({ error: null }); } }),
 }),
 storage: { from: () => ({ upload: () => Promise.resolve({ error: null }), getPublicUrl: () => ({ data: { publicUrl: "/uploaded.mp3" } }) }) },
} }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
function Harness() {
 const { get, update, loading } = useSectionContent();
 return loading ? null : <SoundConfigSection getContent={get} updateContent={update} siteMusicOn onToggleMusic={() => {}} confirmingToggle={false} onConfirmToggle={() => {}} onCancelToggle={() => {}} />;
}
beforeEach(() => { db.rows.clear(); db.writes = 0; db.reject = false; });
it("first mute save updates immediately and toggles back with one write per click", async () => {
 render(<Harness />);
 const button = await screen.findByRole("button", { name: "Mute Main Music" });
 fireEvent.click(button);
 await waitFor(() => expect(db.rows.get("audio_main_music_muted")?.content).toBe("true"));
 await waitFor(() => expect(button).not.toBeDisabled());
 fireEvent.click(button);
 await waitFor(() => expect(db.rows.get("audio_main_music_muted")?.content).toBe(""));
 expect(db.writes).toBe(2);
});
it("first uploaded track survives sound assignment and category saving", async () => {
 db.rows.set("audio_main_music", { id: "main", key: "audio_main_music", content: "/old.mp3", display_duration: null });
 const { container } = render(<Harness />);
 await screen.findByRole("button", { name: /Upload music/ });
 fireEvent.change(container.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [new File(["audio"], "fresh.mp3", { type: "audio/mpeg" })] } });
 fireEvent.click(screen.getByRole("button", { name: "YES" }));
 await screen.findByRole("combobox", { name: "Use fresh.mp3 for" });
 fireEvent.change(screen.getByRole("combobox", { name: "Use fresh.mp3 for" }), { target: { value: "audio_main_music" } });
 await waitFor(() => expect(db.rows.get("audio_main_music")?.content).toBe("/uploaded.mp3"));
 await act(async () => {});
 expect(screen.getByRole("combobox", { name: "Category for fresh.mp3" })).toBeInTheDocument();
 fireEvent.change(screen.getByRole("textbox", { name: "New music category" }), { target: { value: "Ambient" } });
 fireEvent.click(screen.getByRole("button", { name: "Add category" }));
 await waitFor(() => expect(JSON.parse(db.rows.get(MUSIC_LIBRARY_KEY).content).categories).toContain("Ambient"));
 expect(JSON.parse(db.rows.get(MUSIC_LIBRARY_KEY).content).tracks.some((t: any) => t.name === "fresh.mp3")).toBe(true);
});

it("rejected saves preserve local settings and duration", async () => {
 db.rows.set("audio_main_music_muted", { id: "mute", key: "audio_main_music_muted", content: "", display_duration: 12 });
 const { result } = renderHook(() => useSectionContent());
 await waitFor(() => expect(result.current.loading).toBe(false));
 db.reject = true;
 await act(async () => {
  await expect(result.current.update("audio_main_music_muted", "true")).rejects.toThrow("denied");
 });
 expect(result.current.get("audio_main_music_muted")).toBe("");
 expect(result.current.getDuration("audio_main_music_muted")).toBe(12);
 db.reject = false;
 await act(async () => { await result.current.update("audio_main_music_muted", "true"); });
 expect(result.current.getDuration("audio_main_music_muted")).toBe(12);
});

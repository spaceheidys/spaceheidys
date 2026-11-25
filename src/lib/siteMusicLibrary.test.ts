import { describe, expect, it } from "vitest";
import { addMusicTrack, moveMusicTrack, readMusicLibrary, replaceMusicTrack } from "./siteMusicLibrary";

describe("site music library", () => {
  const initial = () => readMusicLibrary("", () => "");
  it("places a new uploaded track at the bottom without a category", () => {
    const result = addMusicTrack(initial(), { id: "new", name: "New music", url: "/new.mp3" });
    expect(result.tracks.at(-1)).toEqual({ id: "new", name: "New music", url: "/new.mp3", category: "" });
  });
  it("moves a track into another category without duplicating it", () => {
    const result = moveMusicTrack(initial(), "audio_main_music", "Secret Door");
    expect(result.tracks.filter(t => t.id === "audio_main_music")).toHaveLength(1);
    expect(result.tracks[0].category).toBe("Secret Door");
  });
  it("replaces the music file while retaining its category", () => {
    const result = replaceMusicTrack(initial(), "audio_main_music", "Replacement", "/replacement.mp3");
    expect(result.tracks[0]).toEqual({ id: "audio_main_music", name: "Replacement", url: "/replacement.mp3", category: "Main" });
  });
  it("preserves existing configured music when initializing", () => {
    expect(readMusicLibrary("", key => key === "audio_main_music" ? "/custom.mp3" : "").tracks[0].url).toBe("/custom.mp3");
  });
});
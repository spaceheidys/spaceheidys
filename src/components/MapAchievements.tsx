import { LockKeyhole, Trophy } from "lucide-react";
import { ACHIEVEMENT_ZONES, zoneEnabled } from "@/lib/achievements";

export default function MapAchievements({ unlocked, get, loading }: { unlocked: string[]; get: (key: string) => string; loading: boolean }) {
  const zones = ACHIEVEMENT_ZONES.filter(zone => zoneEnabled(zone, get));
  return <main id="map-achievements-panel" role="tabpanel" aria-labelledby="map-achievements-tab" className="flex-1 py-8 sm:py-12">
    <div className="mb-7 flex items-center justify-between border-b border-foreground/20 pb-4">
      <h2 className="flex items-center gap-3 text-sm font-normal"><Trophy size={18} /> ACHIEVEMENTS</h2>
      {!loading && <span className="font-mono text-xs text-muted-foreground">{zones.filter(zone => unlocked.includes(zone.id)).length} / {zones.length}</span>}
    </div>
    {loading ? <p role="status" className="text-xs text-muted-foreground">…</p> : zones.length === 0 ? <p className="font-mono text-sm text-muted-foreground">???</p> : <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {zones.map(zone => {
        const discovered = unlocked.includes(zone.id);
        const image = discovered ? get(`${zone.prefix}_image`) : "";
        return <article key={zone.id} data-achievement={zone.id} data-unlocked={discovered} className={`flex min-h-48 flex-col items-center justify-center gap-3 border p-6 text-center ${discovered ? "border-foreground/50 bg-card" : "border-foreground/20"}`}>
          {image ? <img src={image} alt="" className="h-20 w-full object-contain" /> : discovered ? <Trophy className="h-10 w-10 text-foreground" strokeWidth={1} /> : <LockKeyhole className="h-10 w-10 text-muted-foreground" strokeWidth={1} />}
          <p className="text-[10px] text-muted-foreground">{discovered ? `✦ ${get(`${zone.prefix}_label`) || zone.label}` : "LOCKED"}</p>
          <h3 className="break-words text-sm font-normal">{discovered ? get(`${zone.prefix}_title`) || zone.title || "MEMORY UNLOCKED" : "???"}</h3>
        </article>;
      })}
    </div>}
  </main>;
}
import { useState } from "react";
import { Sparkles, Trophy } from "lucide-react";
import { ACHIEVEMENT_ZONES, achievementTree, zoneEnabled, type AchievementNode, type AchievementZone } from "@/lib/achievements";

export default function MapAchievements({ unlocked, get, loading }: { unlocked: string[]; get: (key: string) => string; loading: boolean }) {
  const zones = ACHIEVEMENT_ZONES.filter(zone => zoneEnabled(zone, get));
  const found = zones.filter(zone => unlocked.includes(zone.id));
  const [picked, setPicked] = useState<string | null>(null);
  const selected = found.find(zone => zone.id === picked) ?? found[0];
  const title = (zone: AchievementZone) => get(`${zone.prefix}_title`) || zone.title || "MEMORY UNLOCKED";
  const art = (zone: AchievementZone, className: string) => get(`${zone.prefix}_image`)
    ? <img src={get(`${zone.prefix}_image`)} alt="" className={`${className} object-contain`} />
    : <Sparkles className={className} strokeWidth={1} />;

  const item = ({ zone, children }: AchievementNode) => {
    const discovered = unlocked.includes(zone.id);
    return <li key={zone.id} className="memory-item" data-achievement={zone.id} data-unlocked={discovered}>
      {discovered
        ? <button type="button" aria-pressed={selected?.id === zone.id} onClick={() => setPicked(zone.id)} className={`memory-node ${selected?.id === zone.id ? "memory-node-active" : ""}`}>
          <span className="memory-icon">{art(zone, "h-8 w-8")}</span>
          <span className="memory-name">{title(zone)}</span>
        </button>
        : <div className="memory-node memory-node-locked">
          <span className="memory-icon"><span className="memory-diamond" aria-hidden="true" /></span>
          <span className="memory-name">???</span>
        </div>}
      {children.length > 0 && <ul className="memory-children" data-open={children.some(child => unlocked.includes(child.zone.id))}>{children.map(item)}</ul>}
    </li>;
  };

  return <main id="map-achievements-panel" role="tabpanel" aria-labelledby="map-achievements-tab" className="flex-1 py-8 sm:py-12">
    <div className="mb-7 flex items-center justify-between border-b border-foreground/20 pb-4">
      <h2 className="flex items-center gap-3 text-sm font-normal"><Trophy size={18} /> ACHIEVEMENTS</h2>
      {!loading && <span className="font-mono text-xs text-muted-foreground">{found.length} / {zones.length}</span>}
    </div>
    {loading ? <p role="status" className="text-xs text-muted-foreground">…</p> : zones.length === 0 ? <p className="font-mono text-sm text-muted-foreground">???</p> : <div className="flex flex-col gap-10 lg:flex-row lg:items-start">
      <div className="memory-tree min-w-0 flex-1">
        {achievementTree(zones).map(branch => <section key={branch.sector} className="memory-branch" data-memory-sector={branch.sector}>
          <h3 className="memory-sector">{branch.sector}</h3>
          <ul className="memory-children" data-open={branch.nodes.some(node => unlocked.includes(node.zone.id))}>{branch.nodes.map(item)}</ul>
        </section>)}
      </div>
      <aside data-memory-archive aria-live="polite" className="shrink-0 border-t border-foreground/20 pt-6 lg:w-72 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
        <p className="mb-8 text-[10px] tracking-[0.3em] text-muted-foreground">MEMORY ARCHIVE</p>
        {selected ? <>
          <div className="mb-8 flex h-28 items-center justify-center">{art(selected, "h-24 w-full max-w-[12rem]")}</div>
          <p className="mb-2 text-[10px] tracking-[0.2em] text-muted-foreground">{selected.sector}</p>
          <h3 className="break-words text-xl font-normal tracking-[0.15em]">{title(selected)}</h3>
          <p className="mt-8 border-t border-foreground/20 pt-5 text-[10px] tracking-[0.25em] text-muted-foreground">✦ {get(`${selected.prefix}_label`) || selected.label}</p>
        </> : <>
          <div className="mb-8 flex h-28 items-center justify-center"><span className="memory-diamond" aria-hidden="true" /></div>
          <h3 className="text-xl font-normal tracking-[0.15em]">???</h3>
          <p className="mt-8 border-t border-foreground/20 pt-5 text-[10px] tracking-[0.25em] text-muted-foreground">NO MEMORIES YET</p>
        </>}
      </aside>
    </div>}
  </main>;
}

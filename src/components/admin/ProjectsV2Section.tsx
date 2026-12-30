import AdminImage from "./AdminImage";
import { syncHiddenImages } from "@/lib/hiddenImages";
import { useEffect, useRef, useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ExternalLink, Eye, EyeOff, ImagePlus, Loader2, Move, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { readProjectUpload } from "@/lib/projectBundle";
import { deleteProject, listProjects, replaceProjectFile, saveProjectOrder, updateProject, uploadCover, uploadProjectFile, type ProjectItem } from "@/lib/projectsV2";

type Draft = { title: string; description: string; tags: string; project_date: string };
const draftOf = (item?: ProjectItem): Draft => ({
  title: item?.title || "", description: item?.description || "",
  tags: (item?.tags || []).join(", "), project_date: item?.project_date || "",
});
const fieldsOf = (draft: Draft) => ({
  title: draft.title.trim(), description: draft.description.trim(), project_date: draft.project_date.trim(),
  tags: draft.tags.split(",").map((tag) => tag.trim()).filter(Boolean),
});
const actionClass = "h-8 gap-1.5 px-2.5 font-display text-[10px] tracking-[0.15em] uppercase";

/** Reads a picked .html/.zip and tells the admin when some linked files were not in it. */
async function prepare(file: File) {
  const { html, missing } = await readProjectUpload(file);
  if (missing.length) toast.warning(`Not found in the upload: ${missing.slice(0, 4).join(", ")}${missing.length > 4 ? "…" : ""}`, { duration: 10000 });
  return html;
}

const Fields = ({ id, draft, onChange }: { id: string; draft: Draft; onChange: (draft: Draft) => void }) => (
  <div className="grid gap-3 sm:grid-cols-2">
    <div className="grid gap-1.5">
      <Label htmlFor={`${id}-title`}>Name</Label>
      <Input id={`${id}-title`} value={draft.title} onChange={(e) => onChange({ ...draft, title: e.target.value })} />
    </div>
    <div className="grid gap-1.5">
      <Label htmlFor={`${id}-date`}>Date</Label>
      <Input id={`${id}-date`} value={draft.project_date} onChange={(e) => onChange({ ...draft, project_date: e.target.value })} />
    </div>
    <div className="grid gap-1.5 sm:col-span-2">
      <Label htmlFor={`${id}-text`}>Description</Label>
      <Textarea id={`${id}-text`} rows={3} value={draft.description} onChange={(e) => onChange({ ...draft, description: e.target.value })} />
    </div>
    <div className="grid gap-1.5 sm:col-span-2">
      <Label htmlFor={`${id}-tags`}>Tags, separated by commas</Label>
      <Input id={`${id}-tags`} value={draft.tags} onChange={(e) => onChange({ ...draft, tags: e.target.value })} />
    </div>
  </div>
);

interface RowProps {
  item: ProjectItem;
  busy: boolean;
  onToggle: () => void;
  onFile: (file: File) => void;
  onCover: (file: File) => void;
  onSave: (draft: Draft) => Promise<boolean>;
  onDelete: () => void;
}

const ProjectRow = ({ item, busy, onToggle, onFile, onCover, onSave, onDelete }: RowProps) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const fileInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const pick = (use: (file: File) => void) => (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) use(file);
  };

  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }}
      data-project={item.title} className="border border-border bg-background p-3">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" {...attributes} {...listeners} aria-label={`Move ${item.title}`}
          className="cursor-grab touch-none text-muted-foreground hover:text-foreground">
          <Move size={14} />
        </button>
        <div className={`h-12 w-16 shrink-0 overflow-hidden border border-border bg-muted ${item.is_visible ? "" : "opacity-40"}`}>
          {item.image_url && <AdminImage src={item.image_url} alt="" loading="lazy" className="h-full w-full object-cover" />}
        </div>
        <div className="min-w-0 flex-1 basis-40">
          <p className={`truncate font-display text-xs tracking-[0.15em] uppercase ${item.is_visible ? "" : "text-muted-foreground"}`}>{item.title}</p>
          <p className="text-[11px] text-muted-foreground">{item.is_visible ? "Shown on site" : "Hidden"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {busy && <Loader2 size={14} className="animate-spin text-muted-foreground" aria-label="Saving" />}
          <Button variant="outline" className={actionClass} disabled={busy} onClick={onToggle}>
            {item.is_visible ? <EyeOff size={12} /> : <Eye size={12} />}{item.is_visible ? "Hide" : "Show"}
          </Button>
          <Button variant="outline" className={actionClass} disabled={busy} onClick={() => fileInput.current?.click()} title="Replace with a new .html or .zip">
            <RefreshCw size={12} />Update
          </Button>
          <Button variant="outline" className={actionClass} disabled={busy} onClick={() => setDraft(draft ? null : draftOf(item))} aria-expanded={!!draft}>
            <Pencil size={12} />Edit
          </Button>
          <Button variant="outline" className={actionClass} disabled={busy} onClick={() => coverInput.current?.click()}>
            <ImagePlus size={12} />Cover
          </Button>
          {item.is_visible && (
            <Button variant="outline" className={actionClass} asChild>
              <a href={`/project/${item.id}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={12} />Open</a>
            </Button>
          )}
          <Button variant="outline" className={`${actionClass} text-destructive hover:bg-destructive hover:text-destructive-foreground`} disabled={busy} onClick={onDelete}>
            <Trash2 size={12} />Delete
          </Button>
        </div>
      </div>
      <input ref={fileInput} type="file" accept=".html,.htm,.zip" className="hidden" aria-label={`Update file of ${item.title}`} onChange={pick(onFile)} />
      <input ref={coverInput} type="file" accept="image/*" className="hidden" aria-label={`Cover of ${item.title}`} onChange={pick(onCover)} />
      {draft && (
        <div className="mt-3 border-t border-border pt-3">
          <Fields id={item.id} draft={draft} onChange={setDraft} />
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setDraft(null)}>Cancel</Button>
            <Button size="sm" disabled={busy || !draft.title.trim()} onClick={async () => { if (await onSave(draft)) setDraft(null); }}>Save</Button>
          </div>
        </div>
      )}
    </li>
  );
};

const ProjectsV2Section = ({ userId }: { userId?: string }) => {
  const [items, setItems] = useState<ProjectItem[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<ProjectItem | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Draft>(draftOf());
  const [newFile, setNewFile] = useState<File | null>(null);
  const [newCover, setNewCover] = useState<File | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const load = () => {
    setLoadFailed(false);
    listProjects().then(setItems).catch(() => setLoadFailed(true));
  };
  useEffect(() => {
    load();
    window.addEventListener("admin-images-updated", load);
    return () => window.removeEventListener("admin-images-updated", load);
  }, []);

  const run = async (id: string, work: () => Promise<Partial<ProjectItem> | null>, done: string) => {
    setBusyId(id);
    try {
      const patch = await work();
      setItems((list) => list && (patch ? list.map((item) => item.id === id ? { ...item, ...patch } : item) : list.filter((item) => item.id !== id)));
      toast.success(done);
      return true;
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : "Not saved. Try again.");
      return false;
    } finally { setBusyId(null); }
  };

  const add = async () => {
    if (!newFile || !items) return;
    setBusyId("new");
    let path: string | null = null;
    try {
      path = await uploadProjectFile(await prepare(newFile));
      const image_url = newCover ? await uploadCover(newCover) : "";
      const { data, error } = await supabase.from("portfolio_items").insert({
        ...fieldsOf(draft), section: "projects_v2", project_file: path, image_url, created_by: userId,
        sort_order: Math.max(-1, ...items.map((item) => item.sort_order)) + 1,
      }).select("*").single();
      if (error) throw error;
      setItems([...items, data as ProjectItem]);
      setAdding(false); setDraft(draftOf()); setNewFile(null); setNewCover(null);
      toast.success("Project added");
      await syncHiddenImages();
    } catch (error) {
      if (path) await supabase.storage.from("project-files").remove([path]);
      toast.error(error instanceof Error && error.message ? error.message : "Project was not added");
    } finally { setBusyId(null); }
  };

  const reorder = async ({ active, over }: DragEndEvent) => {
    if (!items || !over || active.id === over.id) return;
    const next = arrayMove(items, items.findIndex((i) => i.id === active.id), items.findIndex((i) => i.id === over.id));
    setItems(next);
    try { await saveProjectOrder(next); } catch { toast.error("Order was not saved"); load(); }
  };

  if (loadFailed) return (
    <div className="py-12 text-center text-sm text-muted-foreground">
      <p className="mb-3">Projects could not be loaded.</p>
      <Button variant="outline" size="sm" onClick={load}>Try again</Button>
    </div>
  );
  if (!items) return <div className="flex justify-center py-12"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label="Loading projects" /></div>;

  return (
    <section aria-labelledby="projects-v2-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="projects-v2-title" className="font-display text-xs tracking-[0.2em] uppercase">
          Projects V2 <span className="text-muted-foreground">— {items.filter((i) => i.is_visible).length} shown / {items.length}</span>
        </h2>
        <Button variant="outline" className={actionClass} onClick={() => setAdding(!adding)} aria-expanded={adding}><Plus size={12} />Add project</Button>
      </div>

      {adding && (
        <div className="mb-4 border border-dashed border-border p-4">
          <Fields id="new-project" draft={draft} onChange={setDraft} />
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="new-project-file">Project file (.html or .zip with index.html)</Label>
              <Input id="new-project-file" type="file" accept=".html,.htm,.zip" onChange={(e) => setNewFile(e.target.files?.[0] || null)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="new-project-cover">Cover image</Label>
              <Input id="new-project-cover" type="file" accept="image/*" onChange={(e) => setNewCover(e.target.files?.[0] || null)} />
            </div>
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setAdding(false)}>Cancel</Button>
            <Button size="sm" disabled={busyId === "new" || !newFile || !draft.title.trim()} onClick={add}>
              {busyId === "new" && <Loader2 className="mr-2 h-3 w-3 animate-spin" />}Add
            </Button>
          </div>
        </div>
      )}

      {items.length === 0 ? <p className="py-12 text-center text-sm text-muted-foreground">No projects yet</p> : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={reorder}>
          <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
            <ul className="grid gap-2">
              {items.map((item) => (
                <ProjectRow key={item.id} item={item} busy={busyId === item.id}
                  onToggle={() => run(item.id, async () => { const saved = await updateProject(item.id, { is_visible: !item.is_visible }); await syncHiddenImages(); return saved; }, item.is_visible ? `${item.title} hidden` : `${item.title} shown`)}
                  onFile={(file) => run(item.id, async () => replaceProjectFile(item, await prepare(file)), `${item.title} updated`)}
                  onCover={(file) => run(item.id, async () => { const saved = await updateProject(item.id, { image_url: await uploadCover(file) }); await syncHiddenImages(); return saved; }, "Cover updated")}
                  onSave={(next) => run(item.id, () => updateProject(item.id, fieldsOf(next)), "Saved")}
                  onDelete={() => setRemoving(item)} />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      <AlertDialog open={!!removing} onOpenChange={(open) => { if (!open) setRemoving(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {removing?.title}?</AlertDialogTitle>
            <AlertDialogDescription>The project and its file are removed for good. To take it off the site for a while, use Hide.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              const item = removing;
              if (item) run(item.id, async () => { await deleteProject(item); return null; }, `${item.title} deleted`);
            }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
};

export default ProjectsV2Section;

import AdminImage from "./AdminImage";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Eye, EyeOff, RotateCw } from "lucide-react";
import { Trash2, Move, ZoomIn, ZoomOut, AlignLeft, AlignCenter, AlignRight, Link, Check, X, Edit2, Upload, Loader2, FolderInput } from "lucide-react";
import { useRef, useState, useCallback, useEffect } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

interface SortableImageCardProps {
  id: string;
  title: string;
  image_url: string;
  image_offset_x: number;
  image_offset_y: number;
  image_zoom: number;
  text_align: string;
  group_id?: string | null;
  project_url?: string | null;
  doc_md?: string | null;
  description?: string;
  notes?: string;
  tags?: string[];
  project_date?: string;
  groupImages?: string[];
  showProjectUrl?: boolean;
  is_visible?: boolean;
  allow_rotate?: boolean;
  onAllowRotateChange?: (v: boolean) => void;
  onDelete: () => void;
  onPositionChange: (x: number, y: number) => void;
  onZoomChange: (zoom: number) => void;
  onTitleChange: (title: string) => void;
  onTextAlignChange: (align: string) => void;
  onProjectUrlChange?: (url: string) => void;
  onDocMdChange?: (md: string | null) => void;
  onDescriptionChange?: (desc: string) => void;
  onNotesChange?: (notes: string) => void;
  onTagsChange?: (tags: string[]) => void;
  onProjectDateChange?: (date: string) => void;
  onImageReplace?: (newUrl: string) => void;
  onVisibilityChange?: (visible: boolean) => void;
  onMoveToGroup?: (targetGroupId: string | null, targetSection?: string, targetSub?: string | null) => void | Promise<void>;
}

const GROUP_COLORS = [
  "hsl(340, 80%, 55%)", "hsl(200, 80%, 55%)", "hsl(120, 60%, 45%)",
  "hsl(40, 90%, 55%)", "hsl(280, 70%, 55%)", "hsl(20, 85%, 55%)",
  "hsl(170, 70%, 45%)", "hsl(310, 70%, 55%)",
];

const groupColorMap = new Map<string, string>();
let colorIdx = 0;
const getGroupColor = (groupId: string): string => {
  if (!groupColorMap.has(groupId)) {
    groupColorMap.set(groupId, GROUP_COLORS[colorIdx % GROUP_COLORS.length]);
    colorIdx++;
  }
  return groupColorMap.get(groupId)!;
};

const SortableImageCard = ({
  id,
  title,
  image_url,
  image_offset_x,
  image_offset_y,
  image_zoom,
  text_align,
  group_id,
  project_url,
  doc_md,
  description,
  notes,
  tags,
  project_date,
  groupImages,
  showProjectUrl,
  is_visible = true,
  allow_rotate = false,
  onAllowRotateChange,
  onDelete,
  onPositionChange,
  onZoomChange,
  onTitleChange,
  onTextAlignChange,
  onProjectUrlChange,
  onDocMdChange,
  onDescriptionChange,
  onNotesChange,
  onTagsChange,
  onProjectDateChange,
  onImageReplace,
  onVisibilityChange,
  onMoveToGroup,
}: SortableImageCardProps) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const [isPanning, setIsPanning] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editTitle, setEditTitle] = useState(title);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [modalData, setModalData] = useState({ title, description: description || "", notes: notes || "", tags: (tags || []).join(", "), project_date: project_date || "", project_url: project_url || "" });
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [pendingReplaceFile, setPendingReplaceFile] = useState<File | null>(null);
  const [pendingReplacePreview, setPendingReplacePreview] = useState<string | null>(null);
  const [uploadingReplace, setUploadingReplace] = useState(false);
  const [isMoveOpen, setIsMoveOpen] = useState(false);
  const [availableGroups, setAvailableGroups] = useState<Array<{ group_id: string; section: string; subsection: string | null; count: number; preview: string; sampleTitle: string; description?: string }>>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [mdDraft, setMdDraft] = useState(doc_md || "");
  const mdFileRef = useRef<HTMLInputElement>(null);
  const replaceFileRef = useRef<HTMLInputElement>(null);
  const panStart = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setModalData({ title, description: description || "", notes: notes || "", tags: (tags || []).join(", "), project_date: project_date || "", project_url: project_url || "" });
  }, [title, description, notes, tags, project_date, project_url]);

  useEffect(() => { setMdDraft(doc_md || ""); }, [doc_md]);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
    opacity: isDragging ? 0.7 : 1,
  };

  const handlePanStart = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsPanning(true);
      panStart.current = { x: e.clientX, y: e.clientY, ox: image_offset_x, oy: image_offset_y };
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    },
    [image_offset_x, image_offset_y]
  );

  const handlePanMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isPanning || !panStart.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const dx = ((e.clientX - panStart.current.x) / rect.width) * -100;
      const dy = ((e.clientY - panStart.current.y) / rect.height) * -100;
      const nx = Math.max(0, Math.min(100, panStart.current.ox + dx));
      const ny = Math.max(0, Math.min(100, panStart.current.oy + dy));
      onPositionChange(nx, ny);
    },
    [isPanning, onPositionChange]
  );

  const handlePanEnd = useCallback(() => {
    setIsPanning(false);
    panStart.current = null;
  }, []);

  const scale = image_zoom;
  const groupColor = group_id ? getGroupColor(group_id) : null;

  return (
    <div
      ref={setNodeRef}
      style={{
        ...style,
        ...(groupColor ? { borderColor: groupColor, borderWidth: "2px" } : {}),
      }}
      className={`relative group aspect-[4/3] bg-secondary border overflow-hidden ${
        isDragging ? "border-foreground/50 shadow-lg" : groupColor ? "" : "border-border"
      } ${!is_visible ? "opacity-40" : ""}`}
    >
      <div ref={containerRef} className="w-full h-full overflow-hidden">
        {image_url ? (
          <AdminImage
            src={image_url}
            alt={title}
            className="w-full h-full object-cover pointer-events-none origin-center"
            style={{
              objectPosition: `${image_offset_x}% ${image_offset_y}%`,
              transform: `scale(${scale})`,
            }}
            loading="lazy"
          />
        ) : project_url ? (
          <div className="w-full h-full overflow-hidden relative bg-black">
            <iframe
              src={project_url}
              title={title}
              className="absolute origin-top-left pointer-events-none"
              style={{
                width: "1200px",
                height: "1600px",
                transform: "scale(0.15)",
                transformOrigin: "top left",
              }}
              sandbox="allow-scripts allow-same-origin"
              loading="lazy"
            />
          </div>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-muted/20 gap-1">
            <Link size={20} className="text-muted-foreground/30" />
            <span className="text-[8px] text-muted-foreground/40 font-display tracking-widest uppercase">
              No image
            </span>
          </div>
        )}
      </div>

      {/* Drag handle – top left */}
      <div
        {...attributes}
        {...listeners}
        className="absolute top-1 left-1 z-10 p-1 bg-black/50 rounded opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing"
      >
        <Move size={14} className="text-foreground/70" />
      </div>

      {/* Zoom slider – top center */}
      <div
        className="absolute top-1 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 bg-black/50 rounded px-1.5 py-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
        onClick={(e) => e.stopPropagation()}
      >
        <ZoomOut size={10} className="text-foreground/60 shrink-0" />
        <input
          type="range"
          min="1"
          max="3"
          step="0.05"
          value={image_zoom}
          onChange={(e) => onZoomChange(parseFloat(e.target.value))}
          className="w-14 h-1 appearance-none bg-foreground/20 rounded-full cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2 [&::-webkit-slider-thumb]:h-2 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-foreground/70"
        />
        <ZoomIn size={10} className="text-foreground/60 shrink-0" />
      </div>

      {/* Pan handle – top right */}
      <div
        onPointerDown={handlePanStart}
        onPointerMove={handlePanMove}
        onPointerUp={handlePanEnd}
        onPointerCancel={handlePanEnd}
        className={`absolute top-1 right-1 z-10 p-1 rounded transition-opacity touch-none ${
          isPanning
            ? "opacity-100 bg-primary/70"
            : "opacity-0 group-hover:opacity-100 bg-black/50 cursor-move"
        }`}
      >
        <Move size={14} className="text-foreground/70" />
      </div>

      {/* Edit Details Button */}
      <div
        onClick={(e) => { e.stopPropagation(); setIsEditModalOpen(true); }}
        className="absolute top-8 right-1 z-10 p-1 rounded bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer hover:bg-black/70"
        title="Edit Text/Details"
      >
        <Edit2 size={14} className="text-foreground/70" />
      </div>

      {/* Delete Button (small icon) */}
      <div
        onClick={(e) => { e.stopPropagation(); setConfirmDelete(true); }}
        className="absolute top-[60px] right-1 z-10 p-1 rounded bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer hover:bg-black/70"
        title="Delete"
      >
        <Trash2 size={14} className="text-destructive/70" />
      </div>

      {/* Visibility Toggle Button */}
      <div
        onClick={(e) => { e.stopPropagation(); onVisibilityChange?.(!is_visible); }}
        className="absolute top-[88px] right-1 z-10 p-1 rounded bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer hover:bg-black/70"
        title={is_visible ? "Hide project" : "Show project"}
      >
        {is_visible ? <Eye size={14} className="text-foreground/70" /> : <EyeOff size={14} className="text-destructive/70" />}
      </div>

      {/* Rotate toggle (gallery only) */}
      {onAllowRotateChange && (
        <div
          onClick={(e) => { e.stopPropagation(); onAllowRotateChange(!allow_rotate); }}
          className={`absolute top-[144px] right-1 z-10 p-1 rounded transition-opacity cursor-pointer ${allow_rotate ? "bg-primary text-primary-foreground opacity-100" : "bg-black/50 text-foreground/50 opacity-0 group-hover:opacity-100 hover:bg-black/70"}`}
          title={allow_rotate ? "Rotate: ON (click to turn off)" : "Rotate: OFF (click to turn on)"}
        >
          <RotateCw size={14} />
        </div>
      )}

      {/* Move to Group Button */}
      {onMoveToGroup && (
        <div
          onClick={async (e) => {
            e.stopPropagation();
            setIsMoveOpen(true);
            setLoadingGroups(true);
            const { data } = await supabase
              .from("portfolio_items")
              .select("group_id, section, subsection, image_url, title, description")
              .not("group_id", "is", null)
              .order("created_at", { ascending: true });
            const map = new Map<string, { group_id: string; section: string; subsection: string | null; count: number; preview: string; sampleTitle: string; description?: string }>();
            (data || []).forEach((row: any) => {
              if (!row.group_id) return;
              const existing = map.get(row.group_id);
              if (existing) {
                existing.count += 1;
              } else {
                map.set(row.group_id, {
                  group_id: row.group_id,
                  section: row.section,
                  subsection: row.subsection,
                  count: 1,
                  preview: row.image_url,
                  sampleTitle: row.title,
                  description: row.description,
                });
              }
            });
            setAvailableGroups(Array.from(map.values()));
            setLoadingGroups(false);
          }}
          className="absolute top-[116px] right-1 z-10 p-1 rounded bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer hover:bg-black/70"
          title="Move to another group"
        >
          <FolderInput size={14} className="text-foreground/70" />
        </div>
      )}

      {/* Delete confirmation overlay */}
      {confirmDelete && (
        <div className="absolute inset-0 z-20 bg-black/60 flex items-center justify-center">
          <div className="flex items-center gap-3">
            <button
              onClick={() => { onDelete(); setConfirmDelete(false); }}
              className="p-1.5 rounded bg-destructive/80 hover:bg-destructive transition-colors"
            >
              <Check size={14} className="text-destructive-foreground" />
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              className="p-1.5 rounded bg-muted/80 hover:bg-muted transition-colors"
            >
              <X size={14} className="text-foreground" />
            </button>
          </div>
        </div>
      )}

      {/* Preview overlay (center) */}
      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
        <button
          onClick={(e) => { e.stopPropagation(); setIsPreviewOpen(true); }}
          className="pointer-events-auto text-foreground/80 hover:text-foreground transition-colors"
        >
          <Eye size={20} />
        </button>
      </div>

      {/* Title area below image */}
      <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-1.5 py-1 flex items-center gap-1">
        <div className="flex-1 min-w-0">
          {isEditingTitle ? (
            <input
              autoFocus
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onBlur={() => {
                setIsEditingTitle(false);
                if (editTitle.trim() && editTitle !== title) onTitleChange(editTitle.trim());
                else setEditTitle(title);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.currentTarget.blur(); }
                if (e.key === "Escape") { setEditTitle(title); setIsEditingTitle(false); }
              }}
              className="w-full bg-transparent text-[9px] text-foreground/80 font-display tracking-wider outline-none border-b border-foreground/30"
            />
          ) : (
            <span
              onClick={(e) => { e.stopPropagation(); setIsEditingTitle(true); setEditTitle(title); }}
              className="block text-[9px] text-foreground/50 font-display tracking-wider truncate cursor-text hover:text-foreground/80 transition-colors"
              title="Click to rename"
            >
              {title}
            </span>
          )}
        </div>
        {/* Text align toggle */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            const cycle = { left: "center", center: "right", right: "left" } as Record<string, string>;
            onTextAlignChange(cycle[text_align] || "center");
          }}
          className="shrink-0 p-0.5 rounded hover:bg-foreground/10 transition-colors"
          title={`Align: ${text_align}`}
        >
          {text_align === "center" ? (
            <AlignCenter size={10} className="text-foreground/50" />
          ) : text_align === "right" ? (
            <AlignRight size={10} className="text-foreground/50" />
          ) : (
            <AlignLeft size={10} className="text-foreground/50" />
          )}
        </button>
      </div>


      {/* Preview Overlay (portal) */}
      {isPreviewOpen && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/85 flex items-center justify-center overflow-auto p-8"
          onClick={() => setIsPreviewOpen(false)}
        >
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            {project_url ? (
              <div className="relative overflow-hidden rounded" style={{ width: 'min(90vw, 1440px)', aspectRatio: '1440 / 900' }}>
                <iframe
                  src={project_url}
                  title={title}
                  className="border-0 origin-top-left absolute top-0 left-0"
                  sandbox="allow-scripts allow-same-origin allow-popups"
                  style={{ width: '1440px', height: '900px' }}
                  ref={(el) => {
                    if (el?.parentElement) {
                      const scale = Math.min(el.parentElement.clientWidth / 1440, el.parentElement.clientHeight / 900);
                      el.style.transform = `scale(${scale})`;
                    }
                  }}
                />
              </div>
            ) : image_url ? (
              groupImages && groupImages.length > 1 ? (
                <div className="flex flex-col gap-3 max-h-[90vh] overflow-y-auto">
                  {groupImages.map((url, idx) => (
                    <AdminImage
                      key={idx}
                      src={url}
                      alt={`${title} ${idx + 1}`}
                      className="max-w-[90vw] max-h-[85vh] object-contain rounded"
                    />
                  ))}
                </div>
              ) : (
                <AdminImage
                  src={image_url}
                  alt={title}
                  className="max-w-[90vw] max-h-[90vh] object-contain rounded cursor-pointer"
                  onClick={() => setIsPreviewOpen(false)}
                />
              )
            ) : null}
            {title && (
              <div className="absolute top-3 left-3 bg-background/80 px-3 py-1.5 rounded">
                <span className="text-[10px] font-display tracking-widest uppercase text-foreground/90">{title}</span>
              </div>
            )}
            <button
              onClick={() => setIsPreviewOpen(false)}
              className="absolute top-3 right-3 bg-background/80 p-1.5 rounded hover:bg-background transition-colors"
            >
              <X size={14} className="text-foreground" />
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* Edit Modal */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="sm:max-w-[480px] max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle>Edit Details</DialogTitle>
            <DialogDescription className="sr-only">Edit title, URL, description, tags and date for this item.</DialogDescription>
          </DialogHeader>

          {/* Image / project preview */}
          <div className="relative w-full aspect-video max-h-[200px] rounded-md overflow-hidden border border-border bg-muted/20 mb-1 flex-shrink-0">
            {pendingReplacePreview ? (
              <AdminImage
                src={pendingReplacePreview}
                alt="New image"
                className="w-full h-full object-cover"
              />
            ) : image_url ? (
              <AdminImage
                src={image_url}
                alt={title}
                className="w-full h-full object-cover"
                style={{ objectPosition: `${image_offset_x}% ${image_offset_y}%` }}
              />
            ) : project_url ? (
              <div className="w-full h-full overflow-hidden relative bg-black">
                <iframe
                  src={project_url}
                  title={title}
                  className="absolute origin-top-left pointer-events-none"
                  style={{ width: "1200px", height: "800px", transform: "scale(0.2)", transformOrigin: "top left" }}
                  sandbox="allow-scripts allow-same-origin"
                  loading="lazy"
                />
              </div>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-muted-foreground/40 text-xs font-display tracking-widest uppercase">
                No image
              </div>
            )}

            {/* Replace / Add image button */}
            {onImageReplace && !pendingReplaceFile && (
              <label className="absolute bottom-2 right-2 flex items-center gap-1 px-2 py-1 bg-background/80 text-foreground text-[10px] font-display tracking-widest uppercase cursor-pointer hover:bg-background transition-colors">
                <Upload size={10} />
                {image_url ? "Replace" : "Add Image"}
                <input
                  ref={replaceFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setPendingReplaceFile(file);
                    setPendingReplacePreview(URL.createObjectURL(file));
                  }}
                />
              </label>
            )}

              {/* Yes/No confirmation for replacement */}
              {pendingReplaceFile && (
                <div className="absolute bottom-2 right-2 flex items-center gap-1.5 bg-background/90 px-2 py-1">
                  <span className="text-[10px] font-display tracking-widest text-foreground">Replace?</span>
                  <button
                    disabled={uploadingReplace}
                    onClick={async () => {
                      if (!pendingReplaceFile || !onImageReplace) return;
                      setUploadingReplace(true);
                      const ext = pendingReplaceFile.name.split(".").pop();
                      const path = `replaced/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
                      const { error: upErr } = await supabase.storage.from("portfolio-images").upload(path, pendingReplaceFile);
                      if (upErr) {
                        toast.error("Upload failed");
                        setUploadingReplace(false);
                        return;
                      }
                      const { data: urlData } = supabase.storage.from("portfolio-images").getPublicUrl(path);
                      onImageReplace(urlData.publicUrl);
                      setPendingReplaceFile(null);
                      setPendingReplacePreview(null);
                      setUploadingReplace(false);
                      toast.success("Image replaced");
                    }}
                    className="flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-display tracking-widest border border-foreground text-foreground hover:bg-foreground hover:text-background transition-colors"
                  >
                    {uploadingReplace ? <Loader2 size={10} className="animate-spin" /> : <Check size={10} />} YES
                  </button>
                  <button
                    onClick={() => {
                      setPendingReplaceFile(null);
                      if (pendingReplacePreview) URL.revokeObjectURL(pendingReplacePreview);
                      setPendingReplacePreview(null);
                      if (replaceFileRef.current) replaceFileRef.current.value = "";
                    }}
                    className="flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-display tracking-widest border border-border text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <X size={10} /> NO
                  </button>
                </div>
              )}
            </div>

          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="edit-title">Title</Label>
              <Input
                id="edit-title"
                value={modalData.title}
                onChange={(e) => setModalData({ ...modalData, title: e.target.value })}
              />
            </div>
            {group_id ? (
              <div className="grid gap-2">
                <Label htmlFor="edit-notes">Notes <span className="text-[10px] text-muted-foreground/70 font-normal">(per-image note — shown under this image)</span></Label>
                <Textarea
                  id="edit-notes"
                  value={modalData.notes}
                  onChange={(e) => setModalData({ ...modalData, notes: e.target.value })}
                  rows={4}
                />
              </div>
            ) : (
              <>
                <div className="grid gap-2">
                  <Label htmlFor="edit-desc">About Project</Label>
                  <Textarea
                    id="edit-desc"
                    value={modalData.description}
                    onChange={(e) => setModalData({ ...modalData, description: e.target.value })}
                    rows={4}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-date">Date / Year</Label>
                  <Input
                    id="edit-date"
                    value={modalData.project_date}
                    onChange={(e) => setModalData({ ...modalData, project_date: e.target.value })}
                    placeholder="e.g. 2024"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-tags">Tags (comma separated)</Label>
                  <Input
                    id="edit-tags"
                    value={modalData.tags}
                    onChange={(e) => setModalData({ ...modalData, tags: e.target.value })}
                    placeholder="tag1, tag2..."
                  />
                </div>
              </>
            )}
            {showProjectUrl && (
              <>
                <div className="grid gap-2">
                  <Label htmlFor="edit-url">Project URL</Label>
                  <Input
                    id="edit-url"
                    value={modalData.project_url}
                    onChange={(e) => setModalData({ ...modalData, project_url: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
                <div className="grid gap-2">
                  <Label>Project document (.md)</Label>
                  <input
                    ref={mdFileRef}
                    type="file"
                    accept=".md,.markdown,text/markdown,text/plain"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      const text = await file.text();
                      setMdDraft(text);
                      toast.success(`Loaded ${file.name}`);
                    }}
                  />
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => mdFileRef.current?.click()}>
                      <Upload className="w-3.5 h-3.5 mr-1.5" /> Upload .md
                    </Button>
                    {mdDraft ? (
                      <Button type="button" variant="ghost" size="sm" onClick={() => setMdDraft("")}>
                        <X className="w-3.5 h-3.5 mr-1.5" /> Remove
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">No document</span>
                    )}
                  </div>
                  <Textarea
                    value={mdDraft}
                    onChange={(e) => setMdDraft(e.target.value)}
                    rows={6}
                    placeholder="# Project notes in markdown..."
                    className="font-mono text-xs"
                  />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditModalOpen(false)}>Cancel</Button>
            <Button onClick={() => {
              onTitleChange(modalData.title.trim());
              if (group_id) {
                if (onNotesChange) onNotesChange(modalData.notes.trim());
              } else {
                if (onDescriptionChange) onDescriptionChange(modalData.description.trim());
                if (onProjectDateChange) onProjectDateChange(modalData.project_date.trim());
                if (onTagsChange) onTagsChange(modalData.tags.split(",").map(t => t.trim()).filter(Boolean));
              }
              if (showProjectUrl && onProjectUrlChange) onProjectUrlChange(modalData.project_url.trim());
              if (showProjectUrl && onDocMdChange) onDocMdChange(mdDraft.trim() ? mdDraft : null);
              setIsEditModalOpen(false);
            }}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Move to Group Dialog */}
      <Dialog open={isMoveOpen} onOpenChange={setIsMoveOpen}>
        <DialogContent className="sm:max-w-[560px] max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle>Move image to another group</DialogTitle>
            <DialogDescription>Pick a target group. The image will be moved (and its section will update if needed).</DialogDescription>
          </DialogHeader>
          {loadingGroups ? (
            <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
          ) : (
            <div className="grid grid-cols-2 gap-2 max-h-[55vh] overflow-y-auto pr-1">
              {group_id && (
                <button
                  onClick={async () => { await onMoveToGroup?.(null); setIsMoveOpen(false); }}
                  className="col-span-2 flex items-center gap-2 border border-dashed border-border p-2 hover:border-foreground/50 transition-colors text-left"
                >
                  <X size={14} className="text-muted-foreground" />
                  <span className="text-[11px] font-display tracking-widest uppercase text-muted-foreground">Remove from current group</span>
                </button>
              )}
              {availableGroups.filter(g => g.group_id !== group_id).map((g) => (
                <button
                  key={g.group_id}
                  onClick={async () => { await onMoveToGroup?.(g.group_id, g.section, g.subsection); setIsMoveOpen(false); }}
                  className="flex items-center gap-2 border border-border p-2 hover:border-foreground transition-colors text-left"
                >
                  <AdminImage src={g.preview} alt="" className="w-12 h-12 object-cover flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] font-display tracking-widest uppercase text-foreground truncate">{g.sampleTitle}</div>
                    <div className="text-[9px] font-display tracking-widest uppercase text-muted-foreground truncate">
                      {g.section}{g.subsection ? ` · ${g.subsection}` : ""} · {g.count} img
                    </div>
                  </div>
                </button>
              ))}
              {availableGroups.filter(g => g.group_id !== group_id).length === 0 && !group_id && (
                <p className="col-span-2 text-center text-xs text-muted-foreground py-8 font-display tracking-widest">No other groups yet</p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsMoveOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SortableImageCard;

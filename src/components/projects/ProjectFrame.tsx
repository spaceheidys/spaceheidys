import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PROJECT_SANDBOX, buildProjectDocument, loadProjectSave, readSaveMessage, storeProjectSave } from "@/lib/projectSandbox";

interface ProjectFrameProps {
  id: string;
  file: string;
  title: string;
  className?: string;
}

/** Runs one project cut off from the site: its errors, styles, sound and storage stay inside the frame. */
const ProjectFrame = ({ id, file, title, className = "" }: ProjectFrameProps) => {
  const frame = useRef<HTMLIFrameElement>(null);
  const [page, setPage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setPage(null);
    setFailed(false);
    (async () => {
      const [{ data, error }, saved] = await Promise.all([
        supabase.functions.invoke<{ url: string }>("project-file", { body: { id } }),
        loadProjectSave(id),
      ]);
      if (error || !data?.url) throw error || new Error("Project file missing");
      const response = await fetch(data.url);
      if (!response.ok) throw new Error("Project file missing");
      const html = await response.text();
      if (active) setPage(buildProjectDocument(html, saved));
    })().catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [id, file, attempt]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!frame.current || event.source !== frame.current.contentWindow) return;
      const save = readSaveMessage(event.data);
      if (save) storeProjectSave(id, save);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [id]);

  if (failed) return (
    <div role="alert" className={`flex flex-col items-center justify-center gap-4 bg-background text-foreground ${className}`}>
      <p className="font-display text-sm tracking-[0.2em] uppercase text-center px-4">This project is not available</p>
      <button type="button" onClick={() => setAttempt((n) => n + 1)}
        className="border border-border px-4 py-2 font-display text-xs tracking-[0.2em] uppercase hover:border-foreground transition-colors">
        Try again
      </button>
    </div>
  );

  if (page === null) return (
    <div role="status" className={`flex items-center justify-center bg-background text-foreground ${className}`}>
      <span className="font-display text-sm tracking-[0.2em] uppercase animate-pulse">Loading…</span>
    </div>
  );

  return (
    <iframe ref={frame} title={title} srcDoc={page} sandbox={PROJECT_SANDBOX}
      allow="fullscreen *; autoplay *; microphone *; camera *; clipboard-write *; gamepad *"
      className={`border-0 bg-background ${className}`} />
  );
};

export default ProjectFrame;

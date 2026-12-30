import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import ProjectFrame from "@/components/projects/ProjectFrame";

/** Full-window view of one PROJECTS V2 project, opened from "Visit Project". */
const ProjectPage = () => {
  const { id = "" } = useParams();
  const { data, isLoading } = useQuery({
    queryKey: ["project-v2", id],
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data, error } = await supabase.from("portfolio_items")
        .select("id, title, project_file").eq("id", id).eq("section", "projects_v2").eq("is_visible", true).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (!data?.title) return;
    const previous = document.title;
    document.title = `${data.title} — SPACEHEIDYS`;
    return () => { document.title = previous; };
  }, [data?.title]);

  if (data?.project_file) return (
    <main className="fixed inset-0 bg-background">
      <h1 className="sr-only">{data.title}</h1>
      <ProjectFrame id={data.id} file={data.project_file} title={data.title} className="w-full h-full" />
    </main>
  );

  return (
    <main className="min-h-[100svh] bg-background text-foreground flex flex-col items-center justify-center gap-6 px-4">
      <h1 className="font-display text-sm tracking-[0.2em] uppercase text-center">
        {isLoading ? "Loading…" : "This project is not available"}
      </h1>
      {!isLoading && (
        <Link to="/" className="border border-border px-4 py-2 font-display text-xs tracking-[0.2em] uppercase hover:border-foreground transition-colors">
          Back to site
        </Link>
      )}
    </main>
  );
};

export default ProjectPage;

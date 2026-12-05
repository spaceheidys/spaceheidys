import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface SectionContent {
  id: string;
  key: string;
  content: string;
  display_duration: number | null;
}

export function useSectionContent() {
  const [items, setItems] = useState<SectionContent[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = async () => {
    const { data } = await supabase
      .from("section_content")
      .select("id, key, content, display_duration");
    if (data) setItems(data as SectionContent[]);
    setLoading(false);
  };

  useEffect(() => { fetch(); }, []);
  useEffect(() => {
    const onUpdated = () => { fetch(); };
    window.addEventListener("admin-images-updated", onUpdated);
    return () => window.removeEventListener("admin-images-updated", onUpdated);
  }, []);

  const get = (key: string) => items.find((i) => i.key === key)?.content ?? "";

  const getDuration = (key: string): number | null => {
    const item = items.find((i) => i.key === key);
    return item?.display_duration ?? null;
  };

  const update = async (key: string, content: string) => {
    const existing = items.find((i) => i.key === key);
    if (existing) {
      await supabase
        .from("section_content")
        .update({ content, updated_at: new Date().toISOString() })
        .eq("key", key);
      setItems((prev) => prev.map((i) => (i.key === key ? { ...i, content } : i)));
    } else {
      const { data } = await supabase
        .from("section_content")
        .insert({ key, content })
        .select()
        .single();
      if (data) setItems((prev) => [...prev, data as SectionContent]);
    }
  };

  const updateDuration = async (key: string, duration: number | null) => {
    const existing = items.find((i) => i.key === key);
    if (existing) {
      await supabase
        .from("section_content")
        .update({ display_duration: duration, updated_at: new Date().toISOString() } as any)
        .eq("key", key);
      setItems((prev) => prev.map((i) => (i.key === key ? { ...i, display_duration: duration } : i)));
    } else {
      const { data } = await supabase
        .from("section_content")
        .insert({ key, content: "", display_duration: duration })
        .select()
        .single();
      if (data) setItems((prev) => [...prev, data as SectionContent]);
    }
  };

  return { items, loading, get, getDuration, update, updateDuration, refetch: fetch };
}

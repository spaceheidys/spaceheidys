ALTER TABLE public.portfolio_items ADD COLUMN project_file text;
COMMENT ON COLUMN public.portfolio_items.project_file IS 'Path of a self-contained HTML project in the project-files bucket';
ALTER TABLE public.portfolio_items DROP CONSTRAINT portfolio_items_section_check;
ALTER TABLE public.portfolio_items ADD CONSTRAINT portfolio_items_section_check CHECK (section = ANY (ARRAY['gallery'::text, 'projects'::text, 'projects_v2'::text, 'skills'::text, 'archive'::text]));
INSERT INTO public.section_settings (section, is_visible, sort_order, label, label_jp) VALUES ('projects_v2', true, 3, 'PROJECTS V2', 'プロジェクト') ON CONFLICT (section) DO NOTHING;
CREATE POLICY "Admins can read project files" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'project-files' AND public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins can upload project files" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'project-files' AND public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins can update project files" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'project-files' AND public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (bucket_id = 'project-files' AND public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins can delete project files" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'project-files' AND public.has_role(auth.uid(), 'admin'::public.app_role));
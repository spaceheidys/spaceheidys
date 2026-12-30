-- Yes/no helpers: they run as owner because visitors can no longer read hidden settings rows.
CREATE OR REPLACE FUNCTION public.section_is_public(_section text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT is_visible FROM public.section_settings WHERE section = _section), true);
$$;

CREATE OR REPLACE FUNCTION public.about_is_public()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.section_is_public('about')
    AND NOT EXISTS (SELECT 1 FROM public.section_content WHERE key = 'about_no_access' AND content = 'true');
$$;

CREATE OR REPLACE FUNCTION public.shop_is_public()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.section_content WHERE key = 'shop_visible' AND content = 'true');
$$;

REVOKE EXECUTE ON FUNCTION public.section_is_public(text), public.about_is_public(), public.shop_is_public() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.section_is_public(text), public.about_is_public(), public.shop_is_public() TO anon, authenticated, service_role;

ALTER POLICY "Anyone can view visible portfolio items" ON public.portfolio_items
  USING ((is_visible AND public.section_is_public(section)) OR public.has_role(auth.uid(), 'admin'::public.app_role));

ALTER POLICY "Anyone can view visible skills" ON public.skills
  USING ((is_visible AND (SELECT public.section_is_public('skills'))) OR public.has_role(auth.uid(), 'admin'::public.app_role));

ALTER POLICY "Anyone can view visible capabilities" ON public.capabilities
  USING ((is_visible AND (SELECT public.about_is_public())) OR public.has_role(auth.uid(), 'admin'::public.app_role));

ALTER POLICY "Anyone can view visible shop items" ON public.shop_items
  USING ((visible AND (SELECT public.shop_is_public())) OR public.has_role(auth.uid(), 'admin'::public.app_role));

ALTER POLICY "Anyone can view section settings" ON public.section_settings
  USING (is_visible OR public.has_role(auth.uid(), 'admin'::public.app_role));

ALTER POLICY "Anyone can view page backgrounds" ON public.page_backgrounds
  USING (is_active OR public.has_role(auth.uid(), 'admin'::public.app_role));

ALTER POLICY "Anyone can view section content" ON public.section_content
  USING (
    CASE key
      WHEN 'about' THEN (SELECT public.about_is_public())
      WHEN 'skills_description' THEN (SELECT public.section_is_public('skills'))
      ELSE true
    END
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  );

CREATE POLICY "Admins can read hidden portfolio images" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'portfolio-hidden' AND public.has_role(auth.uid(), 'admin'::public.app_role));
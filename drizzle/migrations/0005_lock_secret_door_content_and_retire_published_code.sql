DROP POLICY IF EXISTS "Public can read quadrants" ON public.secret_door_quadrants;

-- Retire the visitor code published in the first migration; a code chosen by the admin is untouched.
UPDATE public.secret_door_settings
SET secret_code_hash = NULL, updated_at = now()
WHERE secret_code_hash IS NOT NULL
  AND public.verify_secret_door_code('Letmein');

-- Only the verify-secret-code function (service role) may test codes, so its attempt limit cannot be skipped.
REVOKE EXECUTE ON FUNCTION public.verify_secret_door_code(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_secret_door_code(text) TO service_role;
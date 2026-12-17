-- Prevent recursive RLS evaluation in strict platform-admin checks.
-- The helper reads only the caller's own role and returns a boolean; it exposes no profile data.
CREATE OR REPLACE FUNCTION public.is_platform_admin_only()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles AS p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
  );
$function$;

REVOKE ALL ON FUNCTION public.is_platform_admin_only() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_platform_admin_only() FROM anon;
GRANT EXECUTE ON FUNCTION public.is_platform_admin_only() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_platform_admin_only() TO service_role;

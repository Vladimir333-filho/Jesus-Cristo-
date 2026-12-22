-- Return only the pending-investor aggregate to the strict platform admin.
-- SECURITY DEFINER avoids exposing investor rows or weakening their RLS/MFA policies.
CREATE OR REPLACE FUNCTION public.admin_pending_investor_count()
RETURNS bigint
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_count bigint;
BEGIN
  IF NOT public.is_platform_admin_only() THEN
    RAISE EXCEPTION 'Apenas a administração da plataforma pode consultar este indicador.'
      USING ERRCODE = '42501';
  END IF;

  SELECT count(*) INTO v_count
  FROM public.investor_profiles ip
  WHERE ip.verification_status = 'pending';

  RETURN v_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_pending_investor_count() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_pending_investor_count() FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_pending_investor_count() TO authenticated;

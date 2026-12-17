DROP POLICY IF EXISTS access_audit_read_scope ON public.access_audit;

CREATE POLICY access_audit_read_scope
ON public.access_audit
FOR SELECT
TO authenticated
USING ((SELECT public.can_manage_connect_country(country_code)));

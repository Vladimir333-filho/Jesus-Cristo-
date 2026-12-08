-- Pin every remaining SECURITY DEFINER routine with a non-empty search_path.
-- All application relations and auth helpers in these routines are schema-qualified.
-- This preserves their existing ownership, SECURITY DEFINER mode, and EXECUTE ACLs.
ALTER FUNCTION public.accept_connect_manager_invitation(text) SET search_path = '';
ALTER FUNCTION public.can_manage_connect_country(text) SET search_path = '';
ALTER FUNCTION public.audit_connect_africa_change() SET search_path = '';
ALTER FUNCTION public.audit_connect_manager_invitation() SET search_path = '';
ALTER FUNCTION public.guard_investment_interest_workflow() SET search_path = '';
ALTER FUNCTION public.guard_investment_opportunity_workflow() SET search_path = '';
ALTER FUNCTION public.handle_new_user() SET search_path = '';
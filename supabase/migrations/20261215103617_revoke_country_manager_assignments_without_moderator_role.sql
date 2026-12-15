WITH deactivated AS (
  UPDATE public.connect_manager_assignments a
     SET status = 'revoked', updated_at = now()
   WHERE a.status = 'active'
     AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = a.user_id AND p.role = 'moderator')
  RETURNING a.id, a.user_id, a.country_code, a.manager_role
)
INSERT INTO public.access_audit (actor_id, action, resource, resource_id, country_code, metadata)
SELECT NULL, 'invalid_country_manager_assignment_revoked', 'connect_manager_assignments', d.id::text, d.country_code,
       jsonb_build_object('user_id', d.user_id, 'manager_role', d.manager_role,
                          'reason', 'Active country manager assignments require a moderator profile.')
FROM deactivated d;
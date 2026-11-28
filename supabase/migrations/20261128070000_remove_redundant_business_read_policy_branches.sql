-- Remove only the owner/admin branches duplicated by businesses_owner_read.
-- The manager-country assignment branch remains unchanged in meaning.
-- The union of SELECT access remains:
--   * owners and platform admins/moderators: businesses_owner_read
--   * active national_admin/connect_manager assignments: this policy
--   * approved + verified public businesses: businesses_public_approved
-- No rows, grants, policy names, or non-SELECT policies are changed.

BEGIN;

ALTER POLICY businesses_manager_country_scope
  ON public.businesses
  USING (
    EXISTS (
      SELECT 1
      FROM public.connect_manager_assignments AS a
      WHERE a.user_id = (SELECT auth.uid())
        AND a.country_code = businesses.country_code
        AND a.status = 'active'
        AND a.manager_role IN ('national_admin', 'connect_manager')
    )
  );

COMMIT;

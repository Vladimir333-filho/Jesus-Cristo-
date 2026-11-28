-- Rollback for 20261128070000_remove_redundant_business_read_policy_branches.sql.
-- Restores the exact production predicate captured before the branch migration.
-- No rows, grants, or other policies are changed.

BEGIN;

ALTER POLICY businesses_manager_country_scope
  ON public.businesses
  USING (
    is_platform_admin()
    OR owner_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.connect_manager_assignments AS a
      WHERE a.user_id = (SELECT auth.uid())
        AND a.country_code = businesses.country_code
        AND a.status = 'active'
        AND a.manager_role IN ('national_admin', 'connect_manager')
    )
  );

COMMIT;

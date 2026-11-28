-- Regression check for P10: an interest request must reference the same
-- investor profile that owns the published opportunity.
-- Read-only catalogue assertions; safe to run against staging or production.
DO $test$
DECLARE
  v_policy record;
  v_rls_enabled boolean;
  v_check text;
BEGIN
  SELECT c.relrowsecurity
    INTO v_rls_enabled
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'investment_interest_requests';

  IF v_rls_enabled IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'P10 regression: RLS is not enabled on investment_interest_requests';
  END IF;

  SELECT roles, with_check
    INTO v_policy
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'investment_interest_requests'
    AND policyname = 'investment_interest_insert'
    AND cmd = 'INSERT';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'P10 regression: investment_interest_insert policy is missing';
  END IF;

  IF NOT ('authenticated' = ANY(v_policy.roles)) THEN
    RAISE EXCEPTION 'P10 regression: INSERT policy must be scoped to authenticated';
  END IF;

  v_check := regexp_replace(coalesce(v_policy.with_check, ''), '\\s+', ' ', 'g');

  IF position('o.investor_profile_id = investment_interest_requests.investor_profile_id' IN v_check) = 0 THEN
    RAISE EXCEPTION 'P10 regression: policy does not bind request to opportunity investor_profile_id';
  END IF;

  IF position('o.investor_profile_id = o.investor_profile_id' IN v_check) > 0 THEN
    RAISE EXCEPTION 'P10 regression: tautological profile comparison remains';
  END IF;

  IF position('p.verification_status = ''verified''' IN v_check) = 0
     OR position('o.status = ''published''' IN v_check) = 0
     OR position('p.visibility = ''public''' IN v_check) = 0 THEN
    RAISE EXCEPTION 'P10 regression: publication, visibility, or verification constraints are missing';
  END IF;

  RAISE NOTICE 'P10 regression checks passed: RLS and profile binding are enforced.';
END
$test$;

-- Investor profile and investment-interest workflow regression checks.
-- Read-only catalogue assertions; run after P10 is applied to the target DB.
DO $test$
DECLARE
 v_table text;
 v_rls boolean;
 v_def text;
 v_trigger_count integer;
BEGIN
 FOREACH v_table IN ARRAY ARRAY['investor_profiles','investment_opportunities','investment_interest_requests']
 LOOP
  SELECT c.relrowsecurity INTO v_rls
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname=v_table;
  IF v_rls IS DISTINCT FROM true THEN
   RAISE EXCEPTION 'Investor RLS is not enabled on %',v_table;
  END IF;
 END LOOP;

 SELECT with_check INTO v_def FROM pg_policies
 WHERE schemaname='public' AND tablename='investor_profiles'
 AND policyname='investor_profiles_insert' AND cmd='INSERT';
 IF v_def IS NULL OR position('user_id' IN v_def)=0 THEN
  RAISE EXCEPTION 'Investor profile creation must be bound to authenticated owner';
 END IF;

 SELECT with_check INTO v_def FROM pg_policies
 WHERE schemaname='public' AND tablename='investment_opportunities'
 AND policyname='investment_opportunities_insert' AND cmd='INSERT';
 IF v_def IS NULL OR position('created_by' IN v_def)=0
 OR position('user_id' IN v_def)=0 OR position('verified' IN v_def)=0 THEN
  RAISE EXCEPTION 'Investment opportunity creation must require the verified profile owner';
 END IF;

 SELECT with_check INTO v_def FROM pg_policies
 WHERE schemaname='public' AND tablename='investment_interest_requests'
 AND policyname='investment_interest_insert' AND cmd='INSERT';
 IF v_def IS NULL OR position('requester_user_id' IN v_def)=0
 OR position('investment_interest_requests.investor_profile_id' IN v_def)=0
 OR position('o.investor_profile_id = investment_interest_requests.investor_profile_id' IN v_def)=0
 OR position('published' IN v_def)=0 OR position('verified' IN v_def)=0
 OR position('o.investor_profile_id = o.investor_profile_id' IN v_def)>0 THEN
  RAISE EXCEPTION 'Investment-interest request must bind to the exact published opportunity investor profile (P10)';
 END IF;

 SELECT count(*) INTO v_trigger_count FROM pg_trigger t
 JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname='public' AND c.relname='investor_profiles'
 AND t.tgname='guard_investor_profile_verification' AND NOT t.tgisinternal;
 IF v_trigger_count<>1 THEN RAISE EXCEPTION 'Investor verification guard is missing'; END IF;

 SELECT count(*) INTO v_trigger_count FROM pg_trigger t
 JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname='public' AND c.relname='investment_opportunities'
 AND t.tgname='guard_investment_opportunity_workflow' AND NOT t.tgisinternal;
 IF v_trigger_count<>1 THEN RAISE EXCEPTION 'Investment opportunity workflow guard is missing'; END IF;

 RAISE NOTICE 'Investor workflow RLS checks passed.';
END
$test$;

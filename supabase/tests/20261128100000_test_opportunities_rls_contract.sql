-- Commercial opportunities RLS/workflow regression checks.
-- Read-only catalogue assertions; no business or financial rows are modified.
DO $test$
DECLARE
  v_rls boolean;
  v_def text;
  v_trigger_count integer;
BEGIN
  SELECT c.relrowsecurity INTO v_rls
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='business_opportunities';
  IF v_rls IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Opportunities RLS is not enabled';
  END IF;

  SELECT c.relrowsecurity INTO v_rls
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='opportunity_participants';
  IF v_rls IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Opportunity participants RLS is not enabled';
  END IF;

  SELECT with_check INTO v_def FROM pg_policies
  WHERE schemaname='public' AND tablename='business_opportunities'
    AND policyname='business_opportunities_owner_insert' AND cmd='INSERT';
  IF v_def IS NULL OR position('created_by' IN v_def)=0
     OR position('owner_id' IN v_def)=0
     OR position('approved' IN v_def)=0
     OR position('verified' IN v_def)=0 THEN
    RAISE EXCEPTION 'Opportunity creation must bind creator and approved/verified business owner';
  END IF;

  SELECT with_check INTO v_def FROM pg_policies
  WHERE schemaname='public' AND tablename='opportunity_participants'
    AND policyname='opportunity_participants_create_verified_owner' AND cmd='INSERT';
  IF v_def IS NULL OR position('requested_by' IN v_def)=0
     OR position('owner_id' IN v_def)=0
     OR position('published' IN v_def)=0
     OR position('approved' IN v_def)=0
     OR position('verified' IN v_def)=0 THEN
    RAISE EXCEPTION 'Applications must be submitted by verified business owners to published opportunities';
  END IF;

  SELECT count(*) INTO v_trigger_count
  FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='business_opportunities'
    AND t.tgname='business_opportunity_update_guard' AND NOT t.tgisinternal;
  IF v_trigger_count<>1 THEN
    RAISE EXCEPTION 'Opportunity update guard trigger is missing';
  END IF;

  SELECT count(*) INTO v_trigger_count
  FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='opportunity_participants'
    AND t.tgname='opportunity_participant_transition_guard' AND NOT t.tgisinternal;
  IF v_trigger_count<>1 THEN
    RAISE EXCEPTION 'Participant transition guard trigger is missing';
  END IF;


  SELECT count(*) INTO v_trigger_count
  FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='business_opportunities'
    AND t.tgname='business_opportunity_insert_guard' AND NOT t.tgisinternal;
  IF v_trigger_count<>1 THEN
    RAISE EXCEPTION 'Opportunity insert guard must force new records to draft';
  END IF;
  RAISE NOTICE 'Commercial opportunities RLS/workflow checks passed.';
END
$test$;

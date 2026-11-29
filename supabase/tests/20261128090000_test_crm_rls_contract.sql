-- CRM RLS contract regression checks.
-- Read-only catalogue assertions; this file does not insert, update or delete data.
DO $test$
DECLARE
  v_table text;
  v_rls boolean;
  v_policy text;
  v_definition text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY['business_customers','business_catalog_items','leads']
  LOOP
    SELECT c.relrowsecurity INTO v_rls
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = v_table;

    IF v_rls IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'CRM RLS regression: RLS is not enabled on %', v_table;
    END IF;
  END LOOP;

  SELECT with_check INTO v_definition
  FROM pg_policies
  WHERE schemaname='public' AND tablename='business_customers'
    AND policyname='business_customers_owner_insert' AND cmd='INSERT';

  IF v_definition IS NULL
     OR position('business_id' IN v_definition)=0
     OR position('created_by' IN v_definition)=0 THEN
    RAISE EXCEPTION 'CRM RLS regression: customer insert must bind owner business and creator';
  END IF;

  SELECT qual INTO v_definition
  FROM pg_policies
  WHERE schemaname='public' AND tablename='business_catalog_items'
    AND policyname='business_catalog_owner_admin_read' AND cmd='SELECT';

  IF v_definition IS NULL OR position('business_id' IN v_definition)=0
     OR position('owner_id' IN v_definition)=0 THEN
    RAISE EXCEPTION 'CRM RLS regression: catalog private read must be owner scoped';
  END IF;

  SELECT with_check INTO v_definition
  FROM pg_policies
  WHERE schemaname='public' AND tablename='leads'
    AND policyname='leads_public_submit_approved' AND cmd='INSERT';

  IF v_definition IS NULL
     OR position('status = ''new''' IN v_definition)=0
     OR position('source = ''website''' IN v_definition)=0
     OR position('approved' IN v_definition)=0
     OR position('verified' IN v_definition)=0 THEN
    RAISE EXCEPTION 'CRM RLS regression: public lead submission must remain new and target approved verified businesses';
  END IF;

  SELECT qual INTO v_definition
  FROM pg_policies
  WHERE schemaname='public' AND tablename='leads'
    AND policyname='leads_owner_admin_update' AND cmd='UPDATE';

  IF v_definition IS NULL OR position('business_id' IN v_definition)=0
     OR position('owner_id' IN v_definition)=0 THEN
    RAISE EXCEPTION 'CRM RLS regression: lead updates must remain owner scoped';
  END IF;


  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_class c ON c.oid=t.tgrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='business_customers'
      AND t.tgname='guard_business_customer_integrity' AND NOT t.tgisinternal
  ) THEN
    RAISE EXCEPTION 'CRM customer identity guard trigger is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_class c ON c.oid=t.tgrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='business_catalog_items'
      AND t.tgname='guard_business_catalog_governance' AND NOT t.tgisinternal
  ) THEN
    RAISE EXCEPTION 'CRM catalog governance guard trigger is missing';
  END IF;
  RAISE NOTICE 'CRM RLS contract checks passed.';
END
$test$;

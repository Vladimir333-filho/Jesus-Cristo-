-- Registration and verification release contract.
-- Read-only catalogue assertions; no business or private legal data is modified.
-- Run after P12 (audited moderation) and P18 (atomic private registration).
DO $test$
DECLARE
  v_oid oid;
  v_definer boolean;
  v_config text[];
  v_definition text;
  v_rls boolean;
BEGIN
  SELECT c.relrowsecurity INTO v_rls
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='business_private';
  IF v_rls IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Private business legal data must remain protected by RLS';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='business_private'
      AND policyname='business_private_owner_admin'
      AND cmd='ALL'
      AND qual ILIKE '%owner_id%'
      AND with_check ILIKE '%owner_id%'
  ) THEN
    RAISE EXCEPTION 'Private business data must remain owner/admin scoped';
  END IF;

  SELECT p.oid,p.prosecdef,p.proconfig
    INTO v_oid,v_definer,v_config
  FROM pg_proc p
  WHERE p.oid=to_regprocedure('public.register_business_with_private(jsonb,jsonb)');
  IF v_oid IS NULL OR v_definer IS DISTINCT FROM false
     OR NOT ('search_path=""'=ANY(COALESCE(v_config,ARRAY[]::text[]))) THEN
    RAISE EXCEPTION 'Atomic registration RPC must exist as SECURITY INVOKER with empty search_path';
  END IF;
  IF NOT has_function_privilege('authenticated',v_oid,'EXECUTE')
     OR has_function_privilege('anon',v_oid,'EXECUTE') THEN
    RAISE EXCEPTION 'Atomic registration RPC grants must be authenticated-only';
  END IF;

  SELECT p.oid,p.prosecdef,p.proconfig
    INTO v_oid,v_definer,v_config
  FROM pg_proc p
  WHERE p.oid=to_regprocedure('public.update_pending_business_with_private(uuid,jsonb,jsonb)');
  IF v_oid IS NULL OR v_definer IS DISTINCT FROM false
     OR NOT ('search_path=""'=ANY(COALESCE(v_config,ARRAY[]::text[]))) THEN
    RAISE EXCEPTION 'Pending registration update RPC must exist as SECURITY INVOKER with empty search_path';
  END IF;
  IF NOT has_function_privilege('authenticated',v_oid,'EXECUTE')
     OR has_function_privilege('anon',v_oid,'EXECUTE') THEN
    RAISE EXCEPTION 'Pending registration update RPC grants must be authenticated-only';
  END IF;

  SELECT p.oid,p.prosecdef,p.proconfig,pg_get_functiondef(p.oid)
    INTO v_oid,v_definer,v_config,v_definition
  FROM pg_proc p
  WHERE p.oid=to_regprocedure('public.admin_transition_business_state(uuid,text,text,text)');
  IF v_oid IS NULL OR v_definer IS DISTINCT FROM false
     OR NOT ('search_path=""'=ANY(COALESCE(v_config,ARRAY[]::text[])))
     OR position('is_platform_admin_only' IN v_definition)=0
     OR position('app.business_audit_reason' IN v_definition)=0 THEN
    RAISE EXCEPTION 'Business moderation RPC must be audited, admin-only and SECURITY INVOKER';
  END IF;
  IF NOT has_function_privilege('authenticated',v_oid,'EXECUTE')
     OR has_function_privilege('anon',v_oid,'EXECUTE') THEN
    RAISE EXCEPTION 'Business moderation RPC grants must be authenticated-only';
  END IF;

  RAISE NOTICE 'Registration and verification release contract checks passed.';
END
$test$;

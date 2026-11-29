-- Read-only contract for private talent contact/CV isolation.
DO $$
DECLARE
  v_config text[];
  v_def text;
  v_policy_count integer;
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.talent_profile_private'::regclass) THEN
    RAISE EXCEPTION 'RLS must be enabled on talent_profile_private';
  END IF;

  IF has_table_privilege('anon', 'public.talent_profile_private', 'SELECT')
     OR has_table_privilege('anon', 'public.talent_profile_private', 'INSERT')
     OR has_table_privilege('anon', 'public.talent_profile_private', 'UPDATE')
     OR has_table_privilege('anon', 'public.talent_profile_private', 'DELETE') THEN
    RAISE EXCEPTION 'Anonymous users must have no private talent table access';
  END IF;

  IF has_column_privilege('authenticated', 'public.talent_profiles', 'contact_email', 'SELECT')
     OR has_column_privilege('authenticated', 'public.talent_profiles', 'cv_path', 'SELECT')
     OR has_column_privilege('anon', 'public.talent_profiles', 'contact_email', 'SELECT')
     OR has_column_privilege('anon', 'public.talent_profiles', 'cv_path', 'SELECT') THEN
    RAISE EXCEPTION 'Client roles must not select legacy private talent columns';
  END IF;
  IF has_column_privilege('authenticated', 'public.talent_profiles', 'contact_email', 'INSERT')
     OR has_column_privilege('authenticated', 'public.talent_profiles', 'cv_path', 'INSERT')
     OR has_column_privilege('authenticated', 'public.talent_profiles', 'contact_email', 'UPDATE')
     OR has_column_privilege('authenticated', 'public.talent_profiles', 'cv_path', 'UPDATE') THEN
    RAISE EXCEPTION 'Authenticated users must not write legacy private talent columns';
  END IF;
  IF NOT has_column_privilege('authenticated', 'public.talent_profiles', 'full_name', 'SELECT')
     OR NOT has_column_privilege('authenticated', 'public.talent_profiles', 'biography', 'SELECT') THEN
    RAISE EXCEPTION 'Public talent fields must remain selectable';
  END IF;
  IF has_table_privilege('authenticated', 'public.talent_profiles', 'SELECT') THEN
    RAISE EXCEPTION 'Talent profile table-level SELECT must remain revoked; use safe column grants';
  END IF;

  SELECT count(*) INTO v_policy_count
  FROM pg_policies
  WHERE schemaname='public' AND tablename='talent_profile_private'
    AND policyname IN (
      'talent_profile_private_read',
      'talent_profile_private_insert',
      'talent_profile_private_update',
      'talent_profile_private_delete'
    );
  IF v_policy_count <> 4 THEN
    RAISE EXCEPTION 'All four owner/admin private-data policies must exist';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='talent_profile_private'
      AND policyname='talent_profile_private_read' AND cmd='SELECT'
      AND qual ILIKE '%user_id =%' AND qual ILIKE '%is_platform_admin_only%'
  ) THEN
    RAISE EXCEPTION 'Private talent read must be owner/admin scoped';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='talent_profile_private'
      AND policyname='talent_profile_private_insert' AND cmd='INSERT'
      AND with_check ILIKE '%user_id =%' AND with_check ILIKE '%talent_profiles%'
  ) THEN
    RAISE EXCEPTION 'Private talent insert must bind the row to its profile owner';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='talent_profile_private'
      AND policyname='talent_profile_private_update' AND cmd='UPDATE'
      AND qual ILIKE '%user_id =%' AND with_check ILIKE '%user_id =%'
  ) THEN
    RAISE EXCEPTION 'Private talent update must be owner/admin scoped';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='talent_profile_private'
      AND policyname='talent_profile_private_delete' AND cmd='DELETE'
      AND qual ILIKE '%user_id =%'
  ) THEN
    RAISE EXCEPTION 'Private talent delete must be owner/admin scoped';
  END IF;

  SELECT pg_get_functiondef('public.guard_talent_profile_private_identity()'::regprocedure)
    INTO v_def;
  SELECT proconfig INTO v_config
  FROM pg_proc WHERE oid='public.guard_talent_profile_private_identity()'::regprocedure;

  IF position('talent_profiles' IN v_def)=0
     OR position('identity is immutable' IN v_def)=0
     OR position('auth.uid()) IS NOT NULL' IN v_def)=0 THEN
    RAISE EXCEPTION 'Private talent identity guard is incomplete or blocks trusted migration context';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM unnest(COALESCE(v_config, ARRAY[]::text[])) AS cfg
    WHERE cfg='search_path=""'
  ) THEN
    RAISE EXCEPTION 'Private talent identity trigger must use an empty search_path';
  END IF;
  IF has_function_privilege('authenticated','public.guard_talent_profile_private_identity()','EXECUTE') THEN
    RAISE EXCEPTION 'Clients must not execute the private identity trigger function directly';
  END IF;
END;
$$;

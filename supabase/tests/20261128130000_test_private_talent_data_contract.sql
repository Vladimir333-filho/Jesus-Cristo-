-- Read-only contract for private talent contact/CV isolation.
DO $$
DECLARE
  v_config text[];
  v_def text;
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.talent_profile_private'::regclass) THEN
    RAISE EXCEPTION 'RLS must be enabled on talent_profile_private';
  END IF;

  IF has_column_privilege('authenticated', 'public.talent_profiles', 'contact_email', 'SELECT')
     OR has_column_privilege('authenticated', 'public.talent_profiles', 'cv_path', 'SELECT') THEN
    RAISE EXCEPTION 'Authenticated users must not select legacy private talent columns';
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

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='talent_profile_private'
      AND policyname='talent_profile_private_read'
      AND qual ILIKE '%user_id =%'
      AND qual ILIKE '%is_platform_admin_only%'
  ) THEN
    RAISE EXCEPTION 'Private talent data must be owner/admin scoped';
  END IF;

  SELECT pg_get_functiondef('public.guard_talent_profile_private_identity()'::regprocedure)
    INTO v_def;
  SELECT proconfig INTO v_config
  FROM pg_proc WHERE oid='public.guard_talent_profile_private_identity()'::regprocedure;

  IF position('talent_profiles' IN v_def)=0
     OR position('identity is immutable' IN v_def)=0 THEN
    RAISE EXCEPTION 'Private talent identity guard is incomplete';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM unnest(COALESCE(v_config, ARRAY[]::text[])) AS cfg
    WHERE cfg='search_path=""'
  ) THEN
    RAISE EXCEPTION 'Private talent identity trigger must use an empty search_path';
  END IF;
END;
$$;

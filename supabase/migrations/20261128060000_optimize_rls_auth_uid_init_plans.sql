-- Optimize direct auth.uid() calls in existing RLS policies.
-- This migration changes query planning only: it preserves policy roles,
-- commands, USING predicates and WITH CHECK predicates semantically.
--
-- Guardrails:
--   * Only public policies containing auth.uid() without an existing scalar
--     SELECT wrapper are touched.
--   * Every target must be assigned only to authenticated.
--   * 69 targets are expected after P10 has already optimized
--     investment_interest_insert and P11 adds its owner policy pre-wrapped.
--   * Any schema drift aborts the migration rather than applying a partial rewrite.
--   * No policies are dropped or recreated; policy names and grants are preserved.

BEGIN;

DO $migration$
DECLARE
  v_policy record;
  v_target_count integer := 0;
  v_rewritten_using text;
  v_rewritten_check text;
  v_using_clause text;
  v_check_clause text;
BEGIN
  FOR v_policy IN
    SELECT
      schemaname,
      tablename,
      policyname,
      roles,
      qual,
      with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (coalesce(qual, '') || ' ' || coalesce(with_check, ''))
          ~* 'auth\.uid\s*\(\s*\)'
      AND (coalesce(qual, '') || ' ' || coalesce(with_check, ''))
          !~* '\(\s*SELECT\s+auth\.uid\s*\('
    ORDER BY tablename, policyname
  LOOP
    v_target_count := v_target_count + 1;

    IF v_policy.roles IS DISTINCT FROM ARRAY['authenticated']::name[] THEN
      RAISE EXCEPTION
        'RLS optimization aborted: unexpected roles % on %.%',
        v_policy.roles, v_policy.tablename, v_policy.policyname;
    END IF;

    v_rewritten_using := CASE
      WHEN v_policy.qual IS NULL THEN NULL
      ELSE regexp_replace(
        v_policy.qual,
        'auth\.uid\s*\(\s*\)',
        '(select auth.uid())',
        'gi'
      )
    END;

    v_rewritten_check := CASE
      WHEN v_policy.with_check IS NULL THEN NULL
      ELSE regexp_replace(
        v_policy.with_check,
        'auth\.uid\s*\(\s*\)',
        '(select auth.uid())',
        'gi'
      )
    END;

    IF v_rewritten_using IS NOT DISTINCT FROM v_policy.qual
       AND v_rewritten_check IS NOT DISTINCT FROM v_policy.with_check THEN
      RAISE EXCEPTION
        'RLS optimization aborted: no direct auth.uid() replacement in %.%',
        v_policy.tablename, v_policy.policyname;
    END IF;

    v_using_clause := CASE
      WHEN v_policy.qual IS NULL THEN ''
      ELSE format(' USING (%s)', v_rewritten_using)
    END;

    v_check_clause := CASE
      WHEN v_policy.with_check IS NULL THEN ''
      ELSE format(' WITH CHECK (%s)', v_rewritten_check)
    END;

    EXECUTE format(
      'ALTER POLICY %I ON %I.%I%s%s',
      v_policy.policyname,
      v_policy.schemaname,
      v_policy.tablename,
      v_using_clause,
      v_check_clause
    );
  END LOOP;

  IF v_target_count <> 69 THEN
    RAISE EXCEPTION
      'RLS optimization aborted: expected 69 direct auth.uid() policies after P10/P11, found %',
      v_target_count;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (coalesce(qual, '') || ' ' || coalesce(with_check, ''))
          ~* 'auth\.uid\s*\(\s*\)'
      AND (coalesce(qual, '') || ' ' || coalesce(with_check, ''))
          !~* '\(\s*SELECT\s+auth\.uid\s*\('
  ) THEN
    RAISE EXCEPTION 'RLS optimization aborted: direct auth.uid() calls remain';
  END IF;
END
$migration$;

COMMIT;

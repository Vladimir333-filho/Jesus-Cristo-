-- Performance-only RLS optimization.
-- Wrap request-scoped auth helpers in scalar subqueries so PostgreSQL can
-- evaluate them once per statement instead of once per scanned row.
-- Authorization expressions and policy roles/actions remain unchanged.

DO $$
DECLARE
  p record;
  v_using text;
  v_check text;
  v_sql text;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (
        coalesce(qual, '') ~* 'auth\.(uid|jwt|role|email)\s*\('
        OR coalesce(with_check, '') ~* 'auth\.(uid|jwt|role|email)\s*\('
      )
  LOOP
    v_using := p.qual;
    v_check := p.with_check;

    IF v_using IS NOT NULL THEN
      v_using := replace(v_using, 'auth.uid()', '(select auth.uid())');
      v_using := replace(v_using, 'auth.jwt()', '(select auth.jwt())');
      v_using := replace(v_using, 'auth.role()', '(select auth.role())');
      v_using := replace(v_using, 'auth.email()', '(select auth.email())');
    END IF;

    IF v_check IS NOT NULL THEN
      v_check := replace(v_check, 'auth.uid()', '(select auth.uid())');
      v_check := replace(v_check, 'auth.jwt()', '(select auth.jwt())');
      v_check := replace(v_check, 'auth.role()', '(select auth.role())');
      v_check := replace(v_check, 'auth.email()', '(select auth.email())');
    END IF;

    v_sql := format('ALTER POLICY %I ON %I.%I', p.policyname, p.schemaname, p.tablename);
    IF v_using IS NOT NULL THEN
      v_sql := v_sql || format(' USING (%s)', v_using);
    END IF;
    IF v_check IS NOT NULL THEN
      v_sql := v_sql || format(' WITH CHECK (%s)', v_check);
    END IF;
    EXECUTE v_sql;
  END LOOP;
END
$$;

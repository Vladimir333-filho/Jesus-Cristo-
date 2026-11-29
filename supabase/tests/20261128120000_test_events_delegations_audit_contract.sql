-- Read-only regression contract for Events and Trade Delegations.
-- Run after 20261128120000_preserve_country_context_in_connect_audit.sql.
DO $$
DECLARE
  v_def text;
  v_config text[];
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.events'::regclass) THEN
    RAISE EXCEPTION 'RLS must remain enabled on events';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.event_registrations'::regclass) THEN
    RAISE EXCEPTION 'RLS must remain enabled on event_registrations';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.trade_delegations'::regclass) THEN
    RAISE EXCEPTION 'RLS must remain enabled on trade_delegations';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.delegation_members'::regclass) THEN
    RAISE EXCEPTION 'RLS must remain enabled on delegation_members';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'event_registrations'
      AND policyname = 'event_registrations_read'
      AND qual ILIKE '%user_id = auth.uid()%'
      AND qual ILIKE '%events%'
  ) THEN
    RAISE EXCEPTION 'Event registration reads must remain scoped to participant or event owner/country manager';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'event_registrations'
      AND policyname = 'event_registrations_insert'
      AND with_check ILIKE '%user_id = auth.uid()%'
      AND with_check ILIKE '%published%'
      AND with_check ILIKE '%registration_deadline%'
  ) THEN
    RAISE EXCEPTION 'Event registration insert must enforce self-registration and event publication/deadline';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'delegation_members'
      AND policyname = 'delegation_members_respond'
      AND qual ILIKE '%user_id = auth.uid()%'
      AND qual ILIKE '%invited%'
      AND with_check ILIKE '%accepted%'
      AND with_check ILIKE '%declined%'
  ) THEN
    RAISE EXCEPTION 'Invitee response policy must remain limited to accepting or declining own invitation';
  END IF;

  SELECT pg_get_functiondef('public.audit_connect_africa_change()'::regprocedure)
    INTO v_def;
  SELECT proconfig INTO v_config
  FROM pg_proc WHERE oid = 'public.audit_connect_africa_change()'::regprocedure;

  IF position('event_registrations' IN v_def) = 0
     OR position('delegation_members' IN v_def) = 0
     OR position('delegation_agenda' IN v_def) = 0
     OR position('delegation_outcomes' IN v_def) = 0 THEN
    RAISE EXCEPTION 'Audit trigger must resolve country context for all child tables';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM unnest(COALESCE(v_config, ARRAY[]::text[])) AS cfg
    WHERE cfg = 'search_path=""'
  ) THEN
    RAISE EXCEPTION 'Audit SECURITY DEFINER function must use an empty search_path';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_class c ON c.oid=t.tgrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='event_registrations'
      AND t.tgname='event_registration_insert_guard' AND NOT t.tgisinternal
  ) THEN
    RAISE EXCEPTION 'Atomic event registration capacity guard trigger is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid='public.guard_event_registration_insert()'::regprocedure
      AND p.prosecdef
      AND 'search_path=""'=ANY(COALESCE(p.proconfig,ARRAY[]::text[]))
  ) THEN
    RAISE EXCEPTION 'Event registration trigger must be SECURITY DEFINER with empty search_path';
  END IF;

  IF has_function_privilege('anon','public.guard_event_registration_insert()','EXECUTE')
     OR has_function_privilege('authenticated','public.guard_event_registration_insert()','EXECUTE') THEN
    RAISE EXCEPTION 'Event registration SECURITY DEFINER trigger must not be directly executable by client roles';
  END IF;
END;
$;

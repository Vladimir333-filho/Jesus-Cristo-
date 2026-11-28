-- P15 rollback: restore direct auth.uid() calls for the exact 69 policies
-- rewritten by 20261128060000_optimize_rls_auth_uid_init_plans.sql.
-- The P10 investment_interest_insert policy is deliberately excluded because
-- P10 independently changed its predicate and already scalar-wrapped auth.uid().
-- Existing policies that were wrapped before P15 (including P11's subscription
-- owner policy) are not touched. No policy roles, commands, grants or rows change.

BEGIN;

DO $rollback$
DECLARE
  v_policy record;
  v_using text;
  v_check text;
  v_using_clause text;
  v_check_clause text;
  v_count integer := 0;
BEGIN
  FOR v_policy IN
    SELECT p.tablename, p.policyname, p.roles, p.qual, p.with_check
    FROM pg_catalog.pg_policies p
    JOIN (VALUES
      ('business_connections', 'business_connections_read_participants'),
      ('business_customers', 'business_customers_owner_read'),
      ('business_opportunities', 'business_opportunities_owner_delete'),
      ('business_opportunities', 'business_opportunities_owner_insert'),
      ('business_opportunities', 'business_opportunities_owner_update'),
      ('business_opportunities', 'business_opportunities_read_scope'),
      ('businesses', 'businesses_owner_create'),
      ('businesses', 'businesses_owner_read'),
      ('businesses', 'businesses_owner_update'),
      ('collaboration_applications', 'collaboration_applications_insert'),
      ('collaboration_applications', 'collaboration_applications_read'),
      ('collaboration_applications', 'collaboration_applications_update'),
      ('collaboration_applications', 'collaboration_applications_withdraw_own'),
      ('collaboration_opportunities', 'collaboration_opportunities_delete'),
      ('collaboration_opportunities', 'collaboration_opportunities_insert'),
      ('collaboration_opportunities', 'collaboration_opportunities_read'),
      ('collaboration_opportunities', 'collaboration_opportunities_update'),
      ('connection_requests', 'connection_requests_create_verified_owner'),
      ('connection_requests', 'connection_requests_read_participants'),
      ('connection_requests', 'connection_requests_update_participants'),
      ('conversations', 'conversations_customer_create'),
      ('customer_service_requests', 'customer_requests_customer_insert'),
      ('delegation_agenda', 'delegation_agenda_manage'),
      ('delegation_agenda', 'delegation_agenda_read'),
      ('delegation_members', 'delegation_members_admin_manage'),
      ('delegation_members', 'delegation_members_read'),
      ('delegation_members', 'delegation_members_respond'),
      ('delegation_outcomes', 'delegation_outcomes_insert'),
      ('delegation_outcomes', 'delegation_outcomes_read'),
      ('event_registrations', 'event_registrations_cancel_own'),
      ('event_registrations', 'event_registrations_insert'),
      ('event_registrations', 'event_registrations_read'),
      ('event_registrations', 'event_registrations_update'),
      ('events', 'events_delete'),
      ('events', 'events_insert'),
      ('events', 'events_read'),
      ('events', 'events_update'),
      ('investment_interest_requests', 'investment_interest_owner_update'),
      ('investment_interest_requests', 'investment_interest_read'),
      ('investment_interest_requests', 'investment_interest_requester_delete'),
      ('investment_opportunities', 'investment_opportunities_delete'),
      ('investment_opportunities', 'investment_opportunities_insert'),
      ('investment_opportunities', 'investment_opportunities_read'),
      ('investment_opportunities', 'investment_opportunities_update'),
      ('investor_profiles', 'investor_profiles_delete'),
      ('investor_profiles', 'investor_profiles_insert'),
      ('investor_profiles', 'investor_profiles_read'),
      ('investor_profiles', 'investor_profiles_update'),
      ('investor_sector_interests', 'investor_sector_interests_manage'),
      ('investor_sector_interests', 'investor_sector_interests_read'),
      ('leads', 'leads_owner_admin_read_update'),
      ('opportunity_participants', 'opportunity_participants_create_verified_owner'),
      ('opportunity_participants', 'opportunity_participants_read_scope'),
      ('opportunity_participants', 'opportunity_participants_update_scope'),
      ('payments', 'payments_owner_admin_read'),
      ('payments', 'payments_owner_submit'),
      ('profile_views', 'views_owner_admin_read'),
      ('profiles', 'profiles_read_own_or_admin'),
      ('profiles', 'profiles_update_own'),
      ('talent_profiles', 'talent_profiles_delete'),
      ('talent_profiles', 'talent_profiles_insert'),
      ('talent_profiles', 'talent_profiles_read'),
      ('talent_profiles', 'talent_profiles_update'),
      ('talent_skills', 'talent_skills_manage'),
      ('talent_skills', 'talent_skills_read'),
      ('trade_delegations', 'trade_delegations_delete'),
      ('trade_delegations', 'trade_delegations_insert'),
      ('trade_delegations', 'trade_delegations_read'),
      ('trade_delegations', 'trade_delegations_update')
    ) AS target(tablename, policyname)
      ON target.tablename = p.tablename
     AND target.policyname = p.policyname
    WHERE p.schemaname = 'public'
    ORDER BY p.tablename, p.policyname
  LOOP
    v_count := v_count + 1;

    IF v_policy.roles IS DISTINCT FROM ARRAY['authenticated']::name[] THEN
      RAISE EXCEPTION 'P15 rollback blocked: unexpected roles on %.%',
        v_policy.tablename, v_policy.policyname;
    END IF;

    IF (coalesce(v_policy.qual, '') || ' ' || coalesce(v_policy.with_check, ''))
       !~* '\(\s*SELECT\s+auth\.uid\s*\(\s*\)(?:\s+AS\s+uid)?\s*\)' THEN
      RAISE EXCEPTION 'P15 rollback blocked: expected scalar auth.uid wrapper missing on %.%',
        v_policy.tablename, v_policy.policyname;
    END IF;

    v_using := CASE WHEN v_policy.qual IS NULL THEN NULL ELSE
      regexp_replace(v_policy.qual, '\(\s*SELECT\s+auth\.uid\s*\(\s*\)(?:\s+AS\s+uid)?\s*\)', 'auth.uid()', 'gi') END;
    v_check := CASE WHEN v_policy.with_check IS NULL THEN NULL ELSE
      regexp_replace(v_policy.with_check, '\(\s*SELECT\s+auth\.uid\s*\(\s*\)(?:\s+AS\s+uid)?\s*\)', 'auth.uid()', 'gi') END;

    v_using_clause := CASE WHEN v_using IS NULL THEN '' ELSE format(' USING (%s)', v_using) END;
    v_check_clause := CASE WHEN v_check IS NULL THEN '' ELSE format(' WITH CHECK (%s)', v_check) END;

    EXECUTE format('ALTER POLICY %I ON public.%I%s%s',
      v_policy.policyname, v_policy.tablename, v_using_clause, v_check_clause);
  END LOOP;

  IF v_count <> 69 THEN
    RAISE EXCEPTION 'P15 rollback blocked: expected 69 policies, found %', v_count;
  END IF;
END
$rollback$;

COMMIT;

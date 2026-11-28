-- P28 rollback: remove only the 21 additive foreign-key indexes created by
-- 20261127280000_add_missing_foreign_key_indexes.sql.
-- No rows, constraints, policies, or existing indexes are changed.
-- Apply only after confirming these indexes have not become useful in production.

BEGIN;

DROP INDEX IF EXISTS public.business_opportunities_created_by_fk_idx;
DROP INDEX IF EXISTS public.collaboration_applications_talent_profile_id_fk_idx;
DROP INDEX IF EXISTS public.collaboration_opportunities_business_id_fk_idx;
DROP INDEX IF EXISTS public.collaboration_opportunities_created_by_fk_idx;
DROP INDEX IF EXISTS public.connect_manager_assignments_assigned_by_fk_idx;
DROP INDEX IF EXISTS public.connect_manager_invitations_accepted_by_fk_idx;
DROP INDEX IF EXISTS public.connect_manager_invitations_invited_by_fk_idx;
DROP INDEX IF EXISTS public.connection_requests_requested_by_fk_idx;
DROP INDEX IF EXISTS public.delegation_agenda_responsible_user_id_fk_idx;
DROP INDEX IF EXISTS public.delegation_members_user_id_fk_idx;
DROP INDEX IF EXISTS public.delegation_outcomes_recorded_by_fk_idx;
DROP INDEX IF EXISTS public.event_registrations_user_id_fk_idx;
DROP INDEX IF EXISTS public.events_created_by_fk_idx;
DROP INDEX IF EXISTS public.investment_interest_requests_opportunity_investor_fk_idx;
DROP INDEX IF EXISTS public.investment_opportunities_created_by_fk_idx;
DROP INDEX IF EXISTS public.investment_opportunities_investor_profile_id_fk_idx;
DROP INDEX IF EXISTS public.itineraries_created_by_fk_idx;
DROP INDEX IF EXISTS public.itinerary_businesses_business_id_fk_idx;
DROP INDEX IF EXISTS public.opportunity_participants_requested_by_fk_idx;
DROP INDEX IF EXISTS public.trade_delegations_created_by_fk_idx;
DROP INDEX IF EXISTS public.trade_delegations_destination_country_code_fk_idx;

COMMIT;

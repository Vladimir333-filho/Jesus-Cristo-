-- Add indexes for all 18 foreign keys previously lacking a supporting leading index.
-- This improves joins and parent-row delete/update checks as ACAB grows.
CREATE INDEX IF NOT EXISTS idx_business_opportunities_created_by ON public.business_opportunities (created_by);
CREATE INDEX IF NOT EXISTS idx_collaboration_applications_talent_profile_id ON public.collaboration_applications (talent_profile_id);
CREATE INDEX IF NOT EXISTS idx_collaboration_opportunities_business_id ON public.collaboration_opportunities (business_id);
CREATE INDEX IF NOT EXISTS idx_collaboration_opportunities_created_by ON public.collaboration_opportunities (created_by);
CREATE INDEX IF NOT EXISTS idx_connect_manager_assignments_assigned_by ON public.connect_manager_assignments (assigned_by);
CREATE INDEX IF NOT EXISTS idx_connect_manager_invitations_accepted_by ON public.connect_manager_invitations (accepted_by);
CREATE INDEX IF NOT EXISTS idx_connect_manager_invitations_invited_by ON public.connect_manager_invitations (invited_by);
CREATE INDEX IF NOT EXISTS idx_connection_requests_requested_by ON public.connection_requests (requested_by);
CREATE INDEX IF NOT EXISTS idx_delegation_agenda_responsible_user_id ON public.delegation_agenda (responsible_user_id);
CREATE INDEX IF NOT EXISTS idx_delegation_members_user_id ON public.delegation_members (user_id);
CREATE INDEX IF NOT EXISTS idx_delegation_outcomes_recorded_by ON public.delegation_outcomes (recorded_by);
CREATE INDEX IF NOT EXISTS idx_event_registrations_user_id ON public.event_registrations (user_id);
CREATE INDEX IF NOT EXISTS idx_events_created_by ON public.events (created_by);
CREATE INDEX IF NOT EXISTS idx_itineraries_created_by ON public.itineraries (created_by);
CREATE INDEX IF NOT EXISTS idx_itinerary_businesses_business_id ON public.itinerary_businesses (business_id);
CREATE INDEX IF NOT EXISTS idx_opportunity_participants_requested_by ON public.opportunity_participants (requested_by);
CREATE INDEX IF NOT EXISTS idx_trade_delegations_created_by ON public.trade_delegations (created_by);
CREATE INDEX IF NOT EXISTS idx_trade_delegations_destination_country_code ON public.trade_delegations (destination_country_code);
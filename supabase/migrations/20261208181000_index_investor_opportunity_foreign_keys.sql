-- Add covering indexes for investor opportunity foreign keys and query paths.
create index if not exists investment_opportunities_created_by_idx
  on public.investment_opportunities (created_by);
create index if not exists investment_opportunities_investor_profile_idx
  on public.investment_opportunities (investor_profile_id);
create index if not exists investment_interest_requests_opportunity_investor_idx
  on public.investment_interest_requests (opportunity_id, investor_profile_id);

drop policy if exists investment_interest_insert on public.investment_interest_requests;
create policy investment_interest_insert
on public.investment_interest_requests
for insert
to authenticated
with check (
  requester_user_id = (select auth.uid())
  and exists (
    select 1
    from public.investment_opportunities o
    join public.investor_profiles p
      on p.id = o.investor_profile_id
    where o.id = investment_interest_requests.opportunity_id
      and o.investor_profile_id = investment_interest_requests.investor_profile_id
      and o.status = 'published'
      and p.visibility = 'public'
      and p.verification_status = 'verified'
      and p.user_id <> (select auth.uid())
  )
);
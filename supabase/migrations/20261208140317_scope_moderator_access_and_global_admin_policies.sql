-- Narrow legacy moderator-wide policies to the global administrator or explicit country scope.
-- Moderators no longer inherit global business, CRM, financial, profile, itinerary or review access.
-- Country managers retain only the country-scoped business SELECT access already defined below.

drop policy if exists businesses_manager_country_scope on public.businesses;
create policy businesses_manager_country_scope
on public.businesses
for select
to authenticated
using (
  public.is_platform_admin_only()
  or owner_id = (select auth.uid())
  or exists (
    select 1
    from public.connect_manager_assignments a
    where a.user_id = (select auth.uid())
      and a.country_code = businesses.country_code
      and a.status = 'active'
      and a.manager_role in ('national_admin', 'connect_manager')
  )
);

drop policy if exists businesses_owner_read on public.businesses;
create policy businesses_owner_read
on public.businesses
for select
to authenticated
using (
  owner_id = (select auth.uid())
  or public.is_platform_admin_only()
);

drop policy if exists profiles_read_own_or_admin on public.profiles;
create policy profiles_read_own_or_admin
on public.profiles
for select
to authenticated
using (
  id = (select auth.uid())
  or public.is_platform_admin_only()
);

drop policy if exists business_customer_interactions_owner_read on public.business_customer_interactions;
create policy business_customer_interactions_owner_read
on public.business_customer_interactions
for select
to authenticated
using (
  exists (
    select 1 from public.businesses b
    where b.id = business_customer_interactions.business_id
      and (b.owner_id = (select auth.uid()) or public.is_platform_admin_only())
  )
);

drop policy if exists business_customer_orders_owner_read on public.business_customer_orders;
create policy business_customer_orders_owner_read
on public.business_customer_orders
for select
to authenticated
using (
  exists (
    select 1 from public.businesses b
    where b.id = business_customer_orders.business_id
      and (b.owner_id = (select auth.uid()) or public.is_platform_admin_only())
  )
);

drop policy if exists business_customer_tasks_owner_read on public.business_customer_tasks;
create policy business_customer_tasks_owner_read
on public.business_customer_tasks
for select
to authenticated
using (
  exists (
    select 1 from public.businesses b
    where b.id = business_customer_tasks.business_id
      and (b.owner_id = (select auth.uid()) or public.is_platform_admin_only())
  )
);

drop policy if exists business_lead_interactions_owner_read on public.business_lead_interactions;
create policy business_lead_interactions_owner_read
on public.business_lead_interactions
for select
to authenticated
using (
  exists (
    select 1 from public.businesses b
    where b.id = business_lead_interactions.business_id
      and (b.owner_id = (select auth.uid()) or public.is_platform_admin_only())
  )
);

drop policy if exists payments_owner_admin_read on public.payments;
create policy payments_owner_admin_read
on public.payments
for select
to authenticated
using (
  exists (
    select 1 from public.businesses b
    where b.id = payments.business_id
      and (b.owner_id = (select auth.uid()) or public.is_platform_admin_only())
  )
);

drop policy if exists views_owner_admin_read on public.profile_views;
create policy views_owner_admin_read
on public.profile_views
for select
to authenticated
using (
  exists (
    select 1 from public.businesses b
    where b.id = profile_views.business_id
      and (b.owner_id = (select auth.uid()) or public.is_platform_admin_only())
  )
);

drop policy if exists itineraries_admin_manage on public.itineraries;
create policy itineraries_admin_manage
on public.itineraries
for all
to authenticated
using (public.is_platform_admin_only())
with check (public.is_platform_admin_only());

drop policy if exists itinerary_businesses_admin_manage on public.itinerary_businesses;
create policy itinerary_businesses_admin_manage
on public.itinerary_businesses
for all
to authenticated
using (public.is_platform_admin_only())
with check (public.is_platform_admin_only());

drop policy if exists reviews_admin_moderate on public.reviews;
create policy reviews_admin_moderate
on public.reviews
for all
to authenticated
using (public.is_platform_admin_only())
with check (public.is_platform_admin_only());

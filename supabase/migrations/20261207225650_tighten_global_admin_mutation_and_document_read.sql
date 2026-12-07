-- Align database permissions with the application rule that only the global
-- platform administrator (profiles.role = 'admin') may mutate verification
-- state, administer profiles, or read private verification documents.
-- Business owners retain their own update scope and cannot change workflow,
-- verification, plan, or featured fields through their owner policy.

drop policy if exists businesses_owner_update on public.businesses;
create policy businesses_owner_update
on public.businesses
for update
to authenticated
using (
  owner_id = (select auth.uid())
  or public.is_platform_admin_only()
)
with check (
  (
    owner_id = (select auth.uid())
    and status = 'pending'
    and verification_status = 'unverified'
    and plan = 'free'
    and is_featured = false
  )
  or public.is_platform_admin_only()
);

drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update
on public.profiles
for update
to authenticated
using (public.is_platform_admin_only())
with check (public.is_platform_admin_only());

drop policy if exists documents_owner_admin_read on public.business_documents;
create policy documents_owner_admin_read
on public.business_documents
for select
to authenticated
using (
  exists (
    select 1
    from public.businesses b
    where b.id = business_documents.business_id
      and (
        b.owner_id = (select auth.uid())
        or public.is_platform_admin_only()
      )
  )
);

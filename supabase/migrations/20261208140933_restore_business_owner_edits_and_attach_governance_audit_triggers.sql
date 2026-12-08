-- Restore normal profile editing for business owners after approval.
-- The critical governance fields remain protected by a BEFORE UPDATE trigger.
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
  owner_id = (select auth.uid())
  or public.is_platform_admin_only()
);

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgrelid = 'public.businesses'::regclass
      and tgname = 'businesses_guard_critical_fields'
      and not tgisinternal
  ) then
    create trigger businesses_guard_critical_fields
    before update on public.businesses
    for each row execute function public.guard_business_critical_fields();
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgrelid = 'public.businesses'::regclass
      and tgname = 'businesses_audit_governance_change'
      and not tgisinternal
  ) then
    create trigger businesses_audit_governance_change
    after update of owner_id, status, verification_status, approved_at, plan, is_featured
    on public.businesses
    for each row execute function public.audit_business_governance_change();
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgrelid = 'public.business_documents'::regclass
      and tgname = 'business_documents_audit_review'
      and not tgisinternal
  ) then
    create trigger business_documents_audit_review
    after update of status, reviewed_by
    on public.business_documents
    for each row execute function public.audit_business_governance_change();
  end if;
end $$;

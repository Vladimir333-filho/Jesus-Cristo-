-- Harden the investor verification guard without changing its authorization behavior.
-- All application objects are schema-qualified and the function has an empty search_path.
create or replace function public.guard_investor_profile_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not public.is_platform_admin_only() then
    if tg_op = 'INSERT' and new.verification_status <> 'pending' then
      raise exception 'Investor verification can only be assigned by a platform administrator'
        using errcode = '42501';
    end if;

    if tg_op = 'UPDATE' and new.verification_status is distinct from old.verification_status then
      raise exception 'Investor verification can only be changed by a platform administrator'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$function$;

revoke all on function public.guard_investor_profile_verification() from public, anon, authenticated;

create or replace function public.guard_trade_delegation_identity()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if coalesce(auth.role(), '') in ('service_role', 'supabase_admin') then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.created_by is distinct from old.created_by
     or new.created_at is distinct from old.created_at then
    raise exception
      'Delegation identity and creator attribution cannot be changed after creation'
      using errcode = '42501';
  end if;

  return new;
end;
$function$;

drop trigger if exists guard_trade_delegation_identity on public.trade_delegations;
create trigger guard_trade_delegation_identity
before update on public.trade_delegations
for each row execute function public.guard_trade_delegation_identity();

revoke all on function public.guard_trade_delegation_identity() from public, anon, authenticated;

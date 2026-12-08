create or replace function public.calculate_commission_amount()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.base_amount_aoa < 0 or new.rate_percent < 0 or new.rate_percent > 100 then
    raise exception 'Base amount or commission rate is outside the permitted range'
      using errcode = '22003';
  end if;
  new.commission_amount_aoa := round(new.base_amount_aoa * new.rate_percent / 100, 2);
  return new;
end;
$function$;

drop trigger if exists calculate_commission_amount on public.commissions;
create trigger calculate_commission_amount
before insert or update of base_amount_aoa, rate_percent, commission_amount_aoa
on public.commissions
for each row execute function public.calculate_commission_amount();

revoke all on function public.calculate_commission_amount() from public, anon, authenticated;

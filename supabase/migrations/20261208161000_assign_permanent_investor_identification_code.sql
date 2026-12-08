create sequence if not exists public.investor_profile_code_seq;

alter table public.investor_profiles
  add column if not exists investor_code text;

update public.investor_profiles
set investor_code = 'ACAB-INV-' || lpad(nextval('public.investor_profile_code_seq'::regclass)::text, 6, '0')
where investor_code is null;

create unique index if not exists investor_profiles_investor_code_uidx
  on public.investor_profiles (investor_code);

create or replace function public.assign_and_protect_investor_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if tg_op = 'INSERT' then
    if new.investor_code is null or btrim(new.investor_code) = '' then
      new.investor_code := 'ACAB-INV-' || lpad(nextval('public.investor_profile_code_seq'::regclass)::text, 6, '0');
    else
      raise exception 'Investor identification code is assigned by the platform'
        using errcode = '42501';
    end if;
  else
    if new.investor_code is distinct from old.investor_code then
      raise exception 'Investor identification code is permanent and cannot be changed'
        using errcode = '42501';
    end if;
    if new.user_id is distinct from old.user_id then
      raise exception 'Investor profile ownership cannot be transferred by a profile update'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists assign_and_protect_investor_code on public.investor_profiles;
create trigger assign_and_protect_investor_code
before insert or update on public.investor_profiles
for each row execute function public.assign_and_protect_investor_code();

revoke all on function public.assign_and_protect_investor_code() from public, anon, authenticated;

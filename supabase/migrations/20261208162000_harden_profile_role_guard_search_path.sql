-- Pin the SECURITY DEFINER profile role guard to an empty search_path.
-- All referenced objects are schema-qualified.
create or replace function public.prevent_profile_role_self_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.role is distinct from old.role
     and not public.is_platform_admin_only() then
    raise exception 'Only platform administrators can change profile roles'
      using errcode = '42501';
  end if;
  return new;
end;
$function$;

revoke all on function public.prevent_profile_role_self_change() from public, anon, authenticated;

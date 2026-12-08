-- Enforce AAL2 for investor data whenever a user has a verified TOTP factor.
-- Users without a verified factor retain the existing AAL1/AAL2 behavior.
do $$
declare
  target_table text;
  policy_name text;
  policy_expr text := $policy$
    array[(select auth.jwt()->>'aal')] <@ (
      select case
        when count(id) > 0 then array['aal2']
        else array['aal1','aal2']
      end
      from auth.mfa_factors
      where user_id = (select auth.uid())
        and status = 'verified'
    )
  $policy$;
begin
  foreach target_table in array array[
    'investor_profiles',
    'investor_connection_requests',
    'investment_opportunities',
    'investment_interest_requests'
  ]
  loop
    policy_name := target_table || '_require_aal2_when_totp_enabled';
    execute format('drop policy if exists %I on public.%I', policy_name, target_table);
    execute format(
      'create policy %I on public.%I as restrictive for all to authenticated using (%s) with check (%s)',
      policy_name, target_table, policy_expr, policy_expr
    );
  end loop;
end
$$;

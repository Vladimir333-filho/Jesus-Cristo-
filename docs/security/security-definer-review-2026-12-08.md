# ACAB — SECURITY DEFINER review (8 December 2026)

## Scope and result

Reviewed all SECURITY DEFINER routines in the exposed `public` schema after the 8 December hardening migration.

- Every reviewed routine has an explicit, pinned `search_path`; the seven routines that previously used a non-empty path were changed to `search_path = ''`.
- No reviewed SECURITY DEFINER routine is executable by `anon`.
- Three routines remain executable by `authenticated`. These are intentional workflow/API helpers, not general administrative backdoors:
  - `accept_connect_manager_invitation(text)`: requires an authenticated user with a confirmed Auth email, a valid token, a pending unexpired invitation, and an exact match to the authenticated email; it locks and consumes the invitation and creates/activates only the invited country assignment.
  - `can_manage_connect_country(text)`: returns only a boolean and checks whether the caller is platform admin or has an active assignment for the supplied country.
  - `is_platform_admin()`: returns only a boolean for the legacy admin/moderator role distinction. It is not currently referenced by the reviewed public RLS policy expressions. Do not revoke until the full application/client dependency search is completed.
- Existing function owners, SECURITY DEFINER mode, and EXECUTE ACLs were preserved. Trigger-only functions remain unavailable to `anon` and `authenticated`.

## Migration applied

`20261208161921_harden_remaining_security_definer_search_paths`

The migration only pins search paths. It does not change role permissions, business logic, invitation workflow, RLS predicates, or trigger behavior.

## Remaining advisor findings

The Supabase Security Advisor still reports three authenticated SECURITY DEFINER calls above. They are intentionally retained because the application workflows require them; each has narrowly scoped behavior and now uses a pinned empty search path. The Advisor also reports leaked-password protection disabled. This is a known Supabase paid-plan dependency and remains deferred until the project can move to the required plan.

## Follow-up before production

1. Complete a source-wide dependency audit for `is_platform_admin()`; revoke authenticated execution only if no client, workflow, or database dependency exists.
2. Exercise country-manager invitation acceptance with: confirmed invited email, unconfirmed account email, wrong email, expired token, reused token, and non-authenticated request. The confirmed-email check is now enforced in migration `20261208162045_require_verified_email_for_country_manager_invitation`.
3. Exercise the boolean country-scope helper as ADM, active country manager, inactive manager, and ordinary user.
4. Keep the investor email OTP feature disabled until sender-domain DNS, Resend key, server-side pepper, rate limits, session binding, database enforcement, and end-to-end tests are complete.

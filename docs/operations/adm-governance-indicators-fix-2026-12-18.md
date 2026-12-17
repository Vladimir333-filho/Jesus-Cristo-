# ADM governance indicators — RLS recursion fix (2026-12-18)

## Reported symptom
The ADM governance overview displayed a generic load error while all indicator cards showed zero.

## Root cause
The strict helper `public.is_platform_admin_only()` queried `public.profiles` as an invoker. The `profiles_read_own_or_admin` RLS policy itself calls `is_platform_admin_only()`. This creates recursive RLS evaluation when an admin query needs to inspect profile rows, causing one of the parallel dashboard queries to fail and the component to reject the complete batch.

## Fix
Changed the strict helper to SECURITY DEFINER, with an empty search_path. It returns only a boolean for `auth.uid()` whose profile role is exactly `admin`; it does not expose profile fields. Execution is revoked from PUBLIC and anon and granted to authenticated and service_role.

## UI hardening
The governance overview now identifies which metric query failed and does not render zero-valued metric cards when the complete batch failed. Zero is shown only after a successful count response.

## Validation still required
- Verify the helper's SECURITY DEFINER/search_path/ACL metadata.
- Run authenticated positive/negative tests with strict ADM, moderator and customer sessions.
- Verify all seven metric queries in the browser after fresh login.
- Confirm the dashboard remains read-only and does not grant new moderation or company-creation capabilities.

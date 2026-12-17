# Business registration hardening — 2026-12-17

## Scope
- Server-side registration now requires the selected country to exist in `public.countries` with `is_active = true`.
- Editing a pending/rejected, unverified business may retain its current country if that country is later deactivated, but cannot move the business to an inactive destination.
- New registrations retry a unique-slug collision up to five attempts. The first attempt preserves the client-generated slug; retries append a server-generated suffix.
- Public business insertion and private legal-data insertion remain in the same PostgreSQL transaction. Governance fields remain server-forced to pending / unverified / free / not featured.
- Existing registration/edit RPC grants remain authenticated-only; both functions remain SECURITY INVOKER with an empty search_path.

## Verification performed
- Read-only schema inspection confirmed `businesses.country_code` has a foreign key to `countries(code)`, but that foreign key alone did not enforce `countries.is_active`.
- Read-only data inspection found all currently listed countries active, including AO.
- Confirmed `businesses.slug` has a unique constraint.
- No company, document, photo, or governance record was created or changed by the audit.

## Remaining acceptance tests
- Run authenticated registration with a valid business_owner account and confirm public/private rows are created together.
- Verify inactive-country rejection using a safe rollback-only test or dedicated non-production environment.
- Verify slug-collision retry without inserting a permanent test company.
- Run owner edit and transaction rollback tests with an authenticated session.
- Complete desktop browser tests for the real company-registration flow before treating it as accepted.

# ACAB — RLS policy overlap review

Reviewed: 2026-12-08  
Database: `ydqekbhstwlbxhfkuplz`  
Branch: `work/real-crm-verification-language-2026-12`

## Result

The Supabase performance linter reports 15 multiple-permissive-policy cases. These were reviewed against the live `pg_policies` definitions. They are not automatically treated as authorization defects: permissive policies are OR-combined by PostgreSQL, and several pairs intentionally express separate access paths.

No policy was dropped or weakened during this review. In particular, do not remove a policy solely to silence the linter.

## Reviewed access paths

| Table | Overlap | Reason to preserve |
|---|---|---|
| `business_catalog_items` | Owner read + public active catalog read | Owners must manage/view unavailable items; public users only see available items for approved, verified businesses. |
| `businesses` | Country manager + owner/admin + public approved | Different audiences need country-scoped, owner, administrator, and public verified-directory access. |
| `connect_manager_assignments` | Admin manage + own/scope read | Administrators manage assignments; managers/users can inspect their own assignment. |
| `countries` | Admin manage + active read | Public directory needs active countries; only platform admin manages registry. |
| `customer_service_requests` | Business owner/admin read + customer own read | Customer and business counterparties must independently see their request; admin supervision is intentionally retained. |
| `delegation_agenda` | Manage + read | Delegation creator/country manager can manage; accepted participants can read. |
| `delegation_members` SELECT | Manage + read | Delegation managers and individual invitees need distinct read paths. |
| `delegation_members` UPDATE | Manage + respond | Delegation managers manage membership; invitees may accept/decline only their own pending invitation. |
| `investor_sector_interests` | Manage + read | Owner/admin management and verified public investor discovery are separate access paths. |
| `itineraries` | Admin manage + published public read | Public users need published itineraries while admins manage them. |
| `itinerary_businesses` | Admin manage + published itinerary read | Public itinerary contents must remain visible without granting write access. |
| `profiles` UPDATE | Admin update + own profile update | Admin governance and limited self-service profile updates are separate. The role guard trigger prevents self-promotion. |
| `reviews` INSERT | Admin moderation + public pending submission | Admin moderation and user submission have different allowed states. |
| `reviews` SELECT | Admin moderation + public approved read | Admins inspect pending/rejected reviews; public only sees approved reviews for verified businesses. |
| `talent_skills` | Manage + read | Owner/admin editing and verified public talent discovery are separate. |

## Security checks retained

- CRM and private conversations are participant-only; global administrator access was removed from those private tables.
- Customer support requests remain a separate governance workflow and are not the same as private CRM conversations.
- Company owners cannot change `owner_id`, `status`, `verification_status`, `approved_at`, `plan`, or `is_featured`; the database trigger `guard_business_critical_fields` rejects those changes unless the actor is a platform admin or trusted service role.
- Profile role changes are guarded by `profiles_role_guard` / `prevent_profile_role_self_change()`.
- Auth helper calls in public RLS policies were wrapped as scalar subqueries in migration `20261208161234_optimize_rls_auth_helper_initplans.sql`; post-change check returned zero unwrapped auth helper calls.

## Deferred optimization

A future refactor may merge equivalent SELECT policies or split `ALL` policies into command-specific policies, but only with before/after truth-table tests for anon, customer, business owner, investor, moderator, country manager, and platform admin. The current overlapping policies are retained to avoid accidental changes to access semantics.

## Remaining verification

- Real authenticated end-to-end tests are still required for customer/business owner support requests and private messaging.
- Investor connection and opportunity flows cannot yet be fully exercised with live eligible accounts: current data has no approved+verified businesses and no verified/public investor profile.
- TOTP code paths require a real investor account to enroll and verify a factor; there are currently no verified TOTP factors.
- Email OTP remains unimplemented and disabled; no Supabase Edge Functions currently exist in this project.

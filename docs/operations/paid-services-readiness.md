# ACAB — Paid Services Readiness

Last reviewed: 2026-12-08

This document separates platform features that work on the current free tiers from features that require a paid subscription or a provider configuration. Do not enable paid add-ons or enter credentials without the project owner's approval.

## Supabase: available on Free

- PostgreSQL, RLS, triggers, policies, database functions and indexes.
- Supabase Auth with email/password and basic TOTP MFA.
- Custom SMTP configuration is included in the Free plan; the built-in Supabase email service is restricted and is not suitable for production delivery to arbitrary recipients.
- Edge Functions: included quota of 500,000 invocations per month.
- Realtime: included quota of 2 million messages per month and 200 peak connections.
- Storage: included quota of 1 GB.
- Investor TOTP enrolment and AAL2 enforcement already exist in the current working branch. Email OTP is not yet implemented; do not represent it as active.

## Supabase: paid-plan / paid-add-on dependencies

- Leaked Password Protection: not included on Free; schedule activation after moving to Pro.
- Automatic daily backups and longer log retention: Pro feature.
- Point-in-Time Recovery (PITR): paid add-on.
- Higher database, storage, egress, Realtime and Edge Function quotas: may require paid plan or overage as usage grows.
- Free projects may pause after a period of inactivity; Pro is recommended before relying on ACAB as a continuously available public production service.

These items do not block development or preview testing. They must be tracked as production-readiness risks until funded and enabled.

## Email delivery: Resend

Resend has a Free tier (currently 3,000 emails/month, capped at 100/day, with up to 3 sending domains). A paid Resend subscription is not required for an initial low-volume pilot if usage remains within these limits.

Before sending production email:
1. Register and verify an ACAB-controlled sending domain in Resend.
2. Publish the DNS records Resend supplies (SPF/DKIM; DMARC recommended).
3. Create a restricted API key for the ACAB transactional sender.
4. Store the key only in Supabase Edge Function secrets or the server's secret manager; never in Vite variables, source code, browser storage or Git.
5. Configure the verified sender address and run delivery, bounce and rate-limit tests.

Upgrade Resend only when ACAB exceeds the Free daily/monthly limits or needs paid-only volume/support features.

## Investor email confirmation — implementation contract

The requested investor protection is two separate factors:
- TOTP authenticator app (implemented in the working branch; real-account end-to-end verification remains outstanding).
- A separate one-time email code for the investor session (not implemented or enabled yet).

The email factor must be implemented server-side, not by generating or validating codes in the browser. Planned server configuration:
- `RESEND_API_KEY`
- `ACAB_SECURITY_EMAIL_FROM` (must use a verified sending domain)
- `INVESTOR_EMAIL_OTP_PEPPER` (long random secret used only for server-side code hashing)
- `INVESTOR_EMAIL_OTP_ENABLED` (false until domain, secrets, rate limits, expiry, attempt limits and tests are complete)

Required safeguards before activation:
- Require an authenticated user and verified account email.
- Bind each challenge to the user's active Supabase Auth session.
- Store only a keyed hash of the code; never store or log the plaintext code.
- Short expiry, single use, limited attempts, resend cooldown and per-user/IP rate limiting.
- Generic responses that do not disclose whether an email/profile exists.
- Enforce successful email verification on the server/database side for investor data, not only in the UI.
- Audit sends, successful verification and rejected attempts without storing codes.
- Keep the feature disabled until delivery and recovery paths have been tested with real accounts.

The code should fail closed when the feature is enabled but any required secret or sender configuration is missing. Do not add secrets to `.env.example`; document variable names only.

## Production decision

The Free tiers can support a controlled MVP preview and a small pilot. Before public commercial launch, review the pause risk, backups/PITR, leaked-password protection, email volume, storage, egress and function usage. Do not activate billing automatically.

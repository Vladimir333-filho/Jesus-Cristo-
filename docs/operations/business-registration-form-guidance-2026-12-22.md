# Business registration form — grouped guidance and optional license (2026-12-22)

## Form experience
- Registration fields are explained in descriptive groups: identity/location, activity/presentation, business contacts, private tax/legal details, and supporting documents.
- The copy explains why each group is collected and whether it is public or confidential.
- NIF / equivalent Tax ID remains required.
- Commercial license number is optional when the company has not yet received one or the document does not apply.
- Logo and initial legal-document uploads remain optional. Companies can submit the registration and provide requested evidence later.
- Verification may request specific evidence based on the business activity and applicable legal requirements.

## Database/API alignment
- `business_private.license_number` is made nullable.
- Registration and resubmission RPCs no longer reject an empty license number.
- Existing license values remain unchanged; an omitted value is stored as NULL.
- Ownership, role checks, country validation, slug collision handling, pending/unverified/free governance defaults, SECURITY INVOKER, empty search_path, and authenticated-only EXECUTE grants are retained.

## Acceptance still required
- Build/TypeScript validation.
- Authenticated registration without license number and without document attachment.
- Authenticated registration with license number/document.
- Owner edit of a pending/rejected record without license number.
- Confirm ADM verification workflow requests/records evidence appropriately without exposing private data to customers.

-- Roll back the private talent table while preserving CV/contact values.
-- This intentionally does NOT restore authenticated access to legacy private columns.
-- Keep those columns inaccessible to client roles even after rollback.

BEGIN;

UPDATE public.talent_profiles AS p
SET contact_email = v.contact_email,
    cv_path = v.cv_path
FROM public.talent_profile_private AS v
WHERE v.talent_profile_id = p.id;

DROP TABLE public.talent_profile_private;

REVOKE SELECT (contact_email, cv_path),
       INSERT (contact_email, cv_path),
       UPDATE (contact_email, cv_path)
  ON TABLE public.talent_profiles FROM PUBLIC, anon, authenticated;

COMMIT;

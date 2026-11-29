-- Separate private CV/contact fields from publicly discoverable talent profile data.
-- Branch-only until reviewed and applied through the migration pipeline.
-- Existing private values are copied before the legacy columns are cleared.

CREATE TABLE IF NOT EXISTS public.talent_profile_private (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  talent_profile_id uuid NOT NULL UNIQUE
    REFERENCES public.talent_profiles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_email text,
  cv_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.talent_profile_private ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS talent_profile_private_read ON public.talent_profile_private;
CREATE POLICY talent_profile_private_read
  ON public.talent_profile_private FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.is_platform_admin_only()));

DROP POLICY IF EXISTS talent_profile_private_insert ON public.talent_profile_private;
CREATE POLICY talent_profile_private_insert
  ON public.talent_profile_private FOR INSERT TO authenticated
  WITH CHECK (
    (user_id = (SELECT auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.talent_profiles p
        WHERE p.id = talent_profile_private.talent_profile_id
          AND p.user_id = (SELECT auth.uid())
      ))
    OR (SELECT public.is_platform_admin_only())
  );

DROP POLICY IF EXISTS talent_profile_private_update ON public.talent_profile_private;
CREATE POLICY talent_profile_private_update
  ON public.talent_profile_private FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.is_platform_admin_only()))
  WITH CHECK (user_id = (SELECT auth.uid()) OR (SELECT public.is_platform_admin_only()));

DROP POLICY IF EXISTS talent_profile_private_delete ON public.talent_profile_private;
CREATE POLICY talent_profile_private_delete
  ON public.talent_profile_private FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.is_platform_admin_only()));

REVOKE ALL ON TABLE public.talent_profile_private FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.talent_profile_private TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_talent_profile_private_identity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' AND (
    NEW.id IS DISTINCT FROM OLD.id
    OR NEW.talent_profile_id IS DISTINCT FROM OLD.talent_profile_id
    OR NEW.user_id IS DISTINCT FROM OLD.user_id
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
  ) THEN
    RAISE EXCEPTION 'Talent private profile identity is immutable'
      USING ERRCODE = '42501';
  END IF;

  -- Trusted database migrations/service-role jobs may have no end-user JWT.
  -- In that context RLS is bypassed by the trusted role; still enforce the
  -- profile/user relationship below. Authenticated requests remain owner/admin scoped.
  IF (SELECT auth.uid()) IS NOT NULL
     AND NOT public.is_platform_admin_only()
     AND NEW.user_id IS DISTINCT FROM (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'A user may only manage their own private talent data'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.talent_profiles p
    WHERE p.id = NEW.talent_profile_id
      AND p.user_id = NEW.user_id
  ) THEN
    RAISE EXCEPTION 'Private data must belong to the matching talent profile owner'
      USING ERRCODE = '23503';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.guard_talent_profile_private_identity() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS guard_talent_profile_private_identity ON public.talent_profile_private;
CREATE TRIGGER guard_talent_profile_private_identity
  BEFORE INSERT OR UPDATE ON public.talent_profile_private
  FOR EACH ROW EXECUTE FUNCTION public.guard_talent_profile_private_identity();

DROP TRIGGER IF EXISTS set_updated_at_talent_profile_private ON public.talent_profile_private;
CREATE TRIGGER set_updated_at_talent_profile_private
  BEFORE UPDATE ON public.talent_profile_private
  FOR EACH ROW EXECUTE FUNCTION public.set_connect_africa_updated_at();

DROP TRIGGER IF EXISTS audit_talent_profile_private ON public.talent_profile_private;
CREATE TRIGGER audit_talent_profile_private
  AFTER INSERT OR UPDATE OR DELETE ON public.talent_profile_private
  FOR EACH ROW EXECUTE FUNCTION public.audit_connect_africa_change();

-- Move any existing private values without exposing them in the public profile table.
INSERT INTO public.talent_profile_private(talent_profile_id, user_id, contact_email, cv_path)
SELECT id, user_id, contact_email, cv_path
FROM public.talent_profiles
WHERE contact_email IS NOT NULL OR cv_path IS NOT NULL
ON CONFLICT (talent_profile_id) DO UPDATE
SET contact_email = EXCLUDED.contact_email,
    cv_path = EXCLUDED.cv_path,
    updated_at = now();

UPDATE public.talent_profiles
SET contact_email = NULL,
    cv_path = NULL
WHERE contact_email IS NOT NULL OR cv_path IS NOT NULL;

-- Remove broad table-level access, then grant only public/profile-safe columns.
REVOKE SELECT, INSERT, UPDATE ON TABLE public.talent_profiles FROM PUBLIC, anon, authenticated;
REVOKE SELECT (contact_email, cv_path),
       INSERT (contact_email, cv_path),
       UPDATE (contact_email, cv_path)
  ON TABLE public.talent_profiles FROM authenticated;

GRANT SELECT (
  id, user_id, country_code, full_name, professional_title, biography,
  years_experience, languages, availability, visibility,
  verification_status, created_at, updated_at
) ON TABLE public.talent_profiles TO authenticated;

GRANT INSERT (
  user_id, country_code, full_name, professional_title, biography,
  years_experience, languages, availability, visibility
) ON TABLE public.talent_profiles TO authenticated;

GRANT UPDATE (
  country_code, full_name, professional_title, biography,
  years_experience, languages, availability, visibility
) ON TABLE public.talent_profiles TO authenticated;


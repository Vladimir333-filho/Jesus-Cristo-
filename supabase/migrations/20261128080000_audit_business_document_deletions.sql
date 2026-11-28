-- P16: preserve a durable governance record when an administrator deletes a business document row.
-- The audit event intentionally excludes storage_path and document contents.
-- This migration does not delete Storage objects or alter document access policies.

BEGIN;

CREATE OR REPLACE FUNCTION public.audit_business_document_deletion()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_country text;
BEGIN
  SELECT b.country_code
    INTO v_country
    FROM public.businesses AS b
   WHERE b.id = OLD.business_id;

  INSERT INTO public.access_audit (
    actor_id,
    action,
    resource,
    resource_id,
    country_code,
    metadata
  )
  VALUES (
    auth.uid(),
    'business_document_deleted',
    'business_documents',
    OLD.id::text,
    v_country,
    pg_catalog.jsonb_build_object(
      'business_id', OLD.business_id,
      'document_type', OLD.document_type,
      'previous_status', OLD.status,
      'reviewed_by', OLD.reviewed_by,
      'reviewed_at', OLD.reviewed_at,
      'document_created_at', OLD.created_at
    )
  );

  RETURN OLD;
END;
$function$;

REVOKE ALL ON FUNCTION public.audit_business_document_deletion()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS audit_business_document_deletion
  ON public.business_documents;

CREATE TRIGGER audit_business_document_deletion
  AFTER DELETE ON public.business_documents
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_business_document_deletion();

COMMIT;

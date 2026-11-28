-- Roll back only the document-deletion audit trigger.
-- Existing access_audit records are deliberately preserved.

BEGIN;

DROP TRIGGER IF EXISTS audit_business_document_deletion
  ON public.business_documents;

DROP FUNCTION IF EXISTS public.audit_business_document_deletion();

COMMIT;

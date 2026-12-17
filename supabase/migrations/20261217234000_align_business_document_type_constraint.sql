-- Align document metadata constraint with the current registration UI categories.
-- Preserve legacy values so previously uploaded documents remain valid.
ALTER TABLE public.business_documents
  DROP CONSTRAINT IF EXISTS business_documents_document_type_check;

ALTER TABLE public.business_documents
  ADD CONSTRAINT business_documents_document_type_check
  CHECK (
    document_type = ANY (ARRAY[
      'nif'::text,
      'license'::text,
      'identity'::text,
      'other'::text,
      'alvara_comercial'::text,
      'nif_certidao_fiscal'::text,
      'certidao_registo_comercial'::text,
      'identificacao_representante'::text,
      'procuracao_autorizacao'::text
    ])
  );

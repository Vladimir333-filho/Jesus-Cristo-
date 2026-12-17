# Fix — business document type constraint mismatch (2026-12-17)

## Reported issue
The owner portal displayed: `new row for relation "business_documents" violates check constraint "business_documents_document_type_check"`.

## Root cause
The current UI submits these document type identifiers:
- `alvara_comercial`
- `nif_certidao_fiscal`
- `certidao_registo_comercial`
- `identificacao_representante`
- `procuracao_autorizacao`

The live database constraint previously accepted only the legacy identifiers `nif`, `license`, `identity`, and `other`. Existing rows used `license` and `nif`.

## Fix
Expanded the check constraint to accept all five current UI identifiers while retaining all four legacy values. No existing document metadata or Storage objects were changed or deleted.

## Verification
- Confirm the new constraint definition contains the five current UI identifiers and four legacy identifiers.
- Confirm existing document metadata remains unchanged.
- Retry an authenticated owner document upload in the browser; this must be tested with the real owner session before acceptance.

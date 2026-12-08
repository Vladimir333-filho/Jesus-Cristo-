-- Remove redundant trigger names introduced by the previous migration.
-- Preserve the canonical governance triggers created by earlier security migrations.
drop trigger if exists businesses_guard_critical_fields on public.businesses;
drop trigger if exists businesses_audit_governance_change on public.businesses;
drop trigger if exists business_documents_audit_review on public.business_documents;

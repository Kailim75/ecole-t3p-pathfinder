
-- Drop global unique constraint on document_templates.key
ALTER TABLE public.document_templates DROP CONSTRAINT IF EXISTS document_templates_key_key;

-- idx_document_templates_org_key already exists, no need to create it


CREATE OR REPLACE VIEW public.v_document_generation_jobs
WITH (security_invoker = on)
AS
SELECT
  j.*,
  t.key AS template_key,
  t.name AS template_name,
  t.category AS template_category,
  t.format AS template_format
FROM public.document_generation_jobs j
JOIN public.document_templates t ON t.id = j.template_id;


-- Drop recently created tables (empty) to recreate with correct schema
DROP TRIGGER IF EXISTS update_generation_jobs_updated_at ON public.document_generation_jobs;
DROP TABLE IF EXISTS public.document_generation_logs;
DROP TABLE IF EXISTS public.document_generation_jobs;

-- Alter document_templates to match new spec
ALTER TABLE public.document_templates
  ADD COLUMN IF NOT EXISTS name text,
  ADD COLUMN IF NOT EXISTS format text NOT NULL DEFAULT 'html_pdf',
  ADD COLUMN IF NOT EXISTS template_body text,
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

-- Migrate data from old columns to new
UPDATE public.document_templates SET name = title WHERE name IS NULL;
UPDATE public.document_templates SET template_body = html_body WHERE template_body IS NULL;
UPDATE public.document_templates SET is_active = (status = 'published') WHERE true;

-- Make name NOT NULL now that data is migrated
ALTER TABLE public.document_templates ALTER COLUMN name SET NOT NULL;
ALTER TABLE public.document_templates ALTER COLUMN template_body SET NOT NULL;

-- Indexes on templates
CREATE UNIQUE INDEX IF NOT EXISTS idx_document_templates_org_key
  ON public.document_templates(org_id, key);
CREATE INDEX IF NOT EXISTS idx_document_templates_org_category
  ON public.document_templates(org_id, category);

-- 2) Jobs de génération
CREATE TABLE public.document_generation_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id),
  template_id uuid NOT NULL REFERENCES public.document_templates(id) ON DELETE RESTRICT,
  context_type text NOT NULL,
  prospect_id uuid,
  user_id uuid,
  session_id uuid,
  status text NOT NULL DEFAULT 'queued',
  error_code text,
  error_message text,
  missing_fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  output_path text,
  retry_count int NOT NULL DEFAULT 0,
  last_retry_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.document_generation_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org admins can manage own jobs"
  ON public.document_generation_jobs FOR ALL
  USING (is_org_admin(auth.uid(), org_id));

CREATE POLICY "Users can view own jobs"
  ON public.document_generation_jobs FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Super admins can manage all jobs"
  ON public.document_generation_jobs FOR ALL
  USING (has_role(auth.uid(), 'super_admin'::app_role));

CREATE INDEX idx_doc_jobs_org_status_updated
  ON public.document_generation_jobs(org_id, status, updated_at DESC);

CREATE INDEX idx_doc_jobs_org_context
  ON public.document_generation_jobs(org_id, context_type, user_id, prospect_id, session_id);

-- 3) Logs
CREATE TABLE public.document_generation_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id),
  job_id uuid REFERENCES public.document_generation_jobs(id) ON DELETE SET NULL,
  level text NOT NULL DEFAULT 'info',
  message text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.document_generation_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org admins can view own logs"
  ON public.document_generation_logs FOR SELECT
  USING (is_org_admin(auth.uid(), org_id));

CREATE POLICY "Org admins can insert own logs"
  ON public.document_generation_logs FOR INSERT
  WITH CHECK (is_org_admin(auth.uid(), org_id));

CREATE POLICY "Super admins can manage all logs"
  ON public.document_generation_logs FOR ALL
  USING (has_role(auth.uid(), 'super_admin'::app_role));

CREATE INDEX idx_doc_logs_org_job_created
  ON public.document_generation_logs(org_id, job_id, created_at DESC);

-- 4) updated_at triggers
CREATE OR REPLACE FUNCTION public.tg_set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  new.updated_at := now();
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS set_updated_at_document_templates ON public.document_templates;
CREATE TRIGGER set_updated_at_document_templates
  BEFORE UPDATE ON public.document_templates
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TRIGGER set_updated_at_document_generation_jobs
  BEFORE UPDATE ON public.document_generation_jobs
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
